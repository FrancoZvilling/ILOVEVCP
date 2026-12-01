-- ============================================================================
-- I LOVE CARLOS PAZ (PWA MULTITENANT)
-- MIGRACIÓN 001: ESQUEMA RELACIONAL Y TRIGGERS AUTOMÁTICOS (ETAPA 2)
-- ============================================================================
-- Instrucciones:
-- Ejecutá este script en el "SQL Editor" de tu proyecto en Supabase.
-- Es 100% idempotente (podés ejecutarlo más de una vez sin errores).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Función utilitaria para actualizar automáticamente la columna updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- PASO 2.1: TABLAS BASE (LOCALIDADES, CATEGORÍAS Y PERFILES PRIVADOS)
-- ============================================================================

-- 1. Tabla: localidades (Segmentación Multitenant por Ciudad / Comuna)
CREATE TABLE IF NOT EXISTS public.localidades (
  id text PRIMARY KEY,
  nombre text NOT NULL,
  subtitulo text DEFAULT 'Zona Turística',
  provincia text DEFAULT 'Córdoba',
  distancia_km numeric(7,1) DEFAULT 0,
  lat_centro double precision NOT NULL,
  lng_centro double precision NOT NULL,
  radio_km numeric(5,1) DEFAULT 15,
  activa boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_localidades_updated_at ON public.localidades;
CREATE TRIGGER trg_localidades_updated_at
BEFORE UPDATE ON public.localidades
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Tabla: categorias (Rubros oficiales de la guía)
CREATE TABLE IF NOT EXISTS public.categorias (
  id text PRIMARY KEY,
  nombre text NOT NULL,
  icono text DEFAULT 'Tag',
  beneficio_max text DEFAULT 'Descuentos Exclusivos',
  palabras_clave text[] DEFAULT '{}',
  orden integer DEFAULT 1,
  activa boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- 3. Tabla: profiles (Datos privados PII de usuarios, vinculada a auth.users)
-- NOTA DE SEGURIDAD: Las contraseñas NUNCA se guardan acá; viven encriptadas
-- en el esquema interno auth.users de Supabase.
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre text DEFAULT '',
  apellido text DEFAULT '',
  email text NOT NULL,
  whatsapp text DEFAULT '',
  iniciales text DEFAULT 'TU',
  rol text NOT NULL DEFAULT 'tourist' CHECK (rol IN ('tourist', 'merchant', 'admin')),
  acepta_terminos boolean DEFAULT true,
  ultima_lat double precision,
  ultima_lng double precision,
  localidad_preferida_id text REFERENCES public.localidades(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Trigger de Seguridad en Servidor: Crea el perfil automáticamente al registrarse
-- un usuario en Supabase Auth, forzando SIEMPRE el rol inicial a 'tourist'
-- para que nadie pueda inyectar rol='admin' durante el registro.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_nombre text;
  v_apellido text;
  v_iniciales text;
BEGIN
  v_nombre := COALESCE(NEW.raw_user_meta_data->>'nombre', split_part(NEW.email, '@', 1));
  v_apellido := COALESCE(NEW.raw_user_meta_data->>'apellido', '');
  v_iniciales := UPPER(LEFT(COALESCE(NULLIF(v_nombre, ''), 'T'), 1) || LEFT(COALESCE(NULLIF(v_apellido, ''), 'U'), 1));

  INSERT INTO public.profiles (
    id,
    nombre,
    apellido,
    email,
    whatsapp,
    iniciales,
    rol,
    acepta_terminos
  )
  VALUES (
    NEW.id,
    v_nombre,
    v_apellido,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'whatsapp', ''),
    v_iniciales,
    'tourist', -- Forzado por servidor por seguridad
    true
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ============================================================================
-- PASO 2.2: TABLAS DE NEGOCIO Y MODERACIÓN (COMERCIOS Y PROMOCIONES)
-- ============================================================================

-- 4. Tabla: comercios (Padrón de locales activos, pausados y pendientes de aprobación)
CREATE TABLE IF NOT EXISTS public.comercios (
  id text PRIMARY KEY,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  localidad_id text REFERENCES public.localidades(id) ON UPDATE CASCADE,
  categoria_id text REFERENCES public.categorias(id) ON UPDATE CASCADE,
  nombre text NOT NULL,
  eslogan text DEFAULT 'Comercio Adherido',
  descripcion text DEFAULT '',
  direccion text NOT NULL,
  horario text DEFAULT 'Consultar horarios',
  whatsapp_publico text DEFAULT '',
  maps_link text DEFAULT '',
  lat double precision NOT NULL DEFAULT -31.4225,
  lng double precision NOT NULL DEFAULT -64.4990,
  distancia_texto text DEFAULT 'En la zona',
  distancia_km numeric(6,2) DEFAULT 0.5,
  fotos_webp text[] DEFAULT '{}',
  es_destacado boolean DEFAULT false, -- Convenio "★ Comercio Destacado"
  estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobado', 'pausado', 'rechazado')),
  propuesta_nueva_localidad jsonb DEFAULT NULL,
  propuesta_nuevo_rubro text DEFAULT NULL,
  motivo_rechazo text DEFAULT NULL,
  rating_promedio numeric(3,1) DEFAULT 5.0,
  total_resenas integer DEFAULT 0,
  vistas_perfil integer DEFAULT 0,
  clics_ruta_mapa integer DEFAULT 0,
  clics_whatsapp integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comercios_localidad_estado
  ON public.comercios (localidad_id, estado, es_destacado DESC, distancia_km ASC);

DROP TRIGGER IF EXISTS trg_comercios_updated_at ON public.comercios;
CREATE TRIGGER trg_comercios_updated_at
BEFORE UPDATE ON public.comercios
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Tabla: promociones (Beneficios y cupones QR de cada comercio)
CREATE TABLE IF NOT EXISTS public.promociones (
  id text PRIMARY KEY,
  comercio_id text NOT NULL REFERENCES public.comercios(id) ON DELETE CASCADE,
  localidad_id text REFERENCES public.localidades(id) ON UPDATE CASCADE,
  categoria_label text DEFAULT 'Gastronomía',
  titulo text NOT NULL,
  descuento text NOT NULL,
  codigo text NOT NULL UNIQUE,
  imagen_webp text DEFAULT '',
  validez text DEFAULT 'Válido todos los días',
  condiciones text DEFAULT 'Presentando el código QR en mostrador.',
  es_principal boolean DEFAULT false,
  activa boolean DEFAULT true,
  veces_usado integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_promociones_comercio ON public.promociones (comercio_id, activa);
CREATE INDEX IF NOT EXISTS idx_promociones_codigo ON public.promociones (codigo);

DROP TRIGGER IF EXISTS trg_promociones_updated_at ON public.promociones;
CREATE TRIGGER trg_promociones_updated_at
BEFORE UPDATE ON public.promociones
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- PASO 2.3: AUDITORÍA DE CANJES QR, RESEÑAS, EVENTOS Y GUARDADOS
-- ============================================================================

-- 6. Tabla: cupones_canjes (Historial inmutable de cupones escaneados por local)
CREATE TABLE IF NOT EXISTS public.cupones_canjes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promocion_id text NOT NULL REFERENCES public.promociones(id) ON DELETE CASCADE,
  comercio_id text NOT NULL REFERENCES public.comercios(id) ON DELETE CASCADE,
  turista_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  turista_alias text DEFAULT 'Turista Verificado',
  codigo_canjeado text NOT NULL,
  descuento_aplicado text DEFAULT '',
  estado text NOT NULL DEFAULT 'canjeado' CHECK (estado IN ('generado', 'canjeado', 'anulado')),
  validado_por_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  fecha_generacion timestamptz DEFAULT now(),
  fecha_canje timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cupones_canjes_comercio_fecha
  ON public.cupones_canjes (comercio_id, fecha_canje DESC);

-- 7. Tabla: resenas (Muro público de calificaciones SIN exponer email ni teléfono)
CREATE TABLE IF NOT EXISTS public.resenas (
  id text PRIMARY KEY,
  comercio_id text NOT NULL REFERENCES public.comercios(id) ON DELETE CASCADE,
  usuario_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  autor_alias text NOT NULL,
  inicial text NOT NULL DEFAULT 'T',
  inicial_bg text DEFAULT 'bg-gradient-to-br from-[#F5D77F] to-[#D4AF37] text-[#0B0B0E]',
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comentario text NOT NULL,
  likes integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_resenas_comercio ON public.resenas (comercio_id, created_at DESC);

-- Trigger Matemático en Servidor: Recalcula automáticamente rating_promedio y total_resenas
-- del comercio cada vez que se inserta, edita o elimina una reseña.
CREATE OR REPLACE FUNCTION public.recalcular_rating_comercio()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_comercio_id text;
  v_promedio numeric(3,1);
  v_total integer;
BEGIN
  v_comercio_id := COALESCE(NEW.comercio_id, OLD.comercio_id);

  SELECT
    COALESCE(ROUND(AVG(rating)::numeric, 1), 5.0),
    COUNT(*)::integer
  INTO v_promedio, v_total
  FROM public.resenas
  WHERE comercio_id = v_comercio_id;

  UPDATE public.comercios
  SET
    rating_promedio = v_promedio,
    total_resenas = v_total,
    updated_at = now()
  WHERE id = v_comercio_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_recalcular_rating_comercio ON public.resenas;
CREATE TRIGGER trg_recalcular_rating_comercio
AFTER INSERT OR UPDATE OR DELETE ON public.resenas
FOR EACH ROW EXECUTE FUNCTION public.recalcular_rating_comercio();

-- 8. Tabla: eventos_municipales (Cartelera Cultural segmentada por localidad)
CREATE TABLE IF NOT EXISTS public.eventos_municipales (
  id text PRIMARY KEY,
  localidad_id text NOT NULL REFERENCES public.localidades(id) ON UPDATE CASCADE,
  titulo text NOT NULL,
  subtitulo text DEFAULT '',
  categoria text NOT NULL DEFAULT 'musica',
  categoria_label text DEFAULT 'Música & Festivales',
  fecha_texto text NOT NULL,
  dia_corto text NOT NULL DEFAULT '15',
  mes_corto text NOT NULL DEFAULT 'NOV',
  hora text DEFAULT '20:00 hs',
  lugar text NOT NULL,
  direccion text DEFAULT '',
  lat double precision DEFAULT -31.4215,
  lng double precision DEFAULT -64.4985,
  es_destacado boolean DEFAULT false, -- "🌿 Destacado Municipal"
  es_gratuito boolean DEFAULT true,
  precio_label text DEFAULT 'Entrada Libre y Gratuita',
  organizador text DEFAULT 'Secretaría de Turismo y Cultura',
  descripcion text DEFAULT '',
  imagen_webp text DEFAULT '',
  tags text[] DEFAULT '{}',
  activo boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_eventos_localidad_activo
  ON public.eventos_municipales (localidad_id, activo, es_destacado DESC);

DROP TRIGGER IF EXISTS trg_eventos_updated_at ON public.eventos_municipales;
CREATE TRIGGER trg_eventos_updated_at
BEFORE UPDATE ON public.eventos_municipales
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. Tabla: guardados_usuario ("Mis Guardados" sincronizados por cuenta)
CREATE TABLE IF NOT EXISTS public.guardados_usuario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('comercio', 'evento', 'promocion')),
  referencia_id text NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (usuario_id, tipo, referencia_id)
);

CREATE INDEX IF NOT EXISTS idx_guardados_usuario ON public.guardados_usuario (usuario_id, tipo);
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
-- ============================================================================
-- I LOVE CARLOS PAZ (PWA MULTITENANT)
-- MIGRACIÓN 003: SUPABASE STORAGE BLINDADO PARA IMÁGENES .WEBP HD (ETAPA 4)
-- ============================================================================
-- Instrucciones:
-- Ejecutá este script en el "SQL Editor" de Supabase DESPUÉS de 002_rls_y_seguridad.sql.
-- ============================================================================

-- ============================================================================
-- PASO 4.1: CREACIÓN DE BUCKETS CON LÍMITE DE PESO (1.5 MB) Y FILTRO ANTI-XSS
-- ============================================================================
-- Seguridad aplicada:
-- 1. file_size_limit = 1572864 bytes (1.5 MB máximo por archivo).
-- 2. allowed_mime_types restringido estrictamente a ['image/webp', 'image/jpeg'],
--    bloqueando archivos ejecutables, scripts o .svg con código malicioso.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'comercios-fotos',
    'comercios-fotos',
    true,
    1572864,
    ARRAY['image/webp', 'image/jpeg']
  ),
  (
    'eventos-fotos',
    'eventos-fotos',
    true,
    1572864,
    ARRAY['image/webp', 'image/jpeg']
  )
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ============================================================================
-- PASO 4.2: POLÍTICAS RLS DE STORAGE (LECTURA PÚBLICA Y ESCRITURA POR DUEÑO/ADMIN)
-- ============================================================================

-- 1. Bucket: comercios-fotos
DROP POLICY IF EXISTS "comercios_fotos_public_read" ON storage.objects;
CREATE POLICY "comercios_fotos_public_read"
ON storage.objects
FOR SELECT
USING (bucket_id = 'comercios-fotos');

-- Subida: El comerciante autenticado SOLO puede subir dentro de su propia carpeta (uid/archivo.webp)
DROP POLICY IF EXISTS "comercios_fotos_auth_insert" ON storage.objects;
CREATE POLICY "comercios_fotos_auth_insert"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'comercios-fotos'
  AND auth.uid() IS NOT NULL
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.is_admin()
  )
);

-- Eliminación: Solo el dueño de esa carpeta o el Administrador General
DROP POLICY IF EXISTS "comercios_fotos_owner_or_admin_delete" ON storage.objects;
CREATE POLICY "comercios_fotos_owner_or_admin_delete"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'comercios-fotos'
  AND auth.uid() IS NOT NULL
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.is_admin()
  )
);

-- 2. Bucket: eventos-fotos (Exclusivo para el Administrador General)
DROP POLICY IF EXISTS "eventos_fotos_public_read" ON storage.objects;
CREATE POLICY "eventos_fotos_public_read"
ON storage.objects
FOR SELECT
USING (bucket_id = 'eventos-fotos');

DROP POLICY IF EXISTS "eventos_fotos_admin_write" ON storage.objects;
CREATE POLICY "eventos_fotos_admin_write"
ON storage.objects
FOR ALL
USING (
  bucket_id = 'eventos-fotos'
  AND public.is_admin()
)
WITH CHECK (
  bucket_id = 'eventos-fotos'
  AND public.is_admin()
);
-- ============================================================================
-- I LOVE CARLOS PAZ (PWA MULTITENANT)
-- SEED SQL: CARGA INICIAL DE DATOS REALES EN SUPABASE (ETAPA 6 - PASO 6.1)
-- ============================================================================
-- Instrucciones:
-- Ejecutá este script en el "SQL Editor" de Supabase DESPUÉS de las migraciones
-- 001_schema_relacional.sql, 002_rls_y_seguridad.sql y 003_storage_buckets_webp.sql.
-- ============================================================================

-- 1. LOCALIDADES ACTIVAS
INSERT INTO public.localidades (id, nombre, subtitulo, provincia, distancia_km, lat_centro, lng_centro, radio_km, activa)
VALUES
  ('carlos-paz', 'Carlos Paz', 'Punilla', 'Córdoba', 0, -31.4241, -64.4978, 15, true),
  ('cosquin', 'Cosquin', 'Punilla', 'Córdoba', 25, -31.2447, -64.4664, 10, true),
  ('villa-general-belgrano', 'Villa General Belgrano', 'Calamuchita', 'Córdoba', 95, -31.9782, -64.5564, 12, true),
  ('mina-clavero', 'Mina Clavero', 'Traslasierra', 'Córdoba', 110, -31.7226, -65.0069, 12, true),
  ('carilo', 'Carilo', 'Costa atlántica', 'Buenos Aires', 420, -37.1667, -56.8833, 10, true)
ON CONFLICT (id) DO UPDATE
SET
  nombre = EXCLUDED.nombre,
  subtitulo = EXCLUDED.subtitulo,
  provincia = EXCLUDED.provincia,
  lat_centro = EXCLUDED.lat_centro,
  lng_centro = EXCLUDED.lng_centro,
  radio_km = EXCLUDED.radio_km,
  activa = EXCLUDED.activa;

-- 2. CATEGORÍAS OFICIALES
INSERT INTO public.categorias (id, nombre, icono, beneficio_max, palabras_clave, orden, activa)
VALUES
  ('gastronomia', 'Gastronomía', 'Utensils', 'Hasta 30% OFF', ARRAY['restaurante', 'parrilla', 'pizza', 'cafe', 'bar'], 1, true),
  ('alojamiento', 'Alojamientos', 'Bed', 'Hasta 25% OFF', ARRAY['hotel', 'cabanas', 'apart', 'hostel'], 2, true),
  ('experiencias', 'Experiencias', 'Compass', '2x1 y Descuentos', ARRAY['kayak', 'excursiones', 'paseos', 'aventura'], 3, true),
  ('relax', 'Spa & Relax', 'Sparkles', '2x1 en Circuitos', ARRAY['spa', 'masajes', 'termas', 'bienestar'], 4, true),
  ('nocturna', 'Vida Nocturna', 'Wine', 'Tragos 2x1', ARRAY['teatro', 'boliche', 'pub', 'cocktails'], 5, true)
ON CONFLICT (id) DO UPDATE
SET
  nombre = EXCLUDED.nombre,
  icono = EXCLUDED.icono,
  beneficio_max = EXCLUDED.beneficio_max;

-- 3. COMERCIOS APROBADOS Y PENDIENTES DE MODERACIÓN
INSERT INTO public.comercios (
  id, localidad_id, categoria_id, nombre, eslogan, descripcion, direccion, horario,
  whatsapp_publico, maps_link, lat, lng, distancia_texto, distancia_km, fotos_webp,
  es_destacado, estado, propuesta_nueva_localidad, propuesta_nuevo_rubro, rating_promedio, total_resenas
)
VALUES
  (
    'resto-lago', 'carlos-paz', 'gastronomia', 'Resto Lago I LOVE CARLOS PAZ', 'Restaurante • Lago',
    'Gastronomía de autor frente al Lago San Roque con terraza panorámica.',
    'Av. Costanera 123, Villa Carlos Paz', 'Abierto ahora • 12:00–00:00', '+5493541000000',
    'https://maps.app.goo.gl/UHajQQTkEBCoQBGz8', -31.4225, -64.4990, '200 m • 3 min caminando', 0.2,
    ARRAY[
      'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1552611052-33e04de081de?auto=format&fit=crop&w=800&q=80'
    ],
    true, 'aprobado', NULL, NULL, 5.0, 3
  ),
  (
    'las-olivas', 'carlos-paz', 'gastronomia', 'Pizzería Las Olivas', 'Pizzas a la leña & Cervezas artesanales',
    'Auténtica pizza napolitana al horno de barro y cervezas tiradas de las sierras.',
    'Av. Libertad 450, Villa Carlos Paz', 'Abierto ahora • 19:30–01:00', '+5493541111111',
    'https://maps.app.goo.gl/UHajQQTkEBCoQBGz8', -31.4210, -64.4960, '300 m • 5 min caminando', 0.3,
    ARRAY[
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80'
    ],
    true, 'aprobado', NULL, NULL, 4.9, 184
  ),
  (
    'kayak-lago', 'carlos-paz', 'experiencias', 'Kayak Lago San Roque', 'Alquiler, paseos guiados & SUP',
    'Travesías guiadas en kayak y Stand Up Paddle por las costas del Lago San Roque.',
    'Bahía del Gitano, Villa Carlos Paz', 'Abierto ahora • 09:00–19:00', '+5493541222222',
    'https://maps.app.goo.gl/UHajQQTkEBCoQBGz8', -31.4150, -64.4920, '1.2 km • 15 min caminando', 1.2,
    ARRAY[
      'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=800&q=80'
    ],
    false, 'aprobado', NULL, NULL, 4.7, 95
  ),
  (
    'spa-relax', 'carlos-paz', 'relax', 'Spa Relax Las Sierras', 'Circuito hídrico & Masajes descontracturantes',
    'Piscina climatizada in-out, sauna seco, baño finlandés y gabinetes de relax.',
    'Av. San Martín 880, Villa Carlos Paz', 'Abierto • Turnos con reserva', '+5493541333333',
    'https://maps.app.goo.gl/UHajQQTkEBCoQBGz8', -31.4260, -64.4940, '500 m • 7 min caminando', 0.5,
    ARRAY[
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=800&q=80'
    ],
    true, 'aprobado', NULL, NULL, 4.9, 142
  ),
  (
    'pena-cosquin', 'cosquin', 'gastronomia', 'La Peña del Folclore', 'Locro, Empanadas & Guitarreada en Vivo',
    'El rincón tradicional de Cosquín frente a la Plaza Próspero Molina.',
    'Av. San Martín 540, Cosquín', 'Abierto ahora • 12:00–02:00', '+5493541555111',
    'https://maps.app.goo.gl/UHajQQTkEBCoQBGz8', -31.2442, -64.4658, '150 m • 2 min caminando', 0.15,
    ARRAY[
      'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80'
    ],
    true, 'aprobado', NULL, NULL, 4.9, 210
  ),
  (
    'cerveceria-vgb', 'villa-general-belgrano', 'gastronomia', 'Bierhaus Viejo Munich', 'Cerveza Artesanal Tirada & Goulash con Spätzle',
    'Fábrica de cerveza centroeuropea y gastronomía típica alemana.',
    'Julio A. Roca 180, Villa General Belgrano', 'Abierto ahora • 11:30–01:00', '+5493546444222',
    'https://maps.app.goo.gl/UHajQQTkEBCoQBGz8', -31.9775, -64.5570, '250 m • 3 min caminando', 0.25,
    ARRAY[
      'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=800&q=80'
    ],
    true, 'aprobado', NULL, NULL, 4.9, 315
  ),
  (
    'parador-mina-clavero', 'mina-clavero', 'experiencias', 'Parador Nido del Águila', 'Tirolesa, Trekking & Merienda Serrana',
    'Aventura en las Altas Cumbres y balneario natural sobre el río Mina Clavero.',
    'Costanera Río Mina Clavero 900', 'Abierto ahora • 09:30–20:00', '+5493544333999',
    'https://maps.app.goo.gl/UHajQQTkEBCoQBGz8', -31.7210, -65.0040, '400 m • 5 min caminando', 0.4,
    ARRAY[
      'https://images.unsplash.com/photo-1501555088652-021faa106b9b?auto=format&fit=crop&w=800&q=80'
    ],
    true, 'aprobado', NULL, NULL, 4.8, 128
  ),
  (
    'bosque-carilo', 'carilo', 'relax', 'Cariló Forest Spa & Tea House', 'Casa de Té en el Bosque & Spa Termal',
    'Pâtisserie artesanal entre los pinos y circuito de hidroterapia.',
    'Avellano y Boyero, Paseo del Bosque, Cariló', 'Abierto ahora • 10:00–21:00', '+5492254888777',
    'https://maps.app.goo.gl/UHajQQTkEBCoQBGz8', -37.1655, -56.8820, '350 m • 4 min caminando', 0.35,
    ARRAY[
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=800&q=80'
    ],
    true, 'aprobado', NULL, NULL, 4.9, 194
  ),
  (
    'pending-don-alberto', 'carlos-paz', 'gastronomia', 'Parrilla Don Alberto', 'Asador Criollo & Empanadas Salteñas',
    'Parrilla tradicional serrana con cortes a la estaca, patio cervecero y sector familiar.',
    'Av. Cárcano 420, Villa Carlos Paz', 'Mar a Dom • 12:00 a 00:00 hs', '+5493541445566',
    'https://maps.app.goo.gl/UHajQQTkEBCoQBGz8', -31.4290, -64.5020, '650 m • 8 min caminando', 0.65,
    ARRAY[
      'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80'
    ],
    false, 'pendiente', NULL, NULL, 5.0, 0
  ),
  (
    'pending-costa-sur', 'carlos-paz', 'experiencias', 'Boutique Costa Sur', 'Indumentaria Urbana & Accesorios de Playa',
    'Local multimarca en el centro comercial Güemes con colecciones de temporada.',
    'Calle Güemes 2840, Mar del Plata', 'Lun a Sáb • 10:00 a 21:00 hs', '+5492235112233',
    'https://maps.app.goo.gl/UHajQQTkEBCoQBGz8', -38.0085, -57.5410, 'Ubicado en zona', 0.5,
    ARRAY[
      'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80'
    ],
    false, 'pendiente',
    '{"nombre": "Mar del Plata", "provincia": "Buenos Aires", "lat": -38.0055, "lng": -57.5426}'::jsonb,
    'Indumentaria y Diseño', 5.0, 0
  )
ON CONFLICT (id) DO UPDATE
SET
  nombre = EXCLUDED.nombre,
  eslogan = EXCLUDED.eslogan,
  direccion = EXCLUDED.direccion,
  horario = EXCLUDED.horario,
  es_destacado = EXCLUDED.es_destacado,
  estado = EXCLUDED.estado;

-- 4. PROMOCIONES Y CUPONES QR
INSERT INTO public.promociones (
  id, comercio_id, localidad_id, categoria_label, titulo, descuento, codigo,
  imagen_webp, validez, condiciones, es_principal, activa, veces_usado
)
VALUES
  (
    'promo-resto-lago', 'resto-lago', 'carlos-paz', 'Gastronomía', '20% OFF en Gastronomía', '20% OFF',
    'LAGO-20-8912', 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
    'Válido todos los días', 'Consumo en salón. 1 canje por día por usuario.', true, true, 2
  ),
  (
    'promo-las-olivas', 'las-olivas', 'carlos-paz', 'Gastronomía', '30% OFF en Pizzas a la Leña', '30% OFF',
    'OLIVAS-30-7421', 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
    'Válido Lunes a Jueves', 'Válido en pizzas grandes. 1 canje por turno.', true, true, 1
  ),
  (
    'promo-kayak', 'kayak-lago', 'carlos-paz', 'Experiencias', '20% OFF en Paseo Guiado', '20% OFF',
    'KAYAK-20-4102', 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=800&q=80',
    'Válido fines de semana', 'Sujeto a condiciones climáticas. Reserva previa.', true, true, 0
  ),
  (
    'promo-spa', 'spa-relax', 'carlos-paz', 'Spa & Relax', '2x1 en Circuito Hídrico', '2x1',
    'SPA-2X1-9931', 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=800&q=80',
    'Válido de Martes a Domingo', 'Acceso para 2 personas abonando 1. Con turno.', true, true, 0
  ),
  (
    'promo-pena-cosquin', 'pena-cosquin', 'cosquin', 'Gastronomía', 'Docena de Empanadas 25% OFF', '25% OFF',
    'COSQUIN-25-1104', 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80',
    'Válido todos los días', 'Consumo en salón con espectáculo folclórico.', true, true, 0
  ),
  (
    'promo-cerveceria-vgb', 'cerveceria-vgb', 'villa-general-belgrano', 'Gastronomía', '2x1 en Pintas Artesanales', '2x1',
    'MUNICH-2X1-3089', 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=800&q=80',
    'Todos los días de 18 a 21 hs', 'En todas las variedades tiradas de la casa.', true, true, 0
  ),
  (
    'promo-mina-clavero', 'parador-mina-clavero', 'mina-clavero', 'Experiencias', 'Circuito de Tirolesa 20% OFF', '20% OFF',
    'AGUILA-20-5510', 'https://images.unsplash.com/photo-1501555088652-021faa106b9b?auto=format&fit=crop&w=800&q=80',
    'Lunes a Sábados', 'Incluye equipo homologado y guía.', true, true, 0
  ),
  (
    'promo-bosque-carilo', 'bosque-carilo', 'carilo', 'Spa & Relax', 'Té Completo del Bosque 20% OFF', '20% OFF',
    'CARILO-20-7741', 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=800&q=80',
    'Todos los días de 16 a 19:30 hs', 'Incluye pastelería artesanal para 2 personas.', true, true, 0
  )
ON CONFLICT (id) DO UPDATE
SET
  titulo = EXCLUDED.titulo,
  descuento = EXCLUDED.descuento,
  codigo = EXCLUDED.codigo,
  activa = EXCLUDED.activa;

-- 5. RESEÑAS PÚBLICAS INICIALES (SIN PII)
INSERT INTO public.resenas (id, comercio_id, autor_alias, inicial, inicial_bg, rating, comentario, likes)
VALUES
  (
    'rev-1', 'resto-lago', 'Mariana R.', 'M', 'bg-[#E5C07B] text-[#0B0B0E]', 5,
    'Excelente la vista al lago y la atención fue de 10. El salmón estaba delicioso, volvería sin dudas.', 12
  ),
  (
    'rev-2', 'resto-lago', 'Lucas G.', 'L', 'bg-[#4B286D] text-white', 5,
    'Muy buena experiencia, platos frescos y abundantes. La limonada casera recomendada. Volvería con amigos.', 8
  ),
  (
    'rev-3', 'resto-lago', 'Sofía P.', 'S', 'bg-[#2D5A3C] text-white', 5,
    'Ambiente hermoso y tranquilo. Pedimos las empanadas y la provoleta, todo impecable.', 15
  )
ON CONFLICT (id) DO NOTHING;

-- 6. CARTELERA DE EVENTOS MUNICIPALES Y CULTURALES
INSERT INTO public.eventos_municipales (
  id, localidad_id, titulo, subtitulo, categoria, categoria_label, fecha_texto,
  dia_corto, mes_corto, hora, lugar, direccion, lat, lng, es_destacado, es_gratuito,
  precio_label, organizador, descripcion, imagen_webp, tags, activo
)
VALUES
  (
    'festival-lago-2026', 'carlos-paz', 'Festival Sunset & Música en el Lago',
    'Música en Vivo, Food Trucks & Atardecer', 'musica', 'Música & Festivales',
    'Sábado 15 Nov', '15', 'NOV', '18:30 hs', 'Parque de Asistencia, Costanera',
    'Av. Costanera Illia y Gob. Ferreyra, Villa Carlos Paz', -31.4180, -64.4950,
    true, true, 'Entrada Libre y Gratuita', 'Secretaría de Turismo y Cultura de Carlos Paz',
    'El clásico festival a orillas del Lago San Roque para disfrutar del atardecer serrano con bandas en vivo y food trucks.',
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80',
    ARRAY['Música en vivo', 'Costanera', 'Gratuito', 'Para toda la familia'], true
  ),
  (
    'gala-teatro-2026', 'carlos-paz', 'Gala de Apertura de Temporada Teatral',
    'Alfombra Roja & Show de Apertura', 'teatro', 'Teatro & Espectáculos',
    'Viernes 21 Nov', '21', 'NOV', '21:30 hs', 'Teatro del Lago',
    'Belgrano 81, Villa Carlos Paz', -31.4240, -64.4985,
    true, false, '20% OFF con Membresía I LOVE CARLOS PAZ', 'Cámara Teatral y Municipalidad',
    'La noche más esperada del año en la villa. Desfile de elencos, alfombra roja y función exclusiva de gala.',
    'https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=1000&q=80',
    ARRAY['Teatro', 'Celebridades', 'Descuento Exclusivo', 'Noche'], true
  ),
  (
    'maraton-nocturna-2026', 'carlos-paz', 'Maratón Nocturna San Roque 10K & 5K',
    'Carrera Costanera & Iluminación LED', 'deportes', 'Deportes & Aventura',
    'Sábado 29 Nov', '29', 'NOV', '20:00 hs', 'Puente del Uruguay (Punto de largada)',
    'Av. Uruguay esq. Costanera, Villa Carlos Paz', -31.4215, -64.5010,
    false, false, 'Inscripción con Kit Oficial • Cupos limitados', 'Dirección de Deportes Villa Carlos Paz',
    'Recorrido iluminado por todo el perilago y costanera este con remera técnica, chip y medalla finisher.',
    'https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=1000&q=80',
    ARRAY['Running', 'Costanera', 'Deporte', 'Nocturno'], true
  ),
  (
    'sabores-serranos-2026', 'carlos-paz', 'Feria de Sabores Serranos & Cerveza Artesanal',
    'Degustaciones, Productores Regionales & DJ Set', 'gastronomia', 'Feria Gastronómica',
    'Domingo 30 Nov', '30', 'NOV', '12:00 a 23:00 hs', 'Plaza del Sol y las Artes',
    'Av. San Martín 400, Villa Carlos Paz', -31.4230, -64.4970,
    false, true, 'Acceso Libre • Consumo en stands', 'Asociación Hotelera y Gastronómica',
    'Los mejores chefs y cerveceros de Punilla se reúnen en una jornada al aire libre con sabores regionales.',
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1000&q=80',
    ARRAY['Gastronomía', 'Cerveza', 'Regional', 'Familiar'], true
  ),
  (
    'pena-oficial-cosquin-2026', 'cosquin', 'Noche de Peñas & Pre-Cosquín en la Plaza',
    'Folclore, Malambo & Gastronomía Criolla', 'musica', 'Música & Festivales',
    'Sábado 22 Nov', '22', 'NOV', '21:00 hs', 'Plaza Próspero Molina',
    'Av. San Martín y Tucumán, Cosquín', -31.2447, -64.4664,
    true, true, 'Entrada Libre • Patio Peñero', 'Comisión Municipal de Folclore de Cosquín',
    'Encuentro de finalistas del certamen Pre-Cosquín con ballets invitados, guitarreada y locro criollo.',
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80',
    ARRAY['Folclore', 'Cosquín', 'Gratuito', 'Tradición'], true
  ),
  (
    'sommerfest-vgb-2026', 'villa-general-belgrano', 'Sommerfest & Espiche Centroeuropeo',
    'Danzas Típicas, Orquesta Bávara & Cerveza Artesanal', 'gastronomia', 'Feria Gastronómica',
    'Sábado 29 Nov', '29', 'NOV', '19:30 hs', 'Plaza José Hernández',
    'Centro Histórico, Villa General Belgrano', -31.9782, -64.5564,
    true, true, 'Acceso Libre y Gratuito', 'Secretaría de Turismo Villa General Belgrano',
    'Tradicional ceremonia del espiche del barril, desfile de colectividades y repostería centroeuropea.',
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1000&q=80',
    ARRAY['Cerveza', 'Calamuchita', 'Familiar', 'Gratuito'], true
  ),
  (
    'trail-traslasierra-2026', 'mina-clavero', 'Desafío Trail Río Mina Clavero 15K',
    'Senderismo y Running por las Altas Cumbres', 'deportes', 'Deportes & Aventura',
    'Domingo 23 Nov', '23', 'NOV', '08:30 hs', 'Balneario Nido del Águila',
    'Costanera Norte, Mina Clavero', -31.7226, -65.0069,
    true, false, '15% OFF en inscripción con Membresía I LOVE', 'Turismo y Deportes Mina Clavero',
    'Travesía deportiva por senderos serranos y márgenes del río Mina Clavero.',
    'https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=1000&q=80',
    ARRAY['Trail', 'Traslasierra', 'Naturaleza'], true
  ),
  (
    'concierto-bosque-carilo-2026', 'carilo', 'Concierto Acústico a la Luz de las Velas en el Bosque',
    'Cuarteto de Cuerdas & Degustación Bajo los Pinos', 'musica', 'Música & Festivales',
    'Sábado 29 Nov', '29', 'NOV', '20:30 hs', 'Anfiteatro del Bosque de Cariló',
    'Paseo del Bosque y Boyero, Cariló', -37.1667, -56.8833,
    true, true, 'Entrada Libre con Reserva', 'Cultura y Turismo Cariló',
    'Velada musical íntima entre los pinos con repertorio clásico y jazz acústico bajo las estrellas.',
    'https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=1000&q=80',
    ARRAY['Bosque', 'Música', 'Cariló', 'Noche'], true
  )
ON CONFLICT (id) DO UPDATE
SET
  titulo = EXCLUDED.titulo,
  es_destacado = EXCLUDED.es_destacado,
  activo = EXCLUDED.activo;
