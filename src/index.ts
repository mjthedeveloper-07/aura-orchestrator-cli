#!/usr/bin/env node

// ═══════════════════════════════════════════════════════════════════════════
// AURA — Autonomous AI Orchestrator + Agentic Operating System
// Entry Point
// ═══════════════════════════════════════════════════════════════════════════

import { Command } from 'commander';
import { MasterOrchestrator } from './orchestrator/index.js';
import { CLICommands } from './cli/commands/index.js';
import { setupWizard } from './cli/commands/setup.js';
import { startChat } from './cli/commands/chat.js';
import {
  txt, bootBanner, neonBox, neonDivider, hologramGrad,
  panelBox, metricsGrid, divider,
} from './cli/ui/theme.js';
import { AgencyCommands } from './cli/commands/agency.js';
import { createAuraProgram } from './orchestrator-cli/index.js';
import chalk from 'chalk';

let orch: MasterOrchestrator;
let cli: CLICommands;

async function main() {
  // Initialize Master Orchestrator
  orch = new MasterOrchestrator({
    maxConcurrentAgents: 10,
    maxRetries: 3,
    defaultModel: 'claude-3-opus',
    logLevel: 'info',
    autonomousMode: true,
  });

  await orch.startup();
  cli = new CLICommands(orch);

  const agency = new AgencyCommands(orch);

  const program = new Command();

  program
    .name('aura')
    .description('AURA — Autonomous Unified Resource Architecture + Agentic OS')
    .version('1.0.0');

  // ─── System Commands ───────────────────────────────────────────────

  program
    .command('start')
    .description('Launch interactive terminal dashboard')
    .action(() => cli.interactiveMenu());

  program
    .command('status')
    .description('Show system health and status')
    .action(() => cli.status());

  program
    .command('doctor')
    .description('Run full system diagnostics')
    .action(() => cli.systemDoctor());

  program
    .command('about')
    .description('About AURA')
    .action(() => cli.about());

  program
    .command('api')
    .description('Show API connectivity status')
    .action(() => cli.apiStatus());

  program
    .command('oauth')
    .description('Show OAuth and API key status')
    .action(() => cli.oauthStatus());

  program
    .command('dashboard')
    .description('Show system dashboard')
    .action(() => cli.dashboard());

  program
    .command('menu')
    .description('Interactive menu mode')
    .action(() => cli.interactiveMenu());

  // ─── Agent Commands ────────────────────────────────────────────────

  program
    .command('agents')
    .description('List all registered agents')
    .action(() => cli.listAgents());

  // ─── Workflow Commands ─────────────────────────────────────────────

  program
    .command('workflows')
    .description('List available workflows')
    .action(() => cli.listWorkflows());

  program
    .command('run')
    .description('Execute a workflow')
    .argument('<workflowId>', 'Workflow ID to execute')
    .option('-c, --context <json>', 'JSON context string')
    .action(async (workflowId: string, options?: { context?: string }) => {
      let context: Record<string, unknown> | undefined;
      if (options?.context) {
        try { context = JSON.parse(options.context); }
        catch { console.log(txt.error('Invalid JSON context')); return; }
      }
      await cli.runWorkflow(workflowId, context);
    });

  // ─── Skills Commands ──────────────────────────────────────────────

  program
    .command('skills')
    .description('List available skills')
    .action(async () => {
      const skillsList = orch.skills.list();
      const total = orch.skills.count();
      const categories = orch.skills.listCategories();

      console.log();
      console.log(`  ${txt.bold('AURA Skills')} ${txt.muted(`(${total} total`)}`);
      console.log();

      for (const cat of categories) {
        const catSkills = skillsList.filter((s) => s.category === cat.category);
        console.log(`  ${txt.status(cat.category)} ${txt.muted(`${catSkills.length} skills`)}`);
        for (const s of catSkills) {
          console.log(`    ${txt.primary('▸')} ${chalk.bold(s.name)} ${txt.muted(`v${s.version}`)}`);
          console.log(`      ${txt.muted(s.description.slice(0, 100))}`);
          console.log(`      ${txt.label('Tags')}${chalk.hex('#445566')(s.tags.join(', '))}`);
          console.log();
        }
      }
      console.log();
    });

  // ─── Goal Commands ─────────────────────────────────────────────────

  program
    .command('goal')
    .description('Submit an autonomous goal')
    .argument('<description>', 'Goal description')
    .action((description: string) => cli.submitGoal(description));

  program
    .command('goal-status')
    .description('Check goal status')
    .argument('<goalId>', 'Goal ID')
    .action((goalId: string) => cli.goalStatus(goalId));

  // ─── Memory Commands ───────────────────────────────────────────────

  program
    .command('memory')
    .description('Search memory')
    .argument('<query>', 'Search query')
    .action((query: string) => cli.memorySearch(query));

  // ─── AI Interactive Commands ───────────────────────────────────────

  program
    .command('ai')
    .description('Interactive AI terminal')
    .argument('[prompt]', 'AI prompt')
    .action(async (prompt?: string) => {
      if (prompt) {
        const response = await orch.ai.complete({
          messages: [{ role: 'user', content: prompt }],
          config: { provider: 'anthropic', model: 'claude-3-haiku', temperature: 0.3, maxTokens: 2000 },
        });
        console.log(`\n  ${response.content}\n`);
      } else {
        // Interactive AI mode
        const readline = await import('readline');
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
        const ask = () => {
          rl.question(`  ${txt.primary('AI')} ${txt.muted('> ')}`, async (input: string) => {
            if (input.toLowerCase() === 'exit' || input.toLowerCase() === 'quit') {
              rl.close();
              return;
            }
            const response = await orch.ai.complete({
              messages: [{ role: 'user', content: input }],
              config: { provider: 'anthropic', model: 'claude-3-haiku', temperature: 0.3, maxTokens: 2000 },
            });
            console.log(`\n  ${response.content}\n`);
            ask();
          });
        };
        ask();
      }
    });

  // ─── Agency Commands ────────────────────────────────────────────────

  program
    .command('agency')
    .description('Agency management — clients, projects, tasks, invoices, schedules, content, learning')
    .addCommand(
      new Command('dashboard')
        .description('Agency dashboard overview')
        .action(() => agency.dashboard())
    )
    // ── Client subcommands ──
    .addCommand(
      new Command('client')
        .description('Client management')
        .addCommand(
          new Command('list')
            .description('List all clients')
            .action(() => agency.clientList())
        )
        .addCommand(
          new Command('add')
            .description('Add a new client')
            .argument('<name>', 'Client name')
            .argument('<company>', 'Company name')
            .argument('<email>', 'Email address')
            .option('--phone <phone>', 'Phone number')
            .option('--website <url>', 'Website URL')
            .option('--industry <industry>', 'Industry')
            .option('--priority <priority>', 'Priority (high/medium/low)')
            .option('--status <status>', 'Status (lead/prospect/active)')
            .action((name: string, company: string, email: string, options) =>
              agency.clientAdd(name, company, email, options))
        )
        .addCommand(
          new Command('view')
            .description('View client details')
            .argument('<id>', 'Client ID')
            .action((id: string) => agency.clientView(id))
        )
        .addCommand(
          new Command('update')
            .description('Update client')
            .argument('<id>', 'Client ID')
            .option('--name <name>', 'New name')
            .option('--company <company>', 'New company')
            .option('--email <email>', 'New email')
            .option('--phone <phone>', 'New phone')
            .option('--website <url>', 'New website')
            .option('--industry <industry>', 'New industry')
            .option('--status <status>', 'New status')
            .option('--priority <priority>', 'New priority')
            .option('--notes <notes>', 'Notes')
            .option('--tags <tags>', 'Comma-separated tags')
            .action((id: string, options) => agency.clientUpdate(id, options))
        )
        .addCommand(
          new Command('delete')
            .description('Delete a client')
            .argument('<id>', 'Client ID')
            .action((id: string) => agency.clientDelete(id))
        )
    )
    // ── Project subcommands ──
    .addCommand(
      new Command('project')
        .description('Project management')
        .addCommand(
          new Command('list')
            .description('List all projects')
            .action(() => agency.projectList())
        )
        .addCommand(
          new Command('add')
            .description('Add a new project')
            .argument('<clientId>', 'Client ID')
            .argument('<name>', 'Project name')
            .option('--type <type>', 'Project type (website/webapp/landing-page/ecommerce/maintenance/branding/seo/social-media/consulting/custom)')
            .option('--budget <amount>', 'Budget amount')
            .option('--deadline <date>', 'Deadline date')
            .action((clientId: string, name: string, options) =>
              agency.projectAdd(clientId, name, options))
        )
        .addCommand(
          new Command('view')
            .description('View project details')
            .argument('<id>', 'Project ID')
            .action((id: string) => agency.projectView(id))
        )
        .addCommand(
          new Command('update')
            .description('Update project')
            .argument('<id>', 'Project ID')
            .option('--name <name>', 'New name')
            .option('--description <desc>', 'New description')
            .option('--status <status>', 'New status')
            .option('--budget <amount>', 'New budget')
            .option('--deadline <date>', 'New deadline')
            .action((id: string, options) => agency.projectUpdate(id, options))
        )
        .addCommand(
          new Command('delete')
            .description('Delete a project')
            .argument('<id>', 'Project ID')
            .action((id: string) => agency.projectDelete(id))
        )
        .addCommand(
          new Command('pipeline')
            .description('Advance project delivery pipeline')
            .argument('<projectId>', 'Project ID')
            .option('--notes <notes>', 'Pipeline notes')
            .action((projectId: string, options) =>
              agency.projectAdvancePipeline(projectId, options?.notes))
        )
    )
    // ── Task subcommands ──
    .addCommand(
      new Command('task')
        .description('Task management')
        .addCommand(
          new Command('list')
            .description('List tasks')
            .argument('[filter]', 'Filter: todo, doing, done, overdue')
            .action((filter?: string) => agency.taskList(filter))
        )
        .addCommand(
          new Command('add')
            .description('Add a task')
            .argument('<projectId>', 'Project ID')
            .argument('<title>', 'Task title')
            .option('--priority <priority>', 'Priority (critical/high/medium/low)')
            .option('--assignee <name>', 'Assignee name')
            .option('--due-date <date>', 'Due date')
            .option('--description <desc>', 'Description')
            .action((projectId: string, title: string, options) =>
              agency.taskAdd(projectId, title, options))
        )
        .addCommand(
          new Command('update')
            .description('Update a task')
            .argument('<id>', 'Task ID')
            .option('--title <title>', 'New title')
            .option('--status <status>', 'New status (backlog/todo/in-progress/review/done/blocked)')
            .option('--priority <priority>', 'New priority')
            .option('--assignee <name>', 'New assignee')
            .option('--due-date <date>', 'New due date')
            .option('--hours <hours>', 'Logged hours')
            .option('--description <desc>', 'New description')
            .action((id: string, options) => agency.taskUpdate(id, options))
        )
        .addCommand(
          new Command('delete')
            .description('Delete a task')
            .argument('<id>', 'Task ID')
            .action((id: string) => agency.taskDelete(id))
        )
    )
    // ── Invoice subcommands ──
    .addCommand(
      new Command('invoice')
        .description('Invoicing & revenue')
        .addCommand(
          new Command('list')
            .description('List all invoices')
            .action(() => agency.invoiceList())
        )
        .addCommand(
          new Command('create')
            .description('Generate a new invoice')
            .argument('<clientId>', 'Client ID')
            .option('--items <items>', 'Items in format: "desc,qty,price|desc2,qty,price"')
            .option('--due-days <days>', 'Payment due in days')
            .action((clientId: string, options) =>
              agency.invoiceCreate(clientId, options))
        )
        .addCommand(
          new Command('send')
            .description('Mark invoice as sent')
            .argument('<id>', 'Invoice ID')
            .action((id: string) => agency.invoiceSend(id))
        )
        .addCommand(
          new Command('pay')
            .description('Mark invoice as paid')
            .argument('<id>', 'Invoice ID')
            .action((id: string) => agency.invoicePay(id))
        )
    )
    // ── Schedule subcommands ──
    .addCommand(
      new Command('schedule')
        .description('Schedule automation')
        .addCommand(
          new Command('list')
            .description('List all schedules')
            .action(() => agency.scheduleList())
        )
        .addCommand(
          new Command('add')
            .description('Add a schedule')
            .argument('<name>', 'Schedule name')
            .argument('<cronOrPreset>', 'Cron expression or preset name (daily-morning, hourly, weekly-monday, etc.)')
            .argument('<workflowId>', 'Workflow ID to execute')
            .argument('[description]', 'Schedule description')
            .action((name: string, cronOrPreset: string, workflowId: string, description?: string) =>
              agency.scheduleAdd(name, cronOrPreset, workflowId, description))
        )
        .addCommand(
          new Command('toggle')
            .description('Enable/disable a schedule')
            .argument('<id>', 'Schedule ID')
            .action((id: string) => agency.scheduleToggle(id))
        )
        .addCommand(
          new Command('delete')
            .description('Delete a schedule')
            .argument('<id>', 'Schedule ID')
            .action((id: string) => agency.scheduleDelete(id))
        )
        .addCommand(
          new Command('start')
            .description('Start the scheduler engine')
            .action(() => agency.scheduleStart())
        )
        .addCommand(
          new Command('stop')
            .description('Stop the scheduler engine')
            .action(() => agency.scheduleStop())
        )
    )
    // ── Content subcommands ──
    .addCommand(
      new Command('content')
        .description('Content calendar management')
        .addCommand(
          new Command('list')
            .description('List content items')
            .argument('[filter]', 'Filter: scheduled, published, draft')
            .action((filter?: string) => agency.contentList(filter))
        )
        .addCommand(
          new Command('add')
            .description('Add content item')
            .argument('<clientId>', 'Client ID')
            .argument('<platform>', 'Platform (twitter/linkedin/instagram/facebook/tiktok/youtube/blog/newsletter)')
            .argument('<title>', 'Content title')
            .argument('[scheduledAt]', 'Schedule date/time')
            .action((clientId: string, platform: string, title: string, scheduledAt?: string) =>
              agency.contentAdd(clientId, platform, title, scheduledAt))
        )
        .addCommand(
          new Command('publish')
            .description('Mark content as published')
            .argument('<id>', 'Content item ID')
            .action((id: string) => agency.contentPublish(id))
        )
        .addCommand(
          new Command('delete')
            .description('Delete content item')
            .argument('<id>', 'Content item ID')
            .action((id: string) => agency.contentDelete(id))
        )
    )
    // ── Learning subcommands ──
    .addCommand(
      new Command('learn')
        .description('Self-learning system status')
        .action(() => agency.learningStatus())
    )
    .action(() => agency.dashboard());

  program
    .command('setup')
    .description('Interactive setup wizard — Ollama, API keys, theme')
    .action(async () => {
      await setupWizard();
    });

  program
    .command('chat')
    .description('Interactive chat mode with built-in orchestration commands')
    .action(async () => {
      await startChat(orch);
    });

  // ─── Plugin Management Commands ────────────────────────────────────

  // ─── Theme Commands ────────────────────────────────────────────────

  program
    .command('theme')
    .description('Theme and settings management')
    .addCommand(
      new Command('list')
        .description('List available themes')
        .action(() => cli.themeList())
    )
    .addCommand(
      new Command('apply')
        .description('Apply a theme')
        .argument('<name>', 'Theme name')
        .action((name: string) => cli.themeApply(name))
    )
    .addCommand(
      new Command('customize')
        .description('Customize theme colors')
        .option('--primary <hex>', 'Primary color')
        .option('--secondary <hex>', 'Secondary color')
        .option('--accent <hex>', 'Accent color')
        .option('--success <hex>', 'Success color')
        .option('--warning <hex>', 'Warning color')
        .option('--error <hex>', 'Error color')
        .option('--muted <hex>', 'Muted color')
        .option('--background <hex>', 'Background color')
        .option('--surface <hex>', 'Surface color')
        .option('--border <hex>', 'Border color')
        .action((options: Record<string, string>) => cli.themeCustomize(options))
    )
    .addCommand(
      new Command('reset')
        .description('Reset to default theme')
        .action(() => cli.themeReset())
    )
    .addCommand(
      new Command('settings')
        .description('Show current settings')
        .action(() => cli.themeSettings())
    )
    .addCommand(
      new Command('preview')
        .description('Preview all themes with color swatches')
        .action(() => cli.themePreview())
    )
    .action(() => cli.themeSettings());

  // ─── Model Commands ─────────────────────────────────────────────────

  program
    .command('model')
    .description('Model and provider management')
    .addCommand(
      new Command('status')
        .description('Show model provider status')
        .action(() => cli.modelStatus())
    )
    .addCommand(
      new Command('pull')
        .description('Pull a local Ollama model')
        .argument('<model>', 'Model name (e.g., llama3.2, mistral)')
        .action((model: string) => cli.modelPull(model))
    )
    .addCommand(
      new Command('switch')
        .description('Switch active provider/model')
        .argument('<provider>', 'Provider name (ollama, anthropic, openai, gemini)')
        .argument('[model]', 'Model name')
        .action((provider: string, model?: string) => cli.modelSwitch(provider, model))
    )
    .addCommand(
      new Command('list')
        .description('List all supported models')
        .action(() => cli.modelList())
    )
    .addCommand(
      new Command('info')
        .description('Show detailed model info')
        .argument('<model>', 'Model name')
        .action((model: string) => cli.modelInfo(model))
    )
    .action(() => cli.modelStatus());

  // ─── Font Commands ──────────────────────────────────────────────────

  program
    .command('font')
    .description('Font style management')
    .addCommand(
      new Command('list')
        .description('List available figlet fonts')
        .action(() => cli.fontList())
    )
    .addCommand(
      new Command('apply')
        .description('Apply a figlet font')
        .argument('<name>', 'Font name')
        .action((name: string) => cli.fontApply(name))
    )
    .addCommand(
      new Command('preview')
        .description('Preview text in a font')
        .argument('[text]', 'Text to render')
        .option('-f, --font <font>', 'Font name')
        .action((text?: string, options?: { font?: string }) =>
          cli.fontPreview(text || 'Hello AURA', options?.font))
    )
    .action(() => cli.fontList());

  // ─── ECC Import Commands ────────────────────────────────────────────

  program
    .command('ecc')
    .description('Everything Claude Code import and management')
    .addCommand(
      new Command('import')
        .description('Import agents, skills, and commands from ECC repo')
        .action(() => cli.eccImport())
    )
    .addCommand(
      new Command('status')
        .description('Show ECC import status')
        .action(() => cli.eccStatus())
    )
    .addCommand(
      new Command('agents')
        .description('List imported ECC agents')
        .action(() => cli.eccListAgents())
    )
    .addCommand(
      new Command('skills')
        .description('List imported ECC skills')
        .action(() => cli.eccListSkills())
    )
    .action(() => cli.eccStatus());

  // ─── Display Settings Commands ──────────────────────────────────────

  program
    .command('settings')
    .description('Display and UI settings')
    .addCommand(
      new Command('compact')
        .description('Toggle compact display mode')
        .argument('<enabled>', 'true or false')
        .action((enabled: string) => cli.settingsCompact(enabled === 'true'))
    )
    .addCommand(
      new Command('animations')
        .description('Toggle animations')
        .argument('<enabled>', 'true or false')
        .action((enabled: string) => cli.settingsAnimations(enabled === 'true'))
    )
    .addCommand(
      new Command('timestamps')
        .description('Toggle timestamp display')
        .argument('<enabled>', 'true or false')
        .action((enabled: string) => cli.settingsTimestamps(enabled === 'true'))
    )
    .addCommand(
      new Command('fontsize')
        .description('Set font size')
        .argument('<size>', 'small, medium, or large')
        .action((size: string) => cli.settingsFontSize(size))
    )
    .action(() => cli.themeSettings());

  // ─── Spawn / Multi-Agent Commands ───────────────────────────────────

  program
    .command('spawn')
    .description('Multi-agent spawning and coordination')
    .addCommand(
      new Command('quick')
        .description('Spawn multiple agents in parallel')
        .argument('<agents...>', 'Agent IDs to spawn')
        .option('-t, --task <task>', 'Task description')
        .action((agents: string[], options: { task?: string }) => {
          const task = options.task || 'Execute your designated function';
          cli.spawnQuick(agents, task);
        })
    )
    .addCommand(
      new Command('group')
        .description('Spawn a pre-defined agent group')
        .argument('<groupId>', 'Group ID (e.g., development-team, content-team)')
        .action((groupId: string) => cli.spawnGroup(groupId))
    )
    .addCommand(
      new Command('auto')
        .description('Auto-coordinate agents based on goal')
        .argument('<goal>', 'Goal description')
        .action((goal: string) => cli.spawnAuto(goal))
    )
    .addCommand(
      new Command('groups')
        .description('List available agent groups')
        .action(() => cli.spawnListGroups())
    )
    .addCommand(
      new Command('strategies')
        .description('Show coordination strategies')
        .action(() => cli.spawnCoordStrategies())
    )
    .action(() => cli.spawnCoordStrategies());

  // ─── Social CLI ─────────────────────────────────────────────────────

  program
    .command('social')
    .description('Social media operations (V2 Architecture)')
    .addCommand(
      new Command('generate')
        .description('Generate social content')
        .action(() => console.log('Generating social content (V2 placeholder)'))
    )
    .addCommand(
      new Command('schedule')
        .description('Schedule social posts')
        .action(() => console.log('Scheduling social posts (V2 placeholder)'))
    );

  program
    .command('carousel')
    .description('Carousel operations (V2 Architecture)')
    .addCommand(
      new Command('create')
        .description('Create a carousel')
        .action(() => console.log('Creating carousel (V2 placeholder)'))
    );

  program
    .command('reel')
    .description('Reel operations (V2 Architecture)')
    .addCommand(
      new Command('generate')
        .description('Generate a reel')
        .action(() => console.log('Generating reel (V2 placeholder)'))
    );

  // ─── Coding CLI ──────────────────────────────────────────────────────

  program
    .command('code')
    .description('Coding operations (V2 Architecture)')
    .addCommand(
      new Command('generate')
        .description('Generate code')
        .action(() => console.log('Generating code (V2 placeholder)'))
    );

  program
    .command('website')
    .description('Website operations (V2 Architecture)')
    .addCommand(
      new Command('build')
        .description('Build a full website')
        .action(() => console.log('Building website (V2 placeholder)'))
    );

  program
    .command('backend')
    .description('Backend operations (V2 Architecture)')
    .addCommand(
      new Command('create')
        .description('Create a backend')
        .action(() => console.log('Creating backend (V2 placeholder)'))
    );

  program
    .command('deploy')
    .description('Deployment operations (V2 Architecture)')
    .addCommand(
      new Command('production')
        .description('Deploy to production')
        .action(() => console.log('Deploying to production (V2 placeholder)'))
    );

  // ─── Agent CLI Extensions ──────────────────────────────────────────

  program
    .command('agent-ops')
    .description('Advanced agent operations (V2 Architecture)')
    .addCommand(
      new Command('logs')
        .description('View agent logs')
        .action(() => console.log('Viewing agent logs (V2 placeholder)'))
    )
    .addCommand(
      new Command('optimize')
        .description('Optimize agent performance')
        .action(() => console.log('Optimizing agent (V2 placeholder)'))
    )
    .addCommand(
      new Command('recover')
        .description('Recover failed agent')
        .action(() => console.log('Recovering agent (V2 placeholder)'))
    );

  // ─── LLM Management CLI ───────────────────────────────────────────

  program
    .command('llm')
    .description('LLM routing and management (V2 Architecture)')
    .addCommand(
      new Command('route')
        .description('Route task to best LLM')
        .argument('<taskType>', 'Type of task (e.g. coding, marketing)')
        .action((taskType) => console.log(`Routing ${taskType} to best LLM (V2 placeholder)`))
    )
    .addCommand(
      new Command('switch')
        .description('Switch default LLM')
        .argument('<model>', 'Model to switch to')
        .action((model) => console.log(`Switching default LLM to ${model} (V2 placeholder)`))
    )
    .addCommand(
      new Command('monitor')
        .description('Monitor LLM usage')
        .action(() => console.log('Monitoring LLM usage (V2 placeholder)'))
    );

  // ─── Orchestrator CLI Commands ───────────────────────────────────────

  program.addCommand(createAuraProgram());

  // ─── Plugin Management Commands ────────────────────────────────────

  program
    .command('plugins')
    .description('List installed plugins')
    .action(async () => {
      const pluginManager = await import('./integrations/plugins/index.js');
      const manager = new pluginManager.PluginManager(
        orch.eventBus, orch.memory, orch.agentManager,
        orch.workflowEngine, orch.tools, true
      );
      const plugins = manager.listPlugins();
      if (plugins.length === 0) {
        console.log(`  ${txt.muted('No plugins installed.')}`);
      } else {
        for (const p of plugins) {
          console.log(panelBox(`  ${txt.bold(p.name)} ${txt.muted(`v${p.version}`)}\n  ${txt.muted(p.description)}\n  ${txt.dim(`Author: ${p.author}`)}`, p.id));
        }
      }
    });

  // Parse arguments
  await program.parseAsync(process.argv);
}

// ─── Error Handling ────────────────────────────────────────────────────────

process.on('uncaughtException', (err) => {
  console.error(`\n  ${txt.error('FATAL:')} ${err.message}\n`);
  process.exit(1);
});

process.on('unhandledRejection', (err) => {
  console.error(`\n  ${txt.warning('Unhandled rejection:')} ${err}\n`);
});

process.on('SIGINT', async () => {
  console.log(`\n  ${txt.warning('Shutting down AURA...')}`);
  if (orch) await orch.shutdown();
  process.exit(0);
});

// ─── Boot Sequence ─────────────────────────────────────────────────────────

console.clear();
console.log();
console.log(bootBanner());

const args = process.argv.slice(2);

if (args.length === 0) {
  // No arguments: show dashboard by default
  console.log();
  console.log(neonBox(chalk.white(`
  ${chalk.bold('AURA')} — Autonomous Unified Resource Architecture

  ${txt.muted('Version 1.0.0  •  29 Specialized Agents  •  10 Workflows  •  7 Skills')}
  ${txt.muted('AI-Powered • Event-Driven • Multi-Agent • Self-Improving')}
  `)));
  console.log();
  console.log(`  ${txt.primary('Quick Commands:')}`);
  console.log(`    ${txt.primary('$')} ${chalk.bold('aura')} ${txt.muted('start')}          ${txt.dim('Interactive terminal')}`);
  console.log(`    ${txt.primary('$')} ${chalk.bold('aura')} ${txt.muted('status')}         ${txt.dim('System status')}`);
  console.log(`    ${txt.primary('$')} ${chalk.bold('aura')} ${txt.muted('agents')}         ${txt.dim('List agents')}`);
  console.log(`    ${txt.primary('$')} ${chalk.bold('aura')} ${txt.muted('workflows')}      ${txt.dim('List workflows')}`);
  console.log(`    ${txt.primary('$')} ${chalk.bold('aura')} ${txt.muted('skills')}         ${txt.dim('List skills')}`);
  console.log(`    ${txt.primary('$')} ${chalk.bold('aura')} ${txt.muted('run <name>')}     ${txt.dim('Execute workflow')}`);
  console.log(`    ${txt.primary('$')} ${chalk.bold('aura')} ${txt.muted('goal <desc>')}    ${txt.dim('Submit goal')}`);
  console.log(`    ${txt.primary('$')} ${chalk.bold('aura')} ${txt.muted('chat')}          ${txt.dim('Interactive chat mode')}`);
  console.log(`    ${txt.primary('$')} ${chalk.bold('aura')} ${txt.muted('ai <prompt>')}    ${txt.dim('Ask AI')}`);
  console.log(`    ${txt.primary('$')} ${chalk.bold('aura')} ${txt.muted('setup')}         ${txt.dim('Setup wizard')}`);
  console.log(`    ${txt.primary('$')} ${chalk.bold('aura')} ${txt.muted('dashboard')}      ${txt.dim('Dashboard view')}`);
  console.log();
  console.log(neonDivider());
  console.log(`  ${txt.success('✓ System Ready')}  ${txt.dim('Type')} ${txt.primary('aura start')} ${txt.dim('for interactive mode')}`);
  console.log();
  process.exit(0);
}

main().catch((err) => {
  console.error(`\n  ${txt.error('Fatal error')}: ${err.message}\n`);
  process.exit(1);
});
