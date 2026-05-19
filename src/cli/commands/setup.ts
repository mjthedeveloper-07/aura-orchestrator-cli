// ═══════════════════════════════════════════════════════════════════════════
// AURA — Interactive Setup Wizard
// First-run guided configuration for API keys, Ollama, theme, and models
// ═══════════════════════════════════════════════════════════════════════════

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createInterface } from 'readline';
import { txt, neonBox, auraBanner, neonDivider, panelBox, subsystemBanner, CHECK, CROSS, BULLET } from '../ui/theme.js';
import { getOllamaProvider } from '../../ai/providers/ollama.js';
import { getSettings, THEMES } from '../ui/settings.js';
import chalk from 'chalk';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../..');
const ENV_PATH = path.join(PROJECT_ROOT, '.env');

// ─── Readline Helper ──────────────────────────────────────────────────

function ask(query: string, defaultValue?: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    const hint = defaultValue ? ` [${defaultValue}]` : '';
    rl.question(`  ${txt.primary('?')} ${query}${txt.muted(hint)}: `, (answer) => {
      rl.close();
      resolve(answer.trim() || defaultValue || '');
    });
  });
}

function confirm(query: string, defaultYes = true): Promise<boolean> {
  const hint = defaultYes ? '(Y/n)' : '(y/N)';
  return ask(`${query} ${txt.muted(hint)}`).then((a) => {
    const val = a.toLowerCase();
    if (!val) return defaultYes;
    return val === 'y' || val === 'yes';
  });
}

function select<T>(label: string, options: { key: string; label: string; value: T }[], current?: string): Promise<T | null> {
  console.log(`\n  ${txt.bold(label)}`);
  for (const opt of options) {
    const marker = current && current === opt.key ? txt.primary(' →') : '   ';
    console.log(`  ${marker} ${txt.primary(opt.key)}  ${opt.label}`);
  }
  console.log();
  return ask(`Choose ${txt.muted(`(or press Enter to skip)`)}`).then((answer) => {
    if (!answer) return null;
    const found = options.find((o) => o.key === answer.toLowerCase());
    return found ? found.value : null;
  });
}

function wait(ms: number) { return new Promise((r) => setTimeout(r, ms)); }

// ─── .env Helpers ─────────────────────────────────────────────────────

function loadEnvVars(): Record<string, string> {
  const vars: Record<string, string> = {};
  if (fs.existsSync(ENV_PATH)) {
    const content = fs.readFileSync(ENV_PATH, 'utf-8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        vars[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim();
      }
    }
  }
  return vars;
}

function writeEnvFile(vars: Record<string, string>, comments: Record<string, string>): void {
  const lines: string[] = [];
  const sections: { header: string; keys: string[] }[] = [
    { header: 'AI Providers', keys: ['ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY', 'NVIDIA_API_KEY', 'NVIDIA_NIM_BASE_URL'] },
    { header: 'Tools & Services', keys: ['GITHUB_TOKEN', 'TAVILY_API_KEY'] },
    { header: 'Local LLMs (Ollama)', keys: ['OLLAMA_BASE_URL'] },
    { header: 'Cloud Ollama', keys: ['OPENROUTER_API_KEY', 'GROQ_API_KEY'] },
    { header: 'AURA Settings', keys: ['AURA_DEFAULT_MODEL', 'AURA_LOG_LEVEL'] },
  ];

  for (const section of sections) {
    const hasAny = section.keys.some((k) => k in vars);
    if (!hasAny) continue;
    lines.push(`\n# ─── ${section.header} ─────────────────────────────────────`);

    for (const key of section.keys) {
      if (key in vars) {
        lines.push(`${key}=${vars[key]}`);
      }
    }
  }

  lines.push(''); // trailing newline
  fs.writeFileSync(ENV_PATH, lines.join('\n') + '\n', 'utf-8');
}

// ─── Step: Welcome ────────────────────────────────────────────────────

function printWelcome(): void {
  console.clear();
  console.log();
  console.log(auraBanner());
  console.log();
  console.log(neonBox(chalk.white(`
  ${chalk.bold('Welcome to AURA Setup!')}

  This guided wizard will help you configure:
    ${txt.primary('1.')} ${chalk.bold('Ollama')}     — ${txt.muted('Detect local LLMs and select a model')}
    ${txt.primary('2.')} ${chalk.bold('API Keys')}   — ${txt.muted('Configure cloud AI providers (optional)')}
    ${txt.primary('3.')} ${chalk.bold('Theme')}      — ${txt.muted('Pick your terminal look & feel')}
    ${txt.primary('4.')} ${chalk.bold('.env')}       — ${txt.muted('Write your configuration')}

  ${txt.muted('Everything is optional — you can skip any step.')}
  ${txt.muted('Press Ctrl+C at any time to exit.')}
  `)));
  console.log();
}

// ─── Step: Ollama ─────────────────────────────────────────────────────

async function setupOllama(): Promise<{ baseUrl: string; model: string } | null> {
  console.log();
  console.log(subsystemBanner('OLLAMA SETUP'));
  console.log();

  const ollama = getOllamaProvider();
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';

  console.log(`  ${BULLET} Checking for Ollama at ${chalk.bold(baseUrl)}...`);

  const available = await ollama.ensureAvailable();

  if (available) {
    console.log(`  ${txt.success(`${CHECK} Ollama is running!`)}`);
    console.log();

    // List local models
    const localModels = await ollama.listLocalModels();
    if (localModels.length > 0) {
      console.log(`  ${txt.bold('Available models:')}`);
      for (const m of localModels) {
        console.log(`    ${txt.primary('▸')} ${chalk.bold(m)}`);
      }
      console.log();

      // Let user pick a model
      const modelOptions = localModels.map((m, i) => ({
        key: String(i + 1),
        label: m,
        value: m,
      }));
      modelOptions.push({ key: 's', label: 'Skip — keep current default', value: '' });

      const picked = await select('Select your default model:', modelOptions);
      const defaultModel = picked || process.env.AURA_DEFAULT_MODEL?.replace('ollama/', '') || localModels[0] || 'gemma4:e2b';

      return { baseUrl, model: defaultModel };
    } else {
      console.log(`  ${txt.warning('No models pulled yet.')}`);
      console.log(`  ${txt.muted('You can pull models later with:')} ${txt.primary('aura model pull <name>')}`);

      const model = process.env.AURA_DEFAULT_MODEL?.replace('ollama/', '') || 'gemma4:e2b';
      return { baseUrl, model };
    }
  } else {
    console.log(`  ${txt.warning(`${CROSS} Ollama not found at ${baseUrl}`)}`);
    console.log();
    console.log(`  ${txt.muted('Install Ollama from https://ollama.com then run:')}`);
    console.log(`  ${txt.primary('  ollama serve')}`);
    console.log();

    const tryAgain = await confirm('Try a different URL?', false);
    if (tryAgain) {
      const newUrl = await ask('Ollama URL', 'http://localhost:11434');
      process.env.OLLAMA_BASE_URL = newUrl;
      return setupOllama(); // recurse
    }

    return null;
  }
}

// ─── Step: API Keys ───────────────────────────────────────────────────

async function setupAPIKeys(currentVars: Record<string, string>): Promise<Record<string, string>> {
  console.log();
  console.log(subsystemBanner('API KEYS'));
  console.log();
  console.log(`  ${txt.muted('Configure cloud AI providers and services.')}`);
  console.log(`  ${txt.muted('All optional — skip any you don\'t need.')}`);
  console.log();

  const vars = { ...currentVars };

  const keyPrompts: { env: string; label: string; desc: string; current: string }[] = [
    { env: 'ANTHROPIC_API_KEY', label: 'Anthropic (Claude)', desc: 'Best for complex reasoning & coding', current: vars.ANTHROPIC_API_KEY || '' },
    { env: 'OPENAI_API_KEY', label: 'OpenAI (GPT-4o)', desc: 'Best general-purpose AI', current: vars.OPENAI_API_KEY || '' },
    { env: 'GEMINI_API_KEY', label: 'Google AI (Gemini)', desc: 'Best for long context & multimodal', current: vars.GEMINI_API_KEY || '' },
    { env: 'NVIDIA_API_KEY', label: 'NVIDIA NIM', desc: 'Self-hosted NVIDIA inference', current: vars.NVIDIA_API_KEY || '' },
    { env: 'GITHUB_TOKEN', label: 'GitHub Token', desc: 'Code repository access', current: vars.GITHUB_TOKEN || '' },
    { env: 'TAVILY_API_KEY', label: 'Tavily (Web Search)', desc: 'AI-powered web search', current: vars.TAVILY_API_KEY || '' },
  ];

  for (const kp of keyPrompts) {
    const hasExisting = kp.current.length > 0 && !kp.current.includes('your-');
    const status = hasExisting ? txt.success(` ${CHECK} configured`) : txt.muted(' not set');
    console.log(`  ${txt.bold(kp.label)} ${status}`);
    console.log(`    ${txt.muted(kp.desc)}`);

    if (!hasExisting) {
      const setNow = await confirm(`  Set ${kp.env}?`, false);
      if (setNow) {
        const value = await ask(`${kp.env}`);
        if (value) vars[kp.env] = value;
      }
    } else {
      const change = await confirm(`  Update ${kp.env}?`, false);
      if (change) {
        const value = await ask(`${kp.env}`, kp.current);
        if (value) vars[kp.env] = value;
      }
    }
    console.log();
  }

  return vars;
}

// ─── Step: NVIDIA URL ─────────────────────────────────────────────────

async function setupNvidiaUrl(currentVars: Record<string, string>): Promise<Record<string, string>> {
  const vars = { ...currentVars };
  if (vars.NVIDIA_API_KEY) {
    console.log();
    const url = await ask('NVIDIA NIM Base URL', vars.NVIDIA_NIM_BASE_URL || 'https://integrate.api.nvidia.com/v1');
    vars.NVIDIA_NIM_BASE_URL = url;
    console.log();
  }
  return vars;
}

// ─── Step: Ollama URL ─────────────────────────────────────────────────

async function setupOllamaUrl(currentVars: Record<string, string>): Promise<Record<string, string>> {
  const vars = { ...currentVars };
  const url = await ask('Ollama Base URL', vars.OLLAMA_BASE_URL || 'http://localhost:11434');
  vars.OLLAMA_BASE_URL = url;
  return vars;
}

// ─── Step: Theme ──────────────────────────────────────────────────────

async function setupTheme(): Promise<string> {
  console.log();
  console.log(subsystemBanner('THEME'));
  console.log();

  const themeNames = Object.keys(THEMES);

  console.log(`  ${txt.bold('Choose your terminal theme:')}`);
  console.log();

  for (let i = 0; i < themeNames.length; i++) {
    const name = themeNames[i];
    const theme = THEMES[name];
    const palette = theme.palette;
    const swatches = ['primary', 'secondary', 'accent', 'success', 'warning', 'error', 'muted']
      .map((k) => chalk.bgHex(palette[k as keyof typeof palette])('  '));
    console.log(`  ${txt.primary(String(i + 1))}  ${chalk.bold(theme.name).padEnd(18)} ${swatches.join('')}`);
  }

  console.log();
  console.log(`  ${txt.muted('(Current:')} ${chalk.bold(getSettings().theme.name)}${txt.muted(')')}`);
  console.log();

  const answer = await ask('Pick a theme number', '');
  const idx = parseInt(answer) - 1;

  if (idx >= 0 && idx < themeNames.length) {
    const name = themeNames[idx];
    getSettings().applyTheme(name);
    console.log(`  ${txt.success(`${CHECK} Theme set to: ${chalk.bold(THEMES[name].name)}`)}`);
    return name;
  }

  console.log(`  ${txt.muted('Keeping current theme.')}`);
  return getSettings().theme.name;
}

// ─── Step: Summary ────────────────────────────────────────────────────

function printSummary(vars: Record<string, string>, ollamaModel: string | null, themeName: string): void {
  console.log();
  console.log(subsystemBanner('SETUP COMPLETE'));
  console.log();

  const sections: { title: string; items: { key: string; value: string }[] }[] = [
    { title: 'Ollama', items: [] },
    { title: 'Cloud Providers', items: [] },
    { title: 'Services', items: [] },
    { title: 'AURA', items: [] },
  ];

  if (vars.OLLAMA_BASE_URL) {
    sections[0].items.push({ key: 'URL', value: vars.OLLAMA_BASE_URL });
  }
  if (ollamaModel) {
    sections[0].items.push({ key: 'Default Model', value: ollamaModel });
  }

  if (vars.ANTHROPIC_API_KEY) sections[1].items.push({ key: 'Anthropic', value: '✓ configured' });
  if (vars.OPENAI_API_KEY) sections[1].items.push({ key: 'OpenAI', value: '✓ configured' });
  if (vars.GEMINI_API_KEY) sections[1].items.push({ key: 'Gemini', value: '✓ configured' });
  if (vars.NVIDIA_API_KEY) sections[1].items.push({ key: 'NVIDIA NIM', value: '✓ configured' });

  if (vars.GITHUB_TOKEN) sections[2].items.push({ key: 'GitHub', value: '✓ configured' });
  if (vars.TAVILY_API_KEY) sections[2].items.push({ key: 'Tavily', value: '✓ configured' });

  sections[3].items.push({ key: 'Theme', value: themeName });

  for (const section of sections) {
    if (section.items.length === 0) continue;
    console.log(`  ${txt.bold(section.title)}`);
    for (const item of section.items) {
      console.log(`    ${txt.primary('▸')} ${chalk.bold(item.key.padEnd(18))} ${txt.muted(item.value)}`);
    }
    console.log();
  }

  console.log(`  ${txt.success(`${CHECK} Configuration saved to: ${ENV_PATH}`)}`);
  console.log();
  console.log(neonBox(chalk.white(`
  ${chalk.bold('You\'re all set! Try these commands:')}

  ${txt.primary('  aura chat')}        ${txt.muted('— Interactive AI assistant')}
  ${txt.primary('  aura status')}      ${txt.muted('— System health dashboard')}
  ${txt.primary('  aura ai "..."')}    ${txt.muted('— Ask the AI directly')}
  ${txt.primary('  aura start')}       ${txt.muted('— Launch dashboard')}
  `)));
  console.log();
}

// ─── Main Setup Wizard ────────────────────────────────────────────────

export async function setupWizard(): Promise<void> {
  printWelcome();

  const proceed = await confirm('Start the setup wizard?');
  if (!proceed) {
    console.log(`\n  ${txt.muted('Setup skipped. Run')} ${txt.primary('aura setup')} ${txt.muted('anytime.')}\n`);
    return;
  }

  // Step 1: Ollama
  console.log();
  console.log(neonDivider());
  const ollamaResult = await setupOllama();
  let ollamaModel: string | null = null;

  let vars = loadEnvVars();

  // Step 2: API Keys
  console.log(neonDivider());
  vars = await setupAPIKeys(vars);

  // Step 3: NVIDIA URL (if key was provided)
  vars = await setupNvidiaUrl(vars);

  // Step 4: Ollama URL
  vars = await setupOllamaUrl(vars);

  // Step 5: Theme
  console.log(neonDivider());
  const themeName = await setupTheme();

  // Step 6: Set default model
  if (ollamaResult) {
    ollamaModel = ollamaResult.model;
    vars.OLLAMA_BASE_URL = ollamaResult.baseUrl;
    vars.AURA_DEFAULT_MODEL = `ollama/${ollamaResult.model}`;
  }

  // Step 7: Write .env
  writeEnvFile(vars, {});

  // Step 8: Summary
  console.log(neonDivider());
  printSummary(vars, ollamaModel, themeName);
}
