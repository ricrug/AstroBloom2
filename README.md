# AstroViaggio — AstroBloom2

**AstroViaggio** è una web app educativa e multi-piattaforma per esplorare il Sistema Solare in 3D, guidare una navicella spaziale, simulare atterraggi planetari, scendere sulla superficie dei pianeti e sperimentare laboratori scientifici interattivi.

Progetto realizzato per la **Scuola Primaria Re David (Bari)** · *Credits: AstroBloom*.

---

## Prova subito la WebApp online

- **WebApp live (GitHub Pages)**: [**https://ricrug.github.io/AstroBloom2/**](https://ricrug.github.io/AstroBloom2/)
- **Repository GitHub**: [https://github.com/ricrug/AstroBloom2](https://github.com/ricrug/AstroBloom2)

> L'app supporta la **modalità schermo intero (Fullscreen)** all'avvio (toccando la schermata iniziale o alla prima interazione, con pulsante dedicato nella barra in alto) ed è installabile come **PWA** su computer, smartphone Android e iPhone/iPad per funzionare anche offline.

---

## Funzionalità principali

- **Enciclopedia del Sistema Solare (11 corpi celesti)**: schede interattive dal Sole a Plutone con modelli 3D rotabili, gravità, atmosfera, satelliti, peso calcolato su ogni pianeta e curiosità scientifiche.
- **Esplorazione Spaziale 3D e Cabina di Pilotaggio**: volo libero fra i pianeti con orientamento dinamico della navicella, evidenziazione automatica del pianeta in avvicinamento e vista in prima persona dal cockpit.
- **Simulatore di Atterraggio (Lander)**: discesa controllata con fisica gravitazionale realistica specifica per ogni corpo celeste.
- **Esplorazione sulla Superficie (EVA)**: camminata e salti con inerzia e gravità reale del pianeta, pannello laterale dei siti e campioni, manufatti umani storici (rover, droni, lander, sonde e bandiere) modellati sul terreno, foto ufficiali **NASA / ESA** e rientro nel lander avvicinandosi alla scaletta.
- **7 Laboratori Scientifici Interattivi**: esperimenti guidati su peso nello spazio, età planetaria, orbite, temperature, distanze e caratteristiche del Sistema Solare.
- **Curiosità, Quiz Galattico & Asteroid Dodge**: domande a scelta multipla, vero/falso, sblocco di badge da esploratore e minigioco arcade di schivata asteroidi.
- **Personalizzazione Astronauta Chibi**: scegli nome, carnagione, capelli, occhi, tuta spaziale e dettagli del tuo esploratore.

---

## Architettura e Stack Tecnologico

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4
- **PWA & Offline**: `vite-plugin-pwa` (Service Worker con caching completo degli asset e manifest `fullscreen`)
- **Mobile Nativo**: Capacitor 9 (`@capacitor/android`, `@capacitor/ios`, `App`, `Haptics`, `StatusBar`, `Network`)

Una singola codebase genera contemporaneamente la **WebApp/PWA**, l'app **Android** (`.apk` / `.aab`) e l'app **iOS** (`.app` / `.ipa`).

---

## Avvio in locale e Build

Requisiti: **Node.js 24+** (consigliato per Capacitor 9) e **npm**.

```bash
# 1. Installa le dipendenze
npm install

# 2. Avvia in sviluppo (http://localhost:3000)
npm run dev

# 3. Build Web & PWA (root '/')
npm run build:web

# 4. Build WebApp pronta per GitHub Pages ('/AstroBloom2/')
npm run build:pages

# 5. Build multi-piattaforma (Web + Android + iOS)
npm run build:all
```

Per pubblicare sul repository GitHub `ricrug/AstroBloom2` incrementando automaticamente la versione:

```bash
# Push su main senza incrementare versione
npm run release:github

# Incrementa versione SemVer (patch / minor / major), committa, tagga vX.Y.Z e pubblica la Release
npm run release:github -- --bump patch
npm run release:github -- --bump minor
npm run release:github -- --bump major

# Oppure incrementa solo la versione in locale (sincronizzando Android/iOS)
npm run version:patch
```

---

## Pubblicazione automatica e Release su GitHub

Il repository include le pipeline GitHub Actions pronte all'uso:

| Workflow | Trigger | Risultato |
| :--- | :--- | :--- |
| **Deploy WebApp (GitHub Pages)** | Push su `main` o tag `v*.*.*` | Pubblica la WebApp su [https://ricrug.github.io/AstroBloom2/](https://ricrug.github.io/AstroBloom2/) |
| **CI Web & PWA** | Push / Pull Request | Verifica TypeScript, bundle Vite e Service Worker |
| **Build Android** | Push / PR / Tag | Genera APK installabile e AAB/APK Release con `versionName`/`versionCode` sincronizzati |
| **Build iOS** | Push / PR / Tag | Genera build Simulator (`.zip`), `.ipa` firmata o `.xcarchive.zip` con versione sincronizzata |
| **Release Multi-Piattaforma** | Avvio manuale (`Actions → Run workflow`) o tag `v*.*.*` | Incrementa automaticamente la versione (`patch`/`minor`/`major`), crea il tag e pubblica la GitHub Release allegando e linkando tutti gli artefatti (Web/PWA `.zip`, Android `.apk`/`.aab`, iOS `.ipa`/`.zip`) |

> **Prima attivazione di GitHub Pages**: su GitHub aprire **Settings → Pages → Build and deployment → Source** e selezionare **GitHub Actions**.

Per i dettagli completi su Android Studio, Xcode e firma dei pacchetti mobili, consulta [`docs/MULTIPLATFORM_SETUP.md`](docs/MULTIPLATFORM_SETUP.md).
