import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  Copy,
  Eye,
  FileText,
  History,
  Network,
  PencilRuler,
  Search,
  Sparkles,
  Star,
  StickyNote,
  Wrench,
} from 'lucide-react'
import { VIEW_LABELS } from '../data/preferences'
import { getNoteTags, getTagStyle } from '../data/tagColors'
import { getSupabaseClient } from '../lib/supabaseClient'
import { CategoryCard } from './CategoryCard'
import './home-dashboard.css'

export function HomeDashboard({
  categories,
  onNavigate,
  onOpenNotesWithFilter,
  onOpenCommandPalette,
  lastView,
}) {
  const [stats, setStats] = useState({
    notesCount: null,
    tagsCount: null,
    totalViews: null,
    topNotes: [],
    loaded: false,
  })
  const [copiedId, setCopiedId] = useState(null)

  useEffect(() => {
    let active = true

    async function loadDashboardStats() {
      try {
        const supabase = getSupabaseClient()
        const [notesResult, tagsResult] = await Promise.all([
          supabase
            .from('notes')
            .select('id, failure, content, views_count, created_at, note_tags(tag:tags(id, name, color))')
            .order('views_count', { ascending: false })
            .order('created_at', { ascending: false }),
          supabase.from('tags').select('id', { count: 'exact', head: true }),
        ])

        if (!active) return
        if (notesResult.error) throw notesResult.error

        const allNotes = notesResult.data ?? []
        const totalViews = allNotes.reduce(
          (sum, item) => sum + (Number(item.views_count) || 0),
          0
        )
        const topNotes = allNotes.filter((item) => (Number(item.views_count) || 0) > 0).slice(0, 3)

        setStats({
          notesCount: allNotes.length,
          tagsCount: tagsResult.count ?? 0,
          totalViews,
          topNotes: topNotes.length > 0 ? topNotes : allNotes.slice(0, 3),
          loaded: true,
        })
      } catch {
        if (!active) return
        setStats((prev) => ({ ...prev, loaded: true }))
      }
    }

    loadDashboardStats()
    return () => {
      active = false
    }
  }, [])

  const handleCopyTopNote = async (note) => {
    try {
      await navigator.clipboard.writeText(note.content)
      setCopiedId(note.id)
      window.setTimeout(() => setCopiedId(null), 2000)

      setStats((prev) => ({
        ...prev,
        totalViews: (prev.totalViews ?? 0) + 1,
        topNotes: prev.topNotes.map((item) =>
          item.id === note.id
            ? { ...item, views_count: (Number(item.views_count) || 0) + 1 }
            : item
        ),
      }))

      getSupabaseClient()
        .rpc('increment_note_views', { target_note_id: note.id })
        .catch(() => {})
    } catch {
      // Ignora erro de clipboard
    }
  }

  const lastViewLabel = lastView ? VIEW_LABELS[lastView] : ''

  return (
    <>
      <div className="home-hero-row">
        <section className="welcome-block">
          <div className="eyebrow">
            <span className="eyebrow-line" /> Central de orientação
          </div>
          <h1>
            GUIA <em>EACE</em>
          </h1>
          <p>
            Consulte procedimentos operacionais, notas técnicas compartilhadas, topologias e
            ferramentas de atendimento do projeto EACE.
          </p>
        </section>

        <div className="home-hero-actions">
          <button type="button" className="home-search-btn" onClick={onOpenCommandPalette}>
            <Search size={15} />
            <span>Busca rápida global</span>
            <kbd>Ctrl K</kbd>
          </button>
        </div>
      </div>

      {lastViewLabel && (
        <div className="home-resume-banner">
          <div className="home-resume-info">
            <History size={16} />
            <span>
              Último módulo acessado: <strong>{lastViewLabel}</strong>
            </span>
          </div>
          <button
            type="button"
            className="home-resume-btn"
            onClick={() => onNavigate(lastView)}
          >
            <span>Continuar</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      <section className="home-metrics-grid" aria-label="Métricas do sistema">
        <button
          type="button"
          className="home-metric-card is-accent"
          onClick={() => onNavigate('notas')}
        >
          <span className="metric-icon">
            <StickyNote size={18} />
          </span>
          <strong>
            {stats.notesCount !== null ? String(stats.notesCount).padStart(2, '0') : '—'}
          </strong>
          <span>
            Notas publicadas
            {stats.tagsCount !== null ? ` · ${stats.tagsCount} tags` : ''}
          </span>
        </button>

        <button
          type="button"
          className="home-metric-card"
          onClick={() => onNavigate('notas')}
        >
          <span className="metric-icon">
            <Eye size={18} />
          </span>
          <strong>{stats.totalViews !== null ? stats.totalViews : '—'}</strong>
          <span>Cópias / visualizações em notas</span>
        </button>

        <button
          type="button"
          className="home-metric-card"
          onClick={() => onNavigate('paralizados')}
        >
          <span className="metric-icon">
            <BookOpen size={18} />
          </span>
          <strong>03</strong>
          <span>Categorias de paralisação</span>
        </button>

        <button
          type="button"
          className="home-metric-card"
          onClick={() => onNavigate('mascara-ri')}
        >
          <span className="metric-icon">
            <Wrench size={18} />
          </span>
          <strong>05</strong>
          <span>Ferramentas operacionais ativas</span>
        </button>
      </section>

      <section className="home-section-block">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Acesso direto</span>
            <h2>Ferramentas operacionais</h2>
          </div>
        </div>
        <div className="quick-links-grid">
          <button
            type="button"
            className="quick-link-card"
            onClick={() => onNavigate('mascara-ri')}
          >
            <span className="quick-link-icon">
              <FileText size={18} />
            </span>
            <div>
              <strong>Máscara RI</strong>
              <span>Gerar e copiar relatórios</span>
            </div>
          </button>

          <button
            type="button"
            className="quick-link-card"
            onClick={() => onNavigate('notas')}
          >
            <span className="quick-link-icon">
              <StickyNote size={18} />
            </span>
            <div>
              <strong>Notas Técnicas</strong>
              <span>Consultar por falha e tag</span>
            </div>
          </button>

          <button
            type="button"
            className="quick-link-card"
            onClick={() => onNavigate('timestamp')}
          >
            <span className="quick-link-icon">
              <Camera size={18} />
            </span>
            <div>
              <strong>Timestamp Fotográfico</strong>
              <span>Carimbo em evidências</span>
            </div>
          </button>

          <button
            type="button"
            className="quick-link-card"
            onClick={() => onNavigate('croquis')}
          >
            <span className="quick-link-icon">
              <PencilRuler size={18} />
            </span>
            <div>
              <strong>Croquis</strong>
              <span>Desenhar e exportar croquis</span>
            </div>
          </button>

          <button
            type="button"
            className="quick-link-card"
            onClick={() => onNavigate('topologia-4-1')}
          >
            <span className="quick-link-icon">
              <Network size={18} />
            </span>
            <div>
              <strong>Topologia 4.1</strong>
              <span>Mapa interativo de rede</span>
            </div>
          </button>
        </div>
      </section>

      {stats.topNotes.length > 0 && (
        <section className="home-section-block">
          <div className="section-heading">
            <div>
              <span className="eyebrow">
                <Sparkles size={11} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                Mais utilizadas pela equipe
              </span>
              <h2>Top 3 notas em destaque</h2>
            </div>
            <button type="button" className="text-button" onClick={() => onNavigate('notas')}>
              Ver todas em Notas <ArrowLeft size={15} className="rotate-180" />
            </button>
          </div>

          <div className="home-top-notes-grid">
            {stats.topNotes.map((note, idx) => {
              const noteTags = getNoteTags(note)
              const views = Number(note.views_count) || 0
              const isCopied = copiedId === note.id

              return (
                <article key={note.id} className="home-top-note-card">
                  <div className="home-top-note-head">
                    <span className="home-top-rank">
                      <Star size={11} fill="currentColor" /> #{idx + 1} Destaque
                    </span>
                    <span className="home-top-views">
                      <Eye size={12} /> {views} {views === 1 ? 'view' : 'views'}
                    </span>
                  </div>

                  <strong className="home-top-note-title">{note.failure}</strong>

                  {noteTags.length > 0 && (
                    <div className="home-top-note-tags">
                      {noteTags.map((tag) => (
                        <span
                          key={tag.id}
                          className="home-top-note-tag"
                          style={getTagStyle(tag.color)}
                        >
                          <span className="note-tag-dot" aria-hidden="true" />
                          {tag.name}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="home-top-note-text">{note.content}</p>

                  <div className="home-top-note-footer">
                    <button
                      type="button"
                      className="home-top-note-link"
                      onClick={() => onOpenNotesWithFilter({ failure: note.failure })}
                    >
                      Abrir falha
                    </button>
                    <button
                      type="button"
                      className={`home-top-note-copy ${isCopied ? 'is-copied' : ''}`}
                      onClick={() => handleCopyTopNote(note)}
                    >
                      {isCopied ? <Check size={12} /> : <Copy size={12} />}
                      <span>{isCopied ? 'Copiada!' : 'Copiar'}</span>
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      <div className="section-heading">
        <div>
          <span className="eyebrow">Navegação rápida</span>
          <h2>Categorias de paralisação</h2>
        </div>
        <button type="button" className="text-button" onClick={() => onNavigate('paralizados')}>
          Ver todas <ArrowLeft size={15} className="rotate-180" />
        </button>
      </div>
      <div className="category-grid">
        {categories.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
            onOpen={() => onNavigate(category.id)}
          />
        ))}
      </div>
    </>
  )
}
