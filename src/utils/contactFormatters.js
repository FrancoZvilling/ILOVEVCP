/**
 * Utilidades de estandarización para WhatsApp comercial (Argentina +54 9)
 * y Horarios de atención estructurados (compatibles con columna TEXT en Supabase).
 */

export const SCHEDULE_DAY_OPTIONS = [
  'Todos los días',
  'Lun a Vie',
  'Lun a Sáb',
  'Mar a Dom',
  'Mié a Dom',
  'Jue a Dom',
  'Vie a Dom',
  'Sáb y Dom',
  'Sábados',
  'Domingos',
  'Feriados'
];

export const DEFAULT_SCHEDULE_STATE = {
  block1: {
    days: 'Lun a Vie',
    closed: false,
    open1: '09:00',
    close1: '20:00',
    hasSplitShift: false,
    open2: '17:00',
    close2: '21:00'
  },
  hasBlock2: true,
  block2: {
    days: 'Sáb y Dom',
    closed: false,
    open1: '10:00',
    close1: '21:00',
    hasSplitShift: false,
    open2: '18:00',
    close2: '23:00'
  }
};

function sanitizeTime(val, fallback = '09:00') {
  if (!val || typeof val !== 'string') return fallback;
  const match = val.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallback;
  const hh = String(Math.min(23, Math.max(0, Number(match[1])))).padStart(2, '0');
  const mm = String(Math.min(59, Math.max(0, Number(match[2])))).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatScheduleBlock(block) {
  if (!block || !block.days) return '';
  if (block.closed) {
    return `${block.days}: Cerrado`;
  }
  const o1 = sanitizeTime(block.open1, '09:00');
  const c1 = sanitizeTime(block.close1, '20:00');
  if (block.hasSplitShift) {
    const o2 = sanitizeTime(block.open2, '17:00');
    const c2 = sanitizeTime(block.close2, '21:00');
    return `${block.days}: ${o1} a ${c1} y ${o2} a ${c2} hs`;
  }
  return `${block.days}: ${o1} a ${c1} hs`;
}

export function formatScheduleStateToString(state) {
  if (!state?.block1) return 'Consultar horarios';
  const parts = [];
  const p1 = formatScheduleBlock(state.block1);
  if (p1) parts.push(p1);

  if (state.hasBlock2 && state.block2 && state.block1.days !== 'Todos los días') {
    const p2 = formatScheduleBlock(state.block2);
    if (p2) parts.push(p2);
  }
  return parts.join(' · ') || 'Consultar horarios';
}

function parseSingleBlockString(rawSegment, fallbackBlock) {
  const seg = (rawSegment || '').trim();
  if (!seg) return null;

  const colonIdx = seg.indexOf(':');
  if (colonIdx === -1) return null;

  const daysRaw = seg.slice(0, colonIdx).trim();
  const rest = seg.slice(colonIdx + 1).trim();

  if (!SCHEDULE_DAY_OPTIONS.includes(daysRaw)) {
    return null;
  }

  if (/^cerrado$/i.test(rest)) {
    return {
      ...fallbackBlock,
      days: daysRaw,
      closed: true,
      hasSplitShift: false
    };
  }

  const splitMatch = rest.match(
    /^(\d{1,2}:\d{2})\s*a\s*(\d{1,2}:\d{2})\s*y\s*(\d{1,2}:\d{2})\s*a\s*(\d{1,2}:\d{2})(?:\s*hs)?$/i
  );
  if (splitMatch) {
    return {
      days: daysRaw,
      closed: false,
      open1: sanitizeTime(splitMatch[1], fallbackBlock.open1),
      close1: sanitizeTime(splitMatch[2], fallbackBlock.close1),
      hasSplitShift: true,
      open2: sanitizeTime(splitMatch[3], fallbackBlock.open2),
      close2: sanitizeTime(splitMatch[4], fallbackBlock.close2)
    };
  }

  const singleMatch = rest.match(
    /^(\d{1,2}:\d{2})\s*a\s*(\d{1,2}:\d{2})(?:\s*hs)?$/i
  );
  if (singleMatch) {
    return {
      ...fallbackBlock,
      days: daysRaw,
      closed: false,
      open1: sanitizeTime(singleMatch[1], fallbackBlock.open1),
      close1: sanitizeTime(singleMatch[2], fallbackBlock.close1),
      hasSplitShift: false
    };
  }

  return null;
}

/**
 * Intenta parsear un string de horario guardado al estado estructurado.
 * Devuelve { parsed: boolean, state } para editar sin perder formatos heredados.
 */
export function parseScheduleString(raw) {
  const text = (raw || '').trim();
  if (!text || text.toLowerCase() === 'consultar horarios') {
    return { parsed: true, state: structuredCloneSafe(DEFAULT_SCHEDULE_STATE) };
  }

  const segments = text
    .split(/\s*[·|]\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length === 0 || segments.length > 2) {
    return { parsed: false, state: structuredCloneSafe(DEFAULT_SCHEDULE_STATE) };
  }

  const b1 = parseSingleBlockString(segments[0], DEFAULT_SCHEDULE_STATE.block1);
  if (!b1) {
    return { parsed: false, state: structuredCloneSafe(DEFAULT_SCHEDULE_STATE) };
  }

  if (segments.length === 1) {
    return {
      parsed: true,
      state: {
        block1: b1,
        hasBlock2: false,
        block2: { ...DEFAULT_SCHEDULE_STATE.block2 }
      }
    };
  }

  const b2 = parseSingleBlockString(segments[1], DEFAULT_SCHEDULE_STATE.block2);
  if (!b2) {
    return { parsed: false, state: structuredCloneSafe(DEFAULT_SCHEDULE_STATE) };
  }

  return {
    parsed: true,
    state: {
      block1: b1,
      hasBlock2: true,
      block2: b2
    }
  };
}

/**
 * Divide un texto de horarios en bloques limpios para mostrar en la tarjeta / ficha del local.
 * Cada bloque devuelve { days, hours, isClosed, raw }.
 */
export function splitScheduleForDisplay(raw) {
  const text = (raw || '').trim();
  if (!text) {
    return [{ days: null, hours: 'Consultar horarios', isClosed: false, raw: 'Consultar horarios' }];
  }

  return text
    .split(/\s*[·|]\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const idx = part.indexOf(':');
      if (idx > 0 && idx < 22) {
        const days = part.slice(0, idx).trim();
        const hours = part.slice(idx + 1).trim();
        return {
          days,
          hours,
          isClosed: /^cerrado$/i.test(hours),
          raw: part
        };
      }
      return {
        days: null,
        hours: part,
        isClosed: /^cerrado$/i.test(part),
        raw: part
      };
    });
}

function structuredCloneSafe(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// =========================================================================
// WHATSAPP ARGENTINA (+54 9 + CÓDIGO DE ÁREA + NÚMERO)
// =========================================================================

/**
 * Extrae código de área (sin 0) y número local (sin 15) de un teléfono argentino.
 */
export function parseArgentinaWhatsapp(raw = '') {
  const cleanText = String(raw || '').trim();
  if (!cleanText) return { areaCode: '', localNumber: '' };

  // Si ya viene formateado con espacios tipo "+54 9 3541 612345"
  const formattedMatch = cleanText.match(
    /^\+?54\s*9?\s*(\d{2,4})\s+(\d{6,8})$/
  );
  if (formattedMatch) {
    return {
      areaCode: formattedMatch[1].replace(/^0+/, ''),
      localNumber: formattedMatch[2]
    };
  }

  let digits = cleanText.replace(/\D/g, '');
  if (!digits) return { areaCode: '', localNumber: '' };

  // Quitar prefijo país 54 y el 9 móvil si existe
  if (digits.startsWith('549')) {
    digits = digits.slice(3);
  } else if (digits.startsWith('54')) {
    digits = digits.slice(2);
  }

  // Quitar 0 inicial del código de área
  if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  // Caso AMBA (11) -> 2 dígitos de área + 8 de número
  if (digits.startsWith('11') && digits.length >= 10) {
    const rest = digits.slice(2);
    const local = rest.startsWith('15') && rest.length === 10 ? rest.slice(2) : rest.slice(0, 8);
    return { areaCode: '11', localNumber: local };
  }

  // Códigos de 3 dígitos comunes en Argentina (351 Córdoba, 341 Rosario, 261 Mendoza, 221 La Plata, 223 Mar del Plata, 381 Tucumán, 387 Salta, 299 Neuquén)
  const threeDigitAreas = ['221', '223', '261', '264', '291', '299', '341', '342', '343', '351', '358', '362', '370', '376', '379', '381', '385', '387', '388'];
  const prefix3 = digits.slice(0, 3);
  if (threeDigitAreas.includes(prefix3) && digits.length >= 9) {
    const rest = digits.slice(3);
    const local = rest.startsWith('15') && rest.length === 9 ? rest.slice(2) : rest.slice(0, 7);
    return { areaCode: prefix3, localNumber: local };
  }

  // Códigos de 4 dígitos (ej: 3541 Carlos Paz, 3546 VGB, 3548 La Falda, 3544 Mina Clavero)
  if (digits.length >= 10) {
    const area4 = digits.slice(0, 4);
    const rest = digits.slice(4);
    const local = rest.startsWith('15') && rest.length === 8 ? rest.slice(2) : rest.slice(0, 6);
    return { areaCode: area4, localNumber: local };
  }

  // Fallback parcial mientras el usuario edita
  if (digits.length <= 4) {
    return { areaCode: digits, localNumber: '' };
  }
  return {
    areaCode: digits.slice(0, 4),
    localNumber: digits.slice(4, 12)
  };
}

/**
 * Normaliza los inputs (solo dígitos, sin 0 inicial en área)
 */
export function sanitizeAreaCode(val = '') {
  return String(val).replace(/\D/g, '').replace(/^0+/, '').slice(0, 4);
}

export function sanitizeLocalNumber(val = '') {
  return String(val).replace(/\D/g, '').slice(0, 8);
}

/**
 * Valida un número de WhatsApp argentino (código de área + número = 10 dígitos exactos, sin 0 ni 15).
 */
export function validateArgentinaWhatsapp(areaCode = '', localNumber = '') {
  const area = sanitizeAreaCode(areaCode);
  const local = sanitizeLocalNumber(localNumber);
  const totalDigits = area.length + local.length;

  if (!area && !local) {
    return { valid: false, reason: 'Ingresá código de área y número de WhatsApp.' };
  }
  if (area.length < 2 || area.length > 4) {
    return { valid: false, reason: 'El código de área debe tener entre 2 y 4 dígitos (sin el 0).' };
  }
  if (local.startsWith('15') && local.length >= 8) {
    return { valid: false, reason: 'Escribí el número sin el 15 adelante.' };
  }
  if (totalDigits !== 10) {
    return {
      valid: false,
      reason: `Entre característica y número deben sumar 10 dígitos (llevás ${totalDigits}). Ej: 3541 + 612345.`
    };
  }
  return { valid: true, reason: '' };
}

/**
 * Formatea en el estándar visible y persistible de LATITUD: "+54 9 3541 612345"
 */
export function formatArgentinaWhatsapp(areaCode = '', localNumber = '') {
  const area = sanitizeAreaCode(areaCode);
  const local = sanitizeLocalNumber(localNumber);
  if (!area && !local) return '';
  if (!local) return `+54 9 ${area}`;
  return `+54 9 ${area} ${local}`;
}

/**
 * Construye siempre un enlace https://wa.me/549XXXXXXXXXX válido e irrompible
 * con mensaje inicial precargado de LATITUD.
 */
export function buildWhatsappDirectUrl(rawPhone = '', businessName = '') {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return null;

  // Normalizar si vino con 0 adelante o sin 549
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('549')) {
    // Ya está en formato internacional móvil Argentina
  } else if (digits.startsWith('540')) {
    digits = `549${digits.slice(3)}`;
  } else if (digits.startsWith('54') && digits.length === 12) {
    digits = `549${digits.slice(2)}`;
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = `549${digits.slice(1)}`;
  } else if (digits.length === 10) {
    digits = `549${digits}`;
  }

  // Limpiar un posible "15" colado en registros viejos (ej: 549354115612345 -> 15 dígitos)
  if (digits.startsWith('549') && digits.length === 15) {
    const withoutPrefix = digits.slice(3); // 12 dígitos
    if (withoutPrefix.startsWith('1115')) {
      digits = `54911${withoutPrefix.slice(4)}`;
    } else if (withoutPrefix.slice(3, 5) === '15') {
      digits = `549${withoutPrefix.slice(0, 3)}${withoutPrefix.slice(5)}`;
    } else if (withoutPrefix.slice(4, 6) === '15') {
      digits = `549${withoutPrefix.slice(0, 4)}${withoutPrefix.slice(6)}`;
    }
  }

  const safeBiz = String(businessName || '').trim();
  const message = safeBiz
    ? `¡Hola ${safeBiz}! Te contacto desde la app LATITUD.`
    : '¡Hola! Te contacto desde la app LATITUD.';

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
