import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as maplibregl from 'maplibre-gl';
import {
  Clock,
  Layers,
  ExternalLink,
  ChevronLeft,
  MapPin,
  Navigation,
  Filter,
  X,
  ChevronRight,
  ChevronDown,
  LocateFixed,
  Sparkles,
  Plus,
  Minus,
  Loader2
} from 'lucide-react';
import { categoriasMock } from '../../data/mocks/categorias';
import { calculateDistanceKm, formatDistanceLabel } from '../../utils/geoLocation';
import {
  getLatitudDarkGoldStyle,
  getLatitudSatelliteStyle,
  buildRadarCircleGeoJson
} from '../../utils/latitudMapStyle';

function escapeHtml(raw = '') {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCategoryPinSvg(categoriaId) {
  switch (categoriaId) {
    case 'alojamiento':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0B0B0E" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/></svg>`;
    case 'experiencias':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0B0B0E" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`;
    case 'relax':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0B0B0E" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>`;
    case 'nocturno':
    case 'nocturna':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0B0B0E" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 22h8"/><path d="M7 10h10"/><path d="M12 15v7"/><path d="M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5Z"/></svg>`;
    case 'gastronomia':
    default:
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0B0B0E" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`;
  }
}

function createGoldBusinessMarkerElement(biz, isSelected = false) {
  const safeName = escapeHtml(biz.nombre || 'Comercio');
  const shortName = safeName.length > 20 ? `${safeName.slice(0, 19)}…` : safeName;
  const ratingText = Number(biz.rating || 5).toFixed(1);
  const svgIcon = getCategoryPinSvg(biz.categoriaId);
  const featuredStar = biz.esPremium ? '★ ' : '';

  const ringStyles = isSelected
    ? 'box-shadow: 0 0 24px rgba(245,215,127,0.95); transform: scale(1.12);'
    : 'box-shadow: 0 8px 18px rgba(0,0,0,0.65);';

  const el = document.createElement('div');
  el.style.cssText =
    'display:flex; flex-direction:column; align-items:center; cursor:pointer; user-select:none;';
  el.innerHTML = `
    <div style="position:relative; width:40px; height:46px; background:linear-gradient(180deg, #F5D77F 0%, #D4AF37 55%, #AA7C26 100%); border-radius:999px 999px 4px 4px; padding:3px; display:flex; flex-direction:column; align-items:center; transition:all 0.2s; ${ringStyles}">
      <div style="width:32px; height:32px; border-radius:999px; background:linear-gradient(135deg, #FFF5DA 0%, #E5C07B 100%); display:flex; align-items:center; justify-content:center; margin-top:1px;">
        ${svgIcon}
      </div>
      <div style="position:absolute; bottom:-8px; left:50%; transform:translateX(-50%); width:0; height:0; border-left:8px solid transparent; border-right:8px solid transparent; border-top:9px solid #AA7C26;"></div>
    </div>
    <div style="margin-top:9px; padding:3px 9px; border-radius:999px; background:rgba(11,11,14,0.94); border:1px solid ${
      isSelected ? '#F5D77F' : 'rgba(212,175,55,0.6)'
    }; color:${
      isSelected ? '#FFF5DA' : '#F5D77F'
    }; font-size:10px; font-weight:700; white-space:nowrap; box-shadow:0 4px 12px rgba(0,0,0,0.75); display:flex; align-items:center; gap:4px;">
      <span>${featuredStar}${shortName}</span>
      <span style="color:#E5C07B; font-size:9px;">• ${ratingText} ★</span>
    </div>
  `;
  return el;
}

function createUserGpsBeaconElement(hasRealGps = false) {
  const label = hasRealGps ? 'Tu ubicación GPS' : 'Centro de zona';
  const el = document.createElement('div');
  el.style.cssText =
    'display:flex; flex-direction:column; align-items:center; pointer-events:none; user-select:none;';
  el.innerHTML = `
    <div style="position:relative; width:28px; height:28px; display:flex; align-items:center; justify-content:center;">
      <div style="position:absolute; inset:0; border-radius:999px; background:rgba(59,130,246,0.28); animation: ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></div>
      <div style="width:14px; height:14px; border-radius:999px; background:#2563EB; border:2.5px solid #FFFFFF; box-shadow:0 0 12px rgba(59,130,246,0.85);"></div>
    </div>
    <div style="margin-top:4px; padding:2px 8px; border-radius:8px; background:rgba(11,11,14,0.92); border:1px solid rgba(255,255,255,0.16); color:#F5F5F7; font-size:10px; font-weight:600; white-space:nowrap;">
      ${label}
    </div>
  `;
  return el;
}

export default function MapView({
  comercio = null,
  initialMode = 'explore',
  allComercios = [],
  currentZone = null,
  userCoords = null,
  categories = categoriasMock,
  onBack,
  onOpenBusinessDetail,
  onTrackRouteClick,
  onUpdateUserCoords
}) {
  const [mapLayer, setMapLayer] = useState('dark-gold'); // 'dark-gold' | 'satellite'
  const [mode, setMode] = useState(comercio ? 'route' : initialMode);
  const [activeBusiness, setActiveBusiness] = useState(comercio);
  const [styleRevision, setStyleRevision] = useState(0);

  // Estados interactivos para el Modo Exploración
  const [radiusKm, setRadiusKm] = useState(5.0); // 0.5 | 1.0 | 2.0 | 5.0
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedExploreBusiness, setSelectedExploreBusiness] = useState(null);
  const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);

  // GPS local en vivo y estados de carga claros para el usuario
  const [liveCoords, setLiveCoords] = useState(userCoords);
  const [mapToast, setMapToast] = useState(null);
  const [routeSummary, setRouteSummary] = useState(null);
  const [isMapInitializing, setIsMapInitializing] = useState(true);
  const [isSwitchingLayer, setIsSwitchingLayer] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);
  const [isLoadingTiles, setIsLoadingTiles] = useState(false);

  // Referencias del motor vectorial MapLibre GL
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);
  const tileLoadingTimerRef = useRef(null);

  useEffect(() => {
    if (userCoords) setLiveCoords(userCoords);
  }, [userCoords]);

  useEffect(() => {
    if (comercio) {
      setActiveBusiness(comercio);
      setMode('route');
    } else {
      setMode('explore');
      setActiveBusiness(null);
    }
  }, [comercio]);

  const showToast = (msg) => {
    setMapToast(msg);
    setTimeout(() => setMapToast(null), 2400);
  };

  // Coordenada base de referencia
  const zoneCenter = useMemo(
    () => ({
      lat: Number(currentZone?.latCentro ?? -31.4241),
      lng: Number(currentZone?.lngCentro ?? -64.4978)
    }),
    [currentZone]
  );

  const isUserNearActiveZone = useMemo(() => {
    if (!liveCoords) return false;
    const distToZone = calculateDistanceKm(
      liveCoords.lat,
      liveCoords.lng,
      zoneCenter.lat,
      zoneCenter.lng
    );
    return distToZone <= Math.max(Number(currentZone?.radioKm || 15) * 2, 30);
  }, [liveCoords, zoneCenter, currentZone]);

  const radarOrigin = isUserNearActiveZone ? liveCoords : zoneCenter;

  // Filtrado de comercios reales de la localidad activa por radio y rubro
  const filteredComercios = useMemo(() => {
    return allComercios
      .filter((c) => c.estado !== 'pausado')
      .filter((c) => !currentZone?.id || c.localidadId === currentZone.id)
      .filter((c) => {
        const lat = Number(c.coordenadas?.lat);
        const lng = Number(c.coordenadas?.lng);
        if (Number.isNaN(lat) || Number.isNaN(lng)) return false;

        const distFromRadar = calculateDistanceKm(
          radarOrigin.lat,
          radarOrigin.lng,
          lat,
          lng
        );
        const matchesDistance = distFromRadar <= radiusKm;
        const matchesCategory =
          selectedCategory === 'all' || c.categoriaId === selectedCategory;
        return matchesDistance && matchesCategory;
      })
      .sort((a, b) => (a.distanciaKm ?? 999) - (b.distanciaKm ?? 999));
  }, [allComercios, currentZone, radarOrigin, radiusKm, selectedCategory]);

  // 1. Inicializar Mapa Vectorial Real MapLibre GL (1 sola vez al montar)
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return undefined;
    let isCancelled = false;
    setIsMapInitializing(true);

    getLatitudDarkGoldStyle().then((style) => {
      if (isCancelled || !mapContainerRef.current) return;

      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        style,
        center: [radarOrigin.lng, radarOrigin.lat],
        zoom: 13.8,
        attributionControl: false
      });

      map.addControl(
        new maplibregl.AttributionControl({ compact: true }),
        'bottom-left'
      );

      map.on('click', () => {
        setSelectedExploreBusiness(null);
      });

      map.on('style.load', () => {
        setStyleRevision((r) => r + 1);
        setIsSwitchingLayer(false);
      });

      map.on('load', () => {
        setIsMapInitializing(false);
      });

      map.on('dataloading', () => {
        if (tileLoadingTimerRef.current) return;
        tileLoadingTimerRef.current = setTimeout(() => {
          setIsLoadingTiles(true);
        }, 320);
      });

      map.on('idle', () => {
        if (tileLoadingTimerRef.current) {
          clearTimeout(tileLoadingTimerRef.current);
          tileLoadingTimerRef.current = null;
        }
        setIsMapInitializing(false);
        setIsSwitchingLayer(false);
        setIsLoadingTiles(false);
      });

      mapInstanceRef.current = map;
      setTimeout(() => map.resize(), 180);
    });

    return () => {
      isCancelled = true;
      if (tileLoadingTimerRef.current) {
        clearTimeout(tileLoadingTimerRef.current);
        tileLoadingTimerRef.current = null;
      }
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // 1b. Si el usuario abre el mapa y todavía no tenemos sus coords GPS, intentar ubicarlo con indicador visual
  useEffect(() => {
    if (liveCoords || !navigator.geolocation) return undefined;
    let cancelled = false;

    const runInitialGps = () => {
      setIsLocatingGps(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (cancelled) return;
          const nextCoords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          };
          setLiveCoords(nextCoords);
          if (onUpdateUserCoords) onUpdateUserCoords(nextCoords);
          setIsLocatingGps(false);
        },
        () => {
          if (!cancelled) setIsLocatingGps(false);
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
      );
    };

    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((perm) => {
          if (!cancelled && perm.state === 'granted') {
            runInitialGps();
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Cambiar estilo en vivo (Dark Luxury & Gold Vectorial ↔ Satélite Real)
  const prevLayerRef = useRef('dark-gold');
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || prevLayerRef.current === mapLayer) return;
    prevLayerRef.current = mapLayer;

    let cancelled = false;
    setIsSwitchingLayer(true);
    const switchStyle = async () => {
      const nextStyle =
        mapLayer === 'satellite'
          ? getLatitudSatelliteStyle()
          : await getLatitudDarkGoldStyle();
      if (!cancelled && mapInstanceRef.current) {
        mapInstanceRef.current.setStyle(nextStyle);
      } else if (!cancelled) {
        setIsSwitchingLayer(false);
      }
    };
    switchStyle();

    return () => {
      cancelled = true;
    };
  }, [mapLayer]);

  // 3. Renderizar Radar, Pines Dorados 3D y Rutas Reales en WebGL
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !map.isStyleLoaded()) return undefined;

    // Limpiar marcadores previos
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // Limpiar capas GeoJSON previas (radar y ruta)
    const cleanupLayerAndSource = (layerIds, sourceId) => {
      layerIds.forEach((lid) => {
        if (map.getLayer(lid)) map.removeLayer(lid);
      });
      if (map.getSource(sourceId)) map.removeSource(sourceId);
    };

    cleanupLayerAndSource(['latitud-radar-fill', 'latitud-radar-line'], 'latitud-radar');
    cleanupLayerAndSource(['latitud-route-glow', 'latitud-route-line'], 'latitud-route');

    // Baliza GPS del usuario / centro de zona
    const userMarker = new maplibregl.Marker({
      element: createUserGpsBeaconElement(isUserNearActiveZone),
      anchor: 'center'
    })
      .setLngLat([radarOrigin.lng, radarOrigin.lat])
      .addTo(map);
    markersRef.current.push(userMarker);

    if (mode === 'explore') {
      // Círculo geodésico real de radar (500m, 1km, 2km, 5km)
      const radarGeoJson = buildRadarCircleGeoJson(
        radarOrigin.lat,
        radarOrigin.lng,
        radiusKm
      );

      map.addSource('latitud-radar', {
        type: 'geojson',
        data: radarGeoJson
      });

      map.addLayer({
        id: 'latitud-radar-fill',
        type: 'fill',
        source: 'latitud-radar',
        paint: {
          'fill-color': '#D4AF37',
          'fill-opacity': 0.08
        }
      });

      map.addLayer({
        id: 'latitud-radar-line',
        type: 'line',
        source: 'latitud-radar',
        paint: {
          'line-color': '#D4AF37',
          'line-width': 1.8,
          'line-opacity': 0.7,
          'line-dasharray': [4, 4]
        }
      });

      // Pines dorados de comercios filtrados
      filteredComercios.forEach((biz) => {
        const lat = Number(biz.coordenadas?.lat);
        const lng = Number(biz.coordenadas?.lng);
        if (Number.isNaN(lat) || Number.isNaN(lng)) return;

        const isSel = selectedExploreBusiness?.id === biz.id;
        const el = createGoldBusinessMarkerElement(biz, isSel);
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          setSelectedExploreBusiness(biz);
          map.flyTo({
            center: [lng, lat],
            zoom: Math.max(map.getZoom(), 15),
            duration: 600
          });
        });

        const marker = new maplibregl.Marker({
          element: el,
          anchor: 'bottom'
        })
          .setLngLat([lng, lat])
          .addTo(map);
        markersRef.current.push(marker);
      });

      if (!selectedExploreBusiness) {
        const targetZoom =
          radiusKm <= 0.5 ? 15.2 : radiusKm <= 1 ? 14.3 : radiusKm <= 2 ? 13.4 : 12.2;
        map.flyTo({
          center: [radarOrigin.lng, radarOrigin.lat],
          zoom: targetZoom,
          duration: 650
        });
      }
      return undefined;
    }

    // MODO RUTA GUIADA
    if (mode === 'route' && activeBusiness) {
      const destLat = Number(activeBusiness.coordenadas?.lat ?? zoneCenter.lat);
      const destLng = Number(activeBusiness.coordenadas?.lng ?? zoneCenter.lng);

      const destEl = createGoldBusinessMarkerElement(activeBusiness, true);
      const destMarker = new maplibregl.Marker({
        element: destEl,
        anchor: 'bottom'
      })
        .setLngLat([destLng, destLat])
        .addTo(map);
      markersRef.current.push(destMarker);

      const directDistKm = calculateDistanceKm(
        radarOrigin.lat,
        radarOrigin.lng,
        destLat,
        destLng
      );
      setRouteSummary({
        distanciaTexto: formatDistanceLabel(directDistKm),
        detalle: isUserNearActiveZone
          ? 'Desde tu ubicación GPS actual'
          : `Desde el centro de ${currentZone?.nombre || 'la localidad'}`
      });

      const drawRouteCoords = (lngLatCoords) => {
        if (!mapInstanceRef.current || !mapInstanceRef.current.isStyleLoaded()) return;
        const geoJson = {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: lngLatCoords
          },
          properties: {}
        };

        const existingSource = mapInstanceRef.current.getSource('latitud-route');
        if (existingSource) {
          existingSource.setData(geoJson);
        } else {
          mapInstanceRef.current.addSource('latitud-route', {
            type: 'geojson',
            data: geoJson
          });

          mapInstanceRef.current.addLayer({
            id: 'latitud-route-glow',
            type: 'line',
            source: 'latitud-route',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-color': '#D4AF37',
              'line-width': 8,
              'line-opacity': 0.25
            }
          });

          mapInstanceRef.current.addLayer({
            id: 'latitud-route-line',
            type: 'line',
            source: 'latitud-route',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-color': '#F5D77F',
              'line-width': 4,
              'line-opacity': 0.95,
              'line-dasharray': [2, 1.5]
            }
          });
        }
      };

      // Línea inicial directa inmediata
      drawRouteCoords([
        [radarOrigin.lng, radarOrigin.lat],
        [destLng, destLat]
      ]);

      // Ajustar cámara para ver origen y destino completos
      const bounds = new maplibregl.LngLatBounds()
        .extend([radarOrigin.lng, radarOrigin.lat])
        .extend([destLng, destLat]);
      map.fitBounds(bounds, {
        padding: { top: 120, bottom: 200, left: 55, right: 55 },
        maxZoom: 16,
        duration: 700
      });

      // Solicitar recorrido real caminando por calles vía OSRM (100% gratis)
      let cancelled = false;
      setIsCalculatingRoute(true);
      const osrmUrl = `https://router.project-osrm.org/route/v1/foot/${radarOrigin.lng},${radarOrigin.lat};${destLng},${destLat}?overview=full&geometries=geojson`;

      fetch(osrmUrl)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled || !data?.routes?.[0]?.geometry?.coordinates) return;
          const route = data.routes[0];
          drawRouteCoords(route.geometry.coordinates);

          const km = route.distance / 1000;
          const mins = Math.max(1, Math.round(route.duration / 60));
          setRouteSummary({
            distanciaTexto:
              km < 1
                ? `${Math.round(route.distance)} m • ${mins} min caminando`
                : `${km.toFixed(1)} km • ${mins} min caminando`,
            detalle: 'Recorrido calculado por calles reales'
          });
        })
        .catch(() => {
          // Si OSRM no responde, queda la línea dorada directa
        })
        .finally(() => {
          if (!cancelled) setIsCalculatingRoute(false);
        });

      return () => {
        cancelled = true;
        setIsCalculatingRoute(false);
      };
    }
    return undefined;
  }, [
    styleRevision,
    mode,
    radarOrigin.lat,
    radarOrigin.lng,
    isUserNearActiveZone,
    radiusKm,
    filteredComercios,
    selectedExploreBusiness,
    activeBusiness,
    zoneCenter,
    currentZone?.nombre
  ]);

  // Botón Recentrar GPS real (con indicador visual inmediato + actualización de precisión)
  const handleRecenterGps = () => {
    const map = mapInstanceRef.current;

    // Si ya tenemos una coordenada GPS previa, volamos al instante mientras refrescamos la precisión real
    if (liveCoords && map) {
      map.flyTo({
        center: [liveCoords.lng, liveCoords.lat],
        zoom: Math.max(map.getZoom(), 14.8),
        duration: 550
      });
    }

    if (navigator.geolocation) {
      setIsLocatingGps(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const nextCoords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          };
          setLiveCoords(nextCoords);
          if (onUpdateUserCoords) {
            onUpdateUserCoords(nextCoords);
          }
          if (map) {
            map.flyTo({
              center: [nextCoords.lng, nextCoords.lat],
              zoom: 15,
              duration: 700
            });
          }
          setIsLocatingGps(false);
          showToast('Ubicación GPS actualizada');
        },
        () => {
          setIsLocatingGps(false);
          if (map) {
            map.flyTo({
              center: [radarOrigin.lng, radarOrigin.lat],
              zoom: 14,
              duration: 650
            });
          }
          showToast(`Centrado en ${currentZone?.nombre || 'tu zona'}`);
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
      );
    } else if (map) {
      map.flyTo({
        center: [radarOrigin.lng, radarOrigin.lat],
        zoom: 14,
        duration: 650
      });
      showToast(`Centrado en ${currentZone?.nombre || 'tu zona'}`);
    }
  };

  // Botón gratuito externo: Abre navegación giro a giro en Google Maps del celular
  const handleOpenGoogleMaps = () => {
    if (!activeBusiness) return;
    if (onTrackRouteClick && activeBusiness.id) {
      onTrackRouteClick(activeBusiness.id);
    }
    const lat = activeBusiness.coordenadas?.lat ?? zoneCenter.lat;
    const lng = activeBusiness.coordenadas?.lng ?? zoneCenter.lng;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
    window.open(url, '_blank');
  };

  const handleSwitchToExplore = () => {
    setMode('explore');
    setActiveBusiness(null);
  };

  const categoryFilterList = [
    { id: 'all', label: 'Todos' },
    ...(categories?.length > 0 ? categories : categoriasMock).map((c) => ({
      id: c.id,
      label: c.nombre
    }))
  ];

  // Mensaje dinámico para la pestañita de carga debajo de los filtros
  const loadingStatusMessage = isLocatingGps
    ? 'Buscando tu ubicación GPS...'
    : isMapInitializing
    ? `Cargando mapa de ${currentZone?.nombre || 'tu zona'}...`
    : isSwitchingLayer
    ? mapLayer === 'satellite'
      ? 'Cargando vista satelital...'
      : 'Cargando estilo Dark Gold...'
    : isCalculatingRoute
    ? 'Calculando recorrido por calles...'
    : isLoadingTiles
    ? 'Cargando zona del mapa...'
    : null;

  return (
    <div className="relative w-full h-full min-h-screen bg-[#0B0B0E] text-[#F5F5F7] flex flex-col justify-between overflow-hidden select-none pb-20">
      {/* ========================================================
          1. BARRA SUPERIOR (Cambia según MODO RUTA vs EXPLORAR)
         ======================================================== */}
      <div className="relative z-30 pt-4 px-4">
        {mode === 'route' && activeBusiness ? (
          <div className="bg-[#121318]/95 backdrop-blur-xl border border-gold-border/60 rounded-2xl p-3 flex items-center justify-between gap-2 shadow-xl">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-gray-300 hover:text-white cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h2 className="font-serif text-sm font-bold text-white truncate">
                  {activeBusiness.nombre}
                </h2>
                <p className="text-[10px] text-[#E5C07B] truncate">
                  {activeBusiness.direccion || currentZone?.nombre}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSwitchToExplore}
              className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-semibold text-gray-200 hover:text-[#F5D77F] transition-colors shrink-0 cursor-pointer"
            >
              Ver todos
            </button>
          </div>
        ) : (
          <div className="bg-[#121318]/95 backdrop-blur-xl border border-gold-border/50 rounded-3xl p-3.5 shadow-2xl transition-all duration-300">
            <button
              type="button"
              onClick={() => setIsFiltersExpanded(!isFiltersExpanded)}
              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    isFiltersExpanded
                      ? 'bg-[#D4AF37] border-[#F5D77F] text-[#0B0B0E]'
                      : 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#E5C07B]'
                  }`}
                >
                  <Filter className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-serif text-sm font-bold text-white leading-tight truncate">
                    Mapa {currentZone?.nombre || 'Carlos Paz'}
                  </h2>
                  <p className="text-[11px] text-[#E5C07B] truncate mt-0.5">
                    {filteredComercios.length}{' '}
                    {filteredComercios.length === 1 ? 'local' : 'locales'} en radio{' '}
                    {radiusKm < 1 ? `${radiusKm * 1000} m` : `${radiusKm} km`}
                    {selectedCategory !== 'all' ? ' • Filtrado' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[9px] font-bold text-emerald-400">
                  EN VIVO
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#E5C07B] transition-transform duration-300 ${
                    isFiltersExpanded ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {isFiltersExpanded && (
              <div className="space-y-3 pt-3 mt-3 border-t border-white/10 animate-fadeIn">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider shrink-0">
                    Distancia:
                  </span>
                  <div className="flex gap-1.5">
                    {[
                      { val: 0.5, label: '500m' },
                      { val: 1.0, label: '1 km' },
                      { val: 2.0, label: '2 km' },
                      { val: 5.0, label: '5 km' }
                    ].map((r) => {
                      const active = radiusKm === r.val;
                      return (
                        <button
                          key={r.val}
                          type="button"
                          onClick={() => {
                            setRadiusKm(r.val);
                            setSelectedExploreBusiness(null);
                          }}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                            active
                              ? 'bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] shadow-sm'
                              : 'bg-white/5 border border-white/10 text-gray-400 hover:text-white'
                          }`}
                        >
                          {r.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {categoryFilterList.map((cat) => {
                    const isActive = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`px-3 py-1 rounded-full text-[11px] whitespace-nowrap transition-all cursor-pointer text-center truncate ${
                          isActive
                            ? 'bg-[#D4AF37]/25 border border-[#D4AF37] text-[#F5D77F] font-bold shadow-sm'
                            : 'bg-white/5 border border-white/10 text-gray-400 hover:text-gray-200 hover:border-white/20'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mini pestaña flotante de estado (Carga de mapa / GPS / Capa / Ruta) o Toast */}
        {(loadingStatusMessage || mapToast) && (
          <div className="mt-2.5 flex justify-center pointer-events-none animate-fadeIn">
            {loadingStatusMessage ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#121318]/92 backdrop-blur-xl border border-[#D4AF37]/60 shadow-[0_8px_24px_rgba(0,0,0,0.75)]">
                <Loader2 className="w-3.5 h-3.5 text-[#F5D77F] animate-spin shrink-0" />
                <span className="text-[11px] font-semibold text-[#FAF6EE] tracking-wide whitespace-nowrap">
                  {loadingStatusMessage}
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#141418]/95 backdrop-blur-xl border border-[#D4AF37]/70 text-[#F5D77F] text-[11px] font-bold shadow-2xl whitespace-nowrap">
                {mapToast}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ========================================================
          2. CAPA VECTORIAL REAL (MAPLIBRE GL + OPENFREEMAP DARK GOLD)
         ======================================================== */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <div
          ref={mapContainerRef}
          className="w-full h-full latitud-vector-map"
        />

        {/* Viñeta oscura sutil superior/inferior */}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0B0B0E]/80 to-transparent pointer-events-none z-10" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0B0B0E]/85 to-transparent pointer-events-none z-10" />

        {/* Controles Flotantes Funcionales a la Derecha (Zoom +/-, GPS y Satélite) */}
        <div className="absolute bottom-44 right-4 z-20 flex flex-col gap-2">
          <div className="flex flex-col rounded-2xl bg-[#121318]/92 backdrop-blur-md border border-gold-border/60 shadow-xl overflow-hidden">
            <button
              type="button"
              onClick={() => mapInstanceRef.current?.zoomIn()}
              title="Acercar zoom"
              className="w-10 h-10 flex items-center justify-center text-[#E5C07B] hover:text-white hover:bg-white/10 transition-all cursor-pointer border-b border-white/10"
            >
              <Plus className="w-4 h-4 stroke-[2.4]" />
            </button>
            <button
              type="button"
              onClick={() => mapInstanceRef.current?.zoomOut()}
              title="Alejar zoom"
              className="w-10 h-10 flex items-center justify-center text-[#E5C07B] hover:text-white hover:bg-white/10 transition-all cursor-pointer"
            >
              <Minus className="w-4 h-4 stroke-[2.4]" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleRecenterGps}
            disabled={isLocatingGps}
            title="Centrar en mi ubicación GPS"
            className={`w-10 h-10 rounded-full backdrop-blur-md border flex items-center justify-center shadow-xl transition-all ${
              isLocatingGps
                ? 'bg-[#1C1A14] border-[#F5D77F] text-[#F5D77F] shadow-[0_0_16px_rgba(212,175,55,0.45)] cursor-wait'
                : 'bg-[#121318]/92 border-gold-border/60 text-[#E5C07B] hover:text-white hover:border-[#D4AF37] cursor-pointer'
            }`}
          >
            {isLocatingGps ? (
              <Loader2 className="w-5 h-5 animate-spin stroke-[2.2]" />
            ) : (
              <LocateFixed className="w-5 h-5 stroke-[1.9]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              const nextLayer = mapLayer === 'dark-gold' ? 'satellite' : 'dark-gold';
              setMapLayer(nextLayer);
              showToast(
                nextLayer === 'satellite'
                  ? 'Vista Satelital activada'
                  : 'Estilo Dark Luxury & Gold activado'
              );
            }}
            title="Alternar estilo Dark Gold / Satelital"
            className={`w-10 h-10 rounded-full backdrop-blur-md border flex items-center justify-center shadow-xl cursor-pointer transition-all ${
              mapLayer === 'satellite'
                ? 'bg-[#D4AF37] border-[#F5D77F] text-[#0B0B0E]'
                : 'bg-[#121318]/92 border-gold-border/60 text-[#E5C07B] hover:text-white hover:border-[#D4AF37]'
            }`}
          >
            <Layers className="w-5 h-5 stroke-[1.9]" />
          </button>
        </div>
      </div>

      {/* ========================================================
          3. ESTADO VACÍO FLOTANTE SI NO HAY LOCALES EN EL RADIO
         ======================================================== */}
      {mode === 'explore' && !selectedExploreBusiness && filteredComercios.length === 0 && (
        <div className="relative z-30 px-4 pb-2 animate-fadeIn">
          <div className="bg-[#121318]/92 backdrop-blur-xl border border-white/10 rounded-2xl p-3.5 shadow-xl flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#E5C07B] shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">
                Mapa listo en {currentZone?.nombre || 'Carlos Paz'}
              </p>
              <p className="text-[10px] text-gray-400 leading-snug">
                Aún no hay comercios cargados en este radio ({radiusKm < 1 ? `${radiusKm * 1000} m` : `${radiusKm} km`}). Cuando se aprueben aparecerán sus pines acá.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          4. CARD INFERIOR (Solo en MODO RUTA GUIADA)
         ======================================================== */}
      {mode === 'route' && activeBusiness && (
        <div className="relative z-30 px-4 pb-2 animate-fadeIn">
          <div className="bg-[#121318]/95 backdrop-blur-xl border border-gold-border/50 rounded-3xl p-4 shadow-[0_12px_32px_rgba(0,0,0,0.85)] space-y-3.5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full border-2 border-[#D4AF37] flex items-center justify-center text-[#D4AF37] shrink-0">
                <Clock className="w-5 h-5 stroke-[2]" />
              </div>
              <div>
                <div className="font-bold text-base text-[#F5F5F7] tracking-wide">
                  {routeSummary?.distanciaTexto || activeBusiness.distancia || 'En la zona'}
                </div>
                <div className="text-xs text-[#9CA3AF] mt-0.5">
                  {routeSummary?.detalle || 'Ruta más rápida hacia el comercio'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenGoogleMaps}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] font-bold text-sm tracking-wide uppercase flex items-center justify-center gap-2 shadow-gold-glow hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
            >
              <span>Abrir en Google Maps</span>
              <ExternalLink className="w-4 h-4 stroke-[2.8]" />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================
          5. MINI-CARD FLOTANTE INFERIOR (Modo Explorar al tocar un Pin)
         ======================================================== */}
      {mode === 'explore' && selectedExploreBusiness && (
        <div className="relative z-30 px-4 pb-2 animate-fadeIn">
          <div className="bg-[#121318]/95 backdrop-blur-xl border border-gold-border/60 rounded-3xl p-4 shadow-[0_16px_36px_rgba(0,0,0,0.9)] space-y-3">
            <div className="flex items-start gap-3">
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden shrink-0 border border-white/10 shadow-md">
                <img
                  src={
                    selectedExploreBusiness.fotos?.[0] ||
                    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=400&q=80'
                  }
                  alt={selectedExploreBusiness.nombre}
                  className="w-full h-full object-cover"
                />
                {selectedExploreBusiness.esPremium && (
                  <span className="absolute top-1 left-1 px-1 py-0.5 rounded-sm bg-[#D4AF37] text-[8px] font-extrabold text-black leading-none">
                    ★
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0 pr-1">
                <h3 className="font-bold text-sm text-[#F5F5F7] truncate leading-tight">
                  {selectedExploreBusiness.nombre}
                </h3>
                <p className="text-[11px] text-gray-400 truncate mt-0.5">
                  {selectedExploreBusiness.eslogan || selectedExploreBusiness.direccion}
                </p>

                {selectedExploreBusiness.horario && (
                  <p className="text-[10px] text-[#C9A66B] truncate mt-1 flex items-center gap-1">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span className="truncate">{selectedExploreBusiness.horario}</span>
                  </p>
                )}

                <div className="flex items-center gap-2 mt-1.5 text-xs">
                  <span className="text-[#F5D77F] font-bold flex items-center gap-0.5">
                    ★ {selectedExploreBusiness.rating}
                  </span>
                  <span className="text-gray-500">•</span>
                  <span className="text-gray-300 font-medium flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#E5C07B]" />
                    {selectedExploreBusiness.distancia?.split('•')[0] || 'En la zona'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedExploreBusiness(null)}
                className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (onOpenBusinessDetail) {
                    onOpenBusinessDetail(selectedExploreBusiness);
                  }
                }}
                className="py-3 px-3 rounded-2xl bg-white/5 border border-white/10 hover:border-gold-border/60 hover:bg-white/10 text-xs font-bold text-[#FAF6EE] tracking-wide flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <span>Ver Ficha</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#E5C07B]" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onTrackRouteClick && selectedExploreBusiness?.id) {
                    onTrackRouteClick(selectedExploreBusiness.id);
                  }
                  setActiveBusiness(selectedExploreBusiness);
                  setMode('route');
                }}
                className="py-3 px-3 rounded-2xl bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] font-bold text-xs tracking-wide uppercase flex items-center justify-center gap-1.5 shadow-gold-glow hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5 fill-[#0B0B0E]" />
                <span>Cómo llegar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
