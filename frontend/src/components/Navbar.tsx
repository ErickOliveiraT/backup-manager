import { useEffect, useState, useCallback } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  CloudCheck, RefreshCw, LogOut, Menu, X, Bell, LayoutGrid, Monitor, ClipboardList, CalendarDays, Webhook,
  Settings as SettingsIcon, CheckCircle2,
} from 'lucide-react'
import { useLastUpdated } from '../context/LastUpdatedContext'
import { logout } from '../services/auth'
import { fetchDevices, fetchMe, fetchStatus } from '../services/api'
import { usePolling } from '../hooks/usePolling'
import { timeAgo } from '../lib/time'
import { SEVERITY } from '../lib/status'
import { Popover } from './Popover'
import { StatusDot } from './ui'
import type { StatusEntry, User } from '../types'

const LINKS = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/devices', label: 'Devices', icon: Monitor },
  { to: '/tasks', label: 'Tasks', icon: ClipboardList },
  { to: '/events', label: 'Events', icon: CalendarDays },
  { to: '/webhooks', label: 'Webhooks & API', icon: Webhook },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
    isActive
      ? 'bg-blue-500/15 text-white ring-1 ring-inset ring-blue-400/20'
      : 'text-gray-400 hover:bg-line/60 hover:text-white'
  }`

function initials(name?: string) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

export function Navbar() {
  const { lastUpdated, refresh } = useLastUpdated()
  const [, forceRender] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [status, setStatus] = useState<StatusEntry[]>([])
  const [me, setMe] = useState<User | null>(null)
  const [deviceNames, setDeviceNames] = useState<Map<string, string>>(new Map())
  const navigate = useNavigate()
  const location = useLocation()

  // Close the mobile menu whenever the route changes.
  const [prevPath, setPrevPath] = useState(location.pathname)
  if (prevPath !== location.pathname) {
    setPrevPath(location.pathname)
    setMenuOpen(false)
  }

  const loadStatus = useCallback(() => {
    Promise.all([fetchStatus(), fetchDevices()])
      .then(([s, d]) => {
        setStatus(s)
        setDeviceNames(new Map(d.map((x) => [x.id, x.name || x.id])))
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    fetchMe().then(setMe).catch(() => {})
    loadStatus()
    const id = setInterval(() => forceRender((n) => n + 1), 15_000)
    return () => clearInterval(id)
  }, [loadStatus])
  usePolling(loadStatus, 60_000)

  const handleLogout = () => {
    void logout()
    navigate('/login')
  }

  const handleRefresh = useCallback(() => {
    setSpinning(true)
    refresh()
    loadStatus()
    setTimeout(() => setSpinning(false), 700)
  }, [refresh, loadStatus])

  const alerts = status
    .filter((s) => s.status !== 'healthy')
    .sort((a, b) => SEVERITY[a.status] - SEVERITY[b.status] || b.last_event.timestamp.localeCompare(a.last_event.timestamp))
  const hasCritical = alerts.some((a) => a.status === 'critical')


  const squareBtn =
    'w-8 h-8 flex items-center justify-center rounded-lg border border-line text-gray-400 hover:text-white hover:bg-line/60 transition-colors'

  return (
    <nav className="bg-surface/85 backdrop-blur border-b border-line sticky top-0 z-40">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 min-w-0">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <CloudCheck size={24} className="text-blue-400" />
            <span className="text-white font-bold text-[17px] tracking-tight">Backup Manager</span>
          </Link>
          <div className="hidden lg:flex items-center gap-1">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
                <l.icon size={15} />
                {l.label}
              </NavLink>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-gray-400 text-xs">
          <span className="hidden md:inline mr-1 tabular-nums" title={lastUpdated?.toLocaleString()}>
            Last sync: {lastUpdated ? timeAgo(lastUpdated) : '—'}
          </span>
          <button onClick={handleRefresh} className={squareBtn} title="Sync now" aria-label="Sync now">
            <RefreshCw size={14} className={spinning ? 'animate-spin' : ''} />
          </button>

          {/* Alerts */}
          <Popover
            align="right"
            className="w-80"
            trigger={({ toggle }) => (
              <button onClick={toggle} className={`${squareBtn} relative`} title="Alerts" aria-label={`Alerts (${alerts.length})`}>
                <Bell size={14} />
                {alerts.length > 0 && (
                  <span className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ring-2 ring-surface ${hasCritical ? 'bg-red-500' : 'bg-yellow-400'}`} />
                )}
              </button>
            )}
          >
            {(close) => (
              <div>
                <div className="px-4 py-3 border-b border-line flex items-center justify-between">
                  <span className="text-white text-sm font-semibold">Alerts</span>
                  <span className="text-gray-500 text-xs">{alerts.length} open</span>
                </div>
                {alerts.length === 0 ? (
                  <div className="px-4 py-6 flex flex-col items-center gap-2 text-gray-400 text-xs">
                    <CheckCircle2 size={20} className="text-green-400" />
                    All backups are healthy
                  </div>
                ) : (
                  <div className="max-h-80 overflow-y-auto py-1">
                    {alerts.map((a) => (
                      <Link
                        key={`${a.device_id}:${a.task}`}
                        to={`/events?${new URLSearchParams({ device_id: a.device_id, task: a.task })}`}
                        onClick={close}
                        className="flex items-start gap-3 px-4 py-2.5 hover:bg-line/50"
                      >
                        <StatusDot status={a.status} className="mt-1.5" />
                        <div className="min-w-0 flex-1">
                          <div className="text-gray-100 text-xs font-medium truncate">{a.task}</div>
                          <div className="text-gray-500 text-xs truncate">{deviceNames.get(a.device_id) ?? a.device_id}</div>
                        </div>
                        <span className="text-gray-500 text-xs shrink-0">{timeAgo(a.last_success ?? a.last_event.timestamp)}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Popover>

          {/* User */}
          <Popover
            align="right"
            className="w-60"
            trigger={({ toggle }) => (
              <button
                onClick={toggle}
                className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-xs font-semibold flex items-center justify-center ring-2 ring-line hover:ring-line-strong transition"
                title={me?.name ?? 'Account'}
                aria-label="Account menu"
              >
                {initials(me?.name)}
              </button>
            )}
          >
            {(close) => (
              <div className="py-1">
                <div className="px-4 py-3 border-b border-line">
                  <div className="text-white text-sm font-medium truncate">{me?.name ?? '—'}</div>
                  <div className="text-gray-500 text-xs truncate">{me?.email}</div>
                </div>
                <Link to="/settings" onClick={close} className="flex items-center gap-2 px-4 py-2 text-sm text-gray-300 hover:bg-line/50">
                  <SettingsIcon size={14} /> Settings
                </Link>
                <button onClick={handleLogout} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-300 hover:bg-line/50 hover:text-red-300">
                  <LogOut size={14} /> Sign out
                </button>
              </div>
            )}
          </Popover>

          <button
            onClick={() => setMenuOpen((v) => !v)}
            className={`${squareBtn} lg:hidden`}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="lg:hidden border-t border-line px-4 py-3 flex flex-col gap-1 animate-fade-in">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
              <l.icon size={15} />
              {l.label}
            </NavLink>
          ))}
        </div>
      )}
    </nav>
  )
}
