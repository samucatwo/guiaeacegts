import { useState } from 'react'
import {
  AlertCircle,
  Check,
  Palette,
  Plus,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react'
import {
  DEFAULT_PREFERENCES,
  DEFAULT_SUPPORTS,
  canonicalizeSupportName,
  normalizeAnalystKey,
} from '../data/preferences'
import { THEMES, getThemeById } from '../data/themes'
import './configuracoes.css'

export function Configuracoes({
  theme,
  onSelectTheme,
  preferences = DEFAULT_PREFERENCES,
  onUpdatePreferences,
}) {
  const [newSupport, setNewSupport] = useState('')
  const [supportError, setSupportError] = useState('')

  const activeTheme = getThemeById(theme)
  const defaultThemes = THEMES.filter((item) => item.category === 'padrao')
  const alternativeThemes = THEMES.filter((item) => item.category === 'alternativo')

  const updatePref = (patch) => {
    if (!onUpdatePreferences) return
    onUpdatePreferences((prev) => ({ ...prev, ...patch }))
  }

  const handleAddSupport = (event) => {
    event.preventDefault()
    const clean = canonicalizeSupportName(newSupport)
    if (!clean) {
      setSupportError('Digite o nome do suporte para adicionar.')
      return
    }
    if (
      preferences.supports.some(
        (item) => normalizeAnalystKey(item) === normalizeAnalystKey(clean)
      )
    ) {
      setSupportError('Este suporte já está na lista.')
      return
    }

    updatePref({ supports: [...preferences.supports, clean] })
    setNewSupport('')
    setSupportError('')
  }

  const handleRemoveSupport = (name) => {
    if (preferences.supports.length <= 1) {
      setSupportError('Mantenha pelo menos 1 suporte cadastrado na lista.')
      return
    }
    const nextSupports = preferences.supports.filter((item) => item !== name)
    const nextDefault =
      preferences.defaultSupport === name ? '' : preferences.defaultSupport
    updatePref({ supports: nextSupports, defaultSupport: nextDefault })
    setSupportError('')
  }

  const handleRestoreSupports = () => {
    const nextDefault = DEFAULT_SUPPORTS.includes(preferences.defaultSupport)
      ? preferences.defaultSupport
      : ''
    updatePref({ supports: [...DEFAULT_SUPPORTS], defaultSupport: nextDefault })
    setSupportError('')
  }

  return (
    <section className="settings-page">
      <header className="settings-heading">
        <div className="settings-intro">
          <div className="settings-title-icon">
            <Settings size={21} />
          </div>
          <div>
            <span className="eyebrow">
              <span className="eyebrow-line" /> Preferências do sistema
            </span>
            <h1>Configurações</h1>
            <p>
              Personalize temas, suas preferências de analista para a Máscara RI e o conforto
              visual da interface. Tudo fica salvo automaticamente no navegador.
            </p>
          </div>
        </div>

        <div className="settings-active-pill" title="Tema aplicado atualmente">
          <span className="settings-active-dot" aria-hidden="true" />
          <span>Tema ativo: {activeTheme.name}</span>
        </div>
      </header>

      <section className="settings-section" aria-label="Perfil do Analista e Máscara RI">
        <div className="settings-section-header">
          <div className="settings-section-title">
            <div className="settings-section-icon">
              <UserCheck size={18} />
            </div>
            <div>
              <h2>Perfil do Analista & Máscara RI</h2>
              <p>
                Defina seu nome padrão e gerencie a lista de suportes exibida no seletor da Máscara
                RI.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="settings-ghost-btn"
            onClick={handleRestoreSupports}
            title="Restaurar lista padrão de suportes"
          >
            <RotateCcw size={13} />
            <span>Restaurar padrão</span>
          </button>
        </div>

        <div className="settings-analyst-grid">
          <label className="settings-field">
            <span>Suporte padrão</span>
            <select
              value={preferences.defaultSupport}
              onChange={(event) => updatePref({ defaultSupport: event.target.value })}
            >
              <option value="">Nenhum (escolher manualmente)</option>
              {preferences.supports.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <small className="settings-hint">
              Pré-selecionado automaticamente ao abrir ou limpar a Máscara RI e ao preencher a
              variável <code>[SUPORTE]</code> em Notas.
            </small>
          </label>

          <div className="settings-field">
            <span>Lista de suportes cadastrados ({preferences.supports.length})</span>
            <form className="settings-add-row" onSubmit={handleAddSupport}>
              <input
                type="text"
                value={newSupport}
                onChange={(event) => {
                  setNewSupport(event.target.value)
                  if (supportError) setSupportError('')
                }}
                placeholder="Adicionar novo suporte..."
              />
              <button type="submit" className="settings-add-btn">
                <Plus size={14} />
                <span>Adicionar</span>
              </button>
            </form>

            {supportError && (
              <div className="settings-inline-error" role="alert">
                <AlertCircle size={14} />
                <span>{supportError}</span>
              </div>
            )}

            <div className="settings-chips-list">
              {preferences.supports.map((name) => {
                const isDefault = preferences.defaultSupport === name
                return (
                  <span
                    key={name}
                    className={`settings-support-chip ${isDefault ? 'is-default' : ''}`}
                  >
                    <span>{name}</span>
                    {isDefault && <em className="settings-chip-tag">Padrão</em>}
                    <button
                      type="button"
                      className="settings-chip-remove"
                      onClick={() => handleRemoveSupport(name)}
                      aria-label={`Remover ${name}`}
                      title={`Remover ${name}`}
                    >
                      <X size={13} />
                    </button>
                  </span>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="settings-section" aria-label="Densidade e leitura">
        <div className="settings-section-header">
          <div className="settings-section-title">
            <div className="settings-section-icon">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <h2>Densidade e Leitura</h2>
              <p>Ajuste o espaçamento dos cards e o tamanho do texto nas telas de leitura.</p>
            </div>
          </div>
        </div>

        <div className="settings-analyst-grid">
          <div className="settings-field">
            <span>Densidade da interface</span>
            <div className="settings-segmented" role="group" aria-label="Densidade da interface">
              <button
                type="button"
                className={`settings-seg-btn ${preferences.density === 'normal' ? 'is-active' : ''}`}
                onClick={() => updatePref({ density: 'normal' })}
                aria-pressed={preferences.density === 'normal'}
              >
                {preferences.density === 'normal' && <Check size={14} />}
                <span>Confortável</span>
              </button>
              <button
                type="button"
                className={`settings-seg-btn ${preferences.density === 'compact' ? 'is-active' : ''}`}
                onClick={() => updatePref({ density: 'compact' })}
                aria-pressed={preferences.density === 'compact'}
              >
                {preferences.density === 'compact' && <Check size={14} />}
                <span>Compacto</span>
              </button>
            </div>
            <small className="settings-hint">
              O modo compacto reduz espaçamentos para exibir mais notas e cards na tela.
            </small>
          </div>

          <div className="settings-field">
            <span>Tamanho do texto</span>
            <div className="settings-segmented is-three" role="group" aria-label="Tamanho do texto">
              {[
                { id: 'sm', label: 'Pequeno' },
                { id: 'md', label: 'Padrão' },
                { id: 'lg', label: 'Grande' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`settings-seg-btn ${preferences.fontScale === opt.id ? 'is-active' : ''}`}
                  onClick={() => updatePref({ fontScale: opt.id })}
                  aria-pressed={preferences.fontScale === opt.id}
                >
                  {preferences.fontScale === opt.id && <Check size={14} />}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
            <div className="settings-font-preview">
              Prévia das notas: texto ajustado dinamicamente para leitura rápida.
            </div>
          </div>
        </div>
      </section>

      <section className="settings-section" aria-label="Aparência e Temas">
        <div className="settings-section-header">
          <div className="settings-section-title">
            <div className="settings-section-icon">
              <Palette size={18} />
            </div>
            <div>
              <h2>Temas de aparência</h2>
              <p>Escolha a paleta visual que melhor se adapta ao seu ambiente de trabalho.</p>
            </div>
          </div>
        </div>

        <div className="settings-group">
          <div className="settings-group-label">
            <span>Temas padrão</span>
            <span className="settings-group-count">2 opções</span>
          </div>
          <div className="themes-grid is-defaults">
            {defaultThemes.map((item) => (
              <ThemeOptionCard
                key={item.id}
                item={item}
                isSelected={theme === item.id}
                onSelect={() => onSelectTheme(item.id)}
              />
            ))}
          </div>
        </div>

        <div className="settings-group">
          <div className="settings-group-label">
            <span>
              <Sparkles size={11} style={{ verticalAlign: '-1px', marginRight: '5px' }} />
              Temas alternativos modernos
            </span>
            <span className="settings-group-count">5 opções</span>
          </div>
          <div className="themes-grid">
            {alternativeThemes.map((item) => (
              <ThemeOptionCard
                key={item.id}
                item={item}
                isSelected={theme === item.id}
                onSelect={() => onSelectTheme(item.id)}
              />
            ))}
          </div>
        </div>
      </section>
    </section>
  )
}

function ThemeOptionCard({ item, isSelected, onSelect }) {
  const { preview } = item

  return (
    <button
      type="button"
      className={`theme-card ${isSelected ? 'is-selected' : ''}`}
      onClick={onSelect}
      aria-pressed={isSelected}
    >
      <div
        className="theme-preview-box"
        style={{ background: preview.bg, borderColor: preview.border }}
        aria-hidden="true"
      >
        <div
          className="theme-preview-sidebar"
          style={{ background: preview.sidebar, borderColor: preview.border }}
        >
          <span className="theme-preview-brand" style={{ background: preview.accent }} />
          <span className="theme-preview-nav-line is-accent" style={{ background: preview.accent }} />
          <span className="theme-preview-nav-line" style={{ background: preview.text }} />
          <span className="theme-preview-nav-line" style={{ background: preview.text }} />
        </div>

        <div className="theme-preview-main">
          <div className="theme-preview-topbar">
            <span className="theme-preview-bar" style={{ background: preview.text }} />
            <span className="theme-preview-pill" style={{ background: preview.accent }} />
          </div>
          <div className="theme-preview-cards">
            <div
              className="theme-preview-card"
              style={{ background: preview.surface, borderColor: preview.border }}
            >
              <span className="theme-preview-card-line" style={{ background: preview.text }} />
              <span className="theme-preview-card-accent" style={{ background: preview.accent }} />
            </div>
            <div
              className="theme-preview-card"
              style={{ background: preview.surface, borderColor: preview.border }}
            >
              <span className="theme-preview-card-line" style={{ background: preview.text }} />
              <span className="theme-preview-card-accent" style={{ background: preview.border }} />
            </div>
          </div>
        </div>
      </div>

      <div className="theme-card-body">
        <div className="theme-card-top">
          <strong>{item.name}</strong>
          {isSelected && (
            <span className="theme-card-badge">
              <Check size={11} strokeWidth={3} /> Ativo
            </span>
          )}
        </div>
        <p className="theme-card-desc">{item.description}</p>
        <div className="theme-card-swatches">
          <span className="theme-swatch-dot" style={{ background: preview.bg }} title="Fundo" />
          <span className="theme-swatch-dot" style={{ background: preview.surface }} title="Superfície" />
          <span className="theme-swatch-dot" style={{ background: preview.accent }} title="Cor primária" />
          <span className="theme-swatch-label">{item.mode === 'light' ? 'Claro' : 'Escuro'}</span>
        </div>
      </div>
    </button>
  )
}
