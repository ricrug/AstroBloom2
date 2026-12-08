/**
 * Script di rilascio su GitHub per https://github.com/ricrug/AstroBloom2
 * Inizializza Git se necessario, imposta il remote origin, crea il commit e fa push su main
 * (e opzionalmente del tag vX.Y.Z per avviare la release multi-piattaforma + GitHub Pages).
 *
 * Uso:
 *   npm run release:github
 *   npm run release:github -- --tag v1.0.0
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const REMOTE_URL = process.env.GITHUB_REMOTE_URL || 'https://github.com/ricrug/AstroBloom2.git';
const rootDir = process.cwd();
const tagFlagIndex = process.argv.indexOf('--tag');
const tagName = tagFlagIndex >= 0 ? process.argv[tagFlagIndex + 1] : null;

const run = (cmd) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd: rootDir });
};

const runQuiet = (cmd) => {
  try {
    return execSync(cmd, { cwd: rootDir, stdio: 'pipe', encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
};

console.log(`=== AstroViaggio — Rilascio su ${REMOTE_URL} ===`);

if (!fs.existsSync(path.join(rootDir, '.git'))) {
  run('git init -b main');
} else {
  const currentBranch = runQuiet('git rev-parse --abbrev-ref HEAD');
  if (currentBranch !== 'main') {
    run('git branch -M main');
  }
}

const existingOrigin = runQuiet('git remote get-url origin');
if (!existingOrigin) {
  run(`git remote add origin ${REMOTE_URL}`);
} else if (existingOrigin !== REMOTE_URL) {
  run(`git remote set-url origin ${REMOTE_URL}`);
}

run('git add -A');

const status = runQuiet('git status --porcelain');
if (status) {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const message = `Release AstroViaggio v${pkg.version || '1.0.0'} (WebApp fullscreen + PWA + Android/iOS)`;
  run(`git commit -m "${message}"`);
} else {
  console.log('\n[INFO] Nessuna modifica non committata.');
}

run('git push -u origin main');

if (tagName) {
  const existingTag = runQuiet(`git tag -l ${tagName}`);
  if (!existingTag) {
    run(`git tag -a ${tagName} -m "Release ${tagName}"`);
  }
  run(`git push origin ${tagName}`);
}

console.log('\n[OK] Push completato!');
console.log('  - Repository: https://github.com/ricrug/AstroBloom2');
console.log('  - WebApp (dopo deploy GitHub Actions): https://ricrug.github.io/AstroBloom2/');
console.log('  - Ricorda di abilitare Settings -> Pages -> Source: GitHub Actions su GitHub.');
