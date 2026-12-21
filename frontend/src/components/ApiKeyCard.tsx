import { useState } from 'react'
import { Key, Eye, EyeOff, Copy, Check, RefreshCw } from 'lucide-react'
import { regenerateApiKey } from '../services/api'
import { Button, Card, CardHeader, ConfirmDialog, IconButton } from './ui'

interface Props {
  apiKey: string
  onChange: (key: string) => void
}

export function ApiKeyCard({ apiKey, onChange }: Props) {
  const [show, setShow] = useState(false)
  const [copied, setCopied] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const copy = () => {
    void navigator.clipboard.writeText(apiKey)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const regenerate = async () => {
    setBusy(true)
    setError('')
    try {
      const { api_key } = await regenerateApiKey()
      onChange(api_key)
      setShow(true)
      setConfirming(false)
    } catch {
      setError('Failed to regenerate API key')
    } finally {
      setBusy(false)
    }
  }

  const masked = '•'.repeat(24) + apiKey.slice(-8)

  return (
    <Card>
      <CardHeader
        title="API key"
        icon={Key}
        action={
          <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => { setError(''); setConfirming(true) }}>
            Regenerate
          </Button>
        }
      />
      <div className="px-5 py-4 flex flex-col gap-3">
        <p className="text-gray-500 text-xs">
          Sent as <span className="font-mono text-gray-300">api_key</span> in the body of every webhook call. Keep it secret.
        </p>
        <div className="flex items-center gap-1">
          <div className="flex-1 bg-field border border-line rounded-lg px-3 py-2 font-mono text-sm text-gray-300 truncate">
            {show ? apiKey : masked}
          </div>
          <IconButton icon={show ? EyeOff : Eye} label={show ? 'Hide' : 'Show'} onClick={() => setShow((v) => !v)} />
          <IconButton icon={copied ? Check : Copy} label={copied ? 'Copied' : 'Copy'} onClick={copy} className={copied ? 'text-green-400' : undefined} />
        </div>
      </div>
      {confirming && (
        <ConfirmDialog
          title="Regenerate API key"
          tone="warning"
          confirmLabel="Regenerate"
          message="The current key stops working immediately. Every device sending webhooks will need the new key."
          busy={busy}
          error={error}
          onConfirm={() => void regenerate()}
          onClose={() => setConfirming(false)}
        />
      )}
    </Card>
  )
}
