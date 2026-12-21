import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

interface PopoverProps {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode
  children: (close: () => void) => ReactNode
  align?: 'left' | 'right'
  className?: string
}

/** Click-to-open floating panel; closes on outside click or Escape. */
export function Popover({ trigger, children, align = 'left', className = 'w-64' }: PopoverProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((v) => !v) })}
      {open && (
        <div
          className={`absolute z-50 mt-2 ${align === 'right' ? 'right-0' : 'left-0'} ${className}
            bg-surface border border-line rounded-xl shadow-2xl shadow-black/50 animate-pop-in overflow-hidden`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

interface MultiSelectProps<T extends string> {
  icon: LucideIcon
  label: string
  allLabel: string
  options: { value: T; label: string; dot?: string }[]
  selected: T[]
  onChange: (values: T[]) => void
}

/** Two-line filter button ("All Devices / Moto G86, Tab A8…") with a checkbox dropdown. Empty selection = all. */
export function MultiSelect<T extends string>({ icon: Icon, label, allLabel, options, selected, onChange }: MultiSelectProps<T>) {
  const isAll = selected.length === 0
  const labelOf = (v: T) => options.find((o) => o.value === v)?.label ?? v
  const summary = isAll ? options.map((o) => o.label).join(', ') || '—' : selected.map(labelOf).join(', ')
  const title = isAll ? allLabel : selected.length === 1 ? labelOf(selected[0]) : `${selected.length} ${label}`

  const toggle = (v: T) => onChange(selected.includes(v) ? selected.filter((s) => s !== v) : [...selected, v])

  return (
    <Popover
      className="w-64"
      trigger={({ open, toggle: t }) => (
        <button
          type="button"
          onClick={t}
          aria-expanded={open}
          className={`flex items-center gap-3 w-48 sm:w-56 text-left bg-surface border rounded-xl pl-3 pr-3 py-2 transition-colors
            focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
              open ? 'border-blue-500/60' : isAll ? 'border-line hover:border-line-strong' : 'border-blue-500/40 hover:border-blue-500/60'
            }`}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-white text-xs font-medium">
              <Icon size={13} className="text-gray-400 shrink-0" />
              <span className="truncate">{title}</span>
            </div>
            <div className="text-gray-500 text-xs truncate mt-0.5">{summary}</div>
          </div>
          <ChevronDown size={15} className={`text-gray-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      )}
    >
      {() => (
        <div className="py-1.5">
          <button
            type="button"
            onClick={() => onChange([])}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-gray-200 hover:bg-line/60"
          >
            <span className={`w-4 h-4 rounded border flex items-center justify-center ${isAll ? 'bg-blue-600 border-blue-600' : 'border-line-strong'}`}>
              {isAll && <Check size={11} className="text-white" />}
            </span>
            {allLabel}
          </button>
          <div className="my-1 border-t border-line" />
          <div className="max-h-64 overflow-y-auto">
            {options.map((o) => {
              const checked = selected.includes(o.value)
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => toggle(o.value)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-gray-300 hover:bg-line/60"
                >
                  <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${checked ? 'bg-blue-600 border-blue-600' : 'border-line-strong'}`}>
                    {checked && <Check size={11} className="text-white" />}
                  </span>
                  {o.dot && <span className={`w-2 h-2 rounded-full ${o.dot}`} />}
                  <span className="truncate">{o.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </Popover>
  )
}
