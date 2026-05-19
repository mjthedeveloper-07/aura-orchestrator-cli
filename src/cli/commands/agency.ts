// ═══════════════════════════════════════════════════════════════════════════
// AURA — Agency CLI Commands
// Client Management · Projects · Tasks · Invoicing · Scheduling · Content · Learning
// ═══════════════════════════════════════════════════════════════════════════

import { getAgencyStore } from '../../agency/store.js';
import { AgencyScheduler, SCHEDULE_PRESETS } from '../../agency/scheduler.js';
import { SelfLearningEngine } from '../../agency/self-learning.js';
import { WebsitePipeline } from '../../agency/website-pipeline.js';
import { MasterOrchestrator } from '../../orchestrator/index.js';
import {
  txt, neonBox, errorBox, successBox, panelBox,
  subsystemBanner, divider,
  CHECK, CROSS, WARN, BULLET,
  metricsGrid, progressBar,
} from '../ui/theme.js';
import chalk from 'chalk';

export class AgencyCommands {
  private orch: MasterOrchestrator;
  private store = getAgencyStore();
  private scheduler: AgencyScheduler;
  private learning: SelfLearningEngine;
  private websitePipeline: WebsitePipeline;

  constructor(orch: MasterOrchestrator) {
    this.orch = orch;
    this.scheduler = new AgencyScheduler(this.store, async (workflowId, params) => {
      const result = await this.orch.runWorkflow(workflowId, params);
      return { status: result.status };
    });
    this.learning = new SelfLearningEngine(this.store);
    this.websitePipeline = new WebsitePipeline(this.store);
  }

  getStore() { return this.store; }
  getScheduler() { return this.scheduler; }
  getLearning() { return this.learning; }
  getWebsitePipeline() { return this.websitePipeline; }

  // ══════════════════════════════════════════════════════════════════
  // DASHBOARD
  // ══════════════════════════════════════════════════════════════════

  async dashboard(): Promise<void> {
    const dash = this.store.getDashboard();

    console.log();
    console.log(subsystemBanner('AGENCY DASHBOARD'));
    console.log();

    // ── Clients ──
    console.log(panelBox(`
  ${chalk.bold('Clients')}\n
  ${metricsGrid([
    { label: 'Total', value: dash.clients.total },
    { label: 'Active', value: dash.clients.active, color: '#00ff88' },
    { label: 'Leads', value: dash.clients.leads, color: '#ffbb00' },
    { label: 'New/Month', value: dash.clients.newThisMonth, color: '#00f0ff' },
  ], 4)}
    `, '👥 Clients'));

    // ── Projects ──
    console.log(panelBox(`
  ${chalk.bold('Projects')}\n
  ${metricsGrid([
    { label: 'Total', value: dash.projects.total },
    { label: 'Active', value: dash.projects.active, color: '#00f0ff' },
    { label: 'Completed', value: dash.projects.completed, color: '#00ff88' },
  ], 3)}

  ${txt.muted('By Type:')}
  ${Object.entries(dash.projects.byType).map(([type, count]) =>
    `    ${txt.primary('▸')} ${chalk.bold(type)} ${txt.muted(`(${count})`)}`
  ).join('\n')}
    `, '📋 Projects'));

    // ── Tasks ──
    console.log(panelBox(`
  ${chalk.bold('Tasks')}\n
  ${metricsGrid([
    { label: 'Total', value: dash.tasks.total },
    { label: 'To Do', value: dash.tasks.todo, color: '#ffbb00' },
    { label: 'In Progress', value: dash.tasks.inProgress, color: '#00f0ff' },
    { label: 'Done', value: dash.tasks.done, color: '#00ff88' },
    { label: 'Overdue', value: dash.tasks.overdue, color: '#ff2244' },
  ], 5)}
    `, '✅ Tasks'));

    // ── Revenue ──
    const rev = dash.revenue;
    console.log(panelBox(`
  ${chalk.bold('Revenue')}\n
  ${metricsGrid([
    { label: 'This Month', value: `$${rev.thisMonth.toLocaleString()}`, color: '#00ff88' },
    { label: 'This Quarter', value: `$${rev.thisQuarter.toLocaleString()}`, color: '#00ff88' },
    { label: 'This Year', value: `$${rev.thisYear.toLocaleString()}`, color: '#00ff88' },
    { label: 'Pending', value: `$${rev.pending.toLocaleString()}`, color: '#ffbb00' },
    { label: 'Overdue', value: `$${rev.overdue.toLocaleString()}`, color: '#ff2244' },
  ], 5)}
    `, '💰 Revenue'));

    // ── Content ──
    console.log(panelBox(`
  ${metricsGrid([
    { label: 'Scheduled', value: dash.content.scheduled, color: '#00f0ff' },
    { label: 'Published', value: dash.content.published, color: '#00ff88' },
    { label: 'Drafts', value: dash.content.drafts, color: '#ffbb00' },
  ], 3)}

  ${metricsGrid([
    { label: 'Schedules Active', value: dash.schedules.active, color: '#00f0ff' },
    { label: 'Learn Records', value: dash.learning.totalRecords, color: '#b044ff' },
    { label: 'Skills Generated', value: dash.learning.skillsGenerated, color: '#b044ff' },
  ], 3)}
    `, '📊 Content & Automation'));

    const schedulerRunning = this.scheduler.isRunning();
    console.log(`  ${schedulerRunning ? txt.success(` ${CHECK} `) : txt.muted(' ○ ')} Scheduler ${schedulerRunning ? 'running' : 'stopped'}`);
    console.log();
    console.log(divider('─', 50));
    console.log(`  ${txt.muted('Quick commands:')}`);
    console.log(`    ${txt.primary('aura agency client list')}     ${txt.muted('List all clients')}`);
    console.log(`    ${txt.primary('aura agency project list')}    ${txt.muted('List all projects')}`);
    console.log(`    ${txt.primary('aura agency invoice list')}    ${txt.muted('List all invoices')}`);
    console.log(`    ${txt.primary('aura agency task list')}       ${txt.muted('List all tasks')}`);
    console.log(`    ${txt.primary('aura agency schedule start')}  ${txt.muted('Start the scheduler')}`);
    console.log(divider('─', 50));
    console.log();
  }

  // ══════════════════════════════════════════════════════════════════
  // CLIENT MANAGEMENT
  // ══════════════════════════════════════════════════════════════════

  async clientList(): Promise<void> {
    const clients = this.store.getClients();

    console.log();
    console.log(subsystemBanner('CLIENTS'));
    console.log();

    if (clients.length === 0) {
      console.log(`  ${txt.muted('No clients yet. Add one:')} ${txt.primary('aura agency client add "<name>" "<company>" <email>')}`);
      console.log();
      return;
    }

    for (const client of clients) {
      const statusColor = client.status === 'active' ? '#00ff88' : client.status === 'lead' ? '#ffbb00' : client.status === 'inactive' ? '#445566' : '#00f0ff';
      const priorityIcon = client.priority === 'high' ? '🔴' : client.priority === 'medium' ? '🟡' : '🟢';
      const projectCount = this.store.getProjectsByClient(client.id).length;

      console.log(panelBox(`
  ${chalk.bold(client.name)} ${chalk.hex('#445566')(`@ ${client.company}`)}\n
  ${txt.label('Email')}${client.email}
  ${client.phone ? `${txt.label('Phone')}${client.phone}\n` : ''}
  ${client.website ? `${txt.label('Website')}${chalk.hex('#00f0ff')(client.website)}\n` : ''}
  ${txt.label('Status')}${chalk.hex(statusColor).bold(` ${client.status.toUpperCase()} `)}
  ${txt.label('Priority')}${priorityIcon}
  ${txt.label('Projects')}${chalk.bold(String(projectCount))}
  ${client.tags.length > 0 ? `${txt.label('Tags')}${client.tags.map(t => chalk.hex('#445566')(`#${t}`)).join(' ')}\n` : ''}
  ${client.notes ? `${txt.label('Notes')}${txt.muted(client.notes.slice(0, 100))}\n` : ''}
  ${txt.label('Created')}${txt.muted(new Date(client.createdAt).toLocaleDateString())}
    `, client.id.slice(0, 8)));
    }

    console.log(`  ${txt.muted(`Total: ${clients.length} clients`)}`);
    console.log();
  }

  async clientAdd(name: string, company: string, email: string, options?: { phone?: string; website?: string; industry?: string; priority?: string; status?: string }): Promise<void> {
    const client = this.store.addClient({
      name,
      company,
      email,
      phone: options?.phone,
      website: options?.website,
      industry: options?.industry,
      status: (options?.status as any) || 'lead',
      priority: (options?.priority as any) || 'medium',
      notes: '',
      tags: [],
    });

    console.log();
    console.log(successBox(`  ${CHECK} Client added: ${chalk.bold(client.name)} @ ${client.company}`));
    console.log(`  ${txt.label('ID')}${txt.code(client.id)}`);
    console.log(`  ${txt.label('Status')}${chalk.hex('#ffbb00').bold(' LEAD ')}`);
    console.log();
  }

  async clientView(id: string): Promise<void> {
    const client = this.store.getClient(id);
    if (!client) {
      console.log(errorBox(`  ${CROSS} Client '${id}' not found`));
      return;
    }

    const projects = this.store.getProjectsByClient(client.id);
    const invoices = this.store.getInvoicesByClient(client.id);
    const tasks = this.store.getTasksByClient(client.id);
    const content = this.store.getContentByClient(client.id);

    console.log();
    console.log(panelBox(`
  ${chalk.bold(client.name)} ${chalk.hex('#445566')(`@ ${client.company}`)}\n
  ${txt.label('Email')}${client.email}
  ${client.phone ? `${txt.label('Phone')}${client.phone}\n` : ''}
  ${client.website ? `${txt.label('Website')}${chalk.hex('#00f0ff')(client.website)}\n` : ''}
  ${txt.label('Industry')}${client.industry || 'N/A'}
  ${txt.label('Status')}${chalk.hex(client.status === 'active' ? '#00ff88' : '#ffbb00').bold(` ${client.status.toUpperCase()} `)}
  ${txt.label('Priority')}${client.priority}
  ${txt.label('Created')}${txt.muted(new Date(client.createdAt).toLocaleDateString())}
  ${client.tags.length > 0 ? `\n  ${txt.muted(client.tags.map(t => `#${t}`).join('  '))}` : ''}
    `, `Client: ${client.id.slice(0, 8)}`));

    // Projects
    console.log(panelBox(`
  ${projects.length === 0 ? '  No projects yet.' :
    projects.map(p =>
      `  ${p.status === 'completed' ? txt.success( CHECK) : p.status === 'in-progress' ? txt.primary('→') : '○'} ${chalk.bold(p.name)} ${chalk.hex('#445566')(`(${p.type})`)} ${chalk.hex('#445566').bold(p.status)}`
    ).join('\n')}
    `, '📋 Projects'));

    // Invoices
    const totalInvoiced = invoices.reduce((s, i) => s + i.total, 0);
    const totalPaid = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + i.total, 0);
    console.log(panelBox(`
  ${txt.label('Total Invoiced')}${chalk.bold(`$${totalInvoiced.toLocaleString()}`)}
  ${txt.label('Total Paid')}${chalk.hex('#00ff88').bold(`$${totalPaid.toLocaleString()}`)}
  ${txt.label('Outstanding')}${chalk.hex('#ffbb00').bold(`$${(totalInvoiced - totalPaid).toLocaleString()}`)}
  ${txt.label('Tasks')}${chalk.bold(String(tasks.length))}
  ${txt.label('Content Items')}${chalk.bold(String(content.length))}
    `, '💰 Financials'));

    console.log();
  }

  async clientUpdate(id: string, updates: Record<string, string>): Promise<void> {
    const payload: Record<string, unknown> = {};
    if (updates.name) payload.name = updates.name;
    if (updates.company) payload.company = updates.company;
    if (updates.email) payload.email = updates.email;
    if (updates.phone) payload.phone = updates.phone;
    if (updates.website) payload.website = updates.website;
    if (updates.industry) payload.industry = updates.industry;
    if (updates.status) payload.status = updates.status;
    if (updates.priority) payload.priority = updates.priority;
    if (updates.notes) payload.notes = updates.notes;
    if (updates.tags) payload.tags = updates.tags.split(',').map(t => t.trim());

    const client = this.store.updateClient(id, payload as any);
    if (!client) {
      console.log(errorBox(`  ${CROSS} Client '${id}' not found`));
      return;
    }

    console.log();
    console.log(successBox(`  ${CHECK} Client updated: ${chalk.bold(client.name)}`));
    console.log();
  }

  async clientDelete(id: string): Promise<void> {
    const deleted = this.store.deleteClient(id);
    if (!deleted) {
      console.log(errorBox(`  ${CROSS} Client '${id}' not found`));
      return;
    }
    console.log(successBox(`  ${CHECK} Client deleted`));
  }

  // ══════════════════════════════════════════════════════════════════
  // PROJECT MANAGEMENT
  // ══════════════════════════════════════════════════════════════════

  async projectList(): Promise<void> {
    const projects = this.store.getProjects();

    console.log();
    console.log(subsystemBanner('PROJECTS'));
    console.log();

    if (projects.length === 0) {
      console.log(`  ${txt.muted('No projects yet. Add one:')} ${txt.primary('aura agency project add <client-id> "<name>"')}`);
      console.log();
      return;
    }

    for (const project of projects) {
      const client = this.store.getClient(project.clientId);
      const tasks = this.store.getTasksByProject(project.id);
      const doneTasks = tasks.filter(t => t.status === 'done').length;
      const pipeline = this.websitePipeline.getPipeline(project.id);

      console.log(panelBox(`
  ${chalk.bold(project.name)} ${chalk.hex('#445566')(`(${project.type})`)}\n
  ${txt.label('Client')}${client ? `${client.name} @ ${client.company}` : project.clientId.slice(0, 8)}
  ${txt.label('Status')}${chalk.hex(project.status === 'completed' ? '#00ff88' : project.status === 'in-progress' ? '#00f0ff' : '#ffbb00').bold(` ${project.status.toUpperCase()} `)}
  ${txt.label('Budget')}${chalk.bold(`$${project.budget.toLocaleString()}`)}
  ${project.hoursEstimated > 0 ? `${txt.label('Hours')}${chalk.bold(`${project.hoursLogged}/${project.hoursEstimated}`)} ${progressBar(project.hoursLogged, project.hoursEstimated, 15)}\n` : ''}
  ${txt.label('Tasks')}${chalk.bold(`${doneTasks}/${tasks.length} done`)}
  ${pipeline ? `${txt.label('Pipeline')}${chalk.hex('#00f0ff').bold(pipeline.stage)}` : ''}
  ${project.deadline ? `${txt.label('Deadline')}${txt.muted(new Date(project.deadline).toLocaleDateString())}` : ''}
    `, project.id.slice(0, 8)));
    }

    console.log(`  ${txt.muted(`Total: ${projects.length} projects`)}`);
    console.log();
  }

  async projectAdd(clientId: string, name: string, options?: { type?: string; budget?: string; deadline?: string }): Promise<void> {
    const client = this.store.getClient(clientId);
    if (!client) {
      console.log(errorBox(`  ${CROSS} Client '${clientId}' not found`));
      return;
    }

    const project = this.store.addProject({
      clientId,
      name,
      description: '',
      status: 'planning',
      type: (options?.type as any) || 'website',
      budget: options?.budget ? parseFloat(options.budget) : 0,
      currency: 'USD',
      hoursEstimated: 0,
      milestones: [],
      deadline: options?.deadline ? new Date(options.deadline).getTime() : undefined,
    });

    // Auto-create a website pipeline linked to the existing project
    this.websitePipeline.createPipeline(project.id, clientId);

    // Record learning event
    this.learning.recordTaskCompletion(
      `Created project ${name} for ${client.name}`,
      'project-management',
      'agency-cli',
      'success',
      100,
      ['project', client.industry || 'general'],
    );

    console.log();
    console.log(successBox(`  ${CHECK} Project added: ${chalk.bold(project.name)}`));
    console.log(`  ${txt.label('Client')}${client.name} @ ${client.company}`);
    console.log(`  ${txt.label('ID')}${txt.code(project.id)}`);
    console.log(`  ${txt.label('Type')}${chalk.hex('#00f0ff').bold(project.type)}`);
    console.log();
  }

  async projectView(id: string): Promise<void> {
    const project = this.store.getProject(id);
    if (!project) {
      console.log(errorBox(`  ${CROSS} Project '${id}' not found`));
      return;
    }

    const client = this.store.getClient(project.clientId);
    const tasks = this.store.getTasksByProject(project.id);
    const pipeline = this.websitePipeline.getPipeline(project.id);

    console.log();
    console.log(panelBox(`
  ${chalk.bold(project.name)}\n
  ${txt.label('Client')}${client ? `${client.name} @ ${client.company}` : 'Unknown'}
  ${txt.label('Type')}${chalk.hex('#00f0ff').bold(project.type)}
  ${txt.label('Status')}${chalk.hex(project.status === 'completed' ? '#00ff88' : '#00f0ff').bold(` ${project.status.toUpperCase()} `)}
  ${txt.label('Budget')}${chalk.bold(`$${project.budget.toLocaleString()}`)}
  ${project.hoursEstimated > 0 ? `${txt.label('Hours')}${chalk.bold(`${project.hoursLogged}/${project.hoursEstimated}`)} ${progressBar(project.hoursLogged, project.hoursEstimated, 20)}\n` : ''}
  ${project.description ? `${txt.label('Description')}${txt.muted(project.description.slice(0, 200))}\n` : ''}
  ${project.deadline ? `${txt.label('Deadline')}${txt.muted(new Date(project.deadline).toLocaleDateString())}` : ''}
    `, `Project: ${project.id.slice(0, 8)}`));

    // Pipeline
    if (pipeline) {
      console.log(panelBox(this.websitePipeline.generateReport(id), '🚀 Pipeline'));
    }

    // Tasks
    if (tasks.length > 0) {
      console.log(panelBox(tasks.map(t =>
        `  ${t.status === 'done' ? txt.success( CHECK) : t.status === 'in-progress' ? txt.primary('→') : t.status === 'blocked' ? txt.error( CROSS) : '○'} ${chalk.bold(t.title)} ${chalk.hex('#445566')(t.status)} ${t.dueDate && t.dueDate < Date.now() && t.status !== 'done' ? txt.error(' OVERDUE') : ''}`
      ).join('\n'), '✅ Tasks'));
    }

    console.log();
  }

  async projectUpdate(id: string, updates: Record<string, string>): Promise<void> {
    const payload: Record<string, unknown> = {};
    if (updates.name) payload.name = updates.name;
    if (updates.description) payload.description = updates.description;
    if (updates.status) payload.status = updates.status;
    if (updates.budget) payload.budget = parseFloat(updates.budget);
    if (updates.deadline) payload.deadline = new Date(updates.deadline).getTime();

    const project = this.store.updateProject(id, payload as any);
    if (!project) {
      console.log(errorBox(`  ${CROSS} Project '${id}' not found`));
      return;
    }

    console.log(successBox(`  ${CHECK} Project updated: ${chalk.bold(project.name)}`));
  }

  async projectDelete(id: string): Promise<void> {
    const deleted = this.store.deleteProject(id);
    if (!deleted) {
      console.log(errorBox(`  ${CROSS} Project '${id}' not found`));
      return;
    }
    console.log(successBox(`  ${CHECK} Project deleted`));
  }

  async projectAdvancePipeline(projectId: string, notes?: string): Promise<void> {
    const pipeline = this.websitePipeline.advanceStage(projectId, notes);
    if (!pipeline) {
      console.log(errorBox(`  ${CROSS} No pipeline found for project '${projectId}'`));
      return;
    }
    console.log(successBox(`  ${CHECK} Pipeline advanced to: ${chalk.bold(pipeline.stage)}`));
  }

  // ══════════════════════════════════════════════════════════════════
  // TASK MANAGEMENT
  // ══════════════════════════════════════════════════════════════════

  async taskList(filter?: string): Promise<void> {
    let tasks = this.store.getTasks();

    if (filter === 'todo') tasks = tasks.filter(t => t.status === 'todo' || t.status === 'backlog');
    else if (filter === 'doing') tasks = tasks.filter(t => t.status === 'in-progress');
    else if (filter === 'done') tasks = tasks.filter(t => t.status === 'done');
    else if (filter === 'overdue') tasks = tasks.filter(t => t.dueDate && t.dueDate < Date.now() && t.status !== 'done');

    // Sort: overdue first, then by priority
    tasks.sort((a, b) => {
      const aOverdue = a.dueDate && a.dueDate < Date.now() && a.status !== 'done' ? 1 : 0;
      const bOverdue = b.dueDate && b.dueDate < Date.now() && b.status !== 'done' ? 1 : 0;
      if (aOverdue !== bOverdue) return bOverdue - aOverdue;
      const pOrder = { critical: 0, high: 1, medium: 2, low: 3 };
      return (pOrder[a.priority] || 3) - (pOrder[b.priority] || 3);
    });

    console.log();
    console.log(subsystemBanner('TASKS'));
    console.log();

    if (tasks.length === 0) {
      console.log(`  ${txt.muted('No tasks found.')}`);
      console.log();
      return;
    }

    for (const task of tasks) {
      const client = this.store.getClient(task.clientId);
      const isOverdue = task.dueDate && task.dueDate < Date.now() && task.status !== 'done';

      console.log(panelBox(`
  ${chalk.bold(task.title)}\n
  ${txt.label('Status')}${chalk.hex(task.status === 'done' ? '#00ff88' : task.status === 'in-progress' ? '#00f0ff' : task.status === 'blocked' ? '#ff2244' : '#ffbb00').bold(` ${task.status.toUpperCase()} `)}
  ${txt.label('Priority')}${chalk.hex(task.priority === 'critical' ? '#ff2244' : task.priority === 'high' ? '#ff6600' : task.priority === 'medium' ? '#ffbb00' : '#445566').bold(` ${task.priority.toUpperCase()} `)}
  ${isOverdue ? `  ${txt.error(' OVERDUE')}\n` : ''}
  ${client ? `${txt.label('Client')}${client.name}\n` : ''}
  ${task.assignee ? `${txt.label('Assignee')}${task.assignee}\n` : ''}
  ${task.dueDate ? `${txt.label('Due')}${txt.muted(new Date(task.dueDate).toLocaleDateString())} ${isOverdue ? txt.error('⚠ PAST DUE') : ''}\n` : ''}
  ${task.estimatedHours > 0 ? `${txt.label('Hours')}${chalk.bold(`${task.loggedHours}/${task.estimatedHours}`)}\n` : ''}
  ${task.tags.length > 0 ? `${txt.label('Tags')}${task.tags.map(t => chalk.hex('#445566')(`#${t}`)).join(' ')}` : ''}
    `, task.id.slice(0, 8)));
    }

    const total = tasks.length;
    const done = tasks.filter(t => t.status === 'done').length;
    console.log(`  ${txt.muted(`Showing ${total} tasks | ${done} done | ${total - done} remaining`)}`);
    console.log();
  }

  async taskAdd(projectId: string, title: string, options?: { priority?: string; assignee?: string; dueDate?: string; description?: string }): Promise<void> {
    const project = this.store.getProject(projectId);
    if (!project) {
      console.log(errorBox(`  ${CROSS} Project '${projectId}' not found`));
      return;
    }

    const task = this.store.addTask({
      projectId,
      clientId: project.clientId,
      title,
      description: options?.description || '',
      status: 'todo',
      priority: (options?.priority as any) || 'medium',
      assignee: options?.assignee || 'unassigned',
      dueDate: options?.dueDate ? new Date(options.dueDate).getTime() : undefined,
      estimatedHours: 0,
      tags: [],
    });

    console.log(successBox(`  ${CHECK} Task added: ${chalk.bold(task.title)}`));
    console.log(`  ${txt.label('ID')}${txt.code(task.id)}`);
    console.log(`  ${txt.label('Project')}${project.name}`);
    console.log();
  }

  async taskUpdate(id: string, updates: Record<string, string>): Promise<void> {
    const payload: Record<string, unknown> = {};
    if (updates.title) payload.title = updates.title;
    if (updates.status) payload.status = updates.status;
    if (updates.priority) payload.priority = updates.priority;
    if (updates.assignee) payload.assignee = updates.assignee;
    if (updates.dueDate) payload.dueDate = new Date(updates.dueDate).getTime();
    if (updates.hours) payload.loggedHours = parseFloat(updates.hours);
    if (updates.description) payload.description = updates.description;

    const task = this.store.updateTask(id, payload as any);
    if (!task) {
      console.log(errorBox(`  ${CROSS} Task '${id}' not found`));
      return;
    }

    // If task completed, record learning
    if (updates.status === 'done') {
      this.learning.recordTaskCompletion(
        task.title,
        'task-management',
        task.assignee || 'system',
        'success',
        0,
        task.tags,
      );
    }

    console.log(successBox(`  ${CHECK} Task updated: ${chalk.bold(task.title)}`));
  }

  async taskDelete(id: string): Promise<void> {
    const deleted = this.store.deleteTask(id);
    if (!deleted) {
      console.log(errorBox(`  ${CROSS} Task '${id}' not found`));
      return;
    }
    console.log(successBox(`  ${CHECK} Task deleted`));
  }

  // ══════════════════════════════════════════════════════════════════
  // INVOICING
  // ══════════════════════════════════════════════════════════════════

  async invoiceList(): Promise<void> {
    const invoices = this.store.getInvoices();

    console.log();
    console.log(subsystemBanner('INVOICES'));
    console.log();

    if (invoices.length === 0) {
      console.log(`  ${txt.muted('No invoices yet. Generate one:')} ${txt.primary('aura agency invoice create <client-id>')}`);
      console.log();
      return;
    }

    for (const inv of invoices) {
      const client = this.store.getClient(inv.clientId);
      const statusColor = inv.status === 'paid' ? '#00ff88' : inv.status === 'overdue' ? '#ff2244' : inv.status === 'sent' ? '#00f0ff' : '#ffbb00';

      console.log(panelBox(`
  ${chalk.bold(inv.number)}
  ${client ? `  ${txt.muted(client.name)}` : ''}\n
  ${txt.label('Total')}${chalk.bold(`$${inv.total.toLocaleString()}`)}
  ${txt.label('Status')}${chalk.hex(statusColor).bold(` ${inv.status.toUpperCase()} `)}
  ${txt.label('Issued')}${txt.muted(new Date(inv.issuedAt).toLocaleDateString())}
  ${txt.label('Due')}${txt.muted(new Date(inv.dueAt).toLocaleDateString())}
  ${inv.paidAt ? `${txt.label('Paid')}${txt.muted(new Date(inv.paidAt).toLocaleDateString())}` : ''}
  ${txt.label('Items')}${chalk.bold(String(inv.items.length))}
    `, inv.id.slice(0, 8)));
    }

    const total = invoices.reduce((s, i) => s + i.total, 0);
    const paid = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + i.total, 0);
    const overdue = invoices.filter(i => i.status === 'overdue').reduce((s, i) => s + i.total, 0);
    console.log(`  ${txt.muted(`Total: $${total.toLocaleString()}  |  Paid: $${paid.toLocaleString()}  |  Overdue: $${overdue.toLocaleString()}`)}`);
    console.log();
  }

  async invoiceCreate(clientId: string, options?: { items?: string; dueDays?: string }): Promise<void> {
    const client = this.store.getClient(clientId);
    if (!client) {
      console.log(errorBox(`  ${CROSS} Client '${clientId}' not found`));
      return;
    }

    const config = this.store.getConfig();
    const dueDays = options?.dueDays ? parseInt(options.dueDays) : config.defaultPaymentTerms;

    // Default items if none specified
    const defaultItems = [
      { description: 'Web Development Services', quantity: 1, unitPrice: 0, total: 0, type: 'fixed' as const },
    ];

    const items = options?.items
      ? options.items.split('|').map(item => {
          const [desc, qty, price] = item.split(',');
          const quantity = parseFloat(qty || '1');
          const unitPrice = parseFloat(price || '0');
          return {
            description: desc || 'Service',
            quantity,
            unitPrice,
            total: quantity * unitPrice,
            type: 'fixed' as const,
          };
        })
      : defaultItems;

    const invoice = this.store.generateInvoice({
      clientId,
      items,
      currency: config.currency,
      status: 'draft',
      dueAt: Date.now() + dueDays * 24 * 60 * 60 * 1000,
      notes: '',
    });

    console.log(successBox(`  ${CHECK} Invoice generated: ${chalk.bold(invoice.number)}`));
    console.log(`  ${txt.label('Client')}${client.name} @ ${client.company}`);
    console.log(`  ${txt.label('Total')}${chalk.bold(`$${invoice.total.toLocaleString()}`)}`);
    console.log(`  ${txt.label('Due')}${txt.muted(new Date(invoice.dueAt).toLocaleDateString())}`);
    console.log(`  ${txt.label('ID')}${txt.code(invoice.id)}`);
    console.log();

    // Print items
    console.log(panelBox(invoice.items.map(item =>
      `  ${chalk.bold(item.description)}  ${item.quantity}x @ $${item.unitPrice}  =  ${chalk.bold(`$${item.total}`)}`
    ).join('\n'), '📋 Items'));
    console.log();
  }

  async invoiceSend(id: string): Promise<void> {
    const invoice = this.store.updateInvoice(id, { status: 'sent' });
    if (!invoice) {
      console.log(errorBox(`  ${CROSS} Invoice '${id}' not found`));
      return;
    }
    console.log(successBox(`  ${CHECK} Invoice ${invoice.number} marked as sent`));
    console.log();
    console.log(panelBox(`
  ${txt.label('Invoice')}${chalk.bold(invoice.number)}
  ${txt.label('Total')}${chalk.bold(`$${invoice.total.toLocaleString()}`)}
  ${txt.label('Due')}${txt.muted(new Date(invoice.dueAt).toLocaleDateString())}
    `, 'Invoice Sent'));
    console.log();
  }

  async invoicePay(id: string): Promise<void> {
    const invoice = this.store.updateInvoice(id, { status: 'paid', paidAt: Date.now() });
    if (!invoice) {
      console.log(errorBox(`  ${CROSS} Invoice '${id}' not found`));
      return;
    }
    console.log(successBox(`  ${CHECK} Invoice ${invoice.number} marked as paid — $${invoice.total.toLocaleString()}`));
  }

  // ══════════════════════════════════════════════════════════════════
  // SCHEDULING & AUTOMATION
  // ══════════════════════════════════════════════════════════════════

  async scheduleList(): Promise<void> {
    const schedules = this.store.getSchedules();

    console.log();
    console.log(subsystemBanner('SCHEDULES'));
    console.log();

    if (schedules.length === 0) {
      console.log(`  ${txt.muted('No schedules. Create one:')} ${txt.primary('aura agency schedule add "<name>" "<cron>" <workflow-id>')}`);
      console.log(`  ${txt.muted('Presets:')} daily-morning, daily-noon, daily-evening, weekly-monday, hourly`);
      console.log();
      return;
    }

    for (const s of schedules) {
      const preset = Object.entries(SCHEDULE_PRESETS).find(([, v]) => v.cron === s.cronExpression);

      console.log(panelBox(`
  ${chalk.bold(s.name)} ${s.enabled ? txt.success(' ● ACTIVE') : txt.muted(' ○ PAUSED')}\n
  ${txt.label('Cron')}${chalk.hex('#00f0ff')(s.cronExpression)}
  ${preset ? `${txt.label('Preset')}${txt.muted(preset[0])} — ${preset[1].description}\n` : ''}
  ${txt.label('Workflow')}${txt.code(s.workflowId)}
  ${txt.label('Runs')}${chalk.bold(String(s.runCount))} ${s.runCount > 0 ? `(${Math.round((s.successCount / s.runCount) * 100)}% success)` : ''}
  ${s.lastRun ? `${txt.label('Last Run')}${txt.muted(new Date(s.lastRun).toLocaleString())}\n` : ''}
  ${s.nextRun ? `${txt.label('Next Run')}${txt.muted(new Date(s.nextRun).toLocaleString())}\n` : ''}
  ${s.description ? `\n  ${txt.muted(s.description)}` : ''}
    `, s.id.slice(0, 8)));
    }

    console.log(`  ${txt.muted(`Scheduler: ${this.scheduler.isRunning() ? txt.success('RUNNING') : txt.warning('STOPPED')}`)}`);
    console.log();
  }

  async scheduleAdd(name: string, cronExpression: string, workflowId: string, description?: string): Promise<void> {
    // Check if it's a preset name
    const preset = SCHEDULE_PRESETS[cronExpression];
    const cron = preset ? preset.cron : cronExpression;

    const schedule = this.store.addSchedule({
      name,
      description: description || (preset ? preset.description : ''),
      workflowId,
      cronExpression: cron,
      enabled: true,
      nextRun: undefined,
    });

    // Ensure scheduler is running
    if (!this.scheduler.isRunning()) {
      this.scheduler.start();
    }

    console.log(successBox(`  ${CHECK} Schedule created: ${chalk.bold(schedule.name)}`));
    console.log(`  ${txt.label('Cron')}${chalk.hex('#00f0ff')(cron)}`);
    console.log(`  ${txt.label('Workflow')}${txt.code(workflowId)}`);
    console.log(`  ${txt.label('ID')}${txt.code(schedule.id)}`);
    console.log();
  }

  async scheduleToggle(id: string): Promise<void> {
    const schedule = this.store.getSchedule(id);
    if (!schedule) {
      console.log(errorBox(`  ${CROSS} Schedule '${id}' not found`));
      return;
    }

    this.store.updateSchedule(id, { enabled: !schedule.enabled });
    const nowEnabled = !schedule.enabled;
    console.log(successBox(`  ${CHECK} Schedule '${schedule.name}' ${nowEnabled ? 'enabled' : 'disabled'}`));
  }

  async scheduleDelete(id: string): Promise<void> {
    const deleted = this.store.deleteSchedule(id);
    if (!deleted) {
      console.log(errorBox(`  ${CROSS} Schedule '${id}' not found`));
      return;
    }
    console.log(successBox(`  ${CHECK} Schedule deleted`));
  }

  async scheduleStart(): Promise<void> {
    this.scheduler.start();
    console.log(successBox(`  ${CHECK} Scheduler started`));
  }

  async scheduleStop(): Promise<void> {
    this.scheduler.stop();
    console.log(successBox(`  ${CHECK} Scheduler stopped`));
  }

  // ══════════════════════════════════════════════════════════════════
  // CONTENT CALENDAR
  // ══════════════════════════════════════════════════════════════════

  async contentList(filter?: string): Promise<void> {
    let items = this.store.getContentItems();

    if (filter === 'scheduled') items = items.filter(c => c.status === 'scheduled');
    else if (filter === 'published') items = items.filter(c => c.status === 'published');
    else if (filter === 'draft') items = items.filter(c => c.status === 'draft');

    // Sort by scheduled date
    items.sort((a, b) => (a.scheduledAt || 0) - (b.scheduledAt || 0));

    console.log();
    console.log(subsystemBanner('CONTENT CALENDAR'));
    console.log();

    if (items.length === 0) {
      console.log(`  ${txt.muted('No content items.')}`);
      console.log();
      return;
    }

    for (const item of items) {
      const client = this.store.getClient(item.clientId);
      const statusColor = item.status === 'published' ? '#00ff88' : item.status === 'scheduled' ? '#00f0ff' : item.status === 'draft' ? '#ffbb00' : '#445566';

      console.log(panelBox(`
  ${chalk.bold(item.title)} ${chalk.hex('#445566')(`[${item.platform}]`)}\n
  ${txt.label('Status')}${chalk.hex(statusColor).bold(` ${item.status.toUpperCase()} `)}
  ${client ? `${txt.label('Client')}${client.name}\n` : ''}
  ${item.scheduledAt ? `${txt.label('Scheduled')}${txt.muted(new Date(item.scheduledAt).toLocaleString())}\n` : ''}
  ${item.publishedAt ? `${txt.label('Published')}${txt.muted(new Date(item.publishedAt).toLocaleString())}\n` : ''}
  ${item.engagement ? `${txt.label('Engagement')}❤️ ${item.engagement.likes} 💬 ${item.engagement.comments} 🔄 ${item.engagement.shares}\n` : ''}
  ${item.tags.length > 0 ? `${txt.label('Tags')}${item.tags.map(t => chalk.hex('#445566')(`#${t}`)).join(' ')}` : ''}
    `, item.id.slice(0, 8)));
    }

    console.log(`  ${txt.muted(`Total: ${items.length} items`)}`);
    console.log();
  }

  async contentAdd(clientId: string, platform: string, title: string, scheduledAt?: string): Promise<void> {
    const client = this.store.getClient(clientId);
    if (!client) {
      console.log(errorBox(`  ${CROSS} Client '${clientId}' not found`));
      return;
    }

    const validPlatforms = ['twitter', 'linkedin', 'instagram', 'facebook', 'tiktok', 'youtube', 'blog', 'newsletter'];
    const platformLower = platform.toLowerCase();
    if (!validPlatforms.includes(platformLower)) {
      console.log(errorBox(`  ${CROSS} Invalid platform '${platform}'. Valid: ${validPlatforms.join(', ')}`));
      return;
    }

    const item = this.store.addContentItem({
      clientId,
      platform: platformLower as any,
      title,
      content: '',
      mediaUrls: [],
      status: 'draft',
      scheduledAt: scheduledAt ? new Date(scheduledAt).getTime() : Date.now() + 7 * 24 * 60 * 60 * 1000,
      tags: [],
    });

    console.log(successBox(`  ${CHECK} Content item added: ${chalk.bold(item.title)}`));
    console.log(`  ${txt.label('Platform')}${chalk.hex('#00f0ff').bold(platform)}`);
    console.log(`  ${txt.label('Client')}${client.name}`);
    console.log(`  ${txt.label('ID')}${txt.code(item.id)}`);
    console.log();
  }

  async contentPublish(id: string): Promise<void> {
    const item = this.store.updateContentItem(id, { status: 'published', publishedAt: Date.now() });
    if (!item) {
      console.log(errorBox(`  ${CROSS} Content item '${id}' not found`));
      return;
    }
    console.log(successBox(`  ${CHECK} Content published: ${chalk.bold(item.title)}`));
  }

  async contentDelete(id: string): Promise<void> {
    const deleted = this.store.deleteContentItem(id);
    if (!deleted) {
      console.log(errorBox(`  ${CROSS} Content item '${id}' not found`));
      return;
    }
    console.log(successBox(`  ${CHECK} Content item deleted`));
  }

  // ══════════════════════════════════════════════════════════════════
  // SELF-LEARNING
  // ══════════════════════════════════════════════════════════════════

  async learningStatus(): Promise<void> {
    const stats = this.learning.getStats();
    const skills = this.store.getLearnedSkills();
    const records = this.store.getLearningRecords();

    console.log();
    console.log(subsystemBanner('SELF-LEARNING'));
    console.log();

    console.log(panelBox(`
  ${metricsGrid([
    { label: 'Records', value: stats.totalRecords, color: '#b044ff' },
    { label: 'Skills', value: stats.totalSkills, color: '#00ff88' },
    { label: 'Success Rate', value: `${Math.round(stats.averageSuccessRate * 100)}%`, color: stats.averageSuccessRate > 0.7 ? '#00ff88' : '#ffbb00' },
  ], 3)}

  ${stats.topPatterns.length > 0 ? `\n  ${txt.muted('Top Patterns:')}\n  ${stats.topPatterns.map(p => `    ${txt.primary('▸')} ${p}`).join('\n')}` : ''}
    `, '🧠 Learning Stats'));

    if (skills.length > 0) {
      console.log(divider('─', 50));
      console.log(`  ${chalk.bold('Generated Skills:')}`);
      console.log();
      for (const skill of skills) {
        const successColor = skill.successRate > 0.8 ? '#00ff88' : skill.successRate > 0.5 ? '#ffbb00' : '#ff2244';
        console.log(panelBox(`
  ${chalk.bold(skill.name)}\n
  ${txt.muted(skill.description.slice(0, 150))}\n
  ${txt.label('Trigger')}${chalk.hex('#00f0ff')(skill.trigger)}
  ${txt.label('Frequency')}${chalk.bold(String(skill.frequency))}
  ${txt.label('Success Rate')}${chalk.hex(successColor).bold(`${Math.round(skill.successRate * 100)}%`)}
  ${txt.label('Steps')}${chalk.bold(String(skill.steps.length))}
  ${txt.label('Last Used')}${txt.muted(new Date(skill.lastUsed).toLocaleDateString())}

  ${txt.muted('Steps:')}
  ${skill.steps.map((s, i) => `    ${txt.primary(`${i + 1}.`)} ${chalk.bold(s.action)} ${txt.dim('→')} ${txt.muted(s.agent)}`).join('\n')}
    `, skill.id.slice(0, 8)));
      }
    }

    console.log();
  }
}
