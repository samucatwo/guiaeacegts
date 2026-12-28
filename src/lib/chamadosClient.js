import { normalizeAnalystKey } from '../data/preferences'

export const RI_AUTH_STORAGE_KEY = 'eace-ri-api-auth'
export const RI_ACTIVITIES_CACHE_KEY = 'eace-ri-activities-cache'

export function getDefaultProxyBase() {
  const configured = import.meta.env.VITE_RI_API_PROXY_URL
  if (configured && typeof configured === 'string') {
    return configured.trim().replace(/\/+$/, '')
  }
  return import.meta.env.DEV ? '/api/ri' : 'http://localhost:3031/api/ri'
}

export function normalizeProxyBase(url) {
  const raw = String(url || '').trim()
  if (!raw) return getDefaultProxyBase()
  return raw.replace(/\/+$/, '')
}

export function loadSavedRiAuth() {
  try {
    const raw = localStorage.getItem(RI_AUTH_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    if (!parsed.useEnvCredentials && (!parsed.email || !parsed.password)) return null
    return {
      email: parsed.email || '',
      password: parsed.password || '',
      useEnvCredentials: Boolean(parsed.useEnvCredentials),
      proxyUrl: normalizeProxyBase(parsed.proxyUrl),
      loggedInAt: parsed.loggedInAt || '',
    }
  } catch {
    return null
  }
}

export function saveRiAuth(auth) {
  try {
    localStorage.setItem(RI_AUTH_STORAGE_KEY, JSON.stringify(auth))
  } catch {
    // Ignora falhas de armazenamento
  }
}

export function clearRiAuth() {
  try {
    localStorage.removeItem(RI_AUTH_STORAGE_KEY)
  } catch {
    // Ignora falhas de armazenamento
  }
}

export function loadHiddenActivitiesCache() {
  try {
    const raw = localStorage.getItem(RI_ACTIVITIES_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.items)) return null
    return {
      items: parsed.items,
      pages: Number(parsed.pages) || 0,
      syncedAt: parsed.syncedAt || '',
    }
  } catch {
    return null
  }
}

export function saveHiddenActivitiesCache(cache) {
  try {
    localStorage.setItem(RI_ACTIVITIES_CACHE_KEY, JSON.stringify(cache))
    return true
  } catch {
    // Pode exceder cota em navegadores restritos; mantém em memória
    return false
  }
}

export function clearHiddenActivitiesCache() {
  try {
    localStorage.removeItem(RI_ACTIVITIES_CACHE_KEY)
  } catch {
    // Ignora falhas de armazenamento
  }
}

export async function checkRiProxyHealth(proxyBase) {
  const base = normalizeProxyBase(proxyBase)
  try {
    const response = await fetch(`${base}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) return { reachable: false, hasEnvCredentials: false }
    const data = await response.json()
    return {
      reachable: Boolean(data?.ok),
      hasEnvCredentials: Boolean(data?.hasEnvCredentials),
      baseUrl: data?.baseUrl || '',
    }
  } catch {
    return { reachable: false, hasEnvCredentials: false }
  }
}

export async function syncActivitiesFromApi({
  email,
  password,
  useEnvCredentials = false,
  proxyBase,
  onProgress,
}) {
  const base = normalizeProxyBase(proxyBase)
  let response

  try {
    response = await fetch(`${base}/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/x-ndjson, application/json',
      },
      body: JSON.stringify({
        email,
        password,
        useEnvCredentials,
      }),
    })
  } catch {
    throw new Error(
      import.meta.env.DEV
        ? 'Não foi possível conectar ao proxy interno (/api/ri/sync).'
        : 'Proxy local offline. Execute "npm run ri-proxy" no computador da rede interna ou ajuste a URL do servidor proxy.'
    )
  }

  if (!response.ok) {
    throw new Error(`Erro HTTP ${response.status} ao sincronizar atividades.`)
  }

  let finalResult = null
  let streamError = null

  const processLine = (line) => {
    const trimmed = line.trim()
    if (!trimmed) return
    let event
    try {
      event = JSON.parse(trimmed)
    } catch {
      return
    }
    if (event.type === 'progress' && onProgress) {
      onProgress(event)
    } else if (event.type === 'done') {
      finalResult = {
        items: Array.isArray(event.items) ? event.items : [],
        pages: Number(event.pages) || 0,
        syncedAt: event.syncedAt || new Date().toISOString(),
      }
    } else if (event.type === 'error') {
      streamError = new Error(event.message || 'Erro retornado pelo servidor de chamados.')
    }
  }

  if (response.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''
      for (const line of lines) {
        processLine(line)
      }
    }
    buffer += decoder.decode()
    if (buffer.trim()) {
      processLine(buffer)
    }
  } else {
    const text = await response.text()
    for (const line of text.split('\n')) {
      processLine(line)
    }
  }

  if (streamError) throw streamError
  if (!finalResult) {
    throw new Error('Sincronização finalizada sem retornar a lista de atividades.')
  }

  return finalResult
}

export function getTodayDateKey() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function extractActivityDateKey(rawDate) {
  if (!rawDate) return ''
  const str = String(rawDate).trim()
  const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})/)
  if (isoMatch) return isoMatch[1]
  const parsed = new Date(str)
  if (Number.isNaN(parsed.getTime())) return ''
  return `${parsed.getUTCFullYear()}-${String(parsed.getUTCMonth() + 1).padStart(2, '0')}-${String(
    parsed.getUTCDate()
  ).padStart(2, '0')}`
}

export function matchesActivityAnalyst(activityAnalistas, targetAnalyst) {
  const targetKey = normalizeAnalystKey(targetAnalyst)
  if (!targetKey) return false
  const raw = String(activityAnalistas || '')
  if (!raw.trim()) return false

  const parts = raw
    .split(/[,;/|]+/)
    .map((part) => normalizeAnalystKey(part))
    .filter(Boolean)

  if (parts.includes(targetKey)) return true
  return normalizeAnalystKey(raw) === targetKey
}

export function filterActivitiesForRIMask(items, { analystName, dateKey = getTodayDateKey() }) {
  if (!Array.isArray(items) || !analystName || !dateKey) return []

  return items
    .filter((item) => {
      const statusOk = normalizeAnalystKey(item?.status) === 'concluido'
      const dateOk = extractActivityDateKey(item?.data) === dateKey
      const analystOk = matchesActivityAnalyst(item?.analistas, analystName)
      return statusOk && dateOk && analystOk
    })
    .map((item) => ({
      id:
        item.id ||
        (typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
      escola: String(item.escola || '').trim(),
      inep: String(item.inep || '').trim(),
      suporte: analystName,
      resolvido: 'SIM',
      devolutiva: String(item.devolutivaTecnica || '').trim(),
      sourceActivityId: item.id || '',
      os: item.os || '',
    }))
}
