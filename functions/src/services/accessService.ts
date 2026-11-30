import { getAuth } from 'firebase-admin/auth'
import { APP_ID, registryDb } from '../db/database.js'

const TTL_MS = 30_000

let statusCache: { active: boolean; expires: number } | null = null

/** O app está `active` no registro do Bargrall Apps? (bloquear/arquivar no painel barra a API.) */
export async function isAppActive(): Promise<boolean> {
  const now = Date.now()
  if (statusCache && statusCache.expires > now) return statusCache.active
  const snap = await registryDb.collection('apps').doc(APP_ID).get()
  const active = snap.exists && snap.data()?.status === 'active'
  statusCache = { active, expires: now + TTL_MS }
  return active
}

export function hasAppClaim(claims: Record<string, unknown> | undefined): boolean {
  const apps = claims?.apps
  return Array.isArray(apps) && apps.includes(APP_ID)
}

/** Para chamadas por api_key (webhook): o dono da chave ainda pode usar o app? */
export async function userCanUseApp(uid: string): Promise<boolean> {
  try {
    const user = await getAuth().getUser(uid)
    if (user.disabled || !hasAppClaim(user.customClaims)) return false
  } catch {
    return false
  }
  return isAppActive()
}
