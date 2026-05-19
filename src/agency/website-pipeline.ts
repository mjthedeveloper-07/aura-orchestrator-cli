// ═══════════════════════════════════════════════════════════════════════════
// AURA — Website Delivery Pipeline
// End-to-end: Requirements → Design → Build → QA → Deploy → Handoff
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { AgencyStore } from './store.js';
import type { Milestone } from './types.js';

export type PipelineStage =
  | 'requirements'
  | 'design'
  | 'development'
  | 'qa'
  | 'staging'
  | 'production'
  | 'handoff';

export interface PipelineState {
  projectId: string;
  clientId: string;
  stage: PipelineStage;
  startedAt: number;
  stages: Record<PipelineStage, StageInfo>;
  status: 'active' | 'paused' | 'completed' | 'blocked';
  blockers: string[];
}

export interface StageInfo {
  status: 'pending' | 'in-progress' | 'completed' | 'blocked';
  startedAt?: number;
  completedAt?: number;
  artifacts: string[];
  notes: string;
}

export interface WebsiteRequirements {
  projectType: string;
  pages: string[];
  features: string[];
  targetAudience: string;
  designPreferences: string;
  contentSources: string;
  integrations: string[];
  deadline?: string;
  budget?: number;
}

export interface DesignSpec {
  colorPalette: string[];
  typography: string;
  layoutStyle: string;
  components: string[];
  responsive: boolean;
  seo: boolean;
  accessibility: boolean;
}

export interface DeploymentInfo {
  provider: string;
  domain: string;
  ssl: boolean;
  cdn: boolean;
  analytics: boolean;
  backup: boolean;
}

export class WebsitePipeline {
  private store: AgencyStore;

  constructor(store: AgencyStore) {
    this.store = store;
  }

  // ─── Internal: persist after every mutation ────────────────────────

  private persist(pipeline: PipelineState): void {
    this.store.savePipeline(pipeline);
  }

  // ─── Create a new pipeline for an existing project ────────────────

  createPipeline(projectId: string, clientId: string): PipelineState {
    const stageNames: PipelineStage[] = ['requirements', 'design', 'development', 'qa', 'staging', 'production', 'handoff'];

    const stages: Record<PipelineStage, StageInfo> = {} as Record<PipelineStage, StageInfo>;

    for (const name of stageNames) {
      stages[name] = {
        status: name === 'requirements' ? 'in-progress' : 'pending',
        artifacts: [],
        notes: '',
      };
    }

    const pipeline: PipelineState = {
      projectId,
      clientId,
      stage: 'requirements',
      startedAt: Date.now(),
      stages,
      status: 'active',
      blockers: [],
    };

    this.persist(pipeline);
    return pipeline;
  }

  getPipeline(projectId: string): PipelineState | undefined {
    return this.store.getPipelineByProject(projectId);
  }

  listPipelines(): PipelineState[] {
    return this.store.getPipelines();
  }

  // ─── Stage transitions — all mutations auto-persist ────────────────

  advanceStage(projectId: string, notes?: string): PipelineState | undefined {
    const pipeline = this.store.getPipelineByProject(projectId);
    if (!pipeline) return undefined;

    const stageOrder: PipelineStage[] = ['requirements', 'design', 'development', 'qa', 'staging', 'production', 'handoff'];
    const currentIdx = stageOrder.indexOf(pipeline.stage);

    if (currentIdx < 0 || currentIdx >= stageOrder.length - 1) {
      pipeline.status = 'completed';
      pipeline.stages[pipeline.stage] = {
        ...pipeline.stages[pipeline.stage],
        status: 'completed',
        completedAt: Date.now(),
        notes: notes || pipeline.stages[pipeline.stage].notes,
      };

      this.store.updateProject(projectId, {
        status: 'completed',
        completedAt: Date.now(),
      });

      this.persist(pipeline);
      return pipeline;
    }

    // Mark current as completed
    pipeline.stages[pipeline.stage] = {
      ...pipeline.stages[pipeline.stage],
      status: 'completed',
      completedAt: Date.now(),
      notes: notes || pipeline.stages[pipeline.stage].notes,
    };

    // Move to next stage
    const nextStage = stageOrder[currentIdx + 1];
    pipeline.stage = nextStage;
    pipeline.stages[nextStage] = {
      ...pipeline.stages[nextStage],
      status: 'in-progress',
      startedAt: Date.now(),
    };
    pipeline.blockers = [];

    if (nextStage === 'development') {
      this.store.updateProject(projectId, { status: 'in-progress' });
    }

    this.persist(pipeline);
    return pipeline;
  }

  blockStage(projectId: string, reason: string): PipelineState | undefined {
    const pipeline = this.store.getPipelineByProject(projectId);
    if (!pipeline) return undefined;

    pipeline.stages[pipeline.stage] = {
      ...pipeline.stages[pipeline.stage],
      status: 'blocked',
      notes: reason,
    };
    pipeline.status = 'blocked';
    pipeline.blockers.push(reason);

    this.store.updateProject(projectId, { status: 'on-hold' });
    this.persist(pipeline);
    return pipeline;
  }

  unblockStage(projectId: string): PipelineState | undefined {
    const pipeline = this.store.getPipelineByProject(projectId);
    if (!pipeline) return undefined;

    pipeline.stages[pipeline.stage] = {
      ...pipeline.stages[pipeline.stage],
      status: 'in-progress',
    };
    pipeline.status = 'active';
    pipeline.blockers = [];

    this.store.updateProject(projectId, { status: 'in-progress' });
    this.persist(pipeline);
    return pipeline;
  }

  // ─── Artifact management ───────────────────────────────────────────

  addArtifact(projectId: string, artifact: string): PipelineState | undefined {
    const pipeline = this.store.getPipelineByProject(projectId);
    if (!pipeline) return undefined;

    pipeline.stages[pipeline.stage] = {
      ...pipeline.stages[pipeline.stage],
      artifacts: [...pipeline.stages[pipeline.stage].artifacts, artifact],
    };

    this.persist(pipeline);
    return pipeline;
  }

  // ─── Generate pipeline report ─────────────────────────────────────

  generateReport(projectId: string): string {
    const pipeline = this.store.getPipelineByProject(projectId);
    if (!pipeline) return 'Pipeline not found';

    const project = this.store.getProject(projectId);
    const client = project ? this.store.getClient(project.clientId) : undefined;

    const lines: string[] = [];
    lines.push('═'.repeat(50));
    lines.push(`  WEBSITE DELIVERY PIPELINE REPORT`);
    lines.push('═'.repeat(50));
    lines.push('');
    lines.push(`  Project: ${project?.name || projectId}`);
    lines.push(`  Client:  ${client?.name || client?.company || 'Unknown'}`);
    lines.push(`  Status:  ${pipeline.status.toUpperCase()}`);
    lines.push(`  Stage:   ${pipeline.stage}`);
    lines.push(`  Started: ${new Date(pipeline.startedAt).toLocaleDateString()}`);
    lines.push('');

    const stageOrder: PipelineStage[] = ['requirements', 'design', 'development', 'qa', 'staging', 'production', 'handoff'];
    for (const stageName of stageOrder) {
      const stage = pipeline.stages[stageName];
      const icon = stage.status === 'completed' ? '✓' : stage.status === 'in-progress' ? '→' : stage.status === 'blocked' ? '✗' : '○';
      lines.push(`  ${icon} ${stageName.padEnd(15)} ${stage.status}`);
      if (stage.artifacts.length > 0) {
        for (const art of stage.artifacts) {
          lines.push(`       📎 ${art}`);
        }
      }
      if (stage.notes) {
        lines.push(`       📝 ${stage.notes}`);
      }
    }

    if (pipeline.blockers.length > 0) {
      lines.push('');
      lines.push('  BLOCKERS:');
      for (const b of pipeline.blockers) {
        lines.push(`    ⚠ ${b}`);
      }
    }

    lines.push('');
    lines.push('═'.repeat(50));
    return lines.join('\n');
  }

  // ─── Quick stage setup helpers ─────────────────────────────────────

  setRequirements(projectId: string, req: WebsiteRequirements): PipelineState | undefined {
    const pipeline = this.store.getPipelineByProject(projectId);
    if (!pipeline) return undefined;

    pipeline.stages['requirements'] = {
      ...pipeline.stages['requirements'],
      notes: JSON.stringify(req, null, 2),
      artifacts: [
        ...pipeline.stages['requirements'].artifacts,
        `Pages: ${req.pages.join(', ')}`,
        `Features: ${req.features.join(', ')}`,
        `Integrations: ${req.integrations.join(', ')}`,
      ],
    };

    this.persist(pipeline);
    return pipeline;
  }

  setDesignSpec(projectId: string, design: DesignSpec): PipelineState | undefined {
    const pipeline = this.store.getPipelineByProject(projectId);
    if (!pipeline) return undefined;

    pipeline.stages['design'] = {
      ...pipeline.stages['design'],
      notes: JSON.stringify(design, null, 2),
      artifacts: [
        ...pipeline.stages['design'].artifacts,
        `Colors: ${design.colorPalette.join(', ')}`,
        `Typography: ${design.typography}`,
        `Components: ${design.components.join(', ')}`,
      ],
    };

    this.persist(pipeline);
    return pipeline;
  }

  setDeploymentInfo(projectId: string, deploy: DeploymentInfo): PipelineState | undefined {
    const pipeline = this.store.getPipelineByProject(projectId);
    if (!pipeline) return undefined;

    // Store in production stage
    const currentStage = 'production';
    pipeline.stages[currentStage] = {
      ...pipeline.stages[currentStage],
      artifacts: [
        ...pipeline.stages[currentStage].artifacts,
        `Provider: ${deploy.provider}`,
        `Domain: ${deploy.domain}`,
        `SSL: ${deploy.ssl ? 'Yes' : 'No'}`,
      ],
      notes: JSON.stringify(deploy, null, 2),
    };

    this.persist(pipeline);
    return pipeline;
  }

  // ─── Milestone tracking ────────────────────────────────────────────

  addMilestone(projectId: string, name: string, description: string, dueDate?: number): Milestone | undefined {
    const project = this.store.getProject(projectId);
    if (!project) return undefined;

    const milestone: Milestone = {
      id: uuid(),
      name,
      description,
      status: 'pending',
      dueDate,
      deliverables: [],
    };

    this.store.updateProject(projectId, {
      milestones: [...project.milestones, milestone],
    });

    // Also add as a task
    this.store.addTask({
      projectId,
      clientId: project.clientId,
      title: `Milestone: ${name}`,
      description,
      status: 'todo',
      priority: 'high',
      assignee: 'system',
      dueDate,
      estimatedHours: 0,
      tags: ['milestone', project.type],
    });

    return milestone;
  }

  completeMilestone(projectId: string, milestoneId: string): boolean {
    const project = this.store.getProject(projectId);
    if (!project) return false;

    const idx = project.milestones.findIndex((m) => m.id === milestoneId);
    if (idx < 0) return false;

    const milestones = [...project.milestones];
    milestones[idx] = {
      ...milestones[idx],
      status: 'completed',
      completedAt: Date.now(),
    };

    this.store.updateProject(projectId, { milestones });
    return true;
  }
}
