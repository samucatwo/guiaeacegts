import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react'
import './mascara-ri.css'

const STORAGE_KEY = 'eace-mascara-ri-entries'
const TOKEN_STORAGE_KEY = 'eace-mascara-ri-token'
const CHAMADOS_API_BASE = 'https://172.16.252.204/api/v1/chamados'
const RI_DIVIDER = '================================================='

const SUPPORT_OPTIONS = [
  'CAIO VILANTE',
  'JOSÉ CHAVES',
  'MATHEUS GOMES',
  'SAMUEL AMORIM',
]

const INITIAL_FORM = {
  escola: '',
  inep: '',
  suporte: '',
  resolvido: 'SIM',
  devolutiva: '',
}

function loadStoredEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function loadStoredToken() {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

function formatRIEntry(entry) {
  const escola = (entry.escola || '').trim().toUpperCase()
  const inep = (entry.inep || '').trim()
  const suporte = (entry.suporte || '').trim().toUpperCase()
  const resolvido = entry.resolvido === 'NÃO' ? 'NÃO' : 'SIM'
  const rawDevolutiva = (entry.devolutiva || '').trim()
  const cleanDevolutiva = rawDevolutiva.replace(/^`+|`+$/g, '').trim()
  const devolutiva = cleanDevolutiva ? `\`${cleanDevolutiva}\`` : '``'

  return [
    escola,
    inep,
    `SUPORTE: ${suporte}`,
    `RESOLVIDO: ${resolvido}`,
    `DEVOLUTIVA DO ATENDIMENTO: ${devolutiva}`,
    RI_DIVIDER,
  ].join('\n')
}

function hasAnyFormInput(form) {
  return Boolean(
    form.escola.trim() ||
      form.inep.trim() ||
      form.suporte.trim() ||
      form.devolutiva.trim()
  )
}

export function MascaraRI() {
  const [form, setForm] = useState(INITIAL_FORM)
  const [entries, setEntries] = useState(loadStoredEntries)
  const [editingId, setEditingId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [copied, setCopied] = useState(false)
  const [chamadoId, setChamadoId] = useState('')
  const [token, setToken] = useState(loadStoredToken)
  const [showToken, setShowToken] = useState(false)
  const [isFetching, setIsFetching] = useState(false)
  const [fetchFeedback, setFetchFeedback] = useState(null)
  const copyTimerRef = useRef(null)

  useEffect(() => {
    try {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
    } catch {
      // Ignora falhas de persistência em modos restritos do navegador
    }
  }, [token])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
    } catch {
      // Ignora falhas de persistência em modos restritos do navegador
    }
  }, [entries])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const isFormDirty = hasAnyFormInput(form)

  const reportText = useMemo(() => {
    if (entries.length > 0) {
      return entries.map(formatRIEntry).join('\n\n')
    }
    if (isFormDirty) {
      return formatRIEntry(form)
    }
    return ''
  }, [entries, form, isFormDirty])

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errorMessage) setErrorMessage('')
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    const trimmed = {
      escola: form.escola.trim(),
      inep: form.inep.trim(),
      suporte: form.suporte.trim(),
      resolvido: form.resolvido === 'NÃO' ? 'NÃO' : 'SIM',
      devolutiva: form.devolutiva.trim(),
    }

    if (!trimmed.escola || !trimmed.inep || !trimmed.suporte || !trimmed.devolutiva) {
      setErrorMessage('Preencha Escola, INEP, Nome do Suporte e Devolutiva antes de adicionar.')
      return
    }

    if (editingId) {
      setEntries((prev) =>
        prev.map((item) => (item.id === editingId ? { ...item, ...trimmed } : item))
      )
      setEditingId(null)
    } else {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      setEntries((prev) => [...prev, { id, ...trimmed }])
    }

    setForm(INITIAL_FORM)
    setChamadoId('')
    setFetchFeedback(null)
    setErrorMessage('')
  }

  const handleFetchChamado = async (event) => {
    event.preventDefault()
    setFetchFeedback(null)
    if (errorMessage) setErrorMessage('')

    const trimmedId = chamadoId.trim()
    const cleanToken = token.trim().replace(/^Bearer\s+/i, '').trim()

    if (!trimmedId) {
      setFetchFeedback({
        type: 'error',
        message: 'Informe o ID do chamado para realizar a busca.',
      })
      return
    }

    if (!cleanToken) {
      setFetchFeedback({
        type: 'error',
        message: 'Informe o Token (Bearer) para autenticar a requisição.',
      })
      return
    }

    setIsFetching(true)
    try {
      const response = await fetch(`${CHAMADOS_API_BASE}/${encodeURIComponent(trimmedId)}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${cleanToken}`,
          Accept: 'application/json',
        },
      })

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          setFetchFeedback({
            type: 'error',
            message: `Token inválido ou expirado (HTTP ${response.status}). Verifique o Bearer token.`,
          })
          return
        }

        if (response.status === 404) {
          setFetchFeedback({
            type: 'error',
            message: `Chamado #${trimmedId} não encontrado (HTTP 404).`,
          })
          return
        }

        let apiDetail = ''
        try {
          const errData = await response.json()
          apiDetail = errData?.message || errData?.detail || errData?.error || ''
        } catch {
          apiDetail = ''
        }

        setFetchFeedback({
          type: 'error',
          message: apiDetail || `Erro ao consultar o chamado (HTTP ${response.status}).`,
        })
        return
      }

      const data = await response.json()
      const payload = data?.data ?? data?.chamado ?? data ?? {}

      const escola = payload.escola_nome != null ? String(payload.escola_nome).trim() : ''
      const inep = payload.escola_inep != null ? String(payload.escola_inep).trim() : ''
      const devolutiva =
        payload.ultima_nota_texto != null ? String(payload.ultima_nota_texto).trim() : ''

      setForm((prev) => ({
        ...prev,
        escola,
        inep,
        devolutiva,
      }))

      const missing = []
      if (!escola) missing.push('Escola')
      if (!inep) missing.push('INEP')
      if (!devolutiva) missing.push('Devolutiva')

      setFetchFeedback({
        type: 'success',
        message:
          missing.length === 0
            ? `Chamado #${trimmedId} importado! Escola, INEP e Devolutiva preenchidos automaticamente.`
            : `Chamado #${trimmedId} importado! Campos sem retorno na API: ${missing.join(', ')}.`,
      })
    } catch {
      setFetchFeedback({
        type: 'error',
        message:
          'Não foi possível conectar à API (172.16.252.204). Verifique a conexão com a rede/VPN, se o certificado HTTPS foi aceito no navegador ou se o CORS está liberado.',
      })
    } finally {
      setIsFetching(false)
    }
  }

  const handleClearForm = () => {
    setForm(INITIAL_FORM)
    setEditingId(null)
    setErrorMessage('')
  }

  const handleEditEntry = (entry) => {
    setForm({
      escola: entry.escola || '',
      inep: entry.inep || '',
      suporte: (entry.suporte || '').trim().toUpperCase(),
      resolvido: entry.resolvido === 'NÃO' ? 'NÃO' : 'SIM',
      devolutiva: entry.devolutiva || '',
    })
    setEditingId(entry.id)
    setErrorMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleRemoveEntry = (id) => {
    setEntries((prev) => prev.filter((item) => item.id !== id))
    if (editingId === id) {
      setEditingId(null)
      setForm(INITIAL_FORM)
    }
  }

  const handleClearAllEntries = () => {
    setEntries([])
    setEditingId(null)
    setCopied(false)
  }

  const handleCopyReport = async () => {
    if (!reportText) return

    let success = false
    try {
      await navigator.clipboard.writeText(reportText)
      success = true
    } catch {
      try {
        const textarea = document.createElement('textarea')
        textarea.value = reportText
        textarea.setAttribute('readonly', '')
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        success = document.execCommand('copy')
        document.body.removeChild(textarea)
      } catch {
        success = false
      }
    }

    if (success) {
      setCopied(true)
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
      copyTimerRef.current = setTimeout(() => setCopied(false), 2400)
    }
  }

  return (
    <div className="mascara-page">
      <header className="mascara-heading">
        <div className="mascara-intro">
          <div className="mascara-title-icon">
            <FileText size={22} />
          </div>
          <div>
            <span className="eyebrow">
              <span className="eyebrow-line" /> Relatório de atendimento
            </span>
            <h1>Máscara RI</h1>
            <p>
              Preencha os dados do atendimento para gerar a máscara padronizada, adicionar múltiplos
              registros em sequência e copiar o relatório completo.
            </p>
          </div>
        </div>

        <div className="mascara-count-badge">
          <FileText size={14} />
          <span>
            {entries.length === 0
              ? 'Nenhum atendimento na lista'
              : entries.length === 1
              ? '1 atendimento adicionado'
              : `${entries.length} atendimentos adicionados`}
          </span>
        </div>
      </header>

      <div className="mascara-workspace">
        <section className="mascara-card" aria-label="Formulário da Máscara RI">
          <div className="mascara-card-header">
            <div>
              <span className="eyebrow">
                {editingId ? 'Editando atendimento' : 'Novo atendimento'}
              </span>
              <h2>{editingId ? 'Atualizar registro na lista' : 'Dados do atendimento'}</h2>
            </div>
          </div>

          <form className="mascara-api-box" onSubmit={handleFetchChamado}>
            <div className="mascara-api-header">
              <span className="eyebrow">Importar dados via API</span>
            </div>

            <div className="mascara-api-grid">
              <label className="mascara-field">
                <span>ID do Chamado</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={chamadoId}
                  onChange={(event) => {
                    setChamadoId(event.target.value)
                    if (fetchFeedback) setFetchFeedback(null)
                  }}
                  placeholder="Ex.: 12345"
                />
              </label>

              <label className="mascara-field">
                <span>Token</span>
                <div className="mascara-token-input">
                  <input
                    type={showToken ? 'text' : 'password'}
                    autoComplete="off"
                    value={token}
                    onChange={(event) => {
                      setToken(event.target.value)
                      if (fetchFeedback) setFetchFeedback(null)
                    }}
                    placeholder="Cole o Bearer token..."
                  />
                  <button
                    type="button"
                    className="mascara-token-toggle"
                    onClick={() => setShowToken((prev) => !prev)}
                    aria-label={showToken ? 'Ocultar token' : 'Mostrar token'}
                    title={showToken ? 'Ocultar token' : 'Mostrar token'}
                  >
                    {showToken ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              <button type="submit" className="mascara-api-btn" disabled={isFetching}>
                {isFetching ? (
                  <Loader2 size={15} className="mascara-spin" />
                ) : (
                  <Search size={15} />
                )}
                <span>{isFetching ? 'Buscando...' : 'Buscar chamado'}</span>
              </button>
            </div>

            {fetchFeedback && (
              <div
                className={
                  fetchFeedback.type === 'success' ? 'mascara-success' : 'mascara-error'
                }
                role={fetchFeedback.type === 'error' ? 'alert' : 'status'}
              >
                {fetchFeedback.type === 'success' ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <AlertCircle size={16} />
                )}
                <span>{fetchFeedback.message}</span>
              </div>
            )}
          </form>

          <form className="mascara-form" onSubmit={handleSubmit}>
            <label className="mascara-field">
              <span>Escola</span>
              <input
                type="text"
                value={form.escola}
                onChange={(event) => updateField('escola', event.target.value)}
                placeholder="Ex.: AREIAO I E M C EI EF"
              />
            </label>

            <div className="mascara-row-2">
              <label className="mascara-field">
                <span>INEP</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.inep}
                  onChange={(event) => updateField('inep', event.target.value)}
                  placeholder="Ex.: 41036743"
                />
              </label>

              <label className="mascara-field">
                <span>Nome do Suporte</span>
                <select
                  value={form.suporte}
                  onChange={(event) => updateField('suporte', event.target.value)}
                >
                  <option value="">Selecione o suporte...</option>
                  {form.suporte && !SUPPORT_OPTIONS.includes(form.suporte) && (
                    <option value={form.suporte}>{form.suporte}</option>
                  )}
                  {SUPPORT_OPTIONS.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mascara-field">
              <span>Resolvido</span>
              <div className="mascara-toggle-group" role="group" aria-label="Atendimento resolvido">
                <button
                  type="button"
                  className={`mascara-toggle-btn is-yes ${
                    form.resolvido === 'SIM' ? 'is-selected' : ''
                  }`}
                  onClick={() => updateField('resolvido', 'SIM')}
                  aria-pressed={form.resolvido === 'SIM'}
                >
                  {form.resolvido === 'SIM' && <Check size={15} />}
                  SIM
                </button>

                <button
                  type="button"
                  className={`mascara-toggle-btn is-no ${
                    form.resolvido === 'NÃO' ? 'is-selected' : ''
                  }`}
                  onClick={() => updateField('resolvido', 'NÃO')}
                  aria-pressed={form.resolvido === 'NÃO'}
                >
                  {form.resolvido === 'NÃO' && <Check size={15} />}
                  NÃO
                </button>
              </div>
            </div>

            <label className="mascara-field">
              <span>Devolutiva do Atendimento</span>
              <textarea
                value={form.devolutiva}
                onChange={(event) => updateField('devolutiva', event.target.value)}
                placeholder="Ex.: Identificamos que o Access Point estava inoperante. Após retirar o equipamento da parede..."
              />
            </label>

            {errorMessage && (
              <div className="mascara-error" role="alert">
                <AlertCircle size={16} />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="mascara-form-actions">
              <button type="submit" className="mascara-primary-btn">
                {editingId ? <Check size={15} /> : <Plus size={15} />}
                <span>{editingId ? 'Salvar alterações' : 'Adicionar ao relatório'}</span>
              </button>

              {(isFormDirty || editingId) && (
                <button
                  type="button"
                  className="mascara-secondary-btn"
                  onClick={handleClearForm}
                >
                  <RotateCcw size={14} />
                  <span>{editingId ? 'Cancelar edição' : 'Limpar campos'}</span>
                </button>
              )}
            </div>
          </form>
        </section>

        <section
          className="mascara-card mascara-preview-card"
          aria-label="Prévia do relatório gerado"
        >
          <div className="mascara-card-header">
            <div>
              <span className="eyebrow">Saída formatada</span>
              <h2>Relatório para envio</h2>
            </div>

            <div className="mascara-preview-meta">
              <span className="mascara-status-pill">
                {entries.length > 0
                  ? `${entries.length} ${entries.length === 1 ? 'registro' : 'registros'}`
                  : isFormDirty
                  ? 'Prévia atual'
                  : 'Aguardando dados'}
              </span>

              <button
                type="button"
                className={`mascara-copy-btn ${copied ? 'is-copied' : ''}`}
                onClick={handleCopyReport}
                disabled={!reportText}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                <span>{copied ? 'Copiado!' : 'Copiar relatório'}</span>
              </button>
            </div>
          </div>

          {reportText ? (
            <pre className="mascara-output">{reportText}</pre>
          ) : (
            <div className="mascara-output-empty">
              Preencha os campos ao lado para visualizar o texto formatado ou adicione um ou mais
              atendimentos para montar o relatório completo.
            </div>
          )}

          {entries.length > 0 && isFormDirty && !editingId && (
            <div className="mascara-draft-hint">
              <AlertCircle size={15} />
              <span>
                Você tem um atendimento preenchido no formulário que ainda não foi adicionado ao
                relatório. Clique em “Adicionar ao relatório” para incluí-lo.
              </span>
            </div>
          )}
        </section>
      </div>

      {entries.length > 0 && (
        <section className="mascara-entries-section" aria-label="Atendimentos adicionados">
          <div className="mascara-entries-header">
            <div>
              <span className="eyebrow">Itens acumulados</span>
              <h2>Atendimentos no relatório ({entries.length})</h2>
            </div>

            <button
              type="button"
              className="mascara-secondary-btn"
              onClick={handleClearAllEntries}
            >
              <Trash2 size={14} />
              <span>Limpar relatório</span>
            </button>
          </div>

          <div className="mascara-entries-list">
            {entries.map((entry, index) => (
              <article
                key={entry.id}
                className={`mascara-entry-item ${editingId === entry.id ? 'is-editing' : ''}`}
              >
                <div className="mascara-entry-body">
                  <div className="mascara-entry-top">
                    <span className="mascara-entry-index">
                      #{String(index + 1).padStart(2, '0')}
                    </span>
                    <strong className="mascara-entry-school">
                      {entry.escola.toUpperCase()}
                    </strong>
                    <span
                      className={`mascara-entry-badge ${
                        entry.resolvido === 'NÃO' ? 'is-no' : 'is-yes'
                      }`}
                    >
                      RESOLVIDO: {entry.resolvido}
                    </span>
                  </div>

                  <div className="mascara-entry-meta">
                    INEP: {entry.inep} · SUPORTE: {entry.suporte.toUpperCase()}
                  </div>

                  <p className="mascara-entry-devolutiva">{entry.devolutiva}</p>
                </div>

                <div className="mascara-entry-actions">
                  <button
                    type="button"
                    className="mascara-icon-btn"
                    onClick={() => handleEditEntry(entry)}
                    aria-label={`Editar ${entry.escola}`}
                  >
                    <Pencil size={13} />
                    <span>Editar</span>
                  </button>

                  <button
                    type="button"
                    className="mascara-icon-btn is-danger"
                    onClick={() => handleRemoveEntry(entry.id)}
                    aria-label={`Remover ${entry.escola}`}
                  >
                    <Trash2 size={13} />
                    <span>Remover</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
