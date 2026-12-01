/**
 * Calcula la distancia geodésica en kilómetros entre dos coordenadas (lat, lng)
 * utilizando la fórmula de Haversine.
 */
export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number' ||
    Number.isNaN(lat1) ||
    Number.isNaN(lng1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lng2)
  ) {
    return 0;
  }

  const R = 6371; // Radio medio de la Tierra en km
  const toRad = (deg) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const rawKm = R * c;

  // Mayor precisión para distancias menores a 1 km (ej. 0.25 km = 250 m)
  if (rawKm < 1) {
    return Math.round(rawKm * 100) / 100;
  }
  return Math.round(rawKm * 10) / 10;
}

/**
 * Formatea la distancia real en texto amigable para el turista
 * (ej. "350 m • 4 min caminando" o "2.4 km • 6 min en auto")
 */
export function formatDistanceLabel(distanceKm) {
  if (typeof distanceKm !== 'number' || Number.isNaN(distanceKm)) {
    return 'En la zona';
  }

  if (distanceKm < 1) {
    const meters = Math.max(50, Math.round((distanceKm * 1000) / 10) * 10);
    const walkMins = Math.max(1, Math.round(meters / 80));
    return `${meters} m • ${walkMins} min caminando`;
  }

  if (distanceKm < 3) {
    const walkMins = Math.max(12, Math.round((distanceKm * 1000) / 80));
    return `${distanceKm.toFixed(1)} km • ${walkMins} min caminando`;
  }

  const driveMins = Math.max(5, Math.round((distanceKm / 40) * 60));
  if (driveMins < 60) {
    return `${distanceKm.toFixed(1)} km • ${driveMins} min en auto`;
  }

  return `${Math.round(distanceKm)} km de tu ubicación`;
}

/**
 * Identifica automáticamente la localidad a partir de las coordenadas GPS (lat, lng)
 * comparando contra el centro y radio_km de cada localidad activa.
 */
export function detectLocalityByCoords(userLat, userLng, localities = []) {
  const active = localities.filter((loc) => loc.activa !== false);
  if (active.length === 0) return { detectedZone: null, zonesWithDistance: [] };

  const zonesWithDistance = active
    .map((loc) => {
      const distKm = calculateDistanceKm(
        userLat,
        userLng,
        Number(loc.latCentro),
        Number(loc.lngCentro)
      );
      const insideRadius = distKm <= (Number(loc.radioKm) || 15);
      return {
        ...loc,
        distanciaCalculadaKm: distKm,
        insideRadius
      };
    })
    .sort((a, b) => a.distanciaCalculadaKm - b.distanciaCalculadaKm);

  const detectedZone =
    zonesWithDistance.find((z) => z.insideRadius) || zonesWithDistance[0];

  return {
    detectedZone,
    zonesWithDistance
  };
}

/**
 * Recalcula dinámicamente la distancia real (km y texto) de cada comercio
 * respecto a las coordenadas GPS vivas del turista.
 */
export function enrichBusinessesWithRealDistance(businesses = [], userCoords = null) {
  if (!userCoords || typeof userCoords.lat !== 'number' || typeof userCoords.lng !== 'number') {
    return businesses;
  }

  return businesses.map((biz) => {
    const bizLat = Number(biz.coordenadas?.lat);
    const bizLng = Number(biz.coordenadas?.lng);
    if (Number.isNaN(bizLat) || Number.isNaN(bizLng)) return biz;

    const realDistKm = calculateDistanceKm(userCoords.lat, userCoords.lng, bizLat, bizLng);
    return {
      ...biz,
      distanciaKm: realDistKm,
      distancia: formatDistanceLabel(realDistKm)
    };
  });
}
