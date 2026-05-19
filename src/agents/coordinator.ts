// ═══════════════════════════════════════════════════════════════════════════
// AURA — Multi-Agent Coordinator
// Coordinates multiple agents working on related tasks with shared context
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { EventBus } from '../events/bus.js';
import { AgentManager } from './manager.js';
import { AgentSpawner, SpawnPlan, SpawnTask, SpawnBatch, SpawnResult } from './spawner.js';
import { GroupRegistry, AgentGroup, suggestTeamForGoal } from './group.js';
import { txt } from '../cli/ui/theme.js';

export type CoordinationStrategy = 'broadcast' | 'round-robin' | 'leader-follower' | 'consensus' | 'auction';

export interface CoordinationPlan {
  id: string;
  strategy: CoordinationStrategy;
  leader?: string;
  agents: string[];
  objective: string;
  context: Record<string, unknown>;
  subTasks: { agentId: string; task: string; context?: Record<string, unknown> }[];
}

export class AgentCoordinator {
  private agentManager: AgentManager;
  private spawner: AgentSpawner;
  private groups: GroupRegistry;
  private eventBus: EventBus;
  private activeCoordinations: Map<string, CoordinationPlan> = new Map();

  constructor(agentManager: AgentManager, spawner: AgentSpawner) {
    this.agentManager = agentManager;
    this.spawner = spawner;
    this.groups = new GroupRegistry();
    this.eventBus = EventBus.getInstance();
  }

  get groupsRegistry(): GroupRegistry {
    return this.groups;
  }

  // ─── Decompose a goal into a coordination plan ────────────────────

  async decomposeGoal(goal: string, strategy: CoordinationStrategy = 'leader-follower'): Promise<CoordinationPlan> {
    const suggestedTeam = suggestTeamForGoal(goal);
    const planId = uuid();

    const plan: CoordinationPlan = {
      id: planId,
      strategy,
      agents: suggestedTeam,
      objective: goal,
      context: { goal, timestamp: Date.now() },
      subTasks: suggestedTeam.map((agentId) => ({
        agentId,
        task: `[${agentId}] Work on: ${goal.slice(0, 100)}`,
        context: { role: agentId, objective: goal },
      })),
    };

    // Set leader (first agent in the chain for sequential, planner/researcher for parallel)
    plan.leader = strategy === 'leader-follower' ? suggestedTeam[0] : undefined;

    this.activeCoordinations.set(planId, plan);
    this.log('info', `Decomposed goal into ${suggestedTeam.length}-agent ${strategy} plan`);

    return plan;
  }

  // ─── Execute a coordination plan ─────────────────────────────────

  async executePlan(plan: CoordinationPlan): Promise<SpawnResult[]> {
    this.log('info', `Executing ${plan.strategy} coordination: "${plan.objective.slice(0, 60)}..."`);

    switch (plan.strategy) {
      case 'broadcast':
        return this.executeBroadcast(plan);
      case 'round-robin':
        return this.executeRoundRobin(plan);
      case 'leader-follower':
        return this.executeLeaderFollower(plan);
      case 'consensus':
        return this.executeConsensus(plan);
      case 'auction':
        return this.executeAuction(plan);
      default:
        return this.executeLeaderFollower(plan);
    }
  }

  // ─── Broadcast Strategy: all agents work in parallel ─────────────

  private async executeBroadcast(plan: CoordinationPlan): Promise<SpawnResult[]> {
    const spawnPlan: SpawnPlan = {
      id: uuid(),
      name: `Broadcast: ${plan.objective.slice(0, 40)}`,
      batches: [
        {
          id: uuid(),
          tasks: plan.subTasks.map((st) => ({
            id: uuid(),
            agentType: st.agentId,
            task: st.task,
            context: { ...plan.context, ...st.context },
          })),
          parallel: true,
        },
      ],
    };

    return this.spawner.executePlan(spawnPlan);
  }

  // ─── Round-Robin Strategy: each agent takes a turn ──────────────

  private async executeRoundRobin(plan: CoordinationPlan): Promise<SpawnResult[]> {
    const batch: SpawnBatch = {
      id: uuid(),
      tasks: plan.subTasks.map((st, i) => ({
        id: uuid(),
        agentType: st.agentId,
        task: st.task,
        context: { ...plan.context, ...st.context },
        dependsOn: i > 0 ? [plan.subTasks[i - 1].agentId] : [],
      })),
      parallel: false,
    };

    const spawnPlan: SpawnPlan = {
      id: uuid(),
      name: `Round-Robin: ${plan.objective.slice(0, 40)}`,
      batches: [batch],
    };

    return this.spawner.executePlan(spawnPlan);
  }

  // ─── Leader-Follower Strategy: leader plans, followers execute ──

  private async executeLeaderFollower(plan: CoordinationPlan): Promise<SpawnResult[]> {
    if (!plan.leader) {
      plan.leader = plan.agents[0];
    }

    // Leader phase: plan the work
    const leaderResult = await this.spawner.spawnQuick([
      {
        agentType: plan.leader,
        task: `As team leader, create an execution plan for: ${plan.objective}. Identify what needs to be done and how to coordinate the team.`,
        context: { role: 'leader', team: plan.agents, ...plan.context },
      },
    ]);

    // Follower phase: execute in parallel
    const followers = plan.agents.filter((a) => a !== plan.leader);
    const followerTasks = followers.map((agentId) => ({
      agentType: agentId,
      task: `Execute your role on the team objective: ${plan.objective}`,
      context: { leaderOutput: leaderResult[0]?.output, teamObjective: plan.objective, ...plan.context },
    }));

    const followerResults = await this.spawner.spawnQuick(followerTasks);

    return [...leaderResult, ...followerResults];
  }

  // ─── Consensus Strategy: agents work independently, then compare ─

  private async executeConsensus(plan: CoordinationPlan): Promise<SpawnResult[]> {
    // All agents work independently in parallel
    const independentResults = await this.spawner.spawnQuick(
      plan.subTasks.map((st) => ({
        agentType: st.agentId,
        task: `Work independently on: ${st.task}. Produce your best output without consulting others.`,
        context: { ...plan.context, ...st.context, consensus: true },
      }))
    );

    // Synthesize results
    const synthesizer = this.agentManager.getAgent('analyst') || this.agentManager.getAgent('critic');
    if (synthesizer) {
      const synthesisResult = await synthesizer.execute({
        task: `Synthesize the following independent outputs into a unified consensus. Identify agreements, disagreements, and recommend the best path forward.`,
        context: { outputs: independentResults.map((r) => r.output), objective: plan.objective },
      });
      independentResults.push({
        taskId: 'synthesis',
        agentType: 'analyst',
        status: synthesisResult.status === 'success' ? 'success' : 'failure',
        output: synthesisResult.output,
        duration: 0,
      });
    }

    return independentResults;
  }

  // ─── Auction Strategy: agents bid, best wins ─────────────────────

  private async executeAuction(plan: CoordinationPlan): Promise<SpawnResult[]> {
    // All agents submit proposals
    const proposals = await this.spawner.spawnQuick(
      plan.subTasks.map((st) => ({
        agentType: st.agentId,
        task: `Submit a proposal/bid for: ${st.task}. Explain your approach, estimated effort, and why you're the best agent for this task.`,
        context: { ...plan.context, ...st.context, auction: true },
      }))
    );

    // Critic/leader selects best proposal
    const evaluator = this.agentManager.getAgent(plan.leader || 'critic');
    if (evaluator) {
      const selection = await evaluator.execute({
        task: `Review these proposals for: ${plan.objective}. Select the best one and explain why.`,
        context: { proposals: proposals.map((p) => ({ agent: p.agentType, output: p.output })) },
      });

      proposals.push({
        taskId: 'selection',
        agentType: plan.leader || 'critic',
        status: 'success',
        output: selection.output,
        duration: 0,
      });
    }

    return proposals;
  }

  // ─── Auto-coordinate: infer best strategy from goal ──────────────

  async autoCoordinate(goal: string): Promise<SpawnResult[]> {
    const plan = await this.decomposeGoal(goal, this.inferStrategy(goal));
    return this.executePlan(plan);
  }

  private inferStrategy(goal: string): CoordinationStrategy {
    const g = goal.toLowerCase();
    if (g.includes('research') || g.includes('explore') || g.includes('brainstorm')) return 'broadcast';
    if (g.includes('pipeline') || g.includes('process') || g.includes('workflow') || g.includes('build') || g.includes('develop')) return 'leader-follower';
    if (g.includes('choose') || g.includes('decide') || g.includes('select') || g.includes('which')) return 'consensus';
    if (g.includes('review') || g.includes('audit') || g.includes('check')) return 'auction';
    if (g.includes('serial') || g.includes('step') || g.includes('phase')) return 'round-robin';
    return 'leader-follower';
  }

  // ─── Get coordination status ────────────────────────────────────

  getActiveCoordination(planId: string): CoordinationPlan | undefined {
    return this.activeCoordinations.get(planId);
  }

  listActiveCoordinations(): CoordinationPlan[] {
    return Array.from(this.activeCoordinations.values());
  }

  // ─── Logging ────────────────────────────────────────────────────

  private log(level: string, message: string): void {
    const prefix = '[coordinator]';
    if (level === 'error') {
      console.error(`  ${txt.error('✗')} ${txt.dim(prefix)} ${message}`);
    } else if (level === 'warn') {
      console.warn(`  ${txt.warning('⚠')} ${txt.dim(prefix)} ${message}`);
    } else {
      console.log(`  ${txt.primary('▸')} ${txt.dim(prefix)} ${message}`);
    }
  }
}
