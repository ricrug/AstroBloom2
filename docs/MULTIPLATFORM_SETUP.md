# Guida all'Ambiente Multi-Piattaforma (Android, iOS e Web/PWA)

## 1. Stack scelto e motivazione
- **Core UI & Stato**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4
- **Bridge Nativo Mobile**: Capacitor (`@capacitor/core`, `@capacitor/android`, `@capacitor/ios`) con plugin pronti (`App`, `Haptics`, `StatusBar`, `Network`)
- **Web & Installabilità**: Progressive Web App (`vite-plugin-pwa`) con Service Worker, caching offline e icone conformi a Android/iOS Safari

Una singola codebase produce contemporaneamente:
1. **Android** (`.apk` e `.aab` per Google Play)
2. **iOS** (`.app` per Simulator e `.ipa` firmata per TestFlight / App Store)
3. **Web & PWA** (`dist/` servibile su qualsiasi hosting statico e installabile su mobile/desktop)

---

## 2. Comandi e script di build

```bash
# Sviluppo Web / Mobile browser (porta 3000)
npm run dev

# Build Web & PWA con verifica TypeScript e Service Worker
npm run build:web
npm run build:web:package    # crea archivio in release/web/

# Prepara e sincronizza i progetti nativi
npm run android:prepare
npm run ios:prepare

# Build locali Android (cross-platform Linux/macOS/Windows -> release/android/)
npm run android:build:debug
npm run android:build:release

# Build locali iOS (su macOS con Xcode -> release/ios/)
npm run ios:build:simulator
npm run ios:build:release

# Build multi-piattaforma unificata (Web + Android + iOS)
npm run build:all            # debug / simulator
npm run build:release        # release completa

# Apri i progetti nativi negli IDE ufficiali
npm run android:open         # Android Studio
npm run ios:open             # Xcode (su macOS)

# Build WebApp pronta per GitHub Pages (/AstroBloom2/)
npm run build:pages

# Rilascio automatico su https://github.com/ricrug/AstroBloom2
npm run release:github
npm run release:github -- --tag v1.0.0

# Rigenera icone PNG PWA/iOS/Android
npm run icons:generate
```

Per firmare localmente una build **Android Release**, esporta le variabili `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` e `ANDROID_KEY_PASSWORD` prima di eseguire `npm run android:build:release`.
Per esportare localmente un'**.ipa iOS firmata** su macOS, imposta `APPLE_TEAM_ID` e `IOS_PROVISION_PROFILE_NAME` prima di eseguire `npm run ios:build:release`.

---

## 3. Pipeline CI/CD GitHub Actions incluse

| Workflow | File | Target | Output |
| :--- | :--- | :--- | :--- |
| **Deploy WebApp (GitHub Pages)** | `.github/workflows/deploy-pages.yml` | WebApp / PWA live | Pubblica l'app eseguibile su `https://ricrug.github.io/AstroBloom2/` |
| **CI Web & PWA** | `.github/workflows/ci-web.yml` | Web / PWA | Bundle `dist/` verificato con `manifest.webmanifest` e `sw.js` |
| **Build Android** | `.github/workflows/build-android.yml` | Android (Ubuntu + JDK 21) | APK Debug (PR) · AAB & APK Release firmati (tag/release) |
| **Build iOS** | `.github/workflows/build-ios.yml` | iOS (macOS-15 + Xcode) | `.app` Simulator (PR) · `.ipa` firmata (tag/release) |
| **Release Orchestrator** | `.github/workflows/release-multiplatform.yml` | Web + Android + iOS | Pubblica GitHub Release completa su tag `v*.*.*` |

> **Attivazione GitHub Pages (una tantum)**: dopo il primo push su `https://github.com/ricrug/AstroBloom2`, apri **Settings → Pages → Build and deployment → Source** e seleziona **GitHub Actions**. Ad ogni push su `main` la WebApp si aggiorna automaticamente su `https://ricrug.github.io/AstroBloom2/`.

---

## 4. Secrets GitHub richiesti per Release firmate

### Android (Google Play)
- `ANDROID_KEYSTORE_BASE64`: file `.jks` / `.keystore` codificato in Base64
- `ANDROID_KEYSTORE_PASSWORD`: password dello store
- `ANDROID_KEY_ALIAS`: alias della chiave
- `ANDROID_KEY_PASSWORD`: password della chiave

### iOS (App Store / TestFlight)
- `IOS_CERTIFICATE_BASE64`: certificato Apple Distribution `.p12` in Base64
- `IOS_CERTIFICATE_PASSWORD`: password del certificato `.p12`
- `IOS_PROVISION_PROFILE_BASE64`: profilo `.mobileprovision` in Base64
- `IOS_PROVISION_PROFILE_NAME`: nome esatto del Provisioning Profile
- `APPLE_TEAM_ID`: Team ID dell'account Apple Developer
- `IOS_BUNDLE_ID`: opzionale (default `com.ricrug.astroviaggio`)
