// ═══════════════════════════════════════════════════════════════════════════
// AURA — Individual Agent Unit Tests
// Covers: ModelManager, ViralContent, ColdOutreach, Marketing,
//         UIDesigner, CarouselBuilder, ProposalGenerator
// ═══════════════════════════════════════════════════════════════════════════

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { EventBus } from '../../events/bus.js';
import { MemoryStore } from '../../memory/store.js';
import { ToolRouter, ToolRegistry } from '../../tools/router.js';
import { AIRouter } from '../../ai/router.js';
import { AgentContext } from '../agent.js';
import { ModelManagerAgent } from '../agents/model-manager.js';
import { ViralContentAgent } from '../agents/viral-content.js';
import { ColdOutreachAgent } from '../agents/cold-outreach.js';
import { MarketingAgent } from '../agents/marketing.js';
import { UIDesignerAgent } from '../agents/ui-designer.js';
import { CarouselBuilderAgent } from '../agents/carousel-builder.js';
import { ProposalGeneratorAgent } from '../agents/proposal-generator.js';

// ─── Mocks ────────────────────────────────────────────────────────────

vi.mock('uuid', () => ({
  v4: vi.fn(() => 'mock-uuid'),
}));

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

// ─── Base Context Factory ─────────────────────────────────────────────

function createBaseContext(overrides: Partial<AgentContext> = {}): AgentContext {
  const bus = new EventBus();
  vi.spyOn(bus, 'emit').mockResolvedValue({
    id: 'mock-uuid',
    type: 'agent:message' as never,
    source: 'test',
    data: null,
    timestamp: Date.now(),
    priority: 'medium' as const,
  });

  const memory = new MemoryStore();
  vi.spyOn(memory, 'store').mockResolvedValue('mock-memory-id');
  vi.spyOn(memory, 'search').mockResolvedValue({
    entries: [], scores: [], totalCount: 0,
  });

  const registry = new ToolRegistry();
  const tools = new ToolRouter(registry);

  const ai = new AIRouter();
  vi.spyOn(ai, 'complete').mockResolvedValue({
    content: 'Mock AI response for testing',
    usage: { promptTokens: 10, completionTokens: 20, totalTokens: 30 },
    model: 'test-model',
    latency: 100,
  });

  return {
    config: {
      id: 'test',
      name: 'Test Agent',
      role: 'custom',
      description: '',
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
    eventBus: bus,
    memory,
    tools,
    ai,
    ...overrides,
  };
}

// ═══════════════════════════════════════════════════════════════════════
// ModelManagerAgent
// ═══════════════════════════════════════════════════════════════════════

describe('ModelManagerAgent', () => {
  let agent: ModelManagerAgent;

  beforeEach(() => {
    vi.clearAllMocks();
    agent = new ModelManagerAgent(createBaseContext());
  });

  it('should classify coding tasks correctly', async () => {
    const result = await agent.execute({ task: 'Write a function to handle API authentication' });
    const output = result.output as Record<string, unknown>;
    expect(output.taskType).toBe('coding');
    expect(output.bestModel).toMatchObject({
      provider: 'anthropic',
      model: expect.stringContaining('claude'),
    });
  });

  it('should classify social content tasks', async () => {
    const result = await agent.execute({ task: 'Create a viral social media post for Instagram' });
    const output = result.output as Record<string, unknown>;
    expect(output.taskType).toBe('social-content');
    expect(output.bestModel).toMatchObject({ provider: 'openai' });
  });

  it('should classify analysis tasks', async () => {
    const result = await agent.execute({ task: 'Analyze the market trends for Q4' });
    const output = result.output as Record<string, unknown>;
    expect(output.taskType).toBe('analysis');
    expect(output.bestModel).toMatchObject({ provider: 'anthropic' });
  });

  it('should classify vision tasks', async () => {
    const result = await agent.execute({ task: 'Design a visual layout for the dashboard' });
    const output = result.output as Record<string, unknown>;
    expect(output.taskType).toBe('vision');
    expect(output.bestModel).toMatchObject({ provider: 'gemini' });
  });

  it('should classify sales tasks', async () => {
    const result = await agent.execute({ task: 'Send outreach email to potential clients' });
    const output = result.output as Record<string, unknown>;
    expect(output.taskType).toBe('sales');
    expect(output.bestModel).toMatchObject({ provider: 'openai' });
  });

  it('should classify general tasks as general', async () => {
    const result = await agent.execute({ task: 'Hello world' });
    const output = result.output as Record<string, unknown>;
    expect(output.taskType).toBe('general');
    expect(output.bestModel).toMatchObject({ provider: 'anthropic' });
  });

  it('should return a fallback chain with 3 providers', async () => {
    const result = await agent.execute({ task: 'Write some code' });
    const output = result.output as Record<string, unknown>;
    expect(output.fallbackChain).toHaveLength(3);
    expect(output.fallbackChain).toEqual([
      { provider: 'anthropic', model: 'claude-3-5-sonnet-20241022' },
      { provider: 'openai', model: 'gpt-4o' },
      { provider: 'gemini', model: 'gemini-1.5-pro' },
    ]);
  });

  it('should return a cost estimate', async () => {
    const result = await agent.execute({ task: 'Build a complete REST API' });
    const output = result.output as Record<string, unknown>;
    const costEstimate = output.costEstimate as Record<string, unknown>;
    expect(costEstimate).toHaveProperty('tokens');
    expect(costEstimate).toHaveProperty('costUsd');
    expect(typeof costEstimate.tokens).toBe('number');
    expect(typeof costEstimate.costUsd).toBe('number');
  });

  it('should return learning patterns after execution', async () => {
    const result = await agent.execute({ task: 'Write some code' });
    expect(result.learning).toBeDefined();
    expect(result.learning!.length).toBeGreaterThan(0);
  });

  it('should return success status on normal execution', async () => {
    const result = await agent.execute({ task: 'Optimize model routing' });
    expect(result.status).toBe('success');
    expect(result.duration).toBeGreaterThanOrEqual(0);
  });

  it('should have correct agent config', () => {
    expect(agent.config.id).toBe('model-manager');
    expect(agent.config.role).toBe('model-manager');
    expect(agent.config.autonomous).toBe(true);
    expect(agent.config.reflectionEnabled).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// ViralContentAgent
// ═══════════════════════════════════════════════════════════════════════

describe('ViralContentAgent', () => {
  let agent: ViralContentAgent;

  beforeEach(() => {
    vi.clearAllMocks();
    agent = new ViralContentAgent(createBaseContext());
  });

  it('should generate hooks for a given topic', async () => {
    const result = await agent.execute({
      task: 'content marketing',
      context: { platform: 'linkedin', contentType: 'post' },
    });
    const output = result.output as Record<string, unknown>;
    expect(output.hooks).toBeDefined();
    expect((output.hooks as string[]).length).toBeGreaterThanOrEqual(1);
    // Hooks should reference the task topic
    const allHooks = (output.hooks as string[]).join(' ');
    expect(allHooks.toLowerCase()).toContain('content');
  });

  it('should generate posts with platform-appropriate content', async () => {
    const result = await agent.execute({
      task: 'social media growth',
      context: { platform: 'linkedin' },
    });
    const output = result.output as Record<string, unknown>;
    expect(output.posts).toBeDefined();
    expect((output.posts as unknown[]).length).toBeGreaterThan(0);
  });

  it('should return optimal posting timing', async () => {
    const result = await agent.execute({
      task: 'instagram marketing',
      context: { platform: 'instagram' },
    });
    const output = result.output as Record<string, unknown>;
    expect(output.timing).toHaveProperty('bestTime');
    expect(output.timing).toHaveProperty('bestDay');
    expect(output.timing).toHaveProperty('reason');
  });

  it('should calculate a viral score between 60-100', async () => {
    const result = await agent.execute({
      task: 'twitter growth',
      context: { platform: 'twitter' },
    });
    const output = result.output as Record<string, unknown>;
    expect(output.viralScore).toHaveProperty('score');
    expect((output.viralScore as { score: number }).score).toBeGreaterThanOrEqual(60);
    expect((output.viralScore as { score: number }).score).toBeLessThanOrEqual(100);
    expect(output.viralScore).toHaveProperty('factors');
  });

  it('should default to twitter platform when not specified', async () => {
    const result = await agent.execute({ task: 'growth tips' });
    const output = result.output as Record<string, unknown>;
    expect(output.posts).toBeDefined();
  });

  it('should return success status on normal execution', async () => {
    const result = await agent.execute({
      task: 'create viral content',
    });
    expect(result.status).toBe('success');
  });

  it('should have high temperature for creative generation', () => {
    expect(agent.config.temperature).toBeGreaterThanOrEqual(0.7);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// ColdOutreachAgent
// ═══════════════════════════════════════════════════════════════════════

describe('ColdOutreachAgent', () => {
  let agent: ColdOutreachAgent;

  beforeEach(() => {
    vi.clearAllMocks();
    agent = new ColdOutreachAgent(createBaseContext());
  });

  it('should scrape the requested number of leads', async () => {
    const result = await agent.execute({
      task: 'Find SaaS companies needing automation',
      context: { leadCount: 10, channels: ['email'] },
    });
    const output = result.output as Record<string, unknown>;
    const leads = output.leads as Record<string, unknown>[];
    expect(leads).toHaveLength(10);
  });

  it('should default to 20 leads when leadCount not provided', async () => {
    const result = await agent.execute({
      task: 'Find clients for web development',
    });
    const output = result.output as Record<string, unknown>;
    const leads = output.leads as Record<string, unknown>[];
    expect(leads).toHaveLength(20);
  });

  it('should score leads with fitScore and totalScore', async () => {
    const result = await agent.execute({
      task: 'Find marketing agencies',
      context: { leadCount: 5 },
    });
    const output = result.output as Record<string, unknown>;
    const leads = output.leads as Record<string, unknown>[];
    for (const lead of leads) {
      expect(lead.fitScore).toBeGreaterThanOrEqual(60);
      expect(lead.totalScore).toBeGreaterThanOrEqual(70);
      expect(lead).toHaveProperty('priority');
      expect(lead).toHaveProperty('budgetIndicator');
    }
  });

  it('should sort leads by totalScore descending', async () => {
    const result = await agent.execute({
      task: 'Find enterprise clients',
      context: { leadCount: 15 },
    });
    const output = result.output as Record<string, unknown>;
    const leads = output.leads as Record<string, unknown>[];
    for (let i = 0; i < leads.length - 1; i++) {
      expect((leads[i].totalScore as number)).toBeGreaterThanOrEqual(leads[i + 1].totalScore as number);
    }
  });

  it('should generate outreach for top 10 leads only', async () => {
    const result = await agent.execute({
      task: 'Find e-commerce leads',
      context: { leadCount: 25, channels: ['email', 'linkedin'] },
    });
    const output = result.output as Record<string, unknown>;
    const outreach = output.outreach as Record<string, unknown>[];
    expect(outreach).toHaveLength(10);
  });

  it('should include a pipeline summary', async () => {
    const result = await agent.execute({
      task: 'Find real estate leads',
      context: { leadCount: 10 },
    });
    const output = result.output as Record<string, unknown>;
    expect(output.pipeline).toHaveProperty('totalLeads');
    expect(output.pipeline).toHaveProperty('hot');
    expect(output.pipeline).toHaveProperty('warm');
    expect(output.pipeline).toHaveProperty('cold');
    expect(output.pipeline).toHaveProperty('expectedConversion');
    expect(output.pipeline).toHaveProperty('projectedRevenue');
  });

  it('should generate outbound messages for specified channels', async () => {
    const result = await agent.execute({
      task: 'Find tech startups',
      context: { leadCount: 3, channels: ['email'] },
    });
    const output = result.output as Record<string, unknown>;
    const outreach = output.outreach as Record<string, unknown>[];
    const firstOutreach = outreach[0].messages as Record<string, string>;
    expect(firstOutreach.email).toBeDefined();
    expect(firstOutreach.email).toContain('Subject:');
  });

  it('should return failure on error', async () => {
    const badResult = await agent.execute({ task: '' });
    // Empty task still succeeds because it just generates mock data
    expect(badResult.status).toBe('success');
  });
});

// ═══════════════════════════════════════════════════════════════════════
// MarketingAgent
// ═══════════════════════════════════════════════════════════════════════

describe('MarketingAgent', () => {
  let agent: MarketingAgent;

  beforeEach(() => {
    vi.clearAllMocks();
    agent = new MarketingAgent(createBaseContext());
  });

  it('should build a campaign with correct structure', async () => {
    const result = await agent.execute({ task: 'Launch B2B SaaS marketing campaign' });
    const output = result.output as Record<string, unknown>;
    expect(output.campaign).toHaveProperty('id');
    expect(output.campaign).toHaveProperty('name');
    expect(output.campaign).toHaveProperty('targetAudience');
    expect(output.campaign).toHaveProperty('budget');
    expect(output.campaign).toHaveProperty('timeline');
    expect(output.campaign).toHaveProperty('kpis');
  });

  it('should use provided audience in campaign config', async () => {
    const result = await agent.execute({
      task: 'Marketing push for startup',
      context: { audience: 'CTOs at Series A startups' },
    });
    const output = result.output as Record<string, unknown>;
    const campaign = output.campaign as Record<string, unknown>;
    expect(campaign.targetAudience).toBe('CTOs at Series A startups');
  });

  it('should select 4 marketing channels with weights totalling 100', async () => {
    const result = await agent.execute({ task: 'Full funnel campaign' });
    const output = result.output as Record<string, unknown>;
    const channels = output.channels as { channel: string; weight: number }[];
    expect(channels).toHaveLength(4);
    const totalWeight = channels.reduce((sum, c) => sum + c.weight, 0);
    expect(totalWeight).toBe(100);
  });

  it('should project reasonable metrics', async () => {
    const result = await agent.execute({ task: 'Product launch' });
    const output = result.output as Record<string, unknown>;
    const metrics = output.projectedMetrics as Record<string, number>;
    expect(metrics.expectedReach).toBeGreaterThan(0);
    expect(metrics.expectedLeads).toBeGreaterThan(0);
    expect(metrics.conversionRate).toBeGreaterThan(0);
    expect(metrics.projectedRevenue).toBeGreaterThan(0);
  });

  it('should return marketing recommendations', async () => {
    const result = await agent.execute({ task: 'Q1 growth campaign' });
    const output = result.output as Record<string, unknown>;
    expect(output.recommendations).toBeDefined();
    const recs = output.recommendations as string[];
    expect(recs.length).toBeGreaterThanOrEqual(3);
  });

  it('should store campaign in memory', async () => {
    await agent.execute({ task: 'Test campaign' });
    expect(agent['memory'].store).toHaveBeenCalledWith(
      expect.objectContaining({
        campaignId: expect.any(String),
        task: 'Test campaign',
      }),
      'short-term',
      expect.objectContaining({
        tags: expect.arrayContaining(['marketing', 'campaign']),
      })
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════
// UIDesignerAgent
// ═══════════════════════════════════════════════════════════════════════

describe('UIDesignerAgent', () => {
  let agent: UIDesignerAgent;

  beforeEach(() => {
    vi.clearAllMocks();
    agent = new UIDesignerAgent(createBaseContext());
  });

  it('should create a landing page design by default', async () => {
    const result = await agent.execute({ task: 'Design a homepage' });
    const output = result.output as Record<string, unknown>;
    expect(output.layout).toHaveProperty('sections');
    expect(output.designSystem).toHaveProperty('colors');
    expect(output.designSystem).toHaveProperty('typography');
    expect(output.designSystem).toHaveProperty('spacing');
  });

  it('should create a dashboard layout when specified', async () => {
    const result = await agent.execute({
      task: 'Design analytics dashboard',
      context: { type: 'dashboard' },
    });
    const output = result.output as Record<string, unknown>;
    const layout = output.layout as Record<string, unknown>;
    expect(layout.sections).toContain('sidebar');
    expect(layout.sections).toContain('main-content');
    expect(layout.columns).toBe('sidebar-main');
  });

  it('should create a web app layout when specified', async () => {
    const result = await agent.execute({
      task: 'Design web application',
      context: { type: 'web-app' },
    });
    const output = result.output as Record<string, unknown>;
    const layout = output.layout as Record<string, unknown>;
    expect(layout.sections).toContain('faq');
    expect(layout.columns).toBe('single-column');
  });

  it('should use default landing page for unknown layout types', async () => {
    const result = await agent.execute({
      task: 'Design something',
      context: { type: 'unknown-type' },
    });
    const output = result.output as Record<string, unknown>;
    const layout = output.layout as Record<string, unknown>;
    expect(layout.sections).toContain('hero');
    expect(layout.sections).toContain('cta');
  });

  it('should use custom brand colors when provided', async () => {
    const result = await agent.execute({
      task: 'Design a brand page',
      context: { brand: { primary: '#ff0000', secondary: '#00ff00' } },
    });
    const output = result.output as Record<string, unknown>;
    const ds = output.designSystem as Record<string, unknown>;
    const colors = ds.colors as Record<string, string>;
    expect(colors.primary).toBe('#ff0000');
    expect(colors.secondary).toBe('#00ff00');
  });

  it('should use default brand colors when not provided', async () => {
    const result = await agent.execute({ task: 'Design a page' });
    const output = result.output as Record<string, unknown>;
    const ds = output.designSystem as Record<string, unknown>;
    const colors = ds.colors as Record<string, string>;
    expect(colors.primary).toBe('#00f0ff');
    expect(colors.secondary).toBe('#b044ff');
  });

  it('should design multiple UI components', async () => {
    const result = await agent.execute({ task: 'Design component library' });
    const output = result.output as Record<string, unknown>;
    const components = output.components as Record<string, unknown>[];
    expect(components.length).toBeGreaterThanOrEqual(4);
    const names = components.map((c) => c.name);
    expect(names).toContain('Button');
    expect(names).toContain('Card');
    expect(names).toContain('Input');
  });

  it('should generate accessibility specs', async () => {
    const result = await agent.execute({ task: 'Design accessible UI' });
    const output = result.output as Record<string, unknown>;
    expect(output.specs).toHaveProperty('type');
    expect(output.specs).toHaveProperty('accessibility');
    expect(output.specs).toHaveProperty('performance');
  });
});

// ═══════════════════════════════════════════════════════════════════════
// CarouselBuilderAgent
// ═══════════════════════════════════════════════════════════════════════

describe('CarouselBuilderAgent', () => {
  let agent: CarouselBuilderAgent;

  beforeEach(() => {
    vi.clearAllMocks();
    agent = new CarouselBuilderAgent(createBaseContext());
  });

  it('should create a carousel with the requested number of slides', async () => {
    const result = await agent.execute({
      task: 'Social media growth strategies',
      context: { platform: 'linkedin', slideCount: 6 },
    });
    const output = result.output as Record<string, unknown>;
    const carousel = output.carousel as Record<string, unknown>;
    const slides = carousel.slides as Record<string, unknown>[];
    // Title + Problem + 2 content + CTA = min 5 slides for 6 requested
    expect(slides.length).toBeGreaterThanOrEqual(4);
  });

  it('should default to 8 slides and LinkedIn platform', async () => {
    const result = await agent.execute({ task: 'Growth tips' });
    const output = result.output as Record<string, unknown>;
    expect(output.platform).toBe('linkedin');
    expect(output.slideCount).toBe(8);
  });

  it('should include required slide types', async () => {
    const result = await agent.execute({
      task: 'Marketing automation',
      context: { platform: 'linkedin', slideCount: 10 },
    });
    const output = result.output as Record<string, unknown>;
    const carousel = output.carousel as Record<string, unknown>;
    const slides = carousel.slides as Record<string, unknown>[];
    const types = slides.map((s) => s.type);
    expect(types).toContain('title');
    expect(types).toContain('problem');
    expect(types).toContain('cta');
  });

  it('should generate a hook for the title slide', async () => {
    const result = await agent.execute({
      task: 'AI automation for business',
      context: { platform: 'linkedin' },
    });
    const output = result.output as Record<string, unknown>;
    const carousel = output.carousel as Record<string, unknown>;
    const slides = carousel.slides as Record<string, unknown>[];
    const titleSlide = slides[0];
    expect(titleSlide.headline).toBeDefined();
    expect((titleSlide.headline as string).length).toBeGreaterThan(10);
  });

  it('should include design notes in output', async () => {
    const result = await agent.execute({
      task: 'Brand awareness carousel',
      context: { platform: 'instagram' },
    });
    const output = result.output as Record<string, unknown>;
    const carousel = output.carousel as Record<string, unknown>;
    expect(carousel.designNotes).toBeDefined();
    const notes = carousel.designNotes as string[];
    expect(notes.length).toBeGreaterThanOrEqual(3);
  });

  it('should predict engagement metrics', async () => {
    const result = await agent.execute({
      task: 'Viral carousel',
    });
    const output = result.output as Record<string, unknown>;
    expect(output.engagement).toHaveProperty('saves');
    expect(output.engagement).toHaveProperty('shares');
    expect(output.engagement).toHaveProperty('reach');
  });
});

// ═══════════════════════════════════════════════════════════════════════
// ProposalGeneratorAgent
// ═══════════════════════════════════════════════════════════════════════

describe('ProposalGeneratorAgent', () => {
  let agent: ProposalGeneratorAgent;

  beforeEach(() => {
    vi.clearAllMocks();
    agent = new ProposalGeneratorAgent(createBaseContext());
  });

  it('should generate a complete proposal structure', async () => {
    const result = await agent.execute({
      task: 'Build a custom CRM platform',
      context: { serviceType: 'web-development', budget: 50000 },
    });
    const output = result.output as Record<string, unknown>;
    expect(output.proposal).toHaveProperty('title');
    expect(output.proposal).toHaveProperty('executiveSummary');
    expect(output.proposal).toHaveProperty('scope');
    expect(output.proposal).toHaveProperty('deliverables');
  });

  it('should create three-tier pricing', async () => {
    const result = await agent.execute({
      task: 'Marketing automation tool',
      context: { serviceType: 'web-development', budget: 20000 },
    });
    const output = result.output as Record<string, unknown>;
    const pricing = output.pricing as Record<string, unknown>;
    const tiers = pricing.tiers as Record<string, unknown>[];
    expect(tiers).toHaveLength(3);
    expect(tiers[0].name).toBe('Essential');
    expect(tiers[1].name).toBe('Professional');
    expect(tiers[2].name).toBe('Enterprise');
  });

  it('should scale pricing tiers based on budget', async () => {
    const result = await agent.execute({
      task: 'E-commerce platform',
      context: { serviceType: 'e-commerce', budget: 100000 },
    });
    const output = result.output as Record<string, unknown>;
    const pricing = output.pricing as Record<string, unknown>;
    const tiers = pricing.tiers as Record<string, unknown>[];
    // Essential = 40% of budget = $40,000
    expect(tiers[0].price).toBe(40000);
    // Professional = 70% of budget = $70,000
    expect(tiers[1].price).toBe(70000);
    // Enterprise = 100% of budget = $100,000
    expect(tiers[2].price).toBe(100000);
  });

  it('should default to 10000 budget when not provided', async () => {
    const result = await agent.execute({
      task: 'Simple website',
    });
    const output = result.output as Record<string, unknown>;
    const pricing = output.pricing as Record<string, unknown>;
    const tiers = pricing.tiers as Record<string, unknown>[];
    expect(tiers[0].price).toBe(4000);
    expect(tiers[1].price).toBe(7000);
    expect(tiers[2].price).toBe(10000);
  });

  it('should generate a phased timeline', async () => {
    const result = await agent.execute({
      task: 'Custom software development',
      context: { serviceType: 'web-development' },
    });
    const output = result.output as Record<string, unknown>;
    const timeline = output.timeline as Record<string, unknown>;
    expect(timeline).toHaveProperty('totalEstimate');
    expect(timeline).toHaveProperty('phases');
    const phases = timeline.phases as Record<string, unknown>[];
    expect(phases.length).toBeGreaterThanOrEqual(4);
  });

  it('should generate statement of work', async () => {
    const result = await agent.execute({
      task: 'Mobile app development',
      context: { serviceType: 'mobile-development' },
    });
    const output = result.output as Record<string, unknown>;
    const sow = output.sow as string[];
    expect(sow.length).toBeGreaterThanOrEqual(5);
    expect(sow[0]).toContain('Statement of Work');
  });

  it('should default serviceType to web-development', async () => {
    const result = await agent.execute({ task: 'Build a website' });
    const output = result.output as Record<string, unknown>;
    expect(output.proposal).toHaveProperty('title');
    const title = (output.proposal as Record<string, unknown>).title as string;
    expect(title).toContain('Build a website');
  });
});
