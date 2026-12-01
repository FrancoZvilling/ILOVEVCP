-- ============================================================================
-- I LOVE CARLOS PAZ (PWA MULTITENANT)
-- SEED SQL LIMPIO: SOLO LOCALIDAD BASE (CARLOS PAZ) Y 5 CATEGORÍAS OFICIALES
-- ============================================================================

-- 1. LOCALIDAD INICIAL POR DEFECTO (CARLOS PAZ)
INSERT INTO public.localidades (id, nombre, subtitulo, provincia, distancia_km, lat_centro, lng_centro, radio_km, activa)
VALUES
  ('carlos-paz', 'Carlos Paz', 'Punilla', 'Córdoba', 0, -31.4241, -64.4978, 15, true)
ON CONFLICT (id) DO UPDATE
SET
  nombre = EXCLUDED.nombre,
  subtitulo = EXCLUDED.subtitulo,
  provincia = EXCLUDED.provincia,
  lat_centro = EXCLUDED.lat_centro,
  lng_centro = EXCLUDED.lng_centro,
  radio_km = EXCLUDED.radio_km,
  activa = EXCLUDED.activa;

-- 2. CATEGORÍAS OFICIALES (SIN DATOS FICTICIOS)
INSERT INTO public.categorias (id, nombre, icono, beneficio_max, palabras_clave, orden, activa)
VALUES
  ('gastronomia', 'Gastronomía', 'Utensils', 'Restaurantes & Cafés', ARRAY['restaurante', 'parrilla', 'pizza', 'cafe', 'bar'], 1, true),
  ('alojamiento', 'Alojamiento', 'Bed', 'Hoteles & Cabañas', ARRAY['hotel', 'cabanas', 'apart', 'hostel'], 2, true),
  ('experiencias', 'Experiencias', 'Compass', 'Paseos & Aventura', ARRAY['kayak', 'excursiones', 'paseos', 'aventura'], 3, true),
  ('relax', 'Spa & Relax', 'Sparkles', 'Bienestar & Masajes', ARRAY['spa', 'masajes', 'termas', 'bienestar'], 4, true),
  ('nocturno', 'Bares & Ocio', 'Wine', 'Noche & Espectáculos', ARRAY['teatro', 'boliche', 'pub', 'cocktails'], 5, true)
ON CONFLICT (id) DO UPDATE
SET
  nombre = EXCLUDED.nombre,
  icono = EXCLUDED.icono,
  beneficio_max = EXCLUDED.beneficio_max;
