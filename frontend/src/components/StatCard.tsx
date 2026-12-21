import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Sparkline } from './Sparkline'
import type { Health } from '../lib/status'
import { STATUS_STYLE } from '../lib/status'

interface StatCardProps {
  icon: LucideIcon
  label: string
  value: string | number
  /** Small text right after the value ("Active", "Monitored"). */
  suffix?: string
  sub?: ReactNode
  /** Colored variant for healthy / warning / critical. */
  tone?: Health
  trend?: number[]
  /** When set, the card becomes a toggle button (e.g. to filter by status). */
  onClick?: () => void
  active?: boolean
  title?: string
}

const TONE: Record<Health, { card: string; active: string; icon: string; sub: string }> = {
  healthy: {
    card: 'bg-gradient-to-br from-green-500/20 via-green-500/[0.07] to-surface border-green-500/35 hover:border-green-400/60',
    active: 'ring-2 ring-green-400/60',
    icon: 'bg-green-500/15 text-green-400',
    sub: 'text-green-400',
  },
  warning: {
    card: 'bg-gradient-to-br from-yellow-500/20 via-yellow-500/[0.07] to-surface border-yellow-500/35 hover:border-yellow-400/60',
    active: 'ring-2 ring-yellow-400/60',
    icon: 'bg-yellow-500/15 text-yellow-400',
    sub: 'text-yellow-400',
  },
  critical: {
    card: 'bg-gradient-to-br from-red-500/20 via-red-500/[0.07] to-surface border-red-500/35 hover:border-red-400/60',
    active: 'ring-2 ring-red-400/60',
    icon: 'bg-red-500/15 text-red-400',
    sub: 'text-red-400',
  },
}

export function StatCard({ icon: Icon, label, value, suffix, sub, tone, trend, onClick, active, title }: StatCardProps) {
  const t = tone ? TONE[tone] : null

  const body = (
    <>
      <div className="flex items-start justify-between">
        <span className="text-gray-300 text-sm pt-1">{label}</span>
        <div className={`w-8 h-8 flex items-center justify-center rounded-lg ${t ? t.icon : 'bg-blue-500/10 text-blue-400'}`}>
          <Icon size={16} />
        </div>
      </div>
      <div className="flex items-end justify-between gap-2 mt-auto">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span className="text-white text-[28px] font-bold tabular-nums leading-none">{value}</span>
            {suffix && <span className="text-gray-200 text-base font-semibold">{suffix}</span>}
          </div>
          {sub && <div className={`text-xs mt-2 truncate ${t ? t.sub : 'text-gray-400'}`}>{sub}</div>}
        </div>
        {tone && trend && trend.length > 0 && (
          <Sparkline data={trend} color={STATUS_STYLE[tone].hex} width={72} height={30} className="shrink-0" title="Events per day, last 14 days" />
        )}
      </div>
    </>
  )

  const base = `border rounded-xl p-4 flex flex-col gap-4 min-h-[118px] text-left transition-all ${
    t ? t.card : 'bg-surface border-line'
  }`

  if (!onClick) return <div className={base} title={title}>{body}</div>

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={`${base} focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
        active && t ? t.active : ''
      } ${!t ? 'hover:border-line-strong' : ''}`}
    >
      {body}
    </button>
  )
}
