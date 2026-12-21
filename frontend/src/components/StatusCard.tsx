import { Link } from 'react-router-dom'
import { CalendarDays, Clock, Hourglass } from 'lucide-react'
import type { StatusEntry } from '../types'
import { STATUS_STYLE, DEFAULT_CRITICAL_HOURS, DEFAULT_WARNING_HOURS, describeCron } from '../lib/status'
import { timeAgo, timeUntil, formatDateTime } from '../lib/time'
import { Sparkline } from './Sparkline'
import { StatusBadge } from './ui'

interface Props {
  entry: StatusEntry
  deviceName?: string
}

function eventsLink(entry: StatusEntry) {
  return `/events?${new URLSearchParams({ device_id: entry.device_id, task: entry.task })}`
}

function thresholds(entry: StatusEntry) {
  const cfg = entry.task_config
  return `${cfg?.warning_hours ?? DEFAULT_WARNING_HOURS}h/${cfg?.critical_hours ?? DEFAULT_CRITICAL_HOURS}h`
}

function hoursSince(iso?: string) {
  return iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000) : null
}

function trend(entry: StatusEntry) {
  return entry.history?.map((d) => d.success + d.error) ?? []
}

/** "Last: 5h ago • Next: 3h" / "Last: 2d ago • Missed: 1d ago" */
function Timing({ entry }: { entry: StatusEntry }) {
  const failed = entry.last_event.status === 'error'
  return (
    <span className="truncate" title={`Last event: ${formatDateTime(entry.last_event.timestamp)}`}>
      Last: <span className={failed ? 'text-red-400' : undefined}>{failed && 'failed '}{timeAgo(entry.last_event.timestamp)}</span>
      {entry.missed_since ? (
        <span className="text-gray-500"> • Missed: <span className={STATUS_STYLE[entry.status].text}>{timeAgo(entry.missed_since)}</span></span>
      ) : entry.next_expected ? (
        <span className="text-gray-500"> • Next: {timeUntil(entry.next_expected).replace(/^in /, '')}</span>
      ) : null}
    </span>
  )
}

export function StatusCard({ entry, deviceName }: Props) {
  const cron = entry.task_config?.cron
  const stale = !cron && entry.status !== 'healthy' ? hoursSince(entry.last_success) : null
  const color = STATUS_STYLE[entry.status].hex

  return (
    <Link
      to={eventsLink(entry)}
      title="View event history"
      className="group bg-surface border border-line rounded-xl p-4 flex flex-col gap-3 transition-all
        hover:border-line-strong hover:bg-surface-2/60 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/30
        focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-white font-semibold text-[15px] truncate">{deviceName ?? entry.device_id}</div>
          <div className="text-gray-300 text-sm truncate" title={entry.task}>{entry.task}</div>
        </div>
        <StatusBadge status={entry.status} />
      </div>

      <div className="flex items-start justify-between gap-3 text-xs text-gray-400">
        <div className="flex flex-col gap-1.5 min-w-0">
          {stale !== null ? (
            <span className="flex items-center gap-1.5">
              <Hourglass size={13} className="shrink-0 text-gray-500" />
              {entry.last_success ? `Stale backup > ${stale}h` : 'No successful backup yet'}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 truncate" title="Warning / critical thresholds">
              <CalendarDays size={13} className="shrink-0 text-gray-500" />
              {cron ? `${thresholds(entry)} · ${describeCron(cron)}` : `${thresholds(entry)} · webhook only`}
            </span>
          )}
          {cron && (
            <span className="flex items-center gap-1.5 truncate">
              <Clock size={13} className="shrink-0 text-gray-500" />
              <span className="font-mono truncate">{cron}</span>
            </span>
          )}
        </div>
        <span className="flex items-center gap-1.5 shrink-0" title="Events received">
          <CalendarDays size={13} className="text-gray-500" />
          <span className="text-white text-sm font-semibold tabular-nums">{entry.event_count}</span>
        </span>
      </div>

      <div className="flex items-end justify-between gap-3 mt-auto pt-1 text-xs text-gray-400">
        <Timing entry={entry} />
        <Sparkline data={trend(entry)} color={color} width={64} height={20} className="shrink-0" title="Events per day, last 14 days" />
      </div>
    </Link>
  )
}

const ROW_GRID = 'md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.3fr)_4.5rem_4.5rem_6rem]'

export function StatusListHeader() {
  return (
    <div className={`hidden md:grid ${ROW_GRID} gap-x-4 px-5 py-2.5 border-b border-line text-[11px] uppercase tracking-wider text-gray-500 font-medium`}>
      <span>Device</span><span>Task</span><span>Schedule</span><span>Timing</span><span>Events</span><span>14d</span><span className="justify-self-end">Status</span>
    </div>
  )
}

export function StatusRow({ entry, deviceName }: Props) {
  const cron = entry.task_config?.cron
  return (
    <Link
      to={eventsLink(entry)}
      className={`grid grid-cols-[minmax(0,1fr)_auto] ${ROW_GRID} items-center gap-x-4 gap-y-1
        px-5 py-3 border-b border-line/60 last:border-0 hover:bg-surface-2/60 transition-colors
        focus:outline-none focus-visible:bg-surface-2`}
    >
      <span className="text-white font-medium text-sm truncate">{deviceName ?? entry.device_id}</span>
      <div className="md:hidden justify-self-end"><StatusBadge status={entry.status} /></div>
      <span className="text-gray-300 text-sm truncate col-span-2 md:col-span-1">{entry.task}</span>
      <span className="hidden md:block text-gray-500 text-xs font-mono truncate" title={describeCron(cron)}>{cron ?? '—'}</span>
      <span className="hidden md:block text-xs text-gray-400 truncate"><Timing entry={entry} /></span>
      <span className="hidden md:block text-white text-sm font-semibold tabular-nums">{entry.event_count}</span>
      <span className="hidden md:block">
        <Sparkline data={trend(entry)} color={STATUS_STYLE[entry.status].hex} width={56} height={18} />
      </span>
      <div className="hidden md:block justify-self-end"><StatusBadge status={entry.status} /></div>
    </Link>
  )
}
