import { BaseAgent } from '../agent';
import { AgentConfig, AgentContext, AgentResult } from '../../types';
import { SwarmOrchestrator } from '../../swarm/swarm-orchestrator';
import { SwarmConfig, SwarmRole, SubTask, SwarmResult } from '../../swarm/types';

export interface SwarmLeaderConfig extends AgentConfig {
  maxConcurrentTasks?: number;
  defaultModel?: string;
  swarmConfig?: Partial<SwarmConfig>;
}

export class SwarmLeaderAgent extends BaseAgent {
  private orchestrator: SwarmOrchestrator;
  private maxConcurrentTasks: number;

  constructor(config: SwarmLeaderConfig) {
    super(config);
    this.maxConcurrentTasks = config.maxConcurrentTasks ?? 5;
    this.orchestrator = new SwarmOrchestrator({
      maxConcurrent: this.maxConcurrentTasks,
      defaultModel: config.defaultModel ?? 'deepseek/deepseek-v4-flash',
      ...config.swarmConfig,
    });
  }

  async execute(context: AgentContext): Promise<AgentResult> {
    const goal = context.prompt || context.goal || '';

    this.emit('status', '🔍 Analyzing goal and decomposing into sub-tasks...');

    // Decompose the goal into sub-tasks
    const subTasks = await this.orchestrator.decomposeTask(goal, {
      availableRoles: this.getAvailableRolesForGoal(goal),
      context: {
        conversationHistory: context.history,
        userPreferences: context.preferences,
      },
    });

    this.emit('status', `📋 Decomposed into ${subTasks.length} sub-tasks across ${new Set(subTasks.map(t => t.assignedRole)).size} roles`);

    // Execute the swarm
    const swarmResult = await this.orchestrator.executeSwarm(subTasks);

    this.emit('status', '🔄 Aggregating results from all sub-agents...');

    // Compose the final output
    const finalOutput = this.composeFinalOutput(swarmResult, goal);

    return {
      success: swarmResult.success,
      output: finalOutput,
      metadata: {
        swarmResult,
        subTaskCount: subTasks.length,
        successfulTasks: swarmResult.results.filter(r => r.success).length,
        failedTasks: swarmResult.results.filter(r => !r.success).length,
        executionTime: swarmResult.executionTime,
      },
      error: swarmResult.error,
    };
  }

  private getAvailableRolesForGoal(goal: string): SwarmRole[] {
    const lower = goal.toLowerCase();
    const roles: SwarmRole[] = [];

    if (lower.includes('social') || lower.includes('twitter') || lower.includes('linkedin') || lower.includes('instagram') || lower.includes('post') || lower.includes('content')) {
      roles.push('social-media-manager', 'content-creator', 'viral-content-strategist');
    }
    if (lower.includes('market') || lower.includes('campaign') || lower.includes('email') || lower.includes('ad') || lower.includes('seo') || lower.includes('brand')) {
      roles.push('marketing-strategist', 'seo-specialist', 'brand-strategist');
    }
    if (lower.includes('design') || lower.includes('ui') || lower.includes('interface') || lower.includes('layout') || lower.includes('visual') || lower.includes('website') || lower.includes('landing')) {
      roles.push('ui-designer', 'website-builder');
    }

    // Always include the automation engineer for technical orchestration
    roles.push('automation-engineer');

    return roles;
  }

  private composeFinalOutput(swarmResult: SwarmResult, goal: string): string {
    let output = `# Swarm Execution Results\n\n`;
    output += `**Goal:** ${goal}\n`;
    output += `**Status:** ${swarmResult.success ? '✅ Success' : '❌ Partial Failure'}\n`;
    output += `**Execution Time:** ${swarmResult.executionTime}ms\n\n`;

    if (swarmResult.summary) {
      output += `## Summary\n${swarmResult.summary}\n\n`;
    }

    output += `## Individual Results\n\n`;
    for (const result of swarmResult.results) {
      output += `### ${result.role}: ${result.taskDescription}\n`;
      output += `**Status:** ${result.success ? '✅' : '❌'}\n`;
      if (result.output) {
        output += `${result.output}\n\n`;
      }
      if (result.error) {
        output += `**Error:** ${result.error}\n\n`;
      }
    }

    return output;
  }

  getCapabilities(): string[] {
    return [
      'swarm-orchestration',
      'task-decomposition',
      'multi-agent-parallel-execution',
      'result-aggregation',
      'role-assignment',
      'fault-tolerant-execution',
    ];
  }
}
