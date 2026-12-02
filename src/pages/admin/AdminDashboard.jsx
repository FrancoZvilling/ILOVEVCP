import React from 'react';
import {
  LogOut,
  ShieldCheck
} from 'lucide-react';
import AdminMetricsView from '../../components/admin/AdminMetricsView';
import AdminModerationView from '../../components/admin/AdminModerationView';
import AdminBusinessesView from '../../components/admin/AdminBusinessesView';
import AdminLocalitiesView from '../../components/admin/AdminLocalitiesView';
import AdminEventsView from '../../components/admin/AdminEventsView';

export default function AdminDashboard({
  activeTab = 'metrics',
  onTabChange,
  onLogout,
  businesses = [],
  pendingBusinesses = [],
  coupons = [],
  localities = [],
  categories = [],
  events = [],
  onApproveBusiness,
  onRejectBusiness,
  onToggleFeaturedBusiness,
  onTogglePauseBusiness,
  onUpdateBusiness,
  onDeleteBusiness,
  onToggleLocalityActive,
  onCreateLocality,
  onUpdateLocality,
  onDeleteLocality,
  onCreateEvent,
  onUpdateEvent,
  onToggleEventFeatured,
  onToggleEventActive,
  onDeleteEvent
}) {
  const tabLabels = {
    metrics: 'Auditoría y Métricas',
    moderation: 'Bandeja de Moderación',
    businesses: 'Comercios & Destacados',
    localities: 'Gestor de Localidades',
    events: 'Cartelera de Eventos'
  };

  return (
    <div className="w-full min-h-screen bg-[#0B0B0E] text-[#F5F5F7] pb-24 overflow-x-hidden select-none animate-fadeIn">
      {/* 1. Header Sticky del Administrador General */}
      <header className="sticky top-0 z-30 bg-[#0B0B0E]/95 backdrop-blur-md px-5 pt-4 pb-3.5 border-b border-white/5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-black border border-[#D4AF37]/50 overflow-hidden flex items-center justify-center shrink-0 shadow-gold-glow/30">
              <img
                src="/logo.webp"
                alt="LATITUD"
                className="w-full h-full object-contain p-0.5"
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F5D77F] text-[9px] font-bold tracking-wider uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  ADMIN GENERAL
                </span>
              </div>
              <h1 className="font-serif text-base font-bold tracking-[0.14em] text-transparent bg-clip-text bg-gradient-to-r from-[#FAF6EE] via-[#E5C07B] to-[#D4AF37] truncate mt-0.5">
                LATITUD
              </h1>
            </div>
          </div>

          {/* Botón Cerrar Sesión del Administrador */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onLogout && onLogout()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#141418] border border-white/10 hover:border-rose-500/50 hover:bg-rose-500/10 text-[11px] font-semibold text-gray-300 hover:text-rose-300 transition-all cursor-pointer"
              title="Cerrar sesión de Administrador"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-400" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>

        {/* Barra de Contexto y Estado Global */}
        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#141418] border border-white/5 text-[10px] text-gray-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#E5C07B] shrink-0" />
            <span className="text-[#FAF6EE] font-semibold">{tabLabels[activeTab]}</span>
          </div>
          <span className="text-[#E5C07B] font-semibold">
            {businesses.length} locales • {pendingBusinesses.length} pend.
          </span>
        </div>
      </header>

      {/* 2. Contenido de la Pestaña Activa */}
      <div className="px-5 pt-5">
        {activeTab === 'metrics' && (
          <AdminMetricsView
            businesses={businesses}
            pendingBusinesses={pendingBusinesses}
            coupons={coupons}
            localities={localities}
            categories={categories}
            events={events}
            onGoToModeration={() => onTabChange && onTabChange('moderation')}
          />
        )}

        {activeTab === 'moderation' && (
          <AdminModerationView
            pendingBusinesses={pendingBusinesses}
            categories={categories}
            onApproveBusiness={onApproveBusiness}
            onRejectBusiness={onRejectBusiness}
          />
        )}

        {activeTab === 'businesses' && (
          <AdminBusinessesView
            businesses={businesses}
            coupons={coupons}
            localities={localities}
            categories={categories}
            onToggleFeatured={onToggleFeaturedBusiness}
            onTogglePauseBusiness={onTogglePauseBusiness}
            onUpdateBusiness={onUpdateBusiness}
            onDeleteBusiness={onDeleteBusiness}
          />
        )}

        {activeTab === 'localities' && (
          <AdminLocalitiesView
            localities={localities}
            businesses={businesses}
            onToggleLocalityActive={onToggleLocalityActive}
            onCreateLocality={onCreateLocality}
            onUpdateLocality={onUpdateLocality}
            onDeleteLocality={onDeleteLocality}
          />
        )}

        {activeTab === 'events' && (
          <AdminEventsView
            events={events}
            localities={localities}
            onCreateEvent={onCreateEvent}
            onUpdateEvent={onUpdateEvent}
            onToggleEventFeatured={onToggleEventFeatured}
            onToggleEventActive={onToggleEventActive}
            onDeleteEvent={onDeleteEvent}
          />
        )}
      </div>
    </div>
  );
}
