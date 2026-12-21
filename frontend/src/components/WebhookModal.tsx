import { useEffect, useState } from 'react'
import { Copy, Check } from 'lucide-react'
import type { Task } from '../types'
import { fetchMe } from '../services/api'
import { Modal } from './ui'

const ENDPOINT = `${import.meta.env.VITE_API_BASE_URL ?? `${window.location.origin}/api`}/webhooks/sync`

function buildPayload(task: Task, apiKey: string) {
  return {
    api_key: apiKey,
    device_id: task.device_id,
    source: 'your-source',
    task: task.task,
    status: 'success',
  }
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function highlight(json: string) {
  return escapeHtml(json).replace(
    /("(?:[^"\\]|\\.)*")\s*:|("(?:[^"\\]|\\.)*")|(\btrue\b|\bfalse\b|\bnull\b)|(\b\d+\.?\d*\b)/g,
    (_, key, str, bool, num) => {
      if (key) return `<span class="text-blue-300">${key}</span>:`
      if (str) return `<span class="text-green-300">${str}</span>`
      if (bool) return `<span class="text-yellow-300">${bool}</span>`
      if (num) return `<span class="text-orange-300">${num}</span>`
      return _
    },
  )
}

function CopyButton({ copied, onClick, label }: { copied: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white px-2 py-1 rounded-md hover:bg-line/70 transition-colors shrink-0"
    >
      {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
      <span className={copied ? 'text-green-400' : undefined}>{copied ? 'Copied' : label}</span>
    </button>
  )
}

interface Props {
  task: Task
  onClose: () => void
}

export function WebhookModal({ task, onClose }: Props) {
  const [copied, setCopied] = useState<'endpoint' | 'payload' | 'curl' | null>(null)
  const [apiKey, setApiKey] = useState('YOUR_API_KEY')

  useEffect(() => {
    fetchMe().then((u) => setApiKey(u.api_key)).catch(() => {})
  }, [])

  const payloadStr = JSON.stringify(buildPayload(task, apiKey), null, 2)
  const curl = `curl -X POST '${ENDPOINT}' \\\n  -H 'Content-Type: application/json' \\\n  -d '${JSON.stringify(buildPayload(task, apiKey))}'`

  const copy = (text: string, key: 'endpoint' | 'payload' | 'curl') => {
    void navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 2000)
  }

  const box = 'bg-field border border-line rounded-lg'

  return (
    <Modal
      title="Webhook payload"
      subtitle={<span className="font-mono">{task.device_id} / {task.task}</span>}
      onClose={onClose}
      width="lg"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <span className="text-gray-400 text-[11px] font-medium uppercase tracking-wider">Endpoint · POST</span>
          <div className={`flex items-center gap-2 pl-3 pr-1 py-1 ${box}`}>
            <span className="text-gray-300 text-xs font-mono flex-1 truncate">{ENDPOINT}</span>
            <CopyButton copied={copied === 'endpoint'} onClick={() => copy(ENDPOINT, 'endpoint')} label="Copy" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-gray-400 text-[11px] font-medium uppercase tracking-wider">JSON body</span>
            <CopyButton copied={copied === 'payload'} onClick={() => copy(payloadStr, 'payload')} label="Copy" />
          </div>
          <pre
            className={`px-4 py-3 text-xs font-mono leading-relaxed overflow-auto ${box}`}
            dangerouslySetInnerHTML={{ __html: highlight(payloadStr) }}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <p className="text-gray-500 text-xs">
            {apiKey === 'YOUR_API_KEY' && <>Replace <span className="text-gray-300 font-mono">YOUR_API_KEY</span> with your API key and </>}
            {apiKey === 'YOUR_API_KEY' ? 'r' : 'R'}eplace <span className="text-gray-300 font-mono">your-source</span> with your sync app identifier.
            Send <span className="text-gray-300 font-mono">"error"</span> as status on failure.
          </p>
          <CopyButton copied={copied === 'curl'} onClick={() => copy(curl, 'curl')} label="Copy as cURL" />
        </div>
      </div>
    </Modal>
  )
}
