import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, User as UserIcon, Webhook, ArrowRight } from 'lucide-react'
import { Button, Card, CardHeader, PageHeader, Select } from '../components/ui'
import { fetchMe, updateNotificationPreference } from '../services/api'
import type { User } from '../types'

export function SettingsPage() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  // Notification preference state
  const [notifPref, setNotifPref] = useState<User['notification_preference']>('none')
  const [notifSaving, setNotifSaving] = useState(false)
  const [notifSuccess, setNotifSuccess] = useState(false)
  const [notifError, setNotifError] = useState('')

  useEffect(() => {
    fetchMe()
      .then((u) => {
        setUser(u)
        setNotifPref(u.notification_preference ?? 'none')
      })
      .catch(() => setLoadError('Failed to load user data'))
      .finally(() => setLoading(false))
  }, [])

  const handleSaveNotifPref = async () => {
    setNotifSaving(true)
    setNotifSuccess(false)
    setNotifError('')
    try {
      await updateNotificationPreference(notifPref)
      setUser((u) => (u ? { ...u, notification_preference: notifPref } : u))
      setNotifSuccess(true)
    } catch {
      setNotifError('Failed to save preference')
    } finally {
      setNotifSaving(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 w-full flex flex-col gap-5">
      <PageHeader title="Settings" description="Your account and notification preferences." />

      {loading && <Card className="h-48 animate-pulse" />}
      {loadError && <p className="text-red-400 text-sm">{loadError}</p>}

      {user && (
        <>
          {/* Profile + API Key */}
          <Card className="divide-y divide-line">
            <CardHeader
              title="Bargrall Apps account"
              icon={UserIcon}
              action={
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300 ring-1 ring-inset ring-blue-500/20">
                  Managed by Bargrall Apps
                </span>
              }
            />
            <p className="px-5 py-3 text-gray-500 text-xs">
              Backup Manager signs you in with your Bargrall Apps account. Name, e-mail and password are managed there, not in this app.
            </p>
            <div className="px-5 py-4 flex items-center justify-between gap-4">
              <span className="text-gray-400 text-sm">Name</span>
              <span className="text-gray-200 text-sm">{user.name}</span>
            </div>
            <div className="px-5 py-4 flex items-center justify-between gap-4">
              <span className="text-gray-400 text-sm">E-mail</span>
              <span className="text-gray-200 text-sm font-mono truncate">{user.email}</span>
            </div>

            <Link to="/webhooks" className="px-5 py-4 flex items-center justify-between gap-4 group hover:bg-surface-2/60 transition-colors rounded-b-xl">
              <span className="flex items-center gap-2 text-gray-400 text-sm">
                <Webhook size={14} className="text-blue-400" /> API key &amp; webhook setup
              </span>
              <span className="flex items-center gap-1 text-blue-400 text-xs group-hover:text-blue-300">
                Webhooks &amp; API <ArrowRight size={12} />
              </span>
            </Link>
          </Card>

          {/* Push notifications */}
          <Card>
            <CardHeader title="Push notifications" icon={Bell} />
            <div className="px-5 py-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-gray-300 text-xs font-medium">Notify me when a task becomes</label>
                <Select
                  value={notifPref}
                  onChange={(e) => { setNotifPref(e.target.value as User['notification_preference']); setNotifSuccess(false) }}
                >
                  <option value="none">Disabled</option>
                  <option value="warning_and_critical">Critical &amp; Warning</option>
                  <option value="critical_only">Critical only</option>
                </Select>
                <span className="text-gray-500 text-xs">Alerts can also be muted per device on the Devices page.</span>
              </div>
              {notifError && <p className="text-red-400 text-xs">{notifError}</p>}
              {notifSuccess && <p className="text-green-400 text-xs">Preference saved.</p>}
              <div className="flex justify-end">
                <Button onClick={handleSaveNotifPref} disabled={notifSaving || notifPref === user.notification_preference}>
                  {notifSaving ? 'Saving…' : 'Save'}
                </Button>
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
