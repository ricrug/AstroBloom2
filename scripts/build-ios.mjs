/**
 * Script di build iOS (Capacitor + Xcode) per AstroViaggio (com.ricrug.astroviaggio).
 * Richiede macOS con Xcode installato (su Windows/Linux usare il workflow GitHub Actions build-ios.yml).
 *
 * Uso:
 *   node scripts/build-ios.mjs simulator
 *   node scripts/build-ios.mjs release
 *
 * Variabili d'ambiente opzionali per l'esportazione IPA firmata (App Store / TestFlight):
 *   APPLE_TEAM_ID
 *   IOS_PROVISION_PROFILE_NAME
 *   IOS_BUNDLE_ID (default: com.ricrug.astroviaggio)
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const mode = (process.argv[2] || 'simulator').toLowerCase();

if (mode !== 'simulator' && mode !== 'release') {
  console.error(`Modalità non valida: "${mode}". Usa "simulator" oppure "release".`);
  process.exit(1);
}

if (process.platform !== 'darwin') {
  console.error(
    '\n[INFO] La build iOS locale richiede macOS con Xcode.\n' +
      'Su Linux/Windows puoi preparare il progetto con "npm run ios:prepare"\n' +
      'oppure avviare il workflow cloud ".github/workflows/build-ios.yml" su GitHub Actions.'
  );
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'package.json'), 'utf8'));
const appVersion = pkg.version || '1.0.0';
const iosDir = path.resolve(rootDir, 'ios');
const iosScheme = process.env.IOS_SCHEME || 'App';
const bundleId = process.env.IOS_BUNDLE_ID || 'com.ricrug.astroviaggio';

const run = (cmd, cwd = rootDir) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd });
};

console.log(`=== AstroViaggio — Build iOS (${mode.toUpperCase()}) ===`);

// 1. Verifica TypeScript, build Web + PWA e sincronizzazione progetto Capacitor iOS
run('npm run lint');
run('node scripts/prepare-native.mjs ios');

const workspacePath = path.join(iosDir, 'App', 'App.xcworkspace');
const projectPath = path.join(iosDir, 'App', 'App.xcodeproj');
const containerFlag = fs.existsSync(workspacePath) ? '-workspace' : '-project';
const containerPath = fs.existsSync(workspacePath) ? workspacePath : projectPath;

if (!fs.existsSync(containerPath)) {
  console.error('\n[ERRORE] Progetto Xcode non trovato in ios/App/.');
  process.exit(1);
}

const outDir = path.resolve(rootDir, 'release', 'ios');
fs.mkdirSync(outDir, { recursive: true });

if (mode === 'simulator') {
  const derivedPath = path.join(iosDir, 'build', 'derived');
  run(
    `xcodebuild ${containerFlag} "${containerPath}" ` +
      `-scheme "${iosScheme}" ` +
      `-configuration Debug ` +
      `-sdk iphonesimulator ` +
      `-destination "generic/platform=iOS Simulator" ` +
      `-derivedDataPath "${derivedPath}" ` +
      `CODE_SIGNING_ALLOWED=NO build`
  );
  console.log(
    `\n[OK] Build iOS Simulator completata: ios/build/derived/Build/Products/Debug-iphonesimulator/`
  );
} else {
  const archivePath = path.join(iosDir, 'build', `AstroViaggio-v${appVersion}.xcarchive`);
  const teamId = process.env.APPLE_TEAM_ID;
  const profileName = process.env.IOS_PROVISION_PROFILE_NAME;

  if (teamId && profileName) {
    console.log('\n[INFO] Firma Release iOS attiva: archiviazione ed esportazione IPA.');
    run(
      `xcodebuild ${containerFlag} "${containerPath}" ` +
        `-scheme "${iosScheme}" ` +
        `-configuration Release ` +
        `-sdk iphoneos ` +
        `-destination "generic/platform=iOS" ` +
        `-archivePath "${archivePath}" ` +
        `DEVELOPMENT_TEAM="${teamId}" ` +
        `CODE_SIGN_STYLE=Manual archive`
    );

    const templatePath = path.resolve(rootDir, 'ios-export-options.plist.template');
    const plistContent = fs
      .readFileSync(templatePath, 'utf8')
      .replaceAll('__APPLE_TEAM_ID__', teamId)
      .replaceAll('__IOS_BUNDLE_ID__', bundleId)
      .replaceAll('__IOS_PROFILE_NAME__', profileName);

    const exportPlistPath = path.join(iosDir, 'build', 'ExportOptions.plist');
    fs.writeFileSync(exportPlistPath, plistContent, 'utf8');

    run(
      `xcodebuild -exportArchive ` +
        `-archivePath "${archivePath}" ` +
        `-exportPath "${outDir}" ` +
        `-exportOptionsPlist "${exportPlistPath}"`
    );
    fs.rmSync(exportPlistPath, { force: true });
    console.log(`\n[OK] IPA firmata esportata in release/ios/`);
  } else {
    console.log('\n[INFO] Credenziali Apple non configurate: genero .xcarchive non firmato.');
    run(
      `xcodebuild ${containerFlag} "${containerPath}" ` +
        `-scheme "${iosScheme}" ` +
        `-configuration Release ` +
        `-sdk iphoneos ` +
        `-destination "generic/platform=iOS" ` +
        `-archivePath "${archivePath}" ` +
        `CODE_SIGNING_ALLOWED=NO archive`
    );
    console.log(`\n[OK] Archiviazione iOS completata: ${path.relative(rootDir, archivePath)}`);
  }
}
