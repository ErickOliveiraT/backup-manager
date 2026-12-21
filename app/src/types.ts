export interface Device {
  id: string;
  name: string;
  created_at: string;
  notifications_enabled?: boolean;
}

export interface BackupEvent {
  id: string;
  device_id: string;
  source: string;
  task: string;
  status: 'success' | 'error';
  timestamp: string;
}

export interface Task {
  id: string;
  device_id: string;
  task: string;
  cron?: string;
  warning_hours?: number;
  critical_hours?: number;
  created_at: string;
}

export interface StatusEntry {
  device_id: string;
  task: string;
  last_event: BackupEvent;
  status: 'healthy' | 'warning' | 'critical';
  event_count: number;
  task_config?: Task;
  next_expected?: string;
  last_success?: string;
  /** First scheduled run after the last success that already passed. */
  missed_since?: string;
  /** Events per day over the last 14 days, oldest first (older APIs don't send it). */
  history?: DailyCount[];
}

export interface DailyCount {
  success: number;
  error: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  api_key: string;
  notification_preference: 'none' | 'warning_and_critical' | 'critical_only';
}

export interface PaginatedDevices {
  data: Device[];
  total: number;
  page: number;
  pages: number;
}

export interface PaginatedTasks {
  data: Task[];
  total: number;
  page: number;
  pages: number;
}

export interface PaginatedEvents {
  data: BackupEvent[];
  total: number;
  page: number;
  pages: number;
}
