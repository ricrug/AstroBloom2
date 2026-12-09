/**
 * Gestione centralizzata della versione SemVer per AstroViaggio (Web + Android + iOS).
 *
 * Uso:
 *   node scripts/bump-version.mjs patch          # 1.0.0 -> 1.0.1
 *   node scripts/bump-version.mjs minor          # 1.0.0 -> 1.1.0
 *   node scripts/bump-version.mjs major          # 1.0.0 -> 2.0.0
 *   node scripts/bump-version.mjs set 1.2.3      # imposta versione esplicita
 *   node scripts/bump-version.mjs sync           # sincronizza package.json verso Android/iOS
 */
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const pkgPath = path.join(rootDir, 'package.json');

function parseSemver(version) {
  const match = String(version || '').trim().match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) {
    throw new Error(`Versione SemVer non valida: "${version}" (atteso X.Y.Z)`);
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

export function computeBuildCode(version) {
  const { major, minor, patch } = parseSemver(version);
  return major * 10000 + minor * 100 + patch;
}

export function syncNativeVersions(version) {
  const buildCode = computeBuildCode(version);
  const updated = [];

  // 1. Android: android/app/build.gradle
  const gradlePath = path.join(rootDir, 'android', 'app', 'build.gradle');
  if (fs.existsSync(gradlePath)) {
    let gradle = fs.readFileSync(gradlePath, 'utf8');
    const nextGradle = gradle
      .replace(/versionCode\s+\d+/, `versionCode ${buildCode}`)
      .replace(/versionName\s+"[^"]+"/, `versionName "${version}"`);
    if (nextGradle !== gradle) {
      fs.writeFileSync(gradlePath, nextGradle, 'utf8');
      updated.push(`android/app/build.gradle (${version} / code ${buildCode})`);
    }
  }

  // 2. iOS: ios/App/App.xcodeproj/project.pbxproj
  const pbxprojPath = path.join(rootDir, 'ios', 'App', 'App.xcodeproj', 'project.pbxproj');
  if (fs.existsSync(pbxprojPath)) {
    let pbx = fs.readFileSync(pbxprojPath, 'utf8');
    const nextPbx = pbx
      .replace(/MARKETING_VERSION\s*=\s*[^;]+;/g, `MARKETING_VERSION = ${version};`)
      .replace(/CURRENT_PROJECT_VERSION\s*=\s*[^;]+;/g, `CURRENT_PROJECT_VERSION = ${buildCode};`);
    if (nextPbx !== pbx) {
      fs.writeFileSync(pbxprojPath, nextPbx, 'utf8');
      updated.push(`ios/App/App.xcodeproj/project.pbxproj (${version} / build ${buildCode})`);
    }
  }

  // 3. iOS Info.plist fallback (se non usa $(MARKETING_VERSION))
  const plistPath = path.join(rootDir, 'ios', 'App', 'App', 'Info.plist');
  if (fs.existsSync(plistPath)) {
    let plist = fs.readFileSync(plistPath, 'utf8');
    const nextPlist = plist
      .replace(
        /(<key>CFBundleShortVersionString<\/key>\s*<string>)([^<$][^<]*)(<\/string>)/,
        `$1${version}$3`
      )
      .replace(
        /(<key>CFBundleVersion<\/key>\s*<string>)([^<$][^<]*)(<\/string>)/,
        `$1${buildCode}$3`
      );
    if (nextPlist !== plist) {
      fs.writeFileSync(plistPath, nextPlist, 'utf8');
      updated.push(`ios/App/App/Info.plist (${version} / build ${buildCode})`);
    }
  }

  return { version, buildCode, updated };
}

function main() {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const currentVersion = pkg.version || '1.0.0';
  const mode = (process.argv[2] || 'patch').toLowerCase();

  let nextVersion = currentVersion;
  if (mode === 'patch' || mode === 'minor' || mode === 'major') {
    const { major, minor, patch } = parseSemver(currentVersion);
    if (mode === 'major') nextVersion = `${major + 1}.0.0`;
    else if (mode === 'minor') nextVersion = `${major}.${minor + 1}.0`;
    else nextVersion = `${major}.${minor}.${patch + 1}`;
  } else if (mode === 'set') {
    const target = process.argv[3];
    parseSemver(target);
    nextVersion = target.trim();
  } else if (mode === 'sync') {
    parseSemver(currentVersion);
    nextVersion = currentVersion;
  } else if (mode === 'current') {
    parseSemver(currentVersion);
    process.stdout.write(`${currentVersion}\n`);
    return;
  } else {
    console.error('Uso: node scripts/bump-version.mjs [patch|minor|major|set X.Y.Z|sync|current]');
    process.exit(1);
  }

  if (nextVersion !== currentVersion) {
    pkg.version = nextVersion;
    fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

    // Aggiorna anche package-lock.json se presente
    const lockPath = path.join(rootDir, 'package-lock.json');
    if (fs.existsSync(lockPath)) {
      try {
        const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
        lock.version = nextVersion;
        if (lock.packages && lock.packages['']) {
          lock.packages[''].version = nextVersion;
        }
        fs.writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`, 'utf8');
      } catch {
        // Ignora se package-lock.json non è un JSON standard
      }
    }
  }

  const { buildCode, updated } = syncNativeVersions(nextVersion);

  console.log(`Versione: ${currentVersion} -> ${nextVersion} (buildCode: ${buildCode})`);
  if (updated.length > 0) {
    console.log(`Sincronizzati: ${updated.join(', ')}`);
  }

  // Output compatibile con GitHub Actions ($GITHUB_OUTPUT)
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `version=${nextVersion}\ntag=v${nextVersion}\nbuild_code=${buildCode}\n`,
      'utf8'
    );
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isDirectRun) {
  main();
}
