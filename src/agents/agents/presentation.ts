import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class PresentationAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super({
      ...context,
      config: {
        ...context.config,
        id: 'presentation',
        name: 'Presentation',
        role: 'designer',
        description: 'Creates pitch decks and carousels',
        capabilities: ['designer-tasks'],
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
