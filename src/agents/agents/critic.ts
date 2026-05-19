import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class CriticAgent extends BaseAgent {
  constructor(ctx: AgentContext) {
    super({
      ...ctx,
      config: {
        ...ctx.config,
        id: 'critic',
        name: 'Critic',
        role: 'critic',
        description: 'Quality assurance — reviews outputs, finds issues, suggests improvements',
        version: '1.0.0',
        capabilities: ['code-review', 'quality-assurance', 'validation', 'testing', 'feedback'],
        permissions: ['memory:read', 'ai:generate', 'tools:code'],
        model: 'claude-3-opus',
        temperature: 0.2,
        maxTokens: 4000,
        memoryConfig: { shortTermSize: 50, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['code-analyze', 'ai-complete'],
        maxRetries: 2,
        timeout: 60000,
        autonomous: true,
        reflectionEnabled: true,
      },
    });
  }

  async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
    const start = Date.now();
    this.state = { ...this.state, status: 'thinking', currentTask: input.task };

    try {
      const prompt = `## Critical Review Task
${input.task}

## Instructions
Perform a rigorous review:
1. Check for errors, bugs, and issues
2. Evaluate quality against best practices
3. Identify security concerns
4. Assess scalability and performance
5. Verify completeness
6. Score: 0-100 with detailed reasoning
7. Provide actionable improvement suggestions

Be thorough and honest — this is a critical review.`;

      const aiResponse = await this.ai.complete({
        messages: [{ role: 'user', content: prompt }],
        config: { provider: 'anthropic', model: 'claude-3-opus', temperature: 0.2, maxTokens: 3000 },
      });

      const score = this.calculateScore(aiResponse.content);

      const review = {
        task: input.task,
        review: aiResponse.content,
        score,
        issues: this.extractIssues(aiResponse.content),
        severity: score >= 80 ? 'minor' : score >= 50 ? 'moderate' : 'critical',
        suggestions: this.extractSuggestions(aiResponse.content),
      };

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1, lastActive: Date.now() };

      return {
        status: 'success',
        output: review,
        duration: Date.now() - start,
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - start };
    }
  }

  private calculateScore(text: string): number {
    const scoreMatch = text.match(/(\d{1,3})\s*\/\s*100/);
    if (scoreMatch) return Math.min(parseInt(scoreMatch[1]), 100);
    const qualityWords = text.toLowerCase();
    if (qualityWords.includes('excellent') || qualityWords.includes('outstanding')) return 90;
    if (qualityWords.includes('good') || qualityWords.includes('solid')) return 75;
    if (qualityWords.includes('average') || qualityWords.includes('acceptable')) return 60;
    if (qualityWords.includes('poor') || qualityWords.includes('below')) return 40;
    return 50;
  }

  private extractIssues(text: string): string[] {
    return text.split('\n').filter((l) =>
      l.match(/^[-*]\s*(?:issue|bug|problem|concern|risk|vulnerability)/i)
    ).map((l) => l.trim());
  }

  private extractSuggestions(text: string): string[] {
    return text.split('\n').filter((l) =>
      l.match(/^[-*]\s*(?:suggest|recommend|improve|consider|should)/i)
    ).map((l) => l.trim());
  }
}
