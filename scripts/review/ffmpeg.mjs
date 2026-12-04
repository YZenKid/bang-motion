// Pembungkus ffmpeg/ffprobe untuk scripts/review.mjs.
// Semua proses dijalankan dengan execFile (tanpa shell) agar path berspasi/Unicode aman.
import { execFile } from 'node:child_process';
import fs from 'node:fs';

const MAX_BUFFER = 256 * 1024 * 1024;

export class ReviewError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ReviewError';
    this.exit = 2;
  }
}

/**
 * Satu kalimat untuk proses yang gagal dijalankan (bukan sekadar kode keluar bukan-nol).
 * Tidak pernah mencetak daftar argumen lengkap.
 */
export function processErrorMessage(bin, err) {
  if (err && err.signal) {
    return `${bin} dihentikan oleh sinyal ${err.signal} (kemungkinan memori/CPU sedang penuh):`
      + ' jalankan ulang review sendirian, tanpa proses berat lain';
  }
  const msg = String(err?.message ?? err ?? '');
  const reason = /^Command failed/.test(msg)
    ? `kode ${err?.code ?? 'tak dikenal'}`
    : msg.split('\n')[0].slice(0, 160);
  return `${bin} gagal dijalankan (${reason}): jalankan ulang review, periksa instalasi ffmpeg bila berulang`;
}

function spawnBin(bin, args, encoding) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { encoding, maxBuffer: MAX_BUFFER, windowsHide: true }, (err, stdout, stderr) => {
      if (err && err.code === 'ENOENT') {
        return reject(new ReviewError(`${bin} tidak ditemukan di PATH`));
      }
      if (err && (err.signal || typeof err.code !== 'number')) {
        return reject(new ReviewError(processErrorMessage(bin, err)));
      }
      resolve({ stdout, stderr, code: err ? err.code : 0 });
    });
  });
}

/** Jalankan ffmpeg/ffprobe. Kode keluar bukan-nol TIDAK melempar; periksa `code`. */
export function run(bin, args) {
  return spawnBin(bin, args, 'utf8');
}

/**
 * Info dasar sebuah video.
 * @returns {Promise<{path:string,duration:number,width:number,height:number,fps:number,
 *   videoCodec:string,hasAudio:boolean,audioCodec:string|null,sampleRate:number|null,
 *   audioChannels:number|null,audioDuration:number|null}>}
 */
export async function ffprobeInfo(path) {
  if (!fs.existsSync(path)) throw new ReviewError(`Berkas tidak ditemukan: ${path}`);
  const r = await run('ffprobe', [
    '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path,
  ]);
  let j;
  try { j = JSON.parse(r.stdout || '{}'); } catch { j = {}; }
  if (r.code !== 0 || !j.streams) {
    throw new ReviewError(`Berkas bukan video yang bisa dibaca: ${path}`);
  }
  const v = j.streams.find((s) => s.codec_type === 'video' && s.disposition?.attached_pic !== 1);
  if (!v) throw new ReviewError(`Berkas tidak punya aliran video: ${path}`);
  const a = j.streams.find((s) => s.codec_type === 'audio') || null;
  const [fn, fd] = String(v.avg_frame_rate || v.r_frame_rate || '0/1').split('/').map(Number);
  const fps = fd ? fn / fd : 0;
  const duration = Number(j.format?.duration ?? v.duration ?? 0);
  return {
    path,
    duration,
    width: v.width,
    height: v.height,
    fps,
    videoCodec: v.codec_name,
    hasAudio: !!a,
    audioCodec: a ? a.codec_name : null,
    sampleRate: a ? Number(a.sample_rate) : null,
    audioChannels: a ? a.channels : null,
    audioDuration: a && a.duration != null ? Number(a.duration) : null,
  };
}

/** Frame grayscale mentah: satu Uint8Array(w*h) per frame pada `fps` yang diminta. */
export async function grayFrames(path, { fps, w, h }) {
  const r = await spawnBin('ffmpeg', [
    '-v', 'error', '-nostdin', '-i', path, '-an',
    '-vf', `fps=${fps},scale=${w}:${h}:flags=area,format=gray`,
    '-f', 'rawvideo', '-',
  ], 'buffer');
  if (r.code !== 0) {
    throw new ReviewError(`Gagal mengekstrak frame dari ${path}: ${String(r.stderr).trim().split('\n').pop()}`);
  }
  const buf = r.stdout;
  const size = w * h;
  const n = Math.floor(buf.length / size);
  const frames = new Array(n);
  for (let i = 0; i < n; i++) {
    frames[i] = new Uint8Array(buf.buffer, buf.byteOffset + i * size, size);
  }
  return frames;
}

const FRAME_BYTES = { rgb24: 3, gray: 1 };
const SEEK_BACK = [0, 0.3, 1]; // detik mundur bila seek jatuh di luar jangkauan frame terakhir
const FRAMES_AT_PARALLEL = 4;

/**
 * Satu frame mentah per waktu (`-ss t -frames:v 1`), diskala ke w x h (flags=area) pada format
 * `pix` ('rgb24' = 3 byte/piksel, 'gray' = 1). Hasil: Uint8Array(w*h*bytes) per waktu, urut sama.
 * Seek tepat di/akhir sedikit melewati frame terakhir kadang tak menghasilkan frame: fallback
 * terdokumentasi = mundur 0,3 lalu 1 dtk (sama dengan contact sheet). Waktu yang tetap tak
 * menghasilkan frame (mis. jauh melewati akhir) -> ReviewError satu baris menyebut waktunya.
 */
export async function framesAt(path, times, o) {
  const bytes = FRAME_BYTES[o?.pix];
  if (!bytes) throw new ReviewError(`Format piksel tidak dikenal untuk framesAt: ${o?.pix}`);
  const { w, h } = o;
  const size = w * h * bytes;
  const one = async (time) => {
    let lastErr = '';
    for (const back of SEEK_BACK) {
      const t = Math.max(0, time - back);
      const r = await spawnBin('ffmpeg', [
        '-v', 'error', '-nostdin', '-ss', String(t), '-i', path, '-an', '-frames:v', '1',
        '-vf', `scale=${w}:${h}:flags=area,format=${o.pix}`, '-f', 'rawvideo', '-',
      ], 'buffer');
      if (r.code !== 0) {
        lastErr = String(r.stderr).trim().split('\n').pop();
        throw new ReviewError(`Gagal mengambil frame pada ${time} dtk dari ${path}: ${lastErr || `kode ${r.code}`}`);
      }
      if (r.stdout.length >= size) return new Uint8Array(r.stdout.buffer, r.stdout.byteOffset, size).slice();
    }
    throw new ReviewError(`Tidak ada frame pada ${time} dtk di ${path}: waktu melewati akhir video`);
  };
  const out = new Array(times.length);
  let next = 0;
  const worker = async () => {
    while (next < times.length) { const i = next++; out[i] = await one(times[i]); }
  };
  await Promise.all(Array.from({ length: Math.min(FRAMES_AT_PARALLEL, times.length) }, worker));
  return out;
}

export function loadDefaults() {
  const url = new URL('../review.defaults.json', import.meta.url);
  return JSON.parse(fs.readFileSync(url, 'utf8'));
}
