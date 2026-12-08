import { useMemo, useState } from 'react'
import { AlertCircle, Check, Pencil, Plus, Tags, Trash2, X } from 'lucide-react'
import {
  DEFAULT_TAG_COLOR,
  TAG_COLOR_PALETTE,
  getNoteTags,
  getTagStyle,
  normalizeTagColor,
} from '../../data/tagColors'
import { formatSupabaseError, getSupabaseClient } from '../../lib/supabaseClient'
import { ModalPortal } from './ModalPortal'

function TagColorPicker({ value, onChange, disabled, previewName }) {
  const normalized = normalizeTagColor(value)

  return (
    <div className="tag-color-picker">
      <div className="tag-color-swatches" role="radiogroup" aria-label="Selecionar cor da tag">
        {TAG_COLOR_PALETTE.map((swatch) => {
          const isSelected = normalized === swatch.value
          return (
            <button
              key={swatch.value}
              type="button"
              className={`tag-color-swatch ${isSelected ? 'is-selected' : ''}`}
              style={{ backgroundColor: swatch.value }}
              onClick={() => onChange(swatch.value)}
              disabled={disabled}
              title={swatch.label}
              aria-label={`Cor ${swatch.label}`}
              aria-checked={isSelected}
              role="radio"
            >
              {isSelected && <Check size={13} strokeWidth={3} />}
            </button>
          )
        })}

        <label className="tag-color-custom" title="Escolher outra cor">
          <input
            type="color"
            value={normalized}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
            aria-label="Cor personalizada da tag"
          />
          <span>{normalized.toUpperCase()}</span>
        </label>
      </div>

      <div className="tag-color-preview">
        <span>Prévia:</span>
        <span className="note-tag" style={getTagStyle(normalized)}>
          <span className="note-tag-dot" aria-hidden="true" />
          {previewName?.trim() || 'Exemplo de tag'}
        </span>
      </div>
    </div>
  )
}

export function TagQuickCreateModal({ onClose, onCreated }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(DEFAULT_TAG_COLOR)
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const saveTag = async (event) => {
    event.preventDefault()
    const tagName = name.trim()
    if (!tagName) {
      setError('Informe o nome da tag.')
      return
    }

    setIsSaving(true)
    setError('')
    try {
      const supabase = getSupabaseClient()
      const { data: existingTags, error: lookupError } = await supabase.from('tags').select('id, name')
      if (lookupError) throw lookupError
      if (existingTags.some((tag) => tag.name.trim().toLocaleLowerCase('pt-BR') === tagName.toLocaleLowerCase('pt-BR'))) {
        setError('Já existe uma tag com esse nome.')
        return
      }

      const { data, error: insertError } = await supabase
        .from('tags')
        .insert({ name: tagName, color: normalizeTagColor(color) })
        .select('id, name, color')
        .single()
      if (insertError) {
        if (insertError.code === '23505') {
          setError('Já existe uma tag com esse nome.')
          return
        }
        throw insertError
      }
      onCreated(data)
    } catch (saveError) {
      console.error('Não foi possível cadastrar a tag no Supabase.', saveError)
      setError(formatSupabaseError(saveError, 'Não foi possível salvar a tag.'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <ModalPortal onEscape={!isSaving ? onClose : undefined}>
      <div
        className="notes-modal-backdrop tag-modal-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isSaving) onClose()
        }}
      >
        <section className="notes-modal tag-modal" role="dialog" aria-modal="true" aria-labelledby="tag-modal-title">
          <div className="notes-modal-heading">
            <div>
              <span className="eyebrow">CATEGORIZAÇÃO</span>
              <h2 id="tag-modal-title">Nova tag</h2>
            </div>
            <button className="notes-modal-close" onClick={onClose} aria-label="Fechar modal" disabled={isSaving}>
              <X size={20} />
            </button>
          </div>
          <form className="note-form" onSubmit={saveTag}>
            <label className="note-form-field">
              <span>Nome da tag <i>*</i></span>
              <input
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Digite o nome da nova tag..."
              />
            </label>
            <div className="note-form-field">
              <span>Cor da tag</span>
              <TagColorPicker value={color} onChange={setColor} disabled={isSaving} previewName={name} />
            </div>
            {error && <div className="notes-error form-error" role="alert"><AlertCircle size={16} />{error}</div>}
            <div className="notes-modal-actions">
              <button type="button" className="notes-secondary-button" onClick={onClose} disabled={isSaving}>CANCELAR</button>
              <button type="submit" className="notes-primary-button" disabled={isSaving}>
                {isSaving ? 'SALVANDO...' : 'SALVAR TAG'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </ModalPortal>
  )
}

export function TagManagerModal({ tags, notes, tagsById, onClose, onTagsChanged }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(DEFAULT_TAG_COLOR)
  const [editingTag, setEditingTag] = useState(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  const tagUsageMap = useMemo(() => {
    const counts = new Map()
    for (const note of notes) {
      for (const tag of getNoteTags(note, tagsById)) {
        const key = String(tag.id)
        counts.set(key, (counts.get(key) || 0) + 1)
      }
    }
    return counts
  }, [notes, tagsById])

  const resetForm = () => {
    setName('')
    setColor(DEFAULT_TAG_COLOR)
    setEditingTag(null)
    setError('')
  }

  const startEditing = (tag) => {
    setEditingTag(tag)
    setName(tag.name)
    setColor(normalizeTagColor(tag.color))
    setConfirmDeleteId(null)
    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const tagName = name.trim()
    if (!tagName) {
      setError('Informe o nome da tag.')
      return
    }

    const duplicated = tags.some(
      (tag) =>
        tag.id !== editingTag?.id &&
        tag.name.trim().toLocaleLowerCase('pt-BR') === tagName.toLocaleLowerCase('pt-BR')
    )
    if (duplicated) {
      setError('Já existe uma tag com esse nome.')
      return
    }

    setIsSaving(true)
    setError('')
    try {
      const supabase = getSupabaseClient()
      const payload = { name: tagName, color: normalizeTagColor(color) }

      if (editingTag) {
        const { data: updatedRows, error: updateError } = await supabase
          .from('tags')
          .update(payload)
          .eq('id', editingTag.id)
          .select('id')
        if (updateError) {
          if (updateError.code === '23505') {
            setError('Já existe uma tag com esse nome.')
            return
          }
          throw updateError
        }
        if (!updatedRows?.length) {
          throw new Error('A atualização foi bloqueada pelas políticas RLS da tabela tags.')
        }
        resetForm()
        await onTagsChanged('Tag atualizada com sucesso!')
      } else {
        const { error: insertError } = await supabase.from('tags').insert(payload)
        if (insertError) {
          if (insertError.code === '23505') {
            setError('Já existe uma tag com esse nome.')
            return
          }
          throw insertError
        }
        resetForm()
        await onTagsChanged('Tag cadastrada com sucesso!')
      }
    } catch (saveError) {
      console.error('Não foi possível salvar a tag no Supabase.', saveError)
      setError(formatSupabaseError(saveError, 'Não foi possível salvar a tag.'))
    } finally {
      setIsSaving(false)
    }
  }

  const requestDelete = (tag) => {
    setError('')
    const usageCount = tagUsageMap.get(String(tag.id)) || 0
    if (usageCount > 0) {
      setConfirmDeleteId(null)
      setError(
        `A tag "${tag.name}" está vinculada a ${usageCount} ${usageCount === 1 ? 'nota' : 'notas'}. Remova essa tag das notas antes de excluir.`
      )
      return
    }
    setConfirmDeleteId(tag.id)
  }

  const executeDelete = async (tag) => {
    setDeletingId(tag.id)
    setError('')
    try {
      const { data: deletedRows, error: deleteError } = await getSupabaseClient()
        .from('tags')
        .delete()
        .eq('id', tag.id)
        .select('id')
      if (deleteError) {
        if (deleteError.code === '23503') {
          setError('Esta tag ainda está vinculada a uma ou mais notas. Remova o vínculo antes de excluir.')
          setConfirmDeleteId(null)
          return
        }
        throw deleteError
      }
      if (!deletedRows?.length) {
        throw new Error('A exclusão foi bloqueada pelas políticas RLS da tabela tags.')
      }

      if (editingTag?.id === tag.id) resetForm()
      setConfirmDeleteId(null)
      await onTagsChanged('Tag excluída com sucesso!')
    } catch (deleteErr) {
      console.error('Não foi possível excluir a tag no Supabase.', deleteErr)
      setError(formatSupabaseError(deleteErr, 'Não foi possível excluir a tag.'))
    } finally {
      setDeletingId(null)
    }
  }

  const isBusy = isSaving || deletingId !== null

  return (
    <ModalPortal onEscape={!isBusy ? onClose : undefined}>
      <div
        className="notes-modal-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isBusy) onClose()
        }}
      >
        <section
          className="notes-modal tag-manager-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tag-manager-title"
        >
          <div className="notes-modal-heading">
            <div>
              <span className="eyebrow"><Tags size={12} /> CATEGORIZAÇÃO</span>
              <h2 id="tag-manager-title">Gerenciar tags</h2>
            </div>
            <button className="notes-modal-close" onClick={onClose} aria-label="Fechar modal" disabled={isBusy}>
              <X size={20} />
            </button>
          </div>

          <form className="note-form tag-manager-form" onSubmit={handleSubmit}>
            <label className="note-form-field">
              <span>{editingTag ? `Editando "${editingTag.name}"` : 'Nova tag'} <i>*</i></span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nome da tag..."
                disabled={isBusy}
              />
            </label>

            <div className="note-form-field">
              <span>Cor da tag</span>
              <TagColorPicker value={color} onChange={setColor} disabled={isBusy} previewName={name} />
            </div>

            {error && <div className="notes-error form-error" role="alert"><AlertCircle size={16} />{error}</div>}

            <div className="notes-modal-actions">
              {editingTag && (
                <button type="button" className="notes-secondary-button" onClick={resetForm} disabled={isBusy}>
                  CANCELAR EDIÇÃO
                </button>
              )}
              <button type="submit" className="notes-primary-button" disabled={isBusy}>
                {editingTag ? <Check size={15} /> : <Plus size={15} />}
                {isSaving ? 'SALVANDO...' : editingTag ? 'SALVAR ALTERAÇÕES' : 'CRIAR TAG'}
              </button>
            </div>
          </form>

          <div className="tag-manager-divider" />

          <div className="tag-manager-list-header">
            <span>Tags cadastradas ({tags.length})</span>
          </div>

          {tags.length === 0 ? (
            <p className="tag-manager-empty">Nenhuma tag cadastrada até o momento.</p>
          ) : (
            <div className="tag-manager-list">
              {tags.map((tag) => {
                const usageCount = tagUsageMap.get(String(tag.id)) || 0
                const isConfirming = confirmDeleteId === tag.id
                const isDeletingThis = deletingId === tag.id

                return (
                  <div
                    key={tag.id}
                    className={`tag-manager-item ${editingTag?.id === tag.id ? 'is-editing' : ''}`}
                  >
                    <div className="tag-manager-item-info">
                      <span className="note-tag" style={getTagStyle(tag.color)}>
                        <span className="note-tag-dot" aria-hidden="true" />
                        {tag.name}
                      </span>
                      <span className="tag-usage-count">
                        {usageCount === 0
                          ? 'Sem notas vinculadas'
                          : `${usageCount} ${usageCount === 1 ? 'nota' : 'notas'}`}
                      </span>
                    </div>

                    {isConfirming ? (
                      <div className="tag-inline-confirm">
                        <span>Excluir?</span>
                        <button
                          type="button"
                          className="tag-inline-btn is-danger"
                          onClick={() => executeDelete(tag)}
                          disabled={isBusy}
                        >
                          {isDeletingThis ? 'Excluindo...' : 'Confirmar'}
                        </button>
                        <button
                          type="button"
                          className="tag-inline-btn"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isBusy}
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <div className="tag-manager-item-actions">
                        <button
                          type="button"
                          className="note-action-icon"
                          onClick={() => startEditing(tag)}
                          disabled={isBusy}
                          title={`Editar tag ${tag.name}`}
                          aria-label={`Editar tag ${tag.name}`}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="note-action-icon is-danger"
                          onClick={() => requestDelete(tag)}
                          disabled={isBusy}
                          title={`Excluir tag ${tag.name}`}
                          aria-label={`Excluir tag ${tag.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </ModalPortal>
  )
}
