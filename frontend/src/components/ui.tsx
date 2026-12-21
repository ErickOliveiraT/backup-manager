import { useEffect, useId } from 'react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, X, AlertTriangle } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { STATUS_STYLE } from '../lib/status'
import type { Health } from '../lib/status'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/* ───────────── Buttons ───────────── */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'warning'

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm shadow-blue-900/30',
  secondary: 'bg-surface-2 hover:bg-line text-gray-200 border border-line',
  ghost: 'text-gray-400 hover:text-white hover:bg-line/70',
  danger: 'bg-red-600 hover:bg-red-500 text-white',
  warning: 'bg-yellow-600 hover:bg-yellow-500 text-white',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'sm' | 'md'
  icon?: LucideIcon
}

export function Button({ variant = 'primary', size = 'md', icon: Icon, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 font-medium rounded-lg transition-colors',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        size === 'sm' ? 'text-xs px-2.5 py-1.5' : 'text-sm px-3.5 py-2',
        BUTTON_VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon size={size === 'sm' ? 13 : 15} />}
      {children}
    </button>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon
  label: string
  tone?: 'default' | 'danger' | 'active'
  size?: number
}

export function IconButton({ icon: Icon, label, tone = 'default', size = 15, className, ...rest }: IconButtonProps) {
  const toneCls = {
    default: 'text-gray-400 hover:text-white hover:bg-line/70',
    danger: 'text-gray-400 hover:text-red-400 hover:bg-red-500/10',
    active: 'bg-blue-600 text-white',
  }[tone]
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cx(
        'p-2 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 disabled:opacity-40',
        toneCls,
        className,
      )}
      {...rest}
    >
      <Icon size={size} />
    </button>
  )
}

/* ───────────── Form controls ───────────── */

const FIELD_BASE =
  'border border-line text-gray-200 text-sm rounded-lg px-3 transition-colors ' +
  'placeholder:text-gray-600 hover:border-line-strong ' +
  'focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 ' +
  'disabled:opacity-50'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Compact toolbar style (surface background, auto width) instead of form style */
  toolbar?: boolean
}

export function Input({ className, toolbar, ...rest }: InputProps) {
  return <input className={cx(FIELD_BASE, toolbar ? 'bg-surface py-1.5' : 'bg-field py-2 w-full', className)} {...rest} />
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** Compact toolbar style (surface background) instead of form style */
  toolbar?: boolean
}

export function Select({ className, toolbar, children, ...rest }: SelectProps) {
  return (
    <div className={cx('relative', toolbar ? 'inline-block' : 'w-full', className)}>
      <select
        className={cx(FIELD_BASE, 'appearance-none pr-9 w-full', toolbar ? 'bg-surface py-1.5' : 'bg-field py-2')}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-500" />
    </div>
  )
}

interface FieldProps {
  label: string
  hint?: ReactNode
  optional?: boolean
  error?: string
  children: (id: string) => ReactNode
}

export function Field({ label, hint, optional, error, children }: FieldProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-gray-300 text-xs font-medium">
        {label}
        {optional && <span className="text-gray-600 font-normal"> · optional</span>}
      </label>
      {children(id)}
      {error ? (
        <span className="text-red-400 text-xs">{error}</span>
      ) : hint ? (
        <span className="text-gray-500 text-xs">{hint}</span>
      ) : null}
    </div>
  )
}

/* ───────────── Surfaces ───────────── */

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx('bg-surface border border-line rounded-xl', className)} {...rest}>
      {children}
    </div>
  )
}

export function CardHeader({ title, icon: Icon, action }: { title: string; icon?: LucideIcon; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-line">
      <div className="flex items-center gap-2">
        {Icon && <Icon size={15} className="text-blue-400" />}
        <h3 className="text-white text-sm font-semibold">{title}</h3>
      </div>
      {action}
    </div>
  )
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 flex-wrap">
      <div>
        <h1 className="text-white text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-gray-500 text-sm mt-1">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-2 py-14 px-6">
      <div className="p-3 rounded-xl bg-line/50 text-gray-400 mb-1">
        <Icon size={22} />
      </div>
      <p className="text-gray-200 text-sm font-medium">{title}</p>
      {description && <p className="text-gray-500 text-xs max-w-sm">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

/* ───────────── Badges ───────────── */

export function StatusBadge({ status }: { status: Health }) {
  const s = STATUS_STYLE[status]
  return (
    <span className={cx('inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full ring-1 ring-inset shrink-0', s.badge)}>
      <span className={cx('w-1.5 h-1.5 rounded-full', s.dot)} />
      {s.label}
    </span>
  )
}

export function StatusDot({ status, className }: { status: Health; className?: string }) {
  return <span className={cx('inline-block w-2 h-2 rounded-full shrink-0', STATUS_STYLE[status].dot, className)} />
}

export function Chip({ children, onRemove }: { children: ReactNode; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs bg-blue-500/10 text-blue-300 ring-1 ring-inset ring-blue-500/20 rounded-full pl-2.5 pr-1 py-0.5">
      {children}
      {onRemove && (
        <button type="button" onClick={onRemove} className="p-0.5 rounded-full hover:bg-blue-500/20" aria-label="Remove filter">
          <X size={11} />
        </button>
      )}
    </span>
  )
}

/* ───────────── Table ───────────── */

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left text-gray-300">{children}</table>
    </div>
  )
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th className={cx('px-5 py-3 text-[11px] font-medium uppercase tracking-wider text-gray-500 border-b border-line whitespace-nowrap', className)}>
      {children}
    </th>
  )
}

export function Tr({ children, className, ...rest }: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr className={cx('border-b border-line/60 last:border-0 hover:bg-surface-2/60 transition-colors', className)} {...rest}>
      {children}
    </tr>
  )
}

export function Td({ children, className, ...rest }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={cx('px-5 py-3 align-middle', className)} {...rest}>
      {children}
    </td>
  )
}

/* ───────────── Pagination ───────────── */

interface PaginationProps {
  page: number
  pages: number
  total: number
  pageSize: number
  noun: string
  onPage: (p: number) => void
}

export function Pagination({ page, pages, total, pageSize, noun, onPage }: PaginationProps) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  const nums: (number | '…')[] = []
  if (pages <= 7) {
    for (let i = 1; i <= pages; i++) nums.push(i)
  } else {
    nums.push(1)
    if (page > 3) nums.push('…')
    for (let i = Math.max(2, page - 1); i <= Math.min(pages - 1, page + 1); i++) nums.push(i)
    if (page < pages - 2) nums.push('…')
    nums.push(pages)
  }

  const navBtn = 'p-1.5 rounded-md text-gray-400 hover:text-white hover:bg-line disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors'

  return (
    <div className="flex items-center justify-between flex-wrap gap-3">
      <span className="text-gray-500 text-xs tabular-nums">
        {total === 0 ? `0 ${noun}` : `${from}–${to} of ${total} ${noun}`}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <button onClick={() => onPage(page - 1)} disabled={page <= 1} className={navBtn} aria-label="Previous page">
            <ChevronLeft size={14} />
          </button>
          {nums.map((p, i) =>
            p === '…' ? (
              <span key={`e${i}`} className="px-1 text-gray-600 text-xs">…</span>
            ) : (
              <button
                key={p}
                onClick={() => onPage(p)}
                aria-current={p === page ? 'page' : undefined}
                className={cx(
                  'min-w-7 h-7 px-1 text-xs rounded-md tabular-nums transition-colors',
                  p === page ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white hover:bg-line',
                )}
              >
                {p}
              </button>
            ),
          )}
          <button onClick={() => onPage(page + 1)} disabled={page >= pages} className={navBtn} aria-label="Next page">
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  )
}

/* ───────────── Modal ───────────── */

interface ModalProps {
  title: string
  subtitle?: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  width?: 'sm' | 'md' | 'lg'
}

export function Modal({ title, subtitle, onClose, children, footer, width = 'md' }: ModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [onClose])

  const widthCls = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg' }[width]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx('bg-surface border border-line rounded-2xl w-full shadow-2xl shadow-black/50 animate-pop-in flex flex-col max-h-[90vh]', widthCls)}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4">
          <div className="min-w-0">
            <h2 className="text-white font-semibold text-base">{title}</h2>
            {subtitle && <div className="text-gray-500 text-xs mt-1 truncate">{subtitle}</div>}
          </div>
          <IconButton icon={X} label="Close" onClick={onClose} className="-mr-2 -mt-1" />
        </div>
        <div className="px-6 pb-6 overflow-y-auto">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-6 py-4 border-t border-line">{footer}</div>}
      </div>
    </div>
  )
}

interface ConfirmDialogProps {
  title: string
  message: ReactNode
  confirmLabel?: string
  tone?: 'danger' | 'warning'
  busy?: boolean
  error?: string
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({ title, message, confirmLabel = 'Delete', tone = 'danger', busy, error, onConfirm, onClose }: ConfirmDialogProps) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      width="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={tone} onClick={onConfirm} disabled={busy} autoFocus>
            {busy ? 'Working…' : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-3">
        <div className={cx('p-2 rounded-lg h-fit', tone === 'danger' ? 'bg-red-500/10 text-red-400' : 'bg-yellow-500/10 text-yellow-400')}>
          <AlertTriangle size={18} />
        </div>
        <div className="text-gray-300 text-sm leading-relaxed">{message}</div>
      </div>
      {error && <p className="text-red-400 text-xs mt-3">{error}</p>}
    </Modal>
  )
}

/* ───────────── Toggle ───────────── */

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60',
        checked ? 'bg-blue-600' : 'bg-line-strong',
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform',
          checked && 'translate-x-4',
        )}
      />
    </button>
  )
}
