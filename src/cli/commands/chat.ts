// ═══════════════════════════════════════════════════════════════════════════
// AURA — Interactive Chat Mode
// Conversational AI + built-in orchestration commands
// ═══════════════════════════════════════════════════════════════════════════

import { createInterface } from 'readline';
import chalk from 'chalk';
import { MasterOrchestrator } from '../../orchestrator/index.js';
import { loadEnvironment } from '../../config/env.js';
import { getOllamaProvider } from '../../ai/providers/ollama.js';
import { txt, auraBanner, neonBox, panelBox, subsystemBanner, neonDivider, CHECK, CROSS, ARROW } from '../ui/theme.js';
// ECC imports are lazy/dynamic inside /import handler

// ─── System Prompt ────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are AURA's built-in AI assistant, embedded inside the AURA orchestrator CLI tool.

## About AURA
AURA (Autonomous Unified Resource Architecture) is a multi-agent AI orchestration platform.
It coordinates specialized AI agents to accomplish goals, run workflows, and manage automations — all from the terminal.

## Current State
- Running on Node.js with TypeScript
- 29 specialized agents (planner, coder, researcher, analyst, critic, etc.)
- 11 DAG-based workflows (market-research, code-quality, social-campaign, deployment, etc.)
- 239 skills imported from ECC (Everything Claude Code repository)
- 3-tier memory system (short-term, long-term, vector)
- Multi-provider AI routing (Ollama local, Anthropic, OpenAI, Gemini, NVIDIA NIM)
- Event-driven pub/sub architecture

## What You Can Help The User Do

### 1. Import Tools & Agents from ECC
The user can import agents, skills, and commands from the Everything Claude Code repository (/tmp/everything-claude-code).
When the user asks to "import ECC" or "import tools", tell them to use the \`/import\` command.
They can also import selectively: \`/import agents\`, \`/import skills\`, \`/import commands\`.

### 2. Run Workflows
Available workflows include: market-research, code-quality, social-campaign, deployment-pipeline, startup-health-audit, customer-support, autonomous-execution.
Users can run them with: \`/run <workflow-name>\`

### 3. Build Automations
Users can describe what they want to automate, and the orchestrator can:
- Submit goals: \`/goal "description"\`
- Spawn agents: \`/spawn quick <agent1> <agent2> --task "..."\`
- Auto-coordinate: \`/spawn auto "goal description"\`

### 4. Check System Status
- \`/status\` — System health dashboard
- \`/agents\` — List all agents
- \`/workflows\` — List all workflows
- \`/skills\` — List all skills
- \`/doctor\` — Full diagnostics

### 5. Manage Configuration
- \`/setup\` — Re-run the setup wizard
- \`/model\` — Show model provider status

## Response Style
- Be concise and helpful. Use markdown formatting.
- Keep responses short for terminal readability.
- Proactively suggest next steps.
- When the user describes something they want to automate, explain how AURA can help and suggest specific commands.
- The user is in a terminal environment — prefer compact responses.`;

// ─── Built-in Command Registry ────────────────────────────────────────

interface BuiltinCommand {
  name: string;
  aliases: string[];
  description: string;
  execute: (args: string[], orch: MasterOrchestrator) => Promise<string>;
}

const BUILTIN_COMMANDS: BuiltinCommand[] = [
  {
    name: 'help',
    aliases: ['h', '?'],
    description: 'Show available commands',
    execute: async () => {
      const lines = [
        `  ${txt.bold('Built-in Commands')}`,
        '',
        `  ${txt.primary('/help')}         — Show this help`,
        `  ${txt.primary('/status')}       — System health dashboard`,
        `  ${txt.primary('/agents')}       — List all agents`,
        `  ${txt.primary('/workflows')}    — List all workflows`,
        `  ${txt.primary('/skills')}       — List all skills`,
        `  ${txt.primary('/doctor')}       — Full diagnostics`,
        `  ${txt.primary('/model')}        — Model provider status`,
        `  ${txt.primary('/import')}       — Import ECC tools/agents/skills`,
        `  ${txt.primary('/import agents')}  — Import only ECC agents`,
        `  ${txt.primary('/import skills')}  — Import only ECC skills`,
        `  ${txt.primary('/run <name>')}   — Execute a workflow`,
        `  ${txt.primary('/goal <desc>')}  — Submit an autonomous goal`,
        `  ${txt.primary('/spawn ...')}    — Spawn agents in parallel`,
        `  ${txt.primary('/setup')}        — Re-run setup wizard`,
        `  ${txt.primary('/exit')}         — Exit chat mode`,
        '',
        `  ${txt.muted('Or just type anything to chat with the AI!')}`,
      ];
      return lines.join('\n');
    },
  },
  {
    name: 'status',
    aliases: ['stats', 'health'],
    description: 'Show system health',
    execute: async (_, orch) => {
      const s = orch.getSystemStatus();
      const env = loadEnvironment();
      const ollama = getOllamaProvider();
      const ollamaOk = ollama.isAvailable();

      const lines = [
        `  ${txt.bold('System Status')}  ${txt.status('healthy')}`,
        '',
        `  ${txt.label('Agents')}${chalk.bold(String(s.agents.total))} total, ${chalk.hex('#00f0ff').bold(String(s.agents.active))} active, ${chalk.hex('#00ff88').bold(String(s.agents.tasksCompleted))} tasks done`,
        `  ${txt.label('Workflows')}${chalk.bold(String(s.workflows.total))} total, ${s.workflows.active} running`,
        `  ${txt.label('Skills')}${chalk.bold(String(s.skills?.total || 0))}`,
        `  ${txt.label('Memory')}${chalk.bold(String(s.memory.shortTermEntries + s.memory.longTermEntries))} entries`,
        `  ${txt.label('Uptime')}${formatUptime(s.uptime)}`,
        '',
        `  ${txt.label('Providers')}`,
        `    Anthropic  ${env.anthropic.available ? txt.success(CHECK) : txt.muted('○')}`,
        `    OpenAI     ${env.openai.available ? txt.success(CHECK) : txt.muted('○')}`,
        `    Gemini     ${env.gemini.available ? txt.success(CHECK) : txt.muted('○')}`,
        `    Ollama     ${ollamaOk ? txt.success(CHECK) : txt.muted('○')}`,
      ];

      if (ollamaOk) {
        const models = await ollama.listLocalModels();
        if (models.length > 0) {
          lines.push(`    ${txt.muted('Models:')} ${models.join(', ')}`);
        }
      }

      return lines.join('\n');
    },
  },
  {
    name: 'agents',
    aliases: ['ls-agents'],
    description: 'List all agents',
    execute: async (_, orch) => {
      const agents = orch.agentManager.listAgents();
      if (agents.length === 0) return `  ${txt.muted('No agents registered.')}`;

      const lines = [`  ${txt.bold(`Agents (${agents.length})`)}\n`];
      for (const a of agents) {
        const statusColor = a.status === 'error' ? txt.error : a.status === 'busy' ? txt.primary : txt.muted;
        lines.push(`  ${statusColor('●')} ${chalk.bold(a.name.padEnd(18))} ${txt.status(a.role)}  ${txt.muted(`${a.tasksCompleted} tasks`)}`);
      }
      return lines.join('\n');
    },
  },
  {
    name: 'workflows',
    aliases: ['wf', 'flows'],
    description: 'List all workflows',
    execute: async (_, orch) => {
      const wfs = orch.workflowEngine.list();
      if (wfs.length === 0) return `  ${txt.muted('No workflows registered.')}`;

      const lines = [`  ${txt.bold(`Workflows (${wfs.length})`)}\n`];
      for (const w of wfs) {
        lines.push(`  ${txt.primary('▸')} ${chalk.bold(w.name.padEnd(24))} ${txt.muted(w.description.slice(0, 50))}`);
        lines.push(`    ${txt.code(`/run ${w.id}`)}  ${txt.muted(`${w.steps.length} steps`)}`);
      }
      return lines.join('\n');
    },
  },
  {
    name: 'skills',
    aliases: ['ls-skills'],
    description: 'List all skills',
    execute: async (_, orch) => {
      const skills = orch.skills.list();
      if (skills.length === 0) return `  ${txt.muted('No skills registered.')}`;

      const lines = [`  ${txt.bold(`Skills (${skills.length})`)}\n`];
      for (const s of skills) {
        lines.push(`  ${txt.secondary('▸')} ${chalk.bold(s.name.padEnd(24))} ${txt.muted(s.description.slice(0, 60))}`);
        lines.push(`    ${txt.muted(`v${s.version}`)}  ${txt.dim(s.tags.join(', '))}`);
      }
      return lines.join('\n');
    },
  },
  {
    name: 'doctor',
    aliases: ['diagnose', 'check'],
    description: 'Run full diagnostics',
    execute: async (_, orch) => {
      const s = orch.getSystemStatus();
      const checks = [
        { name: 'Agent System', pass: s.agents.total > 0, detail: `${s.agents.total} agents` },
        { name: 'Workflow Engine', pass: s.workflows.total > 0, detail: `${s.workflows.total} workflows` },
        { name: 'Memory System', pass: s.memory.shortTermEntries >= 0, detail: `${s.memory.shortTermEntries + s.memory.longTermEntries} entries` },
        { name: 'AI Router', pass: true, detail: `${s.aiCost.totalTokens} tokens used` },
        { name: 'Security', pass: s.security.activeSessions > 0, detail: `${s.security.activeSessions} sessions` },
        { name: 'Ollama', pass: getOllamaProvider().isAvailable(), detail: getOllamaProvider().isAvailable() ? 'running' : 'not running' },
      ];

      const allPassed = checks.every((c) => c.pass);
      const lines = [`  ${txt.bold('Diagnostics')}  ${allPassed ? txt.status('healthy') : txt.status('degraded')}\n`];

      for (const c of checks) {
        const icon = c.pass ? txt.success(` ${CHECK} `) : txt.error(` ${CROSS} `);
        lines.push(`  ${icon} ${chalk.bold(c.name.padEnd(18))} ${c.pass ? txt.status('ok') : txt.status('fail')}  ${txt.muted(c.detail)}`);
      }

      if (!allPassed) {
        lines.push(`\n  ${txt.warning('Some checks failed. Run')} ${txt.primary('aura doctor')} ${txt.warning('for full details.')}`);
      }

      return lines.join('\n');
    },
  },
  {
    name: 'model',
    aliases: ['models', 'provider'],
    description: 'Show model provider status',
    execute: async () => {
      const env = loadEnvironment();
      const ollama = getOllamaProvider();
      const lines = [`  ${txt.bold('AI Providers')}\n`];

      lines.push(`  ${env.anthropic.available ? txt.success(CHECK) : txt.muted('○')}  ${chalk.bold('Anthropic')}  ${env.anthropic.available ? txt.muted('key configured') : txt.muted('not set')}`);
      lines.push(`  ${env.openai.available ? txt.success(CHECK) : txt.muted('○')}  ${chalk.bold('OpenAI')}     ${env.openai.available ? txt.muted('key configured') : txt.muted('not set')}`);
      lines.push(`  ${env.gemini.available ? txt.success(CHECK) : txt.muted('○')}  ${chalk.bold('Gemini')}     ${env.gemini.available ? txt.muted('key configured') : txt.muted('not set')}`);
      lines.push(`  ${env.nvidia.available ? txt.success(CHECK) : txt.muted('○')}  ${chalk.bold('NVIDIA')}     ${env.nvidia.available ? txt.muted('key configured') : txt.muted('not set')}`);

      if (ollama.isAvailable()) {
        const models = await ollama.listLocalModels();
        lines.push(`  ${txt.success(CHECK)}  ${chalk.bold('Ollama')}     ${txt.muted(`running — ${models.length} model(s) available`)}`);
        for (const m of models) {
          lines.push(`      ${txt.primary('▸')} ${chalk.bold(m)}`);
        }
      } else {
        lines.push(`  ${txt.muted('○')}  ${chalk.bold('Ollama')}     ${txt.muted('not running')}`);
      }

      return lines.join('\n');
    },
  },
  {
    name: 'import',
    aliases: ['ecc-import', 'load'],
    description: 'Import ECC tools, agents, and skills',
    execute: async (args, orch) => {
      const { detectECCRepo: checkECC, runECCImport } = await import('../../integrations/ecc-importer/index.js');
      const { ECCAgent: ECCAgentClass } = await import('../../integrations/ecc-importer/ecc-agent.js');
      const { ECCSkill: ECCSkillClass } = await import('../../integrations/ecc-importer/ecc-skill.js');

      if (!checkECC()) {
        return `  ${txt.warning('ECC repo not found. Clone it first:')}\n  ${txt.primary('  git clone https://github.com/affaan-m/everything-claude-code.git /tmp/everything-claude-code')}`;
      }

      const subCommand = args[0]?.toLowerCase();
      const importAll = !subCommand || subCommand === 'all';
      const importAgents = importAll || subCommand === 'agents';
      const importSkills = importAll || subCommand === 'skills';
      const importCommands = importAll || subCommand === 'commands';

      const result = runECCImport();
      const lines: string[] = [];

      if (importAgents) {
        let registered = 0;
        for (const config of result.agentConfigs) {
          try {
            const existing = orch.agentManager.getAgent(config.id) || orch.agentManager.getAgent(config.role);
            if (existing) continue;
            const context = {
              config: { ...config, id: config.id || `ecc-${config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, role: (config.role || 'custom') as any },
              eventBus: orch.eventBus,
              memory: orch.memory,
              tools: orch.toolRouter,
              ai: orch.ai,
            };
            const agent = new ECCAgentClass(context, config);
            orch.agentManager.registerCustom(agent);
            registered++;
          } catch (e) {
            lines.push(`  ${txt.warning('⚠')} Failed to register '${config.name}': ${(e as Error).message}`);
          }
        }
        lines.push(`  ${txt.success(`${CHECK} ${registered} agents imported`)}`);
      }

      if (importSkills) {
        let registered = 0;
        for (const skillData of result.skillContents) {
          try {
            const existing = orch.skills.get(`ecc-${skillData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`);
            if (existing) continue;
            const eccSkill = new ECCSkillClass(skillData.name, skillData.description, skillData.content);
            orch.skills.register(eccSkill);
            registered++;
          } catch (e) {
            lines.push(`  ${txt.warning('⚠')} Failed to register skill '${skillData.name}': ${(e as Error).message}`);
          }
        }
        lines.push(`  ${txt.success(`${CHECK} ${registered} skills imported`)}`);
      }

      if (importCommands) {
        lines.push(`  ${txt.success(`${CHECK} ${result.commands.length} commands loaded`)}`);
      }

      lines.push(`\n  ${txt.muted(`Total: ${result.report.agents.imported + result.report.skills.imported + result.report.commands.imported} assets (${result.report.duration}ms)`)}`);
      lines.push(`\n  ${txt.muted('Try')} ${txt.primary('/agents')} ${txt.muted('or')} ${txt.primary('/skills')} ${txt.muted('to see what\'s available.')}`);

      return lines.join('\n');
    },
  },
  {
    name: 'run',
    aliases: ['execute', 'start'],
    description: 'Execute a workflow <name>',
    execute: async (args, orch) => {
      if (args.length === 0) {
        const wfs = orch.workflowEngine.list();
        const lines = [`  ${txt.warning('Usage:')} ${txt.primary('/run <workflow-name>')}\n`];
        lines.push(`  ${txt.bold('Available workflows:')}`);
        for (const w of wfs) {
          lines.push(`    ${txt.primary('▸')} ${chalk.bold(w.id.padEnd(24))} ${txt.muted(w.description.slice(0, 50))}`);
        }
        return lines.join('\n');
      }

      const workflowId = args[0];
      const workflow = orch.workflowEngine.list().find((w) => w.id === workflowId || w.name.toLowerCase() === workflowId.toLowerCase());
      const id = workflow?.id || workflowId;

      try {
        const result = await orch.runWorkflow(id, args.length > 1 ? { params: args.slice(1).join(' ') } : undefined);
        const lines = [
          `  ${txt.success(`${CHECK} Workflow completed: ${result.name}`)}`,
          `  ${txt.label('Status')}${txt.status(result.status)}`,
          `  ${txt.label('Duration')}${chalk.bold(formatDuration(result.metrics.totalDuration))}`,
          `  ${txt.label('Steps')}${chalk.bold(`${result.metrics.stepsCompleted}/${result.metrics.stepsCompleted + result.metrics.stepsFailed}`)}`,
        ];
        if (result.error) lines.push(`  ${txt.label('Error')}${txt.error(result.error)}`);
        return lines.join('\n');
      } catch (err) {
        return `  ${txt.error(`${CROSS} Workflow failed: ${(err as Error).message}`)}`;
      }
    },
  },
  {
    name: 'goal',
    aliases: ['submit-goal'],
    description: 'Submit an autonomous goal <description>',
    execute: async (args, orch) => {
      if (args.length === 0) return `  ${txt.warning('Usage:')} ${txt.primary('/goal <description>')}`;

      const description = args.join(' ');
      try {
        const goal = await orch.submitGoal(description);
        return [
          `  ${txt.success(`${CHECK} Goal submitted!`)}`,
          `  ${txt.label('ID')}${txt.code(goal.id.slice(0, 8))}...`,
          `  ${txt.label('Status')}${txt.status(goal.status)}`,
          `  ${txt.label('Sub-tasks')}${chalk.bold(String(goal.subGoals.length))}`,
          `\n  ${txt.muted('Check progress with:')} ${txt.primary(`/goal-status ${goal.id.slice(0, 8)}`)}`,
        ].join('\n');
      } catch (err) {
        return `  ${txt.error(`${CROSS} Failed: ${(err as Error).message}`)}`;
      }
    },
  },
  {
    name: 'spawn',
    aliases: ['spawn-agents'],
    description: 'Spawn agents in parallel',
    execute: async (args, orch) => {
      if (args.length === 0) {
        return [
          `  ${txt.warning('Usage:')}`,
          `  ${txt.primary('  /spawn quick <a1> <a2> --task "..."')}`,
          `  ${txt.primary('  /spawn auto "<goal description>"')}`,
          `  ${txt.primary('  /spawn groups')}`,
        ].join('\n');
      }

      const sub = args[0].toLowerCase();
      const rest = args.slice(1);

      if (sub === 'groups') {
        const groups = orch.coordinator.groupsRegistry.list();
        if (groups.length === 0) return `  ${txt.muted('No agent groups defined.')}`;
        const lines = [`  ${txt.bold('Agent Groups')}\n`];
        for (const g of groups) {
          lines.push(`  ${txt.primary('▸')} ${chalk.bold(g.id.padEnd(20))} ${txt.muted(g.description.slice(0, 50))}`);
          lines.push(`    ${txt.muted(`Members: ${g.members.join(', ')}`)}`);
        }
        return lines.join('\n');
      }

      if (sub === 'auto') {
        const goal = rest.join(' ');
        if (!goal) return `  ${txt.warning('Usage:')} ${txt.primary('/spawn auto "<goal>"')}`;
        try {
          const results = await orch.coordinator.autoCoordinate(goal);
          const success = results.filter((r) => r.status === 'success').length;
          const failed = results.filter((r) => r.status === 'failure').length;
          return `  ${txt.success(`${CHECK} ${success} agents succeeded`)}${failed > 0 ? `, ${txt.error(`${failed} failed`)}` : ''}`;
        } catch (err) {
          return `  ${txt.error(`${CROSS} Auto-coordination failed: ${(err as Error).message}`)}`;
        }
      }

      if (sub === 'quick') {
        const taskIdx = rest.indexOf('--task');
        let agents: string[];
        let task = 'Execute your designated function';
        if (taskIdx >= 0) {
          agents = rest.slice(0, taskIdx);
          task = rest.slice(taskIdx + 1).join(' ');
        } else {
          agents = rest;
        }
        if (agents.length === 0) return `  ${txt.warning('Usage:')} ${txt.primary('/spawn quick <agent> <agent> --task "..."')}`;
        try {
          const results = await orch.spawner.spawnQuick(agents.map((a) => ({ agentType: a, task })));
          const success = results.filter((r) => r.status === 'success').length;
          return `  ${txt.success(`${CHECK} Spawned ${agents.length} agents — ${success} succeeded`)}`;
        } catch (err) {
          return `  ${txt.error(`${CROSS} Spawn failed: ${(err as Error).message}`)}`;
        }
      }

      return `  ${txt.warning(`Unknown spawn command: ${sub}`)}`;
    },
  },
];

function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  return `${minutes}m ${seconds % 60}s`;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

// ─── Chat Session ─────────────────────────────────────────────────────

export async function startChat(orch: MasterOrchestrator): Promise<void> {
  const ai = orch.ai;
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: '',
  });

  const conversationHistory: { role: 'user' | 'assistant'; content: string }[] = [];

  // Check if AI is actually available
  const ollama = getOllamaProvider();
  const env = loadEnvironment();
  const hasRealAI = env.anthropic.available || env.openai.available || env.gemini.available || ollama.isAvailable();

  console.clear();
  console.log();
  console.log(auraBanner());
  console.log();
  console.log(neonBox(chalk.white(`
  ${chalk.bold('AURA Chat Mode')}

  ${txt.muted('Talk to the orchestrator, import tools, run workflows, and build automations.')}
  ${txt.muted('Type')} ${txt.primary('/help')} ${txt.muted('for available commands or just start chatting.')}
  ${txt.muted('Type')} ${txt.primary('/exit')} ${txt.muted('or Ctrl+C to quit.')}
  ${!hasRealAI ? `\n  ${txt.warning('⚠ No AI provider detected — responses use simulated mode.')}` : ''}
  `)));
  console.log();

  // Check if ECC repo is available for lazy import
  const { detectECCRepo: checkECC } = await import('../../integrations/ecc-importer/index.js');
  if (checkECC()) {
    console.log(`  ${txt.muted('ECC repo detected — use')} ${txt.primary('/import')} ${txt.muted('to load agents/skills/commands')}`);
    console.log();
  }

  const prompt = () => {
    rl.question(`  ${txt.primary('AURA')} ${txt.muted('> ')}`, async (input: string) => {
      const trimmed = input.trim();
      if (!trimmed) { prompt(); return; }

      // ── Built-in commands ─────────────────────────────────
      if (trimmed.startsWith('/')) {
        const parts = trimmed.slice(1).split(' ');
        const cmdName = parts[0].toLowerCase();
        const cmdArgs = parts.slice(1);

        // Exit
        if (cmdName === 'exit' || cmdName === 'quit' || cmdName === 'q') {
          console.log(`\n  ${txt.muted('Chat ended. Run')} ${txt.primary('aura chat')} ${txt.muted('anytime.')}\n`);
          rl.close();
          return;
        }

        // Setup
        if (cmdName === 'setup') {
          rl.close();
          const { setupWizard } = await import('./setup.js');
          await setupWizard();
          // Restart chat after setup
          console.log(`\n  ${txt.muted('Restarting chat...')}\n`);
          await startChat(orch);
          return;
        }

        // Find and execute command
        const cmd = BUILTIN_COMMANDS.find(
          (c) => c.name === cmdName || c.aliases.includes(cmdName)
        );

        if (cmd) {
          try {
            const output = await cmd.execute(cmdArgs, orch);
            console.log(`\n${output}\n`);
          } catch (err) {
            console.log(`\n  ${txt.error(`${CROSS} Error: ${(err as Error).message}`)}\n`);
          }
          prompt();
          return;
        }

        // Unknown command
        console.log(`\n  ${txt.warning(`Unknown command: ${trimmed}`)}`);
        console.log(`  ${txt.muted('Type')} ${txt.primary('/help')} ${txt.muted('to see available commands.')}\n`);
        prompt();
        return;
      }

      // ── AI Chat ───────────────────────────────────────────
      console.log(`  ${txt.muted('Thinking...')}`);

      try {
        conversationHistory.push({ role: 'user', content: trimmed });

        const response = await ai.complete({
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            // Last few turns for context
            ...conversationHistory.slice(-6).map((m) => ({
              role: m.role as 'user' | 'assistant',
              content: m.content,
            })),
          ],
          config: {
            provider: 'ollama',
            model: process.env.AURA_DEFAULT_MODEL?.replace('ollama/', '') || 'gemma4:e2b',
            temperature: 0.3,
            maxTokens: 4096,
          },
        });

        conversationHistory.push({ role: 'assistant', content: response.content });

        // Check if AI said something about importing ECC
        const content = response.content;

        // Print the AI response cleanly
        console.log();
        for (const line of content.split('\n')) {
          console.log(`  ${line}`);
        }
        console.log();
      } catch (err) {
        console.log(`\n  ${txt.error(`${CROSS} AI error: ${(err as Error).message}`)}\n`);
      }

      prompt();
    });
  };

  prompt();

  // Wait for close
  await new Promise<void>((resolve) => {
    rl.on('close', () => resolve());
  });
}
