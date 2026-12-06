// Laporan review: REVIEW.md, review.json, ringkasan konsol, dan contact sheet.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run, ReviewError } from './ffmpeg.mjs';

const SHEET_COLS = 3;
const SHEET_TILE_W = 320;
const SHEET_MAX_CHAPTERS = 24; // 24 baris ubin: tinggi JPEG jauh di bawah batas 65535 px
const FIXED_UNMEASURED = [
  'teks di canvas/WebGL (tidak ada di DOM, tak bisa dibaca mesin)',
  'selaras suara↔gambar (aksen suara jatuh pada momen visual yang tepat)',
  'selera (bagus/jelek, cocok untuk penonton, brand)',
];
// Ditambahkan ke TIDAK DIUKUR bila mode seri aktif (G7/S1/S2 tidak NA).
const SERIES_UNMEASURED = [
  'mutu ide dan kebaruan yang tidak tercermin di sidik jari',
  'slot seri yang tidak terukur (opening-device, hero-moment, transition-set)',
];
const SERIES_IDS = new Set(['G7', 'S1', 'S2']);
// Ditambahkan ke TIDAK DIUKUR bila L2 benar-benar mengukur (tidak NA): batas penelusuran DOM-nya.
const DOM_UNMEASURED = [
  'L2: teks di shadow DOM dan iframe tidak ditelusuri; teks yang dipotong clip-path/mask, warna sama dengan latar, atau di luar detik sampel tidak dinilai',
  'L2: ukuran teks yang diputar ditaksir dari kotak pembatas, jadi bisa terbaca lebih besar dari aslinya',
];
const EYE_GATES = [
  ['G1', 'teks terbaca: ukuran, kontras, tidak terpotong, bertahan cukup lama di layar'],
  ['G4', 'satu hero per frame: mata tahu harus melihat ke mana'],
];

export function exitCodeFor(gates) {
  return (gates || []).some((g) => g.status === 'FAIL') ? 1 : 0;
}

/**
 * Tulis `content` ke `dest` secara atomik. Isi ditulis lebih dulu ke berkas sementara di
 * os.tmpdir(), lalu dipindah dengan rename: pembaca tidak pernah melihat tulisan setengah jadi.
 * Bila tmp dan tujuan beda perangkat (EXDEV), rename tidak bisa atomik — isi ditulis ulang ke
 * berkas sementara di folder tujuan supaya penggantian tetap satu operasi. Setiap kegagalan
 * dibersihkan di `finally` dan tidak mengubah `dest`.
 * @param {{mkdtempSync?:Function, writeFileSync?:Function, renameSync?:Function, rmSync?:Function}} [io]
 *   injeksi hanya untuk uji; produksi memakai fs.
 */
export function atomicWriteFile(dest, content, io = {}) {
  const mkdtemp = io.mkdtempSync ?? fs.mkdtempSync;
  const writeFile = io.writeFileSync ?? fs.writeFileSync;
  const rename = io.renameSync ?? fs.renameSync;
  const rm = io.rmSync ?? fs.rmSync;
  const tmpDir = mkdtemp(path.join(os.tmpdir(), 'bm-report-'));
  const tmp = path.join(tmpDir, path.basename(dest));
  try {
    writeFile(tmp, content);
    try {
      rename(tmp, dest);
    } catch (err) {
      if (err?.code !== 'EXDEV') throw err;
      const local = path.join(path.dirname(dest), `.${path.basename(dest)}.${process.pid}.tmp`);
      try {
        writeFile(local, content);
        rename(local, dest);
      } finally {
        rm(local, { force: true });
      }
    }
  } finally {
    rm(tmpDir, { recursive: true, force: true });
  }
}

const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
// Saran yang sudah diawali nilainya tidak diulang ("x — x: ...").
const detail = (g) => {
  const value = String(g.value ?? '');
  if (!g.advice) return value;
  return value && String(g.advice).startsWith(value) ? String(g.advice) : `${value} — ${g.advice}`;
};

/** Bab untuk contact sheet: semua bila <= 24, selain itu 24 yang merata (pertama dan terakhir tetap). */
export function sheetChapters(chapters) {
  const n = chapters.length;
  if (n <= SHEET_MAX_CHAPTERS) return chapters.slice();
  const k = SHEET_MAX_CHAPTERS;
  return Array.from({ length: k }, (_, i) => chapters[Math.round((i * (n - 1)) / (k - 1))]);
}

const gateLine = (g) => `${String(g.id).padEnd(3)} ${String(g.status).padEnd(4)}  ${detail(g)}`.trimEnd();

/**
 * Baris "Hasil" bila kode akhir 2 walau gerbang sudah diukur (ledger tidak ditulis, sidik jari gagal di
 * mode seri): kode akhir dihitung sekali di CLI dan dipakai di semua permukaan.
 */
function notFullyMeasured(gates, reason) {
  const g = exitCodeFor(gates) === 1 ? 'ada gerbang FAIL' : 'gerbang lulus';
  return `${g}, tetapi ${reason} → exit 2 (tidak diukur penuh)`;
}

/**
 * Satu baris per gerbang untuk konsol, ditutup arti kode keluar.
 * @param {object[]} gates  @param {{exit?:number, reason?:string}} [final]  kode akhir bila bukan dari gerbang
 */
export function consoleSummary(gates, final = {}) {
  const lines = gates.map(gateLine);
  const code = final.exit ?? exitCodeFor(gates);
  if (code === 2) lines.push(`Hasil: ${notFullyMeasured(gates, final.reason || 'review tidak lengkap')}.`);
  else {
    lines.push(code === 1
      ? 'Ada gerbang FAIL: perbaiki lalu jalankan ulang (exit 1).'
      : 'Tidak ada gerbang FAIL: lolos ukuran mesin, lanjut periksa blok DINILAI MATA (exit 0).');
  }
  return lines.join('\n');
}

/**
 * Ringkasan konsol mode --treatment: satu baris per gerbang T0–T10, arti kode keluar, dan bila T0
 * lulus serta Bab terbaca, baris penutup berisi --chapters untuk review video nanti.
 * @param {object[]} gates  @param {number[]|null} chapters
 */
export function treatmentSummary(gates, chapters) {
  const lines = gates.map(gateLine);
  lines.push(exitCodeFor(gates) === 1
    ? 'Ada gerbang FAIL: perbaiki semua temuan sekaligus lalu jalankan sekali lagi (exit 1).'
    : 'Tidak ada gerbang FAIL: bentuk treatment lengkap; mutu ide tetap dinilai mata (exit 0).');
  const t0 = gates.find((g) => g.id === 'T0');
  if (t0?.status === 'PASS' && chapters?.length) lines.push(`Untuk review video: --chapters ${chapters.join(',')}`);
  return lines.join('\n');
}

/**
 * Heuristik riwayat kosong yang mencurigakan: id episode berakhiran angka > 1 (ep03, E3, episode-12)
 * tetapi LEDGER.json tanpa entri. Hanya peringatan, bukan FAIL: rantai hash tidak bisa membuktikan
 * bahwa riwayat tidak dihapus (lihat batas jujur di ledger.mjs).
 * @returns {string|null}
 */
export function emptyHistoryWarning(episode, historyCount) {
  const m = /(\d+)$/.exec(String(episode ?? ''));
  if (historyCount !== 0 || !m || !(Number(m[1]) > 1)) return null;
  return 'riwayat kosong padahal episode > 1: rantai tidak bisa membuktikan riwayat tidak dihapus';
}

/**
 * Baris "Seri: …" dan sekitarnya (mode seri). `ledger`: 'ditambah #n' | 'tidak ditambah (sama dengan #n: video, declared dan SERIES.json sama)'
 * | null (belum/tidak ditulis; `ledgerError` menjelaskan sebabnya). `revision`: revisi entri episode ini
 * (yang ditambahkan atau yang cocok), null bila belum ada entri.
 * @param {{dir:string, episode:string, historyCount:number, seriesPresent:boolean, ledger:string|null,
 *   ledgerError?:string|null, revision?:number|null, warnings?:string[]}} s
 */
export function seriesLines(s) {
  const head = `Seri: ${s.dir} · episode ${s.episode} · riwayat ${s.historyCount} entri`
    + ` · SERIES.json ${s.seriesPresent ? 'ada' : 'tidak ada'}`;
  const lines = [s.revision != null ? `${head} · revisi ${s.revision}` : head];
  if (s.ledger) lines.push(`LEDGER.json: ${s.ledger}`);
  else lines.push(`ledger tidak ditulis: ${s.ledgerError || 'status ledger belum dipastikan'}`);
  for (const w of s.warnings || []) lines.push(`PERINGATAN: ${w}`);
  return lines;
}

/**
 * @param {{file:string, info:object, gates:object[], chapters:{start:number,end:number,synthetic?:boolean,source?:string}[],
 *   sheet:string|null, frames:number, sheetChapters?:object[]|null, sheetError?:string|null, changes:string[],
 *   series?:object|null, fingerprint?:object|null, fingerprintError?:string|null,
 *   exit?:number, exitReason?:string, warnings?:string[], cueSkipped?:number[], soundPromised?:boolean}} r
 *   `exit`: kode akhir dari CLI (default: dari gerbang); 2 butuh `exitReason`.
 *   v1.23 (video + --treatment): `warnings` dicetak "PERINGATAN: …" di kepala laporan; `cueSkipped` = nomor
 *   baris cue map di luar durasi video (disebut di bawah tabel gerbang); `soundPromised` = cue map
 *   menjanjikan suara (TIDAK DIUKUR menyebutnya bila videonya bisu/senyap).
 *   `series` lihat seriesLines (plus `seriesSha256`, `problems` untuk review.json); tanpa seri: null.
 */
export function renderReport(r) {
  const gates = r.gates || [];
  const chapters = r.chapters || [];
  const changes = r.changes || [];
  const frames = r.sheet ? (r.frames || 0) : 0;
  const sheetChs = r.sheetChapters || chapters;
  const sheetError = r.sheetError || null;
  const code = r.exit ?? exitCodeFor(gates);
  const info = r.info || {};
  const measured = gates.filter((g) => g.status !== 'NA');
  const na = gates.filter((g) => g.status === 'NA');
  const warnings = r.warnings || [];
  const cueSkipped = r.cueSkipped || [];
  const a1 = gates.find((g) => g.id === 'A1');
  const mute = a1 && /video bisu|audio senyap/.test(String(a1.value));

  const md = [];
  md.push(`# REVIEW ${r.file}`, '');
  const meta = [];
  if (info.duration != null) meta.push(`${fmt(info.duration)} dtk`);
  if (info.width && info.height) meta.push(`${info.width}x${info.height}`);
  if (info.fps) meta.push(`${Math.round(info.fps * 100) / 100} fps`);
  if (meta.length) md.push(meta.join(', '), '');
  if (code === 2) md.push(`Hasil: ${notFullyMeasured(gates, r.exitReason || 'review tidak lengkap')}.`, '');
  else md.push(`Hasil: ${code === 1 ? 'ADA GERBANG FAIL' : 'tidak ada gerbang FAIL'}.`, '');
  if (changes.length) md.push(`ambang diubah: ${changes.join(', ')}`, '');
  if (warnings.length) md.push(...warnings.map((w) => `PERINGATAN: ${w}`), '');
  if (r.series) md.push(...seriesLines(r.series), '');
  md.push(`Bab (${chapters.length}): ${chapters.map((c) => `${fmt(c.start)}–${fmt(c.end)}${c.synthetic ? '*' : ''}`).join(', ') || '-'}`);
  if (chapters.some((c) => c.synthetic)) md.push('(* bab dari jendela tetap, bukan potongan adegan sungguhan)');
  md.push('');

  md.push('## DIUKUR', '');
  if (!measured.length) md.push('(tidak ada gerbang yang terukur)');
  for (const g of measured) md.push(`- ${g.id} ${g.status} — ${g.title}: ${detail(g)}`);
  if (cueSkipped.length) {
    md.push('', `Cue map: baris ${cueSkipped.join(', ')} di luar durasi video (${fmt(info.duration ?? 0)} dtk), tidak dinilai A6/A7.`);
  }
  md.push('');

  md.push('## DINILAI MATA', '');
  if (r.sheet) md.push(`Buka ${r.sheet} lalu centang satu per satu.`);
  else if (sheetError) md.push(`contact sheet gagal: ${sheetError}; buka video langsung.`);
  else md.push('Contact sheet tidak dibuat; buka video langsung.');
  md.push('');
  for (const [id, text] of EYE_GATES) md.push(`- ${id}: ${text}`);
  if (frames > 0) {
    md.push('', `Frame disusun bab demi bab, tiap bab ${SHEET_COLS} frame (awal, tengah, akhir), kiri ke kanan lalu ke bawah:`);
    if (sheetChs.length < chapters.length) {
      md.push(`(contact sheet memuat ${sheetChs.length} dari ${chapters.length} bab, dipilih merata; bab pertama dan terakhir selalu ada)`);
    }
    md.push('');
    for (let i = 0; i < frames; i++) {
      const ch = sheetChs[Math.floor(i / SHEET_COLS)];
      if (i % SHEET_COLS === 0 && ch) {
        const n = chapters.indexOf(ch) >= 0 ? chapters.indexOf(ch) + 1 : Math.floor(i / SHEET_COLS) + 1;
        md.push(`bab ${n} (${fmt(ch.start)}–${fmt(ch.end)} dtk):`);
      }
      md.push(`[ ] frame ${i + 1}:`);
    }
  }
  md.push('');

  md.push('## TIDAK DIUKUR', '');
  for (const g of na) md.push(`- ${g.id} NA — ${g.title}: ${g.value}`);
  if (sheetError) md.push(`- contact sheet gagal: ${sheetError}`);
  if (r.fingerprintError) md.push(`- sidik jari gagal diekstrak: ${r.fingerprintError}`);
  if (r.soundPromised && mute) md.push(`- cue map menjanjikan suara tetapi ${/senyap/.test(a1.value) ? 'trek audio senyap' : 'video bisu'}`);
  for (const t of FIXED_UNMEASURED) md.push(`- ${t}`);
  if (gates.some((g) => SERIES_IDS.has(g.id) && g.status !== 'NA')) for (const t of SERIES_UNMEASURED) md.push(`- ${t}`);
  if (gates.some((g) => g.id === 'L2' && g.status !== 'NA')) for (const t of DOM_UNMEASURED) md.push(`- ${t}`);
  md.push('');

  const json = {
    file: r.file,
    info,
    exit: code,
    ...(code === 2 ? { exitReason: r.exitReason || 'review tidak lengkap' } : {}),
    changes,
    ...(warnings.length ? { warnings: [...warnings] } : {}),
    ...(cueSkipped.length ? { cueSkipped: [...cueSkipped] } : {}),
    gates,
    chapters: chapters.map((c) => ({
      start: c.start, end: c.end, ...(c.source ? { source: c.source } : {}), ...(c.synthetic ? { synthetic: true } : {}),
    })),
    sheet: r.sheet ?? null,
    frames,
    ...(sheetError ? { sheetError } : {}),
    fingerprint: r.fingerprint ?? null,
    ...(r.fingerprintError ? { fingerprintError: r.fingerprintError } : {}),
    series: r.series ? seriesJson(r.series) : null,
  };
  return { markdown: md.join('\n'), json };
}

/** Info seri untuk review.json: hanya nilai JSON biasa; `problems` selalu ada (SERIES.json tak sah tidak tampak {}). */
function seriesJson(s) {
  return {
    dir: s.dir,
    episode: s.episode,
    historyCount: s.historyCount,
    seriesPresent: Boolean(s.seriesPresent),
    seriesSha256: s.seriesSha256 ?? null,
    problems: [...(s.problems || [])].map(String),
    ledger: s.ledger ?? null,
    ...(s.ledgerError ? { ledgerError: s.ledgerError } : {}),
    revision: s.revision ?? null,
    warnings: [...(s.warnings || [])],
  };
}

/**
 * Contact sheet JPEG: per bab tiga frame (awal, tengah, akhir), satu baris ubin per bab.
 * Paling banyak 24 bab (lihat sheetChapters); `chapters` di hasil adalah bab yang benar-benar dipakai.
 * @returns {Promise<{path:string, frames:number, chapters:object[]}>}
 */
export async function writeContactSheet(videoPath, allChapters, outDir) {
  if (!allChapters?.length) throw new ReviewError('Tidak ada bab untuk contact sheet');
  const chapters = sheetChapters(allChapters);
  fs.mkdirSync(outDir, { recursive: true });
  const dest = path.join(outDir, 'contact-sheet.jpg');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bang-motion-sheet-'));
  try {
    const times = [];
    for (const ch of chapters) {
      const len = Math.max(0, ch.end - ch.start);
      times.push(ch.start, ch.start + len / 2, Math.max(ch.start, ch.end - Math.min(0.1, len / 2)));
    }
    for (let i = 0; i < times.length; i++) {
      const out = path.join(tmp, `f${String(i + 1).padStart(3, '0')}.jpg`);
      // frame terakhir klip kadang di luar jangkauan seek: mundur bertahap bila tak ada keluaran
      for (const back of [0, 0.3, 1]) {
        const t = Math.max(0, times[i] - back);
        const r = await run('ffmpeg', [
          '-v', 'error', '-nostdin', '-y', '-ss', String(t), '-i', videoPath,
          '-frames:v', '1', '-vf', `scale=${SHEET_TILE_W}:-2`, '-q:v', '3', out,
        ]);
        if (r.code === 0 && fs.existsSync(out) && fs.statSync(out).size > 0) break;
        fs.rmSync(out, { force: true });
      }
      if (!fs.existsSync(out)) throw new ReviewError(`Gagal mengambil frame ke-${i + 1} untuk contact sheet dari ${videoPath}`);
    }
    const rows = chapters.length;
    const r = await run('ffmpeg', [
      '-v', 'error', '-nostdin', '-y', '-framerate', '1', '-start_number', '1', '-i', path.join(tmp, 'f%03d.jpg'),
      '-vf', `tile=${SHEET_COLS}x${rows}:padding=4:margin=4:color=black`,
      '-frames:v', '1', '-q:v', '3', dest,
    ]);
    if (r.code !== 0 || !fs.existsSync(dest)) {
      throw new ReviewError(`Gagal menyusun contact sheet: ${String(r.stderr).trim().split('\n').pop()}`);
    }
    return { path: dest, frames: times.length, chapters };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
