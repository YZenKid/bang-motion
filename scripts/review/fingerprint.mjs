// Sidik jari terukur sebuah video (v1.22): ringkasan angka dari data yang sudah dihitung review
// (pasangan gerak, titik potong, bab) ditambah dua lintasan ffmpeg kecil (frame per bab, kurva
// loudness). Murni dan deterministik: tanpa acak/jam. Semua angka dibulatkan 4 desimal dan tidak
// ada NaN/Infinity; dimensi yang tidak terukur bernilai null (video diam, bisu, tanpa jendela).
import { framesAt } from './ffmpeg.mjs';
import { windowKinds } from './motion.mjs';
import { assertFrames, loudnessFrames, SILENT_LUFS } from './gates-audio.mjs';
import { sheetChapters } from './report.mjs';

const SHOT_EDGES = [2, 4, 8, 16, 32]; // batas atas bin [0,2) [2,4) [4,8) [8,16) [16,32) [32,inf)
const TIME_BINS = 10;
const KINDS = ['sweep', 'zoom', 'breath', 'still'];
const RGB = { w: 32, h: 18 };
const GRAY = { w: 9, h: 8 };
const SECOND_FRAME_OFFSET = 0.2; // detik setelah awal bab untuk frame warna kedua
const END_MARGIN = 0.1; // waktu frame tidak melewati durasi - margin ini

const r4 = (v) => Math.round(v * 1e4) / 1e4;

/** Jumlah 1 dan dibulatkan; null bila jumlah bukan bilangan positif terhingga. */
function normalize(values) {
  const total = values.reduce((s, v) => s + v, 0);
  if (!(total > 0) || !Number.isFinite(total)) return null;
  return values.map((v) => r4(v / total));
}

function shotsOf(duration, cuts) {
  if (!(duration > 0)) return null;
  const pts = [...new Set((cuts || []).filter((t) => t > 0 && t < duration))].sort((a, b) => a - b);
  const bounds = [0, ...pts, duration];
  const hist = new Array(SHOT_EDGES.length + 1).fill(0);
  for (let i = 1; i < bounds.length; i++) {
    const len = bounds[i] - bounds[i - 1];
    let bin = SHOT_EDGES.findIndex((e) => len < e);
    if (bin < 0) bin = SHOT_EDGES.length;
    hist[bin] += 1;
  }
  return normalize(hist);
}

/** Rata-rata nilai per sepersepuluh durasi (bin kosong = 0), lalu dinormalisasi. */
function perTenth(items, duration, valueOf) {
  if (!(duration > 0) || !items.length) return null;
  const sums = new Array(TIME_BINS).fill(0), counts = new Array(TIME_BINS).fill(0);
  for (const it of items) {
    const bin = Math.max(0, Math.min(TIME_BINS - 1, Math.floor((it.t / duration) * TIME_BINS)));
    const v = valueOf(it);
    sums[bin] += Number.isFinite(v) ? v : 0;
    counts[bin] += 1;
  }
  return normalize(sums.map((s, i) => (counts[i] ? s / counts[i] : 0)));
}

function cameraOf(kinds) {
  if (!kinds?.length) return null;
  const n = kinds.length;
  return KINDS.map((k) => r4(kinds.filter((x) => x.kind === k).length / n));
}

function paletteOf(frames) {
  if (!frames?.length) return null;
  const acc = new Array(64).fill(0);
  for (const f of frames) {
    const px = Math.floor(f.length / 3);
    if (!px) continue;
    for (let i = 0; i < px; i++) {
      acc[((f[i * 3] >> 6) << 4) | ((f[i * 3 + 1] >> 6) << 2) | (f[i * 3 + 2] >> 6)] += 1 / px;
    }
  }
  return normalize(acc);
}

/** dHash 64-bit: 9x8 abu-abu, bit = (piksel kiri > piksel kanan), baris demi baris, MSB dulu -> 16 hex. */
function dHash(g) {
  let hex = '';
  for (let y = 0; y < 8; y++) {
    let nibble = 0;
    for (let x = 0; x < 8; x++) {
      nibble = (nibble << 1) | (g[y * 9 + x] > g[y * 9 + x + 1] ? 1 : 0);
      if (x % 4 === 3) { hex += nibble.toString(16); nibble = 0; }
    }
  }
  return hex;
}

/** Daya linier 10^(m/10); m di bawah gerbang absolut ebur128 (senyap, -inf) dihitung 0. */
const power = (m) => (Number.isFinite(m) && m > SILENT_LUFS ? 10 ** (m / 10) : 0);

/**
 * Sidik jari dari data yang sudah diukur. Lihat rencana v1.22 (Task 5) untuk rumus tiap dimensi.
 * @returns {{v:1, duration:number, chapters:number, shots:number[]|null, energy:number[]|null,
 *   camera:number[]|null, palette:number[]|null, layout:string[]|null, loudness:number[]|null}}
 */
export function computeFingerprint(input) {
  const duration = Number.isFinite(input.duration) && input.duration > 0 ? input.duration : 0;
  const gray = input.chapterGray || [];
  return {
    v: 1,
    duration: r4(duration),
    chapters: (input.chapters || []).length,
    shots: shotsOf(duration, input.cuts),
    energy: perTenth(input.pairs || [], duration, (p) => p.energy),
    camera: cameraOf(input.kinds),
    palette: paletteOf(input.chapterRgb),
    layout: gray.length ? gray.map(dHash) : null,
    loudness: input.loud?.length ? perTenth(input.loud, duration, (f) => power(f.m)) : null,
  };
}

/**
 * Sidik jari sebuah video lewat dua lintasan ffmpeg kecil. Bab > 24 diambil 24 merata
 * (sheetChapters, sama dengan contact sheet). Frame warna 32x18 di awal bab dan 0,2 dtk
 * sesudahnya; frame abu-abu 9x8 di awal bab. Loudness hanya bila video punya trek audio.
 * `o.loud`: kurva M yang sudah diukur (array, dipakai tanpa decode ulang) atau null (trek
 * dinyatakan senyap oleh gerbang A → loudness null); undefined → diukur di sini.
 */
export async function extractFingerprint(path, info, chapters, cuts, pairs, cfg, o = {}) {
  const chs = sheetChapters(chapters || []);
  const last = Math.max(0, (info.duration || 0) - END_MARGIN);
  const at = (t) => Math.max(0, Math.min(t, last));
  const rgbTimes = chs.flatMap((c) => [at(c.start), at(c.start + SECOND_FRAME_OFFSET)]);
  const grayTimes = chs.map((c) => at(c.start));
  const [chapterRgb, chapterGray, loud] = await Promise.all([
    framesAt(path, rgbTimes, { ...RGB, pix: 'rgb24' }),
    framesAt(path, grayTimes, { ...GRAY, pix: 'gray' }),
    !info.hasAudio || o.loud === null ? Promise.resolve(null)
      : o.loud !== undefined ? Promise.resolve(o.loud) : loudnessFrames(path),
  ]);
  if (loud) assertFrames({ frames: loud }, info.duration, path);
  return computeFingerprint({
    duration: info.duration, chapters, cuts, pairs, kinds: windowKinds(pairs, cfg),
    chapterRgb, chapterGray, loud,
  });
}

const totalVariation = (a, b) => {
  const n = Math.max(a.length, b.length);
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
  return r4(0.5 * s);
};

function hamming(a, b) {
  let bits = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) { bits += x & 1; x >>= 1; }
  }
  return bits;
}

/** Rata-rata, untuk tiap hash di `from`, Hamming terdekat ke `to` dibagi 64. */
const nearest = (from, to) => from.reduce((s, h) => s + Math.min(...to.map((g) => hamming(h, g))) / 64, 0) / from.length;

function layoutDistance(a, b) {
  if (!a?.length || !b?.length) return null;
  return r4((nearest(a, b) + nearest(b, a)) / 2);
}

/**
 * Jarak per dimensi (0..1): total variation 0,5 × Σ|a−b| untuk shots, energy, camera, palette,
 * loudness; layout = Hamming terdekat dua arah. null bila salah satu sisi null.
 */
export function fingerprintDistance(a, b) {
  const tv = (k) => (a[k] && b[k] ? totalVariation(a[k], b[k]) : null);
  return {
    shots: tv('shots'),
    energy: tv('energy'),
    camera: tv('camera'),
    palette: tv('palette'),
    layout: layoutDistance(a.layout, b.layout),
    loudness: tv('loudness'),
  };
}
