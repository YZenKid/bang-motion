/* =========================================================
   Siapkan halaman Bang Motion untuk template Remotion ini.

   Pakai (dari folder template ini, setelah `npm i`):
     node prep.mjs <index.html>
   Lalu:
     npx remotion studio src/index.ts
     npx remotion render src/index.ts BangMotion out.mp4
     npx remotion render src/index.ts BangMotion out.mp4 --props='{"fps":60}'

   Yang dilakukan: menyalin folder halaman ke public/bang/ (kecuali node_modules, frames, shots, .git)
   dan menulis public/bang-meta.json = { W, H, DURATION } dari window.OPENER.
   Berdiri sendiri (tanpa ../lib.mjs): folder ini disalin keluar dari repo. Membaca meta memakai
   @remotion/renderer — tanpa puppeteer. PUPPETEER_EXECUTABLE_PATH (atau BROWSER) memilih Chrome/Chromium
   sendiri; tanpa itu Remotion mengunduh Chrome Headless Shell.
   ========================================================= */
import {cpSync, copyFileSync, mkdirSync, writeFileSync, existsSync, readFileSync} from 'node:fs';
import {basename, dirname, join, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const page = process.argv[2];
if (!page) { console.log('pakai: node prep.mjs <index.html>'); process.exit(1); }
if (!existsSync(page)) { console.error(`Berkas tidak ditemukan: ${page}`); process.exit(1); }

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(page);
const dst = join(here, 'public', 'bang');
const SKIP = new Set(['node_modules', 'frames', 'shots', '.git']);

mkdirSync(dst, {recursive: true});
cpSync(dirname(src), dst, {recursive: true, filter: (p) => !p.split(sep).some((s) => SKIP.has(s)) && resolve(p) !== here});
if (basename(src) !== 'index.html') copyFileSync(src, join(dst, 'index.html'));

let openBrowser;
try { ({openBrowser} = await import('@remotion/renderer')); }
catch { console.error('@remotion/renderer tidak ditemukan. Jalankan dulu di folder ini: npm i'); process.exit(1); }

const browser = await openBrowser('chrome', {browserExecutable: process.env.PUPPETEER_EXECUTABLE_PATH || process.env.BROWSER || null, chromiumOptions: {}});
try {
  const tab = await browser.newPage({context: null, logLevel: 'error', indent: false, pageIndex: 0, onBrowserLog: null, onLog: () => {}});
  await tab.goto({url: pathToFileURL(join(dst, 'index.html')).href + '?clean=1', timeout: 60000, options: {waitUntil: 'load'}});
  const READY = () => !!(window.OPENER && window.OPENER.ready && (!window.OPENER.clipsReady || window.OPENER.clipsReady()));
  let ok = false;
  for (let i = 0; i < 300 && !ok; i++) { ok = await tab.evaluate(READY, []); if (!ok) await new Promise((r) => setTimeout(r, 200)); }
  if (!ok) { console.error('OPENER.ready tidak pernah true — apakah ini halaman Bang Motion?'); process.exit(1); }
  const meta = await tab.evaluate(() => ({W: window.OPENER.W || 1920, H: window.OPENER.H || 1080, DURATION: window.OPENER.DURATION}), []);
  writeFileSync(join(here, 'public', 'bang-meta.json'), JSON.stringify(meta) + '\n');
  console.log(`siap — ${meta.W}x${meta.H}, ${meta.DURATION} dtk → public/bang/ dan public/bang-meta.json`);
  /* Layer footage clip(): dengan GL "angle" (remotion.config.ts) halaman ber-<video> di mesin uji gagal
     "Error creating WebGL context"; GL "swangle" (software) berhasil. Komentar dibuang: starter memuat contoh <video> di komentar. */
  const live = readFileSync(join(dst, 'index.html'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');
  if (/<video[\s>]/.test(live)) console.log('catatan: halaman memuat <video> (layer footage) — render dengan --gl=swangle bila muncul "Error creating WebGL context"; lebih lambat tapi stabil.');
} finally {
  await browser.close({silent: true});
}
