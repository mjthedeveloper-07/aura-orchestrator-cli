// ═══════════════════════════════════════════════════════════════════════════
// AURA — Settings Manager
// Persistent user settings including theme, font, and display preferences
// ═══════════════════════════════════════════════════════════════════════════

import Conf from 'conf';
import { txt } from './theme.js';

export interface ThemeSettings {
  name: string;
  palette: {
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
  };
}

export interface UserSettings {
  theme: ThemeSettings;
  font: string;          // figlet font name
  logoStyle: 'default' | 'minimal' | 'ascii' | 'none';
  dashboardStyle: 'default' | 'compact' | 'detailed';
  fontSize: 'small' | 'medium' | 'large';
  animationsEnabled: boolean;
  showTimestamps: boolean;
  compactMode: boolean;
  colorScheme: 'dark' | 'light' | 'auto';
  terminalWidth: number;
}

// ─── Built-in Theme Palettes ───────────────────────────────────────────────

export const THEMES: Record<string, ThemeSettings> = {
  'cyberpunk': {
    name: 'Cyberpunk',
    palette: {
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
    },
  },
  'matrix': {
    name: 'Matrix',
    palette: {
      primary: '#00ff41',
      secondary: '#00cc33',
      accent: '#ff0033',
      success: '#00ff41',
      warning: '#ffdd00',
      error: '#ff0033',
      muted: '#006600',
      background: '#000000',
      surface: '#001100',
      border: '#003300',
    },
  },
  'aurora': {
    name: 'Aurora',
    palette: {
      primary: '#00e5ff',
      secondary: '#7c4dff',
      accent: '#ff4081',
      success: '#69f0ae',
      warning: '#ffd740',
      error: '#ff1744',
      muted: '#607d8b',
      background: '#0d1117',
      surface: '#161b22',
      border: '#30363d',
    },
  },
  'sunset': {
    name: 'Sunset',
    palette: {
      primary: '#ff6b35',
      secondary: '#f7c59f',
      accent: '#efefd0',
      success: '#2ceaa3',
      warning: '#ffd166',
      error: '#ef476f',
      muted: '#8d99ae',
      background: '#1a0a1e',
      surface: '#2d1b36',
      border: '#4a2d5a',
    },
  },
  'ocean': {
    name: 'Ocean Deep',
    palette: {
      primary: '#00b4d8',
      secondary: '#0077b6',
      accent: '#fca311',
      success: '#2d6a4f',
      warning: '#ffb703',
      error: '#e63946',
      muted: '#6c757d',
      background: '#03045e',
      surface: '#023e8a',
      border: '#0077b6',
    },
  },
  'monokai': {
    name: 'Monokai Pro',
    palette: {
      primary: '#a6e22e',
      secondary: '#fd971f',
      accent: '#f92672',
      success: '#a6e22e',
      warning: '#e6db74',
      error: '#f92672',
      muted: '#75715e',
      background: '#272822',
      surface: '#3e3d32',
      border: '#49483e',
    },
  },
  'night-owl': {
    name: 'Night Owl',
    palette: {
      primary: '#82aaff',
      secondary: '#c792ea',
      accent: '#f78c6c',
      success: '#c3e88d',
      warning: '#ffcb6b',
      error: '#ff5370',
      muted: '#546e7a',
      background: '#011627',
      surface: '#0b2942',
      border: '#1d3b53',
    },
  },
  'dracula': {
    name: 'Dracula',
    palette: {
      primary: '#8be9fd',
      secondary: '#bd93f9',
      accent: '#ff5555',
      success: '#50fa7b',
      warning: '#f1fa8c',
      error: '#ff5555',
      muted: '#6272a4',
      background: '#282a36',
      surface: '#44475a',
      border: '#6272a4',
    },
  },
  'nord': {
    name: 'Nord',
    palette: {
      primary: '#88c0d0',
      secondary: '#b48ead',
      accent: '#bf616a',
      success: '#a3be8c',
      warning: '#ebcb8b',
      error: '#bf616a',
      muted: '#616e88',
      background: '#2e3440',
      surface: '#3b4252',
      border: '#4c566a',
    },
  },
  'coffee': {
    name: 'Coffee',
    palette: {
      primary: '#c7a87d',
      secondary: '#b39264',
      accent: '#d4a373',
      success: '#8ba888',
      warning: '#e6b87e',
      error: '#c75b5b',
      muted: '#8b7e74',
      background: '#2c2420',
      surface: '#3d322d',
      border: '#5c4a40',
    },
  },
  'tokyo-night': {
    name: 'Tokyo Night',
    palette: {
      primary: '#7aa2f7',
      secondary: '#bb9af7',
      accent: '#f7768e',
      success: '#9ece6a',
      warning: '#e0af68',
      error: '#f7768e',
      muted: '#565f89',
      background: '#1a1b26',
      surface: '#24283b',
      border: '#414868',
    },
  },
  'gruvbox': {
    name: 'Gruvbox',
    palette: {
      primary: '#83a598',
      secondary: '#d3869b',
      accent: '#fb4934',
      success: '#b8bb26',
      warning: '#fabd2f',
      error: '#fb4934',
      muted: '#928374',
      background: '#282828',
      surface: '#3c3836',
      border: '#504945',
    },
  },
};

// ─── Default Settings ──────────────────────────────────────────────────────

const DEFAULT_SETTINGS: UserSettings = {
  theme: THEMES['cyberpunk'],
  font: 'Small',
  logoStyle: 'default',
  dashboardStyle: 'default',
  fontSize: 'medium',
  animationsEnabled: false,
  showTimestamps: false,
  compactMode: false,
  colorScheme: 'dark',
  terminalWidth: 80,
};

// ─── Settings Manager ──────────────────────────────────────────────────────

export class SettingsManager {
  private store: Conf<UserSettings>;
  private _settings: UserSettings;

  constructor() {
    this.store = new Conf<UserSettings>({
      projectName: 'aura',
      defaults: DEFAULT_SETTINGS,
    });
    this._settings = this.store.store;
  }

  // ─── Getters ──────────────────────────────────────────────────────

  get settings(): UserSettings {
    return this._settings;
  }

  get theme(): ThemeSettings {
    return this._settings.theme;
  }

  get font(): string {
    return this._settings.font;
  }

  get logoStyle(): string {
    return this._settings.logoStyle;
  }

  get dashboardStyle(): string {
    return this._settings.dashboardStyle;
  }

  // ─── Theme Management ─────────────────────────────────────────────

  listThemes(): { name: string; current: boolean }[] {
    return Object.values(THEMES).map((t) => ({
      name: t.name,
      current: t.name === this._settings.theme.name,
    }));
  }

  listThemesWithPalette(): { name: string; current: boolean; palette: ThemeSettings['palette'] }[] {
    return Object.values(THEMES).map((t) => ({
      name: t.name,
      current: t.name === this._settings.theme.name,
      palette: t.palette,
    }));
  }

  getThemeNames(): string[] {
    return Object.keys(THEMES);
  }

  applyTheme(themeName: string): boolean {
    const key = Object.keys(THEMES).find(
      (k) => k === themeName.toLowerCase().replace(/[^a-z0-9-]+/g, '-')
    );
    const theme = key ? THEMES[key] : THEMES[themeName as keyof typeof THEMES];

    if (theme) {
      this._settings.theme = theme;
      this.store.set('theme', theme);
      return true;
    }

    // Try fuzzy match
    const fuzzy = Object.values(THEMES).find(
      (t) => t.name.toLowerCase().includes(themeName.toLowerCase())
    );
    if (fuzzy) {
      this._settings.theme = fuzzy;
      this.store.set('theme', fuzzy);
      return true;
    }

    return false;
  }

  customizeTheme(palette: Partial<ThemeSettings['palette']>): void {
    this._settings.theme = {
      ...this._settings.theme,
      palette: { ...this._settings.theme.palette, ...palette },
      name: 'Custom',
    };
    this.store.set('theme', this._settings.theme);
  }

  // ─── Font Management ──────────────────────────────────────────────

  setFont(fontName: string): boolean {
    // Figlet font names — accept any string
    this._settings.font = fontName;
    this.store.set('font', fontName);
    return true;
  }

  setLogoStyle(style: UserSettings['logoStyle']): void {
    this._settings.logoStyle = style;
    this.store.set('logoStyle', style);
  }

  setDashboardStyle(style: UserSettings['dashboardStyle']): void {
    this._settings.dashboardStyle = style;
    this.store.set('dashboardStyle', style);
  }

  // ─── Display Settings ─────────────────────────────────────────────

  setCompactMode(enabled: boolean): void {
    this._settings.compactMode = enabled;
    this.store.set('compactMode', enabled);
  }

  setAnimations(enabled: boolean): void {
    this._settings.animationsEnabled = enabled;
    this.store.set('animationsEnabled', enabled);
  }

  setColorScheme(scheme: UserSettings['colorScheme']): void {
    this._settings.colorScheme = scheme;
    this.store.set('colorScheme', scheme);
  }

  setFontSize(size: UserSettings['fontSize']): void {
    this._settings.fontSize = size;
    this.store.set('fontSize', size);
  }

  setShowTimestamps(enabled: boolean): void {
    this._settings.showTimestamps = enabled;
    this.store.set('showTimestamps', enabled);
  }

  // ─── Reset ────────────────────────────────────────────────────────

  reset(): void {
    this.store.clear();
    this._settings = DEFAULT_SETTINGS;
  }

  // ─── Display current settings ─────────────────────────────────────

  displaySettings(): string[] {
    const lines: string[] = [];
    const t = this._settings.theme;

    lines.push(`  ${txt.bold('Theme')}          ${t.name}`);
    lines.push(`  ${txt.bold('Font')}           ${this._settings.font}`);
    lines.push(`  ${txt.bold('Logo Style')}     ${this._settings.logoStyle}`);
    lines.push(`  ${txt.bold('Dashboard')}      ${this._settings.dashboardStyle}`);
    lines.push(`  ${txt.bold('Compact Mode')}   ${this._settings.compactMode ? 'Yes' : 'No'}`);
    lines.push(`  ${txt.bold('Animations')}     ${this._settings.animationsEnabled ? 'Enabled' : 'Disabled'}`);
    lines.push(`  ${txt.bold('Color Scheme')}   ${this._settings.colorScheme}`);
    lines.push(`  ${txt.bold('Font Size')}      ${this._settings.fontSize}`);
    lines.push(`  ${txt.bold('Timestamps')}    ${this._settings.showTimestamps ? 'Yes' : 'No'}`);
    lines.push('');
    lines.push(`  ${txt.bold('Palette:')}`);
    lines.push(`    ${txt.bold('Primary')}   ${chips(t.palette.primary)} ${t.palette.primary}`);
    lines.push(`    ${txt.bold('Secondary')} ${chips(t.palette.secondary)} ${t.palette.secondary}`);
    lines.push(`    ${txt.bold('Accent')}    ${chips(t.palette.accent)} ${t.palette.accent}`);
    lines.push(`    ${txt.bold('Success')}   ${chips(t.palette.success)} ${t.palette.success}`);
    lines.push(`    ${txt.bold('Warning')}   ${chips(t.palette.warning)} ${t.palette.warning}`);
    lines.push(`    ${txt.bold('Error')}     ${chips(t.palette.error)} ${t.palette.error}`);
    lines.push(`    ${txt.bold('Muted')}     ${chips(t.palette.muted)} ${t.palette.muted}`);
    lines.push(`    ${txt.bold('Bg')}        ${chips(t.palette.background)} ${t.palette.background}`);

    return lines;
  }
}

// ─── Color chip helper ─────────────────────────────────────────────────────

function chips(hex: string): string {
  // Render a small colored block
  return `\x1b[48;2;${hexToR(hex)};${hexToG(hex)};${hexToB(hex)}m  \x1b[0m`;
}

function hexToR(h: string): number { return parseInt(h.slice(1, 3), 16); }
function hexToG(h: string): number { return parseInt(h.slice(3, 5), 16); }
function hexToB(h: string): number { return parseInt(h.slice(5, 7), 16); }

// ─── Singleton ─────────────────────────────────────────────────────────────

let _settingsInstance: SettingsManager | null = null;

export function getSettings(): SettingsManager {
  if (!_settingsInstance) {
    _settingsInstance = new SettingsManager();
  }
  return _settingsInstance;
}

export function resetSettings(): void {
  _settingsInstance = null;
}
