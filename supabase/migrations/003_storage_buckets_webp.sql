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
