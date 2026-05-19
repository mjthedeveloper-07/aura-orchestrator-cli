// ═══════════════════════════════════════════════════════════════════════════
// orchestrator-cli — Agent Management Controller
// Commands: agent add <name> --role <role>  |  agent list
// ═══════════════════════════════════════════════════════════════════════════

import { loadConfig, saveConfig, type AgentEntry } from './config.js';
import chalk from 'chalk';

// ─── Add Agent ────────────────────────────────────────────────────────────

export function addAgent(name: string, role: string, options?: { description?: string; model?: string }): { success: boolean; message: string } {
  if (!name || name.trim().length === 0) {
    return { success: false, message: 'Error: Agent name is required.' };
  }
  if (!role || role.trim().length === 0) {
    return { success: false, message: 'Error: --role is required. Specify a role for the agent.' };
  }

  const config = loadConfig();

  // Check for duplicates
  const duplicate = config.agents.find((a) => a.name.toLowerCase() === name.trim().toLowerCase());
  if (duplicate) {
    return {
      success: false,
      message: `Error: Agent "${name}" already exists with role "${duplicate.role}". Use a different name.`,
    };
  }

  const entry: AgentEntry = {
    name: name.trim(),
    role: role.trim(),
    addedAt: new Date().toISOString(),
    description: options?.description?.trim(),
    model: options?.model?.trim(),
  };

  config.agents.push(entry);
  saveConfig(config);

  return {
    success: true,
    message: `✓ Agent "${entry.name}" registered with role "${entry.role}".`,
  };
}

// ─── List Agents ──────────────────────────────────────────────────────────

export function listAgents(): AgentEntry[] {
  const config = loadConfig();
  return config.agents;
}

export function renderAgentTable(agents: AgentEntry[]): string {
  if (agents.length === 0) {
    return '  No agents registered. Use "orchestrator agent add <name> --role <role>" to add one.';
  }

  const lines: string[] = [];

  // Header
  const header = [
    chalk.hex('#00f0ff').bold('NAME'.padEnd(24)),
    chalk.hex('#00f0ff').bold('ROLE'.padEnd(20)),
    chalk.hex('#00f0ff').bold('ADDED'),
  ].join('');
  lines.push('');
  lines.push(`  ${'─'.repeat(70)}`);
  lines.push(`  ${header}`);
  lines.push(`  ${'─'.repeat(70)}`);

  // Rows
  for (const agent of agents) {
    const added = new Date(agent.addedAt).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const row = [
      chalk.white(agent.name.padEnd(24)),
      chalk.hex('#b044ff')(agent.role.padEnd(20)),
      chalk.hex('#445566')(added),
    ].join('');
    lines.push(`  ${row}`);
  }

  lines.push(`  ${'─'.repeat(70)}`);
  lines.push(`  ${chalk.hex('#445566')(`${agents.length} agent(s) registered`)}`);
  lines.push('');

  return lines.join('\n');
}
