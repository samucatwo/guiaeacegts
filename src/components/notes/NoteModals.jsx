import { useState } from 'react'
import { AlertCircle, Check, Plus, Trash2, X } from 'lucide-react'
import { failures } from '../../data/failures'
import { getNoteTags, getTagStyle } from '../../data/tagColors'
import { formatSupabaseError, getSupabaseClient } from '../../lib/supabaseClient'
import { ModalPortal } from './ModalPortal'

export function NoteFormModal({
  noteToEdit,
  tags,
  tagsById,
  selectedTagIds,
  tagCreatedNotice,
  onTagsChange,
  onClose,
  onOpenTag,
  onSaved,
}) {
  const isEditing = Boolean(noteToEdit)
  const [failure, setFailure] = useState(noteToEdit?.failure ?? '')
  const [content, setContent] = useState(noteToEdit?.content ?? '')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const toggleTag = (tagId) => {
    const key = String(tagId)
    const exists = selectedTagIds.some((id) => String(id) === key)
    if (exists) {
      onTagsChange(selectedTagIds.filter((id) => String(id) !== key))
    } else {
      onTagsChange([...selectedTagIds, tagId])
    }
  }

  const saveNote = async (event) => {
    event.preventDefault()
    if (!failure || selectedTagIds.length === 0 || !content.trim()) {
      setError('Selecione uma falha, ao menos uma tag e preencha o texto da nota.')
      return
    }

    setError('')
    setIsSaving(true)
    try {
      const supabase = getSupabaseClient()
      const payload = {
        failure,
        tag_id: selectedTagIds[0],
        content: content.trim(),
      }

      let noteId = noteToEdit?.id

      if (isEditing) {
        const { data: updatedRows, error: updateError } = await supabase
          .from('notes')
          .update(payload)
          .eq('id', noteToEdit.id)
          .select('id')
        if (updateError) throw updateError
        if (!updatedRows?.length) {
          throw new Error('A atualização foi bloqueada pelas políticas RLS da tabela notes.')
        }

        const { error: clearLinksError } = await supabase
          .from('note_tags')
          .delete()
          .eq('note_id', noteId)
        if (clearLinksError) throw clearLinksError
      } else {
        const { data: createdNote, error: insertError } = await supabase
          .from('notes')
          .insert(payload)
          .select('id')
          .single()
        if (insertError) throw insertError
        noteId = createdNote.id
      }

      const linksPayload = selectedTagIds.map((tagId) => ({
        note_id: noteId,
        tag_id: tagId,
      }))
      const { error: linksError } = await supabase.from('note_tags').insert(linksPayload)
      if (linksError) throw linksError

      await onSaved(isEditing)
    } catch (saveError) {
      console.error('Não foi possível salvar a nota no Supabase.', saveError)
      setError(formatSupabaseError(saveError, 'Não foi possível salvar a nota.'))
    } finally {
      setIsSaving(false)
    }
  }

  const selectedTagsList = selectedTagIds
    .map((id) => tagsById.get(String(id)))
    .filter(Boolean)

  return (
    <ModalPortal onEscape={!isSaving ? onClose : undefined}>
      <div
        className="notes-modal-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isSaving) onClose()
        }}
      >
        <section className="notes-modal note-form-modal" role="dialog" aria-modal="true" aria-labelledby="note-form-title">
          <div className="notes-modal-heading">
            <div>
              <span className="eyebrow">NOTAS</span>
              <h2 id="note-form-title">{isEditing ? 'Editar nota' : 'Nova nota'}</h2>
            </div>
            <button className="notes-modal-close" onClick={onClose} aria-label="Fechar formulário" disabled={isSaving}>
              <X size={20} />
            </button>
          </div>

          <form className="note-form" onSubmit={saveNote}>
            <label className="note-form-field">
              <span>Falha <i>*</i></span>
              <select required value={failure} onChange={(event) => setFailure(event.target.value)}>
                <option value="">Selecione a falha...</option>
                {failures.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>

            <div className="note-form-field">
              <div className="note-tag-field-header">
                <span>
                  Tags <i>*</i>{' '}
                  <small className="note-tag-counter">
                    ({selectedTagsList.length}{' '}
                    {selectedTagsList.length === 1 ? 'selecionada' : 'selecionadas'})
                  </small>
                </span>
                <button type="button" className="notes-secondary-button note-inline-add-tag" onClick={onOpenTag}>
                  <Plus size={14} /> NOVA TAG
                </button>
              </div>

              {tags.length === 0 ? (
                <div className="note-tag-picker-empty">
                  Ainda não existem tags. Clique em <strong>NOVA TAG</strong> para criar a primeira.
                </div>
              ) : (
                <div className="note-tag-picker" role="group" aria-label="Selecionar tags da nota">
                  <div className="note-tag-picker-grid">
                    {tags.map((tag) => {
                      const isSelected = selectedTagIds.some((id) => String(id) === String(tag.id))
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          className={`note-tag-option ${isSelected ? 'is-selected' : ''}`}
                          style={getTagStyle(tag.color)}
                          onClick={() => toggleTag(tag.id)}
                          aria-pressed={isSelected}
                        >
                          <span className="note-tag-dot" aria-hidden="true" />
                          <span>{tag.name}</span>
                          {isSelected && <Check size={13} strokeWidth={3} />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {tagCreatedNotice && <small className="note-form-success">Tag cadastrada e marcada!</small>}
            </div>

            <label className="note-form-field">
              <span>Texto da nota <i>*</i></span>
              <textarea
                required
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder="Digite aqui a informação, orientação ou procedimento técnico que deseja armazenar..."
                rows={8}
              />
            </label>

            {error && <div className="notes-error form-error" role="alert"><AlertCircle size={16} />{error}</div>}

            <div className="notes-modal-actions">
              <button type="button" className="notes-secondary-button" onClick={onClose} disabled={isSaving}>
                CANCELAR
              </button>
              <button type="submit" className="notes-primary-button" disabled={isSaving || tags.length === 0}>
                {isSaving ? 'SALVANDO...' : isEditing ? 'SALVAR ALTERAÇÕES' : 'SALVAR NOTA'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </ModalPortal>
  )
}

export function DeleteNoteModal({ note, tagsById, onClose, onDeleted }) {
  const [error, setError] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const noteTags = getNoteTags(note, tagsById)

  const handleDelete = async () => {
    setError('')
    setIsDeleting(true)
    try {
      const { data: deletedRows, error: deleteError } = await getSupabaseClient()
        .from('notes')
        .delete()
        .eq('id', note.id)
        .select('id')
      if (deleteError) throw deleteError
      if (!deletedRows?.length) {
        throw new Error('A exclusão foi bloqueada pelas políticas RLS da tabela notes.')
      }
      await onDeleted(note.id)
    } catch (deleteErr) {
      console.error('Não foi possível excluir a nota no Supabase.', deleteErr)
      setError(formatSupabaseError(deleteErr, 'Não foi possível excluir a nota.'))
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <ModalPortal onEscape={!isDeleting ? onClose : undefined}>
      <div
        className="notes-modal-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isDeleting) onClose()
        }}
      >
        <section className="notes-modal tag-modal" role="dialog" aria-modal="true" aria-labelledby="delete-note-title">
          <div className="notes-modal-heading">
            <div>
              <span className="eyebrow">CONFIRMAÇÃO</span>
              <h2 id="delete-note-title">Excluir nota</h2>
            </div>
            <button className="notes-modal-close" onClick={onClose} aria-label="Fechar modal" disabled={isDeleting}>
              <X size={20} />
            </button>
          </div>

          <div className="delete-note-body">
            <p>Tem certeza que deseja excluir esta nota permanentemente? Esta ação não pode ser desfeita.</p>
            <div className="delete-note-preview">
              <strong>{note.failure}</strong>
              <div className="note-tags-list">
                {noteTags.length > 0 ? (
                  noteTags.map((tag) => (
                    <span key={tag.id} className="note-tag" style={getTagStyle(tag.color)}>
                      <span className="note-tag-dot" aria-hidden="true" />
                      {tag.name}
                    </span>
                  ))
                ) : (
                  <span className="note-tag">Sem tag</span>
                )}
              </div>
              <p>{note.content}</p>
            </div>
          </div>

          {error && <div className="notes-error form-error" role="alert"><AlertCircle size={16} />{error}</div>}

          <div className="notes-modal-actions">
            <button type="button" className="notes-secondary-button" onClick={onClose} disabled={isDeleting}>
              CANCELAR
            </button>
            <button type="button" className="notes-danger-button" onClick={handleDelete} disabled={isDeleting}>
              <Trash2 size={15} />
              {isDeleting ? 'EXCLUINDO...' : 'EXCLUIR NOTA'}
            </button>
          </div>
        </section>
      </div>
    </ModalPortal>
  )
}
