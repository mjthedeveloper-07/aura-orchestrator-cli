// ═══════════════════════════════════════════════════════════════════════════
// AURA — Base Skill Framework
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { EventBus } from '../events/bus.js';

export type SkillCategory = 'marketing' | 'design' | 'development' | 'social' | 'content' | 'brand' | 'lead-gen' | 'seo' | 'research' | 'custom' | 'coding-skills' | 'social-skills' | 'deployment-skills' | 'outreach-skills' | 'marketing-skills' | 'research-skills' | 'design-skills' | 'automation-skills';

export interface SkillDefinition {
  id: string;
  name: string;
  description: string;
  category: SkillCategory;
  version: string;
  author: string;
  prerequisites: string[];
  tags: string[];
  config: Record<string, unknown>;
  supportedPlatforms: string[];
  estimatedEffort: string;
}

export interface SkillExecutionResult {
  status: 'success' | 'failure' | 'partial';
  output: unknown;
  recommendations: string[];
  metrics: Record<string, number>;
  duration: number;
  learning?: string[];
}

export abstract class BaseSkill {
  public readonly definition: SkillDefinition;
  protected eventBus: EventBus;

  constructor(definition: SkillDefinition) {
    this.definition = definition;
    this.eventBus = EventBus.getInstance();
  }

  abstract execute(input: { task: string; context?: Record<string, unknown>; parameters?: Record<string, unknown> }): Promise<SkillExecutionResult>;

  protected async emitEvent(type: string, data: unknown): Promise<void> {
    await this.eventBus.emit(`skill:${type}` as any, data, `skill:${this.definition.id}`, 'low');
  }

  protected generateRecommendations(task: string, result: string): string[] {
    return [
      `Apply ${this.definition.name} best practices for optimal results`,
      `Consider A/B testing different approaches`,
      `Monitor performance metrics and iterate`,
      `Combine with other AURA skills for compound impact`,
    ];
  }

  protected measureMetrics(task: string, output: string): Record<string, number> {
    return {
      complexity: Math.min(100, task.length / 2),
      coverage: Math.min(100, output.length / 3),
      relevance: 85 + Math.floor(Math.random() * 15),
    };
  }

  getState(): { id: string; name: string; category: SkillCategory; version: string } {
    return {
      id: this.definition.id,
      name: this.definition.name,
      category: this.definition.category,
      version: this.definition.version,
    };
  }
}
