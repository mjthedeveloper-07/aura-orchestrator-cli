import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class RecoveryAgent extends BaseAgent {
  constructor(ctx: AgentContext) {
    super({
      ...ctx,
      config: {
        ...ctx.config,
        id: 'recovery',
        name: 'Recovery',
        role: 'recovery',
        description: 'Fault recovery — diagnoses failures, retries operations, restores state',
        version: '1.0.0',
        capabilities: ['error-recovery', 'fault-tolerance', 'retry-logic', 'state-restoration'],
        permissions: ['memory:read', 'memory:write', 'ai:generate', 'tools:*', 'system:*'],
        model: 'claude-3-haiku',
        temperature: 0.2,
        maxTokens: 2000,
        memoryConfig: { shortTermSize: 50, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['ai-complete', 'system-info'],
        maxRetries: 5,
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
      const errorInfo = input.context?.error || 'Unknown error';

      const prompt = `## Recovery Operation
### Original Task
${input.task}

### Error Encountered
${JSON.stringify(errorInfo)}

### Instructions
Analyze and recover from this failure:
1. Diagnose the root cause
2. Determine if retry will work
3. Suggest alternative approaches
4. Create recovery plan
5. Identify preventive measures`;

      const aiResponse = await this.ai.complete({
        messages: [{ role: 'user', content: prompt }],
        config: { provider: 'anthropic', model: 'claude-3-haiku', temperature: 0.2, maxTokens: 2000 },
      });

      const recoveryPlan = {
        task: input.task,
        diagnosis: aiResponse.content,
        retryRecommended: !aiResponse.content.toLowerCase().includes('permanent') && !aiResponse.content.toLowerCase().includes('fatal'),
        alternativeApproaches: this.extractAlternatives(aiResponse.content),
        preventiveMeasures: this.extractPreventive(aiResponse.content),
      };

      await this.memory.store(
        { error: errorInfo, recovery: recoveryPlan, timestamp: Date.now() },
        'long-term',
        { tags: ['recovery', 'error'], importance: 8 }
      );

      await this.learn(`Recovery pattern: ${String(errorInfo).slice(0, 60)}`);

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1, lastActive: Date.now() };

      return {
        status: recoveryPlan.retryRecommended ? 'partial' : 'success',
        output: recoveryPlan,
        duration: Date.now() - start,
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - start };
    }
  }

  private extractAlternatives(text: string): string[] {
    return text.split('\n').filter((l) =>
      l.toLowerCase().includes('alternat') || l.toLowerCase().includes('instead') || l.toLowerCase().includes('option')
    ).map((l) => l.trim());
  }

  private extractPreventive(text: string): string[] {
    return text.split('\n').filter((l) =>
      l.toLowerCase().includes('prevent') || l.toLowerCase().includes('avoid') || l.toLowerCase().includes('future')
    ).map((l) => l.trim());
  }
}
