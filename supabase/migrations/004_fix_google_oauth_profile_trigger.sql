-- ============================================================================
-- MIGRACIÓN 004: SOPORTE COMPLETO DE NOMBRE Y APELLIDO PARA GOOGLE OAUTH
-- ============================================================================
-- Actualiza la función handle_new_auth_user() para leer también "full_name" y "name"
-- enviados por Google OAuth y separar automáticamente nombre, apellido e iniciales.
-- ============================================================================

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
    'tourist',
    true
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;
