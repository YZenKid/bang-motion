// Pembagian bab untuk scripts/review.mjs: titik potong adegan (scdet) lalu batas bab.
import { run, ReviewError } from './ffmpeg.mjs';

/** Detik titik potong adegan dari filter scdet (diurutkan, tanpa duplikat). */
export async function sceneCuts(path, cfg) {
  void cfg;
  const r = await run('ffmpeg', [
    '-hide_banner', '-nostdin', '-i', path, '-an',
    '-vf', 'scdet=threshold=10:sc_pass=1', '-f', 'null', '-',
  ]);
  if (r.code !== 0) {
    throw new ReviewError(`Gagal mendeteksi potongan adegan ${path}: ${String(r.stderr).trim().split('\n').pop()}`);
  }
  const cuts = [];
  for (const m of String(r.stderr).matchAll(/lavfi\.scd\.time:\s*(-?[\d.]+)/g)) {
    const t = Number(m[1]);
    if (Number.isFinite(t) && t > 0) cuts.push(t);
  }
  return [...new Set(cuts)].sort((a, b) => a - b);
}

function toChapters(starts, duration, source) {
  return starts.map((s, i) => {
    const ch = { start: s, end: i + 1 < starts.length ? starts[i + 1] : duration, source };
    if (source === 'synthetic') ch.synthetic = true;
    return ch;
  });
}

/**
 * Batas bab (fungsi murni). Tiap bab membawa `source`: 'explicit' | 'scdet' | 'synthetic'.
 * - `explicit` (mis. dari --chapters) dipakai apa adanya; bab pertama selalu mulai di 0.
 * - selain itu, cut diterima bila >= minLen dari batas sebelumnya dan dari akhir klip.
 * - tanpa cut yang diterima: jendela tetap `fallbackWindow`; ekor < minLen digabung ke bab sebelumnya.
 *   Bab dari jendela tetap ditandai `synthetic: true` (bukan bab sungguhan; G3 tidak menilai porsinya).
 * G3 menilai porsi bab terakhir hanya untuk bab eksplisit: bab scdet kasar pada video panjang.
 */
export function chapterBounds(duration, cuts, explicit, cfg) {
  const { minLen, fallbackWindow } = cfg.chapters;
  const dur = Math.max(0, Number(duration) || 0);
  if (explicit && explicit.length) {
    const pts = [...new Set([0, ...explicit.filter((t) => t > 0 && t < dur)])].sort((a, b) => a - b);
    return toChapters(pts, dur, 'explicit');
  }
  const starts = [0];
  for (const c of [...(cuts || [])].sort((a, b) => a - b)) {
    if (c - starts[starts.length - 1] >= minLen && dur - c >= minLen) starts.push(c);
  }
  let synthetic = false;
  if (starts.length === 1 && fallbackWindow > 0) {
    for (let t = fallbackWindow; dur - t >= minLen; t += fallbackWindow) starts.push(t);
    synthetic = starts.length > 1;
  }
  return toChapters(starts, dur, synthetic ? 'synthetic' : 'scdet');
}
