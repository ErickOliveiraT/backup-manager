import type { Request, Response, NextFunction } from 'express'
import { getAuth } from 'firebase-admin/auth'
import { findUserByApiKey } from '../services/userService.js'
import { hasAppClaim, isAppActive, userCanUseApp } from '../services/accessService.js'

/** Exige um ID token do Firebase Auth cujo claim `apps` inclua este app. */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }

  let decoded
  try {
    // checkRevoked: bloqueio de usuário / remoção de app no painel valem na hora.
    decoded = await getAuth().verifyIdToken(header.slice(7), true)
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' })
    return
  }

  if (!hasAppClaim(decoded) || !(await isAppActive())) {
    res.status(403).json({ error: 'No access to this app' })
    return
  }

  req.user = { userId: decoded.uid, email: decoded.email ?? '' }
  next()
}

export async function requireApiKey(req: Request, res: Response, next: NextFunction) {
  const body = req.body as Record<string, unknown>
  const apiKey = body.api_key as string | undefined

  if (!apiKey) {
    res.status(401).json({ error: 'Missing api_key' })
    return
  }

  const user = await findUserByApiKey(apiKey)
  if (!user) {
    res.status(401).json({ error: 'Invalid api_key' })
    return
  }

  if (!(await userCanUseApp(user.id))) {
    res.status(403).json({ error: 'No access to this app' })
    return
  }

  req.user = { userId: user.id, email: '' }
  next()
}
