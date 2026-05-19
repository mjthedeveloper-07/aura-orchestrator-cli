#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// AURA CLI — Command Registration
// Registers: agent, skill, todo, run, private, status commands
// ═══════════════════════════════════════════════════════════════════════════

import { Command } from 'commander';
import { addAgent, listAgents, renderAgentTable } from './agent.js';
import { addSkill, listSkills, renderSkillTable } from './skill.js';
import { executeRun } from './engine.js';
import { getConfigPathDisplay, loadConfig } from './config.js';
import {
  addTask, listTasks, updateTaskStatus, deleteTask,
  suggestTasks, renderTodoDashboard, renderSuggestions, getStats,
} from './todo.js';
import {
  isPrivateMode, privatePanel, privateListFeatures, executePrivateFeature,
} from './private.js';
import chalk from 'chalk';

// ─── Banner ───────────────────────────────────────────────────────────────

function banner(): string {
  return `
${chalk.hex('#00f0ff')('╔══════════════════════════════════════════════════════════╗')}
${chalk.hex('#00f0ff')('║')}              ${chalk.bold('AURA')} ${chalk.hex('#445566')('— v0.2.0')}                 ${chalk.hex('#00f0ff')('║')}
${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#445566')('Agent Management • Skill Registry • Task Engine')}  ${chalk.hex('#00f0ff')('║')}
${chalk.hex('#00f0ff')('╚══════════════════════════════════════════════════════════╝')}`;
}

// ─── Create Program ───────────────────────────────────────────────────────

export function createAuraProgram(): Command {
  const program = new Command();

  program
    .name('orchestrator')
    .description('AURA CLI — Agent management, skill registry, task engine, and intelligent execution')
    .version('0.2.0');

  // ─── Agent Commands ─────────────────────────────────────────────────

  const agentCmd = new Command('agent')
    .description('Agent management — add, list registered agents');

  agentCmd
    .command('add')
    .description('Register a new agent')
    .argument('<name>', 'Unique agent name')
    .requiredOption('--role <role>', 'Agent role (e.g., coder, designer, researcher)')
    .option('--description <desc>', 'Optional agent description')
    .option('--model <model>', 'Optional model identifier')
    .action((name: string, options: { role: string; description?: string; model?: string }) => {
      const result = addAgent(name, options.role, {
        description: options.description,
        model: options.model,
      });
      console.log();
      if (result.success) {
        console.log(`  ${chalk.hex('#00ff88')('✓')} ${result.message}`);
      } else {
        console.log(`  ${chalk.hex('#ff2244')('✗')} ${result.message}`);
      }
      console.log();
    });

  agentCmd
    .command('list')
    .description('Display all registered agents in a visual table')
    .action(() => {
      const agents = listAgents();
      console.log();
      console.log(chalk.hex('#00f0ff').bold('  AGENT REGISTRY'));
      console.log(renderAgentTable(agents));
    });

  // ─── Skill Commands ─────────────────────────────────────────────────

  const skillCmd = new Command('skill')
    .description('Skill management — add, list active skills');

  skillCmd
    .command('add')
    .description('Download and register a skill from the registry')
    .argument('<registry-path>', 'Registry path (e.g., smithery/web-scraper, mcp/database)')
    .action((registryPath: string) => {
      const result = addSkill(registryPath);
      console.log();
      if (result.success) {
        console.log(`  ${chalk.hex('#00ff88')('✓')} ${result.message}`);
      } else {
        console.log(`  ${chalk.hex('#ff2244')('✗')} ${result.message}`);
      }
      console.log();
    });

  skillCmd
    .command('list')
    .description('Display all registered skills')
    .action(() => {
      const skills = listSkills();
      console.log();
      console.log(chalk.hex('#00f0ff').bold('  SKILL REGISTRY'));
      console.log(renderSkillTable(skills));
    });

  // ─── TODO Commands ──────────────────────────────────────────────────

  const todoCmd = new Command('todo')
    .description('Task management — add, list, track, and get suggestions');

  todoCmd
    .command('add')
    .description('Add a new task (parses natural language for priority & tags)')
    .argument('<prompt>', 'Task description or prompt to parse')
    .option('--priority <priority>', 'Override priority (critical/high/medium/low)')
    .option('--tags <tags>', 'Comma-separated tags')
    .action((prompt: string, options: { priority?: string; tags?: string }) => {
      const result = addTask(prompt, {
        priority: options.priority as any,
        tags: options.tags?.split(',').map((t) => t.trim()).filter(Boolean),
      });
      console.log();
      if (result.success) {
        console.log(`  ${chalk.hex('#00ff88')('✓')} ${result.message}`);
        if (result.task?.tags.length) {
          console.log(`  ${chalk.hex('#445566')('   Tags:')} ${chalk.hex('#b044ff')(result.task.tags.join(', '))}`);
        }
      } else {
        console.log(`  ${chalk.hex('#ff2244')('✗')} ${result.message}`);
      }
      console.log();
    });

  todoCmd
    .command('list')
    .description('List all tasks')
    .option('--status <status>', 'Filter by status (backlog/todo/in-progress/review/done/blocked)')
    .option('--priority <priority>', 'Filter by priority (critical/high/medium/low)')
    .option('--tag <tag>', 'Filter by tag')
    .option('--suggested', 'Show suggested tasks too')
    .action((options: { status?: string; priority?: string; tag?: string; suggested?: boolean }) => {
      const tasks = listTasks({
        status: options.status as any,
        priority: options.priority as any,
        tag: options.tag,
      });
      console.log();
      console.log(chalk.hex('#00f0ff').bold('  TASK DASHBOARD'));
      console.log(renderTodoDashboard(tasks, options.suggested));
    });

  todoCmd
    .command('done')
    .description('Mark a task as done')
    .argument('<id>', 'Task ID to mark complete')
    .action((id: string) => {
      const result = updateTaskStatus(id, 'done');
      console.log();
      if (result.success) {
        console.log(`  ${chalk.hex('#00ff88')('✓')} ${result.message}`);
      } else {
        console.log(`  ${chalk.hex('#ff2244')('✗')} ${result.message}`);
      }
      console.log();
    });

  todoCmd
    .command('start')
    .description('Mark a task as in-progress')
    .argument('<id>', 'Task ID')
    .action((id: string) => {
      const result = updateTaskStatus(id, 'in-progress');
      console.log();
      console.log(`  ${chalk.hex('#ffbb00')('◉')} ${result.message}`);
      console.log();
    });

  todoCmd
    .command('block')
    .description('Mark a task as blocked')
    .argument('<id>', 'Task ID')
    .action((id: string) => {
      const result = updateTaskStatus(id, 'blocked');
      console.log();
      console.log(`  ${chalk.hex('#ff2244')('⊘')} ${result.message}`);
      console.log();
    });

  todoCmd
    .command('delete')
    .description('Delete a task')
    .argument('<id>', 'Task ID')
    .action((id: string) => {
      const result = deleteTask(id);
      console.log();
      console.log(`  ${result.success ? chalk.hex('#00ff88')('✓') : chalk.hex('#ff2244')('✗')} ${result.message}`);
      console.log();
    });

  todoCmd
    .command('suggest')
    .description('Get task suggestions based on your registered agents and skills')
    .action(() => {
      const suggestions = suggestTasks();
      console.log();
      console.log(renderSuggestions(suggestions));
    });

  todoCmd
    .command('add-suggested')
    .description('Add all suggested tasks to your active task list')
    .action(() => {
      const suggestions = suggestTasks();
      let added = 0;
      for (const s of suggestions) {
        // Check if a similar suggested task already exists
        const existing = listTasks().filter((t) => t.suggested);
        const alreadyHas = existing.some((e) => e.title === s.title);
        if (!alreadyHas) {
          const result = addTask(s.title, {
            priority: s.priority,
            tags: s.tags,
            source: s.source,
            suggested: true,
          });
          if (result.success) added++;
        }
      }
      console.log();
      console.log(`  ${chalk.hex('#00ff88')(`✓ ${added} suggestion(s) added to your task list`)}`);
      console.log();
    });

  // Default todo action: show dashboard
  todoCmd.action(() => {
    const tasks = listTasks();
    const stats = getStats();
    console.log();
    console.log(chalk.hex('#00f0ff').bold('  TASK DASHBOARD'));
    console.log(renderTodoDashboard(tasks));
    if (stats.suggested > 0) {
      console.log(`  ${chalk.hex('#445566')(`${stats.suggested} suggested task(s) hidden. Use --suggested to view.`) }`);
      console.log();
    }
  });

  // ─── Run Command ────────────────────────────────────────────────────

  program
    .command('run')
    .description('Analyze a prompt, dispatch to best agent+skill, and auto-save as task')
    .argument('<prompt>', 'The task description to analyze and dispatch')
    .action(async (prompt: string) => {
      const { output } = await executeRun(prompt);
      console.log(output);
    });

  // ─── Status Command ─────────────────────────────────────────────────

  program
    .command('status')
    .description('Show AURA configuration status')
    .action(() => {
      const config = loadConfig();
      const stats = getStats();
      console.log();
      console.log(chalk.hex('#00f0ff').bold('  AURA STATUS'));
      console.log();
      console.log(`  ${chalk.hex('#445566').bold('Config:')}    ${chalk.white(getConfigPathDisplay())}`);
      console.log(`  ${chalk.hex('#445566').bold('Agents:')}    ${chalk.hex('#00ff88')(String(config.agents.length))} registered`);
      console.log(`  ${chalk.hex('#445566').bold('Skills:')}    ${chalk.hex('#b044ff')(String(config.skills.length))} active`);
      console.log(`  ${chalk.hex('#445566').bold('Tasks:')}     ${chalk.white(String(stats.total))} total  ${chalk.hex('#00ff88')(`${stats.done} done`)}  ${chalk.hex('#ffbb00')(`${stats.inProgress} active`)}`);
      console.log(`  ${chalk.hex('#445566').bold('Private:')}   ${isPrivateMode() ? chalk.hex('#00ff88')('● enabled') : chalk.hex('#445566')('○ disabled')}`);
      console.log(`  ${chalk.hex('#445566').bold('Updated:')}   ${chalk.hex('#445566')(config.metadata.lastUpdated)}`);
      console.log();
    });

  // ─── Private Commands ───────────────────────────────────────────────

  const privateCmd = new Command('private')
    .description('Private/premium features (requires authentication)');

  privateCmd
    .command('status')
    .description('Show private mode status and unlocked features')
    .action(() => {
      console.log(privatePanel());
    });

  privateCmd
    .command('list')
    .description('List all available private features')
    .action(() => {
      console.log(privateListFeatures());
    });

  privateCmd
    .command('exec')
    .description('Execute a private feature')
    .argument('<feature>', 'Feature name to execute')
    .argument('[args...]', 'Additional arguments')
    .action((feature: string, args: string[]) => {
      const result = executePrivateFeature(feature, args);
      console.log();
      if (result.success) {
        console.log(`  ${chalk.hex('#00ff88')('✓')} ${result.message}`);
        if (result.output) console.log(result.output);
      } else {
        console.log(`  ${chalk.hex('#ff2244')('✗')} ${result.message}`);
      }
      console.log();
    });

  // Default private action
  privateCmd.action(() => {
    console.log(privatePanel());
  });

  // Register sub-commands
  program.addCommand(agentCmd);
  program.addCommand(skillCmd);
  program.addCommand(todoCmd);
  program.addCommand(privateCmd);

  // Default: show help with banner
  program.action(() => {
    console.log(banner());
    console.log();
    console.log(`  ${chalk.hex('#00f0ff').bold('USAGE')}`);
    console.log();
    console.log(`    ${chalk.white('aura')} ${chalk.hex('#00f0ff')('agent')}   ${chalk.hex('#445566')('Manage registered agents')}`);
    console.log(`    ${chalk.white('aura')} ${chalk.hex('#00f0ff')('skill')}   ${chalk.hex('#445566')('Manage active skills')}`);
    console.log(`    ${chalk.white('aura')} ${chalk.hex('#00f0ff')('todo')}    ${chalk.hex('#445566')('Task management with suggestions')}`);
    console.log(`    ${chalk.white('aura')} ${chalk.hex('#00f0ff')('run')}     ${chalk.hex('#445566')('Analyze and dispatch a prompt')}`);
    console.log(`    ${chalk.white('aura')} ${chalk.hex('#00f0ff')('status')}  ${chalk.hex('#445566')('Show configuration status')}`);
    console.log(`    ${chalk.white('aura')} ${chalk.hex('#00f0ff')('private')} ${chalk.hex('#445566')('Private/premium features')}`);
    console.log();
    console.log(`  ${chalk.hex('#00f0ff').bold('EXAMPLES')}`);
    console.log();
    console.log(`    ${chalk.hex('#445566')('# Add a coding agent')}`);
    console.log(`    ${chalk.white('aura agent add alice --role coder')}`);
    console.log();
    console.log(`    ${chalk.hex('#445566')('# Add a skill from the registry')}`);
    console.log(`    ${chalk.white('aura skill add smithery/web-scraper')}`);
    console.log();
    console.log(`    ${chalk.hex('#445566')('# Run the orchestrator (auto-saves a task too)')}`);
    console.log(`    ${chalk.white('aura run "build a landing page"')}`);
    console.log();
    console.log(`    ${chalk.hex('#445566')('# Add a task with natural language')}`);
    console.log(`    ${chalk.white('aura todo add "urgent: fix the login bug for production"')}`);
    console.log();
    console.log(`    ${chalk.hex('#445566')('# Get task suggestions')}`);
    console.log(`    ${chalk.white('aura todo suggest')}`);
    console.log();
    console.log(`    ${chalk.hex('#445566')('# List all tasks')}`);
    console.log(`    ${chalk.white('aura todo list')}`);
    console.log();
    console.log(`    ${chalk.hex('#445566')('# Check status')}`);
    console.log(`    ${chalk.white('aura status')}`);
    console.log();
    console.log(`  ${chalk.hex('#b044ff').bold('OPEN SOURCE')}`);
    console.log(`  ${chalk.hex('#445566')('MIT Licensed • GitHub: https://github.com/mjthedeveloper-07/aura-orchestrator-cli')}`);
    console.log(`  ${chalk.hex('#445566')('Install: curl -fsSL https://raw.githubusercontent.com/mjthedeveloper-07/aura-orchestrator-cli/main/install.sh | sh')}`);
    console.log(`  ${chalk.hex('#445566')('         npm install -g aura-orchestrator-cli')}`);
    console.log();
  });

  return program;
}

// ─── Standalone Entry ─────────────────────────────────────────────────────

const program = createAuraProgram();

const isMainModule = process.argv[1]?.includes('orchestrator-cli')
  || process.argv[1]?.endsWith('orchestrator')
  || process.argv[1]?.endsWith('aura');
if (isMainModule) {
  program.parseAsync(process.argv).catch((err) => {
    console.error(`  ${chalk.hex('#ff2244')('Fatal:')} ${err.message}`);
    process.exit(1);
  });
}
