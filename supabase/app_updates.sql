-- ============================================================
-- GUIA EACE — Sistema de Atualizações e Notificações (app_updates)
-- Execute este script completo no Supabase -> SQL Editor
-- ============================================================

-- 1. Tabela de atualizações (publicada apenas pelo admin no painel do Supabase)
CREATE TABLE IF NOT EXISTS public.app_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version text NOT NULL UNIQUE,
  title text NOT NULL,
  message text NOT NULL,
  force_reload boolean NOT NULL DEFAULT true,
  published_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS app_updates_published_at_idx
  ON public.app_updates (published_at DESC);

-- 2. Permissões somente leitura para o frontend (Opção A — mais segura)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE public.app_updates TO anon, authenticated;

ALTER TABLE public.app_updates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read app_updates" ON public.app_updates;
CREATE POLICY "Public can read app_updates"
  ON public.app_updates
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- 3. Habilita Supabase Realtime para aviso instantâneo sem precisar dar F5
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'app_updates'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.app_updates;
    END IF;
  END IF;
END $$;

-- 4. Primeira versão oficial (1.0.0)
INSERT INTO public.app_updates (version, title, message, force_reload)
VALUES (
  '1.0.0',
  'Lançamento inicial do GUIA EACE v1.0.0',
  E'• Dashboard inicial com métricas reais, Top 3 notas e atalhos rápidos\n• Busca Global Rápida (Ctrl + K) para páginas, falhas, notas e equipamentos\n• Módulo de Notas com tags coloridas, múltiplas tags, variáveis dinâmicas ([ESCOLA], [INEP], [DATA]) e destaques por visualizações\n• Máscara RI com lista configurável de suportes e cópia padronizada\n• Timestamp Fotográfico, Topologias interativas e fluxos de Paralisados\n• Menu Configurações com 7 temas, suporte padrão, modo compacto e tamanho de fonte\n• Central de Notificações e sistema automático de atualizações',
  true
)
ON CONFLICT (version) DO NOTHING;

-- 5. Recarrega cache do PostgREST
NOTIFY pgrst, 'reload schema';
