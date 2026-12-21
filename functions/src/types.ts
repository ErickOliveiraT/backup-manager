export interface Device {
  id: string
  name: string
  created_at: string
  notifications_enabled?: boolean
}

export interface BackupEvent {
  id: string
  device_id: string
  source: string
  task: string
  status: 'success' | 'error'
  timestamp: string
}

export interface Task {
  id: string
  device_id: string
  task: string
  cron?: string
  warning_hours?: number
  critical_hours?: number
  created_at: string
}

export interface User {
  id: string // uid do Firebase Auth
  api_key: string
  created_at: string
  notification_preference: 'none' | 'warning_and_critical' | 'critical_only'
  fcm_token: string | null
}

export interface StatusEntry {
  device_id: string
  task: string
  last_event: BackupEvent
  status: 'healthy' | 'warning' | 'critical'
  event_count: number
  task_config?: Task
  next_expected?: string
  /** Timestamp of the most recent successful event. */
  last_success?: string
  /** First scheduled run (per cron) after the last success that has already passed, i.e. the backup is overdue since then. */
  missed_since?: string
  /** Events per day over the last HISTORY_DAYS days (rolling 24h buckets, oldest first). */
  history: DailyCount[]
}

export interface DailyCount {
  success: number
  error: number
}
