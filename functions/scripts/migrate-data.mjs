// Copia os dados do projeto antigo (backup-manager-2ae79) para o banco nomeado `backup-manager`
// do projeto bargrall-apps. Só LÊ do projeto antigo. Idempotente (pode rodar de novo para trazer eventos novos).
//
// Uso (dentro de functions/):
//   GOOGLE_CLOUD_PROJECT=bargrall-apps node scripts/migrate-data.mjs --map erick.teixeira=erick@exemplo.com          # simulação
//   GOOGLE_CLOUD_PROJECT=bargrall-apps node scripts/migrate-data.mjs --map erick.teixeira=erick@exemplo.com --apply  # grava
//
// Requer: functions/backup-manager-key.json (chave do projeto antigo) e `gcloud auth application-default login`
// com quota project = bargrall-apps. Cada usuário antigo precisa de um --map username=email de uma conta já
// existente no Bargrall Apps; ela ganha o claim `apps: [backup-manager]` e herda api_key e preferências.
import { readFileSync } from 'node:fs'
import { applicationDefault, cert, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'

const APP_ID = 'backup-manager'
const apply = process.argv.includes('--apply')
const maps = {}
process.argv.forEach((a, i, all) => {
  if (a === '--map') {
    const [u, e] = (all[i + 1] ?? '').split('=')
    if (u && e) maps[u] = e
  }
})

const oldApp = initializeApp(
  { credential: cert(JSON.parse(readFileSync('./backup-manager-key.json', 'utf8'))) },
  'old',
)
const newApp = initializeApp({ credential: applicationDefault(), projectId: 'bargrall-apps' }, 'new')
const oldDb = getFirestore(oldApp)
const newDb = getFirestore(newApp, APP_ID)
const hubDb = getFirestore(newApp)
const auth = getAuth(newApp)

console.log(apply ? '== APLICANDO ==' : '== SIMULAÇÃO (use --apply para gravar) ==')

// 1) usuários: antigo -> conta existente do Bargrall Apps
const oldUsers = await oldDb.collection('users').get()
for (const doc of oldUsers.docs) {
  const u = doc.data()
  const email = maps[u.username]
  if (!email) throw new Error(`Sem --map para o usuário "${u.username}"`)
  const account = await auth.getUserByEmail(email)
  const apps = Array.isArray(account.customClaims?.apps) ? account.customClaims.apps : []
  const nextApps = [...new Set([...apps, APP_ID])]
  console.log(`usuário ${u.username} -> ${email} (uid ${account.uid}); apps: [${nextApps}]`)
  if (apply) {
    await auth.setCustomUserClaims(account.uid, { ...(account.customClaims ?? {}), apps: nextApps })
    await newDb.collection('users').doc(account.uid).set(
      {
        api_key: u.api_key,
        notification_preference: u.notification_preference ?? 'none',
        created_at: u.created_at,
        fcm_token: null, // o token FCM é do projeto antigo; o app registra um novo ao abrir
      },
      { merge: true },
    )
    await hubDb.collection('users').doc(account.uid).set(
      { apps: nextApps, updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    )
  }
}

// 2) dados do app (mesmos ids)
for (const col of ['devices', 'tasks', 'events']) {
  const snap = await oldDb.collection(col).get()
  console.log(`${col}: ${snap.size} documentos no projeto antigo`)
  if (!apply) continue
  const writer = newDb.bulkWriter()
  snap.docs.forEach((d) => writer.set(newDb.collection(col).doc(d.id), d.data()))
  await writer.close()
}

// 3) conferência
if (apply) {
  for (const col of ['devices', 'tasks', 'events', 'users']) {
    const n = (await newDb.collection(col).count().get()).data().count
    console.log(`${col}: ${n} no destino`)
  }
}
