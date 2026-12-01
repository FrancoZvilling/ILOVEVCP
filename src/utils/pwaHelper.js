/**
 * Detecta si la aplicación fue abierta desde la PWA instalada en el dispositivo
 * (Android, iOS Safari "Agregar a inicio" o escritorio) o desde el navegador web común.
 */
export function isRunningAsInstalledPwa() {
  if (typeof window === 'undefined') return false;

  const isStandaloneDisplay =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
    window.matchMedia?.('(display-mode: minimal-ui)')?.matches;

  const isIosStandalone = window.navigator?.standalone === true;
  const isAndroidAppReferrer =
    typeof document !== 'undefined' &&
    document.referrer.startsWith('android-app://');

  const params = new URLSearchParams(window.location.search);
  const launchedFromManifestStartUrl = params.get('source') === 'pwa';

  return Boolean(
    isStandaloneDisplay ||
      isIosStandalone ||
      isAndroidAppReferrer ||
      launchedFromManifestStartUrl
  );
}
