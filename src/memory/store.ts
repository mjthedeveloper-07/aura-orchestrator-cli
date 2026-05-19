import { v4 as uuid } from 'uuid';
import { MemoryEntry, MemoryType, MemoryQuery, MemorySearchResult } from '../types.js';
import { EventBus } from '../events/bus.js';

export class MemoryStore {
  private shortTerm: Map<string, MemoryEntry> = new Map();
  private longTerm: Map<string, MemoryEntry> = new Map();
  private vectorStore: Map<string, Float64Array> = new Map();
  private eventBus: EventBus;
  private maxShortTerm: number = 100;

  constructor() {
    this.eventBus = EventBus.getInstance();
  }

  async store(
    content: unknown,
    type: MemoryType = 'short-term',
    options: {
      agentId?: string;
      workspaceId?: string;
      importance?: number;
      tags?: string[];
      ttl?: number;
      embedding?: number[];
    } = {}
  ): Promise<string> {
    const id = uuid();
    const entry: MemoryEntry = {
      id,
      type,
      content,
      agentId: options.agentId,
      workspaceId: options.workspaceId,
      timestamp: Date.now(),
      expiresAt: options.ttl ? Date.now() + options.ttl : undefined,
      importance: options.importance || 1,
      tags: options.tags || [],
      embedding: options.embedding,
    };

    switch (type) {
      case 'short-term':
      case 'agent':
      case 'workspace':
      case 'shared':
        this.shortTerm.set(id, entry);
        if (this.shortTerm.size > this.maxShortTerm) {
          const oldest = Array.from(this.shortTerm.entries())
            .sort(([, a], [, b]) => a.timestamp - b.timestamp)[0];
          if (oldest) this.shortTerm.delete(oldest[0]);
        }
        break;
      case 'long-term':
        this.longTerm.set(id, entry);
        break;
      case 'vector':
        this.vectorStore.set(id, new Float64Array(options.embedding || []));
        this.longTerm.set(id, entry);
        break;
      default:
        this.shortTerm.set(id, entry);
    }

    await this.eventBus.emit('memory:stored', { id, type, tags: options.tags }, 'memory', 'low');
    return id;
  }

  async search(query: MemoryQuery): Promise<MemorySearchResult> {
    let results: MemoryEntry[] = [];

    // Search short-term
    if (!query.types || query.types.includes('short-term') || query.types.includes('agent') || query.types.includes('workspace') || query.types.includes('shared')) {
      results.push(...Array.from(this.shortTerm.values()));
    }

    // Search long-term
    if (!query.types || query.types.includes('long-term') || query.types.includes('vector')) {
      results.push(...Array.from(this.longTerm.values()));
    }

    // Apply filters
    if (query.types && query.types.length > 0) {
      results = results.filter((e) => query.types!.includes(e.type));
    }
    if (query.minImportance) {
      results = results.filter((e) => e.importance >= query.minImportance!);
    }
    if (query.tags && query.tags.length > 0) {
      results = results.filter((e) => e.tags.some((t) => query.tags!.includes(t)));
    }
    if (query.agentId) {
      results = results.filter((e) => e.agentId === query.agentId);
    }
    if (query.workspaceId) {
      results = results.filter((e) => e.workspaceId === query.workspaceId);
    }

    // Sort by importance then recency
    results.sort((a, b) => {
      const importanceDiff = b.importance - a.importance;
      if (importanceDiff !== 0) return importanceDiff;
      return b.timestamp - a.timestamp;
    });

    const limit = query.limit || 20;
    const sliced = results.slice(0, limit);

    await this.eventBus.emit('memory:retrieved', {
      query: query.query,
      count: sliced.length,
      total: results.length,
    }, 'memory', 'low');

    return {
      entries: sliced,
      scores: sliced.map(() => 1),
      totalCount: results.length,
    };
  }

  get(id: string): MemoryEntry | undefined {
    return this.shortTerm.get(id) || this.longTerm.get(id);
  }

  async delete(id: string): Promise<boolean> {
    return this.shortTerm.delete(id) || this.longTerm.delete(id) || this.vectorStore.delete(id);
  }

  async clear(type?: MemoryType): Promise<void> {
    if (!type || type === 'short-term') this.shortTerm.clear();
    if (!type || type === 'long-term') this.longTerm.clear();
    if (!type || type === 'vector') this.vectorStore.clear();
  }

  getStats(): { shortTermEntries: number; longTermEntries: number; vectorEntries: number } {
    return {
      shortTermEntries: this.shortTerm.size,
      longTermEntries: this.longTerm.size,
      vectorEntries: this.vectorStore.size,
    };
  }

  getAllByAgent(agentId: string): MemoryEntry[] {
    return [
      ...Array.from(this.shortTerm.values()).filter((e) => e.agentId === agentId),
      ...Array.from(this.longTerm.values()).filter((e) => e.agentId === agentId),
    ];
  }
}

// Singleton
let instance: MemoryStore;
export function getMemoryStore(): MemoryStore {
  if (!instance) instance = new MemoryStore();
  return instance;
}
