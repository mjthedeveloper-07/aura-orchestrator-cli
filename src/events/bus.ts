import { v4 as uuid } from 'uuid';
import { Event, EventType, EventHandler } from '../types.js';

export class EventBus {
  private handlers: Map<string, EventHandler[]> = new Map();
  private history: Event[] = [];
  private maxHistory: number = 1000;
  private static instance: EventBus;

  static getInstance(): EventBus {
    if (!EventBus.instance) {
      EventBus.instance = new EventBus();
    }
    return EventBus.instance;
  }

  on(type: EventType | '*', handler: (event: Event) => Promise<void> | void, priority: number = 0): void {
    const key = type;
    if (!this.handlers.has(key)) {
      this.handlers.set(key, []);
    }
    this.handlers.get(key)!.push({ type, handler, priority });
    this.handlers.get(key)!.sort((a, b) => (b.priority || 0) - (a.priority || 0));
  }

  off(type: EventType | '*', handler: (event: Event) => Promise<void> | void): void {
    const key = type;
    const handlers = this.handlers.get(key);
    if (handlers) {
      const idx = handlers.findIndex((h) => h.handler === handler);
      if (idx >= 0) handlers.splice(idx, 1);
    }
  }

  async emit(type: EventType, data: unknown, source: string, priority: Event['priority'] = 'medium'): Promise<Event> {
    const event: Event = {
      id: uuid(),
      type,
      source,
      data,
      timestamp: Date.now(),
      priority,
    };

    // Store in history
    this.history.push(event);
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }

    // Call specific handlers
    const specificHandlers = this.handlers.get(type) || [];
    const wildcardHandlers = this.handlers.get('*') || [];
    const allHandlers = [...specificHandlers, ...wildcardHandlers];

    const promises = allHandlers.map(async (h) => {
      try {
        await h.handler(event);
      } catch (err) {
        console.error(`[EventBus] Handler error for ${type}:`, err);
      }
    });

    await Promise.all(promises);
    return event;
  }

  getHistory(types?: EventType[], limit: number = 50): Event[] {
    let events = this.history;
    if (types && types.length > 0) {
      events = events.filter((e) => types.includes(e.type));
    }
    return events.slice(-limit);
  }

  clear(): void {
    this.history = [];
  }

  getStats(): { totalEvents: number; eventsByType: Record<string, number> } {
    const eventsByType: Record<string, number> = {};
    this.history.forEach((e) => {
      eventsByType[e.type] = (eventsByType[e.type] || 0) + 1;
    });
    return {
      totalEvents: this.history.length,
      eventsByType,
    };
  }
}
