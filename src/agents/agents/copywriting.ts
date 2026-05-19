import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class CopywritingAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super({
      ...context,
      config: {
        ...context.config,
        id: 'copywriting',
        name: 'Copywriting',
        role: 'content-creator',
        description: 'Marketing copy generation',
        capabilities: ['content-creator-tasks'],
      }
    });
  }

  async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
    this.state.status = 'executing';
    
    // Default implementation
    const result = await this.ai.complete({
      messages: [{ role: 'user', content: `Execute task as ${this.config.name}: ${input.task}` }],
      config: { provider: 'anthropic', model: 'claude-3-haiku' }
    });

    this.state.status = 'idle';
    this.state.tasksCompleted++;

    return {
      status: 'success',
      output: result.content,
      duration: result.latency
    };
  }
}
