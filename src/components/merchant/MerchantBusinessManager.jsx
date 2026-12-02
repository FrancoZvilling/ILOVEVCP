import React, { useState, useEffect } from 'react';
import {
  Tag,
  Plus,
  Clock,
  Phone,
  MapPin,
  CheckCircle2,
  Store,
  X,
  Save,
  Info,
  QrCode,
  Pencil,
  Trash2,
  AlertCircle,
  FileText,
  Camera,
  Upload,
  Star,
  Loader2
} from 'lucide-react';
import { uploadMultipleOptimizedWebpImages } from '../../services/storageService';

function generateUniquePromoCode(businessName = 'LOCAL', discount = 'VIP') {
  const prefix =
    String(businessName || 'LOCAL')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(' ')[0]
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 5) || 'PROMO';

  const shortTag =
    String(discount || 'VIP')
      .replace(/[^A-Z0-9]/gi, '')
      .slice(0, 4)
      .toUpperCase() || 'VIP';

  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${prefix}-${shortTag}-${suffix}`;
}

export default function MerchantBusinessManager({
  business,
  categories = [],
  coupons = [],
  onToggleCouponActive,
  onCreateCoupon,
  onUpdateCoupon,
  onDeleteCoupon,
  onUpdateBusiness
}) {
  const businessCoupons = coupons.filter((c) => c.comercioId === business?.id);

  // Estados para crear / editar promoción
  const [showPromoForm, setShowPromoForm] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState(null);
  const [confirmDeleteCouponId, setConfirmDeleteCouponId] = useState(null);
  const [isSavingPromo, setIsSavingPromo] = useState(false);
  const [promoForm, setPromoForm] = useState({
    titulo: '',
    descuento: '20% OFF',
    validez: 'Válido todos los días',
    condiciones: ''
  });
  const [promoFeedback, setPromoFeedback] = useState(null);

  // Estados sincronizados de datos del local + galería .webp HD
  const [esloganInput, setEsloganInput] = useState(business?.eslogan || '');
  const [horarioInput, setHorarioInput] = useState(business?.horario || '');
  const [whatsappInput, setWhatsappInput] = useState(business?.whatsapp || '');
  const [descripcionInput, setDescripcionInput] = useState(
    business?.descripcion || ''
  );
  const [fotosList, setFotosList] = useState(
    Array.isArray(business?.fotos) ? business.fotos : []
  );
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [isSavingBusiness, setIsSavingBusiness] = useState(false);
  const [businessFeedback, setBusinessFeedback] = useState(null);

  // Sincroniza los inputs si cambia el comercio activo (ej. cambio de sucursal o Realtime)
  useEffect(() => {
    setEsloganInput(business?.eslogan || '');
    setHorarioInput(business?.horario || '');
    setWhatsappInput(business?.whatsapp || '');
    setDescripcionInput(business?.descripcion || '');
    setFotosList(Array.isArray(business?.fotos) ? business.fotos : []);
  }, [
    business?.id,
    business?.eslogan,
    business?.horario,
    business?.whatsapp,
    business?.descripcion,
    business?.fotos
  ]);

  const discountPresets = ['15% OFF', '20% OFF', '30% OFF', '2x1', 'GIFT'];

  const showPromoMessage = (type, text) => {
    setPromoFeedback({ type, text });
    setTimeout(() => setPromoFeedback(null), 4000);
  };

  const showBusinessMessage = (type, text) => {
    setBusinessFeedback({ type, text });
    setTimeout(() => setBusinessFeedback(null), 3500);
  };

  const handleOpenNewPromo = () => {
    if (showPromoForm && !editingCouponId) {
      setShowPromoForm(false);
      return;
    }
    setEditingCouponId(null);
    setConfirmDeleteCouponId(null);
    setPromoForm({
      titulo: '',
      descuento: '20% OFF',
      validez: 'Válido todos los días',
      condiciones: ''
    });
    setShowPromoForm(true);
  };

  const handleStartEditPromo = (coupon) => {
    setConfirmDeleteCouponId(null);
    setEditingCouponId(coupon.id);
    setPromoForm({
      titulo: coupon.titulo || '',
      descuento: coupon.descuento || '20% OFF',
      validez: coupon.validez || 'Válido todos los días',
      condiciones: coupon.condiciones || ''
    });
    setShowPromoForm(true);
  };

  const handleSubmitPromoForm = async (e) => {
    e.preventDefault();
    if (!business?.id) return;

    if (!promoForm.titulo.trim() || !promoForm.descuento.trim()) {
      showPromoMessage('error', 'Completá el título del beneficio y el descuento.');
      return;
    }

    setIsSavingPromo(true);
    try {
      if (editingCouponId) {
        const updatedFields = {
          titulo: promoForm.titulo.trim(),
          descuento: promoForm.descuento.trim().toUpperCase(),
          validez: promoForm.validez.trim() || 'Válido todos los días',
          condiciones:
            promoForm.condiciones.trim() ||
            'Presentar el cupón QR antes de solicitar la cuenta.'
        };
        const res = onUpdateCoupon
          ? await onUpdateCoupon(editingCouponId, updatedFields)
          : { ok: true };
        if (res && res.ok === false) {
          showPromoMessage(
            'error',
            `No se pudo actualizar la promoción: ${res.error || 'Error de servidor'}`
          );
          return;
        }
        setEditingCouponId(null);
        setShowPromoForm(false);
        showPromoMessage(
          'success',
          `Promoción "${updatedFields.titulo}" actualizada en vivo.`
        );
      } else {
        const resolvedCategoryLabel =
          categories.find((c) => c.id === business.categoriaId)?.nombre ||
          business.categoriaNombre ||
          'Comercio';

        const newCoupon = {
          id: `promo-${Date.now()}`,
          comercioId: business.id,
          localidadId: business.localidadId || 'carlos-paz',
          comercioNombre: business.nombre,
          categoria: resolvedCategoryLabel,
          titulo: promoForm.titulo.trim(),
          descuento: promoForm.descuento.trim().toUpperCase(),
          codigo: generateUniquePromoCode(business.nombre, promoForm.descuento),
          imagen:
            business.fotos?.[0] ||
            'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
          validez: promoForm.validez.trim() || 'Válido todos los días',
          condiciones:
            promoForm.condiciones.trim() ||
            'Presentar el cupón QR antes de solicitar la cuenta.',
          guardado: false,
          activa: true,
          vecesUsado: 0,
          vecesUsadoGlobal: 0,
          misCanjesCount: 0,
          misCanjes: [],
          historialCanjes: []
        };

        const res = onCreateCoupon
          ? await onCreateCoupon(newCoupon)
          : { ok: true };
        if (res && res.ok === false) {
          showPromoMessage(
            'error',
            `No se pudo crear la promoción: ${res.error || 'Error de servidor'}`
          );
          return;
        }

        setShowPromoForm(false);
        setPromoForm({
          titulo: '',
          descuento: '20% OFF',
          validez: 'Válido todos los días',
          condiciones: ''
        });
        showPromoMessage(
          'success',
          `¡Promoción "${newCoupon.titulo}" creada con código #${newCoupon.codigo}!`
        );
      }
    } finally {
      setIsSavingPromo(false);
    }
  };

  const handleConfirmDeletePromo = async (coupon) => {
    const res = onDeleteCoupon ? await onDeleteCoupon(coupon.id) : { ok: true };
    setConfirmDeleteCouponId(null);
    if (res && res.ok === false) {
      showPromoMessage(
        'error',
        `No se pudo eliminar: ${res.error || 'Error de servidor'}`
      );
      return;
    }
    showPromoMessage('success', `Promoción "${coupon.titulo}" eliminada.`);
  };

  const handleUploadBusinessPhotos = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 4 - fotosList.length);
    const filesToUpload = files.slice(0, remainingSlots);
    if (filesToUpload.length === 0) return;

    setIsUploadingPhotos(true);
    setBusinessFeedback(null);
    try {
      const results = await uploadMultipleOptimizedWebpImages(
        filesToUpload,
        'comercios-fotos'
      );
      const uploadedUrls = results.map((r) => r.url).filter((u) => u && !u.startsWith('blob:'));
      if (uploadedUrls.length === 0) {
        throw new Error('No se pudieron guardar las imágenes en la nube.');
      }
      setFotosList((prev) => [...prev, ...uploadedUrls].slice(0, 4));
      showBusinessMessage(
        'success',
        `${uploadedUrls.length} ${
          uploadedUrls.length === 1 ? 'foto optimizada' : 'fotos optimizadas'
        } en .WEBP HD. Tocá "Guardar Cambios del Local" para publicar.`
      );
    } catch (err) {
      showBusinessMessage(
        'error',
        err?.message || 'No se pudo subir la imagen seleccionada.'
      );
    } finally {
      setIsUploadingPhotos(false);
      e.target.value = '';
    }
  };

  const handleSetCoverPhoto = (index) => {
    if (index <= 0 || index >= fotosList.length) return;
    setFotosList((prev) => {
      const next = [...prev];
      const [chosen] = next.splice(index, 1);
      return [chosen, ...next];
    });
  };

  const handleRemovePhoto = (index) => {
    if (fotosList.length <= 1) {
      showBusinessMessage(
        'error',
        'El comercio debe conservar al menos 1 foto visible.'
      );
      return;
    }
    setFotosList((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveBusinessInfo = async (e) => {
    e.preventDefault();
    if (!business?.id || !onUpdateBusiness) return;

    if (fotosList.some((u) => u.startsWith('blob:'))) {
      showBusinessMessage(
        'error',
        'Una de las fotos no se guardó en la nube. Quitala y volvé a subirla.'
      );
      return;
    }

    setIsSavingBusiness(true);
    try {
      const res = await onUpdateBusiness(business.id, {
        eslogan: esloganInput.trim(),
        horario: horarioInput.trim(),
        whatsapp: whatsappInput.trim(),
        descripcion: descripcionInput.trim(),
        fotos: fotosList
      });

      if (res && res.ok === false) {
        showBusinessMessage(
          'error',
          `No se pudieron guardar los cambios: ${res.error || 'Error de conexión'}`
        );
        return;
      }

      showBusinessMessage(
        'success',
        'Datos y fotos del local actualizados en vivo en la guía.'
      );
    } finally {
      setIsSavingBusiness(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* ========================================================
          1. GESTOR DE PROMOCIONES Y CUPONES QR (CRUD COMPLETO)
         ======================================================== */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#E5C07B]" />
              <span>Mis Promociones ({businessCoupons.length})</span>
            </h2>
            <p className="text-[10px] text-gray-400 mt-0.5">
              Creá, editá, pausá o eliminá tus cupones QR en tiempo real
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenNewPromo}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
              showPromoForm && !editingCouponId
                ? 'bg-white/10 text-gray-300 hover:text-white'
                : 'bg-gold-gradient text-[#0B0B0E] shadow-gold-glow/30 hover:brightness-105'
            }`}
          >
            {showPromoForm && !editingCouponId ? (
              <>
                <X className="w-3.5 h-3.5" />
                <span>Cerrar</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Nueva Promo</span>
              </>
            )}
          </button>
        </div>

        {/* Confirmación / Error de Promociones */}
        {promoFeedback && (
          <div
            className={`p-3 rounded-2xl border text-xs flex items-center gap-2 animate-fadeIn ${
              promoFeedback.type === 'error'
                ? 'bg-red-500/15 border-red-500/30 text-red-300'
                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
            }`}
          >
            {promoFeedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{promoFeedback.text}</span>
          </div>
        )}

        {/* Formulario Inline para Crear o Editar Promoción */}
        {showPromoForm && (
          <form
            onSubmit={handleSubmitPromoForm}
            className="bg-[#141418] border border-[#D4AF37]/60 rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl animate-fadeIn"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/5">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#E5C07B]" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  {editingCouponId
                    ? 'Editar Promoción QR'
                    : 'Crear Nuevo Beneficio QR'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowPromoForm(false);
                  setEditingCouponId(null);
                }}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Título */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-gray-300 block">
                Título del beneficio <span className="text-[#E5C07B]">*</span>
              </label>
              <input
                type="text"
                required
                value={promoForm.titulo}
                onChange={(e) =>
                  setPromoForm({ ...promoForm, titulo: e.target.value })
                }
                placeholder="Ej. Postre sin cargo en cenas o 25% OFF"
                className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none"
              />
            </div>

            {/* Descuento / Etiqueta Rápida */}
            <div className="space-y-2">
              <label className="text-[11px] font-semibold text-gray-300 block">
                Etiqueta destacada <span className="text-[#E5C07B]">*</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {discountPresets.map((preset) => {
                  const isSelected = promoForm.descuento === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setPromoForm({ ...promoForm, descuento: preset })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-gold-gradient text-[#0B0B0E]'
                          : 'bg-[#0B0B0E] border border-white/10 text-gray-400 hover:text-white'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                required
                value={promoForm.descuento}
                onChange={(e) =>
                  setPromoForm({ ...promoForm, descuento: e.target.value })
                }
                placeholder="O escribí uno personalizado (Ej. 25% OFF)"
                className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-600 focus:outline-none"
              />
            </div>

            {/* Validez y Condiciones */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-gray-300 block">
                Días / Validez
              </label>
              <input
                type="text"
                value={promoForm.validez}
                onChange={(e) =>
                  setPromoForm({ ...promoForm, validez: e.target.value })
                }
                placeholder="Ej. Válido de Jueves a Domingos"
                className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-gray-300 block">
                Condiciones / Letra chica
              </label>
              <textarea
                rows={2}
                value={promoForm.condiciones}
                onChange={(e) =>
                  setPromoForm({ ...promoForm, condiciones: e.target.value })
                }
                placeholder="Ej. Solo consumo en salón. No acumulable con otras promos."
                className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3.5 py-2 text-xs text-white placeholder-gray-600 focus:outline-none resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSavingPromo}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] font-bold text-xs uppercase tracking-wider shadow-gold-glow hover:brightness-105 cursor-pointer transition-all flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              {isSavingPromo ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : editingCouponId ? (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Guardar Cambios de la Promo</span>
                </>
              ) : (
                <span>Publicar Beneficio y Generar QR</span>
              )}
            </button>
          </form>
        )}

        {/* Lista de Promociones del Comercio */}
        <div className="space-y-3">
          {businessCoupons.length === 0 ? (
            <div className="p-6 rounded-3xl bg-[#141418] border border-white/5 text-center space-y-2">
              <p className="text-xs font-semibold text-gray-300">
                Todavía no cargaste promociones
              </p>
              <p className="text-[11px] text-gray-500">
                Tocá &quot;+ Nueva Promo&quot; para publicar tu primer cupón QR.
              </p>
            </div>
          ) : (
            businessCoupons.map((coupon) => {
              const isActive = coupon.activa !== false;
              const isConfirmingDelete = confirmDeleteCouponId === coupon.id;
              const totalUses = Number(
                coupon.vecesUsadoGlobal ?? coupon.vecesUsado ?? 0
              );

              return (
                <div
                  key={coupon.id}
                  className={`rounded-3xl p-4 border transition-all space-y-3 ${
                    isActive
                      ? 'bg-[#141418] border-gold-border/50 shadow-md'
                      : 'bg-[#101014] border-white/5 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-[#D4AF37] text-[#0B0B0E] text-[10px] font-black uppercase">
                          {coupon.descuento}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                            isActive
                              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                              : 'bg-white/5 border-white/10 text-gray-400'
                          }`}
                        >
                          {isActive ? '● ACTIVA' : 'PAUSADA'}
                        </span>
                        <span className="font-mono text-[10px] text-gray-400">
                          #{coupon.codigo}
                        </span>
                      </div>

                      <h3 className="font-bold text-sm text-white leading-tight">
                        {coupon.titulo}
                      </h3>
                      <p className="text-[11px] text-gray-400">
                        {coupon.validez} • {coupon.condiciones}
                      </p>
                    </div>

                    {/* Switch Activar / Pausar */}
                    <button
                      type="button"
                      onClick={() =>
                        onToggleCouponActive && onToggleCouponActive(coupon.id)
                      }
                      className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 mt-1 ${
                        isActive ? 'bg-[#D4AF37]' : 'bg-gray-700'
                      }`}
                      title={isActive ? 'Pausar promoción' : 'Activar promoción'}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white transition-all absolute top-0.5 ${
                          isActive ? 'right-0.5' : 'left-0.5'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Confirmación Segura de Borrado de Promo */}
                  {isConfirmingDelete && (
                    <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/40 space-y-2 animate-fadeIn">
                      <p className="text-xs text-red-200 leading-snug">
                        ¿Eliminar la promoción{' '}
                        <strong>&quot;{coupon.titulo}&quot;</strong>? Los turistas dejarán de verla y este QR quedará inactivo.
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCouponId(null)}
                          className="py-1.5 rounded-xl bg-white/5 text-xs font-semibold text-gray-300 hover:text-white cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmDeletePromo(coupon)}
                          className="py-1.5 rounded-xl bg-red-500 hover:bg-red-400 text-black font-bold text-xs cursor-pointer"
                        >
                          Sí, Eliminar
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-white/5 text-[11px] text-gray-400">
                    <span>
                      Usos verificados:{' '}
                      <strong className="text-[#F5D77F]">
                        {totalUses} {totalUses === 1 ? 'canje' : 'canjes'}
                      </strong>
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleStartEditPromo(coupon)}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-semibold text-gray-200 hover:text-[#F5D77F] flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Editar</span>
                      </button>
                      {onDeleteCoupon && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteCouponId(
                              isConfirmingDelete ? null : coupon.id
                            )
                          }
                          className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                            isConfirmingDelete
                              ? 'bg-red-500 border-red-500 text-black'
                              : 'bg-white/5 border-white/10 text-gray-400 hover:text-red-400 hover:border-red-500/40'
                          }`}
                          title="Eliminar promoción"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* ========================================================
          2. EDICIÓN DE DATOS Y GALERÍA DE FOTOS DEL LOCAL
         ======================================================== */}
      <form
        onSubmit={handleSaveBusinessInfo}
        className="bg-[#141418] border border-white/5 rounded-3xl p-4 sm:p-5 space-y-4 shadow-lg"
      >
        <div className="flex items-center justify-between pb-2 border-b border-white/5">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-[#E5C07B]" />
            <h2 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold">
              Datos y Fotos de Mi Local
            </h2>
          </div>
        </div>

        {/* Confirmación / Error del Local */}
        {businessFeedback && (
          <div
            className={`p-3 rounded-2xl border text-xs flex items-center gap-2 animate-fadeIn ${
              businessFeedback.type === 'error'
                ? 'bg-red-500/15 border-red-500/30 text-red-300'
                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
            }`}
          >
            {businessFeedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{businessFeedback.text}</span>
          </div>
        )}

        {/* Dirección fija (solo lectura por gobernanza) */}
        <div className="p-3 rounded-2xl bg-[#0B0B0E] border border-white/5 flex items-start gap-2.5 text-xs">
          <MapPin className="w-4 h-4 text-[#E5C07B] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-semibold text-white truncate">
              {business?.direccion}
            </p>
            <p className="text-[10px] text-gray-500 mt-0.5">
              Ubicación verificada • Para modificar dirección o rubro, contactá al Admin.
            </p>
          </div>
        </div>

        {/* Eslogan */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-gray-300 block">
            Eslogan / Especialidad
          </label>
          <input
            type="text"
            value={esloganInput}
            onChange={(e) => setEsloganInput(e.target.value)}
            className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none"
          />
        </div>

        {/* Horarios */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-gray-300 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#E5C07B]" />
            <span>Horarios de atención</span>
          </label>
          <input
            type="text"
            value={horarioInput}
            onChange={(e) => setHorarioInput(e.target.value)}
            className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none"
          />
        </div>

        {/* WhatsApp */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-gray-300 flex items-center gap-1">
            <Phone className="w-3.5 h-3.5 text-[#E5C07B]" />
            <span>WhatsApp de reservas / consultas</span>
          </label>
          <input
            type="tel"
            value={whatsappInput}
            onChange={(e) => setWhatsappInput(e.target.value)}
            className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none"
          />
        </div>

        {/* Descripción pública */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-gray-300 flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-[#E5C07B]" />
            <span>Descripción del comercio</span>
          </label>
          <textarea
            rows={3}
            value={descripcionInput}
            onChange={(e) => setDescripcionInput(e.target.value)}
            placeholder="Contá qué ofrece tu comercio, platos recomendados o servicios..."
            className="w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none resize-none"
          />
        </div>

        {/* Galería de Fotos del Local (.webp HD) */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-semibold text-gray-300 flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-[#E5C07B]" />
              <span>Galería de fotos ({fotosList.length}/4)</span>
            </label>
            {fotosList.length < 4 && (
              <label className="px-2.5 py-1 rounded-xl bg-[#221D12] border border-[#D4AF37]/50 hover:border-[#D4AF37] text-[10px] font-bold text-[#F5D77F] flex items-center gap-1 cursor-pointer">
                {isUploadingPhotos ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Upload className="w-3 h-3" />
                )}
                <span>{isUploadingPhotos ? 'Subiendo...' : 'Subir foto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={isUploadingPhotos}
                  onChange={handleUploadBusinessPhotos}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {fotosList.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-white/10 bg-[#0B0B0E]"
              >
                <img
                  src={url}
                  alt={`Foto ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                {idx === 0 ? (
                  <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#D4AF37] text-[#0B0B0E] text-[9px] font-black uppercase flex items-center gap-0.5">
                    <Star className="w-2.5 h-2.5 fill-[#0B0B0E]" />
                    Portada
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSetCoverPhoto(idx)}
                    className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/80 hover:bg-[#D4AF37] text-white hover:text-[#0B0B0E] text-[9px] font-bold transition-colors cursor-pointer"
                  >
                    Hacer portada
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleRemovePhoto(idx)}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 border border-white/20 flex items-center justify-center text-white hover:text-red-400 cursor-pointer"
                  title="Quitar foto"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={isSavingBusiness || isUploadingPhotos}
          className="w-full py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-gold-border/50 hover:border-[#D4AF37] text-[#F5D77F] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
        >
          {isSavingBusiness ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Guardando...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>Guardar Cambios del Local</span>
            </>
          )}
        </button>

        <div className="flex items-start gap-1.5 text-[10px] text-gray-500 pt-1">
          <Info className="w-3.5 h-3.5 text-[#E5C07B] shrink-0 mt-0.5" />
          <span>
            Los cambios de horarios, descripción, fotos y promociones se reflejan en tiempo real en la app del turista.
          </span>
        </div>
      </form>
    </div>
  );
}
