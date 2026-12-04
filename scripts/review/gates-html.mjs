// Pemeriksa halaman (teks HTML, tanpa ffmpeg): L1 (sumber gerak tak deterministik) dan L3 (keseragaman tween).
import { gate } from './gate.mjs';

const pct = (x) => `${Math.round(x * 100)}%`;

/**
 * Hapus komentar JS (// dan block) dengan pemindai sadar-string, jadi `http://` di dalam string
 * tidak dianggap komentar. blankStrings=true juga mengosongkan isi string agar nama terlarang
 * di dalam literal tidak terhitung. Batas: literal regex yang memuat kutip tidak dikenali.
 */
function stripJs(src, blankStrings) {
  let out = '';
  for (let i = 0; i < src.length; ) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '/' && n === '/') {
      while (i < src.length && src[i] !== '\n') i++;
    } else if (c === '/' && n === '*') {
      const end = src.indexOf('*/', i + 2);
      i = end < 0 ? src.length : end + 2;
      out += ' ';
    } else if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1;
      out += blankStrings ? c + c : src.slice(i, j + 1);
      i = j + 1;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

const stripCss = (src) => src.replace(/\/\*[\s\S]*?\*\//g, ' ');

/** Pisahkan halaman jadi JS inline, CSS (blok <style> + atribut style), setelah komentar HTML dibuang. */
function parts(html) {
  const h = html.replace(/<!--[\s\S]*?-->/g, ' ');
  const js = [];
  const css = [];
  for (const m of h.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) js.push(m[1]);
  for (const m of h.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) css.push(m[1]);
  for (const m of h.matchAll(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) css.push(m[1] ?? m[2]);
  return { js: js.join('\n'), css: css.map(stripCss).join('\n') };
}

const L1_PATTERNS = [
  ['Math.random', /\bMath\s*\.\s*random\b/g, 'js'],
  ['Date.now', /\bDate\s*\.\s*now\b/g, 'js'],
  ['setTimeout', /\bsetTimeout\b/g, 'js'],
  ['setInterval', /\bsetInterval\b/g, 'js'],
  ['@keyframes', /@keyframes\b/g, 'css'],
  ['animation:', /(?<![\w-])animation(?:-name)?\s*:/g, 'css'],
];

function l1(html, cfg) {
  const { js, css } = parts(html);
  const code = { js: stripJs(js, true), css };
  const hits = L1_PATTERNS
    .map(([name, re, src]) => [name, (code[src].match(re) || []).length])
    .filter(([, n]) => n > 0);
  const starter = /\bwindow\s*\.\s*OPENER\b/.test(stripJs(js, true));
  const value = hits.length ? hits.map(([name, n]) => `${name} x${n}`).join(', ') : 'tidak ada sumber gerak tak deterministik';
  const advice = 'hapus Math.random/Date.now/setTimeout/setInterval dan @keyframes/animation CSS: semua gerak harus lewat timeline GSAP supaya seek dan render konsisten';
  const g = gate('L1', 'Gerak deterministik', hits.length > 0, cfg, value, advice);
  // Halaman non-starter (tanpa window.OPENER) tidak terikat kontrak seek: temuan hanya peringatan.
  if (!starter && g.status === 'FAIL') g.status = 'WARN';
  return g;
}

/** Baca satu nilai literal/ekspresi objek GSAP mulai dari idx sampai ',' atau '}' di kedalaman 0. */
function readToken(s, idx) {
  let depth = 0;
  let quote = null;
  let j = idx;
  for (; j < s.length; j++) {
    const c = s[j];
    if (quote) {
      if (c === '\\') j++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === '}' && depth === 0) break;
    else if (c === '}') depth--;
    else if (c === ',' && depth === 0) break;
  }
  return s.slice(idx, j);
}

/** Normalisasi token: buang spasi dan kutip luar; angka disamakan (".5" == "0.5"). */
function norm(tok) {
  const t = tok.trim().replace(/^(['"`])(.*)\1$/s, '$2').replace(/\s+/g, '');
  return t !== '' && Number.isFinite(Number(t)) ? String(Number(t)) : t;
}

function prop(win, name) {
  const m = new RegExp(`(?<![\\w$.])${name}\\s*:\\s*`).exec(win);
  if (m) return norm(readToken(win, m.index + m[0].length));
  // shorthand `{ease, ...}` / `{duration}`: nilai berasal dari variabel bernama sama.
  if (new RegExp(`[{,]\\s*${name}\\s*(?=[,}])`).test(win)) return name;
  return null;
}

/**
 * Ekstrak pasangan (duration, ease) dari tiap panggilan .to(/.from(/.fromTo(.
 * Jendela: <= cfg.l3.window karakter setelah pembuka, dipotong di pembuka tween berikutnya
 * agar tidak mencuri argumen panggilan lain. Aturan:
 *  - tanpa `duration:` eksplisit (default GSAP 0.5 dtk, bukan pilihan penulis) -> panggilan dilewati;
 *  - tanpa `ease:` -> dihitung memakai default GSAP "power1.out", dicatat sebagai itu;
 *  - fromTo: `duration:`/`ease:` pertama di jendela adalah milik objek vars kedua (objek from tidak memilikinya).
 */
function extractPairs(js, cfg) {
  const opener = /(?<!Array)\.(?:to|from|fromTo)\s*\(/g;
  const opens = [...js.matchAll(opener)];
  const pairs = [];
  opens.forEach((m, i) => {
    const start = m.index + m[0].length;
    const stop = Math.min(start + cfg.l3.window, opens[i + 1] ? opens[i + 1].index : Infinity);
    const win = js.slice(start, stop);
    const duration = prop(win, 'duration');
    if (duration == null) return;
    pairs.push({ duration, ease: prop(win, 'ease') ?? 'power1.out' });
  });
  return pairs;
}

function l3(html, cfg) {
  const { js } = parts(html);
  const pairs = extractPairs(stripJs(js, false), cfg);
  const title = 'Variasi tween';
  if (pairs.length < cfg.l3.minTweens) {
    return { id: 'L3', title, status: 'NA', value: `${pairs.length} tween, kurang dari ${cfg.l3.minTweens} untuk dinilai`, advice: '' };
  }
  const count = new Map();
  for (const p of pairs) {
    const k = `${p.duration}\u0000${p.ease}`;
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  const [topKey, top] = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
  const [d, e] = topKey.split('\u0000');
  const share = top / pairs.length;
  const value = `${pairs.length} tween, terbanyak durasi ${d}${Number.isFinite(Number(d)) ? ' dtk' : ''} + ease ${e} = ${pct(share)} (${top}/${pairs.length}), batas ${pct(cfg.l3.maxShare)}`;
  const advice = 'variasikan durasi dan ease antar tween (campur mis. power2.out, expo.out, back.out) supaya gerak tidak terasa seragam';
  return gate('L3', title, share > cfg.l3.maxShare, cfg, value, advice);
}

export function htmlGates(html, cfg) {
  return [l1(html, cfg), l3(html, cfg)];
}
