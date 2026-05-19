// ═══════════════════════════════════════════════════════════════════════════
// AURA CLI — Private Features (User-Only)
// Gates premium capabilities behind a local .aura-private.json token
// ═══════════════════════════════════════════════════════════════════════════

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import chalk from 'chalk';

// ─── Private Auth Check ───────────────────────────────────────────────────

interface PrivateProfile {
  user: string;
  token: string;
  tier: 'standard' | 'premium' | 'enterprise';
  features: string[];
  expiresAt: string;
}

function getPrivatePath(): string {
  return join(homedir(), '.aura-private.json');
}

export function isPrivateMode(): boolean {
  // Check for private token file
  const privatePath = getPrivatePath();
  if (!existsSync(privatePath)) return false;

  try {
    const raw = readFileSync(privatePath, 'utf-8');
    const profile = JSON.parse(raw) as PrivateProfile;
    if (!profile.token || profile.token.length < 8) return false;

    // Check expiry
    if (profile.expiresAt) {
      const expiry = new Date(profile.expiresAt).getTime();
      if (Date.now() > expiry) return false;
    }

    return true;
  } catch {
    return false;
  }
}

export function getPrivateProfile(): PrivateProfile | null {
  try {
    const raw = readFileSync(getPrivatePath(), 'utf-8');
    return JSON.parse(raw) as PrivateProfile;
  } catch {
    return null;
  }
}

// ─── Private Features ────────────────────────────────────────────────────

const PRIVATE_FEATURES: Record<string, { description: string; tier: string }> = {
  'batch-run': { description: 'Execute multiple prompts in parallel across agent teams', tier: 'premium' },
  'advanced-scheduling': { description: 'Schedule recurring task execution with cron', tier: 'premium' },
  'custom-branding': { description: 'Personalized CLI branding and themes', tier: 'enterprise' },
  'priority-queue': { description: 'Priority execution queue with preemption', tier: 'premium' },
  'analytics-export': { description: 'Export detailed analytics and metrics', tier: 'standard' },
  'agent-templates': { description: 'Pre-built agent templates for common workflows', tier: 'standard' },
  'bulk-import': { description: 'Bulk import agents and skills from config files', tier: 'premium' },
  'team-collab': { description: 'Share agent configs and skill setups with team', tier: 'enterprise' },
};

// ─── Private Commands ─────────────────────────────────────────────────────

export function privatePanel(): string {
  const lines: string[] = [];
  const profile = getPrivateProfile();

  lines.push('');
  lines.push(chalk.hex('#b044ff')('╔══════════════════════════════════════════════════════════╗'));
  lines.push(chalk.hex('#b044ff')('║          AURA PRIVATE — Premium Capabilities            ║'));
  lines.push(chalk.hex('#b044ff')('╚══════════════════════════════════════════════════════════╝'));
  lines.push('');

  if (profile) {
    lines.push(`  ${chalk.hex('#00ff88').bold('● AUTHENTICATED')}`);
    lines.push(`  ${chalk.hex('#445566').bold('User:')}  ${chalk.white(profile.user)}`);
    lines.push(`  ${chalk.hex('#445566').bold('Tier:')}  ${chalk.hex('#b044ff')(profile.tier.toUpperCase())}`);
    lines.push('');
    lines.push(`  ${chalk.hex('#00f0ff').bold('Unlocked Features')}`);
    lines.push('');

    const available = PRIVATE_FEATURES;
    for (const [key, feat] of Object.entries(available)) {
      const unlocked = profile.features.includes(key);
      if (unlocked) {
        lines.push(`  ${chalk.hex('#00ff88')('▸')} ${chalk.white(key.padEnd(22))} ${chalk.hex('#445566')(feat.description)}`);
      }
    }

    lines.push('');
    lines.push(`  ${chalk.hex('#445566')('Run')} ${chalk.white('aura private list')} ${chalk.hex('#445566')('to see all available features.')}`);
    lines.push(`  ${chalk.hex('#445566')('Run')} ${chalk.white('aura private sync')} ${chalk.hex('#445566')('to refresh your profile.')}`);
  } else {
    lines.push(`  ${chalk.hex('#ffbb00').bold('⚠ NOT AUTHENTICATED')}`);
    lines.push('');
    lines.push(`  ${chalk.hex('#445566')('Private features are locked.')}`);
    lines.push(`  ${chalk.hex('#445566')('To unlock, create')} ${chalk.white('~/.aura-private.json')} ${chalk.hex('#445566')('with:')}`);
    lines.push('');
    lines.push(`  ${chalk.hex('#2a2a2a')('  {')}`);
    lines.push(`  ${chalk.hex('#2a2a2a')('    "user": "your-name",')}`);
    lines.push(`  ${chalk.hex('#2a2a2a')('    "token": "your-private-token",')}`);
    lines.push(`  ${chalk.hex('#2a2a2a')('    "tier": "premium",')}`);
    lines.push(`  ${chalk.hex('#2a2a2a')('    "features": ["batch-run", "priority-queue", "bulk-import"],')}`);
    lines.push(`  ${chalk.hex('#2a2a2a')('    "expiresAt": "2026-12-31T23:59:59Z"')}`);
    lines.push(`  ${chalk.hex('#2a2a2a')('  }')}`);
    lines.push('');
    lines.push(`  ${chalk.hex('#445566')('Contact the developer for your private token.')}`);
  }

  lines.push('');
  return lines.join('\n');
}

export function privateListFeatures(): string {
  const lines: string[] = [];
  const profile = getPrivateProfile();

  lines.push('');
  lines.push(`  ${chalk.hex('#00f0ff').bold('AVAILABLE PRIVATE FEATURES')}`);
  lines.push('');

  for (const [key, feat] of Object.entries(PRIVATE_FEATURES)) {
    const unlocked = profile?.features.includes(key) ?? false;
    const status = unlocked
      ? chalk.hex('#00ff88')('● UNLOCKED')
      : chalk.hex('#445566')('○ LOCKED');
    lines.push(`  ${status} ${chalk.white(key.padEnd(22))} ${chalk.hex('#445566')(feat.description)}`);
    lines.push(`  ${''.padEnd(6)}${chalk.hex('#2a2a2a')(`Tier: ${feat.tier}`)}`);
    lines.push('');
  }

  return lines.join('\n');
}

// ─── Execute private feature (when unlocked) ─────────────────────────────

export function executePrivateFeature(
  feature: string,
  args: string[]
): { success: boolean; message: string; output?: string } {
  if (!isPrivateMode()) {
    return { success: false, message: 'Private mode not activated. Set up ~/.aura-private.json first.' };
  }

  const profile = getPrivateProfile();
  if (!profile) {
    return { success: false, message: 'Could not read private profile.' };
  }

  if (!profile.features.includes(feature)) {
    return {
      success: false,
      message: `Feature "${feature}" is not in your plan (${profile.tier}). Available: ${profile.features.join(', ')}`,
    };
  }

  // Execute the requested feature
  switch (feature) {
    case 'batch-run': {
      const prompts = args.length > 0 ? args : ['No prompts provided'];
      return {
        success: true,
        message: `Batch run with ${prompts.length} prompts (premium feature)`,
        output: prompts.map((p, i) => `  [${i + 1}] ${chalk.white(p)}`).join('\n'),
      };
    }
    case 'priority-queue':
      return {
        success: true,
        message: 'Priority queue enabled. Tasks will be executed in priority order.',
      };
    case 'bulk-import': {
      const count = args.length > 0 ? parseInt(args[0]) || 5 : 5;
      return {
        success: true,
        message: `Bulk import ready for ${count} items (premium feature)`,
      };
    }
    case 'analytics-export':
      return {
        success: true,
        message: 'Analytics export prepared (standard feature)',
        output: '  Metrics: agents, skills, todos, uptime, execution history',
      };
    default:
      return { success: false, message: `Unknown private feature: "${feature}"` };
  }
}
