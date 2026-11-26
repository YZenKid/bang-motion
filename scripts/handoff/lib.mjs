/* =========================================================
   Pustaka bersama untuk adapter handoff (HyperFrames, Remotion, ArtCraft).

   - loadPuppeteer(): cari puppeteer dari folder kerja dulu, baru dari folder skrip ini
     (ESM mencari paket dari lokasi SKRIP, bukan folder kerja — lihat snap.mjs).
   - readMeta(html): buka halaman tanpa kepala, tunggu window.OPENER.ready, kembalikan
     { W, H, DURATION, hasSeekFrame, hasClips }. Ukuran/durasi TIDAK ditulis keras di mana pun.
   - toFileUrl(path): path → file:// + ?clean=1 (spasi di-encode).
   - needOrExit(cmd, hint): bila perintah tidak ada di PATH, cetak SATU baris petunjuk lalu keluar.
   ========================================================= */
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { resolve, delimiter, join } from 'node:path';
import { accessSync, constants } from 'node:fs';

export async function loadPuppeteer() {
  for (const base of [pathToFileURL(process.cwd() + '/'), import.meta.url]) {
    try {
      const m = await import(pathToFileURL(createRequire(base).resolve('puppeteer')).href);
      return m.default?.launch ? m.default : (m.default?.default ?? m);
    } catch {}
  }
  console.error('puppeteer tidak ditemukan. Jalankan di folder proyek: npm i puppeteer');
  process.exit(1);
}

export function toFileUrl(htmlPath) {
  const url = /^(file|https?):/.test(htmlPath) ? htmlPath : pathToFileURL(resolve(htmlPath)).href;
  return url.includes('?') ? url : url + '?clean=1';
}

export function needOrExit(cmd, hint) {
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
  for (const dir of (process.env.PATH || '').split(delimiter)) {
    for (const ext of exts) {
      try { accessSync(join(dir, cmd + ext), constants.X_OK); return; } catch {}
    }
  }
  console.error(`${cmd} tidak ditemukan. ${hint}`);
  process.exit(1);
}

const READY = 'window.OPENER && window.OPENER.ready && (!window.OPENER.clipsReady || window.OPENER.clipsReady())';

export async function readMeta(htmlPath, { timeoutMs = 60000 } = {}) {
  const puppeteer = await loadPuppeteer();
  const browser = await puppeteer.launch({ headless: 'new', args: ['--enable-gpu', '--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(toFileUrl(htmlPath), { waitUntil: 'load' });
    try {
      await page.waitForFunction(READY, { timeout: timeoutMs });
    } catch (e) {
      throw new Error(`OPENER.ready tidak menjadi true dalam ${timeoutMs} ms (timeout)` + (errors.length ? ` — kesalahan halaman: ${errors.join(' | ')}` : ''));
    }
    return await page.evaluate(() => ({
      W: window.OPENER.W || 1920,
      H: window.OPENER.H || 1080,
      DURATION: window.OPENER.DURATION,
      hasSeekFrame: typeof window.OPENER.seekFrame === 'function',
      hasClips: typeof window.OPENER.clipsReady === 'function',
    }));
  } finally {
    await browser.close();
  }
}
