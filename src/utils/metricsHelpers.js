/**
 * Utilidades de analítica real para Métricas de Comercio y Administrador.
 * Trabajan sobre las fechas ISO reales (`fecha_canje`) registradas en `public.cupones_canjes`.
 */

export function isTimestampInPeriod(isoString, period = 'all') {
  if (period === 'all') return true;
  if (!isoString) return false;

  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return false;

  const now = new Date();

  if (period === 'today') {
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    );
  }

  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 0) return true;

  if (period === 'week') {
    return diffMs <= 7 * 24 * 60 * 60 * 1000;
  }

  if (period === 'month') {
    return diffMs <= 30 * 24 * 60 * 60 * 1000;
  }

  return true;
}

export function filterRedemptionsByPeriod(redemptions = [], period = 'all') {
  return redemptions
    .filter((item) => isTimestampInPeriod(item.fechaCanjeIso, period))
    .sort((a, b) => {
      const timeA = a.fechaCanjeIso ? new Date(a.fechaCanjeIso).getTime() : 0;
      const timeB = b.fechaCanjeIso ? new Date(b.fechaCanjeIso).getTime() : 0;
      return timeB - timeA;
    });
}

export function getTodayWeekdayIndex() {
  const jsDay = new Date().getDay(); // 0 = Dom, 1 = Lun ... 6 = Sáb
  return jsDay === 0 ? 6 : jsDay - 1;
}

/**
 * Calcula la distribución real de canjes de Lunes (0) a Domingo (6).
 */
export function computeWeeklyDayBreakdown(redemptions = []) {
  const days = [
    { day: 'Lun', count: 0, label: 'Lunes' },
    { day: 'Mar', count: 0, label: 'Martes' },
    { day: 'Mié', count: 0, label: 'Miércoles' },
    { day: 'Jue', count: 0, label: 'Jueves' },
    { day: 'Vie', count: 0, label: 'Viernes' },
    { day: 'Sáb', count: 0, label: 'Sábado' },
    { day: 'Dom', count: 0, label: 'Domingo' }
  ];

  redemptions.forEach((item) => {
    if (!item.fechaCanjeIso) return;
    const d = new Date(item.fechaCanjeIso);
    if (Number.isNaN(d.getTime())) return;
    const jsDay = d.getDay();
    const idx = jsDay === 0 ? 6 : jsDay - 1;
    days[idx].count += 1;
  });

  let peakDayIndex = getTodayWeekdayIndex();
  let maxCount = 0;
  days.forEach((item, idx) => {
    if (item.count > maxCount) {
      maxCount = item.count;
      peakDayIndex = idx;
    }
  });

  return { days, peakDayIndex, maxCount };
}

/**
 * Agrupa los canjes reales en franjas horarias reales para detectar demanda pico.
 */
export function computePeakTimeSlots(redemptions = []) {
  const buckets = [
    { id: 'morning', label: 'Mañana', range: '08:00 – 12:00 hs', count: 0 },
    { id: 'lunch', label: 'Mediodía', range: '12:00 – 15:30 hs', count: 0 },
    { id: 'afternoon', label: 'Tarde / Merienda', range: '15:30 – 20:00 hs', count: 0 },
    { id: 'night', label: 'Noche', range: '20:00 – 00:00 hs', count: 0 },
    { id: 'late', label: 'Trasnoche', range: '00:00 – 08:00 hs', count: 0 }
  ];

  let validTotal = 0;
  redemptions.forEach((item) => {
    if (!item.fechaCanjeIso) return;
    const d = new Date(item.fechaCanjeIso);
    if (Number.isNaN(d.getTime())) return;
    const hourDecimal = d.getHours() + d.getMinutes() / 60;
    validTotal += 1;

    if (hourDecimal >= 8 && hourDecimal < 12) {
      buckets[0].count += 1;
    } else if (hourDecimal >= 12 && hourDecimal < 15.5) {
      buckets[1].count += 1;
    } else if (hourDecimal >= 15.5 && hourDecimal < 20) {
      buckets[2].count += 1;
    } else if (hourDecimal >= 20 && hourDecimal < 24) {
      buckets[3].count += 1;
    } else {
      buckets[4].count += 1;
    }
  });

  if (validTotal === 0) return [];

  return buckets
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 2)
    .map((b) => ({
      ...b,
      pct: Math.round((b.count / validTotal) * 100)
    }));
}
