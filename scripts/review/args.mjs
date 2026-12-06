// Parser argumen CLI scripts/review.mjs. Semua kesalahan jadi ReviewError (satu kalimat, exit 2).
import { ReviewError } from './ffmpeg.mjs';

export const USAGE = 'Pemakaian: node scripts/review.mjs <video> [--html f] [--chapters 0,31,70]'
  + ' [--audio none|optional|required] [--end-hold-max N] [--allow-silence a-b[,c-d]]'
  + ' [--camera off] [--expect WxH[@fps]] [--out dir] [--json] [--treatment TREATMENT.md]'
  + ' [--series dir --episode id [--brief episode.brief.json]]'
  + ' | node scripts/review.mjs --treatment TREATMENT.md [--json]';

/** Teks --help: USAGE plus catatan yang tidak muat di pesan galat satu kalimat. */
export const HELP = `${USAGE}
  --chapters      detik awal bab dari rundown; dicatat di "ambang diubah" karena menentukan porsi bab
                  terakhir (G3) dan penilaian kamera per bab (G6). Tanpanya bab diambil dari scdet (kasar).
  --end-hold-max  hanya bisa mempersempit: batas atas efektif = min(1,4; nilai). Nilai > 1,4 tidak melonggarkan.
  --series        folder seri (harus sudah ada; tidak pernah dibuat): LEDGER.json, SERIES.json. Wajib
                  berpasangan dengan --episode <id> (huruf, angka, titik, garis, garis bawah; 1–64).
  --brief         episode.brief.json (default ./episode.brief.json); hanya dibaca dalam mode seri.
                  --series/--episode/--brief bukan ambang: tidak dicatat di "ambang diubah", tetapi
                  REVIEW.md selalu mencetak baris "Seri: …".
  --treatment     tanpa video: periksa TREATMENT.md (T0–T10) sebelum membangun, tanpa berkas keluaran; hanya
                  --json yang boleh menyertainya. Dengan video: T0–T10 ikut di laporan, bab diambil dari
                  "Bab:" (kecuali --chapters), baris hening cue map ditambahkan ke --allow-silence (keduanya
                  dicatat di "ambang diubah"), A6/A7 memeriksa hening dan suara yang direncanakan hadir
                  (bukan selaras suara↔gambar). Lihat references/treatment.md.`;

const VALUE_FLAGS = new Set([
  '--html', '--treatment', '--chapters', '--audio', '--end-hold-max', '--allow-silence', '--camera', '--expect', '--out',
  '--series', '--episode', '--brief',
]);
// "." dan ".." lolos regex ini; aman karena id episode tidak pernah dipakai sebagai path.
const EPISODE_ID = /^[A-Za-z0-9._-]{1,64}$/;
export const DEFAULT_BRIEF = './episode.brief.json';
const BOOL_FLAGS = new Set(['--json', '--help', '-h']);
const NUM = /^\d+(?:\.\d+)?$/;

function bad(msg) { return new ReviewError(`${msg}. ${USAGE}`.replace(/\n/g, ' ')); }

function parseNumber(flag, v, { positive = false } = {}) {
  if (!NUM.test(v) || (positive && Number(v) <= 0)) {
    throw bad(`Nilai ${flag} harus angka${positive ? ' positif' : ''}, bukan "${v}"`);
  }
  return Number(v);
}

function parseChapters(v) {
  const parts = v.split(',');
  if (!parts.every((p) => NUM.test(p))) throw bad(`--chapters harus daftar detik dipisah koma, mis. 0,31,70, bukan "${v}"`);
  return parts.map(Number);
}

function parseSilence(v) {
  return v.split(',').map((seg) => {
    const m = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(seg);
    if (!m || !(Number(m[1]) < Number(m[2]))) {
      throw bad(`--allow-silence harus berbentuk a-b[,c-d] dengan a < b (detik), bukan "${v}"`);
    }
    return [Number(m[1]), Number(m[2])];
  });
}

function parseExpect(v) {
  const m = /^(\d+)x(\d+)(?:@(\d+(?:\.\d+)?))?$/.exec(v);
  if (!m) throw bad(`--expect harus berbentuk WxH atau WxH@fps, mis. 1920x1080@30, bukan "${v}"`);
  const e = { w: Number(m[1]), h: Number(m[2]) };
  if (m[3] != null) e.fps = Number(m[3]);
  return e;
}

/**
 * @returns {{help:boolean, video:string|null, html:string|null, chapters:number[]|null,
 *   audio:'none'|'optional'|'required', endHoldMax:number|null, allowSilence:[number,number][],
 *   cameraOff:boolean, expect:{w:number,h:number,fps?:number}|null, out:string, json:boolean,
 *   changes:string[], treatment:string|null, series:string|null, episode:string|null, brief:string|null}}
 */
export function parseArgs(argv) {
  const o = {
    help: false, video: null, html: null, chapters: null, audio: 'optional', endHoldMax: null,
    allowSilence: [], cameraOff: false, expect: null, out: './review/', json: false, changes: [], treatment: null,
    series: null, episode: null, brief: null,
  };
  const raw = {};
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    let inline = null;
    const eq = a.startsWith('--') ? a.indexOf('=') : -1;
    if (eq > 0) { inline = a.slice(eq + 1); a = a.slice(0, eq); }
    if (BOOL_FLAGS.has(a)) {
      if (inline != null) throw bad(`Flag ${a} tidak menerima nilai`);
      if (a === '--json') o.json = true; else o.help = true;
    } else if (VALUE_FLAGS.has(a)) {
      let v = inline;
      if (v == null) {
        v = argv[++i];
        if (v == null || (v.startsWith('--') && v.length > 2)) throw bad(`Flag ${a} butuh nilai`);
      }
      if (v === '') throw bad(`Flag ${a} butuh nilai`);
      raw[a] = v;
    } else if (a.startsWith('-') && a.length > 1) {
      throw bad(`Flag tidak dikenal: ${a}`);
    } else if (o.video != null) {
      throw bad(`Hanya satu berkas video yang boleh diberikan, ada juga "${a}"`);
    } else {
      o.video = a;
    }
  }
  if (o.help) return o;
  if (raw['--treatment'] != null && o.video == null) {
    const videoOnly = Object.keys(raw).filter((f) => f !== '--treatment');
    if (videoOnly.length) throw bad(`Flag ${videoOnly.join(', ')} hanya untuk review video, bukan --treatment`);
    o.treatment = raw['--treatment'];
    return o;
  }
  if (o.video == null) throw bad('Path video belum diberikan');
  // v1.23: video + --treatment sah (bab dan hening dari cue map; lihat scripts/review.mjs).
  if (raw['--treatment'] != null) o.treatment = raw['--treatment'];

  // Mode seri: --series dan --episode berpasangan; --brief hanya bermakna dalam mode seri
  // (diabaikan diam-diam akan menyembunyikan salah ketik).
  if ((raw['--series'] != null) !== (raw['--episode'] != null)) {
    throw bad(raw['--series'] != null ? '--series butuh --episode <id>' : '--episode butuh --series <folder>');
  }
  if (raw['--brief'] != null && raw['--series'] == null) throw bad('--brief hanya dipakai bersama --series dan --episode');
  if (raw['--series'] != null) {
    if (!EPISODE_ID.test(raw['--episode'])) {
      throw bad(`--episode harus 1–64 huruf, angka, titik, garis atau garis bawah, bukan "${raw['--episode']}"`);
    }
    o.series = raw['--series'];
    o.episode = raw['--episode'];
    o.brief = raw['--brief'] ?? DEFAULT_BRIEF;
  }

  if (raw['--html'] != null) o.html = raw['--html'];
  if (raw['--out'] != null) o.out = raw['--out'];
  if (raw['--chapters'] != null) o.chapters = parseChapters(raw['--chapters']);
  if (raw['--expect'] != null) o.expect = parseExpect(raw['--expect']);
  if (raw['--end-hold-max'] != null) {
    o.endHoldMax = parseNumber('--end-hold-max', raw['--end-hold-max'], { positive: true });
    o.changes.push(`--end-hold-max ${raw['--end-hold-max']}`);
  }
  if (raw['--allow-silence'] != null) {
    o.allowSilence = parseSilence(raw['--allow-silence']);
    o.changes.push(`--allow-silence ${raw['--allow-silence']}`);
  }
  if (raw['--audio'] != null) {
    const v = raw['--audio'];
    if (!['none', 'optional', 'required'].includes(v)) throw bad(`--audio harus none, optional atau required, bukan "${v}"`);
    o.audio = v;
    if (v !== 'optional') o.changes.push(`--audio ${v}`);
  }
  if (raw['--camera'] != null) {
    if (raw['--camera'] !== 'off') throw bad(`--camera hanya menerima "off", bukan "${raw['--camera']}"`);
    o.cameraOff = true;
    o.changes.push('--camera off');
  }
  if (raw['--chapters'] != null) o.changes.push(`--chapters ${raw['--chapters']}`);
  return o;
}
