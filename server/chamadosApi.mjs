import https from 'node:https'
import { URL } from 'node:url'

export const DEFAULT_BASE_URL = 'https://172.16.252.210'
const PAGE_SIZE = 200
const MAX_PAGES = 200
const NETWORK_RETRIES = 2

const insecureAgent = new https.Agent({
  rejectUnauthorized: false,
})

class CookieJar {
  constructor() {
    this.cookies = new Map()
  }

  capture(setCookieHeader) {
    if (!setCookieHeader) return
    const list = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader]
    for (const rawCookie of list) {
      if (typeof rawCookie !== 'string') continue
      const firstPart = rawCookie.split(';')[0]
      const eqIndex = firstPart.indexOf('=')
      if (eqIndex <= 0) continue
      const name = firstPart.slice(0, eqIndex).trim()
      const value = firstPart.slice(eqIndex + 1).trim()
      if (!name) continue
      if (!value) {
        this.cookies.delete(name)
      } else {
        this.cookies.set(name, value)
      }
    }
  }

  hasSessionToken() {
    for (const name of this.cookies.keys()) {
      if (
        name === '__Secure-next-auth.session-token' ||
        name.startsWith('__Secure-next-auth.session-token.') ||
        name === 'next-auth.session-token' ||
        name.startsWith('next-auth.session-token.')
      ) {
        return true
      }
    }
    return false
  }

  toHeader() {
    return Array.from(this.cookies.entries())
      .map(([name, value]) => `${name}=${value}`)
      .join('; ')
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function requestRaw({ url, method = 'GET', headers = {}, body = null, jar, timeoutMs = 25000 }) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url)
    const finalHeaders = { ...headers }

    if (jar) {
      const cookieHeader = jar.toHeader()
      if (cookieHeader) {
        finalHeaders.Cookie = cookieHeader
      }
    }

    if (body != null) {
      finalHeaders['Content-Length'] = Buffer.byteLength(body)
    }

    const req = https.request(
      {
        protocol: parsedUrl.protocol,
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || 443,
        path: `${parsedUrl.pathname}${parsedUrl.search}`,
        method,
        headers: finalHeaders,
        agent: insecureAgent,
        timeout: timeoutMs,
      },
      (res) => {
        if (jar) {
          jar.capture(res.headers['set-cookie'])
        }

        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            contentType: String(res.headers['content-type'] || ''),
            text: Buffer.concat(chunks).toString('utf8'),
          })
        })
      }
    )

    req.on('timeout', () => {
      req.destroy(new Error('Tempo limite excedido ao conectar ao servidor de chamados.'))
    })

    req.on('error', (error) => {
      reject(error)
    })

    if (body != null) {
      req.write(body)
    }
    req.end()
  })
}

async function requestWithRetry(options, retries = NETWORK_RETRIES) {
  let lastError
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await requestRaw(options)
    } catch (error) {
      lastError = error
      if (attempt < retries) {
        await sleep(600 * (attempt + 1))
      }
    }
  }
  throw lastError
}

function isHtmlResponse(res) {
  const ct = (res.contentType || '').toLowerCase()
  const trimmed = (res.text || '').trimStart()
  return ct.includes('text/html') || trimmed.startsWith('<!doctype') || trimmed.startsWith('<html') || trimmed.startsWith('<')
}

export async function loginChamados({ email, password, baseUrl = DEFAULT_BASE_URL, jar }) {
  const normalizedBase = baseUrl.replace(/\/+$/, '')

  if (!email || !password) {
    throw new Error('Informe API_EMAIL e API_PASSWORD (ou faça login no card da Máscara RI).')
  }

  // Passo 1A: obter csrfToken e cookie __Host-next-auth.csrf-token
  const csrfRes = await requestWithRetry({
    url: `${normalizedBase}/api/auth/csrf`,
    method: 'GET',
    headers: { Accept: 'application/json' },
    jar,
  })

  if (csrfRes.status < 200 || csrfRes.status >= 300 || isHtmlResponse(csrfRes)) {
    throw new Error(`Falha ao obter CSRF token (HTTP ${csrfRes.status}). Verifique a rede/VPN.`)
  }

  let csrfData
  try {
    csrfData = JSON.parse(csrfRes.text)
  } catch {
    throw new Error('Resposta inválida ao solicitar CSRF token do sistema de chamados.')
  }

  const csrfToken = csrfData?.csrfToken
  if (!csrfToken) {
    throw new Error('Campo csrfToken não encontrado na resposta de autenticação.')
  }

  // Passo 1B: autenticar via callback/credentials sem seguir redirects
  const formBody = new URLSearchParams({
    email,
    password,
    csrfToken,
    redirect: 'false',
    callbackUrl: `${normalizedBase}/login`,
    json: 'true',
  }).toString()

  const loginRes = await requestWithRetry({
    url: `${normalizedBase}/api/auth/callback/credentials`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: formBody,
    jar,
  })

  if (loginRes.status === 401 || loginRes.status === 403) {
    throw new Error('Credenciais inválidas no sistema de chamados.')
  }

  if (loginRes.status !== 200 && !(loginRes.status === 302 && jar.hasSessionToken())) {
    throw new Error(`Falha no login do sistema de chamados (HTTP ${loginRes.status}).`)
  }

  if (!jar.hasSessionToken()) {
    throw new Error('Credenciais inválidas ou cookie de sessão não retornado pelo servidor.')
  }

  return true
}

function compactActivity(item) {
  return {
    id: item.id ?? '',
    os: item.os ?? '',
    escola: item.escola ?? '',
    inep: item.inep != null ? String(item.inep) : '',
    analistas: item.analistas ?? '',
    devolutivaTecnica: item.devolutivaTecnica ?? '',
    status: item.status ?? '',
    data: item.data ?? '',
  }
}

export async function fetchAllActivities({
  email,
  password,
  baseUrl = DEFAULT_BASE_URL,
  onProgress,
}) {
  const normalizedBase = baseUrl.replace(/\/+$/, '')
  const jar = new CookieJar()

  await loginChamados({ email, password, baseUrl: normalizedBase, jar })

  const consolidated = []
  let page = 1
  let hasMore = true
  let pagesFetched = 0

  while (hasMore && page <= MAX_PAGES) {
    const url = `${normalizedBase}/api/activities?page=${page}&pageSize=${PAGE_SIZE}&includeTotal=false`
    let retriedAuth = false
    let res

    while (true) {
      res = await requestWithRetry({
        url,
        method: 'GET',
        headers: { Accept: 'application/json' },
        jar,
      })

      if ((res.status === 401 || res.status === 403 || isHtmlResponse(res)) && !retriedAuth) {
        console.log(`[RI-API] Sessão expirada na página ${page}. Refazendo login...`)
        await loginChamados({ email, password, baseUrl: normalizedBase, jar })
        retriedAuth = true
        continue
      }
      break
    }

    if (res.status < 200 || res.status >= 300) {
      throw new Error(`Erro ao carregar página ${page} de atividades (HTTP ${res.status}).`)
    }

    if (isHtmlResponse(res)) {
      throw new Error(`Servidor retornou HTML inesperado na página ${page} mesmo após reautenticação.`)
    }

    let payload
    try {
      payload = JSON.parse(res.text)
    } catch {
      throw new Error(`Resposta JSON inválida na página ${page} de atividades.`)
    }

    const items = Array.isArray(payload?.items) ? payload.items : []
    for (const item of items) {
      consolidated.push(compactActivity(item))
    }

    pagesFetched += 1
    hasMore = Boolean(payload?.hasMore)

    console.log(
      `[RI-API] Página ${page} carregada (${items.length} itens | total acumulado: ${consolidated.length})`
    )

    if (onProgress) {
      onProgress({
        page,
        pageItems: items.length,
        totalFetched: consolidated.length,
        hasMore,
      })
    }

    if (!hasMore || items.length === 0) break
    page += 1
  }

  return {
    items: consolidated,
    pages: pagesFetched,
    syncedAt: new Date().toISOString(),
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim()
      if (!raw) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(raw))
      } catch {
        reject(new Error('JSON inválido no corpo da requisição.'))
      }
    })
    req.on('error', reject)
  })
}

function applyCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept')
}

function sendJson(res, status, payload) {
  applyCors(res)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}

export function createRiApiMiddleware({ env = process.env } = {}) {
  const baseUrl = (env.CHAMADOS_API_URL || process.env.CHAMADOS_API_URL || DEFAULT_BASE_URL).replace(
    /\/+$/,
    ''
  )

  return async (req, res, next) => {
    const rawUrl = req.url || ''
    const pathOnly = rawUrl.split('?')[0]

    if (!pathOnly.startsWith('/api/ri/')) {
      if (typeof next === 'function') {
        next()
        return
      }
      sendJson(res, 404, { error: 'Rota não encontrada.' })
      return
    }

    applyCors(res)

    if (req.method === 'OPTIONS') {
      res.statusCode = 204
      res.end()
      return
    }

    const envEmail = (env.API_EMAIL || process.env.API_EMAIL || '').trim()
    const envPassword = env.API_PASSWORD || process.env.API_PASSWORD || ''
    const hasEnvCredentials = Boolean(envEmail && envPassword)

    if (pathOnly === '/api/ri/health' && req.method === 'GET') {
      sendJson(res, 200, {
        ok: true,
        baseUrl,
        hasEnvCredentials,
      })
      return
    }

    if (pathOnly === '/api/ri/login' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req)
        const useEnv = Boolean(body.useEnvCredentials)
        const email = useEnv ? envEmail : String(body.email || envEmail).trim()
        const password = useEnv ? envPassword : String(body.password || envPassword)

        const jar = new CookieJar()
        await loginChamados({ email, password, baseUrl, jar })
        sendJson(res, 200, {
          ok: true,
          email: useEnv ? 'Credenciais do ambiente (.env)' : email,
        })
      } catch (error) {
        sendJson(res, 401, {
          ok: false,
          message: error?.message || 'Não foi possível autenticar no sistema de chamados.',
        })
      }
      return
    }

    if (pathOnly === '/api/ri/sync' && req.method === 'POST') {
      res.statusCode = 200
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
      res.setHeader('Cache-Control', 'no-cache, no-transform')

      const writeLine = (payload) => {
        if (!res.writableEnded) {
          res.write(`${JSON.stringify(payload)}\n`)
        }
      }

      try {
        const body = await readJsonBody(req)
        const useEnv = Boolean(body.useEnvCredentials)
        const email = useEnv ? envEmail : String(body.email || envEmail).trim()
        const password = useEnv ? envPassword : String(body.password || envPassword)

        const result = await fetchAllActivities({
          email,
          password,
          baseUrl,
          onProgress: (info) => writeLine({ type: 'progress', ...info }),
        })

        writeLine({
          type: 'done',
          ...result,
        })
      } catch (error) {
        writeLine({
          type: 'error',
          message: error?.message || 'Erro ao sincronizar atividades do sistema de chamados.',
        })
      } finally {
        if (!res.writableEnded) {
          res.end()
        }
      }
      return
    }

    sendJson(res, 404, { error: 'Endpoint de Máscara RI não encontrado.' })
  }
}
