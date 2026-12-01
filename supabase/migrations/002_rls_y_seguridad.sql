-- ============================================================================
-- I LOVE CARLOS PAZ (PWA MULTITENANT)
-- MIGRACIÓN 002: ESCUDO RLS (ROW LEVEL SECURITY), TRIGGERS ANTI-ESCALADA
--                Y FUNCIÓN RPC DE CANJE QR ATÓMICO (ETAPA 3)
-- ============================================================================
-- Instrucciones:
-- Ejecutá este script en el "SQL Editor" de Supabase DESPUÉS de 001_schema_relacional.sql.
-- ============================================================================

-- ============================================================================
-- PASO 3.1: ACTIVACIÓN ESTRICTA DE ROW LEVEL SECURITY EN LAS 9 TABLAS
-- ============================================================================

ALTER TABLE public.localidades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comercios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promociones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cupones_canjes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resenas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eventos_municipales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardados_usuario ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PASO 3.2: FUNCIONES HELPER DE ROL Y TRIGGERS ANTI-ESCALADA DE PRIVILEGIOS
-- ============================================================================

-- 1. Obtiene el rol real del usuario autenticado leyendo directamente en el servidor
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT rol FROM public.profiles WHERE id = auth.uid()),
    'tourist'
  );
$$;

-- 2. Verifica en el servidor si quien ejecuta la consulta es Administrador General
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND rol = 'admin'
  );
$$;

-- 3. Trigger Anti-Escalada en profiles:
-- Impide que cualquier usuario (desde consola F12 o Postman) cambie su propio
-- campo "rol" a 'admin' o 'merchant', o adultere su email verificado.
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Si no hay auth.uid() (ejecución interna desde SQL Editor / Dashboard de Supabase), permitir
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  -- Si quien edita NO es Admin General, bloquear cualquier intento de cambiar 'rol' o 'email'
  IF NOT public.is_admin() THEN
    IF NEW.rol IS DISTINCT FROM OLD.rol THEN
      RAISE EXCEPTION 'BLOQUEO DE SEGURIDAD: No tenés permisos para modificar el rol de usuario.';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'BLOQUEO DE SEGURIDAD: El email de autenticación no puede modificarse directamente.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_escalation
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_role_escalation();

-- 4. Trigger Anti-Escalada en comercios:
-- Impide que un comerciante se auto-apruebe (estado = 'aprobado'),
-- se auto-marque como "★ Comercio Destacado" (es_destacado = true)
-- o altere artificialmente su promedio de estrellas desde consola.
CREATE OR REPLACE FUNCTION public.prevent_comercio_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Todo alta self-service entra obligatoriamente como 'pendiente' y sin convenio destacado
    NEW.owner_id := auth.uid();
    NEW.estado := 'pendiente';
    NEW.es_destacado := false;
    NEW.rating_promedio := 5.0;
    NEW.total_resenas := 0;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- El comerciante dueño puede editar horario, eslogan, whatsapp, fotos o descripción,
    -- pero JAMÁS puede cambiar estado, es_destacado, owner_id ni rating_promedio.
    NEW.owner_id := OLD.owner_id;
    NEW.estado := OLD.estado;
    NEW.es_destacado := OLD.es_destacado;
    NEW.rating_promedio := OLD.rating_promedio;
    NEW.total_resenas := OLD.total_resenas;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_comercio_escalation ON public.comercios;
CREATE TRIGGER trg_prevent_comercio_escalation
BEFORE INSERT OR UPDATE ON public.comercios
FOR EACH ROW EXECUTE FUNCTION public.prevent_comercio_privilege_escalation();

-- ============================================================================
-- PASO 3.3: POLÍTICAS RLS POR TABLA Y ROL (TURISTA, COMERCIANTE, ADMIN)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- A. Políticas para: public.profiles (DATOS PRIVADOS PII: Email y WhatsApp)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin"
ON public.profiles
FOR SELECT
USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin"
ON public.profiles
FOR UPDATE
USING (auth.uid() = id OR public.is_admin())
WITH CHECK (auth.uid() = id OR public.is_admin());

-- ----------------------------------------------------------------------------
-- B. Políticas para: public.localidades
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "localidades_select_public_or_admin" ON public.localidades;
CREATE POLICY "localidades_select_public_or_admin"
ON public.localidades
FOR SELECT
USING (activa = true OR public.is_admin());

DROP POLICY IF EXISTS "localidades_admin_write" ON public.localidades;
CREATE POLICY "localidades_admin_write"
ON public.localidades
FOR ALL
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- C. Políticas para: public.categorias
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "categorias_select_public" ON public.categorias;
CREATE POLICY "categorias_select_public"
ON public.categorias
FOR SELECT
USING (activa = true OR public.is_admin());

DROP POLICY IF EXISTS "categorias_admin_write" ON public.categorias;
CREATE POLICY "categorias_admin_write"
ON public.categorias
FOR ALL
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- D. Políticas para: public.comercios
-- ----------------------------------------------------------------------------
-- Lectura:
-- - El público/turista SOLO ve comercios con estado = 'aprobado'.
-- - El comerciante dueño puede ver su propio comercio aunque esté 'pendiente' o 'pausado'.
-- - El Administrador General ve absolutamente todos.
DROP POLICY IF EXISTS "comercios_select_policy" ON public.comercios;
CREATE POLICY "comercios_select_policy"
ON public.comercios
FOR SELECT
USING (
  estado = 'aprobado'
  OR (auth.uid() IS NOT NULL AND owner_id = auth.uid())
  OR public.is_admin()
);

-- Alta Self-Service: Usuario autenticado (el Trigger fuerza estado='pendiente')
DROP POLICY IF EXISTS "comercios_insert_authenticated" ON public.comercios;
CREATE POLICY "comercios_insert_authenticated"
ON public.comercios
FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

-- Edición: Solo el dueño del local o el Admin General
DROP POLICY IF EXISTS "comercios_update_owner_or_admin" ON public.comercios;
CREATE POLICY "comercios_update_owner_or_admin"
ON public.comercios
FOR UPDATE
USING (
  (auth.uid() IS NOT NULL AND owner_id = auth.uid())
  OR public.is_admin()
)
WITH CHECK (
  (auth.uid() IS NOT NULL AND owner_id = auth.uid())
  OR public.is_admin()
);

-- Eliminación: Exclusiva del Admin General
DROP POLICY IF EXISTS "comercios_delete_admin" ON public.comercios;
CREATE POLICY "comercios_delete_admin"
ON public.comercios
FOR DELETE
USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- E. Políticas para: public.promociones
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "promociones_select_policy" ON public.promociones;
CREATE POLICY "promociones_select_policy"
ON public.promociones
FOR SELECT
USING (
  activa = true
  OR EXISTS (
    SELECT 1 FROM public.comercios c
    WHERE c.id = promociones.comercio_id
      AND c.owner_id = auth.uid()
  )
  OR public.is_admin()
);

DROP POLICY IF EXISTS "promociones_write_owner_or_admin" ON public.promociones;
CREATE POLICY "promociones_write_owner_or_admin"
ON public.promociones
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.comercios c
    WHERE c.id = promociones.comercio_id
      AND c.owner_id = auth.uid()
  )
  OR public.is_admin()
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.comercios c
    WHERE c.id = promociones.comercio_id
      AND c.owner_id = auth.uid()
  )
  OR public.is_admin()
);

-- ----------------------------------------------------------------------------
-- F. Políticas para: public.cupones_canjes (AUDITORÍA PRIVADA DE MÉTRICAS)
-- ----------------------------------------------------------------------------
-- Lectura estrictamente segmentada:
-- 1. El turista solo ve sus propios canjes en su billetera.
-- 2. El comerciante solo ve los canjes de su propio local.
-- 3. El Admin General ve el padrón completo para auditar convenios.
DROP POLICY IF EXISTS "cupones_canjes_select_policy" ON public.cupones_canjes;
CREATE POLICY "cupones_canjes_select_policy"
ON public.cupones_canjes
FOR SELECT
USING (
  (auth.uid() IS NOT NULL AND turista_id = auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.comercios c
    WHERE c.id = cupones_canjes.comercio_id
      AND c.owner_id = auth.uid()
  )
  OR public.is_admin()
);

-- Solo el Admin o la función RPC SECURITY DEFINER pueden insertar canjes verificados
DROP POLICY IF EXISTS "cupones_canjes_admin_write" ON public.cupones_canjes;
CREATE POLICY "cupones_canjes_admin_write"
ON public.cupones_canjes
FOR ALL
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- G. Políticas para: public.resenas (Muro público sin PII)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "resenas_select_public" ON public.resenas;
CREATE POLICY "resenas_select_public"
ON public.resenas
FOR SELECT
USING (true);

DROP POLICY IF EXISTS "resenas_insert_authenticated" ON public.resenas;
CREATE POLICY "resenas_insert_authenticated"
ON public.resenas
FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL
  AND (usuario_id IS NULL OR usuario_id = auth.uid())
);

DROP POLICY IF EXISTS "resenas_delete_author_or_admin" ON public.resenas;
CREATE POLICY "resenas_delete_author_or_admin"
ON public.resenas
FOR DELETE
USING (
  (auth.uid() IS NOT NULL AND usuario_id = auth.uid())
  OR public.is_admin()
);

-- ----------------------------------------------------------------------------
-- H. Políticas para: public.eventos_municipales
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "eventos_select_public_or_admin" ON public.eventos_municipales;
CREATE POLICY "eventos_select_public_or_admin"
ON public.eventos_municipales
FOR SELECT
USING (activo = true OR public.is_admin());

DROP POLICY IF EXISTS "eventos_admin_write" ON public.eventos_municipales;
CREATE POLICY "eventos_admin_write"
ON public.eventos_municipales
FOR ALL
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- I. Políticas para: public.guardados_usuario ("Mis Guardados")
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "guardados_own_policy" ON public.guardados_usuario;
CREATE POLICY "guardados_own_policy"
ON public.guardados_usuario
FOR ALL
USING (auth.uid() = usuario_id)
WITH CHECK (auth.uid() = usuario_id);

-- ============================================================================
-- PASO 3.4: FUNCIÓN RPC SEGURA DE SERVIDOR PARA ESCANEO Y CANJE DE CUPONES QR
-- ============================================================================
-- Esta función se ejecuta de manera atómica dentro del motor PostgreSQL:
-- 1. Busca la promoción por código exacto o prefijo.
-- 2. Verifica que la promoción esté activa y pertenezca al comercio indicado.
-- 3. Incrementa veces_usado en public.promociones.
-- 4. Registra la auditoría inmutable en public.cupones_canjes.

CREATE OR REPLACE FUNCTION public.redeem_coupon_qr(
  p_codigo text,
  p_comercio_id text DEFAULT NULL,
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
  v_canje_id uuid;
  v_now timestamptz := now();
BEGIN
  v_clean_code := UPPER(TRIM(COALESCE(p_codigo, '')));

  IF v_clean_code = '' THEN
    RAISE EXCEPTION 'El código del cupón no puede estar vacío.';
  END IF;

  -- Buscar promoción activa por código exacto o prefijo
  SELECT *
  INTO v_promo
  FROM public.promociones
  WHERE activa = true
    AND (
      UPPER(codigo) = v_clean_code
      OR UPPER(codigo) LIKE v_clean_code || '%'
      OR UPPER(id) = LOWER(v_clean_code)
    )
    AND (p_comercio_id IS NULL OR comercio_id = p_comercio_id)
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Código QR inválido, pausado o perteneciente a otro comercio.';
  END IF;

  SELECT *
  INTO v_comercio
  FROM public.comercios
  WHERE id = v_promo.comercio_id;

  -- Incrementar contador atómico en promociones
  UPDATE public.promociones
  SET
    veces_usado = COALESCE(veces_usado, 0) + 1,
    updated_at = v_now
  WHERE id = v_promo.id
  RETURNING * INTO v_promo;

  -- Insertar registro en el historial de auditoría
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
    auth.uid(),
    COALESCE(NULLIF(TRIM(p_turista_alias), ''), 'Turista Verificado'),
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
    'fecha_canje', to_char(v_now AT TIME ZONE 'America/Argentina/Cordoba', 'DD/MM/YYYY - HH24:MI hs')
  );
END;
$$;
