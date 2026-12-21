import { useEffect, useState, useCallback, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Monitor, ListChecks, CheckCircle2, AlertTriangle, CircleX, Clock, LayoutGrid, List, Plus, SearchX, AlertCircle,
  Search, Funnel, X,
} from 'lucide-react'
import { fetchStatus, fetchDevices, fetchEvents } from '../services/api'
import { useLastUpdated } from '../context/LastUpdatedContext'
import { usePolling } from '../hooks/usePolling'
import { StatusCard, StatusRow, StatusListHeader } from '../components/StatusCard'
import { StatCard } from '../components/StatCard'
import { DonutChart } from '../components/DonutChart'
import { BarChart } from '../components/BarChart'
import { RecentEventsList } from '../components/RecentEventsList'
import { StatusCardSkeleton, StatCardSkeleton } from '../components/Skeleton'
import { TaskFormModal } from '../components/TaskFormModal'
import { MultiSelect } from '../components/Popover'
import { Button, Card, EmptyState, Pagination } from '../components/ui'
import { SEVERITY, STATUS_STYLE, sumHistory } from '../lib/status'
import type { Health } from '../lib/status'
import { timeAgo, formatDateTime } from '../lib/time'
import type { StatusEntry, Device, BackupEvent } from '../types'

type ViewMode = 'grid' | 'list'

const PAGE_SIZE = 12
const VIEW_KEY = 'bm.dashboard.view'
const HEALTH_VALUES: Health[] = ['healthy', 'warning', 'critical']
const OFFLINE_AFTER_MS = 72 * 60 * 60 * 1000

const splitParam = (v: string | null) => (v ? v.split(',').filter(Boolean) : [])

export function Dashboard() {
  const [statusList, setStatusList] = useState<StatusEntry[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [events, setEvents] = useState<BackupEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAddTask, setShowAddTask] = useState(false)
  // Reference time for "offline" calculations, refreshed on every load (keeps render pure).
  const [now, setNow] = useState(0)
  const { setLastUpdated, setRefresh } = useLastUpdated()

  // Filters live in the URL so they survive reloads and can be shared/bookmarked.
  const [params, setParams] = useSearchParams()
  const filterDevices = splitParam(params.get('device'))
  const filterStatuses = splitParam(params.get('status')).filter((s): s is Health => HEALTH_VALUES.includes(s as Health))
  const query = params.get('q') ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const [viewMode, setViewModeState] = useState<ViewMode>(() => (localStorage.getItem(VIEW_KEY) as ViewMode | null) ?? 'grid')

  const setViewMode = (v: ViewMode) => {
    setViewModeState(v)
    localStorage.setItem(VIEW_KEY, v)
  }

  const updateParams = useCallback(
    (patch: Record<string, string | null>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(patch)) {
            if (v) next.set(k, v)
            else next.delete(k)
          }
          if (!('page' in patch)) next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const setFilterDevices = (v: string[]) => updateParams({ device: v.join(',') || null })
  const setFilterStatuses = (v: Health[]) => updateParams({ status: v.join(',') || null })
  const toggleStatus = (s: Health) =>
    setFilterStatuses(filterStatuses.length === 1 && filterStatuses[0] === s ? [] : [s])
  const toggleDevice = (id: string) =>
    setFilterDevices(filterDevices.length === 1 && filterDevices[0] === id ? [] : [id])
  const setPage = (p: number) => updateParams({ page: p > 1 ? String(p) : null })
  const clearFilters = () => updateParams({ device: null, status: null, q: null })

  const deviceParam = params.get('device') ?? ''
  const singleDevice = deviceParam && !deviceParam.includes(',') ? deviceParam : ''

  const refreshAll = useCallback(async () => {
    try {
      const [statusData, devicesData, eventsData] = await Promise.all([
        fetchStatus(),
        fetchDevices(),
        fetchEvents({ limit: singleDevice ? 10 : 40, device_id: singleDevice || undefined }),
      ])
      setStatusList(statusData)
      setDevices(devicesData)
      setEvents(eventsData.data ?? [])
      setNow(Date.now())
      setLastUpdated(new Date())
      setError('')
    } catch (err) {
      console.error('Failed to fetch status', err)
      setError(err instanceof Error ? err.message : 'Failed to load data')
    }
  }, [setLastUpdated, singleDevice])

  useEffect(() => {
    const init = async () => {
      try {
        await refreshAll()
      } finally {
        setLoading(false)
      }
    }
    void init()
  }, [refreshAll])

  useEffect(() => {
    setRefresh(refreshAll)
  }, [setRefresh, refreshAll])

  usePolling(refreshAll, 60_000)

  const deviceNameMap = useMemo(() => Object.fromEntries(devices.map((d) => [d.id, d.name || d.id])), [devices])
  const nameOf = (id: string) => deviceNameMap[id] ?? id

  // Stats follow the device filter (but not the status filter, so the counts stay meaningful).
  const scoped = filterDevices.length ? statusList.filter((e) => filterDevices.includes(e.device_id)) : statusList
  const scopedDevices = filterDevices.length ? devices.filter((d) => filterDevices.includes(d.id)) : devices

  const byStatus = (s: Health) => scoped.filter((e) => e.status === s)
  const healthy = byStatus('healthy')
  const warnings = byStatus('warning')
  const criticals = byStatus('critical')
  const total = scoped.length
  const pct = (n: number) => (total ? `${Math.round((n / total) * 100)}%` : '—')

  // Device health: offline = no event in 72h; healthy = online and every task healthy.
  const lastEventOf = (id: string) =>
    statusList.filter((e) => e.device_id === id).reduce<string | null>((a, e) => (!a || e.last_event.timestamp > a ? e.last_event.timestamp : a), null)
  const online = scopedDevices.filter((d) => {
    const last = lastEventOf(d.id)
    return last && now - new Date(last).getTime() < OFFLINE_AFTER_MS
  })
  const healthyDevices = online.filter((d) => statusList.filter((e) => e.device_id === d.id).every((e) => e.status === 'healthy'))
  const offline = scopedDevices.length - online.length

  const scheduled = scoped.filter((e) => e.task_config?.cron).length

  const latest = scoped.reduce<StatusEntry | null>((acc, e) => (!acc || e.last_event.timestamp > acc.last_event.timestamp ? e : acc), null)

  const perDeviceData = devices.map((d) => {
    const entries = statusList.filter((e) => e.device_id === d.id)
    return {
      id: d.id,
      name: d.name || d.id,
      healthy: entries.filter((e) => e.status === 'healthy').length,
      warning: entries.filter((e) => e.status === 'warning').length,
      critical: entries.filter((e) => e.status === 'critical').length,
    }
  })

  const q = query.trim().toLowerCase()
  const filtered = scoped
    .filter((e) => !filterStatuses.length || filterStatuses.includes(e.status))
    .filter((e) => !q || e.task.toLowerCase().includes(q) || nameOf(e.device_id).toLowerCase().includes(q) || e.device_id.toLowerCase().includes(q))
    .sort(
      (a, b) =>
        SEVERITY[a.status] - SEVERITY[b.status] ||
        nameOf(a.device_id).localeCompare(nameOf(b.device_id)) ||
        a.task.localeCompare(b.task),
    )

  const cardPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, cardPages)
  const pageSlice = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const isLastPage = safePage === cardPages
  const hasFilters = !!(filterDevices.length || filterStatuses.length || q)
  const recentEvents = filterDevices.length ? events.filter((e) => filterDevices.includes(e.device_id)) : events

  const segBtn = (active: boolean) =>
    `flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition-colors ${
      active ? 'bg-line text-white shadow-sm' : 'text-gray-400 hover:text-white'
    }`

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        <MultiSelect
          icon={Monitor}
          label="devices"
          allLabel="All Devices"
          options={devices.map((d) => ({ value: d.id, label: d.name || d.id }))}
          selected={filterDevices}
          onChange={setFilterDevices}
        />
        <MultiSelect
          icon={Funnel}
          label="statuses"
          allLabel="All Statuses"
          options={HEALTH_VALUES.map((s) => ({ value: s, label: STATUS_STYLE[s].label, dot: STATUS_STYLE[s].dot }))}
          selected={filterStatuses}
          onChange={setFilterStatuses}
        />
        {hasFilters && (
          <Button variant="ghost" size="sm" icon={X} onClick={clearFilters}>Clear</Button>
        )}

        <div className="flex items-center gap-3 flex-wrap ml-auto">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => updateParams({ q: e.target.value || null })}
              placeholder="Search tasks or devices..."
              className="w-64 bg-surface border border-line rounded-lg pl-9 pr-3 py-2 text-sm text-gray-200 placeholder:text-gray-500
                hover:border-line-strong focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 transition-colors"
            />
          </div>
          <Button icon={Plus} onClick={() => setShowAddTask(true)}>Add New Task</Button>
          <div className="flex items-center gap-2">
            <span className="text-gray-500 text-sm">View:</span>
            <div className="flex p-0.5 bg-surface border border-line rounded-lg">
              <button type="button" className={segBtn(viewMode === 'grid')} onClick={() => setViewMode('grid')} aria-pressed={viewMode === 'grid'}>
                <LayoutGrid size={14} /> Grid
              </button>
              <button type="button" className={segBtn(viewMode === 'list')} onClick={() => setViewMode('list')} aria-pressed={viewMode === 'list'}>
                <List size={14} /> List
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3">
          <AlertCircle size={16} className="shrink-0" />
          <span className="flex-1">Could not refresh data: {error}</span>
          <Button variant="ghost" size="sm" onClick={() => void refreshAll()}>Retry</Button>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <StatCard
              icon={Monitor}
              label="Devices"
              value={online.length}
              suffix="Active"
              sub={
                <span className="flex items-center gap-3">
                  <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-green-500" />{healthyDevices.length} Healthy</span>
                  <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-red-500" />{offline} Offline</span>
                </span>
              }
              title="Offline = no event in the last 72h"
            />
            <StatCard
              icon={ListChecks}
              label="Tasks"
              value={total}
              suffix="Monitored"
              sub={`${scheduled} cron · ${total - scheduled} webhook only`}
            />
            <StatCard
              icon={CheckCircle2} label="Healthy" value={healthy.length} sub={pct(healthy.length)} tone="healthy" trend={sumHistory(healthy)}
              onClick={() => toggleStatus('healthy')} active={filterStatuses.length === 1 && filterStatuses[0] === 'healthy'} title="Show only healthy tasks"
            />
            <StatCard
              icon={AlertTriangle} label="Warning" value={warnings.length} sub={pct(warnings.length)} tone="warning" trend={sumHistory(warnings)}
              onClick={() => toggleStatus('warning')} active={filterStatuses.length === 1 && filterStatuses[0] === 'warning'} title="Show only tasks in warning"
            />
            <StatCard
              icon={CircleX} label="Critical" value={criticals.length} sub={pct(criticals.length)} tone="critical" trend={sumHistory(criticals)}
              onClick={() => toggleStatus('critical')} active={filterStatuses.length === 1 && filterStatuses[0] === 'critical'} title="Show only critical tasks"
            />
            <StatCard
              icon={Clock}
              label="Last Backup"
              value={latest ? timeAgo(latest.last_event.timestamp) : '—'}
              sub={latest ? `${nameOf(latest.device_id)} - ${latest.task}` : 'No events yet'}
              title={latest ? formatDateTime(latest.last_event.timestamp) : undefined}
            />
          </>
        )}
      </div>

      {/* Cards grid / list */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <StatusCardSkeleton key={i} />)}
        </div>
      ) : filtered.length === 0 && (hasFilters || statusList.length > 0) ? (
        <Card>
          <EmptyState
            icon={SearchX}
            title="No tasks match these filters"
            description="Try another device, status or search term."
            action={<Button variant="secondary" size="sm" onClick={clearFilters}>Clear filters</Button>}
          />
        </Card>
      ) : statusList.length === 0 ? (
        <Card>
          <EmptyState
            icon={ListChecks}
            title="Nothing monitored yet"
            description="Tasks show up here as soon as the first webhook arrives, or you can register one manually."
            action={<Button icon={Plus} size="sm" onClick={() => setShowAddTask(true)}>Add New Task</Button>}
          />
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {pageSlice.map((entry) => (
              <StatusCard key={`${entry.device_id}:${entry.task}`} entry={entry} deviceName={deviceNameMap[entry.device_id]} />
            ))}
            {isLastPage && (
              <div
                className="border border-dashed border-line-strong rounded-xl p-5 flex flex-col items-center justify-center gap-1.5
                  text-gray-300 hover:border-blue-500/60 hover:bg-blue-500/5 transition-colors min-h-[160px]"
              >
                <button type="button" onClick={() => setShowAddTask(true)} className="flex items-center gap-2 text-[15px] font-semibold text-white hover:text-blue-300">
                  <Plus size={16} /> Add Backup Task
                </button>
                <Link to="/webhooks" className="text-xs text-gray-400 hover:text-blue-300">
                  + Configure Webhook / Device
                </Link>
              </div>
            )}
          </div>
          <Pagination page={safePage} pages={cardPages} total={filtered.length} pageSize={PAGE_SIZE} noun="tasks" onPage={setPage} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <Card className="overflow-hidden">
            <StatusListHeader />
            {pageSlice.map((entry) => (
              <StatusRow key={`${entry.device_id}:${entry.task}`} entry={entry} deviceName={deviceNameMap[entry.device_id]} />
            ))}
          </Card>
          <Pagination page={safePage} pages={cardPages} total={filtered.length} pageSize={PAGE_SIZE} noun="tasks" onPage={setPage} />
        </div>
      )}

      {/* Bottom section */}
      {!loading && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <DonutChart
            healthy={healthy.length}
            warning={warnings.length}
            critical={criticals.length}
            onSelect={toggleStatus}
            active={filterStatuses.length === 1 ? filterStatuses[0] : ''}
          />
          <BarChart data={perDeviceData} onSelect={toggleDevice} active={singleDevice} />
          <RecentEventsList events={recentEvents} devices={devices} />
        </div>
      )}

      {showAddTask && (
        <TaskFormModal
          devices={devices}
          defaultDeviceId={singleDevice}
          onClose={() => setShowAddTask(false)}
          onSuccess={() => void refreshAll()}
        />
      )}
    </div>
  )
}
