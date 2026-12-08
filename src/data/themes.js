export const DEFAULT_THEME_ID = 'dark'
export const THEME_STORAGE_KEY = 'eace-theme'
export const LAST_DARK_THEME_STORAGE_KEY = 'eace-last-dark-theme'

export const THEMES = [
  {
    id: 'dark',
    name: 'Escuro Padrão',
    category: 'padrao',
    mode: 'dark',
    description: 'Azul marinho escuro clássico do GUIA EACE com destaque azul elétrico.',
    preview: {
      bg: '#0b1424',
      sidebar: '#08101d',
      surface: '#111f33',
      border: '#243650',
      text: '#edf4fc',
      accent: '#5da9ff',
    },
  },
  {
    id: 'light',
    name: 'Claro Padrão',
    category: 'padrao',
    mode: 'light',
    description: 'Visual claro de alto contraste para ambientes bem iluminados.',
    preview: {
      bg: '#f2f6fc',
      sidebar: '#e6eef9',
      surface: '#ffffff',
      border: '#d4dfef',
      text: '#152b47',
      accent: '#5da9ff',
    },
  },
  {
    id: 'emerald',
    name: 'Esmeralda Tech',
    category: 'alternativo',
    mode: 'dark',
    description: 'Fundo escuro esverdeado profundo com acentos em verde esmeralda.',
    preview: {
      bg: '#081816',
      sidebar: '#051210',
      surface: '#0f2522',
      border: '#1d403a',
      text: '#e8fbf6',
      accent: '#34d399',
    },
  },
  {
    id: 'violet',
    name: 'Ametista Nocturne',
    category: 'alternativo',
    mode: 'dark',
    description: 'Base noturna índigo com destaque moderno em violeta suave.',
    preview: {
      bg: '#100d1f',
      sidebar: '#0b0817',
      surface: '#19152e',
      border: '#2f2950',
      text: '#f1eefe',
      accent: '#a78bfa',
    },
  },
  {
    id: 'amber',
    name: 'Grafite Âmbar',
    category: 'alternativo',
    mode: 'dark',
    description: 'Grafite minimalista neutro combinado com detalhes dourado âmbar.',
    preview: {
      bg: '#121216',
      sidebar: '#0c0c0f',
      surface: '#1b1b21',
      border: '#2e2e38',
      text: '#f5f5f7',
      accent: '#f59e0b',
    },
  },
  {
    id: 'cyan',
    name: 'Oceano Ciano',
    category: 'alternativo',
    mode: 'dark',
    description: 'Azul oceânico frio com realce vibrante em ciano luminoso.',
    preview: {
      bg: '#071520',
      sidebar: '#050f18',
      surface: '#0e2231',
      border: '#1c3b52',
      text: '#e8f7fc',
      accent: '#22d3ee',
    },
  },
  {
    id: 'rose',
    name: 'Obsidiana Rubi',
    category: 'alternativo',
    mode: 'dark',
    description: 'Tom escuro borgonha discreto com acento contemporâneo em rosa rubi.',
    preview: {
      bg: '#170e15',
      sidebar: '#110910',
      surface: '#231620',
      border: '#3e2739',
      text: '#fdf2f6',
      accent: '#fb7185',
    },
  },
]

export function isValidThemeId(id) {
  return THEMES.some((theme) => theme.id === id)
}

export function getThemeById(id) {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0]
}
