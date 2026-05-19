// ═══════════════════════════════════════════════════════════════════════════
// orchestrator-cli — Orchestration Engine
// Command: run "<prompt>"
// Parses the prompt, matches against available skills/agents in config
// ═══════════════════════════════════════════════════════════════════════════

import { loadConfig, type AgentEntry, type SkillEntry } from './config.js';
import { parsePromptToTask, addTask } from './todo.js';
import chalk from 'chalk';

// ─── Intent Analysis ──────────────────────────────────────────────────────

interface IntentResult {
  primaryIntent: string;
  confidence: number;
  matchedKeywords: string[];
  suggestedRole: string;
  suggestedSkill: string;
}

// Keyword → role/skill mappings
const INTENT_MAP: { keywords: string[]; intent: string; role: string; skill: string }[] = [
  { keywords: ['code', 'program', 'develop', 'write', 'implement', 'feature', 'bug', 'fix', 'format', 'lint'], intent: 'software-development', role: 'coder', skill: 'code-analyzer' },
  { keywords: ['design', 'ui', 'ux', 'layout', 'interface', 'mockup', 'prototype', 'figma', 'tokens'], intent: 'design', role: 'ui-designer', skill: 'image-generator' },
  { keywords: ['search', 'find', 'look up', 'research', 'investigate', 'information'], intent: 'research', role: 'researcher', skill: 'search' },
  { keywords: ['deploy', 'release', 'publish', 'host', 'infrastructure', 'server', 'cloud', 'container', 'kubernetes', 'docker', 'terraform'], intent: 'devops', role: 'devops', skill: 'github-actions' },
  { keywords: ['analyze', 'review', 'audit', 'inspect', 'check', 'quality', 'sentiment'], intent: 'analysis', role: 'analyst', skill: 'code-analyzer' },
  { keywords: ['social', 'twitter', 'linkedin', 'post', 'tweet', 'content', 'marketing'], intent: 'social-media', role: 'social-media', skill: 'web-scraper' },
  { keywords: ['plan', 'strategy', 'roadmap', 'architect', 'design doc', 'spec'], intent: 'planning', role: 'planner', skill: 'task-planner' },
  { keywords: ['database', 'sql', 'query', 'schema', 'migration', 'data', 'etl', 'pipeline'], intent: 'database', role: 'analyst', skill: 'database' },
  { keywords: ['memory', 'remember', 'store', 'recall', 'context', 'history'], intent: 'memory', role: 'memory-curator', skill: 'memory-store' },
  { keywords: ['email', 'outreach', 'campaign', 'newsletter', 'mail', 'notification', 'alert'], intent: 'communication', role: 'cold-outreach', skill: 'slack-connector' },
  { keywords: ['image', 'picture', 'photo', 'graphic', 'visual', 'thumbnail', 'banner'], intent: 'visual-content', role: 'thumbnail-designer', skill: 'image-generator' },
  { keywords: ['video', 'edit', 'clip', 'render', 'animation', 'voiceover', 'transcribe', 'speech'], intent: 'video', role: 'video-creator', skill: 'video-generator' },
  { keywords: ['seo', 'search engine', 'ranking', 'traffic', 'keyword', 'meta'], intent: 'seo', role: 'seo', skill: 'search' },
  { keywords: ['invoice', 'bill', 'payment', 'revenue', 'finance', 'budget'], intent: 'finance', role: 'finance', skill: 'database' },
  { keywords: ['customer', 'client', 'support', 'help', 'ticket', 'issue'], intent: 'support', role: 'support', skill: 'slack-connector' },
  { keywords: ['test', 'testing', 'qa', 'quality assurance', 'coverage', 'assert', 'benchmark', 'eval'], intent: 'testing', role: 'qa', skill: 'code-analyzer' },
  { keywords: ['brand', 'branding', 'identity', 'logo', 'style guide'], intent: 'branding', role: 'brand-strategist', skill: 'image-generator' },
  { keywords: ['automate', 'automation', 'pipeline', 'workflow', 'trigger', 'schedule'], intent: 'automation', role: 'automation-engineer', skill: 'workflow-engine' },
  { keywords: ['sales', 'selling', 'proposal', 'pitch', 'lead', 'client'], intent: 'sales', role: 'sales', skill: 'task-planner' },
  { keywords: ['content', 'article', 'blog', 'write', 'copy', 'text', 'document', 'docs'], intent: 'content-creation', role: 'content-creator', skill: 'doc-generator' },
  { keywords: ['todo', 'task', 'track', 'follow up', 'remind', 'organize', 'sprint'], intent: 'task-management', role: 'planner', skill: 'task-planner' },
  { keywords: ['documentation', 'readme', 'api docs', 'docstring', 'manual', 'guide'], intent: 'documentation', role: 'content-creator', skill: 'doc-generator' },
  { keywords: ['security', 'vulnerability', 'cve', 'secret', 'credential', 'auth', 'permission', 'oauth'], intent: 'security', role: 'security', skill: 'vulnerability-scanner' },
  { keywords: ['analytics', 'metrics', 'dashboard', 'report', 'statistics', 'insight'], intent: 'analytics', role: 'analyst', skill: 'analytics' },
  { keywords: ['monitor', 'monitoring', 'uptime', 'alert', 'log', 'observability', 'tracking'], intent: 'monitoring', role: 'devops', skill: 'monitoring' },
  { keywords: ['llm', 'ai model', 'inference', 'rag', 'embedding', 'vector', 'semantic'], intent: 'ai-ml', role: 'ai-engineer', skill: 'llm-inference' },
  { keywords: ['project', 'jira', 'linear', 'notion', 'sprint', 'backlog', 'issue'], intent: 'project-management', role: 'planner', skill: 'jira-connector' },
  { keywords: ['figma', 'design tokens', 'asset', 'export'], intent: 'design-assets', role: 'designer', skill: 'figma-connector' },
  { keywords: ['shopify', 'ecommerce', 'store', 'product', 'inventory', 'order'], intent: 'ecommerce', role: 'ecommerce', skill: 'shopify-connector' },
];

function analyzeIntent(prompt: string): IntentResult {
  const lower = prompt.toLowerCase();

  // Score each intent
  const scores = INTENT_MAP.map((entry) => {
    const matchCount = entry.keywords.filter((kw) => lower.includes(kw)).length;
    return { ...entry, score: matchCount };
  });

  // Sort by best match
  scores.sort((a, b) => b.score - a.score);
  const best = scores[0];

  if (!best || best.score === 0) {
    // Fallback: generic intent
    return {
      primaryIntent: 'general',
      confidence: 0.3,
      matchedKeywords: [],
      suggestedRole: 'planner',
      suggestedSkill: 'task-planner',
    };
  }

  const totalKeywords = best.keywords.length;
  const confidence = Math.min(best.score / Math.max(totalKeywords, 3), 1.0);

  return {
    primaryIntent: best.intent,
    confidence,
    matchedKeywords: best.keywords.filter((kw) => lower.includes(kw)),
    suggestedRole: best.role,
    suggestedSkill: best.skill,
  };
}

// ─── Match against registered agents/skills ───────────────────────────────

interface MatchResult {
  matchingAgents: AgentEntry[];
  matchingSkills: SkillEntry[];
  bestAgent: AgentEntry | null;
  bestSkill: SkillEntry | null;
  intent: IntentResult;
}

function matchAgainstRegistry(intent: IntentResult): MatchResult {
  const config = loadConfig();

  // Match agents by role keyword overlap
  const matchingAgents = config.agents.filter((agent) => {
    const agentLower = agent.role.toLowerCase();
    const intentLower = intent.suggestedRole.toLowerCase();
    return agentLower.includes(intentLower) || intentLower.includes(agentLower);
  });

  // Match skills by name keyword overlap
  const matchingSkills = config.skills.filter((skill) => {
    const skillLower = skill.name.toLowerCase();
    const suggestedLower = intent.suggestedSkill.toLowerCase();
    return skillLower.includes(suggestedLower) || suggestedLower.includes(skillLower);
  });

  const bestAgent = matchingAgents.length > 0
    ? matchingAgents.sort((a, b) => a.role.length - b.role.length)[0]
    : null;

  const bestSkill = matchingSkills.length > 0
    ? matchingSkills.sort((a, b) => a.name.length - b.name.length)[0]
    : null;

  return {
    matchingAgents,
    matchingSkills,
    bestAgent,
    bestSkill,
    intent,
  };
}

// ─── Run ──────────────────────────────────────────────────────────────────

export async function executeRun(prompt: string): Promise<{ output: string; result: MatchResult }> {
  const intent = analyzeIntent(prompt);
  const match = matchAgainstRegistry(intent);

  const lines: string[] = [];

  // Header
  lines.push('');
  lines.push(chalk.hex('#00f0ff')('╔══════════════════════════════════════════════════════════╗'));
  lines.push(chalk.hex('#00f0ff')('║             ORCHESTRATOR — EXECUTION ENGINE              ║'));
  lines.push(chalk.hex('#00f0ff')('╚══════════════════════════════════════════════════════════╝'));
  lines.push('');

  // Prompt summary
  lines.push(`  ${chalk.hex('#445566').bold('PROMPT')}    ${chalk.white(prompt)}`);
  lines.push('');

  // Intent analysis
  lines.push(`  ${chalk.hex('#00f0ff').bold('╔═ INTENT ANALYSIS')}${'═'.repeat(45)}${chalk.hex('#00f0ff')('╗')}`);
  lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#b044ff').bold('Intent')}         ${chalk.white(intent.primaryIntent)}`);
  lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#b044ff').bold('Confidence')}     ${renderConfidence(intent.confidence)}`);
  if (intent.matchedKeywords.length > 0) {
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#b044ff').bold('Keywords')}       ${chalk.hex('#445566')(intent.matchedKeywords.join(', '))}`);
  }
  lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#b044ff').bold('Suggested')}      ${chalk.hex('#00ff88')(`Agent: ${intent.suggestedRole}`)}`);
  lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#b044ff').bold('Suggested')}      ${chalk.hex('#00ff88')(`Skill:  ${intent.suggestedSkill}`)}`);
  lines.push(`  ${chalk.hex('#00f0ff')('╚═')}${'═'.repeat(55)}${chalk.hex('#00f0ff')('╝')}`);
  lines.push('');

  // Agent match
  lines.push(`  ${chalk.hex('#00f0ff').bold('╔═ AGENT DISPATCH')}${'═'.repeat(45)}${chalk.hex('#00f0ff')('╗')}`);

  if (match.matchingAgents.length > 0) {
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.white('Registered agents matching this intent:')}`);
    for (const a of match.matchingAgents) {
      lines.push(`  ${chalk.hex('#00f0ff')('║')}    ${chalk.hex('#00ff88')('▸')} ${chalk.white(a.name.padEnd(20))} ${chalk.hex('#b044ff')(a.role)}`);
    }
    lines.push(`  ${chalk.hex('#00f0ff')('║')}`);
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#00ff88').bold('→ Assigned:')} ${chalk.white(match.bestAgent!.name)} (${chalk.hex('#b044ff')(match.bestAgent!.role)})`);
  } else {
    lines.push(`  `);
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#ffbb00')('⚠ No registered agents match this intent.')}`);
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#445566')(`Suggested agent type: "${intent.suggestedRole}"`)}`);
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#445566')(`Register: orchestrator agent add <name> --role ${intent.suggestedRole}`)}`);
  }
  lines.push(`  ${chalk.hex('#00f0ff')('╚═')}${'═'.repeat(55)}${chalk.hex('#00f0ff')('╝')}`);
  lines.push('');

  // Skill match
  lines.push(`  ${chalk.hex('#00f0ff').bold('╔═ SKILL RESOLUTION')}${'═'.repeat(44)}${chalk.hex('#00f0ff')('╗')}`);

  if (match.matchingSkills.length > 0) {
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.white('Registered skills matching this intent:')}`);
    for (const s of match.matchingSkills) {
      const version = s.version ? `v${s.version}` : '';
      lines.push(`  ${chalk.hex('#00f0ff')('║')}    ${chalk.hex('#00ff88')('▸')} ${chalk.white(s.name.padEnd(20))} ${chalk.hex('#445566')(version.padEnd(8))} from ${chalk.hex('#b044ff')(s.registry)}`);
    }
    lines.push(`  ${chalk.hex('#00f0ff')('║')}`);
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#00ff88').bold('→ Selected:')} ${chalk.white(match.bestSkill!.name)} ${chalk.hex('#445566')(`v${match.bestSkill!.version}`)}`);
  } else {
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#ffbb00')('⚠ No registered skills match this intent.')}`);
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#445566')(`Suggested skill: "${intent.suggestedSkill}"`)}`);
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#445566')(`Register: orchestrator skill add <registry/${intent.suggestedSkill}>`)}`);
  }
  lines.push(`  ${chalk.hex('#00f0ff')('╚═')}${'═'.repeat(55)}${chalk.hex('#00f0ff')('╝')}`);
  lines.push('');

  // ── Auto-suggest TODO from prompt ──────────────────────────────
  lines.push(`  ${chalk.hex('#00f0ff').bold('╔═ TASK SUGGESTION')}${'═'.repeat(45)}${chalk.hex('#00f0ff')('╗')}`);
  const parsed = parsePromptToTask(prompt);
  const addResult = addTask(prompt, {
    priority: parsed.priority,
    tags: parsed.tags,
    source: 'run:auto-suggested',
    suggested: true,
  });

  if (addResult.success) {
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#00ff88')('▸')} ${chalk.white(parsed.title)}`);
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#445566')(`    Priority: ${parsed.priority.padEnd(10)} Tags: ${parsed.tags.join(', ') || 'none'}`)}`);
    lines.push(`  ${chalk.hex('#00f0ff')('║')}`);
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#445566')(`Auto-saved as task ${addResult.task?.id}. View: ${chalk.white('aura todo')}`)}`);
  } else {
    lines.push(`  ${chalk.hex('#00f0ff')('║')}  ${chalk.hex('#445566')('Could not auto-save task')}`);
  }
  lines.push(`  ${chalk.hex('#00f0ff')('╚═')}${'═'.repeat(55)}${chalk.hex('#00f0ff')('╝')}`);
  lines.push('');

  // Execution summary
  lines.push(`  ${'─'.repeat(58)}`);
  if (match.bestAgent && match.bestSkill) {
    lines.push(`  ${chalk.hex('#00ff88').bold('✓ READY')}  ${chalk.white(match.bestAgent!.name)} (${chalk.hex('#b044ff')(match.bestAgent!.role)}) will execute using ${chalk.white(match.bestSkill!.name)}`);
  } else if (match.bestAgent) {
    lines.push(`  ${chalk.hex('#ffbb00').bold('⚠ PARTIAL')}  ${chalk.white(match.bestAgent!.name)} assigned, but no matching skill found. Add a skill to enable execution.`);
  } else if (match.bestSkill) {
    lines.push(`  ${chalk.hex('#ffbb00').bold('⚠ PARTIAL')}  ${chalk.white(match.bestSkill!.name)} skill found, but no matching agent. Register an agent to dispatch.`);
  } else {
    lines.push(`  ${chalk.hex('#ff2244').bold('✗ INCOMPLETE')}  No matching agents or skills. Register both to enable execution.`);
  }
  lines.push(`  ${'─'.repeat(58)}`);
  lines.push('');

  return { output: lines.join('\n'), result: match };
}

// ─── Helpers ──────────────────────────────────────────────────────────────

function renderConfidence(confidence: number): string {
  const barLen = 15;
  const filled = Math.round(confidence * barLen);
  const bar = chalk.hex('#00ff88')('█'.repeat(filled)) + chalk.hex('#445566')('░'.repeat(barLen - filled));
  const pct = `${Math.round(confidence * 100)}%`.padStart(4);
  return `${bar} ${chalk.white(pct)}`;
}
