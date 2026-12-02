import React, { useState, useEffect } from 'react';
import {
  Inbox,
  CheckCircle2,
  X,
  MapPin,
  Clock,
  Phone,
  Globe,
  Tag,
  ExternalLink,
  Sparkles,
  ChevronDown,
  AlertCircle,
  Plus,
  Pencil
} from 'lucide-react';
import { categoriasMock } from '../../data/mocks/categorias';
import {
  CATEGORY_ICON_OPTIONS,
  renderCategoryIcon,
  guessCategoryIconName,
  slugifyCategoryId
} from '../../utils/categoryIcons';

export default function AdminModerationView({
  pendingBusinesses = [],
  categories = [],
  onApproveBusiness,
  onRejectBusiness
}) {
  const availableCategories =
    categories && categories.length > 0 ? categories : categoriasMock;

  // Configuración temporal por solicitud (asignación de rubro oficial, activación de localidad y estado destacado)
  const [moderationConfig, setModerationConfig] = useState({});
  const [expandedId, setExpandedId] = useState(pendingBusinesses[0]?.id || null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState('Datos o ubicación incompletos');
  const [feedbackMsg, setFeedbackMsg] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (
      expandedId &&
      !pendingBusinesses.some((b) => b.id === expandedId)
    ) {
      setExpandedId(pendingBusinesses[0]?.id || null);
    }
  }, [pendingBusinesses, expandedId]);

  const getConfigFor = (biz) => {
    const existing = moderationConfig[biz.id];
    const suggestedName = (biz.categoriaNombre || '').trim();
    return {
      createNewCategory:
        existing?.createNewCategory ?? Boolean(biz.isNewCategorySuggested),
      newCategoryName: existing?.newCategoryName ?? suggestedName,
      newCategorySubtitle: existing?.newCategorySubtitle ?? '',
      newCategoryIcon:
        existing?.newCategoryIcon ?? guessCategoryIconName(suggestedName),
      assignedCategoryId:
        existing?.assignedCategoryId ??
        (biz.categoriaId && biz.categoriaId !== 'other'
          ? biz.categoriaId
          : availableCategories[0]?.id || 'experiencias'),
      activateNewLocality: existing?.activateNewLocality ?? true,
      markAsPremium: existing?.markAsPremium ?? false
    };
  };

  const updateConfigFor = (bizId, field, value) => {
    setModerationConfig((prev) => ({
      ...prev,
      [bizId]: {
        ...(prev[bizId] || {}),
        [field]: value
      }
    }));
  };

  const showFeedback = (type, text) => {
    setFeedbackMsg({ type, text });
    setTimeout(() => setFeedbackMsg(null), 4500);
  };

  const handleConfirmApprove = async (biz) => {
    const cfg = getConfigFor(biz);
    if (
      biz.isNewCategorySuggested &&
      cfg.createNewCategory &&
      !cfg.newCategoryName?.trim()
    ) {
      showFeedback(
        'error',
        'Ingresá el nombre oficial del nuevo rubro antes de aprobar, o elegí uno existente.'
      );
      return;
    }

    setBusyId(biz.id);
    try {
      const result = onApproveBusiness ? await onApproveBusiness(biz, cfg) : { ok: true };
      if (result && result.ok === false) {
        showFeedback('error', `No se pudo aprobar "${biz.nombre}": ${result.error || 'Error de conexión'}`);
      } else {
        const extraCatMsg =
          biz.isNewCategorySuggested && cfg.createNewCategory
            ? ` (nuevo rubro oficial "${cfg.newCategoryName.trim()}" creado)`
            : '';
        showFeedback(
          'approved',
          `¡"${biz.nombre}" fue aprobado y publicado en vivo en la guía!${extraCatMsg}`
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (biz) => {
    setBusyId(biz.id);
    try {
      const result = onRejectBusiness
        ? await onRejectBusiness(biz.id, rejectReason)
        : { ok: true };
      setRejectingId(null);
      if (result && result.ok === false) {
        showFeedback('error', `No se pudo rechazar "${biz.nombre}": ${result.error || 'Error de conexión'}`);
      } else {
        showFeedback('rejected', `La solicitud de "${biz.nombre}" fue rechazada (${rejectReason}).`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const getMapsVerificationUrl = (biz) => {
    if (biz.mapsLink && /^https?:\/\//i.test(biz.mapsLink.trim())) {
      return biz.mapsLink.trim();
    }
    const lat = Number(biz.coordenadas?.lat);
    const lng = Number(biz.coordenadas?.lng);
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    }
    return null;
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Encabezado de la Bandeja */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold flex items-center gap-1.5">
            <Inbox className="w-3.5 h-3.5 text-[#E5C07B]" />
            <span>Cola de Moderación ({pendingBusinesses.length})</span>
          </h2>
          <p className="text-[10px] text-gray-400 mt-0.5">
            Verificá datos, ubicaciones en Maps y asigná rubros antes de publicar
          </p>
        </div>
      </div>

      {/* Mensaje de confirmación o error tras Aprobar / Rechazar */}
      {feedbackMsg && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2.5 animate-fadeIn ${
            feedbackMsg.type === 'approved'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-red-500/15 border-red-500/40 text-red-300'
          }`}
        >
          {feedbackMsg.type === 'approved' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      {/* Estado Vacío si no quedan pendientes */}
      {pendingBusinesses.length === 0 ? (
        <div className="py-14 px-6 text-center bg-[#141418] border border-white/5 rounded-3xl space-y-3">
          <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
            <CheckCircle2 className="w-7 h-7 stroke-[1.8]" />
          </div>
          <h3 className="font-serif text-lg font-bold text-white">
            ¡Bandeja al día!
          </h3>
          <p className="text-xs text-gray-400 max-w-[260px] mx-auto leading-relaxed">
            No hay solicitudes de comercios pendientes de revisión. Cuando un local se postule desde la app aparecerá acá automáticamente.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingBusinesses.map((biz) => {
            const isExpanded = expandedId === biz.id;
            const isRejecting = rejectingId === biz.id;
            const isBusy = busyId === biz.id;
            const cfg = getConfigFor(biz);
            const mapsUrl = getMapsVerificationUrl(biz);

            return (
              <div
                key={biz.id}
                className="bg-[#141418] border border-gold-border/60 rounded-3xl overflow-hidden shadow-xl transition-all"
              >
                {/* 1. Cabecera Resumen de la Solicitud */}
                <div
                  onClick={() => setExpandedId(isExpanded ? null : biz.id)}
                  className="p-4 flex items-start justify-between gap-3 cursor-pointer hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="relative w-14 h-14 rounded-2xl overflow-hidden shrink-0 border border-white/10 bg-[#0B0B0E]">
                      <img
                        src={
                          biz.fotos?.[0] ||
                          'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=400&q=80'
                        }
                        alt={biz.nombre}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-0.5 right-0.5 px-1 py-0.2 rounded bg-black/80 text-[8px] font-bold text-emerald-400">
                        {biz.fotos?.length || 1}f
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[9px] font-extrabold uppercase">
                          ● PENDIENTE
                        </span>
                        <span className="text-[10px] text-gray-500">
                          {biz.fechaSolicitud || 'Reciente'}
                        </span>
                      </div>

                      <h3 className="font-serif text-base font-bold text-white truncate mt-1">
                        {biz.nombre}
                      </h3>
                      <p className="text-[11px] text-gray-400 truncate">
                        {biz.eslogan}
                      </p>

                      {/* Alertas especiales de Nueva Ciudad o Nuevo Rubro */}
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {biz.isNewLocalitySuggested ? (
                          <span className="px-2 py-0.5 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37] text-[#F5D77F] text-[9px] font-bold flex items-center gap-1">
                            <Globe className="w-3 h-3" />
                            <span>Nueva Zona: {biz.localidadNombre}</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-gray-300 text-[9px] font-medium">
                            📍 {biz.localidadNombre || 'Carlos Paz'}
                          </span>
                        )}

                        {biz.isNewCategorySuggested ? (
                          <span className="px-2 py-0.5 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37] text-[#F5D77F] text-[9px] font-bold flex items-center gap-1">
                            <Tag className="w-3 h-3" />
                            <span>Rubro Sugerido: {biz.categoriaNombre}</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-gray-300 text-[9px] font-medium">
                            🏷️{' '}
                            {availableCategories.find((c) => c.id === biz.categoriaId)
                              ?.nombre ||
                              biz.categoriaNombre ||
                              'Gastronomía'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white shrink-0 mt-1 cursor-pointer"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180 text-[#F5D77F]' : ''
                      }`}
                    />
                  </button>
                </div>

                {/* 2. Panel Desplegable de Auditoría y Previsualización de la Solicitud */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-white/5 space-y-4 animate-fadeIn">
                    {/* Galería de fotos subidas (.webp) */}
                    {biz.fotos && biz.fotos.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[10px] uppercase tracking-wider text-gray-400 font-bold block">
                          Galería enviada ({biz.fotos.length}{' '}
                          {biz.fotos.length === 1 ? 'imagen' : 'imágenes'})
                        </span>
                        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                          {biz.fotos.map((img, i) => (
                            <img
                              key={i}
                              src={img}
                              alt={`${biz.nombre} ${i + 1}`}
                              className="w-24 h-20 rounded-xl object-cover border border-white/10 shrink-0"
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Datos de Ubicación, Contacto y Descripción */}
                    <div className="p-3 rounded-2xl bg-[#0B0B0E] border border-white/5 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 text-gray-300">
                          <MapPin className="w-3.5 h-3.5 text-[#E5C07B] shrink-0 mt-0.5" />
                          <div>
                            <span className="font-semibold text-white block">
                              {biz.direccion}
                            </span>
                            <span className="text-[10px] text-gray-400 font-mono">
                              Coords: {biz.coordenadas?.lat}, {biz.coordenadas?.lng}
                            </span>
                          </div>
                        </div>
                        {mapsUrl && (
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-1 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F5D77F] text-[10px] font-bold flex items-center gap-1 shrink-0 hover:bg-[#D4AF37]/25"
                          >
                            <span>Ver Maps</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-gray-300 pt-1 border-t border-white/5">
                        <Clock className="w-3.5 h-3.5 text-[#E5C07B] shrink-0" />
                        <span>{biz.horario || 'Consultar horarios'}</span>
                      </div>

                      <div className="flex items-center gap-2 text-gray-300">
                        <Phone className="w-3.5 h-3.5 text-[#E5C07B] shrink-0" />
                        <span>{biz.whatsapp || 'Sin WhatsApp informado'}</span>
                      </div>

                      {biz.descripcion && (
                        <p className="text-[11px] text-gray-400 pt-1 border-t border-white/5 leading-relaxed">
                          &quot;{biz.descripcion}&quot;
                        </p>
                      )}
                    </div>

                    {/* Resolución 1: Si sugirió una Nueva Localidad */}
                    {biz.isNewLocalitySuggested && biz.suggestedLocalityData && (
                      <div className="p-3.5 rounded-2xl bg-[#1C1A14] border border-[#D4AF37]/50 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#F5D77F] flex items-center gap-1.5">
                            <Globe className="w-3.5 h-3.5" />
                            <span>Nueva Localidad Detectada</span>
                          </span>
                          <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                            GPS OK
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-300 leading-snug">
                          El comercio solicita abrir la zona{' '}
                          <strong>
                            {biz.suggestedLocalityData.nombre} (
                            {biz.suggestedLocalityData.provincia})
                          </strong>
                          .
                        </p>
                        <label className="flex items-center gap-2 pt-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={cfg.activateNewLocality}
                            onChange={(e) =>
                              updateConfigFor(
                                biz.id,
                                'activateNewLocality',
                                e.target.checked
                              )
                            }
                            className="accent-[#D4AF37] w-4 h-4 rounded cursor-pointer"
                          />
                          <span className="text-xs font-semibold text-white">
                            Activar &quot;{biz.suggestedLocalityData.nombre}&quot; en el selector de zonas de la app
                          </span>
                        </label>
                      </div>
                    )}

                    {/* Resolución 2: Si sugirió un Rubro Nuevo ("Otro rubro") */}
                    {biz.isNewCategorySuggested && (() => {
                      const candidateSlug = slugifyCategoryId(cfg.newCategoryName);
                      const matchingExisting = candidateSlug
                        ? availableCategories.find((c) => c.id === candidateSlug)
                        : null;

                      return (
                        <div className="p-3.5 rounded-2xl bg-[#1C1A14] border border-[#D4AF37]/50 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[#F5D77F] flex items-center gap-1.5">
                              <Tag className="w-3.5 h-3.5" />
                              <span>Rubro Sugerido por el Comercio</span>
                            </span>
                            <span className="text-[9px] px-2 py-0.5 rounded bg-[#D4AF37]/20 text-[#F5D77F] font-bold">
                              NUEVO
                            </span>
                          </div>

                          <p className="text-[11px] text-gray-300 leading-snug">
                            El local sugirió:{' '}
                            <strong className="text-white">
                              &quot;{biz.categoriaNombre}&quot;
                            </strong>
                            . Podés crearlo como rubro oficial (editando su nombre si querés) o asignarlo a uno existente:
                          </p>

                          {/* Switcher: Crear nuevo rubro oficial vs Usar rubro existente */}
                          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#0B0B0E] border border-white/10">
                            <button
                              type="button"
                              onClick={() =>
                                updateConfigFor(biz.id, 'createNewCategory', true)
                              }
                              className={`py-1.5 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                                cfg.createNewCategory
                                  ? 'bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E]'
                                  : 'text-gray-400 hover:text-white'
                              }`}
                            >
                              <Plus className="w-3 h-3 stroke-[2.5]" />
                              <span>Crear rubro oficial</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateConfigFor(biz.id, 'createNewCategory', false)
                              }
                              className={`py-1.5 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                                !cfg.createNewCategory
                                  ? 'bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E]'
                                  : 'text-gray-400 hover:text-white'
                              }`}
                            >
                              <Tag className="w-3 h-3" />
                              <span>Usar existente</span>
                            </button>
                          </div>

                          {cfg.createNewCategory ? (
                            <div className="space-y-3 pt-1 animate-fadeIn">
                              {/* Nombre editable del nuevo rubro */}
                              <div className="space-y-1">
                                <label className="text-[10px] font-semibold text-[#E5C07B] flex items-center gap-1">
                                  <Pencil className="w-3 h-3" />
                                  <span>Nombre oficial del rubro (editable)</span>
                                </label>
                                <input
                                  type="text"
                                  value={cfg.newCategoryName}
                                  onChange={(e) => {
                                    const nextVal = e.target.value;
                                    updateConfigFor(biz.id, 'newCategoryName', nextVal);
                                    if (!moderationConfig[biz.id]?.iconManuallyPicked) {
                                      updateConfigFor(
                                        biz.id,
                                        'newCategoryIcon',
                                        guessCategoryIconName(nextVal)
                                      );
                                    }
                                  }}
                                  placeholder="Ej. Informática, Indumentaria, Servicios..."
                                  className="w-full bg-[#0B0B0E] border border-[#D4AF37]/50 focus:border-[#F5D77F] rounded-xl px-3 py-2 text-xs font-semibold text-white placeholder-gray-600 focus:outline-none"
                                />
                                {matchingExisting ? (
                                  <p className="text-[10px] text-amber-300">
                                    Ya existe el rubro oficial &quot;{matchingExisting.nombre}&quot;. Al aprobar se vinculará a ese rubro.
                                  </p>
                                ) : (
                                  <p className="text-[10px] text-emerald-300/90">
                                    Se creará &quot;{cfg.newCategoryName?.trim() || '...'}&quot; y quedará disponible en toda la app para futuros comercios.
                                  </p>
                                )}
                              </div>

                              {/* Subtítulo corto opcional (para tarjetas del Inicio) */}
                              <div className="space-y-1">
                                <label className="text-[10px] font-semibold text-gray-300 block">
                                  Subtítulo corto (opcional)
                                </label>
                                <input
                                  type="text"
                                  value={cfg.newCategorySubtitle}
                                  onChange={(e) =>
                                    updateConfigFor(
                                      biz.id,
                                      'newCategorySubtitle',
                                      e.target.value
                                    )
                                  }
                                  placeholder="Ej. Tecnología & Soporte, Moda & Accesorios..."
                                  className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none"
                                />
                              </div>

                              {/* Selector visual de ícono para el nuevo rubro */}
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-semibold text-gray-300 block">
                                  Ícono en la app
                                </label>
                                <div className="grid grid-cols-4 gap-1.5">
                                  {CATEGORY_ICON_OPTIONS.slice(0, 12).map((opt) => {
                                    const active = cfg.newCategoryIcon === opt.name;
                                    return (
                                      <button
                                        key={opt.name}
                                        type="button"
                                        onClick={() => {
                                          updateConfigFor(biz.id, 'newCategoryIcon', opt.name);
                                          updateConfigFor(biz.id, 'iconManuallyPicked', true);
                                        }}
                                        className={`py-1.5 px-1 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                                          active
                                            ? 'bg-[#D4AF37]/25 border-[#F5D77F] text-[#F5D77F]'
                                            : 'bg-[#0B0B0E] border-white/10 text-gray-400 hover:text-white'
                                        }`}
                                      >
                                        {renderCategoryIcon(opt.name, 'w-3.5 h-3.5')}
                                        <span className="text-[8px] font-semibold truncate w-full text-center">
                                          {opt.label}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <select
                              value={cfg.assignedCategoryId}
                              onChange={(e) =>
                                updateConfigFor(
                                  biz.id,
                                  'assignedCategoryId',
                                  e.target.value
                                )
                              }
                              className="w-full bg-[#0B0B0E] border border-[#D4AF37]/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none cursor-pointer"
                            >
                              {availableCategories.map((cat) => (
                                <option
                                  key={cat.id}
                                  value={cat.id}
                                  className="bg-[#141418]"
                                >
                                  {cat.nombre}
                                  {cat.beneficioMax ? ` (${cat.beneficioMax})` : ''}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      );
                    })()}

                    {/* Opción: Publicar directamente como Comercio Destacado */}
                    <label className="flex items-center justify-between p-3 rounded-2xl bg-[#0B0B0E] border border-white/5 cursor-pointer hover:border-gold-border/40">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-[#F5D77F]" />
                        <div>
                          <span className="text-xs font-bold text-white block">
                            Publicar como ★ Comercio Destacado
                          </span>
                          <span className="text-[10px] text-gray-400">
                            Posiciona al local primero en el inicio con insignia dorada
                          </span>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={cfg.markAsPremium}
                        onChange={(e) =>
                          updateConfigFor(biz.id, 'markAsPremium', e.target.checked)
                        }
                        className="accent-[#D4AF37] w-4 h-4 rounded cursor-pointer"
                      />
                    </label>

                    {/* Formulario de Rechazo con Motivo o Botones Aprobar / Rechazar */}
                    {isRejecting ? (
                      <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 space-y-3 animate-fadeIn">
                        <label className="text-[11px] font-bold text-red-300 block">
                          Seleccioná el motivo de rechazo (se guarda en base de datos):
                        </label>
                        <select
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          className="w-full bg-[#0B0B0E] border border-red-500/40 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                        >
                          <option value="Datos o ubicación incompletos">
                            Datos o ubicación incompletos
                          </option>
                          <option value="Imágenes de baja calidad">
                            Imágenes de baja calidad
                          </option>
                          <option value="Comercio duplicado">Comercio duplicado</option>
                          <option value="Rubro no admitido en la guía">
                            Rubro no admitido en la guía
                          </option>
                        </select>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setRejectingId(null)}
                            className="py-2 rounded-xl bg-white/5 text-xs font-semibold text-gray-300 hover:text-white cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleConfirmReject(biz)}
                            className="py-2 rounded-xl bg-red-500 text-black font-bold text-xs cursor-pointer hover:bg-red-400 disabled:opacity-60"
                          >
                            {isBusy ? 'Guardando...' : 'Confirmar Rechazo'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2.5 pt-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setRejectingId(biz.id)}
                          className="col-span-1 py-3 rounded-2xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition-all disabled:opacity-60"
                        >
                          <X className="w-4 h-4" />
                          <span>Rechazar</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleConfirmApprove(biz)}
                          className="col-span-2 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-[#0B0B0E] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg cursor-pointer transition-all disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                          <span>{isBusy ? 'Publicando...' : 'Aprobar y Publicar'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
