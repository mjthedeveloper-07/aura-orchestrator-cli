// ═══════════════════════════════════════════════════════════════════════════
// AURA — Everything Claude Code (ECC) Importer
// Scans the cloned ECC repo and maps agents, skills, and commands
// into AURA's agent manager and skill registry.
// ═══════════════════════════════════════════════════════════════════════════

import { readFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';
import type { AgentConfig } from '../../types.js';
import { txt } from '../../cli/ui/theme.js';

const ECC_REPO_PATH = '/tmp/everything-claude-code';

// ─── Interfaces ───────────────────────────────────────────────────────

export interface ECCAgentDef {
  name: string;
  description: string;
  tools: string[];
  model: string;
  filePath: string;
  content: string;
  version: string;
  id: string;
  role: string;
  capabilities: string[];
}

export interface ECCSkillDef {
  name: string;
  description: string;
  origin: 'ECC' | 'community';
  filePath: string;
  content: string;
}

export interface ECCCommandDef {
  name: string;
  description: string;
  filePath: string;
  content: string;
}

export interface ECCImportReport {
  agents: { total: number; imported: number; failed: string[] };
  skills: { total: number; imported: number; failed: string[] };
  commands: { total: number; imported: number; failed: string[] };
  duration: number;
}  // ─── Agent Parser ──────────────────────────────────────────────────────

function parseYamlFrontmatter(content: string): Record<string, unknown> {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return {};

  const yaml = match[1];
  const result: Record<string, unknown> = {};
  let currentKey = '';
  let currentValue: unknown[] = [];

  for (const line of yaml.split('\n')) {
    if (line.startsWith('- ')) {
      const item = line.slice(2).trim();
      if (currentKey) {
        (currentValue as string[]).push(item);
      }
    } else if (line.includes(':')) {
      if (currentKey && currentValue.length > 0) {
        (result[currentKey] as unknown) = currentValue;
        currentValue = [];
      }
      const colonIdx = line.indexOf(':');
      currentKey = line.slice(0, colonIdx).trim();
      const rest = line.slice(colonIdx + 1).trim();
      if (rest.startsWith('[') && rest.endsWith(']')) {
        const items = rest.slice(1, -1).split(',').map((s) => s.trim().replace(/['"]/g, ''));
        result[currentKey] = items;
      } else if (rest.length > 0) {
        result[currentKey] = rest.replace(/^['"]|['"]$/g, '');
      } else {
        result[currentKey] = [];
        currentValue = [];
      }
    }
  }

  if (currentKey && currentValue.length > 0) {
    result[currentKey] = currentValue;
  }

  return result;
}

function parseAgentFile(filePath: string): ECCAgentDef | null {
  try {
    const content = readFileSync(filePath, 'utf-8');
    const frontmatter = parseYamlFrontmatter(content);
    const name = (frontmatter.name as string) || filePath.split('/').pop()?.replace('.md', '') || '';
    const description = (frontmatter.description as string) || '';
    const tools = (frontmatter.tools as string[]) || [];
    const model = (frontmatter.model as string) || 'claude-sonnet-4-20250514';

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || filePath.split('/').pop()?.replace('.md', '') || '';

    return {
      name,
      description,
      tools,
      model,
      filePath,
      content,
      version: (frontmatter.version as string) || '1.0.0',
      id: `ecc-${slug}`,
      role: (frontmatter.role as string) || 'custom',
      capabilities: (frontmatter.capabilities as string[]) || tools,
    };
  } catch {
    return null;
  }
}

// ─── Skill Parser ──────────────────────────────────────────────────────

function parseSkillFile(filePath: string): ECCSkillDef | null {
  try {
    const content = readFileSync(filePath, 'utf-8');
    const frontmatter = parseYamlFrontmatter(content);
    const name = (frontmatter.name as string) || filePath.split('/').slice(-2, -1)[0] || '';
    const description = (frontmatter.description as string) || '';
    const origin = (frontmatter.origin as string) === 'community' ? 'community' as const : 'ECC' as const;

    return {
      name,
      description,
      origin,
      filePath,
      content,
    };
  } catch {
    return null;
  }
}

// ─── Command Parser ────────────────────────────────────────────────────

function parseCommandFile(filePath: string): ECCCommandDef | null {
  try {
    const name = filePath.split('/').pop()?.replace('.md', '') || '';
    const content = readFileSync(filePath, 'utf-8');
    const headerMatch = content.match(/^#\s+(.+)/m);
    const description = headerMatch ? headerMatch[1].trim() : name;

    return {
      name,
      description,
      filePath,
      content,
    };
  } catch {
    return null;
  }
}

// ─── Importer ──────────────────────────────────────────────────────────

export function detectECCRepo(): boolean {
  return existsSync(ECC_REPO_PATH);
}

export function importECCAgents(): { configs: AgentConfig[]; report: ECCImportReport['agents'] } {
  const agentsDir = join(ECC_REPO_PATH, 'agents');
  const configs: AgentConfig[] = [];
  const report: ECCImportReport['agents'] = { total: 0, imported: 0, failed: [] };

  if (!existsSync(agentsDir)) return { configs, report };

  try {
    const filesInDir = readdirSync(agentsDir) as string[];
    report.total = filesInDir.length;

    for (const file of filesInDir) {
      if (!file.endsWith('.md')) continue;
      const fullPath = join(agentsDir, file);
      const parsed = parseAgentFile(fullPath);
      if (!parsed) {
        report.failed.push(file);
        continue;
      }

      const slug = parsed.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || file.replace('.md', '');
      const config: AgentConfig = {
        id: `ecc-${slug}`,
        name: parsed.name,
        role: 'custom',
        description: parsed.description || `ECC agent: ${parsed.name}`,
        version: '1.0.0',
        capabilities: parsed.tools || [],
        permissions: ['execute'],
        model: parsed.model || 'claude-sonnet-4-20250514',
        temperature: 0.3,
        maxTokens: 4096,
        memoryConfig: {
          shortTermSize: 10,
          longTermEnabled: false,
          sharedMemoryAccess: false,
        },
        tools: [],
        maxRetries: 2,
        timeout: 30000,
        autonomous: false,
        reflectionEnabled: false,
      };
      configs.push(config);
      report.imported++;
    }
  } catch (err) {
    console.error(`${txt.error('[ecc]')} Error scanning agents directory:`, (err as Error).message);
  }

  return { configs, report };
}

export function importECCSkills(): { skillContents: Array<{ name: string; description: string; content: string }>; report: ECCImportReport['skills'] } {
  const skillsBaseDir = join(ECC_REPO_PATH, 'skills');
  const skillContents: Array<{ name: string; description: string; content: string }> = [];
  const report: ECCImportReport['skills'] = { total: 0, imported: 0, failed: [] };

  if (!existsSync(skillsBaseDir)) return { skillContents, report };

  try {
    const skillDirs = readdirSync(skillsBaseDir) as string[];
    report.total = skillDirs.length;

    for (const dir of skillDirs) {
      const skillFilePath = join(skillsBaseDir, dir, 'SKILL.md');
      if (!existsSync(skillFilePath)) {
        report.failed.push(`${dir} (no SKILL.md)`);
        continue;
      }

      const parsed = parseSkillFile(skillFilePath);
      if (!parsed) {
        report.failed.push(dir);
        continue;
      }

      skillContents.push({
        name: parsed.name || dir,
        description: parsed.description,
        content: parsed.content,
      });
      report.imported++;
    }
  } catch (err) {
    console.error(`${txt.error('[ecc]')} Error scanning skills directory:`, (err as Error).message);
  }

  return { skillContents, report };
}

export function importECCCommands(): { commands: ECCCommandDef[]; report: ECCImportReport['commands'] } {
  const commandsDir = join(ECC_REPO_PATH, 'commands');
  const commands: ECCCommandDef[] = [];
  const report: ECCImportReport['commands'] = { total: 0, imported: 0, failed: [] };

  if (!existsSync(commandsDir)) return { commands, report };

  try {
    const filesInDir = readdirSync(commandsDir) as string[];
    report.total = filesInDir.length;

    for (const file of filesInDir) {
      if (!file.endsWith('.md')) continue;
      const fullPath = join(commandsDir, file);
      const parsed = parseCommandFile(fullPath);
      if (!parsed) {
        report.failed.push(file);
        continue;
      }
      commands.push(parsed);
      report.imported++;
    }
  } catch (err) {
    console.error(`${txt.error('[ecc]')} Error scanning commands directory:`, (err as Error).message);
  }

  return { commands, report };
}

// ─── Full Import ───────────────────────────────────────────────────────

export function runECCImport(): {
  agentConfigs: AgentConfig[];
  skillContents: Array<{ name: string; description: string; content: string }>;
  commands: ECCCommandDef[];
  report: ECCImportReport;
} {
  const startTime = Date.now();

  if (!detectECCRepo()) {
    console.log(`${txt.dim('[ecc]')} ECC repo not found at ${ECC_REPO_PATH}. Run: git clone https://github.com/affaan-m/everything-claude-code.git /tmp/everything-claude-code`);
    return {
      agentConfigs: [],
      skillContents: [],
      commands: [],
      report: {
        agents: { total: 0, imported: 0, failed: [] },
        skills: { total: 0, imported: 0, failed: [] },
        commands: { total: 0, imported: 0, failed: [] },
        duration: 0,
      },
    };
  }

  console.log(`${txt.dim('[ecc]')} Scanning ECC repository...`);

  const { configs, report: agentReport } = importECCAgents();
  const { skillContents, report: skillReport } = importECCSkills();
  const { commands, report: commandReport } = importECCCommands();

  const duration = Date.now() - startTime;
  const totalImported = agentReport.imported + skillReport.imported + commandReport.imported;

  console.log(`  ${txt.success('✓')} ${agentReport.imported}/${agentReport.total} agents imported`);
  if (agentReport.failed.length > 0) {
    console.log(`  ${txt.warning('⚠')} ${agentReport.failed.length} agent files failed: ${agentReport.failed.slice(0, 5).join(', ')}${agentReport.failed.length > 5 ? '...' : ''}`);
  }

  console.log(`  ${txt.success('✓')} ${skillReport.imported}/${skillReport.total} skills imported`);
  if (skillReport.failed.length > 0) {
    console.log(`  ${txt.warning('⚠')} ${skillReport.failed.length} skill files failed: ${skillReport.failed.slice(0, 5).join(', ')}${skillReport.failed.length > 5 ? '...' : ''}`);
  }

  console.log(`  ${txt.success('✓')} ${commandReport.imported}/${commandReport.total} commands imported`);
  if (commandReport.failed.length > 0) {
    console.log(`  ${txt.warning('⚠')} ${commandReport.failed.length} command files failed: ${commandReport.failed.slice(0, 3).join(', ')}${commandReport.failed.length > 3 ? '...' : ''}`);
  }

  console.log(`  ${txt.dim(`ECC import complete — ${totalImported} assets loaded in ${duration}ms`)}`);

  return {
    agentConfigs: configs,
    skillContents,
    commands,
    report: {
      agents: agentReport,
      skills: skillReport,
      commands: commandReport,
      duration,
    },
  };
}
