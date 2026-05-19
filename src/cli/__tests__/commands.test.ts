// ═══════════════════════════════════════════════════════════════════════════
// AURA — CLI Commands Unit Tests
// Covers: Menu Routing, Status Display, Command Parsing
// ═══════════════════════════════════════════════════════════════════════════

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { CLICommands } from '../commands/index.js';

// ─── Mocks ────────────────────────────────────────────────────────────

function makeChalkInstance() {
  const fn = (s: string) => s;
  return new Proxy(fn, {
    get(target, prop) {
      if (prop === 'hex') return () => makeChalkInstance();
      if (prop === 'bgHex') return () => makeChalkInstance();
      if (prop === 'bold') return vi.fn((s: string) => s);
      if (prop === 'dim') return vi.fn((s: string) => s);
      if (prop === 'white') return vi.fn((s: string) => s);
      if (prop === 'italic') return vi.fn((s: string) => s);
      if (typeof prop === 'symbol') return undefined;
      return vi.fn((s: string) => s);
    },
    apply(target, thisArg, args) {
      return String(args[0] ?? '');
    },
  }) as unknown as typeof import('chalk').default;
}

vi.mock('chalk', () => ({
  default: makeChalkInstance(),
}));

vi.mock('gradient-string', () => ({
  default: vi.fn(() => (s: string) => s),
}));

vi.mock('figlet', () => ({
  default: {
    textSync: vi.fn((text: string) => text),
  },
  textSync: vi.fn((text: string) => text),
}));

vi.mock('boxen', () => ({
  default: vi.fn((text: string) => text),
}));

vi.mock('../../config/env.js', () => ({
  loadEnvironment: vi.fn(() => ({
    anthropic: { apiKey: '', available: false },
    openai: { apiKey: '', available: false },
    gemini: { apiKey: '', available: false },
    openrouter: { apiKey: '', available: false },
    groq: { apiKey: '', available: false },
    github: { token: '', available: false },
    tavily: { apiKey: '', available: false },
    defaultModel: 'test-model',
    logLevel: 'info',
    autonomous: true,
  })),
  getApiStatusSummary: vi.fn(() => [
    '  ✓ Anthropic · api key not configured',
    '  ✓ OpenAI · api key not configured',
  ]),
  hasAnyAIProvider: vi.fn(() => false),
}));

vi.mock('../../security/oauth.js', () => ({
  getOAuthManager: vi.fn(() => ({
    getStatus: vi.fn(() => [
      { provider: 'github', connected: false, method: 'none', sessionCount: 0 },
      { provider: 'google', connected: false, method: 'none', sessionCount: 0 },
    ]),
    getStats: vi.fn(() => ({
      totalSessions: 0,
      providersWithKeys: 0,
      providersWithOAuth: 0,
    })),
  })),
}));

vi.mock('../ui/settings.js', () => ({
  getSettings: vi.fn(() => ({
    listThemes: vi.fn(() => [
      { name: 'Cyberpunk', current: true },
      { name: 'Matrix', current: false },
    ]),
    getThemeNames: vi.fn(() => ['cyberpunk', 'matrix']),
    applyTheme: vi.fn((name: string) => name === 'cyberpunk'),
    customizeTheme: vi.fn(),
    reset: vi.fn(),
    displaySettings: vi.fn(() => [
      '  Theme          Cyberpunk',
      '  Font           Small',
    ]),
    setFont: vi.fn(() => true),
    setLogoStyle: vi.fn(),
    setDashboardStyle: vi.fn(),
    setCompactMode: vi.fn(),
    setAnimations: vi.fn(),
    setColorScheme: vi.fn(),
    setFontSize: vi.fn(),
    theme: { name: 'Cyberpunk', palette: {} },
    settings: {
      theme: { name: 'Cyberpunk', palette: {} },
      font: 'Small',
      logoStyle: 'default',
      dashboardStyle: 'default',
      fontSize: 'medium',
      animationsEnabled: false,
      showTimestamps: false,
      compactMode: false,
      colorScheme: 'dark',
      terminalWidth: 80,
    },
  })),
}));

vi.mock('../../ai/providers/ollama.js', () => ({
  getOllamaProvider: vi.fn(() => ({
    isAvailable: vi.fn(() => false),
    getBaseUrl: vi.fn(() => 'http://localhost:11434'),
    listAvailableModels: vi.fn(async () => []),
    pullModel: vi.fn(async () => true),
  })),
}));

// ─── Mock Orchestrator Factory ────────────────────────────────────────

function createMockOrch() {
  return {
    agentManager: {
      getAgentCount: vi.fn(() => 29),
      listAgents: vi.fn(() => [
        { id: 'coder', name: 'Coder', role: 'coder', status: 'idle', tasksCompleted: 42 },
        { id: 'planner', name: 'Planner', role: 'planner', status: 'idle', tasksCompleted: 15 },
        { id: 'researcher', name: 'Researcher', role: 'researcher', status: 'active', tasksCompleted: 87 },
      ]),
    },
    workflowEngine: {
      count: vi.fn(() => 10),
      list: vi.fn(() => [
        {
          id: 'code-quality',
          name: 'Code Quality',
          version: '1.0.0',
          description: 'Analyze code quality',
          category: 'development',
          steps: [
            { id: 's1', name: 'Analyze', description: 'Run analysis', type: 'agent', target: 'critic' },
            { id: 's2', name: 'Report', description: 'Generate report', type: 'agent', target: 'analyst' },
          ],
          triggers: [],
        },
      ]),
      execute: vi.fn(async (id: string) => ({
        workflowId: id,
        name: 'Code Quality',
        status: 'completed' as const,
        startedAt: Date.now() - 1000,
        completedAt: Date.now(),
        stepResults: new Map(),
        summary: 'Workflow completed successfully',
        metrics: { totalDuration: 1000, stepsCompleted: 2, stepsFailed: 0, tokensUsed: 500 },
      })),
    },
    skills: {
      count: vi.fn(() => 7),
      getStats: vi.fn(() => ({ total: 7, active: 5 })),
    },
    memory: {
      getStats: vi.fn(() => ({
        shortTermEntries: 150,
        longTermEntries: 50,
        vectorEntries: 25,
      })),
      search: vi.fn(async () => ({
        entries: [
          {
            id: 'mem-1',
            type: 'short-term' as const,
            content: 'Test memory entry',
            timestamp: Date.now(),
            importance: 5,
            tags: ['test'],
          },
        ],
        scores: [1],
        totalCount: 1,
      })),
    },
    ai: {
      getUsageStats: vi.fn(() => ({
        totalTokens: 100000,
        totalCost: 0.50,
        requestsToday: 42,
      })),
      complete: vi.fn(async (opts: any) => ({
        content: 'Mock AI response',
        usage: { promptTokens: 10, completionTokens: 20, totalTokens: 30 },
        model: 'claude-3-haiku',
        latency: 100,
      })),
    },
    security: {
      getStats: vi.fn(() => ({
        activeSessions: 3,
        auditEntries: 25,
      })),
    },
    spawner: {
      spawnQuick: vi.fn(async () => [
        { taskId: 't1', agentType: 'coder', status: 'success', output: {}, duration: 500 },
      ]),
      spawnGroup: vi.fn(async () => [
        { taskId: 't1', agentType: 'coder', status: 'success', output: {}, duration: 500 },
      ]),
    },
    coordinator: {
      groupsRegistry: {
        get: vi.fn(() => null),
        list: vi.fn(() => []),
      },
      autoCoordinate: vi.fn(async () => []),
    },
    settings: {
      displaySettings: vi.fn(() => ['  Theme  Cyberpunk']),
    },
    getSystemStatus: vi.fn(() => ({
      uptime: 3600000, // 1 hour
      running: true,
      agents: {
        total: 29,
        active: 3,
        idle: 25,
        error: 1,
        tasksCompleted: 1024,
        successRate: 0.94,
      },
      workflows: {
        total: 10,
        active: 2,
        completed: 8,
        failed: 0,
      },
      goals: {
        total: 5,
        pending: 2,
        completed: 3,
        failed: 0,
      },
      memory: {
        shortTermEntries: 150,
        longTermEntries: 50,
        vectorEntries: 25,
      },
      skills: { total: 7, active: 5 },
      aiCost: {
        totalTokens: 100000,
        totalCost: 0.50,
        requestsToday: 42,
      },
      security: {
        activeSessions: 3,
        auditEntries: 25,
      },
      config: {
        autonomousMode: true,
        logLevel: 'info',
        maxConcurrentAgents: 10,
        maxRetries: 3,
        defaultModel: 'gpt-4',
      },
    })),
    runWorkflow: vi.fn(async (id: string) => ({
      workflowId: id,
      name: 'Code Quality',
      status: 'completed' as const,
      startedAt: Date.now() - 1000,
      completedAt: Date.now(),
      stepResults: new Map(),
      summary: 'Workflow completed successfully',
      metrics: { totalDuration: 1000, stepsCompleted: 2, stepsFailed: 0, tokensUsed: 500 },
      error: undefined as string | undefined,
    })),
    submitGoal: vi.fn(async (description: string) => ({
      id: 'goal-123',
      description,
      priority: 'medium' as const,
      status: 'pending' as const,
      subGoals: [],
      assignedAgents: ['planner'],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })),
    getGoal: vi.fn((id: string) => {
      if (id === 'goal-123') {
        return {
          id: 'goal-123',
          description: 'Test goal',
          priority: 'medium' as const,
          status: 'completed' as const,
          subGoals: [
            { id: 'sg-1', description: 'Sub-task 1', status: 'completed' as const, assignedAgents: ['coder'], createdAt: Date.now(), updatedAt: Date.now(), subGoals: [] },
            { id: 'sg-2', description: 'Sub-task 2', status: 'failed' as const, assignedAgents: ['researcher'], createdAt: Date.now(), updatedAt: Date.now(), subGoals: [] },
          ],
          assignedAgents: ['planner'],
          completedAt: Date.now(),
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
      }
      return undefined;
    }),
    log: vi.fn(),
  };
}

// ─── Helper to capture console.log output ─────────────────────────────

function captureConsole(fn: () => Promise<void>): Promise<string[]> {
  const lines: string[] = [];
  const spy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    lines.push(args.map((a) => String(a)).join(' '));
  });

  return fn().then(() => {
    spy.mockRestore();
    return lines;
  });
}

// ═══════════════════════════════════════════════════════════════════════
// Base Setup
// ═══════════════════════════════════════════════════════════════════════

describe('CLICommands', () => {
  let cli: CLICommands;
  let mockOrch: ReturnType<typeof createMockOrch>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockOrch = createMockOrch();
    cli = new CLICommands(mockOrch as any);
  });

  afterEach(() => {
    // Note: 'q'/'quit'/'exit' routes intentionally not tested
    // because they call process.exit(0) which would kill the test runner
  });

  // ════════════════════════════════════════════════════════════════════
  // Menu Routing
  // ════════════════════════════════════════════════════════════════════

  describe('Menu Routing', () => {
    it('should route "1" to listAgents', async () => {
      const spy = vi.spyOn(cli, 'listAgents').mockResolvedValue();

      await (cli as any)['handleMenuInput']('1');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should route "agents" to listAgents', async () => {
      const spy = vi.spyOn(cli, 'listAgents').mockResolvedValue();

      await (cli as any)['handleMenuInput']('agents');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should route "2" to listWorkflows', async () => {
      const spy = vi.spyOn(cli, 'listWorkflows').mockResolvedValue();

      await (cli as any)['handleMenuInput']('2');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should route "workflows" to listWorkflows', async () => {
      const spy = vi.spyOn(cli, 'listWorkflows').mockResolvedValue();

      await (cli as any)['handleMenuInput']('workflows');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should route "3" to runWorkflow with code-quality', async () => {
      await (cli as any)['handleMenuInput']('3');

      expect(mockOrch.runWorkflow).toHaveBeenCalledWith('code-quality', undefined);
    });

    it('should route "4" to runWorkflow with social-campaign', async () => {
      await (cli as any)['handleMenuInput']('4');

      expect(mockOrch.runWorkflow).toHaveBeenCalledWith('social-campaign', undefined);
    });

    it('should route "5" to runWorkflow with client-acquisition', async () => {
      await (cli as any)['handleMenuInput']('5');

      expect(mockOrch.runWorkflow).toHaveBeenCalledWith('client-acquisition', undefined);
    });

    it('should route "6" to runWorkflow with deployment-pipeline', async () => {
      await (cli as any)['handleMenuInput']('6');

      expect(mockOrch.runWorkflow).toHaveBeenCalledWith('deployment-pipeline', undefined);
    });

    it('should route "7" to runWorkflow with website-delivery', async () => {
      await (cli as any)['handleMenuInput']('7');

      expect(mockOrch.runWorkflow).toHaveBeenCalledWith('website-delivery', undefined);
    });

    it('should route "8" to runWorkflow with viral-content-pipeline', async () => {
      await (cli as any)['handleMenuInput']('8');

      expect(mockOrch.runWorkflow).toHaveBeenCalledWith('viral-content-pipeline', undefined);
    });

    it('should route "9" / "analytics" to display analytics panel', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await (cli as any)['handleMenuInput']('9');

      expect(consoleSpy).toHaveBeenCalled();
      expect(mockOrch.getSystemStatus).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('should route "0" / "revenue" to display revenue panel', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await (cli as any)['handleMenuInput']('0');

      expect(consoleSpy).toHaveBeenCalled();
      expect(mockOrch.getSystemStatus).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('should route "a" / "ai" with arguments to AI completion', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await (cli as any)['handleMenuInput']('ai hello world');

      expect(mockOrch.ai.complete).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [{ role: 'user', content: 'hello world' }],
        })
      );
      consoleSpy.mockRestore();
    });

    it('should route "a" without arguments to not call AI', async () => {
      await (cli as any)['handleMenuInput']('ai');

      expect(mockOrch.ai.complete).not.toHaveBeenCalled();
    });

    it('should route "m" / "monitor" to display monitoring panel', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await (cli as any)['handleMenuInput']('m');

      expect(consoleSpy).toHaveBeenCalled();
      expect(mockOrch.getSystemStatus).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('should route "s" / "skills" to display skills info', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await (cli as any)['handleMenuInput']('s');

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('should route "o" / "oauth" to oauthStatus', async () => {
      const spy = vi.spyOn(cli, 'oauthStatus').mockResolvedValue();

      await (cli as any)['handleMenuInput']('o');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should route "t" / "theme" to display theme settings', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await (cli as any)['handleMenuInput']('t');

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it('should route "status" to status()', async () => {
      const spy = vi.spyOn(cli, 'status').mockResolvedValue();

      await (cli as any)['handleMenuInput']('status');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should route "doctor" to systemDoctor()', async () => {
      const spy = vi.spyOn(cli, 'systemDoctor').mockResolvedValue();

      await (cli as any)['handleMenuInput']('doctor');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should route "help" to about()', async () => {
      const spy = vi.spyOn(cli, 'about').mockResolvedValue();

      await (cli as any)['handleMenuInput']('help');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should handle unknown commands gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await (cli as any)['handleMenuInput']('unknown-command-xyz');

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Unknown command')
      );
      consoleSpy.mockRestore();
    });

    it('should be case-insensitive for named commands', async () => {
      const spy = vi.spyOn(cli, 'listAgents').mockResolvedValue();

      await (cli as any)['handleMenuInput']('AGENTS');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should route "Workflows" (mixed case) to listWorkflows', async () => {
      const spy = vi.spyOn(cli, 'listWorkflows').mockResolvedValue();

      await (cli as any)['handleMenuInput']('Workflows');

      expect(spy).toHaveBeenCalledOnce();
    });
  });

  // ════════════════════════════════════════════════════════════════════
  // Status Display
  // ════════════════════════════════════════════════════════════════════

  describe('Status Display', () => {
    it('should display system status with all metric sections', async () => {
      const output = await captureConsole(() => cli.status());

      // Should contain system section headers
      expect(output.length).toBeGreaterThan(0);
      // Should reference key metrics
      const fullText = output.join(' ');

      // System section
      expect(fullText).toContain('SYSTEM STATUS');
      expect(fullText).toContain('Uptime');
      expect(fullText).toContain('Mode');

      // Agents section
      expect(fullText).toContain('Total');
      expect(fullText).toContain('Active');
      expect(fullText).toContain('Tasks Done');
      expect(fullText).toContain('Success Rate');

      // Workflows section
      expect(fullText).toContain('Running');
      expect(fullText).toContain('Complete');
      expect(fullText).toContain('Failed');

      // Memory section
      expect(fullText).toContain('Short Term');
      expect(fullText).toContain('Long Term');

      // AI & Security section
      expect(fullText).toContain('Total Tokens');
      expect(fullText).toContain('Total Cost');
    });

    it('should display about banner with system info', async () => {
      const output = await captureConsole(() => cli.about());

      const fullText = output.join(' ');

      // Should include AURA name
      expect(fullText).toContain('AURA');

      // Should include version info
      expect(fullText).toContain('Version');

      // Should include agent count
      expect(fullText).toContain('29');

      // Should include quick start commands
      expect(fullText).toContain('start');
      expect(fullText).toContain('status');
    });

    it('should display dashboard with menu items', async () => {
      const output = await captureConsole(() => cli.dashboard());

      const fullText = output.join(' ');

      // Should include AURA branding
      expect(fullText).toContain('AURA');

      // Should include menu items
      expect(fullText).toContain('Agents');
      expect(fullText).toContain('Workflows');
      expect(fullText).toContain('Coding');
      expect(fullText).toContain('Social Media');
      expect(fullText).toContain('Clients');

      // Should include metrics
      expect(fullText).toContain('Active Agents');
      expect(fullText).toContain('Tasks Completed');
      expect(fullText).toContain('Success Rate');
    });

    it('should display system doctor with health checks', async () => {
      const output = await captureConsole(() => cli.systemDoctor());

      const fullText = output.join(' ');

      // Should include diagnostic header
      expect(fullText).toContain('SYSTEM DIAGNOSTIC');

      // Should include health checks
      expect(fullText).toContain('Agent System');
      expect(fullText).toContain('Workflow Engine');
      expect(fullText).toContain('Memory System');
      expect(fullText).toContain('AI Router');
      expect(fullText).toContain('Security');
      expect(fullText).toContain('Node.js');

      // Should show health status (txt.status() uppercases)
      expect(fullText).toContain('HEALTHY');
    });

    it('should display API status with provider info', async () => {
      const output = await captureConsole(() => cli.apiStatus());

      const fullText = output.join(' ');

      // Should include API Status header
      expect(fullText).toContain('API');
      expect(fullText).toContain('Status');

      // Should mention API providers
      expect(fullText).toContain('Anthropic');
      expect(fullText).toContain('OpenAI');
    });

    it('should display workflow list with step details', async () => {
      const output = await captureConsole(() => cli.listWorkflows());

      const fullText = output.join(' ');

      expect(fullText).toContain('Code Quality');
      // txt.status() uppercases the value
      expect(fullText).toContain('DEVELOPMENT');
      expect(fullText).toContain('Analyze');
      expect(fullText).toContain('Report');
    });

    it('should display agent list with status info', async () => {
      const output = await captureConsole(() => cli.listAgents());

      const fullText = output.join(' ');

      expect(fullText).toContain('Coder');
      expect(fullText).toContain('Researcher');
      // txt.status() uppercases status values
      expect(fullText).toContain('CODER');
      expect(fullText).toContain('RESEARCHER');
    });

    it('should display OAuth status with provider list', async () => {
      const output = await captureConsole(() => cli.oauthStatus());

      const fullText = output.join(' ');

      expect(fullText).toContain('OAUTH');
      expect(fullText).toContain('github');
      expect(fullText).toContain('google');
    });

    it('should display goal status when goal exists', async () => {
      const output = await captureConsole(() => cli.goalStatus('goal-123'));

      const fullText = output.join(' ');

      expect(fullText).toContain('Test goal');
      // txt.status() uppercases status values
      expect(fullText).toContain('COMPLETED');
      expect(fullText).toContain('Sub-task 1');
      expect(fullText).toContain('Sub-task 2');
    });

    it('should handle missing goal gracefully in goal status', async () => {
      const output = await captureConsole(() => cli.goalStatus('non-existent'));

      const fullText = output.join(' ');

      expect(fullText).toContain('not found');
    });

    it('should display model status with provider info', async () => {
      const output = await captureConsole(() => cli.modelStatus());

      const fullText = output.join(' ');

      expect(fullText).toContain('MODEL PROVIDERS');
      expect(fullText).toContain('Cloud Providers');
      expect(fullText).toContain('Local LLMs');
      expect(fullText).toContain('Ollama');
    });

    it('should display theme list', async () => {
      const output = await captureConsole(() => cli.themeList());

      const fullText = output.join(' ');

      expect(fullText).toContain('THEMES');
      expect(fullText).toContain('Cyberpunk');
      expect(fullText).toContain('Matrix');
    });
  });

  // ════════════════════════════════════════════════════════════════════
  // Workflow Execution & System Commands
  // ════════════════════════════════════════════════════════════════════

  describe('Workflow & System Commands', () => {
    it('should run a workflow and display results', async () => {
      const output = await captureConsole(() => cli.runWorkflow('code-quality'));

      const fullText = output.join(' ');
      expect(fullText).toContain('Starting Workflow');
      expect(fullText).toContain('code-quality');
      expect(fullText).toContain('completed');
    });

    it('should submit a goal and display confirmation', async () => {
      const output = await captureConsole(() => cli.submitGoal('Build a new feature'));

      const fullText = output.join(' ');
      expect(fullText).toContain('Submitting Goal');
      expect(fullText).toContain('Build a new feature');
      // boxen mock only returns the content, not title, so check other output
      expect(fullText).toContain('Submitting Goal');
      expect(fullText).toContain('Build a new feature');
      expect(fullText).toContain('PENDING');  // txt.status() uppercases
    });

    it('should pull a model with Ollama', async () => {
      const output = await captureConsole(() => cli.modelPull('llama3'));

      const fullText = output.join(' ');
      expect(fullText).toContain('Pulling model');
      expect(fullText).toContain('llama3');
    });

    it('should display memory search results', async () => {
      const output = await captureConsole(() => cli.memorySearch('test query'));

      const fullText = output.join(' ');
      expect(fullText).toContain('Memory Search');
      expect(fullText).toContain('test query');
      expect(fullText).toContain('Test memory entry');
    });
  });

  // ════════════════════════════════════════════════════════════════════
  // Theme & Settings Commands
  // ════════════════════════════════════════════════════════════════════

  describe('Theme & Settings Commands', () => {
    it('should apply an existing theme', async () => {
      const output = await captureConsole(() => cli.themeApply('cyberpunk'));

      const fullText = output.join(' ');

      expect(fullText).toContain('Applied theme');
      expect(fullText).toContain('Cyberpunk');
    });

    it('should fail gracefully when applying a non-existent theme', async () => {
      const output = await captureConsole(() => cli.themeApply('nonexistent'));

      const fullText = output.join(' ');

      expect(fullText).toContain('not found');
    });

    it('should customize theme with valid palette options', async () => {
      const output = await captureConsole(() =>
        cli.themeCustomize({ primary: '#ff0000', secondary: '#00ff00' })
      );

      const fullText = output.join(' ');

      expect(fullText).toContain('Theme customized');
    });

    it('should warn when customizing with no valid options', async () => {
      const output = await captureConsole(() =>
        cli.themeCustomize({ invalidKey: '#ff0000' } as any)
      );

      const fullText = output.join(' ');

      expect(fullText).toContain('No valid palette');
    });

    it('should reset theme to defaults', async () => {
      const output = await captureConsole(() => cli.themeReset());

      const fullText = output.join(' ');

      expect(fullText).toContain('reset to defaults');
    });

    it('should display current settings', async () => {
      const output = await captureConsole(() => cli.themeSettings());

      const fullText = output.join(' ');

      expect(fullText).toContain('SETTINGS');
      expect(fullText).toContain('Cyberpunk');
    });

    it('should switch model and display confirmation', async () => {
      const output = await captureConsole(() => cli.modelSwitch('anthropic', 'claude-3-opus'));

      const fullText = output.join(' ');

      expect(fullText).toContain('Switching to');
      expect(fullText).toContain('anthropic');
      expect(fullText).toContain('claude-3-opus');
    });
  });

  // ════════════════════════════════════════════════════════════════════
  // Spawn Commands
  // ════════════════════════════════════════════════════════════════════

  describe('Spawn Commands', () => {
    it('should quick spawn agents and display results', async () => {
      const output = await captureConsole(() => cli.spawnQuick(['coder', 'planner'], 'Write unit tests'));

      const fullText = output.join(' ');

      expect(fullText).toContain('Quick Spawn');
      expect(fullText).toContain('coder');
      expect(fullText).toContain('Write unit tests');
    });

    it('should handle non-existent spawn group gracefully', async () => {
      const output = await captureConsole(() => cli.spawnGroup('nonexistent-group'));

      const fullText = output.join(' ');

      expect(fullText).toContain('not found');
    });

    it('should auto-coordinate and display results', async () => {
      const output = await captureConsole(() => cli.spawnAuto('Build a marketing campaign'));

      const fullText = output.join(' ');

      expect(fullText).toContain('Auto-Coordinate');
      expect(fullText).toContain('Build a marketing campaign');
    });

    it('should list spawn groups', async () => {
      const output = await captureConsole(() => cli.spawnListGroups());

      const fullText = output.join(' ');

      expect(fullText).toContain('AGENT GROUPS');
    });

    it('should list coordination strategies', async () => {
      const output = await captureConsole(() => cli.spawnCoordStrategies());

      const fullText = output.join(' ');

      expect(fullText).toContain('COORDINATION STRATEGIES');
      expect(fullText).toContain('broadcast');
      expect(fullText).toContain('round-robin');
      expect(fullText).toContain('leader-follower');
      expect(fullText).toContain('consensus');
      expect(fullText).toContain('auction');
    });
  });

  // ════════════════════════════════════════════════════════════════════
  // Spawn Menu Routing (sub-command parsing in handleMenuInput)
  // ════════════════════════════════════════════════════════════════════

  describe('Spawn Menu Routing', () => {
    it('should route "p" (no args) to spawnListGroups', async () => {
      const spy = vi.spyOn(cli, 'spawnListGroups').mockResolvedValue();

      await (cli as any)['handleMenuInput']('p');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should route "p groups" to spawnListGroups', async () => {
      const spy = vi.spyOn(cli, 'spawnListGroups').mockResolvedValue();

      await (cli as any)['handleMenuInput']('p groups');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should route "p strategies" to spawnCoordStrategies', async () => {
      const spy = vi.spyOn(cli, 'spawnCoordStrategies').mockResolvedValue();

      await (cli as any)['handleMenuInput']('p strategies');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should route "p quick coder planner" to spawnQuick with default task', async () => {
      const spy = vi.spyOn(cli, 'spawnQuick').mockResolvedValue();

      await (cli as any)['handleMenuInput']('p quick coder planner');

      expect(spy).toHaveBeenCalledWith(
        ['coder', 'planner'],
        'Execute your designated function'
      );
    });

    it('should route "p quick coder planner --task Write tests" with custom task', async () => {
      const spy = vi.spyOn(cli, 'spawnQuick').mockResolvedValue();

      await (cli as any)['handleMenuInput']('p quick coder planner --task Write tests');

      expect(spy).toHaveBeenCalledWith(
        ['coder', 'planner'],
        'Write tests'
      );
    });

    it('should show usage when "p quick" has no agents', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await (cli as any)['handleMenuInput']('p quick');

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Usage:')
      );
      consoleSpy.mockRestore();
    });

    it('should route "p group my-group" to spawnGroup', async () => {
      const spy = vi.spyOn(cli, 'spawnGroup').mockResolvedValue();

      await (cli as any)['handleMenuInput']('p group my-group');

      expect(spy).toHaveBeenCalledWith('my-group');
    });

    it('should show usage when "p group" has no group id', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await (cli as any)['handleMenuInput']('p group');

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Usage:')
      );
      consoleSpy.mockRestore();
    });

    it('should route "p auto Build a campaign" to spawnAuto', async () => {
      const spy = vi.spyOn(cli, 'spawnAuto').mockResolvedValue();

      await (cli as any)['handleMenuInput']('p auto Build a campaign');

      expect(spy).toHaveBeenCalledWith('Build a campaign');
    });

    it('should show usage when "p auto" has no goal', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await (cli as any)['handleMenuInput']('p auto');

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Usage:')
      );
      consoleSpy.mockRestore();
    });

    it('should show unknown command message for invalid spawn sub-command', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await (cli as any)['handleMenuInput']('p unknown-cmd');

      const calls = consoleSpy.mock.calls.flatMap((args) => args.map(String));
      const allText = calls.join(' ');
      expect(allText).toContain('Unknown spawn command');
      expect(allText).toContain('unknown-cmd');
      consoleSpy.mockRestore();
    });

    it('should route "spawn quick coder planner" (full word alias) to spawnQuick', async () => {
      const spy = vi.spyOn(cli, 'spawnQuick').mockResolvedValue();

      await (cli as any)['handleMenuInput']('spawn quick coder planner');

      expect(spy).toHaveBeenCalledWith(
        ['coder', 'planner'],
        'Execute your designated function'
      );
    });

    it('should route "spawn group my-group" (full word alias) to spawnGroup', async () => {
      const spy = vi.spyOn(cli, 'spawnGroup').mockResolvedValue();

      await (cli as any)['handleMenuInput']('spawn group my-group');

      expect(spy).toHaveBeenCalledWith('my-group');
    });

    it('should route "spawn auto" (full word alias) to spawnAuto', async () => {
      const spy = vi.spyOn(cli, 'spawnAuto').mockResolvedValue();

      await (cli as any)['handleMenuInput']('spawn auto Build something');

      expect(spy).toHaveBeenCalledWith('Build something');
    });
  });

  // ════════════════════════════════════════════════════════════════════
  // Workflow Menu Routing (sub-command parsing in handleMenuInput)
  // ════════════════════════════════════════════════════════════════════

  describe('Workflow Menu Routing', () => {
    it('should route "2 run code-quality" to runWorkflow with code-quality', async () => {
      await (cli as any)['handleMenuInput']('2 run code-quality');

      expect(mockOrch.runWorkflow).toHaveBeenCalledWith('code-quality', undefined);
    });

    it('should route "workflows run code-quality" (full words) to runWorkflow', async () => {
      await (cli as any)['handleMenuInput']('workflows run code-quality');

      expect(mockOrch.runWorkflow).toHaveBeenCalledWith('code-quality', undefined);
    });

    it('should route "run code-quality" (raw run alias) to runWorkflow', async () => {
      await (cli as any)['handleMenuInput']('run code-quality');

      expect(mockOrch.runWorkflow).toHaveBeenCalledWith('code-quality', undefined);
    });

    it('should route "2 run" to listWorkflows (graceful fallback when no workflow id)', async () => {
      const spy = vi.spyOn(cli, 'listWorkflows').mockResolvedValue();

      await (cli as any)['handleMenuInput']('2 run');

      expect(spy).toHaveBeenCalledOnce();
    });

    it('should route "workflows run social-campaign --debug" with context params', async () => {
      await (cli as any)['handleMenuInput']('workflows run social-campaign --debug');

      expect(mockOrch.runWorkflow).toHaveBeenCalledWith(
        'social-campaign',
        { params: '--debug' }
      );
    });

    it('should route "2 list" to listWorkflows', async () => {
      const spy = vi.spyOn(cli, 'listWorkflows').mockResolvedValue();

      await (cli as any)['handleMenuInput']('2 list');

      expect(spy).toHaveBeenCalledOnce();
    });

  });

  // ════════════════════════════════════════════════════════════════════
  // Utility Methods (internal)
  // ════════════════════════════════════════════════════════════════════

  describe('Utility Methods', () => {
    it('should format uptime correctly for hours', () => {
      const formatted = (cli as any).formatUptime(3600000);
      expect(formatted).toBe('1h 0m');
    });

    it('should format uptime correctly for days', () => {
      const formatted = (cli as any).formatUptime(90000000);
      expect(formatted).toBe('1d 1h 0m');
    });

    it('should format uptime correctly for minutes only', () => {
      const formatted = (cli as any).formatUptime(300000);
      expect(formatted).toBe('5m 0s');
    });

    it('should format duration for milliseconds', () => {
      const formatted = (cli as any).formatDuration(500);
      expect(formatted).toBe('500ms');
    });

    it('should format duration for seconds', () => {
      const formatted = (cli as any).formatDuration(5000);
      expect(formatted).toBe('5.0s');
    });

    it('should format duration for minutes', () => {
      const formatted = (cli as any).formatDuration(120000);
      expect(formatted).toBe('2m 0s');
    });
  });
});
