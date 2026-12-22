import { CronExpressionParser } from 'cron-parser'
import type { BackupEvent, DailyCount, Device, Task, StatusEntry } from '../types.js'

const HOUR = 60 * 60 * 1000
const DEFAULT_WARNING_H = 24
const DEFAULT_CRITICAL_H = 72
const DAY = 24 * HOUR
export const HISTORY_DAYS = 14

export const taskKey = (deviceId: string, task: string) => `${deviceId}:${task}`

function nextExpected(cron?: string): string | undefined {
  if (!cron?.trim()) return undefined
  try {
    return CronExpressionParser.parse(cron).next().toDate().toISOString()
  } catch {
    return undefined
  }
}

/** First cron occurrence after `since`, if it is already in the past. */
function missedSince(cron: string | undefined, since: string | undefined, now: number): string | undefined {
  if (!cron?.trim() || !since) return undefined
  try {
    const next = CronExpressionParser.parse(cron, { currentDate: new Date(since) }).next().toDate()
    return next.getTime() < now ? next.toISOString() : undefined
  } catch {
    return undefined
  }
}

/** Rolling 24h buckets ending now, oldest first. */
function dailyHistory(events: BackupEvent[], now: number): DailyCount[] {
  const buckets: DailyCount[] = Array.from({ length: HISTORY_DAYS }, () => ({ success: 0, error: 0 }))
  for (const e of events) {
    const age = now - new Date(e.timestamp).getTime()
    if (age < 0 || age >= HISTORY_DAYS * DAY) continue
    const idx = HISTORY_DAYS - 1 - Math.floor(age / DAY)
    buckets[idx][e.status === 'error' ? 'error' : 'success']++
  }
  return buckets
}

/**
 * `events` pode ser parcial (ver getStatusEvents). Nesse caso, `counts` traz o total real de eventos por tarefa;
 * sem ele, event_count conta só os eventos recebidos.
 */
export function calculateStatus(
  events: BackupEvent[],
  tasks: Task[],
  devices: Device[],
  counts?: Map<string, number>
): StatusEntry[] {
  const deviceIds = new Set(devices.map((d) => d.id))
  const taskMap = new Map<string, Task>()
  for (const t of tasks) {
    taskMap.set(taskKey(t.device_id, t.task), t)
  }

  const groups = new Map<string, BackupEvent[]>()
  for (const event of events) {
    if (!deviceIds.has(event.device_id)) continue
    const key = taskKey(event.device_id, event.task)
    if (!taskMap.has(key)) continue
    const group = groups.get(key) ?? []
    group.push(event)
    groups.set(key, group)
  }

  const result: StatusEntry[] = []

  for (const [key, groupEvents] of groups) {
    const [device_id, task] = key.split(':')
    const sorted = [...groupEvents].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )

    const lastEvent = sorted[0]
    const lastSuccess = sorted.find((e) => e.status === 'success')
    const now = Date.now()
    const taskConfig = taskMap.get(key)

    const warnMs = (taskConfig?.warning_hours ?? DEFAULT_WARNING_H) * HOUR
    const critMs = (taskConfig?.critical_hours ?? DEFAULT_CRITICAL_H) * HOUR

    let status: StatusEntry['status']

    if (lastEvent.status === 'error') {
      status = 'critical'
    } else if (!lastSuccess) {
      status = 'critical'
    } else {
      const age = now - new Date(lastSuccess.timestamp).getTime()
      if (age > critMs) {
        status = 'critical'
      } else if (age > warnMs) {
        status = 'warning'
      } else {
        status = 'healthy'
      }
    }

    result.push({
      device_id,
      task,
      last_event: lastEvent,
      status,
      event_count: counts?.get(key) ?? groupEvents.length,
      task_config: taskConfig,
      next_expected: nextExpected(taskConfig?.cron),
      last_success: lastSuccess?.timestamp,
      missed_since: status === 'healthy' ? undefined : missedSince(taskConfig?.cron, lastSuccess?.timestamp, now),
      history: dailyHistory(groupEvents, now),
    })
  }

  return result
}
