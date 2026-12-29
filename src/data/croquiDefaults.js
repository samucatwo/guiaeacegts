export const CROQUI_STORAGE_KEY = 'eace-croqui-draft-v1'

export const CANVAS_WIDTH = 1200
export const CANVAS_HEIGHT = 820
export const HEADER_HEIGHT = 96

export const GRID_SIZE = 10
export const SNAP_THRESHOLD = 10
export const MIN_ROOM_SIZE = 32

export const ROOM_PRESETS = [
  'Sala',
  'WC',
  'Despensa',
  'Secretaria',
  'Diretoria',
  'Cozinha',
  'Corredor',
  'Pátio',
  'Refeitório',
  'Biblioteca',
  'Laboratório',
  'Entrada',
]

export const RACK_LABEL_POSITIONS = [
  { id: 'right', label: 'Direita' },
  { id: 'left', label: 'Esquerda' },
  { id: 'top', label: 'Acima' },
  { id: 'bottom', label: 'Abaixo' },
  { id: 'inside', label: 'Dentro' },
]

export const INITIAL_META = {
  escola: '',
  inep: '',
  complemento: '',
}

export const INITIAL_BG = {
  src: '',
  opacity: 38,
  rotation: 0,
  scale: 100,
  offsetX: 0,
  offsetY: 0,
  locked: false,
  visible: true,
}

export const INITIAL_SETTINGS = {
  strokeWidth: 5,
  snapEnabled: true,
  gridEnabled: true,
  autoCrop: true,
}

let idCounter = 0

export function createId(prefix = 'item') {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter}-${Math.random().toString(36).slice(2, 6)}`
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

export function snapValueToCandidates(value, candidates, threshold = SNAP_THRESHOLD) {
  let best = null
  let bestDist = threshold + 1

  for (const candidate of candidates) {
    const dist = Math.abs(value - candidate)
    if (dist <= threshold && dist < bestDist) {
      best = candidate
      bestDist = dist
    }
  }

  if (best !== null) {
    return { snapped: best, guide: best }
  }
  return { snapped: value, guide: null }
}

function collectRoomCandidates(otherRooms) {
  const xCandidates = []
  const yCandidates = []

  for (const room of otherRooms) {
    if (room.type !== 'room') continue
    xCandidates.push(room.x, room.x + room.width, room.x + room.width / 2)
    yCandidates.push(room.y, room.y + room.height, room.y + room.height / 2)
  }

  return { xCandidates, yCandidates }
}

export function snapRectMove(rect, otherRooms, { snapEnabled = true, gridEnabled = true } = {}) {
  let nextX = rect.x
  let nextY = rect.y
  const guides = []

  if (snapEnabled) {
    const { xCandidates, yCandidates } = collectRoomCandidates(otherRooms)

    // Prioriza alinhamento de bordas (paredes grudadas) sobre centro
    const xEdges = [
      { value: rect.x, offset: 0 },
      { value: rect.x + rect.width, offset: rect.width },
      { value: rect.x + rect.width / 2, offset: rect.width / 2 },
    ]
    let bestX = null
    for (const edge of xEdges) {
      const result = snapValueToCandidates(edge.value, xCandidates, SNAP_THRESHOLD)
      if (result.guide !== null) {
        const dist = Math.abs(edge.value - result.guide)
        if (!bestX || dist < bestX.dist) {
          bestX = { dist, target: result.guide - edge.offset, guide: result.guide }
        }
      }
    }

    const yEdges = [
      { value: rect.y, offset: 0 },
      { value: rect.y + rect.height, offset: rect.height },
      { value: rect.y + rect.height / 2, offset: rect.height / 2 },
    ]
    let bestY = null
    for (const edge of yEdges) {
      const result = snapValueToCandidates(edge.value, yCandidates, SNAP_THRESHOLD)
      if (result.guide !== null) {
        const dist = Math.abs(edge.value - result.guide)
        if (!bestY || dist < bestY.dist) {
          bestY = { dist, target: result.guide - edge.offset, guide: result.guide }
        }
      }
    }

    if (bestX) {
      nextX = bestX.target
      guides.push({ axis: 'x', value: bestX.guide })
    } else if (gridEnabled) {
      nextX = Math.round(rect.x / GRID_SIZE) * GRID_SIZE
    }

    if (bestY) {
      nextY = bestY.target
      guides.push({ axis: 'y', value: bestY.guide })
    } else if (gridEnabled) {
      nextY = Math.round(rect.y / GRID_SIZE) * GRID_SIZE
    }
  } else if (gridEnabled) {
    nextX = Math.round(rect.x / GRID_SIZE) * GRID_SIZE
    nextY = Math.round(rect.y / GRID_SIZE) * GRID_SIZE
  }

  return { x: nextX, y: nextY, guides }
}

export function snapRectEdge(value, otherRooms, axis, { snapEnabled = true, gridEnabled = true } = {}) {
  if (snapEnabled) {
    const { xCandidates, yCandidates } = collectRoomCandidates(otherRooms)
    const candidates = axis === 'x' ? xCandidates : yCandidates
    const result = snapValueToCandidates(value, candidates, SNAP_THRESHOLD)
    if (result.guide !== null) {
      return { value: result.snapped, guide: result.guide }
    }
  }
  if (gridEnabled) {
    return { value: Math.round(value / GRID_SIZE) * GRID_SIZE, guide: null }
  }
  return { value, guide: null }
}

export function snapPoint(x, y, otherRooms, { snapEnabled = true, gridEnabled = true } = {}) {
  const sx = snapRectEdge(x, otherRooms, 'x', { snapEnabled, gridEnabled })
  const sy = snapRectEdge(y, otherRooms, 'y', { snapEnabled, gridEnabled })
  const guides = []
  if (sx.guide !== null) guides.push({ axis: 'x', value: sx.guide })
  if (sy.guide !== null) guides.push({ axis: 'y', value: sy.guide })
  return { x: sx.value, y: sy.value, guides }
}

export function hasCroquiHeader(meta) {
  return Boolean(
    String(meta?.escola || '').trim() ||
      String(meta?.inep || '').trim() ||
      String(meta?.complemento || '').trim()
  )
}

export function buildCroquiFileName(meta, extension = 'png') {
  const cleanExt = String(extension || 'png').replace(/^\./, '').toLowerCase()
  const sanitize = (str) =>
    String(str || '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .toUpperCase()

  const inep = sanitize(meta?.inep)
  const escola = sanitize(meta?.escola).slice(0, 40)

  const parts = ['CROQUI']
  if (inep) parts.push(inep)
  if (escola) parts.push(escola)
  if (parts.length === 1) parts.push('EACE')

  return `${parts.join('_')}.${cleanExt}`
}

export function loadCroquiDraft() {
  try {
    const raw = localStorage.getItem(CROQUI_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null

    const meta = {
      ...INITIAL_META,
      ...(parsed.meta && typeof parsed.meta === 'object' ? parsed.meta : {}),
    }
    const items = Array.isArray(parsed.items) ? parsed.items : []
    const settings = {
      ...INITIAL_SETTINGS,
      ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
    }

    return { meta, items, settings }
  } catch {
    return null
  }
}

export function saveCroquiDraft({ meta, items, settings }) {
  try {
    const payload = {
      meta: {
        escola: String(meta?.escola || ''),
        inep: String(meta?.inep || ''),
        complemento: String(meta?.complemento || ''),
      },
      items: Array.isArray(items) ? items : [],
      settings: {
        strokeWidth: Number(settings?.strokeWidth) || INITIAL_SETTINGS.strokeWidth,
        snapEnabled: Boolean(settings?.snapEnabled),
        gridEnabled: Boolean(settings?.gridEnabled),
        autoCrop: Boolean(settings?.autoCrop),
      },
      updatedAt: new Date().toISOString(),
    }
    localStorage.setItem(CROQUI_STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Ignora falhas de persistência em modos restritos do navegador
  }
}
