import type { Device, BackupEvent, StatusEntry, Task, PaginatedDevices, PaginatedEvents, PaginatedTasks, User } from '../types'
import { getIdToken, logout } from './auth'

// Em produção a API fica na mesma origem (rewrite do Hosting: /api/** -> função bmApi).
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = await getIdToken()
  const headers: Record<string, string> = {
    ...(options?.headers as Record<string, string>),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers })

  if (res.status === 401) {
    await logout()
    window.location.replace('/login')
    return new Promise(() => {})
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? `Request failed: ${res.status}`)
  }

  if (options?.method && options.method !== 'GET') invalidateStatus()

  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

// /status é a chamada mais cara da API, e a Navbar e a página aberta pedem os mesmos dados quase ao mesmo tempo.
// Chamadas próximas compartilham a mesma resposta; qualquer alteração de dados (ou o botão de sync) a descarta.
const STATUS_MAX_AGE_MS = 30_000
let statusCache: { at: number; promise: Promise<StatusEntry[]> } | null = null

export const invalidateStatus = () => {
  statusCache = null
}

export const fetchStatus = (): Promise<StatusEntry[]> => {
  if (statusCache && Date.now() - statusCache.at < STATUS_MAX_AGE_MS) return statusCache.promise
  const entry = { at: Date.now(), promise: request<StatusEntry[]>('/status') }
  statusCache = entry
  entry.promise.catch(() => {
    if (statusCache === entry) statusCache = null
  })
  return entry.promise
}

export const fetchDevices = () => request<Device[]>('/devices')

export const fetchDevicesPaginated = (page: number, limit = 10) =>
  request<PaginatedDevices>(`/devices?page=${page}&limit=${limit}`)

export interface EventFilters {
  device_id?: string
  status?: string
  task?: string
  source?: string
  date_from?: string
  date_to?: string
  page?: number
  limit?: number
}

export const fetchEvents = async (filters: EventFilters = {}): Promise<PaginatedEvents> => {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '') params.set(k, String(v))
  })
  const qs = params.size ? `?${params}` : ''
  const result = await request<PaginatedEvents | BackupEvent[]>(`/events${qs}`)
  if (Array.isArray(result)) {
    return { data: result, total: result.length, page: 1, pages: 1 }
  }
  return result
}

export const createDevice = (data: { id: string; name: string }) =>
  request<Device>('/devices', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })

export const updateDevice = (id: string, patch: { name?: string; notifications_enabled?: boolean }) =>
  request<Device>(`/devices/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })

export interface TaskFilters {
  device_id?: string
  page?: number
  limit?: number
}

export const fetchTasks = async (filters: TaskFilters = {}): Promise<PaginatedTasks> => {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '') params.set(k, String(v))
  })
  const qs = params.size ? `?${params}` : ''
  const result = await request<PaginatedTasks | Task[]>(`/tasks${qs}`)
  if (Array.isArray(result)) {
    return { data: result, total: result.length, page: 1, pages: 1 }
  }
  return result
}

export const createTask = (data: {
  device_id: string
  task: string
  cron?: string
  warning_hours?: number
  critical_hours?: number
}) =>
  request<Task>('/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })

export const deleteTask = (id: string) =>
  request<void>(`/tasks/${id}`, { method: 'DELETE' })

export const deleteDevice = (id: string) =>
  request<void>(`/devices/${id}`, { method: 'DELETE' })

export const deleteEvent = (id: string) =>
  request<void>(`/events/${id}`, { method: 'DELETE' })

export const updateTask = (
  id: string,
  patch: { cron?: string | null; warning_hours?: number | null; critical_hours?: number | null }
) =>
  request<Task>(`/tasks/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })

export const fetchMe = () => request<User>('/users/me')

export const regenerateApiKey = () =>
  request<{ api_key: string }>('/users/me/api-key', { method: 'POST' })

export const updateNotificationPreference = (preference: User['notification_preference']) =>
  request<void>('/users/me/notifications', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notification_preference: preference }),
  })
