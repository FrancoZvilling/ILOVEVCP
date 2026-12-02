import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  Copy,
  Sparkles,
  Clock,
  ShieldCheck,
  Bookmark,
  Repeat,
  PauseCircle
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { buildTouristCouponQrPayload } from '../../utils/couponQrPayload';
import { subscribeToTouristCouponRedemption } from '../../services/databaseService';

export default function ActiveCouponModal({
  coupon,
  touristUser = null,
  onClose,
  onToggleSave,
  onRedemptionDetected
}) {
  const [copied, setCopied] = useState(false);
  const [redemptionSuccess, setRedemptionSuccess] = useState(false);
  const [verifiedTimestamp, setVerifiedTimestamp] = useState('');

  const isPaused = Boolean(coupon?.isPaused || coupon?.activa === false);
  const personalUsesCount = Number(coupon?.misCanjesCount ?? 0);

  // Suscripción en Tiempo Real: cuando el comercio escanea y aprueba este QR,
  // el modal del turista cambia automáticamente a "¡Canje Registrado con Éxito!"
  useEffect(() => {
    if (!coupon?.id || !touristUser?.id || isPaused) return undefined;

    const unsubscribe = subscribeToTouristCouponRedemption({
      couponId: coupon.id,
      touristId: touristUser.id,
      onRedeemed: (canjeRow) => {
        const formattedTime = canjeRow?.fecha_canje
          ? new Date(canjeRow.fecha_canje).toLocaleString('es-AR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit'
            }) + ' hs'
          : 'Recién verificado';

        setVerifiedTimestamp(formattedTime);
        setRedemptionSuccess(true);
        if (onRedemptionDetected) {
          onRedemptionDetected();
        }
      }
    });

    return () => unsubscribe();
  }, [coupon?.id, touristUser?.id, isPaused, onRedemptionDetected]);

  if (!coupon) return null;

  const qrValue = buildTouristCouponQrPayload({
    codigo: coupon.codigo,
    touristId: touristUser?.id,
    touristName: touristUser?.nombre
  });

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(coupon.codigo);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none animate-fadeIn"
    >
      {/* Contenedor del Modal */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm bg-[#121217] border border-gold-border rounded-[32px] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.9)] flex flex-col max-h-[92vh]"
      >
        {/* Botón de Cierre Superior */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-black/60 backdrop-blur-md border border-white/10 flex items-center justify-center text-gray-300 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* 1. Header con Imagen de la Promo */}
        <div className="relative w-full h-36 bg-[#1A1A22] shrink-0">
          <img
            src={coupon.imagen || '/logo.webp'}
            alt={coupon.titulo}
            className={`w-full h-full object-cover ${isPaused ? 'grayscale opacity-50' : ''}`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121217] via-transparent to-black/50" />

          {/* Badge de Descuento */}
          <div className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/80 backdrop-blur-md border border-[#D4AF37]/50 text-[#F5D77F] text-xs font-bold shadow-md">
            <Sparkles className="w-3.5 h-3.5 text-[#F5D77F]" />
            <span>{coupon.descuento}</span>
          </div>

          {/* Badge de Recurrencia / Pausada */}
          {isPaused ? (
            <div className="absolute bottom-3 right-4 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-950/90 border border-red-500/40 text-[10px] text-red-300 font-semibold">
              <PauseCircle className="w-3 h-3 text-red-400" />
              <span>Promoción Pausada</span>
            </div>
          ) : (
            <div className="absolute bottom-3 right-4 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1C1A14]/90 border border-gold-border text-[10px] text-[#E5C07B] font-semibold">
              <Repeat className="w-3 h-3 text-[#E5C07B]" />
              <span>Uso Recurrente</span>
            </div>
          )}
        </div>

        {/* 2. Cuerpo del Cupón */}
        <div className="p-5 overflow-y-auto space-y-4 text-center">
          <div>
            <span className="text-[10px] tracking-widest text-[#E5C07B] uppercase font-bold">
              MEMBRESÍA LATITUD
            </span>
            <h2 className="font-serif text-xl font-bold text-white mt-0.5">
              {coupon.titulo}
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">{coupon.comercioNombre}</p>
          </div>

          {/* 3. Ticket con Código QR Personalizado */}
          <div className="relative bg-[#1A1A22] border border-dashed border-[#D4AF37]/60 rounded-2xl p-4 shadow-inner">
            {/* Muescas laterales de ticket */}
            <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#121217] border-r border-[#D4AF37]/60" />
            <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#121217] border-l border-[#D4AF37]/60" />

            {isPaused ? (
              <div className="py-6 flex flex-col items-center justify-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-red-500/15 border border-red-500/40 flex items-center justify-center text-red-400">
                  <PauseCircle className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-sm text-white">
                  Promoción temporalmente pausada
                </h3>
                <p className="text-xs text-gray-400 max-w-[240px] leading-relaxed">
                  El comercio desactivó momentáneamente este beneficio. Si vuelve a activarlo, tu QR se habilitará automáticamente.
                </p>
              </div>
            ) : redemptionSuccess ? (
              /* Feedback de Canje Registrado Automáticamente por el Comercio */
              <div className="py-6 flex flex-col items-center justify-center space-y-2 animate-scaleUp">
                <div className="w-14 h-14 rounded-full bg-[#25D366]/20 border border-[#25D366] flex items-center justify-center text-[#25D366] shadow-lg">
                  <Check className="w-7 h-7 stroke-[3]" />
                </div>
                <h3 className="font-bold text-base text-white">
                  ¡Canje Registrado con Éxito!
                </h3>
                <p className="text-xs text-gray-300 max-w-[240px]">
                  Descuento validado por el personal del comercio. Este beneficio sigue activo en tu cuenta para tu próxima visita.
                </p>
                {verifiedTimestamp && (
                  <span className="text-[10px] font-mono text-emerald-400">
                    Verificado: {verifiedTimestamp}
                  </span>
                )}
                <div className="mt-2 p-2 rounded-xl bg-black/40 border border-white/5 w-full text-[11px] text-gray-400 flex items-center justify-between">
                  <span>Tus visitas verificadas:</span>
                  <span className="font-bold text-[#F5D77F]">
                    {personalUsesCount} {personalUsesCount === 1 ? 'visita' : 'visitas'}
                  </span>
                </div>
              </div>
            ) : (
              /* Código QR Personalizado Listo para Escanear por el Comerciante */
              <div className="flex flex-col items-center">
                <div className="p-3 bg-white rounded-2xl shadow-xl">
                  <QRCodeSVG
                    value={qrValue || coupon.codigo}
                    size={168}
                    level="M"
                    fgColor="#0B0B0E"
                  />
                </div>

                <div className="flex items-center gap-1.5 mt-3 text-xs text-[#25D366] font-semibold">
                  <div className="w-2 h-2 rounded-full bg-[#25D366] animate-pulse" />
                  <span>Mostrá este QR al mozo o recepcionista</span>
                </div>

                <div className="mt-1 inline-flex items-center gap-1 text-[10px] text-gray-400">
                  <ShieldCheck className="w-3 h-3 text-[#E5C07B]" />
                  <span>Validación exclusiva en mostrador • Confirmación en vivo</span>
                </div>

                {/* Código Alfanumérico de Respaldo */}
                <div className="mt-2.5 inline-flex items-center gap-2 bg-[#0E0E12] border border-gold-border px-3 py-1.5 rounded-xl">
                  <span className="font-mono text-xs font-bold text-[#F5D77F] tracking-wider">
                    #{coupon.codigo}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="text-gray-400 hover:text-white transition-colors cursor-pointer"
                    title="Copiar código"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-green-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Conteo personal de usos históricos del turista */}
                {personalUsesCount > 0 && (
                  <p className="text-[10px] text-gray-400 mt-2">
                    Utilizaste este beneficio{' '}
                    <span className="text-[#E5C07B] font-bold">
                      {personalUsesCount} {personalUsesCount === 1 ? 'vez' : 'veces'}
                    </span>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 4. Condiciones de Uso */}
          <div className="text-left bg-white/5 rounded-xl p-3 space-y-1 text-[11px] text-gray-300">
            <div className="flex items-center gap-1.5 text-gray-400 font-medium">
              <Clock className="w-3 h-3 text-[#E5C07B]" />
              <span>{coupon.validez}</span>
            </div>
            <p className="text-gray-400 pl-4">{coupon.condiciones}</p>
          </div>

          {/* 5. Acción Principal: Guardar Cupón o Cerrar tras Canje */}
          <div className="space-y-2 pt-1">
            {!redemptionSuccess ? (
              <button
                type="button"
                onClick={() => onToggleSave && onToggleSave(coupon.id)}
                className={`w-full py-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  coupon.guardado
                    ? 'bg-[#1C1810] border-[#D4AF37] text-[#E5C07B]'
                    : 'bg-gold-gradient text-black hover:brightness-105 shadow-gold-glow'
                }`}
              >
                <Bookmark
                  className={`w-4 h-4 ${coupon.guardado ? 'fill-[#E5C07B]' : ''}`}
                />
                <span>
                  {coupon.guardado
                    ? '✓ Guardado en Mis Cupones'
                    : 'Guardar cupón en Mis Cupones'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 rounded-xl bg-gold-gradient text-black font-bold text-xs uppercase tracking-wider cursor-pointer shadow-gold-glow hover:brightness-105"
              >
                Listo, cerrar ventana
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
