import { v4 as uuidv4 } from 'uuid'
import { usersCol } from '../db/database.js'
import type { User } from '../types.js'

function docToUser(id: string, data: FirebaseFirestore.DocumentData): User {
  return { id, ...data } as User
}

export async function findUserByApiKey(apiKey: string): Promise<User | null> {
  const snap = await usersCol.where('api_key', '==', apiKey).limit(1).get()
  if (snap.empty) return null
  const doc = snap.docs[0]
  return docToUser(doc.id, doc.data())
}

/** O documento é indexado pelo uid do Firebase Auth e criado no primeiro acesso. */
export async function getOrCreateUser(uid: string): Promise<User> {
  const ref = usersCol.doc(uid)
  const doc = await ref.get()
  if (doc.exists) return docToUser(doc.id, doc.data()!)
  const data = {
    api_key: uuidv4(),
    created_at: new Date().toISOString(),
    notification_preference: 'none' as const,
    fcm_token: null,
  }
  await ref.set(data)
  return docToUser(uid, data)
}

export async function regenerateApiKey(userId: string): Promise<string> {
  const newKey = uuidv4()
  await usersCol.doc(userId).set({ api_key: newKey }, { merge: true })
  return newKey
}

export async function updateNotificationPreference(
  userId: string,
  pref: User['notification_preference']
): Promise<void> {
  await usersCol.doc(userId).set({ notification_preference: pref }, { merge: true })
}

export async function updateFcmToken(userId: string, token: string): Promise<void> {
  await usersCol.doc(userId).set({ fcm_token: token }, { merge: true })
}

export async function getUsersWithFcmToken(): Promise<User[]> {
  const snap = await usersCol.get()
  return snap.docs
    .map((d) => docToUser(d.id, d.data()))
    .filter((u) => u.fcm_token && u.notification_preference !== 'none')
}
