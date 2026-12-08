/**
 * Script di build Android (Capacitor + Gradle) per AstroViaggio (com.ricrug.astroviaggio).
 * Funziona su macOS, Linux e Windows.
 *
 * Uso:
 *   node scripts/build-android.mjs debug
 *   node scripts/build-android.mjs release
 *
 * Variabili d'ambiente opzionali per la firma Release (Google Play):
 *   ANDROID_KEYSTORE_PATH
 *   ANDROID_KEYSTORE_PASSWORD
 *   ANDROID_KEY_ALIAS
 *   ANDROID_KEY_PASSWORD
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const mode = (process.argv[2] || 'debug').toLowerCase();

if (mode !== 'debug' && mode !== 'release') {
  console.error(`Modalità non valida: "${mode}". Usa "debug" oppure "release".`);
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'package.json'), 'utf8'));
const appVersion = pkg.version || '1.0.0';
const isWindows = process.platform === 'win32';
const androidDir = path.resolve(rootDir, 'android');
const gradlew = isWindows ? 'gradlew.bat' : './gradlew';

const run = (cmd, cwd = rootDir) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd });
};

const findFiles = (dir, ext) => {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findFiles(full, ext));
    } else if (entry.name.endsWith(ext)) {
      results.push(full);
    }
  }
  return results;
};

console.log(`=== AstroViaggio — Build Android (${mode.toUpperCase()}) ===`);

// 1. Verifica TypeScript, build Web + PWA e sincronizzazione progetto Capacitor Android
run('npm run lint');
run('node scripts/prepare-native.mjs android');

if (!fs.existsSync(androidDir)) {
  console.error('\n[ERRORE] Cartella android/ non trovata dopo prepare-native.');
  process.exit(1);
}

if (!isWindows) {
  const gradlewPath = path.join(androidDir, 'gradlew');
  if (fs.existsSync(gradlewPath)) {
    fs.chmodSync(gradlewPath, 0o755);
  }
}

// 2. Compilazione Gradle
if (mode === 'debug') {
  run(`${gradlew} assembleDebug --no-daemon`, androidDir);
} else {
  const keystorePath = process.env.ANDROID_KEYSTORE_PATH;
  const keystorePassword = process.env.ANDROID_KEYSTORE_PASSWORD;
  const keyAlias = process.env.ANDROID_KEY_ALIAS;
  const keyPassword = process.env.ANDROID_KEY_PASSWORD;

  const hasSigning = Boolean(keystorePath && keystorePassword && keyAlias && keyPassword);
  if (hasSigning) {
    const resolvedKeystore = path.resolve(rootDir, keystorePath);
    if (!fs.existsSync(resolvedKeystore)) {
      console.error(`\n[ERRORE] Keystore non trovato: ${resolvedKeystore}`);
      process.exit(1);
    }
    console.log('\n[INFO] Firma Release Android attiva tramite keystore configurato.');
    run(
      `${gradlew} bundleRelease assembleRelease --no-daemon ` +
        `-Pandroid.injected.signing.store.file="${resolvedKeystore}" ` +
        `-Pandroid.injected.signing.store.password="${keystorePassword}" ` +
        `-Pandroid.injected.signing.key.alias="${keyAlias}" ` +
        `-Pandroid.injected.signing.key.password="${keyPassword}"`,
      androidDir
    );
  } else {
    console.log('\n[INFO] Nessun keystore configurato: genero AAB e APK release non firmati.');
    run(`${gradlew} bundleRelease assembleRelease --no-daemon`, androidDir);
  }
}

// 3. Raccolta artefatti in release/android/
const outDir = path.resolve(rootDir, 'release', 'android');
fs.mkdirSync(outDir, { recursive: true });

const apkDir = path.join(androidDir, 'app', 'build', 'outputs', 'apk', mode);
const aabDir = path.join(androidDir, 'app', 'build', 'outputs', 'bundle', mode);
const outputs = [...findFiles(apkDir, '.apk'), ...findFiles(aabDir, '.aab')];

if (outputs.length === 0) {
  console.error('\n[ERRORE] Nessun artefatto APK/AAB trovato al termine della build.');
  process.exit(1);
}

console.log('\n[OK] Artefatti Android copiati in release/android/:');
for (const file of outputs) {
  const ext = path.extname(file);
  const destName = `AstroViaggio-v${appVersion}-${mode}${ext}`;
  const destPath = path.join(outDir, destName);
  fs.copyFileSync(file, destPath);
  const sizeMb = (fs.statSync(destPath).size / (1024 * 1024)).toFixed(2);
  console.log(`  - release/android/${destName} (${sizeMb} MB)`);
}
