import React, { useState, useRef, useEffect, useMemo } from 'react';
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
import { categoriasMock } from './data/mocks/categorias';
import { comerciosMock, comerciosPendientesMock } from './data/mocks/comercios';
import { promocionesCatalogoMock } from './data/mocks/cupones';
import { eventosMock } from './data/mocks/eventos';
import { reviewsMock } from './data/mocks/reviews';
import { supabase, isSupabaseConfigured } from './lib/supabaseClient';
import {
  buildInitials,
  fetchCurrentUserProfile,
  logoutUser,
  updateOwnProfileFields,
  updateUserPassword
} from './services/authService';
import { isRunningAsInstalledPwa } from './utils/pwaHelper';
import { enrichBusinessesWithRealDistance } from './utils/geoLocation';
import {
  fetchAllDatabaseState,
  subscribeToLocalitiesRealtime,
  subscribeToCatalogRealtime,
  incrementBusinessMetricInDb,
  toggleReviewLikeInDb,
  syncToggleUserSavedInDb,
  createReviewInDb,
  registerPendingBusinessInDb,
  redeemCouponViaRpc,
  createPromotionInDb,
  updatePromotionInDb,
  deletePromotionInDb,
  togglePromotionActiveInDb,
  updateBusinessFieldsInDb,
  approvePendingBusinessInDb,
  rejectPendingBusinessInDb,
  deleteBusinessInDb,
  toggleFeaturedBusinessInDb,
  togglePauseBusinessInDb,
  createLocalityInDb,
  updateLocalityInDb,
  toggleLocalityActiveInDb,
  deleteLocalityInDb,
  createEventInDb,
  updateEventInDb,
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
  const [categories, setCategories] = useState(categoriasMock);
  const [activeZone, setActiveZone] = useState(localidadesMock[0]); // Carlos Paz
  const [userCoords, setUserCoords] = useState(null);
  const [pendingDeepLinkZoneId, setPendingDeepLinkZoneId] = useState(null);
  const [pendingDeepLinkComercioId, setPendingDeepLinkComercioId] = useState(null);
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
  const [rejectedOwnedBusinesses, setRejectedOwnedBusinesses] = useState([]);
  const [selectedMerchantBusinessId, setSelectedMerchantBusinessId] = useState(null);
  const [userProfile, setUserProfile] = useState({
    id: null,
    nombre: '',
    email: '',
    telefono: '',
    iniciales: 'TU',
    rol: 'tourist'
  });
  const [roleAlertMsg, setRoleAlertMsg] = useState(null);
  const isAuthenticated = Boolean(userProfile?.id);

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
        if (dbState.categories?.length > 0) setCategories(dbState.categories);
        if (Array.isArray(dbState.businesses)) setBusinesses(dbState.businesses);
        if (Array.isArray(dbState.pendingBusinesses)) setPendingBusinesses(dbState.pendingBusinesses);
        if (Array.isArray(dbState.rejectedOwnedBusinesses)) {
          setRejectedOwnedBusinesses(dbState.rejectedOwnedBusinesses);
        }
        if (Array.isArray(dbState.coupons)) setCoupons(dbState.coupons);
        if (Array.isArray(dbState.events)) setEvents(dbState.events);
        if (Array.isArray(dbState.reviews)) setReviews(dbState.reviews);
        if (Array.isArray(dbState.savedBusinessIds)) setSavedBusinessIds(dbState.savedBusinessIds);
        if (Array.isArray(dbState.savedEventIds)) setSavedEventIds(dbState.savedEventIds);
      }

      if (profile) {
        setUserProfile(profile);

        if (typeof profile.ultimaLat === 'number' && typeof profile.ultimaLng === 'number') {
          setUserCoords({ lat: profile.ultimaLat, lng: profile.ultimaLng });
        }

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

  // Suscripción en Tiempo Real (Supabase Realtime) a cambios en la tabla localidades
  useEffect(() => {
    const unsubscribe = subscribeToLocalitiesRealtime((freshLocalities) => {
      setLocalities(freshLocalities);
      setActiveZone((prev) => {
        const stillExists = freshLocalities.find(
          (l) => l.id === prev?.id && l.activa !== false
        );
        return (
          stillExists ||
          freshLocalities.find((l) => l.activa !== false) ||
          freshLocalities[0]
        );
      });
    });

    return () => unsubscribe();
  }, []);

  // Suscripción en Tiempo Real (Supabase Realtime) para Home: comercios, promociones, eventos y categorías
  useEffect(() => {
    const unsubscribe = subscribeToCatalogRealtime(() => {
      if (loadCloudDataRef.current) {
        loadCloudDataRef.current({ routeBySession: false });
      }
    });

    return () => unsubscribe();
  }, []);

  // Si el usuario llegó por un QR Maestro de localidad (?zona=cosquin), aplicar la zona
  // apenas carguen las localidades reales desde Supabase (incluso tras volver de Google OAuth)
  useEffect(() => {
    if (!pendingDeepLinkZoneId || localities.length === 0) return;
    const targetZone = localities.find(
      (l) => l.id === pendingDeepLinkZoneId && l.activa !== false
    );
    if (targetZone) {
      setActiveZone(targetZone);
      setPendingDeepLinkZoneId(null);
      try {
        sessionStorage.removeItem('latitud_deeplink_zona');
      } catch {
        // Fallback silencioso
      }
      if (isAuthenticated && userProfile?.rol !== 'admin') {
        setShowZoneSelector(false);
        updateOwnProfileFields({ localidad_preferida_id: targetZone.id });
      }
    }
  }, [pendingDeepLinkZoneId, localities, isAuthenticated, userProfile?.rol]);

  // Si el usuario llegó por un enlace compartido (?comercio=...) antes de loguearse, abrirlo al autenticarse
  useEffect(() => {
    if (!isAuthenticated || !pendingDeepLinkComercioId) return;
    const targetBiz = businesses.find(
      (b) => b.id === pendingDeepLinkComercioId && b.estado !== 'pausado'
    );
    if (targetBiz) {
      const bizZone = localities.find((l) => l.id === targetBiz.localidadId);
      if (bizZone) setActiveZone(bizZone);
      setCurrentRole('tourist');
      setShowZoneSelector(false);
      setActiveTab('home');
      setSelectedBusiness(targetBiz);
      setPendingDeepLinkComercioId(null);
      try {
        sessionStorage.removeItem('latitud_deeplink_comercio');
      } catch {
        // Fallback silencioso
      }
    }
  }, [isAuthenticated, pendingDeepLinkComercioId, businesses, localities]);

  // Recalcula las distancias reales (m / km) de todos los comercios según el GPS vivo del usuario
  const businessesWithRealDistance = useMemo(
    () => enrichBusinessesWithRealDistance(businesses, userCoords),
    [businesses, userCoords]
  );

  // Blindaje de propiedad: comercios aprobados/pausados y pendientes EXCLUSIVOS del usuario logueado
  const ownedBusinesses = useMemo(
    () =>
      userProfile?.id
        ? businesses.filter((b) => b.ownerId === userProfile.id)
        : [],
    [businesses, userProfile?.id]
  );

  const pendingOwnedBusinesses = useMemo(
    () =>
      userProfile?.id
        ? pendingBusinesses.filter((b) => b.ownerId === userProfile.id)
        : [],
    [pendingBusinesses, userProfile?.id]
  );

  // Comercio activo en el Panel Comerciante (JAMÁS muestra el local de otro dueño)
  const activeMerchantBusiness = useMemo(() => {
    if (ownedBusinesses.length === 0) return null;
    return (
      ownedBusinesses.find((b) => b.id === selectedMerchantBusinessId) ||
      ownedBusinesses[0]
    );
  }, [ownedBusinesses, selectedMerchantBusinessId]);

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
    let zonaParam = params.get('zona'); // ej: 'carlos-paz', 'cosquin'
    let comercioParam = params.get('comercio'); // ej: 'resto-lago'
    const forceNewUser = params.get('nuevo') === '1';

    // Persistir o recuperar Deep Links a través de redirecciones OAuth (Google Login)
    try {
      if (zonaParam) {
        sessionStorage.setItem('latitud_deeplink_zona', zonaParam);
      } else {
        zonaParam = sessionStorage.getItem('latitud_deeplink_zona');
      }
      if (comercioParam) {
        sessionStorage.setItem('latitud_deeplink_comercio', comercioParam);
      } else {
        comercioParam = sessionStorage.getItem('latitud_deeplink_comercio');
      }
    } catch {
      // Fallback silencioso si sessionStorage está restringido
    }

    if (zonaParam) {
      setPendingDeepLinkZoneId(zonaParam);
    }

    if (comercioParam) {
      setPendingDeepLinkComercioId(comercioParam);
      if (!isAuthenticated) {
        setShowOnboarding(false);
        setShowAuth(true);
        setShowZoneSelector(false);
      }
      return;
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
        firstName: userData.firstName ?? prev.firstName ?? '',
        lastName: userData.lastName ?? prev.lastName ?? '',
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
      const hasResolvedZone = Boolean(
        userData?.localidadPreferidaId ||
          pendingDeepLinkZoneId ||
          pendingDeepLinkComercioId
      );
      setShowZoneSelector(!hasResolvedZone);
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
      firstName: '',
      lastName: '',
      email: '',
      telefono: '',
      iniciales: 'TU',
      rol: 'tourist',
      localidadPreferidaId: null
    });
    setIsPasswordRecovery(false);
    setSavedBusinessIds([]);
    setSavedEventIds([]);
    setPendingBusinesses([]);
    setRejectedOwnedBusinesses([]);
    setSelectedMerchantBusinessId(null);
    setSelectedBusiness(null);
    setActiveCoupon(null);
    setShowSavedBusinesses(false);
    setShowBusinessRegister(false);
    setShowZoneSelector(false);
    setCurrentRole('tourist');
    setActiveTab('home');
    setAuthInitialMode('login');
    setShowOnboarding(false);
    setShowAuth(true);
  };

  const handleZoneSelect = (zone, coords = null) => {
    setActiveZone(zone);
    setShowZoneSelector(false);

    const profileUpdate = { localidad_preferida_id: zone.id };
    if (coords && typeof coords.lat === 'number' && typeof coords.lng === 'number') {
      setUserCoords(coords);
      profileUpdate.ultima_lat = coords.lat;
      profileUpdate.ultima_lng = coords.lng;
    }

    setUserProfile((prev) => ({
      ...prev,
      localidadPreferidaId: zone.id,
      ultimaLat: coords?.lat ?? prev.ultimaLat,
      ultimaLng: coords?.lng ?? prev.ultimaLng
    }));
    updateOwnProfileFields(profileUpdate);

    try {
      localStorage.setItem('ilove_pwa_installed', 'true');
    } catch {
      // Fallback silencioso
    }
  };

  // Seguimiento real de interacciones del turista (Vistas de Ficha, Rutas Maps y Clics WhatsApp)
  const recordBusinessMetricOptimistic = (businessId, localField, dbMetricName) => {
    if (!businessId) return;
    setBusinesses((prev) =>
      prev.map((b) =>
        b.id === businessId
          ? { ...b, [localField]: Number(b[localField] || 0) + 1 }
          : b
      )
    );
    incrementBusinessMetricInDb(businessId, dbMetricName);
  };

  const handleSelectBusiness = (business) => {
    setSelectedBusiness(business);
    if (business?.id && isAuthenticated) {
      recordBusinessMetricOptimistic(business.id, 'vistasPerfil', 'vistas_perfil');
    }
  };

  const handleBackFromDetail = () => {
    setSelectedBusiness(null);
  };

  const handleNavigateToMap = (business) => {
    setSelectedBusiness(business);
    setActiveTab('map');
    if (business?.id && isAuthenticated) {
      recordBusinessMetricOptimistic(business.id, 'clicsRutaMapa', 'clics_ruta_mapa');
    }
  };

  const handleTrackWhatsappClick = (businessId) => {
    if (businessId && isAuthenticated) {
      recordBusinessMetricOptimistic(businessId, 'clicsWhatsapp', 'clics_whatsapp');
    }
  };

  const handleTrackRouteClick = (businessId) => {
    if (businessId && isAuthenticated) {
      recordBusinessMetricOptimistic(businessId, 'clicsRutaMapa', 'clics_ruta_mapa');
    }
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
    if (!promoOrCoupon) return;
    const existing = coupons.find(
      (c) =>
        (promoOrCoupon.id && c.id === promoOrCoupon.id) ||
        (promoOrCoupon.codigo && c.codigo === promoOrCoupon.codigo)
    );
    if (existing) {
      setActiveCoupon(existing);
    } else if (selectedBusiness) {
      const fallback = {
        id: promoOrCoupon.id || `promo-${selectedBusiness.id}`,
        comercioId: selectedBusiness.id,
        comercioNombre: selectedBusiness.nombre,
        titulo: promoOrCoupon.titulo || 'Beneficio Exclusivo',
        descuento: promoOrCoupon.descuento || 'BENEFICIO',
        codigo: promoOrCoupon.codigo || '',
        imagen:
          promoOrCoupon.imagen ||
          selectedBusiness.fotos?.[0] ||
          'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
        validez: promoOrCoupon.validez || 'Válido todos los días',
        condiciones:
          promoOrCoupon.condiciones ||
          promoOrCoupon.condicion ||
          'Presentando el código QR en mostrador.',
        activa: promoOrCoupon.activa !== false,
        guardado: false,
        vecesUsado: 0,
        vecesUsadoGlobal: 0,
        misCanjesCount: 0,
        misCanjes: [],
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

  // Validación Real de Canje por el Comercio vía RPC Segura en PostgreSQL
  // (Acepta couponId o un objeto { couponId, codigo, comercioId, touristId, touristAlias })
  const handleValidateMerchantCoupon = async (couponOrPayload) => {
    const payload =
      typeof couponOrPayload === 'string'
        ? { couponId: couponOrPayload }
        : couponOrPayload || {};

    const targetCoupon = coupons.find(
      (c) =>
        (payload.couponId && c.id === payload.couponId) ||
        (payload.codigo && c.codigo?.toUpperCase() === payload.codigo.toUpperCase())
    );

    const codeToRedeem = payload.codigo || targetCoupon?.codigo || payload.couponId;
    const comercioId = payload.comercioId || targetCoupon?.comercioId || null;
    const touristId = payload.touristId || null;
    const touristAlias = payload.touristAlias || 'Turista Verificado';

    if (!codeToRedeem) {
      return { ok: false, error: 'Código de cupón inválido.' };
    }

    const { data, error } = await redeemCouponViaRpc(
      codeToRedeem,
      comercioId,
      touristId,
      touristAlias
    );

    if (error || !data?.ok) {
      return {
        ok: false,
        error: error || 'No se pudo validar el cupón en el servidor.'
      };
    }

    // Refrescamos estado desde Supabase para sincronizar métricas, historial y contadores
    if (loadCloudDataRef.current) {
      await loadCloudDataRef.current({ routeBySession: false });
    }

    return { ok: true, data };
  };

  // Gestor de Promociones del Comercio: Activar / Pausar
  const handleToggleCouponActive = async (couponId) => {
    const target = coupons.find((c) => c.id === couponId);
    const nextActive = target ? !(target.activa !== false) : true;
    const res = await togglePromotionActiveInDb(couponId, nextActive);
    if (res && res.ok === false) return res;

    setCoupons((prev) =>
      prev.map((c) => (c.id === couponId ? { ...c, activa: nextActive } : c))
    );
    return { ok: true, error: null };
  };

  // Gestor de Promociones del Comercio: Crear nueva promo QR
  const handleCreateCoupon = async (newCoupon) => {
    const res = await createPromotionInDb(newCoupon);
    if (res && res.ok === false) return res;
    setCoupons((prev) => [newCoupon, ...prev]);
    return { ok: true, error: null };
  };

  // Gestor de Promociones del Comercio: Editar promo existente
  const handleUpdateCoupon = async (couponId, updatedFields) => {
    const res = await updatePromotionInDb(couponId, updatedFields);
    if (res && res.ok === false) return res;

    setCoupons((prev) =>
      prev.map((c) => (c.id === couponId ? { ...c, ...updatedFields } : c))
    );
    if (activeCoupon && activeCoupon.id === couponId) {
      setActiveCoupon((prev) => ({ ...prev, ...updatedFields }));
    }
    return { ok: true, error: null };
  };

  // Gestor de Promociones del Comercio: Eliminar promo definitivamente
  const handleDeleteCoupon = async (couponId) => {
    const res = await deletePromotionInDb(couponId);
    if (res && res.ok === false) return res;

    setCoupons((prev) => prev.filter((c) => c.id !== couponId));
    if (activeCoupon && activeCoupon.id === couponId) {
      setActiveCoupon(null);
    }
    return { ok: true, error: null };
  };

  // Edición rápida de datos del comercio (horarios, WhatsApp, eslogan, rubro, localidad)
  const handleUpdateBusiness = async (businessId, updatedFields) => {
    const res = await updateBusinessFieldsInDb(businessId, updatedFields);
    if (res && res.ok === false) {
      return res;
    }
    setBusinesses((prev) =>
      prev.map((b) => (b.id === businessId ? { ...b, ...updatedFields } : b))
    );
    if (selectedBusiness && selectedBusiness.id === businessId) {
      setSelectedBusiness((prev) => ({ ...prev, ...updatedFields }));
    }
    return { ok: true, error: null };
  };

  // Publicación de Reseña en Vivo y Sincronización del Promedio de Estrellas del Comercio
  const handleAddReview = (businessId, newReview, nextAvgRating, nextReviewsCount) => {
    setReviews((prev) => [newReview, ...prev]);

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

  // Persistencia de Likes ("Me gusta") en Reseñas vía RPC segura
  const handleToggleReviewLike = (reviewId, delta = 1) => {
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? { ...r, likes: Math.max(0, Number(r.likes || 0) + delta) }
          : r
      )
    );
    toggleReviewLikeInDb(reviewId, delta);
  };

  // Moderación del Admin: Aprobar solicitud de comercio pendiente
  const handleApprovePendingBusiness = async (pendingBiz, cfg = {}) => {
    let finalLocalidadId = pendingBiz.localidadId;
    let newLocalityToInsert = null;

    if (
      pendingBiz.isNewLocalitySuggested &&
      pendingBiz.suggestedLocalityData &&
      cfg.activateNewLocality !== false
    ) {
      const slugId = pendingBiz.suggestedLocalityData.nombre
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      finalLocalidadId = slugId || `zona-${Date.now()}`;

      newLocalityToInsert = {
        id: finalLocalidadId,
        nombre: pendingBiz.suggestedLocalityData.nombre,
        subtitulo: pendingBiz.suggestedLocalityData.provincia || 'Argentina',
        provincia: pendingBiz.suggestedLocalityData.provincia || 'Argentina',
        distanciaKm: 350,
        latCentro: Number(pendingBiz.suggestedLocalityData.lat) || -38.0055,
        lngCentro: Number(pendingBiz.suggestedLocalityData.lng) || -57.5426,
        radioKm: 15,
        activa: true
      };
    }

    let finalCategoriaId =
      pendingBiz.isNewCategorySuggested || pendingBiz.categoriaId === 'other'
        ? cfg.assignedCategoryId || 'experiencias'
        : pendingBiz.categoriaId;
    let newCategoryToInsert = null;

    if (
      pendingBiz.isNewCategorySuggested &&
      cfg.createNewCategory &&
      cfg.newCategoryName?.trim()
    ) {
      const cleanName = cfg.newCategoryName.trim();
      const slugCatId = cleanName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      finalCategoriaId = slugCatId || `rubro-${Date.now()}`;

      const alreadyExists = categories.some((c) => c.id === finalCategoriaId);
      if (!alreadyExists) {
        newCategoryToInsert = {
          id: finalCategoriaId,
          nombre: cleanName,
          icono: cfg.newCategoryIcon || 'Tag',
          beneficioMax:
            cfg.newCategorySubtitle?.trim() || 'Descuentos Exclusivos',
          palabrasClave: [cleanName.toLowerCase()],
          orden: categories.length + 1,
          activa: true
        };
      }
    }

    const res = await approvePendingBusinessInDb(
      pendingBiz,
      finalLocalidadId,
      finalCategoriaId,
      Boolean(cfg.markAsPremium),
      newLocalityToInsert,
      newCategoryToInsert
    );

    if (res && res.ok === false) {
      return res;
    }

    if (newLocalityToInsert) {
      setLocalities((prev) => {
        if (prev.some((l) => l.id === newLocalityToInsert.id)) return prev;
        return [...prev, newLocalityToInsert];
      });
    }

    if (newCategoryToInsert) {
      setCategories((prev) => {
        if (prev.some((c) => c.id === newCategoryToInsert.id)) return prev;
        return [...prev, newCategoryToInsert];
      });
    }

    const approvedBiz = {
      ...pendingBiz,
      localidadId: finalLocalidadId,
      categoriaId: finalCategoriaId,
      isNewLocalitySuggested: false,
      isNewCategorySuggested: false,
      esPremium: Boolean(cfg.markAsPremium),
      estado: 'aprobado'
    };

    setBusinesses((prev) => [approvedBiz, ...prev]);
    setPendingBusinesses((prev) => prev.filter((item) => item.id !== pendingBiz.id));
    return { ok: true, error: null };
  };

  // Moderación del Admin: Rechazar solicitud de comercio pendiente (guardando motivo en Supabase)
  const handleRejectPendingBusiness = async (pendingId, reason = '') => {
    const res = await rejectPendingBusinessInDb(pendingId, reason);
    if (res && res.ok === false) {
      return res;
    }
    setPendingBusinesses((prev) => prev.filter((item) => item.id !== pendingId));
    return { ok: true, error: null };
  };

  // Gestión del Admin: Eliminar definitivamente un comercio
  const handleDeleteBusiness = async (businessId) => {
    const res = await deleteBusinessInDb(businessId);
    if (res && res.ok === false) {
      return res;
    }
    setBusinesses((prev) => prev.filter((b) => b.id !== businessId));
    setCoupons((prev) => prev.filter((c) => c.comercioId !== businessId));
    setReviews((prev) => prev.filter((r) => r.comercioId !== businessId));
    if (selectedBusiness && selectedBusiness.id === businessId) {
      setSelectedBusiness(null);
    }
    return { ok: true, error: null };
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
  const handleToggleLocalityActive = async (locId) => {
    const target = localities.find((l) => l.id === locId);
    const nextActiva = target?.activa === false ? true : false;
    const res = await toggleLocalityActiveInDb(locId, nextActiva);
    if (res && res.ok === false) return res;

    setLocalities((prev) =>
      prev.map((l) => (l.id === locId ? { ...l, activa: nextActiva } : l))
    );
    return { ok: true, error: null };
  };

  const handleCreateLocality = async (newLoc) => {
    const res = await createLocalityInDb(newLoc);
    if (res && res.ok === false) return res;

    setLocalities((prev) => {
      if (prev.some((l) => l.id === newLoc.id)) {
        return prev.map((l) => (l.id === newLoc.id ? newLoc : l));
      }
      return [...prev, newLoc];
    });
    return { ok: true, error: null };
  };

  const handleUpdateLocality = async (locId, updatedFields) => {
    const res = await updateLocalityInDb(locId, updatedFields);
    if (res && res.ok === false) return res;

    setLocalities((prev) =>
      prev.map((l) => (l.id === locId ? { ...l, ...updatedFields } : l))
    );
    if (activeZone && activeZone.id === locId) {
      setActiveZone((prev) => ({ ...prev, ...updatedFields }));
    }
    return { ok: true, error: null };
  };

  const handleDeleteLocality = async (locId) => {
    const res = await deleteLocalityInDb(locId);
    if (res && res.ok === false) return res;

    setLocalities((prev) => prev.filter((l) => l.id !== locId));
    if (activeZone && activeZone.id === locId) {
      const remaining = localities.filter((l) => l.id !== locId);
      if (remaining[0]) setActiveZone(remaining[0]);
    }
    return { ok: true, error: null };
  };

  // Gestión del Admin: Cartelera de Eventos Municipales y Culturales
  const handleCreateEvent = async (newEvt) => {
    const res = await createEventInDb(newEvt);
    if (res && res.ok === false) return res;
    setEvents((prev) => [newEvt, ...prev]);
    return { ok: true, error: null };
  };

  const handleUpdateEvent = async (evtId, updatedEvt) => {
    const res = await updateEventInDb(evtId, updatedEvt);
    if (res && res.ok === false) return res;
    setEvents((prev) =>
      prev.map((e) => (e.id === evtId ? { ...e, ...updatedEvt, id: evtId } : e))
    );
    if (selectedEvent && selectedEvent.id === evtId) {
      setSelectedEvent((prev) => ({ ...prev, ...updatedEvt, id: evtId }));
    }
    return { ok: true, error: null };
  };

  const handleToggleEventFeatured = async (evtId) => {
    const target = events.find((e) => e.id === evtId);
    const nextFeatured = target ? !target.esDestacado : true;
    const res = await toggleEventFeaturedInDb(evtId, nextFeatured);
    if (res && res.ok === false) return res;

    setEvents((prev) =>
      prev.map((e) =>
        e.id === evtId ? { ...e, esDestacado: nextFeatured } : e
      )
    );
    return { ok: true, error: null };
  };

  const handleToggleEventActive = async (evtId) => {
    const target = events.find((e) => e.id === evtId);
    const nextActivo = target?.activo === false ? true : false;
    const res = await toggleEventActiveInDb(evtId, nextActivo);
    if (res && res.ok === false) return res;

    setEvents((prev) =>
      prev.map((e) =>
        e.id === evtId ? { ...e, activo: nextActivo } : e
      )
    );
    return { ok: true, error: null };
  };

  const handleDeleteEvent = async (evtId) => {
    const res = await deleteEventInDb(evtId);
    if (res && res.ok === false) return res;

    setEvents((prev) => prev.filter((e) => e.id !== evtId));
    if (selectedEvent && selectedEvent.id === evtId) {
      setSelectedEvent(null);
    }
    return { ok: true, error: null };
  };

  return (
    <div className="min-h-screen bg-[#070709] flex flex-col items-center justify-center sm:py-6 sm:px-4">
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
              <div className="w-20 h-20 rounded-2xl bg-black border border-[#D4AF37]/40 overflow-hidden flex items-center justify-center shadow-gold-glow animate-pulse">
                <img
                  src="/logo.webp"
                  alt="LATITUD"
                  className="w-full h-full object-contain p-1"
                />
              </div>
              <div className="space-y-1">
                <p className="font-serif text-xl font-bold text-transparent bg-clip-text bg-gradient-to-b from-[#FAF6EE] via-[#E5C07B] to-[#D4AF37] tracking-[0.22em]">
                  LATITUD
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
          ) : showAuth || !isAuthenticated ? (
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
              initialCoords={userCoords}
              localities={localities}
              onSelectZone={handleZoneSelect} 
            />
          ) : showBusinessRegister ? (
            <BusinessRegisterView
              localities={localities.filter((l) => l.activa !== false)}
              categories={categories}
              defaultLocalityId={activeZone?.id || localities[0]?.id || 'carlos-paz'}
              onBack={() => setShowBusinessRegister(false)}
              onCompleteRegistration={async (newBiz) => {
                const payloadWithOwner = {
                  ...newBiz,
                  ownerId: userProfile?.id || null
                };
                const res = await registerPendingBusinessInDb(payloadWithOwner);
                if (res && res.ok === false) {
                  return res;
                }
                setPendingBusinesses((prev) => [payloadWithOwner, ...prev]);
                return { ok: true, error: null };
              }}
            />
          ) : currentRole === 'merchant' ? (
            <MerchantDashboard
              merchantBusiness={activeMerchantBusiness}
              ownedBusinesses={ownedBusinesses}
              categories={categories}
              onSelectBusiness={setSelectedMerchantBusinessId}
              activeTab={merchantTab}
              onTabChange={setMerchantTab}
              onSwitchToTourist={() => setCurrentRole('tourist')}
              onRegisterBusiness={() => setShowBusinessRegister(true)}
              coupons={coupons}
              onValidateCoupon={handleValidateMerchantCoupon}
              onToggleCouponActive={handleToggleCouponActive}
              onCreateCoupon={handleCreateCoupon}
              onUpdateCoupon={handleUpdateCoupon}
              onDeleteCoupon={handleDeleteCoupon}
              onUpdateBusiness={handleUpdateBusiness}
            />
          ) : currentRole === 'admin' ? (
            <AdminDashboard
              activeTab={adminTab}
              onTabChange={setAdminTab}
              onLogout={handleLogout}
              businesses={businesses}
              pendingBusinesses={pendingBusinesses}
              coupons={coupons}
              localities={localities}
              categories={categories}
              events={events}
              onApproveBusiness={handleApprovePendingBusiness}
              onRejectBusiness={handleRejectPendingBusiness}
              onToggleFeaturedBusiness={handleToggleFeaturedBusiness}
              onTogglePauseBusiness={handleTogglePauseBusiness}
              onUpdateBusiness={handleUpdateBusiness}
              onDeleteBusiness={handleDeleteBusiness}
              onToggleLocalityActive={handleToggleLocalityActive}
              onCreateLocality={handleCreateLocality}
              onUpdateLocality={handleUpdateLocality}
              onDeleteLocality={handleDeleteLocality}
              onCreateEvent={handleCreateEvent}
              onUpdateEvent={handleUpdateEvent}
              onToggleEventFeatured={handleToggleEventFeatured}
              onToggleEventActive={handleToggleEventActive}
              onDeleteEvent={handleDeleteEvent}
            />
          ) : selectedBusiness && activeTab === 'home' ? (
            <BusinessDetail
              comercio={
                businessesWithRealDistance.find((b) => b.id === selectedBusiness.id) ||
                selectedBusiness
              }
              userName={userProfile.nombre}
              businessCoupons={coupons.filter(
                (c) => c.comercioId === selectedBusiness.id && c.activa !== false
              )}
              isSaved={savedBusinessIds.includes(selectedBusiness.id)}
              onToggleSave={handleToggleSaveBusiness}
              onBack={handleBackFromDetail}
              onNavigateToMap={handleNavigateToMap}
              onOpenCoupon={handleOpenCoupon}
              allComercios={businessesWithRealDistance}
              onSelectRelatedBusiness={(b) => setSelectedBusiness(b)}
              reviews={reviews}
              onAddReview={handleAddReview}
              onToggleReviewLike={handleToggleReviewLike}
              onTrackWhatsappClick={handleTrackWhatsappClick}
            />
          ) : (
            <>
              {activeTab === 'home' && (
                <Home
                  currentZone={activeZone}
                  userName={userProfile.nombre}
                  categories={categories}
                  allComercios={businessesWithRealDistance}
                  allEvents={events}
                  onOpenZoneSelector={() => setShowZoneSelector(true)}
                  onSelectBusiness={handleSelectBusiness}
                  onSelectEvent={(evento) => setSelectedEvent(evento)}
                />
              )}

              {activeTab === 'map' && (
                <MapView
                  comercio={
                    selectedBusiness
                      ? businessesWithRealDistance.find((b) => b.id === selectedBusiness.id) ||
                        selectedBusiness
                      : null
                  }
                  initialMode={selectedBusiness ? 'route' : 'explore'}
                  allComercios={businessesWithRealDistance}
                  currentZone={activeZone}
                  userCoords={userCoords}
                  categories={categories}
                  onBack={handleBackFromMap}
                  onOpenBusinessDetail={(b) => {
                    handleSelectBusiness(b);
                    setActiveTab('home');
                  }}
                  onTrackRouteClick={handleTrackRouteClick}
                  onUpdateUserCoords={(coords) => setUserCoords(coords)}
                />
              )}

              {activeTab === 'coupons' && (
                <CouponsView 
                  coupons={coupons}
                  currentZone={activeZone}
                  businesses={businessesWithRealDistance}
                  onOpenCouponModal={handleOpenCoupon} 
                  onToggleSave={handleToggleSaveCoupon}
                />
              )}

              {activeTab === 'profile' && (() => {
                const visibleSavedBusinesses = businessesWithRealDistance.filter(
                  (c) => c.estado !== 'pausado' && savedBusinessIds.includes(c.id)
                );
                const visibleSavedEvents = events.filter(
                  (e) => e.activo !== false && savedEventIds.includes(e.id)
                );

                return showSavedBusinesses ? (
                  <SavedBusinessesView
                    savedBusinesses={visibleSavedBusinesses}
                    savedEvents={visibleSavedEvents}
                    onBack={() => setShowSavedBusinesses(false)}
                    onSelectBusiness={(comercio) => {
                      setShowSavedBusinesses(false);
                      handleSelectBusiness(comercio);
                    }}
                    onSelectEvent={(evento) => {
                      setSelectedEvent(evento);
                    }}
                    onNavigateToMap={(comercio) => {
                      setShowSavedBusinesses(false);
                      handleNavigateToMap(comercio);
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
                    savedCount={visibleSavedBusinesses.length + visibleSavedEvents.length}
                    redeemedCount={coupons.reduce((acc, c) => acc + (c.misCanjesCount ?? 0), 0)}
                    ownedBusinesses={ownedBusinesses}
                    pendingOwnedBusinesses={pendingOwnedBusinesses}
                    rejectedOwnedBusinesses={rejectedOwnedBusinesses}
                    onOpenSavedBusinesses={() => setShowSavedBusinesses(true)}
                    onOpenSecurity={() => setShowSecurityModal(true)}
                    onOpenTerms={() => setShowTermsModal(true)}
                    onRegisterBusiness={() => setShowBusinessRegister(true)}
                    onUpdateName={async ({ firstName, lastName }) => {
                      const cleanFirst = (firstName || '').trim();
                      const cleanLast = (lastName || '').trim();
                      const nextFullName = [cleanFirst, cleanLast]
                        .filter(Boolean)
                        .join(' ');
                      const nextInitials = buildInitials(
                        cleanFirst,
                        cleanLast,
                        userProfile.email
                      );

                      const res = await updateOwnProfileFields({
                        nombre: cleanFirst,
                        apellido: cleanLast,
                        iniciales: nextInitials
                      });
                      if (res && res.ok === false) return res;

                      setUserProfile((prev) => ({
                        ...prev,
                        nombre: nextFullName,
                        firstName: cleanFirst,
                        lastName: cleanLast,
                        iniciales: nextInitials
                      }));
                      return { ok: true, error: null };
                    }}
                    onRoleChange={handleProtectedRoleSwitch}
                    onLogout={handleLogout}
                  />
                );
              })()}
            </>
          )}
        </main>

        {/* Modal de Cupón Activo con QR */}
        {activeCoupon && (() => {
          const liveCoupon = coupons.find((c) => c.id === activeCoupon.id) || activeCoupon;
          const parentBiz = businesses.find((b) => b.id === liveCoupon.comercioId);
          const isCouponOrBizPaused =
            liveCoupon.activa === false || parentBiz?.estado === 'pausado';

          return (
            <ActiveCouponModal
              coupon={{ ...liveCoupon, isPaused: isCouponOrBizPaused }}
              touristUser={{
                id: userProfile?.id,
                nombre: userProfile?.nombre
              }}
              onClose={() => setActiveCoupon(null)}
              onToggleSave={handleToggleSaveCoupon}
              onRedemptionDetected={() => {
                if (loadCloudDataRef.current) {
                  loadCloudDataRef.current({ routeBySession: false });
                }
              }}
            />
          );
        })()}

        {/* Modal de Seguridad y Contraseña */}
        {showSecurityModal && (
          <SecurityModal
            userPhone={userProfile.telefono}
            onClose={() => setShowSecurityModal(false)}
            onSaveSuccess={async (data) => {
              if (data.phone !== undefined) {
                const phoneRes = await updateOwnProfileFields({ whatsapp: data.phone });
                if (phoneRes && phoneRes.ok === false) {
                  return { ok: false, error: phoneRes.error || 'No se pudo actualizar tu teléfono.' };
                }
                setUserProfile((prev) => ({ ...prev, telefono: data.phone }));
              }
              if (data.newPassword) {
                try {
                  await updateUserPassword(data.newPassword);
                } catch (err) {
                  return {
                    ok: false,
                    error: err?.message || 'No se pudo actualizar tu contraseña.'
                  };
                }
              }
              return { ok: true, error: null };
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

        {/* Barra Inferior de Navegación (Turista vs Comercio vs Admin) — Oculta si no está logueado */}
        {isAuthenticated && !isCheckingSession && !showOnboarding && !showAuth && !showZoneSelector && !showBusinessRegister && (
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
