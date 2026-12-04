// Gerbang kesehatan video: G0 (berkas/ukuran/hitam), G2 (freeze di tengah), G3 (end hold + bab terakhir).
import { run, ReviewError } from './ffmpeg.mjs';

const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
const fmt2 = (n) => String(Math.round(n * 100) / 100).replace('.', ',');

function status(id, failing, cfg) {
  if (!failing) return 'PASS';
  return cfg.severity?.[id] === 'warn' ? 'WARN' : 'FAIL';
}

function gate(id, title, failing, cfg, value, advice) {
  return { id, title, status: status(id, failing, cfg), value, advice: failing ? advice : '' };
}

/** Satu lintasan freezedetect + blackdetect; mengembalikan segmen beku dan segmen hitam. */
async function detect(path, duration) {
  const r = await run('ffmpeg', [
    '-hide_banner', '-nostdin', '-i', path, '-an',
    '-vf', 'freezedetect=n=-60dB:d=0.25,blackdetect=d=0.5:pix_th=0.1',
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
  if (!(dur > 0)) problems.push({ v: 'durasi 0', a: 'berkas tidak berisi frame: render ulang videonya' });
  if (share > cfg.g0.maxBlackShare) {
    problems.push({
      v: `hitam ${Math.round(share * 100)}%`,
      a: `hitam ${fmt(blackLen)} dtk (${Math.round(share * 100)}% > ${Math.round(cfg.g0.maxBlackShare * 100)}%): cek render, frame kosong atau adegan belum termuat`,
    });
  }
  if (expect && (info.width !== expect.w || info.height !== expect.h)) {
    problems.push({
      v: `ukuran ${size}`,
      a: `ukuran ${size}, seharusnya ${expect.w}x${expect.h}: render ulang di ukuran itu`,
    });
  }
  if (expect && expect.fps != null && Math.abs(info.fps - expect.fps) > cfg.g0.fpsTolerance) {
    problems.push({
      v: fpsText,
      a: `${fpsText}, seharusnya ${fmt2(expect.fps)} fps: render ulang di fps itu`,
    });
  }
  const value = `${size} @ ${fpsText}, ${fmt(dur)} dtk, hitam ${Math.round(share * 100)}%`;
  return gate('G0', 'Berkas sehat', problems.length > 0, cfg, value, problems.map((p) => p.a).join('; '));
}

function g2(freezes, cfg) {
  const max = cfg.g2.maxFreeze;
  const worst = freezes.reduce((a, f) => (!a || f.len > a.len ? f : a), null);
  if (!worst) return gate('G2', 'Tidak ada freeze di tengah', false, cfg, 'tidak ada freeze', '');
  const value = `freeze terlama ${fmt(worst.len)} dtk di ${fmt(worst.start)} dtk`;
  const failing = worst.len > max;
  return gate('G2', 'Tidak ada freeze di tengah', failing, cfg, value,
    `freeze ${fmt(worst.len)} dtk > ${fmt2(max)} di ${fmt(worst.start)} dtk: tambah gerak atau potong bagian yang diam`);
}

function g3(duration, holdSeconds, chapters, cfg, opts) {
  const { holdMin, holdMax, lastChapterShareMax } = cfg.g3;
  const hi = Math.min(holdMax, opts.endHoldMax ?? holdMax);
  const problems = [];
  let value;
  if (holdSeconds <= 0) {
    value = 'ekor tidak diam';
    problems.push(`ekor tidak diam: tahan frame terakhir ${fmt2(holdMin)}-${fmt2(hi)} dtk agar akhir terasa selesai`);
  } else {
    value = `end hold ${fmt(holdSeconds)} dtk`;
    if (holdSeconds > hi) {
      problems.push(`end hold ${fmt(holdSeconds)} dtk > ${fmt2(hi)}: potong ekor atau tambah gerak di ${fmt(holdSeconds - hi)} dtk terakhir`);
    } else if (holdSeconds < holdMin) {
      problems.push(`end hold ${fmt(holdSeconds)} dtk < ${fmt2(holdMin)}: tahan frame terakhir sampai ${fmt2(holdMin)} dtk`);
    }
  }
  // Satu bab saja berarti tidak ada pembagian; share 100% tidak bermakna.
  if (chapters.length > 1 && duration > 0) {
    const last = chapters[chapters.length - 1];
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
  const { freezes, blacks } = await detect(path, duration);
  // Beku yang berakhir di ujung klip adalah end hold, bukan freeze di tengah.
  const tail = freezes.filter((f) => f.end >= duration - 0.1);
  const mid = freezes.filter((f) => f.end < duration - 0.1);
  const holdSeconds = tail.reduce((a, f) => Math.max(a, Math.max(0, duration - f.start)), 0);
  return {
    gates: [
      g0(info, blacks, cfg, opts.expect ?? null),
      g2(mid, cfg),
      g3(duration, holdSeconds, chapters, cfg, opts),
    ],
    holdSeconds,
  };
}
