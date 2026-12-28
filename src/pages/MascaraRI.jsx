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
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings2,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { DEFAULT_SUPPORTS, canonicalizeSupportName, normalizeAnalystKey } from '../data/preferences'
import {
  checkRiProxyHealth,
  clearHiddenActivitiesCache,
  clearRiAuth,
  filterActivitiesForRIMask,
  getDefaultProxyBase,
  getTodayDateKey,
  loadHiddenActivitiesCache,
  loadSavedRiAuth,
  normalizeProxyBase,
  saveHiddenActivitiesCache,
  saveRiAuth,
  syncActivitiesFromApi,
} from '../lib/chamadosClient'
import './mascara-ri.css'

const STORAGE_KEY = 'eace-mascara-ri-entries'
const RI_DIVIDER = '================================================='

const BASE_FORM = {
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
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((item) => {
        const cleanSupport = canonicalizeSupportName(item?.suporte)
        return {
          ...item,
          suporte: cleanSupport || item?.suporte || '',
        }
      })
      .filter(Boolean)
  } catch {
    return []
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

function hasAnyFormInput(form, defaultSupport = '') {
  return Boolean(
    form.escola.trim() ||
      form.inep.trim() ||
      (form.suporte.trim() &&
        normalizeAnalystKey(form.suporte) !== normalizeAnalystKey(defaultSupport)) ||
      form.devolutiva.trim()
  )
}

function formatSyncTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatBrDate(dateKey) {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey
  const [year, month, day] = dateKey.split('-')
  return `${day}/${month}/${year}`
}

export function MascaraRI({ preferences }) {
  const supportOptions = preferences?.supports?.length ? preferences.supports : DEFAULT_SUPPORTS
  const defaultSupport = preferences?.defaultSupport || ''

  const [form, setForm] = useState(() => ({
    ...BASE_FORM,
    suporte: defaultSupport,
  }))
  const [entries, setEntries] = useState(loadStoredEntries)
  const [editingId, setEditingId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef(null)

  // Estado da integração automática com a API de chamados (atividades ficam ocultas)
  const [savedAuth, setSavedAuth] = useState(loadSavedRiAuth)
  const [hiddenCache, setHiddenCache] = useState(loadHiddenActivitiesCache)
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [proxyUrl, setProxyUrl] = useState(() => loadSavedRiAuth()?.proxyUrl || getDefaultProxyBase())
  const [showProxySettings, setShowProxySettings] = useState(false)
  const [proxyHealth, setProxyHealth] = useState({ reachable: null, hasEnvCredentials: false })
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncProgress, setSyncProgress] = useState(null)
  const [syncFeedback, setSyncFeedback] = useState(null)
  const [targetAnalyst, setTargetAnalyst] = useState(defaultSupport || supportOptions[0] || '')
  const [targetDate, setTargetDate] = useState(getTodayDateKey)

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

  useEffect(() => {
    let active = true

    async function checkProxy() {
      const result = await checkRiProxyHealth(proxyUrl)
      if (!active) return
      setProxyHealth(result)
    }

    checkProxy()
    return () => {
      active = false
    }
  }, [proxyUrl])

  const effectiveAnalyst = defaultSupport || targetAnalyst || supportOptions[0] || ''
  const isFormDirty = hasAnyFormInput(form, defaultSupport)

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

  const runSync = async ({ email, password, useEnvCredentials = false, activeProxyUrl }) => {
    const normalizedProxy = normalizeProxyBase(activeProxyUrl)
    setIsSyncing(true)
    setSyncFeedback(null)
    setSyncProgress({ page: 0, totalFetched: 0 })

    try {
      const result = await syncActivitiesFromApi({
        email,
        password,
        useEnvCredentials,
        proxyBase: normalizedProxy,
        onProgress: (info) => {
          setSyncProgress({
            page: info.page,
            totalFetched: info.totalFetched,
          })
        },
      })

      const authRecord = {
        email: useEnvCredentials ? '' : email,
        password: useEnvCredentials ? '' : password,
        useEnvCredentials,
        proxyUrl: normalizedProxy,
        loggedInAt: new Date().toISOString(),
      }

      saveRiAuth(authRecord)
      setSavedAuth(authRecord)
      setHiddenCache(result)
      const persisted = saveHiddenActivitiesCache(result)
      setLoginPassword('')

      setSyncFeedback({
        type: 'success',
        message: persisted
          ? `Base sincronizada em segundo plano (${result.pages} páginas). Clique em "Gerar máscara automática".`
          : `Base sincronizada em memória nesta sessão (${result.pages} páginas). Clique em "Gerar máscara automática".`,
      })
      return result
    } catch (error) {
      setSyncFeedback({
        type: 'error',
        message: error?.message || 'Não foi possível sincronizar os chamados.',
      })
      return null
    } finally {
      setIsSyncing(false)
      setSyncProgress(null)
    }
  }

  const handleLoginAndSync = async (event) => {
    event.preventDefault()
    const cleanEmail = loginEmail.trim()
    if (!cleanEmail || !loginPassword) {
      setSyncFeedback({
        type: 'error',
        message: 'Informe e-mail e senha do sistema de chamados para conectar.',
      })
      return
    }

    await runSync({
      email: cleanEmail,
      password: loginPassword,
      useEnvCredentials: false,
      activeProxyUrl: proxyUrl,
    })
  }

  const handleUseEnvCredentials = async () => {
    await runSync({
      email: '',
      password: '',
      useEnvCredentials: true,
      activeProxyUrl: proxyUrl,
    })
  }

  const handleRefreshSync = async () => {
    if (!savedAuth) return
    await runSync({
      email: savedAuth.email,
      password: savedAuth.password,
      useEnvCredentials: savedAuth.useEnvCredentials,
      activeProxyUrl: proxyUrl || savedAuth.proxyUrl,
    })
  }

  const handleLogoutApi = () => {
    clearRiAuth()
    clearHiddenActivitiesCache()
    setSavedAuth(null)
    setHiddenCache(null)
    setSyncFeedback(null)
    setLoginPassword('')
  }

  const handleGenerateAutomaticMask = async () => {
    if (!effectiveAnalyst) {
      setSyncFeedback({
        type: 'error',
        message: 'Selecione um analista (ou configure seu Suporte padrão em Configurações).',
      })
      return
    }

    let sourceItems = hiddenCache?.items
    if (!sourceItems || sourceItems.length === 0) {
      if (!savedAuth) {
        setSyncFeedback({
          type: 'error',
          message: 'Faça login no sistema de chamados primeiro para carregar as atividades.',
        })
        return
      }
      const synced = await runSync({
        email: savedAuth.email,
        password: savedAuth.password,
        useEnvCredentials: savedAuth.useEnvCredentials,
        activeProxyUrl: proxyUrl || savedAuth.proxyUrl,
      })
      if (!synced) return
      sourceItems = synced.items
    }

    const generated = filterActivitiesForRIMask(sourceItems, {
      analystName: effectiveAnalyst,
      dateKey: targetDate,
    })

    if (generated.length === 0) {
      setSyncFeedback({
        type: 'error',
        message: `Nenhuma atividade concluída encontrada para ${effectiveAnalyst} em ${formatBrDate(targetDate)}.`,
      })
      return
    }

    setEntries(generated)
    setEditingId(null)
    setForm({ ...BASE_FORM, suporte: defaultSupport })
    setErrorMessage('')
    setCopied(false)

    setSyncFeedback({
      type: 'success',
      message: `Máscara gerada com ${generated.length} atividade${generated.length > 1 ? 's' : ''} concluída${generated.length > 1 ? 's' : ''} de ${effectiveAnalyst} (${formatBrDate(targetDate)}).`,
    })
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

    setForm({ ...BASE_FORM, suporte: defaultSupport })
    setErrorMessage('')
  }

  const handleClearForm = () => {
    setForm({ ...BASE_FORM, suporte: defaultSupport })
    setEditingId(null)
    setErrorMessage('')
  }

  const handleEditEntry = (entry) => {
    const cleanSupport = canonicalizeSupportName(entry.suporte)
    const matched = supportOptions.find(
      (opt) => normalizeAnalystKey(opt) === normalizeAnalystKey(cleanSupport || entry.suporte)
    )
    setForm({
      escola: entry.escola || '',
      inep: entry.inep || '',
      suporte: matched || cleanSupport || entry.suporte || '',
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
      setForm({ ...BASE_FORM, suporte: defaultSupport })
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
              Sincronize as atividades concluídas diretamente da API de chamados para gerar a
              máscara automaticamente ou adicione atendimentos manualmente.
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

      {/* CARD DE INTEGRAÇÃO AUTOMÁTICA COM A API DE CHAMADOS */}
      <section className="mascara-card mascara-sync-card" aria-label="Integração automática de RI">
        <div className="mascara-card-header">
          <div>
            <span className="eyebrow">
              <Sparkles size={11} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
              Automação via API
            </span>
            <h2>
              {savedAuth
                ? 'Sincronização automática conectada'
                : 'Conectar ao sistema de chamados'}
            </h2>
          </div>

          <div className="mascara-sync-header-actions">
            {savedAuth && (
              <span className="mascara-conn-pill is-online">
                <span className="mascara-conn-dot" aria-hidden="true" />
                {savedAuth.useEnvCredentials ? 'Credenciais .env' : savedAuth.email}
              </span>
            )}
            {proxyHealth.reachable === false && (
              <span className="mascara-conn-pill is-offline">Proxy offline</span>
            )}
            <button
              type="button"
              className="mascara-icon-btn"
              onClick={() => setShowProxySettings((prev) => !prev)}
              title="Configurar URL do servidor proxy"
            >
              <Settings2 size={13} />
              <span>Proxy</span>
            </button>
          </div>
        </div>

        {showProxySettings && (
          <div className="mascara-proxy-box">
            <label className="mascara-field">
              <span>URL do Proxy da API</span>
              <input
                type="text"
                value={proxyUrl}
                onChange={(event) => setProxyUrl(event.target.value)}
                placeholder="/api/ri ou http://localhost:3031/api/ri"
              />
            </label>
            <small className="mascara-sync-hint">
              Em desenvolvimento (`npm run dev`), use <code>/api/ri</code>. Ao acessar pela Vercel,
              inicie <code>npm run ri-proxy</code> no computador da rede interna e mantenha{' '}
              <code>http://localhost:3031/api/ri</code>.
            </small>
          </div>
        )}

        {!savedAuth ? (
          <form className="mascara-login-form" onSubmit={handleLoginAndSync}>
            <div className="mascara-login-grid">
              <label className="mascara-field">
                <span>E-mail do sistema</span>
                <input
                  type="email"
                  autoComplete="username"
                  value={loginEmail}
                  onChange={(event) => setLoginEmail(event.target.value)}
                  placeholder="seu.email@empresa.com.br"
                  disabled={isSyncing}
                />
              </label>

              <label className="mascara-field">
                <span>Senha</span>
                <div className="mascara-password-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(event) => setLoginPassword(event.target.value)}
                    placeholder="Digite sua senha..."
                    disabled={isSyncing}
                  />
                  <button
                    type="button"
                    className="mascara-password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              <button type="submit" className="mascara-primary-btn mascara-sync-btn" disabled={isSyncing}>
                {isSyncing ? <Loader2 size={15} className="mascara-spin" /> : <LogIn size={15} />}
                <span>{isSyncing ? 'Sincronizando...' : 'Entrar e sincronizar'}</span>
              </button>
            </div>

            {proxyHealth.hasEnvCredentials && (
              <div className="mascara-env-hint">
                <span>Credenciais detectadas nas variáveis de ambiente (`API_EMAIL` / `API_PASSWORD`).</span>
                <button
                  type="button"
                  className="mascara-secondary-btn"
                  onClick={handleUseEnvCredentials}
                  disabled={isSyncing}
                >
                  Usar credenciais do .env
                </button>
              </div>
            )}

            <small className="mascara-sync-hint">
              O login e a base de atividades ficam salvos localmente no seu navegador (em segundo
              plano, sem exibir a lista completa) para agilizar a geração diária da máscara.
            </small>
          </form>
        ) : (
          <div className="mascara-auto-panel">
            <div className="mascara-auto-grid">
              <div className="mascara-field">
                <span>Analista (Configurações)</span>
                {defaultSupport ? (
                  <div className="mascara-locked-analyst">
                    <CheckCircle2 size={14} />
                    <strong>{defaultSupport}</strong>
                    <span>Padrão</span>
                  </div>
                ) : (
                  <select
                    value={targetAnalyst}
                    onChange={(event) => setTargetAnalyst(event.target.value)}
                  >
                    {supportOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <label className="mascara-field">
                <span>Data das atividades</span>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(event) => setTargetDate(event.target.value)}
                  disabled={isSyncing}
                />
              </label>

              <button
                type="button"
                className="mascara-primary-btn mascara-sync-btn"
                onClick={handleGenerateAutomaticMask}
                disabled={isSyncing}
              >
                {isSyncing ? <Loader2 size={15} className="mascara-spin" /> : <Sparkles size={15} />}
                <span>Gerar máscara automática</span>
              </button>
            </div>

            <div className="mascara-auto-footer">
              <span className="mascara-sync-meta">
                {hiddenCache?.syncedAt
                  ? `Base oculta sincronizada em ${formatSyncTime(hiddenCache.syncedAt)} · filtra somente status "concluido"`
                  : 'Nenhuma sincronização carregada ainda. Clique em Sincronizar.'}
              </span>

              <div className="mascara-auto-footer-actions">
                <button
                  type="button"
                  className="mascara-icon-btn"
                  onClick={handleRefreshSync}
                  disabled={isSyncing}
                >
                  <RefreshCw size={13} className={isSyncing ? 'mascara-spin' : ''} />
                  <span>{isSyncing ? 'Atualizando...' : 'Sincronizar'}</span>
                </button>
                <button
                  type="button"
                  className="mascara-icon-btn is-danger"
                  onClick={handleLogoutApi}
                  disabled={isSyncing}
                >
                  <LogOut size={13} />
                  <span>Sair</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {isSyncing && syncProgress && (
          <div className="mascara-progress-bar" role="status">
            <Loader2 size={14} className="mascara-spin" />
            <span>
              {syncProgress.page === 0
                ? 'Autenticando no sistema de chamados...'
                : `Página ${syncProgress.page} carregada em segundo plano (${syncProgress.totalFetched} atividades processadas)...`}
            </span>
          </div>
        )}

        {syncFeedback && (
          <div
            className={syncFeedback.type === 'success' ? 'mascara-success' : 'mascara-error'}
            role={syncFeedback.type === 'error' ? 'alert' : 'status'}
          >
            {syncFeedback.type === 'success' ? (
              <CheckCircle2 size={16} />
            ) : (
              <AlertCircle size={16} />
            )}
            <span>{syncFeedback.message}</span>
          </div>
        )}
      </section>

      <div className="mascara-workspace">
        <section className="mascara-card" aria-label="Formulário da Máscara RI">
          <div className="mascara-card-header">
            <div>
              <span className="eyebrow">
                {editingId ? 'Editando atendimento' : 'Entrada manual'}
              </span>
              <h2>{editingId ? 'Atualizar registro na lista' : 'Dados do atendimento'}</h2>
            </div>
          </div>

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
                  {form.suporte && !supportOptions.includes(form.suporte) && (
                    <option value={form.suporte}>{form.suporte}</option>
                  )}
                  {supportOptions.map((name) => (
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
              Use a geração automática acima ou preencha os campos ao lado para visualizar o texto
              formatado do relatório.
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
                    {entry.os ? ` · ${entry.os}` : ''}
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
