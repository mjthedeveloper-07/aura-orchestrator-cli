// ═══════════════════════════════════════════════════════════════════════════
// AURA — Agent Manager / Registry
// ═══════════════════════════════════════════════════════════════════════════

import { EventBus } from '../events/bus.js';
import { MemoryStore } from '../memory/store.js';
import { ToolRouter } from '../tools/router.js';
import { AIRouter } from '../ai/router.js';
import { BaseAgent, AgentContext } from './agent.js';
import { PlannerAgent } from './agents/planner.js';
import { ResearcherAgent } from './agents/researcher.js';
import { CoderAgent } from './agents/coder.js';
import { AnalystAgent } from './agents/analyst.js';
import { CriticAgent } from './agents/critic.js';
import { ExecutorAgent } from './agents/executor.js';
import { SocialMediaAgent } from './agents/social-media.js';
import { DevOpsAgent } from './agents/devops.js';
import { SalesAgent } from './agents/sales.js';
import { SupportAgent } from './agents/support.js';
import { RecoveryAgent } from './agents/recovery.js';
import { MarketingAgent } from './agents/marketing.js';
import { ThreeDDesignerAgent } from './agents/three-d-designer.js';
import { ContentCreatorAgent } from './agents/content-creator.js';
import { SEOSpecialistAgent } from './agents/seo-specialist.js';
import { BrandStrategistAgent } from './agents/brand-strategist.js';
import { ModelManagerAgent } from './agents/model-manager.js';
import { CarouselBuilderAgent } from './agents/carousel-builder.js';
import { ViralContentAgent } from './agents/viral-content.js';
import { ColdOutreachAgent } from './agents/cold-outreach.js';
import { SalesClosingAgent } from './agents/sales-closing.js';
import { UIDesignerAgent } from './agents/ui-designer.js';
import { WebsiteBuilderAgent } from './agents/website-builder.js';
import { ClientSuccessAgent } from './agents/client-success.js';
import { ProposalGeneratorAgent } from './agents/proposal-generator.js';
import { VideoAgent } from './agents/video-creator.js';
import { ThumbnailAgent } from './agents/thumbnail-designer.js';
import { AutomationAgent } from './agents/automation-engineer.js';
import { MemoryAgent } from './agents/memory-curator.js';
import { AgentRole, AgentConfig } from '../types.js';

export class AgentManager {
  private agents: Map<string, BaseAgent> = new Map();
  private customAgents: Map<string, BaseAgent> = new Map();
  private eventBus: EventBus;
  private memory: MemoryStore;
  private tools: ToolRouter;
  private ai: AIRouter;

  constructor(eventBus: EventBus, memory: MemoryStore, tools: ToolRouter, ai: AIRouter) {
    this.eventBus = eventBus;
    this.memory = memory;
    this.tools = tools;
    this.ai = ai;
    this.registerDefaults();
  }

  private registerDefaults(): void {
    const ctx: AgentContext = {
      config: { id: 'system', name: 'System', role: 'executor', description: '', version: '1.0.0', capabilities: [], permissions: [], model: '', temperature: 0, maxTokens: 0, memoryConfig: { shortTermSize: 0, longTermEnabled: false, sharedMemoryAccess: false }, tools: [], maxRetries: 0, timeout: 0, autonomous: false, reflectionEnabled: false },
      eventBus: this.eventBus,
      memory: this.memory,
      tools: this.tools,
      ai: this.ai,
    };

    this.register(new PlannerAgent(ctx));
    this.register(new ResearcherAgent(ctx));
    this.register(new CoderAgent(ctx));
    this.register(new AnalystAgent(ctx));
    this.register(new CriticAgent(ctx));
    this.register(new ExecutorAgent(ctx));
    this.register(new SocialMediaAgent(ctx));
    this.register(new DevOpsAgent(ctx));
    this.register(new SalesAgent(ctx));
    this.register(new SupportAgent(ctx));
    this.register(new RecoveryAgent(ctx));
    this.register(new MarketingAgent(ctx));
    this.register(new ThreeDDesignerAgent(ctx));
    this.register(new ContentCreatorAgent(ctx));
    this.register(new SEOSpecialistAgent(ctx));
    this.register(new BrandStrategistAgent(ctx));
    this.register(new ModelManagerAgent(ctx));
    this.register(new CarouselBuilderAgent(ctx));
    this.register(new ViralContentAgent(ctx));
    this.register(new ColdOutreachAgent(ctx));
    this.register(new SalesClosingAgent(ctx));
    this.register(new UIDesignerAgent(ctx));
    this.register(new WebsiteBuilderAgent(ctx));
    this.register(new ClientSuccessAgent(ctx));
    this.register(new ProposalGeneratorAgent(ctx));
    this.register(new VideoAgent(ctx));
    this.register(new ThumbnailAgent(ctx));
    this.register(new AutomationAgent(ctx));
    this.register(new MemoryAgent(ctx));

    // V2 Expansion Agents
    this.register(new SocialSchedulerAgent(ctx));
    this.register(new TrendHunterAgent(ctx));
    this.register(new EngagementAgent(ctx));
    this.register(new LeadScraperAgent(ctx));
    this.register(new CRMAgent(ctx));
    this.register(new FullstackAgent(ctx));
    this.register(new FrontendAgent(ctx));
    this.register(new BackendAgent(ctx));
    this.register(new QAAgent(ctx));
    this.register(new DeploymentAgent(ctx));
    this.register(new CopywritingAgent(ctx));
    this.register(new ScriptAgent(ctx));
    this.register(new AdCreativeAgent(ctx));
    this.register(new PresentationAgent(ctx));
    this.register(new OptimizationAgent(ctx));
    this.register(new LLMRouterAgent(ctx));
    this.register(new SecurityAgent(ctx));
  }

  register(agent: BaseAgent): void {
    this.agents.set(agent.config.id, agent);
    this.eventBus.emit('agent:created', { id: agent.config.id, role: agent.config.role }, 'agent-manager', 'medium');
  }

  registerCustom(agent: BaseAgent): void {
    this.customAgents.set(agent.config.id, agent);
  }

  getAgent(id: string): BaseAgent | undefined {
    return this.agents.get(id) || this.customAgents.get(id);
  }

  getAgentsByRole(role: AgentRole): BaseAgent[] {
    return this.allAgents().filter((a) => a.config.role === role);
  }

  getAgentsByCapability(capability: string): BaseAgent[] {
    return this.allAgents().filter((a) => a.config.capabilities.includes(capability));
  }

  listAgents(): { id: string; name: string; role: AgentRole; status: string; tasksCompleted: number }[] {
    return this.allAgents().map((a) => {
      const state = a.getState();
      return {
        id: a.config.id,
        name: a.config.name,
        role: a.config.role,
        status: state.status,
        tasksCompleted: state.tasksCompleted,
      };
    });
  }

  getStats(): { total: number; active: number; idle: number; error: number; tasksCompleted: number; successRate: number } {
    const states = this.allAgents().map((a) => a.getState());
    return {
      total: states.length,
      active: states.filter((s) => s.status === 'busy' || s.status === 'executing').length,
      idle: states.filter((s) => s.status === 'idle').length,
      error: states.filter((s) => s.status === 'error').length,
      tasksCompleted: states.reduce((sum, s) => sum + s.tasksCompleted, 0),
      successRate: states.length > 0
        ? states.reduce((sum, s) => sum + s.successRate, 0) / states.length
        : 1,
    };
  }

  getAgentCount(): number {
    return this.agents.size + this.customAgents.size;
  }

  private allAgents(): BaseAgent[] {
    return [...Array.from(this.agents.values()), ...Array.from(this.customAgents.values())];
  }
}
): number {
    return this.agents.size + this.customAgents.size;
  }

  private allAgents(): BaseAgent[] {
    return [...Array.from(this.agents.values()), ...Array.from(this.customAgents.values())];
  }
}
