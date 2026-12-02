import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { optimizeImageToWebp } from '../utils/imageOptimizer';

/**
 * Sanitiza un nombre de archivo eliminando caracteres especiales o rutas relativas (../)
 */
function sanitizeFileName(rawName = 'imagen') {
  const base = rawName
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40);
  return base || 'foto';
}

/**
 * Pipeline Completo Client-Side -> Supabase Storage:
 * 1. Redimensiona a HD (1280px) y convierte a .webp en el navegador.
 * 2. Verifica que el archivo optimizado pese menos de 1.5 MB.
 * 3. Si Supabase está activo y hay sesión, lo sube a la carpeta privada del usuario ({uid}/{timestamp}-{nombre}.webp).
 * 4. Si aún estamos en modo local sin credenciales en .env.local, devuelve la URL local optimizada.
 */
export async function uploadOptimizedWebpImage(
  rawFile,
  bucketName = 'comercios-fotos'
) {
  // 1. Optimización y conversión a .webp HD en el navegador
  const optimized = await optimizeImageToWebp(rawFile, 1280, 0.82);

  // 2. Guardia de tamaño máximo (1.5 MB)
  if (optimized.blob && optimized.blob.size > 1572864) {
    throw new Error('La imagen optimizada supera el límite de seguridad de 1.5 MB.');
  }

  // 3. Si Supabase aún no está configurado en .env.local, retornamos la vista previa .webp local
  if (!isSupabaseConfigured || !supabase || !optimized.file) {
    return {
      ...optimized,
      persistedInCloud: false
    };
  }

  // 4. Obtener el usuario autenticado para aislar sus archivos en su carpeta {uid}/
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData?.session?.user?.id;

  if (!userId) {
    throw new Error('Debés iniciar sesión para subir imágenes a la nube.');
  }

  const safeName = sanitizeFileName(rawFile.name);
  const ext = optimized.file.type === 'image/webp' ? 'webp' : 'jpg';
  const uniqueSuffix = Math.random().toString(36).slice(2, 7);
  const filePath = `${userId}/${Date.now()}-${uniqueSuffix}-${safeName}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(bucketName)
    .upload(filePath, optimized.file, {
      cacheControl: '31536000',
      upsert: false,
      contentType: optimized.file.type || 'image/webp'
    });

  if (uploadError) {
    console.error('[Storage] Error al subir imagen al bucket:', bucketName, uploadError.message);
    throw new Error(
      `No se pudo subir la imagen a Supabase Storage (${uploadError.message}). Verificá el bucket "${bucketName}".`
    );
  }

  const { data: publicUrlData } = supabase.storage
    .from(bucketName)
    .getPublicUrl(filePath);

  if (optimized.url && optimized.url.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(optimized.url);
    } catch {
      // Ignorar si ya fue liberada
    }
  }

  return {
    ...optimized,
    url: publicUrlData?.publicUrl || optimized.url,
    storagePath: filePath,
    persistedInCloud: true
  };
}

/**
 * Procesa y sube múltiples imágenes en paralelo a Supabase Storage en formato .webp HD
 */
export async function uploadMultipleOptimizedWebpImages(
  files = [],
  bucketName = 'comercios-fotos'
) {
  const validFiles = Array.from(files).filter((f) => f && f.type.startsWith('image/'));
  return Promise.all(
    validFiles.map((file) => uploadOptimizedWebpImage(file, bucketName))
  );
}
