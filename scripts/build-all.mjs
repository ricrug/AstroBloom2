/**
 * Orchestratore locale di build multi-piattaforma per AstroViaggio (Web/PWA + Android + iOS).
 *
 * Uso:
 *   node scripts/build-all.mjs
 *   node scripts/build-all.mjs --mode=release
 *   node scripts/build-all.mjs --mode=debug --targets=web,android
 */
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
const modeArg = args.find((a) => a.startsWith('--mode='))?.split('=')[1] || 'debug';
const targetsArg = args.find((a) => a.startsWith('--targets='))?.split('=')[1] || 'web,android,ios';

const mode = modeArg.toLowerCase() === 'release' ? 'release' : 'debug';
const targets = targetsArg
  .split(',')
  .map((t) => t.trim().toLowerCase())
  .filter(Boolean);

const run = (cmd) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
};

const summary = [];

console.log(`=== AstroViaggio — Build Multi-Piattaforma (${mode.toUpperCase()}) ===`);

if (targets.includes('web')) {
  run(`node scripts/build-web.mjs ${mode === 'release' ? '--package' : ''}`.trim());
  summary.push('Web / PWA: OK (dist/ + release/web/)');
}

if (targets.includes('android')) {
  run(`node scripts/build-android.mjs ${mode}`);
  summary.push(`Android (${mode}): OK (release/android/)`);
}

if (targets.includes('ios')) {
  if (process.platform === 'darwin') {
    const iosMode = mode === 'release' ? 'release' : 'simulator';
    run(`node scripts/build-ios.mjs ${iosMode}`);
    summary.push(`iOS (${iosMode}): OK`);
  } else {
    console.log(
      '\n[SKIP] Build iOS saltata su sistema non-macOS (usa macOS locale oppure GitHub Actions build-ios.yml).'
    );
    summary.push('iOS: Saltata (richiede macOS / GitHub Actions)');
  }
}

console.log('\n=== Riepilogo Build AstroViaggio ===');
for (const line of summary) {
  console.log(`  - ${line}`);
}
