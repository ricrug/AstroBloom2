/**
 * Script di build Web & PWA per AstroViaggio.
 * Verifica TypeScript, compila il bundle Vite + Service Worker e controlla gli output PWA.
 *
 * Uso:
 *   node scripts/build-web.mjs
 *   node scripts/build-web.mjs --package   (crea anche l'archivio in release/web/)
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.resolve(rootDir, 'dist');
const shouldPackage = process.argv.includes('--package');
const isPages = process.argv.includes('--pages');
const basePath = process.env.VITE_BASE_PATH || (isPages ? '/AstroBloom2/' : '/');
const pkg = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'package.json'), 'utf8'));
const appVersion = pkg.version || '1.0.0';

const run = (cmd, extraEnv = {}) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, {
    stdio: 'inherit',
    cwd: rootDir,
    env: { ...process.env, ...extraEnv },
  });
};

console.log(`=== AstroViaggio — Build Web & PWA (base: ${basePath}) ===`);

run('npm run lint');
run('npm run build', { VITE_BASE_PATH: basePath });

if (isPages || basePath !== '/') {
  fs.copyFileSync(path.join(distDir, 'index.html'), path.join(distDir, '404.html'));
  fs.writeFileSync(path.join(distDir, '.nojekyll'), '');
}

const requiredFiles = ['index.html', 'manifest.webmanifest', 'sw.js'];
if (isPages || basePath !== '/') {
  requiredFiles.push('404.html');
}
const missing = requiredFiles.filter((file) => !fs.existsSync(path.join(distDir, file)));

if (missing.length > 0) {
  console.error(`\n[ERRORE] File PWA mancanti in dist/: ${missing.join(', ')}`);
  process.exit(1);
}

console.log('\n[OK] Bundle Web & PWA verificato:');
for (const file of requiredFiles) {
  const sizeKb = (fs.statSync(path.join(distDir, file)).size / 1024).toFixed(1);
  console.log(`  - dist/${file} (${sizeKb} KB)`);
}

if (shouldPackage) {
  const outDir = path.resolve(rootDir, 'release', 'web');
  fs.mkdirSync(outDir, { recursive: true });
  const archiveName = `AstroViaggio-web-v${appVersion}.tar.gz`;
  const archivePath = path.join(outDir, archiveName);
  run(`tar -czf "${archivePath}" -C "${distDir}" .`);
  const archiveMb = (fs.statSync(archivePath).size / (1024 * 1024)).toFixed(2);
  console.log(`\n[OK] Archivio Web pronto: release/web/${archiveName} (${archiveMb} MB)`);
}
