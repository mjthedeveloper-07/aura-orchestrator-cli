// ═══════════════════════════════════════════════════════════════════════════
// AURA — Autonomous Unified Resource Architecture
// Core Type System
// ═══════════════════════════════════════════════════════════════════════════

// ─── Goal System ──────────────────────────────────────────────────────────

export interface Goal {
  id: string;
  description: string;
  priority: GoalPriority;
  status: GoalStatus;
  constraints?: string[];
  deadline?: number;
  subGoals: Goal[];
  parentGoalId?: string;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  assignedAgents: string[];
  metadata?: Record<string, unknown>;
}

export type GoalPriority = 'critical' | 'high' | 'medium' | 'low' | 'backlog';
export type GoalStatus = 'pending' | 'analyzing' | 'planning' | 'executing' | 'reviewing' | 'completed' | 'failed' | 'cancelled';

export interface GoalDecomposition {
  originalGoal: string;
  subTasks: TaskSpec[];
  reasoning: string;
  dependencies: string[][];
  estimatedComplexity: number;
  suggestedAgents: string[];
}

export interface TaskSpec {
  id: string;
  description: string;
  agentType: string;
  priority: GoalPriority;
  estimatedDuration: number;
  dependencies: string[];
  constraints?: string[];
  expectedOutput: string;
}

// ─── Agent System ─────────────────────────────────────────────────────────

export type AgentRole =
  | 'master-orchestrator'
  | 'planner'
  | 'executor'
  | 'coder'
  | 'researcher'
  | 'analyst'
  | 'critic'
  | 'observer'
  | 'recovery'
  | 'optimizer'
  | 'tool-router'
  | 'devops'
  | 'qa'
  | 'sales'
  | 'outreach'
  | 'social-media'
  | 'seo'
  | 'finance'
  | 'support'
  | 'design'
  | 'security'
  | 'marketing'
  | 'content-creator'
  | 'content-strategist'
  | 'brand-strategist'
  | 'three-d-designer'
  | 'model-manager'
  | 'carousel-builder'
  | 'viral-content'
  | 'cold-outreach'
  | 'sales-closing'
  | 'ui-designer'
  | 'website-builder'
  | 'client-success'
  | 'proposal-generator'
  | 'video-creator'
  | 'thumbnail-designer'
  | 'automation-engineer'
  | 'memory-curator'
  | 'custom';

export interface AgentConfig {
  id: string;
  name: string;
  role: AgentRole;
  description: string;
  version: string;
  capabilities: string[];
  permissions: string[];
  model: string;
  temperature: number;
  maxTokens: number;
  memoryConfig: {
    shortTermSize: number;
    longTermEnabled: boolean;
    sharedMemoryAccess: boolean;
  };
  tools: string[];
  maxRetries: number;
  timeout: number;
  autonomous: boolean;
  reflectionEnabled: boolean;
  metadata?: Record<string, unknown>;
}

export interface AgentMessage {
  id: string;
  from: string;
  to: string[];
  type: MessageType;
  content: unknown;
  priority: 'low' | 'medium' | 'high' | 'critical';
  timestamp: number;
  replyTo?: string;
  metadata?: Record<string, unknown>;
}

export type MessageType =
  | 'task-assignment'
  | 'task-result'
  | 'query'
  | 'response'
  | 'status-update'
  | 'error'
  | 'request-review'
  | 'review-feedback'
  | 'coordination'
  | 'memory-request'
  | 'tool-request'
  | 'heartbeat';

export interface AgentState {
  id: string;
  status: 'idle' | 'busy' | 'thinking' | 'executing' | 'waiting' | 'error' | 'recovering' | 'shutdown';
  currentTask?: string;
  currentGoalId?: string;
  memoryUsage: number;
  uptime: number;
  tasksCompleted: number;
  successRate: number;
  lastActive: number;
  errors: number;
}

// ─── Workflow System ──────────────────────────────────────────────────────

export type WorkflowStatus = 'draft' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  version: string;
  category: WorkflowCategory;
  steps: WorkflowStep[];
  triggers?: WorkflowTrigger[];
  metadata?: Record<string, unknown>;
}

export type WorkflowCategory =
  | 'autonomous'
  | 'development'
  | 'deployment'
  | 'marketing'
  | 'sales'
  | 'operations'
  | 'research'
  | 'social'
  | 'revenue'
  | 'content'
  | 'client'
  | 'creative'
  | 'custom';

export type StepType = 'agent' | 'skill' | 'workflow' | 'prompt' | 'conditional' | 'parallel' | 'transform' | 'tool' | 'wait';

export interface WorkflowStep {
  id: string;
  name: string;
  description: string;
  type: StepType;
  target: string;
  input?: {
    task?: string;
    context?: Record<string, unknown>;
    options?: Record<string, unknown>;
  };
  dependsOn?: string[];
  onSuccess?: string;
  onFailure?: string;
  retry?: {
    maxAttempts: number;
    delayMs: number;
    backoffMultiplier?: number;
  };
  timeout?: number;
  condition?: string;
  parallel?: WorkflowStep[];
  transform?: string;
}

export interface WorkflowTrigger {
  type: 'event' | 'schedule' | 'webhook' | 'manual' | 'goal';
  config: Record<string, unknown>;
}

export interface WorkflowResult {
  workflowId: string;
  name: string;
  status: WorkflowStatus;
  startedAt: number;
  completedAt?: number;
  stepResults: Map<string, StepResult>;
  error?: string;
  summary: string;
  metrics: {
    totalDuration: number;
    stepsCompleted: number;
    stepsFailed: number;
    tokensUsed?: number;
  };
}

export interface StepResult {
  stepId: string;
  status: 'success' | 'failure' | 'skipped' | 'running';
  output?: unknown;
  error?: string;
  duration: number;
  retries: number;
  summary: string;
}

// ─── Memory System ────────────────────────────────────────────────────────

export type MemoryType = 'short-term' | 'long-term' | 'vector' | 'workspace' | 'agent' | 'shared';

export interface MemoryEntry {
  id: string;
  type: MemoryType;
  content: unknown;
  agentId?: string;
  workspaceId?: string;
  timestamp: number;
  expiresAt?: number;
  importance: number;
  tags: string[];
  embedding?: number[];
  metadata?: Record<string, unknown>;
}

export interface MemoryQuery {
  query: string;
  types?: MemoryType[];
  limit?: number;
  minImportance?: number;
  tags?: string[];
  agentId?: string;
  workspaceId?: string;
  timeRange?: { start: number; end: number };
}

export interface MemorySearchResult {
  entries: MemoryEntry[];
  scores: number[];
  totalCount: number;
}

// ─── Tool System ──────────────────────────────────────────────────────────

export interface ToolDefinition {
  id: string;
  name: string;
  description: string;
  category: ToolCategory;
  version: string;
  parameters: ToolParameter[];
  requiredPermissions: string[];
  timeout: number;
  rateLimit?: { maxRequests: number; windowMs: number };
}

export type ToolCategory =
  | 'search'
  | 'code'
  | 'file-system'
  | 'network'
  | 'database'
  | 'ai'
  | 'communication'
  | 'social'
  | 'deployment'
  | 'analytics'
  | 'browser'
  | 'system';

export interface ToolParameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  required: boolean;
  description: string;
  defaultValue?: unknown;
  enum?: string[];
}

export interface ToolCall {
  toolId: string;
  parameters: Record<string, unknown>;
  context?: Record<string, unknown>;
  requestId: string;
}

export interface ToolResult {
  toolId: string;
  status: 'success' | 'failure' | 'partial';
  output: unknown;
  error?: string;
  duration: number;
  requestId: string;
  metadata?: Record<string, unknown>;
}

// ─── AI System ────────────────────────────────────────────────────────────

export type AIProvider = 'anthropic' | 'openai' | 'gemini' | 'ollama' | 'nvidia' | 'custom';

export interface AIModelConfig {
  provider: AIProvider;
  model: string;
  temperature: number;
  maxTokens: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stop?: string[];
}

export interface AIRequest {
  messages: AIMessage[];
  system?: string;
  tools?: AITool[];
  config: AIModelConfig;
  stream?: boolean;
}

export interface AIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: AIToolCall[];
  toolCallId?: string;
  name?: string;
}

export interface AITool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface AIToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface AIResponse {
  content: string;
  toolCalls?: AIToolCall[];
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model: string;
  latency: number;
}

// ─── Event System ─────────────────────────────────────────────────────────

export type EventType =
  | 'agent:created'
  | 'agent:status-change'
  | 'agent:message'
  | 'agent:error'
  | 'workflow:started'
  | 'workflow:step-complete'
  | 'workflow:completed'
  | 'workflow:failed'
  | 'goal:created'
  | 'goal:decomposed'
  | 'goal:completed'
  | 'memory:stored'
  | 'memory:retrieved'
  | 'tool:called'
  | 'tool:result'
  | 'system:health'
  | 'system:error'
  | 'system:startup'
  | 'system:shutdown'
  | 'revenue:transaction'
  | 'deployment:started'
  | 'deployment:completed'
  | 'security:alert';

export interface Event {
  id: string;
  type: EventType;
  source: string;
  data: unknown;
  timestamp: number;
  priority: 'low' | 'medium' | 'high';
  correlationId?: string;
}

export interface EventHandler {
  type: EventType | '*';
  handler: (event: Event) => Promise<void> | void;
  priority?: number;
}

// ─── Security System ──────────────────────────────────────────────────────

export interface SecurityContext {
  sessionId: string;
  userId?: string;
  permissions: string[];
  roles: string[];
  authenticated: boolean;
  tokenExpiresAt?: number;
}

export interface AuditEntry {
  id: string;
  timestamp: number;
  action: string;
  actor: string;
  resource: string;
  result: 'success' | 'failure' | 'denied';
  details?: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface SecretEntry {
  key: string;
  value: string;
  encrypted: boolean;
  created: number;
  expiresAt?: number;
  allowedAgents: string[];
}

// ─── Plugin System ────────────────────────────────────────────────────────

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  entryPoint: string;
  dependencies: string[];
  permissions: string[];
  hooks: string[];
}

export interface PluginAPI {
  registerAgent: (config: AgentConfig) => void;
  registerTool: (tool: ToolDefinition) => void;
  registerWorkflow: (workflow: WorkflowDefinition) => void;
  onEvent: (type: EventType, handler: (event: Event) => void) => void;
  memory: {
    store: (entry: Omit<MemoryEntry, 'id' | 'timestamp'>) => Promise<string>;
    search: (query: MemoryQuery) => Promise<MemorySearchResult>;
  };
  logger: {
    info: (msg: string) => void;
    warn: (msg: string) => void;
    error: (msg: string) => void;
  };
}

// ─── Monitoring System ────────────────────────────────────────────────────

export interface MetricPoint {
  name: string;
  value: number;
  labels: Record<string, string>;
  timestamp: number;
}

export interface HealthCheck {
  component: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  message: string;
  lastChecked: number;
  responseTime: number;
}

export interface AlertRule {
  id: string;
  metric: string;
  condition: 'gt' | 'lt' | 'eq' | 'change';
  threshold: number;
  severity: 'info' | 'warning' | 'critical';
  duration: number;
  actions: string[];
}

// ─── Revenue System ───────────────────────────────────────────────────────

export interface Invoice {
  id: string;
  number: string;
  clientName: string;
  clientEmail: string;
  items: InvoiceItem[];
  subtotal: number;
  tax: number;
  total: number;
  currency: string;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  issuedAt: number;
  dueAt: number;
  paidAt?: number;
  metadata?: Record<string, unknown>;
}

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface RevenueMetric {
  mrr: number;
  arr: number;
  totalRevenue: number;
  pendingInvoices: number;
  paidThisMonth: number;
  conversionRate: number;
  activeClients: number;
  avgDealSize: number;
}

// ─── Social Media System ──────────────────────────────────────────────────

export interface SocialPost {
  id: string;
  platform: SocialPlatform;
  content: string;
  mediaUrls?: string[];
  scheduledAt?: number;
  status: 'draft' | 'scheduled' | 'published' | 'failed';
  publishedAt?: number;
  engagement?: PostEngagement;
  hashtags?: string[];
  metadata?: Record<string, unknown>;
}

export type SocialPlatform = 'twitter' | 'linkedin' | 'instagram' | 'facebook' | 'tiktok' | 'youtube';

export interface PostEngagement {
  likes: number;
  comments: number;
  shares: number;
  impressions: number;
  clicks?: number;
}

// ─── Deployment System ────────────────────────────────────────────────────

export interface DeploymentConfig {
  id: string;
  name: string;
  provider: DeploymentProvider;
  repository: string;
  branch: string;
  buildCommand: string;
  outputDir: string;
  environment: 'development' | 'staging' | 'production';
  autoDeploy: boolean;
  envVars: Record<string, string>;
  healthCheck?: string;
  domain?: string;
}

export type DeploymentProvider = 'vercel' | 'netlify' | 'fly' | 'docker' | 'kubernetes' | 'custom';

export interface Deployment {
  id: string;
  configId: string;
  version: string;
  status: 'pending' | 'building' | 'deploying' | 'live' | 'failed' | 'rolled-back';
  startedAt: number;
  completedAt?: number;
  url?: string;
  logs: string[];
  error?: string;
}

// ─── Communication System ─────────────────────────────────────────────────

export interface CommunicationChannel {
  id: string;
  type: 'internal' | 'slack' | 'discord' | 'email' | 'whatsapp' | 'webhook';
  config: Record<string, unknown>;
  enabled: boolean;
}

export interface Message {
  id: string;
  channelId: string;
  from: string;
  to: string[];
  subject?: string;
  body: string;
  attachments?: string[];
  sentAt: number;
  status: 'queued' | 'sent' | 'delivered' | 'failed';
}

// ─── Configuration ────────────────────────────────────────────────────────

export interface AuraConfig {
  orchestrator: {
    name: string;
    version: string;
    maxConcurrentAgents: number;
    maxRetries: number;
    defaultModel: string;
    logLevel: string;
    autonomousMode: boolean;
  };
  agents: {
    maxContextLength: number;
    enableReflection: boolean;
    enableSelfImprovement: boolean;
    defaultTemperature: number;
    timeoutMs: number;
  };
  workflow: {
    maxParallelSteps: number;
    enableRetry: boolean;
    retryDelayMs: number;
    timeoutMs: number;
  };
  memory: {
    shortTermSize: number;
    longTermEnabled: boolean;
    vectorEnabled: boolean;
    vectorDimensions: number;
    autoSummarize: boolean;
  };
  ai: {
    providers: string[];
    defaultProvider: string;
    maxTokens: number;
    temperature: number;
  };
  security: {
    jwtSecret: string;
    sessionTimeout: number;
    maxLoginAttempts: number;
    auditEnabled: boolean;
  };
  plugins: {
    enabled: boolean;
    allowedSources: string[];
    sandboxed: boolean;
  };
  monitoring: {
    metricsEnabled: boolean;
    logRetentionDays: number;
    alertOnFailure: boolean;
    healthCheckIntervalMs: number;
  };
  revenue: {
    currency: string;
    taxRate: number;
    defaultInvoiceTerms: string;
  };
  theme: {
    primary: string;
    secondary: string;
    accent: string;
    success: string;
    warning: string;
    error: string;
    muted: string;
    background: string;
    surface: string;
    border: string;
  };
  skills: {
    enabled: boolean;
    autoExecute: boolean;
    maxConcurrentSkills: number;
  };
}

// ─── Stats ────────────────────────────────────────────────────────────────

export interface SystemStats {
  agents: {
    total: number;
    active: number;
    idle: number;
    error: number;
    tasksCompleted: number;
    successRate: number;
  };
  workflows: {
    total: number;
    running: number;
    completed: number;
    failed: number;
  };
  memory: {
    shortTermEntries: number;
    longTermEntries: number;
    vectorEntries: number;
  };
  revenue: {
    mrr: number;
    arr: number;
    totalRevenue: number;
  };
  ai: {
    totalTokens: number;
    totalCost: number;
    requestsToday: number;
  };
  system: {
    uptime: number;
    cpuUsage: number;
    memoryUsage: number;
    version: string;
  };
}
