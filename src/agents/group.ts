// ═══════════════════════════════════════════════════════════════════════════
// AURA — Agent Groups / Teams
// Pre-defined agent teams for coordinated execution
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';

export type ExecutionMode = 'parallel' | 'sequential' | 'hybrid';

export interface AgentGroup {
  id: string;
  name: string;
  description: string;
  members: string[]; // agent IDs
  executionMode: ExecutionMode;
  objective: string;
  fallbackStrategy?: 'continue' | 'halt' | 'substitute';
  substituteAgent?: string;
}

// ─── Built-in Agent Groups ─────────────────────────────────────────────────

export const BUILT_IN_GROUPS: AgentGroup[] = [
  {
    id: 'development-team',
    name: 'Development Team',
    description: 'Full-stack development squad: coder, ui-designer, critic, devops',
    members: ['ui-designer', 'coder', 'website-builder', 'critic', 'devops'],
    executionMode: 'sequential',
    objective: 'Build and deploy production-ready software',
    fallbackStrategy: 'halt',
  },
  {
    id: 'content-team',
    name: 'Content Creation Team',
    description: 'Viral content squad: trend researcher, copywriter, designer, publisher',
    members: ['researcher', 'viral-content', 'carousel-builder', 'thumbnail-designer', 'social-media'],
    executionMode: 'parallel',
    objective: 'Create and distribute high-engagement content across platforms',
    fallbackStrategy: 'continue',
  },
  {
    id: 'sales-team',
    name: 'Sales & Outreach Team',
    description: 'Client acquisition squad: lead researcher, cold outreach, sales closer',
    members: ['researcher', 'cold-outreach', 'sales-closing', 'proposal-generator'],
    executionMode: 'sequential',
    objective: 'Identify, reach, and close high-value clients',
    fallbackStrategy: 'halt',
  },
  {
    id: 'research-team',
    name: 'Research & Analysis Team',
    description: 'Deep research squad: gatherers, analysts, synthesizers',
    members: ['researcher', 'analyst', 'critic', 'content-creator'],
    executionMode: 'parallel',
    objective: 'Conduct thorough research and produce actionable insights',
    fallbackStrategy: 'continue',
  },
  {
    id: 'marketing-team',
    name: 'Marketing & Brand Team',
    description: 'Growth marketing squad: strategists, creators, SEO specialists',
    members: ['marketing', 'social-media', 'seo', 'brand-strategist', 'content-creator'],
    executionMode: 'hybrid',
    objective: 'Drive brand awareness and qualified leads through multi-channel marketing',
    fallbackStrategy: 'continue',
    substituteAgent: 'executor',
  },
  {
    id: 'video-production-team',
    name: 'Video Production Team',
    description: 'Video content squad: script, thumbnail, produce, publish',
    members: ['viral-content', 'video-creator', 'thumbnail-designer', 'social-media'],
    executionMode: 'sequential',
    objective: 'Produce and distribute video content optimized for engagement',
    fallbackStrategy: 'continue',
  },
  {
    id: 'client-delivery-team',
    name: 'Client Delivery Team',
    description: 'End-to-end client delivery: design, build, test, deploy, handoff',
    members: ['ui-designer', 'website-builder', 'coder', 'critic', 'devops', 'client-success'],
    executionMode: 'sequential',
    objective: 'Deliver complete client projects from design to deployment',
    fallbackStrategy: 'halt',
  },
  {
    id: 'fullstack-dev-team',
    name: 'Fullstack Dev Sprint Team',
    description: 'Rapid development sprint: plan, implement, test, deploy',
    members: ['planner', 'coder', 'critic', 'devops', 'analyst'],
    executionMode: 'sequential',
    objective: 'Plan, implement, test, and deploy features in rapid cycles',
    fallbackStrategy: 'halt',
  },
];

// ─── Group Registry ────────────────────────────────────────────────────────

export class GroupRegistry {
  private groups: Map<string, AgentGroup> = new Map();

  constructor() {
    this.registerDefaults();
  }

  private registerDefaults(): void {
    for (const group of BUILT_IN_GROUPS) {
      this.groups.set(group.id, group);
    }
  }

  register(group: AgentGroup): void {
    this.groups.set(group.id, group);
  }

  get(id: string): AgentGroup | undefined {
    return this.groups.get(id);
  }

  list(): AgentGroup[] {
    return Array.from(this.groups.values());
  }

  getByExecutionMode(mode: ExecutionMode): AgentGroup[] {
    return this.list().filter((g) => g.executionMode === mode);
  }

  getByMember(agentId: string): AgentGroup[] {
    return this.list().filter((g) => g.members.includes(agentId));
  }

  count(): number {
    return this.groups.size;
  }

  createCustom(name: string, description: string, members: string[], mode: ExecutionMode, objective: string): AgentGroup {
    const group: AgentGroup = {
      id: `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name,
      description,
      members,
      executionMode: mode,
      objective,
      fallbackStrategy: 'halt',
    };
    this.groups.set(group.id, group);
    return group;
  }
}

// ─── Helper: Suggest optimal team for a goal ──────────────────────────────

export function suggestTeamForGoal(goal: string): string[] {
  const goalLower = goal.toLowerCase();

  if (goalLower.includes('build') || goalLower.includes('develop') || goalLower.includes('code') || goalLower.includes('app') || goalLower.includes('website')) {
    return BUILT_IN_GROUPS.find((g) => g.id === 'client-delivery-team')?.members || [];
  }
  if (goalLower.includes('content') || goalLower.includes('viral') || goalLower.includes('social') || goalLower.includes('post') || goalLower.includes('video')) {
    return BUILT_IN_GROUPS.find((g) => g.id === 'content-team')?.members || [];
  }
  if (goalLower.includes('sale') || goalLower.includes('client') || goalLower.includes('lead') || goalLower.includes('outreach') || goalLower.includes('customer')) {
    return BUILT_IN_GROUPS.find((g) => g.id === 'sales-team')?.members || [];
  }
  if (goalLower.includes('research') || goalLower.includes('analy') || goalLower.includes('market') || goalLower.includes('competitor')) {
    return BUILT_IN_GROUPS.find((g) => g.id === 'research-team')?.members || [];
  }
  if (goalLower.includes('market') || goalLower.includes('brand') || goalLower.includes('campaign') || goalLower.includes('seo')) {
    return BUILT_IN_GROUPS.find((g) => g.id === 'marketing-team')?.members || [];
  }
  if (goalLower.includes('deploy') || goalLower.includes('sprint') || goalLower.includes('feature') || goalLower.includes('fix')) {
    return BUILT_IN_GROUPS.find((g) => g.id === 'fullstack-dev-team')?.members || [];
  }

  // Default: dev team
  return BUILT_IN_GROUPS.find((g) => g.id === 'development-team')?.members || [];
}
