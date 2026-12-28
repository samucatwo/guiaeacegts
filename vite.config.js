import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { createRiApiMiddleware } from './server/chamadosApi.mjs'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [
      react(),
      {
        name: 'eace-ri-api-proxy',
        configureServer(server) {
          server.middlewares.use(createRiApiMiddleware({ env }))
        },
      },
    ],
  }
})
