const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const QR_PREFIX = 'LATITUD';
const ACCEPTED_PREFIXES = ['LATITUD', 'ILVCP'];

/**
 * Construye el contenido oficial del código QR que muestra el turista en mostrador.
 * Incluye el código de la promoción + la identidad del turista (UUID y nombre)
 * para que el canje impacte automáticamente en:
 *  - El Historial personal del turista
 *  - Las Métricas y bitácora del comercio
 *  - La Auditoría global del Administrador
 */
export function buildTouristCouponQrPayload({
  codigo = '',
  touristId = null,
  touristName = ''
}) {
  const cleanCode = String(codigo || '')
    .trim()
    .replace(/^#/, '')
    .toUpperCase();

  if (!cleanCode) return '';

  const cleanId =
    touristId && UUID_REGEX.test(String(touristId).trim())
      ? String(touristId).trim()
      : null;

  if (!cleanId) {
    return cleanCode;
  }

  const safeName = String(touristName || 'Turista')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);

  return `${QR_PREFIX}|${cleanCode}|${cleanId}|${safeName || 'Turista'}`;
}

/**
 * Interpreta tanto un QR escaneado (formato LATITUD|CODIGO|UUID|NOMBRE o legacy ILVCP|...)
 * como un código alfanumérico ingresado manualmente en mostrador (ej: #LAGO-20).
 */
export function parseCouponQrPayload(rawValue = '') {
  const raw = String(rawValue || '').trim();
  if (!raw) {
    return {
      code: '',
      touristId: null,
      touristName: null,
      isQrPayload: false
    };
  }

  const upperRaw = raw.toUpperCase();
  if (ACCEPTED_PREFIXES.some((prefix) => upperRaw.startsWith(`${prefix}|`))) {
    const parts = raw.split('|');
    const code = String(parts[1] || '')
      .trim()
      .replace(/^#/, '')
      .toUpperCase();
    const candidateUuid = String(parts[2] || '').trim();
    const touristId = UUID_REGEX.test(candidateUuid) ? candidateUuid : null;
    const touristName = String(parts[3] || '').trim() || null;

    return {
      code,
      touristId,
      touristName,
      isQrPayload: true
    };
  }

  return {
    code: raw.replace(/^#/, '').toUpperCase(),
    touristId: null,
    touristName: null,
    isQrPayload: false
  };
}
