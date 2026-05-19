// ═══════════════════════════════════════════════════════════════════════════
// AURA — Master Orchestrator Core
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import {
  Goal, GoalDecomposition, GoalPriority, GoalStatus,
  TaskSpec, AgentConfig, AgentState, AgentMessage,
  WorkflowDefinition, WorkflowResult, WorkflowStatus,
  Event, MemoryEntry,
} from '../types.js';
import { EventBus } from '../events/bus.js';
import { AgentManager } from '../agents/manager.js';
import { WorkflowEngine } from '../workflow/engine.js';
import { MemoryStore } from '../memory/store.js';
import { ToolRegistry, ToolRouter } from '../tools/router.js';
import { AIRouter } from '../ai/router.js';
import { SecurityManager } from '../security/auth.js';
import { ReasoningEngine } from './reasoning.js';
import { SkillRegistry } from '../skills/registry.js';
import { registerDefaultSkills } from '../skills/register.js';
import { loadEnvironment, getApiStatusSummary, hasAnyAIProvider } from '../config/env.js';
import { getOAuthManager, OAuthManager } from '../security/oauth.js';
import { AgentSpawner } from '../agents/spawner.js';
import { AgentCoordinator } from '../agents/coordinator.js';
import { getSettings, SettingsManager } from '../cli/ui/settings.js';
import { runECCImport } from '../integrations/ecc-importer/index.js';
import { ECCSkill } from '../integrations/ecc-importer/ecc-skill.js';
import { txt, neonBox, hologramGrad, auraBanner } from '../cli/ui/theme.js';

interface ECCAgentRecord {
  config: AgentConfig;
  importedAt: number;
}

export class MasterOrchestrator {
  public readonly eventBus: EventBus;
  public readonly agentManager: AgentManager;
  public readonly workflowEngine: WorkflowEngine;
  public readonly memory: MemoryStore;
  public readonly tools: ToolRegistry;
  public readonly toolRouter: ToolRouter;
  public readonly ai: AIRouter;
  public readonly security: SecurityManager;
  public readonly reasoning: ReasoningEngine;
  public readonly skills: SkillRegistry;
  public readonly oauth: OAuthManager;
  public readonly spawner: AgentSpawner;
  public readonly coordinator: AgentCoordinator;
  public readonly settings: SettingsManager;

  private goals: Map<string, Goal> = new Map();
  private activeWorkflows: Map<string, WorkflowResult> = new Map();
  private eccAgents: Map<string, ECCAgentRecord> = new Map();
  private startTime: number;
  private running: boolean = false;
  private config: OrchestratorConfig;

  constructor(config?: Partial<OrchestratorConfig>) {
    this.config = {
      maxConcurrentAgents: 10,
      maxRetries: 3,
      defaultModel: 'gpt-4',
      logLevel: 'info',
      autonomousMode: true,
      ...config,
    };

    this.startTime = Date.now();
    this.eventBus = EventBus.getInstance();
    this.memory = new MemoryStore();
    this.tools = new ToolRegistry();
    this.toolRouter = new ToolRouter(this.tools);
    this.ai = new AIRouter();
    this.security = new SecurityManager();
    this.reasoning = new ReasoningEngine(this.ai, this.memory);
    this.skills = new SkillRegistry();
    this.oauth = getOAuthManager();
    this.agentManager = new AgentManager(this.eventBus, this.memory, this.toolRouter, this.ai);
    this.spawner = new AgentSpawner(this.agentManager, this.config.maxConcurrentAgents);
    this.coordinator = new AgentCoordinator(this.agentManager, this.spawner);
    this.settings = getSettings();
    this.workflowEngine = new WorkflowEngine(this.agentManager, this.memory, this.eventBus);

    this.setupEventHandlers();
    this.registerDefaultSkills();
  }

  private registerDefaultSkills(): void {
    registerDefaultSkills(this.skills);
  }

  private setupEventHandlers(): void {
    this.eventBus.on('goal:created', (event: Event) => {
      const goal = event.data as Goal;
      this.log('info', `Goal created: ${goal.description.slice(0, 60)}...`);
    });

    this.eventBus.on('goal:completed', (event: Event) => {
      const goal = event.data as Goal;
      this.log('info', `✅ Goal completed: ${goal.description.slice(0, 60)}...`);
    });

    this.eventBus.on('workflow:failed', (event: Event) => {
      const result = event.data as WorkflowResult;
      this.log('error', `Workflow failed: ${result.name} - ${result.error || 'Unknown error'}`);
    });

    this.eventBus.on('agent:error', (event: Event) => {
      const msg = event.data as { agentId: string; error: string };
      this.log('error', `Agent ${msg.agentId} error: ${msg.error}`);
    });
  }

  // ─── Goal Management ─────────────────────────────────────────────────

  async submitGoal(
    description: string,
    priority: GoalPriority = 'medium',
    constraints?: string[]
  ): Promise<Goal> {
    const goal: Goal = {
      id: uuid(),
      description,
      priority,
      status: 'pending',
      constraints,
      subGoals: [],
      assignedAgents: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.goals.set(goal.id, goal);
    await this.eventBus.emit('goal:created', goal, 'orchestrator', 'medium');

    if (this.config.autonomousMode) {
      this.processGoal(goal.id).catch((err) => {
        this.log('error', `Goal processing failed: ${err.message}`);
      });
    }

    return goal;
  }

  async processGoal(goalId: string): Promise<void> {
    const goal = this.goals.get(goalId);
    if (!goal) throw new Error(`Goal ${goalId} not found`);

    // 1. Analyze & decompose
    goal.status = 'analyzing';
    await this.eventBus.emit('goal:decomposed', { goalId, status: 'analyzing' }, 'orchestrator', 'medium');

    const decomposition = await this.reasoning.decomposeGoal(goal);

    if (decomposition.subTasks.length === 0) {
      goal.status = 'completed';
      goal.completedAt = Date.now();
      await this.eventBus.emit('goal:completed', goal, 'orchestrator', 'medium');
      return;
    }

    // 2. Plan execution
    goal.status = 'planning';
    goal.subGoals = decomposition.subTasks.map((t) => ({
      id: t.id,
      description: t.description,
      priority: t.priority,
      status: 'pending' as GoalStatus,
      subGoals: [],
      assignedAgents: [t.agentType],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }));

    // 3. Assign and execute
    goal.status = 'executing';
    const executionPlan = this.buildExecutionPlan(decomposition.subTasks);

    for (const batch of executionPlan) {
      const promises = batch.map((task) =>
        this.executeTask(task, goal.id).catch((err) => ({
          taskId: task.id,
          status: 'failed' as const,
          error: err.message,
        }))
      );
      await Promise.all(promises);
    }

    // 4. Review & validate
    goal.status = 'reviewing';
    const allTasks = Array.from(goal.subGoals);
    const allCompleted = allTasks.every((t) => t.status === 'completed');
    const someFailed = allTasks.some((t) => t.status === 'failed');

    if (allCompleted) {
      goal.status = 'completed';
      goal.completedAt = Date.now();
      await this.eventBus.emit('goal:completed', goal, 'orchestrator', 'medium');
    } else if (someFailed) {
      // Attempt recovery for failed tasks
      const failed = allTasks.filter((t) => t.status === 'failed');
      this.log('warn', `${failed.length} tasks failed, attempting recovery...`);

      for (const task of failed) {
        task.status = 'pending';
        await this.executeTask(
          { id: task.id, description: task.description, agentType: 'recovery', priority: 'high', estimatedDuration: 0, dependencies: [], expectedOutput: '' },
          goal.id
        ).catch(() => {
          task.status = 'failed';
        });
      }

      const recovered = failed.every((t) => t.status === 'completed');
      if (recovered) {
        goal.status = 'completed';
        goal.completedAt = Date.now();
      } else {
        goal.status = 'failed';
      }
      await this.eventBus.emit('goal:completed', goal, 'orchestrator', 'medium');
    }
  }

  private buildExecutionPlan(tasks: TaskSpec[]): TaskSpec[][] {
    const plan: TaskSpec[][] = [];
    const assigned = new Set<string>();
    const remaining = [...tasks];

    while (remaining.length > 0) {
      const batch = remaining.filter((t) =>
        t.dependencies.every((d) => assigned.has(d))
      );

      if (batch.length === 0) {
        // Circular dependency or all remaining have unmet deps
        batch.push(remaining[0]);
      }

      batch.forEach((t) => {
        assigned.add(t.id);
        remaining.splice(remaining.indexOf(t), 1);
      });

      plan.push(batch);
    }

    return plan;
  }

  private async executeTask(
    task: TaskSpec,
    goalId: string
  ): Promise<{ taskId: string; status: string; error?: string }> {
    const agent = this.agentManager.getAgent(task.agentType);
    if (!agent) {
      return { taskId: task.id, status: 'failed', error: `No agent for type: ${task.agentType}` };
    }

    try {
      const result = await agent.execute({
        task: task.description,
        context: { goalId, taskId: task.id, constraints: task.constraints },
      });

      // Store result in memory
      await this.memory.store(
        { taskId: task.id, result: result.output, agent: task.agentType },
        'short-term',
        { tags: ['task-result', goalId], importance: 5 }
      );

      // Update sub-goal status
      const subGoal = this.goals.get(goalId)?.subGoals.find((g) => g.id === task.id);
      if (subGoal) {
        subGoal.status = result.status === 'success' ? 'completed' : 'failed';
      }

      return { taskId: task.id, status: result.status };
    } catch (err) {
      return { taskId: task.id, status: 'failed', error: (err as Error).message };
    }
  }

  // ─── Workflow Management ─────────────────────────────────────────────

  async runWorkflow(workflowId: string, context?: Record<string, unknown>): Promise<WorkflowResult> {
    this.log('info', `Starting workflow: ${workflowId}`);
    const result = await this.workflowEngine.execute(workflowId, context);
    this.activeWorkflows.set(result.workflowId, result);
    return result;
  }

  registerWorkflow(workflow: WorkflowDefinition): void {
    this.workflowEngine.register(workflow);
  }

  // ─── System Management ───────────────────────────────────────────────

  async startup(): Promise<void> {
    this.running = true;
    this.log('info', 'AURA starting up...');

    // Initialize subsystems
    await this.security.createSession(['*'], ['admin'], 'system');

    // Check API connectivity
    const env = loadEnvironment();
    const aiProviders = ['anthropic', 'openai', 'gemini', 'nvidia'].filter(
      (p) => env[p as keyof typeof env] && (env[p as keyof typeof env] as { available: boolean }).available
    );
    const ollamaAvailable = await this.ai.isOllamaAvailable();

    if (aiProviders.length > 0) {
      this.log('info', `AI providers available: ${aiProviders.join(', ')}`);
    } else if (ollamaAvailable) {
      this.log('info', 'Using local Ollama as AI provider (no cloud keys configured).');
    } else {
      this.log('info', 'No AI provider detected — running in simulated mode. Configure .env or start Ollama.');
    }

    if (env.github.available) {
      this.log('info', 'GitHub API: connected');
    }

    if (env.tavily.available) {
      this.log('info', 'Tavily Search API: connected');
    }

    // Show OAuth status
    const oauthStatus = this.oauth.getStatus();
    const activeOAuth = oauthStatus.filter((s) => s.connected);
    if (activeOAuth.length > 0) {
      this.log('info', `OAuth sessions: ${activeOAuth.map((s) => s.provider).join(', ')}`);
    }

    // Import ECC agents, skills, and commands
    const eccResult = runECCImport();
    if (eccResult.agentConfigs.length > 0) {
      let eccAgentsLoaded = 0;
      for (const config of eccResult.agentConfigs) {
        const existing = this.agentManager.getAgent(config.id)
          || this.agentManager.getAgent(config.role as string);
        if (existing) continue;
        this.eccAgents.set(config.id, { config, importedAt: Date.now() });
        eccAgentsLoaded++;
      }
      if (eccAgentsLoaded > 0) {
        this.log('info', `ECC: ${eccAgentsLoaded} new agent types registered (${eccResult.agentConfigs.length} total found)`);
      }
    }
    if (eccResult.skillContents.length > 0) {
      let eccSkillsLoaded = 0;
      for (const skillData of eccResult.skillContents) {
        const existing = this.skills.get(`ecc-${skillData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`);
        if (existing) continue;
        const eccSkill = new ECCSkill(skillData.name, skillData.description, skillData.content);
        this.skills.register(eccSkill);
        eccSkillsLoaded++;
      }
      this.log('info', `ECC: ${eccSkillsLoaded} skills loaded into registry (${eccResult.skillContents.length} total found)`);
    }

    this.log('info', `System ready. ${this.agentManager.getAgentCount()} agents, ${this.workflowEngine.count()} workflows, ${this.skills.count()} skills`);

    await this.eventBus.emit('system:startup', {
      agents: this.agentManager.getAgentCount(),
      workflows: this.workflowEngine.count(),
      uptime: 0,
      apiProviders: aiProviders,
      simulatedMode: aiProviders.length === 0,
    }, 'orchestrator', 'high');
  }

  async shutdown(): Promise<void> {
    this.running = false;
    await this.eventBus.emit('system:shutdown', { uptime: Date.now() - this.startTime }, 'orchestrator', 'high');
    this.log('info', 'AURA shutting down...');
  }

  getSystemStatus() {
    const agentStats = this.agentManager.getStats();
    return {
      uptime: Date.now() - this.startTime,
      running: this.running,
      agents: agentStats,
      workflows: {
        total: this.workflowEngine.count(),
        active: this.activeWorkflows.size,
        completed: Array.from(this.activeWorkflows.values()).filter((w) => w.status === 'completed').length,
        failed: Array.from(this.activeWorkflows.values()).filter((w) => w.status === 'failed').length,
      },
      goals: {
        total: this.goals.size,
        pending: Array.from(this.goals.values()).filter((g) => g.status === 'pending' || g.status === 'executing').length,
        completed: Array.from(this.goals.values()).filter((g) => g.status === 'completed').length,
        failed: Array.from(this.goals.values()).filter((g) => g.status === 'failed').length,
      },
      memory: this.memory.getStats(),
      skills: this.skills.getStats(),
      aiCost: this.ai.getUsageStats(),
      security: this.security.getStats(),
      config: this.config,
    };
  }

  getGoal(goalId: string): Goal | undefined {
    return this.goals.get(goalId);
  }

  listGoals(status?: GoalStatus): Goal[] {
    const all = Array.from(this.goals.values());
    return status ? all.filter((g) => g.status === status) : all;
  }

  private log(level: string, message: string): void {
    if (level === 'error') {
      console.error(`  ${txt.error('✗')} ${txt.dim('[orchestrator]')} ${message}`);
    } else if (level === 'warn') {
      console.warn(`  ${txt.warning('⚠')} ${txt.dim('[orchestrator]')} ${message}`);
    } else {
      console.log(`  ${txt.primary('▸')} ${txt.dim('[orchestrator]')} ${message}`);
    }
  }
}

export interface OrchestratorConfig {
  maxConcurrentAgents: number;
  maxRetries: number;
  defaultModel: string;
  logLevel: string;
  autonomousMode: boolean;
}
