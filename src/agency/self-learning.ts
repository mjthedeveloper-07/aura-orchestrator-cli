// ═══════════════════════════════════════════════════════════════════════════
// AURA — Self-Learning System (Hermes-style pattern extraction)
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { AgencyStore } from './store.js';
import type { LearningRecord, LearnedSkill, LearnedStep } from './types.js';

export class SelfLearningEngine {
  private store: AgencyStore;
  private minRecordsForExtraction = 3;
  private patternSimilarityThreshold = 0.6;

  constructor(store: AgencyStore) {
    this.store = store;
  }

  // ─── Record a completed task for learning ──────────────────────────

  recordTaskCompletion(
    taskDescription: string,
    workflowId: string,
    agentUsed: string,
    outcome: 'success' | 'failure' | 'partial',
    duration: number,
    tags: string[] = [],
  ): LearningRecord {
    // Check for similar existing patterns
    const existing = this.store.getLearningRecords();
    const similar = existing.find(
      (r) => r.taskDescription.toLowerCase().includes(taskDescription.toLowerCase().slice(0, 20))
        || taskDescription.toLowerCase().includes(r.taskDescription.toLowerCase().slice(0, 20)),
    );

    const frequency = similar ? similar.frequency + 1 : 1;

    const record: LearningRecord = {
      id: uuid(),
      taskDescription,
      workflowId,
      agentUsed,
      pattern: this.extractPattern(taskDescription),
      outcome,
      frequency,
      duration,
      tags,
      createdAt: Date.now(),
    };

    this.store.addLearningRecord(record);

    // Check if we have enough records to generate a skill
    if (this.store.getLearningRecords().length >= this.minRecordsForExtraction) {
      this.tryGenerateSkill(record);
    }

    return record;
  }

  // ─── Extract pattern from task description ─────────────────────────

  private extractPattern(description: string): string {
    // Normalize: lowercase, strip articles, normalize verbs
    let pattern = description.toLowerCase();
    pattern = pattern.replace(/\b(a|an|the|this|that|these|those)\b/g, '').trim();
    pattern = pattern.replace(/\s+/g, ' ');
    return pattern;
  }

  // ─── Try to auto-generate a skill from learned patterns ────────────

  private tryGenerateSkill(recentRecord: LearningRecord): LearnedSkill | null {
    const records = this.store.getLearningRecords();

    // Group records by similar patterns
    const groups = this.groupSimilarPatterns(records);

    for (const group of groups) {
      if (group.length < this.minRecordsForExtraction) continue;

      const successCount = group.filter((r) => r.outcome === 'success').length;
      const successRate = successCount / group.length;

      // Only generate skills for patterns with > 50% success rate
      if (successRate < 0.5) continue;

      // Check if this skill already exists
      const existingSkills = this.store.getLearnedSkills();
      const patternKey = this.extractPattern(group[0].taskDescription).slice(0, 40);
      const alreadyExists = existingSkills.some(
        (s) => s.trigger.includes(patternKey) || s.name.toLowerCase().includes(patternKey.slice(0, 15)),
      );
      if (alreadyExists) continue;

      const skill = this.generateSkillFromGroup(group, successRate);
      if (skill) {
        this.store.addLearnedSkill(skill);
        return skill;
      }
    }

    return null;
  }

  // ─── Group similar learning records ────────────────────────────────

  private groupSimilarPatterns(records: LearningRecord[]): LearningRecord[][] {
    const groups: LearningRecord[][] = [];
    const assigned = new Set<string>();

    for (const record of records) {
      if (assigned.has(record.id)) continue;

      const group = [record];
      assigned.add(record.id);

      for (const other of records) {
        if (assigned.has(other.id)) continue;
        if (this.similarity(record.pattern, other.pattern) >= this.patternSimilarityThreshold) {
          group.push(other);
          assigned.add(other.id);
        }
      }

      groups.push(group);
    }

    return groups;
  }

  // ─── Jaccard similarity between two pattern strings ────────────────

  private similarity(a: string, b: string): number {
    const wordsA = new Set(a.split(/\s+/).filter(Boolean));
    const wordsB = new Set(b.split(/\s+/).filter(Boolean));

    if (wordsA.size === 0 && wordsB.size === 0) return 1;
    if (wordsA.size === 0 || wordsB.size === 0) return 0;

    const intersection = new Set([...wordsA].filter((w) => wordsB.has(w)));
    const union = new Set([...wordsA, ...wordsB]);

    return intersection.size / union.size;
  }

  // ─── Generate a learned skill from a group of records ──────────────

  private generateSkillFromGroup(group: LearningRecord[], successRate: number): LearnedSkill | null {
    const record = group[0];
    const agentsUsed = [...new Set(group.map((r) => r.agentUsed))];
    const allTags = [...new Set(group.flatMap((r) => r.tags))];
    const avgDuration = Math.round(group.reduce((s, r) => s + r.duration, 0) / group.length);

    const name = this.generateSkillName(record.pattern);
    const trigger = this.extractTrigger(record.pattern);

    const steps: LearnedStep[] = [
      {
        action: `Call agent: ${agentsUsed[0] || 'orchestrator'}`,
        agent: agentsUsed[0] || 'orchestrator',
        prompt: record.taskDescription,
      },
      {
        action: 'Validate and review results',
        agent: 'critic',
        prompt: `Review the output from ${agentsUsed[0] || 'orchestrator'} for completeness and quality`,
      },
    ];

    // Add extra steps for multi-agent patterns
    for (let i = 1; i < agentsUsed.length; i++) {
      steps.splice(i, 0, {
        action: `Call agent: ${agentsUsed[i]}`,
        agent: agentsUsed[i],
        prompt: `Continue with step ${i + 1}: ${record.taskDescription}`,
      });
    }

    const skill: LearnedSkill = {
      id: `learned-${uuid().slice(0, 8)}`,
      name,
      description: `Auto-generated skill from ${group.length} successful executions. Avg duration: ${avgDuration}ms. Tags: ${allTags.join(', ')}`,
      trigger,
      steps,
      frequency: group.length,
      successRate,
      lastUsed: Date.now(),
      createdAt: Date.now(),
    };

    return skill;
  }

  // ─── Generate a human-readable skill name ──────────────────────────

  private generateSkillName(pattern: string): string {
    const words = pattern
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .slice(0, 4);

    if (words.length === 0) return `Learned Pattern ${Date.now().toString(36)}`;

    return words
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }

  // ─── Extract trigger phrase from pattern ───────────────────────────

  private extractTrigger(pattern: string): string {
    const words = pattern
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 2);

    if (words.length === 0) return pattern;

    // Use the most distinctive verbs/nouns
    const stopWords = new Set(['need', 'want', 'make', 'get', 'create', 'build', 'run', 'do', 'has', 'have', 'for', 'with']);
    const keyWords = words.filter((w) => !stopWords.has(w));

    if (keyWords.length === 0) return words.slice(0, 3).join(' ');
    return keyWords.slice(0, 3).join(' ');
  }

  // ─── Analytics ─────────────────────────────────────────────────────

  getStats(): { totalRecords: number; totalSkills: number; topPatterns: string[]; averageSuccessRate: number } {
    const records = this.store.getLearningRecords();
    const skills = this.store.getLearnedSkills();

    // Count pattern frequencies
    const patternCount = new Map<string, number>();
    for (const record of records) {
      const key = record.pattern.slice(0, 40);
      patternCount.set(key, (patternCount.get(key) || 0) + 1);
    }

    const topPatterns = [...patternCount.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([p, c]) => `${p} (${c}x)`);

    const avgSuccessRate = records.length > 0
      ? records.filter((r) => r.outcome === 'success').length / records.length
      : 0;

    return {
      totalRecords: records.length,
      totalSkills: skills.length,
      topPatterns,
      averageSuccessRate: avgSuccessRate,
    };
  }
}
