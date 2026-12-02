import React, { useState } from 'react';
import {
  Store,
  Sparkles,
  Heart,
  CheckCircle2,
  MapPin,
  ChevronRight,
  ShieldCheck,
  Bell,
  FileText,
  LogOut,
  ArrowRight,
  UserCheck,
  Bookmark,
  Clock,
  AlertCircle,
  Plus,
  Pencil,
  Check,
  X,
  Loader2
} from 'lucide-react';

export default function ProfileView({
  user = {
    nombre: '',
    firstName: '',
    lastName: '',
    email: '',
    telefono: '',
    iniciales: 'TU',
    zona: 'tu ciudad',
    rol: 'tourist'
  },
  savedCount = 0,
  redeemedCount = 0,
  ownedBusinesses = [],
  pendingOwnedBusinesses = [],
  rejectedOwnedBusinesses = [],
  onOpenSavedBusinesses,
  onOpenSecurity,
  onOpenTerms,
  onRegisterBusiness,
  onUpdateName,
  onRoleChange,
  onLogout
}) {
  const [notificationsActive, setNotificationsActive] = useState(true);
  const [isEditingName, setIsEditingName] = useState(false);
  const [firstNameDraft, setFirstNameDraft] = useState('');
  const [lastNameDraft, setLastNameDraft] = useState('');
  const [isSavingName, setIsSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState(null);

  const handleStartEditName = () => {
    const fallbackParts = String(user.nombre || '').trim().split(/\s+/);
    setFirstNameDraft(user.firstName || fallbackParts[0] || '');
    setLastNameDraft(
      user.lastName || (fallbackParts.length > 1 ? fallbackParts.slice(1).join(' ') : '')
    );
    setNameFeedback(null);
    setIsEditingName(true);
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    const cleanFirst = firstNameDraft.trim();
    const cleanLast = lastNameDraft.trim();
    if (!cleanFirst) {
      setNameFeedback({ type: 'error', text: 'Ingresá al menos tu nombre.' });
      return;
    }

    setIsSavingName(true);
    setNameFeedback(null);
    try {
      const res = onUpdateName
        ? await onUpdateName({ firstName: cleanFirst, lastName: cleanLast })
        : { ok: true };

      if (res && res.ok === false) {
        setNameFeedback({
          type: 'error',
          text: res.error || 'No se pudo actualizar tu nombre.'
        });
        return;
      }

      setIsEditingName(false);
      setNameFeedback({ type: 'success', text: 'Nombre actualizado en tu perfil.' });
      setTimeout(() => setNameFeedback(null), 3000);
    } finally {
      setIsSavingName(false);
    }
  };

  const hasOwnedBusiness = ownedBusinesses.length > 0;
  const hasPendingBusiness = pendingOwnedBusinesses.length > 0;
  const latestRejected = rejectedOwnedBusinesses[0] || null;
  const zoneLabel = user.zona || 'tu ciudad';

  return (
    <div className="w-full min-h-screen bg-[#0B0B0E] text-[#F5F5F7] p-5 pb-24 overflow-x-hidden select-none">
      {/* 1. SECCIÓN B2B / ESTADO REAL DEL COMERCIO DEL USUARIO */}
      {hasOwnedBusiness ? (
        <div className="relative rounded-3xl p-5 mb-6 overflow-hidden bg-gradient-to-br from-[#241E10] via-[#1A1710] to-[#121217] border border-[#D4AF37]/60 shadow-[0_10px_25px_rgba(212,175,55,0.2)]">
          <div className="absolute -top-10 -right-10 w-32 h-32 bg-[#D4AF37]/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-bold tracking-widest uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>COMERCIO ACTIVO</span>
              </div>
              {hasPendingBusiness && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[9px] font-bold">
                  +{pendingOwnedBusinesses.length} en revisión
                </span>
              )}
            </div>

            <div>
              <h2 className="font-serif text-lg font-bold text-white tracking-wide leading-snug">
                {ownedBusinesses.length === 1
                  ? ownedBusinesses[0].nombre
                  : `${ownedBusinesses.length} comercios activos`}
              </h2>
              <p className="text-xs text-gray-300 mt-1 leading-relaxed">
                Ingresá a tu Panel de Mostrador para escanear cupones QR, editar promociones y ver tus métricas en tiempo real.
              </p>
            </div>

            <div className="space-y-2 pt-0.5">
              <button
                type="button"
                onClick={() => onRoleChange && onRoleChange('merchant')}
                className="w-full py-3 px-4 rounded-xl bg-gold-gradient text-[#0B0B0E] font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-gold-glow hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
              >
                <Store className="w-4 h-4 stroke-[2.3]" />
                <span>Abrir Panel de Comercio</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </button>

              <button
                type="button"
                onClick={onRegisterBusiness}
                className="w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-[#E5C07B] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Registrar otra sucursal o comercio</span>
              </button>
            </div>
          </div>
        </div>
      ) : hasPendingBusiness ? (
        <div className="relative rounded-3xl p-5 mb-6 overflow-hidden bg-gradient-to-br from-[#231D10] via-[#171510] to-[#121217] border border-amber-400/50 shadow-[0_10px_25px_rgba(245,158,11,0.14)]">
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-extrabold tracking-widest uppercase">
              <Clock className="w-3 h-3" />
              <span>SOLICITUD EN REVISIÓN</span>
            </div>

            <div>
              <h2 className="font-serif text-lg font-bold text-white tracking-wide leading-snug">
                Estamos revisando &quot;{pendingOwnedBusinesses[0].nombre}&quot;
              </h2>
              <p className="text-xs text-gray-300 mt-1 leading-relaxed">
                Tu comercio ya fue recibido y está en la cola de moderación. Apenas sea aprobado, acá mismo se habilitará tu <strong className="text-[#F5D77F]">Panel de Comercio</strong>.
              </p>
            </div>

            {pendingOwnedBusinesses.length > 1 && (
              <p className="text-[11px] text-amber-300 font-medium">
                Tenés {pendingOwnedBusinesses.length} solicitudes pendientes de revisión.
              </p>
            )}

            <button
              type="button"
              onClick={onRegisterBusiness}
              className="w-full py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-gray-200 hover:text-[#F5D77F] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#E5C07B]" />
              <span>Registrar otro comercio diferente</span>
            </button>
          </div>
        </div>
      ) : latestRejected ? (
        <div className="relative rounded-3xl p-5 mb-6 overflow-hidden bg-gradient-to-br from-[#221316] via-[#171215] to-[#121217] border border-rose-500/40 shadow-lg">
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-extrabold tracking-widest uppercase">
              <AlertCircle className="w-3 h-3" />
              <span>SOLICITUD NO APROBADA</span>
            </div>

            <div>
              <h2 className="font-serif text-base font-bold text-white leading-snug">
                Tu solicitud para &quot;{latestRejected.nombre}&quot; fue observada
              </h2>
              <p className="text-xs text-rose-200/90 mt-1 leading-relaxed">
                Motivo: <strong>{latestRejected.motivoRechazo || 'Revisá los datos o fotos enviadas'}</strong>. Podés corregir la información y volver a postularlo.
              </p>
            </div>

            <button
              type="button"
              onClick={onRegisterBusiness}
              className="w-full py-3 px-4 rounded-xl bg-gold-gradient text-[#0B0B0E] font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-gold-glow hover:brightness-105 transition-all cursor-pointer"
            >
              <span>Enviar nueva solicitud</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>
      ) : (
        <div className="relative rounded-3xl p-5 mb-6 overflow-hidden bg-gradient-to-br from-[#241E10] via-[#1A1710] to-[#121217] border border-[#D4AF37]/50 shadow-[0_10px_25px_rgba(212,175,55,0.18)]">
          {/* Glow dorado decorativo */}
          <div className="absolute -top-10 -right-10 w-32 h-32 bg-[#D4AF37]/20 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F5D77F] text-[10px] font-bold tracking-widest uppercase">
              <Store className="w-3 h-3 text-[#F5D77F]" />
              <span>ACCESO COMERCIANTES</span>
            </div>

            <div>
              <h2 className="font-serif text-lg font-bold text-white tracking-wide leading-snug">
                ¿Tenés un negocio en {zoneLabel}?
              </h2>
              <p className="text-xs text-gray-300 mt-1 leading-relaxed">
                Publicá tu local en <span className="text-[#F5D77F] font-semibold">LATITUD</span> y atraé miles de turistas a tu mesa o mostrador.
              </p>
            </div>

            <button
              type="button"
              onClick={onRegisterBusiness}
              className="w-full mt-1 py-3 px-4 rounded-xl bg-gold-gradient text-[#0B0B0E] font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-gold-glow hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
            >
              <span>Registrar mi Comercio</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>
      )}

      {/* 2. CABECERA DE USUARIO */}
      <div className="bg-[#141418] border border-white/5 rounded-3xl p-5 mb-5 shadow-lg space-y-4">
        <div className="flex items-center gap-4">
          {/* Avatar con Iniciales y Borde Dorado */}
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#F5D77F] via-[#D4AF37] to-[#AA7C26] p-0.5 shrink-0 shadow-md">
            <div className="w-full h-full rounded-full bg-[#121217] flex items-center justify-center text-lg font-bold font-serif text-[#F5D77F]">
              {user.iniciales}
            </div>
          </div>

          {/* Información del Usuario */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-lg text-white truncate">
                {user.nombre || 'Usuario sin sesión iniciada'}
              </h1>
              {onUpdateName && !isEditingName && (
                <button
                  type="button"
                  onClick={handleStartEditName}
                  className="w-7 h-7 rounded-lg bg-white/5 hover:bg-[#D4AF37]/20 border border-white/10 hover:border-[#D4AF37]/50 flex items-center justify-center text-gray-400 hover:text-[#F5D77F] transition-all cursor-pointer shrink-0"
                  title="Editar nombre y apellido"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-xs text-gray-400 truncate">
              {user.email || 'Iniciá sesión para sincronizar tu cuenta'}
            </p>
            {user.telefono && (
              <p className="text-[11px] text-gray-400 font-mono mt-0.5">
                {user.telefono}
              </p>
            )}
          </div>
        </div>

        {/* Editor Inline de Nombre y Apellido */}
        {isEditingName && (
          <form
            onSubmit={handleSaveName}
            className="p-3.5 rounded-2xl bg-[#0B0B0E] border border-[#D4AF37]/50 space-y-2.5 animate-fadeIn"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#F5D77F]">
                Editar tu nombre visible
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsEditingName(false);
                  setNameFeedback(null);
                }}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                maxLength={40}
                value={firstNameDraft}
                onChange={(e) => setFirstNameDraft(e.target.value)}
                placeholder="Nombre *"
                className="w-full bg-[#141418] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none"
              />
              <input
                type="text"
                maxLength={40}
                value={lastNameDraft}
                onChange={(e) => setLastNameDraft(e.target.value)}
                placeholder="Apellido"
                className="w-full bg-[#141418] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isSavingName}
                className="flex-1 py-2 rounded-xl bg-gold-gradient text-[#0B0B0E] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-105 disabled:opacity-60"
              >
                {isSavingName ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                )}
                <span>{isSavingName ? 'Guardando...' : 'Guardar nombre'}</span>
              </button>
              <button
                type="button"
                disabled={isSavingName}
                onClick={() => {
                  setIsEditingName(false);
                  setNameFeedback(null);
                }}
                className="px-3 py-2 rounded-xl bg-white/5 text-gray-300 hover:text-white text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* Confirmación o error al editar nombre */}
        {nameFeedback && (
          <div
            className={`px-3 py-2 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 animate-fadeIn ${
              nameFeedback.type === 'error'
                ? 'bg-red-500/15 border-red-500/30 text-red-300'
                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
            }`}
          >
            {nameFeedback.type === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{nameFeedback.text}</span>
          </div>
        )}

        {/* Badge de Pase Turístico */}
        <div className="p-2.5 rounded-2xl bg-gradient-to-r from-[#D4AF37]/15 via-[#1A1710] to-[#141418] border border-[#D4AF37]/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#F5D77F]" />
            <span className="text-xs font-bold text-[#F5D77F] tracking-wide">
              Pase de Beneficios Activo
            </span>
          </div>
          <span className="text-[10px] text-gray-400 font-medium">
            Acceso 100% Gratuito
          </span>
        </div>

        {/* 3. RESUMEN MÉTRICO */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/5">
          <div
            onClick={onOpenSavedBusinesses}
            className="flex flex-col items-center justify-center py-2.5 px-1 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-center gap-1.5 text-[#E5C07B] h-6">
              <Heart className="w-4 h-4 fill-[#E5C07B]" />
              <span className="font-bold text-sm text-white">{savedCount}</span>
            </div>
            <span className="text-[10px] text-gray-400 font-medium mt-0.5">
              Guardados
            </span>
          </div>

          <div className="flex flex-col items-center justify-center py-2.5 px-1 rounded-2xl bg-white/[0.04]">
            <div className="flex items-center justify-center gap-1.5 text-[#25D366] h-6">
              <CheckCircle2 className="w-4 h-4" />
              <span className="font-bold text-sm text-white">{redeemedCount}</span>
            </div>
            <span className="text-[10px] text-gray-400 font-medium mt-0.5">
              Visitas
            </span>
          </div>

          <div className="flex flex-col items-center justify-center py-2.5 px-1 rounded-2xl bg-white/[0.04]">
            <div className="flex items-center justify-center gap-1 text-[#E5C07B] h-6">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="font-bold text-[11px] text-white truncate max-w-[74px] tracking-tight">
                {user.zona}
              </span>
            </div>
            <span className="text-[10px] text-gray-400 font-medium mt-0.5">
              Ubicación
            </span>
          </div>
        </div>
      </div>

      {/* 4. MENÚ DE OPCIONES (DARK LUXURY GROUP) */}
      <div className="space-y-4">
        {/* Grupo 1: Contenido Personal */}
        <div className="bg-[#141418] border border-white/5 rounded-3xl overflow-hidden shadow-md divide-y divide-white/5">
          {/* Mis Guardados (Locales y Eventos) */}
          <button
            type="button"
            onClick={onOpenSavedBusinesses}
            className="w-full p-4 flex items-center justify-between text-left hover:bg-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#E5C07B]/10 border border-[#E5C07B]/20 flex items-center justify-center text-[#E5C07B]">
                <Bookmark className="w-4 h-4 fill-[#E5C07B]" />
              </div>
              <div>
                <span className="text-sm font-semibold text-white block">
                  Mis Guardados
                </span>
                <span className="text-[11px] text-gray-400">
                  Locales y eventos para visitar
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#F5D77F] text-xs font-bold">
                {savedCount}
              </span>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </div>
          </button>

          {/* Seguridad y Contraseña */}
          <button
            type="button"
            onClick={onOpenSecurity}
            className="w-full p-4 flex items-center justify-between text-left hover:bg-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-300">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <span className="text-sm font-semibold text-white block">
                  Seguridad y Contraseña
                </span>
                <span className="text-[11px] text-gray-400">
                  Actualizar clave y teléfono
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400" />
          </button>
        </div>

        {/* Grupo 2: Preferencias y Legales */}
        <div className="bg-[#141418] border border-white/5 rounded-3xl overflow-hidden shadow-md divide-y divide-white/5">
          {/* Notificaciones */}
          <div className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-300">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <span className="text-sm font-semibold text-white block">
                  Notificaciones de Promociones
                </span>
                <span className="text-[11px] text-gray-400">
                  Alertas de nuevos beneficios cerca tuyo
                </span>
              </div>
            </div>

            {/* Switch Toggle */}
            <button
              type="button"
              onClick={() => setNotificationsActive(!notificationsActive)}
              className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                notificationsActive ? 'bg-[#D4AF37]' : 'bg-gray-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform absolute top-0.5 ${
                  notificationsActive ? 'right-0.5' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          {/* Términos y Privacidad (GPS) */}
          <button
            type="button"
            onClick={onOpenTerms}
            className="w-full p-4 flex items-center justify-between text-left hover:bg-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-300">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <span className="text-sm font-semibold text-white block">
                  Términos, Privacidad & GPS
                </span>
                <span className="text-[11px] text-gray-400">
                  Políticas de geolocalización y datos
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400" />
          </button>
        </div>

        {/* Grupo 3: Acceso Administrador (exclusivo si rol === 'admin') */}
        {user?.rol === 'admin' && (
          <div className="bg-[#141418] border border-[#D4AF37]/40 rounded-3xl p-4 shadow-md space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F5D77F] uppercase tracking-wider flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Acceso Administrador</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-bold text-emerald-400 uppercase">
                Verificado
              </span>
            </div>

            <button
              type="button"
              onClick={() => onRoleChange && onRoleChange('admin')}
              className="w-full py-3 px-4 rounded-2xl bg-gold-gradient text-[#0B0B0E] text-xs font-extrabold uppercase tracking-wider flex items-center justify-between shadow-gold-glow/30 hover:brightness-105 transition-all cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 stroke-[2.3]" />
                <span>Abrir Panel Administrador General</span>
              </span>
              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        )}

        {/* Botón de Cerrar Sesión */}
        <button
          type="button"
          onClick={onLogout}
          className="w-full p-4 rounded-3xl bg-[#141418] border border-white/5 hover:border-red-500/30 flex items-center justify-center gap-2 text-xs font-bold text-red-400 hover:text-red-300 transition-colors cursor-pointer shadow-md"
        >
          <LogOut className="w-4 h-4" />
          <span>Cerrar Sesión</span>
        </button>

        {/* Versión de la Aplicación */}
        <p className="text-center text-[10px] text-gray-400 pt-2 tracking-wide">
          LATITUD • PWA v1.0.0
        </p>
      </div>
    </div>
  );
}
