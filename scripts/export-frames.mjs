/* =========================================================
   Render opener jadi urutan PNG, frame demi frame.

   Bukan rekaman layar: skrip ini MENYETEL waktu timeline, menunggu
   browser selesai menggambar, baru menangkap. Jadi tidak ada frame
   yang drop walau satu frame butuh 300 ms untuk dirender.

   Prasyarat (opsional — hanya untuk export MP4):
     npm i puppeteer            (sekali, di folder proyek atau folder induknya; skrip mencarinya dari folder kerja)
     ffmpeg                     (untuk menggabungkan PNG jadi MP4)

   Pakai (dari folder proyek, tanpa server; berkas dibuka lewat file://):
     node <path>/export-frames.mjs
     URL="file:///C:/proyek/index.html?clean=1" node <path>/export-frames.mjs
     URL="http://127.0.0.1:5178/index.html?clean=1" node <path>/export-frames.mjs   (bila memakai serve.py)
     ffmpeg -framerate 60 -i frames/f%05d.png -c:v libx264 -pix_fmt yuv420p -crf 16 opener.mp4

   Ukuran frame dibaca dari window.OPENER.W / .H (semua starter mengisinya),
   jadi 16:9 (1920x1080) dan 9:16 (1080x1920) sama-sama benar.
   SCALE mengalikan resolusi: 1 = ukuran panggung, 0.5 = setengahnya.
   ========================================================= */

import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';

/* ESM mencari paket dari lokasi SKRIP, bukan folder kerja — jadi `npm i puppeteer` di folder
   proyek tidak terbaca oleh `import puppeteer from 'puppeteer'`. Cari dari folder kerja dulu
   (naik ke folder induk), baru dari folder skrip ini. */
async function loadPuppeteer(){
  for (const base of [pathToFileURL(process.cwd() + '/'), import.meta.url]) {
    try {
      const m = await import(pathToFileURL(createRequire(base).resolve('puppeteer')).href);
      return m.default?.launch ? m.default : (m.default?.default ?? m);
    } catch {}
  }
  console.error('puppeteer tidak ditemukan. Jalankan di folder proyek: npm i puppeteer');
  process.exit(1);
}
const puppeteer = await loadPuppeteer();

const URL   = process.env.URL   || pathToFileURL(process.cwd()).href + '/index.html?clean=1';
const FPS   = Number(process.env.FPS   || 60);
const OUT   = process.env.OUT   || 'frames';
const SCALE = Number(process.env.SCALE || 1);

await mkdir(OUT, { recursive: true });

const browser = await puppeteer.launch({
  headless: 'new',
  // --disable-accelerated-video-decode: tanpa ini halaman ber-<video> (layer footage) di mesin uji sering gagal
  // "Error creating WebGL context" dan klip tampil hitam; decode software untuk klip pendek cukup cepat.
  args: ['--enable-gpu', '--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-accelerated-video-decode'],
});
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(URL, { waitUntil: 'networkidle0' });

// tunggu sampai modul selesai dimuat dan timeline terpasang
await page.waitForFunction('window.OPENER && window.OPENER.ready && (!window.OPENER.clipsReady || window.OPENER.clipsReady())', { timeout: 120000 });
await page.evaluate(() => document.fonts.ready);

// ukuran panggung dari halaman (default 1920x1080), baru setel viewport
const { W, H } = await page.evaluate(() => ({ W: window.OPENER.W || 1920, H: window.OPENER.H || 1080 }));
await page.setViewport({ width: W, height: H, deviceScaleFactor: SCALE });
await page.evaluate(() => { window.OPENER.tl.pause(0); });

const DURATION = await page.evaluate(() => window.OPENER.DURATION);
const total = Math.ceil(DURATION * FPS);
console.log(`${total} frame @ ${FPS} fps (${DURATION}s, ${W}x${H}) -> ${OUT}/`);

for(let i = 0; i < total; i++){
  const t = i / FPS;

  // setel waktu, lalu biarkan DUA rAF lewat: satu untuk GSAP menulis gaya,
  // satu lagi untuk loop render menggambar frame dengan nilai baru itu.
  await page.evaluate(async (time) => {
    if (window.OPENER.seekFrame) await window.OPENER.seekFrame(time);   // ada klip video: tunggu frame-nya siap
    else (window.OPENER.seek||window.OPENER.tl.time.bind(window.OPENER.tl))(time);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, t);

  await page.screenshot({
    path: `${OUT}/f${String(i).padStart(5, '0')}.png`,
    clip: { x: 0, y: 0, width: W, height: H },
    optimizeForSpeed: true,
  });

  if(i % FPS === 0) process.stdout.write(`\r${i}/${total}  ${t.toFixed(1)}s`);
}

console.log(`\nselesai — ${total} frame di ${OUT}/`);
await browser.close();
