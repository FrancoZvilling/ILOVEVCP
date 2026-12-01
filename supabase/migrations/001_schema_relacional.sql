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
  v_raw_full_name text;
  v_nombre text;
  v_apellido text;
  v_iniciales text;
BEGIN
  v_raw_full_name := TRIM(COALESCE(
    NULLIF(NEW.raw_user_meta_data->>'nombre', ''),
    NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'name', ''),
    split_part(COALESCE(NEW.email, ''), '@', 1)
  ));

  v_apellido := TRIM(COALESCE(NEW.raw_user_meta_data->>'apellido', ''));

  IF v_apellido = '' AND position(' ' in v_raw_full_name) > 0 THEN
    v_nombre := split_part(v_raw_full_name, ' ', 1);
    v_apellido := TRIM(substring(v_raw_full_name from position(' ' in v_raw_full_name) + 1));
  ELSE
    v_nombre := v_raw_full_name;
  END IF;

  v_iniciales := UPPER(
    LEFT(COALESCE(NULLIF(v_nombre, ''), 'T'), 1) ||
    LEFT(COALESCE(NULLIF(v_apellido, ''), NULLIF(SUBSTRING(v_nombre FROM 2 FOR 1), ''), 'U'), 1)
  );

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
