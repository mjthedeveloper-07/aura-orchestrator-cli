import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class AnalystAgent extends BaseAgent {
  constructor(ctx: AgentContext) {
    super({
      ...ctx,
      config: {
        ...ctx.config,
        id: 'analyst',
        name: 'Analyst',
        role: 'analyst',
        description: 'Deep analysis — examines data, identifies patterns, generates insights',
        version: '1.0.0',
        capabilities: ['analysis', 'data-processing', 'pattern-recognition', 'reporting', 'visualization'],
        permissions: ['memory:read', 'memory:write', 'ai:generate', 'tools:search'],
        model: 'claude-3-sonnet',
        temperature: 0.2,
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
      const prompt = `## Analysis Task
${input.task}

## Context
${JSON.stringify(input.context || {})}

## Instructions
Perform a thorough analysis:
1. Examine all inputs carefully
2. Identify patterns, trends, and anomalies
3. Generate quantitative and qualitative insights
4. Provide data-driven recommendations
5. Structure output with clear sections
6. Note any assumptions or limitations`;

      const aiResponse = await this.ai.complete({
        messages: [{ role: 'user', content: prompt }],
        config: { provider: 'anthropic', model: 'claude-3-sonnet', temperature: 0.2, maxTokens: 3000 },
      });

      const analysis = {
        task: input.task,
        analysis: aiResponse.content,
        metrics: this.extractMetrics(aiResponse.content),
        recommendations: this.extractRecommendations(aiResponse.content),
        confidence: this.assessConfidence(aiResponse.content),
      };

      await this.memory.store(analysis, 'long-term', { tags: ['analysis'], importance: 5 });

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1, lastActive: Date.now() };

      return {
        status: 'success',
        output: analysis,
        duration: Date.now() - start,
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - start };
    }
  }

  private extractMetrics(text: string): Record<string, unknown>[] {
    const metrics: Record<string, unknown>[] = [];
    const lines = text.split('\n');
    for (const line of lines) {
      const match = line.match(/(\w+[\w\s]*):\s*(\d+(?:\.\d+)?%?)/);
      if (match) metrics.push({ metric: match[1].trim(), value: match[2] });
    }
    return metrics;
  }

  private extractRecommendations(text: string): string[] {
    return text.split('\n').filter((l) => l.toLowerCase().includes('recommend') || l.toLowerCase().includes('suggest')).map((l) => l.trim());
  }

  private assessConfidence(text: string): number {
    const high = (text.match(/confident|clear|certain|definitely/g) || []).length;
    const low = (text.match(/unclear|uncertain|maybe|perhaps|possibly/g) || []).length;
    const total = high + low;
    return total > 0 ? Math.round((high / total) * 100) : 50;
  }
}
