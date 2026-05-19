import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class ModelManagerAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super({
      ...context,
      config: {
        id: 'model-manager',
        name: 'Model Manager Agent',
        role: 'model-manager',
        description: 'Intelligent LLM router — selects optimal model per task (coding→Claude, content→GPT, vision→Gemini), manages token budgets, fallback chains, and cost optimization across providers',
        version: '1.0.0',
        capabilities: ['model-routing', 'token-optimization', 'fallback-switching', 'context-management', 'prompt-optimization', 'cost-balancing', 'provider-monitoring'],
        permissions: ['ai:*', 'system:config'],
        model: 'gpt-4',
        temperature: 0.2,
        maxTokens: 2000,
        memoryConfig: { shortTermSize: 50, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['ai-complete', 'web-search', 'system-monitor'],
        maxRetries: 3,
        timeout: 30000,
        autonomous: true,
        reflectionEnabled: true,
      },
    });
  }

  async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
    const startTime = Date.now();
    this.state = { ...this.state, status: 'executing', currentTask: input.task };

    try {
      const taskType = this.classifyTask(input.task);
      const bestModel = this.selectModel(taskType);
      const fallbackChain = this.getFallbackChain(taskType);
      const costEstimate = this.estimateCost(taskType, input.task);

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1 };
      return {
        status: 'success',
        output: {
          taskType,
          bestModel,
          fallbackChain,
          costEstimate,
          recommendation: `Route to ${bestModel.provider} (${bestModel.model}) for optimal ${taskType} performance`,
        },
        duration: Date.now() - startTime,
        learning: ['Claude 3.5 Sonnet is best for coding tasks with 60% fewer edits', 'GPT-4o excels at creative content generation'],
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - startTime, learning: [] };
    }
  }

  private classifyTask(task: string): string {
    const t = task.toLowerCase();
    if (t.includes('code') || t.includes('debug') || t.includes('function') || t.includes('api')) return 'coding';
    if (t.includes('social') || t.includes('post') || t.includes('meme') || t.includes('caption')) return 'social-content';
    if (t.includes('analyze') || t.includes('research') || t.includes('report')) return 'analysis';
    if (t.includes('image') || t.includes('visual') || t.includes('design')) return 'vision';
    if (t.includes('email') || t.includes('outreach') || t.includes('sales')) return 'sales';
    return 'general';
  }

  private selectModel(taskType: string): { provider: string; model: string; reason: string } {
    const models: Record<string, { provider: string; model: string; reason: string }> = {
      coding: { provider: 'anthropic', model: 'claude-3-5-sonnet-20241022', reason: 'Best code generation with fewer errors' },
      'social-content': { provider: 'openai', model: 'gpt-4o', reason: 'Creative writing and engaging copy' },
      analysis: { provider: 'anthropic', model: 'claude-3-opus-20240229', reason: 'Deep reasoning and long context' },
      vision: { provider: 'gemini', model: 'gemini-1.5-pro', reason: 'Native multimodal understanding' },
      sales: { provider: 'openai', model: 'gpt-4o', reason: 'Persuasive copy generation' },
      general: { provider: 'anthropic', model: 'claude-3-haiku-20240307', reason: 'Fast and cost-effective for general tasks' },
    };
    return models[taskType] || models.general;
  }

  private getFallbackChain(taskType: string): { provider: string; model: string }[] {
    return [
      { provider: 'anthropic', model: 'claude-3-5-sonnet-20241022' },
      { provider: 'openai', model: 'gpt-4o' },
      { provider: 'gemini', model: 'gemini-1.5-pro' },
    ];
  }

  private estimateCost(taskType: string, task: string): { tokens: number; costUsd: number } {
    const estimatedTokens = Math.ceil(task.length / 2) + 500;
    const rates: Record<string, number> = {
      coding: 0.015,
      'social-content': 0.010,
      analysis: 0.020,
      vision: 0.005,
      sales: 0.010,
      general: 0.003,
    };
    return { tokens: estimatedTokens, costUsd: parseFloat(((estimatedTokens / 1000) * (rates[taskType] || 0.003)).toFixed(4)) };
  }
}
