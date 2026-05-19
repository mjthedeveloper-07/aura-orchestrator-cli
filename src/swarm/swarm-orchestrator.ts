// ═══════════════════════════════════════════════════════════════════════════
// AURA — Swarm Orchestrator
// Manages multi-agent swarm execution lifecycle with parallel sub-agents
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { EventBus } from '../events/bus.js';
import { AgentManager } from '../agents/manager.js';
import { AgentSpawner } from '../agents/spawner.js';
import { TaskDecomposer } from './task-decomposer.js';
import { txt } from '../cli/ui/theme.js';
import {
  SwarmConfig, SwarmDecomposition, SwarmTask, SwarmResult,
  SwarmTaskResult, SwarmLifecycle, SwarmProgressReport, SwarmPhase,
} from './types.js';

export class SwarmOrchestrator {
  private activeSwarms: Map<string, SwarmLifecycle> = new Map();
  private eventBus: EventBus;
  private agentManager: AgentManager;
  private spawner: AgentSpawner;
  private decomposer: TaskDecomposer;
  private MAX_CONCURRENT = 10;

  constructor(agentManager: AgentManager, spawner: AgentSpawner) {
    this.agentManager = agentManager;
    this.spawner = spawner;
    this.decomposer = new TaskDecomposer();
    this.eventBus = EventBus.getInstance();
  }

  /**
   * Launch a new swarm execution
   */
  async launchSwarm(
    objective: string,
    strategy: SwarmConfig['strategy'] = 'hybrid',
    context?: Record<string, unknown>
  ): Promise<SwarmLifecycle> {
    const config: SwarmConfig = {
      id: uuid(),
      name: `Swarm: ${objective.slice(0, 50)}`,
      objective,
      maxConcurrent: this.MAX_CONCURRENT,
      strategy,
      coordinationMode: 'leader-follower',
      completionThreshold: 0.8,
      timeout: 300000,
      retryOnFailure: true,
      maxRetries: 2,
      context,
    };

    this.log('info', `🚀 Launching swarm: "${objective.slice(0, 80)}..."`);
    this.log('info', `   Strategy: ${strategy} | Max concurrent: ${this.MAX_CONCURRENT}`);

    // Decompose the objective into tasks
    const decomposition = this.decomposer.decompose(config);

    const lifecycle: SwarmLifecycle = {
      config,
      decomposition,
      result: {
        swarmId: config.id,
        name: config.name,
        objective: config.objective,
        status: 'running',
        startedAt: Date.now(),
        taskResults: new Map(),
        aggregatedOutput: null,
        summary: '',
        metrics: {
          totalTasks: decomposition.tasks.length,
          completedTasks: 0,
          failedTasks: 0,
          skippedTasks: 0,
          totalDuration: 0,
          successRate: 0,
        },
      },
      currentPhase: 0,
      phaseStates: new Map(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    // Initialize phase states
    for (const phase of decomposition.phases) {
      lifecycle.phaseStates.set(phase.id, 'pending');
    }

    this.activeSwarms.set(config.id, lifecycle);

    // Execute phases asynchronously
    this.executeSwarm(lifecycle).catch(err => {
      this.log('error', `Swarm ${lifecycle.config.id.slice(0, 8)} failed: ${err.message}`);
      lifecycle.result.status = 'failed';
      lifecycle.result.summary = `Failed: ${err.message}`;
    });

    return lifecycle;
  }

  /**
   * Execute swarm phases in sequence
   */
  private async executeSwarm(lifecycle: SwarmLifecycle): Promise<void> {
    const { decomposition, config } = lifecycle;

    for (let i = 0; i < decomposition.phases.length; i++) {
      const phase = decomposition.phases[i];
      lifecycle.currentPhase = i;
      lifecycle.phaseStates.set(phase.id, 'running');

      this.log('info', `\n   ═══ Phase ${i + 1}/${decomposition.phases.length}: ${phase.name} ═══`);
      this.log('info', `   ${phase.description}`);
      this.log('info', `   ${phase.tasks.length} tasks | ${phase.parallel ? '⚡ PARALLEL' : '→ SEQUENTIAL'}\n`);

      // Get tasks for this phase
      const phaseTasks = decomposition.tasks.filter(t => phase.tasks.includes(t.id));
      const taskResults = await this.executePhase(phase, phaseTasks, lifecycle);

      // Store results
      for (const result of taskResults) {
        lifecycle.result.taskResults.set(result.taskId, result);
      }

      // Update metrics
      lifecycle.result.metrics.completedTasks = lifecycle.result.metrics.completedTasks + taskResults.filter(r => r.status === 'success').length;
      lifecycle.result.metrics.failedTasks = lifecycle.result.metrics.failedTasks + taskResults.filter(r => r.status === 'failure').length;
      lifecycle.result.metrics.skippedTasks = lifecycle.result.metrics.skippedTasks + taskResults.filter(r => r.status === 'skipped').length;

      // Check if phase completed successfully
      const successRate = taskResults.filter(r => r.status === 'success').length / taskResults.length;
      if (successRate >= config.completionThreshold || phase.parallel) {
        lifecycle.phaseStates.set(phase.id, 'completed');
        this.log('success', `   ✓ Phase "${phase.name}" complete (${Math.round(successRate * 100)}% success)\n`);
      } else {
        lifecycle.phaseStates.set(phase.id, 'failed');
        this.log('error', `   ✗ Phase "${phase.name}" failed (${Math.round(successRate * 100)}% success)\n`);

        if (!config.retryOnFailure) {
          lifecycle.result.status = 'failed';
          lifecycle.result.completedAt = Date.now();
          lifecycle.result.summary = `Failed at phase ${i + 1}: ${phase.name}`;
          lifecycle.result.metrics.totalDuration = Date.now() - lifecycle.result.startedAt;
          return;
        }
      }

      lifecycle.updatedAt = Date.now();
    }

    // Complete
    lifecycle.result.status = lifecycle.result.metrics.failedTasks === 0 ? 'completed' : 'partial';
    lifecycle.result.completedAt = Date.now();
    lifecycle.result.metrics.totalDuration = lifecycle.result.completedAt - lifecycle.result.startedAt;
    lifecycle.result.metrics.successRate = lifecycle.result.metrics.totalTasks > 0
      ? lifecycle.result.metrics.completedTasks / lifecycle.result.metrics.totalTasks
      : 0;

    const totalTasks = lifecycle.result.metrics.totalTasks;
    const done = lifecycle.result.metrics.completedTasks;
    const failed = lifecycle.result.metrics.failedTasks;

    lifecycle.result.summary = `${done}/${totalTasks} tasks completed` +
      (failed > 0 ? ` (${failed} failed)` : '') +
      ` in ${(lifecycle.result.metrics.totalDuration / 1000).toFixed(1)}s`;

    this.log('success', `\n   ═══ SWARM COMPLETE ═══`);
    this.log('info', `   ${lifecycle.result.summary}\n`);

    // Aggregate output
    lifecycle.result.aggregatedOutput = this.aggregateResults(lifecycle);
  }

  /**
   * Execute a single phase (parallel or sequential)
   */
  private async executePhase(
    phase: SwarmPhase,
    tasks: SwarmTask[],
    lifecycle: SwarmLifecycle
  ): Promise<SwarmTaskResult[]> {
    if (tasks.length === 0) return [];

    if (phase.parallel) {
      return this.executeParallel(tasks, lifecycle);
    } else {
      return this.executeSequential(tasks, lifecycle);
    }
  }

  /**
   * Execute tasks in parallel
   */
  private async executeParallel(tasks: SwarmTask[], lifecycle: SwarmLifecycle): Promise<SwarmTaskResult[]> {
    // Execute all tasks at once (they're independent)
    const spawnable = tasks.filter(t => t.status === 'pending' || t.status === 'assigned');
    const results: SwarmTaskResult[] = [];

    // Mark all as running
    for (const task of spawnable) {
      task.status = 'running';
      task.startedAt = Date.now();
    }

    // Execute in parallel
    const promises = spawnable.map(task => this.executeSingleTask(task, lifecycle));
    const settled = await Promise.allSettled(promises);

    for (let i = 0; i < settled.length; i++) {
      const result = settled[i];
      const task = spawnable[i];
      if (result.status === 'fulfilled') {
        results.push(result.value);
        task.status = result.value.status === 'success' ? 'completed' : 'failed';
        task.result = result.value.output;
        task.completedAt = Date.now();
      } else {
        results.push({
          taskId: task.id,
          agentType: task.agentType,
          status: 'failure',
          output: null,
          duration: 0,
          error: result.reason?.message || 'Unknown error',
        });
        task.status = 'failed';
        task.error = result.reason?.message || 'Unknown error';
        task.completedAt = Date.now();
      }
    }

    return results;
  }

  /**
   * Execute tasks sequentially
   */
  private async executeSequential(tasks: SwarmTask[], lifecycle: SwarmLifecycle): Promise<SwarmTaskResult[]> {
    const results: SwarmTaskResult[] = [];
    for (const task of tasks) {
      task.status = 'running';
      task.startedAt = Date.now();
      const result = await this.executeSingleTask(task, lifecycle);
      task.status = result.status === 'success' ? 'completed' : 'failed';
      task.result = result.output;
      task.error = result.error;
      task.completedAt = Date.now();
      results.push(result);
    }
    return results;
  }

  /**
   * Execute a single task via the agent spawner
   */
  private async executeSingleTask(task: SwarmTask, lifecycle: SwarmLifecycle): Promise<SwarmTaskResult> {
    const startTime = Date.now();
    const agentType = task.agentType;

    this.log('info', `   ▸ [${agentType}] ${task.description.slice(0, 60)}...`);

    const agent = this.agentManager.getAgent(agentType);
    if (!agent) {
      this.log('error', `   ✗ Agent "${agentType}" not found`);
      return {
        taskId: task.id,
        agentType,
        status: 'failure',
        output: null,
        duration: 0,
        error: `Agent "${agentType}" not found. Available: ${this.agentManager.listAgents().map(a => a.id).join(', ')}`,
      };
    }

    try {
      const result = await agent.execute({
        task: task.description,
        context: {
          ...lifecycle.config.context,
          ...task.context,
          swarmId: lifecycle.config.id,
          swarmObjective: lifecycle.config.objective,
          phase: lifecycle.currentPhase,
        },
      });

      const duration = Date.now() - startTime;
      this.log('info', `   ✓ [${agentType}] completed in ${(duration / 1000).toFixed(1)}s`);

      return {
        taskId: task.id,
        agentType,
        status: result.status === 'success' ? 'success' : result.status === 'partial' ? 'partial' : 'failure',
        output: result.output,
        duration,
      };
    } catch (err) {
      const duration = Date.now() - startTime;
      this.log('error', `   ✗ [${agentType}] failed: ${(err as Error).message}`);

      if (lifecycle.config.retryOnFailure && (task.completedAt || 0) < lifecycle.config.maxRetries) {
        this.log('info', `   ↻ Retrying [${agentType}]...`);
        return this.executeSingleTask(task, lifecycle);
      }

      return {
        taskId: task.id,
        agentType,
        status: 'failure',
        output: null,
        duration,
        error: (err as Error).message,
      };
    }
  }

  /**
   * Aggregate all task results into a coherent output
   */
  private aggregateResults(lifecycle: SwarmLifecycle): Record<string, unknown> {
    const result: Record<string, unknown> = {};

    for (const phase of lifecycle.decomposition.phases) {
      const phaseResults: Record<string, unknown> = {};
      for (const taskId of phase.tasks) {
        const taskResult = lifecycle.result.taskResults.get(taskId);
        const task = lifecycle.decomposition.tasks.find(t => t.id === taskId);
        if (taskResult && task) {
          phaseResults[task.agentType] = {
            status: taskResult.status,
            output: taskResult.output,
            duration: taskResult.duration,
            error: taskResult.error,
          };
        }
      }
      result[phase.name] = phaseResults;
    }

    result.metrics = {
      totalTasks: lifecycle.result.metrics.totalTasks,
      completedTasks: lifecycle.result.metrics.completedTasks,
      failedTasks: lifecycle.result.metrics.failedTasks,
      successRate: lifecycle.result.metrics.successRate,
      totalDuration: lifecycle.result.metrics.totalDuration,
    };

    return result;
  }

  /**
   * Get current progress report for a swarm
   */
  getProgressReport(swarmId: string): SwarmProgressReport | null {
    const lifecycle = this.activeSwarms.get(swarmId);
    if (!lifecycle) return null;

    const currentPhase = lifecycle.decomposition.phases[lifecycle.currentPhase];
    const totalTasks = lifecycle.decomposition.tasks.length;
    const completedTasks = lifecycle.decomposition.tasks.filter(t => t.status === 'completed').length;
    const runningTasks = lifecycle.decomposition.tasks.filter(t => t.status === 'running').map(t => t.description);
    const pendingTasks = lifecycle.decomposition.tasks.filter(t => t.status === 'pending').map(t => t.description);
    const failedTasks = lifecycle.decomposition.tasks.filter(t => t.status === 'failed').map(t => t.description);

    return {
      swarmId,
      phase: currentPhase?.name || 'completed',
      phaseProgress: currentPhase
        ? lifecycle.decomposition.tasks.filter(t => currentPhase.tasks.includes(t.id) && (t.status === 'completed' || t.status === 'failed')).length / currentPhase.tasks.length
        : 1,
      taskProgress: lifecycle.result.metrics.totalTasks > 0
        ? lifecycle.result.metrics.completedTasks / lifecycle.result.metrics.totalTasks
        : 0,
      completedTasks: lifecycle.decomposition.tasks.filter(t => t.status === 'completed').map(t => t.description),
      runningTasks,
      pendingTasks,
      failedTasks,
      estimatedRemaining: (totalTasks - completedTasks) * 30000,
      currentSummary: lifecycle.result.summary || `Phase ${lifecycle.currentPhase + 1}/${lifecycle.decomposition.phases.length}: ${currentPhase?.name || 'Complete'}`,
    };
  }

  /**
   * List active swarms
   */
  listActiveSwarms(): SwarmLifecycle[] {
    return Array.from(this.activeSwarms.values());
  }

  /**
   * Get a specific swarm's lifecycle
   */
  getSwarm(swarmId: string): SwarmLifecycle | undefined {
    return this.activeSwarms.get(swarmId);
  }

  /**
   * Wait for a swarm to complete
   */
  async waitForCompletion(swarmId: string, pollIntervalMs: number = 1000): Promise<SwarmResult> {
    return new Promise((resolve) => {
      const check = () => {
        const lifecycle = this.activeSwarms.get(swarmId);
        if (!lifecycle) {
          resolve({
            swarmId,
            name: 'Unknown',
            objective: '',
            status: 'failed',
            startedAt: Date.now(),
            taskResults: new Map(),
            aggregatedOutput: null,
            summary: 'Swarm not found',
            metrics: { totalTasks: 0, completedTasks: 0, failedTasks: 0, skippedTasks: 0, totalDuration: 0, successRate: 0 },
          });
          return;
        }
        if (lifecycle.result.status !== 'running') {
          resolve(lifecycle.result);
        } else {
          setTimeout(check, pollIntervalMs);
        }
      };
      check();
    });
  }

  /**
   * Generate a swarm execution report
   */
  generateReport(swarmId: string): string {
    const lifecycle = this.activeSwarms.get(swarmId);
    if (!lifecycle) return 'Swarm not found';

    const { result, decomposition, config } = lifecycle;
    const lines: string[] = [];

    lines.push(`╔══════════════════════════════════════════════════════════════╗`);
    lines.push(`║               SWARM EXECUTION REPORT                       ║`);
    lines.push(`╚══════════════════════════════════════════════════════════════╝`);
    lines.push('');
    lines.push(`  Swarm ID  : ${config.id.slice(0, 8)}...`);
    lines.push(`  Objective : ${config.objective}`);
    lines.push(`  Status    : ${result.status.toUpperCase()}`);
    lines.push(`  Strategy  : ${config.strategy}`);
    lines.push(`  Duration  : ${(result.metrics.totalDuration / 1000).toFixed(1)}s`);
    lines.push('');
    lines.push(`  ┌─ Tasks Summary ──────────────────────────────────────`);
    lines.push(`  │  Total     : ${result.metrics.totalTasks}`);
    lines.push(`  │  Completed : ${result.metrics.completedTasks} ✓`);
    lines.push(`  │  Failed    : ${result.metrics.failedTasks} ${result.metrics.failedTasks > 0 ? '✗' : '✓'}`);
    lines.push(`  │  Skipped   : ${result.metrics.skippedTasks}`);
    lines.push(`  │  Success   : ${(result.metrics.successRate * 100).toFixed(0)}%`);
    lines.push(`  └──────────────────────────────────────────────────────`);
    lines.push('');

    // Phase details
    for (let i = 0; i < decomposition.phases.length; i++) {
      const phase = decomposition.phases[i];
      const state = lifecycle.phaseStates.get(phase.id) || 'pending';
      const icon = state === 'completed' ? '✓' : state === 'running' ? '▶' : state === 'failed' ? '✗' : '○';

      lines.push(`  ${icon} Phase ${i + 1}: ${phase.name} (${state})`);
      for (const taskId of phase.tasks) {
        const task = decomposition.tasks.find(t => t.id === taskId);
        const taskResult = result.taskResults.get(taskId);
        if (task) {
          const taskIcon = taskResult?.status === 'success' ? '✓' : taskResult?.status === 'failure' ? '✗' : taskResult?.status === 'partial' ? '~' : '○';
          lines.push(`     ${taskIcon} [${task.agentType}] ${task.description.slice(0, 60)}`);
          if (taskResult?.duration) {
            lines.push(`        ${(taskResult.duration / 1000).toFixed(1)}s`);
          }
          if (taskResult?.error) {
            lines.push(`        Error: ${taskResult.error.slice(0, 100)}`);
          }
        }
      }
      lines.push('');
    }

    lines.push(`  Summary: ${result.summary}`);
    lines.push('');

    return lines.join('\n');
  }

  /**
   * Format a compact swarm status line
   */
  formatCompactStatus(): string {
    const swarms = this.listActiveSwarms();
    if (swarms.length === 0) return '';

    const active = swarms.filter(s => s.result.status === 'running').length;
    const completed = swarms.filter(s => s.result.status === 'completed').length;
    const failed = swarms.filter(s => s.result.status === 'failed').length;

    return `Swarms: ${active} active | ${completed} completed | ${failed} failed`;
  }

  /**
   * Clean up completed swarms
   */
  cleanupOldSwarms(maxAge: number = 3600000): void {
    const now = Date.now();
    for (const [id, lifecycle] of this.activeSwarms) {
      if (lifecycle.result.completedAt && (now - lifecycle.result.completedAt) > maxAge) {
        this.activeSwarms.delete(id);
      }
    }
  }

  private log(level: string, message: string): void {
    const prefix = '[swarm]';
    if (level === 'error') console.error(`  ${txt.error('✗')} ${txt.dim(prefix)} ${message}`);
    else if (level === 'warn') console.warn(`  ${txt.warning('⚠')} ${txt.dim(prefix)} ${message}`);
    else if (level === 'success') console.log(`  ${txt.success('✓')} ${txt.dim(prefix)} ${message}`);
    else console.log(`  ${txt.primary('▸')} ${txt.dim(prefix)} ${message}`);
  }
}
