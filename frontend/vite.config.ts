import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Em produção o Hosting faz o rewrite /api/** -> bmApi. No `npm run dev` o Vite faz o mesmo papel via proxy.
  // Para usar o emulador: VITE_DEV_API_TARGET=http://127.0.0.1:5001/bargrall-apps/southamerica-east1/bmApi
  const apiTarget = env.VITE_DEV_API_TARGET || 'https://bargrall-apps-backup-manager.web.app'

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': { target: apiTarget, changeOrigin: true },
      },
    },
  }
})
