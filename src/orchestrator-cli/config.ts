// ═══════════════════════════════════════════════════════════════════════════
// AURA CLI — Config Manager
// Manages persistent state in .aura-config.json
// ═══════════════════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';

// ─── Types ────────────────────────────────────────────────────────────────

export interface AgentEntry {
  name: string;
  role: string;
  addedAt: string;
  description?: string;
  model?: string;
}

export interface SkillEntry {
  name: string;
  registry: string;
  addedAt: string;
  description?: string;
  version?: string;
  linked?: boolean;
}

export type TodoPriority = 'critical' | 'high' | 'medium' | 'low';
export type TodoStatus = 'backlog' | 'todo' | 'in-progress' | 'review' | 'done' | 'blocked';

export interface TodoEntry {
  id: string;
  title: string;
  description?: string;
  priority: TodoPriority;
  status: TodoStatus;
  tags: string[];
  suggested: boolean;
  source?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuraConfig {
  version: number;
  agents: AgentEntry[];
  skills: SkillEntry[];
  todos: TodoEntry[];
  settings: {
    theme: string;
    compactMode: boolean;
    defaultModel: string;
    privateMode: boolean;
  };
  metadata: {
    projectRoot: string;
    lastUpdated: string;
  };
}

// ─── Default Config Factory ───────────────────────────────────────────────

function defaultConfig(): AuraConfig {
  return {
    version: 1,
    agents: [],
    skills: [],
    todos: [],
    settings: {
      theme: 'dark',
      compactMode: false,
      defaultModel: 'auto',
      privateMode: false,
    },
    metadata: {
      projectRoot: process.cwd(),
      lastUpdated: new Date().toISOString(),
    },
  };
}

// ─── Config Path ──────────────────────────────────────────────────────────

function getConfigPath(): string {
  let dir = process.cwd();
  for (let i = 0; i < 5; i++) {
    if (existsSync(join(dir, 'package.json'))) {
      return join(dir, '.aura-config.json');
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return join(homedir(), '.aura-config.json');
}

// ─── Read / Write ─────────────────────────────────────────────────────────

export function loadConfig(): AuraConfig {
  const path = getConfigPath();
  try {
    if (!existsSync(path)) {
      const fresh = defaultConfig();
      saveConfig(fresh);
      return fresh;
    }
    const raw = readFileSync(path, 'utf-8');
    const parsed = JSON.parse(raw) as AuraConfig;
    return {
      version: parsed.version ?? 1,
      agents: parsed.agents ?? [],
      skills: parsed.skills ?? [],
      todos: parsed.todos ?? [],
      settings: {
        theme: parsed.settings?.theme ?? 'dark',
        compactMode: parsed.settings?.compactMode ?? false,
        defaultModel: parsed.settings?.defaultModel ?? 'auto',
        privateMode: parsed.settings?.privateMode ?? false,
      },
      metadata: {
        projectRoot: parsed.metadata?.projectRoot ?? process.cwd(),
        lastUpdated: new Date().toISOString(),
      },
    };
  } catch {
    return defaultConfig();
  }
}

export function saveConfig(config: AuraConfig): void {
  const path = getConfigPath();
  const dir = dirname(path);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  config.metadata.lastUpdated = new Date().toISOString();
  writeFileSync(path, JSON.stringify(config, null, 2), 'utf-8');
}

export function getConfigPathDisplay(): string {
  return getConfigPath();
}

// ─── Settings ─────────────────────────────────────────────────────────────

export function updateSettings(updates: Partial<AuraConfig['settings']>): AuraConfig {
  const config = loadConfig();
  config.settings = { ...config.settings, ...updates };
  saveConfig(config);
  return config;
}
