import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Network } from '@capacitor/network';
import { StatusBar, Style } from '@capacitor/status-bar';

export type RuntimePlatform = 'android' | 'ios' | 'web';

export interface PlatformInfo {
  platform: RuntimePlatform;
  isNative: boolean;
  isStandalone: boolean;
  supportsTouch: boolean;
}

export function getPlatformInfo(): PlatformInfo {
  const raw = Capacitor.getPlatform();
  const platform: RuntimePlatform =
    raw === 'android' || raw === 'ios' ? raw : 'web';
  const isNative = Capacitor.isNativePlatform();

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true);

  const supportsTouch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);

  return {
    platform,
    isNative,
    isStandalone,
    supportsTouch,
  };
}

export type HapticStrength = 'light' | 'medium' | 'heavy' | 'success';

export interface HapticResult {
  executed: boolean;
  channel: 'capacitor-haptics' | 'web-vibration' | 'unsupported';
}

export async function triggerHaptic(
  strength: HapticStrength = 'medium',
): Promise<HapticResult> {
  if (Capacitor.isNativePlatform()) {
    const styleMap: Record<HapticStrength, ImpactStyle> = {
      light: ImpactStyle.Light,
      medium: ImpactStyle.Medium,
      heavy: ImpactStyle.Heavy,
      success: ImpactStyle.Medium,
    };
    try {
      await Haptics.impact({ style: styleMap[strength] });
      return { executed: true, channel: 'capacitor-haptics' };
    } catch {
      return { executed: false, channel: 'unsupported' };
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    const patternMap: Record<HapticStrength, number | number[]> = {
      light: 12,
      medium: 25,
      heavy: 45,
      success: [15, 35, 20],
    };
    const ok = navigator.vibrate(patternMap[strength]);
    return { executed: ok, channel: 'web-vibration' };
  }

  return { executed: false, channel: 'unsupported' };
}

export async function syncStatusBarTheme(theme: 'light' | 'dark'): Promise<void> {
  if (typeof document !== 'undefined') {
    const color = theme === 'dark' ? '#070b19' : '#f8fafc';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', color);
    }
  }

  if (!Capacitor.isNativePlatform()) {
    return;
  }

  try {
    await StatusBar.setStyle({
      style: theme === 'dark' ? Style.Dark : Style.Light,
    });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({
        color: theme === 'dark' ? '#070b19' : '#f8fafc',
      });
    }
  } catch {
    // Ignora se il plugin StatusBar non è disponibile nel runtime corrente
  }
}

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isEdgeIos(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  return /EdgiOS/i.test(navigator.userAgent || '');
}

export function isStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isFullscreenSupported(): boolean {
  if (Capacitor.isNativePlatform()) {
    return true;
  }
  if (typeof document === 'undefined') {
    return false;
  }
  // Su iPhone (Safari, Edge, Chrome) WebKit non implementa la Web Fullscreen API
  if (typeof navigator !== 'undefined' && /iPhone|iPod/i.test(navigator.userAgent || '')) {
    return false;
  }
  const doc = document as FullscreenDocument;
  const el = document.documentElement as FullscreenElement;
  return Boolean(
    doc.fullscreenEnabled ||
      doc.webkitFullscreenEnabled ||
      typeof el.requestFullscreen === 'function' ||
      typeof el.webkitRequestFullscreen === 'function',
  );
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const doc = document as FullscreenDocument;
  return Boolean(
    doc.fullscreenElement ||
      doc.webkitFullscreenElement ||
      isStandaloneDisplayMode(),
  );
}

export async function enableNativeFullscreen(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.hide();
  } catch {
    // Ignora se il dispositivo/runtime non supporta l'occultamento della StatusBar
  }
}

export async function enterFullscreen(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    await enableNativeFullscreen();
    return true;
  }
  if (typeof document === 'undefined') {
    return false;
  }
  if (isFullscreenActive()) {
    return true;
  }

  const el = document.documentElement as FullscreenElement;
  try {
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen({ navigationUI: 'hide' });
      return true;
    }
    if (typeof el.webkitRequestFullscreen === 'function') {
      await Promise.resolve(el.webkitRequestFullscreen());
      return true;
    }
  } catch {
    // I browser bloccano requestFullscreen se invocato fuori da un gesto utente o in iframe ristretti
  }
  return false;
}

export async function exitFullscreen(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      await StatusBar.show();
    } catch {
      // Ignora errori StatusBar
    }
    return true;
  }
  if (typeof document === 'undefined') {
    return false;
  }

  const doc = document as FullscreenDocument;
  try {
    if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
      await doc.exitFullscreen();
      return true;
    }
    if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === 'function') {
      await Promise.resolve(doc.webkitExitFullscreen());
      return true;
    }
  } catch {
    // Ignora errori in uscita dal fullscreen
  }
  return false;
}

export async function toggleFullscreen(): Promise<boolean> {
  if (isFullscreenActive()) {
    await exitFullscreen();
    return false;
  }
  return enterFullscreen();
}

export function subscribeFullscreenChange(
  onChange: (active: boolean) => void,
): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }
  const notify = () => onChange(isFullscreenActive());
  notify();

  document.addEventListener('fullscreenchange', notify);
  document.addEventListener('webkitfullscreenchange', notify);

  return () => {
    document.removeEventListener('fullscreenchange', notify);
    document.removeEventListener('webkitfullscreenchange', notify);
  };
}

export async function lockPortraitOrientation(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.screen?.orientation) {
    return false;
  }
  const orientation = window.screen.orientation as unknown as {
    lock?: (mode: 'portrait' | 'portrait-primary') => Promise<void>;
  };
  if (typeof orientation.lock !== 'function') {
    return false;
  }
  try {
    await orientation.lock('portrait');
    return true;
  } catch {
    try {
      await orientation.lock('portrait-primary');
      return true;
    } catch {
      return false;
    }
  }
}

export async function lockLandscapeOrientation(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.screen?.orientation) {
    return false;
  }
  const orientation = window.screen.orientation as unknown as {
    lock?: (mode: 'landscape' | 'landscape-primary') => Promise<void>;
  };
  if (typeof orientation.lock !== 'function') {
    return false;
  }
  try {
    await orientation.lock('landscape');
    return true;
  } catch {
    try {
      await orientation.lock('landscape-primary');
      return true;
    } catch {
      return false;
    }
  }
}

export function unlockScreenOrientation(): void {
  if (typeof window === 'undefined' || !window.screen?.orientation) {
    return;
  }
  try {
    if (typeof window.screen.orientation.unlock === 'function') {
      window.screen.orientation.unlock();
    }
  } catch {
    // Ignora se lo sblocco orientamento non è supportato dal browser
  }
}

export async function enterImmersivePortrait(): Promise<void> {
  await enterFullscreen();
  await lockPortraitOrientation();
}

export async function enterImmersiveLandscape(): Promise<void> {
  await enterFullscreen();
  await lockLandscapeOrientation();
}

export function subscribeNetworkStatus(
  onChange: (connected: boolean, connectionType: string) => void,
): () => void {
  if (Capacitor.isNativePlatform()) {
    let removeListener: (() => Promise<void>) | null = null;

    Network.getStatus()
      .then((status) => onChange(status.connected, status.connectionType))
      .catch(() => onChange(true, 'unknown'));

    Network.addListener('networkStatusChange', (status) => {
      onChange(status.connected, status.connectionType);
    })
      .then((handle) => {
        removeListener = () => handle.remove();
      })
      .catch(() => {});

    return () => {
      if (removeListener) {
        void removeListener();
      }
    };
  }

  const readWebState = () => {
    const nav = navigator as Navigator & {
      connection?: { effectiveType?: string };
    };
    const type = nav.connection?.effectiveType ?? (navigator.onLine ? 'online' : 'none');
    onChange(navigator.onLine, type);
  };

  readWebState();
  window.addEventListener('online', readWebState);
  window.addEventListener('offline', readWebState);

  return () => {
    window.removeEventListener('online', readWebState);
    window.removeEventListener('offline', readWebState);
  };
}

export function registerAndroidBackHandler(onBack: () => void): () => void {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return () => {};
  }

  let cleanup: (() => Promise<void>) | null = null;
  CapApp.addListener('backButton', () => {
    onBack();
  })
    .then((handle) => {
      cleanup = () => handle.remove();
    })
    .catch(() => {});

  return () => {
    if (cleanup) {
      void cleanup();
    }
  };
}
