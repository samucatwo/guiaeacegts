import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Info, ListChecks, ShieldCheck } from 'lucide-react'
import { CategoryCard } from './components/CategoryCard'
import { CommandPalette } from './components/CommandPalette'
import { ForceUpdateModal } from './components/ForceUpdateModal'
import { Header } from './components/Header'
import { HomeDashboard } from './components/HomeDashboard'
import { Sidebar } from './components/Sidebar'
import { APP_VERSION, formatVersionLabel } from './data/appVersion'
import { categories } from './data/paralizados'
import {
  applyDisplayPreferences,
  loadLastView,
  loadPreferences,
  saveLastView,
  savePreferences,
} from './data/preferences'
import {
  DEFAULT_THEME_ID,
  LAST_DARK_THEME_STORAGE_KEY,
  THEME_STORAGE_KEY,
  isValidThemeId,
} from './data/themes'
import { useAppUpdates } from './hooks/useAppUpdates'
import { ReformaEscolar } from './pages/ReformaEscolar'
import { EscolaDesativada } from './pages/EscolaDesativada'
import { MudancaEndereco } from './pages/MudancaEndereco'
import './App.css'

const TimestampEditor = lazy(() =>
  import('./pages/TimestampEditor').then((module) => ({ default: module.TimestampEditor }))
)
const Notes = lazy(() => import('./pages/Notes').then((module) => ({ default: module.Notes })))
const MascaraRI = lazy(() =>
  import('./pages/MascaraRI').then((module) => ({ default: module.MascaraRI }))
)
const Croquis = lazy(() =>
  import('./pages/Croquis').then((module) => ({ default: module.Croquis }))
)
const Configuracoes = lazy(() =>
  import('./pages/Configuracoes').then((module) => ({ default: module.Configuracoes }))
)
const Topologia41 = lazy(() =>
  import('./pages/topologias/Topologia41').then((module) => ({ default: module.Topologia41 }))
)
const Topologia42 = lazy(() =>
  import('./pages/topologias/Topologia42').then((module) => ({ default: module.Topologia42 }))
)
const Topologia50 = lazy(() =>
  import('./pages/topologias/Topologia50').then((module) => ({ default: module.Topologia50 }))
)

function App() {
  const [activeView, setActiveView] = useState('inicio')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isCommandOpen, setIsCommandOpen] = useState(false)
  const [lastView, setLastView] = useState(loadLastView)
  const [notesFilterIntent, setNotesFilterIntent] = useState(null)
  const [notesKey, setNotesKey] = useState(0)

  const [preferences, setPreferences] = useState(loadPreferences)
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    return isValidThemeId(saved) ? saved : DEFAULT_THEME_ID
  })
  const updatesState = useAppUpdates()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_STORAGE_KEY, theme)
    if (theme !== 'light') {
      localStorage.setItem(LAST_DARK_THEME_STORAGE_KEY, theme)
    }
  }, [theme])

  useEffect(() => {
    applyDisplayPreferences(preferences)
    savePreferences(preferences)
  }, [preferences])

  useEffect(() => {
    const handleGlobalKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setIsCommandOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleGlobalKey)
    return () => window.removeEventListener('keydown', handleGlobalKey)
  }, [])

  const toggleLightDark = () => {
    if (theme === 'light') {
      const lastDark = localStorage.getItem(LAST_DARK_THEME_STORAGE_KEY)
      setTheme(
        lastDark && isValidThemeId(lastDark) && lastDark !== 'light'
          ? lastDark
          : DEFAULT_THEME_ID
      )
    } else {
      setTheme('light')
    }
  }

  useEffect(() => {
    const titles = {
      notas: 'Notas | GUIA EACE',
      timestamp: 'Timestamp Fotográfico | GUIA EACE',
      'mascara-ri': 'Máscara RI | GUIA EACE',
      croquis: 'Croquis | GUIA EACE',
      configuracoes: 'Configurações | GUIA EACE',
      'topologia-4-1': 'Topologia 4.1 | GUIA EACE',
      'topologia-4-2': 'Topologia 4.2 | GUIA EACE',
      'topologia-5-0': 'Topologia 5.0 | GUIA EACE',
    }
    document.title = titles[activeView] || 'GUIA EACE'
  }, [activeView])

  const navigate = useCallback((view) => {
    if (view === 'notas') {
      setNotesFilterIntent(null)
    }
    if (view !== 'inicio') {
      saveLastView(view)
      setLastView(view)
    }
    setActiveView(view)
    setIsSidebarOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const openNotesWithFilter = useCallback((filter) => {
    setNotesFilterIntent(filter || null)
    setNotesKey((prev) => prev + 1)
    saveLastView('notas')
    setLastView('notas')
    setActiveView('notas')
    setIsSidebarOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const activeCategory = categories.find((category) => category.id === activeView)

  return (
    <div className="app-shell">
      <Sidebar
        activeView={activeView}
        onNavigate={navigate}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        categories={categories}
      />
      <div className="main-shell">
        <Header
          theme={theme}
          onToggleTheme={toggleLightDark}
          onOpenMenu={() => setIsSidebarOpen(true)}
          onOpenCommandPalette={() => setIsCommandOpen(true)}
          updatesState={updatesState}
          activeView={activeView}
        />
        <main className="main-content">
          {activeView === 'timestamp' ? (
            <Suspense fallback={<div className="empty-state">Carregando editor fotográfico...</div>}>
              <TimestampEditor />
            </Suspense>
          ) : activeView === 'notas' ? (
            <Suspense fallback={<div className="empty-state">Carregando notas...</div>}>
              <Notes
                key={notesKey}
                initialFilter={notesFilterIntent}
                defaultSupport={preferences.defaultSupport}
              />
            </Suspense>
          ) : activeView === 'mascara-ri' ? (
            <Suspense fallback={<div className="empty-state">Carregando Máscara RI...</div>}>
              <MascaraRI
                key={`${preferences.defaultSupport}|${preferences.supports.join(',')}`}
                preferences={preferences}
              />
            </Suspense>
          ) : activeView === 'croquis' ? (
            <Suspense fallback={<div className="empty-state">Carregando editor de croquis...</div>}>
              <Croquis />
            </Suspense>
          ) : activeView === 'configuracoes' ? (
            <Suspense fallback={<div className="empty-state">Carregando Configurações...</div>}>
              <Configuracoes
                theme={theme}
                onSelectTheme={setTheme}
                preferences={preferences}
                onUpdatePreferences={setPreferences}
              />
            </Suspense>
          ) : activeView === 'topologia-4-1' ? (
            <Suspense fallback={<div className="empty-state">Carregando Topologia 4.1...</div>}>
              <Topologia41 onBack={() => navigate('inicio')} />
            </Suspense>
          ) : activeView === 'topologia-4-2' ? (
            <Suspense fallback={<div className="empty-state">Carregando Topologia 4.2...</div>}>
              <Topologia42 onBack={() => navigate('inicio')} />
            </Suspense>
          ) : activeView === 'topologia-5-0' ? (
            <Suspense fallback={<div className="empty-state">Carregando Topologia 5.0...</div>}>
              <Topologia50 onBack={() => navigate('inicio')} />
            </Suspense>
          ) : activeView === 'reforma-escolar' ? (
            <ReformaEscolar onBack={() => navigate('paralizados')} />
          ) : activeView === 'escola-desativada' ? (
            <EscolaDesativada onBack={() => navigate('paralizados')} />
          ) : activeView === 'mudanca-endereco' ? (
            <MudancaEndereco onBack={() => navigate('paralizados')} />
          ) : activeCategory ? (
            <CategoryPage category={activeCategory} onBack={() => navigate('inicio')} />
          ) : activeView === 'paralizados' ? (
            <CategoriesPage categories={categories} onOpen={navigate} />
          ) : (
            <HomeDashboard
              categories={categories}
              onNavigate={navigate}
              onOpenNotesWithFilter={openNotesWithFilter}
              onOpenCommandPalette={() => setIsCommandOpen(true)}
              lastView={lastView}
            />
          )}
        </main>
        <footer className="footer">
          <span>GUIA EACE</span>
          <span>
            Versão {formatVersionLabel(updatesState.latestUpdate?.version || APP_VERSION)}
          </span>
        </footer>
      </div>

      {isCommandOpen && (
        <CommandPalette
          onClose={() => setIsCommandOpen(false)}
          onNavigate={navigate}
          onOpenNotesWithFilter={openNotesWithFilter}
        />
      )}

      <ForceUpdateModal
        update={updatesState.pendingForceUpdate}
        onReload={updatesState.applyForceUpdate}
      />
    </div>
  )
}

function CategoriesPage({ categories: visibleCategories, onOpen }) {
  return (
    <>
      <PageIntro
        eyebrow="Paralisados"
        title="Categorias de atendimento"
        description="Selecione uma situação para acessar sua estrutura de orientação."
        icon={<ListChecks size={22} />}
      />
      <div className="category-grid">
        {visibleCategories.map((category) => (
          <CategoryCard key={category.id} category={category} onOpen={() => onOpen(category.id)} />
        ))}
      </div>
    </>
  )
}

function CategoryPage({ category, onBack }) {
  const Icon = category.icon
  return (
    <>
      <button className="back-button" onClick={onBack}>
        <ArrowLeft size={16} /> Voltar para início
      </button>
      <PageIntro
        eyebrow="Categoria de paralisação"
        title={category.title}
        description={category.description}
        icon={<Icon size={22} />}
      />
      <div className="procedure-layout">
        <section className="empty-procedure">
          <div className={`large-category-icon ${category.accent}`}>
            <Icon size={28} />
          </div>
          <h2>Conteúdo do procedimento será disponibilizado em breve.</h2>
          <p>Esta página já está preparada para receber as orientações oficiais desta categoria.</p>
          <div className="notice">
            <Info size={17} />
            <span>Nenhuma regra, prazo ou exigência foi adicionada nesta versão.</span>
          </div>
        </section>
        <aside className="future-structure">
          <div className="aside-heading">
            <ShieldCheck size={17} />
            <span>Estrutura prevista</span>
          </div>
          {category.fields.map((field) => (
            <div className="structure-row" key={field}>
              <span>{field}</span>
              <span className="pending-dot" />
            </div>
          ))}
        </aside>
      </div>
    </>
  )
}

function PageIntro({ eyebrow, title, description, icon }) {
  return (
    <div className="page-intro">
      <div className="page-intro-icon">{icon}</div>
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </div>
  )
}

export default App
