import { useEffect, useState, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Pencil, Trash2, Check, X, Monitor } from 'lucide-react'
import { fetchDevicesPaginated, fetchStatus, updateDevice, deleteDevice } from '../services/api'
import { useLastUpdated } from '../context/LastUpdatedContext'
import { TableSkeleton } from '../components/Skeleton'
import { AddDeviceModal } from '../components/AddDeviceModal'
import {
  Button, Card, ConfirmDialog, EmptyState, IconButton, Input, PageHeader, Pagination, StatusDot, Table, Td, Th, Toggle, Tr,
} from '../components/ui'
import { timeAgo, formatDate, formatDateTime } from '../lib/time'
import type { Health } from '../lib/status'
import type { Device, PaginatedDevices, StatusEntry } from '../types'

const LIMIT = 10

interface DeviceSummary {
  counts: Record<Health, number>
  lastEvent: string | null
}

function summarize(status: StatusEntry[]): Map<string, DeviceSummary> {
  const map = new Map<string, DeviceSummary>()
  for (const e of status) {
    const s = map.get(e.device_id) ?? { counts: { healthy: 0, warning: 0, critical: 0 }, lastEvent: null }
    s.counts[e.status]++
    if (!s.lastEvent || e.last_event.timestamp > s.lastEvent) s.lastEvent = e.last_event.timestamp
    map.set(e.device_id, s)
  }
  return map
}

function HealthSummary({ summary }: { summary?: DeviceSummary }) {
  if (!summary) return <span className="text-gray-600 text-xs">No tasks</span>
  const items = (['critical', 'warning', 'healthy'] as Health[]).filter((s) => summary.counts[s] > 0)
  return (
    <div className="flex items-center gap-3">
      {items.map((s) => (
        <span key={s} className="flex items-center gap-1.5 text-xs text-gray-300 tabular-nums" title={`${summary.counts[s]} ${s}`}>
          <StatusDot status={s} />
          {summary.counts[s]}
        </span>
      ))}
    </div>
  )
}

export function DevicesPage() {
  const [paginated, setPaginated] = useState<PaginatedDevices>({ data: [], total: 0, page: 1, pages: 1 })
  const [status, setStatus] = useState<StatusEntry[]>([])
  const [page, setPage] = useState(1)
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editError, setEditError] = useState('')
  const [deleting, setDeleting] = useState<Device | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [loading, setLoading] = useState(true)
  const { setRefresh, setLastUpdated } = useLastUpdated()

  const load = useCallback(async (p: number) => {
    try {
      const [devs, st] = await Promise.all([fetchDevicesPaginated(p, LIMIT), fetchStatus()])
      setPaginated(devs)
      setStatus(st)
      setLastUpdated(new Date())
    } finally {
      setLoading(false)
    }
  }, [setLastUpdated])

  useEffect(() => { void load(page) }, [load, page])
  useEffect(() => { setRefresh(() => load(page)) }, [setRefresh, load, page])

  const summaries = useMemo(() => summarize(status), [status])

  const startEdit = (device: Device) => {
    setEditingId(device.id)
    setEditName(device.name)
    setEditError('')
  }

  const saveEdit = async (id: string) => {
    if (!editName.trim()) {
      setEditError('Name is required')
      return
    }
    setEditError('')
    try {
      await updateDevice(id, { name: editName.trim() })
      setEditingId(null)
      await load(page)
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to save')
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await deleteDevice(deleting.id)
      setDeleting(null)
      await load(page)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete')
    } finally {
      setDeleteBusy(false)
    }
  }

  const toggleNotifications = async (device: Device) => {
    const enabled = device.notifications_enabled ?? true
    setPaginated((prev) => ({
      ...prev,
      data: prev.data.map((d) => (d.id === device.id ? { ...d, notifications_enabled: !enabled } : d)),
    }))
    try {
      await updateDevice(device.id, { notifications_enabled: !enabled })
    } catch {
      await load(page)
    }
  }

  const devices = paginated.data

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      <PageHeader
        title="Devices"
        description="Machines that report backup events through the webhook."
        actions={<Button icon={Plus} onClick={() => setShowAddModal(true)}>Add device</Button>}
      />

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton cols={5} />
        ) : paginated.total === 0 ? (
          <EmptyState
            icon={Monitor}
            title="No devices yet"
            description="Devices are created automatically when their first webhook arrives, or you can register one now."
            action={<Button icon={Plus} size="sm" onClick={() => setShowAddModal(true)}>Add device</Button>}
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Device</Th>
                <Th>Tasks</Th>
                <Th>Last event</Th>
                <Th className="hidden sm:table-cell">Registered</Th>
                <Th>Alerts</Th>
                <Th className="w-24"><span className="sr-only">Actions</span></Th>
              </tr>
            </thead>
            <tbody>
              {devices.map((d) => {
                const summary = summaries.get(d.id)
                const isEditing = editingId === d.id
                return (
                  <Tr key={d.id} className={isEditing ? 'bg-surface-2/60' : undefined}>
                    <Td>
                      {isEditing ? (
                        <div className="flex flex-col gap-1 max-w-xs">
                          <Input
                            autoFocus
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void saveEdit(d.id)
                              if (e.key === 'Escape') setEditingId(null)
                            }}
                            toolbar
                            className="w-full"
                            aria-label="Device name"
                          />
                          {editError && <span className="text-red-400 text-xs">{editError}</span>}
                        </div>
                      ) : (
                        <Link to={`/?device=${encodeURIComponent(d.id)}`} className="group block" title="Open in dashboard">
                          <div className="text-white font-medium group-hover:text-blue-300 transition-colors">{d.name || d.id}</div>
                          <div className="text-gray-500 text-xs font-mono">{d.id}</div>
                        </Link>
                      )}
                    </Td>
                    <Td><HealthSummary summary={summary} /></Td>
                    <Td className="text-xs text-gray-400 tabular-nums whitespace-nowrap">
                      {summary?.lastEvent ? (
                        <span title={formatDateTime(summary.lastEvent)}>{timeAgo(summary.lastEvent)}</span>
                      ) : (
                        <span className="text-gray-600">—</span>
                      )}
                    </Td>
                    <Td className="hidden sm:table-cell text-xs text-gray-500 whitespace-nowrap">{formatDate(d.created_at)}</Td>
                    <Td>
                      <Toggle
                        checked={d.notifications_enabled ?? true}
                        onChange={() => void toggleNotifications(d)}
                        label={(d.notifications_enabled ?? true) ? 'Alerts on — click to mute' : 'Alerts muted — click to enable'}
                      />
                    </Td>
                    <Td>
                      <div className="flex justify-end gap-0.5">
                        {isEditing ? (
                          <>
                            <IconButton icon={Check} label="Save" onClick={() => void saveEdit(d.id)} className="text-green-400" />
                            <IconButton icon={X} label="Cancel" onClick={() => setEditingId(null)} />
                          </>
                        ) : (
                          <>
                            <IconButton icon={Pencil} label="Rename" onClick={() => startEdit(d)} />
                            <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => { setDeleteError(''); setDeleting(d) }} />
                          </>
                        )}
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
        <Pagination page={paginated.page} pages={paginated.pages} total={paginated.total} pageSize={LIMIT} noun="devices" onPage={setPage} />
      )}

      {showAddModal && <AddDeviceModal onClose={() => setShowAddModal(false)} onSuccess={() => void load(page)} />}

      {deleting && (
        <ConfirmDialog
          title="Delete device"
          message={
            <>
              Delete <span className="text-white font-medium">{deleting.name || deleting.id}</span>{' '}
              (<span className="font-mono text-gray-400">{deleting.id}</span>)? This cannot be undone.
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
