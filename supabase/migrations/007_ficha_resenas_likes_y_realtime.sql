-- ============================================================================
-- I LOVE CARLOS PAZ (PWA MULTITENANT)
-- MIGRACIÓN 007: PERSISTENCIA DE LIKES EN RESEÑAS (RPC) Y REALTIME EN RESEÑAS
-- ============================================================================
-- Instrucciones:
-- Ejecutá este script en el "SQL Editor" de tu proyecto en Supabase.
-- ============================================================================

-- 1. Función RPC segura para sumar/restar "Me gusta" en una reseña
CREATE OR REPLACE FUNCTION public.toggle_review_like(
  p_review_id text,
  p_delta integer DEFAULT 1
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_likes integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Debés iniciar sesión para calificar reseñas.';
  END IF;

  IF p_delta NOT IN (-1, 1) THEN
    RAISE EXCEPTION 'Delta inválido para likes.';
  END IF;

  UPDATE public.resenas
  SET likes = GREATEST(0, COALESCE(likes, 0) + p_delta)
  WHERE id = p_review_id
  RETURNING likes INTO v_new_likes;

  RETURN COALESCE(v_new_likes, 0);
END;
$$;

-- 2. Habilitar Supabase Realtime para la tabla public.resenas
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'resenas'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.resenas;
  END IF;
END;
$$;
