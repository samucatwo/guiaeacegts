export const PREFERENCES_STORAGE_KEY = 'eace-analyst-preferences'
export const LAST_VIEW_STORAGE_KEY = 'eace-last-view'

export const DEFAULT_SUPPORTS = [
  'Samuel Amorim',
  'Caio Vilante',
  'Mateus Gomes',
]

export const DEFAULT_PREFERENCES = {
  defaultSupport: '',
  supports: DEFAULT_SUPPORTS,
  density: 'normal',
  fontScale: 'md',
}

export const VIEW_LABELS = {
  inicio: 'Início',
  paralizados: 'Paralisados',
  'reforma-escolar': 'Reforma Escolar',
  'mudanca-endereco': 'Mudança de Endereço',
  'escola-desativada': 'Escola Desativada',
  notas: 'Notas Técnicas',
  timestamp: 'Timestamp Fotográfico',
  'mascara-ri': 'Máscara RI',
  croquis: 'Croquis',
  'topologia-4-1': 'Topologia 4.1',
  'topologia-4-2': 'Topologia 4.2',
  'topologia-5-0': 'Topologia 5.0',
  configuracoes: 'Configurações',
}

const CANONICAL_SUPPORTS_MAP = new Map([
  ['samuel amorim', 'Samuel Amorim'],
  ['caio vilante', 'Caio Vilante'],
  ['mateus gomes', 'Mateus Gomes'],
  ['matheus gomes', 'Mateus Gomes'],
])

const REMOVED_SUPPORTS = new Set(['jose chaves', 'josé chaves'])

export function normalizeAnalystKey(name) {
  return String(name || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase()
}

export function canonicalizeSupportName(name) {
  const trimmed = String(name || '').trim().replace(/\s+/g, ' ')
  if (!trimmed) return ''
  const key = normalizeAnalystKey(trimmed)
  if (REMOVED_SUPPORTS.has(key)) return ''
  return CANONICAL_SUPPORTS_MAP.get(key) ?? trimmed
}

export function loadPreferences() {
  try {
    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_PREFERENCES, supports: [...DEFAULT_SUPPORTS] }
    const parsed = JSON.parse(raw)

    const rawSupports = Array.isArray(parsed?.supports)
      ? parsed.supports
          .map((item) => (typeof item === 'string' ? canonicalizeSupportName(item) : ''))
          .filter(Boolean)
      : []

    const seenKeys = new Set()
    const uniqueSupports = []
    for (const item of rawSupports) {
      const key = normalizeAnalystKey(item)
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      uniqueSupports.push(item)
    }

    const supports = uniqueSupports.length > 0 ? uniqueSupports : [...DEFAULT_SUPPORTS]

    const candidateDefault = canonicalizeSupportName(parsed?.defaultSupport)
    const matchedDefault = supports.find(
      (item) => normalizeAnalystKey(item) === normalizeAnalystKey(candidateDefault)
    )
    const defaultSupport = matchedDefault || ''

    const density = parsed?.density === 'compact' ? 'compact' : 'normal'
    const fontScale = ['sm', 'md', 'lg'].includes(parsed?.fontScale) ? parsed.fontScale : 'md'

    return { defaultSupport, supports, density, fontScale }
  } catch {
    return { ...DEFAULT_PREFERENCES, supports: [...DEFAULT_SUPPORTS] }
  }
}

export function savePreferences(preferences) {
  try {
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences))
  } catch {
    // Ignora falhas de persistência em modos restritos do navegador
  }
}

export function applyDisplayPreferences(preferences) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.density =
    preferences?.density === 'compact' ? 'compact' : 'normal'
  document.documentElement.dataset.fontScale = ['sm', 'md', 'lg'].includes(preferences?.fontScale)
    ? preferences.fontScale
    : 'md'
}

export function loadLastView() {
  try {
    const saved = localStorage.getItem(LAST_VIEW_STORAGE_KEY)
    if (!saved || saved === 'inicio' || !VIEW_LABELS[saved]) return ''
    return saved
  } catch {
    return ''
  }
}

export function saveLastView(viewId) {
  if (!viewId || viewId === 'inicio' || !VIEW_LABELS[viewId]) return
  try {
    localStorage.setItem(LAST_VIEW_STORAGE_KEY, viewId)
  } catch {
    // Ignora falhas de persistência em modos restritos do navegador
  }
}
