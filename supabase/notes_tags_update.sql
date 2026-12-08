-- ============================================================
-- GUIA EACE — Atualização das tabelas public.tags e public.notes
-- Execute este script no Supabase -> SQL Editor
-- ============================================================

-- 1. Cor nas tags
ALTER TABLE public.tags
  ADD COLUMN IF NOT EXISTS color text NOT NULL DEFAULT '#5da9ff';

-- 2. Contador de visualizações/cópias nas notas
ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS views_count integer NOT NULL DEFAULT 0;

-- 3. Políticas RLS para permitir UPDATE e DELETE com a chave pública (anon)
DROP POLICY IF EXISTS "Public can update notes" ON public.notes;
CREATE POLICY "Public can update notes"
  ON public.notes
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete notes" ON public.notes;
CREATE POLICY "Public can delete notes"
  ON public.notes
  FOR DELETE
  TO anon
  USING (true);

DROP POLICY IF EXISTS "Public can update tags" ON public.tags;
CREATE POLICY "Public can update tags"
  ON public.tags
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete tags" ON public.tags;
CREATE POLICY "Public can delete tags"
  ON public.tags
  FOR DELETE
  TO anon
  USING (true);

-- 4. Função RPC atômica para incrementar visualizações ao copiar uma nota
--    Detecta automaticamente o tipo da coluna public.notes.id (uuid, bigint, integer, etc.)
DO $$
DECLARE
  note_id_type text;
BEGIN
  SELECT format_type(a.atttypid, a.atttypmod)
    INTO note_id_type
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public'
     AND c.relname = 'notes'
     AND a.attname = 'id'
     AND NOT a.attisdropped;

  IF note_id_type IS NULL THEN
    RAISE EXCEPTION 'Coluna public.notes.id não encontrada.';
  END IF;

  EXECUTE format(
    $fn$
    CREATE OR REPLACE FUNCTION public.increment_note_views(target_note_id %s)
    RETURNS integer
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $body$
    DECLARE
      new_count integer;
    BEGIN
      UPDATE public.notes
         SET views_count = COALESCE(views_count, 0) + 1
       WHERE id = target_note_id
      RETURNING views_count INTO new_count;

      RETURN COALESCE(new_count, 0);
    END;
    $body$;
    $fn$,
    note_id_type
  );

  EXECUTE format(
    'GRANT EXECUTE ON FUNCTION public.increment_note_views(%s) TO anon, authenticated;',
    note_id_type
  );
END $$;
