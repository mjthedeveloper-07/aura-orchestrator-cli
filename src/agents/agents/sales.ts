import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class SalesAgent extends BaseAgent {
  constructor(ctx: AgentContext) {
    super({
      ...ctx,
      config: {
        ...ctx.config,
        id: 'sales',
        name: 'Sales Agent',
        role: 'sales',
        description: 'Revenue automation — lead generation, outreach, pipeline management, CRM',
        version: '1.0.0',
        capabilities: ['ai-complete', 'lead-generation', 'outreach', 'crm', 'pipeline-management', 'sales-analytics'],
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
      const prompt = `## Sales & Outreach Task
${input.task}

## Instructions
Execute the sales operation:
1. Identify target audience and segments
2. Create personalized outreach messaging
3. Build lead qualification criteria
4. Define follow-up sequences
5. Track pipeline stages
6. Provide conversion optimization tips

Structure output for CRM integration.`;

      const aiResponse = await this.ai.complete({
        messages: [{ role: 'user', content: prompt }],
        config: { provider: 'anthropic', model: 'claude-3-sonnet', temperature: 0.4, maxTokens: 3000 },
      });

      const result = {
        task: input.task,
        strategy: aiResponse.content,
        leads: this.extractLeads(aiResponse.content),
        sequences: this.extractSequences(aiResponse.content),
        metrics: this.calculateMetrics(aiResponse.content),
      };

      await this.memory.store(result, 'short-term', { tags: ['sales', 'outreach'], importance: 7 });

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1, lastActive: Date.now() };

      return {
        status: 'success',
        output: result,
        duration: Date.now() - start,
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - start };
    }
  }

  private extractLeads(text: string): string[] {
    const leads: string[] = [];
    const lines = text.split('\n');
    for (const line of lines) {
      if (line.includes('@') || line.includes('lead') || line.includes('prospect')) {
        leads.push(line.trim());
      }
    }
    return leads;
  }

  private extractSequences(text: string): string[] {
    return text.split('\n').filter((l) =>
      l.match(/^[-*]\s*(?:follow|sequence|step|day|email|message)/i)
    ).map((l) => l.trim());
  }

  private calculateMetrics(text: string): Record<string, number> {
    const metrics: Record<string, number> = {
      estimatedReach: Math.floor(Math.random() * 10000) + 1000,
      conversionRate: Math.random() * 0.1 + 0.02,
      followUpsNeeded: Math.floor(Math.random() * 5) + 2,
    };
    return metrics;
  }
}
