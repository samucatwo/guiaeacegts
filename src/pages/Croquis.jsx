import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Check,
  Copy,
  CopyPlus,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileDown,
  Grid3x3,
  ImagePlus,
  Lock,
  Magnet,
  Minus,
  MousePointer2,
  Move,
  PencilRuler,
  Redo2,
  RotateCcw,
  RotateCw,
  Server,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Wifi,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { CroquiCanvas } from '../components/croquis/CroquiCanvas'
import {
  INITIAL_BG,
  INITIAL_META,
  INITIAL_SETTINGS,
  RACK_LABEL_POSITIONS,
  ROOM_PRESETS,
  clamp,
  createId,
  loadCroquiDraft,
  saveCroquiDraft,
} from '../data/croquiDefaults'
import {
  copyCroquiPngToClipboard,
  downloadCroquiPdf,
  downloadCroquiPng,
} from '../lib/croquiExport'
import './croquis.css'

const MAX_HISTORY = 40

const TOOLS = [
  { id: 'select', label: 'Selecionar', shortcut: 'V', icon: MousePointer2 },
  { id: 'room', label: 'Cômodo', shortcut: 'R', icon: Square },
  { id: 'rack', label: 'RACK', shortcut: 'K', icon: Server },
  { id: 'ap', label: 'AP', shortcut: 'A', icon: Wifi },
  { id: 'line', label: 'Linha', shortcut: 'L', icon: Minus },
  { id: 'text', label: 'Texto', shortcut: 'T', icon: Type },
]

function getInitialDraft() {
  return (
    loadCroquiDraft() || {
      meta: { ...INITIAL_META },
      items: [],
      settings: { ...INITIAL_SETTINGS },
    }
  )
}

export function Croquis() {
  const [draftInit] = useState(getInitialDraft)
  const [meta, setMeta] = useState(draftInit.meta)
  const [items, setItems] = useState(draftInit.items)
  const [settings, setSettings] = useState(draftInit.settings)
  const [bg, setBg] = useState({ ...INITIAL_BG })

  const [tool, setTool] = useState('select')
  const [selectedId, setSelectedId] = useState(null)
  const [zoom, setZoom] = useState(100)
  const [history, setHistory] = useState({ past: [], future: [] })
  const [status, setStatus] = useState({ type: '', text: '' })
  const [isExporting, setIsExporting] = useState('')

  const fileInputRef = useRef(null)
  const labelInputRef = useRef(null)
  const statusTimerRef = useRef(null)

  const selectedItem = items.find((item) => item.id === selectedId) || null

  const showStatus = useCallback((text, type = 'success') => {
    setStatus({ text, type })
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current)
    statusTimerRef.current = window.setTimeout(() => {
      setStatus({ type: '', text: '' })
    }, 3000)
  }, [])

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current)
    }
  }, [])

  // Salvamento automático local (sem a imagem de fundo base64)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveCroquiDraft({ meta, items, settings })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [meta, items, settings])

  const commitItems = useCallback((nextItems, snapshotBefore) => {
    setItems(nextItems)
    setHistory((prev) => {
      const nextPast = [...prev.past, snapshotBefore].slice(-MAX_HISTORY)
      return { past: nextPast, future: [] }
    })
  }, [])

  const updateSelectedItem = useCallback(
    (patch, recordHistory = false) => {
      if (!selectedId) return
      const nextItems = items.map((entry) => (entry.id === selectedId ? { ...entry, ...patch } : entry))
      if (recordHistory) {
        commitItems(nextItems, items)
      } else {
        setItems(nextItems)
      }
    },
    [selectedId, items, commitItems]
  )

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev
      const previous = prev.past[prev.past.length - 1]
      setItems(previous)
      setSelectedId((curr) => (previous.some((item) => item.id === curr) ? curr : null))
      return {
        past: prev.past.slice(0, -1),
        future: [items, ...prev.future].slice(0, MAX_HISTORY),
      }
    })
  }, [items])

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev
      const next = prev.future[0]
      setItems(next)
      setSelectedId((curr) => (next.some((item) => item.id === curr) ? curr : null))
      return {
        past: [...prev.past, items].slice(-MAX_HISTORY),
        future: prev.future.slice(1),
      }
    })
  }, [items])

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedItem) return
    const offset = 24
    const duplicated =
      selectedItem.type === 'line'
        ? {
            ...selectedItem,
            id: createId(selectedItem.type),
            x1: selectedItem.x1 + offset,
            y1: selectedItem.y1 + offset,
            x2: selectedItem.x2 + offset,
            y2: selectedItem.y2 + offset,
          }
        : {
            ...selectedItem,
            id: createId(selectedItem.type),
            x: selectedItem.x + offset,
            y: selectedItem.y + offset,
          }
    commitItems([...items, duplicated], items)
    setSelectedId(duplicated.id)
    showStatus('Item duplicado.')
  }, [selectedItem, items, commitItems, showStatus])

  const handleDeleteSelected = useCallback(() => {
    if (!selectedId) return
    commitItems(
      items.filter((entry) => entry.id !== selectedId),
      items
    )
    setSelectedId(null)
  }, [selectedId, items, commitItems])

  const handleClearAll = useCallback(() => {
    if (items.length === 0) return
    if (!window.confirm('Limpar todos os cômodos, linhas e marcadores desenhados?')) return
    commitItems([], items)
    setSelectedId(null)
    showStatus('Desenho limpo. Você pode desfazer com Ctrl + Z.')
  }, [items, commitItems, showStatus])

  const loadReferenceImageFile = useCallback(
    (file) => {
      if (!file || !file.type.startsWith('image/')) {
        showStatus('Envie um arquivo de imagem válido (PNG, JPG ou WEBP).', 'error')
        return
      }
      const reader = new FileReader()
      reader.onload = () => {
        setBg((prev) => ({
          ...prev,
          src: String(reader.result || ''),
          visible: true,
          locked: false,
          offsetX: 0,
          offsetY: 0,
          rotation: 0,
          scale: 100,
        }))
        showStatus('Rascunho carregado! Selecione "Cômodo" para desenhar por cima.')
      }
      reader.readAsDataURL(file)
    },
    [showStatus]
  )

  const handleQuickFocusLabel = useCallback(() => {
    if (labelInputRef.current) {
      labelInputRef.current.focus()
      labelInputRef.current.select()
    }
  }, [])

  // Ctrl + V para colar foto do rascunho direto da área de transferência
  useEffect(() => {
    const handlePaste = (event) => {
      const clipboardItems = event.clipboardData?.items
      if (!clipboardItems) return
      for (const item of clipboardItems) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) {
            event.preventDefault()
            loadReferenceImageFile(file)
          }
          break
        }
      }
    }
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [loadReferenceImageFile])

  // Atalhos de teclado (ignora inputs e nunca intercepta Ctrl + K global)
  useEffect(() => {
    const handleKeyDown = (event) => {
      const target = event.target
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') return
      if (isTyping) return

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) handleRedo()
        else handleUndo()
        return
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault()
        handleRedo()
        return
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') {
        if (selectedId) {
          event.preventDefault()
          handleDuplicateSelected()
        }
        return
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (selectedId) {
          event.preventDefault()
          handleDeleteSelected()
        }
        return
      }

      if (event.key === 'Escape') {
        setSelectedId(null)
        setTool('select')
        return
      }

      const arrows = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }
      if (arrows[event.key] && selectedItem) {
        event.preventDefault()
        const step = event.shiftKey ? 10 : 2
        const [dx, dy] = arrows[event.key]
        const moved =
          selectedItem.type === 'line'
            ? {
                x1: selectedItem.x1 + dx * step,
                y1: selectedItem.y1 + dy * step,
                x2: selectedItem.x2 + dx * step,
                y2: selectedItem.y2 + dy * step,
              }
            : { x: selectedItem.x + dx * step, y: selectedItem.y + dy * step }
        updateSelectedItem(moved, false)
        return
      }

      const toolShortcuts = {
        v: 'select',
        r: 'room',
        k: 'rack',
        a: 'ap',
        l: 'line',
        t: 'text',
      }
      const nextTool = toolShortcuts[event.key.toLowerCase()]
      if (nextTool && !event.ctrlKey && !event.metaKey && !event.altKey) {
        setTool(nextTool)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    handleUndo,
    handleRedo,
    handleDuplicateSelected,
    handleDeleteSelected,
    selectedId,
    selectedItem,
    updateSelectedItem,
  ])

  const exportOptions = {
    meta,
    items,
    strokeWidth: settings.strokeWidth,
    autoCrop: settings.autoCrop,
    scale: 2,
  }

  const handleCopyPng = async () => {
    if (items.length === 0) {
      showStatus('Desenhe pelo menos um cômodo ou marcador antes de exportar.', 'error')
      return
    }
    setIsExporting('copy')
    try {
      await copyCroquiPngToClipboard(exportOptions)
      showStatus('Imagem PNG copiada! Cole direto no WhatsApp ou e-mail.')
    } catch (error) {
      showStatus(error?.message || 'Não foi possível copiar a imagem.', 'error')
    } finally {
      setIsExporting('')
    }
  }

  const handleDownloadPng = async () => {
    if (items.length === 0) {
      showStatus('Desenhe pelo menos um cômodo ou marcador antes de exportar.', 'error')
      return
    }
    setIsExporting('png')
    try {
      const fileName = await downloadCroquiPng(exportOptions)
      showStatus(`PNG salvo: ${fileName}`)
    } catch (error) {
      showStatus(error?.message || 'Erro ao gerar o PNG.', 'error')
    } finally {
      setIsExporting('')
    }
  }

  const handleDownloadPdf = async () => {
    if (items.length === 0) {
      showStatus('Desenhe pelo menos um cômodo ou marcador antes de exportar.', 'error')
      return
    }
    setIsExporting('pdf')
    try {
      const fileName = await downloadCroquiPdf(exportOptions)
      showStatus(`PDF salvo: ${fileName}`)
    } catch (error) {
      showStatus(error?.message || 'Erro ao gerar o PDF.', 'error')
    } finally {
      setIsExporting('')
    }
  }

  return (
    <div className="croqui-page">
      <header className="croqui-header">
        <div className="croqui-header-copy">
          <div className="eyebrow">
            <PencilRuler size={12} style={{ verticalAlign: '-1px', marginRight: '6px' }} />
            Ferramenta operacional
          </div>
          <h1>Editor de Croquis</h1>
          <p>
            Cole ou envie o rascunho do técnico, desenhe as paredes e marque o RACK. Na exportação a
            foto de referência some automaticamente.
          </p>
        </div>

        <div className="croqui-export-actions">
          <button
            type="button"
            className="croqui-btn"
            onClick={handleCopyPng}
            disabled={isExporting !== ''}
          >
            {isExporting === 'copy' ? <Check size={15} /> : <Copy size={15} />}
            <span>{isExporting === 'copy' ? 'Copiando...' : 'Copiar PNG'}</span>
          </button>
          <button
            type="button"
            className="croqui-btn primary"
            onClick={handleDownloadPng}
            disabled={isExporting !== ''}
          >
            <Download size={15} />
            <span>{isExporting === 'png' ? 'Gerando...' : 'Baixar PNG'}</span>
          </button>
          <button
            type="button"
            className="croqui-btn"
            onClick={handleDownloadPdf}
            disabled={isExporting !== ''}
          >
            <FileDown size={15} />
            <span>{isExporting === 'pdf' ? 'Gerando...' : 'Baixar PDF'}</span>
          </button>
        </div>
      </header>

      {status.text && (
        <div className={`croqui-status-banner ${status.type === 'error' ? 'is-error' : ''}`}>
          <span>{status.text}</span>
        </div>
      )}

      <div className="croqui-workspace">
        <section className="croqui-editor-column">
          <div className="croqui-toolbar" role="toolbar" aria-label="Ferramentas de desenho">
            <div className="croqui-tool-group">
              {TOOLS.map((entry) => {
                const Icon = entry.icon
                return (
                  <button
                    key={entry.id}
                    type="button"
                    className={`croqui-tool-btn ${tool === entry.id ? 'is-active' : ''}`}
                    onClick={() => setTool(entry.id)}
                    title={`${entry.label} (${entry.shortcut})`}
                  >
                    <Icon size={15} />
                    <span>{entry.label}</span>
                  </button>
                )
              })}

              {bg.src && !bg.locked && (
                <button
                  type="button"
                  className={`croqui-tool-btn ${tool === 'move-bg' ? 'is-active' : ''}`}
                  onClick={() => setTool('move-bg')}
                  title="Mover foto de referência"
                >
                  <Move size={15} />
                  <span>Fundo</span>
                </button>
              )}
            </div>

            <div className="croqui-tool-divider" />

            <div className="croqui-tool-group">
              <button
                type="button"
                className="croqui-icon-btn"
                onClick={handleUndo}
                disabled={history.past.length === 0}
                title="Desfazer (Ctrl + Z)"
                aria-label="Desfazer"
              >
                <Undo2 size={15} />
              </button>
              <button
                type="button"
                className="croqui-icon-btn"
                onClick={handleRedo}
                disabled={history.future.length === 0}
                title="Refazer (Ctrl + Y)"
                aria-label="Refazer"
              >
                <Redo2 size={15} />
              </button>
              <button
                type="button"
                className="croqui-icon-btn"
                onClick={handleDuplicateSelected}
                disabled={!selectedItem}
                title="Duplicar selecionado (Ctrl + D)"
                aria-label="Duplicar"
              >
                <CopyPlus size={15} />
              </button>
              <button
                type="button"
                className="croqui-icon-btn danger"
                onClick={handleDeleteSelected}
                disabled={!selectedItem}
                title="Excluir selecionado (Delete)"
                aria-label="Excluir"
              >
                <Trash2 size={15} />
              </button>
            </div>

            <div className="croqui-tool-divider" />

            <div className="croqui-tool-group">
              <button
                type="button"
                className={`croqui-icon-btn ${settings.snapEnabled ? 'is-active' : ''}`}
                onClick={() => setSettings((s) => ({ ...s, snapEnabled: !s.snapEnabled }))}
                title="Encaixe magnético nas paredes (Snap)"
                aria-label="Ativar ou desativar snap"
              >
                <Magnet size={15} />
              </button>
              <button
                type="button"
                className={`croqui-icon-btn ${settings.gridEnabled ? 'is-active' : ''}`}
                onClick={() => setSettings((s) => ({ ...s, gridEnabled: !s.gridEnabled }))}
                title="Mostrar ou ocultar grade"
                aria-label="Alternar grade"
              >
                <Grid3x3 size={15} />
              </button>
            </div>

            <div className="croqui-tool-divider" />

            <div className="croqui-zoom-controls">
              <button
                type="button"
                className="croqui-icon-btn"
                onClick={() => setZoom((z) => clamp(z - 15, 55, 160))}
                title="Diminuir zoom"
                aria-label="Diminuir zoom"
              >
                <ZoomOut size={15} />
              </button>
              <button
                type="button"
                className="croqui-zoom-label"
                onClick={() => setZoom(100)}
                title="Resetar zoom para 100%"
              >
                {zoom}%
              </button>
              <button
                type="button"
                className="croqui-icon-btn"
                onClick={() => setZoom((z) => clamp(z + 15, 55, 160))}
                title="Aumentar zoom"
                aria-label="Aumentar zoom"
              >
                <ZoomIn size={15} />
              </button>
            </div>

            <button
              type="button"
              className="croqui-icon-btn danger croqui-clear-btn"
              onClick={handleClearAll}
              disabled={items.length === 0}
              title="Limpar desenho"
              aria-label="Limpar desenho"
            >
              <Eraser size={15} />
            </button>
          </div>

          <CroquiCanvas
            meta={meta}
            items={items}
            selectedId={selectedId}
            tool={tool}
            settings={settings}
            bg={bg}
            zoom={zoom}
            onSelect={setSelectedId}
            onPreviewItems={setItems}
            onCommitItems={commitItems}
            onUpdateBg={(patch) => setBg((prev) => ({ ...prev, ...patch }))}
            onDropImageFile={loadReferenceImageFile}
            onQuickFocusLabel={handleQuickFocusLabel}
          />

          <div className="croqui-hint-bar">
            <span>
              Dica: <strong>Ctrl + V</strong> cola a foto · <strong>Ctrl + D</strong> duplica ·{' '}
              <strong>Setas</strong> ajustam posição · <strong>Duplo clique</strong> edita o nome
            </span>
            <span>{items.length} {items.length === 1 ? 'elemento' : 'elementos'}</span>
          </div>
        </section>

        <aside className="croqui-inspector">
          {/* Card 1: Identificação */}
          <div className="croqui-panel-card">
            <h2>Identificação do croqui</h2>
            <label className="croqui-field">
              <span>Nome da escola</span>
              <input
                type="text"
                value={meta.escola}
                onChange={(e) => setMeta((prev) => ({ ...prev, escola: e.target.value }))}
                placeholder="Ex.: E. M. JOAO B STOCCO"
              />
            </label>
            <div className="croqui-field-row">
              <label className="croqui-field">
                <span>INEP</span>
                <input
                  type="text"
                  value={meta.inep}
                  onChange={(e) => setMeta((prev) => ({ ...prev, inep: e.target.value }))}
                  placeholder="Ex.: 41126092"
                />
              </label>
              <label className="croqui-field">
                <span>Complemento</span>
                <input
                  type="text"
                  value={meta.complemento}
                  onChange={(e) => setMeta((prev) => ({ ...prev, complemento: e.target.value }))}
                  placeholder="Cidade / UF"
                />
              </label>
            </div>
            <label className="croqui-field">
              <span className="croqui-range-label">
                Espessura das paredes <strong>{settings.strokeWidth}px</strong>
              </span>
              <input
                type="range"
                min="3"
                max="8"
                step="1"
                value={settings.strokeWidth}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, strokeWidth: Number(e.target.value) }))
                }
              />
            </label>
            <label className="croqui-checkbox">
              <input
                type="checkbox"
                checked={settings.autoCrop}
                onChange={(e) => setSettings((prev) => ({ ...prev, autoCrop: e.target.checked }))}
              />
              <span>Recorte automático ajustado ao desenho na exportação</span>
            </label>
          </div>

          {/* Card 2: Propriedades do item selecionado */}
          <div className="croqui-panel-card">
            <h2>
              {!selectedItem
                ? 'Propriedades do item'
                : selectedItem.type === 'room'
                ? 'Cômodo selecionado'
                : selectedItem.type === 'rack'
                ? 'Marcador RACK'
                : selectedItem.type === 'ap'
                ? 'Marcador AP'
                : selectedItem.type === 'line'
                ? 'Linha / Divisória'
                : 'Texto livre'}
            </h2>

            {!selectedItem && (
              <p className="croqui-empty-hint">
                Clique em um cômodo, RACK, AP ou linha no desenho para editar nome, tamanho,
                rotação e posição do rótulo.
              </p>
            )}

            {selectedItem?.type === 'room' && (
              <>
                <label className="croqui-field">
                  <span>Nome do cômodo</span>
                  <input
                    ref={labelInputRef}
                    type="text"
                    value={selectedItem.label}
                    onChange={(e) => updateSelectedItem({ label: e.target.value })}
                    placeholder="Ex.: Sala, WC, Despensa"
                  />
                </label>

                <div className="croqui-preset-chips">
                  {ROOM_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`croqui-chip ${selectedItem.label === preset ? 'is-active' : ''}`}
                      onClick={() => updateSelectedItem({ label: preset }, true)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <label className="croqui-field">
                  <span className="croqui-range-label">
                    Tamanho do texto <strong>{selectedItem.fontSize || 30}px</strong>
                  </span>
                  <input
                    type="range"
                    min="12"
                    max="56"
                    value={selectedItem.fontSize || 30}
                    onChange={(e) => updateSelectedItem({ fontSize: Number(e.target.value) })}
                  />
                </label>

                <div className="croqui-inline-actions">
                  <button
                    type="button"
                    className={`croqui-btn small ${selectedItem.rotated ? 'is-active' : ''}`}
                    onClick={() => updateSelectedItem({ rotated: !selectedItem.rotated }, true)}
                  >
                    <RotateCw size={14} />
                    <span>{selectedItem.rotated ? 'Texto vertical' : 'Girar texto 90°'}</span>
                  </button>
                  <button
                    type="button"
                    className="croqui-btn small"
                    onClick={handleDuplicateSelected}
                  >
                    <CopyPlus size={14} />
                    <span>Duplicar</span>
                  </button>
                </div>

                <div className="croqui-dims-readout">
                  <span>Largura: {Math.round(selectedItem.width)} px</span>
                  <span>Altura: {Math.round(selectedItem.height)} px</span>
                </div>
              </>
            )}

            {(selectedItem?.type === 'rack' || selectedItem?.type === 'ap') && (
              <>
                <label className="croqui-field">
                  <span>Rótulo</span>
                  <input
                    ref={labelInputRef}
                    type="text"
                    value={selectedItem.label ?? (selectedItem.type === 'rack' ? 'RACK' : 'AP')}
                    onChange={(e) => updateSelectedItem({ label: e.target.value })}
                    placeholder={selectedItem.type === 'rack' ? 'RACK' : 'AP'}
                  />
                </label>

                <label className="croqui-field">
                  <span className="croqui-range-label">
                    Tamanho do marcador <strong>{selectedItem.size || 26}px</strong>
                  </span>
                  <input
                    type="range"
                    min="16"
                    max="54"
                    value={selectedItem.size || 26}
                    onChange={(e) => updateSelectedItem({ size: Number(e.target.value) })}
                  />
                </label>

                <div className="croqui-field">
                  <span>Posição do texto</span>
                  <div className="croqui-pos-grid">
                    {RACK_LABEL_POSITIONS.map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        className={`croqui-chip ${
                          (selectedItem.labelPos || 'right') === pos.id ? 'is-active' : ''
                        }`}
                        onClick={() => updateSelectedItem({ labelPos: pos.id }, true)}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {selectedItem?.type === 'line' && (
              <>
                <label className="croqui-field">
                  <span className="croqui-range-label">
                    Espessura <strong>{selectedItem.strokeWidth || settings.strokeWidth}px</strong>
                  </span>
                  <input
                    type="range"
                    min="2"
                    max="10"
                    value={selectedItem.strokeWidth || settings.strokeWidth}
                    onChange={(e) => updateSelectedItem({ strokeWidth: Number(e.target.value) })}
                  />
                </label>
                <label className="croqui-checkbox">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedItem.dashed)}
                    onChange={(e) => updateSelectedItem({ dashed: e.target.checked }, true)}
                  />
                  <span>Linha tracejada</span>
                </label>
              </>
            )}

            {selectedItem?.type === 'text' && (
              <>
                <label className="croqui-field">
                  <span>Texto</span>
                  <input
                    ref={labelInputRef}
                    type="text"
                    value={selectedItem.text}
                    onChange={(e) => updateSelectedItem({ text: e.target.value })}
                    placeholder="Ex.: FRENTE, FUNDO"
                  />
                </label>
                <label className="croqui-field">
                  <span className="croqui-range-label">
                    Tamanho <strong>{selectedItem.fontSize || 20}px</strong>
                  </span>
                  <input
                    type="range"
                    min="12"
                    max="48"
                    value={selectedItem.fontSize || 20}
                    onChange={(e) => updateSelectedItem({ fontSize: Number(e.target.value) })}
                  />
                </label>
                <button
                  type="button"
                  className={`croqui-btn small ${selectedItem.rotated ? 'is-active' : ''}`}
                  onClick={() => updateSelectedItem({ rotated: !selectedItem.rotated }, true)}
                >
                  <RotateCw size={14} />
                  <span>{selectedItem.rotated ? 'Texto vertical' : 'Girar 90°'}</span>
                </button>
              </>
            )}

            {selectedItem && (
              <button
                type="button"
                className="croqui-btn small danger full-width"
                onClick={handleDeleteSelected}
              >
                <Trash2 size={14} />
                <span>Excluir item</span>
              </button>
            )}
          </div>

          {/* Card 3: Rascunho de referência */}
          <div className="croqui-panel-card">
            <h2>Rascunho de referência</h2>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) loadReferenceImageFile(file)
                e.target.value = ''
              }}
            />

            <button
              type="button"
              className="croqui-btn full-width"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus size={15} />
              <span>{bg.src ? 'Trocar foto do rascunho' : 'Carregar foto do rascunho'}</span>
            </button>

            {bg.src ? (
              <>
                <div className="croqui-inline-actions">
                  <button
                    type="button"
                    className={`croqui-btn small ${!bg.visible ? 'is-active' : ''}`}
                    onClick={() => setBg((prev) => ({ ...prev, visible: !prev.visible }))}
                  >
                    {bg.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                    <span>{bg.visible ? 'Ocultar' : 'Mostrar'}</span>
                  </button>
                  <button
                    type="button"
                    className={`croqui-btn small ${bg.locked ? 'is-active' : ''}`}
                    onClick={() => {
                      const nextLocked = !bg.locked
                      setBg((prev) => ({ ...prev, locked: nextLocked }))
                      if (nextLocked && tool === 'move-bg') setTool('select')
                    }}
                  >
                    {bg.locked ? <Lock size={14} /> : <Unlock size={14} />}
                    <span>{bg.locked ? 'Travado' : 'Livre'}</span>
                  </button>
                </div>

                <label className="croqui-field">
                  <span className="croqui-range-label">
                    Opacidade <strong>{bg.opacity}%</strong>
                  </span>
                  <input
                    type="range"
                    min="5"
                    max="100"
                    value={bg.opacity}
                    onChange={(e) => setBg((prev) => ({ ...prev, opacity: Number(e.target.value) }))}
                  />
                </label>

                <label className="croqui-field">
                  <span className="croqui-range-label">
                    Rotação <strong>{bg.rotation}°</strong>
                  </span>
                  <div className="croqui-rotation-row">
                    <button
                      type="button"
                      className="croqui-icon-btn"
                      onClick={() => setBg((prev) => ({ ...prev, rotation: prev.rotation - 90 }))}
                      title="Girar 90° à esquerda"
                      aria-label="Girar 90° à esquerda"
                    >
                      <RotateCcw size={14} />
                    </button>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      value={bg.rotation}
                      onChange={(e) =>
                        setBg((prev) => ({ ...prev, rotation: Number(e.target.value) }))
                      }
                    />
                    <button
                      type="button"
                      className="croqui-icon-btn"
                      onClick={() => setBg((prev) => ({ ...prev, rotation: prev.rotation + 90 }))}
                      title="Girar 90° à direita"
                      aria-label="Girar 90° à direita"
                    >
                      <RotateCw size={14} />
                    </button>
                  </div>
                </label>

                <label className="croqui-field">
                  <span className="croqui-range-label">
                    Escala <strong>{bg.scale}%</strong>
                  </span>
                  <input
                    type="range"
                    min="30"
                    max="250"
                    value={bg.scale}
                    onChange={(e) => setBg((prev) => ({ ...prev, scale: Number(e.target.value) }))}
                  />
                </label>

                <div className="croqui-inline-actions">
                  <button
                    type="button"
                    className="croqui-btn small"
                    onClick={() =>
                      setBg((prev) => ({ ...prev, offsetX: 0, offsetY: 0, rotation: 0, scale: 100 }))
                    }
                  >
                    Resetar ajuste
                  </button>
                  <button
                    type="button"
                    className="croqui-btn small danger"
                    onClick={() => {
                      setBg({ ...INITIAL_BG })
                      if (tool === 'move-bg') setTool('select')
                    }}
                  >
                    Remover
                  </button>
                </div>
              </>
            ) : (
              <p className="croqui-empty-hint">
                Arraste a foto sobre o quadro ou use <strong>Ctrl + V</strong> para colar direto do
                WhatsApp Web.
              </p>
            )}

            <p className="croqui-bg-note">A foto de referência não aparece na exportação final.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
