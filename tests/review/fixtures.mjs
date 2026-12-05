// Klip sintetis untuk uji review. Di-cache di os.tmpdir() per nama+spec.
//
// Video: kanvas fitur halus (derau 32x18 di-upscale bicubic ke 1920x1080) lalu jendela
// crop 960x540 yang bergerak -> diskala ke w x h. Teksturnya berfrekuensi rendah sehingga
// gerak kamera global bisa diperkirakan dari frame abu-abu 96x54.
//   sweep             crop x = 60 px/s (tertahan di tepi kanvas setelah ~16 s)
//   breath            osilasi +-3 px pada 1,5 Hz di tengah
//   static            crop tetap
//   black             hitam polos
//   dark              latar polos `bg` (mis. 0x14141e) dengan kotak putih 40x40 yang bergerak
//   sweep-then-static sapuan separuh pertama lalu diam
// tint:'0xRRGGBB' menimpa kanvas dengan warna itu (semi-transparan); seed:N = benih kanvas (default 1234).
// Keduanya ikut hash nama berkas cache (seluruh spec di-hash) dan nama berkas kanvas (seed).
// invertAfter:N membalik warna (negate) mulai detik N: satu potongan adegan keras untuk scdet.
// freeze:[a,b] menahan frame pada [a,b]; tailHold:N menahan frame terakhir selama N detik
// (durasi total tetap `seconds`: N detik terakhir adalah frame yang ditahan).
//
// Audio: sine 440 Hz + volume gainDb (sine mentah ~ -21,7 LUFS, jadi loudness ~ gainDb - 21,7
// kecuali `loudnorm` dipasang). startDelay -> adelay; silence:[a,b] -> bisu pada [a,b];
// holes:[[a,b],…] -> beberapa rentang bisu (silence tetap didukung); dipDb:n -> rentang holes hanya
// turun n dB, bukan bisu (uji "hanya turun");
// fadeOutLast:N -> fade-out N detik terakhir; loudnorm:I -> loudnorm=I=<I>.
// audio { silent: true } -> trek audio ada tetapi senyap total (anullsrc).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run, ReviewError } from '../../scripts/review/ffmpeg.mjs';

const CACHE_DIR = path.join(os.tmpdir(), 'bang-motion-review-fixtures');
const CANVAS_W = 32, CANVAS_H = 18, WINDOW_W = 960, WINDOW_H = 540, SPEED = 60;
const memo = new Map();

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function atomicWrite(dest, data) {
  const tmp = `${dest}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, dest);
}

const DEFAULT_SEED = 1234;

function canvasPath(seed = DEFAULT_SEED) {
  const p = path.join(CACHE_DIR, seed === DEFAULT_SEED ? 'canvas-32x18.pgm' : `canvas-32x18-s${seed}.pgm`);
  if (!fs.existsSync(p)) {
    const rnd = mulberry32(seed);
    const px = Buffer.alloc(CANVAS_W * CANVAS_H);
    for (let i = 0; i < px.length; i++) px[i] = 30 + Math.floor(rnd() * 196);
    atomicWrite(p, Buffer.concat([Buffer.from(`P5\n${CANVAS_W} ${CANVAS_H}\n255\n`), px]));
  }
  return p;
}

function cropX(video, seconds) {
  const mid = (WINDOW_W / 2);
  switch (video) {
    case 'sweep': return `min(t*${SPEED},${WINDOW_W})`;
    case 'breath': return `${mid}+3*sin(2*PI*1.5*t)`;
    case 'static': return `${mid}`;
    case 'sweep-then-static': return `min(t,${seconds / 2})*${SPEED}`;
    default: throw new ReviewError(`Jenis video fixture tidak dikenal: ${video}`);
  }
}

function buildArgs(spec, out) {
  const { seconds, video } = spec;
  const w = spec.w ?? 640, h = spec.h ?? 360, fps = spec.fps ?? 30;
  const args = ['-y', '-v', 'error', '-nostdin'];
  const vf = [];
  if (video === 'black') {
    args.push('-f', 'lavfi', '-i', `color=c=black:s=${w}x${h}:r=${fps}`);
  } else if (video === 'dark') {
    args.push('-f', 'lavfi', '-i', `color=c=${spec.bg ?? '0x14141e'}:s=${w}x${h}:r=${fps}`);
  } else {
    args.push('-loop', '1', '-framerate', String(fps), '-i', canvasPath(spec.seed));
    vf.push(
      'scale=1920:1080:flags=bicubic',
      `crop=${WINDOW_W}:${WINDOW_H}:x='${cropX(video, seconds)}':y=${(1080 - WINDOW_H) / 2}:exact=1`,
      `scale=${w}:${h}:flags=bicubic`,
    );
  }
  vf.push('format=yuv420p');
  // tint: kotak penuh semi-transparan di atas kanvas, agar palet warna klip bisa diatur.
  if (spec.tint) vf.push(`drawbox=x=0:y=0:w=iw:h=ih:color=${spec.tint}@0.6:t=fill`);
  let graph = `[0:v]${vf.join(',')}`;
  if (video === 'dark') {
    graph = `color=c=white:s=40x40:r=${fps}[box];${graph}[bg];[bg][box]overlay=x='mod(t*120,${w - 40})':y=${Math.round(h / 2 - 20)}:shortest=0,format=yuv420p`;
  }
  if (spec.invertAfter != null) graph += `,negate=enable='gte(t,${spec.invertAfter})'`;
  if (spec.freeze) {
    const [fa, fb] = spec.freeze;
    const first = Math.round(fa * fps), last = Math.max(first, Math.round(fb * fps) - 1);
    graph += `,split[fa][fb];[fa][fb]freezeframes=first=${first}:last=${last}:replace=${first}`;
  }
  if (spec.tailHold) {
    const keep = Math.max(1 / fps, seconds - spec.tailHold);
    graph += `,trim=duration=${keep},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=${spec.tailHold}`;
  }
  graph += '[v]';

  const a = spec.audio;
  if (a && a.silent) {
    args.push('-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo`);
    graph += `;[1:a]atrim=duration=${seconds}[a]`;
  } else if (a) {
    args.push('-f', 'lavfi', '-i', `sine=f=440:r=48000:d=${seconds}`);
    const af = [`volume=${a.gainDb}dB`];
    if (a.startDelay) af.push(`adelay=${Math.round(a.startDelay * 1000)}:all=1`);
    if (a.silence) af.push(`volume=0:enable='between(t,${a.silence[0]},${a.silence[1]})'`);
    for (const [ha, hb] of a.holes ?? []) {
      af.push(`volume=${a.dipDb != null ? `-${a.dipDb}dB` : 0}:enable='between(t,${ha},${hb})'`);
    }
    if (a.fadeOutLast) af.push(`afade=t=out:st=${Math.max(0, seconds - a.fadeOutLast)}:d=${a.fadeOutLast}`);
    if (a.loudnorm != null) af.push(`loudnorm=I=${a.loudnorm}:TP=-1:LRA=11`, 'aresample=48000');
    graph += `;[1:a]${af.join(',')}[a]`;
  }
  args.push('-filter_complex', graph, '-map', '[v]');
  if (a) args.push('-map', '[a]', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000');
  else args.push('-an');
  args.push(
    '-t', String(seconds), '-r', String(fps),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', out,
  );
  return args;
}

/** Bangun (atau ambil dari cache) klip MP4 sintetis; mengembalikan path-nya. */
export function makeClip(name, spec) {
  const clean = JSON.parse(JSON.stringify(spec));
  const hash = createHash('sha1').update(JSON.stringify(clean)).digest('hex').slice(0, 10);
  const file = path.join(CACHE_DIR, `${name.replace(/[^\w-]/g, '_')}-${hash}.mp4`);
  if (!memo.has(file)) {
    memo.set(file, (async () => {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      if (fs.existsSync(file)) return file;
      const tmp = `${file}.${process.pid}.${Date.now()}.tmp.mp4`;
      const r = await run('ffmpeg', buildArgs(clean, tmp));
      if (r.code !== 0) {
        fs.rmSync(tmp, { force: true });
        throw new ReviewError(`Gagal membuat fixture ${name}: ${r.stderr.trim().split('\n').slice(-3).join(' | ')}`);
      }
      fs.renameSync(tmp, file);
      return file;
    })());
  }
  return memo.get(file);
}
