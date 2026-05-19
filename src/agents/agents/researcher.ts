import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class ResearcherAgent extends BaseAgent {
  constructor(ctx: AgentContext) {
    super({
      ...ctx,
      config: {
        ...ctx.config,
        id: 'researcher',
        name: 'Researcher',
        role: 'researcher',
        description: 'Deep research — gathers information, analyzes markets, investigates competition',
        version: '1.0.0',
        capabilities: ['research', 'search', 'analysis', 'information-gathering', 'data-collection'],
        permissions: ['memory:read', 'memory:write', 'ai:generate', 'tools:search', 'tools:network'],
        model: 'claude-3-sonnet',
        temperature: 0.3,
        maxTokens: 4000,
        memoryConfig: { shortTermSize: 50, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['web-search', 'ai-complete', 'http-request'],
        maxRetries: 3,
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
      const prompt = `## Research Task
${input.task}

## Instructions
1. Search for relevant information
2. Analyze findings
3. Identify key insights
4. Provide sources where possible
5. Format as a structured research brief`;

      const aiResponse = await this.ai.complete({
        messages: [{ role: 'user', content: prompt }],
        config: { provider: 'anthropic', model: 'claude-3-sonnet', temperature: 0.3, maxTokens: 3000 },
      });

      const research = {
        task: input.task,
        findings: aiResponse.content,
        sources: this.extractSources(aiResponse.content),
        keyInsights: this.extractInsights(aiResponse.content),
      };

      await this.memory.store(research, 'long-term', { tags: ['research', ...this.extractTags(input.task)], importance: 6 });

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1, lastActive: Date.now() };

      return {
        status: 'success',
        output: research,
        duration: Date.now() - start,
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - start };
    }
  }

  private extractSources(text: string): string[] {
    return text.split('\n').filter((l) => l.toLowerCase().includes('source') || l.toLowerCase().includes('reference')).map((l) => l.trim());
  }

  private extractInsights(text: string): string[] {
    return text.split('\n').filter((l) => l.match(/^[-*].*:/) || l.toLowerCase().includes('insight')).map((l) => l.trim());
  }

  private extractTags(task: string): string[] {
    const words = task.toLowerCase().split(' ');
    const stopWords = new Set(['the', 'a', 'an', 'in', 'on', 'at', 'for', 'to', 'of', 'and', 'or', 'is', 'are']);
    return words.filter((w) => !stopWords.has(w) && w.length > 3).slice(0, 5);
  }
}
