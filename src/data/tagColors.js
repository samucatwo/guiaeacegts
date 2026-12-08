export const DEFAULT_TAG_COLOR = '#5da9ff'

export const TAG_COLOR_PALETTE = [
  { label: 'Azul', value: '#5da9ff' },
  { label: 'Ciano', value: '#38bdf8' },
  { label: 'Esmeralda', value: '#34d399' },
  { label: 'Lima', value: '#84cc16' },
  { label: 'Âmbar', value: '#f59e0b' },
  { label: 'Laranja', value: '#fb923c' },
  { label: 'Coral', value: '#f87171' },
  { label: 'Rosa', value: '#f472b6' },
  { label: 'Roxo', value: '#a78bfa' },
  { label: 'Ardósia', value: '#94a3b8' },
]

export function normalizeTagColor(color) {
  if (typeof color !== 'string') return DEFAULT_TAG_COLOR
  const trimmed = color.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase()
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase()
  }
  return DEFAULT_TAG_COLOR
}

export function getTagStyle(color) {
  return { '--tag-color': normalizeTagColor(color) }
}

export function getNoteTags(note, tagsById) {
  const seen = new Set()
  const result = []

  if (Array.isArray(note?.note_tags)) {
    for (const link of note.note_tags) {
      const tag = link?.tag ?? (link?.tag_id != null && tagsById ? tagsById.get(String(link.tag_id)) : null)
      if (!tag) continue
      const key = String(tag.id)
      if (seen.has(key)) continue
      seen.add(key)
      result.push(tag)
    }
  }

  if (result.length === 0 && note?.tag_id != null && tagsById) {
    const fallbackTag = tagsById.get(String(note.tag_id))
    if (fallbackTag) result.push(fallbackTag)
  }

  return result
}
