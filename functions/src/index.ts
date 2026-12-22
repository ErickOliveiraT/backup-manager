import { onRequest } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { setGlobalOptions } from 'firebase-functions/v2'
import express from 'express'
import cors from 'cors'
import { getMessaging } from 'firebase-admin/messaging'
import './db/database.js'
import { requireAuth } from './middleware/auth.js'
import webhooksRouter from './routes/webhooks.js'
import devicesRouter from './routes/devices.js'
import eventsRouter from './routes/events.js'
import statusRouter from './routes/status.js'
import tasksRouter from './routes/tasks.js'
import usersRouter from './routes/users.js'
import { getStatusEvents } from './services/eventService.js'
import { getTasks } from './services/taskService.js'
import { getDevices } from './services/deviceService.js'
import { calculateStatus } from './services/statusService.js'
import { getUsersWithFcmToken } from './services/userService.js'

setGlobalOptions({ region: 'southamerica-east1', maxInstances: 5 })

// Em produção a API é servida pelo Hosting (rewrite /api/** -> bmApi), na mesma origem do frontend.
// Mesmo assim o navegador envia `Origin` em PATCH/POST/DELETE, então os domínios do Hosting precisam constar aqui.
// ALLOWED_ORIGINS (opcional) acrescenta outras origens, por exemplo o localhost em desenvolvimento.
const allowedOrigins = new Set([
  'https://bargrall-apps-backup-manager.web.app',
  'https://bargrall-apps-backup-manager.firebaseapp.com',
  'http://localhost:5173',
  ...(process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
])

function corsMiddleware() {
  return cors({
    // Origem não listada: sem cabeçalhos CORS (o navegador bloqueia), em vez de derrubar a requisição com 500.
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
}

const app = express()
app.use(corsMiddleware())
app.options('*', corsMiddleware())
app.use(express.json())

// O Hosting repassa o caminho completo (/api/...), então as rotas ficam sob /api.
const api = express.Router()
api.use('/webhooks', webhooksRouter)
api.use('/devices', requireAuth, devicesRouter)
api.use('/events', requireAuth, eventsRouter)
api.use('/tasks', requireAuth, tasksRouter)
api.use('/status', requireAuth, statusRouter)
api.use('/users', requireAuth, usersRouter)
app.use('/api', api)

export const bmApi = onRequest({ invoker: 'public' }, app)

export const bmDailyNotifications = onSchedule(
  { schedule: '0 20 * * *', timeZone: 'America/Sao_Paulo' },
  async () => {
    const [tasks, devices, users] = await Promise.all([getTasks(), getDevices(), getUsersWithFcmToken()])
    const events = await getStatusEvents(tasks)

    console.log(`[dailyNotifications] events=${events.length} tasks=${tasks.length} devices=${devices.length} eligible_users=${users.length}`)

    const deviceNameMap = new Map(devices.map((d) => [d.id, d.name]))
    const deviceMap = new Map(devices.map((d) => [d.id, d]))

    const allStatuses = calculateStatus(events, tasks, devices)
    const issues = allStatuses.filter(
      (s) => s.status !== 'healthy' && (deviceMap.get(s.device_id)?.notifications_enabled ?? true)
    )

    console.log(`[dailyNotifications] total_statuses=${allStatuses.length} issues=${issues.length}`)
    issues.forEach((s) => console.log(`[dailyNotifications] issue device=${s.device_id} task=${s.task} status=${s.status}`))

    if (users.length === 0) {
      console.log('[dailyNotifications] no eligible users (missing fcm_token or preference=none) — skipping')
      return
    }

    for (const user of users) {
      console.log(`[dailyNotifications] processing user=${user.id} preference=${user.notification_preference} fcm_token=${user.fcm_token?.slice(0, 20)}...`)

      const filtered =
        user.notification_preference === 'critical_only'
          ? issues.filter((s) => s.status === 'critical')
          : issues

      if (filtered.length === 0) {
        console.log(`[dailyNotifications] user=${user.id} — no issues match preference, skipping`)
        continue
      }

      for (const issue of filtered) {
        const deviceName = deviceNameMap.get(issue.device_id) ?? issue.device_id
        const title = `${issue.status === 'critical' ? '🔴' : '🟡'} ${issue.task}`
        const body = `${deviceName} · ${issue.status}`

        console.log(`[dailyNotifications] sending to user=${user.id} title="${title}" body="${body}"`)

        try {
          const messageId = await getMessaging().send({
            token: user.fcm_token!,
            notification: { title, body },
            data: { device_id: issue.device_id, task: issue.task, status: issue.status },
            android: {
              priority: 'high',
              notification: {
                tag: `${issue.device_id}:${issue.task}`,
              },
            },
          })
          console.log(`[dailyNotifications] sent ok user=${user.id} messageId=${messageId}`)
        } catch (err) {
          console.error(`[dailyNotifications] send failed user=${user.id} task=${issue.task}`, err)
        }
      }
    }

    console.log('[dailyNotifications] done')
  }
)
