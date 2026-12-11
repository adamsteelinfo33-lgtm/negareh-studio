// Copies the built website (dist/) into the desktop and mobile shells as an offline fallback.
// The desktop copy gets its libraries bundled so it can open with no internet at all.
// Run after build-web.mjs. Needs internet (downloads the two libraries once).
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
if (!existsSync(join(dist, 'index.html'))) throw new Error('Run scripts/build-web.mjs first');

const html = readFileSync(join(dist, 'index.html'), 'utf8');
const libs = [...html.matchAll(/<script src="(https:\/\/cdnjs\.cloudflare\.com\/[^"]+)"/g)].map(m => m[1]);
if (libs.length === 0) throw new Error('No cdnjs libraries found in index.html');

// Desktop: full offline copy with local libraries.
const off = join(root, 'desktop/offline');
rmSync(off, { recursive: true, force: true });
cpSync(dist, off, { recursive: true });
mkdirSync(join(off, 'vendor'), { recursive: true });
let offHtml = html;
for (const url of libs) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed ${res.status}: ${url}`);
  const name = url.split('/').pop();
  writeFileSync(join(off, 'vendor', name), Buffer.from(await res.arrayBuffer()));
  offHtml = offHtml.replace(url, `vendor/${name}`);
}
writeFileSync(join(off, 'index.html'), offHtml);
cpSync(join(root, 'app.config.json'), join(root, 'desktop/app.config.json'));

// Mobile: the shell loads the live site; www only holds the "no internet" page.
const www = join(root, 'mobile/www');
rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
cpSync(join(dist, 'offline.html'), join(www, 'offline.html'));
cpSync(join(dist, 'offline.html'), join(www, 'index.html'));
cpSync(join(dist, 'icons'), join(www, 'icons'), { recursive: true });

console.log(`Prepared desktop/offline (${libs.length} libraries bundled) and mobile/www`);
