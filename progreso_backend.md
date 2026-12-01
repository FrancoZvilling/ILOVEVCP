# 🛡️ Registro de Arquitectura, Seguridad y Progreso Backend — I LOVE CARLOS PAZ (PWA Multitenant)

> **Documento vivo de seguimiento técnico.**  
> Este archivo registra el plan maestro aprobado por el cliente y el estado exacto de cada etapa para mantener el contexto al 100% en cada iteración.

---

## 🔒 Principios Innegociables de Seguridad (Defense-in-Depth)

1. **Cero Secretos en el Código Fuente:** Ninguna credencial, URL de proyecto ni API Key se escribe en archivos `.js` o `.jsx`. Todo se inyecta mediante variables de entorno (`.env.local`), protegidas por un `.gitignore` estricto.
2. **Contraseñas Inaccesibles:** Gestionadas exclusivamente por el motor `auth.users` de Supabase con hashing `bcrypt`, fuera del esquema `public` (imposible consultarlas desde consola o API).
3. **Protección de Datos Personales (PII) mediante RLS:** La tabla `profiles` (emails, teléfonos/WhatsApp) tiene *Row Level Security (RLS)* que solo permite a cada usuario leer su propia fila (`auth.uid() = id`). Las reseñas públicas solo exponen un alias (`autor_alias`) e inicial, jamás el correo ni el teléfono del turista.
4. **Bloqueo Anti-Escalada de Privilegios:** Triggers en PostgreSQL impiden que un usuario modifique su propio campo `rol` a `'admin'` desde la consola del navegador (`F12`), o que un comerciante auto-apruebe su local (`estado = 'aprobado'`) o se auto-asigne como `★ Comercio Destacado` (`es_destacado = true`).
5. **Canje de Cupones QR Atómico en Servidor (`RPC`):** La validación de cupones se ejecuta mediante una función PostgreSQL (`redeem_coupon_qr`) que comprueba en el servidor que quien escanea sea el dueño del comercio o un administrador.

---

## 📋 Hoja de Ruta y Estado de Avance

### ✅ Etapa 1: Blindaje de Entorno, `.gitignore` y Cliente Supabase
- [x] **Paso 1.1:** Endurecimiento de `.gitignore` (bloqueo total de `.env`, `.env.local`, `.env.*`, claves `.pem`/`.key` y secretos locales, permitiendo únicamente `!.env.example`).
- [x] **Paso 1.2:** Creación de `.env.example` (plantilla pública documentada) y `.env.local` (archivo privado ignorado por Git para colocar las credenciales reales).
- [x] **Paso 1.3:** Instalación de `@supabase/supabase-js` y creación del módulo seguro `src/lib/supabaseClient.js` con validación de entorno, persistencia segura de sesión y guardia contra uso accidental de claves `service_role` en el navegador.

---

### ✅ Etapa 2: Diseño del Esquema Relacional SQL en Supabase
- [x] **Paso 2.1 — Tablas Base:** Script SQL para `localidades`, `categorias` y `profiles` (sincronizado automáticamente con `auth.users` vía Trigger `handle_new_auth_user()` que fuerza `rol = 'tourist'` al registrarse).
- [x] **Paso 2.2 — Tablas de Negocio y Moderación:** Script SQL para `comercios` (con soporte de propuestas de nueva localidad y nuevo rubro, e índice compuesto por localidad, estado, destacado y distancia) y `promociones`.
- [x] **Paso 2.3 — Tablas de Interacción, Auditoría QR y Agenda Cultural:** Script SQL para `cupones_canjes`, `resenas` (sin exponer email ni teléfono del turista y con Trigger `recalcular_rating_comercio()` que recalcula `rating_promedio` y `total_resenas` automáticamente en el servidor), `eventos_municipales` y `guardados_usuario`.

---

### ✅ Etapa 3: Políticas RLS (Row Level Security) y Funciones Anti-Hackeo
- [x] **Paso 3.1:** Activación de `ENABLE ROW LEVEL SECURITY` en las 9 tablas del esquema.
- [x] **Paso 3.2:** Funciones `public.get_my_role()`, `public.is_admin()` y Triggers `prevent_profile_role_escalation()` (en `profiles`) y `prevent_comercio_privilege_escalation()` (en `comercios`).
- [x] **Paso 3.3:** Políticas granulares de lectura/escritura diferenciadas para **Turista/Público**, **Comerciante** y **Administrador General** (protegiendo emails y teléfonos PII en `profiles` y métricas por comercio en `cupones_canjes`).
- [x] **Paso 3.4:** Función RPC segura `public.redeem_coupon_qr(p_codigo, p_comercio_id, p_turista_alias)` para validación atómica de cupones en mostrador y auditoría exacta.

---

### ✅ Etapa 4: Supabase Storage Blindado para Imágenes `.webp` HD
- [x] **Paso 4.1:** Script SQL (`supabase/migrations/003_storage_buckets_webp.sql`) para creación de buckets `comercios-fotos` y `eventos-fotos` con límite estricto de tamaño (`1.5 MB`) y filtro anti-XSS de tipos MIME (`image/webp`, `image/jpeg`).
- [x] **Paso 4.2:** Políticas RLS de Storage (lectura pública de imágenes aprobadas; subida restringida a usuarios autenticados dentro de su propia carpeta `{uid}/`; borrado solo por dueño o Admin) + servicio `src/services/storageService.js` conectado a `imageOptimizer.js`, `BusinessRegisterView.jsx` y `AdminEventsView.jsx`.

---

### ✅ Etapa 5: Autenticación Real y Protección de Rutas por Rol
- [x] **Paso 5.1:** Servicio de autenticación (`src/services/authService.js`) y conexión de `AuthLogin.jsx` con Supabase Auth (Email/Password con campo de contraseña visible/ocultable en registro y login + Google OAuth + lectura de perfil y rol desde `profiles`).
- [x] **Paso 5.2:** Guardia de seguridad de roles (`handleProtectedRoleSwitch`) y listener `onAuthStateChange` en `App.jsx` para proteger el acceso a `MerchantDashboard` y `AdminDashboard`.

---

### ✅ Etapa 6: Reemplazo Iterativo de Mocks por Datos Reales
- [x] **Paso 6.1:** Script SQL de Carga Inicial (`supabase/seed.sql`) con las localidades, categorías, comercios (aprobados y pendientes), promociones, eventos y reseñas base.
- [x] **Paso 6.2:** Conexión del Flujo Turista en `src/services/databaseService.js` y `src/App.jsx` (`Localidades`, `Comercios`, `Eventos`, `Reseñas en vivo`, `Mis Guardados`).
- [x] **Paso 6.3:** Conexión del Flujo Comerciante (`Alta de Comercio con subida a Storage .webp`, `Promociones`, `Escáner QR vía RPC redeem_coupon_qr`, `Métricas reales del local`).
- [x] **Paso 6.4:** Conexión del Flujo Administrador (`Auditoría Global y Drill-Down por local`, `Bandeja de Moderación`, `Directorio de Locales y Destacados`, `CRUD de Zonas y Eventos`).

---

### ✅ Etapa 7: Integración de Google Maps API Real (Con Fallback Seguro)
- [x] **Paso 7.1:** Integración de `VITE_GOOGLE_MAPS_API_KEY` en `src/services/googleMapsService.js` y `src/pages/tourist/MapView.jsx` con el estilo personalizado *Dark Luxury & Gold* (`googleMapsDarkGoldTheme`) y detector `window.gm_authFailure` que mantiene el radar satelital de respaldo si la cuota de Google Cloud no está habilitada.

---

## 📝 Bitácora de Cambios Realizados

- **2026-11-30 (Etapa 1 Completa):**
  - Creado `progreso_backend.md` con la arquitectura de seguridad y el plan de 7 etapas aprobado.
  - Endurecido `.gitignore` para bloquear cualquier variante de archivo `.env` (`.env`, `.env.local`, `.env.production`, `.env.development`), certificados y claves privadas, permitiendo solo `!.env.example`.
  - Creados `.env.example` y `.env.local`.
  - Instalado `@supabase/supabase-js` y creado `src/lib/supabaseClient.js` con detector de seguridad anti-`service_role` en cliente y bandera `isSupabaseConfigured`.
- **2026-11-30 (Etapa 2 Completa):**
  - Creado `supabase/migrations/001_schema_relacional.sql` con las 9 tablas relacionales (`localidades`, `categorias`, `profiles`, `comercios`, `promociones`, `cupones_canjes`, `resenas`, `eventos_municipales`, `guardados_usuario`), índices de rendimiento y 2 Triggers de servidor (`handle_new_auth_user` y `recalcular_rating_comercio`).
- **2026-11-30 (Etapa 3 Completa):**
  - Creado `supabase/migrations/002_rls_y_seguridad.sql` activando RLS en las 9 tablas, funciones de verificación en servidor (`get_my_role`, `is_admin`), Triggers contra escalada de privilegios en `profiles` y `comercios`, políticas de privacidad PII y la función RPC atómica `redeem_coupon_qr`.
- **2026-11-30 (Etapa 4 Completa):**
  - Creado `supabase/migrations/003_storage_buckets_webp.sql` con los buckets `comercios-fotos` y `eventos-fotos` (máx 1.5 MB, solo `image/webp` e `image/jpeg`, aislamiento por carpeta `{uid}/`).
  - Creado `src/services/storageService.js` e integrado en `BusinessRegisterView.jsx` y `AdminEventsView.jsx`.
- **2026-11-30 (Etapa 5 Completa):**
  - Creado `src/services/authService.js` con registro e inicio de sesión por Email/Contraseña, login con Google OAuth, recuperación de perfil/rol desde `public.profiles` y cierre de sesión seguro.
  - Actualizado `src/pages/tourist/AuthLogin.jsx` y conectada la sincronización de sesión + guardia de roles (`handleProtectedRoleSwitch`) en `src/App.jsx`.
- **2026-11-30 (Etapa 6 Completa):**
  - Creado `supabase/seed.sql` con todos los datos iniciales relacionales (`localidades`, `categorias`, `comercios`, `promociones`, `resenas`, `eventos_municipales`).
  - Creado `src/services/databaseService.js` y conectado el 100% de las lecturas y escrituras de los 3 roles (Turista, Comerciante y Administrador General) en `src/App.jsx` con persistencia en Supabase y RPC `redeem_coupon_qr`.
- **2026-11-30 (Etapa 7 Completa — Plan Backend 100% Finalizado):**
  - Creado `src/services/googleMapsService.js` con carga segura del SDK de Google Maps, geocodificador y fallback automático ante `gm_authFailure`.
  - Conectado `src/pages/tourist/MapView.jsx` al contenedor de Google Maps con tema *Dark Luxury & Gold*.
- **2026-12-01 (Puesta en Producción — Flujo Onboarding/PWA, Login Completo y Roles Reales):**
  - Limpiados todos los datos hardcodeados (solo queda `Carlos Paz` y las 5 categorías base; métricas y reseñas en `0`).
  - Creado `src/utils/pwaHelper.js`: Onboarding visible solo en navegador web; PWA instalada salta directo al Login.
  - Ampliado `src/services/authService.js` y `src/pages/tourist/AuthLogin.jsx` con ingreso inmediato en registro, recuperación de contraseña (`¿Olvidaste tu contraseña?` + pantalla de nueva clave tras `PASSWORD_RECOVERY`), Google OAuth y traducción de errores al español.
  - Reemplazado el bloque "Modo Demostración (Roles)" en `ProfileView.jsx` por accesos reales según el rol en Supabase (`admin`, `merchant`, `tourist`) y promoción automática a `rol = 'merchant'` al aprobar un comercio en `databaseService.js`.
  - Agregada persistencia real de sesión (`isCheckingSession`), guardado de localidad preferida en `profiles` y actualización real de contraseña/teléfono desde `SecurityModal`.

---

## 🚀 Guía Rápida para Activar tu Base de Datos en Supabase (4 Pasos)

1. **Crear proyecto gratis en Supabase:**
   - Entrá a [https://supabase.com](https://supabase.com), creá un proyecto nuevo (por ejemplo `ilove-carlos-paz`).
2. **Copiar las 2 credenciales públicas a `.env.local`:**
   - En el panel de Supabase, andá a **Project Settings → API**.
   - Copiá **Project URL** y pegala en `VITE_SUPABASE_URL` dentro de tu archivo `.env.local`.
   - Copiá la clave **`anon` `public`** (¡NUNCA la `service_role`!) y pegala en `VITE_SUPABASE_ANON_KEY` dentro de `.env.local`.
3. **Ejecutar los 4 Scripts SQL en orden dentro de Supabase → SQL Editor:**
   1. `supabase/migrations/001_schema_relacional.sql` (Crea las 9 tablas y Triggers automáticos).
   2. `supabase/migrations/002_rls_y_seguridad.sql` (Activa el escudo RLS, bloqueo anti-escalada y función RPC de canje QR).
   3. `supabase/migrations/003_storage_buckets_webp.sql` (Crea los buckets blindados `.webp` de hasta 1.5 MB).
   4. `supabase/seed.sql` (Carga las localidades, categorías, comercios, cupones, reseñas y eventos iniciales).
4. **Darte permisos de Administrador General a tu usuario:**
   - Registrate normalmente desde la pantalla de Login de la app con tu email.
   - En el **SQL Editor** de Supabase ejecutá por única vez:
     ```sql
     UPDATE public.profiles SET rol = 'admin' WHERE email = 'TU_EMAIL_AQUI';
     ```
   - ¡Listo! Tu cuenta tendrá acceso total de Administrador General validado por el servidor PostgreSQL.
