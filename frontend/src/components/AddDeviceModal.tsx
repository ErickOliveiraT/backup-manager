import { useState } from 'react'
import { createDevice } from '../services/api'
import { Button, Field, Input, Modal } from './ui'

interface Props {
  onClose: () => void
  onSuccess: () => void
}

export function AddDeviceModal({ onClose, onSuccess }: Props) {
  const [form, setForm] = useState({ id: '', name: '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await createDevice({ id: form.id.trim(), name: form.name.trim() })
      onSuccess()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create device')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Add device" subtitle="Register a machine that sends backup events" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Device ID" hint="Must match the `device_id` field sent by the webhook.">
          {(id) => (
            <Input
              id={id}
              autoFocus
              placeholder="e.g. notebook-linux-1"
              value={form.id}
              onChange={(e) => setForm((f) => ({ ...f, id: e.target.value }))}
              required
              className="font-mono"
            />
          )}
        </Field>
        <Field label="Display name">
          {(id) => (
            <Input
              id={id}
              placeholder="e.g. Notebook Linux"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
          )}
        </Field>

        {error && <p className="text-red-400 text-xs">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Adding…' : 'Add device'}</Button>
        </div>
      </form>
    </Modal>
  )
}
