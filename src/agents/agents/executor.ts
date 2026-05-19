import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class ExecutorAgent extends BaseAgent {
  constructor(ctx: AgentContext) {
    super({
      ...ctx,
      config: {
        ...ctx.config,
        id: 'executor',
        name: 'Executor',
        role: 'executor',
        description: 'General purpose task executor — handles any task across domains',
        version: '1.0.0',
        capabilities: ['execution', 'general-tasks', 'automation', 'processing'],
        permissions: ['memory:read', 'memory:write', 'ai:generate', 'tools:*'],
        model: 'claude-3-haiku',
        temperature: 0.3,
        maxTokens: 4000,
        memoryConfig: { shortTermSize: 50, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['ai-complete', 'system-info', 'web-search'],
        maxRetries: 2,
        timeout: 60000,
        autonomous: true,
        reflectionEnabled: false,
      },
    });
  }

  async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
    const start = Date.now();
    this.state = { ...this.state, status: 'executing', currentTask: input.task };

    try {
      const prompt = `## Task Execution
${input.task}

## Instructions
Complete this task thoroughly:
1. Understand the full requirement
2. Execute with precision and completeness
3. Format output clearly with sections
4. Include all necessary details
5. Verify the output meets requirements`;

      const aiResponse = await this.ai.complete({
        messages: [{ role: 'user', content: prompt }],
        config: { provider: 'anthropic', model: 'claude-3-haiku', temperature: 0.3, maxTokens: 2000 },
      });

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1, lastActive: Date.now() };

      return {
        status: 'success',
        output: { task: input.task, result: aiResponse.content },
        duration: Date.now() - start,
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - start };
    }
  }
}
