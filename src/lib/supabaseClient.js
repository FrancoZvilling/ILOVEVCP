import { createClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

/**
 * Guardia de Seguridad Anti-Fuga:
 * Verifica que nadie haya pegado por error la clave privada "service_role"
 * en las variables de entorno del frontend. El navegador SOLO debe usar la clave "anon",
 * la cual está estrictamente gobernada por las políticas RLS de PostgreSQL.
 */
function isUnsafeServiceRoleKey(jwtToken) {
  try {
    const parts = jwtToken.split('.');
    if (parts.length !== 3) return false;
    const payloadJson = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
    const payload = JSON.parse(payloadJson);
    return payload?.role === 'service_role';
  } catch {
    return false;
  }
}

const hasUnsafeKey = isUnsafeServiceRoleKey(rawAnonKey);

if (hasUnsafeKey) {
  console.error(
    '[SEGURIDAD CRÍTICA] Se detectó una clave "service_role" en VITE_SUPABASE_ANON_KEY. ' +
      'Por seguridad, el cliente Supabase fue bloqueado. Usá únicamente la clave pública "anon".'
  );
}

export const isSupabaseConfigured =
  Boolean(rawUrl) &&
  Boolean(rawAnonKey) &&
  rawUrl.startsWith('https://') &&
  !rawUrl.includes('TU_PROYECTO_ID') &&
  !hasUnsafeKey;

export const supabase = isSupabaseConfigured
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'ilove_cp_auth_token'
      }
    })
  : null;
