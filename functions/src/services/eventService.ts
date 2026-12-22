import { v4 as uuidv4 } from 'uuid'
import type { Query } from 'firebase-admin/firestore'
import { eventsCol } from '../db/database.js'
import { toSaoPauloISO } from '../lib/time.js'
import { HISTORY_DAYS, taskKey } from './statusService.js'
import type { BackupEvent, Task } from '../types.js'

export interface EventFilters {
  device_id?: string
  status?: 'success' | 'error'
  task?: string
  source?: string
  date_from?: string
  date_to?: string
}

export interface PaginatedEvents {
  data: BackupEvent[]
  total: number
  page: number
  pages: number
}

export async function addEvent(payload: Omit<BackupEvent, 'id'>): Promise<BackupEvent> {
  const event: BackupEvent = { id: uuidv4(), ...payload }
  await eventsCol.doc(event.id).set(event)
  return event
}

/**
 * Página de eventos, do mais novo para o mais antigo. Filtro, ordem e limite são feitos pelo Firestore, para não
 * ler (e pagar) a coleção inteira. Combinar filtros depende dos índices em bargrall-apps/firestore.backup-manager.indexes.json.
 */
export async function getEvents(
  filters: EventFilters = {},
  page = 1,
  limit = 25
): Promise<PaginatedEvents> {
  let query: Query = eventsCol
  if (filters.device_id) query = query.where('device_id', '==', filters.device_id)
  if (filters.status) query = query.where('status', '==', filters.status)
  if (filters.task) query = query.where('task', '==', filters.task)
  if (filters.source) query = query.where('source', '==', filters.source)
  if (filters.date_from) query = query.where('timestamp', '>=', filters.date_from)
  if (filters.date_to) query = query.where('timestamp', '<=', filters.date_to + 'T23:59:59.999Z')
  // Vale também para o count(): sem a ordem explícita ele exigiria outro índice (timestamp crescente).
  query = query.orderBy('timestamp', 'desc')

  const total = (await query.count().get()).data().count
  const pages = Math.max(1, Math.ceil(total / limit))
  const safePage = Math.min(page, pages)
  if (total === 0) return { data: [], total, page: safePage, pages }

  const snap = await query.offset((safePage - 1) * limit).limit(limit).get()
  return { data: snap.docs.map((d) => d.data() as BackupEvent), total, page: safePage, pages }
}

/**
 * Eventos suficientes para calcular o status: os dos últimos HISTORY_DAYS dias e, para as tarefas sem evento
 * (ou sem sucesso) nesse período, o último evento e o último sucesso.
 */
export async function getStatusEvents(tasks: Task[]): Promise<BackupEvent[]> {
  const since = toSaoPauloISO(new Date(Date.now() - HISTORY_DAYS * 24 * 60 * 60 * 1000))
  const recent = (await eventsCol.where('timestamp', '>=', since).get()).docs.map((d) => d.data() as BackupEvent)

  const withEvent = new Set(recent.map((e) => taskKey(e.device_id, e.task)))
  const withSuccess = new Set(recent.filter((e) => e.status === 'success').map((e) => taskKey(e.device_id, e.task)))

  const older = await Promise.all(
    tasks.map(async (t) => {
      const key = taskKey(t.device_id, t.task)
      if (withSuccess.has(key)) return []
      const ofTask = eventsCol.where('device_id', '==', t.device_id).where('task', '==', t.task)
      const latest = (query: Query) => query.orderBy('timestamp', 'desc').limit(1).get()
      const snaps = await Promise.all([
        ...(withEvent.has(key) ? [] : [latest(ofTask)]),
        latest(ofTask.where('status', '==', 'success')),
      ])
      return snaps.flatMap((s) => s.docs.map((d) => d.data() as BackupEvent))
    })
  )

  // O último evento e o último sucesso podem ser o mesmo.
  return [...new Map([...recent, ...older.flat()].map((e) => [e.id, e])).values()]
}

/** Total de eventos de cada tarefa, por taskKey. O count() cobra 1 leitura a cada 1000 eventos. */
export async function countEventsByTask(tasks: Task[]): Promise<Map<string, number>> {
  return new Map(
    await Promise.all(
      tasks.map(async (t): Promise<[string, number]> => {
        const snap = await eventsCol.where('device_id', '==', t.device_id).where('task', '==', t.task).count().get()
        return [taskKey(t.device_id, t.task), snap.data().count]
      })
    )
  )
}

export async function deleteEvent(id: string): Promise<boolean> {
  const docRef = eventsCol.doc(id)
  const snap = await docRef.get()
  if (!snap.exists) return false
  await docRef.delete()
  return true
}
