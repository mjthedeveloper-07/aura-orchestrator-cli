// ═══════════════════════════════════════════════════════════════════════════
// AURA — Autonomous Reasoning Engine
// Chain-of-thought reasoning, recursive planning, reflection, self-critique
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { Goal, GoalDecomposition, TaskSpec, GoalPriority, MemoryQuery, AIRequest } from '../types.js';
import { AIRouter } from '../ai/router.js';
import { MemoryStore } from '../memory/store.js';

export class ReasoningEngine {
  private ai: AIRouter;
  private memory: MemoryStore;

  constructor(ai: AIRouter, memory: MemoryStore) {
    this.ai = ai;
    this.memory = memory;
  }

  async decomposeGoal(goal: Goal): Promise<GoalDecomposition> {
    // Phase 1: Retrieve relevant context from memory
    const context = await this.retrieveContext(goal);

    // Phase 2: Chain-of-thought analysis
    const analysis = await this.chainOfThought(goal, context);

    // Phase 3: Generate task breakdown
    const tasks = this.generateTasks(goal, analysis);

    // Phase 4: Identify dependencies
    const dependencies = this.resolveDependencies(tasks);

    // Phase 5: Estimate complexity and suggest agents
    const complexity = this.estimateComplexity(tasks);
    const suggestedAgents = this.suggestAgents(tasks);

    return {
      originalGoal: goal.description,
      subTasks: tasks,
      reasoning: analysis,
      dependencies,
      estimatedComplexity: complexity,
      suggestedAgents,
    };
  }

  private async retrieveContext(goal: Goal): Promise<string> {
    const query: MemoryQuery = {
      query: goal.description,
      limit: 5,
      minImportance: 3,
    };
    const results = await this.memory.search(query);
    if (results.entries.length === 0) return 'No relevant context found.';
    return results.entries.map((e) => JSON.stringify(e.content)).join('\n');
  }

  private async chainOfThought(goal: Goal, context: string): Promise<string> {
    const prompt = `## Autonomous Task Decomposition

### Goal
${goal.description}

### Constraints
${goal.constraints?.join('\n') || 'None'}

### Context from Memory
${context}

### Instructions
Analyze this goal step by step and create a detailed execution plan.
Think about:
1. What needs to be accomplished
2. What sub-tasks are required
3. What order they should execute in
4. What specialized agents are needed
5. Potential risks and mitigations

### Analysis Output Format
Provide a structured analysis with numbered steps and reasoning for each.`;

    const request: AIRequest = {
      messages: [{ role: 'user', content: prompt }],
      config: {
        provider: 'anthropic',
        model: 'claude-3-opus',
        temperature: 0.3,
        maxTokens: 2000,
      },
    };

    const response = await this.ai.complete(request);
    return response.content;
  }

  private generateTasks(goal: Goal, analysis: string): TaskSpec[] {
    const tasks: TaskSpec[] = [];
    const lines = analysis.split('\n');

    // Extract actionable items from the analysis
    for (const line of lines) {
      const match = line.match(/(?:\d+\.\s*|\-\s*|\*\s*)(.+)/);
      if (match) {
        const item = match[1].toLowerCase();
        let agentType = 'executor';
        let priority: GoalPriority = 'medium';

        if (item.includes('research') || item.includes('search') || item.includes('investigate')) {
          agentType = 'researcher';
        } else if (item.includes('code') || item.includes('implement') || item.includes('build') || item.includes('develop')) {
          agentType = 'coder';
        } else if (item.includes('analyze') || item.includes('review') || item.includes('audit')) {
          agentType = 'analyst';
        } else if (item.includes('deploy') || item.includes('release') || item.includes('publish')) {
          agentType = 'devops';
        } else if (item.includes('test') || item.includes('qa') || item.includes('validate')) {
          agentType = 'qa';
        } else if (item.includes('design') || item.includes('ui') || item.includes('ux')) {
          agentType = 'design';
        } else if (item.includes('plan') || item.includes('strategy') || item.includes('outline')) {
          agentType = 'planner';
        }

        if (item.includes('critical') || item.includes('urgent')) priority = 'critical';
        else if (item.includes('important') || item.includes('high')) priority = 'high';

        tasks.push({
          id: uuid(),
          description: match[1].trim(),
          agentType,
          priority,
          estimatedDuration: this.estimateDuration(item),
          dependencies: [],
          expectedOutput: `Completed: ${match[1].trim()}`,
        });
      }
    }

    // If no tasks were extracted, create a default task
    if (tasks.length === 0) {
      tasks.push({
        id: uuid(),
        description: goal.description,
        agentType: 'executor',
        priority: 'medium',
        estimatedDuration: 300000,
        dependencies: [],
        expectedOutput: 'Goal completed',
      });
    }

    return tasks;
  }

  private resolveDependencies(tasks: TaskSpec[]): string[][] {
    const dependencies: string[][] = [];

    for (let i = 0; i < tasks.length; i++) {
      const deps: string[] = [];
      const currentDesc = tasks[i].description.toLowerCase();

      for (let j = 0; j < i; j++) {
        const prevDesc = tasks[j].description.toLowerCase();

        // Heuristic: if previous task is research and current is implementation
        if (prevDesc.includes('research') && (currentDesc.includes('implement') || currentDesc.includes('build'))) {
          deps.push(tasks[j].id);
        }
        // If previous task is analysis and current needs it
        if (prevDesc.includes('analyze') && !currentDesc.includes('analyze')) {
          deps.push(tasks[j].id);
        }
        // If previous task is design and current is implementation
        if (prevDesc.includes('design') && (currentDesc.includes('implement') || currentDesc.includes('code'))) {
          deps.push(tasks[j].id);
        }
      }

      dependencies.push(deps);
    }

    return dependencies;
  }

  private estimateComplexity(tasks: TaskSpec[]): number {
    if (tasks.length === 0) return 0;

    let score = 0;
    for (const task of tasks) {
      score += task.estimatedDuration;
    }

    return Math.min(Math.round(score / 60000), 100); // Return complexity 0-100
  }

  private suggestAgents(tasks: TaskSpec[]): string[] {
    const agents = new Set<string>();
    for (const task of tasks) {
      agents.add(task.agentType);
    }
    return Array.from(agents);
  }

  private estimateDuration(description: string): number {
    if (description.includes('research') || description.includes('investigate')) return 120000; // 2 min
    if (description.includes('test') || description.includes('qa')) return 60000; // 1 min
    if (description.includes('code') || description.includes('implement')) return 300000; // 5 min
    if (description.includes('deploy') || description.includes('release')) return 180000; // 3 min
    if (description.includes('analyze') || description.includes('review')) return 90000; // 1.5 min
    if (description.includes('design')) return 240000; // 4 min
    return 120000; // 2 min default
  }

  // ─── Reflection & Self-Critique ────────────────────────────────────

  async reflect(output: string, originalTask: string): Promise<{ score: number; feedback: string; suggestions: string[] }> {
    const prompt = `## Self-Critique Analysis

### Original Task
${originalTask}

### Output Produced
${output}

### Instructions
Critically evaluate the output above. Rate it 0-100 based on:
1. Completeness (does it fully address the task?)
2. Quality (is it well-structured and actionable?)
3. Correctness (are there any errors or issues?)

Provide a score, specific feedback, and actionable suggestions for improvement.`;

    const request: AIRequest = {
      messages: [{ role: 'user', content: prompt }],
      config: {
        provider: 'anthropic',
        model: 'claude-3-opus',
        temperature: 0.3,
        maxTokens: 1000,
      },
    };

    const response = await this.ai.complete(request);

    // Parse score from response
    const scoreMatch = response.content.match(/Score[:\s]*(\d+)/i);
    const score = scoreMatch ? Math.min(parseInt(scoreMatch[1]), 100) : 70;

    return {
      score,
      feedback: response.content,
      suggestions: this.extractSuggestions(response.content),
    };
  }

  private extractSuggestions(text: string): string[] {
    const suggestions: string[] = [];
    const lines = text.split('\n');
    for (const line of lines) {
      if (line.match(/^\d+\.\s+/) || line.match(/^[-*]\s+/)) {
        suggestions.push(line.replace(/^[\d.\-*\s]+/, '').trim());
      }
    }
    return suggestions;
  }

  // ─── Adaptive Optimization ─────────────────────────────────────────

  async optimizePlan(previousResults: { task: string; duration: number; success: boolean }[]): Promise<string[]> {
    const suggestions: string[] = [];

    if (previousResults.length < 2) return suggestions;

    // Analyze patterns from previous executions
    const avgDuration = previousResults.reduce((sum, r) => sum + r.duration, 0) / previousResults.length;
    const failedTasks = previousResults.filter((r) => !r.success);

    if (failedTasks.length > 0) {
      suggestions.push(`Retry failed tasks with modified approach (${failedTasks.length} failed)`);
    }

    // Suggest parallelization for similar tasks
    const taskTypes = new Map<string, number>();
    for (const result of previousResults) {
      const type = result.task.split(' ')[0];
      taskTypes.set(type, (taskTypes.get(type) || 0) + 1);
    }

    for (const [type, count] of taskTypes) {
      if (count > 3) {
        suggestions.push(`Consider batching multiple '${type}' tasks for parallel execution`);
      }
    }

    return suggestions;
  }
}
