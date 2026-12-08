-- ============================================================
-- GUIA EACE — Atualização de permissões, cores e múltiplas tags
-- Execute este script completo no Supabase -> SQL Editor
-- ============================================================

-- 1. Cor nas tags
ALTER TABLE public.tags
  ADD COLUMN IF NOT EXISTS color text NOT NULL DEFAULT '#5da9ff';

-- 2. Contador de visualizações/cópias nas notas
ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS views_count integer NOT NULL DEFAULT 0;

-- 3. Tabela N:N note_tags + migração dos vínculos existentes + RPC atômica
DO $$
DECLARE
  note_id_type text;
  tag_id_type text;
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

  SELECT format_type(a.atttypid, a.atttypmod)
    INTO tag_id_type
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public'
     AND c.relname = 'tags'
     AND a.attname = 'id'
     AND NOT a.attisdropped;

  IF note_id_type IS NULL THEN
    RAISE EXCEPTION 'Coluna public.notes.id não encontrada.';
  END IF;

  IF tag_id_type IS NULL THEN
    RAISE EXCEPTION 'Coluna public.tags.id não encontrada.';
  END IF;

  EXECUTE format(
    'CREATE TABLE IF NOT EXISTS public.note_tags (
      note_id %s NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
      tag_id %s NOT NULL REFERENCES public.tags(id) ON DELETE RESTRICT,
      PRIMARY KEY (note_id, tag_id)
    );',
    note_id_type,
    tag_id_type
  );

  INSERT INTO public.note_tags (note_id, tag_id)
  SELECT id, tag_id
    FROM public.notes
   WHERE tag_id IS NOT NULL
  ON CONFLICT DO NOTHING;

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

-- 4. Privilégios explícitos de schema, tabelas e sequências (essencial para UPDATE/DELETE via anon)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tags TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.note_tags TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- 5. Políticas RLS completas (SELECT, INSERT, UPDATE, DELETE) para anon e authenticated
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read notes" ON public.notes;
CREATE POLICY "Public can read notes"
  ON public.notes FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can create notes" ON public.notes;
CREATE POLICY "Public can create notes"
  ON public.notes FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update notes" ON public.notes;
CREATE POLICY "Public can update notes"
  ON public.notes FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete notes" ON public.notes;
CREATE POLICY "Public can delete notes"
  ON public.notes FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can read tags" ON public.tags;
CREATE POLICY "Public can read tags"
  ON public.tags FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can create tags" ON public.tags;
CREATE POLICY "Public can create tags"
  ON public.tags FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update tags" ON public.tags;
CREATE POLICY "Public can update tags"
  ON public.tags FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete tags" ON public.tags;
CREATE POLICY "Public can delete tags"
  ON public.tags FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can read note_tags" ON public.note_tags;
CREATE POLICY "Public can read note_tags"
  ON public.note_tags FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can create note_tags" ON public.note_tags;
CREATE POLICY "Public can create note_tags"
  ON public.note_tags FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update note_tags" ON public.note_tags;
CREATE POLICY "Public can update note_tags"
  ON public.note_tags FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete note_tags" ON public.note_tags;
CREATE POLICY "Public can delete note_tags"
  ON public.note_tags FOR DELETE TO anon, authenticated USING (true);

-- 6. Recarrega o cache de schema do PostgREST
NOTIFY pgrst, 'reload schema';
