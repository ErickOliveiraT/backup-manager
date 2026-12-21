import { Card } from './ui'
import { STATUS_STYLE } from '../lib/status'
import type { Health } from '../lib/status'

interface DonutChartProps {
  healthy: number
  warning: number
  critical: number
  onSelect?: (status: Health) => void
  active?: Health | ''
}

const R = 60
const CX = 80
const CY = 80
const C = 2 * Math.PI * R
const ORDER: Health[] = ['healthy', 'warning', 'critical']

export function DonutChart({ healthy, warning, critical, onSelect, active }: DonutChartProps) {
  const counts: Record<Health, number> = { healthy, warning, critical }
  const total = healthy + warning + critical
  const pct = (v: number) => (total ? Math.round((v / total) * 100) : 0)

  const segments = ORDER.reduce<{ status: Health; len: number; offset: number }[]>((acc, s) => {
    const prev = acc[acc.length - 1]
    const offset = prev ? prev.offset + prev.len : 0
    return [...acc, { status: s, len: total ? (counts[s] / total) * C : 0, offset }]
  }, [])

  return (
    <Card className="p-5 flex flex-col gap-4">
      <h3 className="text-white text-[15px] font-semibold">Status Distribution</h3>
      <div className="flex items-center gap-6 flex-1">
        <svg viewBox="0 0 160 160" className="w-44 h-44 shrink-0 overflow-visible" role="img" aria-label={`${total} tasks`}>
          <defs>
            <filter id="donut-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <circle cx={CX} cy={CY} r={R} fill="none" stroke="var(--color-line)" strokeWidth={22} />
          <g filter="url(#donut-glow)">
          {segments.map(
            (seg) =>
              seg.len > 0 && (
                <circle
                  key={seg.status}
                  cx={CX}
                  cy={CY}
                  r={R}
                  fill="none"
                  stroke={STATUS_STYLE[seg.status].hex}
                  strokeWidth={active === seg.status ? 26 : 22}
                  strokeDasharray={`0 ${seg.offset} ${seg.len} ${C}`}
                  transform={`rotate(-90 ${CX} ${CY})`}
                  className="transition-all"
                  opacity={active && active !== seg.status ? 0.35 : 1}
                />
              ),
          )}
          </g>
          <text x={CX} y={CY - 2} textAnchor="middle" fill="white" fontSize={26} fontWeight="bold">{total}</text>
          <text x={CX} y={CY + 17} textAnchor="middle" fill="#9ca3af" fontSize={11}>Total Tasks</text>
        </svg>
        <div className="flex flex-col gap-1 text-sm flex-1 min-w-0 max-w-56">
          {ORDER.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSelect?.(s)}
              disabled={!onSelect}
              className={`flex items-center gap-2 px-2 py-1.5 -mx-2 rounded-md transition-colors text-left ${
                active === s ? 'bg-line/70' : onSelect ? 'hover:bg-line/40' : ''
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${STATUS_STYLE[s].dot}`} />
              <span className="text-gray-400">{STATUS_STYLE[s].label}</span>
              <span className="ml-auto text-white font-medium tabular-nums">{counts[s]}</span>
              <span className="text-gray-600 w-11 text-right tabular-nums">({pct(counts[s])}%)</span>
            </button>
          ))}
        </div>
      </div>
    </Card>
  )
}
