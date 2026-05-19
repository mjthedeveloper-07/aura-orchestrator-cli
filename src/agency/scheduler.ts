// ═══════════════════════════════════════════════════════════════════════════
// AURA — Agency Scheduler (OpenClaws-style cron executor)
// ═══════════════════════════════════════════════════════════════════════════

import { AgencyStore } from './store.js';
import type { AgencySchedule } from './types.js';

// ─── Simple cron-parser ──────────────────────────────────────────────────
// Supports: * * * * *  (minute, hour, dayOfMonth, month, dayOfWeek)
// Also: */5, comma-separated, ranges

interface CronFields {
  minute: number[];
  hour: number[];
  dayOfMonth: number[];
  month: number[];
  dayOfWeek: number[];
}

function parseCron(expr: string): CronFields {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) {
    throw new Error(`Invalid cron expression: "${expr}". Expected 5 fields.`);
  }
  return {
    minute: parseField(parts[0], 0, 59),
    hour: parseField(parts[1], 0, 23),
    dayOfMonth: parseField(parts[2], 1, 31),
    month: parseField(parts[3], 1, 12),
    dayOfWeek: parseField(parts[4], 0, 6),
  };
}

function parseField(field: string, min: number, max: number): number[] {
  if (field === '*') {
    return range(min, max);
  }

  // Step: */5
  if (field.startsWith('*/')) {
    const step = parseInt(field.slice(2), 10);
    if (isNaN(step) || step < 1) throw new Error(`Invalid step: ${field}`);
    const values: number[] = [];
    for (let i = min; i <= max; i += step) values.push(i);
    return values;
  }

  const values: number[] = [];
  const parts = field.split(',');
  for (const part of parts) {
    if (part.includes('-')) {
      // Range: 1-5
      const [start, end] = part.split('-').map(Number);
      if (isNaN(start) || isNaN(end)) throw new Error(`Invalid range: ${part}`);
      values.push(...range(start, end));
    } else {
      const val = parseInt(part, 10);
      if (isNaN(val) || val < min || val > max) throw new Error(`Invalid value: ${part}`);
      values.push(val);
    }
  }
  return [...new Set(values)].sort((a, b) => a - b);
}

function range(start: number, end: number): number[] {
  const values: number[] = [];
  for (let i = start; i <= end; i++) values.push(i);
  return values;
}

function matchesCron(cron: CronFields, date: Date): boolean {
  return (
    cron.minute.includes(date.getMinutes()) &&
    cron.hour.includes(date.getHours()) &&
    cron.dayOfMonth.includes(date.getDate()) &&
    cron.month.includes(date.getMonth() + 1) &&
    cron.dayOfWeek.includes(date.getDay())
  );
}

function getNextRunTime(cron: CronFields, after: Date): Date | null {
  const check = new Date(after);
  for (let i = 0; i < 525600; i++) { // Max 1 year ahead
    check.setMinutes(check.getMinutes() + 1);
    if (matchesCron(cron, check)) {
      return check;
    }
  }
  return null;
}

// ─── Scheduler ───────────────────────────────────────────────────────────

export type WorkflowExecutor = (workflowId: string, params?: Record<string, unknown>) => Promise<{ status: string }>;

export class AgencyScheduler {
  private store: AgencyStore;
  private executor: WorkflowExecutor;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private running: boolean = false;
  private tickCallbacks: Array<() => void> = [];

  constructor(store: AgencyStore, executor: WorkflowExecutor) {
    this.store = store;
    this.executor = executor;
  }

  onTick(cb: () => void): void {
    this.tickCallbacks.push(cb);
  }

  start(): void {
    if (this.running) return;
    this.running = true;

    const config = this.store.getConfig();
    const intervalMs = (config.scheduleCheckInterval || 60) * 1000;

    this.intervalId = setInterval(() => this.tick(), intervalMs);
    // Run first tick immediately
    this.tick();

    console.log(`  ${'▸'} ${'[scheduler]'} Scheduler started (check every ${config.scheduleCheckInterval}s)`);
  }

  stop(): void {
    this.running = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  isRunning(): boolean {
    return this.running;
  }

  private async tick(): Promise<void> {
    if (!this.running) return;

    const now = new Date();
    const schedules = this.store.getSchedules().filter((s) => s.enabled);

    for (const schedule of schedules) {
      try {
        const cron = parseCron(schedule.cronExpression);

        // Check if this schedule should run now
        if (matchesCron(cron, now)) {
          // Avoid re-running if already ran this minute
          if (schedule.lastRun && (now.getTime() - schedule.lastRun) < 60000) continue;

          console.log(`  ${'▸'} ${'[scheduler]'} Running scheduled: ${schedule.name}`);

          // Update lastRun before execution to prevent double-trigger
          this.store.updateSchedule(schedule.id, { lastRun: now.getTime() });

          try {
            const result = await this.executor(schedule.workflowId, schedule.params);
            if (result.status === 'completed' || result.status === 'success') {
              this.store.updateSchedule(schedule.id, {
                runCount: (schedule.runCount || 0) + 1,
                successCount: (schedule.successCount || 0) + 1,
              });
              console.log(`  ${'✓'} ${'[scheduler]'} ${schedule.name} completed`);
            }
          } catch (err) {
            this.store.updateSchedule(schedule.id, {
              runCount: (schedule.runCount || 0) + 1,
            });
            console.error(`  ${'✗'} ${'[scheduler]'} ${schedule.name} failed: ${(err as Error).message}`);
          }

          // Calculate next run
          const next = getNextRunTime(cron, now);
          if (next) {
            this.store.updateSchedule(schedule.id, { nextRun: next.getTime() });
          }
        }
      } catch (err) {
        // Malformed cron expression — skip
        console.error(`  ${'⚠'} ${'[scheduler]'} Invalid cron for '${schedule.name}': ${(err as Error).message}`);
      }
    }

    // Notify watchers
    for (const cb of this.tickCallbacks) {
      try { cb(); } catch { /* ignore */ }
    }
  }
}

// ─── Quick Schedule Presets ──────────────────────────────────────────────

export const SCHEDULE_PRESETS: Record<string, { cron: string; description: string }> = {
  'every-hour': { cron: '0 * * * *', description: 'Run at the start of every hour' },
  'every-6-hours': { cron: '0 */6 * * *', description: 'Run every 6 hours' },
  'every-12-hours': { cron: '0 */12 * * *', description: 'Run every 12 hours' },
  'daily-morning': { cron: '30 8 * * *', description: 'Run daily at 8:30 AM' },
  'daily-noon': { cron: '0 12 * * *', description: 'Run daily at 12:00 PM' },
  'daily-evening': { cron: '0 18 * * *', description: 'Run daily at 6:00 PM' },
  'weekdays-morning': { cron: '30 8 * * 1-5', description: 'Weekdays at 8:30 AM' },
  'weekly-monday': { cron: '30 9 * * 1', description: 'Every Monday at 9:30 AM' },
  'monthly-1st': { cron: '30 9 1 * *', description: '1st of month at 9:30 AM' },
  'every-15-min': { cron: '*/15 * * * *', description: 'Every 15 minutes' },
  'every-30-min': { cron: '*/30 * * * *', description: 'Every 30 minutes' },
};
