import chalk from 'chalk';
import gradient from 'gradient-string';
import boxen from 'boxen';
import { AuraConfig } from '../../types.js';

// ─── Lazy Figlet (optional 21MB dep) ─────────────────────────────────────
// figlet is loaded dynamically so it's not required at startup.
// It's only needed for font preview/management features.
interface FigletLib {
  textSync: (text: string, options?: Record<string, unknown>) => string;
  fontsSync: () => string[];
}

let _figlet: FigletLib | null = null;

async function getFiglet(): Promise<FigletLib | null> {
  if (_figlet) return _figlet;
  try {
    const mod = await import('figlet');
    _figlet = (mod as unknown as { default: FigletLib }).default ?? (mod as unknown as FigletLib);
    return _figlet;
  } catch {
    return null;
  }
}

// ─── Cyberpunk Theme ──────────────────────────────────────────────────────

export interface ThemeColors {
  primary: string;
  secondary: string;
  accent: string;
  success: string;
  warning: string;
  error: string;
  muted: string;
  background: string;
  surface: string;
  border: string;
}

const CYBERPUNK: ThemeColors = {
  primary: '#00f0ff',
  secondary: '#b044ff',
  accent: '#ff4466',
  success: '#00ff88',
  warning: '#ffbb00',
  error: '#ff2244',
  muted: '#445566',
  background: '#0a0e17',
  surface: '#111827',
  border: '#1e293b',
};

export function getTheme(config?: AuraConfig): ThemeColors {
  if (config?.theme) {
    return {
      primary: config.theme.primary || CYBERPUNK.primary,
      secondary: config.theme.secondary || CYBERPUNK.secondary,
      accent: config.theme.accent || CYBERPUNK.accent,
      success: config.theme.success || CYBERPUNK.success,
      warning: config.theme.warning || CYBERPUNK.warning,
      error: config.theme.error || CYBERPUNK.error,
      muted: config.theme.muted || CYBERPUNK.muted,
      background: config.theme.background || CYBERPUNK.background,
      surface: config.theme.surface || CYBERPUNK.surface,
      border: config.theme.border || CYBERPUNK.border,
    };
  }
  return CYBERPUNK;
}

// ─── Gradient Presets ─────────────────────────────────────────────────────

export function neonGrad(text: string): string {
  return gradient(['#00f0ff', '#b044ff'])(text) as unknown as string;
}

export function cyberGrad(text: string): string {
  return gradient(['#ff4466', '#ffbb00'])(text) as unknown as string;
}

export function matrixGrad(text: string): string {
  return gradient(['#00ff88', '#00f0ff'])(text) as unknown as string;
}

export function hologramGrad(text: string): string {
  return gradient(['#b044ff', '#00f0ff', '#ff4466'])(text) as unknown as string;
}

// ─── Decorative Elements ──────────────────────────────────────────────────

export const SEPARATOR = '█';
export const H_LINE = '▀';
export const V_LINE = '█';
export const CORNER_TL = '▗';
export const CORNER_TR = '▖';
export const CORNER_BL = '▝';
export const CORNER_BR = '▘';
export const ARROW = '▸';
export const BULLET = '●';
export const CHECK = '✓';
export const CROSS = '✗';
export const WARN = '⚠';
export const POWER = '⚡';

// ─── AURA ASCII Logo ─────────────────────────────────────────────────────

const AURA_LOGO = `
${' '.repeat(8)}██╗  ██╗██╗   ██╗██████╗  █████╗
${' '.repeat(8)}██║  ██║██║   ██║██╔══██╗██╔══██╗
${' '.repeat(8)}███████║██║   ██║██████╔╝███████║
${' '.repeat(8)}██╔══██║██║   ██║██╔══██╗██╔══██║
${' '.repeat(8)}██║  ██║╚██████╔╝██║  ██║██║  ██║
${' '.repeat(8)}╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝
`;

export function auraBanner(): string {
  const lines = AURA_LOGO.split('\n');
  const colored = lines.map((line) => neonGrad(line)).join('\n');
  return colored;
}

export function auraSubBanner(text: string): string {
  return hologramGrad(text);
}

// ─── Banner (alias for compatibility) ─────────────────────────────────────

export function bootBanner(): string {
  return auraBanner();
}

export function subsystemBanner(name: string): string {
  // Use inline header if figlet isn't available (saves 21MB install size)
  const line = '─'.repeat(Math.min(name.length + 4, 40));
  return hologramGrad(`╭${line}╮\n│  ${name}  │\n╰${line}╯`);
}

export async function subsystemBannerFiglet(name: string): Promise<string> {
  const fig = await getFiglet();
  if (fig) {
    const ascii = fig.textSync(name, {
      font: 'Small',
      horizontalLayout: 'full',
    });
    return hologramGrad(ascii);
  }
  return subsystemBanner(name);
}

// ─── Font helpers (for optional figlet features) ───────────────────────────

export async function renderFigletText(text: string, font?: string): Promise<string | null> {
  const fig = await getFiglet();
  if (!fig) return null;
  try {
    return fig.textSync(text, font ? { font } : undefined);
  } catch {
    return null;
  }
}

export async function getFigletFonts(): Promise<string[] | null> {
  const fig = await getFiglet();
  if (!fig) return null;
  try {
    return fig.fontsSync();
  } catch {
    return null;
  }
}

// ─── Box Styles ───────────────────────────────────────────────────────────

export function neonBox(text: string, opts: Record<string, unknown> = {}): string {
  return boxen(text, {
    padding: { top: 0, bottom: 0, left: 1, right: 1 },
    margin: 0,
    borderStyle: 'round',
    borderColor: '#00f0ff',
    ...opts,
  });
}

export function errorBox(text: string): string {
  return boxen(text, {
    padding: 1,
    margin: 1,
    borderStyle: 'double',
    borderColor: '#ff2244',
    float: 'center',
  });
}

export function successBox(text: string): string {
  return boxen(text, {
    padding: 1,
    margin: 1,
    borderStyle: 'round',
    borderColor: '#00ff88',
    float: 'center',
  });
}

export function panelBox(text: string, title?: string): string {
  return boxen(text, {
    padding: 1,
    margin: { top: 0, bottom: 1 },
    borderStyle: 'classic',
    borderColor: '#1e293b',
    title: title ? chalk.hex(CYBERPUNK.primary)(title) : undefined,
    titleAlignment: 'left',
  });
}

// ─── Styled Text ──────────────────────────────────────────────────────────

export const txt = {
  primary: (s: string) => chalk.hex(CYBERPUNK.primary)(s),
  secondary: (s: string) => chalk.hex(CYBERPUNK.secondary)(s),
  accent: (s: string) => chalk.hex(CYBERPUNK.accent)(s),
  success: (s: string) => chalk.hex(CYBERPUNK.success)(s),
  warning: (s: string) => chalk.hex(CYBERPUNK.warning)(s),
  error: (s: string) => chalk.hex(CYBERPUNK.error)(s),
  muted: (s: string) => chalk.hex(CYBERPUNK.muted)(s),
  bold: (s: string) => chalk.bold(s),
  dim: (s: string) => chalk.dim(s),
  code: (s: string) => chalk.hex(CYBERPUNK.primary).italic(s),
  label: (s: string) => chalk.hex(CYBERPUNK.muted).bold(s + ':') + ' ',
  highlight: (s: string) => chalk.bgHex(CYBERPUNK.surface).hex(CYBERPUNK.primary)(s),
  status: (s: string) => {
    const colors: Record<string, string> = {
      running: CYBERPUNK.primary, healthy: CYBERPUNK.success,
      failed: CYBERPUNK.error, completed: CYBERPUNK.success,
      pending: CYBERPUNK.muted, active: CYBERPUNK.primary,
      idle: CYBERPUNK.muted, error: CYBERPUNK.error,
      success: CYBERPUNK.success, degraded: CYBERPUNK.warning,
      building: CYBERPUNK.warning, deploying: CYBERPUNK.primary,
    };
    return chalk.hex(colors[s.toLowerCase()] || CYBERPUNK.muted).bold(` ${s.toUpperCase()} `);
  },
};

// ─── Progress ─────────────────────────────────────────────────────────────

export function progressBar(current: number, total: number, width: number = 25): string {
  const fraction = total > 0 ? current / total : 0;
  const filled = Math.round(fraction * width);
  const empty = width - filled;
  const barColor = fraction >= 0.8 ? CYBERPUNK.success : fraction >= 0.4 ? CYBERPUNK.primary : CYBERPUNK.warning;
  const filledBar = chalk.hex(barColor)('█'.repeat(filled));
  const emptyBar = chalk.hex(CYBERPUNK.muted)('░'.repeat(empty));
  const pct = chalk.white(` ${Math.round(fraction * 100)}%`);
  return `${filledBar}${emptyBar}${pct}`;
}

// ─── Grid ─────────────────────────────────────────────────────────────────

export function metricsGrid(items: { label: string; value: string | number; color?: string }[], perRow: number = 3): string {
  const rows: string[] = [];
  for (let i = 0; i < items.length; i += perRow) {
    const row = items.slice(i, i + perRow).map((m) => {
      const c = m.color || CYBERPUNK.primary;
      return `${chalk.hex(c).bold(m.value)} ${chalk.hex(CYBERPUNK.muted)(m.label)}`;
    });
    rows.push('  ' + row.join('  │  '));
  }
  return rows.join('\n');
}

// ─── Menu ─────────────────────────────────────────────────────────────────

export function menuItem(key: string, label: string, description: string): string {
  return `  ${txt.primary(`[${key}]`)}  ${chalk.bold(label)}  ${txt.muted(description)}`;
}

// ─── Divider ──────────────────────────────────────────────────────────────

export function divider(char: string = '─', length: number = 50): string {
  return chalk.hex(CYBERPUNK.border)(char.repeat(length));
}

export function neonDivider(length: number = 50): string {
  const half = Math.floor(length / 2);
  return neonGrad('═'.repeat(length));
}

export { CYBERPUNK };
export { getFiglet }; // for advanced font features
