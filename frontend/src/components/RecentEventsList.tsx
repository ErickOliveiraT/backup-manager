import { Link } from 'react-router-dom'
import { ArrowRight, Check, X } from 'lucide-react'
import type { BackupEvent, Device } from '../types'
import { Card } from './ui'
import { timeAgo, formatDateTime } from '../lib/time'

interface RecentEventsListProps {
  events: BackupEvent[]
  devices: Device[]
}

const AVATAR_COLORS = [
  'from-blue-500 to-indigo-600',
  'from-emerald-500 to-teal-600',
  'from-violet-500 to-purple-600',
  'from-amber-500 to-orange-600',
  'from-pink-500 to-rose-600',
  'from-cyan-500 to-sky-600',
]

function colorFor(id: string) {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

function initials(name: string) {
  const parts = name.trim().split(/[\s_-]+/)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase()
}

export function RecentEventsList({ events, devices }: RecentEventsListProps) {
  const deviceMap = new Map(devices.map((d) => [d.id, d.name || d.id]))

  const recent = [...events]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 8)

  return (
    <Card className="p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-white text-[15px] font-semibold flex items-center gap-2">
          <span className="relative flex w-2 h-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-60 animate-ping" />
            <span className="relative inline-flex w-2 h-2 rounded-full bg-green-500" />
          </span>
          Recent Events <span className="text-gray-500 font-normal">(Live Webhook Feed)</span>
        </h3>
        <Link to="/events" className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-colors shrink-0">
          View all <ArrowRight size={12} />
        </Link>
      </div>
      <div className="flex flex-col max-h-72 overflow-y-auto -mx-2">
        {recent.length === 0 ? (
          <p className="text-gray-600 text-xs px-2">No events recorded.</p>
        ) : (
          recent.map((event) => {
            const name = deviceMap.get(event.device_id) ?? event.device_id
            const ok = event.status === 'success'
            return (
              <Link
                key={event.id}
                to={`/events?${new URLSearchParams({ device_id: event.device_id, task: event.task })}`}
                className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-line/40 transition-colors"
              >
                <div className="relative shrink-0">
                  <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${colorFor(event.device_id)} text-white text-[11px] font-semibold flex items-center justify-center`}>
                    {initials(name)}
                  </div>
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-surface flex items-center justify-center ${
                      ok ? 'bg-green-500' : 'bg-red-500'
                    }`}
                  >
                    {ok ? <Check size={9} strokeWidth={3} className="text-white" /> : <X size={9} strokeWidth={3} className="text-white" />}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-gray-100 text-sm font-medium truncate">
                    {name} <span className="text-gray-500">•</span> {event.task}
                  </div>
                  <div className={`text-xs truncate ${ok ? 'text-gray-500' : 'text-red-400'}`}>
                    {ok ? 'Success' : 'Failed'} · {event.source}
                  </div>
                </div>
                <span className="text-gray-400 text-xs tabular-nums shrink-0" title={formatDateTime(event.timestamp)}>
                  {timeAgo(event.timestamp)}
                </span>
              </Link>
            )
          })
        )}
      </div>
    </Card>
  )
}
