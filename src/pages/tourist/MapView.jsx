import React, { useState, useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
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
  Minus
} from 'lucide-react';
import { categoriasMock } from '../../data/mocks/categorias';
import { calculateDistanceKm, formatDistanceLabel } from '../../utils/geoLocation';

const DARK_GOLD_TILES_URL =
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const SATELLITE_TILES_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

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

function buildGoldBusinessMarkerIcon(biz, isSelected = false) {
  const safeName = escapeHtml(biz.nombre || 'Comercio');
  const shortName = safeName.length > 20 ? `${safeName.slice(0, 19)}…` : safeName;
  const ratingText = Number(biz.rating || 5).toFixed(1);
  const svgIcon = getCategoryPinSvg(biz.categoriaId);
  const featuredStar = biz.esPremium ? '★ ' : '';

  const ringStyles = isSelected
    ? 'box-shadow: 0 0 24px rgba(245,215,127,0.95); transform: scale(1.12);'
    : 'box-shadow: 0 8px 18px rgba(0,0,0,0.65);';

  const html = `
    <div style="display:flex; flex-direction:column; align-items:center; transform: translate(-50%, -100%); pointer-events:auto;">
      <div style="position:relative; width:40px; height:46px; background:linear-gradient(180deg, #F5D77F 0%, #D4AF37 55%, #AA7C26 100%); border-radius:999px 999px 4px 4px; padding:3px; display:flex; flex-direction:column; align-items:center; transition:all 0.2s; ${ringStyles}">
        <div style="width:32px; height:32px; border-radius:999px; background:linear-gradient(135deg, #FFF5DA 0%, #E5C07B 100%); display:flex; align-items:center; justify-content:center; margin-top:1px;">
          ${svgIcon}
        </div>
        <div style="position:absolute; bottom:-8px; left:50%; transform:translateX(-50%); width:0; height:0; border-left:8px solid transparent; border-right:8px solid transparent; border-top:9px solid #AA7C26;"></div>
      </div>
      <div style="margin-top:9px; padding:3px 9px; border-radius:999px; background:rgba(11,11,14,0.92); border:1px solid ${
        isSelected ? '#F5D77F' : 'rgba(212,175,55,0.55)'
      }; color:${
        isSelected ? '#FFF5DA' : '#F5D77F'
      }; font-size:10px; font-weight:700; white-space:nowrap; box-shadow:0 4px 12px rgba(0,0,0,0.75); display:flex; align-items:center; gap:4px;">
        <span>${featuredStar}${shortName}</span>
        <span style="color:#E5C07B; font-size:9px;">• ${ratingText} ★</span>
      </div>
    </div>
  `;

  return L.divIcon({
    className: 'ilove-custom-pin',
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0]
  });
}

function buildUserGpsBeaconIcon(hasRealGps = false) {
  const label = hasRealGps ? 'Tu ubicación GPS' : 'Centro de zona';
  const html = `
    <div style="display:flex; flex-direction:column; align-items:center; transform: translate(-50%, -50%);">
      <div style="position:relative; width:28px; height:28px; display:flex; align-items:center; justify-content:center;">
        <div style="position:absolute; inset:0; border-radius:999px; background:rgba(59,130,246,0.28); animation: ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></div>
        <div style="width:14px; height:14px; border-radius:999px; background:#2563EB; border:2.5px solid #FFFFFF; box-shadow:0 0 12px rgba(59,130,246,0.85);"></div>
      </div>
      <div style="margin-top:4px; padding:2px 8px; border-radius:8px; background:rgba(11,11,14,0.9); border:1px solid rgba(255,255,255,0.15); color:#F5F5F7; font-size:10px; font-weight:600; white-space:nowrap;">
        ${label}
      </div>
    </div>
  `;

  return L.divIcon({
    className: 'ilove-custom-pin',
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0]
  });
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

  // Estados interactivos para el Modo Exploración
  const [radiusKm, setRadiusKm] = useState(5.0); // 0.5 | 1.0 | 2.0 | 5.0
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedExploreBusiness, setSelectedExploreBusiness] = useState(null);
  const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);

  // GPS local en vivo (toma userCoords de App o permite actualizarlo desde la brújula)
  const [liveCoords, setLiveCoords] = useState(userCoords);
  const [mapToast, setMapToast] = useState(null);
  const [routeSummary, setRouteSummary] = useState(null);

  // Referencias del motor Leaflet real
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const tileLayerRef = useRef(null);
  const overlayGroupRef = useRef(null);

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

  // Coordenada base de referencia (GPS del usuario si está dentro de la zona o centro de la localidad activa)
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

  // 1. Inicializar Mapa Real Leaflet (1 sola vez al montar)
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [radarOrigin.lat, radarOrigin.lng],
      zoom: 14,
      zoomControl: false,
      attributionControl: true
    });

    const initialTileLayer = L.tileLayer(DARK_GOLD_TILES_URL, {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19
    }).addTo(map);

    const overlayGroup = L.layerGroup().addTo(map);

    map.on('click', () => {
      setSelectedExploreBusiness(null);
    });

    mapInstanceRef.current = map;
    tileLayerRef.current = initialTileLayer;
    overlayGroupRef.current = overlayGroup;

    // Asegura el tamaño correcto dentro del contenedor móvil
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      overlayGroupRef.current = null;
    };
  }, []);

  // 2. Cambiar capa en vivo (Dark Luxury & Gold ↔ Satelital Real)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const nextUrl =
      mapLayer === 'satellite' ? SATELLITE_TILES_URL : DARK_GOLD_TILES_URL;
    const nextAttribution =
      mapLayer === 'satellite'
        ? '&copy; Esri World Imagery'
        : '&copy; OpenStreetMap';

    tileLayerRef.current = L.tileLayer(nextUrl, {
      attribution: nextAttribution,
      maxZoom: 19
    }).addTo(map);
  }, [mapLayer]);

  // 3. Centrar cámara cuando cambia la ciudad activa
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || mode === 'route') return;
    map.setView([radarOrigin.lat, radarOrigin.lng], radiusKm <= 1 ? 15 : radiusKm <= 2 ? 14 : 13, {
      animate: true
    });
  }, [currentZone?.id, radarOrigin.lat, radarOrigin.lng, radiusKm, mode]);

  // 4. Renderizar Pines Reales, Punto Azul GPS, Radar Dorado y Ruta Real
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // A. Punto Azul GPS del Usuario (o Centro de la Localidad)
    L.marker([radarOrigin.lat, radarOrigin.lng], {
      icon: buildUserGpsBeaconIcon(isUserNearActiveZone),
      interactive: false,
      zIndexOffset: 500
    }).addTo(group);

    // B. MODO EXPLORAR: Círculo de Radar Real + Pines Dorados Interactivos
    if (mode === 'explore') {
      setRouteSummary(null);

      L.circle([radarOrigin.lat, radarOrigin.lng], {
        radius: radiusKm * 1000,
        color: '#D4AF37',
        weight: 1.5,
        opacity: 0.6,
        dashArray: '6 6',
        fillColor: '#D4AF37',
        fillOpacity: 0.06,
        interactive: false
      }).addTo(group);

      filteredComercios.forEach((biz) => {
        const lat = Number(biz.coordenadas?.lat);
        const lng = Number(biz.coordenadas?.lng);
        if (Number.isNaN(lat) || Number.isNaN(lng)) return;

        const isSelected = selectedExploreBusiness?.id === biz.id;
        const marker = L.marker([lat, lng], {
          icon: buildGoldBusinessMarkerIcon(biz, isSelected),
          zIndexOffset: isSelected ? 900 : biz.esPremium ? 400 : 200
        }).addTo(group);

        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelectedExploreBusiness((prev) => (prev?.id === biz.id ? null : biz));
        });
      });
      return;
    }

    // C. MODO RUTA: Pin Destino + Trazado de Ruta Dorada Real (OSRM peatonal + fallback directo)
    if (mode === 'route' && activeBusiness) {
      const destLat = Number(activeBusiness.coordenadas?.lat ?? zoneCenter.lat);
      const destLng = Number(activeBusiness.coordenadas?.lng ?? zoneCenter.lng);

      L.marker([destLat, destLng], {
        icon: buildGoldBusinessMarkerIcon(activeBusiness, true),
        zIndexOffset: 900
      }).addTo(group);

      const fallbackLine = L.polyline(
        [
          [radarOrigin.lat, radarOrigin.lng],
          [destLat, destLng]
        ],
        {
          color: '#D4AF37',
          weight: 5,
          opacity: 0.85,
          dashArray: '8 8'
        }
      ).addTo(group);

      const bounds = L.latLngBounds(
        [radarOrigin.lat, radarOrigin.lng],
        [destLat, destLng]
      );
      map.fitBounds(bounds, { padding: [70, 140], maxZoom: 16 });

      const straightDistKm = calculateDistanceKm(
        radarOrigin.lat,
        radarOrigin.lng,
        destLat,
        destLng
      );
      setRouteSummary({
        distanciaTexto: formatDistanceLabel(straightDistKm),
        detalle: 'Ruta sugerida en tiempo real'
      });

      // Intentamos trazar el recorrido exacto por calles usando OSRM gratuito (sin API key)
      let cancelled = false;
      fetch(
        `https://router.project-osrm.org/route/v1/foot/${radarOrigin.lng},${radarOrigin.lat};${destLng},${destLat}?overview=full&geometries=geojson`
      )
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled || !data?.routes?.[0]?.geometry?.coordinates) return;
          const route = data.routes[0];
          const latLngs = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);

          group.removeLayer(fallbackLine);

          // Halo dorado inferior
          L.polyline(latLngs, {
            color: '#D4AF37',
            weight: 10,
            opacity: 0.3
          }).addTo(group);

          // Línea dorada principal por las calles reales
          L.polyline(latLngs, {
            color: '#F5D77F',
            weight: 4.5,
            opacity: 0.95
          }).addTo(group);

          const km = Math.round((route.distance / 1000) * 100) / 100;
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
          // Si no hay conexión con OSRM, queda visible la línea dorada directa
        });

      return () => {
        cancelled = true;
      };
    }
  }, [
    mode,
    radarOrigin.lat,
    radarOrigin.lng,
    isUserNearActiveZone,
    radiusKm,
    filteredComercios,
    selectedExploreBusiness,
    activeBusiness,
    zoneCenter
  ]);

  // Botón Brújula: Recentrar en el GPS real del dispositivo
  const handleRecenterGps = () => {
    const map = mapInstanceRef.current;
    if (navigator.geolocation) {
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
            map.flyTo([nextCoords.lat, nextCoords.lng], 15, { duration: 0.8 });
          }
          showToast('Ubicación GPS actualizada');
        },
        () => {
          if (map) {
            map.flyTo([radarOrigin.lat, radarOrigin.lng], 14, { duration: 0.7 });
          }
          showToast(`Centrado en ${currentZone?.nombre || 'tu zona'}`);
        },
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else if (map) {
      map.flyTo([radarOrigin.lat, radarOrigin.lng], 14, { duration: 0.7 });
      showToast(`Centrado en ${currentZone?.nombre || 'tu zona'}`);
    }
  };

  // Botón gratuito externo: Abre navegación giro a giro en la app de Google Maps del celular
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

  return (
    <div className="relative w-full h-full min-h-screen bg-[#07090E] text-[#F5F5F7] flex flex-col justify-between overflow-hidden select-none pb-20">
      {/* Notificación flotante Toast */}
      {mapToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#141418]/95 border border-[#D4AF37]/70 text-[#F5D77F] text-xs font-bold shadow-2xl animate-fadeIn whitespace-nowrap">
          {mapToast}
        </div>
      )}

      {/* ========================================================
          1. HEADER CONDICIONAL (MODO RUTA vs MODO EXPLORAR)
         ======================================================== */}
      {mode === 'route' && activeBusiness ? (
        /* HEADER MODO RUTA GUIADA (Comercio Específico) */
        <div className="relative z-30 pt-3 px-4 animate-fadeIn">
          <div className="bg-[#0B0B0E]/88 backdrop-blur-xl border border-gold-border/50 rounded-3xl p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={onBack || handleSwitchToExplore}
                  className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-300 hover:text-[#E5C07B] shrink-0 mt-0.5 cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="font-serif text-lg font-bold text-[#F5D77F] leading-tight truncate">
                    {activeBusiness.nombre}
                  </h1>
                  <p className="text-[11px] text-gray-300 truncate mt-0.5">
                    {activeBusiness.direccion || activeBusiness.eslogan}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSwitchToExplore}
                className="shrink-0 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 hover:border-gold-border text-[10px] font-bold text-[#E5C07B] cursor-pointer transition-all"
              >
                ← Ver todos
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* HEADER MODO EXPLORACIÓN (Radar Plegable por Distancia y Rubro) */
        <div className="relative z-30 pt-3 px-4 animate-fadeIn">
          <div className="bg-[#0B0B0E]/88 backdrop-blur-xl border border-gold-border/45 rounded-3xl p-3.5 shadow-2xl">
            <button
              type="button"
              onClick={() => setIsFiltersExpanded(!isFiltersExpanded)}
              className="w-full flex items-center justify-between gap-2 cursor-pointer text-left"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#F5D77F] shrink-0">
                  <Filter className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h1 className="font-serif text-sm font-bold text-white leading-tight truncate">
                    Mapa {currentZone?.nombre || 'Carlos Paz'}
                  </h1>
                  <p className="text-[10px] text-[#E5C07B] font-medium truncate">
                    {filteredComercios.length}{' '}
                    {filteredComercios.length === 1 ? 'local' : 'locales'} en radio{' '}
                    {radiusKm < 1 ? `${radiusKm * 1000} m` : `${radiusKm} km`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[9px] font-bold uppercase">
                  En vivo
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#E5C07B] transition-transform duration-200 ${
                    isFiltersExpanded ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {isFiltersExpanded && (
              <div className="mt-3 pt-3 border-t border-white/10 space-y-3 animate-fadeIn">
                {/* Selector de Radio en KM */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { km: 0.5, label: '500 m' },
                    { km: 1.0, label: '1 km' },
                    { km: 2.0, label: '2 km' },
                    { km: 5.0, label: '5 km' }
                  ].map((opt) => {
                    const isActive = radiusKm === opt.km;
                    return (
                      <button
                        key={opt.km}
                        type="button"
                        onClick={() => setRadiusKm(opt.km)}
                        className={`py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                          isActive
                            ? 'bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] shadow-sm'
                            : 'bg-white/5 border border-white/10 text-gray-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Píldoras de los 5 Rubros Oficiales */}
                <div className="flex flex-wrap justify-center gap-1.5">
                  {categoryFilterList.map((cat) => {
                    const isActive = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`px-3 py-1 rounded-full text-[11px] whitespace-nowrap transition-all cursor-pointer text-center ${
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
        </div>
      )}

      {/* ========================================================
          2. CAPA DEL MAPA CALLEJERO REAL (LEAFLET + DARK GOLD / SATÉLITE)
         ======================================================== */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <div
          ref={mapContainerRef}
          className={`w-full h-full ilove-leaflet-map ${
            mapLayer === 'satellite' ? 'ilove-map-satellite' : 'ilove-map-dark-gold'
          }`}
        />

        {/* Viñeta oscura sutil superior/inferior para máxima legibilidad de los paneles flotantes */}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0B0B0E]/80 to-transparent pointer-events-none z-10" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#07090E]/85 to-transparent pointer-events-none z-10" />

        {/* Controles Flotantes Funcionales a la Derecha (Zoom +/-, Recentrar GPS y Cambiar Capa) */}
        <div className="absolute bottom-44 right-4 z-[500] flex flex-col gap-2">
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
            title="Centrar en mi ubicación GPS"
            className="w-10 h-10 rounded-full bg-[#121318]/92 backdrop-blur-md border border-gold-border/60 flex items-center justify-center text-[#E5C07B] hover:text-white shadow-xl cursor-pointer hover:border-[#D4AF37] transition-all"
          >
            <LocateFixed className="w-5 h-5 stroke-[1.9]" />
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
                Mapa real listo en {currentZone?.nombre || 'Carlos Paz'}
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
