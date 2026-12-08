import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Configurazione Capacitor multi-piattaforma (Android, iOS e Web/PWA)
 * per AstroViaggio — Scuola Primaria Re David (Bari).
 */
const config: CapacitorConfig = {
  appId: 'com.ricrug.astroviaggio',
  appName: 'AstroViaggio',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
    cleartext: false,
  },
  ios: {
    contentInset: 'automatic',
    preferredContentMode: 'mobile',
    scrollEnabled: true,
    scheme: 'AstroViaggio',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#070b19',
    },
    Keyboard: {
      resizeOnFullScreen: true,
    },
  },
};

export default config;
