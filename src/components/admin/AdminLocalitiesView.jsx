import React, { useState, useRef } from 'react';
import {
  MapPin,
  Plus,
  Compass,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Edit3,
  Save,
  X,
  Store,
  Globe,
  Navigation,
  Sparkles,
  QrCode,
  Copy,
  Download,
  Search,
  Trash2,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { calculateDistanceKm } from '../../utils/geoLocation';

const PRESET_ARG_CITIES = [
  {
    nombre: 'Mar del Plata',
    subtitulo: 'Costa Atlántica',
    provincia: 'Buenos Aires',
    latCentro: -38.0055,
    lngCentro: -57.5426,
    radioKm: 18,
    distanciaKm: 710
  },
  {
    nombre: 'San Carlos de Bariloche',
    subtitulo: 'Patagonia Andina',
    provincia: 'Río Negro',
    latCentro: -41.1335,
    lngCentro: -71.3103,
    radioKm: 20,
    distanciaKm: 1320
  },
  {
    nombre: 'Mendoza Capital',
    subtitulo: 'Cuyo & Bodegas',
    provincia: 'Mendoza',
    latCentro: -32.8895,
    lngCentro: -68.8458,
    radioKm: 16,
    distanciaKm: 580
  },
  {
    nombre: 'Villa de Merlo',
    subtitulo: 'Sierras de los Comechingones',
    provincia: 'San Luis',
    latCentro: -32.3429,
    lngCentro: -65.0139,
    radioKm: 12,
    distanciaKm: 195
  }
];

export default function AdminLocalitiesView({
  localities = [],
  businesses = [],
  onToggleLocalityActive,
  onCreateLocality,
  onUpdateLocality,
  onDeleteLocality
}) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [editDraft, setEditDraft] = useState({});
  const [toast, setToast] = useState(null);
  const [qrModalLocality, setQrModalLocality] = useState(null);

  // Buscador gratuito de ciudades con OpenStreetMap Nominatim
  const [citySearchQuery, setCitySearchQuery] = useState('');
  const [citySearchResults, setCitySearchResults] = useState([]);
  const [isSearchingCity, setIsSearchingCity] = useState(false);

  const qrSvgWrapperRef = useRef(null);

  // Estado formulario nueva localidad
  const [newCity, setNewCity] = useState({
    nombre: '',
    subtitulo: '',
    provincia: 'Córdoba',
    radioKm: 15,
    latCentro: -31.4241,
    lngCentro: -64.4978,
    distanciaKm: 45,
    activa: true
  });

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const activeCount = localities.filter((l) => l.activa !== false).length;
  const pausedCount = localities.filter((l) => l.activa === false).length;

  const baseRefZone = localities[0] || {
    latCentro: -31.4241,
    lngCentro: -64.4978
  };

  const handleSearchCityOsm = async () => {
    const q = citySearchQuery.trim();
    if (!q) return;

    setIsSearchingCity(true);
    setCitySearchResults([]);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=ar&limit=5&q=${encodeURIComponent(
        q
      )}`;
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json'
        }
      });
      if (!res.ok) throw new Error('Error consultando OpenStreetMap');
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) {
        showToast('No se encontraron localidades en Argentina con ese nombre', 'error');
      } else {
        setCitySearchResults(data);
      }
    } catch {
      showToast('No se pudo conectar con el buscador de coordenadas', 'error');
    } finally {
      setIsSearchingCity(false);
    }
  };

  const handleSelectOsmResult = (place) => {
    const addr = place.address || {};
    const cityName =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.municipality ||
      place.display_name?.split(',')[0] ||
      citySearchQuery.trim();
    const provincia = addr.state || 'Argentina';
    const region = addr.county || addr.state_district || provincia;
    const lat = Number(Number(place.lat).toFixed(5));
    const lng = Number(Number(place.lon).toFixed(5));
    const distFromBase = Math.round(
      calculateDistanceKm(baseRefZone.latCentro, baseRefZone.lngCentro, lat, lng)
    );

    setNewCity((prev) => ({
      ...prev,
      nombre: cityName,
      subtitulo: region,
      provincia,
      latCentro: lat,
      lngCentro: lng,
      distanciaKm: Number.isNaN(distFromBase) ? 50 : distFromBase
    }));
    setCitySearchResults([]);
    setCitySearchQuery('');
    showToast(`Coordenadas GPS de "${cityName}" cargadas`);
  };

  const handleApplyPreset = (preset) => {
    setNewCity({
      ...preset,
      activa: true
    });
    setCitySearchResults([]);
    showToast(`Coordenadas GPS de ${preset.nombre} sincronizadas`);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!newCity.nombre.trim()) return;

    const slugId = newCity.nombre
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const payload = {
      id: slugId || `zona-${Date.now()}`,
      nombre: newCity.nombre.trim(),
      subtitulo:
        newCity.subtitulo.trim() || newCity.provincia.trim() || 'Zona Turística',
      provincia: newCity.provincia.trim() || 'Argentina',
      distanciaKm: Number(newCity.distanciaKm) || 50,
      latCentro: Number(newCity.latCentro) || -31.4241,
      lngCentro: Number(newCity.lngCentro) || -64.4978,
      radioKm: Number(newCity.radioKm) || 15,
      activa: Boolean(newCity.activa)
    };

    const res = onCreateLocality ? await onCreateLocality(payload) : { ok: true };
    if (res && res.ok === false) {
      showToast(`No se pudo crear la localidad: ${res.error || 'Error de servidor'}`, 'error');
      return;
    }

    showToast(`Localidad "${payload.nombre}" habilitada en la plataforma`);
    setNewCity({
      nombre: '',
      subtitulo: '',
      provincia: 'Córdoba',
      radioKm: 15,
      latCentro: -31.4241,
      lngCentro: -64.4978,
      distanciaKm: 45,
      activa: true
    });
    setShowCreateForm(false);
  };

  const startEditing = (loc) => {
    setConfirmDeleteId(null);
    setEditingId(loc.id);
    setEditDraft({
      nombre: loc.nombre || '',
      subtitulo: loc.subtitulo || '',
      provincia: loc.provincia || '',
      radioKm: loc.radioKm || 15,
      latCentro: loc.latCentro ?? -31.4241,
      lngCentro: loc.lngCentro ?? -64.4978
    });
  };

  const saveEdit = async (locId) => {
    const latNum = Number(editDraft.latCentro);
    const lngNum = Number(editDraft.lngCentro);
    if (Number.isNaN(latNum) || Number.isNaN(lngNum)) {
      showToast('Ingresá coordenadas de Latitud y Longitud válidas', 'error');
      return;
    }

    const res = onUpdateLocality
      ? await onUpdateLocality(locId, {
          ...editDraft,
          radioKm: Number(editDraft.radioKm) || 15,
          latCentro: latNum,
          lngCentro: lngNum
        })
      : { ok: true };

    if (res && res.ok === false) {
      showToast(`Error al actualizar: ${res.error || 'Revisá tu conexión'}`, 'error');
      return;
    }

    setEditingId(null);
    showToast('Parámetros de cobertura y GPS actualizados');
  };

  const handleConfirmDeleteLocality = async (loc) => {
    const res = onDeleteLocality ? await onDeleteLocality(loc.id) : { ok: true };
    setConfirmDeleteId(null);
    if (res && res.ok === false) {
      showToast(`No se pudo eliminar "${loc.nombre}": ${res.error || 'Error de servidor'}`, 'error');
      return;
    }
    showToast(`Localidad "${loc.nombre}" eliminada`);
  };

  // Descarga real del QR Maestro en formato PNG HD (1024x1200) listo para imprenta / cartelería
  const handleDownloadQrPng = (loc) => {
    const svgEl = qrSvgWrapperRef.current?.querySelector('svg');
    if (!svgEl) {
      showToast('No se pudo generar el archivo PNG del QR', 'error');
      return;
    }

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const width = 1024;
        const height = 1220;
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        // Fondo blanco limpio de alta legibilidad para impresión
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);

        // Marco dorado elegante
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 14;
        ctx.strokeRect(28, 28, width - 56, height - 56);

        // Encabezado
        ctx.fillStyle = '#0B0B0E';
        ctx.font = 'bold 48px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(`LATITUD • ${loc.nombre.toUpperCase()}`, width / 2, 125);

        ctx.fillStyle = '#8A6A1C';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText('GUÍA TURÍSTICA OFICIAL & BENEFICIOS QR', width / 2, 172);

        // QR centrado en alta resolución (740x740)
        const qrSize = 740;
        const qrX = (width - qrSize) / 2;
        const qrY = 225;
        ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

        // Pie de instrucciones
        ctx.fillStyle = '#0B0B0E';
        ctx.font = 'bold 30px sans-serif';
        ctx.fillText('Escaneá con tu cámara para ver descuentos y mapa', width / 2, 1055);

        ctx.fillStyle = '#6B7280';
        ctx.font = '22px monospace';
        ctx.fillText(`${window.location.host}/?qr=maestro&zona=${loc.id}`, width / 2, 1110);

        const pngDataUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngDataUrl;
        link.download = `qr-cartel-${loc.id}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(`QR HD descargado (qr-cartel-${loc.id}.png)`);
      } catch {
        showToast('No se pudo exportar el PNG del QR', 'error');
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showToast('No se pudo renderizar el QR para descarga', 'error');
    };
    img.src = url;
  };

  return (
    <div className="space-y-5 pb-8 animate-fadeIn">
      {/* Notificación flotante */}
      {toast && (
        <div
          className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl border text-xs font-bold shadow-[0_10px_30px_rgba(0,0,0,0.85)] flex items-center gap-2 animate-fadeIn max-w-[340px] ${
            toast.type === 'error'
              ? 'bg-[#1F1215] border-red-500/50 text-red-200'
              : 'bg-[#1A1A22] border-[#D4AF37] text-[#F5D77F]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* 1. Resumen Multitenant */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="p-3 rounded-2xl bg-[#141418] border border-white/5 text-center">
          <span className="text-[10px] text-gray-400 uppercase tracking-wider block">
            Ciudades
          </span>
          <span className="font-serif text-xl font-bold text-white mt-0.5 block">
            {localities.length}
          </span>
        </div>

        <div className="p-3 rounded-2xl bg-gradient-to-br from-[#221E14] to-[#141418] border border-gold-border/60 text-center">
          <span className="text-[10px] text-[#E5C07B] uppercase tracking-wider font-bold block">
            Activas
          </span>
          <span className="font-serif text-xl font-bold text-[#F5D77F] mt-0.5 block">
            {activeCount}
          </span>
        </div>

        <div className="p-3 rounded-2xl bg-[#141418] border border-white/5 text-center">
          <span className="text-[10px] text-gray-400 uppercase tracking-wider block">
            Pausadas
          </span>
          <span className="font-serif text-xl font-bold text-gray-300 mt-0.5 block">
            {pausedCount}
          </span>
        </div>
      </div>

      {/* 2. Cabecera y Botón + Nueva Localidad */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-base font-bold text-white flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-[#E5C07B]" />
            <span>Zonas y Radios GPS</span>
          </h2>
          <p className="text-[11px] text-gray-400">
            Las zonas activas aparecen en el selector de ciudad del turista
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm(!showCreateForm)}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
            showCreateForm
              ? 'bg-white/10 text-gray-300 border border-white/15'
              : 'bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] shadow-gold-glow/30'
          }`}
        >
          {showCreateForm ? (
            <>
              <X className="w-3.5 h-3.5" />
              <span>Cerrar</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Nueva Zona</span>
            </>
          )}
        </button>
      </div>

      {/* 3. Formulario Plegable: Alta de Nueva Localidad Multitenant */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="p-4 rounded-3xl bg-gradient-to-b from-[#1A1813] to-[#141418] border border-[#D4AF37]/60 space-y-4 shadow-gold-glow/20 animate-fadeIn"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#F5D77F]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#F5D77F]">
                Habilitar Nueva Ciudad / Destino
              </span>
            </div>
            <span className="text-[10px] text-emerald-400 font-semibold">
              OpenStreetMap GPS
            </span>
          </div>

          {/* Buscador Real Gratuito de Localidades Argentinas (OpenStreetMap Nominatim) */}
          <div className="space-y-2">
            <span className="text-[10px] text-gray-300 uppercase tracking-wider font-semibold block">
              Buscar cualquier ciudad de Argentina (autocompleta GPS):
            </span>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#E5C07B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={citySearchQuery}
                  onChange={(e) => setCitySearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSearchCityOsm();
                    }
                  }}
                  placeholder="Ej: Villa General Belgrano, Tandil, Salta..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/15 focus:border-[#D4AF37] text-xs text-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={isSearchingCity}
                onClick={handleSearchCityOsm}
                className="px-3.5 py-2 rounded-xl bg-[#221D12] border border-[#D4AF37]/50 hover:border-[#D4AF37] text-[#F5D77F] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
              >
                {isSearchingCity ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
                <span>Buscar</span>
              </button>
            </div>

            {/* Resultados del Buscador OSM */}
            {citySearchResults.length > 0 && (
              <div className="rounded-2xl bg-[#0B0B0E] border border-[#D4AF37]/40 divide-y divide-white/5 overflow-hidden">
                {citySearchResults.map((place) => (
                  <button
                    key={place.place_id}
                    type="button"
                    onClick={() => handleSelectOsmResult(place)}
                    className="w-full px-3 py-2.5 text-left hover:bg-[#D4AF37]/15 transition-colors flex items-start gap-2 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#F5D77F] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {place.display_name}
                      </p>
                      <span className="text-[10px] font-mono text-gray-400">
                        {Number(place.lat).toFixed(4)}, {Number(place.lon).toFixed(4)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Presets Rápidos de Ciudades Turísticas */}
          <div className="space-y-1.5">
            <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">
              O elegí un destino popular rápido:
            </span>
            <div className="flex gap-1.5 overflow-x-auto pt-1 pb-1.5 scrollbar-none">
              {PRESET_ARG_CITIES.map((preset) => (
                <button
                  key={preset.nombre}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#0E0E12] border border-white/10 hover:border-[#D4AF37] text-[10px] font-semibold text-[#FAF6EE] flex items-center gap-1 transition-all cursor-pointer"
                >
                  <Navigation className="w-2.5 h-2.5 text-[#E5C07B]" />
                  <span>{preset.nombre}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="col-span-2">
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Nombre de la Ciudad / Localidad *
              </label>
              <input
                type="text"
                required
                placeholder="Ej: Mar del Plata"
                value={newCity.nombre}
                onChange={(e) => setNewCity({ ...newCity, nombre: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Valle / Región
              </label>
              <input
                type="text"
                placeholder="Ej: Costa Atlántica"
                value={newCity.subtitulo}
                onChange={(e) =>
                  setNewCity({ ...newCity, subtitulo: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Provincia
              </label>
              <input
                type="text"
                placeholder="Ej: Buenos Aires"
                value={newCity.provincia}
                onChange={(e) =>
                  setNewCity({ ...newCity, provincia: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Radio Cobertura (km)
              </label>
              <input
                type="number"
                min="2"
                max="100"
                value={newCity.radioKm}
                onChange={(e) => setNewCity({ ...newCity, radioKm: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Distancia Ref. (km)
              </label>
              <input
                type="number"
                min="0"
                value={newCity.distanciaKm}
                onChange={(e) =>
                  setNewCity({ ...newCity, distanciaKm: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Latitud Centro
              </label>
              <input
                type="number"
                step="any"
                value={newCity.latCentro}
                onChange={(e) =>
                  setNewCity({ ...newCity, latCentro: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Longitud Centro
              </label>
              <input
                type="number"
                step="any"
                value={newCity.lngCentro}
                onChange={(e) =>
                  setNewCity({ ...newCity, lngCentro: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] text-xs font-extrabold uppercase tracking-wider shadow-gold-glow/30 cursor-pointer"
          >
            Guardar y Activar Localidad
          </button>
        </form>
      )}

      {/* 4. Listado de Localidades Configuradas */}
      <div className="space-y-3">
        {localities.map((loc) => {
          const isActive = loc.activa !== false;
          const isEditing = editingId === loc.id;
          const isConfirmingDelete = confirmDeleteId === loc.id;
          const localBusinessesCount = businesses.filter(
            (b) => b.localidadId === loc.id
          ).length;

          return (
            <div
              key={loc.id}
              className={`rounded-3xl p-4 transition-all duration-200 border ${
                !isActive
                  ? 'bg-[#101014] border-white/5 opacity-75'
                  : 'bg-[#141418] border-gold-border/40 shadow-[0_6px_20px_rgba(0,0,0,0.45)]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-gradient-to-br from-[#F5D77F] via-[#D4AF37] to-[#AA7C26] text-[#0B0B0E] shadow-md'
                        : 'bg-white/5 text-gray-500 border border-white/10'
                    }`}
                  >
                    <MapPin className="w-5 h-5 stroke-[2.2]" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-serif text-base font-bold text-white truncate">
                        {loc.nombre}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider ${
                          isActive
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {isActive ? 'Activa en App' : 'Oculta'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 truncate mt-0.5">
                      {loc.subtitulo} • {loc.provincia || 'Argentina'}
                    </p>
                  </div>
                </div>

                {/* Contador de Comercios en esta Localidad */}
                <div className="shrink-0 px-2.5 py-1 rounded-xl bg-[#0B0B0E] border border-white/5 text-right">
                  <span className="text-xs font-bold text-[#F5D77F] flex items-center gap-1">
                    <Store className="w-3 h-3 text-[#E5C07B]" />
                    {localBusinessesCount}
                  </span>
                  <span className="text-[9px] text-gray-500 block">locales</span>
                </div>
              </div>

              {/* Píldoras Técnicas de Georreferencia */}
              <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between text-[11px] text-gray-400 flex-wrap gap-2">
                <span className="flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5 text-[#E5C07B]" />
                  Radio: <strong className="text-white">{loc.radioKm || 15} km</strong>
                </span>
                <span className="text-[10px] font-mono text-gray-400 bg-[#0B0B0E] px-2 py-0.5 rounded-lg border border-white/5">
                  {Number(loc.latCentro).toFixed(4)}, {Number(loc.lngCentro).toFixed(4)}
                </span>
              </div>

              {/* Confirmación Segura de Eliminación de Zona Vacía */}
              {isConfirmingDelete && (
                <div className="mt-3 p-3.5 rounded-2xl bg-red-500/10 border border-red-500/40 space-y-2.5 animate-fadeIn">
                  <p className="text-xs text-red-200 leading-snug">
                    ¿Eliminar la localidad <strong>&quot;{loc.nombre}&quot;</strong> de la base de datos?
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="py-2 rounded-xl bg-white/5 text-xs font-semibold text-gray-300 hover:text-white cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmDeleteLocality(loc)}
                      className="py-2 rounded-xl bg-red-500 hover:bg-red-400 text-black font-bold text-xs cursor-pointer"
                    >
                      Sí, Eliminar
                    </button>
                  </div>
                </div>
              )}

              {/* Editor Inline Completo de Localidad (incluye Latitud y Longitud) */}
              {isEditing && (
                <div className="mt-3.5 pt-3.5 border-t border-white/10 space-y-3 animate-fadeIn">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                        Nombre
                      </label>
                      <input
                        type="text"
                        value={editDraft.nombre}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, nombre: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                        Radio GPS (km)
                      </label>
                      <input
                        type="number"
                        min="2"
                        max="100"
                        value={editDraft.radioKm}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, radioKm: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                        Región / Valle
                      </label>
                      <input
                        type="text"
                        value={editDraft.subtitulo}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, subtitulo: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                        Provincia
                      </label>
                      <input
                        type="text"
                        value={editDraft.provincia}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, provincia: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                        Latitud Centro
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={editDraft.latCentro}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, latCentro: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                        Longitud Centro
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={editDraft.lngCentro}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, lngCentro: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => saveEdit(loc.id)}
                      className="flex-1 py-2 rounded-xl bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Guardar Cambios</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-3 py-2 rounded-xl bg-white/5 text-gray-300 text-xs font-semibold cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {/* Barra de Acciones 1-Toque */}
              <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (isActive && activeCount <= 1) {
                      showToast('Debe quedar al menos 1 localidad activa en la app', 'error');
                      return;
                    }
                    if (onToggleLocalityActive) onToggleLocalityActive(loc.id);
                    showToast(
                      isActive
                        ? `${loc.nombre} ocultada del selector de zonas`
                        : `${loc.nombre} activada en el selector de zonas`
                    );
                  }}
                  className={`flex-1 py-2 px-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#1D1D24] border border-white/10 text-gray-300 hover:border-rose-500/40 hover:text-rose-300'
                      : 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                  }`}
                >
                  {isActive ? (
                    <>
                      <PauseCircle className="w-3.5 h-3.5" />
                      <span>Pausar</span>
                    </>
                  ) : (
                    <>
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>Activar</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => (isEditing ? setEditingId(null) : startEditing(loc))}
                  className="py-2 px-2.5 rounded-xl bg-[#1D1D24] border border-white/10 hover:border-gold-border text-[11px] font-semibold text-gray-200 flex items-center justify-center gap-1 transition-all cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#E5C07B]" />
                  <span>{isEditing ? 'Cerrar' : 'Editar'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setQrModalLocality(loc)}
                  className="py-2 px-2.5 rounded-xl bg-[#221D12] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-[11px] font-bold text-[#F5D77F] flex items-center justify-center gap-1 transition-all cursor-pointer"
                  title="Ver y descargar QR Maestro de Cartelería Física"
                >
                  <QrCode className="w-3.5 h-3.5 text-[#F5D77F]" />
                  <span>QR</span>
                </button>

                {onDeleteLocality && (
                  <button
                    type="button"
                    onClick={() => {
                      if (localities.length <= 1 || (isActive && activeCount <= 1)) {
                        showToast('Debe quedar al menos 1 localidad activa en la app', 'error');
                        return;
                      }
                      if (localBusinessesCount > 0) {
                        showToast(
                          'No se puede eliminar una zona con locales asociados. Pausala o reubicá los comercios primero.',
                          'error'
                        );
                        return;
                      }
                      setEditingId(null);
                      setConfirmDeleteId(isConfirmingDelete ? null : loc.id);
                    }}
                    className="p-2 rounded-xl bg-[#1D1D24] border border-white/10 text-gray-400 hover:border-red-500/40 hover:text-red-400 transition-all cursor-pointer"
                    title="Eliminar zona vacía"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: QR Maestro de Cartelería Física con Descarga PNG HD */}
      {qrModalLocality && (
        <div
          onClick={() => setQrModalLocality(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-5 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#1A1812] via-[#141418] to-[#0E0E12] border border-[#D4AF37]/60 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.9)] space-y-4 text-center"
          >
            <button
              type="button"
              onClick={() => setQrModalLocality(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F5D77F] text-[10px] font-bold uppercase tracking-widest">
                <QrCode className="w-3 h-3" />
                CARTELERÍA FÍSICA • DEEP LINK
              </span>
              <h3 className="font-serif text-xl font-bold text-white tracking-wider">
                LATITUD • {qrModalLocality.nombre.toUpperCase()}
              </h3>
              <p className="text-[11px] text-gray-300 leading-relaxed">
                Imprimí este QR en acrílicos, mesas o carteles. Abre directamente la guía en{' '}
                <strong className="text-[#F5D77F]">{qrModalLocality.nombre}</strong>.
              </p>
            </div>

            {/* Código QR Oficial para Imprimir en Cartelería / Acrílicos de Mostrador */}
            <div
              ref={qrSvgWrapperRef}
              className="mx-auto w-48 h-48 rounded-3xl bg-white p-3.5 shadow-[0_0_30px_rgba(212,175,55,0.35)] flex items-center justify-center"
            >
              <QRCodeSVG
                value={`${window.location.origin}/?qr=maestro&zona=${qrModalLocality.id}`}
                size={164}
                bgColor="#FFFFFF"
                fgColor="#0B0B0E"
                level="H"
              />
            </div>

            {/* URL del Deep Link */}
            <div className="px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-[10px] font-mono text-[#E5C07B] truncate">
              {`${window.location.origin}/?qr=maestro&zona=${qrModalLocality.id}`}
            </div>

            {/* Botones de Producción: Descargar PNG HD + Copiar Link */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => handleDownloadQrPng(qrModalLocality)}
                className="w-full py-3 rounded-xl bg-gold-gradient text-[#0B0B0E] text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-gold-glow/30 cursor-pointer hover:brightness-105"
              >
                <Download className="w-4 h-4 stroke-[2.5]" />
                <span>Descargar QR en PNG HD (Imprenta)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/?qr=maestro&zona=${qrModalLocality.id}`;
                  navigator.clipboard?.writeText(url);
                  showToast('Deep Link de cartelería copiado al portapapeles');
                }}
                className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-[#E5C07B]" />
                <span>Copiar Deep Link Oficial</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
