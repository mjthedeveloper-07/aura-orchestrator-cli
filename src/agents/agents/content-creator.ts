import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class ContentCreatorAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super({
      ...context,
      config: {
        id: 'content-creator',
        name: 'Content Creator',
        role: 'content-creator',
        description: 'AI-powered content strategist and creator — blog posts, newsletters, video scripts, social copy, whitepapers, case studies with SEO optimization and multi-channel repurposing',
        version: '1.0.0',
        capabilities: ['blog-writing', 'newsletter-creation', 'video-scripting', 'copywriting', 'seo-content', 'content-repurposing', 'brand-voice'],
        permissions: ['content:*', 'social:*', 'analytics:read'],
        model: 'gpt-4',
        temperature: 0.6,
        maxTokens: 4000,
        memoryConfig: { shortTermSize: 40, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['content-create', 'social-scheduler', 'seo-analyze', 'ai-complete'],
        maxRetries: 3,
        timeout: 60000,
        autonomous: true,
        reflectionEnabled: true,
      },
    });
  }

  async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
    const startTime = Date.now();
    this.state = { ...this.state, status: 'executing', currentTask: input.task };

    try {
      const format = String(input.context?.format || 'blog-post');
      const tone = String(input.context?.tone || 'professional');

      const content = this.generateContent(input.task, format, tone);
      const seoData = this.optimizeSEO(input.task);

      await this.memory.store(
        { task: input.task, format, content, seoData },
        'long-term',
        { tags: ['content', format], importance: 6, agentId: this.config.id }
      );

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1 };
      return {
        status: 'success',
        output: { content, seoData, repurposePlan: this.generateRepurposePlan(format), format, tone },
        duration: Date.now() - startTime,
        learning: ['Long-form content drives 3x more engagement', 'Repurpose every asset into 5+ formats'],
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - startTime, learning: [] };
    }
  }

  private generateContent(task: string, format: string, tone: string): { headline: string; body: string; ctas: string[] } {
    return {
      headline: `The Ultimate Guide to ${task.slice(0, 50)} [2025 Edition]`,
      body: `## Introduction\n\n${task}\n\nIn today's rapidly evolving landscape, staying ahead requires intelligent automation and strategic execution. This ${format} will guide you through everything you need to know.\n\n## Key Insights\n\n1. **Strategic Foundation**: Build on principles that scale\n2. **Execution Excellence**: Deploy with precision, measure results\n3. **Continuous Optimization**: Iterate with data-driven feedback\n\n## Why AURA?\n\nAURA's autonomous operating system handles the complexity so you can focus on what matters: growth.`,
      ctas: ['Try AURA free →', 'Book a demo →', 'Read case studies →'],
    };
  }

  private optimizeSEO(task: string): Record<string, unknown> {
    return {
      focusKeyword: task.slice(0, 40).toLowerCase().replace(/\s+/g, '-'),
      metaDescription: `Learn how to ${task.slice(0, 80).toLowerCase()} with AURA's autonomous AI operating system.`,
      suggestions: ['Include keyword in first 100 words', 'Add 3-5 internal links', 'Use FAQ schema'],
    };
  }

  private generateRepurposePlan(format: string): { source: string; targets: string[] } {
    return {
      source: format,
      targets: ['LinkedIn Article', 'Twitter Thread (10 tweets)', 'Newsletter Issue', 'Video Script (3 min)', 'Instagram Carousel', 'Podcast Episode Outline'],
    };
  }
}
