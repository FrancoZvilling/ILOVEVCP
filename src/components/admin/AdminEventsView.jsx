import React, { useState, useRef } from 'react';
import {
  Calendar,
  Plus,
  Sparkles,
  MapPin,
  Clock,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Trash2,
  X,
  Music,
  Theater,
  Trophy,
  Utensils,
  Upload,
  Pencil,
  Save,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { uploadOptimizedWebpImage } from '../../services/storageService';

const EVENT_CATEGORIES = [
  { id: 'musica', label: 'Música & Festivales', shortLabel: 'Música', icon: Music },
  { id: 'teatro', label: 'Teatro & Espectáculos', shortLabel: 'Teatro', icon: Theater },
  { id: 'deportes', label: 'Deportes & Aventura', shortLabel: 'Deportes', icon: Trophy },
  { id: 'gastronomia', label: 'Feria Gastronómica', shortLabel: 'Ferias', icon: Utensils }
];

const QUICK_EVENT_COVERS = [
  {
    label: 'Recital / Sunset',
    url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80'
  },
  {
    label: 'Gala de Teatro',
    url: 'https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=1000&q=80'
  },
  {
    label: 'Feria Gastronómica',
    url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1000&q=80'
  },
  {
    label: 'Maratón / Deporte',
    url: 'https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=1000&q=80'
  }
];

function createEmptyEventForm(defaultLocalityId = 'carlos-paz') {
  return {
    titulo: '',
    subtitulo: '',
    categoria: 'musica',
    localidadId: defaultLocalityId,
    fecha: '',
    dia: '',
    mes: '',
    hora: '',
    lugar: '',
    direccion: '',
    esDestacado: true,
    esGratuito: true,
    precioLabel: 'Entrada Libre y Gratuita',
    organizador: '',
    descripcion: '',
    imagen: QUICK_EVENT_COVERS[0].url
  };
}

export default function AdminEventsView({
  events = [],
  localities = [],
  onCreateEvent,
  onUpdateEvent,
  onToggleEventFeatured,
  onToggleEventActive,
  onDeleteEvent
}) {
  const defaultLocId = localities[0]?.id || 'carlos-paz';

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [localityFilter, setLocalityFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [isUploadingImg, setIsUploadingImg] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState(null);
  const [eventForm, setEventForm] = useState(() => createEmptyEventForm(defaultLocId));

  const formRef = useRef(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const featuredCount = events.filter((e) => e.esDestacado).length;
  const activeCount = events.filter((e) => e.activo !== false).length;

  const filteredEvents = events.filter((e) => {
    const matchesCat =
      selectedCategory === 'all' || e.categoria === selectedCategory;
    const matchesLoc =
      localityFilter === 'all' || e.localidadId === localityFilter;
    return matchesCat && matchesLoc;
  });

  const getLocalityName = (locId) => {
    return localities.find((l) => l.id === locId)?.nombre || 'Sin localidad';
  };

  const handleOpenCreateForm = () => {
    if (showForm && !editingEventId) {
      setShowForm(false);
      return;
    }
    setEditingEventId(null);
    setEventForm(createEmptyEventForm(defaultLocId));
    setShowForm(true);
  };

  const handleStartEditEvent = (evento) => {
    setConfirmDeleteId(null);
    setEditingEventId(evento.id);
    setEventForm({
      titulo: evento.titulo || '',
      subtitulo: evento.subtitulo || '',
      categoria: evento.categoria || 'musica',
      localidadId: evento.localidadId || defaultLocId,
      fecha: evento.fecha || '',
      dia: evento.fechaCorta?.dia || '',
      mes: evento.fechaCorta?.mes || '',
      hora: evento.hora || '',
      lugar: evento.lugar || '',
      direccion: evento.direccion || '',
      esDestacado: Boolean(evento.esDestacado),
      esGratuito: evento.esGratuito !== false,
      precioLabel:
        evento.precioLabel ||
        (evento.esGratuito !== false ? 'Entrada Libre y Gratuita' : ''),
      organizador: evento.organizador || '',
      descripcion: evento.descripcion || '',
      imagen: evento.imagen || QUICK_EVENT_COVERS[0].url
    });
    setShowForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (!eventForm.titulo.trim() || !eventForm.fecha.trim() || !eventForm.lugar.trim()) {
      showToast('Completá al menos Título, Fecha y Lugar del evento', 'error');
      return;
    }

    if (eventForm.imagen?.startsWith('blob:')) {
      showToast(
        'La imagen no se subió a la nube. Volvé a seleccionarla antes de publicar.',
        'error'
      );
      return;
    }

    const catObj =
      EVENT_CATEGORIES.find((c) => c.id === eventForm.categoria) ||
      EVENT_CATEGORIES[0];
    const selectedLoc =
      localities.find((l) => l.id === eventForm.localidadId) || localities[0];

    const existingEvent = editingEventId
      ? events.find((ev) => ev.id === editingEventId)
      : null;

    const payload = {
      id: editingEventId || `evento-${Date.now()}`,
      localidadId: eventForm.localidadId || defaultLocId,
      titulo: eventForm.titulo.trim(),
      subtitulo:
        eventForm.subtitulo.trim() || `${catObj.label} • Agenda Oficial`,
      categoria: eventForm.categoria,
      categoriaLabel: catObj.label,
      fecha: eventForm.fecha.trim(),
      fechaCorta: {
        dia: (eventForm.dia.trim() || '01').padStart(2, '0').slice(0, 2),
        mes: (eventForm.mes.trim() || 'MES').toUpperCase().slice(0, 3)
      },
      hora: eventForm.hora.trim() || 'A confirmar',
      lugar: eventForm.lugar.trim(),
      direccion:
        eventForm.direccion.trim() ||
        `${eventForm.lugar.trim()}, ${selectedLoc?.nombre || ''}`.trim(),
      coordenadas: {
        lat: Number(selectedLoc?.latCentro ?? -31.4215),
        lng: Number(selectedLoc?.lngCentro ?? -64.4985)
      },
      esDestacado: Boolean(eventForm.esDestacado),
      esGratuito: Boolean(eventForm.esGratuito),
      precioLabel: eventForm.esGratuito
        ? 'Entrada Libre y Gratuita'
        : eventForm.precioLabel.trim() || 'Consultar valor de entrada',
      organizador:
        eventForm.organizador.trim() || 'Secretaría de Turismo y Cultura',
      descripcion:
        eventForm.descripcion.trim() ||
        'Evento oficial de la agenda turística y cultural.',
      imagen: eventForm.imagen || QUICK_EVENT_COVERS[0].url,
      tags: [
        catObj.shortLabel,
        eventForm.esGratuito ? 'Gratuito' : 'Con Entrada',
        'Agenda Oficial'
      ],
      activo: existingEvent ? existingEvent.activo !== false : true
    };

    setIsSubmitting(true);
    try {
      const res = editingEventId
        ? onUpdateEvent
          ? await onUpdateEvent(editingEventId, payload)
          : { ok: true }
        : onCreateEvent
        ? await onCreateEvent(payload)
        : { ok: true };

      if (res && res.ok === false) {
        showToast(
          `Error al guardar el evento: ${res.error || 'Verificá tu conexión'}`,
          'error'
        );
        return;
      }

      showToast(
        editingEventId
          ? `Evento "${payload.titulo}" actualizado en vivo`
          : `Evento "${payload.titulo}" publicado en la cartelera`
      );
      setEditingEventId(null);
      setEventForm(createEmptyEventForm(defaultLocId));
      setShowForm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDeleteEvent = async (evento) => {
    const res = onDeleteEvent ? await onDeleteEvent(evento.id) : { ok: true };
    setConfirmDeleteId(null);
    if (res && res.ok === false) {
      showToast(`No se pudo eliminar: ${res.error || 'Error de servidor'}`, 'error');
      return;
    }
    showToast(`Evento "${evento.titulo}" eliminado de la agenda`);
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

      {/* 1. Resumen Rápido de Cartelera Cultural */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="p-3 rounded-2xl bg-[#141418] border border-white/5 text-center">
          <span className="text-[10px] text-gray-400 uppercase tracking-wider block">
            En Agenda
          </span>
          <span className="font-serif text-xl font-bold text-white mt-0.5 block">
            {events.length}
          </span>
        </div>

        <div className="p-3 rounded-2xl bg-gradient-to-br from-[#221E14] to-[#141418] border border-gold-border/60 text-center">
          <span className="text-[10px] text-[#E5C07B] uppercase tracking-wider font-bold block">
            ★ Destacados
          </span>
          <span className="font-serif text-xl font-bold text-[#F5D77F] mt-0.5 block">
            {featuredCount}
          </span>
        </div>

        <div className="p-3 rounded-2xl bg-[#141418] border border-white/5 text-center">
          <span className="text-[10px] text-gray-400 uppercase tracking-wider block">
            Públicos
          </span>
          <span className="font-serif text-xl font-bold text-emerald-400 mt-0.5 block">
            {activeCount}
          </span>
        </div>
      </div>

      {/* 2. Cabecera y Botón + Publicar Evento */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-base font-bold text-white flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[#E5C07B]" />
            <span>Cartelera Municipal</span>
          </h2>
          <p className="text-[11px] text-gray-400">
            Sincronizada en tiempo real con la pestaña Eventos del Turista
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreateForm}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
            showForm && !editingEventId
              ? 'bg-white/10 text-gray-300 border border-white/15'
              : 'bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] shadow-gold-glow/30'
          }`}
        >
          {showForm && !editingEventId ? (
            <>
              <X className="w-3.5 h-3.5" />
              <span>Cerrar</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Nuevo Evento</span>
            </>
          )}
        </button>
      </div>

      {/* 3. Formulario Plegable: Crear o Editar Evento Municipal */}
      {showForm && (
        <form
          ref={formRef}
          onSubmit={handleSubmitForm}
          className="p-4 rounded-3xl bg-gradient-to-b from-[#1A1813] to-[#141418] border border-[#D4AF37]/60 space-y-3.5 shadow-gold-glow/20 animate-fadeIn"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#F5D77F]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#F5D77F]">
                {editingEventId
                  ? 'Editar Evento Publicado'
                  : 'Publicar Nuevo Evento o Noticia'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingEventId(null);
              }}
              className="text-gray-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="col-span-2">
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Título del Evento *
              </label>
              <input
                type="text"
                required
                placeholder="Ej: Fiesta Nacional de la Primavera"
                value={eventForm.titulo}
                onChange={(e) =>
                  setEventForm({ ...eventForm, titulo: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="col-span-2">
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Subtítulo / Destacado breve
              </label>
              <input
                type="text"
                placeholder="Ej: Bandas en vivo, food trucks y cierre con DJ"
                value={eventForm.subtitulo}
                onChange={(e) =>
                  setEventForm({ ...eventForm, subtitulo: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Categoría Cultural
              </label>
              <select
                value={eventForm.categoria}
                onChange={(e) =>
                  setEventForm({ ...eventForm, categoria: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              >
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id} className="bg-[#141418]">
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Localidad
              </label>
              <select
                value={eventForm.localidadId}
                onChange={(e) =>
                  setEventForm({ ...eventForm, localidadId: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              >
                {localities.map((loc) => (
                  <option key={loc.id} value={loc.id} className="bg-[#141418]">
                    {loc.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Fecha Visible *
              </label>
              <input
                type="text"
                required
                placeholder="Ej: Sábado 14 Dic"
                value={eventForm.fecha}
                onChange={(e) =>
                  setEventForm({ ...eventForm, fecha: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                  Día (N°)
                </label>
                <input
                  type="text"
                  maxLength={2}
                  placeholder="14"
                  value={eventForm.dia}
                  onChange={(e) =>
                    setEventForm({ ...eventForm, dia: e.target.value })
                  }
                  className="w-full px-2.5 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white text-center font-bold focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                  Mes (3 let)
                </label>
                <input
                  type="text"
                  maxLength={3}
                  placeholder="DIC"
                  value={eventForm.mes}
                  onChange={(e) =>
                    setEventForm({
                      ...eventForm,
                      mes: e.target.value.toUpperCase()
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white text-center font-bold uppercase focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Horario
              </label>
              <input
                type="text"
                placeholder="Ej: 20:30 hs"
                value={eventForm.hora}
                onChange={(e) =>
                  setEventForm({ ...eventForm, hora: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Predio / Lugar *
              </label>
              <input
                type="text"
                required
                placeholder="Ej: Parque de Asistencia"
                value={eventForm.lugar}
                onChange={(e) =>
                  setEventForm({ ...eventForm, lugar: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Dirección exacta
              </label>
              <input
                type="text"
                placeholder="Ej: Av. Costanera Illia 500"
                value={eventForm.direccion}
                onChange={(e) =>
                  setEventForm({ ...eventForm, direccion: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Organizador
              </label>
              <input
                type="text"
                placeholder="Ej: Secretaría de Turismo"
                value={eventForm.organizador}
                onChange={(e) =>
                  setEventForm({ ...eventForm, organizador: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="col-span-2">
              <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                Descripción para el Turista
              </label>
              <textarea
                rows={2}
                placeholder="Describí los artistas, actividades o beneficios del evento..."
                value={eventForm.descripcion}
                onChange={(e) =>
                  setEventForm({ ...eventForm, descripcion: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37] resize-none"
              />
            </div>

            {/* Vista Previa + Subida Real de Imagen de Portada (.webp HD a Supabase Storage) */}
            <div className="col-span-2 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-gray-400 uppercase font-semibold">
                  Foto de Portada (.webp HD):
                </span>
                <label className="px-2.5 py-1 rounded-xl bg-[#221D12] border border-[#D4AF37]/50 hover:border-[#D4AF37] text-[10px] font-bold text-[#F5D77F] flex items-center gap-1 cursor-pointer transition-all">
                  {isUploadingImg ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Upload className="w-3 h-3" />
                  )}
                  <span>
                    {isUploadingImg ? 'Subiendo...' : 'Subir desde dispositivo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isUploadingImg}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setIsUploadingImg(true);
                      try {
                        const result = await uploadOptimizedWebpImage(
                          file,
                          'eventos-fotos'
                        );
                        setEventForm((prev) => ({ ...prev, imagen: result.url }));
                        showToast(
                          `Imagen subida en .WEBP HD (${result.optimizedSizeKb} KB${
                            result.savingsPercent > 0
                              ? ` • -${result.savingsPercent}%`
                              : ''
                          })`
                        );
                      } catch (err) {
                        showToast(
                          err?.message || 'No se pudo subir la imagen seleccionada',
                          'error'
                        );
                      } finally {
                        setIsUploadingImg(false);
                        e.target.value = '';
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Vista previa en vivo de la portada actual */}
              {eventForm.imagen && (
                <div className="relative h-28 w-full rounded-2xl overflow-hidden border border-white/10 bg-[#0B0B0E]">
                  <img
                    src={eventForm.imagen}
                    alt="Vista previa portada"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1.5 right-2 px-2 py-0.5 rounded-md bg-black/75 text-[9px] text-[#F5D77F] font-semibold">
                    Vista previa portada
                  </span>
                </div>
              )}

              <div className="flex gap-1.5 overflow-x-auto pt-1 pb-1.5 scrollbar-none">
                {QUICK_EVENT_COVERS.map((img) => (
                  <button
                    key={img.label}
                    type="button"
                    onClick={() =>
                      setEventForm({ ...eventForm, imagen: img.url })
                    }
                    className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[10px] font-semibold transition-all cursor-pointer border ${
                      eventForm.imagen === img.url
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F5D77F]'
                        : 'bg-[#0B0B0E] border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >
                    {img.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Switches de Modalidad (Gratuito y Destacado Municipal) */}
            <div className="col-span-2 grid grid-cols-2 gap-2 pt-1">
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#0B0B0E] border border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={eventForm.esGratuito}
                  onChange={(e) =>
                    setEventForm({
                      ...eventForm,
                      esGratuito: e.target.checked,
                      precioLabel: e.target.checked
                        ? 'Entrada Libre y Gratuita'
                        : eventForm.precioLabel === 'Entrada Libre y Gratuita'
                        ? ''
                        : eventForm.precioLabel
                    })
                  }
                  className="accent-[#D4AF37] w-3.5 h-3.5"
                />
                <span className="text-[11px] font-semibold text-gray-200">
                  Entrada Gratuita
                </span>
              </label>

              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#221D12]/80 border border-[#D4AF37]/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={eventForm.esDestacado}
                  onChange={(e) =>
                    setEventForm({ ...eventForm, esDestacado: e.target.checked })
                  }
                  className="accent-[#D4AF37] w-3.5 h-3.5"
                />
                <span className="text-[11px] font-bold text-[#F5D77F]">
                  🌿 Destacado Municipal
                </span>
              </label>
            </div>

            {/* Campo Precio / Beneficio solo cuando no es gratuito */}
            {!eventForm.esGratuito && (
              <div className="col-span-2">
                <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                  Texto de Entrada o Beneficio
                </label>
                <input
                  type="text"
                  placeholder="Ej: Entradas desde $5.000 • 20% OFF con la app"
                  value={eventForm.precioLabel}
                  onChange={(e) =>
                    setEventForm({ ...eventForm, precioLabel: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-[#D4AF37]/40 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isUploadingImg || isSubmitting}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] text-xs font-extrabold uppercase tracking-wider shadow-gold-glow/30 cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {editingEventId ? (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>
                  {isSubmitting ? 'Guardando...' : 'Guardar Cambios del Evento'}
                </span>
              </>
            ) : (
              <span>
                {isSubmitting ? 'Publicando...' : 'Publicar Evento en Cartelera'}
              </span>
            )}
          </button>
        </form>
      )}

      {/* 4. Filtro por Localidad (si hay más de 1) y Píldoras por Categoría */}
      <div className="space-y-2">
        {localities.length > 1 && (
          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-[#E5C07B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={localityFilter}
              onChange={(e) => setLocalityFilter(e.target.value)}
              className="w-full bg-[#141418] border border-white/10 focus:border-[#D4AF37] rounded-2xl pl-8 pr-3 py-2 text-xs text-white font-semibold focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#141418]">
                Todas las localidades ({events.length})
              </option>
              {localities.map((loc) => (
                <option key={loc.id} value={loc.id} className="bg-[#141418]">
                  {loc.nombre}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex gap-1.5 overflow-x-auto pt-1 pb-1.5 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] font-bold'
                : 'bg-[#141418] border border-white/10 text-gray-400 hover:text-white'
            }`}
          >
            Todos ({events.length})
          </button>
          {EVENT_CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] font-bold'
                    : 'bg-[#141418] border border-white/10 text-gray-400 hover:text-white'
                }`}
              >
                {cat.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Tarjetas de Eventos o Estado Vacío Limpio */}
      <div className="space-y-3.5">
        {filteredEvents.length === 0 ? (
          <div className="py-12 px-6 text-center bg-[#141418] border border-white/5 rounded-3xl space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#E5C07B] mx-auto">
              <Calendar className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-sm text-white">
              No hay eventos publicados en esta vista
            </h4>
            <p className="text-xs text-gray-400 max-w-[250px] mx-auto leading-relaxed">
              Tocá <strong>+ Nuevo Evento</strong> arriba para cargar la agenda cultural o municipal de tu localidad.
            </p>
            {(selectedCategory !== 'all' || localityFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setLocalityFilter('all');
                }}
                className="text-xs text-[#E5C07B] font-semibold hover:underline cursor-pointer"
              >
                Ver todos los eventos
              </button>
            )}
          </div>
        ) : (
          filteredEvents.map((evento) => {
            const isPublic = evento.activo !== false;
            const isConfirmingDelete = confirmDeleteId === evento.id;

            return (
              <div
                key={evento.id}
                className={`rounded-3xl overflow-hidden transition-all duration-200 border ${
                  !isPublic
                    ? 'bg-[#101014] border-white/5 opacity-75'
                    : evento.esDestacado
                    ? 'bg-gradient-to-b from-[#1E1B14] to-[#141418] border-[#D4AF37]/60 shadow-[0_8px_24px_rgba(0,0,0,0.55)]'
                    : 'bg-[#141418] border-white/10'
                }`}
              >
                {/* Cabecera con miniatura y calendario */}
                <div className="p-4 flex gap-3.5">
                  <div className="relative w-20 h-20 rounded-2xl overflow-hidden shrink-0 border border-white/10 bg-[#1A1A22]">
                    <img
                      src={evento.imagen}
                      alt={evento.titulo}
                      className={`w-full h-full object-cover ${
                        !isPublic ? 'grayscale' : ''
                      }`}
                    />
                    {/* Bloque Día/Mes superpuesto */}
                    <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-lg bg-black/85 border border-[#D4AF37]/50 text-center leading-none">
                      <span className="text-[8px] font-bold text-[#E5C07B] block uppercase">
                        {evento.fechaCorta?.mes || 'MES'}
                      </span>
                      <span className="text-xs font-black text-white font-serif">
                        {evento.fechaCorta?.dia || '01'}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      {evento.esDestacado && (
                        <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] text-[9px] font-extrabold uppercase tracking-wider">
                          🌿 DESTACADO
                        </span>
                      )}

                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                          evento.esGratuito
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-[#D4AF37]/15 text-[#F5D77F] border border-[#D4AF37]/30'
                        }`}
                      >
                        {evento.esGratuito ? 'GRATUITO' : 'CON ENTRADA'}
                      </span>

                      {!isPublic && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[9px] font-bold uppercase">
                          OCULTO
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif text-sm font-bold text-white leading-snug line-clamp-2">
                      {evento.titulo}
                    </h3>

                    <div className="flex items-center gap-2 text-[11px] text-gray-400 mt-1.5 flex-wrap">
                      <span className="flex items-center gap-1 text-[#E5C07B]">
                        <Clock className="w-3 h-3" />
                        {evento.fecha} • {evento.hora}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 text-[11px] text-gray-400 mt-0.5 truncate">
                      <MapPin className="w-3 h-3 text-[#E5C07B] shrink-0" />
                      <span className="truncate">
                        {evento.lugar} • {getLocalityName(evento.localidadId)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Confirmación Segura de Eliminación */}
                {isConfirmingDelete && (
                  <div className="mx-4 mb-3 p-3.5 rounded-2xl bg-red-500/10 border border-red-500/40 space-y-2.5 animate-fadeIn">
                    <p className="text-xs text-red-200 leading-snug">
                      ¿Eliminar definitivamente <strong>&quot;{evento.titulo}&quot;</strong>? Desaparecerá de la cartelera del turista.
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
                        onClick={() => handleConfirmDeleteEvent(evento)}
                        className="py-2 rounded-xl bg-red-500 hover:bg-red-400 text-black font-bold text-xs cursor-pointer"
                      >
                        Sí, Eliminar
                      </button>
                    </div>
                  </div>
                )}

                {/* Botonera de Control Rápido 1-Toque */}
                <div className="px-4 py-2.5 bg-[#0E0E12]/90 border-t border-white/5 flex items-center gap-1.5">
                  {/* 1. Switch Destacado Municipal */}
                  <button
                    type="button"
                    onClick={() => {
                      if (onToggleEventFeatured) onToggleEventFeatured(evento.id);
                      showToast(
                        evento.esDestacado
                          ? `"${evento.titulo}" pasó a cartelera general`
                          : `🌿 "${evento.titulo}" fijado como Destacado Municipal`
                      );
                    }}
                    className={`flex-1 py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                      evento.esDestacado
                        ? 'bg-[#D4AF37]/20 border border-[#D4AF37] text-[#F5D77F]'
                        : 'bg-[#141418] border border-white/10 text-gray-300 hover:border-gold-border hover:text-white'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{evento.esDestacado ? 'Destacado' : 'Destacar'}</span>
                  </button>

                  {/* 2. Switch Ocultar / Publicar */}
                  <button
                    type="button"
                    onClick={() => {
                      if (onToggleEventActive) onToggleEventActive(evento.id);
                      showToast(
                        isPublic
                          ? 'Evento ocultado temporalmente'
                          : 'Evento visible nuevamente en la Agenda'
                      );
                    }}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                      isPublic
                        ? 'bg-[#141418] border border-white/10 text-gray-300 hover:border-rose-500/40 hover:text-rose-300'
                        : 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                    }`}
                  >
                    {isPublic ? (
                      <>
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>Ocultar</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>Publicar</span>
                      </>
                    )}
                  </button>

                  {/* 3. Editar Evento */}
                  <button
                    type="button"
                    onClick={() => handleStartEditEvent(evento)}
                    className="p-2 rounded-xl bg-[#141418] border border-white/10 text-gray-300 hover:border-gold-border hover:text-[#F5D77F] transition-all cursor-pointer"
                    title="Editar evento"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  {/* 4. Eliminar Evento (con confirmación segura) */}
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDeleteId(isConfirmingDelete ? null : evento.id)
                    }
                    className={`p-2 rounded-xl border transition-all cursor-pointer ${
                      isConfirmingDelete
                        ? 'bg-red-500 border-red-500 text-black'
                        : 'bg-[#141418] border-white/10 text-gray-400 hover:border-rose-500/40 hover:text-rose-400'
                    }`}
                    title="Eliminar evento"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
