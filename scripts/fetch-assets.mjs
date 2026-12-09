/**
 * Sincronizza automaticamente le immagini ufficiali di AstroViaggio in `public/assets/`.
 * Garantisce che sia in locale sia nelle build GitHub Actions / GitHub Pages
 * tutte le immagini (logo scuola, ritratto AstroBloom e foto NASA/ESA) siano sempre presenti
 * prima della compilazione Vite e del precaching PWA.
 */
import fs from 'node:fs';
import path from 'node:path';

const SOURCE_BASE_URL =
  process.env.ASTRO_ASSETS_BASE_URL ||
  'https://raw.githubusercontent.com/ricrug/AstroBloom/main/app/src/main/res/drawable';

const REQUIRED_ASSETS = [
  // Branding
  { dest: 'public/assets/branding/img_school_logo.png', remote: 'img_school_logo.png' },
  { dest: 'public/assets/branding/img_chibi_portrait.png', remote: 'img_chibi_portrait.png' },
  { dest: 'public/assets/branding/img_chibi_character.png', remote: 'img_chibi_character.png' },
  // Foto ufficiali NASA / ESA / Roscosmos
  { dest: 'public/assets/photos/photo_moon_apollo11_bootprint.webp', remote: 'photo_moon_apollo11_bootprint.webp' },
  { dest: 'public/assets/photos/photo_moon_earthrise.webp', remote: 'photo_moon_earthrise.webp' },
  { dest: 'public/assets/photos/photo_moon_apollo11_eagle.webp', remote: 'photo_moon_apollo11_eagle.webp' },
  { dest: 'public/assets/photos/photo_mars_perseverance_jezero.webp', remote: 'photo_mars_perseverance_jezero.webp' },
  { dest: 'public/assets/photos/photo_mars_ingenuity_flight.webp', remote: 'photo_mars_ingenuity_flight.webp' },
  { dest: 'public/assets/photos/photo_mars_curiosity_selfie.webp', remote: 'photo_mars_curiosity_selfie.webp' },
  { dest: 'public/assets/photos/photo_mars_blue_sunset.webp', remote: 'photo_mars_blue_sunset.webp' },
  { dest: 'public/assets/photos/photo_venus_venera13_surface.webp', remote: 'photo_venus_venera13_surface.webp' },
  { dest: 'public/assets/photos/photo_venus_magellan_radar.webp', remote: 'photo_venus_magellan_radar.webp' },
  { dest: 'public/assets/photos/photo_mercury_messenger_caloris.webp', remote: 'photo_mercury_messenger_caloris.webp' },
  { dest: 'public/assets/photos/photo_mercury_discovery_scarp.webp', remote: 'photo_mercury_discovery_scarp.webp' },
  { dest: 'public/assets/photos/photo_jupiter_europa_cracks.webp', remote: 'photo_jupiter_europa_cracks.webp' },
  { dest: 'public/assets/photos/photo_jupiter_great_red_spot.webp', remote: 'photo_jupiter_great_red_spot.webp' },
  { dest: 'public/assets/photos/photo_saturn_huygens_titan.webp', remote: 'photo_saturn_huygens_titan.webp' },
  { dest: 'public/assets/photos/photo_saturn_enceladus_plumes.webp', remote: 'photo_saturn_enceladus_plumes.webp' },
  { dest: 'public/assets/photos/photo_pluto_sputnik_planitia.webp', remote: 'photo_pluto_sputnik_planitia.webp' },
  { dest: 'public/assets/photos/photo_uranus_voyager2_ariel.webp', remote: 'photo_uranus_voyager2_ariel.webp' },
  { dest: 'public/assets/photos/photo_neptune_voyager2_triton.webp', remote: 'photo_neptune_voyager2_triton.webp' },
  { dest: 'public/assets/photos/photo_earth_blue_marble.webp', remote: 'photo_earth_blue_marble.webp' },
];

const rootDir = process.cwd();

async function downloadAsset(url, targetPath) {
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} per ${url}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (buffer.length === 0) {
        throw new Error(`File vuoto ricevuto da ${url}`);
      }
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, buffer);
      return buffer.length;
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
      }
    }
  }
  throw lastError;
}

async function main() {
  const missing = REQUIRED_ASSETS.filter(({ dest }) => {
    const absPath = path.resolve(rootDir, dest);
    try {
      return fs.statSync(absPath).size === 0;
    } catch {
      return true;
    }
  });

  if (missing.length === 0) {
    console.log(`[OK] Tutte le ${REQUIRED_ASSETS.length} immagini in public/assets/ sono presenti.`);
    return;
  }

  console.log(`[INFO] Download di ${missing.length} immagini mancanti da ${SOURCE_BASE_URL}...`);
  await Promise.all(
    missing.map(async ({ dest, remote }) => {
      const absPath = path.resolve(rootDir, dest);
      const bytes = await downloadAsset(`${SOURCE_BASE_URL}/${remote}`, absPath);
      console.log(`  + ${dest} (${(bytes / 1024).toFixed(1)} KB)`);
    }),
  );
  console.log(`[OK] Sincronizzate ${missing.length} immagini in public/assets/.`);
}

main().catch((error) => {
  console.error('[ERRORE] Impossibile sincronizzare le immagini:', error);
  process.exit(1);
});
