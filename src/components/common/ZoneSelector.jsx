import React, { useState, useMemo } from 'react';
import {
  MapPin,
  ChevronDown,
  ChevronRight,
  Check,
  Navigation,
  Compass,
  ShieldAlert,
  Sparkles,
  Loader2,
  X
} from 'lucide-react';
import { localidadesMock } from '../../data/mocks/localidades';
import { detectLocalityByCoords } from '../../utils/geoLocation';

export default function ZoneSelector({
  onSelectZone,
  initialZone = 'carlos-paz',
  localities = localidadesMock
}) {
  const [selectedZoneId, setSelectedZoneId] = useState(initialZone);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Estados de Módulo 1: Solicitud de GPS, Detección por Coordenadas y Fallback Manual
  const [showGpsModal, setShowGpsModal] = useState(true);
  const [isLocating, setIsLocating] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('prompt'); // 'prompt' | 'detected' | 'manual_fallback'
  const [userCoords, setUserCoords] = useState(null);
  const [gpsMessage, setGpsMessage] = useState(null);

  const activeZones = useMemo(() => {
    const active = localities.filter((loc) => loc.activa !== false);
    if (!userCoords) return active;
    const { zonesWithDistance } = detectLocalityByCoords(
      userCoords.lat,
      userCoords.lng,
      active
    );
    return zonesWithDistance;
  }, [localities, userCoords]);

  const selectedZone =
    activeZones.find((loc) => loc.id === selectedZoneId) ||
    activeZones[0] ||
    localidadesMock[0];

  // Procesa un par de coordenadas (reales del navegador o simuladas) y detecta la ciudad
  const applyCoordinatesDetection = (lat, lng, sourceLabel = 'GPS del dispositivo') => {
    const { detectedZone } = detectLocalityByCoords(lat, lng, localities);
    setUserCoords({ lat, lng });

    if (detectedZone) {
      setSelectedZoneId(detectedZone.id);
      setGpsStatus('detected');
      const distText =
        detectedZone.distanciaCalculadaKm <= 1
          ? 'en el centro de la zona'
          : `a ${detectedZone.distanciaCalculadaKm} km (radio ${detectedZone.radioKm || 15} km)`;
      setGpsMessage(
        `Ubicación detectada por ${sourceLabel}: ${detectedZone.nombre} (${distText})`
      );
    }
    setIsLocating(false);
    setShowGpsModal(false);
  };

  // Solicita permiso real al navegador (Geolocation API) con fallback elegante
  const handleRequestBrowserGps = () => {
    setIsLocating(true);
    setGpsMessage(null);

    if (!navigator.geolocation) {
      // Si el navegador no soporta Geolocation, pasamos al selector manual
      setIsLocating(false);
      setGpsStatus('manual_fallback');
      setShowGpsModal(false);
      setDropdownOpen(true);
      setGpsMessage('Tu navegador no soporta GPS. Seleccioná tu localidad manualmente.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        applyCoordinatesDetection(
          position.coords.latitude,
          position.coords.longitude,
          'GPS'
        );
      },
      () => {
        // Si el usuario rechaza el permiso nativo del navegador -> Fallback Manual (Módulo 1)
        setIsLocating(false);
        setGpsStatus('manual_fallback');
        setShowGpsModal(false);
        setDropdownOpen(true);
        setGpsMessage(
          'Permiso de GPS denegado. Podés elegir tu localidad manualmente en el desplegable.'
        );
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 }
    );
  };

  // Rechazo voluntario del modal GPS -> Activa Fallback Manual
  const handleDeclineGps = () => {
    setGpsStatus('manual_fallback');
    setShowGpsModal(false);
    setDropdownOpen(true);
    setGpsMessage('Modo manual activo: elegí tu ciudad en el selector desplegable.');
  };

  const handleConfirm = () => {
    if (onSelectZone) {
      onSelectZone(selectedZone);
    }
  };

  return (
    <div className="relative w-full max-w-md mx-auto min-h-screen bg-[#0B0B0E] text-[#F5F5F7] flex flex-col justify-between p-5 pb-8 overflow-hidden select-none">
      {/* Fondo sutil con brillo dorado superior */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 bg-gold-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Contenido Superior */}
      <div className="relative z-10">
        {/* Header de Marca + Botón para Reabrir GPS */}
        <header className="flex items-center justify-between pt-4 pb-5">
          <div>
            <h1 className="font-serif text-2xl tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#AA7C26] font-bold leading-none">
              I LOVE
            </h1>
            <span className="text-[11px] tracking-wide text-[#C9A66B]/90 font-medium lowercase block mt-1">
              segmentación geográfica
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowGpsModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#141418] border border-gold-border/60 hover:border-[#D4AF37] text-[11px] font-semibold text-[#F5D77F] transition-all cursor-pointer shadow-sm"
          >
            <Navigation className="w-3.5 h-3.5 text-[#E5C07B]" />
            <span>Detectar GPS</span>
          </button>
        </header>

        {/* Píldora de Estado GPS / Fallback Manual */}
        {gpsMessage && (
          <div
            className={`mb-3.5 px-3.5 py-2.5 rounded-2xl border text-xs flex items-start gap-2.5 animate-fadeIn ${
              gpsStatus === 'detected'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-[#1C1912] border-[#D4AF37]/40 text-[#E5C07B]'
            }`}
          >
            {gpsStatus === 'detected' ? (
              <Navigation className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <Compass className="w-4 h-4 text-[#E5C07B] shrink-0 mt-0.5" />
            )}
            <div className="flex-1 leading-snug">
              <span className="font-semibold block">
                {gpsStatus === 'detected'
                  ? 'Localidad detectada automáticamente'
                  : 'Selector manual de zona (Fallback)'}
              </span>
              <span className="text-[11px] opacity-90">{gpsMessage}</span>
            </div>
          </div>
        )}

        {/* Desplegable Superior Manual / Zona Activa */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="w-full bg-[#141418] border border-gold-border rounded-2xl p-4 flex items-center justify-between shadow-lg cursor-pointer hover:border-gold-400 transition-all duration-200"
          >
            <div className="flex items-center gap-3 min-w-0">
              <MapPin className="w-6 h-6 text-[#E5C07B] fill-[#E5C07B]/20 shrink-0" />
              <div className="text-left truncate">
                <span className="font-semibold text-base text-[#F5F5F7] block truncate">
                  Estás en {selectedZone.nombre}
                </span>
                <span className="text-[11px] text-[#E5C07B] block">
                  {gpsStatus === 'detected'
                    ? `📍 Coordenadas sincronizadas • Radio ${selectedZone.radioKm || 15} km`
                    : 'Tocá para cambiar de ciudad manualmente'}
                </span>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-[#E5C07B] shrink-0 transition-transform duration-200 ${
                dropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {/* Menú Desplegable Rápido (Fallback Manual) */}
          {dropdownOpen && (
            <div className="mt-2 rounded-2xl bg-[#181820] border border-[#D4AF37]/50 shadow-[0_14px_34px_rgba(0,0,0,0.85)] overflow-hidden divide-y divide-white/5 animate-fadeIn">
              {activeZones.map((zona) => {
                const isSelected = zona.id === selectedZoneId;
                return (
                  <button
                    key={`drop-${zona.id}`}
                    type="button"
                    onClick={() => {
                      setSelectedZoneId(zona.id);
                      setDropdownOpen(false);
                    }}
                    className={`w-full px-4 py-3 text-left flex items-center justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#D4AF37]/15 text-[#F5D77F] font-bold'
                        : 'text-gray-300 hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <MapPin className="w-4 h-4 text-[#E5C07B] shrink-0" />
                      <span className="text-xs truncate">{zona.nombre}</span>
                      <span className="text-[10px] text-gray-400">
                        ({zona.subtitulo})
                      </span>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-[#F5D77F] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Título de Sección */}
        <div className="mt-6 mb-3 flex items-center justify-between">
          <h2 className="text-xs uppercase tracking-wider text-[#C9A66B] font-semibold">
            Zonas disponibles ({activeZones.length})
          </h2>
          {userCoords && (
            <span className="text-[10px] font-mono text-gray-400">
              GPS: {userCoords.lat.toFixed(3)}, {userCoords.lng.toFixed(3)}
            </span>
          )}
        </div>

        {/* Lista de Zonas Disponibles */}
        <div className="space-y-3">
          {activeZones.map((zona) => {
            const isSelected = zona.id === selectedZoneId;
            const distanceDisplay =
              typeof zona.distanciaCalculadaKm === 'number'
                ? zona.distanciaCalculadaKm <= 1
                  ? 'Tu ubicación actual (GPS)'
                  : `${zona.distanciaCalculadaKm} km de tu GPS`
                : zona.distanciaKm === 0
                ? 'Tu ubicación actual'
                : `${zona.distanciaKm} km`;

            return (
              <button
                key={zona.id}
                type="button"
                onClick={() => {
                  setSelectedZoneId(zona.id);
                  setDropdownOpen(false);
                }}
                className={`w-full text-left p-3.5 rounded-2xl flex items-center justify-between transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'bg-[#1A1A22] border border-[#D4AF37] shadow-gold-glow/40'
                    : 'bg-[#141418] border border-white/5 hover:border-gold-border'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {/* Ícono con contenedor cuadrado dorado */}
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#F5D77F] via-[#D4AF37] to-[#AA7C26] flex items-center justify-center shrink-0 shadow-md">
                    <MapPin className="w-5 h-5 text-[#0B0B0E] fill-[#0B0B0E]" />
                  </div>

                  {/* Textos de Localidad */}
                  <div className="truncate">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-base text-white tracking-wide truncate">
                        {zona.nombre}
                      </span>
                      {zona.insideRadius && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[9px] font-bold uppercase">
                          En rango GPS
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-400 font-normal mt-0.5 truncate">
                      {zona.subtitulo} • {distanceDisplay}
                    </div>
                  </div>
                </div>

                {/* Indicador derecho */}
                <div className="shrink-0 ml-2">
                  {isSelected ? (
                    <div className="w-6 h-6 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37] flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 text-[#E5C07B]" />
                    </div>
                  ) : (
                    <ChevronRight className="w-5 h-5 text-[#E5C07B]/70" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Botón de Confirmar Zona (Fijo al pie) */}
      <div className="relative z-10 pt-6">
        <button
          type="button"
          onClick={handleConfirm}
          className="w-full py-4 rounded-2xl bg-gold-gradient text-[#0B0B0E] font-bold text-sm tracking-wider uppercase shadow-gold-glow hover:brightness-105 active:scale-[0.99] transition-all duration-150 cursor-pointer"
        >
          CONFIRMAR ZONA ({selectedZone.nombre.toUpperCase()})
        </button>
      </div>

      {/* =====================================================================
          MODAL AUTOMÁTICO DE SOLICITUD DE GPS AL INGRESO (MÓDULO 1 DEL PLAN)
         ===================================================================== */}
      {showGpsModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-5 animate-fadeIn">
          <div className="relative w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#1A1812] via-[#141418] to-[#0E0E12] border border-[#D4AF37]/60 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.9)] space-y-4">
            <button
              type="button"
              onClick={handleDeclineGps}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-colors cursor-pointer"
              title="Cerrar y elegir manualmente"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Ícono Radar GPS Dorado */}
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#F5D77F] via-[#D4AF37] to-[#AA7C26] flex items-center justify-center text-[#0B0B0E] mx-auto shadow-gold-glow/40">
              <Navigation className="w-7 h-7 stroke-[2.2]" />
            </div>

            <div className="text-center space-y-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F5D77F] text-[10px] font-bold uppercase tracking-widest">
                <Sparkles className="w-3 h-3" />
                UBICACIÓN INTELIGENTE
              </span>
              <h3 className="font-serif text-xl font-bold text-white">
                ¿Activamos tu ubicación GPS?
              </h3>
              <p className="text-xs text-gray-300 leading-relaxed">
                Detectamos automáticamente en qué localidad estás para mostrarte los comercios, cupones QR y eventos más cercanos a vos.
              </p>
            </div>

            {/* Botón Principal: Solicitar GPS real al navegador */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={isLocating}
                onClick={handleRequestBrowserGps}
                className="w-full py-3.5 px-4 rounded-2xl bg-gold-gradient text-[#0B0B0E] font-extrabold text-xs uppercase tracking-wider shadow-gold-glow hover:brightness-105 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isLocating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Obteniendo coordenadas GPS...</span>
                  </>
                ) : (
                  <>
                    <Navigation className="w-4 h-4 stroke-[2.5]" />
                    <span>Activar GPS y Detectar Ciudad</span>
                  </>
                )}
              </button>

              {/* Simulador Rápido de Coordenadas (Ideal para probar desde PC en distintas ciudades) */}
              <div className="p-3 rounded-2xl bg-[#0B0B0E]/80 border border-white/10 space-y-2">
                <span className="text-[10px] text-[#E5C07B] font-semibold uppercase tracking-wider block text-center">
                  Simular lectura de coordenadas GPS en:
                </span>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {localities
                    .filter((l) => l.activa !== false)
                    .map((loc) => (
                      <button
                        key={`sim-${loc.id}`}
                        type="button"
                        onClick={() =>
                          applyCoordinatesDetection(
                            Number(loc.latCentro),
                            Number(loc.lngCentro),
                            'GPS Simulado'
                          )
                        }
                        className="px-2.5 py-1 rounded-xl bg-[#141418] border border-white/10 hover:border-[#D4AF37] text-[10px] font-semibold text-gray-200 hover:text-[#F5D77F] transition-all cursor-pointer"
                      >
                        📍 {loc.nombre}
                      </button>
                    ))}
                </div>
              </div>

              {/* Botón Fallback Manual (Si el usuario rechaza el GPS) */}
              <button
                type="button"
                onClick={handleDeclineGps}
                className="w-full py-3 px-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white font-semibold text-xs transition-all cursor-pointer"
              >
                Elegir localidad manualmente (Sin GPS)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
