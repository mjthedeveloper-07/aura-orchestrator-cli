// ═══════════════════════════════════════════════════════════════════════════
// AURA — Skill Registry
// ═══════════════════════════════════════════════════════════════════════════

import { BaseSkill, SkillDefinition, SkillCategory, SkillExecutionResult } from './skill.js';

export class SkillRegistry {
  private skills: Map<string, BaseSkill> = new Map();
  private customSkills: Map<string, BaseSkill> = new Map();

  register(skill: BaseSkill): void {
    this.skills.set(skill.definition.id, skill);
  }

  registerCustom(skill: BaseSkill): void {
    this.customSkills.set(skill.definition.id, skill);
  }

  get(id: string): BaseSkill | undefined {
    return this.skills.get(id) || this.customSkills.get(id);
  }

  list(): SkillDefinition[] {
    return this.allSkills().map((s) => s.definition);
  }

  getByCategory(category: SkillCategory): SkillDefinition[] {
    return this.list().filter((d) => d.category === category);
  }

  getByTag(tag: string): SkillDefinition[] {
    return this.list().filter((d) => d.tags.includes(tag));
  }

  count(): number {
    return this.skills.size + this.customSkills.size;
  }

  async execute(skillId: string, input: { task: string; context?: Record<string, unknown>; parameters?: Record<string, unknown> }): Promise<SkillExecutionResult> {
    const skill = this.get(skillId);
    if (!skill) throw new Error(`Skill '${skillId}' not found`);
    return skill.execute(input);
  }

  listCategories(): { category: SkillCategory; count: number }[] {
    const map = new Map<SkillCategory, number>();
    for (const s of this.list()) {
      map.set(s.category, (map.get(s.category) || 0) + 1);
    }
    return Array.from(map.entries()).map(([category, count]) => ({ category, count }));
  }

  getStats(): { total: number; categories: number } {
    return { total: this.count(), categories: this.listCategories().length };
  }

  private allSkills(): BaseSkill[] {
    return [...Array.from(this.skills.values()), ...Array.from(this.customSkills.values())];
  }
}
