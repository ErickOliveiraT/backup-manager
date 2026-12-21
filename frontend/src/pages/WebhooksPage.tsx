import { useCallback, useEffect, useMemo, useState } from 'react'
import { Copy, Check, Link2, Terminal, FileJson, BookOpen } from 'lucide-react'
import { fetchDevices, fetchEvents, fetchMe, fetchStatus, fetchTasks } from '../services/api'
import { useLastUpdated } from '../context/LastUpdatedContext'
import { ApiKeyCard } from '../components/ApiKeyCard'
import { RecentEventsList } from '../components/RecentEventsList'
import { Card, CardHeader, PageHeader, Select, Table, Td, Th, Tr } from '../components/ui'
import { timeAgo } from '../lib/time'
import type { BackupEvent, Device, Task, User } from '../types'

const WEBHOOK_ENDPOINT = `${import.meta.env.VITE_API_BASE_URL ?? `${window.location.origin}/api`}/webhooks/sync`
const DAY = 24 * 60 * 60 * 1000

const FIELDS = [
  { name: 'api_key', type: 'string', desc: 'Your API key (see above).' },
  { name: 'device_id', type: 'string', desc: 'Device identifier. Unknown devices are registered automatically.' },
  { name: 'task', type: 'string', desc: 'Task name. Unknown tasks are registered automatically.' },
  { name: 'status', type: '"success" | "error"', desc: 'Result of the backup run.' },
  { name: 'source', type: 'string', desc: 'Name of the tool sending the event (e.g. opensync).' },
]

const RESPONSES = [
  { code: '201', desc: 'Event stored. Returns the created event.' },
  { code: '400', desc: 'Missing required fields (listed in "fields").' },
  { code: '401', desc: 'Missing or invalid api_key.' },
]

function CopyBlock({ label, icon: Icon, text, mono = true }: { label: string; icon: typeof Copy; text: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    void navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-gray-400 text-[11px] font-medium uppercase tracking-wider">
          <Icon size={12} /> {label}
        </span>
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white px-2 py-1 rounded-md hover:bg-line/70 transition-colors"
        >
          {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
          <span className={copied ? 'text-green-400' : undefined}>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className={`bg-field border border-line rounded-lg px-4 py-3 text-xs leading-relaxed overflow-auto text-gray-300 ${mono ? 'font-mono' : ''}`}>
        {text}
      </pre>
    </div>
  )
}

export function WebhooksPage() {
  const [user, setUser] = useState<User | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [events, setEvents] = useState<BackupEvent[]>([])
  const [lastEvent, setLastEvent] = useState<string | null>(null)
  const [now, setNow] = useState(0)
  const [selectedTask, setSelectedTask] = useState('')
  const { setRefresh, setLastUpdated } = useLastUpdated()

  const load = useCallback(async () => {
    try {
    const [u, t, d, ev, st] = await Promise.all([
      fetchMe(),
      fetchTasks({ limit: 100 }),
      fetchDevices(),
      fetchEvents({ limit: 10 }),
      fetchStatus(),
    ])
    setUser(u)
    setTasks(t.data)
    setDevices(d)
    setEvents(ev.data)
    setLastEvent(st.reduce<string | null>((a, s) => (!a || s.last_event.timestamp > a ? s.last_event.timestamp : a), null))
    setNow(Date.now())
    setLastUpdated(new Date())
    } catch (err) {
      console.error('Failed to load webhook data', err)
    }
  }, [setLastUpdated])

  useEffect(() => {
    const init = async () => {
      await load()
    }
    void init()
  }, [load])
  useEffect(() => { setRefresh(load) }, [setRefresh, load])

  const task = tasks.find((t) => t.id === selectedTask)
  const deviceName = useMemo(() => new Map(devices.map((d) => [d.id, d.name || d.id])), [devices])

  const payload = {
    api_key: user?.api_key ?? 'YOUR_API_KEY',
    device_id: task?.device_id ?? 'notebook-linux-1',
    task: task?.task ?? 'daily-documents-backup',
    status: 'success',
    source: 'your-source',
  }
  const payloadStr = JSON.stringify(payload, null, 2)
  const curl = `curl -X POST '${WEBHOOK_ENDPOINT}' \\\n  -H 'Content-Type: application/json' \\\n  -d '${JSON.stringify(payload)}'`

  const active = !!lastEvent && now - new Date(lastEvent).getTime() < DAY

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      <PageHeader title="Webhooks & API" description="Send backup results from any device or sync tool with a single POST request." />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-5 items-start">
        <div className="flex flex-col gap-5 min-w-0">
          {/* Endpoint */}
          <Card>
            <CardHeader
              title="Endpoint"
              icon={Link2}
              action={
                <span
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ring-1 ring-inset ${
                    active ? 'bg-green-500/10 text-green-400 ring-green-500/30' : 'bg-yellow-500/10 text-yellow-400 ring-yellow-500/30'
                  }`}
                  title="Active = at least one webhook received in the last 24h"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-green-400' : 'bg-yellow-400'}`} />
                  {active ? 'Active' : 'Idle'}
                  {lastEvent && <span className="text-gray-400 font-normal">· last {timeAgo(lastEvent)}</span>}
                </span>
              }
            />
            <div className="px-5 py-4">
              <div className="flex items-center gap-2 bg-field border border-line rounded-lg pl-1 pr-1 py-1">
                <span className="text-[11px] font-bold text-green-300 bg-green-500/15 rounded px-2 py-1">POST</span>
                <span className="text-gray-200 text-sm font-mono flex-1 truncate">{WEBHOOK_ENDPOINT}</span>
                <CopyInline text={WEBHOOK_ENDPOINT} />
              </div>
            </div>
          </Card>

          {user && <ApiKeyCard apiKey={user.api_key} onChange={(k) => setUser((u) => (u ? { ...u, api_key: k } : u))} />}

          {/* Example */}
          <Card>
            <CardHeader
              title="Example request"
              icon={Terminal}
              action={
                tasks.length > 0 && (
                  <Select toolbar value={selectedTask} onChange={(e) => setSelectedTask(e.target.value)} aria-label="Generate for task" className="max-w-56">
                    <option value="">Generic example</option>
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>{deviceName.get(t.device_id) ?? t.device_id} · {t.task}</option>
                    ))}
                  </Select>
                )
              }
            />
            <div className="px-5 py-4 flex flex-col gap-4">
              <CopyBlock label="JSON body" icon={FileJson} text={payloadStr} />
              <CopyBlock label="cURL" icon={Terminal} text={curl} />
              <p className="text-gray-500 text-xs">
                Replace <span className="font-mono text-gray-300">your-source</span> with your sync app identifier and send{' '}
                <span className="font-mono text-gray-300">"error"</span> as status when the backup fails. The event time is set by the server.
              </p>
            </div>
          </Card>

          {/* Reference */}
          <Card className="overflow-hidden">
            <CardHeader title="Reference" icon={BookOpen} />
            <Table>
              <thead>
                <tr><Th>Field</Th><Th>Type</Th><Th>Description</Th></tr>
              </thead>
              <tbody>
                {FIELDS.map((f) => (
                  <Tr key={f.name}>
                    <Td className="font-mono text-xs text-blue-300 whitespace-nowrap">{f.name}</Td>
                    <Td className="font-mono text-xs text-gray-400 whitespace-nowrap">{f.type}</Td>
                    <Td className="text-xs text-gray-300">{f.desc}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <div className="border-t border-line">
              <Table>
                <thead>
                  <tr><Th>Response</Th><Th>Meaning</Th></tr>
                </thead>
                <tbody>
                  {RESPONSES.map((r) => (
                    <Tr key={r.code}>
                      <Td className={`font-mono text-xs whitespace-nowrap ${r.code.startsWith('2') ? 'text-green-400' : 'text-yellow-400'}`}>{r.code}</Td>
                      <Td className="text-xs text-gray-300">{r.desc}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </Card>
        </div>

        <RecentEventsList events={events} devices={devices} />
      </div>
    </div>
  )
}

function CopyInline({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }}
      className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white px-2 py-1 rounded-md hover:bg-line/70 transition-colors shrink-0"
    >
      {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
      <span className={copied ? 'text-green-400' : undefined}>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  )
}
