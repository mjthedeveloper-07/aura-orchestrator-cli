import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class SocialMediaAgent extends BaseAgent {
  constructor(ctx: AgentContext) {
    super({
      ...ctx,
      config: {
        ...ctx.config,
        id: 'social-media',
        name: 'Social Media Manager',
        role: 'social-media',
        description: 'Social media automation — content creation, scheduling, trend analysis, engagement',
        version: '1.0.0',
        capabilities: ['content-creation', 'social-management', 'trend-analysis', 'scheduling', 'analytics'],
        permissions: ['memory:read', 'memory:write', 'ai:generate', 'tools:search'],
        model: 'claude-3-sonnet',
        temperature: 0.4,
        maxTokens: 4000,
        memoryConfig: { shortTermSize: 50, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['ai-complete', 'web-search'],
        maxRetries: 2,
        timeout: 60000,
        autonomous: true,
        reflectionEnabled: true,
      },
    });
  }

  async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
    const start = Date.now();
    this.state = { ...this.state, status: 'executing', currentTask: input.task };

    try {
      const platform = this.detectPlatform(input.task);

      const prompt = `## Social Media Content Creation

Task: ${input.task}
Platform: ${platform}

### Instructions
Create engaging, platform-native content:
1. Write compelling copy optimized for ${platform}
2. Include relevant hashtags (5-10)
3. Suggest visual/ media elements
4. Optimize posting time
5. Include engagement hooks (questions, CTAs)
6. Follow ${platform} best practices

Format the content ready to post.`;

      const aiResponse = await this.ai.complete({
        messages: [{ role: 'user', content: prompt }],
        config: { provider: 'anthropic', model: 'claude-3-sonnet', temperature: 0.4, maxTokens: 2000 },
      });

      const content = {
        platform,
        content: aiResponse.content,
        hashtags: this.extractHashtags(aiResponse.content),
        characterCount: aiResponse.content.length,
        seoScore: this.calculateSEOScore(aiResponse.content),
        bestTime: this.getBestPostTime(platform),
      };

      await this.memory.store(content, 'long-term', { tags: ['social', platform], importance: 4 });

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1, lastActive: Date.now() };

      return {
        status: 'success',
        output: content,
        duration: Date.now() - start,
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - start };
    }
  }

  private detectPlatform(task: string): string {
    const lower = task.toLowerCase();
    if (lower.includes('twitter') || lower.includes('x ')) return 'Twitter/X';
    if (lower.includes('linkedin')) return 'LinkedIn';
    if (lower.includes('instagram')) return 'Instagram';
    if (lower.includes('facebook') || lower.includes('fb')) return 'Facebook';
    if (lower.includes('tiktok')) return 'TikTok';
    if (lower.includes('youtube')) return 'YouTube';
    return 'Twitter/X';
  }

  private extractHashtags(text: string): string[] {
    const tags = text.match(/#[\w]+/g);
    return tags || [];
  }

  private calculateSEOScore(content: string): number {
    let score = 50;
    if (content.length > 100) score += 10;
    if (content.length > 200) score += 10;
    if ((content.match(/#/g) || []).length >= 3) score += 10;
    if (content.includes('?')) score += 10; // engagement hook
    if (content.includes('\n')) score += 10; // good formatting
    return Math.min(score, 100);
  }

  private getBestPostTime(platform: string): string {
    const times: Record<string, string> = {
      'Twitter/X': '8-10 AM | 12-3 PM',
      'LinkedIn': '8-10 AM | 12-2 PM',
      'Instagram': '9-11 AM | 7-9 PM',
      'Facebook': '1-4 PM',
      'TikTok': '7-10 AM | 7-11 PM',
      'YouTube': '2-4 PM',
    };
    return times[platform] || '9 AM - 12 PM';
  }
}
