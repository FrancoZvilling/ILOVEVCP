import { googleMapsDarkGoldTheme } from '../utils/googleMapsStyle';

const rawMapsKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

export const isGoogleMapsConfigured =
  Boolean(rawMapsKey) &&
  rawMapsKey.length > 15 &&
  !rawMapsKey.includes('TU_GOOGLE_MAPS');

let mapsLoadPromise = null;
let hasMapsAuthFailed = false;

/**
 * Carga de forma asíncrona y segura el SDK de Google Maps JavaScript API + Places.
 * Si no hay API Key en .env.local o falla la cuota de Google Cloud (gm_authFailure),
 * resuelve null para mantener activo el motor de mapa interactivo Dark Luxury & Gold de respaldo.
 */
export function loadGoogleMapsSdk() {
  if (!isGoogleMapsConfigured || hasMapsAuthFailed) {
    return Promise.resolve(null);
  }

  if (typeof window !== 'undefined' && window.google?.maps) {
    return Promise.resolve(window.google.maps);
  }

  if (mapsLoadPromise) {
    return mapsLoadPromise;
  }

  mapsLoadPromise = new Promise((resolve) => {
    window.gm_authFailure = () => {
      hasMapsAuthFailed = true;
      console.warn(
        '[Google Maps] Falló la validación de cuota de la API Key. Activando motor de mapa Dark Luxury de respaldo.'
      );
      resolve(null);
    };

    const existingScript = document.getElementById('ilove-google-maps-sdk');
    if (existingScript) {
      existingScript.addEventListener('load', () =>
        resolve(window.google?.maps || null)
      );
      existingScript.addEventListener('error', () => resolve(null));
      return;
    }

    const script = document.createElement('script');
    script.id = 'ilove-google-maps-sdk';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      rawMapsKey
    )}&libraries=places&v=weekly`;
    script.async = true;
    script.defer = true;

    script.onload = () => {
      if (hasMapsAuthFailed || !window.google?.maps) {
        resolve(null);
      } else {
        resolve(window.google.maps);
      }
    };

    script.onerror = () => {
      resolve(null);
    };

    document.head.appendChild(script);
  });

  return mapsLoadPromise;
}

/**
 * Inicializa una instancia de Google Maps con el tema Dark Luxury & Gold
 */
export async function createDarkGoldGoogleMap(containerEl, centerCoords = { lat: -31.4241, lng: -64.4978 }, zoom = 15) {
  if (!containerEl) return null;
  const gmaps = await loadGoogleMapsSdk();
  if (!gmaps) return null;

  try {
    const mapInstance = new gmaps.Map(containerEl, {
      center: centerCoords,
      zoom,
      styles: googleMapsDarkGoldTheme,
      disableDefaultUI: true,
      zoomControl: false,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      gestureHandling: 'greedy',
      backgroundColor: '#0B0B0E'
    });
    return mapInstance;
  } catch {
    return null;
  }
}

/**
 * Geocodifica el nombre de una ciudad o dirección usando Google Maps Geocoder
 * si la API Key está activa.
 */
export async function geocodeLocationWithGoogle(queryText) {
  const gmaps = await loadGoogleMapsSdk();
  if (!gmaps || !queryText) return null;

  return new Promise((resolve) => {
    try {
      const geocoder = new gmaps.Geocoder();
      geocoder.geocode(
        { address: `${queryText}, Argentina`, region: 'AR' },
        (results, status) => {
          if (status === 'OK' && results?.[0]?.geometry?.location) {
            const loc = results[0].geometry.location;
            resolve({
              lat: Number(loc.lat().toFixed(4)),
              lng: Number(loc.lng().toFixed(4)),
              formattedAddress: results[0].formatted_address
            });
          } else {
            resolve(null);
          }
        }
      );
    } catch {
      resolve(null);
    }
  });
}
