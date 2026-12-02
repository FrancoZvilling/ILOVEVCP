import React, { useEffect, useState } from 'react';
import { Clock, Plus, Trash2, Sparkles } from 'lucide-react';
import {
  SCHEDULE_DAY_OPTIONS,
  DEFAULT_SCHEDULE_STATE,
  formatScheduleStateToString,
  parseScheduleString
} from '../../utils/contactFormatters';

/**
 * Selector estandarizado de Horarios de Atención (2 bloques fijos configurables).
 * Genera siempre un formato uniforme para toda la app LATITUD y se guarda en la
 * columna TEXT `horario` sin cambios en la base de datos.
 */
export default function ScheduleBuilderInput({
  value = '',
  onChange,
  label = 'Horarios de atención'
}) {
  const initial = parseScheduleString(value);
  const [schedule, setSchedule] = useState(initial.state);
  const [legacyTextNotice, setLegacyTextNotice] = useState(
    !initial.parsed && value ? value : ''
  );

  // Al montar con valor vacío (ej: registro nuevo), emitir el horario estándar inicial
  useEffect(() => {
    if (!value && onChange) {
      onChange(formatScheduleStateToString(DEFAULT_SCHEDULE_STATE));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincronizar si el valor cambia desde afuera (ej. al cambiar de sucursal)
  useEffect(() => {
    const currentFormatted = formatScheduleStateToString(schedule);
    if (value && value !== currentFormatted && value !== legacyTextNotice) {
      const parsed = parseScheduleString(value);
      if (parsed.parsed) {
        setSchedule(parsed.state);
        setLegacyTextNotice('');
      } else {
        setLegacyTextNotice(value);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const applyScheduleChange = (nextState) => {
    setSchedule(nextState);
    setLegacyTextNotice('');
    if (onChange) {
      onChange(formatScheduleStateToString(nextState));
    }
  };

  const updateBlock = (blockKey, patch) => {
    const nextBlock = { ...schedule[blockKey], ...patch };
    const nextState = {
      ...schedule,
      [blockKey]: nextBlock
    };
    // Si el bloque 1 elige "Todos los días", desactivamos bloque 2 automáticamente para evitar duplicados
    if (blockKey === 'block1' && nextBlock.days === 'Todos los días') {
      nextState.hasBlock2 = false;
    }
    applyScheduleChange(nextState);
  };

  const toggleBlock2 = (enabled) => {
    const nextState = {
      ...schedule,
      hasBlock2: enabled,
      block2: enabled
        ? {
            ...schedule.block2,
            days:
              schedule.block2?.days === schedule.block1?.days
                ? 'Sáb y Dom'
                : schedule.block2?.days || 'Sáb y Dom'
          }
        : schedule.block2
    };
    applyScheduleChange(nextState);
  };

  const previewText = legacyTextNotice || formatScheduleStateToString(schedule);

  const renderBlockCard = (blockKey, title, canRemove = false) => {
    const block = schedule[blockKey];
    const isClosed = Boolean(block.closed);

    return (
      <div className="bg-[#0B0B0E] border border-white/10 rounded-2xl p-3 space-y-2.5">
        {/* Cabecera del Bloque: Título + Estado Abierto/Cerrado */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#C9A66B]">
            {title}
          </span>

          <div className="flex items-center gap-1.5">
            {blockKey === 'block2' && (
              <div className="inline-flex rounded-lg bg-[#141418] border border-white/10 p-0.5">
                <button
                  type="button"
                  onClick={() => updateBlock(blockKey, { closed: false })}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                    !isClosed
                      ? 'bg-[#D4AF37] text-[#0B0B0E]'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Abierto
                </button>
                <button
                  type="button"
                  onClick={() => updateBlock(blockKey, { closed: true })}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                    isClosed
                      ? 'bg-red-500/80 text-white'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Cerrado
                </button>
              </div>
            )}

            {canRemove && (
              <button
                type="button"
                onClick={() => toggleBlock2(false)}
                className="w-6 h-6 rounded-lg bg-white/5 hover:bg-red-500/20 text-gray-400 hover:text-red-400 flex items-center justify-center transition-colors cursor-pointer"
                title="Quitar segundo bloque"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Fila de Días */}
        <div className="space-y-1">
          <label className="text-[10px] text-gray-400 block">Días</label>
          <select
            value={block.days}
            onChange={(e) => updateBlock(blockKey, { days: e.target.value })}
            className="w-full bg-[#141418] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none cursor-pointer"
          >
            {SCHEDULE_DAY_OPTIONS.filter((opt) =>
              blockKey === 'block2' ? opt !== 'Todos los días' : true
            ).map((opt) => (
              <option key={opt} value={opt} className="bg-[#141418] text-white">
                {opt}
              </option>
            ))}
          </select>
        </div>

        {/* Cuadrados fijos de Horario (Desde / Hasta) */}
        {!isClosed ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] text-gray-400 block">
                  {block.hasSplitShift ? '1° turno · Desde' : 'Abre a las'}
                </label>
                <input
                  type="time"
                  value={block.open1}
                  onChange={(e) =>
                    updateBlock(blockKey, { open1: e.target.value || '09:00' })
                  }
                  className="w-full bg-[#141418] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none [color-scheme:dark]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-gray-400 block">
                  {block.hasSplitShift ? '1° turno · Hasta' : 'Cierra a las'}
                </label>
                <input
                  type="time"
                  value={block.close1}
                  onChange={(e) =>
                    updateBlock(blockKey, { close1: e.target.value || '20:00' })
                  }
                  className="w-full bg-[#141418] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none [color-scheme:dark]"
                />
              </div>
            </div>

            {/* Horario cortado / 2do turno opcional */}
            {block.hasSplitShift ? (
              <div className="pt-1.5 border-t border-white/5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-[#E5C07B]">
                    2° turno (horario cortado)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateBlock(blockKey, { hasSplitShift: false })
                    }
                    className="text-[10px] text-gray-400 hover:text-red-400 transition-colors cursor-pointer"
                  >
                    Quitar 2° turno
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 block">
                      2° turno · Desde
                    </label>
                    <input
                      type="time"
                      value={block.open2}
                      onChange={(e) =>
                        updateBlock(blockKey, {
                          open2: e.target.value || '17:00'
                        })
                      }
                      className="w-full bg-[#141418] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none [color-scheme:dark]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 block">
                      2° turno · Hasta
                    </label>
                    <input
                      type="time"
                      value={block.close2}
                      onChange={(e) =>
                        updateBlock(blockKey, {
                          close2: e.target.value || '21:00'
                        })
                      }
                      className="w-full bg-[#141418] border border-white/10 focus:border-[#D4AF37] rounded-xl px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none [color-scheme:dark]"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => updateBlock(blockKey, { hasSplitShift: true })}
                className="text-[10px] font-semibold text-[#E5C07B] hover:text-[#F5D77F] flex items-center gap-1 pt-0.5 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Agregar horario cortado (ej. mañana y tarde)</span>
              </button>
            )}
          </div>
        ) : (
          <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-[11px] text-red-300 font-medium text-center">
            Marcado como cerrado en {block.days}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-semibold text-gray-300 flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-[#E5C07B]" />
          <span>{label}</span>
        </label>
        <span className="text-[10px] text-gray-500">Formato oficial LATITUD</span>
      </div>

      {legacyTextNotice && (
        <div className="p-2.5 rounded-xl bg-[#1C1A14] border border-[#D4AF37]/30 text-[10px] text-[#F5D77F]">
          Horario actual guardado: <strong className="text-white">{legacyTextNotice}</strong>. Ajustá cualquier selector debajo para estandarizarlo automáticamente.
        </div>
      )}

      {/* Bloque 1: Horario Principal */}
      {renderBlockCard('block1', 'Franja 1 (Principal)', false)}

      {/* Bloque 2: Fines de semana / Otros días (si Franja 1 no es "Todos los días") */}
      {schedule.block1.days !== 'Todos los días' &&
        (schedule.hasBlock2 ? (
          renderBlockCard('block2', 'Franja 2 (Fines de semana / Otros días)', true)
        ) : (
          <button
            type="button"
            onClick={() => toggleBlock2(true)}
            className="w-full py-2.5 px-3 rounded-2xl bg-[#0B0B0E] border border-dashed border-[#D4AF37]/40 hover:border-[#D4AF37] text-[11px] font-semibold text-[#E5C07B] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar 2ª franja (ej. Sáb y Dom o Cerrado)</span>
          </button>
        ))}

      {/* Vista previa exacta de cómo se verá en la tarjeta del local */}
      <div className="px-3 py-2.5 rounded-xl bg-[#181611] border border-[#D4AF37]/25 space-y-1">
        <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-[#C9A66B]">
          <Sparkles className="w-3 h-3 text-[#E5C07B]" />
          <span>Así se verá en la ficha de tu local</span>
        </div>
        <p className="text-[11px] font-medium text-[#FAF6EE] leading-snug">
          {previewText}
        </p>
      </div>
    </div>
  );
}
