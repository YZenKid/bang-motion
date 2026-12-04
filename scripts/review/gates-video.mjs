// Gerbang kesehatan video: G0 (berkas/ukuran/hitam), G2 (freeze di tengah), G3 (end hold + bab terakhir).
import { run, ReviewError } from './ffmpeg.mjs';
import { gate } from './gate.mjs';

const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
const fmt2 = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
const fixed = (n, d) => n.toFixed(d).replace('.', ',');
const SHORT_CLIP = 3; // detik: di bawah ini saran end hold hanya menyebut rentang

/** Satu lintasan freezedetect + blackdetect; mengembalikan segmen beku dan segmen hitam. */
async function detect(path, duration, cfg) {
  const r = await run('ffmpeg', [
    '-hide_banner', '-nostdin', '-i', path, '-an',
    '-vf', `freezedetect=n=-60dB:d=0.25,blackdetect=d=0.5:pix_th=${cfg.g0.pixTh}`,
    '-f', 'null', '-',
  ]);
  if (r.code !== 0) {
    throw new ReviewError(`Gagal menganalisis video ${path}: ${String(r.stderr).trim().split('\n').pop()}`);
  }
  const freezes = [];
  for (const m of String(r.stderr).matchAll(/lavfi\.freezedetect\.freeze_(start|end):\s*(-?[\d.]+)/g)) {
    const t = Number(m[2]);
    if (m[1] === 'start') freezes.push({ start: t, end: null });
    else if (freezes.length) freezes[freezes.length - 1].end = t;
  }
  for (const f of freezes) {
    if (f.end == null || f.end > duration) f.end = duration; // beku sampai akhir klip
    f.len = Math.max(0, f.end - f.start);
  }
  const blacks = [];
  for (const m of String(r.stderr).matchAll(/black_start:\s*([\d.]+)\s+black_end:\s*([\d.]+)/g)) {
    const start = Number(m[1]);
    const end = Math.min(Number(m[2]), duration);
    blacks.push({ start, end, len: Math.max(0, end - start) });
  }
  return { freezes, blacks };
}

function g0(info, blacks, cfg, expect) {
  const problems = [];
  const dur = info.duration;
  const blackLen = blacks.reduce((a, b) => a + b.len, 0);
  const share = dur > 0 ? blackLen / dur : 1;
  const size = `${info.width}x${info.height}`;
  const fpsText = `${fmt2(info.fps)} fps`;
  if (!(dur > 0)) problems.push('berkas tidak berisi frame: render ulang videonya');
  if (share > cfg.g0.maxBlackShare) {
    problems.push(`hitam ${fmt(blackLen)} dtk (${Math.round(share * 100)}% > ${Math.round(cfg.g0.maxBlackShare * 100)}%): cek render, frame kosong atau adegan belum termuat`);
  }
  if (expect && (info.width !== expect.w || info.height !== expect.h)) {
    problems.push(`ukuran ${size}, seharusnya ${expect.w}x${expect.h}: render ulang di ukuran itu`);
  }
  if (expect && expect.fps != null && Math.abs(info.fps - expect.fps) > cfg.g0.fpsTolerance) {
    problems.push(`${fpsText}, seharusnya ${fmt2(expect.fps)} fps: render ulang di fps itu`);
  }
  const value = `${size} @ ${fpsText}, ${fmt(dur)} dtk, hitam ${Math.round(share * 100)}%`;
  return gate('G0', 'Berkas sehat', problems.length > 0, cfg, value, problems.join('; '));
}

/** G2 dari segmen beku di tengah (diekspor untuk uji). */
export function freezeGate(freezes, cfg) {
  const max = cfg.g2.maxFreeze;
  const worst = freezes.reduce((a, f) => (!a || f.len > a.len ? f : a), null);
  if (!worst) return gate('G2', 'Tidak ada freeze di tengah', false, cfg, 'tidak ada freeze', '');
  const value = `freeze terlama ${fmt(worst.len)} dtk di ${fmt(worst.start)} dtk`;
  const failing = worst.len > max;
  // Bila pembulatan 1 desimal membuat keduanya sama ("0,8 > 0,8"), cetak 2 desimal.
  const same = fmt(worst.len) === fmt(max);
  const lenText = same ? fixed(worst.len, 2) : fmt(worst.len);
  const maxText = same ? fixed(max, 2) : fmt2(max);
  return gate('G2', 'Tidak ada freeze di tengah', failing, cfg, value,
    `freeze ${lenText} dtk > ${maxText} di ${fmt(worst.start)} dtk: tambah gerak atau potong bagian yang diam`);
}

function g3(duration, holdSeconds, chapters, cfg, opts) {
  const { holdMin, holdMax, lastChapterShareMax } = cfg.g3;
  const hi = Math.min(holdMax, opts.endHoldMax ?? holdMax);
  const problems = [];
  const range = `${fmt2(holdMin)}-${fmt2(hi)}`;
  // Klip sangat pendek: jangan menuntut hold yang mungkin tak muat; sebut rentangnya saja.
  const short = duration < SHORT_CLIP;
  const shortAdvice = `end hold yang diharapkan ${range} dtk (klip hanya ${fmt(duration)} dtk)`;
  let value;
  if (holdSeconds <= 0) {
    value = 'ekor tidak diam';
    problems.push(short ? shortAdvice : `tahan frame terakhir ${range} dtk agar akhir terasa selesai`);
  } else {
    value = `end hold ${fmt(holdSeconds)} dtk`;
    if (holdSeconds > hi) {
      problems.push(`end hold ${fmt(holdSeconds)} dtk > ${fmt2(hi)}: potong ekor atau tambah gerak di ${fmt(holdSeconds - hi)} dtk terakhir`);
    } else if (holdSeconds < holdMin) {
      problems.push(short ? shortAdvice
        : `end hold ${fmt(holdSeconds)} dtk < ${fmt2(holdMin)}: tahan frame terakhir sampai ${fmt2(holdMin)} dtk`);
    }
  }
  // Porsi bab terakhir hanya bermakna untuk bab eksplisit (--chapters). Bab sintetis (jendela tetap)
  // bukan bab sungguhan, dan bab dari scdet terlalu kasar pada video panjang.
  const last = chapters[chapters.length - 1];
  const judged = last && !last.synthetic && last.source !== 'scdet' && last.source !== 'synthetic';
  if (chapters.length > 1 && judged && duration > 0) {
    const share = (last.end - last.start) / duration;
    value += `, bab terakhir ${Math.round(share * 100)}%`;
    if (share > lastChapterShareMax) {
      problems.push(`bab terakhir ${Math.round(share * 100)}% durasi > ${Math.round(lastChapterShareMax * 100)}%: pecah atau persingkat bab penutup`);
    }
  }
  return gate('G3', 'Penutup (end hold)', problems.length > 0, cfg, value, problems.join('; '));
}

/**
 * G0, G2, G3 dari satu lintasan ffmpeg.
 * @returns {Promise<{gates: object[], holdSeconds: number}>}
 */
export async function videoHealthGates(path, info, chapters, cfg, opts = {}) {
  const duration = info.duration;
  const { freezes, blacks } = await detect(path, duration, cfg);
  // Beku yang berakhir di ujung klip adalah end hold, bukan freeze di tengah.
  const tail = freezes.filter((f) => f.end >= duration - 0.1);
  const mid = freezes.filter((f) => f.end < duration - 0.1);
  const holdSeconds = tail.reduce((a, f) => Math.max(a, Math.max(0, duration - f.start)), 0);
  return {
    gates: [
      g0(info, blacks, cfg, opts.expect ?? null),
      freezeGate(mid, cfg),
      g3(duration, holdSeconds, chapters, cfg, opts),
    ],
    holdSeconds,
  };
}
