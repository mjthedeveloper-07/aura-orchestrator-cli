// ═══════════════════════════════════════════════════════════════════════════
// AURA — Swarm Task Decomposer
// Breaks complex goals into sub-tasks with dependencies and role assignments
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import {
  SwarmConfig, SwarmDecomposition, SwarmTask, SwarmAgentRole,
  SwarmPhase, SocialMediaCampaignObjective, MarketingCampaignObjective,
  DesignProjectObjective,
} from './types.js';

export class TaskDecomposer {
  /**
   * Decompose a complex objective into a structured swarm plan
   */
  decompose(config: SwarmConfig): SwarmDecomposition {
    const goal = config.objective.toLowerCase();

    if (goal.includes('social') || goal.includes('post') || goal.includes('content') || goal.includes('viral')) {
      return this.decomposeSocialMediaCampaign(config);
    }
    if (goal.includes('market') || goal.includes('campaign') || goal.includes('lead') || goal.includes('brand')) {
      return this.decomposeMarketingCampaign(config);
    }
    if (goal.includes('design') || goal.includes('ui') || goal.includes('landing') || goal.includes('brand identity')) {
      return this.decomposeDesignProject(config);
    }
    if (goal.includes('website') || goal.includes('web app') || goal.includes('build') || goal.includes('develop')) {
      return this.decomposeWebProject(config);
    }
    if (goal.includes('research') || goal.includes('analyze') || goal.includes('competitor')) {
      return this.decomposeResearchProject(config);
    }
    if (goal.includes('pipeline') || goal.includes('agency') || goal.includes('client') || goal.includes('project')) {
      return this.decomposeAgencyOperation(config);
    }

    // Default: general purpose decomposition
    return this.decomposeGeneral(config);
  }

  /**
   * Decompose a social media campaign
   */
  private decomposeSocialMediaCampaign(config: SwarmConfig): SwarmDecomposition {
    const objective = config.objective;

    // Parse the objective for hints
    const platforms = this.extractPlatforms(objective);
    const roles: SwarmAgentRole[] = [];
    const tasks: SwarmTask[] = [];
    const phases: SwarmPhase[] = [];

    // Phase 1: Research & Strategy
    const phase1Id = uuid();
    const researchTaskId = uuid();
    tasks.push({
      id: researchTaskId,
      description: `Research trends and optimal content strategy for: ${objective}`,
      agentType: 'researcher',
      priority: 'high',
      dependencies: [],
      estimatedDuration: 30000,
      expectedOutput: 'Trend analysis, audience insights, content strategy recommendations',
      status: 'pending',
    });

    const strategyTaskId = uuid();
    tasks.push({
      id: strategyTaskId,
      description: `Develop social media content strategy and calendar for: ${objective}`,
      agentType: 'marketing',
      priority: 'high',
      dependencies: [researchTaskId],
      estimatedDuration: 30000,
      expectedOutput: 'Content calendar, posting schedule, platform-specific strategies',
      status: 'pending',
    });

    phases.push({
      id: phase1Id,
      name: 'Research & Strategy',
      description: 'Research trends and develop content strategy',
      tasks: [researchTaskId, strategyTaskId],
      parallel: false,
      dependsOn: [],
    });

    roles.push({
      agentType: 'researcher',
      role: 'Content Researcher',
      responsibilities: ['Trend analysis', 'Audience research', 'Competitor analysis'],
      capabilities: ['research', 'analysis', 'trend-spotting'],
      taskIds: [researchTaskId],
      priority: 1,
    });

    roles.push({
      agentType: 'marketing',
      role: 'Marketing Strategist',
      responsibilities: ['Strategy development', 'Content calendar', 'Channel planning'],
      capabilities: ['content-strategy', 'campaign-management'],
      taskIds: [strategyTaskId],
      priority: 2,
    });

    // Phase 2: Content Creation
    const phase2Id = uuid();
    const contentTasks: SwarmTask[] = [];

    for (const platform of platforms) {
      const contentTaskId = uuid();
      contentTasks.push({
        id: contentTaskId,
        description: `Create engaging ${platform} content for: ${objective}`,
        agentType: 'social-media',
        priority: 'high',
        dependencies: [strategyTaskId],
        estimatedDuration: 25000,
        expectedOutput: `Platform-native ${platform} content with copy, hashtags, and media suggestions`,
        status: 'pending',
        context: { platform, objective },
      });
    }

    // Add viral content and branding
    const viralTaskId = uuid();
    contentTasks.push({
      id: viralTaskId,
      description: `Generate viral hooks and high-engagement variations for: ${objective}`,
      agentType: 'viral-content',
      priority: 'medium',
      dependencies: [strategyTaskId],
      estimatedDuration: 20000,
      expectedOutput: 'Viral hooks, emotional copy, engagement-optimized content variants',
      status: 'pending',
    });

    const brandTaskId = uuid();
    contentTasks.push({
      id: brandTaskId,
      description: `Ensure brand voice consistency across all content for: ${objective}`,
      agentType: 'brand-strategist',
      priority: 'medium',
      dependencies: [strategyTaskId],
      estimatedDuration: 20000,
      expectedOutput: 'Brand voice guidelines, messaging framework, content quality review',
      status: 'pending',
    });

    tasks.push(...contentTasks);

    phases.push({
      id: phase2Id,
      name: 'Content Creation',
      description: 'Create platform-native content with viral hooks and brand consistency',
      tasks: contentTasks.map(t => t.id),
      parallel: true,
      dependsOn: [phase1Id],
    });

    roles.push({
      agentType: 'social-media',
      role: 'Social Media Content Creator',
      responsibilities: ['Platform-native content creation', 'Hashtag research', 'Post optimization'],
      capabilities: ['content-creation', 'social-management'],
      taskIds: contentTasks.filter(t => t.agentType === 'social-media').map(t => t.id),
      priority: 3,
    });

    roles.push({
      agentType: 'viral-content',
      role: 'Viral Content Specialist',
      responsibilities: ['Viral hook generation', 'Engagement optimization', 'Trend hijacking'],
      capabilities: ['viral-hooks', 'emotional-copywriting'],
      taskIds: [viralTaskId],
      priority: 3,
    });

    roles.push({
      agentType: 'brand-strategist',
      role: 'Brand Guardian',
      responsibilities: ['Brand voice enforcement', 'Messaging consistency', 'Quality review'],
      capabilities: ['brand-positioning', 'voice-and-tone'],
      taskIds: [brandTaskId],
      priority: 3,
    });

    // Phase 3: Visual Design
    const phase3Id = uuid();
    const visualTaskId = uuid();
    tasks.push({
      id: visualTaskId,
      description: `Create visual assets and graphics for social media campaign: ${objective}`,
      agentType: 'ui-designer',
      priority: 'medium',
      dependencies: [...contentTasks.map(t => t.id)],
      estimatedDuration: 30000,
      expectedOutput: 'Social media graphics, visual templates, brand-compliant designs',
      status: 'pending',
    });

    phases.push({
      id: phase3Id,
      name: 'Visual Asset Creation',
      description: 'Design visual assets and graphics for all platforms',
      tasks: [visualTaskId],
      parallel: false,
      dependsOn: [phase2Id],
    });

    roles.push({
      agentType: 'ui-designer',
      role: 'Visual Designer',
      responsibilities: ['Social media graphics', 'Visual templates', 'Brand-compliant designs'],
      capabilities: ['design-systems', 'social-graphics'],
      taskIds: [visualTaskId],
      priority: 4,
    });

    // Phase 4: Scheduling & Publish
    const phase4Id = uuid();
    const scheduleTaskId = uuid();
    tasks.push({
      id: scheduleTaskId,
      description: `Create publishing schedule and optimize posting times for: ${objective}`,
      agentType: 'automation-engineer',
      priority: 'low',
      dependencies: [visualTaskId],
      estimatedDuration: 15000,
      expectedOutput: 'Content calendar with scheduled posts, optimal times, and platform-specific strategies',
      status: 'pending',
    });

    phases.push({
      id: phase4Id,
      name: 'Scheduling & Distribution',
      description: 'Schedule and distribute content across all platforms',
      tasks: [scheduleTaskId],
      parallel: false,
      dependsOn: [phase3Id],
    });

    return {
      swarmId: config.id,
      objective: config.objective,
      roles,
      tasks,
      dependencies: [],
      estimatedTotalDuration: tasks.reduce((sum, t) => sum + t.estimatedDuration, 0),
      complexity: platforms.length > 3 ? 'high' : 'medium',
      phases,
    };
  }

  /**
   * Decompose a marketing campaign
   */
  private decomposeMarketingCampaign(config: SwarmConfig): SwarmDecomposition {
    const tasks: SwarmTask[] = [];
    const roles: SwarmAgentRole[] = [];
    const phases: SwarmPhase[] = [];

    // Phase 1: Market Research
    const p1Id = uuid();
    const researchId = uuid();
    tasks.push({
      id: researchId,
      description: `Research market, competitors, and target audience for: ${config.objective}`,
      agentType: 'researcher',
      priority: 'high',
      dependencies: [],
      estimatedDuration: 35000,
      expectedOutput: 'Market analysis, competitor landscape, audience personas',
      status: 'pending',
    });

    phases.push({
      id: p1Id, name: 'Market Research', description: 'Research market and competitors',
      tasks: [researchId], parallel: false, dependsOn: [],
    });

    // Phase 2: Strategy & Planning
    const p2Id = uuid();
    const strategyId = uuid();
    tasks.push({
      id: strategyId,
      description: `Develop comprehensive marketing strategy for: ${config.objective}`,
      agentType: 'marketing',
      priority: 'high',
      dependencies: [researchId],
      estimatedDuration: 35000,
      expectedOutput: 'Marketing strategy, channel mix, budget allocation, KPIs',
      status: 'pending',
    });

    const seoId = uuid();
    tasks.push({
      id: seoId,
      description: `Create SEO strategy and keyword roadmap for: ${config.objective}`,
      agentType: 'seo-specialist',
      priority: 'high',
      dependencies: [researchId],
      estimatedDuration: 25000,
      expectedOutput: 'Keyword research, SEO audit, content optimization strategy',
      status: 'pending',
    });

    phases.push({
      id: p2Id, name: 'Strategy & Planning', description: 'Develop marketing and SEO strategies',
      tasks: [strategyId, seoId], parallel: true, dependsOn: [p1Id],
    });

    // Phase 3: Content Creation
    const p3Id = uuid();
    const contentId = uuid();
    tasks.push({
      id: contentId,
      description: `Create marketing content across all channels for: ${config.objective}`,
      agentType: 'content-creator',
      priority: 'high',
      dependencies: [strategyId, seoId],
      estimatedDuration: 40000,
      expectedOutput: 'Blog posts, email copy, social content, ad copy, landing page content',
      status: 'pending',
    });

    const brandId = uuid();
    tasks.push({
      id: brandId,
      description: `Develop brand messaging and positioning for campaign: ${config.objective}`,
      agentType: 'brand-strategist',
      priority: 'medium',
      dependencies: [strategyId],
      estimatedDuration: 25000,
      expectedOutput: 'Brand messaging framework, positioning statement, brand guidelines',
      status: 'pending',
    });

    phases.push({
      id: p3Id, name: 'Content & Brand Creation', description: 'Create content and brand assets',
      tasks: [contentId, brandId], parallel: true, dependsOn: [p2Id],
    });

    // Phase 4: Design
    const p4Id = uuid();
    const designId = uuid();
    tasks.push({
      id: designId,
      description: `Design marketing visuals and campaign assets for: ${config.objective}`,
      agentType: 'ui-designer',
      priority: 'medium',
      dependencies: [contentId, brandId],
      estimatedDuration: 35000,
      expectedOutput: 'Campaign visuals, ad creatives, social graphics, landing page designs',
      status: 'pending',
    });

    phases.push({
      id: p4Id, name: 'Visual Design', description: 'Design campaign visual assets',
      tasks: [designId], parallel: false, dependsOn: [p3Id],
    });

    // Phase 5: Execution
    const p5Id = uuid();
    const outreachId = uuid();
    tasks.push({
      id: outreachId,
      description: `Execute cold outreach and lead generation for: ${config.objective}`,
      agentType: 'cold-outreach',
      priority: 'medium',
      dependencies: [designId],
      estimatedDuration: 30000,
      expectedOutput: 'Outreach sequences, prospect list, cold email templates',
      status: 'pending',
    });

    const pipelineId = uuid();
    tasks.push({
      id: pipelineId,
      description: `Configure and execute marketing automation pipeline for: ${config.objective}`,
      agentType: 'automation-engineer',
      priority: 'medium',
      dependencies: [designId],
      estimatedDuration: 20000,
      expectedOutput: 'Automation workflows, trigger-based campaigns, tracking setup',
      status: 'pending',
    });

    const salesId = uuid();
    tasks.push({
      id: salesId,
      description: `Prepare sales enablement materials and closing strategy for: ${config.objective}`,
      agentType: 'sales-closing',
      priority: 'medium',
      dependencies: [outreachId],
      estimatedDuration: 25000,
      expectedOutput: 'Sales scripts, objection handling, proposal templates',
      status: 'pending',
    });

    phases.push({
      id: p5Id, name: 'Execution & Outreach', description: 'Execute campaigns and outreach',
      tasks: [outreachId, pipelineId], parallel: true, dependsOn: [p4Id],
    });

    // Add final sales phase
    const p6Id = uuid();
    phases.push({
      id: p6Id, name: 'Sales & Conversion', description: 'Convert leads with sales enablement',
      tasks: [salesId], parallel: false, dependsOn: [p5Id],
    });

    roles.push(
      { agentType: 'researcher', role: 'Market Researcher', responsibilities: ['Market research', 'Competitor analysis', 'Audience personas'], capabilities: ['research', 'analysis'], taskIds: [researchId], priority: 1 },
      { agentType: 'marketing', role: 'Marketing Strategist', responsibilities: ['Strategy development', 'Campaign planning', 'Budget allocation'], capabilities: ['campaign-management', 'content-strategy'], taskIds: [strategyId], priority: 2 },
      { agentType: 'seo-specialist', role: 'SEO Specialist', responsibilities: ['Keyword research', 'SEO strategy', 'Content optimization'], capabilities: ['keyword-research', 'technical-seo'], taskIds: [seoId], priority: 2 },
      { agentType: 'content-creator', role: 'Content Creator', responsibilities: ['Content creation', 'Multi-format content', 'SEO-optimized writing'], capabilities: ['blog-writing', 'copywriting', 'seo-content'], taskIds: [contentId], priority: 3 },
      { agentType: 'brand-strategist', role: 'Brand Strategist', responsibilities: ['Brand messaging', 'Positioning', 'Voice guidelines'], capabilities: ['brand-positioning', 'voice-and-tone'], taskIds: [brandId], priority: 3 },
      { agentType: 'ui-designer', role: 'Visual Designer', responsibilities: ['Campaign visuals', 'Ad creatives', 'Landing pages'], capabilities: ['design-systems', 'landing-page-design'], taskIds: [designId], priority: 4 },
      { agentType: 'cold-outreach', role: 'Outreach Specialist', responsibilities: ['Cold outreach', 'Lead generation', 'Prospecting'], capabilities: ['cold-email', 'lead-generation'], taskIds: [outreachId], priority: 5 },
      { agentType: 'automation-engineer', role: 'Automation Engineer', responsibilities: ['Marketing automation', 'Workflow creation', 'Tracking setup'], capabilities: ['automation', 'workflow-design'], taskIds: [pipelineId], priority: 5 },
      { agentType: 'sales-closing', role: 'Sales Closer', responsibilities: ['Sales scripts', 'Objection handling', 'Proposals'], capabilities: ['sales-closing', 'proposal-generation'], taskIds: [salesId], priority: 6 }
    );

    return {
      swarmId: config.id,
      objective: config.objective,
      roles,
      tasks,
      dependencies: [],
      estimatedTotalDuration: tasks.reduce((sum, t) => sum + t.estimatedDuration, 0),
      complexity: 'high',
      phases,
    };
  }

  /**
   * Decompose a design project
   */
  private decomposeDesignProject(config: SwarmConfig): SwarmDecomposition {
    const tasks: SwarmTask[] = [];
    const roles: SwarmAgentRole[] = [];
    const phases: SwarmPhase[] = [];

    // Phase 1: Brand & Research
    const p1Id = uuid();
    const brandId = uuid();
    tasks.push({
      id: brandId,
      description: `Develop brand identity and design system for: ${config.objective}`,
      agentType: 'brand-strategist',
      priority: 'high', dependencies: [],
      estimatedDuration: 30000,
      expectedOutput: 'Brand identity, color palette, typography, design tokens',
      status: 'pending',
    });
    phases.push({
      id: p1Id, name: 'Brand & Research', description: 'Develop brand identity and design system',
      tasks: [brandId], parallel: false, dependsOn: [],
    });

    // Phase 2: UI Design
    const p2Id = uuid();
    const designId = uuid();
    tasks.push({
      id: designId,
      description: `Create comprehensive UI/UX designs for: ${config.objective}`,
      agentType: 'ui-designer',
      priority: 'high', dependencies: [brandId],
      estimatedDuration: 40000,
      expectedOutput: 'UI mockups, design system, component library, responsive layouts',
      status: 'pending',
    });
    phases.push({
      id: p2Id, name: 'UI/UX Design', description: 'Create comprehensive UI/UX designs',
      tasks: [designId], parallel: false, dependsOn: [p1Id],
    });

    // Phase 3: 3D & Visual
    const p3Id = uuid();
    const threeDId = uuid();
    tasks.push({
      id: threeDId,
      description: `Create 3D assets and visual enhancements for: ${config.objective}`,
      agentType: 'three-d-designer',
      priority: 'medium', dependencies: [designId],
      estimatedDuration: 35000,
      expectedOutput: '3D models, visual effects, interactive elements',
      status: 'pending',
    });
    const thumbnailId = uuid();
    tasks.push({
      id: thumbnailId,
      description: `Create thumbnail and preview assets for: ${config.objective}`,
      agentType: 'thumbnail-designer',
      priority: 'medium', dependencies: [designId],
      estimatedDuration: 15000,
      expectedOutput: 'Thumbnails, preview images, social share graphics',
      status: 'pending',
    });
    phases.push({
      id: p3Id, name: '3D & Visual Assets', description: 'Create 3D and visual assets',
      tasks: [threeDId, thumbnailId], parallel: true, dependsOn: [p2Id],
    });

    // Phase 4: Build
    const p4Id = uuid();
    const builderId = uuid();
    tasks.push({
      id: builderId,
      description: `Build production-ready implementation from designs for: ${config.objective}`,
      agentType: 'website-builder',
      priority: 'high', dependencies: [designId],
      estimatedDuration: 45000,
      expectedOutput: 'Production HTML/CSS/JS implementation, responsive, accessible',
      status: 'pending',
    });
    phases.push({
      id: p4Id, name: 'Implementation', description: 'Build production-ready implementation',
      tasks: [builderId], parallel: false, dependsOn: [p2Id],
    });

    roles.push(
      { agentType: 'brand-strategist', role: 'Brand Designer', responsibilities: ['Brand identity', 'Design system', 'Visual guidelines'], capabilities: ['brand-positioning', 'visual-identity'], taskIds: [brandId], priority: 1 },
      { agentType: 'ui-designer', role: 'UI/UX Designer', responsibilities: ['UI mockups', 'Component library', 'Responsive layouts'], capabilities: ['design-systems', 'landing-page-design', 'dashboard-ui'], taskIds: [designId], priority: 2 },
      { agentType: 'three-d-designer', role: '3D Designer', responsibilities: ['3D models', 'Visual effects', 'Interactive elements'], capabilities: ['three-d-design', 'visual-effects'], taskIds: [threeDId], priority: 3 },
      { agentType: 'thumbnail-designer', role: 'Thumbnail Designer', responsibilities: ['Thumbnails', 'Preview images', 'Social graphics'], capabilities: ['thumbnail-design', 'social-graphics'], taskIds: [thumbnailId], priority: 3 },
      { agentType: 'website-builder', role: 'Website Builder', responsibilities: ['Production implementation', 'Responsive code', 'Accessibility'], capabilities: ['website-building', 'frontend-development'], taskIds: [builderId], priority: 4 }
    );

    return {
      swarmId: config.id,
      objective: config.objective,
      roles, tasks, dependencies: [],
      estimatedTotalDuration: tasks.reduce((sum, t) => sum + t.estimatedDuration, 0),
      complexity: 'high',
      phases,
    };
  }

  /**
   * Decompose a web development project
   */
  private decomposeWebProject(config: SwarmConfig): SwarmDecomposition {
    const tasks: SwarmTask[] = [];
    const roles: SwarmAgentRole[] = [];
    const phases: SwarmPhase[] = [];

    const p1Id = uuid();
    const plannerId = uuid();
    tasks.push({
      id: plannerId, description: `Plan architecture and tech stack for: ${config.objective}`,
      agentType: 'planner', priority: 'high', dependencies: [],
      estimatedDuration: 30000, expectedOutput: 'Architecture plan, tech stack, project structure',
      status: 'pending',
    });
    phases.push({ id: p1Id, name: 'Planning', description: 'Plan architecture and tech stack', tasks: [plannerId], parallel: false, dependsOn: [] });

    const p2Id = uuid();
    const designId = uuid();
    tasks.push({
      id: designId, description: `Design UI/UX for: ${config.objective}`,
      agentType: 'ui-designer', priority: 'high', dependencies: [plannerId],
      estimatedDuration: 35000, expectedOutput: 'UI mockups, design system, component library',
      status: 'pending',
    });
    phases.push({ id: p2Id, name: 'Design', description: 'Design UI/UX', tasks: [designId], parallel: false, dependsOn: [p1Id] });

    const p3Id = uuid();
    const coderId = uuid();
    tasks.push({
      id: coderId, description: `Implement core functionality for: ${config.objective}`,
      agentType: 'coder', priority: 'high', dependencies: [designId],
      estimatedDuration: 60000, expectedOutput: 'Working implementation with tests',
      status: 'pending',
    });
    const criticId = uuid();
    tasks.push({
      id: criticId, description: `Review implementation quality for: ${config.objective}`,
      agentType: 'critic', priority: 'high', dependencies: [coderId],
      estimatedDuration: 20000, expectedOutput: 'Code review, quality assessment, improvement suggestions',
      status: 'pending',
    });
    phases.push({ id: p3Id, name: 'Development', description: 'Implement and review code', tasks: [coderId, criticId], parallel: false, dependsOn: [p2Id] });

    const p4Id = uuid();
    const devopsId = uuid();
    tasks.push({
      id: devopsId, description: `Deploy and configure infrastructure for: ${config.objective}`,
      agentType: 'devops', priority: 'high', dependencies: [criticId],
      estimatedDuration: 25000, expectedOutput: 'Deployed application with monitoring',
      status: 'pending',
    });
    phases.push({ id: p4Id, name: 'Deployment', description: 'Deploy and configure', tasks: [devopsId], parallel: false, dependsOn: [p3Id] });

    roles.push(
      { agentType: 'planner', role: 'Architect', responsibilities: ['Architecture', 'Tech stack', 'Project plan'], capabilities: ['planning', 'architecture'], taskIds: [plannerId], priority: 1 },
      { agentType: 'ui-designer', role: 'UI/UX Designer', responsibilities: ['UI design', 'Design system', 'Prototypes'], capabilities: ['design-systems', 'landing-page-design', 'dashboard-ui'], taskIds: [designId], priority: 2 },
      { agentType: 'coder', role: 'Developer', responsibilities: ['Implementation', 'Testing', 'Code quality'], capabilities: ['coding', 'testing'], taskIds: [coderId], priority: 3 },
      { agentType: 'critic', role: 'Code Reviewer', responsibilities: ['Code review', 'Quality assurance', 'Best practices'], capabilities: ['code-review', 'quality-assurance'], taskIds: [criticId], priority: 4 },
      { agentType: 'devops', role: 'DevOps', responsibilities: ['Deployment', 'Infrastructure', 'Monitoring'], capabilities: ['devops', 'deployment'], taskIds: [devopsId], priority: 5 }
    );

    return {
      swarmId: config.id, objective: config.objective, roles, tasks, dependencies: [],
      estimatedTotalDuration: tasks.reduce((sum, t) => sum + t.estimatedDuration, 0),
      complexity: 'high', phases,
    };
  }

  /**
   * Decompose a research project
   */
  private decomposeResearchProject(config: SwarmConfig): SwarmDecomposition {
    const tasks: SwarmTask[] = [];
    const roles: SwarmAgentRole[] = [];
    const phases: SwarmPhase[] = [];

    const p1Id = uuid();
    const r1Id = uuid();
    tasks.push({
      id: r1Id, description: `Conduct initial broad research on: ${config.objective}`,
      agentType: 'researcher', priority: 'high', dependencies: [],
      estimatedDuration: 30000, expectedOutput: 'Broad research findings with sources',
      status: 'pending',
    });
    const r2Id = uuid();
    tasks.push({
      id: r2Id, description: `Analyze research data and extract patterns from: ${config.objective}`,
      agentType: 'analyst', priority: 'high', dependencies: [r1Id],
      estimatedDuration: 30000, expectedOutput: 'Data analysis, patterns, key insights',
      status: 'pending',
    });
    phases.push({ id: p1Id, name: 'Research & Analysis', description: 'Research and analyze data',
      tasks: [r1Id, r2Id], parallel: false, dependsOn: [] });

    const p2Id = uuid();
    const seoId = uuid();
    tasks.push({
      id: seoId, description: `Research SEO opportunities related to: ${config.objective}`,
      agentType: 'seo-specialist', priority: 'medium', dependencies: [r2Id],
      estimatedDuration: 25000, expectedOutput: 'SEO keywords, opportunities, competitor gaps',
      status: 'pending',
    });
    const contentId = uuid();
    tasks.push({
      id: contentId, description: `Create comprehensive research report for: ${config.objective}`,
      agentType: 'content-creator', priority: 'high', dependencies: [r2Id],
      estimatedDuration: 35000, expectedOutput: 'Research report, executive summary, actionable insights',
      status: 'pending',
    });
    phases.push({ id: p2Id, name: 'Reporting', description: 'Create SEO strategy and research report',
      tasks: [seoId, contentId], parallel: true, dependsOn: [p1Id] });

    const p3Id = uuid();
    const criticId = uuid();
    tasks.push({
      id: criticId, description: `Review and validate research findings for: ${config.objective}`,
      agentType: 'critic', priority: 'medium', dependencies: [contentId, seoId],
      estimatedDuration: 15000, expectedOutput: 'Quality review, accuracy check, improvement suggestions',
      status: 'pending',
    });
    phases.push({ id: p3Id, name: 'Review', description: 'Review and validate findings',
      tasks: [criticId], parallel: false, dependsOn: [p2Id] });

    roles.push(
      { agentType: 'researcher', role: 'Lead Researcher', responsibilities: ['Broad research', 'Source gathering', 'Data collection'], capabilities: ['research', 'data-gathering'], taskIds: [r1Id], priority: 1 },
      { agentType: 'analyst', role: 'Data Analyst', responsibilities: ['Data analysis', 'Pattern extraction', 'Insight generation'], capabilities: ['analysis', 'data-mining'], taskIds: [r2Id], priority: 2 },
      { agentType: 'seo-specialist', role: 'SEO Researcher', responsibilities: ['SEO research', 'Keyword analysis', 'Competitor analysis'], capabilities: ['keyword-research', 'competitor-analysis'], taskIds: [seoId], priority: 3 },
      { agentType: 'content-creator', role: 'Report Writer', responsibilities: ['Report creation', 'Executive summary', 'Actionable insights'], capabilities: ['blog-writing', 'copywriting'], taskIds: [contentId], priority: 3 },
      { agentType: 'critic', role: 'Quality Reviewer', responsibilities: ['Review', 'Validation', 'Accuracy check'], capabilities: ['quality-assurance', 'review'], taskIds: [criticId], priority: 4 }
    );

    return {
      swarmId: config.id, objective: config.objective, roles, tasks, dependencies: [],
      estimatedTotalDuration: tasks.reduce((sum, t) => sum + t.estimatedDuration, 0),
      complexity: 'medium', phases,
    };
  }

  /**
   * Decompose an agency operation
   */
  private decomposeAgencyOperation(config: SwarmConfig): SwarmDecomposition {
    const tasks: SwarmTask[] = [];
    const roles: SwarmAgentRole[] = [];
    const phases: SwarmPhase[] = [];

    const p1Id = uuid();
    const marketingId = uuid();
    tasks.push({
      id: marketingId, description: `Plan agency operation strategy for: ${config.objective}`,
      agentType: 'marketing', priority: 'high', dependencies: [],
      estimatedDuration: 30000, expectedOutput: 'Agency operation strategy, resource allocation, timeline',
      status: 'pending',
    });
    phases.push({ id: p1Id, name: 'Planning', description: 'Plan agency operation', tasks: [marketingId], parallel: false, dependsOn: [] });

    const p2Id = uuid();
    const proposalId = uuid();
    tasks.push({
      id: proposalId, description: `Generate proposals and estimates for: ${config.objective}`,
      agentType: 'proposal-generator', priority: 'high', dependencies: [marketingId],
      estimatedDuration: 30000, expectedOutput: 'Client proposals, estimates, SOW documents',
      status: 'pending',
    });
    phases.push({ id: p2Id, name: 'Proposal & Sales', description: 'Generate proposals and sales materials',
      tasks: [proposalId], parallel: false, dependsOn: [p1Id] });

    const p3Id = uuid();
    const successId = uuid();
    tasks.push({
      id: successId, description: `Plan client success and delivery strategy for: ${config.objective}`,
      agentType: 'client-success', priority: 'high', dependencies: [proposalId],
      estimatedDuration: 25000, expectedOutput: 'Client delivery plan, milestones, success metrics',
      status: 'pending',
    });
    phases.push({ id: p3Id, name: 'Client Success', description: 'Plan client delivery strategy',
      tasks: [successId], parallel: false, dependsOn: [p2Id] });

    const p4Id = uuid();
    const socialId = uuid();
    tasks.push({
      id: socialId, description: `Create social media content plan for: ${config.objective}`,
      agentType: 'social-media', priority: 'medium', dependencies: [successId],
      estimatedDuration: 25000, expectedOutput: 'Social media content plan, posting schedule, content templates',
      status: 'pending',
    });
    phases.push({ id: p4Id, name: 'Social & Content', description: 'Create social and content plan',
      tasks: [socialId], parallel: false, dependsOn: [p3Id] });

    roles.push(
      { agentType: 'marketing', role: 'Agency Strategist', responsibilities: ['Strategy', 'Planning', 'Resource allocation'], capabilities: ['campaign-management', 'content-strategy'], taskIds: [marketingId], priority: 1 },
      { agentType: 'proposal-generator', role: 'Proposal Writer', responsibilities: ['Proposals', 'Estimates', 'SOW'], capabilities: ['proposal-writing', 'estimation'], taskIds: [proposalId], priority: 2 },
      { agentType: 'client-success', role: 'Client Success Manager', responsibilities: ['Delivery plan', 'Milestones', 'Success metrics'], capabilities: ['client-management', 'project-planning'], taskIds: [successId], priority: 3 },
      { agentType: 'social-media', role: 'Social Media Manager', responsibilities: ['Content plan', 'Scheduling', 'Platform strategy'], capabilities: ['social-management', 'content-creation'], taskIds: [socialId], priority: 4 }
    );

    return {
      swarmId: config.id, objective: config.objective, roles, tasks, dependencies: [],
      estimatedTotalDuration: tasks.reduce((sum, t) => sum + t.estimatedDuration, 0),
      complexity: 'medium', phases,
    };
  }

  /**
   * General purpose decomposition
   */
  private decomposeGeneral(config: SwarmConfig): SwarmDecomposition {
    const tasks: SwarmTask[] = [];
    const roles: SwarmAgentRole[] = [];
    const phases: SwarmPhase[] = [];

    const p1Id = uuid();
    const plannerId = uuid();
    tasks.push({
      id: plannerId, description: `Create comprehensive execution plan for: ${config.objective}`,
      agentType: 'planner', priority: 'high', dependencies: [],
      estimatedDuration: 25000, expectedOutput: 'Execution plan with steps, timeline, and agent assignments',
      status: 'pending',
    });
    phases.push({ id: p1Id, name: 'Planning', description: 'Create execution plan', tasks: [plannerId], parallel: false, dependsOn: [] });

    const p2Id = uuid();
    const executorId = uuid();
    tasks.push({
      id: executorId, description: `Execute the core work for: ${config.objective}`,
      agentType: 'executor', priority: 'high', dependencies: [plannerId],
      estimatedDuration: 40000, expectedOutput: 'Completed execution with deliverables',
      status: 'pending',
    });
    phases.push({ id: p2Id, name: 'Execution', description: 'Execute core work', tasks: [executorId], parallel: false, dependsOn: [p1Id] });

    const p3Id = uuid();
    const criticId = uuid();
    tasks.push({
      id: criticId, description: `Review and validate results for: ${config.objective}`,
      agentType: 'critic', priority: 'medium', dependencies: [executorId],
      estimatedDuration: 15000, expectedOutput: 'Review report, quality assessment, improvement suggestions',
      status: 'pending',
    });
    phases.push({ id: p3Id, name: 'Review', description: 'Review and validate', tasks: [criticId], parallel: false, dependsOn: [p2Id] });

    roles.push(
      { agentType: 'planner', role: 'Planner', responsibilities: ['Planning', 'Organization', 'Timeline'], capabilities: ['planning', 'organization'], taskIds: [plannerId], priority: 1 },
      { agentType: 'executor', role: 'Executor', responsibilities: ['Execution', 'Implementation', 'Delivery'], capabilities: ['execution', 'implementation'], taskIds: [executorId], priority: 2 },
      { agentType: 'critic', role: 'Reviewer', responsibilities: ['Review', 'Quality check', 'Validation'], capabilities: ['review', 'quality-assurance'], taskIds: [criticId], priority: 3 }
    );

    return {
      swarmId: config.id, objective: config.objective, roles, tasks, dependencies: [],
      estimatedTotalDuration: tasks.reduce((sum, t) => sum + t.estimatedDuration, 0),
      complexity: 'medium', phases,
    };
  }

  /**
   * Extract platforms from objective text
   */
  private extractPlatforms(objective: string): string[] {
    const lower = objective.toLowerCase();
    const platforms: string[] = [];
    const platformMap: Record<string, string> = {
      twitter: 'Twitter/X', 'x ': 'Twitter/X', linkedin: 'LinkedIn', instagram: 'Instagram',
      facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', blog: 'Blog',
      newsletter: 'Newsletter',
    };
    for (const [key, value] of Object.entries(platformMap)) {
      if (lower.includes(key)) platforms.push(value);
    }
    return platforms.length > 0 ? platforms : ['Twitter/X', 'LinkedIn', 'Instagram'];
  }
}
