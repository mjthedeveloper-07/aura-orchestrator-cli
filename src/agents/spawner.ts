// ═══════════════════════════════════════════════════════════════════════════
// AURA — Multi-Agent Spawning Engine
// Spawns agents in parallel batches with dependency resolution
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { EventBus } from '../events/bus.js';
import { AgentManager } from './manager.js';
import { AgentResult } from './agent.js';
import { txt } from '../cli/ui/theme.js';
import { AgentGroup } from './group.js';

export interface SpawnTask {
  id: string;
  agentType: string;
  task: string;
  context?: Record<string, unknown>;
  dependsOn?: string[];
  priority?: 'low' | 'medium' | 'high' | 'critical';
  timeout?: number;
}

export interface SpawnBatch {
  id: string;
  tasks: SpawnTask[];
  parallel: boolean;
}

export interface SpawnResult {
  taskId: string;
  agentType: string;
  status: 'success' | 'failure' | 'partial' | 'timeout';
  output: unknown;
  duration: number;
  error?: string;
}

export interface SpawnPlan {
  id: string;
  name: string;
  batches: SpawnBatch[];
  description?: string;
}

export class AgentSpawner {
  private agentManager: AgentManager;
  private eventBus: EventBus;
  private activeSpawns: Map<string, SpawnResult[]> = new Map();
  private maxConcurrent: number;

  constructor(agentManager: AgentManager, maxConcurrent: number = 10) {
    this.agentManager = agentManager;
    this.eventBus = EventBus.getInstance();
    this.maxConcurrent = maxConcurrent;
  }

  // ─── Execute a spawn plan ──────────────────────────────────────────

  async executePlan(plan: SpawnPlan): Promise<SpawnResult[]> {
    const allResults: SpawnResult[] = [];
    const planId = plan.id || uuid();

    this.log('info', `Executing spawn plan: ${plan.name} (${plan.batches.length} batches)`);

    for (let i = 0; i < plan.batches.length; i++) {
      const batch = plan.batches[i];
      this.log('info', `Batch ${i + 1}/${plan.batches.length}: ${batch.tasks.length} tasks (${batch.parallel ? 'parallel' : 'sequential'})`);

      const batchResults = batch.parallel
        ? await this.executeParallelBatch(batch, planId)
        : await this.executeSequentialBatch(batch, planId);

      allResults.push(...batchResults);
    }

    this.activeSpawns.set(planId, allResults);
    return allResults;
  }

  // ─── Parallel batch execution ─────────────────────────────────────

  private async executeParallelBatch(batch: SpawnBatch, planId: string): Promise<SpawnResult[]> {
    // Check dependencies within this batch
    const taskMap = new Map(batch.tasks.map((t) => [t.id, t]));
    const ready: SpawnTask[] = [];
    const blocked: SpawnTask[] = [];

    for (const task of batch.tasks) {
      const deps = task.dependsOn || [];
      const hasUnmetDep = deps.some((depId) => {
        // If dependency is in this batch, check if it was completed in previous batches
        // For pure parallel, all deps should be in previous batches
        return taskMap.has(depId); // Dep is in same batch — can't be parallel
      });

      if (hasUnmetDep) {
        // This task depends on another task in the same batch
        // We'll handle it by running ready tasks first, then blocked
        blocked.push(task);
      } else {
        ready.push(task);
      }
    }

    const results: SpawnResult[] = [];

    // Fire all ready tasks in parallel
    if (ready.length > 0) {
      const parallelResults = await this.spawnConcurrent(ready, planId, batch.id);
      results.push(...parallelResults);
    }

    // Handle blocked tasks sequentially (they depend on each other)
    if (blocked.length > 0) {
      // Sort blocked tasks by dependency order
      const sorted = this.topologicalSortBlocked(blocked);
      for (const task of sorted) {
        const result = await this.spawnSingle(task, planId, batch.id);
        results.push(result);
      }
    }

    return results;
  }

  // ─── Sequential batch execution ───────────────────────────────────

  private async executeSequentialBatch(batch: SpawnBatch, planId: string): Promise<SpawnResult[]> {
    const results: SpawnResult[] = [];
    for (const task of batch.tasks) {
      const result = await this.spawnSingle(task, planId, batch.id);
      results.push(result);
    }
    return results;
  }

  // ─── Single agent spawn ──────────────────────────────────────────

  private async spawnSingle(task: SpawnTask, planId: string, batchId: string): Promise<SpawnResult> {
    const startTime = Date.now();
    const timeout = task.timeout || 60000;
    const spawnId = uuid();

    this.log('info', `Spawning ${task.agentType} for: ${task.task.slice(0, 60)}...`);

    const agent = this.agentManager.getAgent(task.agentType);
    if (!agent) {
      return {
        taskId: task.id,
        agentType: task.agentType,
        status: 'failure',
        output: null,
        duration: 0,
        error: `Agent '${task.agentType}' not found. Available: ${this.agentManager.listAgents().map((a) => a.id).join(', ')}`,
      };
    }

    try {
      const result = await this.executeWithTimeout(
        () => agent.execute({ task: task.task, context: task.context }),
        timeout
      );

      return {
        taskId: task.id,
        agentType: task.agentType,
        status: result.status === 'success' ? 'success' : result.status === 'partial' ? 'partial' : 'failure',
        output: result.output,
        duration: Date.now() - startTime,
        error: undefined,
      };
    } catch (err) {
      return {
        taskId: task.id,
        agentType: task.agentType,
        status: 'failure',
        output: null,
        duration: Date.now() - startTime,
        error: (err as Error).message,
      };
    }
  }

  // ─── Concurrent spawning with concurrency limit ───────────────────

  private async spawnConcurrent(tasks: SpawnTask[], planId: string, batchId: string): Promise<SpawnResult[]> {
    const results: SpawnResult[] = [];
    const queue = [...tasks];

    // Process in chunks of maxConcurrent
    while (queue.length > 0) {
      const chunk = queue.splice(0, this.maxConcurrent);
      const chunkResults = await Promise.all(
        chunk.map((task) => this.spawnSingle(task, planId, batchId))
      );
      results.push(...chunkResults);
    }

    return results;
  }

  // ─── Timeout wrapper ─────────────────────────────────────────────

  private async executeWithTimeout(
    fn: () => Promise<AgentResult>,
    timeoutMs: number
  ): Promise<AgentResult> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      fn()
        .then((result) => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch((err) => {
          clearTimeout(timer);
          reject(err);
        });
    });
  }

  // ─── Topological sort for blocked tasks ─────────────────────────

  private topologicalSortBlocked(tasks: SpawnTask[]): SpawnTask[] {
    const visited = new Set<string>();
    const result: SpawnTask[] = [];
    const taskMap = new Map(tasks.map((t) => [t.id, t]));

    function visit(task: SpawnTask) {
      if (visited.has(task.id)) return;
      visited.add(task.id);

      for (const dep of task.dependsOn || []) {
        const depTask = taskMap.get(dep);
        if (depTask) visit(depTask);
      }

      result.push(task);
    }

    for (const task of tasks) {
      visit(task);
    }

    return result;
  }

  // ─── Spawn an entire agent group ─────────────────────────────────

  async spawnGroup(group: AgentGroup): Promise<SpawnResult[]> {
    const plan: SpawnPlan = {
      id: uuid(),
      name: `Group: ${group.name}`,
      description: group.description,
      batches: [],
    };

    // Convert group to spawn plan
    const currentBatch: SpawnBatch = {
      id: uuid(),
      tasks: group.members.map((m) => ({
        id: uuid(),
        agentType: m,
        task: `Execute as part of ${group.name}: ${group.objective}`,
        context: { groupId: group.id, groupName: group.name, objective: group.objective },
        dependsOn: [],
      })),
      parallel: group.executionMode === 'parallel',
    };

    // Add dependency chain for sequential groups
    if (group.executionMode === 'sequential') {
      for (let i = 1; i < currentBatch.tasks.length; i++) {
        currentBatch.tasks[i].dependsOn = [currentBatch.tasks[i - 1].id];
      }
    }

    plan.batches.push(currentBatch);
    return this.executePlan(plan);
  }

  // ─── Quick spawn: fire multiple agents in parallel ───────────────

  async spawnQuick(tasks: { agentType: string; task: string; context?: Record<string, unknown> }[]): Promise<SpawnResult[]> {
    const plan: SpawnPlan = {
      id: uuid(),
      name: 'Quick Spawn',
      batches: [
        {
          id: uuid(),
          tasks: tasks.map((t) => ({
            id: uuid(),
            agentType: t.agentType,
            task: t.task,
            context: t.context,
            dependsOn: [],
          })),
          parallel: true,
        },
      ],
    };

    return this.executePlan(plan);
  }

  // ─── Status ─────────────────────────────────────────────────────

  getActiveSpawns(): Map<string, SpawnResult[]> {
    return new Map(this.activeSpawns);
  }

  getPlanResults(planId: string): SpawnResult[] | undefined {
    return this.activeSpawns.get(planId);
  }

  // ─── Logging ────────────────────────────────────────────────────

  private log(level: string, message: string): void {
    const prefix = '[spawner]';
    if (level === 'error') {
      console.error(`  ${txt.error('✗')} ${txt.dim(prefix)} ${message}`);
    } else if (level === 'warn') {
      console.warn(`  ${txt.warning('⚠')} ${txt.dim(prefix)} ${message}`);
    } else {
      console.log(`  ${txt.primary('▸')} ${txt.dim(prefix)} ${message}`);
    }
  }
}
