import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class SupportAgent extends BaseAgent {
  constructor(ctx: AgentContext) {
    super({
      ...ctx,
      config: {
        ...ctx.config,
        id: 'support',
        name: 'Support',
        role: 'support',
        description: 'Customer support — handles inquiries, resolves issues, manages tickets',
        version: '1.0.0',
        capabilities: ['customer-support', 'issue-resolution', 'ticketing', 'knowledge-base'],
        permissions: ['memory:read', 'memory:write', 'ai:generate'],
        model: 'claude-3-haiku',
        temperature: 0.3,
        maxTokens: 2000,
        memoryConfig: { shortTermSize: 100, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['ai-complete'],
        maxRetries: 2,
        timeout: 30000,
        autonomous: true,
        reflectionEnabled: false,
      },
    });
  }

  async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
    const start = Date.now();
    this.state = { ...this.state, status: 'executing', currentTask: input.task };

    try {
      const prompt = `## Customer Support Task
${input.task}

## Instructions
Handle this support inquiry:
1. Understand the customer's issue
2. Provide a clear, helpful response
3. Include step-by-step resolution steps
4. Set proper expectations
5. Offer additional assistance
6. Be empathetic and professional

Keep responses concise but thorough.`;

      const aiResponse = await this.ai.complete({
        messages: [{ role: 'user', content: prompt }],
        config: { provider: 'anthropic', model: 'claude-3-haiku', temperature: 0.3, maxTokens: 1500 },
      });

      const ticket = {
        task: input.task,
        response: aiResponse.content,
        resolved: !input.task.toLowerCase().includes('error') && !input.task.toLowerCase().includes('critical'),
        priority: this.detectPriority(input.task),
        category: this.detectCategory(input.task),
      };

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1, lastActive: Date.now() };

      return {
        status: 'success',
        output: ticket,
        duration: Date.now() - start,
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - start };
    }
  }

  private detectPriority(task: string): string {
    const lower = task.toLowerCase();
    if (lower.includes('urgent') || lower.includes('critical') || lower.includes('emergency')) return 'high';
    if (lower.includes('important') || lower.includes('issue') || lower.includes('problem')) return 'medium';
    return 'low';
  }

  private detectCategory(task: string): string {
    const lower = task.toLowerCase();
    if (lower.includes('bug') || lower.includes('error') || lower.includes('crash')) return 'technical';
    if (lower.includes('billing') || lower.includes('payment') || lower.includes('invoice')) return 'billing';
    if (lower.includes('account') || lower.includes('login') || lower.includes('password')) return 'account';
    if (lower.includes('feature') || lower.includes('request') || lower.includes('suggestion')) return 'feature-request';
    return 'general';
  }
}
