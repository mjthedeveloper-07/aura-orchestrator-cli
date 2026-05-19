// ═══════════════════════════════════════════════════════════════════════════
// AURA — WorkflowEngine Unit Tests
// Covers: registration, step execution, dependency ordering, error handling,
//         retries, recovery, event emission, active workflow tracking
// ═══════════════════════════════════════════════════════════════════════════

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { WorkflowEngine } from '../engine.js';
import { EventBus } from '../../events/bus.js';
import { MemoryStore } from '../../memory/store.js';
import { BaseAgent } from '../../agents/agent.js';
import {
  WorkflowDefinition, WorkflowStep, StepResult,
  AgentRole,
} from '../../types.js';

// ─── Mock Dependencies ────────────────────────────────────────────────

// Mock uuid for deterministic IDs
vi.mock('uuid', () => ({
  v4: vi.fn(() => 'mock-uuid'),
}));

// Use vi.hoisted for factory references so vi.mock can use them
const { mockAIRouterComplete, mockToolRouterExecute } = vi.hoisted(() => ({
  mockAIRouterComplete: vi.fn().mockResolvedValue({
    content: 'Mock AI response from test',
    usage: { promptTokens: 5, completionTokens: 10, totalTokens: 15 },
    model: 'test-model',
    latency: 50,
  }),
  mockToolRouterExecute: vi.fn().mockResolvedValue({
    status: 'success',
    output: { toolResult: 'mock-tool-output' },
    duration: 10,
    requestId: 'mock-request',
  }),
}));

// Mock dynamic imports used by executeStep for 'prompt' and 'tool' types.
// IMPORTANT: Use `function()` or `class` instead of arrow functions in
// mockImplementation — arrow functions are NOT constructable, and Vitest
// delegates `new` calls to the mock implementation directly.
vi.mock('../../ai/router.js', () => ({
  AIRouter: vi.fn().mockImplementation(function () {
    return {
      complete: mockAIRouterComplete,
    };
  }),
}));

vi.mock('../../tools/router.js', () => ({
  ToolRouter: vi.fn().mockImplementation(function () {
    return {
      execute: mockToolRouterExecute,
    };
  }),
  ToolRegistry: vi.fn().mockImplementation(function () {
    return {};
  }),
}));

// Mock theme to prevent chalk/terminal issues
vi.mock('../../cli/ui/theme.js', () => ({
  txt: {
    dim: vi.fn((s: string) => s),
    primary: vi.fn((s: string) => s),
    success: vi.fn((s: string) => s),
    warning: vi.fn((s: string) => s),
    error: vi.fn((s: string) => s),
    accent: vi.fn((s: string) => s),
    bold: vi.fn((s: string) => s),
    muted: vi.fn((s: string) => s),
    label: vi.fn((s: string) => s),
    code: vi.fn((s: string) => s),
    status: vi.fn((s: string) => s),
  },
}));

vi.mock('../../config/env.js', () => ({
  getEnv: vi.fn(() => ({
    anthropic: { apiKey: '', available: false },
    openai: { apiKey: '', available: false },
    gemini: { apiKey: '', available: false },
    github: { token: '', available: false },
    tavily: { apiKey: '', available: false },
    defaultModel: 'test-model',
    logLevel: 'info',
    autonomous: true,
  })),
  hasAnyAIProvider: vi.fn(() => false),
}));

// ─── Mock Helpers ─────────────────────────────────────────────────────

function createMockEventBus(): EventBus {
  const bus = new EventBus();
  vi.spyOn(bus, 'emit').mockResolvedValue({
    id: 'mock-event',
    type: 'workflow:started',
    source: 'test',
    data: null,
    timestamp: Date.now(),
    priority: 'medium' as const,
  });
  return bus;
}

function createMockMemoryStore(): MemoryStore {
  const store = new MemoryStore();
  vi.spyOn(store, 'store').mockResolvedValue('mock-memory-id');
  return store;
}

// Build a minimal agent config for mock agents
function makeAgentConfig(id: string, role: AgentRole, name: string) {
  return {
    id,
    name,
    role,
    description: `Mock ${name} agent`,
    version: '1.0.0',
    capabilities: [],
    permissions: [],
    model: 'test-model',
    temperature: 0.5,
    maxTokens: 1000,
    memoryConfig: { shortTermSize: 10, longTermEnabled: false, sharedMemoryAccess: false },
    tools: [],
    maxRetries: 1,
    timeout: 5000,
    autonomous: false,
    reflectionEnabled: false,
  };
}

// Build a mock agent that uses a provided execute mock
function makeMockAgent(executeMock: ReturnType<typeof vi.fn>, id = 'test-agent', role: AgentRole = 'coder', name = 'Test Agent'): BaseAgent {
  return {
    config: makeAgentConfig(id, role, name),
    execute: executeMock,
    getState: vi.fn().mockReturnValue({
      id,
      status: 'idle',
      memoryUsage: 0,
      uptime: 100,
      tasksCompleted: 0,
      successRate: 1,
      lastActive: Date.now(),
      errors: 0,
    }),
    sendMessage: vi.fn(),
    receiveMessage: vi.fn(),
    reset: vi.fn(),
  } as unknown as BaseAgent;
}

// Helper to create a simple test workflow
function createWorkflow(id: string, name: string, steps: WorkflowStep[]): WorkflowDefinition {
  return {
    id,
    name,
    description: `Test workflow: ${name}`,
    version: '1.0.0',
    category: 'custom',
    steps,
  };
}

// ═══════════════════════════════════════════════════════════════════════
// Setup
// ═══════════════════════════════════════════════════════════════════════

describe('WorkflowEngine', () => {
  let engine: WorkflowEngine;
  let eventBus: EventBus;
  let memory: MemoryStore;
  let mockAgentExecute: ReturnType<typeof vi.fn>;
  let mockAgentManager: {
    getAgent: ReturnType<typeof vi.fn>;
    register: ReturnType<typeof vi.fn>;
    getAgentCount: ReturnType<typeof vi.fn>;
    listAgents: ReturnType<typeof vi.fn>;
    getAgentsByRole: ReturnType<typeof vi.fn>;
    getAgentsByCapability: ReturnType<typeof vi.fn>;
    getStats: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.clearAllMocks();

    eventBus = createMockEventBus();
    memory = createMockMemoryStore();

    // Default mock agent execute — returns success
    mockAgentExecute = vi.fn().mockResolvedValue({
      status: 'success',
      output: { result: 'mock-agent-output' },
      duration: 5,
    });

    mockAgentManager = {
      getAgent: vi.fn().mockImplementation((id: string) => {
        if (id === 'non-existent-agent') return undefined;
        return makeMockAgent(mockAgentExecute, id, id as AgentRole, id.charAt(0).toUpperCase() + id.slice(1));
      }),
      register: vi.fn(),
      getAgentCount: vi.fn().mockReturnValue(29),
      listAgents: vi.fn().mockReturnValue([]),
      getAgentsByRole: vi.fn().mockReturnValue([]),
      getAgentsByCapability: vi.fn().mockReturnValue([]),
      getStats: vi.fn().mockReturnValue({ total: 29, active: 0, idle: 29, error: 0, tasksCompleted: 0, successRate: 1 }),
    };

    engine = new WorkflowEngine(
      mockAgentManager as never,
      memory,
      eventBus,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // ═════════════════════════════════════════════════════════════════════
  // Registration & Basic API
  // ═════════════════════════════════════════════════════════════════════

  describe('Registration & Basic API', () => {
    it('should register a workflow and retrieve it by ID', () => {
      const workflow = createWorkflow('test-1', 'Test Workflow', [
        { id: 'step-1', name: 'Step 1', description: 'A test step', type: 'wait', target: '', timeout: 10 },
      ]);
      engine.register(workflow);

      const retrieved = engine.get('test-1');
      expect(retrieved).toBeDefined();
      expect(retrieved!.id).toBe('test-1');
      expect(retrieved!.name).toBe('Test Workflow');
    });

    it('should return undefined for a non-existent workflow ID', () => {
      const result = engine.get('non-existent');
      expect(result).toBeUndefined();
    });

    it('should list all registered workflows', () => {
      const wf1 = createWorkflow('wf-1', 'Workflow 1', [
        { id: 's1', name: 'Step 1', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      const wf2 = createWorkflow('wf-2', 'Workflow 2', [
        { id: 's2', name: 'Step 2', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      engine.register(wf1);
      engine.register(wf2);

      const list = engine.list();
      expect(list.length).toBeGreaterThanOrEqual(2);
      expect(list.map((w) => w.id)).toContain('wf-1');
      expect(list.map((w) => w.id)).toContain('wf-2');
    });

    it('should count registered workflows', () => {
      const countBefore = engine.count();
      engine.register(createWorkflow('extra', 'Extra', [
        { id: 's1', name: 'S1', description: '', type: 'wait', target: '', timeout: 1 },
      ]));
      expect(engine.count()).toBe(countBefore + 1);
    });

    it('should register default workflows on construction', () => {
      const list = engine.list();
      expect(list.length).toBeGreaterThan(0);

      const wfIds = list.map((w) => w.id);
      expect(wfIds).toContain('market-research');
      expect(wfIds).toContain('code-quality');
      expect(wfIds).toContain('startup-audit');
      expect(wfIds).toContain('customer-support');
      expect(wfIds).toContain('social-campaign');
      expect(wfIds).toContain('deployment-pipeline');
      expect(wfIds).toContain('client-acquisition');
      expect(wfIds).toContain('autonomous-execution');
      expect(wfIds).toContain('social-media-growth');
      expect(wfIds).toContain('website-delivery');
      expect(wfIds).toContain('viral-content-pipeline');
    });

    it('should have correct structure for default workflows', () => {
      const marketResearch = engine.get('market-research');
      expect(marketResearch).toBeDefined();
      expect(marketResearch!.name).toBe('Market Research & Analysis');
      expect(marketResearch!.category).toBe('research');
      expect(marketResearch!.steps.length).toBe(5);
      expect(marketResearch!.version).toBe('1.0.0');
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Step Execution
  // ═════════════════════════════════════════════════════════════════════

  describe('Step Execution', () => {
    it('should execute a single wait step successfully', async () => {
      const workflow = createWorkflow('wait-test', 'Wait Test', [
        { id: 's1', name: 'Wait Step', description: 'A wait step', type: 'wait', target: '', timeout: 10 },
      ]);
      engine.register(workflow);

      const result = await engine.execute('wait-test');
      expect(result.status).toBe('completed');
      expect(result.metrics.stepsCompleted).toBe(1);
      expect(result.metrics.stepsFailed).toBe(0);

      const stepResult = result.stepResults.get('s1');
      expect(stepResult).toBeDefined();
      expect(stepResult!.status).toBe('success');
      expect(stepResult!.output).toEqual({ waited: 10 });
    });

    it('should execute an agent type step', async () => {
      const workflow = createWorkflow('agent-test', 'Agent Test', [
        { id: 's1', name: 'Agent Step', description: 'An agent step', type: 'agent', target: 'coder' },
      ]);
      engine.register(workflow);

      const result = await engine.execute('agent-test');
      expect(result.status).toBe('completed');
      expect(mockAgentManager.getAgent).toHaveBeenCalledWith('coder');
      expect(mockAgentExecute).toHaveBeenCalledOnce();
      expect(mockAgentExecute).toHaveBeenCalledWith(
        expect.objectContaining({ task: '' }),
      );
    });

    it('should pass task and context to agent execution', async () => {
      const workflow = createWorkflow('agent-ctx', 'Agent Context', [
        {
          id: 's1', name: 'Agent Step', description: '',
          type: 'agent', target: 'coder',
          input: { task: 'Build a feature', context: { priority: 'high' } },
        },
      ]);
      engine.register(workflow);

      await engine.execute('agent-ctx', { globalCtx: true });

      expect(mockAgentExecute).toHaveBeenCalledWith(
        expect.objectContaining({
          task: 'Build a feature',
          context: expect.objectContaining({ priority: 'high' }),
        }),
      );
    });

    it('should handle agent step targeting a non-existent agent', async () => {
      const workflow = createWorkflow('bad-agent', 'Bad Agent', [
        { id: 's1', name: 'Bad Step', description: '', type: 'agent', target: 'non-existent-agent' },
      ]);
      engine.register(workflow);

      const result = await engine.execute('bad-agent');
      expect(result.status).toBe('failed');
      expect(result.metrics.stepsFailed).toBe(1);
    });

    it('should handle default/unknown step types gracefully', async () => {
      const workflow = createWorkflow('default-test', 'Default Type Test', [
        { id: 's1', name: 'Custom Step', description: '', type: 'transform' as never, target: '' },
      ]);
      engine.register(workflow);

      const result = await engine.execute('default-test');
      expect(result.status).toBe('completed');
      const stepResult = result.stepResults.get('s1');
      expect(stepResult).toBeDefined();
      expect(stepResult!.status).toBe('success');
    });

    it('should throw when executing a non-existent workflow', async () => {
      await expect(engine.execute('no-such-workflow')).rejects.toThrow(
        "Workflow 'no-such-workflow' not found",
      );
    });

    it('should execute prompt type steps via AIRouter', async () => {
      const workflow = createWorkflow('prompt-test', 'Prompt Test', [
        {
          id: 's1', name: 'AI Prompt', description: '',
          type: 'prompt', target: 'Write a summary',
          input: { task: 'Summarize the findings' },
        },
      ]);
      engine.register(workflow);

      const result = await engine.execute('prompt-test');
      const stepResult = result.stepResults.get('s1');
      expect(result.status).toBe('completed');
      expect(stepResult).toBeDefined();
      expect(stepResult!.status).toBe('success');
      expect(stepResult!.output).toEqual('Mock AI response from test');
    });

    it('should execute tool type steps via ToolRouter', async () => {
      const workflow = createWorkflow('tool-test', 'Tool Test', [
        {
          id: 's1', name: 'Tool Call', description: '',
          type: 'tool', target: 'web-search',
          input: { options: { query: 'test query' } },
        },
      ]);
      engine.register(workflow);

      const result = await engine.execute('tool-test');
      const stepResult = result.stepResults.get('s1');
      expect(result.status).toBe('completed');
      expect(stepResult).toBeDefined();
      expect(stepResult!.status).toBe('success');
      expect(stepResult!.output).toEqual({ toolResult: 'mock-tool-output' });
    });

    it('should execute parallel steps concurrently', async () => {
      const workflow = createWorkflow('parallel-test', 'Parallel Test', [
        {
          id: 's1', name: 'Parallel Group', description: '',
          type: 'parallel', target: '',
          parallel: [
            { id: 'p1', name: 'Sub-step 1', description: '', type: 'wait', target: '', timeout: 5 },
            { id: 'p2', name: 'Sub-step 2', description: '', type: 'wait', target: '', timeout: 5 },
          ],
        },
      ]);
      engine.register(workflow);

      const result = await engine.execute('parallel-test');
      expect(result.status).toBe('completed');
      const stepResult = result.stepResults.get('s1');
      expect(stepResult).toBeDefined();
      expect(stepResult!.status).toBe('success');
      // Parallel output should contain results for both sub-steps
      const output = stepResult!.output as Array<{ stepId: string; result: StepResult }>;
      expect(Array.isArray(output)).toBe(true);
      expect(output).toHaveLength(2);
      expect(output.map((o) => o.stepId)).toContain('p1');
      expect(output.map((o) => o.stepId)).toContain('p2');
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Dependency Ordering
  // ═════════════════════════════════════════════════════════════════════

  describe('Dependency Ordering', () => {
    it('should execute steps in linear dependency order (A → B → C)', async () => {
      const executeOrder: string[] = [];
      const agentExecute = vi.fn().mockImplementation(async (input: { task: string }) => {
        executeOrder.push(input.task);
        return { status: 'success', output: { step: input.task }, duration: 1 };
      });

      const localManager = {
        ...mockAgentManager,
        getAgent: vi.fn().mockImplementation((id: string) => {
          const name = id.charAt(0).toUpperCase() + id.slice(1);
          return makeMockAgent(agentExecute, id, id as AgentRole, name);
        }),
      };

      const localEngine = new WorkflowEngine(localManager as never, memory, eventBus);
      const workflow = createWorkflow('linear', 'Linear Chain', [
        // IMPORTANT: set input.task so the engine's step.input?.task is populated
        { id: 's1', name: 'Step A', description: '', type: 'agent', target: 'agent-a', dependsOn: [], input: { task: 'Step A' } },
        { id: 's2', name: 'Step B', description: '', type: 'agent', target: 'agent-b', dependsOn: ['s1'], input: { task: 'Step B' } },
        { id: 's3', name: 'Step C', description: '', type: 'agent', target: 'agent-c', dependsOn: ['s2'], input: { task: 'Step C' } },
      ]);
      localEngine.register(workflow);

      await localEngine.execute('linear');

      expect(executeOrder).toEqual(['Step A', 'Step B', 'Step C']);
    });

    it('should execute independent steps without dependencies', async () => {
      const executeOrder: string[] = [];
      const agentExecute = vi.fn().mockImplementation(async (input: { task: string }) => {
        executeOrder.push(input.task);
        return { status: 'success', output: { step: input.task }, duration: 1 };
      });

      const localManager = {
        ...mockAgentManager,
        getAgent: vi.fn().mockImplementation((id: string) => {
          const name = id.charAt(0).toUpperCase() + id.slice(1);
          return makeMockAgent(agentExecute, id, id as AgentRole, name);
        }),
      };

      const localEngine = new WorkflowEngine(localManager as never, memory, eventBus);
      const workflow = createWorkflow('independent', 'Independent Steps', [
        { id: 's1', name: 'Step 1', description: '', type: 'agent', target: 'agent-1', dependsOn: [], input: { task: 'Step 1' } },
        { id: 's2', name: 'Step 2', description: '', type: 'agent', target: 'agent-2', dependsOn: [], input: { task: 'Step 2' } },
        { id: 's3', name: 'Step 3', description: '', type: 'agent', target: 'agent-3', dependsOn: [], input: { task: 'Step 3' } },
      ]);
      localEngine.register(workflow);

      await localEngine.execute('independent');

      // All three should execute
      expect(executeOrder).toContain('Step 1');
      expect(executeOrder).toContain('Step 2');
      expect(executeOrder).toContain('Step 3');
      expect(executeOrder.length).toBe(3);
    });

    it('should execute diamond-shaped dependencies (A → [B, C] → D)', async () => {
      const executeOrder: string[] = [];
      const agentExecute = vi.fn().mockImplementation(async (input: { task: string }) => {
        executeOrder.push(input.task);
        return { status: 'success', output: { step: input.task }, duration: 1 };
      });

      const localManager = {
        ...mockAgentManager,
        getAgent: vi.fn().mockImplementation((id: string) => {
          const name = id.charAt(0).toUpperCase() + id.slice(1);
          return makeMockAgent(agentExecute, id, id as AgentRole, name);
        }),
      };

      const localEngine = new WorkflowEngine(localManager as never, memory, eventBus);
      const workflow = createWorkflow('diamond', 'Diamond Deps', [
        { id: 's1', name: 'Root', description: '', type: 'agent', target: 'agent-root', dependsOn: [], input: { task: 'Root' } },
        { id: 's2', name: 'Child A', description: '', type: 'agent', target: 'agent-a', dependsOn: ['s1'], input: { task: 'Child A' } },
        { id: 's3', name: 'Child B', description: '', type: 'agent', target: 'agent-b', dependsOn: ['s1'], input: { task: 'Child B' } },
        { id: 's4', name: 'Merge', description: '', type: 'agent', target: 'agent-merge', dependsOn: ['s2', 's3'], input: { task: 'Merge' } },
      ]);
      localEngine.register(workflow);

      await localEngine.execute('diamond');

      expect(executeOrder[0]).toBe('Root');
      expect(executeOrder[3]).toBe('Merge');
      // Children A and B execute before Merge, after Root
      const rootIdx = executeOrder.indexOf('Root');
      const childAIdx = executeOrder.indexOf('Child A');
      const childBIdx = executeOrder.indexOf('Child B');
      const mergeIdx = executeOrder.indexOf('Merge');
      expect(rootIdx).toBeLessThan(childAIdx);
      expect(rootIdx).toBeLessThan(childBIdx);
      expect(childAIdx).toBeLessThan(mergeIdx);
      expect(childBIdx).toBeLessThan(mergeIdx);
    });

    it('should skip steps whose dependencies failed', async () => {
      const failingExecute = vi.fn().mockRejectedValue(new Error('Step failed intentionally'));
      const localManager = {
        ...mockAgentManager,
        getAgent: vi.fn().mockReturnValue(
          makeMockAgent(failingExecute, 'failing-agent', 'coder', 'Failing Agent'),
        ),
      };

      const localEngine = new WorkflowEngine(localManager as never, memory, eventBus);
      const workflow = createWorkflow('skip-test', 'Skip Test', [
        { id: 's1', name: 'Fails', description: '', type: 'agent', target: 'failing-agent', dependsOn: [] },
        { id: 's2', name: 'Skipped', description: '', type: 'wait', target: '', dependsOn: ['s1'], timeout: 1 },
      ]);
      localEngine.register(workflow);

      const result = await localEngine.execute('skip-test');

      expect(result.stepResults.get('s1')!.status).toBe('failure');
      expect(result.stepResults.get('s2')!.status).toBe('skipped');
      expect(result.stepResults.get('s2')!.summary).toContain('Skipped');
    });

    it('should pass step outputs as context to dependent steps', async () => {
      const agentExecute = vi.fn()
        .mockResolvedValueOnce({ status: 'success', output: { data: 'from-step-1' }, duration: 1 })
        .mockResolvedValueOnce({ status: 'success', output: { data: 'from-step-2' }, duration: 1 });

      const localManager = {
        ...mockAgentManager,
        getAgent: vi.fn().mockReturnValue(
          makeMockAgent(agentExecute, 'shared-agent', 'coder', 'Shared Agent'),
        ),
      };

      const localEngine = new WorkflowEngine(localManager as never, memory, eventBus);
      const workflow = createWorkflow('output-ctx', 'Output Context', [
        { id: 's1', name: 'Step 1', description: '', type: 'agent', target: 'shared-agent' },
        { id: 's2', name: 'Step 2', description: '', type: 'agent', target: 'shared-agent', dependsOn: ['s1'] },
      ]);
      localEngine.register(workflow);

      await localEngine.execute('output-ctx');

      // Second call should receive output from first step in context
      const secondCallCtx = agentExecute.mock.calls[1][0].context;
      expect(secondCallCtx).toHaveProperty('s1');
      expect(secondCallCtx!.s1).toEqual({ data: 'from-step-1' });
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Error Handling
  // ═════════════════════════════════════════════════════════════════════

  describe('Error Handling', () => {
    it('should mark step as failed when a step fails without recovery', async () => {
      const failingExecute = vi.fn().mockRejectedValue(new Error('Intentional failure'));
      const localManager = {
        ...mockAgentManager,
        getAgent: vi.fn().mockImplementation((id: string) => {
          if (id === 'failing-agent') {
            return makeMockAgent(failingExecute, id, 'coder', 'Failing Agent');
          }
          return makeMockAgent(
            vi.fn().mockResolvedValue({ status: 'success', output: {}, duration: 1 }),
            id, id as AgentRole, id,
          );
        }),
      };

      const localEngine = new WorkflowEngine(localManager as never, memory, eventBus);
      const workflow = createWorkflow('fail-no-recovery', 'Fail No Recovery', [
        { id: 's1', name: 'Fails', description: '', type: 'agent', target: 'failing-agent', dependsOn: [] },
        { id: 's2', name: 'Independent', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      localEngine.register(workflow);

      const result = await localEngine.execute('fail-no-recovery');
      expect(result.status).toBe('failed');
      expect(result.metrics.stepsFailed).toBe(1);
      expect(result.metrics.stepsCompleted).toBe(1); // s2 still runs (no dep on s1)
    });

    it('should retry failed steps according to retry config', async () => {
      const failingThenSucceeding = vi.fn()
        .mockRejectedValueOnce(new Error('Retry attempt 1 failed'))
        .mockRejectedValueOnce(new Error('Retry attempt 2 failed'))
        .mockResolvedValueOnce({ status: 'success', output: { result: 'success-after-retries' }, duration: 2 });

      const localManager = {
        ...mockAgentManager,
        getAgent: vi.fn().mockReturnValue(
          makeMockAgent(failingThenSucceeding, 'retry-agent', 'coder', 'Retry Agent'),
        ),
      };

      const localEngine = new WorkflowEngine(localManager as never, memory, eventBus);
      const workflow = createWorkflow('retry-test', 'Retry Test', [
        {
          id: 's1', name: 'Retry Step', description: '',
          type: 'agent', target: 'retry-agent',
          retry: { maxAttempts: 3, delayMs: 1, backoffMultiplier: 1 },
        },
      ]);
      localEngine.register(workflow);

      const result = await localEngine.execute('retry-test');

      expect(failingThenSucceeding).toHaveBeenCalledTimes(3);
      const stepResult = result.stepResults.get('s1');
      expect(stepResult).toBeDefined();
      expect(stepResult!.status).toBe('success');
      expect(stepResult!.retries).toBe(2);
    });

    it('should exhaust all retries and mark step as failed', async () => {
      const alwaysFailing = vi.fn().mockRejectedValue(new Error('Always fails'));
      const localManager = {
        ...mockAgentManager,
        getAgent: vi.fn().mockReturnValue(
          makeMockAgent(alwaysFailing, 'fail-agent', 'coder', 'Fail Agent'),
        ),
      };

      const localEngine = new WorkflowEngine(localManager as never, memory, eventBus);
      const workflow = createWorkflow('exhaust-retry', 'Exhaust Retry', [
        {
          id: 's1', name: 'Always Fails', description: '',
          type: 'agent', target: 'fail-agent',
          retry: { maxAttempts: 2, delayMs: 1, backoffMultiplier: 1 },
        },
      ]);
      localEngine.register(workflow);

      const result = await localEngine.execute('exhaust-retry');

      expect(alwaysFailing).toHaveBeenCalledTimes(2);
      const stepResult = result.stepResults.get('s1');
      expect(stepResult!.status).toBe('failure');
      expect(stepResult!.retries).toBe(2);
    });

    it('should execute onFailure recovery step when a step fails', async () => {
      const failingExecute = vi.fn().mockRejectedValue(new Error('Primary step failed'));
      const recoveryExecute = vi.fn().mockResolvedValue({
        status: 'success', output: { recovered: true }, duration: 1,
      });

      const localManager = {
        ...mockAgentManager,
        getAgent: vi.fn().mockImplementation((id: string) => {
          if (id === 'failing-agent') {
            return makeMockAgent(failingExecute, id, 'coder', 'Failing Agent');
          }
          if (id === 'recovery-agent') {
            return makeMockAgent(recoveryExecute, id, 'support', 'Recovery Agent');
          }
          return undefined;
        }),
      };

      const localEngine = new WorkflowEngine(localManager as never, memory, eventBus);
      const workflow = createWorkflow('recovery-test', 'Recovery Test', [
        {
          id: 's1', name: 'Failing Step', description: '',
          type: 'agent', target: 'failing-agent', dependsOn: [],
          onFailure: 'recovery-1',
        },
        {
          // Recovery step depends on s1 so the main loop SKIPS it (dependency not met)
          // — the onFailure handler runs it directly instead
          id: 'recovery-1', name: 'Recovery Step', description: '',
          type: 'agent', target: 'recovery-agent', dependsOn: ['s1'],
        },
      ]);
      localEngine.register(workflow);

      const result = await localEngine.execute('recovery-test');

      // Original step should fail
      expect(result.stepResults.get('s1')!.status).toBe('failure');
      // Recovery step should have been executed (via onFailure, not main loop)
      expect(recoveryExecute).toHaveBeenCalledOnce();
      expect(result.stepResults.get('recovery-1')).toBeDefined();
    });

    it('should handle agent-not-found as a step error, not workflow crash', async () => {
      // getAgent throwing is caught by executeStep's try-catch, not the workflow catch
      const badManager = {
        ...mockAgentManager,
        getAgent: vi.fn().mockImplementation(() => {
          throw new Error('Agent lookup failed');
        }),
      };

      const localEngine = new WorkflowEngine(badManager as never, memory, eventBus);
      const workflow = createWorkflow('crash-test', 'Crash Test', [
        { id: 's1', name: 'Crash', description: '', type: 'agent', target: 'any-agent', dependsOn: [] },
      ]);
      localEngine.register(workflow);

      const result = await localEngine.execute('crash-test');
      // The error is caught by executeStep's inner try-catch, making it a step failure
      expect(result.status).toBe('failed');
      expect(result.metrics.stepsFailed).toBe(1);
      const stepResult = result.stepResults.get('s1');
      expect(stepResult).toBeDefined();
      expect(stepResult!.status).toBe('failure');
      expect(stepResult!.error).toContain('Agent lookup failed');
    });

    it('should have consistent metrics after multiple failures', async () => {
      const failingExecute = vi.fn().mockRejectedValue(new Error('Fail'));
      const localManager = {
        ...mockAgentManager,
        getAgent: vi.fn().mockReturnValue(
          makeMockAgent(failingExecute, 'bad', 'coder', 'Bad'),
        ),
      };

      const localEngine = new WorkflowEngine(localManager as never, memory, eventBus);
      const workflow = createWorkflow('metrics-test', 'Metrics', [
        {
          id: 's1', name: 'Fails', description: '',
          type: 'agent', target: 'bad',
          retry: { maxAttempts: 1, delayMs: 0 },
        },
        { id: 's2', name: 'Also Fails', description: '', type: 'agent', target: 'bad' },
      ]);
      localEngine.register(workflow);

      const result = await localEngine.execute('metrics-test');
      expect(result.status).toBe('failed');
      expect(result.metrics.stepsFailed).toBe(2);
      expect(result.metrics.stepsCompleted).toBe(0);
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Event Emission
  // ═════════════════════════════════════════════════════════════════════

  describe('Event Emission', () => {
    it('should emit workflow:started when execution begins', async () => {
      const workflow = createWorkflow('evt-test', 'Event Test', [
        { id: 's1', name: 'Step', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      engine.register(workflow);

      await engine.execute('evt-test');

      expect(eventBus.emit).toHaveBeenCalledWith(
        'workflow:started',
        expect.objectContaining({ workflowId: 'evt-test' }),
        'workflow',
        'medium',
      );
    });

    it('should emit workflow:step-complete after each step', async () => {
      const workflow = createWorkflow('step-evt', 'Step Events', [
        { id: 's1', name: 'Step 1', description: '', type: 'wait', target: '', timeout: 1 },
        { id: 's2', name: 'Step 2', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      engine.register(workflow);

      await engine.execute('step-evt');

      expect(eventBus.emit).toHaveBeenCalledWith(
        'workflow:step-complete',
        expect.objectContaining({ step: 'Step 1' }),
        'workflow',
        'low',
      );
      expect(eventBus.emit).toHaveBeenCalledWith(
        'workflow:step-complete',
        expect.objectContaining({ step: 'Step 2' }),
        'workflow',
        'low',
      );
    });

    it('should emit workflow:completed on successful execution', async () => {
      const workflow = createWorkflow('success-evt', 'Success', [
        { id: 's1', name: 'Step', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      engine.register(workflow);

      await engine.execute('success-evt');

      expect(eventBus.emit).toHaveBeenCalledWith(
        'workflow:completed',
        expect.objectContaining({
          status: 'completed',
          name: 'Success',
        }),
        'workflow',
        'low',
      );
    });

    it('should emit workflow:failed on execution failure', async () => {
      const failingExecute = vi.fn().mockRejectedValue(new Error('Failure event test'));
      const localManager = {
        ...mockAgentManager,
        getAgent: vi.fn().mockReturnValue(
          makeMockAgent(failingExecute, 'fail', 'coder', 'Fail'),
        ),
      };

      const localEngine = new WorkflowEngine(localManager as never, memory, eventBus);
      const workflow = createWorkflow('fail-evt', 'Fail Event', [
        { id: 's1', name: 'Fails', description: '', type: 'agent', target: 'fail' },
      ]);
      localEngine.register(workflow);

      await localEngine.execute('fail-evt');

      expect(eventBus.emit).toHaveBeenCalledWith(
        'workflow:failed',
        expect.objectContaining({ status: 'failed' }),
        'workflow',
        'high',
      );
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Active Workflow Tracking
  // ═════════════════════════════════════════════════════════════════════

  describe('Active Workflow Tracking', () => {
    it('should return active workflows', async () => {
      const workflow = createWorkflow('active-test', 'Active Test', [
        { id: 's1', name: 'Step', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      engine.register(workflow);

      const result = await engine.execute('active-test');

      // After completion, the workflow should no longer be "active" (not running)
      const active = engine.getActiveWorkflows();
      expect(active.find((w) => w.workflowId === result.workflowId)).toBeUndefined();

      // But the result should still be retrievable
      const stored = engine.getResult(result.workflowId);
      expect(stored).toBeDefined();
      expect(stored!.name).toBe('Active Test');
    });

    it('should retrieve workflow result by its internal workflowId', async () => {
      const workflow = createWorkflow('retrieve-test', 'Retrieve', [
        { id: 's1', name: 'Step', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      engine.register(workflow);

      const result = await engine.execute('retrieve-test');

      const retrieved = engine.getResult(result.workflowId);
      expect(retrieved).toBeDefined();
      expect(retrieved!.status).toBe('completed');
      expect(retrieved!.workflowId).toBe(result.workflowId);
    });

    it('should return undefined for non-existent workflow result ID', () => {
      const retrieved = engine.getResult('non-existent-id');
      expect(retrieved).toBeUndefined();
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Display & Utility
  // ═════════════════════════════════════════════════════════════════════

  describe('Display & Utility', () => {
    it('should display workflow name from ID', () => {
      const workflow = createWorkflow('display-test', 'Display Test', [
        { id: 's1', name: 'Step', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      engine.register(workflow);

      const display = engine.display('display-test');
      expect(display).toContain('Display Test');
      expect(display).toContain('display-test');
    });

    it('should fall back to ID in display when workflow is not registered', () => {
      const display = engine.display('unknown-workflow');
      expect(display).toContain('unknown-workflow');
    });

    it('should indicate successful execution summary', async () => {
      const workflow = createWorkflow('summary-test', 'Summary', [
        { id: 's1', name: 'Step', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      engine.register(workflow);

      const result = await engine.execute('summary-test');
      expect(result.summary).toContain('Completed 1');
      expect(result.summary).toContain('steps');
      expect(result.metrics.totalDuration).toBeGreaterThanOrEqual(0);
    });

    it('should have startedAt and completedAt timestamps', async () => {
      const workflow = createWorkflow('timestamps', 'Timestamps', [
        { id: 's1', name: 'Step', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      engine.register(workflow);

      const result = await engine.execute('timestamps');

      expect(result.startedAt).toBeGreaterThan(0);
      expect(result.completedAt).toBeGreaterThan(0);
      expect(result.completedAt).toBeGreaterThanOrEqual(result.startedAt);
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Conditional Step Execution
  // ═════════════════════════════════════════════════════════════════════

  describe('Conditional Step Execution', () => {
    it('should execute conditional type steps with eval', async () => {
      const workflow = createWorkflow('cond-test', 'Conditional', [
        {
          id: 's1', name: 'Condition Check', description: '',
          type: 'conditional', target: '',
          condition: 'true',
        },
      ]);
      engine.register(workflow);

      const result = await engine.execute('cond-test');
      expect(result.status).toBe('completed');
      const stepResult = result.stepResults.get('s1');
      expect(stepResult!.status).toBe('success');
      expect(stepResult!.output).toEqual({ condition: 'true', result: true });
    });

    it('should evaluate conditional steps with false condition', async () => {
      const workflow = createWorkflow('cond-false', 'Cond False', [
        {
          id: 's1', name: 'False Check', description: '',
          type: 'conditional', target: '',
          condition: '1 > 2',
        },
      ]);
      engine.register(workflow);

      const result = await engine.execute('cond-false');
      expect(result.status).toBe('completed');
      const stepResult = result.stepResults.get('s1');
      expect(stepResult!.output).toEqual({ condition: '1 > 2', result: false });
    });
  });

  // ═════════════════════════════════════════════════════════════════════
  // Multiple Workflow Execution
  // ═════════════════════════════════════════════════════════════════════

  describe('Multiple Workflow Execution', () => {
    it('should execute multiple different workflows independently', async () => {
      const wf1 = createWorkflow('multi-1', 'Multi 1', [
        { id: 's1', name: 'Step 1', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      const wf2 = createWorkflow('multi-2', 'Multi 2', [
        { id: 's2', name: 'Step 2', description: '', type: 'wait', target: '', timeout: 1 },
      ]);
      engine.register(wf1);
      engine.register(wf2);

      const [r1, r2] = await Promise.all([
        engine.execute('multi-1'),
        engine.execute('multi-2'),
      ]);

      expect(r1.status).toBe('completed');
      expect(r2.status).toBe('completed');
      expect(r1.name).toBe('Multi 1');
      expect(r2.name).toBe('Multi 2');
    });
  });
});
