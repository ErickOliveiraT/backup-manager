import { Router } from 'express'
import type { Request, Response } from 'express'
import { getAuth } from 'firebase-admin/auth'
import {
  getOrCreateUser,
  regenerateApiKey,
  updateFcmToken,
  updateNotificationPreference,
} from '../services/userService.js'
import type { User } from '../types.js'

const router = Router()

router.get('/me', async (req: Request, res: Response) => {
  const [user, record] = await Promise.all([
    getOrCreateUser(req.user!.userId),
    getAuth().getUser(req.user!.userId),
  ])
  res.json({
    id: user.id,
    name: record.displayName ?? '',
    email: record.email ?? '',
    api_key: user.api_key,
    notification_preference: user.notification_preference ?? 'none',
  })
})

router.post('/me/api-key', async (req: Request, res: Response) => {
  const newKey = await regenerateApiKey(req.user!.userId)
  res.json({ api_key: newKey })
})

router.patch('/me/notifications', async (req: Request, res: Response) => {
  const { notification_preference } = req.body as Record<string, unknown>
  const valid: User['notification_preference'][] = ['none', 'warning_and_critical', 'critical_only']
  if (!valid.includes(notification_preference as User['notification_preference'])) {
    res.status(400).json({ error: 'Invalid notification_preference' })
    return
  }
  await updateNotificationPreference(req.user!.userId, notification_preference as User['notification_preference'])
  res.status(204).end()
})

router.post('/me/fcm-token', async (req: Request, res: Response) => {
  const { token } = req.body as Record<string, unknown>
  if (typeof token !== 'string' || !token) {
    res.status(400).json({ error: 'token is required' })
    return
  }
  await updateFcmToken(req.user!.userId, token)
  res.status(204).end()
})

export default router
