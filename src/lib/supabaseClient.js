import { createClient } from '@supabase/supabase-js'

let supabase

export function getSupabaseClient() {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Configuração do Supabase não encontrada.')
  }

  if (!supabase) {
    supabase = createClient(supabaseUrl, supabaseKey)
  }

  return supabase
}

export function formatSupabaseError(error, fallback) {
  if (error?.code === '42501') {
    return 'Permissão negada no Supabase (código 42501). Execute o script SQL em supabase/notes_tags_update.sql no SQL Editor do Supabase.'
  }

  if (['42703', '42P01', 'PGRST200'].includes(error?.code)) {
    return `Estrutura do banco desatualizada (${error.code}). Execute o script SQL em supabase/notes_tags_update.sql no SQL Editor do Supabase.`
  }

  if (error?.message) {
    return `${fallback} (${error.code ? `${error.code}: ` : ''}${error.message})`
  }

  return fallback
}
