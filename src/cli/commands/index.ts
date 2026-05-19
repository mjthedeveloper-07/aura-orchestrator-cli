// ═══════════════════════════════════════════════════════════════════════════
// AURA — CLI Command Handlers
// ═══════════════════════════════════════════════════════════════════════════

import { MasterOrchestrator } from '../../orchestrator/index.js';
import { loadEnvironment, getApiStatusSummary } from '../../config/env.js';
import { getOAuthManager } from '../../security/oauth.js';
import { getSettings } from '../ui/settings.js';
import { getOllamaProvider } from '../../ai/providers/ollama.js';
import {
  txt, neonGrad, cyberGrad, matrixGrad, hologramGrad,
  neonBox, errorBox, successBox, panelBox,
  auraBanner, auraSubBanner, subsystemBanner, subsystemBannerFiglet,
  progressBar, metricsGrid, menuItem,
  divider, neonDivider,
  SEPARATOR, ARROW, BULLET, CHECK, CROSS, WARN, POWER,
  renderFigletText, getFigletFonts,
} from '../ui/theme.js';
import { runECCImport, detectECCRepo, importECCAgents, importECCSkills, importECCCommands } from '../../integrations/ecc-importer/index.js';
import type { ECCImportReport, ECCAgentDef, ECCSkillDef, ECCCommandDef } from '../../integrations/ecc-importer/index.js';
import chalk from 'chalk';
import boxen from 'boxen';

// ─── Module-level helpers ────────────────────────────────────────────

function agentList(agents: string[]): string {
  if (agents.length === 0) return 'none';
  if (agents.length <= 3) return agents.join(', ');
  return `${agents.slice(0, 3).join(', ')} +${agents.length - 3} more`;
}

export class CLICommands {
  private orch: MasterOrchestrator;
  private eccLastImport: {
    agentConfigs: import('../../integrations/ecc-importer/index.js').ECCAgentDef[];
    skillContents: { name: string; description: string; content: string }[];
    commands: import('../../integrations/ecc-importer/index.js').ECCCommandDef[];
    report: import('../../integrations/ecc-importer/index.js').ECCImportReport | null;
  } | null = null;

  constructor(orch: MasterOrchestrator) {
    this.orch = orch;
  }

  // ─── System Commands ───────────────────────────────────────────────

  async apiStatus(): Promise<void> {
    const env = loadEnvironment();
    const lines = getApiStatusSummary(env);
    const anyReal = env.anthropic.available || env.openai.available || env.gemini.available;

    console.log();
    console.log(panelBox(`
  ${txt.bold('API Connectivity Status')}

${lines.map(l => `  ${l}`).join('\n')}

  ${txt.label('Mode')}${anyReal ? txt.success('Real API Mode — responses come from live AI services') : txt.warning('Simulated Mode — no API keys configured, using local fallback')}
  ${txt.label('Hint')}${txt.muted('Copy .env.example → .env and add your API keys to enable real APIs')}
    `, 'API Status'));
    console.log();
  }

  async about(): Promise<void> {
    console.clear();
    console.log();
    console.log(auraBanner());
    console.log();
    console.log(neonBox(chalk.white(`
  ${txt.primary('AURA')} — Autonomous Unified Resource Architecture

  ${txt.label('Version')}${txt.bold('1.0.0')}
  ${txt.label('Architecture')}${txt.bold('Event-Driven | Multi-Agent | Skill-Based | Distributed')}
  ${txt.label('Runtime')}${txt.bold('Node.js ' + process.version)}
  ${txt.label('Agents')}${txt.bold(String(this.orch.agentManager.getAgentCount()))}
  ${txt.label('Workflows')}${txt.bold(String(this.orch.workflowEngine.count()))}
  ${txt.label('Skills')}${txt.bold(String(this.orch.skills?.count() || 0))}

  ${txt.muted('An all-in-one autonomous digital AI company in your terminal.')}
  ${txt.muted('Goal → Decompose → Execute → Validate → Deploy • 29 Agents • 10 Workflows • 7 Skills')}
    `)));
    console.log(neonDivider());
    console.log();
    console.log(`  ${txt.bold('Quick Start:')}`);
    console.log(`  ${txt.primary('$')} ${txt.bold('aura')} ${txt.muted('start')}              ${txt.dim('Launch interactive terminal')}`);
    console.log(`  ${txt.primary('$')} ${txt.bold('aura')} ${txt.muted('status')}             ${txt.dim('System health & status')}`);
    console.log(`  ${txt.primary('$')} ${txt.bold('aura')} ${txt.muted('skills')}             ${txt.dim('List installed skills')}`);
    console.log(`  ${txt.primary('$')} ${txt.bold('aura')} ${txt.muted('run <workflow>')}     ${txt.dim('Execute a workflow')}`);
    console.log(`  ${txt.primary('$')} ${txt.bold('aura')} ${txt.muted('goal <description>')} ${txt.dim('Submit autonomous goal')}`);
    console.log();
  }

  async status(): Promise<void> {
    const status = this.orch.getSystemStatus();

    console.log();
    console.log(panelBox(`
  ${txt.bold('SYSTEM STATUS')}${txt.status(status.uptime > 0 ? 'healthy' : 'degraded')}

  ${txt.label('Uptime')}${txt.bold(this.formatUptime(status.uptime))}
  ${txt.label('Mode')}${txt.bold(status.config.autonomousMode ? 'Autonomous' : 'Manual')}
  ${txt.label('Log Level')}${txt.bold(status.config.logLevel)}
    `, 'System'));

    console.log(panelBox(`
  ${metricsGrid([
    { label: 'Total', value: status.agents.total },
    { label: 'Active', value: status.agents.active, color: '#00f0ff' },
    { label: 'Idle', value: status.agents.idle },
    { label: 'Error', value: status.agents.error, color: '#ff2244' },
    { label: 'Tasks Done', value: status.agents.tasksCompleted, color: '#00ff88' },
    { label: 'Success Rate', value: `${Math.round(status.agents.successRate * 100)}%`, color: '#00ff88' },
  ], 3)}
    `, 'Agents'));

    console.log(panelBox(`
  ${metricsGrid([
    { label: 'Total', value: status.workflows.total },
    { label: 'Running', value: status.workflows.active, color: '#00f0ff' },
    { label: 'Complete', value: status.workflows.completed, color: '#00ff88' },
    { label: 'Failed', value: status.workflows.failed, color: '#ff2244' },
  ], 4)}
    `, 'Workflows'));

    console.log(panelBox(`
  ${metricsGrid([
    { label: 'Short Term', value: status.memory.shortTermEntries },
    { label: 'Long Term', value: status.memory.longTermEntries, color: '#00ff88' },
    { label: 'Vector', value: status.memory.vectorEntries, color: '#b044ff' },
  ], 3)}
    `, 'Memory'));

    console.log(panelBox(`
  ${txt.label('Total Tokens')}${txt.bold(String(status.aiCost.totalTokens))}
  ${txt.label('Total Cost')}${txt.bold(`$${status.aiCost.totalCost.toFixed(4)}`)}
  ${txt.label('Sessions')}${txt.bold(String(status.security.activeSessions))}
  ${txt.label('Audit Log')}${txt.bold(String(status.security.auditEntries))}
    `, 'AI & Security'));

    console.log();
  }

  async oauthStatus(): Promise<void> {
    const oauth = getOAuthManager();
    const status = oauth.getStatus();
    const stats = oauth.getStats();

    console.log();
    console.log(subsystemBanner('OAUTH & API KEYS'));
    console.log();

    for (const s of status) {
      const icon = s.connected ? txt.success(` ${CHECK} `) : txt.muted(` ○ `);
      const method = s.method === 'api-key' ? txt.status('API Key') : s.method === 'oauth2' ? txt.accent('OAuth2') : txt.muted('None');
      const sessions = s.sessionCount > 0 ? `${txt.muted(`${s.sessionCount} session(s)`)}` : '';
      console.log(`  ${icon} ${chalk.bold(s.provider.padEnd(12))} ${method} ${sessions}`);
    }

    console.log();
    console.log(panelBox(`
  ${txt.label('Total Sessions')}${txt.bold(String(stats.totalSessions))}
  ${txt.label('API Keys')}${txt.bold(String(stats.providersWithKeys))}
  ${txt.label('OAuth Providers')}${txt.bold(String(stats.providersWithOAuth))}
    `, 'OAuth Stats'));

    console.log();
  }

  async listWorkflows(): Promise<void> {
    const workflows = this.orch.workflowEngine.list();

    console.log();
    console.log(subsystemBanner('WORKFLOWS'));
    console.log();

    for (const wf of workflows) {
      const status = this.orch.getSystemStatus().workflows;
      console.log(panelBox(`
  ${txt.bold(wf.name)} ${txt.muted(`v${wf.version}`)}

  ${txt.muted(wf.description)}

  ${txt.label('ID')}${txt.code(wf.id)}
  ${txt.label('Category')}${txt.status(wf.category)}
  ${txt.label('Steps')}${txt.bold(String(wf.steps.length))}
  ${txt.label('Triggers')}${txt.bold(String(wf.triggers?.length || 0))}

  ${txt.muted('Steps:')}
  ${wf.steps.map((s, i) => `    ${txt.primary(`${i + 1}.`)} ${chalk.bold(s.name)} ${txt.dim('→')} ${txt.muted(s.description)}`).join('\n')}
    `, wf.name));
    }

    console.log();
  }

  async listAgents(): Promise<void> {
    const agents = this.orch.agentManager.listAgents();

    console.log();
    console.log(subsystemBanner('AGENTS'));
    console.log();

    for (const agent of agents) {
      console.log(panelBox(`
  ${POWER} ${txt.bold(agent.name)}
  ${txt.label('Role')}${txt.status(agent.role)}
  ${txt.label('Status')}${txt.status(agent.status)}
  ${txt.label('Tasks')}${txt.bold(String(agent.tasksCompleted))}
    `, agent.id));
    }

    console.log();
  }

  async runWorkflow(workflowId: string, context?: Record<string, unknown>): Promise<void> {
    console.log();
    console.log(`  ${POWER} ${txt.bold('Starting Workflow:')} ${txt.primary(workflowId)}`);
    console.log();

    const result = await this.orch.runWorkflow(workflowId, context);

    console.log();
    console.log(panelBox(`
  ${txt.label('Status')}${txt.status(result.status)}
  ${txt.label('Duration')}${txt.bold(this.formatDuration(result.metrics.totalDuration))}
  ${txt.label('Steps')}${txt.bold(`${result.metrics.stepsCompleted}/${result.metrics.stepsCompleted + result.metrics.stepsFailed}`)}
  ${txt.label('Summary')}${txt.muted(result.summary)}

  ${result.error ? `${txt.label('Error')}${txt.error(result.error)}` : ''}
    `, `Workflow: ${result.name}`));

    console.log();
  }

  async submitGoal(description: string): Promise<void> {
    console.log();
    console.log(`  ${ARROW} ${txt.bold('Submitting Goal:')} ${txt.primary(description)}`);
    console.log();

    const goal = await this.orch.submitGoal(description);

    console.log(panelBox(`
  ${txt.label('Goal ID')}${txt.code(goal.id.slice(0, 8))}...
  ${txt.label('Priority')}${txt.status(goal.priority)}
  ${txt.label('Status')}${txt.status(goal.status)}
  ${txt.label('Sub-tasks')}${txt.bold(String(goal.subGoals.length))}
    `, 'Goal Submitted'));

    console.log();
  }

  async goalStatus(goalId: string): Promise<void> {
    const goal = this.orch.getGoal(goalId);
    if (!goal) {
      console.log(errorBox(`Goal '${goalId}' not found`));
      return;
    }

    console.log(panelBox(`
  ${txt.bold(goal.description)}

  ${txt.label('Status')}${txt.status(goal.status)}
  ${txt.label('Priority')}${txt.status(goal.priority)}
  ${txt.label('Sub-tasks')}${txt.bold(String(goal.subGoals.length))}
  ${txt.label('Agents')}${txt.bold(goal.assignedAgents.join(', ') || 'None')}
  ${goal.completedAt ? `${txt.label('Completed')}${txt.bold(new Date(goal.completedAt).toISOString())}` : ''}

  ${goal.subGoals.length > 0 ? `\n  ${txt.muted('Sub-tasks:')}\n${goal.subGoals.map((sg) => `    ${sg.status === 'completed' ? txt.success(CHECK) : sg.status === 'failed' ? txt.error(CROSS) : txt.primary('⋯')} ${chalk.bold(sg.description.slice(0, 60))}`).join('\n')}` : ''}
    `, `Goal: ${goal.id.slice(0, 8)}`));
  }

  async systemDoctor(): Promise<void> {
    const status = this.orch.getSystemStatus();

    console.log();
    console.log(subsystemBanner('SYSTEM DIAGNOSTIC'));
    console.log();

    const checks = [
      { name: 'Agent System', pass: status.agents.total > 0, detail: `${status.agents.total} agents` },
      { name: 'Workflow Engine', pass: status.workflows.total > 0, detail: `${status.workflows.total} workflows` },
      { name: 'Memory System', pass: status.memory.shortTermEntries >= 0, detail: `${status.memory.shortTermEntries + status.memory.longTermEntries} entries` },
      { name: 'AI Router', pass: status.aiCost.totalTokens >= 0, detail: `${status.aiCost.totalTokens} tokens used` },
      { name: 'Security', pass: status.security.activeSessions > 0, detail: `${status.security.activeSessions} active sessions` },
      { name: 'Node.js', pass: parseInt(process.version.slice(1)) >= 18, detail: process.version },
    ];

    const allPassed = checks.every((c) => c.pass);

    for (const check of checks) {
      const icon = check.pass ? txt.success(` ${CHECK} `) : txt.error(` ${CROSS} `);
      const statusText = check.pass ? txt.status('healthy') : txt.status('failed');
      console.log(`  ${icon} ${chalk.bold(check.name)} ${statusText} ${txt.muted(check.detail)}`);
    }

    console.log();
    console.log(allPassed ? successBox('  All systems operational. AURA is ready.  ') : errorBox('  Some systems need attention.  '));
    console.log();
  }

  async memorySearch(query: string): Promise<void> {
    console.log();
    console.log(`  ${ARROW} ${txt.bold('Memory Search:')} ${txt.primary(query)}`);
    console.log();

    const results = await this.orch.memory.search({ query, limit: 10 });

    if (results.entries.length === 0) {
      console.log(`  ${txt.muted('No results found.')}`);
    } else {
      for (const entry of results.entries) {
        const importance = entry.importance >= 7 ? txt.accent('●') : entry.importance >= 4 ? txt.primary('●') : txt.muted('●');
        console.log(`  ${importance} ${txt.muted(`[${entry.type}]`)} ${chalk.bold(String(typeof entry.content === 'object' ? JSON.stringify(entry.content).slice(0, 80) : entry.content).slice(0, 120))}`);
        console.log(`     ${txt.muted(new Date(entry.timestamp).toISOString())} ${entry.tags.length > 0 ? txt.muted(`#${entry.tags.join(' #')}`) : ''}`);
        console.log();
      }
      console.log(`  ${txt.muted(`Showing ${results.entries.length} of ${results.totalCount} results`)}`);
    }
    console.log();
  }

  async dashboard(): Promise<void> {
    const status = this.orch.getSystemStatus();
    const memory = this.orch.memory.getStats();
    const agentStats = status.agents;
    const skillCount = status.skills?.total || 0;

    console.clear();
    console.log();
    console.log(hologramGrad('╔══════════════════════════════════════════════════════════╗'));
    console.log(hologramGrad('║           AURA — AUTONOMOUS UNIFIED RESOURCE ARCHITECTURE   ║'));
    console.log(hologramGrad('╚══════════════════════════════════════════════════════════╝'));
    console.log();

    console.log(metricsGrid([
      { label: 'Active Agents', value: agentStats.active, color: '#00f0ff' },
      { label: 'Running Workflows', value: status.workflows.active, color: '#00f0ff' },
      { label: 'Active Skills', value: skillCount, color: '#b044ff' },
      { label: 'AI Cost Today', value: `$${status.aiCost.totalCost.toFixed(2)}`, color: '#ffbb00' },
      { label: 'Tasks Completed', value: agentStats.tasksCompleted, color: '#00ff88' },
      { label: 'Success Rate', value: `${Math.round(agentStats.successRate * 100)}%`, color: agentStats.successRate > 0.9 ? '#00ff88' : '#ffbb00' },
    ], 2));

    console.log();
    console.log(txt.muted(`  Uptime: ${this.formatUptime(status.uptime)}  │  Memory: ${memory.shortTermEntries + memory.longTermEntries} entries  │  Security: ${status.security.activeSessions} sessions`));
    console.log();

    // Menu
    const menuItems = [
      { key: '1', label: 'Agents', desc: 'Manage and monitor AI agents' },
      { key: '2', label: 'Workflows', desc: 'list | run <id> | <key> (3-8 for quick workflows)' },
      { key: '3', label: 'Coding', desc: 'AI code generation and analysis' },
      { key: '4', label: 'Social Media', desc: 'Content creation & scheduling' },
      { key: '5', label: 'Clients', desc: 'Client acquisition pipeline (lead→outreach→invoice)' },
      { key: '6', label: 'Deployments', desc: 'Build and deploy applications' },
      { key: '7', label: 'Website Delivery', desc: 'Full website build from design→deploy→handoff' },
      { key: '8', label: 'Viral Content', desc: 'Trend jacking, hooks, thumbnails, videos' },
      { key: '9', label: 'Analytics', desc: 'System analytics and insights' },
      { key: '0', label: 'Revenue', desc: 'Invoicing and financial metrics' },
      { key: 'a', label: 'AI Terminal', desc: 'Direct AI interaction' },
      { key: 'm', label: 'Monitoring', desc: 'System health and alerts' },
      { key: 's', label: 'Skills', desc: 'View installed skills and capabilities' },
      { key: 'o', label: 'OAuth', desc: 'OAuth connections and API key status' },
      { key: 't', label: 'Theme', desc: 'Theme and settings customization' },
      { key: 'v', label: 'Theme Preview', desc: 'Visual theme preview with color swatches' },
      { key: 'm2', label: 'Models', desc: 'Model provider status and management' },
      { key: 'p', label: 'Spawn', desc: 'quick <a1> <a2> | group <id> | auto <goal> | groups' },
      { key: 'f', label: 'Font', desc: 'Font style and preview settings' },
      { key: 'e', label: 'ECC', desc: 'Everything Claude Code import and status' },
      { key: 'd', label: 'Display', desc: 'Display and UI settings' },
    ];

    console.log(divider('─', 45));
    for (const item of menuItems) {
      console.log(menuItem(item.key, item.label, item.desc));
    }
    console.log(divider('─', 45));
    console.log(`  ${txt.muted('Type')} ${txt.primary('aura <command>')} ${txt.muted('or')} ${txt.primary('menu')} ${txt.muted('for interactive mode')}`);
    console.log();
  }

  async interactiveMenu(): Promise<void> {
    await this.dashboard();
    await this.promptInput();
  }

  private async promptInput(): Promise<void> {
    const readline = await import('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    rl.question(`  ${txt.primary('AURA')} ${txt.muted('>')} `, async (input: string) => {
      rl.close();
      await this.handleMenuInput(input.trim());
    });
  }

  private async handleMenuInput(input: string): Promise<void> {
    const parts = input.split(' ');
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);

    switch (cmd) {
      case '1': case 'agents':
        await this.listAgents();
        break;
      case '2': case 'workflows': case 'run':
        if (args.length === 0 || args[0] === 'list') {
          await this.listWorkflows();
        } else {
          // Strip leading 'run' token if present (e.g. "workflows run code-quality")
          const wfArgs = args[0] === 'run' ? args.slice(1) : args;
          if (wfArgs.length === 0) {
            await this.listWorkflows();
          } else {
            const wfId = wfArgs[0];
            const wfContext = wfArgs.slice(1).length > 0 ? { params: wfArgs.slice(1).join(' ') } : undefined;
            await this.runWorkflow(wfId, wfContext);
          }
        }
        break;
      case '3': case 'code':
        await this.runWorkflow('code-quality');
        break;
      case '4': case 'social':
        await this.runWorkflow('social-campaign');
        break;
      case '5': case 'clients':
        await this.runWorkflow('client-acquisition');
        break;
      case '6': case 'deploy':
        await this.runWorkflow('deployment-pipeline');
        break;
      case '7': case 'website':
        await this.runWorkflow('website-delivery');
        break;
      case '8': case 'viral':
        await this.runWorkflow('viral-content-pipeline');
        break;
      case '9': case 'analytics':
        console.log(panelBox(JSON.stringify(this.orch.getSystemStatus().aiCost, null, 2), 'Analytics'));
        break;
      case '0': case 'revenue':
        console.log(panelBox(JSON.stringify({ revenue: this.orch.getSystemStatus().goals }, null, 2), 'Revenue'));
        break;
      case 'a': case 'ai':
        if (args.length > 0) {
          const result = await this.orch.ai.complete({
            messages: [{ role: 'user', content: args.join(' ') }],
            config: { provider: 'anthropic', model: 'claude-3-haiku', temperature: 0.3, maxTokens: 2000 },
          });
          console.log(`\n  ${result.content}\n`);
        }
        break;
      case 'm': case 'monitor':
        const status = this.orch.getSystemStatus();
        console.log(panelBox(`
  ${txt.label('Uptime')}${this.formatUptime(status.uptime)}
  ${txt.label('Agents')}${status.agents.active} active / ${status.agents.total} total
  ${txt.label('Workflows')}${status.workflows.active} running / ${status.workflows.total} total
  ${txt.label('Memory')}${status.memory.shortTermEntries + status.memory.longTermEntries} entries
  ${txt.label('AI Cost')}$${status.aiCost.totalCost.toFixed(4)}
        `, 'Monitor'));
        break;
      case 's': case 'skills':
        console.log(`\n  ${txt.muted('Skills system active — run')} ${txt.primary('aura skills')} ${txt.muted('to list all skills')}\n`);
        break;
      case 'm2': case 'model': case 'models':
        await this.modelStatus();
        break;
      case 'o': case 'oauth':
        await this.oauthStatus();
        break;
      case 't': case 'theme':
        console.log();
        console.log(panelBox(this.orch.settings.displaySettings().join('\n'), 'Theme Settings'));
        console.log();
        break;
      case 'v': case 'preview':
        await this.themePreview();
        break;
      case 'p': case 'spawn':
        if (args.length === 0) {
          await this.spawnListGroups();
          break;
        }
        const spawnCmd = args[0].toLowerCase();
        const spawnArgs = args.slice(1);
        switch (spawnCmd) {
          case 'quick': {
            const taskIdx = spawnArgs.indexOf('--task');
            let agents: string[];
            let task = 'Execute your designated function';
            if (taskIdx >= 0) {
              agents = spawnArgs.slice(0, taskIdx);
              task = spawnArgs.slice(taskIdx + 1).join(' ');
            } else {
              agents = spawnArgs;
            }
            if (agents.length === 0) {
              console.log(`  ${txt.warning('Usage:')} p quick <agent1> <agent2> [--task "<description>"]`);
              break;
            }
            await this.spawnQuick(agents, task);
            break;
          }
          case 'group': {
            const groupId = spawnArgs[0];
            if (!groupId) {
              console.log(`  ${txt.warning('Usage:')} p group <group-id>`);
              break;
            }
            await this.spawnGroup(groupId);
            break;
          }
          case 'auto': {
            const goal = spawnArgs.join(' ');
            if (!goal) {
              console.log(`  ${txt.warning('Usage:')} p auto "<goal description>"`);
              break;
            }
            await this.spawnAuto(goal);
            break;
          }
          case 'groups': {
            await this.spawnListGroups();
            break;
          }
          case 'strategies': {
            await this.spawnCoordStrategies();
            break;
          }
          default:
            console.log(`  ${txt.warning("Unknown spawn command:")} ${spawnCmd}`);
            console.log(`  ${txt.muted('Available:')} quick, group, auto, groups, strategies`);
        }
        break;
      case 'f': case 'font':
        await this.fontList();
        break;
      case 'e': case 'ecc':
        await this.eccStatus();
        break;
      case 'd': case 'display':
        await this.themeSettings();
        break;
      case 'status':
        await this.status();
        break;
      case 'doctor':
        await this.systemDoctor();
        break;
      case 'help':
        await this.about();
        break;
      case 'q': case 'quit': case 'exit':
        console.log(`\n  ${txt.warning('Shutting down AURA...')}\n`);
        process.exit(0);
      default:
        console.log(`  ${txt.warning('Unknown command. Type help for available commands.')}`);
    }

    // Show menu again
    setTimeout(() => { this.promptInput().catch(() => {}); }, 1000);
  }

  // ─── Utilities ─────────────────────────────────────────────────────

  private formatUptime(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    return `${minutes}m ${seconds % 60}s`;
  }

  // ─── Model / Ollama Commands ────────────────────────────────────────

  async modelStatus(): Promise<void> {
    const ollama = getOllamaProvider();
    const env = loadEnvironment();

    console.log();
    console.log(subsystemBanner('MODEL PROVIDERS'));
    console.log();

    // AI providers
    console.log(`  ${txt.bold('Cloud Providers:')}`);
    console.log(`    ${env.anthropic.available ? txt.success(` ${CHECK} `) : txt.muted(' ○ ')} ${chalk.bold('Anthropic')} ${txt.muted(env.anthropic.available ? 'API key configured' : 'Not configured')}`);
    console.log(`    ${env.openai.available ? txt.success(` ${CHECK} `) : txt.muted(' ○ ')} ${chalk.bold('OpenAI')}     ${txt.muted(env.openai.available ? 'API key configured' : 'Not configured')}`);
    console.log(`    ${env.gemini.available ? txt.success(` ${CHECK} `) : txt.muted(' ○ ')} ${chalk.bold('Google AI')}   ${txt.muted(env.gemini.available ? 'API key configured' : 'Not configured')}`);
    console.log(`    ${env.openrouter.available ? txt.success(` ${CHECK} `) : txt.muted(' ○ ')} ${chalk.bold('OpenRouter')}  ${txt.muted(env.openrouter.available ? 'API key configured' : 'Not configured')}`);
    console.log(`    ${env.groq.available ? txt.success(` ${CHECK} `) : txt.muted(' ○ ')} ${chalk.bold('GroqCloud')}  ${txt.muted(env.groq.available ? 'API key configured' : 'Not configured')}`);

    console.log();
    console.log(`  ${txt.bold('Local LLMs (Ollama):')}`);
    if (ollama.isAvailable()) {
      console.log(`    ${txt.success(` ${CHECK} `)} ${chalk.bold('Ollama')} ${txt.muted(`running at ${ollama.getBaseUrl()}`)}`);
      const localModels = await ollama.listAvailableModels();
      if (localModels.length > 0) {
        for (const model of localModels) {
          console.log(`      ${txt.primary('▸')} ${chalk.bold(model)}`);
        }
      } else {
        console.log(`      ${txt.muted('No models pulled yet. Run')} ${txt.primary('aura model pull <name>')}`);
      }
    } else {
      console.log(`    ${txt.muted(' ○ ')} ${chalk.bold('Ollama')} ${txt.muted('Not running at')} ${ollama.getBaseUrl()}`);
      console.log(`      ${txt.muted('Install Ollama from https://ollama.com and run')} ${txt.primary('ollama serve')}`);
    }
    console.log();
  }

  async modelPull(modelName: string): Promise<void> {
    const ollama = getOllamaProvider();
    console.log();
    console.log(`  ${ARROW} ${txt.bold('Pulling model:')} ${txt.primary(modelName)}`);
    console.log();

    if (!ollama.isAvailable()) {
      console.log(`  ${txt.error(` ${CROSS} `)} Ollama is not running. Start it with ${txt.primary('ollama serve')}`);
      console.log();
      return;
    }

    console.log(`  ${txt.muted('This may take a while depending on model size...')}`);
    const success = await ollama.pullModel(modelName);

    if (success) {
      console.log(`  ${txt.success(` ${CHECK} `)} Model ${chalk.bold(modelName)} pulled successfully`);
    } else {
      console.log(`  ${txt.error(` ${CROSS} `)} Failed to pull ${modelName}. Check the name and try again.`);
    }
    console.log();
  }

  async modelSwitch(provider: string, model?: string): Promise<void> {
    console.log();
    console.log(`  ${ARROW} ${txt.bold('Switching to:')} ${txt.primary(provider)}${model ? ` / ${model}` : ''}`);
    console.log();
    console.log(`  ${txt.muted('This would update the active model configuration.')}`);
    console.log(`  ${txt.muted('Use')} ${txt.primary('aura model')} ${txt.muted('to see available providers and models.')}`);
    console.log();
  }

  // ─── Theme Commands ──────────────────────────────────────────────────

  async themeList(): Promise<void> {
    const settings = getSettings();
    const themes = settings.listThemes();

    console.log();
    console.log(subsystemBanner('THEMES'));
    console.log();

    for (const theme of themes) {
      const marker = theme.current ? txt.primary('→') : ' ';
      console.log(`  ${marker} ${chalk.bold(theme.name)}${theme.current ? txt.muted(' (active)') : ''}`);
    }

    console.log();
    console.log(`  ${txt.muted('Apply a theme:')} ${txt.primary('aura theme apply <name>')}`);
    console.log(`  ${txt.muted('Customize:')}      ${txt.primary('aura theme customize --primary #ff0000')}`);
    console.log();
  }

  async themeApply(themeName: string): Promise<void> {
    const settings = getSettings();
    const success = settings.applyTheme(themeName);

    console.log();
    if (success) {
      console.log(`  ${txt.success(` ${CHECK} `)} Applied theme: ${chalk.bold(settings.theme.name)}`);
      console.log();
      console.log(panelBox(settings.displaySettings().join('\n'), 'Current Theme'));
    } else {
      console.log(`  ${txt.error(` ${CROSS} `)} Theme '${themeName}' not found.`);
      console.log(`  ${txt.muted('Available themes:')} ${txt.primary(settings.getThemeNames().join(', '))}`);
    }
    console.log();
  }

  async themeCustomize(options: Record<string, string>): Promise<void> {
    const settings = getSettings();
    const palette: Record<string, string> = {};

    for (const [key, value] of Object.entries(options)) {
      if (['primary', 'secondary', 'accent', 'success', 'warning', 'error', 'muted', 'background', 'surface', 'border'].includes(key)) {
        palette[key] = value.startsWith('#') ? value : `#${value}`;
      }
    }

    if (Object.keys(palette).length === 0) {
      console.log(`  ${txt.warning(` ${WARN} `)} No valid palette options provided.`);
      console.log(`  ${txt.muted('Usage:')} ${txt.primary('aura theme customize --primary #ff0000 --secondary #00ff00')}`);
      console.log();
      return;
    }

    settings.customizeTheme(palette as any);

    console.log();
    console.log(`  ${txt.success(` ${CHECK} `)} Theme customized`);
    console.log();
    console.log(panelBox(settings.displaySettings().join('\n'), 'Custom Theme'));
    console.log();
  }

  async themeReset(): Promise<void> {
    const settings = getSettings();
    settings.reset();

    console.log();
    console.log(`  ${txt.success(` ${CHECK} `)} Settings reset to defaults`);
    console.log();
    console.log(panelBox(settings.displaySettings().join('\n'), 'Default Settings'));
    console.log();
  }

  async themeSettings(): Promise<void> {
    const settings = getSettings();

    console.log();
    console.log(subsystemBanner('SETTINGS'));
    console.log();
    console.log(panelBox(settings.displaySettings().join('\n'), 'Current Settings'));
    console.log();
  }

  // ─── Spawn / Multi-Agent Commands ────────────────────────────────────

  async spawnQuick(agents: string[], task: string): Promise<void> {
    console.log();
    console.log(`  ${POWER} ${txt.bold('Quick Spawn:')} ${agentList(agents)}`);
    console.log(`  ${txt.muted('Task:')} ${task}`);
    console.log();

    const results = await this.orch.spawner.spawnQuick(
      agents.map((a) => ({ agentType: a, task }))
    );

    this.printSpawnResults(results);
  }

  async spawnGroup(groupName: string): Promise<void> {
    const group = this.orch.coordinator.groupsRegistry.get(groupName);
    if (!group) {
      console.log(`  ${txt.error(` ${CROSS} `)} Group '${groupName}' not found.`);
      console.log(`  ${txt.muted('Available groups:')} ${txt.primary(this.orch.coordinator.groupsRegistry.list().map((g) => g.id).join(', '))}`);
      return;
    }

    console.log();
    console.log(subsystemBanner(`SPAWN GROUP: ${group.name.toUpperCase()}`));
    console.log(`  ${txt.muted(group.description)}`);
    console.log(`  ${txt.label('Members')}${group.members.join(', ')}`);
    console.log(`  ${txt.label('Mode')}${group.executionMode}`);
    console.log();

    const results = await this.orch.spawner.spawnGroup(group);

    this.printSpawnResults(results);
  }

  async spawnAuto(goal: string): Promise<void> {
    console.log();
    console.log(`  ${POWER} ${txt.bold('Auto-Coordinate:')} ${txt.primary(goal)}`);
    console.log();

    const results = await this.orch.coordinator.autoCoordinate(goal);

    this.printSpawnResults(results);
  }

  async spawnListGroups(): Promise<void> {
    const groups = this.orch.coordinator.groupsRegistry.list();

    console.log();
    console.log(subsystemBanner('AGENT GROUPS'));
    console.log();

    for (const group of groups) {
      console.log(panelBox(`
  ${txt.bold(group.name)} ${txt.muted(`(${group.executionMode})`)}

  ${txt.muted(group.description)}

  ${txt.label('ID')}${txt.code(group.id)}
  ${txt.label('Members')}${group.members.length} agents
  ${txt.label('Mode')}${txt.status(group.executionMode)}
  ${txt.label('Fallback')}${group.fallbackStrategy || 'none'}

  ${txt.muted('Members:')}
  ${group.members.map((m) => `    ${txt.primary('▸')} ${chalk.bold(m)}`).join('\n')}
    `, group.id));
    }

    console.log();

    // Spawn sub-command usage
    console.log(divider('─', 45));
    console.log(`  ${txt.bold('Spawn Commands:')}`);
    console.log(`    ${txt.primary('p')}                    ${txt.muted('List agent groups')}`);
    console.log(`    ${txt.primary('p quick <a1> <a2>')}    ${txt.muted('Quick spawn agents [--task "..."]')}`);
    console.log(`    ${txt.primary('p group <id>')}          ${txt.muted('Spawn a pre-defined group')}`);
    console.log(`    ${txt.primary('p auto "<goal>"')}       ${txt.muted('Auto-coordinate agents for a goal')}`);
    console.log(`    ${txt.primary('p groups')}              ${txt.muted('List all agent groups again')}`);
    console.log(`    ${txt.primary('p strategies')}          ${txt.muted('Show coordination strategies')}`);
    console.log(divider('─', 45));
    console.log(`  ${txt.muted('Examples:')}`);
    console.log(`    ${txt.dim('p quick coder planner --task "Build a login page"')}`);
    console.log(`    ${txt.dim('p group frontend-team')}`);
    console.log(`    ${txt.dim('p auto "Deploy to production"')}`);
    console.log();
  }

  async spawnCoordStrategies(): Promise<void> {
    console.log();
    console.log(subsystemBanner('COORDINATION STRATEGIES'));
    console.log();
    console.log(`  ${txt.bold('broadcast')}       ${txt.muted('All agents work in parallel on the same objective')}`);
    console.log(`  ${txt.bold('round-robin')}     ${txt.muted('Each agent takes a turn sequentially, passing context')}`);
    console.log(`  ${txt.bold('leader-follower')} ${txt.muted('Leader plans, followers execute in parallel')}`);
    console.log(`  ${txt.bold('consensus')}       ${txt.muted('Independent work, then synthesis into unified result')}`);
    console.log(`  ${txt.bold('auction')}         ${txt.muted('Agents bid/propose, best proposal selected')}`);
    console.log();
    console.log(`  ${txt.muted('Usage:')}`);
    console.log(`    ${txt.primary('aura spawn quick <agent1> <agent2> -- "<task>"')}`);
    console.log(`    ${txt.primary('aura spawn group <group-id>')}`);
    console.log(`    ${txt.primary('aura spawn auto "<goal>"')}`);
    console.log();
  }

  // ─── Spawn Results Display ──────────────────────────────────────────

  private printSpawnResults(results: { taskId: string; agentType: string; status: string; output: unknown; duration: number; error?: string }[]): void {
    const successCount = results.filter((r) => r.status === 'success').length;
    const failCount = results.filter((r) => r.status === 'failure').length;
    const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);

    console.log(divider('─', 50));
    for (const result of results) {
      const icon = result.status === 'success' ? txt.success(` ${CHECK} `) : txt.error(` ${CROSS} `);
      const durationStr = result.duration > 1000 ? `${(result.duration / 1000).toFixed(1)}s` : `${result.duration}ms`;
      console.log(`  ${icon} ${chalk.bold(result.agentType.padEnd(18))} ${txt.muted(durationStr)}`);
      if (result.error) {
        console.log(`     ${txt.error(result.error)}`);
      }
    }
    console.log(divider('─', 50));
    console.log(`  ${txt.bold('Results')}: ${successCount} succeeded, ${failCount} failed, ${results.length} total (${(totalDuration / 1000).toFixed(1)}s)`);
    console.log();
  }

  // ─── ECC Import Commands ────────────────────────────────────────────

  async eccImport(): Promise<void> {
    console.log();
    console.log(`  ${POWER} ${txt.bold('ECC Import:')} ${txt.muted('Everything Claude Code repository')}`);
    console.log();

    if (!detectECCRepo()) {
      console.log(`  ${txt.warning(` ${WARN} `)} ECC repo not found at /tmp/everything-claude-code`);
      console.log(`  ${txt.muted('Auto-cloning repository...')}`);
      console.log();

      const { execSync } = await import('child_process');
      try {
        execSync('git clone https://github.com/affaan-m/everything-claude-code.git /tmp/everything-claude-code', {
          stdio: 'pipe',
          timeout: 60000,
        });
        console.log(`  ${txt.success(` ${CHECK} `)} Repository cloned successfully`);
      } catch (cloneErr) {
        console.log(`  ${txt.error(` ${CROSS} `)} Failed to clone repository.`);
        console.log(`  ${txt.muted('Clone it manually:')} ${txt.primary('git clone https://github.com/affaan-m/everything-claude-code.git /tmp/everything-claude-code')}`);
        console.log();
        return;
      }
      console.log();
    }

    const { agentConfigs, skillContents, commands, report } = runECCImport();
    this.eccLastImport = { agentConfigs: agentConfigs as any, skillContents, commands, report };

    // Pre-load ECC classes
    let ECCAgentClass: typeof import('../../integrations/ecc-importer/ecc-agent.js').ECCAgent;
    let ECCSkillClass: typeof import('../../integrations/ecc-importer/ecc-skill.js').ECCSkill;
    try {
      const eccAgentModule = await import('../../integrations/ecc-importer/ecc-agent.js');
      const eccSkillModule = await import('../../integrations/ecc-importer/ecc-skill.js');
      ECCAgentClass = eccAgentModule.ECCAgent;
      ECCSkillClass = eccSkillModule.ECCSkill;
    } catch (e) {
      console.log(`  ${txt.error(` ${CROSS} `)} Failed to load ECC wrapper classes: ${(e as Error).message}`);
      console.log();
      return;
    }

    // Wire imported agents into the AgentManager so they're spawnable
    let registeredAgents = 0;
    for (const config of agentConfigs) {
      try {
        const context: import('../../agents/agent.js').AgentContext = {
          config: {
            ...config,
            id: config.id || `ecc-${config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
            role: (config.role || 'custom') as any,
          },
          eventBus: this.orch.eventBus,
          memory: this.orch.memory,
          tools: this.orch.toolRouter,
          ai: this.orch.ai,
        };
        const agent = new ECCAgentClass(context, config);
        this.orch.agentManager.registerCustom(agent);
        registeredAgents++;
      } catch (e) {
        console.log(`  ${txt.warning(' ⚠')} Failed to register agent '${config.name}': ${(e as Error).message}`);
      }
    }

    // Wire imported skills into the SkillRegistry
    let registeredSkills = 0;
    for (const skill of skillContents) {
      try {
        const eccSkill = new ECCSkillClass(skill.name, skill.description, skill.content);
        this.orch.skills.register(eccSkill);
        registeredSkills++;
      } catch (e) {
        console.log(`  ${txt.warning(' ⚠')} Failed to register skill '${skill.name}': ${(e as Error).message}`);
      }
    }

    console.log();
    console.log(`  ${txt.success(` ${CHECK} `)} ${registeredAgents} agents registered in AgentManager`);
    console.log(`  ${txt.success(` ${CHECK} `)} ${registeredSkills} skills registered in SkillRegistry`);
    console.log();
    console.log(subsystemBanner('ECC IMPORT COMPLETE'));
    console.log();
    console.log(panelBox(`
  ${txt.label('Agents')}${txt.bold(String(report.agents.imported))}${txt.muted(` / ${report.agents.total} total`)}, ${report.agents.failed.length > 0 ? txt.error(`${report.agents.failed.length} failed`) : txt.success('0 failed')}
  ${txt.label('Skills')}${txt.bold(String(report.skills.imported))}${txt.muted(` / ${report.skills.total} total`)}, ${report.skills.failed.length > 0 ? txt.error(`${report.skills.failed.length} failed`) : txt.success('0 failed')}
  ${txt.label('Commands')}${txt.bold(String(report.commands.imported))}${txt.muted(` / ${report.commands.total} total`)}, ${report.commands.failed.length > 0 ? txt.error(`${report.commands.failed.length} failed`) : txt.success('0 failed')}
  ${txt.label('Duration')}${txt.bold(`${report.duration}ms`)}
  ${txt.label('Total Imported')}${txt.primary(String(report.agents.imported + report.skills.imported + report.commands.imported))}
    `, 'ECC Import'));
    console.log();
  }

  async eccStatus(): Promise<void> {
    console.log();
    console.log(subsystemBanner('ECC STATUS'));
    console.log();

    if (!detectECCRepo()) {
      console.log(`  ${txt.warning(` ${WARN} `)} ECC repo not available at /tmp/everything-claude-code`);
      console.log(`  ${txt.muted('Run')} ${txt.primary('aura ecc import')} ${txt.muted('to clone and import.')}`);
      console.log();
      return;
    }

    if (!this.eccLastImport) {
      console.log(`  ${txt.muted('ECC repo detected but not imported yet.')}`);
      console.log(`  ${txt.muted('Run')} ${txt.primary('aura ecc import')} ${txt.muted('to import assets.')}`);
      console.log();
      return;
    }

    const r = this.eccLastImport.report!;
    console.log(panelBox(`
  ${txt.label('Repository')}${txt.code('/tmp/everything-claude-code')}
  ${txt.label('Agents')}${txt.bold(String(r.agents.imported))}${txt.muted(` / ${r.agents.total} parsed`)}
  ${txt.label('Skills')}${txt.bold(String(r.skills.imported))}${txt.muted(` / ${r.skills.total} parsed`)}
  ${txt.label('Commands')}${txt.bold(String(r.commands.imported))}${txt.muted(` / ${r.commands.total} parsed`)}
  ${txt.label('Last Import')}${txt.muted(`${r.duration}ms`)}
  ${txt.label('Total Assets')}${txt.primary(String(r.agents.imported + r.skills.imported + r.commands.imported))}
    `, 'ECC Status'));

    if (r.agents.failed.length > 0) {
      console.log(`  ${txt.warning('Failed agent files:')} ${r.agents.failed.slice(0, 5).join(', ')}${r.agents.failed.length > 5 ? '...' : ''}`);
    }
    if (r.skills.failed.length > 0) {
      console.log(`  ${txt.warning('Failed skill files:')} ${r.skills.failed.slice(0, 5).join(', ')}${r.skills.failed.length > 5 ? '...' : ''}`);
    }
    console.log();
  }

  async eccListAgents(): Promise<void> {
    console.log();
    console.log(subsystemBanner('ECC AGENTS'));
    console.log();

    if (!this.eccLastImport) {
      console.log(`  ${txt.muted('No ECC import data. Run')} ${txt.primary('aura ecc import')}${txt.muted(' first.')}`);
      console.log();
      return;
    }

    const agents = this.eccLastImport.agentConfigs;
    if (agents.length === 0) {
      console.log(`  ${txt.muted('No agents found in ECC repository.')}`);
      console.log();
      return;
    }

    for (const agent of agents) {
      console.log(panelBox(`
  ${txt.bold(agent.name)} ${txt.muted(`v${agent.version}`)}

  ${txt.muted(agent.description.slice(0, 120))}

  ${txt.label('ID')}${txt.code(agent.id)}
  ${txt.label('Role')}${txt.status(agent.role)}
  ${txt.label('Model')}${txt.code(agent.model)}
  ${txt.label('Capabilities')}${txt.muted(agent.capabilities.join(', ') || 'none')}
  ${txt.label('Tools')}${txt.muted(String(agent.tools.length))}
    `, agent.name));
    }

    console.log(`  ${txt.muted(`Showing ${agents.length} imported agents`)}`);
    console.log();
  }

  async eccListSkills(): Promise<void> {
    console.log();
    console.log(subsystemBanner('ECC SKILLS'));
    console.log();

    if (!this.eccLastImport) {
      console.log(`  ${txt.muted('No ECC import data. Run')} ${txt.primary('aura ecc import')}${txt.muted(' first.')}`);
      console.log();
      return;
    }

    const skills = this.eccLastImport.skillContents;
    if (skills.length === 0) {
      console.log(`  ${txt.muted('No skills found in ECC repository.')}`);
      console.log();
      return;
    }

    for (const skill of skills) {
      const preview = skill.content.replace(/^---[\s\S]*?---\n?/, '').trim().slice(0, 100);
      console.log(panelBox(`
  ${txt.bold(skill.name)}

  ${txt.muted(skill.description)}

  ${txt.label('Content')}${txt.muted(`${skill.content.length} chars`)}
  ${txt.label('Preview')}${txt.dim(preview + '...')}
    `, skill.name));
    }

    console.log(`  ${txt.muted(`Showing ${skills.length} imported skills`)}`);
    console.log();
  }

  // ─── Font Commands ──────────────────────────────────────────────────

  async fontList(): Promise<void> {
    console.log();
    console.log(subsystemBanner('FIGLET FONTS'));
    console.log();

    const settings = getSettings();
    const currentFont = settings.font;

    // Try to load figlet fonts (optional 21MB dep)
    let fontNames: string[] | null = await getFigletFonts();

    if (!fontNames) {
      console.log(`  ${txt.warning(` ${WARN} `)} figlet not installed. Install it for font previews:`);
      console.log(`    ${txt.primary('npm install -g figlet')}`);
      console.log();
      console.log(`  ${txt.muted('Current font:')} ${chalk.bold(currentFont)}`);
      console.log(`  ${txt.muted('The subsystem banner will use the inline fallback.')}`);
      console.log();
      return;
    }

    const sorted = fontNames.sort();

    console.log(`  ${txt.bold(`${sorted.length} fonts available`)}  ${txt.muted(`Current: ${currentFont}`)}`);
    console.log();

    // Show in columns of 4
    const cols = 4;
    for (let i = 0; i < sorted.length; i += cols) {
      const row = sorted.slice(i, i + cols).map((f) => {
        const marker = f === currentFont ? txt.primary('→') : ' ';
        return `${marker} ${f.padEnd(20)}`;
      });
      console.log(`  ${row.join('')}`);
    }

    console.log();
    console.log(`  ${txt.muted('Usage:')} ${txt.primary('aura font apply <name>')}`);
    console.log(`  ${txt.muted('Preview:')} ${txt.primary('aura font preview "<text>"')}`);
    console.log();
  }

  async fontApply(fontName: string): Promise<void> {
    const settings = getSettings();

    // Try to load figlet (optional 21MB dep)
    const fonts = await getFigletFonts();

    if (!fonts) {
      console.log(`  ${txt.warning(` ${WARN} `)} figlet not installed. Install it for font management:`);
      console.log(`    ${txt.primary('npm install -g figlet')}`);
      console.log();
      settings.setFont(fontName);
      console.log(`  ${txt.success(` ${CHECK} `)} Font set to: ${chalk.bold(fontName)}`);
      console.log();
      return;
    }

    // Validate font exists
    const isValid = fonts.some((f) => f.toLowerCase() === fontName.toLowerCase());

    if (!isValid) {
      console.log(`  ${txt.warning(` ${WARN} `)} Font '${fontName}' not found. Use ${txt.primary('aura font list')} to see available fonts.`);
      console.log();
      return;
    }

    settings.setFont(fontName);

    console.log();
    console.log(`  ${txt.success(` ${CHECK} `)} Font set to: ${chalk.bold(fontName)}`);
    console.log();

    // Show preview
    const preview = await renderFigletText('AURA', fontName);
    if (preview) {
      console.log(hologramGrad(preview));
    } else {
      console.log(`  ${txt.muted('Preview not available for this font.')}`);
    }
    console.log();
  }

  async fontPreview(text: string = 'Hello AURA', fontName?: string): Promise<void> {
    const settings = getSettings();
    const font = fontName || settings.font;

    console.log();
    console.log(subsystemBanner('FONT PREVIEW'));
    console.log(`  ${txt.label('Font')}${chalk.bold(font)}`);
    console.log(`  ${txt.label('Text')}${txt.muted(text)}`);
    console.log();

    const rendered = await renderFigletText(text, font);
    if (rendered) {
      console.log(hologramGrad(rendered));
    } else {
      console.log(`  ${txt.error(` ${CROSS} `)} figlet not installed or could not render. Install it:`);
      console.log(`    ${txt.primary('npm install -g figlet')}`);
      console.log(`  ${txt.muted('Use inline fallback (default) for subsystem banners.')}`);
    }

    console.log();
  }

  // ─── Theme Preview ───────────────────────────────────────────────────

  async themePreview(): Promise<void> {
    const settings = getSettings();
    const themes = settings.listThemesWithPalette();

    console.log();
    console.log(subsystemBanner('THEME PREVIEW'));
    console.log();

    for (const themeEntry of themes) {
      const marker = themeEntry.current ? txt.primary('→') : ' ';
      const p = themeEntry.palette;

      console.log(`  ${marker} ${chalk.bold(themeEntry.name)}${themeEntry.current ? txt.muted(' (active)') : ''}`);

      // ── Sample UI Panel ────────────────────────────────────────────
      const headerBg = p.background;
      const sampleLines = [
        `  ${chalk.hex(p.primary)('⚡')} ${chalk.hex(p.primary).bold('AURA SYSTEM')}   ${chalk.bgHex(p.success).hex(headerBg).bold(' ● OPERATIONAL ')}`,
        '',
        `  ${chalk.hex(p.muted)('Agents')}  ${chalk.hex(p.primary).bold('12')}   ` +
        `${chalk.hex(p.muted)('Tasks')}  ${chalk.hex(p.success).bold('1,847')}   ` +
        `${chalk.hex(p.muted)('Memory')}  ${chalk.hex(p.warning).bold('76%')}   ` +
        `${chalk.hex(p.muted)('Uptime')}  ${chalk.hex(p.secondary).bold('14d')}`,
        '',
        `  ${chalk.hex(p.muted)('Progress')}  ` +
        `${chalk.hex(p.primary)('████████████')}${chalk.hex(p.muted)('░░░░░')}  ` +
        `${chalk.hex(p.primary).bold('68%')}`,
        '',
        `  ${chalk.hex(p.muted)('Deployments')}  ` +
        `${chalk.hex(p.success).bold('4')} ${chalk.hex(p.muted)('succeeded')}  ` +
        `${chalk.hex(p.error).bold('1')} ${chalk.hex(p.muted)('failed')}  ` +
        `${chalk.hex(p.warning).bold('2')} ${chalk.hex(p.muted)('pending')}`,
        '',
        `  ${chalk.bgHex(p.primary).hex(p.background).bold(' DEPLOY ')}  ` +
        `${chalk.bgHex(p.secondary).hex(p.background).bold(' MONITOR ')}  ` +
        `${chalk.bgHex(p.accent).hex(p.background).bold(' CONFIGURE ')}`,
      ].join('\n');

      console.log(boxen(sampleLines, {
        padding: { top: 0, bottom: 0, left: 1, right: 1 },
        margin: { left: 4 },
        borderStyle: 'round',
        borderColor: p.border as any,
      }));

      // ── Color Key ──────────────────────────────────────────────────
      const swatches = ['primary', 'secondary', 'accent', 'success', 'warning', 'error', 'muted', 'background']
        .map((k) => `${chalk.hex(p[k as keyof typeof p])('███')} ${txt.dim(k)}`);
      console.log(`     ${swatches.join('  ')}`);
      console.log();
    }

    console.log(`  ${txt.muted('Usage:')} ${txt.primary('aura theme apply <name>')}  ${txt.muted('|')}  ${txt.primary('aura theme customize --primary #ff0000')}`);
    console.log();
  }

  // ─── Enhanced Model Commands ─────────────────────────────────────────-

  async modelList(): Promise<void> {
    const ollama = getOllamaProvider();

    console.log();
    console.log(subsystemBanner('ALL MODELS'));
    console.log();

    const supported = ollama.listSupportedModels();

    // Group by type
    const localModels = supported.filter((m) => m.type === 'local');
    const cloudModels = supported.filter((m) => m.type === 'cloud');

    console.log(`  ${txt.bold('Local Models (Ollama):')}`);
    console.log();

    if (ollama.isAvailable()) {
      const installedModels = await ollama.listLocalModels();

      for (const model of localModels) {
        const isInstalled = installedModels.some((m) => m.startsWith(model.name));
        const installed = isInstalled ? txt.success(` ${CHECK} installed`) : txt.muted(' not pulled');
        console.log(`  ${txt.primary('▸')} ${chalk.bold(model.name.padEnd(20))} ${txt.muted(model.description.padEnd(40))} ${installed}`);
        console.log(`    ${txt.dim(`Context: ${model.contextWindow.toLocaleString()} tokens`)}`);
      }

      // Also show installed models not in the supported list
      const customInstalled = installedModels.filter((m) => !localModels.some((lm) => lm.name === m));
      if (customInstalled.length > 0) {
        console.log();
        console.log(`  ${txt.muted('Custom installed models:')}`);
        for (const m of customInstalled) {
          console.log(`    ${txt.primary('▸')} ${chalk.bold(m)}`);
        }
      }
    } else {
      for (const model of localModels) {
        console.log(`  ${txt.primary('▸')} ${chalk.bold(model.name.padEnd(20))} ${txt.muted(model.description.padEnd(40))} ${txt.warning(` ${CROSS} Ollama not running`)}`);
      }
      console.log();
      console.log(`  ${txt.muted('Install Ollama from https://ollama.com and run:')} ${txt.primary('ollama serve')}`);
    }

    console.log();
    console.log(`  ${txt.bold('Cloud Models:')}`);
    console.log();

    for (const model of cloudModels) {
      const providerName = model.endpoint.includes('openrouter') ? 'OpenRouter' : 'Groq';
      console.log(`  ${txt.secondary('▸')} ${chalk.bold(model.name.padEnd(20))} ${txt.muted(model.description.padEnd(40))} ${txt.code(providerName)}`);
      console.log(`    ${txt.dim(`Context: ${model.contextWindow.toLocaleString()} tokens`)}`);
    }

    console.log();
    console.log(`  ${txt.muted('Total:')} ${localModels.length + cloudModels.length} models (${localModels.length} local, ${cloudModels.length} cloud)`);
    console.log();
  }

  async modelInfo(modelName: string): Promise<void> {
    const ollama = getOllamaProvider();

    console.log();
    console.log(subsystemBanner('MODEL INFO'));
    console.log();

    const info = ollama.modelInfo(modelName);

    if (info) {
      console.log(panelBox(`
  ${txt.bold(info.name)}

  ${txt.muted(info.description)}

  ${txt.label('Type')}${txt.status(info.type)}
  ${txt.label('Context Window')}${txt.bold(`${info.contextWindow.toLocaleString()} tokens`)}
  ${txt.label('Endpoint')}${txt.code(info.endpoint)}
    `, info.name));
    }

    // Try to get local model details
    if (ollama.isAvailable()) {
      const localModels = await ollama.listLocalModels();
      const matchingLocal = localModels.find((m) => m.includes(modelName));

      if (matchingLocal) {
        try {
          const details = await ollama.showModelDetails(matchingLocal);
          if (details) {
            console.log(panelBox(`
  ${txt.bold(matchingLocal)} ${txt.muted('(local Ollama model)')}

  ${txt.label('Details')}${txt.muted(JSON.stringify(details, null, 2).slice(0, 300))}
    `, 'Local Details'));
          }
        } catch {
          // Show model info not available
        }
      }
    }

    if (!info) {
      console.log(`  ${txt.warning(` ${WARN} `)} Model '${modelName}' not found in supported list.`);
      console.log(`  ${txt.muted('Use')} ${txt.primary('aura model list')} ${txt.muted('to see all supported models.')}`);
    }

    console.log();
  }

  // ─── Display Settings Commands ───────────────────────────────────────

  async settingsCompact(enabled: boolean): Promise<void> {
    const settings = getSettings();
    settings.setCompactMode(enabled);

    console.log();
    console.log(`  ${txt.success(` ${CHECK} `)} Compact mode ${enabled ? txt.bold('enabled') : txt.bold('disabled')}`);
    console.log();
    console.log(panelBox(settings.displaySettings().slice(0, 8).join('\n'), 'Display Settings'));
    console.log();
  }

  async settingsAnimations(enabled: boolean): Promise<void> {
    const settings = getSettings();
    settings.setAnimations(enabled);

    console.log();
    console.log(`  ${txt.success(` ${CHECK} `)} Animations ${enabled ? txt.bold('enabled') : txt.bold('disabled')}`);
    console.log();
    console.log(panelBox(settings.displaySettings().slice(0, 8).join('\n'), 'Display Settings'));
    console.log();
  }

  async settingsTimestamps(enabled: boolean): Promise<void> {
    const settings = getSettings();
    settings.setShowTimestamps(enabled);

    console.log();
    console.log(`  ${txt.success(` ${CHECK} `)} Timestamps ${enabled ? txt.bold('enabled') : txt.bold('disabled')}`);
    console.log();
    console.log(panelBox(settings.displaySettings().slice(0, 8).join('\n'), 'Display Settings'));
    console.log();
  }

  async settingsFontSize(size: string): Promise<void> {
    const validSizes = ['small', 'medium', 'large'];
    const sizeLower = size.toLowerCase();

    if (!validSizes.includes(sizeLower)) {
      console.log(`  ${txt.warning(` ${WARN} `)} Invalid font size: '${size}'. Valid options: ${validSizes.join(', ')}`);
      console.log();
      return;
    }

    const settings = getSettings();
    settings.setFontSize(sizeLower as 'small' | 'medium' | 'large');

    console.log();
    console.log(`  ${txt.success(` ${CHECK} `)} Font size set to: ${chalk.bold(sizeLower)}`);
    console.log();
    console.log(panelBox(settings.displaySettings().slice(0, 8).join('\n'), 'Display Settings'));
    console.log();
  }

    // ─── Utilities ─────────────────────────────────────────────────────

  private formatDuration(ms: number): string {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
  }
}
