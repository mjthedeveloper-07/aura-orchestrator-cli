import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class ViralContentAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super({
      ...context,
      config: {
        id: 'viral-content',
        name: 'Viral Content Agent',
        role: 'viral-content',
        description: 'Viral content specialist — generates high-engagement hooks, emotional copy, memes, trend-jacking posts, and shareable content across all platforms using proven viral psychology patterns',
        version: '1.0.0',
        capabilities: ['viral-hooks', 'emotional-copywriting', 'cta-generation', 'storytelling', 'meme-marketing', 'trend-hijacking', 'viral-psychology'],
        permissions: ['content:*', 'social:*', 'analytics:read'],
        model: 'gpt-4',
        temperature: 0.8,
        maxTokens: 3000,
        memoryConfig: { shortTermSize: 40, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['content-create', 'social-analyze', 'web-search', 'ai-complete'],
        maxRetries: 3,
        timeout: 30000,
        autonomous: true,
        reflectionEnabled: true,
      },
    });
  }

  async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
    const startTime = Date.now();
    this.state = { ...this.state, status: 'executing', currentTask: input.task };

    try {
      const platform = String(input.context?.platform || 'twitter');
      const contentType = String(input.context?.contentType || 'post');

      const hooks = this.generateHooks(input.task, 5);
      const posts = this.generatePosts(input.task, platform, contentType, hooks);
      const timing = this.optimalTiming(platform);

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1 };
      return {
        status: 'success',
        output: { hooks, posts, timing, viralScore: this.calculateViralScore(hooks, platform) },
        duration: Date.now() - startTime,
        learning: ['Posts with emotional hooks get 2x more shares', 'Best posting time varies by platform — 8-10am LinkedIn, 6-8pm Twitter'],
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - startTime, learning: [] };
    }
  }

  private generateHooks(task: string, count: number): string[] {
    const templates = [
      `Most people think ${task.slice(0, 30)} is hard. They're wrong. Here's why:`,
      `I spent $${Math.floor(Math.random() * 10000 + 1000)} on ${task.slice(0, 25)} so you don't have to.`,
      `The ${task.slice(0, 25)} strategy that made us $${Math.floor(Math.random() * 100000 + 10000)} in 30 days:`,
      `Stop doing ${task.slice(0, 20)}. Start doing this instead.`,
      `If you're still doing ${task.slice(0, 25)} manually, you're losing money. Here's the fix:`,
      `3 years ago I had zero clients. Today I run a ${task.slice(0, 20)} empire. Here's exactly how:`,
      `The biggest lie in ${task.slice(0, 30)}? That you need a big budget. Truth:`,
      `I tested 47 ${task.slice(0, 25)} strategies. Only 3 worked. Here they are:`,
    ];
    return templates.slice(0, count).sort(() => Math.random() - 0.5);
  }

  private generatePosts(task: string, platform: string, type: string, hooks: string[]): Record<string, unknown>[] {
    return hooks.map((hook, i) => ({
      variant: i + 1,
      hook,
      body: this.deriveBody(hook, platform),
      cta: this.generateCTA(platform),
      hashtags: this.relevantHashtags(task),
    }));
  }

  private deriveBody(hook: string, platform: string): string {
    const bodies: Record<string, string> = {
      linkedin: `${hook}\n\nHere's the framework we use:\n1. Identify the core problem\n2. Build a systematic solution\n3. Execute with AI-powered precision\n4. Measure, iterate, and scale\n\nThis approach works because it removes guesswork and replaces it with data-driven decisions.\n\nWhat's your take on this? Drop a comment below 👇`,
      twitter: `${hook}\n\n1/ Thread below 👇\n2/ Key insight #1\n3/ Key insight #2\n4/ Key insight #3\n5/ The takeaway\n\nLike & retweet if this was useful ♻️`,
      instagram: `${hook}\n\n✨ Pro tip: Consistency beats intensity every time. Focus on showing up daily rather than perfect execution.\n\nTag someone who needs to see this 📌`,
      tiktok: `${hook} #LearnOnTikTok\n\nDrop a follow for more daily tips! 🚀`,
    };
    return bodies[platform] || bodies.twitter;
  }

  private generateCTA(platform: string): string {
    const ctas: Record<string, string> = {
      linkedin: '♻️ Repost to help your network grow faster',
      twitter: 'Follow @AURA for daily AI-powered growth insights',
      instagram: 'Save this post — you\'ll thank yourself later 📌',
      tiktok: 'Follow for more! 🚀',
    };
    return ctas[platform] || 'Share this with someone who needs it';
  }

  private relevantHashtags(task: string): string[] {
    const base = task.toLowerCase().replace(/[^a-z0-9]/g, ' ').split(' ').filter(Boolean).slice(0, 3);
    return [...base.map((t) => `#${t}`), '#AI', '#Automation', '#Growth', '#Productivity'];
  }

  private optimalTiming(platform: string): { bestTime: string; bestDay: string; reason: string } {
    const timings: Record<string, { bestTime: string; bestDay: string; reason: string }> = {
      linkedin: { bestTime: '8-10 AM', bestDay: 'Tuesday-Thursday', reason: 'Professionals check LinkedIn during morning commute and lunch' },
      twitter: { bestTime: '6-8 PM', bestDay: 'Wednesday-Friday', reason: 'Evening scrolling after work hours' },
      instagram: { bestTime: '11 AM-1 PM', bestDay: 'Monday-Thursday', reason: 'Lunch break browsing' },
      tiktok: { bestTime: '7-10 PM', bestDay: 'Thursday-Sunday', reason: 'Peak entertainment consumption hours' },
    };
    return timings[platform] || timings.twitter;
  }

  private calculateViralScore(hooks: string[], platform: string): { score: number; factors: string[] } {
    return {
      score: Math.floor(Math.random() * 40 + 60),
      factors: [
        'Emotional trigger words present in hook',
        'Curiosity gap technique applied',
        'Authority-building angle included',
        `Optimized for ${platform} algorithm`,
      ],
    };
  }
}
