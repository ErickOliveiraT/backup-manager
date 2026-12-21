import { useState } from 'react'
import { createTask, updateTask } from '../services/api'
import type { Device, Task } from '../types'
import { Button, Field, Input, Modal, Select } from './ui'
import { DEFAULT_CRITICAL_HOURS, DEFAULT_WARNING_HOURS } from '../lib/status'

interface Props {
  devices: Device[]
  /** When given, the modal edits this task instead of creating a new one. */
  task?: Task
  defaultDeviceId?: string
  onClose: () => void
  onSuccess: () => void
}

const CRON_PRESETS = [
  { label: 'Daily 02:00', value: '0 2 * * *' },
  { label: 'Every 6h', value: '0 */6 * * *' },
  { label: 'Hourly', value: '0 * * * *' },
  { label: 'Weekly (Sun)', value: '0 3 * * 0' },
]

export function TaskFormModal({ devices, task, defaultDeviceId, onClose, onSuccess }: Props) {
  const editing = !!task
  const [form, setForm] = useState({
    device_id: task?.device_id ?? defaultDeviceId ?? '',
    task: task?.task ?? '',
    cron: task?.cron ?? '',
    warning_hours: task?.warning_hours !== undefined ? String(task.warning_hours) : '',
    critical_hours: task?.critical_hours !== undefined ? String(task.critical_hours) : '',
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const warn = form.warning_hours === '' ? DEFAULT_WARNING_HOURS : Number(form.warning_hours)
  const crit = form.critical_hours === '' ? DEFAULT_CRITICAL_HOURS : Number(form.critical_hours)
  const thresholdError = warn >= crit ? 'Critical must be greater than warning' : ''

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (thresholdError) return
    setError('')
    setSaving(true)
    try {
      if (task) {
        await updateTask(task.id, {
          cron: form.cron.trim() || null,
          warning_hours: form.warning_hours !== '' ? Number(form.warning_hours) : null,
          critical_hours: form.critical_hours !== '' ? Number(form.critical_hours) : null,
        })
      } else {
        await createTask({
          device_id: form.device_id,
          task: form.task.trim(),
          ...(form.cron.trim() && { cron: form.cron.trim() }),
          ...(form.warning_hours !== '' && { warning_hours: Number(form.warning_hours) }),
          ...(form.critical_hours !== '' && { critical_hours: Number(form.critical_hours) }),
        })
      }
      onSuccess()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save task')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title={editing ? 'Edit task' : 'Add task'}
      subtitle={task ? <span className="font-mono">{task.device_id} / {task.task}</span> : 'Start monitoring a new backup task'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {!editing && (
          <>
            <Field label="Device">
              {(id) => (
                <Select id={id} value={form.device_id} onChange={set('device_id')} required autoFocus={!form.device_id}>
                  <option value="">Select device…</option>
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>{d.name || d.id}</option>
                  ))}
                </Select>
              )}
            </Field>

            <Field label="Task name" hint="Must match the `task` field sent by the webhook.">
              {(id) => (
                <Input id={id} placeholder="e.g. documents-backup" value={form.task} onChange={set('task')} required autoFocus={!!form.device_id} className="font-mono" />
              )}
            </Field>
          </>
        )}

        <Field label="Schedule (cron)" optional hint="minute hour day month weekday — used to predict the next expected run.">
          {(id) => (
            <div className="flex flex-col gap-2">
              <Input id={id} placeholder="0 2 * * *" value={form.cron} onChange={set('cron')} className="font-mono" autoFocus={editing} />
              <div className="flex flex-wrap gap-1.5">
                {CRON_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, cron: p.value }))}
                    className={`text-xs px-2 py-1 rounded-md border transition-colors ${
                      form.cron === p.value
                        ? 'border-blue-500/60 bg-blue-500/10 text-blue-300'
                        : 'border-line text-gray-400 hover:text-white hover:border-line-strong'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Warning after (h)" optional>
            {(id) => <Input id={id} type="number" min={1} placeholder={String(DEFAULT_WARNING_HOURS)} value={form.warning_hours} onChange={set('warning_hours')} />}
          </Field>
          <Field label="Critical after (h)" optional>
            {(id) => <Input id={id} type="number" min={1} placeholder={String(DEFAULT_CRITICAL_HOURS)} value={form.critical_hours} onChange={set('critical_hours')} />}
          </Field>
        </div>
        <p className={`text-xs -mt-2 ${thresholdError ? 'text-red-400' : 'text-gray-500'}`}>
          {thresholdError || 'Hours without a successful backup before the task turns warning / critical. Leave empty for defaults.'}
        </p>

        {error && <p className="text-red-400 text-xs">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving || !!thresholdError}>
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Add task'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
