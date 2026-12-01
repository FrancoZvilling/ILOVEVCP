-- ============================================================================
-- SCRIPT DE LIMPIEZA DE DATOS DE PRUEBA EN SUPABASE
-- ============================================================================
-- Ejecutá estas 7 líneas en el SQL Editor de Supabase para vaciar todos los
-- comercios, cupones, canjes, eventos y reseñas de prueba, dejando únicamente
-- la localidad "Carlos Paz" y las 5 categorías base.
-- ============================================================================

DELETE FROM public.cupones_canjes;
DELETE FROM public.resenas;
DELETE FROM public.promociones;
DELETE FROM public.comercios;
DELETE FROM public.eventos_municipales;
DELETE FROM public.guardados_usuario;
DELETE FROM public.localidades WHERE id <> 'carlos-paz';

-- Actualizamos las 5 categorías sin textos ni números ficticios
UPDATE public.categorias SET beneficio_max = 'Restaurantes & Cafés' WHERE id = 'gastronomia';
UPDATE public.categorias SET beneficio_max = 'Hoteles & Cabañas' WHERE id = 'alojamiento';
UPDATE public.categorias SET beneficio_max = 'Paseos & Aventura' WHERE id = 'experiencias';
UPDATE public.categorias SET beneficio_max = 'Bienestar & Masajes' WHERE id = 'relax';
UPDATE public.categorias SET beneficio_max = 'Noche & Espectáculos', nombre = 'Bares & Ocio' WHERE id IN ('nocturna', 'nocturno');
