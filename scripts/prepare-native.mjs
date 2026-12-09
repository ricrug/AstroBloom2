/**
 * Script cross-platform per inizializzare e sincronizzare i progetti nativi Android e iOS con Capacitor.
 * Uso: node scripts/prepare-native.mjs [android|ios|all]
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { syncNativeVersions } from './bump-version.mjs';

const target = (process.argv[2] || 'all').toLowerCase();
const validTargets = new Set(['android', 'ios', 'all']);

if (!validTargets.has(target)) {
  console.error(`Target non valido: "${target}". Usa android, ios oppure all.`);
  process.exit(1);
}

const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor < 24) {
  console.error(
    `\n[ERRORE] Capacitor 9 CLI richiede Node.js >= 24 (rilevato v${process.versions.node}).\n` +
      'Aggiorna Node.js a v24 LTS localmente oppure usa i workflow GitHub Actions (.github/workflows/build-android.yml e build-ios.yml).'
  );
  process.exit(1);
}

const run = (cmd) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
};

run('npm run build');

const platforms = target === 'all' ? ['android', 'ios'] : [target];

for (const platform of platforms) {
  const dir = path.resolve(process.cwd(), platform);
  if (!fs.existsSync(dir)) {
    run(`npx cap add ${platform}`);
  } else {
    run(`npx cap sync ${platform}`);
  }
}

const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
const { version, buildCode, updated } = syncNativeVersions(pkg.version || '1.0.0');
console.log(`\nVersione nativa sincronizzata: v${version} (buildCode ${buildCode})`);
if (updated.length > 0) {
  console.log(`File aggiornati: ${updated.join(', ')}`);
}
console.log(`Progetti nativi pronti per: ${platforms.join(', ')}`);
