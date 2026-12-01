import React, { useState, useRef, useEffect } from 'react';
import OnboardingLanding from './pages/tourist/OnboardingLanding';
import ZoneSelector from './components/common/ZoneSelector';
import Home from './pages/tourist/Home';
import BusinessDetail from './pages/tourist/BusinessDetail';
import MapView from './pages/tourist/MapView';
import AuthLogin from './pages/tourist/AuthLogin';
import CouponsView from './pages/tourist/CouponsView';
import ProfileView from './pages/tourist/ProfileView';
import SavedBusinessesView from './pages/tourist/SavedBusinessesView';
import ActiveCouponModal from './components/common/ActiveCouponModal';
import SecurityModal from './components/common/SecurityModal';
import TermsModal from './components/common/TermsModal';
import EventDetailModal from './components/common/EventDetailModal';
import BusinessRegisterView from './pages/merchant/BusinessRegisterView';
import MerchantDashboard from './pages/merchant/MerchantDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';
import BottomNav from './components/layout/BottomNav';
import MerchantBottomNav from './components/layout/MerchantBottomNav';
import AdminBottomNav from './components/layout/AdminBottomNav';
import { localidadesMock } from './data/mocks/localidades';
import { comerciosMock, comerciosPendientesMock } from './data/mocks/comercios';
import { promocionesCatalogoMock } from './data/mocks/cupones';
import { eventosMock } from './data/mocks/eventos';
import { reviewsMock } from './data/mocks/reviews';
import { supabase, isSupabaseConfigured } from './lib/supabaseClient';
import {
  fetchCurrentUserProfile,
  logoutUser,
  updateOwnProfileFields,
  updateUserPassword
} from './services/authService';
import { isRunningAsInstalledPwa } from './utils/pwaHelper';
import {
  fetchAllDatabaseState,
  syncToggleUserSavedInDb,
  createReviewInDb,
  registerPendingBusinessInDb,
  redeemCouponViaRpc,
  createPromotionInDb,
  togglePromotionActiveInDb,
  updateBusinessFieldsInDb,
  approvePendingBusinessInDb,
  rejectPendingBusinessInDb,
  toggleFeaturedBusinessInDb,
  togglePauseBusinessInDb,
  createLocalityInDb,
  updateLocalityInDb,
  toggleLocalityActiveInDb,
  createEventInDb,
  toggleEventFeaturedInDb,
  toggleEventActiveInDb,
  deleteEventInDb
} from './services/databaseService';

export default function App() {
  const initialIsPwa = isRunningAsInstalledPwa();

  const [currentRole, setCurrentRole] = useState('tourist'); // 'tourist' | 'merchant' | 'admin'
  const [merchantTab, setMerchantTab] = useState('scanner'); // 'scanner' | 'metrics' | 'business'
  const [adminTab, setAdminTab] = useState('metrics'); // 'metrics' | 'moderation' | 'businesses' | 'localities' | 'events'
  // Flujo de Producción: Navegador Web -> Onboarding | PWA Instalada -> Directo a Login
  const [showOnboarding, setShowOnboarding] = useState(!initialIsPwa);
  const [showAuth, setShowAuth] = useState(initialIsPwa);
  const [authInitialMode, setAuthInitialMode] = useState(initialIsPwa ? 'login' : 'register');
  const [isCheckingSession, setIsCheckingSession] = useState(isSupabaseConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const [localities, setLocalities] = useState(localidadesMock);
  const [activeZone, setActiveZone] = useState(localidadesMock[0]); // Carlos Paz
  const [showZoneSelector, setShowZoneSelector] = useState(false);
  const [activeTab, setActiveTab] = useState('home');
  const [selectedBusiness, setSelectedBusiness] = useState(null);
  
  // Estado dinámico interactivo para Comercios y Eventos Guardados (Favoritos)
  const [savedBusinessIds, setSavedBusinessIds] = useState([]);
  const [savedEventIds, setSavedEventIds] = useState([]);
  const [showSavedBusinesses, setShowSavedBusinesses] = useState(false);

  // Estado dinámico para Comercios Activos y Cupones
  const [businesses, setBusinesses] = useState(comerciosMock);
  const [coupons, setCoupons] = useState(promocionesCatalogoMock);
  const [activeCoupon, setActiveCoupon] = useState(null);

  // Estado dinámico para Eventos Culturales y Reseñas en Vivo
  const [events, setEvents] = useState(eventosMock);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [reviews, setReviews] = useState(reviewsMock);

  // Estados de Modales de Perfil y Flujo Comerciante/Admin
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showBusinessRegister, setShowBusinessRegister] = useState(false);
  const [pendingBusinesses, setPendingBusinesses] = useState(comerciosPendientesMock);
  const [userProfile, setUserProfile] = useState({
    id: null,
    nombre: '',
    email: '',
    telefono: '',
    iniciales: 'TU',
    rol: 'tourist'
  });
  const [roleAlertMsg, setRoleAlertMsg] = useState(null);

  // Referencia al contenedor de scroll principal para resetear la posición arriba al cambiar de pantalla
  const mainContainerRef = useRef(null);

  useEffect(() => {
    if (mainContainerRef.current) {
      mainContainerRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [activeTab, showSavedBusinesses, selectedBusiness, showZoneSelector, showAuth, showOnboarding, showBusinessRegister, currentRole, merchantTab, adminTab]);

  // Sincronización de Sesión Real, Persistencia y Enrutamiento por Rol con Supabase
  const loadCloudDataRef = useRef(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setIsCheckingSession(false);
      return;
    }

    let isMounted = true;

    const loadCloudData = async (options = { routeBySession: false }) => {
      const [profile, dbState] = await Promise.all([
        fetchCurrentUserProfile(),
        fetchAllDatabaseState()
      ]);

      if (!isMounted) return;

      let loadedLocalities = localities;
      if (dbState) {
        if (dbState.localities?.length > 0) {
          loadedLocalities = dbState.localities;
          setLocalities(dbState.localities);
        }
        if (Array.isArray(dbState.businesses)) setBusinesses(dbState.businesses);
        if (Array.isArray(dbState.pendingBusinesses)) setPendingBusinesses(dbState.pendingBusinesses);
        if (Array.isArray(dbState.coupons)) setCoupons(dbState.coupons);
        if (Array.isArray(dbState.events)) setEvents(dbState.events);
        if (Array.isArray(dbState.reviews)) setReviews(dbState.reviews);
        if (Array.isArray(dbState.savedBusinessIds)) setSavedBusinessIds(dbState.savedBusinessIds);
        if (Array.isArray(dbState.savedEventIds)) setSavedEventIds(dbState.savedEventIds);
      }

      if (profile) {
        setUserProfile(profile);

        if (profile.localidadPreferidaId && loadedLocalities.length > 0) {
          const prefZone = loadedLocalities.find(
            (l) => l.id === profile.localidadPreferidaId && l.activa !== false
          );
          if (prefZone) setActiveZone(prefZone);
        } else if (loadedLocalities.length > 0) {
          setActiveZone((prev) =>
            loadedLocalities.find((l) => l.id === prev?.id) || loadedLocalities[0]
          );
        }

        // Si ya hay sesión activa al abrir la app (o al volver de Google OAuth),
        // omitimos Onboarding/Login y enrutamos según el rol real verificado por Supabase
        if (options.routeBySession) {
          setShowOnboarding(false);
          setShowAuth(false);

          if (profile.rol === 'admin') {
            setCurrentRole('admin');
            setAdminTab('metrics');
            setShowZoneSelector(false);
          } else {
            setCurrentRole('tourist');
            // Si el usuario ya eligió su zona antes, va directo a Home; si no, a Selector de Zona
            setShowZoneSelector(!profile.localidadPreferidaId);
          }
        }
      }

      setIsCheckingSession(false);
    };

    loadCloudDataRef.current = loadCloudData;
    loadCloudData({ routeBySession: true });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!isMounted) return;

        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true);
          setShowOnboarding(false);
          setShowAuth(true);
          setShowZoneSelector(false);
          setIsCheckingSession(false);
          return;
        }

        if (event === 'SIGNED_IN' && session?.user) {
          await loadCloudData({ routeBySession: true });
        } else if (event === 'SIGNED_OUT') {
          setUserProfile({
            id: null,
            nombre: '',
            email: '',
            telefono: '',
            iniciales: 'TU',
            rol: 'tourist',
            localidadPreferidaId: null
          });
          setCurrentRole('tourist');
        }
      }
    );

    return () => {
      isMounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  // Captura del evento nativo de instalación PWA (Android / Chrome / Edge)
  useEffect(() => {
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };

    const handleAppInstalled = () => {
      setDeferredInstallPrompt(null);
      try {
        localStorage.setItem('ilove_pwa_installed', 'true');
      } catch {
        // Fallback silencioso
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Motor de Deep Link y QR Maestro de Cartelería Física (Sección 3 del Plan)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qrParam = params.get('qr'); // 'maestro' | 'carteleria'
    const zonaParam = params.get('zona'); // ej: 'carlos-paz', 'cosquin'
    const comercioParam = params.get('comercio'); // ej: 'resto-lago'
    const forceNewUser = params.get('nuevo') === '1';

    if (zonaParam) {
      const targetZone = localities.find((l) => l.id === zonaParam && l.activa !== false);
      if (targetZone) {
        setActiveZone(targetZone);
      }
    }

    if (comercioParam) {
      const targetBiz = businesses.find((b) => b.id === comercioParam && b.estado !== 'pausado');
      if (targetBiz) {
        const bizZone = localities.find((l) => l.id === targetBiz.localidadId);
        if (bizZone) setActiveZone(bizZone);
        setCurrentRole('tourist');
        setShowOnboarding(false);
        setShowAuth(false);
        setShowZoneSelector(false);
        setActiveTab('home');
        setSelectedBusiness(targetBiz);
        return;
      }
    }

    if (qrParam === 'maestro' || qrParam === 'carteleria') {
      const isInstalledPwa = isRunningAsInstalledPwa();

      setCurrentRole('tourist');
      if (!forceNewUser && isInstalledPwa) {
        // Si ya abrió desde la PWA instalada, omite el Onboarding y va directo al Login
        setShowOnboarding(false);
        setShowAuth(true);
        setShowZoneSelector(false);
      } else {
        // Si es un turista desde el navegador web, muestra el Onboarding inicial
        setShowOnboarding(true);
        setShowAuth(false);
        setShowZoneSelector(false);
      }
    }
  }, []);

  const handleToggleSaveBusiness = (businessId) => {
    const isCurrentlySaved = savedBusinessIds.includes(businessId);
    setSavedBusinessIds((prev) =>
      isCurrentlySaved ? prev.filter((id) => id !== businessId) : [...prev, businessId]
    );
    syncToggleUserSavedInDb('comercio', businessId, isCurrentlySaved);
  };

  const handleToggleSaveEvent = (eventId) => {
    const isCurrentlySaved = savedEventIds.includes(eventId);
    setSavedEventIds((prev) =>
      isCurrentlySaved ? prev.filter((id) => id !== eventId) : [...prev, eventId]
    );
    syncToggleUserSavedInDb('evento', eventId, isCurrentlySaved);
  };

  const handleLoginSuccess = async (userData) => {
    const resolvedRole = userData?.rol || 'tourist';
    if (userData) {
      setUserProfile((prev) => ({
        ...prev,
        id: userData.id || prev.id,
        nombre: userData.nombre || prev.nombre,
        email: userData.email || prev.email,
        telefono: userData.telefono || userData.whatsapp || prev.telefono,
        iniciales: userData.iniciales || prev.iniciales,
        rol: resolvedRole,
        localidadPreferidaId: userData.localidadPreferidaId || prev.localidadPreferidaId || null
      }));
    }

    setShowOnboarding(false);
    setShowAuth(false);

    // Recarga los datos desde Supabase ya autenticado con el token del usuario
    if (loadCloudDataRef.current) {
      await loadCloudDataRef.current({ routeBySession: false });
    }

    if (resolvedRole === 'admin') {
      setCurrentRole('admin');
      setAdminTab('metrics');
      setShowZoneSelector(false);
    } else {
      setCurrentRole('tourist');
      setShowZoneSelector(true);
    }
  };

  // Guardia de Seguridad de Roles (Paso 5.2):
  // En modo conectado a Supabase, verifica el rol real antes de abrir paneles privados.
  const handleProtectedRoleSwitch = (targetRole) => {
    if (isSupabaseConfigured && userProfile?.id) {
      if (targetRole === 'admin' && userProfile.rol !== 'admin') {
        setRoleAlertMsg('Acceso restringido: Tu cuenta no posee permisos de Administrador General.');
        setTimeout(() => setRoleAlertMsg(null), 3200);
        return;
      }
      if (
        targetRole === 'merchant' &&
        userProfile.rol !== 'merchant' &&
        userProfile.rol !== 'admin' &&
        !businesses.some((b) => b.ownerId === userProfile.id)
      ) {
        setRoleAlertMsg('Acceso restringido: Primero registrá tu comercio para acceder al panel.');
        setTimeout(() => setRoleAlertMsg(null), 3200);
        return;
      }
    }

    if (targetRole === 'merchant') {
      setCurrentRole('merchant');
      setMerchantTab('scanner');
    } else if (targetRole === 'admin') {
      setCurrentRole('admin');
      setAdminTab('metrics');
    } else {
      setCurrentRole('tourist');
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    setUserProfile({
      id: null,
      nombre: '',
      email: '',
      telefono: '',
      iniciales: 'TU',
      rol: 'tourist'
    });
    setCurrentRole('tourist');
    setShowAuth(true);
  };

  const handleZoneSelect = (zone) => {
    setActiveZone(zone);
    setShowZoneSelector(false);
    setUserProfile((prev) => ({ ...prev, localidadPreferidaId: zone.id }));
    updateOwnProfileFields({ localidad_preferida_id: zone.id });
    try {
      localStorage.setItem('ilove_pwa_installed', 'true');
    } catch {
      // Fallback silencioso
    }
  };

  const handleSelectBusiness = (business) => {
    setSelectedBusiness(business);
  };

  const handleBackFromDetail = () => {
    setSelectedBusiness(null);
  };

  const handleNavigateToMap = (business) => {
    setSelectedBusiness(business);
    setActiveTab('map');
  };

  const handleBackFromMap = () => {
    if (selectedBusiness) {
      setActiveTab('home');
    } else {
      setActiveTab('home');
    }
  };

  // Abrir Modal de Cupón
  const handleOpenCoupon = (promoOrCoupon) => {
    const existing = coupons.find((c) => c.id === promoOrCoupon.id || c.codigo === promoOrCoupon.codigo);
    if (existing) {
      setActiveCoupon(existing);
    } else {
      // Si viene de la ficha de un negocio directamente
      const fallback = {
        id: promoOrCoupon.id || `promo-${selectedBusiness?.id || 'lago'}`,
        comercioId: selectedBusiness?.id || 'resto-lago',
        comercioNombre: selectedBusiness?.nombre || 'Resto Lago I LOVE CARLOS PAZ',
        titulo: promoOrCoupon?.titulo || 'Cupón 20% OFF',
        descuento: promoOrCoupon?.descuento || '20% OFF',
        codigo: promoOrCoupon?.codigo || 'LAGO-20-8912',
        imagen: selectedBusiness?.fotos?.[0] || 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
        validez: promoOrCoupon?.validez || 'Válido todos los días',
        condiciones: promoOrCoupon?.condicion || 'Consumo en salón. 1 canje por día.',
        guardado: true,
        vecesUsado: 0,
        historialCanjes: []
      };
      setActiveCoupon(fallback);
    }
  };

  // Toggle Guardar / Quitar Cupón
  const handleToggleSaveCoupon = (couponId) => {
    const target = coupons.find((c) => c.id === couponId);
    const isCurrentlySaved = Boolean(target?.guardado);

    setCoupons((prev) =>
      prev.map((c) => {
        if (c.id === couponId) {
          const updated = { ...c, guardado: !c.guardado };
          if (activeCoupon && activeCoupon.id === couponId) {
            setActiveCoupon(updated);
          }
          return updated;
        }
        return c;
      })
    );
    syncToggleUserSavedInDb('promocion', couponId, isCurrentlySaved);
  };

  // Canje Recurrente por el Comercio vía RPC Segura en PostgreSQL (Suma visita en historial y métricas)
  const handleSimulateRedeem = (couponId) => {
    const now = new Date();
    const timeString = `Hoy - ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')} hs`;
    const targetCoupon = coupons.find((c) => c.id === couponId);

    setCoupons((prev) =>
      prev.map((c) => {
        if (c.id === couponId) {
          const newHistory = [
            {
              id: `canje-${Date.now()}`,
              fecha: timeString,
              comercio: c.comercioNombre,
              descuento: c.descuento
            },
            ...(c.historialCanjes || [])
          ];
          const updated = {
            ...c,
            vecesUsado: (c.vecesUsado || 0) + 1,
            historialCanjes: newHistory,
            guardado: true
          };
          if (activeCoupon && activeCoupon.id === couponId) {
            setActiveCoupon(updated);
          }
          return updated;
        }
        return c;
      })
    );

    if (targetCoupon) {
      redeemCouponViaRpc(targetCoupon.codigo || targetCoupon.id, targetCoupon.comercioId);
    }
  };

  // Gestor de Promociones del Comercio: Activar / Pausar
  const handleToggleCouponActive = (couponId) => {
    const target = coupons.find((c) => c.id === couponId);
    const nextActive = target ? !(target.activa !== false) : true;
    setCoupons((prev) =>
      prev.map((c) => (c.id === couponId ? { ...c, activa: nextActive } : c))
    );
    togglePromotionActiveInDb(couponId, nextActive);
  };

  // Gestor de Promociones del Comercio: Crear nueva promo QR
  const handleCreateCoupon = (newCoupon) => {
    setCoupons((prev) => [newCoupon, ...prev]);
    createPromotionInDb(newCoupon);
  };

  // Edición rápida de datos del comercio (horarios, WhatsApp, eslogan)
  const handleUpdateBusiness = (businessId, updatedFields) => {
    setBusinesses((prev) =>
      prev.map((b) => (b.id === businessId ? { ...b, ...updatedFields } : b))
    );
    if (selectedBusiness && selectedBusiness.id === businessId) {
      setSelectedBusiness((prev) => ({ ...prev, ...updatedFields }));
    }
    updateBusinessFieldsInDb(businessId, updatedFields);
  };

  // Publicación de Reseña en Vivo y Sincronización del Promedio de Estrellas del Comercio
  const handleAddReview = (businessId, newReview, nextAvgRating, nextReviewsCount, seededBaseReviews = null) => {
    setReviews((prev) => {
      if (seededBaseReviews) {
        const clonedBase = seededBaseReviews.map((r) => ({
          ...r,
          id: `${r.id}-${businessId}`,
          comercioId: businessId
        }));
        return [newReview, ...clonedBase, ...prev];
      }
      return [newReview, ...prev];
    });

    setBusinesses((prev) =>
      prev.map((b) =>
        b.id === businessId
          ? { ...b, rating: nextAvgRating, reviewsCount: nextReviewsCount }
          : b
      )
    );

    if (selectedBusiness && selectedBusiness.id === businessId) {
      setSelectedBusiness((prev) => ({
        ...prev,
        rating: nextAvgRating,
        reviewsCount: nextReviewsCount
      }));
    }

    createReviewInDb(businessId, newReview);
  };

  // Moderación del Admin: Aprobar solicitud de comercio pendiente
  const handleApprovePendingBusiness = (pendingBiz, cfg = {}) => {
    let finalLocalidadId = pendingBiz.localidadId;
    let newLocalityToInsert = null;

    if (pendingBiz.isNewLocalitySuggested && pendingBiz.suggestedLocalityData && cfg.activateNewLocality !== false) {
      const slugId = pendingBiz.suggestedLocalityData.nombre
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      finalLocalidadId = slugId;

      newLocalityToInsert = {
        id: slugId,
        nombre: pendingBiz.suggestedLocalityData.nombre,
        subtitulo: pendingBiz.suggestedLocalityData.provincia || 'Argentina',
        provincia: pendingBiz.suggestedLocalityData.provincia || 'Argentina',
        distanciaKm: 350,
        latCentro: pendingBiz.suggestedLocalityData.lat || -38.0055,
        lngCentro: pendingBiz.suggestedLocalityData.lng || -57.5426,
        radioKm: 15,
        activa: true
      };

      setLocalities((prev) => {
        if (prev.some((l) => l.id === slugId)) return prev;
        return [...prev, newLocalityToInsert];
      });
    }

    const finalCategoriaId =
      pendingBiz.isNewCategorySuggested || pendingBiz.categoriaId === 'other'
        ? cfg.assignedCategoryId || 'experiencias'
        : pendingBiz.categoriaId;

    const approvedBiz = {
      ...pendingBiz,
      localidadId: finalLocalidadId,
      categoriaId: finalCategoriaId,
      esPremium: Boolean(cfg.markAsPremium),
      estado: 'aprobado'
    };

    setBusinesses((prev) => [approvedBiz, ...prev]);
    setPendingBusinesses((prev) => prev.filter((item) => item.id !== pendingBiz.id));

    approvePendingBusinessInDb(
      pendingBiz,
      finalLocalidadId,
      finalCategoriaId,
      Boolean(cfg.markAsPremium),
      newLocalityToInsert
    );
  };

  // Moderación del Admin: Rechazar solicitud de comercio pendiente
  const handleRejectPendingBusiness = (pendingId) => {
    setPendingBusinesses((prev) => prev.filter((item) => item.id !== pendingId));
    rejectPendingBusinessInDb(pendingId);
  };

  // Gestión del Admin: Activar o quitar estatus de "★ Comercio Destacado"
  const handleToggleFeaturedBusiness = (businessId) => {
    const target = businesses.find((b) => b.id === businessId);
    const nextFeatured = target ? !target.esPremium : true;

    setBusinesses((prev) =>
      prev.map((b) =>
        b.id === businessId ? { ...b, esPremium: nextFeatured } : b
      )
    );
    if (selectedBusiness && selectedBusiness.id === businessId) {
      setSelectedBusiness((prev) => ({ ...prev, esPremium: nextFeatured }));
    }
    toggleFeaturedBusinessInDb(businessId, nextFeatured);
  };

  // Gestión del Admin: Pausar o reactivar visibilidad de un comercio en la Guía
  const handleTogglePauseBusiness = (businessId) => {
    const target = businesses.find((b) => b.id === businessId);
    const nextEstado = target?.estado === 'pausado' ? 'aprobado' : 'pausado';

    setBusinesses((prev) =>
      prev.map((b) =>
        b.id === businessId ? { ...b, estado: nextEstado } : b
      )
    );
    togglePauseBusinessInDb(businessId, nextEstado);
  };

  // Gestión del Admin: Localidades Multitenant
  const handleToggleLocalityActive = (locId) => {
    const target = localities.find((l) => l.id === locId);
    const nextActiva = target?.activa === false ? true : false;

    setLocalities((prev) =>
      prev.map((l) =>
        l.id === locId ? { ...l, activa: nextActiva } : l
      )
    );
    toggleLocalityActiveInDb(locId, nextActiva);
  };

  const handleCreateLocality = (newLoc) => {
    setLocalities((prev) => {
      if (prev.some((l) => l.id === newLoc.id)) return prev;
      return [...prev, newLoc];
    });
    createLocalityInDb(newLoc);
  };

  const handleUpdateLocality = (locId, updatedFields) => {
    setLocalities((prev) =>
      prev.map((l) => (l.id === locId ? { ...l, ...updatedFields } : l))
    );
    if (activeZone && activeZone.id === locId) {
      setActiveZone((prev) => ({ ...prev, ...updatedFields }));
    }
    updateLocalityInDb(locId, updatedFields);
  };

  // Gestión del Admin: Cartelera de Eventos Municipales y Culturales
  const handleCreateEvent = (newEvt) => {
    setEvents((prev) => [newEvt, ...prev]);
    createEventInDb(newEvt);
  };

  const handleToggleEventFeatured = (evtId) => {
    const target = events.find((e) => e.id === evtId);
    const nextFeatured = target ? !target.esDestacado : true;

    setEvents((prev) =>
      prev.map((e) =>
        e.id === evtId ? { ...e, esDestacado: nextFeatured } : e
      )
    );
    toggleEventFeaturedInDb(evtId, nextFeatured);
  };

  const handleToggleEventActive = (evtId) => {
    const target = events.find((e) => e.id === evtId);
    const nextActivo = target?.activo === false ? true : false;

    setEvents((prev) =>
      prev.map((e) =>
        e.id === evtId ? { ...e, activo: nextActivo } : e
      )
    );
    toggleEventActiveInDb(evtId, nextActivo);
  };

  const handleDeleteEvent = (evtId) => {
    setEvents((prev) => prev.filter((e) => e.id !== evtId));
    deleteEventInDb(evtId);
  };

  return (
    <div className="min-h-screen bg-[#070709] flex flex-col items-center justify-center sm:py-6 sm:px-4">
      
      {/* Selector de Pantallas Rápido para Demostración al Cliente */}
      <div className="hidden sm:flex items-center gap-1.5 mb-3 bg-[#141418] border border-white/10 px-3 py-1.5 rounded-full text-[11px] text-gray-400 select-none shadow-md flex-wrap justify-center">
        <span className="text-[#E5C07B] font-bold mr-1">Demo Flujo:</span>
        <button
          type="button"
          onClick={() => {
            setCurrentRole('tourist');
            setShowOnboarding(true);
            setShowAuth(false);
            setShowZoneSelector(false);
            setShowBusinessRegister(false);
            setSelectedBusiness(null);
          }}
          className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
            currentRole === 'tourist' && showOnboarding ? 'bg-[#D4AF37] text-black font-bold' : 'hover:text-white'
          }`}
        >
          0. Onboarding
        </button>
        <button
          type="button"
          onClick={() => {
            setCurrentRole('tourist');
            setShowOnboarding(false);
            setShowAuth(true);
            setShowZoneSelector(false);
            setShowBusinessRegister(false);
            setSelectedBusiness(null);
          }}
          className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
            currentRole === 'tourist' && !showOnboarding && !showBusinessRegister && showAuth ? 'bg-[#D4AF37] text-black font-bold' : 'hover:text-white'
          }`}
        >
          1. Login
        </button>
        <button
          type="button"
          onClick={() => {
            setCurrentRole('tourist');
            setShowOnboarding(false);
            setShowAuth(false);
            setShowZoneSelector(true);
            setShowBusinessRegister(false);
            setSelectedBusiness(null);
          }}
          className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
            currentRole === 'tourist' && !showOnboarding && !showBusinessRegister && showZoneSelector ? 'bg-[#D4AF37] text-black font-bold' : 'hover:text-white'
          }`}
        >
          2. Zona
        </button>
        <button
          type="button"
          onClick={() => {
            setCurrentRole('tourist');
            setShowOnboarding(false);
            setShowAuth(false);
            setShowZoneSelector(false);
            setShowBusinessRegister(false);
            setSelectedBusiness(null);
            setActiveTab('home');
          }}
          className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
            currentRole === 'tourist' && !showOnboarding && !showBusinessRegister && !showAuth && !showZoneSelector && !selectedBusiness && activeTab === 'home'
              ? 'bg-[#D4AF37] text-black font-bold'
              : 'hover:text-white'
          }`}
        >
          3. Home
        </button>
        <button
          type="button"
          onClick={() => {
            setCurrentRole('tourist');
            setShowOnboarding(false);
            setShowAuth(false);
            setShowZoneSelector(false);
            setShowBusinessRegister(false);
            setSelectedBusiness(businesses[0]);
            setActiveTab('home');
          }}
          className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
            currentRole === 'tourist' && !showOnboarding && !showBusinessRegister && selectedBusiness && activeTab === 'home' ? 'bg-[#D4AF37] text-black font-bold' : 'hover:text-white'
          }`}
        >
          4. Ficha
        </button>
        <button
          type="button"
          onClick={() => {
            setCurrentRole('tourist');
            setShowOnboarding(false);
            setShowAuth(false);
            setShowZoneSelector(false);
            setShowBusinessRegister(false);
            setSelectedBusiness(null);
            setActiveTab('map');
          }}
          className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
            currentRole === 'tourist' && !showOnboarding && !showBusinessRegister && activeTab === 'map' ? 'bg-[#D4AF37] text-black font-bold' : 'hover:text-white'
          }`}
        >
          5. Mapa
        </button>
        <button
          type="button"
          onClick={() => {
            setCurrentRole('tourist');
            setShowOnboarding(false);
            setShowAuth(false);
            setShowZoneSelector(false);
            setShowBusinessRegister(false);
            setSelectedBusiness(null);
            setActiveTab('coupons');
          }}
          className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
            currentRole === 'tourist' && !showOnboarding && !showBusinessRegister && activeTab === 'coupons' ? 'bg-[#D4AF37] text-black font-bold' : 'hover:text-white'
          }`}
        >
          6. Cupones QR
        </button>
        <button
          type="button"
          onClick={() => {
            setCurrentRole('tourist');
            setShowOnboarding(false);
            setShowAuth(false);
            setShowZoneSelector(false);
            setShowBusinessRegister(false);
            setSelectedBusiness(null);
            setShowSavedBusinesses(false);
            setActiveTab('profile');
          }}
          className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
            currentRole === 'tourist' && !showOnboarding && !showBusinessRegister && activeTab === 'profile' ? 'bg-[#D4AF37] text-black font-bold' : 'hover:text-white'
          }`}
        >
          7. Perfil
        </button>
        <div className="w-[1px] h-3.5 bg-white/15 mx-0.5" />
        <button
          type="button"
          onClick={() => {
            setShowOnboarding(false);
            setShowAuth(false);
            setShowZoneSelector(false);
            setShowBusinessRegister(false);
            setCurrentRole('merchant');
            setMerchantTab('scanner');
          }}
          className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
            currentRole === 'merchant' && !showBusinessRegister ? 'bg-[#D4AF37] text-black font-bold' : 'hover:text-white text-[#E5C07B]'
          }`}
        >
          🏪 Comercio
        </button>
        <button
          type="button"
          onClick={() => {
            setShowOnboarding(false);
            setShowAuth(false);
            setShowZoneSelector(false);
            setShowBusinessRegister(false);
            setCurrentRole('admin');
            setAdminTab('metrics');
          }}
          className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
            currentRole === 'admin' && !showBusinessRegister ? 'bg-[#D4AF37] text-black font-bold' : 'hover:text-white text-[#F5D77F]'
          }`}
        >
          🛡️ Admin
        </button>
      </div>

      {/* Contenedor móvil con formato PWA */}
      <div className="w-full max-w-md min-h-screen sm:min-h-[844px] sm:h-[844px] bg-[#0B0B0E] sm:rounded-[38px] sm:border sm:border-white/10 sm:shadow-2xl overflow-hidden relative flex flex-col">
        {/* Barra superior de estado (Modo Mockup en Desktop) */}
        <div className="hidden sm:flex justify-between items-center px-7 pt-3 pb-1 text-xs text-gray-400 select-none bg-[#0B0B0E] border-b border-white/5 z-40 shrink-0">
          <span className="font-semibold text-white">9:41</span>
          <div className="w-20 h-4 bg-black rounded-full mx-auto" />
          <span className="text-[10px] tracking-widest text-[#E5C07B] font-bold">PWA</span>
        </div>

        {/* Área de Pantallas con Scroll */}
        <main ref={mainContainerRef} className="flex-1 overflow-y-auto relative">
          {roleAlertMsg && (
            <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-[#1F1215] border border-rose-500/50 text-rose-200 text-xs font-bold shadow-[0_10px_30px_rgba(0,0,0,0.9)] animate-fadeIn max-w-[340px] text-center">
              {roleAlertMsg}
            </div>
          )}
          {isCheckingSession ? (
            <div className="w-full min-h-screen bg-[#07080B] flex flex-col items-center justify-center p-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#F5D77F] via-[#D4AF37] to-[#AA7C26] flex items-center justify-center shadow-gold-glow animate-pulse">
                <span className="font-serif font-black text-xl text-[#0B0B0E]">IL</span>
              </div>
              <div className="space-y-1">
                <p className="font-serif text-lg font-bold text-[#F5D77F] tracking-wider">
                  I LOVE CARLOS PAZ
                </p>
                <p className="text-[11px] text-gray-400">
                  Verificando sesión segura...
                </p>
              </div>
            </div>
          ) : showOnboarding ? (
            <OnboardingLanding
              canInstallPwa={Boolean(deferredInstallPrompt)}
              onStartExploring={async () => {
                if (deferredInstallPrompt) {
                  try {
                    deferredInstallPrompt.prompt();
                    await deferredInstallPrompt.userChoice;
                  } catch {
                    // Continuar siempre al Login aunque se cierre el diálogo nativo
                  } finally {
                    setDeferredInstallPrompt(null);
                  }
                }
                setAuthInitialMode('register');
                setShowOnboarding(false);
                setShowAuth(true);
              }}
            />
          ) : showAuth ? (
            <AuthLogin
              initialMode={authInitialMode}
              isRecoveryMode={isPasswordRecovery}
              onRecoveryComplete={() => {
                setIsPasswordRecovery(false);
                setAuthInitialMode('login');
              }}
              onLoginSuccess={handleLoginSuccess}
            />
          ) : showZoneSelector ? (
            <ZoneSelector 
              initialZone={activeZone.id} 
              localities={localities}
              onSelectZone={handleZoneSelect} 
            />
          ) : showBusinessRegister ? (
            <BusinessRegisterView
              onBack={() => setShowBusinessRegister(false)}
              onCompleteRegistration={(newBiz) => {
                setPendingBusinesses((prev) => [newBiz, ...prev]);
                registerPendingBusinessInDb(newBiz);
              }}
            />
          ) : currentRole === 'merchant' ? (
            <MerchantDashboard
              merchantBusiness={
                businesses.find((b) => userProfile?.id && b.ownerId === userProfile.id) ||
                businesses[0] ||
                null
              }
              activeTab={merchantTab}
              onTabChange={setMerchantTab}
              onSwitchToTourist={() => setCurrentRole('tourist')}
              onRegisterBusiness={() => setShowBusinessRegister(true)}
              coupons={coupons}
              onValidateCoupon={handleSimulateRedeem}
              onToggleCouponActive={handleToggleCouponActive}
              onCreateCoupon={handleCreateCoupon}
              onUpdateBusiness={handleUpdateBusiness}
            />
          ) : currentRole === 'admin' ? (
            <AdminDashboard
              activeTab={adminTab}
              onTabChange={setAdminTab}
              onSwitchRole={(role) => setCurrentRole(role)}
              businesses={businesses}
              pendingBusinesses={pendingBusinesses}
              coupons={coupons}
              localities={localities}
              events={events}
              onApproveBusiness={handleApprovePendingBusiness}
              onRejectBusiness={handleRejectPendingBusiness}
              onToggleFeaturedBusiness={handleToggleFeaturedBusiness}
              onTogglePauseBusiness={handleTogglePauseBusiness}
              onUpdateBusiness={handleUpdateBusiness}
              onToggleLocalityActive={handleToggleLocalityActive}
              onCreateLocality={handleCreateLocality}
              onUpdateLocality={handleUpdateLocality}
              onCreateEvent={handleCreateEvent}
              onToggleEventFeatured={handleToggleEventFeatured}
              onToggleEventActive={handleToggleEventActive}
              onDeleteEvent={handleDeleteEvent}
            />
          ) : selectedBusiness && activeTab === 'home' ? (
            <BusinessDetail
              comercio={selectedBusiness}
              userName={userProfile.nombre}
              isSaved={savedBusinessIds.includes(selectedBusiness.id)}
              onToggleSave={handleToggleSaveBusiness}
              onBack={handleBackFromDetail}
              onNavigateToMap={handleNavigateToMap}
              onOpenCoupon={handleOpenCoupon}
              allComercios={businesses}
              onSelectRelatedBusiness={(b) => setSelectedBusiness(b)}
              reviews={reviews}
              onAddReview={handleAddReview}
            />
          ) : (
            <>
              {activeTab === 'home' && (
                <Home
                  currentZone={activeZone}
                  userName={userProfile.nombre}
                  allComercios={businesses}
                  allEvents={events}
                  onOpenZoneSelector={() => setShowZoneSelector(true)}
                  onSelectBusiness={handleSelectBusiness}
                  onSelectEvent={(evento) => setSelectedEvent(evento)}
                />
              )}

              {activeTab === 'map' && (
                <MapView
                  comercio={selectedBusiness}
                  initialMode={selectedBusiness ? 'route' : 'explore'}
                  allComercios={businesses}
                  currentZone={activeZone}
                  onBack={handleBackFromMap}
                  onOpenBusinessDetail={(b) => {
                    setSelectedBusiness(b);
                    setActiveTab('home');
                  }}
                />
              )}

              {activeTab === 'coupons' && (
                <CouponsView 
                  coupons={coupons}
                  currentZone={activeZone}
                  businesses={businesses}
                  onOpenCouponModal={handleOpenCoupon} 
                  onToggleSave={handleToggleSaveCoupon}
                />
              )}

              {activeTab === 'profile' && (
                showSavedBusinesses ? (
                  <SavedBusinessesView
                    savedBusinesses={businesses.filter((c) => savedBusinessIds.includes(c.id))}
                    savedEvents={events.filter((e) => savedEventIds.includes(e.id))}
                    onBack={() => setShowSavedBusinesses(false)}
                    onSelectBusiness={(comercio) => {
                      setShowSavedBusinesses(false);
                      setSelectedBusiness(comercio);
                      setActiveTab('home');
                    }}
                    onSelectEvent={(evento) => {
                      setSelectedEvent(evento);
                    }}
                    onNavigateToMap={(comercio) => {
                      setShowSavedBusinesses(false);
                      setSelectedBusiness(comercio);
                      setActiveTab('map');
                    }}
                    onRemoveSaved={handleToggleSaveBusiness}
                    onRemoveSavedEvent={handleToggleSaveEvent}
                    onExplore={() => {
                      setShowSavedBusinesses(false);
                      setActiveTab('home');
                    }}
                    onExploreEvents={() => {
                      setShowSavedBusinesses(false);
                      setActiveTab('home');
                    }}
                  />
                ) : (
                  <ProfileView
                    user={{
                      ...userProfile,
                      zona: activeZone.nombre
                    }}
                    savedCount={savedBusinessIds.length + savedEventIds.length}
                    redeemedCount={coupons.reduce((acc, c) => acc + (c.vecesUsado || 0), 0)}
                    hasOwnedBusiness={Boolean(
                      userProfile?.id && businesses.some((b) => b.ownerId === userProfile.id)
                    )}
                    onOpenSavedBusinesses={() => setShowSavedBusinesses(true)}
                    onOpenSecurity={() => setShowSecurityModal(true)}
                    onOpenTerms={() => setShowTermsModal(true)}
                    onRegisterBusiness={() => setShowBusinessRegister(true)}
                    currentRole={currentRole}
                    onRoleChange={handleProtectedRoleSwitch}
                    onLogout={handleLogout}
                  />
                )
              )}
            </>
          )}
        </main>

        {/* Modal de Cupón Activo con QR */}
        {activeCoupon && (
          <ActiveCouponModal
            coupon={activeCoupon}
            onClose={() => setActiveCoupon(null)}
            onToggleSave={handleToggleSaveCoupon}
            onSimulateRedeem={handleSimulateRedeem}
          />
        )}

        {/* Modal de Seguridad y Contraseña */}
        {showSecurityModal && (
          <SecurityModal
            userPhone={userProfile.telefono}
            onClose={() => setShowSecurityModal(false)}
            onSaveSuccess={async (data) => {
              if (data.phone) {
                setUserProfile((prev) => ({ ...prev, telefono: data.phone }));
                await updateOwnProfileFields({ whatsapp: data.phone });
              }
              if (data.newPassword) {
                try {
                  await updateUserPassword(data.newPassword);
                } catch {
                  // Manejado silenciosamente
                }
              }
            }}
          />
        )}

        {/* Modal de Términos, Privacidad y GPS */}
        {showTermsModal && (
          <TermsModal onClose={() => setShowTermsModal(false)} />
        )}

        {/* Modal de Detalle de Evento */}
        {selectedEvent && (
          <EventDetailModal
            evento={selectedEvent}
            isSaved={savedEventIds.includes(selectedEvent.id)}
            onToggleSave={handleToggleSaveEvent}
            onClose={() => setSelectedEvent(null)}
          />
        )}

        {/* Barra Inferior de Navegación (Turista vs Comercio vs Admin) */}
        {!showOnboarding && !showAuth && !showZoneSelector && !showBusinessRegister && (
          currentRole === 'admin' ? (
            <AdminBottomNav
              activeTab={adminTab}
              onTabChange={setAdminTab}
              pendingCount={pendingBusinesses.length}
            />
          ) : currentRole === 'merchant' ? (
            <MerchantBottomNav
              activeTab={merchantTab}
              onTabChange={setMerchantTab}
            />
          ) : (
            <BottomNav 
              activeTab={activeTab} 
              onTabChange={(tab) => {
                setActiveTab(tab);
                if (tab !== 'home') {
                  setSelectedBusiness(null);
                }
              }} 
            />
          )
        )}
      </div>
    </div>
  );
}
