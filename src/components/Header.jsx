import { Menu, Moon, Search, Sun } from 'lucide-react'

export function Header({ theme, onToggleTheme, onOpenMenu, searchTerm, onSearch, activeView, showSearch }) {
  const isTopologia = activeView.startsWith('topologia')
  const topologiaSub =
    activeView === 'topologia-4-1'
      ? 'Topologia 4.1'
      : activeView === 'topologia-4-2'
      ? 'Topologia 4.2'
      : activeView === 'topologia-5-0'
      ? 'Topologia 5.0'
      : 'Topologias'

  const breadcrumbTitle =
    activeView === 'notas'
      ? 'Notas'
      : activeView === 'timestamp'
      ? 'Timestamp Fotográfico'
      : activeView === 'mascara-ri'
      ? 'Máscara RI'
      : activeView === 'configuracoes'
      ? 'Configurações'
      : activeView === 'inicio'
      ? 'Início'
      : activeView === 'paralizados'
      ? 'Paralisados'
      : 'Procedimentos'

  return (
    <header className="topbar">
      <button className="icon-button menu-trigger" onClick={onOpenMenu} aria-label="Abrir menu">
        <Menu size={20} />
      </button>

      <div className="breadcrumb">
        <span>GUIA EACE</span>
        <span className="breadcrumb-separator">/</span>
        {isTopologia ? (
          <>
            <span>Topologias</span>
            <span className="breadcrumb-separator">/</span>
            <strong>{topologiaSub}</strong>
          </>
        ) : (
          <strong>{breadcrumbTitle}</strong>
        )}
      </div>

      <div className="topbar-actions">
        {showSearch && (
          <label className="search-box">
            <Search size={17} />
            <input
              value={searchTerm}
              onChange={(event) => onSearch(event.target.value)}
              placeholder="Buscar categoria..."
              aria-label="Buscar categoria"
            />
            <kbd>⌘ K</kbd>
          </label>
        )}
        <button
          className="theme-toggle"
          onClick={onToggleTheme}
          aria-label={`Ativar tema ${theme === 'light' ? 'escuro' : 'claro'}`}
        >
          {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          <span>{theme === 'light' ? 'Escuro' : 'Claro'}</span>
        </button>
      </div>
    </header>
  )
}
