import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { createRiApiMiddleware, DEFAULT_BASE_URL } from './chamadosApi.mjs'

function loadEnvFile(filePath) {
  const result = {}
  if (!fs.existsSync(filePath)) return result
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIndex = trimmed.indexOf('=')
    if (eqIndex <= 0) continue
    const key = trimmed.slice(0, eqIndex).trim()
    let value = trimmed.slice(eqIndex + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    result[key] = value
  }
  return result
}

const cwd = process.cwd()
const env = {
  ...loadEnvFile(path.join(cwd, '.env')),
  ...loadEnvFile(path.join(cwd, '.env.local')),
  ...process.env,
}

const port = Number(env.RI_PROXY_PORT || 3031)
const middleware = createRiApiMiddleware({ env })

const server = http.createServer((req, res) => {
  middleware(req, res)
})

server.listen(port, '0.0.0.0', () => {
  console.log(`[RI-PROXY] Servidor ativo em http://localhost:${port}/api/ri/health`)
  console.log(`[RI-PROXY] API de chamados destino: ${env.CHAMADOS_API_URL || DEFAULT_BASE_URL}`)
  console.log(
    `[RI-PROXY] Credenciais no .env: ${env.API_EMAIL && env.API_PASSWORD ? 'SIM' : 'NÃO (use login pela tela)'}`
  )
})
