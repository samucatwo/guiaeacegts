export const APP_VERSION = '1.0.0'
export const APPLIED_UPDATE_STORAGE_KEY = 'eace-applied-update-id'
export const READ_UPDATES_STORAGE_KEY = 'eace-read-update-ids'

export function normalizeVersion(version) {
  return String(version || '')
    .trim()
    .replace(/^v/i, '')
}

export function formatVersionLabel(version) {
  const clean = normalizeVersion(version)
  return clean ? `v${clean}` : `v${APP_VERSION}`
}

export function loadAppliedUpdateId() {
  try {
    return localStorage.getItem(APPLIED_UPDATE_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function saveAppliedUpdateId(id) {
  if (!id) return
  try {
    localStorage.setItem(APPLIED_UPDATE_STORAGE_KEY, String(id))
  } catch {
    // Ignora falhas de persistência em modos restritos do navegador
  }
}

export function loadReadUpdateIds() {
  try {
    const raw = localStorage.getItem(READ_UPDATES_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

export function saveReadUpdateIds(ids) {
  try {
    localStorage.setItem(READ_UPDATES_STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Ignora falhas de persistência em modos restritos do navegador
  }
}

export function cleanReloadQueryParam() {
  if (typeof window === 'undefined') return
  try {
    const url = new URL(window.location.href)
    if (url.searchParams.has('_update')) {
      url.searchParams.delete('_update')
      window.history.replaceState({}, '', url.toString())
    }
  } catch {
    // Ignora se URL API não estiver disponível
  }
}

export function triggerForceReload(version) {
  if (typeof window === 'undefined') return
  try {
    const url = new URL(window.location.href)
    url.searchParams.set('_update', normalizeVersion(version) || String(Date.now()))
    window.location.replace(url.toString())
  } catch {
    window.location.reload()
  }
}
