import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  Check,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  KeyRound
} from 'lucide-react';
import TermsModal from '../../components/common/TermsModal';
import {
  registerWithEmail,
  loginWithEmail,
  loginWithGoogleOAuth,
  sendPasswordResetEmail,
  updateUserPassword
} from '../../services/authService';

export default function AuthLogin({
  onLoginSuccess,
  initialMode = 'login',
  isRecoveryMode = false,
  onRecoveryComplete
}) {
  const [authMode, setAuthMode] = useState(
    isRecoveryMode ? 'reset-password' : initialMode
  ); // 'login' | 'register' | 'forgot' | 'reset-password'
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [showTerms, setShowTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const [formData, setFormData] = useState({
    nombre: '',
    apellido: '',
    email: '',
    whatsapp: '',
    password: '',
    confirmNewPassword: ''
  });

  useEffect(() => {
    if (isRecoveryMode) {
      setAuthMode('reset-password');
      setErrorMsg('');
      setInfoMsg('');
    }
  }, [isRecoveryMode]);

  const handleChange = (e) => {
    setErrorMsg('');
    setInfoMsg('');
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    // Flujo 1: Solicitar enlace de recuperación de contraseña
    if (authMode === 'forgot') {
      setIsLoading(true);
      try {
        await sendPasswordResetEmail(formData.email);
        setInfoMsg(
          `Te enviamos un enlace a ${formData.email.trim().toLowerCase()} para restablecer tu contraseña. Revisá tu casilla o correo no deseado.`
        );
      } catch (err) {
        setErrorMsg(err.message || 'No se pudo enviar el correo de recuperación.');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Flujo 2: Guardar nueva contraseña tras abrir el enlace del correo
    if (authMode === 'reset-password') {
      if (formData.password.length < 6) {
        setErrorMsg('La nueva contraseña debe tener al menos 6 caracteres.');
        return;
      }
      if (formData.password !== formData.confirmNewPassword) {
        setErrorMsg('Las contraseñas ingresadas no coinciden.');
        return;
      }

      setIsLoading(true);
      try {
        await updateUserPassword(formData.password);
        setInfoMsg('¡Contraseña actualizada con éxito! Ya podés ingresar.');
        setFormData((prev) => ({
          ...prev,
          password: '',
          confirmNewPassword: ''
        }));
        if (onRecoveryComplete) {
          setTimeout(() => onRecoveryComplete(), 1200);
        } else {
          setAuthMode('login');
        }
      } catch (err) {
        setErrorMsg(err.message || 'No se pudo actualizar la contraseña.');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Flujo 3: Registro o Inicio de sesión
    if (authMode === 'register' && !acceptedTerms) {
      setErrorMsg('Debés aceptar los Términos y Condiciones y el uso de GPS para continuar.');
      return;
    }

    setIsLoading(true);
    try {
      let profileResult = null;
      if (authMode === 'register') {
        profileResult = await registerWithEmail({
          ...formData,
          acceptedTerms
        });

        if (profileResult?.needsEmailConfirmation) {
          setInfoMsg(
            `Cuenta creada para ${profileResult.email}. Revisá tu correo para confirmar la cuenta y luego iniciá sesión.`
          );
          setAuthMode('login');
          return;
        }
      } else {
        profileResult = await loginWithEmail({
          email: formData.email,
          password: formData.password
        });
      }

      if (onLoginSuccess && profileResult) {
        onLoginSuccess(profileResult);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Ocurrió un error al autenticar tus datos.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setIsLoading(true);
    try {
      const profileResult = await loginWithGoogleOAuth();
      if (profileResult && onLoginSuccess) {
        onLoginSuccess(profileResult);
      }
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo iniciar sesión con Google.');
      setIsLoading(false);
    }
  };

  const isAuthStandardMode = authMode === 'login' || authMode === 'register';

  return (
    <div className="relative w-full min-h-screen bg-[#07080B] text-[#F5F5F7] flex flex-col justify-between p-5 pb-8 overflow-hidden select-none">
      {/* 1. Fondo Dark Marble con Vetas Doradas */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-b from-[#090A0E] via-[#0E0F14] to-[#07080B]" />
        <div className="absolute top-10 left-1/4 w-72 h-72 bg-[#D4AF37]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-20 right-10 w-80 h-80 bg-[#B8860B]/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      <div className="relative z-10 pt-4 flex-1 flex flex-col justify-between">
        <div>
          {/* 2. Emblema Art Déco / Corona Geométrica Dorada */}
          <div className="flex justify-center mb-3">
            <svg
              viewBox="0 0 100 60"
              className="w-20 h-12 text-[#D4AF37]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.3"
            >
              <polygon points="50,5 60,20 50,35 40,20" stroke="#F5D77F" strokeWidth="1.5" />
              <polygon points="50,15 70,30 50,45 30,30" strokeOpacity="0.8" />
              <polygon points="50,25 80,40 50,55 20,40" strokeOpacity="0.5" />
              <line x1="50" y1="5" x2="85" y2="25" stroke="#F5D77F" strokeWidth="1.2" />
              <line x1="50" y1="5" x2="15" y2="25" stroke="#F5D77F" strokeWidth="1.2" />
              <line x1="50" y1="12" x2="92" y2="30" strokeOpacity="0.6" />
              <line x1="50" y1="12" x2="8" y2="30" strokeOpacity="0.6" />
              <circle cx="50" cy="5" r="2" fill="#F5D77F" />
            </svg>
          </div>

          {/* 3. Header de Marca */}
          <div className="text-center mb-5">
            <h1 className="font-serif text-3xl font-bold tracking-wider text-transparent bg-clip-text bg-gradient-to-b from-[#FAF6EE] via-[#E5C07B] to-[#D4AF37] leading-none">
              I LOVE
            </h1>
            <h2 className="font-serif text-2xl font-bold tracking-[0.2em] text-transparent bg-clip-text bg-gradient-to-b from-[#FAF6EE] via-[#E5C07B] to-[#C9A66B] mt-1">
              CARLOS PAZ
            </h2>
            <p className="text-[11px] text-[#C9A66B]/90 mt-2 font-medium tracking-wide">
              Bienvenido a Carlos Paz • Sierra de Córdoba ✨
            </p>
          </div>

          {/* 4. Selector de Pestañas (solo en Login / Registro) */}
          {isAuthStandardMode ? (
            <div className="flex bg-[#141418] border border-white/5 rounded-2xl p-1 mb-5 max-w-[320px] mx-auto shadow-inner">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-all duration-200 cursor-pointer ${
                  authMode === 'login'
                    ? 'text-[#F5D77F] bg-[#1E1E26] shadow-md border-b-2 border-[#D4AF37]'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-all duration-200 cursor-pointer ${
                  authMode === 'register'
                    ? 'text-[#F5D77F] bg-[#1E1E26] shadow-md border-b-2 border-[#D4AF37]'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Registro
              </button>
            </div>
          ) : (
            <div className="mb-4 flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#141418] border border-white/10 hover:border-gold-border text-xs text-[#E5C07B] font-semibold cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver a Iniciar sesión</span>
              </button>
            </div>
          )}

          {/* Título de Formulario */}
          <div className="text-center mb-4">
            <h3 className="text-xs text-[#E5C07B] font-medium tracking-wide flex items-center justify-center gap-1.5">
              {authMode === 'register' && 'Creá tu cuenta gratuita para comenzar'}
              {authMode === 'login' && 'Ingresá con tu cuenta'}
              {authMode === 'forgot' && (
                <>
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Recuperar contraseña por correo</span>
                </>
              )}
              {authMode === 'reset-password' && (
                <>
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Definí tu nueva contraseña</span>
                </>
              )}
            </h3>
          </div>

          {/* Alertas Estilizadas */}
          {errorMsg && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-start gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* 5. Formulario de Datos */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {authMode === 'register' && (
              <>
                {/* Campo Nombre */}
                <div>
                  <label className="block text-[11px] font-serif italic text-[#E5C07B] mb-1 pl-1">
                    Nombre
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      name="nombre"
                      required
                      value={formData.nombre}
                      onChange={handleChange}
                      placeholder="Ej: Lucas"
                      className="w-full pl-10 pr-4 py-3 bg-[#121217] border border-gold-border rounded-2xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition-all"
                    />
                  </div>
                </div>

                {/* Campo Apellido */}
                <div>
                  <label className="block text-[11px] font-serif italic text-[#E5C07B] mb-1 pl-1">
                    Apellido
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      name="apellido"
                      value={formData.apellido}
                      onChange={handleChange}
                      placeholder="Ej: Gómez"
                      className="w-full pl-10 pr-4 py-3 bg-[#121217] border border-gold-border rounded-2xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition-all"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Campo Mail (Login, Registro y Olvidé mi contraseña) */}
            {authMode !== 'reset-password' && (
              <div>
                <label className="block text-[11px] font-serif italic text-[#E5C07B] mb-1 pl-1">
                  Mail
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="tuemail@ejemplo.com"
                    className="w-full pl-10 pr-4 py-3 bg-[#121217] border border-gold-border rounded-2xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition-all"
                  />
                </div>
              </div>
            )}

            {/* Campo WhatsApp / Teléfono */}
            {authMode === 'register' && (
              <div>
                <label className="block text-[11px] font-serif italic text-[#E5C07B] mb-1 pl-1">
                  WhatsApp
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                    <Phone className="w-4 h-4" />
                  </div>
                  <input
                    type="tel"
                    name="whatsapp"
                    value={formData.whatsapp}
                    onChange={handleChange}
                    placeholder="Ej: +54 9 3541 123456"
                    className="w-full pl-10 pr-4 py-3 bg-[#121217] border border-gold-border rounded-2xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition-all"
                  />
                </div>
              </div>
            )}

            {/* Campo Contraseña (Login, Registro y Nueva Contraseña) */}
            {authMode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1 px-1">
                  <label className="block text-[11px] font-serif italic text-[#E5C07B]">
                    {authMode === 'reset-password' ? 'Nueva contraseña' : 'Contraseña'}
                  </label>

                  {authMode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('forgot');
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      className="text-[11px] text-[#E5C07B] hover:text-[#F5D77F] underline font-medium cursor-pointer"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  )}
                </div>

                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    required
                    minLength={6}
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full pl-10 pr-10 py-3 bg-[#121217] border border-gold-border rounded-2xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-gray-400 hover:text-[#E5C07B] cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Confirmar Nueva Contraseña (solo en modo recuperación) */}
            {authMode === 'reset-password' && (
              <div>
                <label className="block text-[11px] font-serif italic text-[#E5C07B] mb-1 pl-1">
                  Confirmar nueva contraseña
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="confirmNewPassword"
                    required
                    minLength={6}
                    value={formData.confirmNewPassword}
                    onChange={handleChange}
                    placeholder="Repetí tu nueva contraseña"
                    className="w-full pl-10 pr-4 py-3 bg-[#121217] border border-gold-border rounded-2xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition-all"
                  />
                </div>
              </div>
            )}

            {/* Checkbox Acepto los Términos y Condiciones */}
            {authMode === 'register' && (
              <div className="flex items-start gap-2.5 pt-1 pb-1 pl-1 text-left">
                <button
                  type="button"
                  onClick={() => setAcceptedTerms(!acceptedTerms)}
                  className={`w-4 h-4 rounded mt-0.5 shrink-0 flex items-center justify-center border transition-all cursor-pointer ${
                    acceptedTerms
                      ? 'bg-gold-gradient border-[#D4AF37] text-black shadow-sm'
                      : 'bg-[#141418] border-gold-border hover:border-gold-400'
                  }`}
                >
                  {acceptedTerms && <Check className="w-3 h-3 stroke-[3]" />}
                </button>
                <div className="text-[11px] text-gray-300 leading-tight">
                  <span
                    onClick={() => setAcceptedTerms(!acceptedTerms)}
                    className="cursor-pointer select-none"
                  >
                    Acepto los{' '}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowTerms(true)}
                    className="text-[#E5C07B] underline font-medium hover:text-[#F5D77F] cursor-pointer"
                  >
                    Términos y Condiciones
                  </button>
                  <span
                    onClick={() => setAcceptedTerms(!acceptedTerms)}
                    className="cursor-pointer select-none"
                  >
                    {' '}
                    y el uso de ubicación GPS
                  </span>
                </div>
              </div>
            )}

            {/* 6. Botón de Acción Principal */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-4 rounded-2xl bg-gold-gradient text-[#0B0B0E] font-bold text-sm tracking-wide shadow-gold-glow hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {authMode === 'register' && 'Crear cuenta'}
                  {authMode === 'login' && 'Iniciar sesión'}
                  {authMode === 'forgot' && 'Enviar enlace de recuperación'}
                  {authMode === 'reset-password' && 'Guardar nueva contraseña'}
                </span>
              </button>
            </div>
          </form>

          {/* 7. Botón Social: Continuar con Google */}
          {isAuthStandardMode && (
            <div className="mt-3">
              <button
                type="button"
                disabled={isLoading}
                onClick={handleGoogleLogin}
                className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-gray-100 text-[#0B0B0E] font-semibold text-xs transition-all flex items-center justify-center gap-2.5 shadow-md cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continuar con Google</span>
              </button>
            </div>
          )}
        </div>

        {/* 8. Términos y Enlace Inferior */}
        <div className="pt-4 text-center space-y-2">
          <p className="text-[10px] text-gray-400">
            Al continuar aceptás nuestros{' '}
            <button
              type="button"
              onClick={() => setShowTerms(true)}
              className="text-gray-300 underline hover:text-[#E5C07B] cursor-pointer"
            >
              Términos y Política de Privacidad
            </button>
          </p>

          {isAuthStandardMode && (
            <p className="text-[11px] text-gray-400">
              {authMode === 'register'
                ? '¿Ya tenés cuenta?'
                : '¿Aún no tenés cuenta?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === 'register' ? 'login' : 'register');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className="text-[#E5C07B] underline font-semibold hover:text-[#F5D77F] cursor-pointer ml-1"
              >
                {authMode === 'register' ? 'Iniciar sesión' : 'Registrate aquí'}
              </button>
            </p>
          )}
        </div>
      </div>

      {/* Modal de Términos y Condiciones */}
      {showTerms && <TermsModal onClose={() => setShowTerms(false)} />}
    </div>
  );
}
