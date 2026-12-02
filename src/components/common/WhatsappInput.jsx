import React, { useEffect, useState } from 'react';
import { Phone, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  parseArgentinaWhatsapp,
  sanitizeAreaCode,
  sanitizeLocalNumber,
  formatArgentinaWhatsapp,
  validateArgentinaWhatsapp
} from '../../utils/contactFormatters';

/**
 * Input estandarizado de WhatsApp comercial para Argentina:
 * [ +54 9 ] [ Cód. Área (sin 0) ] [ Número (sin 15) ]
 * Emite siempre el formato limpio "+54 9 3541 612345" hacia el formulario padre.
 */
export default function WhatsappInput({
  value = '',
  onChange,
  label = 'WhatsApp comercial',
  required = true,
  defaultAreaPlaceholder = '3541'
}) {
  const initialParsed = parseArgentinaWhatsapp(value);
  const [areaCode, setAreaCode] = useState(initialParsed.areaCode);
  const [localNumber, setLocalNumber] = useState(initialParsed.localNumber);

  // Sincronizar si el valor externo cambia (por ejemplo al cambiar de sucursal en Mi Local)
  useEffect(() => {
    const currentFormatted = formatArgentinaWhatsapp(areaCode, localNumber);
    if (value && value !== currentFormatted) {
      const parsed = parseArgentinaWhatsapp(value);
      setAreaCode(parsed.areaCode);
      setLocalNumber(parsed.localNumber);
    } else if (!value && (areaCode || localNumber)) {
      setAreaCode('');
      setLocalNumber('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const emitChange = (nextArea, nextLocal) => {
    const formatted = formatArgentinaWhatsapp(nextArea, nextLocal);
    if (onChange) onChange(formatted);
  };

  const handleAreaChange = (e) => {
    const clean = sanitizeAreaCode(e.target.value);
    setAreaCode(clean);
    emitChange(clean, localNumber);
  };

  const handleNumberChange = (e) => {
    const clean = sanitizeLocalNumber(e.target.value);
    setLocalNumber(clean);
    emitChange(areaCode, clean);
  };

  const validation = validateArgentinaWhatsapp(areaCode, localNumber);
  const hasAnyInput = areaCode.length > 0 || localNumber.length > 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-semibold text-gray-300 flex items-center gap-1">
          <Phone className="w-3.5 h-3.5 text-[#E5C07B]" />
          <span>
            {label} {required && <span className="text-[#E5C07B]">*</span>}
          </span>
        </label>
        <span className="text-[10px] text-gray-500">Sin 0 ni 15</span>
      </div>

      {/* 3 Cajas Estandarizadas: Prefijo fijo + Característica + Número */}
      <div className="grid grid-cols-[76px_92px_1fr] gap-2">
        {/* Prefijo País + Móvil AR */}
        <div className="flex flex-col">
          <div className="h-[44px] bg-[#181611] border border-[#D4AF37]/40 rounded-2xl px-2.5 flex items-center justify-center text-xs font-extrabold text-[#F5D77F] tracking-wide select-none">
            +54 9
          </div>
          <span className="text-[9px] text-gray-500 text-center mt-1">
            País
          </span>
        </div>

        {/* Código de Área / Característica */}
        <div className="flex flex-col">
          <input
            type="tel"
            inputMode="numeric"
            autoComplete="tel-area-code"
            required={required}
            value={areaCode}
            onChange={handleAreaChange}
            placeholder={defaultAreaPlaceholder}
            maxLength={4}
            aria-label="Código de área sin cero"
            className="h-[44px] w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-2xl px-3 text-xs font-mono font-bold text-white text-center placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-[#D4AF37] transition-all"
          />
          <span className="text-[9px] text-gray-500 text-center mt-1">
            Cód. área
          </span>
        </div>

        {/* Número Local */}
        <div className="flex flex-col">
          <input
            type="tel"
            inputMode="numeric"
            autoComplete="tel-local"
            required={required}
            value={localNumber}
            onChange={handleNumberChange}
            placeholder="612345"
            maxLength={8}
            aria-label="Número de celular sin quince"
            className="h-[44px] w-full bg-[#0B0B0E] border border-white/10 focus:border-[#D4AF37] rounded-2xl px-3.5 text-xs font-mono font-bold text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-[#D4AF37] transition-all"
          />
          <span className="text-[9px] text-gray-500 pl-1 mt-1">
            Número (sin 15)
          </span>
        </div>
      </div>

      {/* Estado y Vista Previa del Link Directo */}
      {hasAnyInput && (
        <div
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[10px] ${
            validation.valid
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
          }`}
        >
          {validation.valid ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">
                Link WhatsApp verificado:{' '}
                <strong className="text-white font-mono">
                  {formatArgentinaWhatsapp(areaCode, localNumber)}
                </strong>
              </span>
            </>
          ) : (
            <>
              <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{validation.reason}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
