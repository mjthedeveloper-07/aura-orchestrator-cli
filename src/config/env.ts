// ═══════════════════════════════════════════════════════════════════════════
// AURA — Environment Configuration Loader
// ═══════════════════════════════════════════════════════════════════════════

import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

export interface EnvConfig {
  // AI Providers
  anthropic: { apiKey: string; available: boolean };
  openai: { apiKey: string; available: boolean };
  gemini: { apiKey: string; available: boolean };
  nvidia: { apiKey: string; baseUrl: string; available: boolean };

  // Tools & Services
  github: { token: string; available: boolean };
  tavily: { apiKey: string; available: boolean };

  // Ollama (local LLMs)
  ollama: { baseUrl: string; available: boolean };

  // Cloud Ollama
  openrouter: { apiKey: string; available: boolean };
  groq: { apiKey: string; available: boolean };

  // AURA Settings
  defaultModel: string;
  logLevel: string;
  autonomous: boolean;
}

// Track whether .env was loaded
let _loaded = false;
let _loadError: string | null = null;

function findEnvFile(): string | null {
  // Try project root first
  const rootPath = path.join(PROJECT_ROOT, '.env');
  if (fs.existsSync(rootPath)) return rootPath;

  // Try parent directories
  let dir = path.dirname(PROJECT_ROOT);
  for (let i = 0; i < 3; i++) {
    const candidate = path.join(dir, '.env');
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }

  return null;
}

export function loadEnvironment(): EnvConfig {
  if (!_loaded) {
    const envPath = findEnvFile();
    if (envPath) {
      try {
        dotenv.config({ path: envPath });
        _loaded = true;
      } catch (err) {
        _loadError = (err as Error).message;
        _loaded = true;
      }
    } else {
      _loaded = true;
      // No .env file — env vars must be set in the shell or we use simulated mode
    }
  }

  const anthropicKey = process.env.ANTHROPIC_API_KEY || '';
  const openaiKey = process.env.OPENAI_API_KEY || '';
  const geminiKey = process.env.GEMINI_API_KEY || '';
  const nvidiaKey = process.env.NVIDIA_API_KEY || '';
  const nvidiaUrl = process.env.NVIDIA_NIM_BASE_URL || 'https://integrate.api.nvidia.com/v1';
  const githubToken = process.env.GITHUB_TOKEN || '';
  const tavilyKey = process.env.TAVILY_API_KEY || '';
  const ollamaUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
  const openrouterKey = process.env.OPENROUTER_API_KEY || '';
  const groqKey = process.env.GROQ_API_KEY || '';

  return {
    anthropic: {
      apiKey: anthropicKey,
      available: anthropicKey.length > 0 && !anthropicKey.includes('your-') && anthropicKey !== 'YOUR_ANTHROPIC_KEY',
    },
    openai: {
      apiKey: openaiKey,
      available: openaiKey.length > 0 && !openaiKey.includes('your-') && openaiKey !== 'YOUR_OPENAI_KEY',
    },
    gemini: {
      apiKey: geminiKey,
      available: geminiKey.length > 0 && !geminiKey.includes('your-') && geminiKey !== 'YOUR_GEMINI_KEY',
    },
    nvidia: {
      apiKey: nvidiaKey,
      baseUrl: nvidiaUrl,
      available: nvidiaKey.length > 0 && !nvidiaKey.includes('your-') && nvidiaKey !== 'YOUR_NVIDIA_API_KEY',
    },
    github: {
      token: githubToken,
      available: githubToken.length > 0 && !githubToken.includes('your-') && githubToken !== 'YOUR_GITHUB_TOKEN',
    },
    tavily: {
      apiKey: tavilyKey,
      available: tavilyKey.length > 0 && !tavilyKey.includes('your-') && tavilyKey !== 'YOUR_TAVILY_KEY',
    },
    ollama: {
      baseUrl: ollamaUrl,
      available: ollamaUrl.length > 0, // Availability checked at runtime via ping
    },
    openrouter: {
      apiKey: openrouterKey,
      available: openrouterKey.length > 0 && !openrouterKey.includes('your-'),
    },
    groq: {
      apiKey: groqKey,
      available: groqKey.length > 0 && !groqKey.includes('your-'),
    },
    defaultModel: process.env.AURA_DEFAULT_MODEL || 'claude-3-haiku-20240307',
    logLevel: process.env.AURA_LOG_LEVEL || 'info',
    autonomous: process.env.AURA_AUTONOMOUS !== 'false',
  };
}

export function getApiStatusSummary(env: EnvConfig): string[] {
  const lines: string[] = [];

  lines.push(`  Anthropic (Claude)    ${env.anthropic.available ? '✅ Connected' : '⚠️  Not configured'}`);
  lines.push(`  OpenAI (GPT)         ${env.openai.available ? '✅ Connected' : '⚠️  Not configured'}`);
  lines.push(`  Google AI (Gemini)   ${env.gemini.available ? '✅ Connected' : '⚠️  Not configured'}`);
  lines.push(`  NVIDIA NIM           ${env.nvidia.available ? '✅ Connected' : '⚠️  Not configured'}`);
  lines.push(`  GitHub               ${env.github.available ? '✅ Connected' : '⚠️  Not configured'}`);
  lines.push(`  Tavily (Web Search)  ${env.tavily.available ? '✅ Connected' : '⚠️  Not configured'}`);

  return lines;
}

export function hasAnyAIProvider(env: EnvConfig): boolean {
  return env.anthropic.available || env.openai.available || env.gemini.available || env.nvidia.available;
}

export function getConfiguredProviders(env: EnvConfig): { provider: string; model: string }[] {
  const providers: { provider: string; model: string }[] = [];
  if (env.anthropic.available) providers.push({ provider: 'anthropic', model: 'claude-3-5-sonnet-20241022' });
  if (env.openai.available) providers.push({ provider: 'openai', model: 'gpt-4o' });
  if (env.gemini.available) providers.push({ provider: 'gemini', model: 'gemini-1.5-pro' });
  if (env.nvidia.available) providers.push({ provider: 'nvidia', model: 'nvidia/llama-3.1-nemotron-70b-instruct' });
  return providers;
}

// Singleton
let _envCache: EnvConfig | null = null;
export function getEnv(): EnvConfig {
  if (!_envCache) {
    _envCache = loadEnvironment();
  }
  return _envCache;
}

export function resetEnvCache(): void {
  _envCache = null;
  _loaded = false;
  _loadError = null;
}
