import { useEffect, useState, useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, XCircle, X, Trash2, Inbox } from 'lucide-react'
import { fetchEvents, fetchDevices, fetchStatus, deleteEvent } from '../services/api'
import type { EventFilters } from '../services/api'
import { useLastUpdated } from '../context/LastUpdatedContext'
import { TableSkeleton } from '../components/Skeleton'
import { Button, Card, ConfirmDialog, EmptyState, IconButton, Input, PageHeader, Pagination, Select, Table, Td, Th, Tr } from '../components/ui'
import { formatDateTime, timeAgo } from '../lib/time'
import type { BackupEvent, Device, StatusEntry } from '../types'

const LIMIT = 15
const FILTER_KEYS = ['status', 'device_id', 'task', 'date_from', 'date_to'] as const
type FilterKey = (typeof FILTER_KEYS)[number]

export function EventsPage() {
  const [events, setEvents] = useState<BackupEvent[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [status, setStatus] = useState<StatusEntry[]>([])
  const [pagination, setPagination] = useState({ total: 0, pages: 1 })
  const [deleting, setDeleting] = useState<BackupEvent | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [loading, setLoading] = useState(true)
  const { setRefresh, setLastUpdated } = useLastUpdated()

  // Filters are kept in the URL, so links from the dashboard/tasks open pre-filtered.
  const [params, setParams] = useSearchParams()
  const filters = useMemo(
    () => Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) ?? ''])) as Record<FilterKey, string>,
    [params],
  )
  const page = Math.max(1, Number(params.get('page')) || 1)

  const setFilter = (key: FilterKey, value: string) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        // A task belongs to a device: changing device clears the task filter.
        if (key === 'device_id') next.delete('task')
        next.delete('page')
        return next
      },
      { replace: true },
    )
  }

  const setPage = (p: number) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (p > 1) next.set('page', String(p))
      else next.delete('page')
      return next
    })

  const clearFilters = () => setParams({}, { replace: true })

  const load = useCallback(
    async (f: Record<FilterKey, string>, p: number) => {
      try {
        const apiFilters: EventFilters = {
          device_id: f.device_id || undefined,
          task: f.task || undefined,
          status: f.status || undefined,
          date_from: f.date_from || undefined,
          date_to: f.date_to || undefined,
          page: p,
          limit: LIMIT,
        }
        const [result, devs, st] = await Promise.all([fetchEvents(apiFilters), fetchDevices(), fetchStatus()])
        setEvents(result.data)
        setPagination({ total: result.total, pages: result.pages })
        setDevices(devs)
        setStatus(st)
        setLastUpdated(new Date())
      } finally {
        setLoading(false)
      }
    },
    [setLastUpdated],
  )

  useEffect(() => { void load(filters, page) }, [load, filters, page])
  useEffect(() => { setRefresh(() => load(filters, page)) }, [setRefresh, load, filters, page])

  const deviceName = useMemo(() => new Map(devices.map((d) => [d.id, d.name || d.id])), [devices])

  const taskOptions = useMemo(() => {
    const names = status.filter((s) => !filters.device_id || s.device_id === filters.device_id).map((s) => s.task)
    if (filters.task) names.push(filters.task)
    return [...new Set(names)].sort()
  }, [status, filters.device_id, filters.task])

  const handleDelete = async () => {
    if (!deleting) return
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await deleteEvent(deleting.id)
      setDeleting(null)
      await load(filters, page)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete')
    } finally {
      setDeleteBusy(false)
    }
  }

  const hasFilters = FILTER_KEYS.some((k) => filters[k])

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      <PageHeader title="Events" description="Every webhook received, newest first." />

      <div className="flex flex-wrap gap-2 items-center">
        <Select toolbar value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          <option value="success">Success</option>
          <option value="error">Error</option>
        </Select>
        <Select toolbar value={filters.device_id} onChange={(e) => setFilter('device_id', e.target.value)} aria-label="Device">
          <option value="">All devices</option>
          {devices.map((d) => (
            <option key={d.id} value={d.id}>{d.name || d.id}</option>
          ))}
        </Select>
        <Select toolbar value={filters.task} onChange={(e) => setFilter('task', e.target.value)} aria-label="Task">
          <option value="">All tasks</option>
          {taskOptions.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </Select>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={filters.date_from}
            onChange={(e) => setFilter('date_from', e.target.value)}
            toolbar
            aria-label="From date"
            title="From date"
          />
          <span className="text-gray-600 text-xs">to</span>
          <Input
            type="date"
            value={filters.date_to}
            onChange={(e) => setFilter('date_to', e.target.value)}
            toolbar
            aria-label="To date"
            title="To date"
          />
        </div>
        {hasFilters && (
          <Button variant="ghost" size="sm" icon={X} onClick={clearFilters}>Clear</Button>
        )}
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton cols={5} rows={8} />
        ) : events.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={hasFilters ? 'No events match these filters' : 'No events yet'}
            description={hasFilters ? undefined : 'Events appear here as soon as a device calls the webhook.'}
            action={hasFilters ? <Button variant="secondary" size="sm" onClick={clearFilters}>Clear filters</Button> : undefined}
          />
        ) : (
          <Table>
              <thead>
                <tr>
                  <Th>Status</Th>
                  <Th>Device</Th>
                  <Th>Task</Th>
                  <Th className="hidden md:table-cell">Source</Th>
                  <Th>When</Th>
                  <Th className="w-12"><span className="sr-only">Actions</span></Th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <Tr key={ev.id}>
                    <Td>
                      {ev.status === 'success' ? (
                        <span className="inline-flex items-center gap-1.5 text-green-400 text-xs font-medium">
                          <CheckCircle2 size={14} /> Success
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-red-400 text-xs font-medium">
                          <XCircle size={14} /> Error
                        </span>
                      )}
                    </Td>
                    <Td>
                      <button
                        type="button"
                        onClick={() => setFilter('device_id', ev.device_id)}
                        className="text-left hover:text-blue-300 transition-colors"
                        title="Filter by this device"
                      >
                        <div className="text-gray-100 text-sm">{deviceName.get(ev.device_id) ?? ev.device_id}</div>
                      </button>
                    </Td>
                    <Td>
                      <button
                        type="button"
                        onClick={() => setParams((prev) => {
                          const next = new URLSearchParams(prev)
                          next.set('device_id', ev.device_id)
                          next.set('task', ev.task)
                          next.delete('page')
                          return next
                        }, { replace: true })}
                        className="font-mono text-xs text-gray-300 hover:text-blue-300 transition-colors text-left"
                        title="Filter by this task"
                      >
                        {ev.task}
                      </button>
                    </Td>
                    <Td className="hidden md:table-cell text-gray-500 text-xs">{ev.source}</Td>
                    <Td className="text-xs tabular-nums whitespace-nowrap">
                      <div className="text-gray-300">{formatDateTime(ev.timestamp)}</div>
                      <div className="text-gray-600">{timeAgo(ev.timestamp)}</div>
                    </Td>
                    <Td>
                      <div className="flex justify-end">
                        <IconButton icon={Trash2} label="Delete event" tone="danger" onClick={() => { setDeleteError(''); setDeleting(ev) }} />
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
        )}
      </Card>

      {pagination.total > 0 && (
        <Pagination page={page} pages={pagination.pages} total={pagination.total} pageSize={LIMIT} noun="events" onPage={setPage} />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete event"
          message={
            <>
              Delete the <span className="text-white">{deleting.status}</span> event of{' '}
              <span className="font-mono text-white">{deleting.task}</span> from{' '}
              <span className="text-white">{deviceName.get(deleting.device_id) ?? deleting.device_id}</span> ({formatDateTime(deleting.timestamp)})?
              Task status may change as a result.
            </>
          }
          busy={deleteBusy}
          error={deleteError}
          onConfirm={() => void handleDelete()}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  )
}
