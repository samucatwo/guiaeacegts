export const QUICK_VARIABLES = [
  { token: 'ESCOLA', label: 'Escola' },
  { token: 'INEP', label: 'INEP' },
  { token: 'DATA', label: 'Data' },
  { token: 'CHAMADO', label: 'Chamado' },
  { token: 'SUPORTE', label: 'Suporte' },
]

const VARIABLE_PATTERN = /\[([A-Za-zÀ-ÿ0-9_ -]{2,32})\]/g

export function extractNoteVariables(content) {
  if (typeof content !== 'string' || !content) return []
  const seen = new Set()
  const tokens = []

  for (const match of content.matchAll(VARIABLE_PATTERN)) {
    const raw = match[1].trim()
    if (!raw) continue
    const key = raw.toUpperCase()
    if (seen.has(key)) continue
    seen.add(key)
    tokens.push(raw)
  }

  return tokens
}

export function getDefaultVariableValue(token, defaultSupport = '') {
  const normalized = String(token || '').trim().toUpperCase()
  if (normalized === 'DATA') {
    return new Intl.DateTimeFormat('pt-BR').format(new Date())
  }
  if (normalized === 'SUPORTE') {
    return defaultSupport || ''
  }
  return ''
}

export function fillNoteVariables(content, valuesByKey) {
  if (typeof content !== 'string' || !content) return ''
  return content.replace(VARIABLE_PATTERN, (fullMatch, inner) => {
    const key = inner.trim().toUpperCase()
    const replacement = valuesByKey?.[key]
    if (typeof replacement === 'string' && replacement.trim() !== '') {
      return replacement.trim()
    }
    return fullMatch
  })
}
