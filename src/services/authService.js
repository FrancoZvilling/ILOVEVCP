import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

/**
 * Construye las iniciales seguras de 2 letras a partir de nombre y apellido
 */
export function buildInitials(nombre = '', apellido = '', email = '') {
  const n = (nombre || '').trim();
  const a = (apellido || '').trim();
  if (n && a) return (n[0] + a[0]).toUpperCase();
  if (n.length >= 2) return n.slice(0, 2).toUpperCase();
  if (email) return email.slice(0, 2).toUpperCase();
  return 'TU';
}

/**
 * Traduce los errores frecuentes de Supabase Auth a mensajes claros en español
 */
function translateAuthError(rawMessage = '') {
  const msg = rawMessage.toLowerCase();
  if (msg.includes('already registered') || msg.includes('already exists')) {
    return 'Este correo ya está registrado. Probá iniciar sesión o recuperar tu clave.';
  }
  if (msg.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos. Verificá tus datos e intentá nuevamente.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Tu cuenta requiere confirmar el correo electrónico. Revisá tu casilla de entrada.';
  }
  if (msg.includes('password should be at least')) {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Demasiados intentos seguidos. Esperá un minuto antes de volver a intentar.';
  }
  if (msg.includes('provider is not enabled') || msg.includes('unsupported provider')) {
    return 'El acceso con Google aún no está activado en la configuración de Supabase.';
  }
  return rawMessage || 'No se pudo completar la operación. Intentá nuevamente.';
}

/**
 * Obtiene el perfil privado (y el rol real verificado por RLS) del usuario actual
 */
export async function fetchCurrentUserProfile() {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData?.session?.user) return null;

  const authUser = sessionData.session.user;

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, nombre, apellido, email, whatsapp, iniciales, rol, localidad_preferida_id, ultima_lat, ultima_lng')
    .eq('id', authUser.id)
    .maybeSingle();

  if (profileError || !profile) {
    const meta = authUser.user_metadata || {};
    const fullName = [meta.nombre || meta.full_name || meta.name || '', meta.apellido || '']
      .join(' ')
      .trim();

    return {
      id: authUser.id,
      nombre: fullName || authUser.email?.split('@')[0] || 'Usuario',
      email: authUser.email || '',
      telefono: meta.whatsapp || '',
      iniciales: buildInitials(meta.nombre || fullName, meta.apellido, authUser.email),
      rol: 'tourist',
      localidadPreferidaId: null
    };
  }

  const fullName = [profile.nombre, profile.apellido].filter(Boolean).join(' ').trim();

  return {
    id: profile.id,
    nombre: fullName || profile.email?.split('@')[0] || 'Usuario',
    firstName: profile.nombre || '',
    lastName: profile.apellido || '',
    email: profile.email,
    telefono: profile.whatsapp || '',
    iniciales:
      profile.iniciales ||
      buildInitials(profile.nombre, profile.apellido, profile.email),
    rol: profile.rol || 'tourist',
    localidadPreferidaId: profile.localidad_preferida_id || null,
    ultimaLat: profile.ultima_lat ?? null,
    ultimaLng: profile.ultima_lng ?? null
  };
}

/**
 * Registro de usuario con Email y Contraseña en Supabase Auth (Ingreso inmediato - Opción A)
 */
export async function registerWithEmail({
  nombre,
  apellido,
  email,
  whatsapp,
  password,
  acceptedTerms
}) {
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanNombre = (nombre || '').trim();
  const cleanApellido = (apellido || '').trim();
  const cleanWhatsapp = (whatsapp || '').trim();

  if (!acceptedTerms) {
    throw new Error('Debés aceptar los Términos y Condiciones para crear tu cuenta.');
  }
  if (!cleanNombre) {
    throw new Error('Ingresá tu nombre para crear tu cuenta.');
  }
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Ingresá un correo electrónico válido.');
  }
  if (!password || password.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.');
  }

  if (!isSupabaseConfigured || !supabase) {
    throw new Error('La base de datos Supabase no está configurada en este entorno.');
  }

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        nombre: cleanNombre,
        apellido: cleanApellido,
        whatsapp: cleanWhatsapp
      }
    }
  });

  if (error) {
    throw new Error(translateAuthError(error.message));
  }

  // Si en Supabase aún está activado "Confirm email", data.session llega null
  if (!data?.session) {
    return {
      needsEmailConfirmation: true,
      email: cleanEmail
    };
  }

  // Esperamos brevemente al Trigger handle_new_auth_user y leemos el perfil real
  const profile = await fetchCurrentUserProfile();
  return (
    profile || {
      id: data?.user?.id,
      nombre: [cleanNombre, cleanApellido].filter(Boolean).join(' ') || cleanEmail.split('@')[0],
      email: cleanEmail,
      telefono: cleanWhatsapp,
      iniciales: buildInitials(cleanNombre, cleanApellido, cleanEmail),
      rol: 'tourist'
    }
  );
}

/**
 * Inicio de sesión con Email y Contraseña en Supabase Auth
 */
export async function loginWithEmail({ email, password }) {
  const cleanEmail = (email || '').trim().toLowerCase();

  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Ingresá tu correo electrónico.');
  }
  if (!password) {
    throw new Error('Ingresá tu contraseña.');
  }

  if (!isSupabaseConfigured || !supabase) {
    throw new Error('La base de datos Supabase no está configurada en este entorno.');
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password
  });

  if (error) {
    throw new Error(translateAuthError(error.message));
  }

  const profile = await fetchCurrentUserProfile();
  return profile;
}

/**
 * Inicio de sesión OAuth con Google ("Continuar con Google")
 */
export async function loginWithGoogleOAuth() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Configurá las variables de Supabase para usar Google Login.');
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin
    }
  });

  if (error) {
    throw new Error(translateAuthError(error.message));
  }

  return null; // Redirige vía OAuth
}

/**
 * Envía enlace de recuperación de contraseña al correo del usuario ("¿Olvidaste tu contraseña?")
 */
export async function sendPasswordResetEmail(email) {
  const cleanEmail = (email || '').trim().toLowerCase();

  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Ingresá un correo electrónico válido para enviarte el enlace.');
  }

  if (!isSupabaseConfigured || !supabase) {
    throw new Error('La base de datos Supabase no está configurada en este entorno.');
  }

  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: window.location.origin
  });

  if (error) {
    throw new Error(translateAuthError(error.message));
  }

  return { ok: true, email: cleanEmail };
}

/**
 * Actualiza la contraseña del usuario autenticado o en flujo de recuperación
 */
export async function updateUserPassword(newPassword) {
  if (!newPassword || newPassword.length < 6) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }

  if (!isSupabaseConfigured || !supabase) {
    throw new Error('La base de datos Supabase no está configurada en este entorno.');
  }

  const { error } = await supabase.auth.updateUser({
    password: newPassword
  });

  if (error) {
    throw new Error(translateAuthError(error.message));
  }

  return { ok: true };
}

/**
 * Guarda la localidad preferida o teléfono del usuario en su perfil privado (protegido por RLS)
 */
export async function updateOwnProfileFields(fields = {}) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };

  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData?.session?.user?.id;
  if (!userId) return { ok: false, error: 'Sesión no encontrada.' };

  const safePayload = {};
  if (fields.nombre !== undefined) safePayload.nombre = fields.nombre;
  if (fields.apellido !== undefined) safePayload.apellido = fields.apellido;
  if (fields.iniciales !== undefined) safePayload.iniciales = fields.iniciales;
  if (fields.whatsapp !== undefined) safePayload.whatsapp = fields.whatsapp;
  if (fields.localidad_preferida_id !== undefined) {
    safePayload.localidad_preferida_id = fields.localidad_preferida_id;
  }
  if (fields.ultima_lat !== undefined) safePayload.ultima_lat = fields.ultima_lat;
  if (fields.ultima_lng !== undefined) safePayload.ultima_lng = fields.ultima_lng;

  if (Object.keys(safePayload).length > 0) {
    const { error } = await supabase
      .from('profiles')
      .update(safePayload)
      .eq('id', userId);
    if (error) {
      console.error('[Auth updateOwnProfileFields]', error.message);
      return { ok: false, error: error.message };
    }
  }

  return { ok: true, error: null };
}

/**
 * Cierre seguro de sesión
 */
export async function logoutUser() {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
  }
}
