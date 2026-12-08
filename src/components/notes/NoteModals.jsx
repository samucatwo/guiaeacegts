import { useState } from 'react'
import { AlertCircle, Plus, Trash2, X } from 'lucide-react'
import { failures } from '../../data/failures'
import { getTagStyle } from '../../data/tagColors'
import { getSupabaseClient } from '../../lib/supabaseClient'

export function NoteFormModal({
  noteToEdit,
  tags,
  selectedTagId,
  tagCreatedNotice,
  onTagChange,
  onClose,
  onOpenTag,
  onSaved,
}) {
  const isEditing = Boolean(noteToEdit)
  const [failure, setFailure] = useState(noteToEdit?.failure ?? '')
  const [content, setContent] = useState(noteToEdit?.content ?? '')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const selectedTag = tags.find((tag) => String(tag.id) === String(selectedTagId))

  const saveNote = async (event) => {
    event.preventDefault()
    if (!failure || !selectedTagId || !content.trim()) {
      setError('Selecione uma falha, uma tag e preencha o texto da nota.')
      return
    }

    setError('')
    setIsSaving(true)
    try {
      const supabase = getSupabaseClient()
      const payload = {
        failure,
        tag_id: selectedTagId,
        content: content.trim(),
      }

      if (isEditing) {
        const { error: updateError } = await supabase
          .from('notes')
          .update(payload)
          .eq('id', noteToEdit.id)
        if (updateError) throw updateError
      } else {
        const { error: insertError } = await supabase.from('notes').insert(payload)
        if (insertError) throw insertError
      }

      await onSaved(isEditing)
    } catch (saveError) {
      console.error('Não foi possível salvar a nota no Supabase.', saveError)
      setError('Não foi possível salvar a nota. Verifique a conexão e tente novamente.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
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
            <label htmlFor="note-tag">Tag <i>*</i></label>
            <div className="note-tag-select-row">
              <select
                id="note-tag"
                required
                value={selectedTagId}
                onChange={(event) => onTagChange(event.target.value)}
              >
                <option value="">Selecione uma tag...</option>
                {tags.map((tag) => (
                  <option key={tag.id} value={tag.id}>{tag.name}</option>
                ))}
              </select>
              <button type="button" className="notes-secondary-button" onClick={onOpenTag}>
                <Plus size={15} /> NOVA TAG
              </button>
            </div>
            {selectedTag && (
              <div className="note-selected-tag-preview">
                <span>Cor selecionada:</span>
                <span className="note-tag" style={getTagStyle(selectedTag.color)}>
                  <span className="note-tag-dot" aria-hidden="true" />
                  {selectedTag.name}
                </span>
              </div>
            )}
            {tags.length === 0 && (
              <small className="note-form-hint">Ainda não existem tags. Crie sua primeira tag para continuar.</small>
            )}
            {tagCreatedNotice && <small className="note-form-success">Tag cadastrada com sucesso!</small>}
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
  )
}

export function DeleteNoteModal({ note, onClose, onDeleted }) {
  const [error, setError] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDelete = async () => {
    setError('')
    setIsDeleting(true)
    try {
      const { error: deleteError } = await getSupabaseClient().from('notes').delete().eq('id', note.id)
      if (deleteError) throw deleteError
      await onDeleted(note.id)
    } catch (deleteErr) {
      console.error('Não foi possível excluir a nota no Supabase.', deleteErr)
      setError('Não foi possível excluir a nota. Verifique as permissões no Supabase e tente novamente.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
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
            <span className="note-tag" style={getTagStyle(note.tag?.color)}>
              <span className="note-tag-dot" aria-hidden="true" />
              {note.tag?.name ?? 'Tag indisponível'}
            </span>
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
  )
}
