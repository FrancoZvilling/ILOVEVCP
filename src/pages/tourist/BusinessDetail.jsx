import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  Heart,
  Share2,
  Star,
  MapPin,
  Navigation,
  MessageCircle,
  Bookmark,
  ChevronRight,
  Tag,
  Pencil,
  ThumbsUp,
  QrCode,
  Sparkles,
  X,
  CheckCircle2,
  Images,
  Clock
} from 'lucide-react';
import { reviewsMock } from '../../data/mocks/reviews';
import { comerciosMock } from '../../data/mocks/comercios';
import {
  buildWhatsappDirectUrl,
  splitScheduleForDisplay
} from '../../utils/contactFormatters';

export default function BusinessDetail({
  comercio,
  userName = '',
  businessCoupons = [],
  onBack,
  onNavigateToMap,
  onOpenCoupon,
  isSaved = false,
  onToggleSave,
  allComercios = [],
  onSelectRelatedBusiness,
  reviews = reviewsMock,
  onAddReview,
  onToggleReviewLike,
  onTrackWhatsappClick
}) {
  const [isFavorite, setIsFavorite] = useState(isSaved);
  const [likedReviews, setLikedReviews] = useState({});
  const [toastMessage, setToastMessage] = useState(null);

  // Estado para Visor Lightbox de Galería de Fotos
  const [lightboxIndex, setLightboxIndex] = useState(null);

  // Estado para Modal "Escribir reseña"
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [newReviewRating, setNewReviewRating] = useState(5);
  const [newReviewAuthor, setNewReviewAuthor] = useState(userName || '');
  const [newReviewComment, setNewReviewComment] = useState('');

  useEffect(() => {
    if (userName) setNewReviewAuthor(userName);
  }, [userName]);

  // Reseñas 100% reales y exclusivas de este comercio (sin mezclar otros locales)
  const displayedReviews = reviews.filter((r) => r.comercioId === comercio?.id);

  // Promociones activas reales del local (muestra todas las que creó el comerciante)
  const activePromosToDisplay =
    businessCoupons.length > 0
      ? businessCoupons
      : comercio?.promocionPrincipal
      ? [comercio.promocionPrincipal]
      : [];

  // Cálculo matemático en tiempo real del promedio de estrellas y total de reseñas
  const liveReviewsCount = displayedReviews.length;
  const liveRatingAverage =
    liveReviewsCount > 0
      ? Number(
          (
            displayedReviews.reduce((acc, r) => acc + Number(r.rating || 5), 0) /
            liveReviewsCount
          ).toFixed(1)
        )
      : Number(comercio?.rating || 5.0);
  const filledStarsCount = Math.round(liveRatingAverage);

  useEffect(() => {
    setIsFavorite(isSaved);
    setLightboxIndex(null);
    setShowReviewModal(false);
  }, [isSaved, comercio?.id]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2600);
  };

  const handleToggleFavorite = () => {
    const nextState = !isFavorite;
    setIsFavorite(nextState);
    if (onToggleSave && comercio) {
      onToggleSave(comercio.id);
    }
    showToast(
      nextState
        ? `${comercio.nombre} guardado en tu perfil`
        : `${comercio.nombre} quitado de guardados`
    );
  };

  // 1. Acción Compartir con Web Share API o Portapapeles + Toast
  const handleShareBusiness = async () => {
    if (!comercio) return;
    const shareUrl = `${window.location.origin}/?comercio=${comercio.id}`;
    const shareData = {
      title: `${comercio.nombre} | LATITUD`,
      text: `Mirá los beneficios de ${comercio.nombre} en LATITUD`,
      url: shareUrl
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch {
      // Si el usuario cancela el share nativo no mostramos error
    }

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch {
      // Fallback silencioso
    }
    showToast('Enlace de la ficha copiado al portapapeles');
  };

  // 2. Publicar nueva reseña en tiempo real y recalcular promedio del comercio
  const handlePublishReview = (e) => {
    e.preventDefault();
    if (!newReviewComment.trim() || !comercio) return;

    const cleanAuthor = newReviewAuthor.trim() || 'Turista Verificado';
    const createdReview = {
      id: `rev-${Date.now()}`,
      comercioId: comercio.id,
      autor: cleanAuthor,
      inicial: cleanAuthor.charAt(0).toUpperCase(),
      inicialBg: 'bg-gradient-to-br from-[#F5D77F] to-[#D4AF37] text-[#0B0B0E]',
      rating: Number(newReviewRating),
      fecha: 'Ahora mismo',
      comentario: newReviewComment.trim(),
      likes: 0
    };

    const nextReviewsForBiz = [createdReview, ...displayedReviews];
    const nextCount = nextReviewsForBiz.length;
    const nextAvg = Number(
      (
        nextReviewsForBiz.reduce((acc, r) => acc + Number(r.rating || 5), 0) /
        nextCount
      ).toFixed(1)
    );

    if (onAddReview) {
      onAddReview(comercio.id, createdReview, nextAvg, nextCount);
    }

    setNewReviewComment('');
    setNewReviewRating(5);
    setShowReviewModal(false);
    showToast(`¡Reseña publicada! Nueva calificación: ${nextAvg} ★`);
  };

  if (!comercio) return null;

  // Algoritmo de promociones similares y comercios relacionados en la misma localidad (Módulo 2)
  const pool = allComercios.length > 0 ? allComercios : comerciosMock;
  const relatedBusinesses = pool
    .filter((c) => c.id !== comercio.id && c.estado !== 'pausado')
    .filter((c) => !comercio.localidadId || c.localidadId === comercio.localidadId)
    .sort((a, b) => {
      // 1. Priorizar misma categoría
      const aSameCategory = a.categoriaId === comercio.categoriaId;
      const bSameCategory = b.categoriaId === comercio.categoriaId;
      if (aSameCategory && !bSameCategory) return -1;
      if (!aSameCategory && bSameCategory) return 1;
      // 2. Priorizar Comercios Destacados
      const featuredDiff = (b.esPremium ? 1 : 0) - (a.esPremium ? 1 : 0);
      if (featuredDiff !== 0) return featuredDiff;
      // 3. Priorizar menor distancia en km
      return (a.distanciaKm ?? 999) - (b.distanciaKm ?? 999);
    });

  const toggleReviewLike = (reviewId) => {
    const alreadyLiked = Boolean(likedReviews[reviewId]);
    const delta = alreadyLiked ? -1 : 1;
    setLikedReviews((prev) => ({
      ...prev,
      [reviewId]: !alreadyLiked
    }));
    if (onToggleReviewLike) {
      onToggleReviewLike(reviewId, delta);
    }
  };

  const galleryImages =
    Array.isArray(comercio.fotos) && comercio.fotos.filter(Boolean).length > 0
      ? comercio.fotos.filter(Boolean)
      : ['/logo.webp'];

  return (
    <div className="w-full min-h-screen bg-[#0B0B0E] text-[#F5F5F7] pb-24 overflow-x-hidden select-none">
      {/* Notificación flotante Toast */}
      {toastMessage && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-[#1A1A22] border border-[#D4AF37] text-[#F5D77F] text-xs font-bold shadow-[0_10px_30px_rgba(0,0,0,0.85)] flex items-center gap-2 animate-fadeIn whitespace-nowrap">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Header Fotográfico con Acciones Flotantes */}
      <div className="relative w-full h-64 bg-[#141418]">
        <img
          src={galleryImages[0]}
          alt={comercio.nombre}
          onClick={() => setLightboxIndex(0)}
          className="w-full h-full object-cover cursor-pointer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0E] via-transparent to-black/60 pointer-events-none" />

        {/* Botones de Navegación Flotantes */}
        <div className="absolute top-4 inset-x-4 flex items-center justify-between z-20">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/10 flex items-center justify-center text-white hover:text-[#E5C07B] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleFavorite}
              className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/10 flex items-center justify-center text-white hover:text-red-400 transition-colors cursor-pointer"
              title="Guardar en favoritos"
            >
              <Heart className={`w-5 h-5 ${isFavorite ? 'fill-red-500 text-red-500' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleShareBusiness}
              className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/10 flex items-center justify-center text-white hover:text-[#E5C07B] transition-colors cursor-pointer"
              title="Compartir comercio"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Cuerpo de la Ficha */}
      <div className="px-5 pt-3 space-y-5">
        {/* Título y Badge Destacado */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-serif text-2xl font-bold text-white tracking-wide leading-tight">
              {comercio.nombre}
            </h1>
            {comercio.esPremium && (
              <span className="shrink-0 text-[10px] font-bold text-[#E5C07B] bg-[#D4AF37]/15 border border-[#D4AF37]/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                ★ Destacado
              </span>
            )}
          </div>

          {comercio.eslogan && (
            <p className="text-xs text-[#C9A66B] font-medium mt-1">
              {comercio.eslogan}
            </p>
          )}

          {/* Calificación y Conteo de Reseñas Sincronizados en Tiempo Real */}
          <div className="flex items-center gap-2 mt-2">
            <div className="flex text-[#E5C07B]">
              {[1, 2, 3, 4, 5].map((starIdx) => (
                <Star
                  key={starIdx}
                  className={`w-4 h-4 transition-colors ${
                    starIdx <= filledStarsCount
                      ? 'fill-[#E5C07B] stroke-[#E5C07B]'
                      : 'stroke-gray-600 text-transparent'
                  }`}
                />
              ))}
            </div>
            <span className="text-sm font-semibold text-white">{liveRatingAverage}</span>
            <span className="text-xs text-gray-400">({liveReviewsCount} reseñas)</span>
          </div>

          {/* Tarjeta Estandarizada de Dirección y Horarios */}
          <div className="mt-3 p-3 rounded-2xl bg-[#141418] border border-white/5 space-y-2.5">
            <div className="flex items-start gap-2 text-xs text-gray-300">
              <MapPin className="w-4 h-4 text-[#E5C07B] shrink-0 mt-0.5" />
              <span className="leading-snug">{comercio.direccion}</span>
            </div>

            <div className="flex items-start gap-2 pt-2 border-t border-white/5">
              <Clock className="w-4 h-4 text-[#E5C07B] shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0 space-y-1.5">
                {splitScheduleForDisplay(comercio.horario).map((slot, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs"
                  >
                    {slot.days && (
                      <span className="font-semibold text-[#F5D77F]">
                        {slot.days}
                      </span>
                    )}
                    <span
                      className={
                        slot.isClosed
                          ? 'px-2 py-0.5 rounded-md bg-red-500/15 border border-red-500/30 text-[10px] font-bold text-red-300'
                          : 'text-gray-300 font-medium'
                      }
                    >
                      {slot.hours}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Botones de Acción Inmediata (Cómo llegar, WhatsApp, Guardar) */}
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onNavigateToMap && onNavigateToMap(comercio)}
            className="flex items-center justify-center gap-1.5 py-3 px-2 rounded-xl bg-[#141418] border border-gold-border hover:border-[#D4AF37] text-white text-xs font-semibold transition-all cursor-pointer shadow-sm"
          >
            <Navigation className="w-4 h-4 text-[#E5C07B]" />
            <span>Cómo llegar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const waUrl = buildWhatsappDirectUrl(
                comercio.whatsapp,
                comercio.nombre
              );
              if (!waUrl) {
                showToast('Este comercio aún no cargó un WhatsApp válido.');
                return;
              }
              if (onTrackWhatsappClick) onTrackWhatsappClick(comercio.id);
              window.open(waUrl, '_blank', 'noopener,noreferrer');
            }}
            className="flex items-center justify-center gap-1.5 py-3 px-2 rounded-xl bg-gold-gradient text-[#0B0B0E] text-xs font-bold transition-all shadow-gold-glow/20 hover:brightness-105 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 fill-[#0B0B0E]" />
            <span>WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleToggleFavorite}
            className={`flex items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
              isFavorite
                ? 'bg-[#1C1810] border-[#D4AF37] text-[#E5C07B]'
                : 'bg-[#141418] border-gold-border hover:border-[#D4AF37] text-white'
            }`}
          >
            <Bookmark
              className={`w-4 h-4 ${
                isFavorite ? 'fill-[#E5C07B] text-[#E5C07B]' : 'text-[#E5C07B]'
              }`}
            />
            <span>{isFavorite ? 'Guardado' : 'Guardar'}</span>
          </button>
        </div>

        {/* 3b. Descripción del Comercio ("Sobre el local") */}
        {comercio.descripcion && comercio.descripcion.trim() && (
          <section className="p-4 rounded-2xl bg-[#141418] border border-white/5 space-y-1.5">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#C9A66B]">
              Sobre el local
            </h2>
            <p className="text-xs text-gray-300 leading-relaxed whitespace-pre-line">
              {comercio.descripcion.trim()}
            </p>
          </section>
        )}

        {/* 4. Galería de Fotos con Visor Lightbox */}
        {Array.isArray(comercio.fotos) && comercio.fotos.filter(Boolean).length > 0 && (
          <section className="pt-1">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-white tracking-wide">
                Galería de fotos
              </h2>
              <button
                type="button"
                onClick={() => setLightboxIndex(0)}
                className="text-xs text-[#E5C07B] hover:text-[#F5D77F] flex items-center gap-0.5 cursor-pointer font-semibold"
              >
                <span>Ver todo ({galleryImages.length})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {galleryImages.slice(0, 4).map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="aspect-square rounded-xl overflow-hidden bg-[#18181D] border border-white/10 hover:border-[#D4AF37] transition-all cursor-pointer group"
                >
                  <img
                    src={img}
                    alt={`Foto ${idx + 1}`}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                  />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 5. Beneficios y Cupones QR Activos del Local (Muestra todas sus promociones activas) */}
        {activePromosToDisplay.length > 0 && (
          <section className="pt-2 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white tracking-wide flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#E5C07B]" />
                <span>
                  {activePromosToDisplay.length === 1
                    ? 'Beneficio QR Activo'
                    : `Beneficios QR Activos (${activePromosToDisplay.length})`}
                </span>
              </h2>
            </div>

            {activePromosToDisplay.map((promo, idx) => (
              <div
                key={promo.id || promo.codigo || idx}
                onClick={() => onOpenCoupon && onOpenCoupon(promo)}
                className="group relative rounded-2xl p-4 overflow-hidden border border-dashed border-[#D4AF37] bg-gradient-to-r from-[#211B10] via-[#1A1710] to-[#141418] shadow-gold-glow/20 cursor-pointer hover:border-[#F5D77F] transition-all duration-200"
              >
                <div className="flex items-center justify-between gap-3">
                  {/* Información del Beneficio */}
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {promo.descuento && (
                        <span className="shrink-0 px-2 py-0.5 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F5D77F] text-[10px] font-black uppercase">
                          {promo.descuento}
                        </span>
                      )}
                      <h3 className="text-sm sm:text-base font-bold text-white tracking-wide truncate">
                        {promo.titulo}
                      </h3>
                    </div>
                    <p className="text-xs text-gray-300 pt-0.5">
                      {promo.validez || 'Válido todos los días'}
                    </p>
                    <p className="text-[11px] text-gray-400">
                      {promo.condiciones || promo.condicion || 'Presentando el QR en mostrador.'}
                    </p>
                  </div>

                  {/* Botón Cuadrado QR Dorado */}
                  <div className="shrink-0 w-20 h-20 rounded-2xl bg-gradient-to-br from-[#F5D77F] via-[#D4AF37] to-[#AA7C26] p-2 flex flex-col items-center justify-center text-[#0B0B0E] shadow-[0_4px_16px_rgba(212,175,55,0.35)] group-hover:scale-105 transition-all duration-200">
                    <QrCode className="w-8 h-8 stroke-[2.2] text-[#0B0B0E]" />
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0B0B0E] mt-1">
                      Ver QR
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* 6. Muro de Reseñas */}
        <section className="pt-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Reseñas</h2>
            <button
              type="button"
              onClick={() => setShowReviewModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E5C07B] text-[#0B0B0E] text-xs font-bold shadow-sm hover:brightness-105 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Escribir reseña</span>
            </button>
          </div>

          {/* Resumen de Calificación Sincronizado en Tiempo Real */}
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">{liveRatingAverage}</span>
            <div className="flex text-[#E5C07B]">
              {[1, 2, 3, 4, 5].map((starIdx) => (
                <Star
                  key={starIdx}
                  className={`w-3.5 h-3.5 transition-colors ${
                    starIdx <= filledStarsCount
                      ? 'fill-[#E5C07B] stroke-[#E5C07B]'
                      : 'stroke-gray-600 text-transparent'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs text-gray-400">{liveReviewsCount} reseñas</span>
          </div>

          {/* Lista de Reseñas */}
          <div className="space-y-3 pt-1">
            {displayedReviews.length === 0 ? (
              <div className="p-5 rounded-2xl bg-[#141418] border border-white/5 text-center space-y-2">
                <p className="text-xs font-semibold text-white">
                  Todavía no hay reseñas para {comercio.nombre}
                </p>
                <p className="text-[11px] text-gray-400">
                  ¡Sé el primero en compartir tu experiencia con otros turistas!
                </p>
              </div>
            ) : (
              displayedReviews.map((rev) => {
                const isLiked = likedReviews[rev.id];
                return (
                  <div
                    key={rev.id}
                    className="bg-[#141418] border border-white/5 rounded-2xl p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-full ${rev.inicialBg} font-bold text-xs flex items-center justify-center shadow-inner`}
                        >
                          {rev.inicial}
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-white">{rev.autor}</h4>
                          <div className="flex items-center gap-2 text-[10px] text-gray-400">
                            <div className="flex text-[#E5C07B]">
                              {[
                                ...Array(
                                  Math.min(5, Math.max(1, Math.round(Number(rev.rating || 5))))
                                )
                              ].map((_, i) => (
                                <Star
                                  key={i}
                                  className="w-2.5 h-2.5 fill-[#E5C07B] stroke-[#E5C07B]"
                                />
                              ))}
                            </div>
                            <span>{rev.fecha}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-gray-300 leading-relaxed">{rev.comentario}</p>

                    <div className="flex items-center justify-start pt-1">
                      <button
                        type="button"
                        onClick={() => toggleReviewLike(rev.id)}
                        className={`flex items-center gap-1.5 text-[11px] transition-colors cursor-pointer ${
                          isLiked ? 'text-[#E5C07B] font-semibold' : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        <ThumbsUp className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#E5C07B]' : ''}`} />
                        <span>{rev.likes || 0}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* 7. Carrusel de Promociones Similares Cerca Tuyo (Módulo 2 - Venta Cruzada) */}
        {relatedBusinesses.length > 0 && (
          <section className="pt-2 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#F5D77F]" />
                  <span>Promociones similares cerca tuyo</span>
                </h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Otros lugares destacados que te pueden interesar
                </p>
              </div>
            </div>

            {/* Carrusel Horizontal Scrollable */}
            <div className="flex gap-3 overflow-x-auto pt-1.5 pb-3 -mx-5 px-5 scrollbar-none">
              {relatedBusinesses.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    if (onSelectRelatedBusiness) {
                      onSelectRelatedBusiness(item);
                    }
                  }}
                  className="w-60 shrink-0 bg-[#141418] border border-white/5 hover:border-gold-border rounded-2xl p-3 space-y-2.5 transition-all duration-200 cursor-pointer hover:shadow-gold-glow/20 group"
                >
                  {/* Foto miniatura con badge de descuento */}
                  <div className="relative w-full h-28 rounded-xl overflow-hidden bg-[#181820]">
                    <img
                      src={item.fotos?.[0]}
                      alt={item.nombre}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    {item.promocionPrincipal?.descuento && (
                      <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm text-[9px] font-black text-[#F5D77F] border border-gold-500/30">
                        {item.promocionPrincipal.descuento}
                      </div>
                    )}
                    {item.esPremium && (
                      <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-[#D4AF37] text-[8px] font-black text-black">
                        ★
                      </div>
                    )}
                  </div>

                  {/* Textos del comercio relacionado */}
                  <div className="space-y-1">
                    <h3 className="font-bold text-xs text-white truncate group-hover:text-[#F5D77F] transition-colors">
                      {item.nombre}
                    </h3>
                    <p className="text-[10px] text-gray-400 truncate">{item.eslogan}</p>
                  </div>

                  {/* Beneficio y Distancia */}
                  <div className="pt-1.5 border-t border-white/5 flex items-center justify-between text-[10px] text-gray-300">
                    <div className="flex items-center gap-1 text-[#E5C07B] font-semibold truncate pr-2">
                      {item.promocionPrincipal?.titulo ? (
                        <>
                          <Tag className="w-3 h-3 shrink-0" />
                          <span className="truncate">{item.promocionPrincipal.titulo}</span>
                        </>
                      ) : (
                        <span className="text-gray-400 font-normal">Ver ficha</span>
                      )}
                    </div>

                    <div className="shrink-0 flex items-center gap-1 text-gray-400">
                      <MapPin className="w-3 h-3 text-[#E5C07B]" />
                      <span>
                        {item.distancia?.split('•')[0] || `${(item.distanciaKm || 0.5) * 1000} m`}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Footer de Marca */}
        <div className="text-center text-[10px] text-gray-400 pt-4 pb-2 tracking-wide">
          {comercio.nombre} • LATITUD •{' '}
          {comercio.esPremium ? 'Comercio Destacado' : 'Comercio Adherido'}
        </div>
      </div>

      {/* =====================================================================
          MODAL 1: VISOR LIGHTBOX DE GALERÍA DE FOTOS (.WEBP HD)
         ===================================================================== */}
      {lightboxIndex !== null && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-lg flex flex-col justify-between p-5 animate-fadeIn">
          {/* Header del Lightbox */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-[#F5D77F] font-semibold">
              <Images className="w-4 h-4 text-[#E5C07B]" />
              <span>
                Foto {lightboxIndex + 1} de {galleryImages.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Imagen Central y Controles Anterior / Siguiente */}
          <div className="relative my-auto flex items-center justify-center">
            <img
              src={galleryImages[lightboxIndex]}
              alt={`${comercio.nombre} - Foto ${lightboxIndex + 1}`}
              className="max-h-[62vh] w-full max-w-md object-contain rounded-2xl border border-white/10 shadow-2xl"
            />

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === 0 ? galleryImages.length - 1 : prev - 1
                    )
                  }
                  className="absolute left-2 w-10 h-10 rounded-full bg-black/70 border border-white/15 flex items-center justify-center text-white hover:border-[#D4AF37] hover:text-[#F5D77F] cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === galleryImages.length - 1 ? 0 : prev + 1
                    )
                  }
                  className="absolute right-2 w-10 h-10 rounded-full bg-black/70 border border-white/15 flex items-center justify-center text-white hover:border-[#D4AF37] hover:text-[#F5D77F] cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          {/* Tira Inferior de Miniaturas */}
          <div className="flex items-center justify-center gap-2 overflow-x-auto py-2">
            {galleryImages.map((img, idx) => (
              <button
                key={`thumb-${idx}`}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className={`w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                  lightboxIndex === idx
                    ? 'border-[#F5D77F] scale-105 shadow-gold-glow/40'
                    : 'border-white/15 opacity-50 hover:opacity-90'
                }`}
              >
                <img src={img} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: ESCRIBIR RESEÑA INTERACTIVA EN TIEMPO REAL
         ===================================================================== */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-5 animate-fadeIn">
          <form
            onSubmit={handlePublishReview}
            className="relative w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#1A1812] via-[#141418] to-[#0E0E12] border border-[#D4AF37]/60 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.9)] space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowReviewModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#E5C07B]">
                COMUNIDAD LATITUD
              </span>
              <h3 className="font-serif text-lg font-bold text-white mt-0.5">
                Calificar a {comercio.nombre}
              </h3>
            </div>

            {/* Selector Interactivo de Estrellas (1 a 5) */}
            <div className="p-3.5 rounded-2xl bg-[#0B0B0E] border border-white/10 text-center space-y-2">
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const active = starValue <= newReviewRating;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      onClick={() => setNewReviewRating(starValue)}
                      className="p-1 transition-transform hover:scale-110 cursor-pointer"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          active
                            ? 'fill-[#F5D77F] stroke-[#F5D77F]'
                            : 'stroke-gray-600 text-transparent'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-semibold text-[#F5D77F] block">
                {newReviewRating === 5
                  ? '5 ★ — Excelente experiencia'
                  : newReviewRating === 4
                  ? '4 ★ — Muy recomendable'
                  : newReviewRating === 3
                  ? '3 ★ — Buena atención'
                  : newReviewRating === 2
                  ? '2 ★ — Regular'
                  : '1 ★ — Para mejorar'}
              </span>
            </div>

            {/* Nombre y Comentario */}
            <div className="space-y-2.5">
              <div>
                <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                  Tu nombre visible
                </label>
                <input
                  type="text"
                  value={newReviewAuthor}
                  onChange={(e) => setNewReviewAuthor(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">
                  Tu comentario *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Contale a otros turistas qué te pareció la atención, el lugar o el descuento con QR..."
                  value={newReviewComment}
                  onChange={(e) => setNewReviewComment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#D4AF37] resize-none"
                />
              </div>

              {/* Sugerencias rápidas 1-clic */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Excelente atención y aceptaron el cupón QR al instante.',
                  'Muy buena relación precio-calidad, súper recomendable.',
                  'Hermoso ambiente y vista increíble.'
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setNewReviewComment(sample)}
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-gray-300 text-left transition-colors cursor-pointer"
                  >
                    + "{sample.slice(0, 38)}..."
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-gold-gradient text-[#0B0B0E] font-extrabold text-xs uppercase tracking-wider shadow-gold-glow cursor-pointer"
            >
              Publicar Reseña
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
