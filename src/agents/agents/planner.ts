import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class PlannerAgent extends BaseAgent {
  constructor(ctx: AgentContext) {
    super({
      ...ctx,
      config: {
        ...ctx.config,
        id: 'planner',
        name: 'Planner',
        role: 'planner',
        description: 'Strategic planning — decomposes goals, creates roadmaps, identifies dependencies',
        version: '1.0.0',
        capabilities: ['planning', 'strategy', 'decomposition', 'scheduling', 'risk-analysis'],
        permissions: ['memory:read', 'memory:write', 'ai:generate', 'tools:search'],
        model: 'claude-3-opus',
        temperature: 0.3,
        maxTokens: 4000,
        memoryConfig: { shortTermSize: 50, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['web-search', 'ai-complete'],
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
      const prompt = `## Planning Task
${input.task}

## Instructions
Create a comprehensive execution plan with:
1. Clear objectives and success criteria
2. Detailed step-by-step breakdown
3. Resource requirements and dependencies
4. Timeline estimates
5. Risk assessment and mitigation strategies
6. Alternative approaches

Be specific and actionable.`;

      const aiResponse = await this.ai.complete({
        messages: [{ role: 'user', content: prompt }],
        config: { provider: 'anthropic', model: 'claude-3-opus', temperature: 0.3, maxTokens: 3000 },
      });

      const plan = {
        task: input.task,
        plan: aiResponse.content,
        steps: this.extractSteps(aiResponse.content),
        risks: this.extractRisks(aiResponse.content),
        estimatedDuration: input.context?.estimatedDuration || 'unknown',
      };

      await this.learn(`Planning pattern: ${input.task.slice(0, 80)}`);

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1, lastActive: Date.now() };

      return {
        status: 'success',
        output: plan,
        duration: Date.now() - start,
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - start };
    }
  }

  private extractSteps(plan: string): string[] {
    return plan.split('\n').filter((l) => l.match(/^\d+\./) || l.match(/^[-*]/)).map((l) => l.trim());
  }

  private extractRisks(plan: string): string[] {
    return plan.split('\n').filter((l) => l.toLowerCase().includes('risk') || l.toLowerCase().includes('mitigation')).map((l) => l.trim());
  }
}
