-- ============================================================================
-- MIGRACIÓN 005: HABILITAR SUPABASE REALTIME PARA LOCALIDADES (TIEMPO REAL)
-- ============================================================================
-- Permite que cualquier alta, edición de radio o pausa de ciudad hecha desde
-- el Panel de Administrador se refleje al instante en el Selector de Zonas.
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'localidades'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.localidades;
  END IF;
END;
$$;
