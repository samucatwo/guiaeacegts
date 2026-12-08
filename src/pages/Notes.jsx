import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Check,
  Clipboard,
  Eye,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  StickyNote,
  Tags,
  Trash2,
} from 'lucide-react'
import { DeleteNoteModal, FillVariablesModal, NoteFormModal } from '../components/notes/NoteModals'
import { TagManagerModal, TagQuickCreateModal } from '../components/notes/TagModals'
import { failures } from '../data/failures'
import { extractNoteVariables } from '../data/noteVariables'
import { getNoteTags, getTagStyle } from '../data/tagColors'
import { formatSupabaseError, getSupabaseClient } from '../lib/supabaseClient'
import './notes.css'

const notesQuery = `
  id,
  failure,
  tag_id,
  content,
  created_at,
  views_count,
  note_tags(tag_id, tag:tags(id, name, color))
`

async function fetchNotesAndTags() {
  const supabase = getSupabaseClient()
  const [tagResult, noteResult] = await Promise.all([
    supabase.from('tags').select('id, name, color').order('name', { ascending: true }),
    supabase.from('notes').select(notesQuery).order('created_at', { ascending: false }),
  ])

  if (tagResult.error) throw tagResult.error
  if (noteResult.error) throw noteResult.error

  return { tags: tagResult.data ?? [], notes: noteResult.data ?? [] }
}

function getLoadErrorMessage(error) {
  return formatSupabaseError(
    error,
    'Não foi possível carregar as notas. Verifique a conexão com o banco de dados.'
  )
}

export function Notes({ initialFilter, defaultSupport = '' }) {
  const [notes, setNotes] = useState([])
  const [tags, setTags] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState(() => initialFilter?.search || '')
  const [failureFilter, setFailureFilter] = useState(() => initialFilter?.failure || '')
  const [tagFilter, setTagFilter] = useState('')
  const [onlyFeatured, setOnlyFeatured] = useState(false)
  const [isNoteFormOpen, setIsNoteFormOpen] = useState(false)
  const [editingNote, setEditingNote] = useState(null)
  const [deletingNote, setDeletingNote] = useState(null)
  const [fillingNote, setFillingNote] = useState(null)
  const [isTagModalOpen, setIsTagModalOpen] = useState(false)
  const [isTagManagerOpen, setIsTagManagerOpen] = useState(false)
  const [selectedTagIds, setSelectedTagIds] = useState([])
  const [tagCreatedNotice, setTagCreatedNotice] = useState(false)
  const [notice, setNotice] = useState('')

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setLoadError('')
    try {
      const result = await fetchNotesAndTags()
      setTags(result.tags)
      setNotes(result.notes)
    } catch (error) {
      console.error('Não foi possível carregar as notas e tags do Supabase.', error)
      setLoadError(getLoadErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let isCurrent = true
    fetchNotesAndTags()
      .then(({ tags: loadedTags, notes: loadedNotes }) => {
        if (!isCurrent) return
        setTags(loadedTags)
        setNotes(loadedNotes)
      })
      .catch((error) => {
        if (!isCurrent) return
        console.error('Não foi possível carregar as notas e tags do Supabase.', error)
        setLoadError(getLoadErrorMessage(error))
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const timeout = window.setTimeout(() => setNotice(''), 3500)
    return () => window.clearTimeout(timeout)
  }, [notice])

  const tagsById = useMemo(
    () => new Map(tags.map((tag) => [String(tag.id), tag])),
    [tags]
  )

  const failureOptions = useMemo(() => {
    const counts = new Map()
    for (const note of notes) {
      if (!note.failure) continue
      counts.set(note.failure, (counts.get(note.failure) || 0) + 1)
    }

    const allNames = new Set([...failures, ...counts.keys()])
    return Array.from(allNames)
      .sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }))
      .map((name) => ({
        name,
        count: counts.get(name) || 0,
      }))
  }, [notes])

  // Destaca automaticamente as 2 notas mais visualizadas de cada falha (desde que views_count > 0)
  const featuredByNoteId = useMemo(() => {
    const grouped = new Map()
    for (const note of notes) {
      const views = Number(note.views_count) || 0
      if (views <= 0) continue
      const group = grouped.get(note.failure) || []
      group.push(note)
      grouped.set(note.failure, group)
    }

    const featured = new Map()
    for (const group of grouped.values()) {
      group.sort((a, b) => {
        const diff = (Number(b.views_count) || 0) - (Number(a.views_count) || 0)
        if (diff !== 0) return diff
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      })
      group.slice(0, 2).forEach((note, index) => {
        featured.set(note.id, index + 1)
      })
    }
    return featured
  }, [notes])

  const filteredNotes = useMemo(() => {
    const searchTerm = search.trim().toLocaleLowerCase('pt-BR')
    const matching = notes.filter((note) => {
      const noteTags = getNoteTags(note, tagsById)
      const tagNames = noteTags.map((tag) => tag.name).join(' ')
      const matchesSearch =
        !searchTerm ||
        `${note.content} ${note.failure} ${tagNames}`.toLocaleLowerCase('pt-BR').includes(searchTerm)
      const matchesFailure = !failureFilter || note.failure === failureFilter
      const matchesTag =
        !tagFilter || noteTags.some((tag) => String(tag.id) === String(tagFilter))
      const matchesFeatured = !onlyFeatured || featuredByNoteId.has(note.id)
      return matchesSearch && matchesFailure && matchesTag && matchesFeatured
    })

    return matching.sort((a, b) => {
      const aFeatured = featuredByNoteId.has(a.id)
      const bFeatured = featuredByNoteId.has(b.id)
      if (aFeatured !== bFeatured) return aFeatured ? -1 : 1
      if (aFeatured && bFeatured) {
        const viewDiff = (Number(b.views_count) || 0) - (Number(a.views_count) || 0)
        if (viewDiff !== 0) return viewDiff
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
  }, [notes, tagsById, search, failureFilter, tagFilter, onlyFeatured, featuredByNoteId])

  const openNoteForm = async () => {
    setLoadError('')
    try {
      const { data, error } = await getSupabaseClient()
        .from('tags')
        .select('id, name, color')
        .order('name', { ascending: true })
      if (error) throw error
      setTags(data ?? [])
      setEditingNote(null)
      setSelectedTagIds([])
      setTagCreatedNotice(false)
      setIsNoteFormOpen(true)
    } catch (error) {
      console.error('Não foi possível carregar as tags para o formulário.', error)
      setLoadError(getLoadErrorMessage(error))
    }
  }

  const openEditNote = async (note) => {
    setLoadError('')
    try {
      const { data, error } = await getSupabaseClient()
        .from('tags')
        .select('id, name, color')
        .order('name', { ascending: true })
      if (error) throw error
      const loadedTags = data ?? []
      const loadedMap = new Map(loadedTags.map((t) => [String(t.id), t]))
      setTags(loadedTags)
      setEditingNote(note)
      setSelectedTagIds(getNoteTags(note, loadedMap).map((tag) => tag.id))
      setTagCreatedNotice(false)
      setIsNoteFormOpen(true)
    } catch (error) {
      console.error('Não foi possível carregar as tags para edição.', error)
      setLoadError(getLoadErrorMessage(error))
    }
  }

  const handleTagCreated = (tag) => {
    setTags((currentTags) =>
      [...currentTags, tag].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    )
    setSelectedTagIds((currentIds) =>
      currentIds.some((id) => String(id) === String(tag.id)) ? currentIds : [...currentIds, tag.id]
    )
    setTagCreatedNotice(true)
    setIsTagModalOpen(false)
    setNotice('Tag cadastrada com sucesso!')
  }

  const handleTagsChanged = async (message) => {
    setNotice(message)
    await loadData()
  }

  const handleNoteSaved = async (wasEditing) => {
    setIsNoteFormOpen(false)
    setEditingNote(null)
    setSelectedTagIds([])
    setNotice(wasEditing ? 'Nota atualizada com sucesso!' : 'Nota cadastrada com sucesso!')
    await loadData()
  }

  const handleNoteDeleted = async (deletedId) => {
    setDeletingNote(null)
    setNotes((currentNotes) => currentNotes.filter((item) => item.id !== deletedId))
    setNotice('Nota excluída com sucesso!')
  }

  const handleNoteCopied = async (noteId) => {
    setNotes((currentNotes) =>
      currentNotes.map((item) =>
        item.id === noteId
          ? { ...item, views_count: (Number(item.views_count) || 0) + 1 }
          : item
      )
    )

    try {
      const { data, error } = await getSupabaseClient().rpc('increment_note_views', {
        target_note_id: noteId,
      })
      if (error) throw error

      if (typeof data === 'number') {
        setNotes((currentNotes) =>
          currentNotes.map((item) =>
            item.id === noteId ? { ...item, views_count: data } : item
          )
        )
      }
    } catch (error) {
      console.error('Não foi possível registrar a visualização da nota no Supabase.', error)
      setNotes((currentNotes) =>
        currentNotes.map((item) =>
          item.id === noteId
            ? { ...item, views_count: Math.max(0, (Number(item.views_count) || 1) - 1) }
            : item
        )
      )
    }
  }

  return (
    <section className="notes-page">
      <div className="notes-page-heading">
        <div className="notes-intro">
          <div className="notes-title-icon"><StickyNote size={21} /></div>
          <div>
            <span className="eyebrow">GUIA EACE</span>
            <h1>NOTAS</h1>
            <p>Central de notas técnicas e orientações para consulta.</p>
          </div>
        </div>
        <div className="notes-header-actions">
          <button
            type="button"
            className="notes-secondary-button"
            onClick={() => setIsTagManagerOpen(true)}
          >
            <Tags size={16} /> GERENCIAR TAGS
          </button>
          <button type="button" className="notes-primary-button" onClick={openNoteForm}>
            <Plus size={17} /> NOVA NOTA
          </button>
        </div>
      </div>

      <div className="notes-toolbar">
        <label className="notes-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Pesquisar notas..."
            aria-label="Pesquisar notas"
          />
        </label>
        <label className="notes-filter">
          <span className="visually-hidden">Filtrar por falha</span>
          <select value={failureFilter} onChange={(event) => setFailureFilter(event.target.value)}>
            <option value="">Todas as falhas ({notes.length})</option>
            {failureOptions.map((option) => (
              <option key={option.name} value={option.name}>
                {option.name} ({option.count})
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={`notes-featured-toggle ${onlyFeatured ? 'is-active' : ''}`}
          onClick={() => setOnlyFeatured((prev) => !prev)}
          aria-pressed={onlyFeatured}
          title="Filtrar apenas as 2 notas mais visualizadas por falha"
        >
          <Star size={15} />
          <span>Destaques</span>
        </button>
      </div>

      {tags.length > 0 && (
        <div className="notes-tag-filter-bar" role="group" aria-label="Filtrar por tag">
          <button
            type="button"
            className={`notes-tag-filter-chip is-all ${tagFilter === '' ? 'is-active' : ''}`}
            onClick={() => setTagFilter('')}
            aria-pressed={tagFilter === ''}
          >
            Todas as tags
          </button>
          {tags.map((tag) => {
            const isSelected = String(tagFilter) === String(tag.id)
            return (
              <button
                key={tag.id}
                type="button"
                className={`notes-tag-filter-chip ${isSelected ? 'is-active' : ''}`}
                style={getTagStyle(tag.color)}
                onClick={() => setTagFilter(isSelected ? '' : String(tag.id))}
                aria-pressed={isSelected}
              >
                <span className="note-tag-dot" aria-hidden="true" />
                <span>{tag.name}</span>
              </button>
            )
          })}
        </div>
      )}

      {notice && <div className="notes-notice" role="status"><Check size={16} />{notice}</div>}
      {loadError && (
        <div className="notes-error" role="alert">
          <AlertCircle size={17} />
          <span>{loadError}</span>
          <button type="button" onClick={loadData}>Tentar novamente</button>
        </div>
      )}

      {isLoading ? (
        <div className="notes-empty-state" role="status">Carregando notas...</div>
      ) : loadError ? null : notes.length === 0 ? (
        <div className="notes-empty-state">
          <StickyNote size={26} />
          <h2>Ainda não existem notas cadastradas.</h2>
          <button type="button" className="notes-primary-button" onClick={openNoteForm}>
            <Plus size={16} /> CRIAR PRIMEIRA NOTA
          </button>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="notes-empty-state">
          <Search size={25} />
          <h2>Nenhuma nota encontrada para esta pesquisa.</h2>
          <p>Altere os termos ou os filtros e tente novamente.</p>
        </div>
      ) : (
        <div className="notes-grid">
          {filteredNotes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              tagsById={tagsById}
              featuredRank={featuredByNoteId.get(note.id) ?? null}
              onEdit={() => openEditNote(note)}
              onDelete={() => setDeletingNote(note)}
              onRequestVariables={() => setFillingNote({ note, variables: extractNoteVariables(note.content) })}
              onCopied={() => handleNoteCopied(note.id)}
            />
          ))}
        </div>
      )}

      {isNoteFormOpen && (
        <NoteFormModal
          noteToEdit={editingNote}
          tags={tags}
          tagsById={tagsById}
          selectedTagIds={selectedTagIds}
          tagCreatedNotice={tagCreatedNotice}
          onTagsChange={setSelectedTagIds}
          onClose={() => {
            setIsNoteFormOpen(false)
            setEditingNote(null)
          }}
          onOpenTag={() => setIsTagModalOpen(true)}
          onSaved={handleNoteSaved}
        />
      )}

      {isTagModalOpen && (
        <TagQuickCreateModal
          onClose={() => setIsTagModalOpen(false)}
          onCreated={handleTagCreated}
        />
      )}

      {isTagManagerOpen && (
        <TagManagerModal
          tags={tags}
          notes={notes}
          tagsById={tagsById}
          onClose={() => setIsTagManagerOpen(false)}
          onTagsChanged={handleTagsChanged}
        />
      )}

      {deletingNote && (
        <DeleteNoteModal
          note={deletingNote}
          tagsById={tagsById}
          onClose={() => setDeletingNote(null)}
          onDeleted={handleNoteDeleted}
        />
      )}

      {fillingNote && (
        <FillVariablesModal
          note={fillingNote.note}
          variables={fillingNote.variables}
          defaultSupport={defaultSupport}
          onClose={() => setFillingNote(null)}
          onConfirmCopy={async (textToCopy) => {
            await copyTextToClipboard(textToCopy)
            const copiedId = fillingNote.note.id
            setFillingNote(null)
            setNotice('Nota copiada com variáveis preenchidas!')
            await handleNoteCopied(copiedId)
          }}
        />
      )}
    </section>
  )
}

function NoteCard({ note, tagsById, featuredRank, onEdit, onDelete, onRequestVariables, onCopied }) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState('')
  const viewsCount = Number(note.views_count) || 0
  const noteTags = getNoteTags(note, tagsById)
  const variables = useMemo(() => extractNoteVariables(note.content), [note.content])

  const copyNote = async () => {
    setCopyError('')
    if (variables.length > 0) {
      onRequestVariables()
      return
    }

    try {
      await copyTextToClipboard(note.content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
      onCopied()
    } catch (error) {
      console.error('Não foi possível copiar o conteúdo da nota.', error)
      setCopyError('Não foi possível copiar. Verifique as permissões do navegador.')
    }
  }

  return (
    <article className={`note-card ${featuredRank ? 'is-featured' : ''}`}>
      <div className="note-card-header">
        <div className="note-card-field">
          <span className="note-field-label">Falha</span>
          <strong className="note-failure">{note.failure}</strong>
        </div>

        <div className="note-card-top-right">
          {featuredRank && (
            <span
              className="note-featured-badge"
              title={`Nota destaque (#${featuredRank} mais visualizada em ${note.failure})`}
            >
              <Star size={12} fill="currentColor" />
              <span>Destaque</span>
            </span>
          )}
          <div className="note-card-actions">
            <button
              type="button"
              className="note-action-icon"
              onClick={onEdit}
              title="Editar nota"
              aria-label="Editar nota"
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              className="note-action-icon is-danger"
              onClick={onDelete}
              title="Excluir nota"
              aria-label="Excluir nota"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>

      <div className="note-card-field">
        <span className="note-field-label">{noteTags.length > 1 ? 'Tags' : 'Tag'}</span>
        <div className="note-tags-list">
          {noteTags.length > 0 ? (
            noteTags.map((tag) => (
              <span key={tag.id} className="note-tag" style={getTagStyle(tag.color)}>
                <span className="note-tag-dot" aria-hidden="true" />
                {tag.name}
              </span>
            ))
          ) : (
            <span className="note-tag">Tag indisponível</span>
          )}
        </div>
      </div>

      <div className="note-card-field note-content-field">
        <span className="note-field-label">Texto da nota</span>
        <p>{note.content}</p>
        {variables.length > 0 && (
          <div className="note-vars-badge" title="Ao copiar, você poderá preencher estas variáveis">
            <Sparkles size={12} />
            <span>Variáveis: {variables.map((v) => `[${v}]`).join(', ')}</span>
          </div>
        )}
      </div>

      <div className="note-card-footer">
        <div className="note-card-meta">
          <span>Criada em: {formatDate(note.created_at)}</span>
          <span className="note-views-badge" title="Total de cópias / visualizações">
            <Eye size={13} />
            {viewsCount} {viewsCount === 1 ? 'visualização' : 'visualizações'}
          </span>
        </div>
        <button type="button" className={`note-copy-button ${copied ? 'is-copied' : ''}`} onClick={copyNote}>
          {copied ? <Check size={15} /> : <Clipboard size={15} />}
          {copied ? '✓ NOTA COPIADA!' : 'COPIAR NOTA'}
        </button>
      </div>
      {copyError && <p className="note-copy-error" role="alert">{copyError}</p>}
    </article>
  )
}

async function copyTextToClipboard(content) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(content)
      return
    } catch {
      copyWithFallback(content)
      return
    }
  }
  copyWithFallback(content)
}

function copyWithFallback(content) {
  const textarea = document.createElement('textarea')
  textarea.value = content
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  let copied
  try {
    textarea.select()
    copied = document.execCommand('copy')
  } finally {
    textarea.remove()
  }
  if (!copied) throw new Error('O navegador não conseguiu copiar o texto.')
}

function formatDate(value) {
  if (!value) return 'Data indisponível'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Data indisponível'
  return new Intl.DateTimeFormat('pt-BR').format(date)
}
