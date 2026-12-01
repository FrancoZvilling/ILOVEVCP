-- ============================================================================
-- I LOVE CARLOS PAZ (PWA MULTITENANT)
-- MIGRACIÓN 008: BLINDAJE DE CANJE QR EN SERVIDOR, IDENTIDAD REAL DEL TURISTA,
--                CONTADOR AUTOMÁTICO DE GUARDADOS Y REALTIME EN CUPONES_CANJES
-- ============================================================================
-- Instrucciones:
-- Ejecutá este script en el "SQL Editor" de tu proyecto en Supabase.
-- Es 100% idempotente (podés ejecutarlo más de una vez sin riesgo).
-- ============================================================================

-- ============================================================================
-- 1. CONTADOR AUTOMÁTICO DE "LOCALES GUARDADOS" (guardados_count) EN COMERCIOS
-- ============================================================================
ALTER TABLE public.comercios
  ADD COLUMN IF NOT EXISTS guardados_count integer NOT NULL DEFAULT 0;

-- Sincronización inicial con los guardados existentes
UPDATE public.comercios c
SET guardados_count = COALESCE((
  SELECT COUNT(*)::integer
  FROM public.guardados_usuario g
  WHERE g.tipo = 'comercio'
    AND g.referencia_id = c.id
), 0);

-- Actualizar el trigger anti-escalada en comercios para:
-- 1) Permitir actualizaciones originadas por triggers internos del servidor (pg_trigger_depth() > 1)
--    como recalcular_rating_comercio() y sync_comercio_guardados_count().
-- 2) Proteger guardados_count contra alteraciones manuales desde consola F12.
CREATE OR REPLACE FUNCTION public.prevent_comercio_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() OR pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.owner_id := auth.uid();
    NEW.estado := 'pendiente';
    NEW.es_destacado := false;
    NEW.rating_promedio := 5.0;
    NEW.total_resenas := 0;
    NEW.guardados_count := 0;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.owner_id := OLD.owner_id;
    NEW.estado := OLD.estado;
    NEW.es_destacado := OLD.es_destacado;
    NEW.rating_promedio := OLD.rating_promedio;
    NEW.total_resenas := OLD.total_resenas;
    NEW.guardados_count := OLD.guardados_count;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

-- Trigger automático: cada vez que un turista guarda o quita un comercio de favoritos,
-- recalcula guardados_count de manera exacta sin exponer datos privados del turista.
CREATE OR REPLACE FUNCTION public.sync_comercio_guardados_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tipo text;
  v_comercio_id text;
  v_total integer;
BEGIN
  v_tipo := COALESCE(NEW.tipo, OLD.tipo);
  v_comercio_id := COALESCE(NEW.referencia_id, OLD.referencia_id);

  IF v_tipo = 'comercio' AND v_comercio_id IS NOT NULL THEN
    SELECT COUNT(*)::integer
    INTO v_total
    FROM public.guardados_usuario
    WHERE tipo = 'comercio'
      AND referencia_id = v_comercio_id;

    UPDATE public.comercios
    SET
      guardados_count = COALESCE(v_total, 0),
      updated_at = now()
    WHERE id = v_comercio_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_comercio_guardados_count ON public.guardados_usuario;
CREATE TRIGGER trg_sync_comercio_guardados_count
AFTER INSERT OR DELETE ON public.guardados_usuario
FOR EACH ROW EXECUTE FUNCTION public.sync_comercio_guardados_count();

-- ============================================================================
-- 2. FUNCIÓN RPC BLINDADA DE CANJE QR CON IDENTIDAD REAL DEL TURISTA
-- ============================================================================
-- Eliminamos la firma anterior de 3 parámetros para evitar ambigüedad en Supabase RPC
DROP FUNCTION IF EXISTS public.redeem_coupon_qr(text, text, text);
DROP FUNCTION IF EXISTS public.redeem_coupon_qr(text, text, uuid, text);

CREATE OR REPLACE FUNCTION public.redeem_coupon_qr(
  p_codigo text,
  p_comercio_id text DEFAULT NULL,
  p_turista_id uuid DEFAULT NULL,
  p_turista_alias text DEFAULT 'Turista Verificado'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_code text;
  v_promo public.promociones%ROWTYPE;
  v_comercio public.comercios%ROWTYPE;
  v_valid_turista_id uuid := NULL;
  v_resolved_alias text := 'Turista Verificado';
  v_canje_id uuid;
  v_now timestamptz := now();
BEGIN
  -- 1. Exigir sesión autenticada
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Debés iniciar sesión para validar cupones QR.';
  END IF;

  v_clean_code := UPPER(TRIM(COALESCE(p_codigo, '')));
  IF v_clean_code = '' THEN
    RAISE EXCEPTION 'El código del cupón no puede estar vacío.';
  END IF;

  -- 2. Buscar promoción activa por código exacto o ID
  SELECT *
  INTO v_promo
  FROM public.promociones
  WHERE activa = true
    AND (
      UPPER(codigo) = v_clean_code
      OR LOWER(id) = LOWER(v_clean_code)
    )
    AND (p_comercio_id IS NULL OR comercio_id = p_comercio_id)
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Código QR inválido, pausado o perteneciente a otro comercio.';
  END IF;

  -- 3. Obtener comercio titular y verificar que esté aprobado
  SELECT *
  INTO v_comercio
  FROM public.comercios
  WHERE id = v_promo.comercio_id;

  IF NOT FOUND OR v_comercio.estado <> 'aprobado' THEN
    RAISE EXCEPTION 'Este comercio no se encuentra activo para validar cupones.';
  END IF;

  -- 4. ESCUDO DE SEGURIDAD: SOLO el dueño del local o el Admin General puede canjear
  IF NOT (public.is_admin() OR v_comercio.owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'BLOQUEO DE SEGURIDAD: Solo el comercio titular o el Administrador puede validar este cupón QR.';
  END IF;

  -- 5. Resolver identidad real del turista que presentó el QR (sin exponer PII)
  IF p_turista_id IS NOT NULL THEN
    SELECT
      id,
      NULLIF(TRIM(CONCAT_WS(' ', nombre, apellido)), '')
    INTO v_valid_turista_id, v_resolved_alias
    FROM public.profiles
    WHERE id = p_turista_id;
  END IF;

  IF v_resolved_alias IS NULL OR TRIM(v_resolved_alias) = '' THEN
    v_resolved_alias := COALESCE(
      NULLIF(TRIM(p_turista_alias), ''),
      CASE WHEN v_valid_turista_id IS NULL THEN 'Turista en Mostrador' ELSE 'Turista Verificado' END
    );
  END IF;

  -- 6. Incrementar contador global atómico en public.promociones
  UPDATE public.promociones
  SET
    veces_usado = COALESCE(veces_usado, 0) + 1,
    updated_at = v_now
  WHERE id = v_promo.id
  RETURNING * INTO v_promo;

  -- 7. Registrar auditoría inmutable en public.cupones_canjes
  --    turista_id = turista real del QR (o NULL si fue ingreso manual sin QR)
  --    validado_por_id = comerciante/admin que ejecutó la validación en mostrador
  INSERT INTO public.cupones_canjes (
    promocion_id,
    comercio_id,
    turista_id,
    turista_alias,
    codigo_canjeado,
    descuento_aplicado,
    estado,
    validado_por_id,
    fecha_generacion,
    fecha_canje
  )
  VALUES (
    v_promo.id,
    v_promo.comercio_id,
    v_valid_turista_id,
    v_resolved_alias,
    v_promo.codigo,
    v_promo.descuento,
    'canjeado',
    auth.uid(),
    v_now,
    v_now
  )
  RETURNING id INTO v_canje_id;

  RETURN jsonb_build_object(
    'ok', true,
    'canje_id', v_canje_id,
    'promocion_id', v_promo.id,
    'comercio_id', v_promo.comercio_id,
    'comercio_nombre', COALESCE(v_comercio.nombre, ''),
    'titulo', v_promo.titulo,
    'descuento', v_promo.descuento,
    'codigo', v_promo.codigo,
    'veces_usado', v_promo.veces_usado,
    'turista_id', v_valid_turista_id,
    'turista_alias', v_resolved_alias,
    'fecha_canje_iso', v_now,
    'fecha_canje', to_char(v_now AT TIME ZONE 'America/Argentina/Cordoba', 'DD/MM/YYYY - HH24:MI hs')
  );
END;
$$;

-- ============================================================================
-- 3. ÍNDICE PARA HISTORIAL DEL TURISTA Y REALTIME EN public.cupones_canjes
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_cupones_canjes_turista_fecha
  ON public.cupones_canjes (turista_id, fecha_canje DESC);

ALTER TABLE public.cupones_canjes REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'cupones_canjes'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.cupones_canjes;
  END IF;
END;
$$;
