// ═══════════════════════════════════════════════════════════════════════════
// AURA — Base Agent Framework
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { EventBus } from '../events/bus.js';
import { MemoryStore } from '../memory/store.js';
import { ToolRouter } from '../tools/router.js';
import { AIRouter } from '../ai/router.js';
import {
  AgentConfig, AgentState, AgentMessage, AgentRole,
  MessageType, MemoryEntry, MemoryQuery,
} from '../types.js';

export interface AgentContext {
  config: AgentConfig;
  eventBus: EventBus;
  memory: MemoryStore;
  tools: ToolRouter;
  ai: AIRouter;
}

export interface AgentResult {
  status: 'success' | 'failure' | 'partial';
  output: unknown;
  duration: number;
  reflection?: {
    score: number;
    improvements: string[];
  };
  learning?: string[];
}

export abstract class BaseAgent {
  public readonly config: AgentConfig;
  protected readonly eventBus: EventBus;
  protected readonly memory: MemoryStore;
  protected readonly tools: ToolRouter;
  protected readonly ai: AIRouter;
  protected state: AgentState;
  protected messageQueue: AgentMessage[] = [];
  protected learning: string[] = [];

  constructor(context: AgentContext) {
    this.config = context.config;
    this.eventBus = context.eventBus;
    this.memory = context.memory;
    this.tools = context.tools;
    this.ai = context.ai;

    this.state = {
      id: this.config.id,
      status: 'idle',
      memoryUsage: 0,
      uptime: 0,
      tasksCompleted: 0,
      successRate: 1,
      lastActive: Date.now(),
      errors: 0,
    };

    this.startTime = Date.now();
  }

  private startTime: number;

  abstract execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult>;

  async sendMessage(to: string[], type: MessageType, content: unknown, priority: AgentMessage['priority'] = 'medium'): Promise<void> {
    const evtPriority: 'low' | 'medium' | 'high' = priority === 'critical' ? 'high' : priority;
    const message: AgentMessage = {
      id: uuid(),
      from: this.config.id,
      to,
      type,
      content,
      priority,
      timestamp: Date.now(),
    };
    await this.eventBus.emit('agent:message', message, this.config.id, evtPriority);
  }

  async receiveMessage(message: AgentMessage): Promise<void> {
    this.messageQueue.push(message);
    if (this.config.autonomous) {
      await this.processMessage(message);
    }
  }

  protected async processMessage(message: AgentMessage): Promise<void> {
    switch (message.type) {
      case 'task-assignment':
        await this.execute({ task: String(message.content), context: (message.metadata || {}) as Record<string, unknown> });
        break;
      case 'query':
        await this.respondToQuery(message);
        break;
      case 'coordination':
        await this.handleCoordination(message);
        break;
      default:
        this.messageQueue.push(message);
    }
  }

  protected async respondToQuery(message: AgentMessage): Promise<void> {
    const memoryResult = await this.memory.search({
      query: String(message.content),
      agentId: this.config.id,
      limit: 3,
    });

    await this.sendMessage(
      message.from === this.config.id ? [] : [message.from],
      'response',
      {
        query: message.content,
        results: memoryResult.entries.map((e) => e.content),
      },
      'medium'
    );
  }

  protected async handleCoordination(message: AgentMessage): Promise<void> {
    this.log('Received coordination:', String(message.content));
  }

  protected async reflect(output: string, task: string): Promise<{ score: number; improvements: string[] }> {
    const prompt = `Reflect on your execution of this task. What went well? What could be improved? Be concise.

Task: ${task.slice(0, 200)}
Output: ${output.slice(0, 500)}`;

    const aiResponse = await this.ai.complete({
      messages: [{ role: 'user', content: prompt }],
      config: {
        provider: 'anthropic',
        model: 'claude-3-haiku',
        temperature: 0.3,
        maxTokens: 500,
      },
    });

    const score = aiResponse.content.toLowerCase().includes('excellent') ? 95 :
      aiResponse.content.toLowerCase().includes('good') ? 80 :
      aiResponse.content.toLowerCase().includes('average') ? 60 : 50;

    return {
      score,
      improvements: aiResponse.content.split('\n').filter((l) => l.trim().startsWith('-') || l.match(/^\d+\./)).slice(0, 3),
    };
  }

  protected async learn(pattern: string): Promise<void> {
    this.learning.push(pattern);
    await this.memory.store(
      { agentId: this.config.id, pattern, timestamp: Date.now() },
      'long-term',
      { tags: ['learning', this.config.role], importance: 7, agentId: this.config.id }
    );
  }

  protected log(...args: unknown[]): void {
    const prefix = `[${this.config.name || this.config.role}]`;
    console.log(`  ${prefix}`, ...args);
  }

  getState(): AgentState {
    return {
      ...this.state,
      uptime: Date.now() - this.startTime,
    };
  }

  async reset(): Promise<void> {
    this.state = { ...this.state, status: 'idle', errors: 0, currentTask: undefined };
  }
}
