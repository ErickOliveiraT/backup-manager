import { useEffect, useState, useCallback, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Pencil, Trash2, Code2, History, ListChecks } from 'lucide-react'
import { fetchTasks, fetchDevices, fetchStatus, deleteTask } from '../services/api'
import { useLastUpdated } from '../context/LastUpdatedContext'
import { TableSkeleton } from '../components/Skeleton'
import { WebhookModal } from '../components/WebhookModal'
import { TaskFormModal } from '../components/TaskFormModal'
import {
  Button, Card, ConfirmDialog, EmptyState, IconButton, PageHeader, Pagination, Select, StatusBadge, Table, Td, Th, Tr,
} from '../components/ui'
import { statusKey, DEFAULT_CRITICAL_HOURS, DEFAULT_WARNING_HOURS } from '../lib/status'
import { timeAgo, timeUntil, formatDateTime } from '../lib/time'
import type { Task, Device, PaginatedTasks, StatusEntry } from '../types'

const LIMIT = 10

function Hours({ value, fallback }: { value?: number; fallback: number }) {
  return value !== undefined ? (
    <span className="text-gray-200">{value}h</span>
  ) : (
    <span className="text-gray-600" title="Default">{fallback}h</span>
  )
}

export function TasksPage() {
  const [paginated, setPaginated] = useState<PaginatedTasks>({ data: [], total: 0, page: 1, pages: 1 })
  const [devices, setDevices] = useState<Device[]>([])
  const [status, setStatus] = useState<StatusEntry[]>([])
  const [params, setParams] = useSearchParams()
  const deviceFilter = params.get('device') ?? ''
  const [page, setPage] = useState(1)
  const [webhookTask, setWebhookTask] = useState<Task | null>(null)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [deleting, setDeleting] = useState<Task | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [loading, setLoading] = useState(true)
  const { setRefresh, setLastUpdated } = useLastUpdated()

  const load = useCallback(async (df: string, p: number) => {
    try {
      const [t, d, s] = await Promise.all([
        fetchTasks({ device_id: df || undefined, page: p, limit: LIMIT }),
        fetchDevices(),
        fetchStatus(),
      ])
      setPaginated(t)
      setDevices(d)
      setStatus(s)
      setLastUpdated(new Date())
    } finally {
      setLoading(false)
    }
  }, [setLastUpdated])

  useEffect(() => { void load(deviceFilter, page) }, [load, deviceFilter, page])
  useEffect(() => { setRefresh(() => load(deviceFilter, page)) }, [setRefresh, load, deviceFilter, page])

  const statusMap = useMemo(() => new Map(status.map((s) => [statusKey(s.device_id, s.task), s])), [status])
  const deviceName = useMemo(() => new Map(devices.map((d) => [d.id, d.name || d.id])), [devices])

  const handleDeviceFilterChange = (value: string) => {
    setPage(1)
    setParams(value ? { device: value } : {}, { replace: true })
  }

  const handleDelete = async () => {
    if (!deleting) return
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await deleteTask(deleting.id)
      setDeleting(null)
      await load(deviceFilter, page)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete')
    } finally {
      setDeleteBusy(false)
    }
  }

  const tasks = paginated.data
  const reload = () => void load(deviceFilter, page)

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      <PageHeader
        title="Tasks"
        description="Backup jobs being monitored, with their schedule and alert thresholds."
        actions={
          <>
            {devices.length > 0 && (
              <Select toolbar value={deviceFilter} onChange={(e) => handleDeviceFilterChange(e.target.value)} aria-label="Filter by device">
                <option value="">All devices</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>{d.name || d.id}</option>
                ))}
              </Select>
            )}
            <Button icon={Plus} onClick={() => setShowAddModal(true)}>Add task</Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton cols={6} />
        ) : tasks.length === 0 ? (
          <EmptyState
            icon={ListChecks}
            title={deviceFilter ? 'No tasks for this device' : 'No tasks yet'}
            description={deviceFilter ? undefined : 'Tasks are created automatically when a webhook arrives, or you can add one manually.'}
            action={<Button icon={Plus} size="sm" onClick={() => setShowAddModal(true)}>Add task</Button>}
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Task</Th>
                <Th>Status</Th>
                <Th>Schedule</Th>
                <Th className="hidden md:table-cell">Warn / Crit</Th>
                <Th className="hidden sm:table-cell">Last event</Th>
                <Th className="w-40"><span className="sr-only">Actions</span></Th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => {
                const st = statusMap.get(statusKey(t.device_id, t.task))
                return (
                  <Tr key={t.id}>
                    <Td>
                      <div className="text-gray-100 font-mono text-xs">{t.task}</div>
                      <div className="text-gray-500 text-xs mt-0.5">{deviceName.get(t.device_id) ?? t.device_id}</div>
                    </Td>
                    <Td>{st ? <StatusBadge status={st.status} /> : <span className="text-gray-600 text-xs">No events</span>}</Td>
                    <Td>
                      {t.cron ? (
                        <>
                          <div className="font-mono text-xs text-gray-300">{t.cron}</div>
                          {st?.next_expected && <div className="text-gray-500 text-xs mt-0.5">next {timeUntil(st.next_expected)}</div>}
                        </>
                      ) : (
                        <span className="text-gray-600 text-xs">Not scheduled</span>
                      )}
                    </Td>
                    <Td className="hidden md:table-cell text-xs tabular-nums">
                      <Hours value={t.warning_hours} fallback={DEFAULT_WARNING_HOURS} />
                      <span className="text-gray-600"> / </span>
                      <Hours value={t.critical_hours} fallback={DEFAULT_CRITICAL_HOURS} />
                    </Td>
                    <Td className="hidden sm:table-cell text-xs tabular-nums whitespace-nowrap">
                      {st ? (
                        <span title={formatDateTime(st.last_event.timestamp)} className={st.last_event.status === 'error' ? 'text-red-400' : 'text-gray-400'}>
                          {st.last_event.status === 'error' && 'failed · '}
                          {timeAgo(st.last_event.timestamp)}
                        </span>
                      ) : (
                        <span className="text-gray-600">—</span>
                      )}
                    </Td>
                    <Td>
                      <div className="flex justify-end gap-0.5">
                        <Link
                          to={`/events?${new URLSearchParams({ device_id: t.device_id, task: t.task })}`}
                          title="Event history"
                          aria-label="Event history"
                          className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-line/70 transition-colors"
                        >
                          <History size={15} />
                        </Link>
                        <IconButton icon={Code2} label="Webhook payload" onClick={() => setWebhookTask(t)} />
                        <IconButton icon={Pencil} label="Edit" onClick={() => setEditingTask(t)} />
                        <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => { setDeleteError(''); setDeleting(t) }} />
                      </div>
                    </Td>
                  </Tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Card>

      {!loading && paginated.total > 0 && (
        <Pagination page={paginated.page} pages={paginated.pages} total={paginated.total} pageSize={LIMIT} noun="tasks" onPage={setPage} />
      )}

      {webhookTask && <WebhookModal task={webhookTask} onClose={() => setWebhookTask(null)} />}
      {showAddModal && (
        <TaskFormModal devices={devices} defaultDeviceId={deviceFilter} onClose={() => setShowAddModal(false)} onSuccess={reload} />
      )}
      {editingTask && (
        <TaskFormModal devices={devices} task={editingTask} onClose={() => setEditingTask(null)} onSuccess={reload} />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete task"
          message={
            <>
              Stop monitoring <span className="font-mono text-white">{deleting.task}</span> on{' '}
              <span className="text-white font-medium">{deviceName.get(deleting.device_id) ?? deleting.device_id}</span>? This cannot be undone.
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
