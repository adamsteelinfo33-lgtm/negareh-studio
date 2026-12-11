// Builds the website into dist/ from src/index.html (the same file the Claude version uses).
// Usage: node scripts/build-web.mjs [buildId]
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(root, 'app.config.json'), 'utf8'));
const src = readFileSync(join(root, 'src/index.html'), 'utf8');
const standalone = readFileSync(join(root, 'web/standalone.js'), 'utf8');

const hash = createHash('sha256').update(src).update(standalone).update(readFileSync(join(root, 'web/sw.js'))).digest('hex').slice(0, 12);
const build = process.argv[2] || hash;

if (!src.includes('<head>')) throw new Error('src/index.html has no <head> tag');

const head = `
<meta name="theme-color" content="#ff4a1c">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="نگاره">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<script src="standalone.js?v=${build}"></script>`;

const out = join(root, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'web'), out, { recursive: true });

writeFileSync(join(out, 'index.html'), (src.includes('<meta charset="utf-8">') ? src.replace('<meta charset="utf-8">', '<meta charset="utf-8">' + head) : src.replace('<head>', '<head>' + head)));
writeFileSync(join(out, 'standalone.js'), standalone.replaceAll('__BUILD__', build));
writeFileSync(join(out, 'sw.js'), readFileSync(join(root, 'web/sw.js'), 'utf8').replaceAll('__BUILD__', build));
writeFileSync(join(out, 'offline.html'), readFileSync(join(root, 'web/offline.html'), 'utf8').replaceAll('__APP_URL__', cfg.appUrl));
writeFileSync(join(out, 'download.html'), readFileSync(join(root, 'web/download.html'), 'utf8').replaceAll('__REPO__', cfg.repo).replaceAll('__APP_URL__', cfg.appUrl));
writeFileSync(join(out, 'version.json'), JSON.stringify({ build, date: new Date().toISOString() }) + '\n');
writeFileSync(join(out, '.nojekyll'), '');
console.log(`Built dist/ (build ${build})`);
