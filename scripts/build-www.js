#!/usr/bin/env node
/* Builds www/ — the exact set of web files bundled INSIDE the iOS app (no remote site is loaded).
   Run automatically by `npm install` (prepare) and `npm run ios:sync`. */
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'www');
const SKIP = new Set(['node_modules', 'www', 'ios', 'android', 'appstore', 'scripts', 'og', 'p', '.git', '.github', 'package.json', 'package-lock.json', 'capacitor.config.json', 'assets', 'resources',
  'README.md', 'SCORING.md', 'stats.html', 'privacy.html', 'support.html', 'sw.js', '.gitignore', '.DS_Store', '.nojekyll']);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
let n = 0, bytes = 0;
(function copy(src, dst) {
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (src === root && SKIP.has(e.name)) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copy(s, d); }
    else { fs.copyFileSync(s, d); n++; bytes += fs.statSync(s).size; }
  }
})(root, out);
// Capacitor's JS runtime: the native iOS shell + plugins (ML Kit scanner) are reached through it; app.js loads it only when running inside the iOS app.
const cap = path.join(root, 'node_modules', '@capacitor', 'core', 'dist', 'capacitor.js');
if (fs.existsSync(cap)) { fs.copyFileSync(cap, path.join(out, 'capacitor.js')); n++; } else console.warn('WARN: run `npm install` first (node_modules/@capacitor/core missing); native plugins will not work.');
console.log(`www/: ${n} files, ${(bytes / 1048576).toFixed(1)} MB`);
