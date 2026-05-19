// ═══════════════════════════════════════════════════════════════════════════
// AURA — MCP (Model Context Protocol) Types
// ═══════════════════════════════════════════════════════════════════════════

export interface MCPToolDefinition {
  name: string;
  description: string;
  parameters: MCPParameter[];
  returns: string;
  category: MCPServiceCategory;
}

export type MCPServiceCategory = 'social-media' | 'marketing' | 'design' | 'data' | 'communication' | 'ai' | 'automation' | 'analytics';

export interface MCPParameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description: string;
  required: boolean;
  default?: unknown;
  enum?: string[];
}

export interface MCPRequest {
  id: string;
  tool: string;
  parameters: Record<string, unknown>;
  context?: Record<string, unknown>;
  timestamp: number;
}

export interface MCPResponse {
  id: string;
  status: 'success' | 'failure' | 'partial';
  data: unknown;
  error?: string;
  duration: number;
  metadata?: Record<string, unknown>;
}

export interface MCPConnectorConfig {
  id: string;
  name: string;
  category: MCPServiceCategory;
  enabled: boolean;
  apiKey?: string;
  baseUrl?: string;
  timeout: number;
  retryCount: number;
  rateLimit?: number; // requests per minute
}

export interface MCPConnectorInterface {
  config: MCPConnectorConfig;
  tools: MCPToolDefinition[];
  execute(request: MCPRequest): Promise<MCPResponse>;
  testConnection(): Promise<boolean>;
}

// ─── Social Media Connector Types ─────────────────────────────────────────

export interface SocialMediaPost {
  platform: 'twitter' | 'linkedin' | 'instagram' | 'facebook' | 'tiktok' | 'youtube';
  content: string;
  mediaUrls?: string[];
  hashtags?: string[];
  scheduledAt?: number;
  threadPost?: string[]; // for Twitter threads
  metadata?: Record<string, unknown>;
}

export interface SocialMediaAnalytics {
  platform: string;
  period: string;
  followers: number;
  engagement: {
    likes: number;
    comments: number;
    shares: number;
    impressions: number;
    clickThrough?: number;
  };
  topPosts: { content: string; engagement: number }[];
  growth: number;
  demographics?: Record<string, unknown>;
}

export interface SocialMediaSchedule {
  platform: string;
  posts: {
    content: string;
    scheduledAt: number;
    status: 'scheduled' | 'published' | 'failed';
  }[];
}

// ─── Marketing Connector Types ────────────────────────────────────────────

export interface EmailCampaign {
  id: string;
  name: string;
  subject: string;
  body: string;
  segments: string[];
  scheduledAt?: number;
  status: 'draft' | 'scheduled' | 'sending' | 'sent' | 'failed';
  stats?: {
    sent: number;
    opened: number;
    clicked: number;
    bounced: number;
    unsubscribed: number;
  };
}

export interface CRMPipeline {
  stages: { name: string; count: number; value: number }[];
  totalValue: number;
  conversionRate: number;
  avgDealSize: number;
  winRate: number;
}

export interface AnalyticsReport {
  period: string;
  metrics: Record<string, number>;
  channels: { name: string; visitors: number; conversions: number; revenue: number }[];
  topPages: { url: string; views: number; avgTime: number }[];
}

// ─── Design Connector Types ──────────────────────────────────────────────

export interface DesignAsset {
  id: string;
  name: string;
  type: 'logo' | 'banner' | 'social-graphic' | 'mockup' | 'icon' | 'illustration';
  format: string;
  url?: string;
  metadata: Record<string, unknown>;
}

export interface DesignSystem {
  name: string;
  colors: Record<string, string>;
  typography: { font: string; weights: number[]; scale: number[] };
  spacing: { unit: number; scale: number[] };
  components: { name: string; variants: string[] }[];
  tokens: Record<string, string>;
}

export interface BrandGuidelines {
  brandName: string;
  tagline: string;
  logo: { variations: string[]; usage: string };
  colors: { primary: string[]; secondary: string[]; accent: string[] };
  typography: { heading: string; body: string; mono?: string };
  voice: { tone: string; values: string[]; words: string[]; avoid: string[] };
  imagery: { style: string; examples: string[] };
}

// ─── Data Connector Types ────────────────────────────────────────────────

export interface DataQuery {
  source: string;
  query: string;
  parameters?: Record<string, unknown>;
  limit?: number;
}

export interface DataResult {
  source: string;
  columns: string[];
  rows: unknown[][];
  totalCount: number;
  duration: number;
}
