// Gerbang suara A1-A5: loudness, true peak, awal suara, lubang senyap, dan ekor.
// Tiga lintasan ffmpeg: ebur128 penuh (I, true peak, kurva M), silencedetect, dan ebur128 atas jendela akhir.
import { run, ReviewError } from './ffmpeg.mjs';
import { status } from './gate.mjs';

const EPS = 0.05; // toleransi tepi (detik) untuk "mulai di 0" dan "sampai akhir"
const TAIL_WINDOW = 3; // detik
const TAIL_DROP_LU = 2; // ekor dianggap mulai menurun saat M turun sebanyak ini dari tingkat inti

const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
const fmt2 = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
const pct = (x) => Math.round(x * 100);
const num = (s) => (/inf/.test(s) ? (s.startsWith('-') ? -Infinity : Infinity) : Number(s));

const TITLES = {
  A1: 'Loudness terukur',
  A2: 'True peak aman',
  A3: 'Suara mulai segera',
  A4: 'Tidak ada lubang senyap',
  A5: 'Ekor suara tidak melorot',
};
const IDS = ['A1', 'A2', 'A3', 'A4', 'A5'];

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

async function ebur(path, extraIn, peak) {
  const r = await run('ffmpeg', [
    '-hide_banner', '-nostdin', ...extraIn, '-i', path, '-vn',
    '-af', peak ? 'ebur128=peak=true' : 'ebur128', '-f', 'null', '-',
  ]);
  const err = String(r.stderr);
  const sum = err.split('Summary:')[1];
  if (r.code !== 0 || sum == null) {
    throw new ReviewError(`Gagal mengukur loudness ${path}: ${err.trim().split('\n').pop()}`);
  }
  const i = sum.match(/I:\s+(-?[\d.]+|-?inf)\s+LUFS/);
  const tp = sum.match(/Peak:\s+(-?[\d.]+|-?inf)\s+dBFS/);
  const frames = [];
  for (const m of err.split('Summary:')[0].matchAll(/\bt:\s*([\d.]+)\s+TARGET:.*?\bM:\s*(-?[\d.]+|-?inf)/g)) {
    frames.push({ t: Number(m[1]), m: num(m[2]) });
  }
  return { I: i ? num(i[1]) : -Infinity, peak: tp ? num(tp[1]) : -Infinity, frames };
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
      `true peak ${fmt(p)} dBFS > ${fmt2(failAbove)}: kecilkan volume atau pasang limiter di -1 dBFS agar tidak clipping`);
  }
  if (p > warnAbove) {
    return make('A2', 'WARN', value,
      `true peak ${fmt(p)} dBFS > ${fmt2(warnAbove)}: sisakan headroom, kecilkan volume sedikit atau pasang limiter di -1 dBFS`);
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

/** Panjang ekor yang menurun: dari terakhir kali M masih dalam TAIL_DROP_LU dari tingkat inti sampai akhir. */
function declineLength(frames, endT) {
  const usable = frames.filter((f) => f.t >= 0.4 && f.t <= endT + EPS);
  const finite = usable.map((f) => f.m).filter(Number.isFinite).sort((x, y) => x - y);
  if (!finite.length) return 0;
  const ref = finite[Math.min(finite.length - 1, Math.floor(finite.length * 0.9))];
  let tLast = null;
  for (const f of usable) if (f.m >= ref - TAIL_DROP_LU) tLast = f.t;
  return tLast == null ? 0 : Math.max(0, endT - tLast);
}

function a5(full, tail, sil, allow, duration, cfg) {
  const { maxFade, maxDropLu } = cfg.a5;
  const trail = sil.find((s) => s.end >= duration - EPS && s.start > EPS);
  const trailLeft = trail ? total(subtract([trail.start, trail.end], allow)) : 0;
  const trailAllowed = !!trail && trailLeft <= EPS;
  const endT = trailAllowed ? trail.start : duration;

  const decline = Math.max(declineLength(full.frames, endT), trailLeft);
  const drop = trailAllowed || !Number.isFinite(full.I) ? 0 : Math.max(0, full.I - tail.I); // ekor -Infinity -> Infinity
  const parts = [`ekor menurun ${fmt(decline)} dtk`];
  if (!trailAllowed) parts.push(Number.isFinite(drop) ? `selisih ${fmt(drop)} LU` : 'ekor senyap');
  const value = parts.join(', ');

  const problems = [];
  if (decline > maxFade) {
    problems.push(`ekor menurun ${fmt(decline)} dtk > ${fmt2(maxFade)}: pendekkan fade-out atau potong senyap di ujung`);
  }
  if (drop > maxDropLu) {
    problems.push(`loudness ${fmt(TAIL_WINDOW)} dtk terakhir turun ${Number.isFinite(drop) ? fmt(drop) : 'tanpa batas'} LU > ${fmt2(maxDropLu)}: jaga suara tetap ada sampai akhir`);
  }
  return make('A5', problems.length ? status('A5', true, cfg) : 'PASS', value, problems.join('; '));
}

/**
 * Lima gerbang suara A1..A5.
 * @param {string} path
 * @param {object} info  hasil ffprobeInfo
 * @param {{mode:'none'|'optional'|'required', allowSilence:[number,number][]}} o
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
  const w = Math.min(TAIL_WINDOW, duration);
  const tail = w > 0
    ? await ebur(path, ['-ss', String(Math.max(0, duration - w))], false)
    : { I: -Infinity, frames: [] };

  return [
    a1(full, cfg),
    a2(full, cfg),
    a3(sil, allow, cfg),
    a4(sil, allow, allowShare, duration, cfg),
    a5(full, tail, sil, allow, duration, cfg),
  ];
}
