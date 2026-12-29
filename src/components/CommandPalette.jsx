import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  Copy,
  FileText,
  Home,
  LayoutList,
  Network,
  PencilRuler,
  Router,
  Search,
  Settings,
  StickyNote,
} from 'lucide-react'
import { failures } from '../data/failures'
import { TOPOLOGIA_41_EQUIPMENTS } from '../data/topologiasData'
import { getSupabaseClient } from '../lib/supabaseClient'
import { ModalPortal } from './notes/ModalPortal'
import './command-palette.css'

const STATIC_COMMANDS = [
  { id: 'view-inicio', group: 'Páginas e ferramentas', title: 'Início', subtitle: 'Dashboard e navegação rápida', view: 'inicio', icon: Home, badge: 'Página' },
  { id: 'view-paralizados', group: 'Páginas e ferramentas', title: 'Paralisados', subtitle: 'Categorias de atendimento paralisado', view: 'paralizados', icon: LayoutList, badge: 'Fluxo' },
  { id: 'view-reforma', group: 'Páginas e ferramentas', title: 'Reforma Escolar', subtitle: 'Procedimentos para unidades em reforma', view: 'reforma-escolar', icon: LayoutList, badge: 'Fluxo' },
  { id: 'view-mudanca', group: 'Páginas e ferramentas', title: 'Mudança de Endereço', subtitle: 'Fluxo de mudança de endereço escolar', view: 'mudanca-endereco', icon: LayoutList, badge: 'Fluxo' },
  { id: 'view-desativada', group: 'Páginas e ferramentas', title: 'Escola Desativada', subtitle: 'Fluxo para escolas desativadas', view: 'escola-desativada', icon: LayoutList, badge: 'Fluxo' },
  { id: 'view-notas', group: 'Páginas e ferramentas', title: 'Notas Técnicas', subtitle: 'Consultar, copiar e gerenciar notas', view: 'notas', icon: StickyNote, badge: 'Módulo' },
  { id: 'view-mascara-ri', group: 'Páginas e ferramentas', title: 'Máscara RI', subtitle: 'Gerador padronizado de relatório RI', view: 'mascara-ri', icon: FileText, badge: 'Ferramenta' },
  { id: 'view-timestamp', group: 'Páginas e ferramentas', title: 'Timestamp Fotográfico', subtitle: 'Aplicar data, hora e local em fotos', view: 'timestamp', icon: Camera, badge: 'Ferramenta' },
  { id: 'view-croquis', group: 'Páginas e ferramentas', title: 'Croquis', subtitle: 'Desenhar e exportar croquis de escolas (PNG / PDF)', view: 'croquis', icon: PencilRuler, badge: 'Ferramenta' },
  { id: 'view-top41', group: 'Páginas e ferramentas', title: 'Topologia 4.1', subtitle: 'Diagrama interativo Sem Switch / Com Switch', view: 'topologia-4-1', icon: Network, badge: 'Topologia' },
  { id: 'view-top42', group: 'Páginas e ferramentas', title: 'Topologia 4.2', subtitle: 'Documentação da Topologia 4.2', view: 'topologia-4-2', icon: Network, badge: 'Topologia' },
  { id: 'view-top50', group: 'Páginas e ferramentas', title: 'Topologia 5.0', subtitle: 'Documentação da Topologia 5.0', view: 'topologia-5-0', icon: Network, badge: 'Topologia' },
  { id: 'view-config', group: 'Páginas e ferramentas', title: 'Configurações', subtitle: 'Temas, suporte padrão e densidade visual', view: 'configuracoes', icon: Settings, badge: 'Sistema' },
]

export function CommandPalette({ onClose, onNavigate, onOpenNotesWithFilter }) {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [notesData, setNotesData] = useState([])
  const [isLoadingNotes, setIsLoadingNotes] = useState(true)
  const [copiedNoteId, setCopiedNoteId] = useState(null)
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    let active = true

    async function loadNotesIndex() {
      try {
        const supabase = getSupabaseClient()
        const { data, error } = await supabase
          .from('notes')
          .select('id, failure, content, views_count, note_tags(tag:tags(name))')
          .order('views_count', { ascending: false })
          .limit(80)

        if (!active) return
        if (!error && Array.isArray(data)) {
          setNotesData(data)
        }
      } catch {
        // Supabase indisponível — segue apenas com os comandos estáticos
      } finally {
        if (active) setIsLoadingNotes(false)
      }
    }

    loadNotesIndex()
    return () => {
      active = false
    }
  }, [])

  const items = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR')

    const pages = STATIC_COMMANDS.filter(
      (item) =>
        !q ||
        `${item.title} ${item.subtitle} ${item.badge}`
          .toLocaleLowerCase('pt-BR')
          .includes(q)
    )

    const equipments = q
      ? TOPOLOGIA_41_EQUIPMENTS.filter((eq) =>
          `${eq.name} ${eq.fullName || ''} ${eq.model || ''} ${eq.role}`
            .toLocaleLowerCase('pt-BR')
            .includes(q)
        )
          .slice(0, 4)
          .map((eq) => ({
            id: `eq-${eq.id}`,
            group: 'Equipamentos (Topologia 4.1)',
            title: eq.fullName || eq.name,
            subtitle: `${eq.model} · ${eq.role}`,
            view: 'topologia-4-1',
            icon: Router,
            badge: 'Hardware',
          }))
      : []

    const matchingFailures = q
      ? failures
          .filter((name) => name.toLocaleLowerCase('pt-BR').includes(q))
          .slice(0, 6)
          .map((name) => ({
            id: `fail-${name}`,
            group: 'Filtrar notas por falha',
            title: name,
            subtitle: 'Abrir Notas já filtrado por esta falha',
            failure: name,
            icon: AlertTriangle,
            badge: 'Falha',
          }))
      : []

    const matchingNotes = notesData
      .filter((note) => {
        if (!q) return true
        const tagNames = (note.note_tags || [])
          .map((link) => link?.tag?.name || '')
          .join(' ')
        return `${note.failure} ${note.content} ${tagNames}`
          .toLocaleLowerCase('pt-BR')
          .includes(q)
      })
      .slice(0, q ? 8 : 4)
      .map((note) => ({
        id: `note-${note.id}`,
        group: q ? 'Notas técnicas' : 'Notas mais visualizadas',
        title: note.failure,
        subtitle: note.content,
        note,
        icon: StickyNote,
        badge: `${Number(note.views_count) || 0} views`,
      }))

    return [...pages, ...matchingNotes, ...matchingFailures, ...equipments]
  }, [query, notesData])

  const safeIndex = items.length > 0 ? Math.min(selectedIndex, items.length - 1) : 0

  const executeItem = (item) => {
    if (!item) return
    if (item.failure) {
      onOpenNotesWithFilter({ failure: item.failure })
      onClose()
      return
    }
    if (item.note) {
      onOpenNotesWithFilter({
        failure: item.note.failure,
        search: item.note.content.slice(0, 32),
      })
      onClose()
      return
    }
    if (item.view) {
      onNavigate(item.view)
      onClose()
    }
  }

  const handleCopyDirect = async (event, note) => {
    event.stopPropagation()
    try {
      await navigator.clipboard.writeText(note.content)
      setCopiedNoteId(note.id)
      window.setTimeout(() => setCopiedNoteId(null), 1800)
      getSupabaseClient()
        .rpc('increment_note_views', { target_note_id: note.id })
        .catch(() => {})
    } catch {
      // Ignora erro de clipboard silenciosamente
    }
  }

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (items.length > 0) setSelectedIndex((safeIndex + 1) % items.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (items.length > 0) setSelectedIndex((safeIndex - 1 + items.length) % items.length)
    } else if (event.key === 'Enter' && items[safeIndex]) {
      event.preventDefault()
      executeItem(items[safeIndex])
    }
  }

  const groupedItems = useMemo(() => {
    const groups = []
    const map = new Map()
    items.forEach((item, index) => {
      if (!map.has(item.group)) {
        const entry = { name: item.group, entries: [] }
        map.set(item.group, entry)
        groups.push(entry)
      }
      map.get(item.group).entries.push({ item, index })
    })
    return groups
  }, [items])

  return (
    <ModalPortal onEscape={onClose}>
      <div
        className="cmdk-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
      >
        <section
          className="cmdk-dialog"
          role="dialog"
          aria-modal="true"
          aria-label="Busca rápida global"
          onKeyDown={handleKeyDown}
        >
          <div className="cmdk-search-row">
            <Search size={18} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setSelectedIndex(0)
              }}
              placeholder="Buscar páginas, falhas, notas ou equipamentos..."
              aria-label="Buscar no GUIA EACE"
            />
            <button type="button" className="cmdk-close-btn" onClick={onClose}>
              ESC
            </button>
          </div>

          <div className="cmdk-results">
            {groupedItems.length === 0 ? (
              <div className="cmdk-empty">
                {isLoadingNotes
                  ? 'Buscando notas e recursos...'
                  : `Nenhum resultado encontrado para “${query}”.`}
              </div>
            ) : (
              groupedItems.map((group) => (
                <div key={group.name} className="cmdk-group">
                  <div className="cmdk-group-title">{group.name}</div>
                  {group.entries.map(({ item, index }) => {
                    const Icon = item.icon
                    const isSelected = index === safeIndex
                    const isCopied = item.note && copiedNoteId === item.note.id

                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        className={`cmdk-item ${isSelected ? 'is-selected' : ''}`}
                        onMouseEnter={() => setSelectedIndex(index)}
                        onClick={() => executeItem(item)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            executeItem(item)
                          }
                        }}
                      >
                        <div className="cmdk-item-left">
                          <span className="cmdk-item-icon">
                            <Icon size={16} />
                          </span>
                          <div className="cmdk-item-text">
                            <strong>{item.title}</strong>
                            <span>{item.subtitle}</span>
                          </div>
                        </div>

                        <div className="cmdk-item-actions">
                          {item.note && (
                            <button
                              type="button"
                              className={`cmdk-copy-pill ${isCopied ? 'is-copied' : ''}`}
                              onClick={(event) => handleCopyDirect(event, item.note)}
                            >
                              {isCopied ? <Check size={12} /> : <Copy size={12} />}
                              <span>{isCopied ? 'Copiado' : 'Copiar'}</span>
                            </button>
                          )}
                          <span className="cmdk-kind-pill">{item.badge}</span>
                          <ArrowRight size={14} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))
            )}
          </div>

          <div className="cmdk-footer">
            <span>
              <kbd>↑</kbd> <kbd>↓</kbd> navegar · <kbd>Enter</kbd> abrir · <kbd>Esc</kbd> fechar
            </span>
            <span>{isLoadingNotes ? 'Sincronizando notas...' : `${notesData.length} notas indexadas`}</span>
          </div>
        </section>
      </div>
    </ModalPortal>
  )
}
