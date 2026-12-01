/**
 * Calcula la distancia geodésica en kilómetros entre dos coordenadas (lat, lng)
 * utilizando la fórmula de Haversine.
 */
export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number'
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
  return Math.round(R * c * 10) / 10;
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
