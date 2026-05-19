// ═══════════════════════════════════════════════════════════════════════════
// AURA — Spawner Integration Tests (End-to-End)
// Tests the full spawnQuick→executePlan→spawnSingle→agent.execute chain
// using real AgentSpawner, AgentManager, and agent instances (simulated AI)
// ═══════════════════════════════════════════════════════════════════════════

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ─── Global Mocks ─────────────────────────────────────────────────────
// These must be declared before any imports to ensure modules load with mocks

vi.mock('../config/env.js', () => ({
  loadEnvironment: vi.fn(() => ({
    anthropic: { apiKey: '', available: false },
    openai: { apiKey: '', available: false },
    gemini: { apiKey: '', available: false },
    openrouter: { apiKey: '', available: false },
    groq: { apiKey: '', available: false },
    github: { token: '', available: false },
    tavily: { apiKey: '', available: false },
    ollama: { available: false },
    defaultModel: 'simulated',
    logLevel: 'info',
    autonomous: false,
  })),
  getEnv: vi.fn(() => ({
    anthropic: { apiKey: '', available: false },
    openai: { apiKey: '', available: false },
    gemini: { apiKey: '', available: false },
    openrouter: { apiKey: '', available: false },
    groq: { apiKey: '', available: false },
    github: { token: '', available: false },
    tavily: { apiKey: '', available: false },
  })),
  hasAnyAIProvider: vi.fn(() => false),
}));

vi.mock('../ai/providers/ollama.js', () => ({
  getOllamaProvider: vi.fn(() => ({
    isAvailable: vi.fn(() => false),
    getBaseUrl: vi.fn(() => 'http://localhost:11434'),
    listAvailableModels: vi.fn(async () => []),
    pullModel: vi.fn(async () => true),
    complete: vi.fn(async () => ({
      content: 'Mocked Ollama response for test',
      usage: { promptTokens: 10, completionTokens: 20, totalTokens: 30 },
      model: 'llama3',
      latency: 0,
    })),
    showModelDetails: vi.fn(() => ({})),
  })),
}));

// Mock chalk and friends for the theme module
vi.mock('chalk', () => {
  const makeChalk = () => {
    const fn = (s: string) => s;
    return new Proxy(fn, {
      get(_target, prop) {
        if (prop === 'hex') return () => makeChalk();
        if (prop === 'bgHex') return () => makeChalk();
        if (prop === 'bold') return vi.fn((s: string) => s);
        if (prop === 'dim') return vi.fn((s: string) => s);
        if (prop === 'white') return vi.fn((s: string) => s);
        if (prop === 'italic') return vi.fn((s: string) => s);
        if (typeof prop === 'symbol') return undefined;
        return vi.fn((s: string) => s);
      },
      apply(_target, _thisArg, args) {
        return String(args[0] ?? '');
      },
    });
  };
  return { default: makeChalk() };
});

vi.mock('gradient-string', () => ({
  default: vi.fn(() => (s: string) => s),
}));

vi.mock('figlet', () => ({
  default: { textSync: vi.fn((s: string) => s) },
  textSync: vi.fn((s: string) => s),
}));

vi.mock('boxen', () => ({
  default: vi.fn((s: string) => s),
}));

// ─── Real Imports (after mocks) ───────────────────────────────────────

import { EventBus } from '../events/bus.js';
import { MemoryStore } from '../memory/store.js';
import { ToolRegistry, ToolRouter } from '../tools/router.js';
import { AIRouter } from '../ai/router.js';
import { AgentManager } from '../agents/manager.js';
import { AgentSpawner, SpawnPlan, SpawnResult } from '../agents/spawner.js';
import type { AgentGroup } from '../agents/group.js';
import type { BaseAgent } from '../agents/agent.js';

// ═══════════════════════════════════════════════════════════════════════
// Test Suite
// ═══════════════════════════════════════════════════════════════════════

describe('Spawner Integration — Full Chain', () => {
  let eventBus: EventBus;
  let memory: MemoryStore;
  let toolRegistry: ToolRegistry;
  let toolRouter: ToolRouter;
  let aiRouter: AIRouter;
  let agentManager: AgentManager;
  let spawner: AgentSpawner;

  beforeEach(() => {
    vi.clearAllMocks();

    // Reset EventBus singleton to get a clean slate between tests
    const EB = EventBus as unknown as { instance?: EventBus };
    delete EB.instance;

    eventBus = EventBus.getInstance();
    memory = new MemoryStore();
    toolRegistry = new ToolRegistry();
    toolRouter = new ToolRouter(toolRegistry);
    aiRouter = new AIRouter();
    agentManager = new AgentManager(eventBus, memory, toolRouter, aiRouter);
    spawner = new AgentSpawner(agentManager, 10);
  });

  afterEach(() => {
    // Clean up EventBus singleton to prevent test pollution
    const EB = EventBus as unknown as { instance?: EventBus };
    delete EB.instance;
  });

  // ════════════════════════════════════════════════════════════════════
  // spawnQuick — End-to-End
  // ════════════════════════════════════════════════════════════════════

  describe('spawnQuick — End-to-End', () => {
    it('should spawn a single agent and return a successful result', async () => {
      const results = await spawner.spawnQuick([
        { agentType: 'coder', task: 'Write a simple TypeScript function' },
      ]);

      expect(results).toHaveLength(1);
      expect(results[0].agentType).toBe('coder');
      expect(results[0].status).toBe('success');
      expect(results[0].output).toBeTruthy();
      expect(results[0].duration).toBeGreaterThanOrEqual(0);
      expect(results[0].taskId).toBeTruthy();
    });

    it('should spawn multiple agents in parallel and return all results', async () => {
      const results = await spawner.spawnQuick([
        { agentType: 'coder', task: 'Write a simple function' },
        { agentType: 'planner', task: 'Plan a simple project' },
        { agentType: 'analyst', task: 'Analyze requirements' },
      ]);

      expect(results).toHaveLength(3);
      const agentTypes = results.map((r) => r.agentType).sort();
      expect(agentTypes).toEqual(['analyst', 'coder', 'planner']);
      results.forEach((r) => {
        expect(r.status).toBe('success');
        expect(r.output).toBeTruthy();
        expect(r.duration).toBeGreaterThanOrEqual(0);
      });
    });

    it('should spawn up to maxConcurrent agents without error', async () => {
      const tasks = Array.from({ length: 5 }, (_, i) => ({
        agentType: 'executor' as const,
        task: `Execute task ${i + 1}`,
      }));

      const results = await spawner.spawnQuick(tasks);

      expect(results).toHaveLength(5);
      results.forEach((r) => {
        expect(r.status).toBe('success');
      });
    });

    it('should handle invalid agent types by returning a failure result', async () => {
      const results = await spawner.spawnQuick([
        { agentType: 'nonexistent-agent', task: 'This should fail' },
      ]);

      expect(results).toHaveLength(1);
      expect(results[0].status).toBe('failure');
      expect(results[0].error).toBeTruthy();
      expect(results[0].error!.toLowerCase()).toContain('not found');
    });

    it('should pass context object through to agent execution', async () => {
      const context = { projectName: 'TestProj', priority: 'high', user: 'tester' };
      const results = await spawner.spawnQuick([
        { agentType: 'executor', task: 'Review the project context', context },
      ]);

      expect(results).toHaveLength(1);
      expect(results[0].status).toBe('success');
      // The executor agent includes task info in its output
      expect(results[0].output).toBeTruthy();
    });

    it('should handle empty task list by returning empty results', async () => {
      const results = await spawner.spawnQuick([]);
      expect(results).toHaveLength(0);
    });

    it('should track completed spawns in activeSpawns map', async () => {
      await spawner.spawnQuick([
        { agentType: 'coder', task: 'Write code' },
      ]);

      const activeSpawns = spawner.getActiveSpawns();
      expect(activeSpawns.size).toBeGreaterThanOrEqual(1);

      // The last spawn should have retrievable results
      const planId = Array.from(activeSpawns.keys()).pop()!;
      const planResults = spawner.getPlanResults(planId);
      expect(planResults).toBeDefined();
      expect(planResults!.length).toBe(1);
      expect(planResults![0].agentType).toBe('coder');
    });

    it('should handle mixed success and failure results gracefully', async () => {
      const results = await spawner.spawnQuick([
        { agentType: 'coder', task: 'Write code' },
        { agentType: 'nonexistent-agent', task: 'Will fail' },
        { agentType: 'planner', task: 'Plan something' },
      ]);

      expect(results).toHaveLength(3);

      const successes = results.filter((r) => r.status === 'success');
      const failures = results.filter((r) => r.status === 'failure');

      expect(successes.length).toBe(2); // coder and planner
      expect(failures.length).toBe(1); // nonexistent-agent
      expect(failures[0].error!.toLowerCase()).toContain('not found');
    });
  });

  // ════════════════════════════════════════════════════════════════════
  // SpawnPlan Execution — End-to-End
  // ════════════════════════════════════════════════════════════════════

  describe('SpawnPlan Execution — End-to-End', () => {
    it('should execute a sequential batch in order', async () => {
      const plan: SpawnPlan = {
        id: 'test-plan-sequential',
        name: 'Sequential Test',
        batches: [
          {
            id: 'batch-1',
            tasks: [
              { id: 't1', agentType: 'planner', task: 'Plan the approach', dependsOn: [] },
              { id: 't2', agentType: 'coder', task: 'Implement the plan', dependsOn: ['t1'] },
              { id: 't3', agentType: 'analyst', task: 'Review the implementation', dependsOn: ['t2'] },
            ],
            parallel: false,
          },
        ],
      };

      const results = await spawner.executePlan(plan);

      expect(results).toHaveLength(3);
      // Sequential execution should return results in task order
      expect(results[0].agentType).toBe('planner');
      expect(results[1].agentType).toBe('coder');
      expect(results[2].agentType).toBe('analyst');
      results.forEach((r) => expect(r.status).toBe('success'));
    });

    it('should execute a parallel batch with all agents running concurrently', async () => {
      const plan: SpawnPlan = {
        id: 'test-plan-parallel',
        name: 'Parallel Test',
        batches: [
          {
            id: 'batch-1',
            tasks: [
              { id: 't1', agentType: 'coder', task: 'Write code' },
              { id: 't2', agentType: 'researcher', task: 'Research topic' },
              { id: 't3', agentType: 'analyst', task: 'Analyze data' },
            ],
            parallel: true,
          },
        ],
      };

      const results = await spawner.executePlan(plan);

      expect(results).toHaveLength(3);
      results.forEach((r) => {
        expect(r.status).toBe('success');
        expect(r.output).toBeTruthy();
      });
    });

    it('should execute multiple batches sequentially (batch1 then batch2)', async () => {
      const plan: SpawnPlan = {
        id: 'test-plan-multi-batch',
        name: 'Multi-Batch Test',
        batches: [
          {
            id: 'batch-1',
            tasks: [
              { id: 't1', agentType: 'planner', task: 'Create plan' },
            ],
            parallel: false,
          },
          {
            id: 'batch-2',
            tasks: [
              { id: 't2', agentType: 'coder', task: 'Implement' },
              { id: 't3', agentType: 'analyst', task: 'Analyze' },
            ],
            parallel: true,
          },
        ],
      };

      const results = await spawner.executePlan(plan);

      expect(results).toHaveLength(3);
      // Batch order should be preserved
      expect(results[0].agentType).toBe('planner'); // batch-1
      const batch2Types = results.slice(1).map((r) => r.agentType).sort();
      expect(batch2Types).toContain('coder');
      expect(batch2Types).toContain('analyst');
      results.forEach((r) => expect(r.status).toBe('success'));
    });

    it('should handle dependencies within a parallel batch (ready first, blocked after)', async () => {
      // Tests the case where some tasks in a parallel batch have dependencies
      // that block them while others without deps run concurrently
      const plan: SpawnPlan = {
        id: 'test-plan-partial-deps',
        name: 'Partial Dependencies',
        batches: [
          {
            id: 'batch-1',
            tasks: [
              { id: 't1', agentType: 'coder', task: 'Independent code writing' },
              { id: 't2', agentType: 'planner', task: 'Independent planning' },
              { id: 't3', agentType: 'analyst', task: 'Depends on coder output', dependsOn: ['t1'] },
              { id: 't4', agentType: 'researcher', task: 'Depends on planner output', dependsOn: ['t2'] },
            ],
            parallel: true,
          },
        ],
      };

      const results = await spawner.executePlan(plan);

      expect(results).toHaveLength(4);
      // All should succeed even with partial deps
      results.forEach((r) => {
        expect(r.status).toBe('success');
      });
      // t1 and t2 (independent) should have completed
      const independentTypes = results
        .filter((r) => r.taskId === 't1' || r.taskId === 't2')
        .map((r) => r.agentType)
        .sort();
      expect(independentTypes).toEqual(['coder', 'planner']);
    });
  });

  // ════════════════════════════════════════════════════════════════════
  // spawnGroup — End-to-End
  // ════════════════════════════════════════════════════════════════════

  describe('spawnGroup — End-to-End', () => {
    it('should spawn a parallel group with all members running at once', async () => {
      const group: AgentGroup = {
        id: 'test-group-parallel',
        name: 'Test Parallel Group',
        description: 'A test group for parallel execution',
        members: ['coder', 'analyst'],
        objective: 'Complete the test task',
        executionMode: 'parallel',
      };

      const results = await spawner.spawnGroup(group);

      expect(results).toHaveLength(2);
      results.forEach((r) => {
        expect(r.status).toBe('success');
        expect(r.output).toBeTruthy();
      });
      const types = results.map((r) => r.agentType).sort();
      expect(types).toEqual(['analyst', 'coder']);
    });

    it('should spawn a sequential group with dependency chain', async () => {
      const group: AgentGroup = {
        id: 'test-group-sequential',
        name: 'Test Sequential Group',
        description: 'A sequential test group',
        members: ['planner', 'critic', 'analyst'],
        objective: 'Execute sequential workflow',
        executionMode: 'sequential',
      };

      const results = await spawner.spawnGroup(group);

      expect(results).toHaveLength(3);
      // Sequential = results in member order
      expect(results[0].agentType).toBe('planner');
      expect(results[1].agentType).toBe('critic');
      expect(results[2].agentType).toBe('analyst');
      results.forEach((r) => expect(r.status).toBe('success'));
    });

    it('should spawn a single-member group successfully', async () => {
      const group: AgentGroup = {
        id: 'test-group-single',
        name: 'Single Agent Group',
        description: 'Group with one member',
        members: ['executor'],
        objective: 'Execute a solo task',
        executionMode: 'parallel',
      };

      const results = await spawner.spawnGroup(group);
      expect(results).toHaveLength(1);
      expect(results[0].agentType).toBe('executor');
      expect(results[0].status).toBe('success');
    });

    it('should return failure results for group members that are not registered', async () => {
      const group: AgentGroup = {
        id: 'test-group-missing',
        name: 'Group With Missing Agents',
        description: 'Contains an unregistered agent',
        members: ['coder', 'completely-fake-agent'],
        objective: 'Test missing agent',
        executionMode: 'parallel',
      };

      const results = await spawner.spawnGroup(group);

      expect(results).toHaveLength(2);
      const coderResult = results.find((r) => r.agentType === 'coder');
      const fakeResult = results.find((r) => r.agentType === 'completely-fake-agent');

      expect(coderResult?.status).toBe('success');
      expect(fakeResult?.status).toBe('failure');
      expect(fakeResult?.error).toBeTruthy();
    });
  });

  // ════════════════════════════════════════════════════════════════════
  // Edge Cases & Error Handling
  // ════════════════════════════════════════════════════════════════════

  describe('Edge Cases & Error Handling', () => {
    it('should handle an empty spawn plan (no batches)', async () => {
      const plan: SpawnPlan = {
        id: 'test-empty',
        name: 'Empty Plan',
        batches: [],
      };

      const results = await spawner.executePlan(plan);
      expect(results).toHaveLength(0);
    });

    it('should handle an empty batch (no tasks)', async () => {
      const plan: SpawnPlan = {
        id: 'test-empty-batch',
        name: 'Empty Batch',
        batches: [
          { id: 'batch-empty', tasks: [], parallel: true },
        ],
      };

      const results = await spawner.executePlan(plan);
      expect(results).toHaveLength(0);
    });

    it('should handle duplicate agent types across tasks', async () => {
      const results = await spawner.spawnQuick([
        { agentType: 'coder', task: 'First coding task' },
        { agentType: 'coder', task: 'Second coding task' },
        { agentType: 'coder', task: 'Third coding task' },
      ]);

      expect(results).toHaveLength(3);
      results.forEach((r) => {
        expect(r.agentType).toBe('coder');
        expect(r.status).toBe('success');
      });
    });

    it('should execute concurrent spawns independently', async () => {
      // Run two spawnQuick calls concurrently to verify they don't interfere
      const [resultsA, resultsB] = await Promise.all([
        spawner.spawnQuick([
          { agentType: 'coder', task: 'Group A task' },
        ]),
        spawner.spawnQuick([
          { agentType: 'planner', task: 'Group B task' },
        ]),
      ]);

      expect(resultsA).toHaveLength(1);
      expect(resultsB).toHaveLength(1);
      expect(resultsA[0].agentType).toBe('coder');
      expect(resultsB[0].agentType).toBe('planner');
      expect(resultsA[0].status).toBe('success');
      expect(resultsB[0].status).toBe('success');
    });
  });
});
