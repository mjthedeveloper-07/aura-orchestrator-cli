// ═══════════════════════════════════════════════════════════════════════════
// orchestrator-cli — Skill Management Controller
// Commands: skill add <registry/skill-name>  |  skill list
// ═══════════════════════════════════════════════════════════════════════════

import { loadConfig, saveConfig, type SkillEntry } from './config.js';
import chalk from 'chalk';

// ─── Simulated skill registry ─────────────────────────────────────────────

interface SkillCatalogEntry {
  name: string;
  description: string;
  version: string;
  tags: string[];
}

// Simulated public skill registry (like Smithery / MCP server registry)
// ─── AI / ML / INTELLIGENCE ────────────────────────────────────────────────
const SKILL_CATALOG: Record<string, SkillCatalogEntry> = {
  'smithery/web-scraper': {
    name: 'web-scraper',
    description: 'Extract and parse content from any web page',
    version: '1.2.0',
    tags: ['scraping', 'web', 'data-extraction'],
  },
  'smithery/code-analyzer': {
    name: 'code-analyzer',
    description: 'Static analysis and code quality assessment',
    version: '2.0.1',
    tags: ['analysis', 'code-quality', 'linting'],
  },
  'smithery/image-generator': {
    name: 'image-generator',
    description: 'AI-powered image generation and editing',
    version: '1.5.0',
    tags: ['image', 'generation', 'ai'],
  },
  'smithery/llm-inference': {
    name: 'llm-inference',
    description: 'Run local or remote LLM inference for text generation, Q&A, and summarization',
    version: '2.3.0',
    tags: ['llm', 'ai', 'inference', 'generation'],
  },
  'smithery/embedding-generator': {
    name: 'embedding-generator',
    description: 'Generate text embeddings for semantic search and RAG pipelines',
    version: '1.1.0',
    tags: ['embeddings', 'semantic-search', 'vectors', 'rag'],
  },
  'smithery/speech-to-text': {
    name: 'speech-to-text',
    description: 'Transcribe audio and video files to text with speaker diarization',
    version: '1.0.0',
    tags: ['audio', 'transcription', 'speech', 'stt'],
  },
  'smithery/text-to-speech': {
    name: 'text-to-speech',
    description: 'Convert text to natural-sounding speech with voice selection',
    version: '1.2.0',
    tags: ['audio', 'voice', 'tts', 'accessibility'],
  },
  'smithery/sentiment-analyzer': {
    name: 'sentiment-analyzer',
    description: 'Analyze text sentiment, emotion, and tone across multiple languages',
    version: '1.0.1',
    tags: ['nlp', 'sentiment', 'analysis', 'emotion'],
  },
  'smithery/recommendation-engine': {
    name: 'recommendation-engine',
    description: 'Build collaborative and content-based recommendation systems',
    version: '0.8.0',
    tags: ['recommendations', 'ml', 'personalization'],
  },
  'smithery/video-generator': {
    name: 'video-generator',
    description: 'AI video generation from text prompts and storyboards',
    version: '1.0.0',
    tags: ['video', 'generation', 'ai', 'content'],
  },

  // ─── DATA / STORAGE / INFRASTRUCTURE ───────────────────────────────────
  'mcp/filesystem': {
    name: 'filesystem',
    description: 'Secure file system operations with path validation',
    version: '1.0.0',
    tags: ['filesystem', 'io', 'storage'],
  },
  'mcp/database': {
    name: 'database',
    description: 'SQL database query, schema management, and migration',
    version: '2.1.0',
    tags: ['database', 'sql', 'schema', 'migration'],
  },
  'mcp/search': {
    name: 'search',
    description: 'Web search and information retrieval with ranking',
    version: '1.3.0',
    tags: ['search', 'web', 'retrieval', 'indexing'],
  },
  'mcp/vector-store': {
    name: 'vector-store',
    description: 'Vector database for embeddings, similarity search, and RAG',
    version: '2.0.0',
    tags: ['vectors', 'embeddings', 'rag', 'semantic'],
  },
  'mcp/data-pipeline': {
    name: 'data-pipeline',
    description: 'ETL data pipeline orchestration with transforms and validation',
    version: '1.1.0',
    tags: ['etl', 'data', 'pipeline', 'transformation'],
  },
  'mcp/cache-manager': {
    name: 'cache-manager',
    description: 'Distributed caching with Redis/Memcached and invalidation strategies',
    version: '1.0.0',
    tags: ['cache', 'redis', 'performance', 'distributed'],
  },
  'mcp/analytics': {
    name: 'analytics',
    description: 'Track metrics, build dashboards, and export analytics reports',
    version: '1.3.0',
    tags: ['analytics', 'metrics', 'dashboard', 'reporting'],
  },
  'mcp/logging': {
    name: 'logging',
    description: 'Centralized structured logging with search, alerts, and retention',
    version: '1.0.0',
    tags: ['logging', 'monitoring', 'observability'],
  },
  'mcp/monitoring': {
    name: 'monitoring',
    description: 'Infrastructure and application monitoring with alerting',
    version: '2.2.0',
    tags: ['monitoring', 'alerts', 'uptime', 'observability'],
  },

  // ─── ORCHESTRATOR CORE ─────────────────────────────────────────────────
  'orchestrator/task-planner': {
    name: 'task-planner',
    description: 'Decompose complex tasks into executable sub-steps',
    version: '1.0.0',
    tags: ['planning', 'decomposition', 'workflow'],
  },
  'orchestrator/memory-store': {
    name: 'memory-store',
    description: 'Persistent key-value memory for agent context and history',
    version: '1.1.0',
    tags: ['memory', 'persistence', 'context'],
  },
  'orchestrator/workflow-engine': {
    name: 'workflow-engine',
    description: 'Define, schedule, and execute multi-step DAG workflows',
    version: '2.0.0',
    tags: ['workflow', 'dag', 'automation', 'scheduling'],
  },
  'orchestrator/eval-harness': {
    name: 'eval-harness',
    description: 'Run evals on agent outputs, track quality metrics, and detect regressions',
    version: '1.0.0',
    tags: ['evaluation', 'testing', 'quality', 'benchmark'],
  },

  // ─── SECURITY ──────────────────────────────────────────────────────────
  'smithery/vulnerability-scanner': {
    name: 'vulnerability-scanner',
    description: 'Scan dependencies and infrastructure for known CVEs and vulnerabilities',
    version: '2.1.0',
    tags: ['security', 'cve', 'scanning', 'compliance'],
  },
  'smithery/secret-detector': {
    name: 'secret-detector',
    description: 'Detect hardcoded secrets, API keys, and credentials in codebases',
    version: '1.0.0',
    tags: ['security', 'secrets', 'credentials', 'audit'],
  },
  'mcp/auth-manager': {
    name: 'auth-manager',
    description: 'Manage authentication, OAuth flows, API keys, and permissions',
    version: '1.2.0',
    tags: ['auth', 'oauth', 'security', 'permissions'],
  },

  // ─── DEVOPS / CLOUD / INFRASTRUCTURE ───────────────────────────────────
  'community/github-actions': {
    name: 'github-actions',
    description: 'Trigger, monitor, and manage GitHub Actions CI/CD workflows',
    version: '1.0.0',
    tags: ['github', 'ci/cd', 'automation', 'devops'],
  },
  'community/docker-manager': {
    name: 'docker-manager',
    description: 'Build, run, and manage Docker containers and images',
    version: '1.1.0',
    tags: ['docker', 'containers', 'devops', 'deployment'],
  },
  'community/kubernetes-connector': {
    name: 'kubernetes-connector',
    description: 'Manage Kubernetes clusters, deployments, and services',
    version: '2.0.0',
    tags: ['kubernetes', 'k8s', 'orchestration', 'cloud'],
  },
  'community/terraform-provider': {
    name: 'terraform-provider',
    description: 'Manage infrastructure as code with Terraform plans and applies',
    version: '1.0.0',
    tags: ['terraform', 'iac', 'infrastructure', 'cloud'],
  },

  // ─── COMMUNICATION / COLLABORATION ─────────────────────────────────────
  'community/slack-connector': {
    name: 'slack-connector',
    description: 'Slack workspace integration for messaging and notifications',
    version: '0.9.0',
    tags: ['slack', 'messaging', 'integration'],
  },
  'community/discord-bot': {
    name: 'discord-bot',
    description: 'Discord server integration for bots, commands, and webhooks',
    version: '1.2.0',
    tags: ['discord', 'chat', 'bot', 'integration'],
  },
  'community/telegram-connector': {
    name: 'telegram-connector',
    description: 'Telegram bot API integration for messaging and automation',
    version: '1.0.0',
    tags: ['telegram', 'messaging', 'bot'],
  },
  'community/notifications': {
    name: 'notifications',
    description: 'Multi-channel notification dispatcher (email, SMS, push, webhook)',
    version: '1.1.0',
    tags: ['notifications', 'alerts', 'webhook', 'email'],
  },

  // ─── PROJECT MANAGEMENT / PRODUCTIVITY ─────────────────────────────────
  'community/jira-connector': {
    name: 'jira-connector',
    description: 'Jira issue tracking, sprint management, and board automation',
    version: '1.3.0',
    tags: ['jira', 'project-management', 'issues', 'agile'],
  },
  'community/linear-connector': {
    name: 'linear-connector',
    description: 'Linear project management, issue tracking, and team workflows',
    version: '1.0.0',
    tags: ['linear', 'project-management', 'issues'],
  },
  'community/notion-connector': {
    name: 'notion-connector',
    description: 'Notion workspace integration for pages, databases, and wikis',
    version: '1.1.0',
    tags: ['notion', 'wiki', 'documentation', 'knowledge-base'],
  },
  'community/google-drive': {
    name: 'google-drive',
    description: 'Google Drive file management, search, and document processing',
    version: '1.0.0',
    tags: ['google-drive', 'storage', 'docs', 'collaboration'],
  },

  // ─── CREATIVE / DESIGN / CONTENT ───────────────────────────────────────
  'smithery/document-generator': {
    name: 'document-generator',
    description: 'Generate PDF, DOCX, and HTML documents from templates',
    version: '1.2.0',
    tags: ['documents', 'pdf', 'templates', 'generation'],
  },
  'smithery/api-tester': {
    name: 'api-tester',
    description: 'REST and GraphQL API testing with assertions and reports',
    version: '1.0.0',
    tags: ['api', 'testing', 'rest', 'graphql'],
  },
  'smithery/doc-generator': {
    name: 'doc-generator',
    description: 'Auto-generate API docs, README files, and code documentation',
    version: '1.1.0',
    tags: ['documentation', 'docs', 'api-docs', 'auto'],
  },
  'smithery/code-formatter': {
    name: 'code-formatter',
    description: 'Format and lint code with auto-fix across multiple languages',
    version: '1.0.0',
    tags: ['formatting', 'linting', 'code-style', 'quality'],
  },
  'community/figma-connector': {
    name: 'figma-connector',
    description: 'Import Figma designs, extract tokens, and export assets',
    version: '1.0.0',
    tags: ['figma', 'design', 'tokens', 'export'],
  },
  'community/shopify-connector': {
    name: 'shopify-connector',
    description: 'Shopify e-commerce integration for products, orders, and inventory',
    version: '0.9.0',
    tags: ['shopify', 'ecommerce', 'store', 'products'],
  },
  'mcp/git-manager': {
    name: 'git-manager',
    description: 'Git repository operations — clone, branch, commit, PR, merge',
    version: '1.0.0',
    tags: ['git', 'version-control', 'github', 'repository'],
  },
  'mcp/cms-connector': {
    name: 'cms-connector',
    description: 'Content management system integration for publishing workflows',
    version: '1.0.0',
    tags: ['cms', 'content', 'publishing', 'workflow'],
  },
};

// ─── Add Skill ────────────────────────────────────────────────────────────

export function addSkill(registryPath: string): { success: boolean; message: string } {
  if (!registryPath || registryPath.trim().length === 0) {
    return { success: false, message: 'Error: Skill registry path is required (e.g., "smithery/web-scraper").' };
  }

  const path = registryPath.trim();

  // Look up in catalog
  const catalogEntry = SKILL_CATALOG[path];
  if (!catalogEntry) {
    return {
      success: false,
      message: `Error: Skill "${path}" not found in registry. Available: ${Object.keys(SKILL_CATALOG).join(', ')}`,
    };
  }

  const config = loadConfig();

  // Check for duplicates
  const duplicate = config.skills.find((s) => s.name === catalogEntry.name);
  if (duplicate) {
    return {
      success: false,
      message: `Error: Skill "${catalogEntry.name}" (from ${duplicate.registry}) is already registered.`,
    };
  }

  const entry: SkillEntry = {
    name: catalogEntry.name,
    registry: path,
    addedAt: new Date().toISOString(),
    description: catalogEntry.description,
    version: catalogEntry.version,
    linked: true,
  };

  config.skills.push(entry);
  saveConfig(config);

  return {
    success: true,
    message: `✓ Skill "${entry.name}" v${entry.version} downloaded and linked to project context.`,
  };
}

// ─── List Skills ──────────────────────────────────────────────────────────

export function listSkills(): SkillEntry[] {
  const config = loadConfig();
  return config.skills;
}

export function renderSkillTable(skills: SkillEntry[]): string {
  if (skills.length === 0) {
    return '  No skills registered. Use "orchestrator skill add <registry/skill>" to add one.';
  }

  const lines: string[] = [];

  const header = [
    chalk.hex('#00f0ff').bold('NAME'.padEnd(22)),
    chalk.hex('#00f0ff').bold('REGISTRY'.padEnd(28)),
    chalk.hex('#00f0ff').bold('VERSION'.padEnd(10)),
    chalk.hex('#00f0ff').bold('STATUS'),
  ].join('');
  lines.push('');
  lines.push(`  ${'─'.repeat(78)}`);
  lines.push(`  ${header}`);
  lines.push(`  ${'─'.repeat(78)}`);

  for (const skill of skills) {
    const status = skill.linked
      ? chalk.hex('#00ff88').bold('● LINKED')
      : chalk.hex('#445566')('○ UNLINKED');
    const row = [
      chalk.white(skill.name.padEnd(22)),
      chalk.hex('#b044ff')(skill.registry.padEnd(28)),
      chalk.hex('#00f0ff')(`v${skill.version ?? '?'}`.padEnd(10)),
      status,
    ].join('');
    lines.push(`  ${row}`);
  }

  lines.push(`  ${'─'.repeat(78)}`);
  lines.push(`  ${chalk.hex('#445566')(`${skills.length} skill(s) active`)}`);
  lines.push('');

  return lines.join('\n');
}
