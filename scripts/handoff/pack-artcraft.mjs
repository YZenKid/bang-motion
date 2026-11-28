/* =========================================================
   Handoff Bang Motion → folder siap-impor untuk produk ArtCraft (FilmCraft, SoundCraft, EffectCraft, dst.).

   Pakai:
     node <path>/pack-artcraft.mjs <index.html> <folder-keluaran> [--fps 30] [--frames] [--seg 0,2.2,4.3] [--force]
     --fps     frame per detik MP4 (default 30)
     --frames  pertahankan frames/f%05d.png (urutan PNG)
     --seg     titik potong VO dalam detik (mis. keluaran vo-pauses.html `const SEG=[...]`), disimpan di manifest
     --force   timpa folder keluaran yang sudah berisi

   Hasil: video.mp4 (H.264, yuv420p), manifest.json = { W, H, fps, duration, frames, seg }, (frames/).
   Frame dirender oleh scripts/export-frames.mjs (timeline di-seek per frame, bukan rekaman layar).
   Prasyarat: puppeteer (npm i puppeteer, folder proyek atau induknya), ffmpeg, jaringan bila halaman memuat CDN.

   STATUS: ON GOING. Paket MP4 + manifest sudah teruji; sambungan ke produk ArtCraft belum dikerjakan.
   Resep per produk ArtCraft: references/handoff.md — belum terverifikasi
   (skill ArtCraft tidak terpasang saat adapter ini dibangun).
   ========================================================= */
import { mkdirSync, writeFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readMeta, needOrExit, toFileUrl } from './lib.mjs';

const EXPORT = join(dirname(fileURLToPath(import.meta.url)), '..', 'export-frames.mjs');

export async function pack(htmlPath, outDir, { fps = 30, keepFrames = false, seg = null, force = false } = {}) {
  outDir = resolve(outDir);
  if (!(fps > 0)) throw new Error(`--fps harus angka positif, bukan ${fps}`);
  if (seg && seg.some(Number.isNaN)) throw new Error('--seg harus berupa angka dipisah koma, mis. 0,2.2,4.3');
  if (existsSync(outDir) && readdirSync(outDir).length && !force) throw new Error(`Folder keluaran tidak kosong: ${outDir} (pakai --force untuk menimpa)`);
  const meta = await readMeta(htmlPath);
  const frames = join(outDir, 'frames');
  mkdirSync(frames, { recursive: true });

  const ex = spawnSync(process.execPath, [EXPORT], {
    encoding: 'utf8', maxBuffer: 1 << 28,
    env: { ...process.env, URL: toFileUrl(htmlPath), FPS: String(fps), OUT: frames },
  });
  for (const line of (ex.stdout || '').split(/\r|\n/)) if (line.includes('PAGEERROR')) console.error(line);
  if (ex.status !== 0) throw new Error(`export-frames.mjs gagal (kode ${ex.status}): ${(ex.stderr || '').trim().split('\n').slice(-3).join(' | ')}`);

  const video = join(outDir, 'video.mp4');
  const ff = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', join(frames, 'f%05d.png'),
    '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', video], { encoding: 'utf8' });
  if (ff.status !== 0) throw new Error(`ffmpeg gagal: ${(ff.stderr || '').trim().split('\n').slice(-2).join(' | ')}`);

  writeFileSync(join(outDir, 'manifest.json'), JSON.stringify({
    W: meta.W, H: meta.H, fps, duration: meta.DURATION, frames: Math.ceil(meta.DURATION * fps), seg,
  }) + '\n');
  if (!keepFrames) rmSync(frames, { recursive: true, force: true });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const usage = 'pakai: node pack-artcraft.mjs <index.html> <folder-keluaran> [--fps 30] [--frames] [--seg 0,2.2,4.3] [--force]';
  const pos = [], opt = { fps: 30, keepFrames: false, seg: null, force: false };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--fps') opt.fps = Number(a[++i]);
    else if (a[i] === '--seg') opt.seg = String(a[++i]).split(',').map(Number);
    else if (a[i] === '--frames') opt.keepFrames = true;
    else if (a[i] === '--force') opt.force = true;
    else pos.push(a[i]);
  }
  if (pos.length < 2) { console.log(usage); process.exit(1); }
  needOrExit('ffmpeg', 'Pasang ffmpeg (mis. sudo pacman -S ffmpeg, atau apt install ffmpeg).');
  try {
    await pack(pos[0], pos[1], opt);
    console.log(`selesai — ${resolve(pos[1])}/video.mp4 dan manifest.json`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
