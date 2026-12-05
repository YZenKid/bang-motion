// Gerbang suara A1-A7: loudness, true peak, awal suara, lubang senyap, ekor, dan (dengan cue map
// TREATMENT.md) hening yang direncanakan ada (A6) serta suara yang dijanjikan terdengar (A7).
// A6/A7 mengukur KEHADIRAN pada rentang yang direncanakan, bukan selaras suara↔gambar.
// Tiga lintasan ffmpeg: ebur128 penuh (I, true peak, kurva M), silencedetect, dan ebur128 atas jendela akhir;
// A6/A7 memakai ulang kurva M dan hasil silencedetect (tanpa lintasan tambahan).
import { run, ReviewError } from './ffmpeg.mjs';
import { status } from './gate.mjs';

const EPS = 0.05; // toleransi tepi (detik) untuk "mulai di 0" dan "sampai akhir"
const TAIL_WINDOW = 3; // detik
export const SILENT_LUFS = -69.9; // ebur128 memberi -70,0 LUFS (ambang gating absolut) untuk trek senyap
const SILENT_TEXT = 'audio senyap (tanpa suara)';

export const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
const fmt2 = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
const pct = (x) => Math.round(x * 100);
const num = (s) => (/inf/.test(s) ? (s.startsWith('-') ? -Infinity : Infinity) : Number(s));

const TITLES = {
  A1: 'Loudness terukur',
  A2: 'True peak aman',
  A3: 'Suara mulai segera',
  A4: 'Tidak ada lubang senyap',
  A5: 'Ekor suara tidak melorot',
  A6: 'Hening yang direncanakan ada',
  A7: 'Suara yang dijanjikan terdengar',
};
const IDS = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'];
export const SOUND_KINDS = new Set(['musik', 'foley', 'ambience', 'vo']);
const PRESENCE = '(hadir, bukan selaras)';
const M_FLOOR = -120; // ebur128 menulis sekitar -120 LUFS (atau -inf) untuk jendela senyap

function make(id, st, value, advice = '') {
  return { id, title: TITLES[id], status: st, value, advice: st === 'PASS' || st === 'NA' ? '' : advice };
}

function allNA(value) {
  return IDS.map((id) => make(id, 'NA', value));
}

// --- aritmetika interval -------------------------------------------------

function mergeRanges(ranges, lo, hi) {
  const rs = ranges
    .map(([a, b]) => [Math.max(lo, Number(a)), Math.min(hi, Number(b))])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const r of rs) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}

/** Kurangi interval [a,b] dengan rentang `allow` (sudah di-merge); kembalikan sisa potongan. */
function subtract([a, b], allow) {
  let pieces = [[a, b]];
  for (const [x, y] of allow) {
    const next = [];
    for (const [p, q] of pieces) {
      if (y <= p || x >= q) { next.push([p, q]); continue; }
      if (x > p) next.push([p, x]);
      if (y < q) next.push([y, q]);
    }
    pieces = next;
  }
  return pieces;
}

const total = (pieces) => pieces.reduce((s, [p, q]) => s + (q - p), 0);

// --- lintasan ffmpeg -----------------------------------------------------

/** Parse stderr ebur128: ringkasan (I, true peak) dan kurva M per frame. Diekspor untuk uji. */
export function parseEbur(stderr) {
  const err = String(stderr);
  const [body, sum] = err.split('Summary:');
  if (sum == null) return null;
  const i = sum.match(/I:\s+(-?[\d.]+|-?inf)\s+LUFS/);
  const tp = sum.match(/Peak:\s+(-?[\d.]+|-?inf)\s+dBFS/);
  const frames = [];
  // curve: seperti frames, ditambah frame "M: nan" (ebur128 menulisnya untuk senyap digital) sebagai -inf.
  // frames tetap tanpa nan agar sidik jari loudness v1.22 tidak berubah; A6 memakai curve.
  const curve = [];
  for (const m of body.matchAll(/\bt:\s*([\d.]+)\s+TARGET:.*?\bM:\s*(-?[\d.]+|-?inf|-?nan)/g)) {
    const f = { t: Number(m[1]), m: /nan/.test(m[2]) ? -Infinity : num(m[2]) };
    curve.push(f);
    if (!/nan/.test(m[2])) frames.push(f);
  }
  return { I: i ? num(i[1]) : -Infinity, peak: tp ? num(tp[1]) : -Infinity, frames, curve };
}

/** Kurva M wajib ada pada audio > ~1 dtk; kosong berarti format log ffmpeg tak terbaca. */
export function assertFrames(parsed, duration, path) {
  if (parsed.frames.length === 0 && duration > 1) {
    throw new ReviewError(`Kurva loudness tidak terbaca dari keluaran ffmpeg untuk ${path}: periksa versi ffmpeg (format log ebur128 berubah)`);
  }
}

async function ebur(path, extraIn, peak) {
  const r = await run('ffmpeg', [
    '-hide_banner', '-nostdin', ...extraIn, '-i', path, '-vn',
    '-af', peak ? 'ebur128=peak=true' : 'ebur128', '-f', 'null', '-',
  ]);
  const parsed = r.code === 0 ? parseEbur(r.stderr) : null;
  if (!parsed) {
    throw new ReviewError(`Gagal mengukur loudness ${path}: ${String(r.stderr).trim().split('\n').pop()}`);
  }
  return parsed;
}

/** Kurva M ebur128 (tiap 0,1 dtk) seluruh berkas: [{t, m}]; m bisa -inf atau sekitar -120 untuk senyap. */
export async function loudnessFrames(path) {
  return (await ebur(path, [], false)).frames;
}

async function silences(path, duration) {
  const r = await run('ffmpeg', [
    '-hide_banner', '-nostdin', '-i', path, '-vn',
    '-af', 'silencedetect=noise=-50dB:d=0.05', '-f', 'null', '-',
  ]);
  if (r.code !== 0) {
    throw new ReviewError(`Gagal mendeteksi senyap ${path}: ${String(r.stderr).trim().split('\n').pop()}`);
  }
  const out = [];
  for (const m of String(r.stderr).matchAll(/silence_(start|end):\s*(-?[\d.]+)/g)) {
    const t = Number(m[2]);
    if (m[1] === 'start') out.push({ start: Math.max(0, t), end: null });
    else if (out.length) out[out.length - 1].end = t;
  }
  for (const s of out) {
    if (s.end == null || s.end > duration) s.end = duration; // senyap sampai akhir klip
  }
  return out;
}

// --- gerbang -------------------------------------------------------------

function a1(full, cfg) {
  const { min, max } = cfg.a1;
  if (!Number.isFinite(full.I)) {
    return make('A1', status('A1', true, cfg), 'tidak ada suara terukur',
      'audio senyap total: pasang narasi atau musik');
  }
  const value = `${fmt(full.I)} LUFS`;
  if (full.I < min) {
    return make('A1', status('A1', true, cfg), value,
      `${fmt(full.I)} LUFS < ${fmt2(min)}: naikkan volume ke ${fmt2(min)}..${fmt2(max)} LUFS (target -14)`);
  }
  if (full.I > max) {
    return make('A1', status('A1', true, cfg), value,
      `${fmt(full.I)} LUFS > ${fmt2(max)}: turunkan volume ke ${fmt2(min)}..${fmt2(max)} LUFS (target -14)`);
  }
  return make('A1', 'PASS', value);
}

function a2(full, cfg) {
  const { failAbove, warnAbove } = cfg.a2;
  const p = full.peak;
  if (!Number.isFinite(p)) return make('A2', 'PASS', 'tidak ada puncak terukur');
  const value = `${fmt(p)} dBFS`;
  if (p > failAbove) {
    return make('A2', status('A2', true, cfg), value,
      `true peak ${fmt(p)} dBFS > ${fmt2(failAbove)}: kecilkan volume atau pasang limiter di ${fmt2(warnAbove)} dBFS agar tidak clipping`);
  }
  if (p > warnAbove) {
    return make('A2', 'WARN', value,
      `true peak ${fmt(p)} dBFS > ${fmt2(warnAbove)}: sisakan headroom, kecilkan volume sedikit atau pasang limiter di ${fmt2(warnAbove)} dBFS`);
  }
  return make('A2', 'PASS', value);
}

function a3(sil, allow, cfg) {
  const lead = sil.find((s) => s.start <= EPS);
  if (!lead) return make('A3', 'PASS', 'suara mulai di 0,0 dtk');
  const left = total(subtract([0, lead.end], allow));
  const covered = left <= EPS;
  const value = `suara mulai di ${fmt(lead.end)} dtk${covered ? ' (senyap diizinkan)' : ''}`;
  if (!covered && left > cfg.a3.maxFirstSound) {
    return make('A3', status('A3', true, cfg), value,
      `suara baru mulai di ${fmt(lead.end)} dtk > ${fmt2(cfg.a3.maxFirstSound)}: majukan audio atau potong senyap di awal`);
  }
  return make('A3', 'PASS', value);
}

function a4(sil, allow, allowShare, duration, cfg) {
  // Senyap di awal milik A3, senyap sampai akhir milik A5.
  const mid = sil.filter((s) => s.start > EPS && s.end < duration - EPS);
  let worst = null;
  for (const s of mid) {
    for (const [p, q] of subtract([s.start, s.end], allow)) {
      if (q - p <= EPS) continue; // sisa remah di tepi rentang yang diizinkan
      if (!worst || q - p > worst.len) worst = { start: p, len: q - p };
    }
  }
  const warnShare = cfg.allowSilenceWarnShare;
  const tooMuch = allowShare > warnShare;
  const warnText = `senyap diizinkan > ${pct(warnShare)} % durasi (${pct(allowShare)} %)`;
  const max = cfg.a4.maxHole;
  if (worst && worst.len > max) {
    const advice = `senyap ${fmt(worst.len)} dtk > ${fmt2(max)} di ${fmt(worst.start)} dtk: isi dengan musik/ambience atau potong bagian itu`
      + (tooMuch ? `; ${warnText}: persempit allowSilence` : '');
    return make('A4', status('A4', true, cfg), `senyap terpanjang ${fmt(worst.len)} dtk di ${fmt(worst.start)} dtk`, advice);
  }
  const base = worst ? `senyap terpanjang ${fmt(worst.len)} dtk` : 'tidak ada lubang senyap';
  if (tooMuch) {
    return make('A4', 'WARN', `${base}; ${warnText}`, `${warnText}: persempit allowSilence agar pemeriksaan tetap berarti`);
  }
  return make('A4', 'PASS', base);
}

/** Panjang ekor yang menurun: dari terakhir kali M masih dalam a5.declineLu dari tingkat inti sampai akhir. */
function declineLength(frames, endT, a5cfg) {
  const usable = frames.filter((f) => f.t >= a5cfg.declineWarmupSec && f.t <= endT + EPS);
  const finite = usable.map((f) => f.m).filter(Number.isFinite).sort((x, y) => x - y);
  if (!finite.length) return 0;
  const ref = finite[Math.min(finite.length - 1, Math.floor(finite.length * a5cfg.declinePercentile))];
  let tLast = null;
  for (const f of usable) if (f.m >= ref - a5cfg.declineLu) tLast = f.t;
  return tLast == null ? 0 : Math.max(0, endT - tLast);
}

function a5(full, tail, sil, allow, duration, cfg) {
  const { maxFade, maxDropLu } = cfg.a5;
  const { maxHole } = cfg.a4;
  const trail = sil.find((s) => s.end >= duration - EPS && s.start > EPS);
  const trailLeft = trail ? total(subtract([trail.start, trail.end], allow)) : 0;
  const trailAllowed = !!trail && trailLeft <= EPS;
  const endT = trailAllowed ? trail.start : duration;

  const decline = Math.max(declineLength(full.frames, endT, cfg.a5), trailLeft);
  const drop = trailAllowed || !Number.isFinite(full.I) ? 0 : Math.max(0, full.I - tail.I); // ekor -Infinity -> Infinity
  const parts = [`ekor menurun ${fmt(decline)} dtk`];
  if (!trailAllowed) parts.push(Number.isFinite(drop) ? `selisih ${fmt(drop)} LU` : 'ekor senyap');
  const value = parts.join(', ');

  const problems = [];
  const holeFail = trailLeft > maxHole;
  if (holeFail) {
    problems.push(`senyap di ujung ${fmt(trailLeft)} dtk > ${fmt2(maxHole)}: potong ekor senyap atau isi dengan suara, atau izinkan lewat --allow-silence`);
  }
  if (decline > maxFade && !(holeFail && decline === trailLeft)) {
    problems.push(`ekor menurun ${fmt(decline)} dtk > ${fmt2(maxFade)}: pendekkan fade-out atau potong senyap di ujung`);
  }
  if (drop > maxDropLu) {
    problems.push(`loudness ${fmt(TAIL_WINDOW)} dtk terakhir turun ${Number.isFinite(drop) ? fmt(drop) : 'tanpa batas'} LU > ${fmt2(maxDropLu)}: jaga suara tetap ada sampai akhir`);
  }
  return make('A5', problems.length ? status('A5', true, cfg) : 'PASS', value, problems.join('; '));
}

// --- A6/A7: cue map ------------------------------------------------------

/**
 * Semua rentang kontinu kurva M dengan M ≤ integrated − a6.minDipLu, dalam WAKTU AUDIO: M di frame t
 * adalah jendela a6.windowSec (0,4 dtk) yang berakhir di t, jadi rentang frame t1..t2 berarti hening
 * kira-kira dari t1 − windowSec sampai t2 (panjang = t2 − t1 + windowSec). -inf dihitung turun.
 * depthLu = turun terdalam (lantai -120 LUFS).
 */
function lowRuns(frames, integrated, cfg) {
  const { minDipLu, windowSec } = cfg.a6;
  if (!Number.isFinite(integrated)) return [];
  const th = integrated - minDipLu;
  const out = [];
  let cur = null;
  for (const f of frames || []) {
    if (f.m <= th) {
      const depth = integrated - Math.max(f.m, M_FLOOR);
      if (!cur) { cur = { start: f.t - windowSec, end: f.t, depthLu: depth }; out.push(cur); }
      else { cur.end = f.t; cur.depthLu = Math.max(cur.depthLu, depth); }
    } else cur = null;
  }
  for (const r of out) r.start = Math.max(0, r.start);
  return out;
}

/**
 * Dip = rentang lowRuns sepanjang ≥ a6.minDipSec waktu audio.
 * @param {{t:number,m:number}[]} frames  @param {number} integrated  @param {object} cfg
 * @returns {{start:number,end:number,depthLu:number}[]}
 */
export function findDips(frames, integrated, cfg) {
  return lowRuns(frames, integrated, cfg).filter((r) => r.end - r.start >= cfg.a6.minDipSec - 1e-9);
}

/**
 * Pisahkan cue yang muat di durasi video dari yang di luarnya (mulai ≥ durasi). Akhir dipotong ke
 * durasi; cue titik dengan akhir tersimpulkan (bab terakhir tanpa batas) berlaku sampai akhir video.
 * @param {object[]} cues  hasil parseCueMap  @param {number} duration
 * @returns {{cues:object[], skipped:number[]}}  skipped = nomor baris cue map
 */
export function fitCues(cues, duration) {
  const fit = [];
  const skipped = [];
  for (const c of cues || []) {
    if (!(c.start < duration - EPS)) { skipped.push(c.row); continue; }
    let end = c.end;
    if (!c.explicitEnd && !(end > c.start)) end = duration;
    fit.push({ ...c, end: Math.min(end, duration) });
  }
  return { cues: fit, skipped };
}

/**
 * A6 murni: tiap cue `hening` (sudah lewat fitCues) harus beririsan dengan sebuah Dip (rentang cue
 * diperlebar a6.tolSec). `full` = {I, frames, curve?} dari ebur128. Diekspor untuk uji.
 */
export function plannedSilenceGate(cues, full, cfg) {
  const hen = cues.filter((c) => c.kind === 'hening');
  if (!hen.length) return make('A6', 'NA', 'cue map tanpa baris hening di durasi video');
  const { tolSec, minDipLu, minDipSec } = cfg.a6;
  const curve = full.curve ?? full.frames;
  const dips = findDips(curve, full.I, cfg);
  const missing = [];
  for (const c of hen) {
    const lo = c.start - tolSec;
    const hi = c.end + tolSec;
    if (dips.some((d) => d.start <= hi && d.end >= lo)) continue;
    const ms = curve.filter((f) => f.t >= lo && f.t <= hi).map((f) => Math.max(f.m, M_FLOOR));
    const drop = ms.length ? Math.max(0, full.I - Math.min(...ms)) : 0;
    // Turun cukup dalam tetapi lebih pendek dari a6.minDipSec: sebut panjang terukurnya (waktu audio).
    // Dengan windowSec 0,4 ≥ minDipSec 0,3 cabang ini praktis tak tercapai (satu frame rendah = 0,4 dtk).
    const short = lowRuns(curve, full.I, cfg).filter((r) => r.start <= hi && r.end >= lo);
    const longest = short.reduce((m, r) => Math.max(m, r.end - r.start), 0);
    const why = short.length
      ? `turun ${fmt(drop)} LU tetapi hanya ${fmt(longest)} dtk (< ${fmt2(minDipSec)} dtk)`
      : `hanya turun ${fmt(drop)} LU`;
    missing.push(`di ${fmt(c.start)}–${fmt(c.end)} dtk tidak ada hening (${why})`);
  }
  const value = `hening terencana ada ${hen.length - missing.length}/${hen.length}`;
  return make('A6', status('A6', missing.length > 0, cfg), value,
    `${missing.join('; ')}: turunkan musik ≥ ${fmt2(minDipLu)} LU selama ≥ ${fmt2(minDipSec)} dtk atau hapus baris hening dari cue map`);
}

function a7(cues, sil, duration, cfg) {
  const snd = cues.filter((c) => SOUND_KINDS.has(c.kind));
  if (!snd.length) return make('A7', 'NA', 'cue map tanpa baris suara di durasi video');
  const max = cfg.a7.maxSilentShare;
  const quiet = mergeRanges(sil.map((x) => [x.start, x.end]), 0, duration);
  const problems = [];
  for (const c of snd) {
    const len = c.end - c.start;
    const share = len > 0
      ? (len - total(subtract([c.start, c.end], quiet))) / len
      : (quiet.some(([a, b]) => c.start >= a && c.start <= b) ? 1 : 0);
    if (share > max) {
      problems.push(`di ${fmt(c.start)}–${fmt(c.end)} dtk ${c.kind} dijanjikan tetapi ${pct(share)} % senyap`);
    }
  }
  const value = `suara yang dijanjikan terdengar ${snd.length - problems.length}/${snd.length} ${PRESENCE}`;
  return make('A7', status('A7', problems.length > 0, cfg), value,
    `${problems.join('; ')} (> ${pct(max)} %): pasang suara itu atau ubah baris cue map; ini cek kehadiran, bukan selaras suara↔gambar`);
}

/**
 * true bila gerbang A memutuskan trek audio senyap total (semua NA "audio senyap", atau A1 FAIL
 * karena --audio required). Sidik jari memakai keputusan yang sama (loudness null).
 * @param {object[]} gates  hasil audioGates
 */
export function isSilentAudio(gates) {
  return (gates || []).some((g) => /^A[1-5]$/.test(g.id) && g.value === SILENT_TEXT);
}

/**
 * Tujuh gerbang suara A1..A7. A6/A7 NA "tanpa cue map" bila `cues` kosong; NA "video bisu"/"audio
 * senyap" seperti A1–A5.
 * @param {string} path
 * @param {object} info  hasil ffprobeInfo
 * @param {{mode:'none'|'optional'|'required', allowSilence:[number,number][], cues?:object[], turn?:number|null,
 *   onLoudness?:(frames:{t:number,m:number}[])=>void}} o  `cues` = parseCueMap(...).cues (cue di luar durasi
 *   diabaikan, lihat fitCues); `turn` diterima untuk antarmuka, belum dipakai. onLoudness menerima kurva M lintasan
 *   ebur128 penuh (hanya bila trek tidak senyap), agar sidik jari tidak men-decode audio lagi.
 * @param {object} cfg
 * @returns {Promise<object[]>}
 */
export async function audioGates(path, info, o, cfg) {
  const mode = o?.mode ?? 'optional';
  if (mode === 'none') return allNA('audio tidak diperiksa');
  if (!info.hasAudio) {
    const gates = allNA('video bisu');
    if (mode === 'required') {
      gates[0] = make('A1', status('A1', true, cfg), 'video bisu', 'video tidak punya audio: tambahkan narasi atau musik');
    }
    return gates;
  }

  const duration = info.duration;
  const allow = mergeRanges(o?.allowSilence ?? [], 0, duration);
  const allowShare = duration > 0 ? total(allow) / duration : 0;

  const [full, sil] = await Promise.all([ebur(path, [], true), silences(path, duration)]);
  // Trek audio ada tetapi senyap total: diperlakukan seperti video bisu, bukan lima kegagalan ukur.
  const coversAll = sil.some((s) => s.start <= EPS && s.end >= duration - EPS);
  if (!(full.I > SILENT_LUFS) || coversAll) {
    const gates = allNA(SILENT_TEXT);
    if (mode === 'required') {
      gates[0] = make('A1', status('A1', true, cfg), SILENT_TEXT, 'trek audio senyap: tambahkan narasi atau musik');
    }
    return gates;
  }
  assertFrames(full, duration, path);
  if (o?.onLoudness) o.onLoudness(full.frames, full.I);
  const w = Math.min(TAIL_WINDOW, duration);
  const tail = w > 0
    ? await ebur(path, ['-ss', String(Math.max(0, duration - w))], false)
    : { I: -Infinity, frames: [] };

  const given = o?.cues ?? [];
  const { cues } = fitCues(given, duration);
  let cueGates;
  if (!given.length) cueGates = [make('A6', 'NA', 'tanpa cue map'), make('A7', 'NA', 'tanpa cue map')];
  else if (!cues.length) {
    cueGates = ['A6', 'A7'].map((id) => make(id, 'NA', 'semua baris cue map di luar durasi video'));
  } else cueGates = [plannedSilenceGate(cues, full, cfg), a7(cues, sil, duration, cfg)];

  return [
    a1(full, cfg),
    a2(full, cfg),
    a3(sil, allow, cfg),
    a4(sil, allow, allowShare, duration, cfg),
    a5(full, tail, sil, allow, duration, cfg),
    ...cueGates,
  ];
}
