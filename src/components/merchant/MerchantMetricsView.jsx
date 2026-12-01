import React, { useState, useMemo, useEffect } from 'react';
import {
  QrCode,
  Eye,
  Navigation,
  Heart,
  MessageCircle,
  TrendingUp,
  Clock,
  CheckCircle2,
  Flame,
  Users,
  ShieldCheck,
  Tag
} from 'lucide-react';
import {
  filterRedemptionsByPeriod,
  computeWeeklyDayBreakdown,
  computePeakTimeSlots,
  getTodayWeekdayIndex
} from '../../utils/metricsHelpers';

export default function MerchantMetricsView({ business, coupons = [] }) {
  const [period, setPeriod] = useState('week'); // 'today' | 'week' | 'month' | 'all'
  const [selectedDayIndex, setSelectedDayIndex] = useState(() => getTodayWeekdayIndex());

  // Cupones reales pertenecientes a este local
  const businessCoupons = useMemo(
    () => coupons.filter((c) => c.comercioId === business?.id),
    [coupons, business?.id]
  );

  // Todos los canjes reales del comercio enriquecidos con título/descuento/código
  const allBusinessLogs = useMemo(
    () =>
      businessCoupons.flatMap((c) =>
        (c.historialCanjes || []).map((h) => ({
          ...h,
          cliente: h.turista || 'Turista Verificado',
          descuento: h.descuento || c.descuento,
          titulo: c.titulo,
          codigo: c.codigo,
          promocionId: c.id
        }))
      ),
    [businessCoupons]
  );

  // Canjes filtrados por el período temporal real seleccionado (Hoy / Semana / Mes / Total)
  const filteredLogs = useMemo(
    () => filterRedemptionsByPeriod(allBusinessLogs, period),
    [allBusinessLogs, period]
  );

  const globalCounterSum = businessCoupons.reduce(
    (acc, c) => acc + Number(c.vecesUsadoGlobal ?? c.vecesUsado ?? 0),
    0
  );

  const periodCanjesCount =
    period === 'all'
      ? Math.max(filteredLogs.length, globalCounterSum)
      : filteredLogs.length;

  // Métricas reales acumuladas del comercio (sincronizadas con Supabase)
  const realVistas = Number(business?.vistasPerfil || 0);
  const realComoLlegar = Number(business?.clicsRutaMapa || 0);
  const realWhatsapp = Number(business?.clicsWhatsapp || 0);
  const realGuardados = Number(business?.guardadosCount || 0);

  const periodLabels = {
    today: 'Hoy',
    week: 'Últimos 7 días',
    month: 'Últimos 30 días',
    all: 'Histórico total'
  };

  const currentStats = {
    label: periodLabels[period],
    canjes: periodCanjesCount,
    trend: periodCanjesCount > 0 ? 'En vivo' : 'Sin actividad',
    vistas: realVistas,
    comoLlegar: realComoLlegar,
    whatsapp: realWhatsapp,
    guardados: realGuardados
  };

  // Desglose REAL por día de la semana (Lun–Dom) según `fecha_canje`
  const { days: weeklyActivity, peakDayIndex, maxCount } = useMemo(
    () => computeWeeklyDayBreakdown(filteredLogs),
    [filteredLogs]
  );

  useEffect(() => {
    setSelectedDayIndex(peakDayIndex);
  }, [peakDayIndex, period]);

  const maxDayCount = Math.max(maxCount, 1);

  // Franjas horarias de mayor demanda calculadas 100% con datos reales
  const peakTimeSlots = useMemo(
    () => computePeakTimeSlots(filteredLogs),
    [filteredLogs]
  );

  // Rendimiento real por promoción del comercio dentro del período seleccionado
  const promoPerformance = useMemo(
    () =>
      businessCoupons.map((c) => {
        const promoLogs = filteredLogs.filter((l) => l.promocionId === c.id);
        const usos =
          period === 'all'
            ? Math.max(promoLogs.length, Number(c.vecesUsadoGlobal ?? c.vecesUsado ?? 0))
            : promoLogs.length;
        return {
          id: c.id,
          titulo: c.titulo,
          descuento: c.descuento,
          codigo: c.codigo,
          usos,
          activa: c.activa !== false
        };
      }),
    [businessCoupons, filteredLogs, period]
  );

  const totalPromoUsos = promoPerformance.reduce((acc, p) => acc + p.usos, 0);

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* 1. Selector de Período Temporal (100% Funcional sobre fecha_canje real) */}
      <div className="grid grid-cols-4 p-1 rounded-2xl bg-[#141418] border border-white/10 shadow-inner">
        {[
          { id: 'today', label: 'Hoy' },
          { id: 'week', label: 'Semana' },
          { id: 'month', label: 'Mes' },
          { id: 'all', label: 'Total' }
        ].map((item) => {
          const isActive = period === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`py-2 px-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] text-[#0B0B0E] shadow-sm'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 2. KPIs Principales de Seguimiento (Sin Montos ni Datos Sensibles) */}
      <div className="grid grid-cols-2 gap-3">
        {/* KPI 1: Cupones Canjeados (Conectado en vivo y filtrado por período) */}
        <div className="bg-gradient-to-br from-[#1C1A14] via-[#141418] to-[#121216] border border-gold-border/60 rounded-3xl p-4 space-y-2 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center text-[#F5D77F]">
              <QrCode className="w-4 h-4" />
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[9px] font-extrabold flex items-center gap-0.5">
              <TrendingUp className="w-2.5 h-2.5" />
              {currentStats.trend}
            </span>
          </div>
          <div>
            <div className="font-serif text-2xl font-black text-white leading-none">
              {currentStats.canjes}
            </div>
            <p className="text-[11px] text-[#E5C07B] font-semibold mt-1">
              Cupones Canjeados
            </p>
            <p className="text-[9px] text-gray-400">
              {currentStats.label}
            </p>
          </div>
        </div>

        {/* KPI 2: Visualizaciones en Guía */}
        <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 space-y-2 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#E5C07B]">
              <Eye className="w-4 h-4" />
            </div>
            <span className="text-[9px] text-gray-400 font-semibold">
              Acumulado
            </span>
          </div>
          <div>
            <div className="font-serif text-2xl font-black text-white leading-none">
              {currentStats.vistas.toLocaleString('es-AR')}
            </div>
            <p className="text-[11px] text-gray-200 font-semibold mt-1">
              Vistas de Ficha
            </p>
            <p className="text-[9px] text-gray-400">
              Turistas viendo tu local
            </p>
          </div>
        </div>

        {/* KPI 3: Clics en "Cómo llegar" */}
        <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 space-y-2 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#E5C07B]">
              <Navigation className="w-4 h-4" />
            </div>
            <span className="text-[9px] text-[#E5C07B] font-semibold">
              Maps / Radar
            </span>
          </div>
          <div>
            <div className="font-serif text-2xl font-black text-white leading-none">
              {currentStats.comoLlegar}
            </div>
            <p className="text-[11px] text-gray-200 font-semibold mt-1">
              Solicitudes de Ruta
            </p>
            <p className="text-[9px] text-gray-400">
              Tocaron &quot;Cómo llegar&quot;
            </p>
          </div>
        </div>

        {/* KPI 4: Locales Guardados y WhatsApp */}
        <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 space-y-2 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-red-400">
              <Heart className="w-4 h-4 fill-red-400/20" />
            </div>
            <span className="text-[9px] text-emerald-400 font-semibold flex items-center gap-0.5">
              <MessageCircle className="w-2.5 h-2.5" />
              {currentStats.whatsapp} WA
            </span>
          </div>
          <div>
            <div className="font-serif text-2xl font-black text-white leading-none">
              {currentStats.guardados}
            </div>
            <p className="text-[11px] text-gray-200 font-semibold mt-1">
              Locales Guardados
            </p>
            <p className="text-[9px] text-gray-400">
              Favoritos + clics WhatsApp
            </p>
          </div>
        </div>
      </div>

      {/* 3. Desglose por Promoción Activa (Filtrado por período) */}
      <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-lg">
        <div className="flex items-center justify-between pb-2 border-b border-white/5">
          <h3 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-[#E5C07B]" />
            <span>Uso por Promoción</span>
          </h3>
          <span className="text-[10px] text-gray-400">
            {totalPromoUsos} {totalPromoUsos === 1 ? 'canje' : 'canjes'} ({currentStats.label})
          </span>
        </div>

        <div className="space-y-3">
          {promoPerformance.length === 0 ? (
            <p className="text-xs text-gray-500 text-center py-3">
              Aún no tenés promociones creadas en este comercio.
            </p>
          ) : (
            promoPerformance.map((promo) => {
              const pct = totalPromoUsos > 0 ? Math.round((promo.usos / totalPromoUsos) * 100) : 0;
              return (
                <div key={promo.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F5D77F] text-[9px] font-black shrink-0">
                        {promo.descuento}
                      </span>
                      <span className="font-semibold text-white truncate">
                        {promo.titulo}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-[#F5D77F] shrink-0">
                      {promo.usos} {promo.usos === 1 ? 'uso' : 'usos'} ({pct}%)
                    </span>
                  </div>

                  {/* Barra de progreso dorada */}
                  <div className="w-full h-2 rounded-full bg-[#0B0B0E] overflow-hidden border border-white/5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#F5D77F] via-[#D4AF37] to-[#B8860B] transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 4. Afluencia por Días y Horarios Pico (100% Real desde fecha_canje) */}
      <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 sm:p-5 space-y-4 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#F5D77F]" />
              <span>Afluencia por Día (Canjes)</span>
            </h3>
            <p className="text-[10px] text-gray-400 mt-0.5">
              Tocá una barra para ver el detalle ({currentStats.label})
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F5D77F] text-[10px] font-bold">
            {weeklyActivity[selectedDayIndex].label}: {weeklyActivity[selectedDayIndex].count}
          </span>
        </div>

        {/* Gráfico de Barras Lun-Dom Real */}
        <div className="flex items-end justify-between gap-2 h-28 pt-3 px-1">
          {weeklyActivity.map((item, idx) => {
            const heightPct =
              item.count === 0
                ? 10
                : Math.max(20, Math.round((item.count / maxDayCount) * 100));
            const isSelected = selectedDayIndex === idx;
            return (
              <button
                key={item.day}
                type="button"
                onClick={() => setSelectedDayIndex(idx)}
                className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer group"
              >
                <span
                  className={`text-[9px] font-bold transition-colors ${
                    isSelected
                      ? 'text-[#F5D77F]'
                      : 'text-gray-500 group-hover:text-gray-300'
                  }`}
                >
                  {item.count}
                </span>
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    className={`w-full max-w-[26px] rounded-t-xl transition-all duration-300 ${
                      isSelected
                        ? 'bg-gradient-to-t from-[#B8860B] via-[#D4AF37] to-[#F5D77F] shadow-[0_0_12px_rgba(212,175,55,0.45)]'
                        : item.count > 0
                        ? 'bg-[#D4AF37]/30 group-hover:bg-[#D4AF37]/50'
                        : 'bg-white/10 group-hover:bg-white/20'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span
                  className={`text-[10px] font-semibold ${
                    isSelected ? 'text-white' : 'text-gray-400'
                  }`}
                >
                  {item.day}
                </span>
              </button>
            );
          })}
        </div>

        {/* Insights Reales de Horarios Pico para el Staff */}
        <div className="p-3 rounded-2xl bg-[#0B0B0E] border border-white/5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#F5D77F]">
            <Clock className="w-3.5 h-3.5" />
            <span>Franjas Horarias de Mayor Demanda</span>
          </div>
          {peakTimeSlots.length === 0 ? (
            <p className="text-[11px] text-gray-400 leading-relaxed">
              Cuando se validen cupones en este período, calcularemos automáticamente tus franjas horarias pico.
            </p>
          ) : (
            <div className="space-y-1 text-[11px] text-gray-300 leading-relaxed">
              {peakTimeSlots.map((slot, index) => (
                <p key={slot.id}>
                  • {index === 0 ? 'Pico principal' : 'Segundo pico'}:{' '}
                  <strong className="text-white">
                    {slot.label} ({slot.range})
                  </strong>{' '}
                  — {slot.count} {slot.count === 1 ? 'canje' : 'canjes'} ({slot.pct}%)
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 5. Embudo de Atracción desde la App */}
      <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 sm:p-5 space-y-3 shadow-lg">
        <div className="flex items-center gap-2 pb-2 border-b border-white/5">
          <Users className="w-4 h-4 text-[#E5C07B]" />
          <h3 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold">
            Conversión de Turistas en la App
          </h3>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0B0B0E] border border-white/5">
            <span className="text-gray-300">1. Descubrieron el local (Home / Mapa)</span>
            <span className="font-bold text-white">{currentStats.vistas}</span>
          </div>
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0B0B0E] border border-white/5">
            <span className="text-gray-300">2. Pidieron ruta o WhatsApp</span>
            <span className="font-bold text-[#E5C07B]">
              {currentStats.comoLlegar + currentStats.whatsapp}
            </span>
          </div>
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#1C1A14] border border-[#D4AF37]/40">
            <span className="text-[#FAF6EE] font-semibold">
              3. Canjearon QR ({currentStats.label})
            </span>
            <span className="font-extrabold text-[#F5D77F]">{currentStats.canjes}</span>
          </div>
        </div>
      </div>

      {/* 6. Bitácora Completa de Canjes Verificados (Filtrada por período) */}
      <div className="bg-[#141418] border border-white/5 rounded-3xl p-4 sm:p-5 space-y-3 shadow-lg">
        <div className="flex items-center justify-between pb-2 border-b border-white/5">
          <h3 className="text-xs uppercase tracking-wider text-[#C9A66B] font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Registro Histórico de Canjes</span>
          </h3>
          <span className="text-[10px] text-gray-400">
            {filteredLogs.length} {filteredLogs.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        <div className="space-y-2">
          {filteredLogs.length === 0 ? (
            <p className="text-xs text-gray-500 text-center py-3">
              No hay canjes verificados en este comercio para el período seleccionado.
            </p>
          ) : (
            filteredLogs.map((log, idx) => (
              <div
                key={log.id || idx}
                className="flex items-center justify-between p-3 rounded-2xl bg-[#0B0B0E] border border-white/5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 font-bold text-[10px]">
                    ✓
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-white flex items-center gap-1.5 truncate">
                      <span>{log.cliente}</span>
                      <span className="px-1.5 py-0.2 rounded bg-[#D4AF37]/20 text-[#F5D77F] text-[9px] font-bold">
                        {log.descuento}
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-400 truncate">
                      {log.titulo} • {log.fecha}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-gray-500 shrink-0 pl-2">
                  #{log.codigo?.split('-').pop() || 'OK'}
                </span>
              </div>
            ))
          )}
        </div>

        {/* Nota de privacidad operativa */}
        <div className="flex items-center gap-2 pt-2 text-[10px] text-gray-500 justify-center">
          <ShieldCheck className="w-3.5 h-3.5 text-[#E5C07B]" />
          <span>Panel operativo sin exposición de montos ni información contable.</span>
        </div>
      </div>
    </div>
  );
}
