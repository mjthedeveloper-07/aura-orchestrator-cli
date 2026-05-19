// ═══════════════════════════════════════════════════════════════════════════
// AURA — DAG Workflow Execution Engine
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import {
  WorkflowDefinition, WorkflowStep, WorkflowResult, WorkflowStatus,
  StepResult, StepType, Event,
} from '../types.js';
import { AgentManager } from '../agents/manager.js';
import { MemoryStore } from '../memory/store.js';
import { EventBus } from '../events/bus.js';

export class WorkflowEngine {
  private workflows: Map<string, WorkflowDefinition> = new Map();
  private agentManager: AgentManager;
  private memory: MemoryStore;
  private eventBus: EventBus;
  private activeResults: Map<string, WorkflowResult> = new Map();

  constructor(agentManager: AgentManager, memory: MemoryStore, eventBus: EventBus) {
    this.agentManager = agentManager;
    this.memory = memory;
    this.eventBus = eventBus;
    this.registerDefaultWorkflows();
  }

  register(workflow: WorkflowDefinition): void {
    this.workflows.set(workflow.id, workflow);
  }

  get(id: string): WorkflowDefinition | undefined {
    return this.workflows.get(id);
  }

  list(): WorkflowDefinition[] {
    return Array.from(this.workflows.values());
  }

  count(): number {
    return this.workflows.size;
  }

  async execute(workflowId: string, context?: Record<string, unknown>): Promise<WorkflowResult> {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) throw new Error(`Workflow '${workflowId}' not found`);

    const result: WorkflowResult = {
      workflowId: uuid(),
      name: workflow.name,
      status: 'running',
      startedAt: Date.now(),
      stepResults: new Map(),
      summary: '',
      metrics: { totalDuration: 0, stepsCompleted: 0, stepsFailed: 0 },
    };

    this.activeResults.set(result.workflowId, result);
    await this.eventBus.emit('workflow:started', { workflowId: workflow.id, name: workflow.name }, 'workflow', 'medium');

    try {
      const executionOrder = this.topologicalSort(workflow.steps);
      const stepOutputs = new Map<string, unknown>();

      for (const step of executionOrder) {
        // Check if dependencies are met
        const depsMet = step.dependsOn?.every((dep) => {
          const depResult = result.stepResults.get(dep);
          return depResult && depResult.status === 'success';
        }) ?? true;

        if (!depsMet) {
          result.stepResults.set(step.id, {
            stepId: step.id,
            status: 'skipped',
            duration: 0,
            retries: 0,
            summary: `Skipped: dependencies not met (${step.dependsOn?.join(', ')})`,
          });
          continue;
        }

        // Execute step
        const stepCtx = { ...context, ...Object.fromEntries(stepOutputs) };
        const stepResult = await this.executeStep(step, stepCtx, result);
        result.stepResults.set(step.id, stepResult);

        if (stepResult.status === 'success' && stepResult.output) {
          stepOutputs.set(step.id, stepResult.output);
        }

        if (stepResult.status === 'failure') {
          result.metrics.stepsFailed++;

          if (step.onFailure) {
            const recoveryStep = workflow.steps.find((s) => s.id === step.onFailure);
            if (recoveryStep) {
              const recoveryCtx = { failedStep: step, error: stepResult.error };
              const recoveryInput = { task: `Recovery from failure in step '${step.name}': ${stepResult.error}`, context: recoveryCtx };
              const recoveryResult = await this.executeStep(
                { ...recoveryStep, input: recoveryInput },
                Object.fromEntries(stepOutputs),
                result
              );
              result.stepResults.set(recoveryStep.id, recoveryResult);
            }
          }
        } else {
          result.metrics.stepsCompleted++;
        }

        await this.eventBus.emit('workflow:step-complete', {
          workflowId: workflow.id,
          step: step.name,
          status: stepResult.status,
        }, 'workflow', 'low');
      }

      result.status = result.metrics.stepsFailed > 0 ? 'failed' : 'completed';
      result.completedAt = Date.now();
      result.metrics.totalDuration = Date.now() - result.startedAt;
      result.summary = `Completed ${result.metrics.stepsCompleted}/${workflow.steps.length} steps in ${result.metrics.totalDuration}ms`;

      await this.eventBus.emit(
        result.status === 'completed' ? 'workflow:completed' : 'workflow:failed',
        result, 'workflow', result.status === 'completed' ? 'low' : 'high'
      );

    } catch (err) {
      result.status = 'failed';
      result.completedAt = Date.now();
      result.error = (err as Error).message;
      result.metrics.totalDuration = Date.now() - result.startedAt;

      await this.eventBus.emit('workflow:failed', result, 'workflow', 'high');
    }

    return result;
  }

  private async executeStep(
    step: WorkflowStep,
    context: Record<string, unknown>,
    workflowResult: WorkflowResult
  ): Promise<StepResult> {
    const startTime = Date.now();
    let retries = 0;
    const maxRetries = step.retry?.maxAttempts || 1;

    while (retries < maxRetries) {
      try {
        let output: unknown;

        switch (step.type) {
          case 'agent': {
            const agent = this.agentManager.getAgent(step.target);
            if (!agent) throw new Error(`Agent '${step.target}' not found`);
            const result = await agent.execute({
              task: String(step.input?.task || ''),
              context: { ...step.input?.context, ...context },
            });
            output = result.output;
            break;
          }

          case 'prompt': {
            // Execute a direct AI prompt
            const { AIRouter } = await import('../ai/router.js');
            const ai = new AIRouter();
            const response = await ai.complete({
              messages: [{ role: 'user', content: step.input?.task || step.target }],
              config: { provider: 'anthropic', model: 'claude-3-haiku', temperature: 0.3, maxTokens: 2000 },
            });
            output = response.content;
            break;
          }

          case 'conditional': {
            const condition = step.condition || 'true';
            output = { condition, result: eval(condition) };
            break;
          }

          case 'parallel': {
            if (step.parallel) {
              const results = await Promise.all(
                step.parallel.map(async (subStep) => {
                  const subResult = await this.executeStep(subStep, context, workflowResult);
                  return { stepId: subStep.id, result: subResult };
                })
              );
              output = results;
            }
            break;
          }

          case 'wait': {
            const delay = step.timeout || 1000;
            await new Promise((resolve) => setTimeout(resolve, delay));
            output = { waited: delay };
            break;
          }

          case 'tool': {
            const { ToolRouter } = await import('../tools/router.js');
            const { ToolRegistry } = await import('../tools/router.js');
            const registry = new ToolRegistry();
            const router = new ToolRouter(registry);
            const result = await router.execute({
              toolId: step.target,
              parameters: step.input?.options || {},
              requestId: uuid(),
            });
            output = result.output;
            break;
          }

          default: {
            output = `Step '${step.name}' executed with type '${step.type}'`;
          }
        }

        return {
          stepId: step.id,
          status: 'success',
          output,
          duration: Date.now() - startTime,
          retries,
          summary: `Completed in ${Date.now() - startTime}ms`,
        };

      } catch (err) {
        retries++;
        if (retries >= maxRetries) {
          return {
            stepId: step.id,
            status: 'failure',
            error: (err as Error).message,
            duration: Date.now() - startTime,
            retries,
            summary: `Failed after ${retries} retries: ${(err as Error).message}`,
          };
        }
        const delay = (step.retry?.delayMs || 1000) * Math.pow(step.retry?.backoffMultiplier || 2, retries - 1);
        await new Promise((r) => setTimeout(r, delay));
      }
    }

    // Should not reach here
    return {
      stepId: step.id,
      status: 'failure',
      error: 'Unexpected execution error',
      duration: Date.now() - startTime,
      retries,
      summary: 'Unknown failure',
    };
  }

  private topologicalSort(steps: WorkflowStep[]): WorkflowStep[] {
    const visited = new Set<string>();
    const result: WorkflowStep[] = [];
    const stepMap = new Map(steps.map((s) => [s.id, s]));

    function visit(step: WorkflowStep) {
      if (visited.has(step.id)) return;
      visited.add(step.id);

      for (const dep of step.dependsOn || []) {
        const depStep = stepMap.get(dep);
        if (depStep) visit(depStep);
      }

      result.push(step);
    }

    for (const step of steps) {
      visit(step);
    }

    return result;
  }

  private registerDefaultWorkflows(): void {
    // Market Research Workflow
    this.register({
      id: 'market-research',
      name: 'Market Research & Analysis',
      description: 'Comprehensive market research, competitor analysis, and opportunity assessment',
      version: '1.0.0',
      category: 'research',
      steps: [
        { id: 's1', name: 'Plan Research', description: 'Define research scope and objectives', type: 'agent', target: 'planner', dependsOn: [] },
        { id: 's2', name: 'Gather Intel', description: 'Collect market data and competitor info', type: 'agent', target: 'researcher', dependsOn: ['s1'] },
        { id: 's3', name: 'Analyze Data', description: 'Process and analyze collected data', type: 'agent', target: 'analyst', dependsOn: ['s2'] },
        { id: 's4', name: 'Review Results', description: 'Quality check research findings', type: 'agent', target: 'critic', dependsOn: ['s3'] },
        { id: 's5', name: 'Generate Report', description: 'Create final research report', type: 'prompt', target: 'Compile research findings into a comprehensive market report', dependsOn: ['s4'] },
      ],
    });

    // Code Quality Workflow
    this.register({
      id: 'code-quality',
      name: 'Code Quality Review',
      description: 'Automated code review, analysis, and improvement suggestions',
      version: '1.0.0',
      category: 'development',
      steps: [
        { id: 's1', name: 'Analyze Code', description: 'Run code analysis tools', type: 'agent', target: 'coder', dependsOn: [] },
        { id: 's2', name: 'Review Code', description: 'Review code for issues', type: 'agent', target: 'critic', dependsOn: ['s1'] },
        { id: 's3', name: 'Generate Fixes', description: 'Generate improvement suggestions', type: 'agent', target: 'coder', dependsOn: ['s2'] },
        { id: 's4', name: 'Final Report', description: 'Create quality report', type: 'prompt', target: 'Compile code review findings into a quality report', dependsOn: ['s3'] },
      ],
    });

    // Startup Audit Workflow
    this.register({
      id: 'startup-audit',
      name: 'Startup Health Audit',
      description: 'Comprehensive startup assessment across all dimensions',
      version: '1.0.0',
      category: 'operations',
      steps: [
        { id: 's1', name: 'Business Analysis', description: 'Analyze business model and strategy', type: 'agent', target: 'analyst', dependsOn: [] },
        { id: 's2', name: 'Market Research', description: 'Research market position', type: 'agent', target: 'researcher', dependsOn: [] },
        { id: 's3', name: 'Tech Assessment', description: 'Review technical infrastructure', type: 'agent', target: 'devops', dependsOn: [] },
        { id: 's4', name: 'Sales Review', description: 'Analyze sales pipeline', type: 'agent', target: 'sales', dependsOn: [] },
        { id: 's5', name: 'Compile Report', description: 'Synthesize all findings', type: 'prompt', target: 'Create comprehensive startup health audit report from all findings', dependsOn: ['s1', 's2', 's3', 's4'] },
      ],
    });

    // Customer Support Workflow
    this.register({
      id: 'customer-support',
      name: 'Customer Support Flow',
      description: 'Automated customer inquiry handling and resolution',
      version: '1.0.0',
      category: 'operations',
      steps: [
        { id: 's1', name: 'Classify Issue', description: 'Determine support category', type: 'agent', target: 'support', dependsOn: [] },
        { id: 's2', name: 'Research Solution', description: 'Find best resolution', type: 'agent', target: 'researcher', dependsOn: ['s1'] },
        { id: 's3', name: 'Generate Response', description: 'Create response message', type: 'agent', target: 'support', dependsOn: ['s2'] },
        { id: 's4', name: 'Quality Check', description: 'Review response quality', type: 'agent', target: 'critic', dependsOn: ['s3'] },
      ],
    });

    // Social Media Campaign Workflow
    this.register({
      id: 'social-campaign',
      name: 'Social Media Campaign',
      description: 'Automated social media content creation and scheduling',
      version: '1.0.0',
      category: 'social',
      steps: [
        { id: 's1', name: 'Research Trends', description: 'Find trending topics', type: 'agent', target: 'researcher', dependsOn: [] },
        { id: 's2', name: 'Create Content', description: 'Generate posts', type: 'agent', target: 'social-media', dependsOn: ['s1'] },
        { id: 's3', name: 'Review Content', description: 'Quality check posts', type: 'agent', target: 'critic', dependsOn: ['s2'] },
        { id: 's4', name: 'Schedule Posts', description: 'Finalize schedule', type: 'prompt', target: 'Create a posting schedule for the approved social media content', dependsOn: ['s3'] },
      ],
    });

    // Deployment Workflow
    this.register({
      id: 'deployment-pipeline',
      name: 'Deployment Pipeline',
      description: 'Automated build, test, and deployment pipeline',
      version: '1.0.0',
      category: 'deployment',
      steps: [
        { id: 's1', name: 'Prepare Build', description: 'Prepare build environment', type: 'agent', target: 'devops', dependsOn: [] },
        { id: 's2', name: 'Quality Gate', description: 'Run quality checks', type: 'agent', target: 'critic', dependsOn: ['s1'] },
        { id: 's3', name: 'Deploy', description: 'Execute deployment', type: 'agent', target: 'devops', dependsOn: ['s2'] },
        { id: 's4', name: 'Health Check', description: 'Verify deployment health', type: 'wait', target: '', dependsOn: ['s3'], timeout: 3000 },
      ],
    });

    // Client Acquisition Pipeline
    this.register({
      id: 'client-acquisition',
      name: 'Client Acquisition Pipeline',
      description: 'End-to-end client acquisition: lead scraping → qualification → outreach → CRM → invoice',
      version: '1.0.0',
      category: 'sales',
      steps: [
        {
          id: 's1',
          name: 'Lead Scraping & Research',
          description: 'Scrape web dev opportunities, identify potential clients, collect contact data',
          type: 'agent',
          target: 'researcher',
          dependsOn: [],
          input: {
            task: 'Scrape and identify 20 potential web development clients. Source from job boards, freelance platforms (Upwork, Fiverr), local business directories, Y Combinator startups, and recent tech funding announcements. For each lead collect: company name, website URL, industry, estimated tech stack needs, contact info (email/LinkedIn), and a brief description of why they might need web development services.',
            options: { leadCount: 20, sources: ['job-boards', 'freelance', 'directories', 'startups', 'funding'] },
          },
        },
        {
          id: 's2',
          name: 'Lead Qualification & Scoring',
          description: 'Score and prioritize leads based on fit, budget, urgency, and conversion probability',
          type: 'agent',
          target: 'analyst',
          dependsOn: ['s1'],
          input: {
            task: 'Analyze the scraped leads and score each one on: (1) Fit Score — how well their needs match our web development services (0-100), (2) Budget Indicator — estimated budget range based on company size/industry, (3) Urgency — how quickly they likely need services, (4) Decision-Maker Access — whether we have direct contact info. Rank the top 10 highest-priority leads and provide a detailed justification for each ranking.',
            context: { scoringCriteria: ['fit', 'budget', 'urgency', 'access'], topN: 10 },
          },
        },
        {
          id: 's3',
          name: 'Personalized Outreach Campaign',
          description: 'Generate personalized outreach messages for each qualified lead',
          type: 'agent',
          target: 'sales',
          dependsOn: ['s2'],
          input: {
            task: 'Create personalized outreach messages for the top 10 qualified leads. For each lead generate: (1) A compelling email subject line personalized to their business, (2) A 3-4 paragraph email body that references their specific industry/challenges and offers a tailored web development solution, (3) 2-3 follow-up email drafts for non-responders, (4) A LinkedIn outreach message variant. Use a professional but warm tone. Include clear CTAs (discovery call, portfolio review, custom quote).',
            options: { tone: 'professional-warm', ctaType: 'discovery-call', followUpCount: 3, channels: ['email', 'linkedin'] },
          },
        },
        {
          id: 's4',
          name: 'CRM Update & Pipeline Tracking',
          description: 'Record all lead data, outreach status, and engagement tracking in CRM system',
          type: 'agent',
          target: 'sales',
          dependsOn: ['s3'],
          input: {
            task: 'Build a complete CRM pipeline database entry from the outreach campaign. For each lead record: company name, industry, contact info, lead score, outreach messages sent, send dates, follow-up schedule, and current status (new/contacted/responded/meeting-scheduled/proposal-sent/closed). Generate a pipeline summary with: total leads in pipeline, expected conversion rate (industry avg 5-15%), projected revenue based on average web dev project size ($5k-$50k), and next-action reminders for each lead.',
            context: { pipelineStages: ['new', 'contacted', 'responded', 'meeting-scheduled', 'proposal-sent', 'closed'], expectedConversionRate: 0.1 },
          },
        },
        {
          id: 's5',
          name: 'Invoice Generation & Financial Ops',
          description: 'Generate professional invoices and financial projections for the pipeline',
          type: 'prompt',
          target: 'Generate a complete financial package for the client acquisition pipeline. Create: (1) A professional invoice template with fields for client info, service items (web dev packages: landing page $2k-$5k, full site $5k-$15k, web app $15k-$50k, e-commerce $10k-$30k, maintenance retainer $500-$2k/mo), quantity, unit price, subtotal, tax (8%), and total. (2) A projected revenue forecast showing best/mid/worst case scenarios based on the 10-lead pipeline. (3) A payment terms section with net-15, net-30, and milestone-based options. Format as structured JSON data that could be imported into QuickBooks/Xero.',
          dependsOn: ['s4'],
          input: {
            task: 'Generate a complete financial package for the client acquisition pipeline',
            context: { invoiceFormats: ['json', 'template'], paymentTerms: ['net-15', 'net-30', 'milestone'], taxRate: 0.08 },
          },
        },
      ],
    });

    // Autonomous Workflow
    this.register({
      id: 'autonomous-execution',
      name: 'Autonomous Goal Execution',
      description: 'Full autonomous execution: plan → research → build → review → deploy',
      version: '1.0.0',
      category: 'autonomous',
      steps: [
        { id: 's1', name: 'Strategic Planning', description: 'Create execution plan', type: 'agent', target: 'planner', dependsOn: [] },
        { id: 's2', name: 'Research', description: 'Gather requirements', type: 'agent', target: 'researcher', dependsOn: ['s1'] },
        { id: 's3', name: 'Code/Implement', description: 'Build the solution', type: 'agent', target: 'coder', dependsOn: ['s2'] },
        { id: 's4', name: 'Review', description: 'Quality assurance', type: 'agent', target: 'critic', dependsOn: ['s3'] },
        { id: 's5', name: 'Deploy', description: 'Release to production', type: 'agent', target: 'devops', dependsOn: ['s4'] },            { id: 's6', name: 'Monitor', description: 'Monitor deployment', type: 'wait', target: '', dependsOn: ['s5'], timeout: 2000 },
      ],
    });

    // Social Media Growth Workflow (6 steps)
    this.register({
      id: 'social-media-growth',
      name: 'Social Media Growth Engine',
      description: 'Complete viral growth pipeline: trend analysis → hook generation → carousel creation → scheduling → analytics → content optimization',
      version: '1.0.0',
      category: 'social',
      steps: [
        { id: 's1', name: 'Trend Analysis', description: 'Analyze current trends and viral patterns across platforms', type: 'agent', target: 'researcher', dependsOn: [] },
        { id: 's2', name: 'Hook Generation', description: 'Create viral hooks and emotional triggers', type: 'agent', target: 'viral-content', dependsOn: ['s1'] },
        { id: 's3', name: 'Carousel Creation', description: 'Design multi-slide carousels from hooks', type: 'agent', target: 'carousel-builder', dependsOn: ['s2'] },
        { id: 's4', name: 'Content Scheduling', description: 'Schedule posts with optimal timing', type: 'prompt', target: 'Create a 2-week posting schedule with optimal timing per platform (LinkedIn: 8-10am Tue-Thu, Twitter: 6-8pm Wed-Fri, Instagram: 11am-1pm Mon-Thu). Include 3 carousels, 5 single-image posts, 4 text posts, and 2 video posts. Assign each post to a specific day and time.', dependsOn: ['s3'] },
        { id: 's5', name: 'Analytics Review', description: 'Review engagement metrics and optimize', type: 'agent', target: 'analyst', dependsOn: ['s4'] },
        { id: 's6', name: 'Content Optimization', description: 'Optimize future content based on performance data', type: 'agent', target: 'social-media', dependsOn: ['s5'] },
      ],
    });

    // Website Delivery Workflow (7 steps)
    this.register({
      id: 'website-delivery',
      name: 'Website Delivery Pipeline',
      description: 'Full website delivery from requirements to deployment: requirements → UI design → frontend code → backend → testing → deployment → client handoff',
      version: '1.0.0',
      category: 'client',
      steps: [
        { id: 's1', name: 'Requirements Analysis', description: 'Analyze client requirements and project scope', type: 'agent', target: 'analyst', dependsOn: [] },
        { id: 's2', name: 'UI/UX Design', description: 'Design layout, components, and design system', type: 'agent', target: 'ui-designer', dependsOn: ['s1'] },
        { id: 's3', name: 'Frontend Development', description: 'Build frontend components and pages', type: 'agent', target: 'website-builder', dependsOn: ['s2'] },
        { id: 's4', name: 'Backend & Integration', description: 'Develop API, database, and third-party integrations', type: 'agent', target: 'coder', dependsOn: ['s3'] },
        { id: 's5', name: 'Testing & QA', description: 'Run automated tests and quality assurance', type: 'agent', target: 'critic', dependsOn: ['s4'] },
        { id: 's6', name: 'Deployment', description: 'Deploy to production with DNS and SSL', type: 'agent', target: 'devops', dependsOn: ['s5'] },
        { id: 's7', name: 'Client Handoff', description: 'Generate handoff documentation and training', type: 'agent', target: 'client-success', dependsOn: ['s6'] },
      ],
    });

    // Viral Content Pipeline
    this.register({
      id: 'viral-content-pipeline',
      name: 'Viral Content Pipeline',
      description: 'End-to-end viral content factory: trend jacking → hook creation → multi-format generation → thumbnail design → distribution → performance tracking',
      version: '1.0.0',
      category: 'content',
      steps: [
        { id: 's1', name: 'Trend Research', description: 'Research trending topics and viral patterns', type: 'agent', target: 'researcher', dependsOn: [] },
        { id: 's2', name: 'Viral Hook Creation', description: 'Generate high-engagement hooks from trends', type: 'agent', target: 'viral-content', dependsOn: ['s1'] },
        { id: 's3', name: 'Multi-Format Content', description: 'Generate content for all platforms (posts, scripts, captions)', type: 'agent', target: 'content-creator', dependsOn: ['s2'] },
        { id: 's4', name: 'Thumbnail Design', description: 'Design CTR-optimized thumbnails and visuals', type: 'agent', target: 'thumbnail-designer', dependsOn: ['s3'] },
        { id: 's5', name: 'Video Production', description: 'Generate video scripts and storyboards', type: 'agent', target: 'video-creator', dependsOn: ['s3'] },
        { id: 's6', name: 'Distribution Schedule', description: 'Create multi-platform distribution plan', type: 'prompt', target: 'Create a viral content distribution plan across TikTok, Instagram Reels, YouTube Shorts, LinkedIn, and Twitter. Include: optimal posting times per platform, content repurposing strategy (one asset → 5 formats), cross-promotion calendar, engagement response templates, and performance KPIs.', dependsOn: ['s4', 's5'] },
      ],
    });
  }

  getActiveWorkflows(): WorkflowResult[] {
    return Array.from(this.activeResults.values()).filter((w) => w.status === 'running');
  }

  getResult(workflowId: string): WorkflowResult | undefined {
    return this.activeResults.get(workflowId);
  }

  display(status: string): string {
    const workflowName = this.workflows.get(status)?.name || status;
    return `${workflowName} (${status})`;
  }
}
