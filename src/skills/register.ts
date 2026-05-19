// ═══════════════════════════════════════════════════════════════════════════
// AURA — Default Skills Registration
// ═══════════════════════════════════════════════════════════════════════════

import { SkillRegistry } from './registry.js';
import { SocialMediaMarketingSkill } from './skills/social-media-marketing.js';
import { SEOAndDigitalMarketingSkill } from './skills/seo-marketing.js';
import { ContentCreationSkill } from './skills/content-creation.js';
import { ThreeDWebDesignSkill } from './skills/three-d-web-design.js';
import { BrandStrategySkill } from './skills/brand-strategy.js';
import { LeadGenerationSkill } from './skills/lead-generation.js';
import { UIUXDesignSkill } from './skills/ui-ux-design.js';

export function registerDefaultSkills(registry: SkillRegistry): void {
  registry.register(new SocialMediaMarketingSkill());
  registry.register(new SEOAndDigitalMarketingSkill());
  registry.register(new ContentCreationSkill());
  registry.register(new ThreeDWebDesignSkill());
  registry.register(new BrandStrategySkill());
  registry.register(new LeadGenerationSkill());
  registry.register(new UIUXDesignSkill());
}
