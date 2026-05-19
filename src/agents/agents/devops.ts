import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class DevOpsAgent extends BaseAgent {
  constructor(ctx: AgentContext) {
    super({
      ...ctx,
      config: {
        ...ctx.config,
        id: 'devops',
        name: 'DevOps',
        role: 'devops',
        description: 'Infrastructure and deployment — manages builds, deployments, CI/CD, monitoring',
        version: '1.0.0',
        capabilities: ['deployment', 'infrastructure', 'ci-cd', 'docker', 'kubernetes', 'monitoring'],
        permissions: ['memory:read', 'memory:write', 'ai:generate', 'tools:network', 'tools:system'],
        model: 'claude-3-sonnet',
        temperature: 0.2,
        maxTokens: 4000,
        memoryConfig: { shortTermSize: 50, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['ai-complete', 'system-info', 'http-request'],
        maxRetries: 3,
        timeout: 120000,
        autonomous: true,
        reflectionEnabled: true,
      },
    });
  }

  async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
    const start = Date.now();
    this.state = { ...this.state, status: 'executing', currentTask: input.task };

    try {
      const prompt = `## DevOps Task
${input.task}

## Instructions
Execute the DevOps operation:
1. Assess infrastructure requirements
2. Plan deployment strategy
3. Create necessary configuration files
4. Define CI/CD pipeline steps
5. Include health checks and monitoring
6. Implement rollback procedures
7. Document the deployment process

Provide complete, production-ready configurations.`;

      const aiResponse = await this.ai.complete({
        messages: [{ role: 'user', content: prompt }],
        config: { provider: 'anthropic', model: 'claude-3-sonnet', temperature: 0.2, maxTokens: 3000 },
      });

      const result = {
        task: input.task,
        plan: aiResponse.content,
        configs: this.extractConfigs(aiResponse.content),
        commands: this.extractCommands(aiResponse.content),
        checks: this.extractHealthChecks(aiResponse.content),
      };

      await this.memory.store(result, 'long-term', { tags: ['devops', 'deployment'], importance: 6 });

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

  private extractConfigs(text: string): string[] {
    return text.split('\n').filter((l) =>
      l.match(/```(?:yaml|yml|json|dockerfile|toml|ini|conf)/i)
    ).map((l) => l.trim());
  }

  private extractCommands(text: string): string[] {
    return text.split('\n').filter((l) => l.trim().startsWith('$') || l.trim().startsWith('>')).map((l) => l.trim());
  }

  private extractHealthChecks(text: string): string[] {
    return text.split('\n').filter((l) =>
      l.toLowerCase().includes('health') || l.toLowerCase().includes('monitor') || l.toLowerCase().includes('check')
    ).map((l) => l.trim());
  }
}
