import type { StatusEntry } from '../types'

export type Health = StatusEntry['status']

export const STATUS_STYLE: Record<Health, { label: string; dot: string; bar: string; badge: string; text: string; hex: string }> = {
  healthy:  { label: 'Healthy',  dot: 'bg-green-500',  bar: 'bg-green-500',  badge: 'bg-green-500/10 text-green-400 ring-green-500/20',    text: 'text-green-400',  hex: '#22c55e' },
  warning:  { label: 'Warning',  dot: 'bg-yellow-400', bar: 'bg-yellow-400', badge: 'bg-yellow-500/10 text-yellow-400 ring-yellow-500/20', text: 'text-yellow-400', hex: '#facc15' },
  critical: { label: 'Critical', dot: 'bg-red-500',    bar: 'bg-red-500',    badge: 'bg-red-500/10 text-red-400 ring-red-500/20',          text: 'text-red-400',    hex: '#ef4444' },
}

export const SEVERITY: Record<Health, number> = { critical: 0, warning: 1, healthy: 2 }

export const statusKey = (deviceId: string, task: string) => `${deviceId}:${task}`

export const DEFAULT_WARNING_HOURS = 24
export const DEFAULT_CRITICAL_HOURS = 72

/** Sums the daily history of several status entries into one series of total events per day. */
export function sumHistory(entries: StatusEntry[]): number[] {
  const len = Math.max(0, ...entries.map((e) => e.history?.length ?? 0))
  const out = Array.from({ length: len }, () => 0)
  for (const e of entries) {
    e.history?.forEach((d, i) => {
      out[i + (len - (e.history?.length ?? 0))] += d.success + d.error
    })
  }
  return out
}

/** Human label for the most common cron shapes; falls back to "Custom schedule". */
export function describeCron(cron?: string): string {
  if (!cron?.trim()) return 'No schedule'
  const parts = cron.trim().split(/\s+/)
  if (parts.length !== 5) return 'Custom schedule'
  const [min, hour, dom, mon, dow] = parts
  const everyDay = dom === '*' && mon === '*' && dow === '*'
  if (everyDay && /^\d+$/.test(min)) {
    if (hour === '*') return 'Hourly schedule'
    if (/^\d+$/.test(hour)) return 'Daily schedule'
    const step = hour.match(/^\*\/(\d+)$/)
    if (step) return `Every ${step[1]}h schedule`
    if (/^\d+(,\d+)+$/.test(hour)) return `${hour.split(',').length}× daily schedule`
  }
  if (dom === '*' && mon === '*' && /^\d$/.test(dow)) return 'Weekly schedule'
  if (/^\d+$/.test(dom) && mon === '*' && dow === '*') return 'Monthly schedule'
  return 'Custom schedule'
}
