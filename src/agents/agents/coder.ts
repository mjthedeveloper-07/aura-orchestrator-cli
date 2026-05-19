import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class CoderAgent extends BaseAgent {
  constructor(ctx: AgentContext) {
    super({
      ...ctx,
      config: {
        ...ctx.config,
        id: 'coder',
        name: 'Coder',
        role: 'coder',
        description: 'AI Software Engineer — writes, debugs, refactors, and deploys code',
        version: '1.0.0',
        capabilities: ['ai-complete', 'code-generation', 'debugging', 'refactoring', 'code-review', 'testing', 'documentation'],
        permissions: ['memory:read', 'memory:write', 'ai:generate', 'tools:code', 'tools:fs', 'tools:network'],
        model: 'claude-3-opus',
        temperature: 0.2,
        maxTokens: 8000,
        memoryConfig: { shortTermSize: 100, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['code-analyze', 'ai-complete', 'file-read', 'file-write', 'http-request', 'system-info'],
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
      const isDebug = input.task.toLowerCase().includes('debug') || input.task.toLowerCase().includes('fix');
      const isRefactor = input.task.toLowerCase().includes('refactor') || input.task.toLowerCase().includes('improve');
      const isGenerate = input.task.toLowerCase().includes('generate') || input.task.toLowerCase().includes('create') || input.task.toLowerCase().includes('write');

      let output: unknown;

      if (isDebug) {
        output = await this.debugCode(input.task);
      } else if (isRefactor) {
        output = await this.refactorCode(input.task);
      } else {
        output = await this.generateCode(input.task);
      }

      if (this.config.reflectionEnabled) {
        const reflection = await this.reflect(JSON.stringify(output), input.task);
        (output as Record<string, unknown>).reflection = reflection;
      }

      await this.learn(`Code pattern: ${input.task.slice(0, 60)}`);

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1, lastActive: Date.now() };

      return {
        status: 'success',
        output,
        duration: Date.now() - start,
        reflection: typeof output === 'object' && output !== null ? (output as Record<string, unknown>).reflection as { score: number; improvements: string[] } : undefined,
        learning: [`code:${input.task.slice(0, 40)}`],
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - start };
    }
  }

  private async generateCode(task: string): Promise<unknown> {
    const language = this.detectLanguage(task);

    const prompt = `Generate production-quality ${language} code for the following request:

${task}

Requirements:
- Follow ${language} best practices and conventions
- Include comprehensive error handling
- Add JSDoc/TSDoc comments
- Use modern syntax and patterns
- Optimize for performance and readability
- Include type definitions if applicable

Provide the complete implementation with all necessary files.`;

    const response = await this.ai.complete({
      messages: [{ role: 'user', content: prompt }],
      config: { provider: 'anthropic', model: 'claude-3-opus', temperature: 0.2, maxTokens: 6000 },
    });

    return {
      type: 'code-generation',
      language,
      code: response.content,
      files: this.extractFiles(response.content),
      task,
    };
  }

  private async debugCode(task: string): Promise<unknown> {
    const prompt = `Debug and fix the following code:

${task}

Provide:
1. Root cause analysis
2. The fix applied
3. How to prevent this in the future
4. Test cases to verify the fix`;

    const response = await this.ai.complete({
      messages: [{ role: 'user', content: prompt }],
      config: { provider: 'anthropic', model: 'claude-3-opus', temperature: 0.2, maxTokens: 4000 },
    });

    return { type: 'debugging', analysis: response.content };
  }

  private async refactorCode(task: string): Promise<unknown> {
    const prompt = `Refactor and improve the following code:

${task}

Focus on:
1. Performance optimization
2. Code clarity and readability
3. Modern patterns and best practices
4. Type safety
5. Testability`;

    const response = await this.ai.complete({
      messages: [{ role: 'user', content: prompt }],
      config: { provider: 'anthropic', model: 'claude-3-opus', temperature: 0.2, maxTokens: 4000 },
    });

    return { type: 'refactoring', improvements: response.content };
  }

  private detectLanguage(task: string): string {
    const lower = task.toLowerCase();
    if (lower.includes('python') || lower.includes('.py')) return 'Python';
    if (lower.includes('typescript') || lower.includes('.ts')) return 'TypeScript';
    if (lower.includes('javascript') || lower.includes('.js') || lower.includes('react')) return 'JavaScript';
    if (lower.includes('go') || lower.includes('.go') || lower.includes('golang')) return 'Go';
    if (lower.includes('rust') || lower.includes('.rs')) return 'Rust';
    if (lower.includes('php') || lower.includes('.php')) return 'PHP';
    if (lower.includes('java') || lower.includes('.java')) return 'Java';
    if (lower.includes('c#') || lower.includes('.cs')) return 'C#';
    return 'TypeScript';
  }

  private extractFiles(text: string): { path: string; content: string }[] {
    const files: { path: string; content: string }[] = [];
    const fileRegex = /(?:File:|`)([\w./-]+\.[\w]+)`?[\s\S]*?```[\w]*\n([\s\S]*?)```/g;
    let match;
    while ((match = fileRegex.exec(text)) !== null) {
      files.push({ path: match[1].trim(), content: match[2].trim() });
    }
    return files;
  }
}
