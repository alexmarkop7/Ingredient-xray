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
console.log(`www/: ${n} files, ${(bytes / 1048576).toFixed(1)} MB`);
