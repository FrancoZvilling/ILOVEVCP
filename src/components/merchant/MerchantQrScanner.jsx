import React, { useState, useEffect, useRef, useMemo, useId } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  ScanLine,
  QrCode,
  Camera,
  CameraOff,
  Keyboard,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  RotateCcw,
  Loader2
} from 'lucide-react';
import { parseCouponQrPayload } from '../../utils/couponQrPayload';

function getInitials(name = '') {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function MerchantQrScanner({
  business,
  coupons = [],
  onValidateCoupon
}) {
  const [scanStatus, setScanStatus] = useState('idle'); // 'idle' | 'detected' | 'success' | 'error'
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [detectedScan, setDetectedScan] = useState(null); // { coupon, touristId, touristName, isQrPayload }
  const [confirmedMeta, setConfirmedMeta] = useState(null);
  const [errorText, setErrorText] = useState('');

  const reactId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const scannerRef = useRef(null);
  const scannerRegionId = `latitud-qr-reader-${reactId}`;
  const isProcessingDecodeRef = useRef(false);

  // Cupones pertenecientes a este comercio
  const businessCoupons = useMemo(
    () => coupons.filter((c) => c.comercioId === business?.id),
    [coupons, business?.id]
  );

  // Historial en vivo de canjes validados en este local, ordenado cronológicamente (más reciente primero)
  const liveHistory = useMemo(
    () =>
      businessCoupons
        .flatMap((c) =>
          (c.historialCanjes || []).map((h) => ({
            ...h,
            tituloPromo: c.titulo,
            descuento: h.descuento || c.descuento,
            codigo: c.codigo
          }))
        )
        .sort((a, b) => {
          const timeA = a.fechaCanjeIso ? new Date(a.fechaCanjeIso).getTime() : 0;
          const timeB = b.fechaCanjeIso ? new Date(b.fechaCanjeIso).getTime() : 0;
          return timeB - timeA;
        }),
    [businessCoupons]
  );

  const stopCameraSafely = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
      } catch {
        // Ignorar si ya estaba detenida
      }
      try {
        await instance.clear();
      } catch {
        // Ignorar limpieza si el DOM ya se desmontó
      }
    }
    setIsCameraActive(false);
    setIsStartingCamera(false);
    isProcessingDecodeRef.current = false;
  };

  // Apagar la cámara automáticamente al desmontar el componente o cambiar de comercio
  useEffect(() => {
    return () => {
      stopCameraSafely();
    };
  }, [business?.id]);

  // Procesa cualquier código leído (desde cámara QR o ingreso manual)
  const processScannedText = async (rawText) => {
    const parsed = parseCouponQrPayload(rawText);

    if (!parsed.code) {
      setErrorText('Ingresá o escaneá un código de cupón válido.');
      setScanStatus('error');
      return;
    }

    if (business?.estado === 'pausado') {
      setErrorText(
        'Tu comercio se encuentra pausado actualmente. Contactá al Administrador para reactivarlo.'
      );
      setScanStatus('error');
      return;
    }

    const found = coupons.find(
      (c) =>
        c.codigo?.toUpperCase() === parsed.code ||
        c.id?.toUpperCase() === parsed.code
    );

    if (!found) {
      setErrorText(
        `El código "${parsed.code}" no existe o expiró. Verificalo con el cliente.`
      );
      setScanStatus('error');
      return;
    }

    if (found.comercioId !== business?.id) {
      setErrorText(
        `Este cupón pertenece a otro local (${found.comercioNombre}).`
      );
      setScanStatus('error');
      return;
    }

    if (found.activa === false) {
      setErrorText(
        `La promoción "${found.titulo}" está pausada. Activala desde la pestaña Mi Local para poder canjearla.`
      );
      setScanStatus('error');
      return;
    }

    await stopCameraSafely();
    setErrorText('');
    setDetectedScan({
      coupon: found,
      touristId: parsed.touristId,
      touristName: parsed.touristName,
      isQrPayload: parsed.isQrPayload
    });
    setScanStatus('detected');
  };

  // Encender la cámara trasera real del dispositivo (con fallback a webcam en escritorio)
  const handleStartCamera = async () => {
    if (isStartingCamera || isCameraActive) return;

    setErrorText('');
    setScanStatus('idle');
    setIsStartingCamera(true);
    setIsCameraActive(true);
    isProcessingDecodeRef.current = false;

    // Esperar 1 frame para que el div contenedor exista en el DOM
    await new Promise((resolve) => setTimeout(resolve, 60));

    try {
      const html5QrCode = new Html5Qrcode(scannerRegionId, { verbose: false });
      scannerRef.current = html5QrCode;

      const config = {
        fps: 10,
        qrbox: { width: 200, height: 200 },
        aspectRatio: 1.0
      };

      const onDecodedSuccess = (decodedText) => {
        if (isProcessingDecodeRef.current) return;
        isProcessingDecodeRef.current = true;
        processScannedText(decodedText);
      };

      const onDecodeIgnore = () => {
        // Silencioso en frames sin QR
      };

      try {
        await html5QrCode.start(
          { facingMode: 'environment' },
          config,
          onDecodedSuccess,
          onDecodeIgnore
        );
      } catch {
        // Fallback para dispositivos sin cámara trasera (ej. notebook con webcam frontal)
        const cameras = await Html5Qrcode.getCameras();
        if (!cameras || cameras.length === 0) {
          throw new Error('NO_CAMERA');
        }
        await html5QrCode.start(
          cameras[0].id,
          config,
          onDecodedSuccess,
          onDecodeIgnore
        );
      }

      setIsStartingCamera(false);
    } catch (err) {
      await stopCameraSafely();
      const rawMsg = String(err?.message || err || '');
      if (rawMsg.includes('NO_CAMERA') || rawMsg.includes('NotFoundError')) {
        setErrorText(
          'No se detectó ninguna cámara en este dispositivo. Usá el código alfanumérico manual debajo.'
        );
      } else if (
        rawMsg.includes('NotAllowedError') ||
        rawMsg.includes('Permission')
      ) {
        setErrorText(
          'Permiso de cámara denegado. Habilitalo en el navegador o ingresá el código manualmente debajo.'
        );
      } else {
        setErrorText(
          'No se pudo iniciar la cámara QR (asegurate de usar HTTPS). Podés validar con el código manual debajo.'
        );
      }
      setScanStatus('error');
    }
  };

  // Validar un código alfanumérico ingresado manualmente
  const handleVerifyManualCode = async (e) => {
    if (e) e.preventDefault();
    await processScannedText(manualCode);
  };

  // Confirmar el canje en mostrador mediante RPC segura en Supabase
  const handleConfirmRedemption = async () => {
    if (!detectedScan?.coupon || isConfirming) return;

    setIsConfirming(true);
    setErrorText('');

    try {
      const res = onValidateCoupon
        ? await onValidateCoupon({
            couponId: detectedScan.coupon.id,
            codigo: detectedScan.coupon.codigo,
            comercioId: business?.id,
            touristId: detectedScan.touristId || null,
            touristAlias:
              detectedScan.touristName || 'Turista en Mostrador'
          })
        : { ok: true };

      if (res && res.ok === false) {
        setErrorText(
          res.error || 'El servidor rechazó la validación de este cupón.'
        );
        setScanStatus('error');
        setDetectedScan(null);
        return;
      }

      setConfirmedMeta({
        turista:
          res?.data?.turista_alias ||
          detectedScan.touristName ||
          'Turista en Mostrador',
        fecha: res?.data?.fecha_canje || 'Recién verificado'
      });
      setScanStatus('success');
    } catch {
      setErrorText(
        'Error de conexión al validar el cupón. Intentá nuevamente.'
      );
      setScanStatus('error');
      setDetectedScan(null);
    } finally {
      setIsConfirming(false);
    }
  };

  const handleReset = async () => {
    await stopCameraSafely();
    setScanStatus('idle');
    setManualCode('');
    setDetectedScan(null);
    setConfirmedMeta(null);
    setErrorText('');
  };

  const detectedCoupon = detectedScan?.coupon || null;
  const detectedTouristDisplay =
    detectedScan?.touristName ||
    (detectedScan?.isQrPayload
      ? 'Turista Verificado'
      : 'Cliente en Mostrador (Código manual)');

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Aviso amigable si el comercio recién aprobado aún no creó promociones */}
      {businessCoupons.length === 0 && (
        <div className="p-3.5 rounded-2xl bg-[#1C1A14] border border-[#D4AF37]/45 text-xs text-[#F5D77F] flex items-start gap-2.5">
          <QrCode className="w-4 h-4 shrink-0 mt-0.5 text-[#E5C07B]" />
          <span className="leading-snug">
            Todavía no tenés promociones QR activas. Creá tu primer beneficio desde la pestaña{' '}
            <strong className="text-white">Mi Local</strong> para empezar a validar clientes en mostrador.
          </span>
        </div>
      )}

      {/* 1. VISTA PRINCIPAL: CÁMARA QR REAL + CÓDIGO MANUAL DE RESPALDO */}
      {(scanStatus === 'idle' || scanStatus === 'error') && (
        <>
          {/* Visor Real de Cámara QR */}
          <div className="bg-[#141418] border border-gold-border/50 rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#E5C07B]" />
                <h2 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold">
                  Escáner de Mostrador
                </h2>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                  isCameraActive
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 animate-pulse'
                    : 'bg-white/5 border-white/10 text-gray-300'
                }`}
              >
                {isCameraActive ? '● CÁMARA ACTIVA' : '● CÁMARA LISTA'}
              </span>
            </div>

            {/* Cuadro Visor Real o Estado en Reposo */}
            <div className="relative min-h-[240px] rounded-2xl bg-[#070709] border border-white/10 overflow-hidden flex flex-col items-center justify-center">
              {isCameraActive ? (
                <div className="w-full relative">
                  <div
                    id={scannerRegionId}
                    className="w-full overflow-hidden rounded-2xl [&_video]:w-full [&_video]:object-cover"
                  />
                  {isStartingCamera && (
                    <div className="absolute inset-0 bg-[#070709]/85 flex flex-col items-center justify-center gap-2 text-xs text-[#F5D77F]">
                      <Loader2 className="w-6 h-6 animate-spin" />
                      <span>Iniciando cámara trasera...</span>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Fondo sutil de rejilla */}
                  <div
                    className="absolute inset-0 opacity-15 pointer-events-none"
                    style={{
                      backgroundImage:
                        'radial-gradient(#D4AF37 0.75px, transparent 0.75px)',
                      backgroundSize: '18px 18px'
                    }}
                  />

                  {/* Marco de Enfoque con 4 Esquinas Doradas */}
                  <div className="relative w-36 h-36 flex items-center justify-center">
                    <span className="absolute top-0 left-0 w-6 h-6 border-t-[3px] border-l-[3px] border-[#F5D77F] rounded-tl-xl" />
                    <span className="absolute top-0 right-0 w-6 h-6 border-t-[3px] border-r-[3px] border-[#F5D77F] rounded-tr-xl" />
                    <span className="absolute bottom-0 left-0 w-6 h-6 border-b-[3px] border-l-[3px] border-[#F5D77F] rounded-bl-xl" />
                    <span className="absolute bottom-0 right-0 w-6 h-6 border-b-[3px] border-r-[3px] border-[#F5D77F] rounded-br-xl" />

                    <QrCode className="w-16 h-16 text-white/20" />
                    <div className="absolute inset-x-2 h-0.5 bg-gradient-to-r from-transparent via-[#F5D77F] to-transparent shadow-[0_0_12px_#F5D77F] animate-scanline" />
                  </div>

                  <p className="relative z-10 text-[11px] font-medium text-gray-300 mt-3 px-4 text-center">
                    Tocá el botón dorado para encender la cámara y leer el QR del cliente
                  </p>
                </>
              )}
            </div>

            {/* Botón Principal: Encender o Detener Cámara Real */}
            {isCameraActive ? (
              <button
                type="button"
                onClick={stopCameraSafely}
                className="w-full py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-gray-200 font-bold text-xs tracking-wide uppercase flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <CameraOff className="w-4 h-4 text-rose-400" />
                <span>Detener Cámara</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isStartingCamera}
                onClick={handleStartCamera}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] font-bold text-xs sm:text-sm tracking-wide uppercase flex items-center justify-center gap-2 shadow-gold-glow hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-70"
              >
                <ScanLine className="w-4 h-4 stroke-[2.5]" />
                <span>Activar Cámara y Escanear QR</span>
              </button>
            )}
          </div>

          {/* Ingreso de Código Alfanumérico de Respaldo */}
          <form
            onSubmit={handleVerifyManualCode}
            className="bg-[#141418] border border-white/5 rounded-3xl p-4 sm:p-5 space-y-3 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-[#E5C07B]" />
                <h3 className="text-xs font-bold text-white">
                  Código de Respaldo Manual
                </h3>
              </div>
              <span className="text-[10px] text-gray-500">
                Sin cámara
              </span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => {
                  setManualCode(e.target.value.toUpperCase());
                  if (scanStatus === 'error') setScanStatus('idle');
                }}
                placeholder="EJ: LAGO-20-8912"
                className="flex-1 bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3.5 py-2.5 text-xs font-mono uppercase tracking-wider text-white placeholder-gray-600 focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 hover:border-gold-border text-xs font-bold text-[#F5D77F] cursor-pointer transition-all shrink-0"
              >
                Validar
              </button>
            </div>

            {/* Mensaje de Error Real */}
            {scanStatus === 'error' && errorText && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2 text-xs text-red-400 animate-fadeIn">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorText}</span>
              </div>
            )}
          </form>
        </>
      )}

      {/* 2. ESTADO: CUPÓN DETECTADO (CONFIRMACIÓN EN MOSTRADOR) */}
      {scanStatus === 'detected' && detectedCoupon && (
        <div className="bg-[#141418] border-2 border-[#D4AF37] rounded-3xl p-5 space-y-4 shadow-[0_12px_36px_rgba(212,175,55,0.25)] animate-fadeIn">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <span className="px-2.5 py-1 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#F5D77F] text-[10px] font-extrabold tracking-widest uppercase">
              CUPÓN DETECTADO
            </span>
            <span className="font-mono text-xs font-bold text-gray-300">
              #{detectedCoupon.codigo}
            </span>
          </div>

          {/* Datos Reales del Turista extraídos del QR */}
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#0B0B0E] border border-white/5">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#F5D77F] to-[#AA7C26] text-[#0B0B0E] font-serif font-extrabold text-sm flex items-center justify-center shrink-0">
              {getInitials(detectedTouristDisplay)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-bold text-white truncate">
                  {detectedTouristDisplay}
                </h3>
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>
              <p className="text-[11px] text-emerald-400 font-medium">
                {detectedScan?.touristId
                  ? 'Identidad QR verificada • Habilitado para canje'
                  : 'Cupón activo • Validación por código manual'}
              </p>
            </div>
          </div>

          {/* Detalle de la Promoción a Aplicar */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#1C1A14] to-[#121216] border border-gold-border/50 flex gap-3 items-center">
            <img
              src={detectedCoupon.imagen || '/logo.webp'}
              alt={detectedCoupon.titulo}
              className="w-14 h-14 rounded-xl object-cover shrink-0 border border-white/10"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <span className="inline-block px-2 py-0.5 rounded bg-[#D4AF37] text-[#0B0B0E] text-[10px] font-black uppercase">
                {detectedCoupon.descuento}
              </span>
              <h4 className="font-bold text-sm text-white leading-tight truncate">
                {detectedCoupon.titulo}
              </h4>
              <p className="text-[10px] text-gray-300 leading-snug">
                {detectedCoupon.condiciones}
              </p>
            </div>
          </div>

          {/* Botones Confirmar / Cancelar */}
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <button
              type="button"
              disabled={isConfirming}
              onClick={handleReset}
              className="col-span-1 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-xs font-bold text-gray-300 hover:text-white cursor-pointer transition-colors disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isConfirming}
              onClick={handleConfirmRedemption}
              className="col-span-2 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-[#0B0B0E] font-extrabold text-xs uppercase tracking-wide flex items-center justify-center gap-1.5 shadow-lg cursor-pointer transition-all disabled:opacity-60"
            >
              {isConfirming ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Validando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>Confirmar Canje</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* 3. ESTADO: CANJE VERIFICADO EN SERVIDOR CON ÉXITO */}
      {scanStatus === 'success' && detectedCoupon && (
        <div className="bg-gradient-to-b from-[#132018] via-[#141418] to-[#121216] border border-emerald-500/50 rounded-3xl p-6 text-center space-y-4 shadow-2xl animate-fadeIn">
          <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-emerald-400 mx-auto shadow-[0_0_24px_rgba(16,185,129,0.35)]">
            <CheckCircle2 className="w-9 h-9 stroke-[2.2]" />
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400">
              VISITA VERIFICADA EN SISTEMA
            </span>
            <h3 className="font-serif text-2xl font-bold text-white">
              ¡Canje Aprobado!
            </h3>
            <p className="text-xs text-gray-300 max-w-[260px] mx-auto leading-relaxed">
              Beneficio <strong className="text-[#F5D77F]">{detectedCoupon.descuento}</strong> registrado para <strong className="text-white">{confirmedMeta?.turista || detectedTouristDisplay}</strong>.
            </p>
            {confirmedMeta?.fecha && (
              <p className="text-[10px] font-mono text-emerald-400/90 pt-0.5">
                {confirmedMeta.fecha}
              </p>
            )}
          </div>

          <div className="p-3 rounded-2xl bg-black/40 border border-white/5 text-[11px] text-gray-400">
            El canje ya impactó en tiempo real en tus métricas y en la pantalla del turista.
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="w-full py-3.5 rounded-2xl bg-gold-gradient text-[#0B0B0E] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-gold-glow hover:brightness-105 cursor-pointer transition-all"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Escanear Siguiente Cliente</span>
          </button>
        </div>
      )}

      {/* 4. BITÁCORA RÁPIDA DE ÚLTIMOS CANJES EN MOSTRADOR */}
      <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 space-y-3 shadow-md">
        <div className="flex items-center justify-between pb-2 border-b border-white/5">
          <h3 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#E5C07B]" />
            <span>Últimos Canjes Verificados</span>
          </h3>
          <span className="px-2 py-0.5 rounded-full bg-[#D4AF37]/15 text-[#F5D77F] text-[10px] font-bold">
            {liveHistory.length}{' '}
            {liveHistory.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        {liveHistory.length === 0 ? (
          <p className="text-xs text-gray-500 text-center py-3">
            Todavía no hay canjes escaneados en este comercio.
          </p>
        ) : (
          <div className="space-y-2">
            {liveHistory.slice(0, 5).map((item, idx) => (
              <div
                key={item.id || idx}
                className="flex items-center justify-between p-2.5 rounded-2xl bg-[#0B0B0E] border border-white/5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate flex items-center gap-1.5">
                      <span>{item.turista || 'Turista Verificado'}</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#D4AF37]/20 text-[#F5D77F] font-bold">
                        {item.descuento || 'PROMO'}
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-400 truncate">
                      {item.fecha}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-gray-500 shrink-0 pl-2">
                  #{item.codigo?.split('-').pop() || 'OK'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
