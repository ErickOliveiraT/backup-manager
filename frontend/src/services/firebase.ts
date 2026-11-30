import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'

// Config web do projeto Bargrall Apps (a apiKey não é segredo; o acesso é protegido pelo Auth e pela API).
const app = initializeApp({
  apiKey: import.meta.env.VITE_FB_API_KEY,
  authDomain: import.meta.env.VITE_FB_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FB_PROJECT_ID,
  appId: import.meta.env.VITE_FB_APP_ID,
})

export const auth = getAuth(app)
