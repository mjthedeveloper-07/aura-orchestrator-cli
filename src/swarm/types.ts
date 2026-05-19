// ═══════════════════════════════════════════════════════════════════════════
// AURA — Swarm Multi-Agent System Types
// ═══════════════════════════════════════════════════════════════════════════

export interface SwarmConfig {
  id: string;
  name: string;
  objective: string;
  maxConcurrent: number;
  strategy: SwarmStrategy;
  coordinationMode: 'broadcast' | 'leader-follower' | 'consensus' | 'hierarchical';
  completionThreshold: number; // 0-1, e.g. 0.8 means 80% of tasks must complete
  timeout: number;
  retryOnFailure: boolean;
  maxRetries: number;
  context?: Record<string, unknown>;
}

export type SwarmStrategy = 'parallel' | 'sequential' | 'hybrid' | 'dynamic';

export interface SwarmTask {
  id: string;
  description: string;
  agentType: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  dependencies: string[];
  estimatedDuration: number;
  expectedOutput: string;
  context?: Record<string, unknown>;
  status: 'pending' | 'assigned' | 'running' | 'completed' | 'failed' | 'skipped';
  assignedTo?: string;
  result?: unknown;
  error?: string;
  startedAt?: number;
  completedAt?: number;
}

export interface SwarmAgentRole {
  agentType: string;
  role: string;
  responsibilities: string[];
  capabilities: string[];
  taskIds: string[];
  priority: number;
}

export interface SwarmDecomposition {
  swarmId: string;
  objective: string;
  roles: SwarmAgentRole[];
  tasks: SwarmTask[];
  dependencies: string[][];
  estimatedTotalDuration: number;
  complexity: 'low' | 'medium' | 'high' | 'critical';
  phases: SwarmPhase[];
}

export interface SwarmPhase {
  id: string;
  name: string;
  description: string;
  tasks: string[];
  parallel: boolean;
  dependsOn: string[];
}

export interface SwarmResult {
  swarmId: string;
  name: string;
  objective: string;
  status: 'running' | 'completed' | 'partial' | 'failed';
  startedAt: number;
  completedAt?: number;
  taskResults: Map<string, SwarmTaskResult>;
  aggregatedOutput: unknown;
  summary: string;
  metrics: {
    totalTasks: number;
    completedTasks: number;
    failedTasks: number;
    skippedTasks: number;
    totalDuration: number;
    successRate: number;
  };
}

export interface SwarmTaskResult {
  taskId: string;
  agentType: string;
  status: 'success' | 'failure' | 'partial' | 'skipped';
  output: unknown;
  duration: number;
  error?: string;
  agentId?: string;
}

export interface SwarmLifecycle {
  config: SwarmConfig;
  decomposition: SwarmDecomposition;
  result: SwarmResult;
  currentPhase: number;
  phaseStates: Map<string, 'pending' | 'running' | 'completed' | 'failed'>;
  createdAt: number;
  updatedAt: number;
}

// ─── Sub-Agent Registration ───────────────────────────────────────────────

export interface SubAgentCapability {
  agentType: string;
  capability: string;
  confidence: number; // 0-1
  description: string;
}

export interface SubAgentRegistry {
  agents: SubAgentCapability[];
  lastUpdated: number;
}

// ─── Progress Reports ─────────────────────────────────────────────────────

export interface SwarmProgressReport {
  swarmId: string;
  phase: string;
  phaseProgress: number; // 0-1
  taskProgress: number; // 0-1
  completedTasks: string[];
  runningTasks: string[];
  pendingTasks: string[];
  failedTasks: string[];
  estimatedRemaining: number; // ms
  currentSummary: string;
}

// ─── Common Objectives ────────────────────────────────────────────────────

export interface SocialMediaCampaignObjective {
  platforms: string[];
  contentCount: number;
  brandVoice: string;
  targetAudience: string;
  goals: string[];
  timeframe: string;
}

export interface MarketingCampaignObjective {
  channels: string[];
  budget: number;
  targetAudience: string;
  kpis: string[];
  duration: string;
  contentStrategy: string;
}

export interface DesignProjectObjective {
  type: 'landing-page' | 'dashboard' | 'brand-identity' | 'social-graphics' | 'presentation';
  brandColors?: string[];
  pages?: number;
  deliverables: string[];
  style: string;
}
