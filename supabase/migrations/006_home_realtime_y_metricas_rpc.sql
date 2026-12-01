-- ============================================================================
-- I LOVE CARLOS PAZ (PWA MULTITENANT)
-- MIGRACIÓN 006: CATEGORÍAS UNIFICADAS, RPC DE MÉTRICAS DE INTERACCIÓN
--                Y SUPABASE REALTIME PARA HOME (COMERCIOS, PROMOS Y EVENTOS)
-- ============================================================================
-- Instrucciones:
-- Ejecutá este script en el "SQL Editor" de tu proyecto en Supabase.
-- Es 100% idempotente.
-- ============================================================================

-- 1. Unificar ID del 5° rubro ("Bares & Ocio") a 'nocturno' para que coincida 100% con el Frontend
INSERT INTO public.categorias (id, nombre, icono, beneficio_max, palabras_clave, orden, activa)
VALUES
  ('nocturno', 'Bares & Ocio', 'Wine', 'Noche & Espectáculos', ARRAY['teatro', 'boliche', 'pub', 'cocktails'], 5, true)
ON CONFLICT (id) DO UPDATE
SET
  nombre = EXCLUDED.nombre,
  icono = EXCLUDED.icono,
  beneficio_max = EXCLUDED.beneficio_max,
  orden = EXCLUDED.orden,
  activa = true;

UPDATE public.comercios SET categoria_id = 'nocturno' WHERE categoria_id = 'nocturna';
DELETE FROM public.categorias WHERE id = 'nocturna';

-- 2. Función RPC Segura de Servidor para Seguimiento Real de Interacciones
-- Solo usuarios autenticados (auth.uid() IS NOT NULL) pueden sumar métricas,
-- evitando bots anónimos y sin dar permisos de UPDATE directo sobre public.comercios.
CREATE OR REPLACE FUNCTION public.increment_business_metric(
  p_comercio_id text,
  p_metric text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Debés iniciar sesión para registrar interacciones.';
  END IF;

  IF p_metric = 'vistas_perfil' THEN
    UPDATE public.comercios
    SET vistas_perfil = COALESCE(vistas_perfil, 0) + 1
    WHERE id = p_comercio_id AND estado = 'aprobado';
  ELSIF p_metric = 'clics_ruta_mapa' THEN
    UPDATE public.comercios
    SET clics_ruta_mapa = COALESCE(clics_ruta_mapa, 0) + 1
    WHERE id = p_comercio_id AND estado = 'aprobado';
  ELSIF p_metric = 'clics_whatsapp' THEN
    UPDATE public.comercios
    SET clics_whatsapp = COALESCE(clics_whatsapp, 0) + 1
    WHERE id = p_comercio_id AND estado = 'aprobado';
  ELSE
    RAISE EXCEPTION 'Métrica no permitida: %', p_metric;
  END IF;
END;
$$;

-- 3. Habilitar Supabase Realtime (WebSockets en vivo) para Home y Paneles
DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['localidades', 'categorias', 'comercios', 'promociones', 'eventos_municipales']
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', v_table);
    END IF;
  END LOOP;
END;
$$;
