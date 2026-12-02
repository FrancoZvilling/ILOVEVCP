import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  Store,
  Sparkles,
  MapPin,
  Clock,
  Phone,
  FileText,
  ArrowRight,
  Utensils,
  Bed,
  Compass,
  Wine,
  Tag,
  CheckCircle2,
  Plus,
  Globe,
  Info,
  Link2,
  Camera,
  Upload,
  X,
  Crosshair,
  Navigation,
  ShieldCheck,
  Search,
  Loader2
} from 'lucide-react';
import { localidadesMock } from '../../data/mocks/localidades';
import { categoriasMock } from '../../data/mocks/categorias';
import { uploadMultipleOptimizedWebpImages } from '../../services/storageService';
import LeafletLocationPicker from '../../components/common/LeafletLocationPicker';
import ScheduleBuilderInput from '../../components/common/ScheduleBuilderInput';
import WhatsappInput from '../../components/common/WhatsappInput';
import {
  DEFAULT_SCHEDULE_STATE,
  formatScheduleStateToString,
  parseArgentinaWhatsapp,
  validateArgentinaWhatsapp
} from '../../utils/contactFormatters';

export default function BusinessRegisterView({
  localities = [],
  categories = [],
  defaultLocalityId = 'carlos-paz',
  onBack,
  onCompleteRegistration
}) {
  const availableLocalities =
    localities && localities.length > 0 ? localities : localidadesMock;
  const availableCategories =
    categories && categories.length > 0 ? categories : categoriasMock;

  const initialLocality =
    availableLocalities.find((l) => l.id === defaultLocalityId) ||
    availableLocalities[0];

  const [step, setStep] = useState(1); // 1: Identidad | 2: Ubicación & Fotos | 3: Confirmación
  const [errorMsg, setErrorMsg] = useState('');
  const [isOptimizingPhotos, setIsOptimizingPhotos] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [photoStats, setPhotoStats] = useState({});

  // Buscador gratuito real de ciudades argentinas (OpenStreetMap Nominatim)
  const [citySearchResults, setCitySearchResults] = useState([]);
  const [isSearchingCity, setIsSearchingCity] = useState(false);

  // Autocompletado en tiempo real de dirección exacta (Paso 1 -> pre-ubica el mapa del Paso 2)
  const [addressSuggestions, setAddressSuggestions] = useState([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const [showAddressDropdown, setShowAddressDropdown] = useState(false);
  const skipNextAddressFetchRef = useRef(false);

  // Estados específicos de Ubicación (Mapa Interactivo + GPS Real + Nominatim)
  const [locationMethod, setLocationMethod] = useState('pin'); // 'link' | 'pin'
  const [isLocationSynced, setIsLocationSynced] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [isGeocodingAddress, setIsGeocodingAddress] = useState(false);
  const [locationHint, setLocationHint] = useState('');

  const [formData, setFormData] = useState({
    // Paso 1: Identidad
    nombre: '',
    eslogan: '',
    localidadId: initialLocality?.id || 'carlos-paz',
    customLocalidadInput: '',
    customLocalidadSynced: null,
    categoriaId: availableCategories[0]?.id || 'gastronomia',
    customCategoria: '',
    direccion: '',
    horario: formatScheduleStateToString(DEFAULT_SCHEDULE_STATE),
    whatsapp: '',
    descripcion: '',
    // Paso 2: Ubicación & Fotos
    mapsLink: '',
    coordenadas: {
      lat: Number(initialLocality?.latCentro ?? -31.4241),
      lng: Number(initialLocality?.lngCentro ?? -64.4978)
    },
    fotos: []
  });

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errorMsg) setErrorMsg('');
  };

  // Devuelve nombre + provincia de la localidad actualmente seleccionada para acotar búsquedas
  const getActiveCityQueryLabel = () => {
    const selectedLoc = availableLocalities.find(
      (l) => l.id === formData.localidadId
    );
    if (formData.localidadId === 'other' && formData.customLocalidadSynced) {
      return `${formData.customLocalidadSynced.nombre}, ${
        formData.customLocalidadSynced.provincia || 'Argentina'
      }`;
    }
    return `${selectedLoc?.nombre || ''}, ${selectedLoc?.provincia || 'Argentina'}`;
  };

  // Formatea de forma limpia una dirección devuelta por OpenStreetMap Nominatim
  const formatNominatimAddress = (place) => {
    const addr = place?.address || {};
    const road =
      addr.road ||
      addr.pedestrian ||
      addr.footway ||
      addr.path ||
      addr.square ||
      place?.display_name?.split(',')[0] ||
      '';
    const house = addr.house_number ? ` ${addr.house_number}` : '';
    const city =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.suburb ||
      addr.municipality ||
      '';
    if (road && city) return `${road}${house}, ${city}`;
    if (road) return `${road}${house}`;
    return place?.display_name?.split(',').slice(0, 2).join(', ') || '';
  };

  // Buscador en vivo de direcciones mientras el comerciante escribe en el Paso 1
  useEffect(() => {
    const query = formData.direccion.trim();
    if (skipNextAddressFetchRef.current) {
      skipNextAddressFetchRef.current = false;
      return undefined;
    }
    if (query.length < 4 || step !== 1) {
      setAddressSuggestions([]);
      setIsSearchingAddress(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearchingAddress(true);
      try {
        const cityLabel = getActiveCityQueryLabel();
        const fullQuery = `${query}, ${cityLabel}, Argentina`;
        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=ar&limit=5&q=${encodeURIComponent(
          fullQuery
        )}`;
        const res = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: controller.signal
        });
        if (!res.ok) throw new Error('Error de red');
        const data = await res.json();
        if (Array.isArray(data)) {
          setAddressSuggestions(data);
          setShowAddressDropdown(true);
        }
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setAddressSuggestions([]);
        }
      } finally {
        setIsSearchingAddress(false);
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.direccion, formData.localidadId, formData.customLocalidadSynced, step]);

  const handleSelectAddressSuggestion = (place) => {
    const cleanAddress = formatNominatimAddress(place);
    const lat = Number(Number(place.lat).toFixed(5));
    const lng = Number(Number(place.lon).toFixed(5));
    skipNextAddressFetchRef.current = true;
    setFormData((prev) => ({
      ...prev,
      direccion: cleanAddress || prev.direccion,
      coordenadas: { lat, lng }
    }));
    setIsLocationSynced(true);
    setAddressSuggestions([]);
    setShowAddressDropdown(false);
    setLocationHint(
      'Dirección pre-ubicada desde el buscador. Podés arrastrar el pin dorado en el mapa para máxima exactitud.'
    );
    setErrorMsg('');
  };

  // Búsqueda REAL de nueva ciudad en Argentina usando OpenStreetMap Nominatim (gratis, sin tarjeta)
  const handleSearchCustomCity = async () => {
    const rawName = formData.customLocalidadInput.trim();
    if (!rawName) {
      setErrorMsg('Escribí el nombre de tu ciudad para buscar sus coordenadas.');
      return;
    }

    setIsSearchingCity(true);
    setCitySearchResults([]);
    setErrorMsg('');

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=ar&limit=5&q=${encodeURIComponent(
        rawName
      )}`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json' }
      });
      if (!res.ok) throw new Error('Error de red');
      const data = await res.json();

      if (!Array.isArray(data) || data.length === 0) {
        setErrorMsg(
          'No encontramos esa localidad en Argentina. Probá agregando el nombre de la provincia (ej: "Villa General Belgrano, Córdoba").'
        );
      } else {
        setCitySearchResults(data);
      }
    } catch {
      setErrorMsg(
        'No se pudo conectar con el buscador de ciudades. Verificá tu conexión e intentá nuevamente.'
      );
    } finally {
      setIsSearchingCity(false);
    }
  };

  const handleSelectCustomCity = (place) => {
    const addr = place.address || {};
    const nombre =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.municipality ||
      place.display_name?.split(',')[0] ||
      formData.customLocalidadInput.trim();
    const provincia = addr.state || 'Argentina';
    const lat = Number(Number(place.lat).toFixed(5));
    const lng = Number(Number(place.lon).toFixed(5));

    const resolved = { nombre, provincia, lat, lng };
    setFormData((prev) => ({
      ...prev,
      customLocalidadInput: nombre,
      customLocalidadSynced: resolved,
      coordenadas: { lat, lng }
    }));
    setCitySearchResults([]);
    setErrorMsg('');
  };

  // Extracción real de coordenadas desde enlaces de Google Maps (soporta @lat,lng, !3d!4d y ?q=/ll=/query=)
  const handleSyncMapsLink = () => {
    const link = formData.mapsLink.trim();
    if (!link || !/^https?:\/\//i.test(link)) {
      setErrorMsg('Pegá un link válido de Google Maps (que comience con https://).');
      return;
    }

    const pinDataMatch = link.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    const atMatch = link.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    const qMatch = link.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/);
    const coordsMatch = pinDataMatch || atMatch || qMatch;

    if (coordsMatch) {
      const lat = Number(Number(coordsMatch[1]).toFixed(5));
      const lng = Number(Number(coordsMatch[2]).toFixed(5));
      setFormData((prev) => ({
        ...prev,
        mapsLink: link,
        coordenadas: { lat, lng }
      }));
      setIsLocationSynced(true);
      setLocationHint(
        'Coordenadas extraídas del link. Verificá el pin dorado en el mapa debajo.'
      );
      setErrorMsg('');
    } else {
      setFormData((prev) => ({ ...prev, mapsLink: link }));
      setLocationHint(
        'Guardamos tu link de Google Maps. Como es un enlace corto, tocá el mapa debajo o usá "Ubicar dirección" para fijar el pin exacto.'
      );
      setErrorMsg('');
    }
  };

  // Detección real del GPS del celular (cuando el comerciante está en el local)
  const handleDetectGps = (fillAddressIfEmpty = false) => {
    if (!navigator.geolocation) {
      setErrorMsg(
        'Tu navegador no soporta detección GPS. Tocá o arrastrá el pin en el mapa.'
      );
      return;
    }
    setIsLocatingGps(true);
    setErrorMsg('');
    setLocationHint('');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));

        setFormData((prev) => ({
          ...prev,
          coordenadas: { lat, lng }
        }));
        setIsLocationSynced(true);
        setLocationHint(
          'Ubicación GPS detectada con precisión. En el mapa del Paso 2 podés ajustar el pin si hace falta.'
        );

        // Si se llamó desde Paso 1 (o la dirección estaba vacía), intentamos completar la calle gratis vía Nominatim reverse
        if (fillAddressIfEmpty || !formData.direccion.trim()) {
          try {
            const revUrl = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lng}`;
            const res = await fetch(revUrl, {
              headers: { Accept: 'application/json' }
            });
            if (res.ok) {
              const place = await res.json();
              const resolvedAddr = formatNominatimAddress(place);
              if (resolvedAddr) {
                skipNextAddressFetchRef.current = true;
                setFormData((prev) => ({
                  ...prev,
                  direccion: resolvedAddr,
                  coordenadas: { lat, lng }
                }));
              }
            }
          } catch {
            // Si reverse geocoding falla, igual quedan las coordenadas exactas guardadas
          }
        }

        setIsLocatingGps(false);
      },
      (err) => {
        setIsLocatingGps(false);
        if (err?.code === 1) {
          setErrorMsg(
            'Permiso de GPS denegado. Activá la ubicación o buscá tu calle manualmente.'
          );
        } else {
          setErrorMsg(
            'No se pudo obtener tu señal GPS. Buscá tu dirección o fijá el pin en el mapa.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Geocodificador gratuito con OpenStreetMap Nominatim a partir de la dirección cargada en Paso 1
  const handleGeocodeAddress = async ({ silentOnError = false } = {}) => {
    const cityLabel = getActiveCityQueryLabel();
    const fullQuery = `${formData.direccion.trim()}, ${cityLabel}, Argentina`;
    if (!formData.direccion.trim()) {
      if (!silentOnError) {
        setErrorMsg('Completá la dirección en el Paso 1 para buscarla en el mapa.');
      }
      return;
    }

    setIsGeocodingAddress(true);
    if (!silentOnError) setErrorMsg('');
    setLocationHint('');

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=ar&limit=1&q=${encodeURIComponent(
        fullQuery
      )}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('Error de red');
      const data = await res.json();

      if (Array.isArray(data) && data.length > 0) {
        const lat = Number(Number(data[0].lat).toFixed(5));
        const lng = Number(Number(data[0].lon).toFixed(5));
        setFormData((prev) => ({
          ...prev,
          coordenadas: { lat, lng }
        }));
        setIsLocationSynced(true);
        setLocationHint(
          'Dirección pre-ubicada en el mapa. Ajustá el pin dorado si hace falta mayor precisión.'
        );
      } else {
        setLocationHint(
          'No encontramos esa altura exacta. Hacé zoom en el mapa y tocá directamente la cuadra de tu local.'
        );
      }
    } catch {
      if (!silentOnError) {
        setErrorMsg(
          'No se pudo buscar la dirección ahora. Tocá directamente tu ubicación en el mapa.'
        );
      }
    } finally {
      setIsGeocodingAddress(false);
    }
  };

  // Pipeline Real Client-Side: Redimensiona a HD (1280px), convierte a .webp y sube a Supabase Storage
  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 4 - formData.fotos.length);
    const filesToUpload = files.slice(0, remainingSlots);
    if (filesToUpload.length === 0) return;

    setIsOptimizingPhotos(true);
    setErrorMsg('');

    try {
      const optimizedResults = await uploadMultipleOptimizedWebpImages(
        filesToUpload,
        'comercios-fotos'
      );
      const newUrls = optimizedResults.map((item) => item.url);

      const nextStats = { ...photoStats };
      optimizedResults.forEach((item) => {
        nextStats[item.url] = {
          optimizedSizeKb: item.optimizedSizeKb,
          originalSizeKb: item.originalSizeKb,
          savingsPercent: item.savingsPercent,
          width: item.width,
          height: item.height
        };
      });
      setPhotoStats(nextStats);

      setFormData((prev) => ({
        ...prev,
        fotos: [...prev.fotos, ...newUrls].slice(0, 4)
      }));
    } catch (err) {
      setErrorMsg(
        err?.message || 'No se pudo subir una de las imágenes seleccionadas.'
      );
    } finally {
      setIsOptimizingPhotos(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = (indexToRemove) => {
    setFormData((prev) => ({
      ...prev,
      fotos: prev.fotos.filter((_, idx) => idx !== indexToRemove)
    }));
  };

  const getCategoryIcon = (iconName) => {
    switch (iconName) {
      case 'Utensils':
        return <Utensils className="w-4 h-4" />;
      case 'Bed':
        return <Bed className="w-4 h-4" />;
      case 'Compass':
        return <Compass className="w-4 h-4" />;
      case 'Sparkles':
        return <Sparkles className="w-4 h-4" />;
      case 'Wine':
        return <Wine className="w-4 h-4" />;
      default:
        return <Tag className="w-4 h-4" />;
    }
  };

  const handleNextFromStep1 = (e) => {
    e.preventDefault();
    if (!formData.nombre.trim() || !formData.direccion.trim()) {
      setErrorMsg(
        'Por favor completá el nombre del local y la dirección exacta.'
      );
      return;
    }

    const parsedWa = parseArgentinaWhatsapp(formData.whatsapp);
    const waCheck = validateArgentinaWhatsapp(
      parsedWa.areaCode,
      parsedWa.localNumber
    );
    if (!waCheck.valid) {
      setErrorMsg(`WhatsApp comercial: ${waCheck.reason}`);
      return;
    }

    if (formData.localidadId === 'other' && !formData.customLocalidadSynced) {
      setErrorMsg(
        'Por favor buscá y seleccioná tu localidad de la lista para sincronizar sus coordenadas.'
      );
      return;
    }
    if (formData.categoriaId === 'other' && !formData.customCategoria.trim()) {
      setErrorMsg('Por favor indicá el nombre del rubro de tu comercio.');
      return;
    }

    setErrorMsg('');
    setShowAddressDropdown(false);
    setStep(2);

    // Si el comerciante escribió su dirección sin elegir sugerencia del desplegable,
    // pre-ubicamos automáticamente el mapa del Paso 2 con esa dirección
    if (!isLocationSynced) {
      handleGeocodeAddress({ silentOnError: true });
    }
  };

  const handleNextFromStep2 = async (e) => {
    e.preventDefault();
    if (!isLocationSynced) {
      setErrorMsg(
        'Por favor ubicá tu local en el mapa, activá el GPS o sincronizá tu link de Maps.'
      );
      return;
    }
    if (formData.fotos.length === 0) {
      setErrorMsg('Subí al menos 1 foto real de tu comercio para continuar.');
      return;
    }
    if (formData.fotos.some((u) => u.startsWith('blob:'))) {
      setErrorMsg(
        'Una de las fotos no terminó de guardarse en la nube. Quitala y volvé a subirla.'
      );
      return;
    }

    const selectedLoc = availableLocalities.find(
      (l) => l.id === formData.localidadId
    );
    const selectedCat = availableCategories.find(
      (c) => c.id === formData.categoriaId
    );

    const newBusinessPayload = {
      id: `comercio-${Date.now()}`,
      nombre: formData.nombre.trim(),
      eslogan: formData.eslogan.trim() || 'Comercio Adherido',
      localidadId:
        formData.localidadId === 'other'
          ? `custom-loc-${Date.now()}`
          : formData.localidadId,
      fallbackLocalityId: availableLocalities[0]?.id || 'carlos-paz',
      localidadNombre:
        formData.localidadId === 'other'
          ? `${formData.customLocalidadSynced?.nombre}, ${formData.customLocalidadSynced?.provincia}`
          : selectedLoc?.nombre,
      isNewLocalitySuggested: formData.localidadId === 'other',
      suggestedLocalityData:
        formData.localidadId === 'other' ? formData.customLocalidadSynced : null,
      categoriaId: formData.categoriaId,
      fallbackCategoryId: availableCategories[0]?.id || 'experiencias',
      categoriaNombre:
        formData.categoriaId === 'other'
          ? formData.customCategoria.trim()
          : selectedCat?.nombre,
      isNewCategorySuggested: formData.categoriaId === 'other',
      direccion: formData.direccion.trim(),
      horario: formData.horario.trim() || 'Consultar horarios',
      whatsapp: formData.whatsapp.trim(),
      descripcion: formData.descripcion.trim(),
      mapsLink: formData.mapsLink.trim(),
      coordenadas: formData.coordenadas,
      fotos: formData.fotos,
      promocionPrincipal: null,
      estado: 'pendiente',
      esPremium: false,
      rating: 5.0,
      reviewsCount: 0,
      distancia: 'Ubicado en zona',
      distanciaKm: 0.5,
      fechaSolicitud: new Date().toLocaleDateString('es-AR')
    };

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const res = onCompleteRegistration
        ? await onCompleteRegistration(newBusinessPayload)
        : { ok: true };

      if (res && res.ok === false) {
        setErrorMsg(
          `No se pudo enviar la solicitud a la base de datos: ${
            res.error || 'Revisá tu conexión e intentá nuevamente.'
          }`
        );
        return;
      }

      setStep(3);
    } catch {
      setErrorMsg('Ocurrió un error inesperado al enviar tu solicitud.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepsMeta = [
    { num: 1, label: 'Identidad del Local' },
    { num: 2, label: 'Ubicación y Fotos' }
  ];

  return (
    <div className="w-full min-h-screen bg-[#0B0B0E] text-[#F5F5F7] pb-12 overflow-x-hidden select-none animate-fadeIn">
      {/* Header Sticky Superior */}
      <header className="sticky top-0 z-30 bg-[#0B0B0E]/95 backdrop-blur-md px-5 pt-4 pb-4 border-b border-white/5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => (step === 2 ? setStep(1) : onBack && onBack())}
            className="w-10 h-10 rounded-full bg-[#141418] border border-white/10 hover:border-gold-border flex items-center justify-center text-gray-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex-1 text-center">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F5D77F] text-[9px] font-bold tracking-widest uppercase">
              <Store className="w-3 h-3" />
              ALTA DE COMERCIO • B2B
            </span>
          </div>

          <div className="w-10 shrink-0" />
        </div>

        {/* Título y Barra de Progreso de 2 Pasos */}
        {step <= 2 && (
          <div>
            <h1 className="font-serif text-2xl font-bold text-white tracking-wide">
              Registrá tu Comercio
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Completá estos 2 pasos para sumarte a la guía oficial
            </p>

            {/* Indicador de pasos */}
            <div className="grid grid-cols-2 gap-3 mt-4">
              {stepsMeta.map((s) => {
                const isDone = step > s.num;
                const isCurrent = step === s.num;
                return (
                  <div key={s.num} className="space-y-1.5">
                    <div
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        isCurrent
                          ? 'bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] shadow-[0_0_8px_rgba(212,175,55,0.5)]'
                          : isDone
                          ? 'bg-[#D4AF37]/70'
                          : 'bg-white/10'
                      }`}
                    />
                    <div className="flex items-center gap-1 text-[10px]">
                      {isDone ? (
                        <CheckCircle2 className="w-3 h-3 text-[#E5C07B]" />
                      ) : (
                        <span
                          className={`font-bold ${
                            isCurrent ? 'text-[#F5D77F]' : 'text-gray-500'
                          }`}
                        >
                          {s.num}.
                        </span>
                      )}
                      <span
                        className={
                          isCurrent
                            ? 'text-white font-semibold'
                            : isDone
                            ? 'text-[#E5C07B]'
                            : 'text-gray-500'
                        }
                      >
                        {s.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Contenido del Formulario */}
      <div className="px-5 pt-5">
        {step === 1 && (
          <form onSubmit={handleNextFromStep1} className="space-y-5 animate-fadeIn">
            {/* Tarjeta Principal de Datos */}
            <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 sm:p-5 space-y-4 shadow-lg">
              <div className="flex items-center gap-2 pb-2 border-b border-white/5">
                <Store className="w-4 h-4 text-[#E5C07B]" />
                <h2 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold">
                  1. Identidad del Local
                </h2>
              </div>

              {/* Nombre Comercial */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-gray-300 block">
                  Nombre comercial <span className="text-[#E5C07B]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.nombre}
                  onChange={(e) => handleChange('nombre', e.target.value)}
                  placeholder="Ej. Parrilla El Mirador"
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-2xl px-4 py-3 text-xs text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-[#D4AF37] transition-all"
                />
              </div>

              {/* Eslogan / Especialidad */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-gray-300 block">
                  Eslogan o especialidad corta
                </label>
                <input
                  type="text"
                  value={formData.eslogan}
                  onChange={(e) => handleChange('eslogan', e.target.value)}
                  placeholder="Ej. Restaurante • Vista al Lago • Parrilla"
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-2xl px-4 py-3 text-xs text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-[#D4AF37] transition-all"
                />
              </div>

              {/* Selector de Localidad Real desde Supabase + Buscador OpenStreetMap */}
              <div className="space-y-2">
                <label className="text-[11px] font-semibold text-gray-300 block">
                  Localidad / Destino <span className="text-[#E5C07B]">*</span>
                </label>
                <select
                  value={formData.localidadId}
                  onChange={(e) => {
                    const val = e.target.value;
                    const foundLoc = availableLocalities.find((l) => l.id === val);
                    setFormData((prev) => ({
                      ...prev,
                      localidadId: val,
                      coordenadas: foundLoc
                        ? {
                            lat: Number(foundLoc.latCentro),
                            lng: Number(foundLoc.lngCentro)
                          }
                        : prev.coordenadas
                    }));
                    setCitySearchResults([]);
                    if (errorMsg) setErrorMsg('');
                  }}
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-2xl px-4 py-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-[#D4AF37] transition-all cursor-pointer"
                >
                  {availableLocalities.map((loc) => (
                    <option
                      key={loc.id}
                      value={loc.id}
                      className="bg-[#141418] text-white"
                    >
                      {loc.nombre} ({loc.provincia || 'Argentina'})
                    </option>
                  ))}
                  <option
                    value="other"
                    className="bg-[#1C1A14] text-[#F5D77F] font-bold"
                  >
                    ➕ Mi ciudad no está en la lista (Sugerir nueva localidad)
                  </option>
                </select>

                {/* Panel Desplegable: Buscador Real de Localidades Argentinas (OpenStreetMap) */}
                {formData.localidadId === 'other' && (
                  <div className="bg-[#0B0B0E] border border-[#D4AF37]/40 rounded-2xl p-3.5 space-y-2.5 animate-fadeIn">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#F5D77F] flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5" />
                        <span>Buscar tu localidad en Argentina</span>
                      </span>
                      <span className="text-[9px] text-emerald-400 font-semibold">
                        GPS Real
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={formData.customLocalidadInput}
                        onChange={(e) => {
                          setFormData((prev) => ({
                            ...prev,
                            customLocalidadInput: e.target.value,
                            customLocalidadSynced: null
                          }));
                          if (errorMsg) setErrorMsg('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSearchCustomCity();
                          }
                        }}
                        placeholder="Ej. Villa General Belgrano, Bariloche..."
                        className="flex-1 bg-[#141418] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isSearchingCity}
                        onClick={handleSearchCustomCity}
                        className="px-3.5 py-2 rounded-xl bg-gold-gradient text-black font-bold text-xs cursor-pointer hover:brightness-105 transition-all shrink-0 flex items-center gap-1.5 disabled:opacity-60"
                      >
                        {isSearchingCity ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Search className="w-3.5 h-3.5" />
                        )}
                        <span>Buscar</span>
                      </button>
                    </div>

                    {/* Resultados reales de OpenStreetMap */}
                    {citySearchResults.length > 0 && (
                      <div className="rounded-xl bg-[#141418] border border-[#D4AF37]/40 divide-y divide-white/5 overflow-hidden">
                        {citySearchResults.map((place) => (
                          <button
                            key={place.place_id}
                            type="button"
                            onClick={() => handleSelectCustomCity(place)}
                            className="w-full px-3 py-2 text-left hover:bg-[#D4AF37]/15 transition-colors flex items-start gap-2 cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5 text-[#F5D77F] shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-white truncate">
                                {place.display_name}
                              </p>
                              <span className="text-[9px] font-mono text-gray-400">
                                {Number(place.lat).toFixed(4)},{' '}
                                {Number(place.lon).toFixed(4)}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Confirmación de Localidad Real Seleccionada */}
                    {formData.customLocalidadSynced && (
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Seleccionada: {formData.customLocalidadSynced.nombre},{' '}
                            {formData.customLocalidadSynced.provincia}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-400 pl-5">
                          GPS: {formData.customLocalidadSynced.lat},{' '}
                          {formData.customLocalidadSynced.lng} • Se habilitará al
                          aprobar tu local.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Selector Visual de Rubro / Categoría Real desde Supabase */}
              <div className="space-y-2">
                <label className="text-[11px] font-semibold text-gray-300 block">
                  Rubro principal <span className="text-[#E5C07B]">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {availableCategories.map((cat) => {
                    const isSelected = formData.categoriaId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleChange('categoriaId', cat.id)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#1F1C14] border-[#D4AF37] text-[#FAF6EE] shadow-[0_2px_10px_rgba(212,175,55,0.2)]'
                            : 'bg-[#0B0B0E] border-white/10 text-gray-400 hover:border-white/20 hover:text-white'
                        }`}
                      >
                        <div
                          className={`p-1.5 rounded-xl shrink-0 ${
                            isSelected
                              ? 'bg-gold-gradient text-black'
                              : 'bg-white/5 text-[#E5C07B]'
                          }`}
                        >
                          {getCategoryIcon(cat.icono)}
                        </div>
                        <span className="text-xs font-semibold truncate">
                          {cat.nombre}
                        </span>
                      </button>
                    );
                  })}

                  {/* Opción: Sugerir Otro Rubro */}
                  <button
                    type="button"
                    onClick={() => handleChange('categoriaId', 'other')}
                    className={`flex items-center gap-2.5 p-2.5 rounded-2xl border border-dashed text-left transition-all cursor-pointer ${
                      formData.categoriaId === 'other'
                        ? 'bg-[#1F1C14] border-[#D4AF37] text-[#FAF6EE] shadow-[0_2px_10px_rgba(212,175,55,0.2)]'
                        : 'bg-[#0B0B0E] border-[#D4AF37]/40 text-[#E5C07B] hover:border-[#D4AF37] hover:bg-[#1A1812]'
                    }`}
                  >
                    <div
                      className={`p-1.5 rounded-xl shrink-0 ${
                        formData.categoriaId === 'other'
                          ? 'bg-gold-gradient text-black'
                          : 'bg-[#D4AF37]/15 text-[#E5C07B]'
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-semibold truncate">
                      Otro rubro
                    </span>
                  </button>
                </div>

                {/* Panel Desplegable para Nuevo Rubro */}
                {formData.categoriaId === 'other' && (
                  <div className="bg-[#0B0B0E] border border-[#D4AF37]/40 rounded-2xl p-3.5 space-y-2 animate-fadeIn">
                    <label className="text-[11px] font-semibold text-[#F5D77F] block">
                      ¿Cuál es el rubro de tu local?{' '}
                      <span className="text-[#E5C07B]">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.customCategoria}
                      onChange={(e) =>
                        handleChange('customCategoria', e.target.value)
                      }
                      placeholder="Ej. Indumentaria, Heladería, Rent a Car..."
                      className="w-full bg-[#141418] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none"
                    />
                    <div className="flex items-start gap-1.5 text-[10px] text-gray-400 pt-0.5">
                      <Info className="w-3.5 h-3.5 text-[#E5C07B] shrink-0 mt-0.5" />
                      <span>
                        Nuestro equipo asignará el rubro oficial al aprobar tu local.
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Tarjeta de Contacto y Horarios */}
            <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 sm:p-5 space-y-5 shadow-lg">
              <div className="flex items-center gap-2 pb-2 border-b border-white/5">
                <Phone className="w-4 h-4 text-[#E5C07B]" />
                <h2 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold">
                  Contacto y Horarios
                </h2>
              </div>

              {/* Dirección Física con Buscador en Tiempo Real + GPS */}
              <div className="space-y-2 relative">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-semibold text-gray-300 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#E5C07B]" />
                    <span>
                      Dirección exacta <span className="text-[#E5C07B]">*</span>
                    </span>
                  </label>
                  {isLocationSynced && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-bold text-emerald-400">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      Pre-ubicada en mapa
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      required
                      value={formData.direccion}
                      onFocus={() => {
                        if (addressSuggestions.length > 0) {
                          setShowAddressDropdown(true);
                        }
                      }}
                      onChange={(e) => {
                        handleChange('direccion', e.target.value);
                        setIsLocationSynced(false);
                      }}
                      placeholder="Escribí calle y altura (ej. Av. San Martín 340)"
                      className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-2xl pl-4 pr-9 py-3 text-xs text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-[#D4AF37] transition-all"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none">
                      {isSearchingAddress ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5C07B]" />
                      ) : (
                        <Search className="w-3.5 h-3.5" />
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isLocatingGps}
                    onClick={() => handleDetectGps(true)}
                    title="Detectar mi calle y coordenadas con GPS"
                    className="px-3 rounded-2xl bg-[#1C1A14] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-[#F5D77F] text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-all disabled:opacity-60"
                  >
                    {isLocatingGps ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Navigation className="w-3.5 h-3.5" />
                    )}
                    <span>GPS</span>
                  </button>
                </div>

                {/* Desplegable de sugerencias reales en tiempo real */}
                {showAddressDropdown && addressSuggestions.length > 0 && (
                  <div className="bg-[#0E0E13] border border-[#D4AF37]/40 rounded-2xl p-1.5 space-y-1 shadow-2xl max-h-52 overflow-y-auto animate-fadeIn">
                    <div className="flex items-center justify-between px-2 py-1">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#C9A66B]">
                        Tocá tu dirección para pre-ubicar el mapa
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAddressDropdown(false)}
                        className="text-gray-500 hover:text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    {addressSuggestions.map((place, idx) => (
                      <button
                        key={place.place_id || idx}
                        type="button"
                        onClick={() => handleSelectAddressSuggestion(place)}
                        className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-[#1C1A14] transition-colors flex items-start gap-2 cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#E5C07B] shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-white truncate">
                            {formatNominatimAddress(place)}
                          </div>
                          <div className="text-[10px] text-gray-500 truncate">
                            {place.display_name}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                <p className="text-[10px] text-gray-500 leading-snug">
                  Al elegir una sugerencia o usar GPS, el mapa del Paso 2 ya aparece centrado en tu local para que ajustes el pin con exactitud.
                </p>
              </div>

              {/* Horarios de Atención Estandarizados (2 bloques fijos) */}
              <ScheduleBuilderInput
                value={formData.horario}
                onChange={(formattedSchedule) =>
                  handleChange('horario', formattedSchedule)
                }
              />

              {/* WhatsApp Comercial Estandarizado (+54 9 + Cód. Área + Número) */}
              <WhatsappInput
                value={formData.whatsapp}
                onChange={(formattedWhatsapp) =>
                  handleChange('whatsapp', formattedWhatsapp)
                }
              />

              {/* Descripción */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-gray-300 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-[#E5C07B]" />
                  <span>Descripción para los turistas</span>
                </label>
                <textarea
                  rows={3}
                  value={formData.descripcion}
                  onChange={(e) => handleChange('descripcion', e.target.value)}
                  placeholder="Contanos qué hace especial a tu comercio, platos recomendados, servicios..."
                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-2xl px-4 py-3 text-xs text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-[#D4AF37] transition-all resize-none"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 text-center">
                {errorMsg}
              </div>
            )}

            {/* Botón Siguiente */}
            <button
              type="submit"
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] font-bold text-sm tracking-wide uppercase flex items-center justify-center gap-2 shadow-gold-glow hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
            >
              <span>Continuar: Ubicación y Fotos</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </form>
        )}

        {/* PASO 2: Ubicación y Galería de Fotos */}
        {step === 2 && (
          <form onSubmit={handleNextFromStep2} className="space-y-5 animate-fadeIn">
            {/* Tarjeta 1: Sincronización de Ubicación */}
            <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 sm:p-5 space-y-4 shadow-lg">
              <div className="flex items-center justify-between pb-2 border-b border-white/5">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#E5C07B]" />
                  <h2 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold">
                    2. Ubicación Exacta en Mapa
                  </h2>
                </div>
                {isLocationSynced && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-400">
                    ✓ Sincronizado
                  </span>
                )}
              </div>

              {/* Switcher de Método: GPS / Pin Manual vs Link Google Maps */}
              <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#0B0B0E] border border-white/10">
                <button
                  type="button"
                  onClick={() => setLocationMethod('pin')}
                  className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    locationMethod === 'pin'
                      ? 'bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] shadow-sm'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>GPS / Pin Manual</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLocationMethod('link')}
                  className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    locationMethod === 'link'
                      ? 'bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] shadow-sm'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Link Google Maps</span>
                </button>
              </div>

              {locationMethod === 'link' ? (
                <div className="space-y-2.5 animate-fadeIn">
                  <label className="text-[11px] text-gray-300 block">
                    Pegá el enlace compartido desde Google Maps:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={formData.mapsLink}
                      onChange={(e) => {
                        handleChange('mapsLink', e.target.value);
                        setLocationHint('');
                      }}
                      placeholder="https://www.google.com/maps/..."
                      className="flex-1 bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSyncMapsLink}
                      className="px-3.5 py-2.5 rounded-xl bg-gold-gradient text-black font-bold text-xs cursor-pointer hover:brightness-105 transition-all shrink-0"
                    >
                      Extraer
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 animate-fadeIn">
                  <button
                    type="button"
                    disabled={isLocatingGps}
                    onClick={() => handleDetectGps(false)}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#0B0B0E] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-[11px] font-semibold text-[#F5D77F] flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-60"
                  >
                    {isLocatingGps ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <Navigation className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {isLocatingGps ? 'Detectando GPS...' : 'Usar mi GPS actual'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isGeocodingAddress}
                    onClick={() => handleGeocodeAddress()}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#0B0B0E] border border-white/15 hover:border-[#D4AF37]/60 text-[11px] font-semibold text-gray-200 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-60"
                  >
                    {isGeocodingAddress ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <Search className="w-3.5 h-3.5 text-[#E5C07B] shrink-0" />
                    )}
                    <span>
                      {isGeocodingAddress ? 'Buscando calle...' : 'Ubicar mi dirección'}
                    </span>
                  </button>
                </div>
              )}

              {locationHint && (
                <div className="p-2.5 rounded-xl bg-[#1C1A14] border border-[#D4AF37]/40 text-[11px] text-[#F5D77F] leading-snug animate-fadeIn">
                  {locationHint}
                </div>
              )}

              {/* Mapa Interactivo Real Leaflet (Dark Gold + Satélite) con Pin Arrastrable */}
              <LeafletLocationPicker
                coords={formData.coordenadas}
                label={formData.nombre || 'Tu Comercio'}
                isSynced={isLocationSynced}
                onSelectCoords={(nextCoords) => {
                  setFormData((prev) => ({
                    ...prev,
                    coordenadas: nextCoords
                  }));
                  setIsLocationSynced(true);
                  if (errorMsg) setErrorMsg('');
                }}
              />
            </div>

            {/* Tarjeta 2: Galería de Fotos HD (.webp) */}
            <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 sm:p-5 space-y-4 shadow-lg">
              <div className="flex items-center justify-between pb-2 border-b border-white/5">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#E5C07B]" />
                  <h2 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold">
                    Galería de Fotos ({formData.fotos.length}/4)
                  </h2>
                </div>
                <span className="text-[10px] text-gray-400">
                  Mínimo 1 foto real
                </span>
              </div>

              {/* Grilla de Previsualización de Fotos */}
              {formData.fotos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {formData.fotos.map((fotoUrl, idx) => (
                    <div
                      key={idx}
                      className="relative aspect-square rounded-2xl overflow-hidden border border-white/10 bg-[#0B0B0E] group"
                    >
                      <img
                        src={fotoUrl}
                        alt={`Foto ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[8px] font-bold text-emerald-400 border border-emerald-500/30">
                        {photoStats[fotoUrl]
                          ? `.WEBP HD • ${photoStats[fotoUrl].optimizedSizeKb} KB${
                              photoStats[fotoUrl].savingsPercent > 0
                                ? ` (-${photoStats[fotoUrl].savingsPercent}%)`
                                : ''
                            }`
                          : '.WEBP HD'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(idx)}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 border border-white/20 flex items-center justify-center text-white hover:text-red-400 transition-colors cursor-pointer"
                        title="Quitar foto"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Zona de Subida de Imágenes */}
              {formData.fotos.length < 4 && (
                <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border border-dashed border-[#D4AF37]/40 bg-[#0B0B0E] hover:bg-[#181610] hover:border-[#D4AF37] transition-all cursor-pointer text-center">
                  <div className="w-10 h-10 rounded-full bg-[#D4AF37]/15 flex items-center justify-center text-[#E5C07B]">
                    {isOptimizingPhotos ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Upload className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {isOptimizingPhotos
                        ? 'Optimizando y subiendo en .webp HD...'
                        : 'Subir fotos reales desde tu dispositivo'}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      Conversión automática a .webp HD (hasta 4 imágenes)
                    </p>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={isOptimizingPhotos}
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 text-center">
                {errorMsg}
              </div>
            )}

            {/* Botones de Navegación */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setErrorMsg('');
                  setStep(1);
                }}
                className="col-span-1 py-4 rounded-2xl bg-[#141418] border border-white/10 hover:border-white/20 text-xs font-bold text-gray-300 hover:text-white cursor-pointer transition-all"
              >
                ← Atrás
              </button>
              <button
                type="submit"
                disabled={isSubmitting || isOptimizingPhotos}
                className="col-span-2 py-4 rounded-2xl bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] font-bold text-xs sm:text-sm tracking-wide uppercase flex items-center justify-center gap-2 shadow-gold-glow hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Enviando solicitud...</span>
                  </>
                ) : (
                  <>
                    <span>Enviar Local a Revisión</span>
                    <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* PASO 3: Pantalla Final de Confirmación — Estado "Pendiente de Revisión" */}
        {step === 3 && (
          <div className="space-y-5 animate-fadeIn pt-2">
            {/* Tarjeta Hero de Confirmación */}
            <div className="relative bg-gradient-to-b from-[#1C1A14] via-[#141418] to-[#121216] border border-gold-border/60 rounded-3xl p-6 text-center space-y-4 shadow-[0_16px_40px_rgba(0,0,0,0.8)] overflow-hidden">
              <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-48 h-48 bg-[#D4AF37]/10 rounded-full blur-3xl pointer-events-none" />

              {/* Ícono Central de Revisión */}
              <div className="relative mx-auto w-20 h-20 rounded-full bg-[#D4AF37]/15 border-2 border-[#D4AF37]/60 flex items-center justify-center text-[#F5D77F] shadow-[0_0_25px_rgba(212,175,55,0.3)]">
                <Clock className="w-9 h-9 stroke-[1.8]" />
                <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#0B0B0E] border border-[#D4AF37] flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                </span>
              </div>

              {/* Badge de Estado */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[10px] font-extrabold tracking-widest uppercase">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <span>ESTADO: PENDIENTE DE REVISIÓN</span>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-serif text-2xl font-bold text-white">
                  ¡Recibimos tu comercio!
                </h2>
                <p className="text-xs text-gray-300 max-w-[300px] mx-auto leading-relaxed">
                  La ficha de <strong className="text-[#F5D77F]">{formData.nombre}</strong> fue guardada y enviada a nuestro equipo de moderación. No se publicará hasta ser verificada.
                </p>
              </div>
            </div>

            {/* Tarjeta de Resumen de la Solicitud */}
            <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 sm:p-5 space-y-3 shadow-lg">
              <h3 className="text-[11px] uppercase tracking-wider text-[#C9A66B] font-bold pb-2 border-b border-white/5">
                Resumen de Solicitud
              </h3>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-400">Localidad / Destino:</span>
                  <span className="text-white font-semibold text-right">
                    {formData.localidadId === 'other'
                      ? `${formData.customLocalidadSynced?.nombre} (Nueva)`
                      : availableLocalities.find((l) => l.id === formData.localidadId)
                          ?.nombre}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-400">Rubro:</span>
                  <span className="text-white font-semibold text-right">
                    {formData.categoriaId === 'other'
                      ? `${formData.customCategoria} (A asignar)`
                      : availableCategories.find((c) => c.id === formData.categoriaId)
                          ?.nombre}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-400">Ubicación GPS:</span>
                  <span className="text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {formData.coordenadas.lat}, {formData.coordenadas.lng}
                    </span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-400">Galería HD:</span>
                  <span className="text-white font-semibold">
                    {formData.fotos.length}{' '}
                    {formData.fotos.length === 1 ? 'imagen .webp' : 'imágenes .webp'}
                  </span>
                </div>
              </div>
            </div>

            {/* Próximos Pasos */}
            <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 sm:p-5 space-y-3">
              <h3 className="text-[11px] uppercase tracking-wider text-[#C9A66B] font-bold">
                ¿Qué sigue ahora?
              </h3>
              <ul className="space-y-2.5 text-xs text-gray-300">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 text-[#F5D77F] text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Validamos la dirección, ubicación en el mapa y datos comerciales.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 text-[#F5D77F] text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Si sugeriste una ciudad o rubro nuevo, los activaremos oficialmente al aprobar tu local.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 text-[#F5D77F] text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Una vez aprobado, se habilitará automáticamente tu <strong className="text-white">Panel de Comercio</strong> en tu Perfil para crear cupones QR y ver métricas.
                  </span>
                </li>
              </ul>
            </div>

            {/* Botón Principal de Regreso */}
            <button
              type="button"
              onClick={() => onBack && onBack()}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] font-bold text-sm tracking-wide uppercase flex items-center justify-center gap-2 shadow-gold-glow hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
            >
              <span>Volver a la App</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
