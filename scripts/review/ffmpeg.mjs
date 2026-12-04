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

function spawnBin(bin, args, encoding) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { encoding, maxBuffer: MAX_BUFFER, windowsHide: true }, (err, stdout, stderr) => {
      if (err && err.code === 'ENOENT') {
        return reject(new ReviewError(`${bin} tidak ditemukan di PATH`));
      }
      if (err && typeof err.code !== 'number') {
        return reject(new ReviewError(`${bin} gagal dijalankan: ${err.message}`));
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

export function loadDefaults() {
  const url = new URL('../review.defaults.json', import.meta.url);
  return JSON.parse(fs.readFileSync(url, 'utf8'));
}
