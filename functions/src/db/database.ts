import { initializeApp, getApps, getApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

if (!getApps().length) {
  initializeApp()
}

// Banco nomeado deste app dentro do projeto Bargrall Apps.
export const APP_ID = 'backup-manager'
const db = getFirestore(getApp(), APP_ID)

// Banco (default): registro de apps do Bargrall Apps (status active/blocked/archived).
export const registryDb = getFirestore(getApp())

export const devicesCol = db.collection('devices')
export const eventsCol = db.collection('events')
export const tasksCol = db.collection('tasks')
export const usersCol = db.collection('users')
