import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

// Configurar explícitamente la URL del Web Worker de MapLibre GL v6 para que
// Vite (dev y build en Vercel) emita y sirva el archivo correctamente sin 404.
if (typeof maplibregl.setWorkerUrl === 'function' && maplibreWorkerUrl) {
  maplibregl.setWorkerUrl(maplibreWorkerUrl);
}

const OPENFREEMAP_DARK_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

let cachedLatitudDarkGoldStyle = null;

/**
 * Transforma el estilo vectorial gratuito de OpenFreeMap ("dark")
 * en la paleta oficial Dark Luxury & Gold de LATITUD:
 * - Fondo obsidiana (#0B0B0E)
 * - Lago y ríos en azul noche profundo (#0B1526)
 * - Avenidas principales y rutas en oro antiguo/dorado (#8C7233 / #C9A243)
 * - Calles secundarias limpias en grafito (#23242C)
 * - Etiquetas limpias en crema/champagne (#E5C07B / #FAF6EE)
 * - Sin íconos de ruido comercial ni marcas de agua
 */
function themeOpenFreeMapToLatitudGold(baseStyle) {
  const cloned = JSON.parse(JSON.stringify(baseStyle));

  cloned.name = 'LATITUD Dark Luxury & Gold';
  cloned.layers = (cloned.layers || []).map((layer) => {
    const id = layer.id || '';
    const next = {
      ...layer,
      paint: { ...(layer.paint || {}) },
      layout: { ...(layer.layout || {}) }
    };

    if (id === 'background') {
      next.paint['background-color'] = '#0B0B0E';
    } else if (id === 'water') {
      next.paint['fill-color'] = '#0B1628';
    } else if (id === 'waterway') {
      next.paint['line-color'] = '#0F223D';
    } else if (id === 'water_name') {
      next.paint['text-color'] = '#6B8AB2';
      next.paint['text-halo-color'] = '#0B0B0E';
    } else if (id === 'landuse_residential') {
      next.paint['fill-color'] = '#101016';
    } else if (id === 'landcover_wood' || id === 'landuse_park') {
      next.paint['fill-color'] = '#111412';
    } else if (id === 'building') {
      next.paint['fill-color'] = '#15151C';
      if (next.paint['fill-outline-color']) {
        next.paint['fill-outline-color'] = '#1E1E26';
      }
    } else if (id === 'highway_path') {
      next.paint['line-color'] = '#1F2028';
    } else if (id === 'highway_minor') {
      next.paint['line-color'] = '#252630';
    } else if (id === 'highway_major_casing' || id === 'highway_motorway_casing') {
      next.paint['line-color'] = '#0B0B0E';
    } else if (id === 'highway_major_inner' || id === 'highway_major_subtle') {
      next.paint['line-color'] = '#6E5A2B';
    } else if (id === 'highway_motorway_inner' || id === 'highway_motorway_subtle') {
      next.paint['line-color'] = '#C9A243';
    } else if (id === 'road_oneway' || id === 'road_oneway_opposite') {
      next.layout.visibility = 'none';
    } else if (id === 'highway_name_other') {
      next.paint['text-color'] = '#A1A6B2';
      next.paint['text-halo-color'] = '#0B0B0E';
      next.paint['text-halo-width'] = 1.4;
    } else if (id === 'highway_name_motorway') {
      next.paint['text-color'] = '#F5D77F';
      next.paint['text-halo-color'] = '#0B0B0E';
      next.paint['text-halo-width'] = 1.6;
    } else if (id.startsWith('place_')) {
      next.paint['text-color'] =
        id === 'place_city' || id === 'place_city_large' || id === 'place_town'
          ? '#F5D77F'
          : '#D4C39A';
      next.paint['text-halo-color'] = '#0B0B0E';
      next.paint['text-halo-width'] = 1.6;
    } else if (id.startsWith('boundary_')) {
      next.paint['line-color'] = '#3D3522';
    }

    return next;
  });

  return cloned;
}

/**
 * Fallback minimalista oscuro (Esri Dark Gray Canvas) si OpenFreeMap estuviera momentáneamente inaccesible
 */
export function getFallbackDarkRasterStyle() {
  return {
    version: 8,
    name: 'LATITUD Dark Fallback',
    sources: {
      'esri-dark': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'
        ],
        tileSize: 256,
        attribution: '&copy; Esri'
      }
    },
    layers: [
      {
        id: 'esri-dark-layer',
        type: 'raster',
        source: 'esri-dark'
      }
    ]
  };
}

/**
 * Estilo Satelital Real 100% gratuito (Esri World Imagery)
 */
export function getLatitudSatelliteStyle() {
  return {
    version: 8,
    name: 'LATITUD Satellite',
    sources: {
      'esri-sat': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        ],
        tileSize: 256,
        attribution: '&copy; Esri World Imagery'
      }
    },
    layers: [
      {
        id: 'esri-sat-layer',
        type: 'raster',
        source: 'esri-sat',
        paint: {
          'raster-brightness-max': 0.85,
          'raster-contrast': 0.08
        }
      }
    ]
  };
}

/**
 * Obtiene y cachea el estilo vectorial personalizado Dark Luxury & Gold de LATITUD
 */
export async function getLatitudDarkGoldStyle() {
  if (cachedLatitudDarkGoldStyle) {
    return cachedLatitudDarkGoldStyle;
  }

  try {
    const response = await fetch(OPENFREEMAP_DARK_STYLE_URL);
    if (!response.ok) throw new Error('OpenFreeMap unavailable');
    const baseStyle = await response.json();
    cachedLatitudDarkGoldStyle = themeOpenFreeMapToLatitudGold(baseStyle);
    return cachedLatitudDarkGoldStyle;
  } catch {
    return getFallbackDarkRasterStyle();
  }
}

/**
 * Genera un polígono GeoJSON geodésico para dibujar el círculo real de radar (500m - 5km)
 */
export function buildRadarCircleGeoJson(lat, lng, radiusKm, steps = 64) {
  const coords = [];
  const earthRadiusKm = 6371;
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const angularDist = radiusKm / earthRadiusKm;

  for (let i = 0; i <= steps; i += 1) {
    const bearing = (i * 2 * Math.PI) / steps;
    const pointLat = Math.asin(
      Math.sin(latRad) * Math.cos(angularDist) +
        Math.cos(latRad) * Math.sin(angularDist) * Math.cos(bearing)
    );
    const pointLng =
      lngRad +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDist) * Math.cos(latRad),
        Math.cos(angularDist) - Math.sin(latRad) * Math.sin(pointLat)
      );
    coords.push([(pointLng * 180) / Math.PI, (pointLat * 180) / Math.PI]);
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [coords]
        },
        properties: {}
      }
    ]
  };
}
