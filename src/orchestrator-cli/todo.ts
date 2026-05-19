// ═══════════════════════════════════════════════════════════════════════════
// AURA CLI — TODO Management Controller
// Commands: todo, todo add, todo list, todo done, todo suggest
// Parses natural language prompts to extract tasks and auto-suggests
// ═══════════════════════════════════════════════════════════════════════════

import { loadConfig, saveConfig, type TodoEntry, type TodoPriority, type TodoStatus } from './config.js';
import { v4 as uuid } from 'uuid';
import chalk from 'chalk';

// ─── Parse natural language prompt into a task ───────────────────────────

const PRIORITY_KEYWORDS: Record<string, TodoPriority> = {
  critical: 'critical',
  urgent: 'critical',
  emergency: 'critical',
  'asap': 'critical',
  important: 'high',
  high: 'high',
  major: 'high',
  medium: 'medium',
  normal: 'medium',
  low: 'low',
  minor: 'low',
  trivial: 'low',
};

const TAG_KEYWORDS: { keywords: string[]; tags: string[] }[] = [
  { keywords: ['deploy', 'release', 'host', 'infra', 'server', 'cloud', 'ci/cd', 'pipeline'], tags: ['devops'] },
  { keywords: ['code', 'bug', 'feature', 'implement', 'develop', 'program', 'api', 'backend'], tags: ['development'] },
  { keywords: ['design', 'ui', 'ux', 'layout', 'mockup', 'prototype', 'figma', 'frontend'], tags: ['design'] },
  { keywords: ['social', 'twitter', 'linkedin', 'post', 'tweet', 'content'], tags: ['social-media'] },
  { keywords: ['seo', 'ranking', 'keyword', 'traffic', 'meta'], tags: ['seo'] },
  { keywords: ['test', 'qa', 'coverage', 'assert', 'testing'], tags: ['testing'] },
  { keywords: ['database', 'sql', 'schema', 'migration', 'query'], tags: ['database'] },
  { keywords: ['research', 'investigate', 'find', 'search'], tags: ['research'] },
  { keywords: ['email', 'outreach', 'campaign', 'newsletter'], tags: ['marketing'] },
  { keywords: ['invoice', 'bill', 'payment', 'budget', 'revenue', 'finance'], tags: ['finance'] },
  { keywords: ['customer', 'client', 'support', 'help'], tags: ['support'] },
  { keywords: ['brand', 'logo', 'identity', 'branding'], tags: ['branding'] },
  { keywords: ['security', 'auth', 'permission', 'encrypt'], tags: ['security'] },
  { keywords: ['doc', 'documentation', 'readme', 'guide', 'wiki'], tags: ['documentation'] },
  { keywords: ['video', 'edit', 'render', 'animation', 'clip'], tags: ['video'] },
  { keywords: ['image', 'picture', 'photo', 'graphic', 'thumbnail'], tags: ['graphics'] },
];

export function parsePromptToTask(prompt: string): { title: string; priority: TodoPriority; tags: string[]; description?: string } {
  const lower = prompt.toLowerCase();

  // Detect priority from keywords
  let priority: TodoPriority = 'medium';
  for (const [kw, p] of Object.entries(PRIORITY_KEYWORDS)) {
    if (lower.includes(kw)) {
      priority = p;
      break;
    }
  }

  // Detect tags from keywords
  const tags = new Set<string>();
  for (const entry of TAG_KEYWORDS) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      entry.tags.forEach((t) => tags.add(t));
    }
  }

  // Clean up the title: capitalize first letter, remove leading noise
  let title = prompt.trim();
  // Remove common prefixes
  title = title.replace(/^(i need (to )?|need to |please |can you |could you |would you |i want (to )?|help me )/i, '');
  // Capitalize first letter
  title = title.charAt(0).toUpperCase() + title.slice(1);

  return {
    title,
    priority,
    tags: [...tags],
    description: prompt.length > 80 ? prompt : undefined,
  };
}

// ─── CRUD Operations ──────────────────────────────────────────────────────

export function addTask(
  titleOrPrompt: string,
  options?: {
    priority?: TodoPriority;
    tags?: string[];
    description?: string;
    suggested?: boolean;
    source?: string;
  }
): { success: boolean; message: string; task?: TodoEntry } {
  if (!titleOrPrompt || titleOrPrompt.trim().length === 0) {
    return { success: false, message: 'Error: Task description is required.' };
  }

  // Parse the prompt if it looks like natural language (no explicit options given)
  const parsed = !options?.priority && !options?.tags
    ? parsePromptToTask(titleOrPrompt)
    : { title: titleOrPrompt.trim(), priority: options?.priority ?? 'medium', tags: options?.tags ?? [], description: options?.description };

  const config = loadConfig();

  const task: TodoEntry = {
    id: uuid().slice(0, 8),
    title: parsed.title,
    description: parsed.description || options?.description,
    priority: options?.priority ?? parsed.priority,
    status: 'todo',
    tags: options?.tags ?? parsed.tags,
    suggested: options?.suggested ?? false,
    source: options?.source,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  config.todos.push(task);
  saveConfig(config);

  return {
    success: true,
    message: `✓ Task "${task.title}" added [${task.priority}]`,
    task,
  };
}

export function listTasks(filter?: { status?: TodoStatus; priority?: TodoPriority; tag?: string }): TodoEntry[] {
  const config = loadConfig();
  let tasks = config.todos;

  if (filter?.status) {
    tasks = tasks.filter((t) => t.status === filter.status);
  }
  if (filter?.priority) {
    tasks = tasks.filter((t) => t.priority === filter.priority);
  }
  if (filter?.tag) {
    tasks = tasks.filter((t) => t.tags.includes(filter.tag!.toLowerCase()));
  }

  // Sort: suggested last, then by priority
  const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
  tasks.sort((a, b) => {
    if (a.suggested !== b.suggested) return a.suggested ? 1 : -1;
    return (priorityOrder[a.priority] ?? 99) - (priorityOrder[b.priority] ?? 99);
  });

  return tasks;
}

export function updateTaskStatus(
  id: string,
  status: TodoStatus
): { success: boolean; message: string; task?: TodoEntry } {
  const config = loadConfig();
  const task = config.todos.find((t) => t.id === id);

  if (!task) {
    return { success: false, message: `Error: Task "${id}" not found.` };
  }

  task.status = status;
  task.updatedAt = new Date().toISOString();
  saveConfig(config);

  return {
    success: true,
    message: `✓ Task "${task.title}" → ${status}`,
    task,
  };
}

export function deleteTask(id: string): { success: boolean; message: string } {
  const config = loadConfig();
  const idx = config.todos.findIndex((t) => t.id === id);

  if (idx === -1) {
    return { success: false, message: `Error: Task "${id}" not found.` };
  }

  const removed = config.todos.splice(idx, 1)[0];
  saveConfig(config);

  return { success: true, message: `✓ Task "${removed.title}" deleted.` };
}

// ─── Suggestion Engine ────────────────────────────────────────────────────

export function suggestTasks(): TodoEntry[] {
  const config = loadConfig();

  // Generate suggestions based on registered agents and skills
  const suggestions: TodoEntry[] = [];
  const now = new Date().toISOString();

  // Suggest tasks based on registered agents
  for (const agent of config.agents) {
    const existingSuggested = config.todos.filter((t) => t.suggested && t.tags.includes(agent.role));
    if (existingSuggested.length >= 2) continue; // Don't suggest too many for same role

    const suggestionTemplates: Record<string, string[]> = {
      coder: ['Review and refactor legacy code', 'Set up automated testing pipeline', 'Implement API rate limiting'],
      designer: ['Create design system component library', 'Audit UI accessibility compliance', 'Design responsive mobile layouts'],
      researcher: ['Competitive analysis report', 'Market trend research', 'Technology landscape assessment'],
      devops: ['Set up CI/CD pipeline', 'Configure monitoring and alerting', 'Audit infrastructure costs'],
      analyst: ['Generate weekly performance report', 'Analyze user behavior patterns', 'Data quality audit'],
      'social-media': ['Schedule weekly content calendar', 'Engage with community mentions', 'Analyze post performance'],
      planner: ['Create project roadmap', 'Define sprint goals', 'Document architecture decisions'],
      seo: ['Technical SEO audit', 'Optimize page load speed', 'Keyword gap analysis'],
      marketer: ['Draft email campaign sequence', 'Create landing page copy', 'Plan content distribution'],
      'content-creator': ['Write blog post draft', 'Create social media graphics', 'Record video tutorial'],
      'brand-strategist': ['Define brand voice guidelines', 'Create messaging framework', 'Audit brand consistency'],
      sales: ['Prepare sales deck for Q2', 'Build prospect list', 'Create case study template'],
      support: ['Review support ticket trends', 'Update FAQ documentation', 'Create customer feedback loop'],
    };

    const templates = suggestionTemplates[agent.role];
    if (templates) {
      const template = templates[existingSuggested.length % templates.length];
      suggestions.push({
        id: uuid().slice(0, 8),
        title: `${template} (${agent.name})`,
        priority: 'medium',
        status: 'backlog',
        tags: [agent.role, 'suggested'],
        suggested: true,
        source: `agent:${agent.name}`,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  // Suggest tasks based on registered skills
  for (const skill of config.skills) {
    const existingSkillSuggested = config.todos.filter((t) => t.suggested && t.tags.includes(skill.name));
    if (existingSkillSuggested.length >= 1) continue;

    const skillSuggestions: Record<string, string[]> = {
      'web-scraper': ['Set up web scraping pipeline for competitor prices'],
      'code-analyzer': ['Run full codebase static analysis', 'Set up automated code quality gates'],
      'image-generator': ['Generate marketing banner variants for A/B test'],
      'llm-inference': ['Set up local LLM for code completion', 'Build a Q&A bot using RAG pipeline'],
      'embedding-generator': ['Create semantic search index for documentation'],
      'speech-to-text': ['Transcribe team meeting recordings', 'Build voice memo search tool'],
      'text-to-speech': ['Generate voiceover for product demo video'],
      'sentiment-analyzer': ['Analyze customer feedback sentiment trends'],
      'recommendation-engine': ['Build content recommendation system for website'],
      'video-generator': ['Generate product demo video from script'],
      filesystem: ['Organize project file structure', 'Set up automated backup system'],
      database: ['Optimize slow database queries', 'Set up database backup schedule'],
      search: ['Build internal knowledge base search', 'Set up documentation search index'],
      'vector-store': ['Set up RAG pipeline with vector search'],
      'data-pipeline': ['Build ETL pipeline for analytics data'],
      'cache-manager': ['Implement Redis caching for API endpoints'],
      analytics: ['Set up analytics dashboards', 'Create weekly metrics report'],
      logging: ['Centralize logs with structured logging pipeline'],
      monitoring: ['Configure uptime monitoring and alerting'],
      'task-planner': ['Decompose epics into actionable tasks', 'Create sprint backlog'],
      'memory-store': ['Set up persistent agent memory across sessions'],
      'workflow-engine': ['Build automated content publishing workflow'],
      'eval-harness': ['Set up automated eval pipeline for agent outputs'],
      'vulnerability-scanner': ['Run security audit on dependencies', 'Schedule weekly CVE scans'],
      'secret-detector': ['Scan repo for hardcoded secrets before release'],
      'auth-manager': ['Set up OAuth flow for application'],
      'docker-manager': ['Containerize application for deployment'],
      'kubernetes-connector': ['Set up Kubernetes deployment pipeline'],
      'terraform-provider': ['Define infrastructure as code for cloud setup'],
      'slack-connector': ['Integrate deployment notifications to Slack'],
      'discord-bot': ['Build community bot for Discord server'],
      'telegram-connector': ['Set up Telegram notification bot'],
      notifications: ['Configure multi-channel alerting system'],
      'jira-connector': ['Sync GitHub issues to Jira board'],
      'linear-connector': ['Create Linear issue from bug report'],
      'notion-connector': ['Sync project docs to Notion workspace'],
      'google-drive': ['Set up automated report backups to Drive'],
      'document-generator': ['Generate PDF invoices automatically'],
      'api-tester': ['Write API integration tests for endpoints'],
      'doc-generator': ['Auto-generate API documentation from code'],
      'code-formatter': ['Set up automated code formatting on commit'],
      'figma-connector': ['Import design tokens from Figma'],
      'shopify-connector': ['Set up automated inventory sync'],
      'git-manager': ['Automate PR review workflow'],
      'cms-connector': ['Set up automated content publishing pipeline'],
    };

    const templates2 = skillSuggestions[skill.name];
    if (templates2 && !suggestions.some((s) => s.tags.includes(skill.name))) {
      const template = templates2[existingSkillSuggested.length % templates2.length];
      suggestions.push({
        id: uuid().slice(0, 8),
        title: template,
        priority: 'medium',
        status: 'backlog',
        tags: [skill.name, 'suggested'],
        suggested: true,
        source: `skill:${skill.name}`,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  return suggestions;
}

// ─── Render ────────────────────────────────────────────────────────────────

const STATUS_ICONS: Record<TodoStatus, string> = {
  backlog: '○',
  todo: '◷',
  'in-progress': '◉',
  review: '◎',
  done: '✓',
  blocked: '⊘',
};

const STATUS_COLORS: Record<TodoStatus, string> = {
  backlog: '#445566',
  todo: '#00f0ff',
  'in-progress': '#ffbb00',
  review: '#b044ff',
  done: '#00ff88',
  blocked: '#ff2244',
};

const PRIORITY_LABELS: Record<TodoPriority, string> = {
  critical: 'CRIT',
  high: 'HIGH',
  medium: 'MED',
  low: 'LOW',
};

const PRIORITY_COLORS: Record<TodoPriority, string> = {
  critical: '#ff2244',
  high: '#ff8800',
  medium: '#00f0ff',
  low: '#445566',
};

export function renderTodoDashboard(tasks: TodoEntry[], showSuggested: boolean = false): string {
  if (tasks.length === 0) {
    return '  No tasks found. Use "aura todo add <task>" to create one.';
  }

  const lines: string[] = [];

  // Stats bar
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'done').length;
  const inProgress = tasks.filter((t) => t.status === 'in-progress').length;
  const blocked = tasks.filter((t) => t.status === 'blocked').length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  lines.push('');
  lines.push(`  ${chalk.hex('#445566')('Tasks:')} ${chalk.white(String(total))}  ${chalk.hex('#00ff88')(`${done} done`)}  ${chalk.hex('#ffbb00')(`${inProgress} active`)}  ${chalk.hex('#ff2244')(`${blocked} blocked`)}  ${chalk.hex('#445566')(`${pct}% complete`)}`);

  // Progress bar
  const barLen = 30;
  const filled = Math.round((done / Math.max(total, 1)) * barLen);
  const progress = chalk.hex('#00ff88')('█'.repeat(filled)) + chalk.hex('#2a2a2a')('█'.repeat(barLen - filled));
  lines.push(`  ${chalk.hex('#445566')('Progress:')} ${progress}`);
  lines.push('');

  // Header
  const header = [
    chalk.hex('#00f0ff').bold('ID'.padEnd(10)),
    chalk.hex('#00f0ff').bold('STATUS'.padEnd(14)),
    chalk.hex('#00f0ff').bold('PRIORITY'.padEnd(8)),
    chalk.hex('#00f0ff').bold('TITLE'),
  ].join('');
  lines.push(`  ${'─'.repeat(78)}`);
  lines.push(`  ${header}`);
  lines.push(`  ${'─'.repeat(78)}`);

  // Rows
  for (const task of tasks) {
    if (task.suggested && !showSuggested) continue;

    const statusIcon = STATUS_ICONS[task.status];
    const statusStr = chalk.hex(STATUS_COLORS[task.status])(`${statusIcon} ${task.status.padEnd(10)}`);
    const priorityStr = chalk.hex(PRIORITY_COLORS[task.priority])(PRIORITY_LABELS[task.priority].padEnd(6));
    const titleStr = task.suggested
      ? chalk.hex('#445566')(`${task.title} ${chalk.dim('[suggested]')}`)
      : chalk.white(task.title);

    // Tags
    const tagStr = task.tags.length > 0
      ? ` ${chalk.hex('#445566')(task.tags.map((t) => `#${t}`).join(' '))}`
      : '';

    lines.push(`  ${chalk.hex('#445566')(task.id.padEnd(10))}${statusStr} ${priorityStr} ${titleStr}${tagStr}`);
  }

  lines.push(`  ${'─'.repeat(78)}`);
  lines.push(`  ${chalk.hex('#445566')(`${tasks.filter((t) => !t.suggested).length} active task(s)`)}`);
  lines.push('');

  return lines.join('\n');
}

export function renderSuggestions(suggestions: TodoEntry[]): string {
  if (suggestions.length === 0) {
    return '  No suggestions available right now. Register agents or skills first.';
  }

  const lines: string[] = [];
  lines.push('');
  lines.push(`  ${chalk.hex('#00f0ff').bold('💡 SUGGESTED TASKS')}`);
  lines.push(`  ${chalk.hex('#445566')('Based on your registered agents and skills')}`);
  lines.push('');

  // Group by source
  const grouped: Record<string, TodoEntry[]> = {};
  for (const s of suggestions) {
    const key = s.source?.startsWith('agent:') ? 'Agent Tasks' : 'Skill Tasks';
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(s);
  }

  for (const [group, items] of Object.entries(grouped)) {
    lines.push(`  ${chalk.hex('#b044ff').bold(group)}`);
    for (const item of items) {
      const tagStr = item.tags.filter((t) => t !== 'suggested').map((t) => `#${t}`).join(' ');
      lines.push(`    ${chalk.hex('#00ff88')('▸')} ${chalk.white(item.title)} ${chalk.hex('#445566')(tagStr)}`);
    }
    lines.push('');
  }

  lines.push(`  ${chalk.hex('#445566')('To add a suggestion:')} ${chalk.white('aura todo add "<title>"')}`);
  lines.push(`  ${chalk.hex('#445566')('To add all:')} ${chalk.white('aura todo add-suggested')}`);
  lines.push('');

  return lines.join('\n');
}

export function getStats(): { total: number; done: number; inProgress: number; blocked: number; suggested: number } {
  const config = loadConfig();
  const todos = config.todos;
  return {
    total: todos.length,
    done: todos.filter((t) => t.status === 'done').length,
    inProgress: todos.filter((t) => t.status === 'in-progress').length,
    blocked: todos.filter((t) => t.status === 'blocked').length,
    suggested: todos.filter((t) => t.suggested).length,
  };
}
