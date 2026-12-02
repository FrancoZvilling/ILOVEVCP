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

### ✅ Etapa 7: Mapa Vectorial Real Sin Tarjeta ni API Key (MapLibre GL + OpenFreeMap Dark Luxury & Gold + Satélite)
- [x] **Paso 7.1:** Reemplazo del mapa raster por un **mapa vectorial WebGL 100% gratuito sin API Key ni tarjeta de crédito** usando **MapLibre GL JS** + **OpenFreeMap** estilizado programáticamente al tema **LATITUD Dark Luxury & Gold** (`src/utils/latitudMapStyle.js`: fondo `#0B0B0E`, agua `#0B1628`, avenidas doradas `#6E5A2B`/`#C9A243`, etiquetas champagne `#F5D77F`, cero ruido comercial), capa **Satélite real (Esri World Imagery)** intercambiable, controles táctiles `+`/`−` y zoom fluido por gestos/rueda, pines 3D dorados, radar geodésico (`500m`/`1km`/`2km`/`5km`), rutas peatonales por calle vía **OSRM**, recentrado GPS real y navegación gratuita en Google Maps.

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
  - Creada migración `004_fix_google_oauth_profile_trigger.sql` (captura de nombre y apellido reales desde Google OAuth) y limpieza integral de estado en memoria al cerrar sesión (`handleLogout`).
  - Producción de **Zonas y GPS en Tiempo Real**: detección silenciosa automática si el permiso GPS ya está otorgado (`navigator.permissions`), eliminación del bloque simulador de pruebas en `ZoneSelector.jsx`, manejo claro de ubicaciones fuera de radio, guardado de `ultima_lat` / `ultima_lng` en `profiles`, cálculo dinámico de distancias reales en todos los comercios (`enrichBusinessesWithRealDistance`) y suscripción WebSocket en vivo a `public.localidades` (`005_enable_realtime_localidades.sql`).
  - Producción de **Home, Guardia de Sesión Estricta y Seguimiento Real**: bloqueo absoluto de acceso a Home y vistas internas sin sesión activa (`showAuth || !isAuthenticated`, con soporte de Deep Links diferidos tras el login), lectura real de `public.categorias` con ID `'nocturno'` unificado, función RPC `increment_business_metric` para trackear `vistas_perfil`, `clics_ruta_mapa` y `clics_whatsapp`, y suscripción WebSocket Realtime a `comercios`, `promociones`, `eventos_municipales` y `categorias` (`006_home_realtime_y_metricas_rpc.sql`).
  - Producción de **Ficha del Comercio (`BusinessDetail.jsx`)**: reseñas exclusivas por local con estado vacío limpio, renderizado de **todas** las promociones QR activas del local, persistencia de likes (`👍`) vía RPC `toggle_review_like` y Realtime para `public.resenas` (`007_ficha_resenas_likes_y_realtime.sql`).
  - Producción de **Mapa Real Sin Tarjeta (`MapView.jsx` + `src/index.css`)**: instalación de `leaflet` con capa base CartoDB Dark Matter estilizada a *Dark Luxury & Gold* + toggle Satélite real (Esri World Imagery), pines dorados 3D por categoría con escape anti-XSS (`escapeHtml`), baliza GPS azul real, círculo de radar dinámico (`500m`/`1km`/`2km`/`5km`), rutas peatonales reales por calles vía OSRM (con línea dorada directa de respaldo), botón de recentrado GPS en vivo, tracking de métricas `clics_ruta_mapa` y botón gratuito externo hacia Google Maps.
  - Producción de **Cupones QR Blindados y Sincronización Total de Métricas (`008_cupones_qr_seguridad_y_realtime.sql`, `couponQrPayload.js`, `ActiveCouponModal.jsx`, `CouponsView.jsx`, `metricsHelpers.js`, `MerchantMetricsView.jsx`, `AdminMetricsView.jsx`)**:
    - RPC `redeem_coupon_qr` blindado en servidor (solo dueño del comercio o Admin pueden validar), separando `turista_id` real del QR vs `validado_por_id` del mostrador, más trigger automático `guardados_count` en `comercios` y Realtime en `cupones_canjes`.
    - Eliminado el botón demo de auto-canje en `ActiveCouponModal`, agregado QR personalizado con identidad del turista y confirmación automática en vivo por WebSocket al validar en mostrador.
    - Separación real de `misCanjesCount` (turista) vs `vecesUsadoGlobal` (comercio/admin), historial ordenado cronológicamente y métricas 100% reales por período (`Hoy / Semana / Mes / Total`), gráfico semanal `Lun–Dom`, franjas horarias pico y KPI `Locales Guardados`.
  - Eliminada definitivamente la barra superior `Demo Flujo` de escritorio en `src/App.jsx`, cerrando el último atajo de demostración y dejando la navegación 100% gobernada por la sesión y el rol real en Supabase.
  - Limpieza del encabezado de `AdminDashboard.jsx`: eliminados los botones de prueba `Turista` / `Comercio` y agregado el botón real **Cerrar sesión** conectado a `handleLogout`.
  - Producción completa del **Panel de Administrador (Bloques A, B y C)**:
    - **Bloque A (Base, Pendientes y Locales):** error real en Storage sin guardar `blob:` rotos, persistencia de `motivo_rechazo` en Supabase, normalización de acentos al crear zonas sugeridas, categorías reales en moderación y locales, enlace directo *"Ver Maps"* por coordenadas, filtro por localidad, contador real de cupones activos y borrado definitivo de comercio con doble confirmación.
    - **Bloque B (Zonas y QR Cartelería):** buscador gratuito de ciudades argentinas con OpenStreetMap Nominatim para autocompletar GPS, edición inline de Latitud/Longitud, eliminación protegida de zonas vacías y descarga real del QR Maestro en PNG HD (`1024×1220`) para imprenta (eliminados botones demo).
    - **Bloque C (Eventos Municipales):** creación y edición completa de eventos en Supabase (`updateEventInDb`), confirmación segura antes de eliminar, filtro por localidad, estado vacío limpio, coordenadas reales de la localidad elegida y vista previa de portada `.webp` HD.
  - Producción completa del **Panel de Comercio y Solicitud B2B (Bloques 1 a 5)**:
    - **Bloque 1 (Alta B2B Real):** localidades y categorías reales desde Supabase, buscador gratuito OpenStreetMap Nominatim para nuevas ciudades, eliminación de botones demo y guardado confirmado en Supabase.
    - **Bloque 2 (Mapa Interactivo Real):** nuevo `LeafletLocationPicker.jsx` (Dark Gold + Satélite) con pin dorado arrastrable, botón GPS real del dispositivo, geocodificador gratuito de dirección y lectura real de coordenadas en links de Maps.
    - **Bloque 3 (Perfil y Blindaje de Propiedad):** tarjetas de estado real en `ProfileView` (Comercio Activo / Solicitud Pendiente / Solicitud Rechazada con motivo), eliminación del fallback `|| businesses[0]` y selector de sucursales si un comerciante posee varios locales.
    - **Bloque 4 (Escáner QR Real):** integración de cámara trasera real con `html5-qrcode`, lectura del QR personalizado (`parseCouponQrPayload`) con nombre real del turista, validación contra RPC `redeem_coupon_qr` con errores reales e historial ordenado cronológicamente.
    - **Bloque 5 (Gestor Mi Local):** corrección del bug multitenant (`localidadId` y rubro real al crear promos), códigos QR alfanuméricos de 6 caracteres, CRUD completo de promociones (crear/editar/pausar/eliminar con confirmación), edición de descripción y gestor real de galería `.webp` HD con selección de portada.
  - **Rebranding integral a `LATITUD` + PWA profesional:** iconos PNG en tamaños exactos (`public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon-32.png`), `public/favicon.svg` dorado, `public/manifest.json` (`LATITUD`), `public/sw.js` (`latitud-pwa-cache-v3` con Network-First para el manifest) y rebranding completo en todas las vistas y QR (`LATITUD|`).
  - **Edición de Nombre y Apellido en Perfil (`ProfileView.jsx`):** formulario inline para editar nombre/apellido en `public.profiles` (`updateOwnProfileFields`) sin afectar la autenticación ni relaciones por UUID.
  - **Migración a Mapa Vectorial `MapLibre GL JS` + `OpenFreeMap` Dark Luxury & Gold (`src/utils/latitudMapStyle.js`, `MapView.jsx`, `LeafletLocationPicker.jsx`, `src/index.css`):** reemplazo de tiles raster/CartoDB (que exigían API key) por vectores WebGL 100% gratuitos sin API key ni tarjeta, estilizados exactamente a la paleta **LATITUD** (`#0B0B0E` obsidiana, `#0B1628` lagos/ríos nocturnos, `#6E5A2B`/`#C9A243` avenidas doradas, `#F5D77F` etiquetas champagne, cero POIs comerciales), más modo Satélite real (Esri), controles táctiles `+`/`−`, radar geodésico y rutas peatonales OSRM.
  - **Estandarización de Dirección en vivo, Horarios y WhatsApp comercial (`contactFormatters.js`, `ScheduleBuilderInput.jsx`, `WhatsappInput.jsx`, `BusinessRegisterView.jsx`, `MerchantBusinessManager.jsx`, `BusinessDetail.jsx`, `Home.jsx`, `MapView.jsx`):**
    - Buscador en tiempo real de direcciones vía OpenStreetMap Nominatim + botón GPS con reverse geocoding en el Paso 1 del Alta B2B, dejando el mapa del Paso 2 ya pre-ubicado (con pin dorado arrastrable para máxima precisión).
    - Selector de horarios estandarizado de 2 franjas configurables (días, `Abierto`/`Cerrado`, cajas fijas `Desde`/`Hasta` y soporte de horario cortado/doble turno), reflejado en filas limpias dentro de la ficha del local y tarjetas.
    - Campo WhatsApp comercial dividido en 3 cajas fijas (`+54 9` + código de área sin 0 + número sin 15, validación exacta de 10 dígitos) y sanitizador `buildWhatsappDirectUrl` con mensaje precargado `"¡Hola <Local>! Te contacto desde la app LATITUD."`.
  - **Creación y edición de nuevos Rubros Oficiales desde Moderación Admin (`categoryIcons.jsx`, `AdminModerationView.jsx`, `databaseService.js`, `App.jsx`, `Home.jsx`, `BusinessRegisterView.jsx`, `AdminMetricsView.jsx`):**
    - Al moderar un comercio que sugirió un rubro nuevo (ej. `"Informática"` o `"Indumentaria Deportiva"`), el Admin puede elegir **"Crear rubro oficial"**, editar libremente el nombre (ej. `"Indumentaria"`), definir un subtítulo opcional y elegir un ícono del catálogo (preseleccionado automáticamente según el nombre).
    - Al aprobar, el rubro se guarda en `public.categorias` en Supabase (con Realtime activo) y aparece de inmediato en el Inicio, filtros del Mapa, Registro B2B y Panel de Administración para todos los futuros comercios.
  - **Revisión Integral Pre-Entrega — Bloque 1 (Base, Seguridad, Storage, PWA y Limpieza):**
    - Verificados `.gitignore`, `supabaseClient.js` (guardia anti-`service_role`), `manifest.json`, `sw.js`, `index.html`, Realtime y ausencia de fugas de mocks en producción.
    - Endurecidos `storageService.js` (sufijo aleatorio anti-colisión en subidas paralelas desde cámara iOS/Android + `URL.revokeObjectURL` tras subir) e `imageOptimizer.js` (fallback automático a `image/jpeg` si Safari retorna `image/png` para cumplir con la política MIME del bucket).
    - Limpiados archivos legacy sin uso (`googleMapsService.js`, `googleMapsStyle.js`, `carlos-paz-dark-map.jpg`, `icons.svg`, assets de plantilla Vite) y desinstalado `leaflet` sin uso (`0` vulnerabilidades).
  - **Revisión Integral Pre-Entrega — Bloque 2 (Onboarding, Auth, Términos, GPS y Zonas):**
    - Corregido Deep Link `?zona=...` de cartelería QR (antes se buscaba contra el mock inicial antes de recibir las localidades reales desde Supabase) y preservación de Deep Links (`?zona=` y `?comercio=`) mediante `sessionStorage` a través de Google OAuth.
    - Corregido bug en `ZoneSelector.jsx` donde actualizaciones Realtime de localidades reabrían el modal de GPS aunque el usuario ya hubiera decidido.
    - Unificada lógica de `handleLoginSuccess` (evita abrir innecesariamente el selector de zona a usuarios que ya tienen zona guardada o vienen de un Deep Link, y sincroniza `firstName`/`lastName`), pulido texto CTA de `OnboardingLanding.jsx` y limpieza de `isPasswordRecovery` en `handleLogout`.
  - **Revisión Integral Pre-Entrega — Bloque 3 (Inicio, Buscador, Eventos, Ficha del Comercio y Mapa):**
    - Agregada la sección **"Sobre el local"** (`descripcion`) + subtítulo (`eslogan`) en `BusinessDetail.jsx` (antes no se mostraba la descripción cargada por el comercio), eliminadas fotos de respaldo genéricas de restaurantes y asegurado reseteo de modales al cambiar de ficha.
    - Mejorado el buscador en `Home.jsx` con normalización de acentos (`NFD`) y búsqueda por nombre oficial del rubro + descripción del comercio, más fallback seguro si un local no tiene fotos.
    - Corregidos `EventsFeed.jsx` (eliminada duplicación del evento Hero en la lista cuando hay 1 solo evento, badge `DESTACADO` condicional real y texto genérico multitenant) y `EventDetailModal.jsx` (cierre al tocar el fondo oscuro y ruta Google Maps con fallback real por dirección/lugar).
  - **Revisión Integral Pre-Entrega — Bloque 4 (Cupones QR, Guardados y Perfil / Seguridad):**
    - `SecurityModal.jsx` + `App.jsx`: eliminados el teléfono demo hardcodeado, el `alert()` de navegador y el falso éxito optimista; ahora espera confirmación real de Supabase (teléfono y contraseña) mostrando errores claros inline.
    - `ActiveCouponModal.jsx` + `App.jsx`: detecta correctamente cuando el comercio padre fue pausado (`isPaused`), permite cerrar tocando el fondo oscuro y protege imágenes faltantes.
    - `SavedBusinessesView.jsx` + `App.jsx`: usa distancias GPS reales (`businessesWithRealDistance`), excluye locales/eventos pausados manteniendo `savedCount` sincronizado, trackea `vistas_perfil` / `clics_ruta_mapa` al navegar desde guardados, reemplaza el falso estado `"Abierto"` por horarios reales e ícono genérico `Store`.
    - `ProfileView.jsx`: reemplazado el toggle sin efecto de notificaciones por etiqueta transparente `"Próximamente"` (planificadas para Fase 2).
  - **Revisión Integral Pre-Entrega — Bloque 5 (Flujo Comerciante: Alta B2B, Escáner QR, Mi Local y Métricas):**
    - Corregido bug real en `MerchantBusinessManager.jsx` donde actualizaciones Realtime (ej. nueva vista de un turista en el local) re-disparaban el `useEffect` y borraban fotos recién subidas o textos sin guardar del comerciante; ahora el formulario solo se resetea al cambiar de sucursal (`business?.id`).
    - Eliminado fallback de foto de comida de Unsplash al crear promociones en comercios sin foto, agregado aviso orientativo en `MerchantQrScanner.jsx` si el local aún no creó promociones y normalizado ID de cámara (`latitud-qr-reader-*`) y fallbacks de avatar en `MerchantDashboard.jsx`.
  - **Revisión Integral Pre-Entrega — Bloque 6 (Panel de Administración General — Backoffice completo):**
    - `AdminBusinessesView.jsx`: estandarizados los campos de **Horarios** (`ScheduleBuilderInput`) y **WhatsApp** (`WhatsappInput` con validación real) + agregado campo editable de **Descripción**, unificando el 100% de los formularios de comercios de la app.
    - `AdminEventsView.jsx`: corregido bug donde editar un evento pausado lo reactivaba involuntariamente (`activo` ahora se preserva al editar) y normalizado el badge `★ Destacados`.
    - `AdminMetricsView.jsx` y `AdminLocalitiesView.jsx`: corregido color del badge `PAUSADO` en la vista Drill-Down, fallbacks seguros de imágenes (`/logo.webp`) y cierre del modal QR tocando el fondo oscuro.
  - **Revisión Integral Pre-Entrega — Bloque 7 (Cierre y Verificación Final Primera Entrega):**
    - Ejecutados `npm run lint` (`oxlint`: **0 errores** en 55 archivos), barrido de seguridad/secretos/branding (**0 claves expuestas**, **0 menciones a la marca vieja**, **0 `alert()`/`confirm()`**, **0 textos `"Premium"`** en UI, `.env.local` fuera de Git) y `npm run build` final con emisión verificada del Web Worker de MapLibre GL. **App lista para Primera Entrega en producción.**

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
