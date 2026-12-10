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

---

## Crediti, Fonti Fotografiche e Licenze

Tutte le **52 fotografie spaziali** utilizzate nella modalità Esplorazione (e consultabili direttamente in-app dalla sezione **Info** in alto a destra) provengono esclusivamente da archivi ufficiali di libero utilizzo e sono state verificate per garantire piena compatibilità con l'uso educativo, divulgativo e pubblico:

- **Pubblico Dominio (NASA / U.S. Government / NARA / USGS)**: le opere prodotte da agenzie federali statunitensi sono prive di restrizioni di copyright (17 U.S.C. § 105) e liberamente riutilizzabili con citazione della fonte secondo le [NASA Media Usage Guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/).
- **NASA / JPL Image Use Policy & Missioni Congiunte (ESA / ASI / JHUAPL / SwRI / MSSS / ASU)**: immagini ufficiali pubblicate sulla [NASA Image and Video Library](https://images.nasa.gov/) e sul [NASA/JPL Photojournal](https://photojournal.jpl.nasa.gov/), utilizzabili liberamente per scopi educativi e informativi con attribuzione dei crediti (senza implicare approvazione ufficiale da parte di NASA, JPL o ESA).
- **Grafiche originali del progetto**: i modelli 3D procedurali dei corpi celesti, i manufatti 3D di superficie, gli avatar Chibi, i laboratori e l'interfaccia sono creazioni originali di **AstroViaggio / AstroBloom** per la **Scuola Primaria Re David (Bari)**.

### Indice completo delle fotografie ufficiali (52 immagini)

| Corpo Celeste | Titolo / Soggetto | Missione | ID Catalogo | Crediti | Licenza | Fonte |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Sole** | Sonda Parker Solar Probe davanti alla corona solare | Parker Solar Probe | NASA/JHUAPL | NASA / JHUAPL (Steve Gribben) | Pubblico Dominio (NASA / JHUAPL) | [Wikimedia/NASA](https://commons.wikimedia.org/wiki/File:Parker_Solar_Probe.jpg) |
| **Sole** | Sonda ESA/NASA Solar Orbiter con scudo termico | Solar Orbiter | KSC-20200127 | NASA / ESA / United Launch Alliance | Pubblico Dominio (NASA / U.S. Gov.) | [Wikimedia/NASA](https://commons.wikimedia.org/wiki/File:Solar_Orbiter_spacecraft_is_prepared_for_encapsulation_in_the_United_Launch_Alliance_Atlas_V_payload_fairing.jpg) |
| **Sole** | Archi magnetici coronali del Sole (UV estremo) | Solar Dynamics Observatory | `PIA22508` | NASA / SDO / Helioviewer | Pubblico Dominio (NASA / SDO) | [NASA](https://images.nasa.gov/details/PIA22508) |
| **Mercurio** | Sonda NASA MESSENGER in orbita attorno a Mercurio | MESSENGER | `PIA18145` | NASA / JHUAPL / CIW | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA18145) |
| **Mercurio** | Bacino da impatto Caloris | MESSENGER | `PIA10383` | NASA / JHUAPL / CIW / Brown Univ. | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA10383) |
| **Mercurio** | Scarpata tettonica Discovery Rupes | Mariner 10 | `PIA02417` | NASA / JPL / Northwestern Univ. | Pubblico Dominio (NASA / JPL) | [NASA](https://images.nasa.gov/details/PIA02417) |
| **Mercurio** | Ghiaccio d'acqua nei crateri polari in ombra eterna | MESSENGER | `GSFC_20171208_Archive_e001634` | NASA / JHUAPL / CIW / Arecibo | Pubblico Dominio (NASA / GSFC) | [NASA](https://images.nasa.gov/details/GSFC_20171208_Archive_e001634) |
| **Venere** | Paesaggio basaltico di Venere: Maat Mons (3D radar) | Magellan | `PIA00254` | NASA / JPL | Pubblico Dominio (NASA / JPL) | [NASA](https://images.nasa.gov/details/PIA00254) |
| **Venere** | Sonda Pioneer Venus Multiprobe (4 capsule) | Pioneer Venus 2 | NASA ARC | NASA Ames Research Center | Pubblico Dominio (NASA / U.S. Gov.) | [Wikimedia/NASA](https://commons.wikimedia.org/wiki/File:Pioneer_Venus_Multiprobe_spacecraft.jpg) |
| **Venere** | Bande nuvolose UV di Venere | Mariner 10 | `PIA23791` | NASA / JPL-Caltech | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA23791) |
| **Venere** | Cupole vulcaniche 'a frittella' e canali di lava (Atla Regio) | Magellan | `PIA00201` | NASA / JPL | Pubblico Dominio (NASA / JPL) | [NASA](https://images.nasa.gov/details/PIA00201) |
| **Terra** | Decollo notturno del razzo lunare Artemis I | Artemis I (SLS) | `NHQ202211160009` | NASA / Joel Kowsky | Pubblico Dominio (NASA / U.S. Gov.) | [NASA](https://images.nasa.gov/details/NHQ202211160009) |
| **Terra** | Stazione Spaziale Internazionale (ISS) in orbita | STS-132 / ISS | `S132E012208` | NASA / STS-132 Crew | Pubblico Dominio (NASA / U.S. Gov.) | [NASA](https://images.nasa.gov/details/s132e012208) |
| **Terra** | Antenna parabolica da 70 m Deep Space Network (Goldstone) | Deep Space Network | `PIA26716` | NASA / JPL-Caltech | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA26716) |
| **Terra** | The Blue Marble | Apollo 17 | `AS17-148-22727` | NASA / Apollo 17 Crew | Pubblico Dominio (NASA / U.S. Gov.) | [NASA](https://images.nasa.gov/details/AS17-148-22727) |
| **Luna** | Modulo lunare Eagle alla Tranquility Base | Apollo 11 | `AS11-40-5927` | NASA / Neil Armstrong | Pubblico Dominio (NASA / U.S. Gov.) | [NASA](https://images.nasa.gov/details/as11-40-5927) |
| **Luna** | Lunar Roving Vehicle (Jeep Lunare) | Apollo 15 | `AS15-88-11901` | NASA / Apollo 15 Crew | Pubblico Dominio (NASA / U.S. Gov.) | [NASA](https://images.nasa.gov/details/as15-88-11901) |
| **Luna** | Specchio Retroriflettore Laser (LRRR) | Apollo 11 | `AS11-40-5952` | NASA / NARA / Apollo 11 Crew | Pubblico Dominio (NASA / NARA) | [Wikimedia/NARA](https://commons.wikimedia.org/wiki/File:AS11-40-5952_-_Apollo_11_-_Apollo_11_Mission_image_-_The_Laser_Ranging_Retroreflector_(LRRR)_-_NARA_-_16685293.jpg) |
| **Luna** | Siti di atterraggio Chang'e-3 e Chang'e-4/Yutu-2 da LRO | LRO | `LROC M1303619844` | NASA / GSFC / Arizona State Univ. | Pubblico Dominio (NASA / LROC) | [NASA](https://images.nasa.gov/details/02_m1147290066lr_m130C5A1B) |
| **Luna** | Alan Shepard durante l'EVA su Fra Mauro | Apollo 14 | `AS14-66-9232` | NASA / Edgar Mitchell | Pubblico Dominio (NASA / U.S. Gov.) | [NASA](https://images.nasa.gov/details/as14_66_09232) |
| **Luna** | Picco centrale e masso sommitale del Cratere Tycho | LRO | `GSFC_20171208_Archive_e001828` | NASA / GSFC / Arizona State Univ. | Pubblico Dominio (NASA / LROC) | [NASA](https://images.nasa.gov/details/GSFC_20171208_Archive_e001828) |
| **Luna** | Earthrise: la Terra sorge dall'orizzonte lunare | Apollo 8 | `AS08-14-2383` | NASA / William Anders | Pubblico Dominio (NASA / U.S. Gov.) | [NASA](https://images.nasa.gov/details/as08-14-2383) |
| **Luna** | Impronta sulla regolite lunare | Apollo 11 | `AS11-40-5878` | NASA / Buzz Aldrin | Pubblico Dominio (NASA / U.S. Gov.) | [NASA](https://images.nasa.gov/details/AS11-40-5878) |
| **Marte** | Autoritratto di Perseverance al deposito Three Forks | Mars 2020 Perseverance | `PIA25681` | NASA / JPL-Caltech / MSSS | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA25681) |
| **Marte** | Elicottero Ingenuity in volo su Jezero (5° volo) | Mars 2020 / Ingenuity | `PIA24647` | NASA / JPL-Caltech / ASU / MSSS | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA24647) |
| **Marte** | Autoritratto di Curiosity ai piedi del Monte Sharp | MSL Curiosity | `PIA22486` | NASA / JPL-Caltech / MSSS | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA22486) |
| **Marte** | Tre generazioni di rover (Sojourner, Spirit/Opportunity, Curiosity) | Pathfinder / MER / MSL | `PIA11431` | NASA / JPL-Caltech | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA11431) |
| **Marte** | Primo autoritratto del lander sismico InSight | InSight | `PIA22876` | NASA / JPL-Caltech | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA22876) |
| **Marte** | Falesia del delta lacustre fossile nel Cratere Jezero | Mars 2020 Perseverance | `PIA24485` | NASA / JPL-Caltech / ASU / MSSS | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA24485) |
| **Marte** | Tramonto Blu nel Cratere Gale | MSL Curiosity | `PIA19400` | NASA / JPL-Caltech / MSSS / Texas A&M | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA19400) |
| **Giove / Europa** | Sonda Galileo e capsula atmosferica nella High Bay 1 | Galileo | `PIA23616` | NASA / JPL-Caltech | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA23616) |
| **Giove / Europa** | Sonda NASA Europa Clipper in volo sopra Europa | Europa Clipper | `PIA26433` | NASA / JPL-Caltech | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA26433) |
| **Giove / Europa** | Primo piano della crosta ghiacciata di Europa | Juno | `PIA25330` | NASA / JPL-Caltech / SwRI / MSSS (B. Jónsson) | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA25330) |
| **Giove / Europa** | Grande Macchia Rossa ripresa da Juno | Juno | `PIA21775` | NASA / JPL-Caltech / SwRI / MSSS / G. Eichstädt / S. Doran | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA21775) |
| **Saturno / Titano** | Ciottoli di ghiaccio sulla superficie di Titano | Cassini-Huygens | `PIA07232` | ESA / NASA / JPL / Univ. of Arizona | NASA / JPL & ESA Open Access | [NASA](https://images.nasa.gov/details/PIA07232) |
| **Saturno / Titano** | Drone octocottero Dragonfly in volo su Titano | Dragonfly | NASA/JHUAPL | NASA / JHUAPL | Pubblico Dominio (NASA / JHUAPL) | [Wikimedia/NASA](https://commons.wikimedia.org/wiki/File:Df-aerial.jpg) |
| **Saturno / Titano** | Saturno in controluce ('The Day the Earth Smiled') | Cassini | `PIA17172` | NASA / JPL-Caltech / SSI | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA17172) |
| **Saturno / Titano** | Kraken Mare: il mare di metano liquido di Titano | Cassini | `PIA14584` | NASA / JPL-Caltech / ASI / Univ. of Arizona | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA14584) |
| **Saturno / Titano** | Geyser ghiacciati di Encelado | Cassini | `PIA07758` | NASA / JPL / Space Science Institute | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA07758) |
| **Urano / Ariel** | Sonda NASA Voyager 2 verso i giganti ghiacciati | Voyager 2 | `PIA26353` | NASA / JPL-Caltech | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA26353) |
| **Urano / Ariel** | Canyon e valli tettoniche di Ariel (Kachina Chasma) | Voyager 2 | `PIA01356` | NASA / JPL | Pubblico Dominio (NASA / JPL) | [NASA](https://images.nasa.gov/details/PIA01356) |
| **Urano / Ariel** | Disco turchese di Urano visto da Voyager 2 | Voyager 2 | `PIA18182` | NASA / JPL-Caltech | Pubblico Dominio (NASA / JPL) | [NASA](https://images.nasa.gov/details/PIA18182) |
| **Urano / Ariel** | Mosaico globale di Ariel con crateri brillanti | Voyager 2 | `PIA00037` | NASA / JPL | Pubblico Dominio (NASA / JPL) | [NASA](https://images.nasa.gov/details/PIA00037) |
| **Nettuno / Tritone** | Il Golden Record installato sulle sonde Voyager | Voyager 2 | `PIA21741` | NASA / JPL | Pubblico Dominio (NASA / JPL) | [NASA](https://images.nasa.gov/details/PIA21741) |
| **Nettuno / Tritone** | Scie scure dei geyser di azoto al polo sud di Tritone | Voyager 2 | `PIA00059` | NASA / JPL | Pubblico Dominio (NASA / JPL) | [NASA](https://images.nasa.gov/details/PIA00059) |
| **Nettuno / Tritone** | Terreno 'a buccia di melone' (Cantaloupe Terrain) | Voyager 2 | `PIA12186` | NASA / JPL / USGS | Pubblico Dominio (NASA / JPL / USGS) | [NASA](https://images.nasa.gov/details/PIA12186) |
| **Nettuno / Tritone** | Nettuno e la Grande Macchia Scura | Voyager 2 | `PIA01492` | NASA / JPL | Pubblico Dominio (NASA / JPL) | [NASA](https://images.nasa.gov/details/PIA01492) |
| **Nettuno / Tritone** | Mosaico globale a colori della luna Tritone | Voyager 2 | `PIA00317` | NASA / JPL / USGS | Pubblico Dominio (NASA / JPL / USGS) | [NASA](https://images.nasa.gov/details/PIA00317) |
| **Plutone** | Sonda NASA New Horizons prima del lancio | New Horizons | `KSC-05pd2637` | NASA / KSC / JHUAPL | Pubblico Dominio (NASA / U.S. Gov.) | [Wikimedia/NASA](https://commons.wikimedia.org/wiki/File:New_Horizons_1.jpg) |
| **Plutone** | Sputnik Planitia: il grande cuore ghiacciato | New Horizons | `PIA19952` | NASA / JHUAPL / SwRI | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA19952) |
| **Plutone** | Montagne di ghiaccio d'acqua e foschia azzurra | New Horizons | `PIA19947` | NASA / JHUAPL / SwRI | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA19947) |
| **Plutone** | Caronte in colori esaltati | New Horizons | `PIA19968` | NASA / JHUAPL / SwRI | NASA / JPL Image Use Policy | [NASA](https://images.nasa.gov/details/PIA19968) |

### Tecnologie e Librerie Open Source

- **React**, **TypeScript**, **Vite**, **Tailwind CSS** (Licenza MIT)
- **Lucide Icons** (Licenza ISC)
- **Capacitor** & **vite-plugin-pwa** (Licenza MIT)

