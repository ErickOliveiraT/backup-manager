import { onAuthStateChanged, signInWithEmailAndPassword, signOut, updatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth'
import type { User } from 'firebase/auth'
import { auth } from './firebase'

export const signIn = (email: string, password: string) => signInWithEmailAndPassword(auth, email, password)

export const logout = () => signOut(auth)

/** ID token atual (o SDK renova sozinho quando está perto de expirar). */
export const getIdToken = async () => (auth.currentUser ? auth.currentUser.getIdToken() : null)

/** Resolve quando o Firebase termina de restaurar a sessão salva. */
export function waitForAuth(): Promise<User | null> {
  return new Promise((resolve) => {
    const off = onAuthStateChanged(auth, (u) => {
      off()
      resolve(u)
    })
  })
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const user = auth.currentUser
  if (!user?.email) throw new Error('Not signed in')
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword))
  await updatePassword(user, newPassword)
}
