import { Card } from './ui'
import { STATUS_STYLE } from '../lib/status'
import type { Health } from '../lib/status'

interface BarChartData {
  id: string
  name: string
  healthy: number
  warning: number
  critical: number
}

interface BarChartProps {
  data: BarChartData[]
  onSelect?: (deviceId: string) => void
  active?: string
}

const ORDER: Health[] = ['healthy', 'warning', 'critical']

export function BarChart({ data, onSelect, active }: BarChartProps) {
  return (
    <Card className="p-5 flex flex-col gap-4">
      <h3 className="text-white text-[15px] font-semibold">Backups by Device</h3>
      <div className="flex flex-col gap-1 max-h-64 overflow-y-auto -mx-2 px-2">
        {data.length === 0 && <p className="text-gray-600 text-xs">No devices registered.</p>}
        {data.map((d) => {
          const rowTotal = d.healthy + d.warning + d.critical
          const summary = ORDER.map((s) => `${d[s]} ${s}`).join(', ')
          const healthPct = rowTotal ? Math.round((d.healthy / rowTotal) * 100) : 0
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelect?.(d.id)}
              title={`${d.name}: ${rowTotal ? `${summary} — ${healthPct}% healthy` : 'no tasks'}`}
              className={`flex items-center gap-3 py-1.5 px-2 -mx-2 rounded-md text-left transition-colors ${
                active === d.id ? 'bg-line/70' : 'hover:bg-line/40'
              } ${active && active !== d.id ? 'opacity-50' : ''}`}
            >
              <span className="text-gray-300 text-sm w-28 truncate shrink-0">{d.name}</span>
              <div className="flex-1 h-2.5 rounded-full overflow-hidden bg-line flex gap-px">
                {ORDER.map(
                  (s) =>
                    d[s] > 0 && (
                      <div key={s} className={`${STATUS_STYLE[s].bar} h-full transition-all`} style={{ width: `${(d[s] / rowTotal) * 100}%` }} />
                    ),
                )}
              </div>
              <span className="text-gray-200 text-sm font-medium w-11 text-right tabular-nums shrink-0">{rowTotal ? `${healthPct}%` : '—'}</span>
            </button>
          )
        })}
      </div>
      <div className="flex gap-4 text-xs text-gray-500 mt-auto">
        {ORDER.map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={`inline-block w-2 h-2 rounded-full ${STATUS_STYLE[s].dot}`} />
            {STATUS_STYLE[s].label}
          </span>
        ))}
      </div>
    </Card>
  )
}
