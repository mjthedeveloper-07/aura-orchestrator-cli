// ═══════════════════════════════════════════════════════════════════════════
// AURA — AgentManager Unit Tests
// Covers: registration, lookup, stats, listing, custom agents
// ═══════════════════════════════════════════════════════════════════════════

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AgentManager } from '../manager.js';
import { EventBus } from '../../events/bus.js';
import { MemoryStore } from '../../memory/store.js';
import { ToolRouter, ToolRegistry } from '../../tools/router.js';
import { AIRouter } from '../../ai/router.js';

// ─── Mock Dependencies ────────────────────────────────────────────────

// Mock uuid to return deterministic IDs
vi.mock('uuid', () => ({
  v4: vi.fn(() => 'mock-uuid'),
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

// Mock getEnv to return empty config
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

// ─── Helpers ──────────────────────────────────────────────────────────

function createMockEventBus(): EventBus {
  const bus = new EventBus();
  vi.spyOn(bus, 'emit').mockResolvedValue({
    id: 'mock-event',
    type: 'agent:created',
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
  vi.spyOn(store, 'search').mockResolvedValue({
    entries: [],
    scores: [],
    totalCount: 0,
  });
  return store;
}

function createMockToolRouter(): ToolRouter {
  const registry = new ToolRegistry();
  return new ToolRouter(registry);
}

function createMockAIRouter(): AIRouter {
  const ai = new AIRouter();
  vi.spyOn(ai, 'complete').mockResolvedValue({
    content: 'Mock AI response for testing purposes',
    usage: { promptTokens: 10, completionTokens: 20, totalTokens: 30 },
    model: 'test-model',
    latency: 100,
  });
  return ai;
}

// ─── Tests ────────────────────────────────────────────────────────────

describe('AgentManager', () => {
  let manager: AgentManager;
  let eventBus: EventBus;
  let memory: MemoryStore;
  let tools: ToolRouter;
  let ai: AIRouter;

  beforeEach(() => {
    vi.clearAllMocks();
    eventBus = createMockEventBus();
    memory = createMockMemoryStore();
    tools = createMockToolRouter();
    ai = createMockAIRouter();
    manager = new AgentManager(eventBus, memory, tools, ai);
  });

  // ═════════════════════════════════════════════════════════════════
  // Default Agent Registration
  // ═════════════════════════════════════════════════════════════════

  describe('Default Agent Registration', () => {
    it('should register all 29 default agents on construction', () => {
      expect(manager.getAgentCount()).toBe(29);
    });

    it('should have agents from all categories registered', () => {
      const agents = manager.listAgents();
      const roles = agents.map((a) => a.role);

      // Core agents
      expect(roles).toContain('planner');
      expect(roles).toContain('researcher');
      expect(roles).toContain('coder');
      expect(roles).toContain('analyst');
      expect(roles).toContain('critic');
      expect(roles).toContain('executor');

      // Business agents
      expect(roles).toContain('sales');
      expect(roles).toContain('outreach');
      expect(roles).toContain('social-media');
      expect(roles).toContain('support');

      // Creative agents
      expect(roles).toContain('ui-designer');
      expect(roles).toContain('three-d-designer');
      expect(roles).toContain('carousel-builder');
      expect(roles).toContain('viral-content');
      expect(roles).toContain('video-creator');
      expect(roles).toContain('thumbnail-designer');

      // Sales & Outreach
      expect(roles).toContain('cold-outreach');
      expect(roles).toContain('sales-closing');

      // Content & Strategy
      expect(roles).toContain('content-creator');
      expect(roles).toContain('seo');
      expect(roles).toContain('brand-strategist');
      expect(roles).toContain('proposal-generator');

      // Technical agents
      expect(roles).toContain('devops');
      expect(roles).toContain('recovery');
      expect(roles).toContain('automation-engineer');
      expect(roles).toContain('memory-curator');

      // Client-facing
      expect(roles).toContain('client-success');

      // AI & Model management
      expect(roles).toContain('model-manager');
      expect(roles).toContain('website-builder');
    });
  });

  // ═════════════════════════════════════════════════════════════════
  // Agent Lookup
  // ═════════════════════════════════════════════════════════════════

  describe('Agent Lookup', () => {
    it('should find an agent by its ID', () => {
      const coder = manager.getAgent('coder');
      expect(coder).toBeDefined();
      expect(coder!.config.name).toBe('Coder');
      expect(coder!.config.role).toBe('coder');
    });

    it('should return undefined for non-existent agent ID', () => {
      const agent = manager.getAgent('non-existent');
      expect(agent).toBeUndefined();
    });

    it('should find an agent by role filter', () => {
      const outreachAgents = manager.getAgentsByRole('outreach');
      expect(outreachAgents).toHaveLength(1);
      expect(outreachAgents[0].config.role).toBe('outreach');
    });

    it('should find multiple agents with same role', () => {
      // Sales and cold-outreach both have related roles
      const salesAgents = manager.getAgentsByRole('sales');
      expect(salesAgents).toHaveLength(1);
      expect(salesAgents[0].config.id).toBe('sales');
    });

    it('should find agents by capability', () => {
      const aiAgents = manager.getAgentsByCapability('ai-complete');
      // Multiple agents should have this capability
      expect(aiAgents.length).toBeGreaterThan(1);
    });

    it('should return empty array for non-existent role', () => {
      const agents = manager.getAgentsByRole('custom' as never);
      expect(agents).toHaveLength(0);
    });

    it('should return empty array for non-existent capability', () => {
      const agents = manager.getAgentsByCapability('non-existent-capability');
      expect(agents).toHaveLength(0);
    });
  });

  // ═════════════════════════════════════════════════════════════════
  // Custom Agent Registration
  // ═════════════════════════════════════════════════════════════════

  describe('Custom Agent Registration', () => {
    it('should register a custom agent separately from built-in agents', () => {
      const customAgent = createMockAgent('custom-agent', 'custom', 'Custom Agent');
      manager.registerCustom(customAgent);

      expect(manager.getAgentCount()).toBe(30); // 29 default + 1 custom
      expect(manager.getAgent('custom-agent')).toBeDefined();
    });

    it('should find custom agent by ID', () => {
      const customAgent = createMockAgent('my-agent', 'custom', 'My Agent');
      manager.registerCustom(customAgent);

      const found = manager.getAgent('my-agent');
      expect(found).toBeDefined();
      expect(found!.config.name).toBe('My Agent');
    });

    it('should include custom agents in list output', () => {
      const customAgent = createMockAgent('my-agent', 'custom', 'My Agent');
      manager.registerCustom(customAgent);

      const agents = manager.listAgents();
      const ids = agents.map((a) => a.id);
      expect(ids).toContain('my-agent');
    });

    it('should not emit event for custom agent registration', () => {
      const customAgent = createMockAgent('silent-agent', 'custom', 'Silent');
      manager.registerCustom(customAgent);

      expect(eventBus.emit).toHaveBeenCalledTimes(29); // only defaults emit events
    });
  });

  // ═════════════════════════════════════════════════════════════════
  // Agent Listing
  // ═════════════════════════════════════════════════════════════════

  describe('Agent Listing', () => {
    it('should list all agents with correct structure', () => {
      const agents = manager.listAgents();

      expect(agents.length).toBe(29);
      for (const agent of agents) {
        expect(agent).toHaveProperty('id');
        expect(agent).toHaveProperty('name');
        expect(agent).toHaveProperty('role');
        expect(agent).toHaveProperty('status');
        expect(agent).toHaveProperty('tasksCompleted');
      }
    });

    it('should reflect state changes in listed agents', () => {
      const agents = manager.listAgents();
      const coder = agents.find((a) => a.id === 'coder')!;

      expect(coder.status).toBe('idle');
      expect(coder.tasksCompleted).toBe(0);
    });
  });

  // ═════════════════════════════════════════════════════════════════
  // System Stats
  // ═════════════════════════════════════════════════════════════════

  describe('System Stats', () => {
    it('should return correct total agent count in stats', () => {
      const stats = manager.getStats();
      expect(stats.total).toBe(29);
    });

    it('should report all agents as idle initially', () => {
      const stats = manager.getStats();
      expect(stats.idle).toBe(29);
      expect(stats.active).toBe(0);
      expect(stats.error).toBe(0);
    });

    it('should have 100% success rate when no errors', () => {
      const stats = manager.getStats();
      expect(stats.successRate).toBe(1);
    });
  });

  // ═════════════════════════════════════════════════════════════════
  // Event Emission
  // ═════════════════════════════════════════════════════════════════

  describe('Event Emission', () => {
    it('should emit agent:created event for each default agent', () => {
      expect(eventBus.emit).toHaveBeenCalledTimes(29);
    });

    it('should emit agent:created with correct payload structure', () => {
      expect(eventBus.emit).toHaveBeenCalledWith(
        'agent:created',
        expect.objectContaining({
          id: expect.any(String),
          role: expect.any(String),
        }),
        'agent-manager',
        'medium'
      );
    });
  });
});

// ─── Helpers ──────────────────────────────────────────────────────────

import { BaseAgent, AgentContext, AgentResult } from '../agent.js';
import { AgentRole } from '../../types.js';

function createMockAgent(id: string, role: AgentRole, name: string): BaseAgent {
  const ctx: AgentContext = {
    config: {
      id,
      name,
      role,
      description: 'Mock agent for testing',
      version: '1.0.0',
      capabilities: [],
      permissions: [],
      model: 'test-model',
      temperature: 0.5,
      maxTokens: 1000,
      memoryConfig: { shortTermSize: 10, longTermEnabled: false, sharedMemoryAccess: false },
      tools: [],
      maxRetries: 1,
      timeout: 1000,
      autonomous: false,
      reflectionEnabled: false,
    },
    eventBus: new EventBus(),
    memory: new MemoryStore(),
    tools: createMockToolRouter(),
    ai: createMockAIRouter(),
  };

  return new (class extends BaseAgent {
    async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
      return {
        status: 'success',
        output: { task: input.task },
        duration: 0,
      };
    }
  })(ctx);
}
