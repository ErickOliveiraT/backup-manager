import { colors } from '../theme';
import type { StatusEntry } from '../types';

export type Health = StatusEntry['status'];

export const HEALTH_VALUES: Health[] = ['healthy', 'warning', 'critical'];

export const STATUS_STYLE: Record<Health, { label: string; color: string; text: string; bg: string; ring: string }> = {
  healthy: { label: 'Healthy', color: colors.green, text: colors.greenLight, bg: 'rgba(34,197,94,0.12)', ring: 'rgba(34,197,94,0.28)' },
  warning: { label: 'Warning', color: colors.yellow, text: colors.yellow, bg: 'rgba(234,179,8,0.12)', ring: 'rgba(234,179,8,0.30)' },
  critical: { label: 'Critical', color: colors.red, text: colors.redLight, bg: 'rgba(239,68,68,0.12)', ring: 'rgba(239,68,68,0.30)' },
};

export const SEVERITY: Record<Health, number> = { critical: 0, warning: 1, healthy: 2 };

export const DEFAULT_WARNING_HOURS = 24;
export const DEFAULT_CRITICAL_HOURS = 72;

/** Sums the daily history of several entries into total events per day. */
export function sumHistory(entries: StatusEntry[]): number[] {
  const len = Math.max(0, ...entries.map((e) => e.history?.length ?? 0));
  const out = Array.from({ length: len }, () => 0);
  for (const e of entries) {
    const h = e.history ?? [];
    h.forEach((d, i) => {
      out[i + (len - h.length)] += d.success + d.error;
    });
  }
  return out;
}

export function trendOf(entry: StatusEntry): number[] {
  return entry.history?.map((d) => d.success + d.error) ?? [];
}

/** Human label for the most common cron shapes. */
export function describeCron(cron?: string): string {
  if (!cron?.trim()) return 'No schedule';
  const parts = cron.trim().split(/\s+/);
  if (parts.length !== 5) return 'Custom schedule';
  const [min, hour, dom, mon, dow] = parts;
  const everyDay = dom === '*' && mon === '*' && dow === '*';
  if (everyDay && /^\d+$/.test(min)) {
    if (hour === '*') return 'Hourly schedule';
    if (/^\d+$/.test(hour)) return 'Daily schedule';
    const step = hour.match(/^\*\/(\d+)$/);
    if (step) return `Every ${step[1]}h schedule`;
    if (/^\d+(,\d+)+$/.test(hour)) return `${hour.split(',').length}× daily schedule`;
  }
  if (dom === '*' && mon === '*' && /^\d$/.test(dow)) return 'Weekly schedule';
  if (/^\d+$/.test(dom) && mon === '*' && dow === '*') return 'Monthly schedule';
  return 'Custom schedule';
}

export function thresholdsLabel(entry: StatusEntry): string {
  const cfg = entry.task_config;
  return `${cfg?.warning_hours ?? DEFAULT_WARNING_HOURS}h/${cfg?.critical_hours ?? DEFAULT_CRITICAL_HOURS}h`;
}
