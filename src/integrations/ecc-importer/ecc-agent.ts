// ═══════════════════════════════════════════════════════════════════════════
// AURA — ECC Agent Wrapper
// Wraps imported ECC agent configurations into BaseAgent instances
// that can be registered in the AgentManager and spawned.
// ═══════════════════════════════════════════════════════════════════════════

import { BaseAgent, AgentContext, AgentResult } from '../../agents/agent.js';
import type { AgentConfig } from '../../types.js';

export class ECCAgent extends BaseAgent {
  constructor(ctx: AgentContext, config: AgentConfig) {
    super({
      ...ctx,
      config: {
        ...config,
        tools: config.tools || [],
        maxRetries: config.maxRetries ?? 2,
        timeout: config.timeout ?? 30000,
        autonomous: config.autonomous ?? false,
        reflectionEnabled: config.reflectionEnabled ?? false,
      },
    });
  }

  async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
    const start = Date.now();
    this.state = { ...this.state, status: 'executing', currentTask: input.task };

    try {
      const prompt = `## ECC Agent Task
Agent: ${this.config.name}
Role: ${this.config.role}
Description: ${this.config.description}

## Task
${input.task}

## Instructions
Execute this task using your designated capabilities:
${this.config.capabilities.map((c) => `- ${c}`).join('\n')}

Complete the task thoroughly and provide a well-structured output.`;

      const aiResponse = await this.ai.complete({
        messages: [{ role: 'user', content: prompt }],
        config: {
          provider: 'anthropic',
          model: 'claude-3-haiku',
          temperature: 0.3,
          maxTokens: 2000,
        },
      });

      this.state = {
        ...this.state,
        status: 'idle',
        tasksCompleted: this.state.tasksCompleted + 1,
        lastActive: Date.now(),
      };

      return {
        status: 'success',
        output: { task: input.task, result: aiResponse.content },
        duration: Date.now() - start,
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return {
        status: 'failure',
        output: null,
        duration: Date.now() - start,
      };
    }
  }
}
