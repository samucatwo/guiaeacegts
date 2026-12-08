import { Check, Palette, Settings, Sparkles } from 'lucide-react'
import { THEMES, getThemeById } from '../data/themes'
import './configuracoes.css'

export function Configuracoes({ theme, onSelectTheme }) {
  const activeTheme = getThemeById(theme)
  const defaultThemes = THEMES.filter((item) => item.category === 'padrao')
  const alternativeThemes = THEMES.filter((item) => item.category === 'alternativo')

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
              Personalize a aparência do GUIA EACE escolhendo entre os temas padrão ou uma das 5
              opções alternativas modernas. A escolha é aplicada na hora e salva no navegador.
            </p>
          </div>
        </div>

        <div className="settings-active-pill" title="Tema aplicado atualmente">
          <span className="settings-active-dot" aria-hidden="true" />
          <span>Tema ativo: {activeTheme.name}</span>
        </div>
      </header>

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
