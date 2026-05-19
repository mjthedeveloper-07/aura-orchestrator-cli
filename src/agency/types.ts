// ═══════════════════════════════════════════════════════════════════════════
// AURA — Agency Module Type System
// Client Management · Project Tracking · Invoicing · Scheduling · Learning
// ═══════════════════════════════════════════════════════════════════════════

// ─── Client Management ────────────────────────────────────────────────────

export interface AgencyClient {
  id: string;
  name: string;
  company: string;
  email: string;
  phone?: string;
  website?: string;
  industry?: string;
  status: ClientStatus;
  priority: 'high' | 'medium' | 'low';
  notes: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export type ClientStatus = 'lead' | 'prospect' | 'active' | 'onboarding' | 'retainer' | 'completed' | 'inactive';

// ─── Project Management ───────────────────────────────────────────────────

export interface AgencyProject {
  id: string;
  clientId: string;
  name: string;
  description: string;
  status: ProjectStatus;
  type: ProjectType;
  budget: number;
  currency: string;
  hoursEstimated: number;
  hoursLogged: number;
  milestones: Milestone[];
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  completedAt?: number;
  deadline?: number;
}

export type ProjectStatus = 'planning' | 'in-progress' | 'review' | 'completed' | 'on-hold' | 'cancelled';
export type ProjectType = 'website' | 'webapp' | 'landing-page' | 'ecommerce' | 'maintenance' | 'branding' | 'seo' | 'social-media' | 'consulting' | 'custom';

export interface Milestone {
  id: string;
  name: string;
  description: string;
  status: 'pending' | 'in-progress' | 'completed';
  dueDate?: number;
  completedAt?: number;
  deliverables: string[];
}

// ─── Task Management ──────────────────────────────────────────────────────

export interface AgencyTask {
  id: string;
  projectId: string;
  clientId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: 'critical' | 'high' | 'medium' | 'low';
  assignee: string;
  dueDate?: number;
  estimatedHours: number;
  loggedHours: number;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

export type TaskStatus = 'backlog' | 'todo' | 'in-progress' | 'review' | 'done' | 'blocked';

// ─── Invoicing & Revenue ──────────────────────────────────────────────────

export interface AgencyInvoice {
  id: string;
  clientId: string;
  number: string;
  items: InvoiceItem[];
  subtotal: number;
  taxRate: number;
  tax: number;
  total: number;
  currency: string;
  status: InvoiceStatus;
  issuedAt: number;
  dueAt: number;
  paidAt?: number;
  notes: string;
}

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
  type: 'hourly' | 'fixed' | 'recurring';
}

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled' | 'refunded';

// ─── Scheduling & Automation (OpenClaws-style) ────────────────────────────

export interface AgencySchedule {
  id: string;
  name: string;
  description: string;
  workflowId: string;
  cronExpression: string;
  params?: Record<string, unknown>;
  enabled: boolean;
  lastRun?: number;
  nextRun?: number;
  createdAt: number;
  runCount: number;
  successCount: number;
}

// ─── Content Calendar ─────────────────────────────────────────────────────

export interface ContentCalendarItem {
  id: string;
  clientId: string;
  projectId?: string;
  platform: 'twitter' | 'linkedin' | 'instagram' | 'facebook' | 'tiktok' | 'youtube' | 'blog' | 'newsletter';
  title: string;
  content: string;
  mediaUrls: string[];
  status: ContentStatus;
  scheduledAt: number;
  publishedAt?: number;
  engagement?: PostEngagementData;
  tags: string[];
  createdAt: number;
}

export type ContentStatus = 'draft' | 'review' | 'approved' | 'scheduled' | 'published' | 'failed';

export interface PostEngagementData {
  likes: number;
  comments: number;
  shares: number;
  impressions: number;
  clicks?: number;
}

// ─── Self-Learning System (Hermes-style) ──────────────────────────────────

export interface LearningRecord {
  id: string;
  taskDescription: string;
  workflowId: string;
  agentUsed: string;
  pattern: string;
  outcome: 'success' | 'failure' | 'partial';
  frequency: number;
  duration: number;
  tags: string[];
  createdAt: number;
}

export interface LearnedSkill {
  id: string;
  name: string;
  description: string;
  trigger: string;
  steps: LearnedStep[];
  frequency: number;
  successRate: number;
  lastUsed: number;
  createdAt: number;
}

export interface LearnedStep {
  action: string;
  agent: string;
  prompt: string;
}

// ─── Agency Dashboard ─────────────────────────────────────────────────────

export interface AgencyDashboard {
  clients: {
    total: number;
    active: number;
    leads: number;
    newThisMonth: number;
  };
  projects: {
    total: number;
    active: number;
    completed: number;
    byType: Record<string, number>;
  };
  tasks: {
    total: number;
    todo: number;
    inProgress: number;
    done: number;
    overdue: number;
  };
  revenue: {
    thisMonth: number;
    thisQuarter: number;
    thisYear: number;
    pending: number;
    overdue: number;
  };
  content: {
    scheduled: number;
    published: number;
    drafts: number;
  };
  schedules: {
    total: number;
    active: number;
  };
  learning: {
    totalRecords: number;
    skillsGenerated: number;
  };
}

// ─── Agency Config ────────────────────────────────────────────────────────

export interface AgencyConfig {
  dataDir: string;
  currency: string;
  taxRate: number;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  defaultPaymentTerms: number; // days
  scheduleCheckInterval: number; // seconds
}
