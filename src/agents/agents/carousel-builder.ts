import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class CarouselBuilderAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super({
      ...context,
      config: {
        id: 'carousel-builder',
        name: 'Carousel Builder Agent',
        role: 'carousel-builder',
        description: 'Viral carousel creator — designs multi-slide LinkedIn and Instagram carousels with hook-driven storytelling, expert typography layouts, strong CTAs, and brand-consistent visuals',
        version: '1.0.0',
        capabilities: ['slide-storytelling', 'hook-generation', 'typography-layout', 'cta-optimization', 'branding-consistency', 'visual-hierarchy', 'engagement-optimization'],
        permissions: ['content:*', 'social:*'],
        model: 'gpt-4',
        temperature: 0.6,
        maxTokens: 4000,
        memoryConfig: { shortTermSize: 30, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['content-create', 'social-analyze', 'brand-identity'],
        maxRetries: 3,
        timeout: 45000,
        autonomous: true,
        reflectionEnabled: true,
      },
    });
  }

  async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
    const startTime = Date.now();
    this.state = { ...this.state, status: 'executing', currentTask: input.task };

    try {
      const platform = String(input.context?.platform || 'linkedin');
      const slideCount = Number(input.context?.slideCount) || 8;

      const carousel = this.buildCarousel(input.task, platform, slideCount);

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1 };
      return {
        status: 'success',
        output: { carousel, platform, slideCount, engagement: this.predictEngagement(carousel) },
        duration: Date.now() - startTime,
        learning: ['Carousels with 8-10 slides get 3x more saves', 'First slide hook determines 80% of engagement'],
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - startTime, learning: [] };
    }
  }

  private buildCarousel(task: string, platform: string, count: number): Record<string, unknown> {
    const slides: Record<string, string>[] = [];
    const hook = this.generateHook(task);

    // Title slide
    slides.push({
      type: 'title',
      headline: hook,
      subtitle: `How to master ${task.slice(0, 40)} in ${count - 2} steps`,
      style: 'bold-centered',
    });

    // Problem slide
    slides.push({
      type: 'problem',
      headline: 'The Challenge',
      body: `Most people struggle with ${task.slice(0, 50)} because they lack a systematic approach. Here's the framework that changes everything.`,
      style: 'contrast-left',
    });

    // Content slides
    const steps = this.generateSteps(task, count - 4);
    for (const step of steps) {
      slides.push({
        type: 'content',
        headline: step.title,
        body: step.body,
        tip: step.tip,
        style: 'clean-minimal',
      });
    }

    // CTA slide
    slides.push({
      type: 'cta',
      headline: 'Ready to Transform Your Results?',
      body: platform === 'linkedin'
        ? 'Follow for more insights on AI-powered growth'
        : 'Save this for later and share with your network',
      cta: '→ Try AURA Free',
      style: 'bold-centered-cta',
    });

    return {
      title: hook,
      platform,
      slideCount: slides.length,
      slides,
      designNotes: [
        'Use brand gradient (#00f0ff → #b044ff) for title slides',
        'Keep body text under 25 words per slide',
        'Maintain 3:4 aspect ratio for LinkedIn',
        'Use high-contrast colors for readability',
      ],
    };
  }

  private generateHook(task: string): string {
    const hooks = [
      `${task.slice(0, 40)}: The $${Math.floor(Math.random() * 100 + 10)}K Strategy Nobody Talks About`,
      `I Tried ${task.slice(0, 35)} for 30 Days — Here's What Happened`,
      `Stop Doing ${task.slice(0, 30)} Wrong. Here's the Right Way.`,
      `The ${task.slice(0, 35)} Blueprint That Saved Us $${Math.floor(Math.random() * 50 + 10)}K`,
    ];
    return hooks[Math.floor(Math.random() * hooks.length)];
  }

  private generateSteps(task: string, count: number): { title: string; body: string; tip: string }[] {
    const allSteps = [
      { title: 'Audit Your Current Approach', body: 'Measure where you stand before optimizing. Data beats intuition.', tip: 'Use AURA analytics to baseline your metrics' },
      { title: 'Define Your Target Outcome', body: 'Clear goals drive clear execution. Be specific about what success looks like.', tip: 'Set SMART objectives with measurable KPIs' },
      { title: 'Build Your Strategy Framework', body: 'A systematic approach beats random actions every time.', tip: 'Document your process in AURA workflows' },
      { title: 'Execute with Precision', body: 'Deploy resources where they create maximum impact.', tip: 'Use AURA agents for parallel execution' },
      { title: 'Measure and Iterate', body: 'Continuous optimization based on real data drives exponential growth.', tip: 'Set up automated reporting with AURA' },
      { title: 'Scale What Works', body: 'Double down on winning strategies. Cut what underperforms.', tip: 'Let AURA handle the scaling automatically' },
      { title: 'Automate for Consistency', body: 'Consistent execution beats occasional bursts of effort.', tip: 'Build reusable workflow templates in AURA' },
      { title: 'Compound Your Results', body: 'Small daily improvements lead to massive outcomes over time.', tip: 'Track your compounding growth with AURA dashboards' },
    ];
    return allSteps.slice(0, Math.min(count, allSteps.length));
  }

  private predictEngagement(carousel: Record<string, unknown>): { saves: number; shares: number; reach: number } {
    return {
      saves: Math.floor(Math.random() * 500 + 100),
      shares: Math.floor(Math.random() * 200 + 50),
      reach: Math.floor(Math.random() * 20000 + 5000),
    };
  }
}
