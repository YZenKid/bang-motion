// Estimasi gerak kamera global dari frame abu-abu kecil, lalu G6 (gerak kamera berarah per bab)
// dan G8 (ritme energi gerak). Frame dianalisis pada ANALYSIS_FPS, lebar ANALYSIS_W, tinggi
// mengikuti rasio asli (analysisSize), jadi video vertikal 9:16 tidak tergencet.
import { gate } from './gate.mjs';

export const ANALYSIS_FPS = 5;
export const ANALYSIS_W = 96;
const MAX_SAMPLES = 4000; // titik blok maksimum per evaluasi SAD (menjaga kecepatan pada frame tinggi)
const SCALE_STEP = 1.04; // skala uji dalam rentang [1/1,04; 1,04]

const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
const fmt2 = (n) => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',');
const pct = (n) => `${Math.round(n * 100)}%`;

/** Ukuran frame analisis: lebar 96, tinggi = round(96 * H / W) (minimal 1). */
export function analysisSize(width, height) {
  const w = ANALYSIS_W;
  const h = width > 0 && height > 0 ? Math.max(1, Math.round((w * height) / width)) : 54;
  return { w, h };
}

/** Titik sampel blok tengah (margin m), dijarangkan merata bila blok besar. */
function blockPoints(w, h, m) {
  const x0 = m, x1 = w - m, y0 = m, y1 = h - m;
  const area = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
  const step = Math.max(1, Math.ceil(Math.sqrt(area / MAX_SAMPLES)));
  const pts = [];
  for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) pts.push(y * w + x);
  return Int32Array.from(pts);
}

const ptsCache = new Map();
function cachedPoints(w, h, m) {
  const k = `${w}x${h}m${m}`;
  let p = ptsCache.get(k);
  if (!p) { p = blockPoints(w, h, m); ptsCache.set(k, p); }
  return p;
}

function sadShift(a, b, pts, off) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const d = b[p] - a[p - off];
    s += d < 0 ? -d : d;
  }
  return s;
}

/** SAD untuk model b(p) = a(c + (p - c - d) / s) dengan sampling bilinear dan koordinat dijepit. */
function sadScale(a, b, w, h, pts, dx, dy, s) {
  const cx = (w - 1) / 2, cy = (h - 1) / 2, inv = 1 / s;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const px = p % w, py = (p - px) / w;
    let x = cx + (px - cx - dx) * inv, y = cy + (py - cy - dy) * inv;
    if (x < 0) x = 0; else if (x > w - 1) x = w - 1;
    if (y < 0) y = 0; else if (y > h - 1) y = h - 1;
    const xi = Math.min(w - 2, Math.floor(x)), yi = Math.min(h - 2, Math.floor(y));
    const fx = x - xi, fy = y - yi, q = yi * w + xi;
    const top = a[q] + (a[q + 1] - a[q]) * fx;
    const bot = a[q + w] + (a[q + w + 1] - a[q + w]) * fx;
    const d = b[p] - (top + (bot - top) * fy);
    sum += d < 0 ? -d : d;
  }
  return sum;
}

/** Pencocokan sudut-sama (equiangular) untuk lembah SAD berbentuk V: offset di [-0,5; 0,5]. */
function subpixel(sl, s0, sr) {
  if (s0 <= 0) return 0; // cocok sempurna: tidak perlu penghalusan
  const denom = 2 * (Math.max(sl, sr) - s0);
  if (!(denom > 0)) return 0;
  return Math.max(-0.5, Math.min(0.5, (sl - sr) / denom));
}

/**
 * Gerak global dari frame `a` ke frame `b` (keduanya abu-abu w x h).
 *
 * Konvensi tanda: `b(x, y) ≈ a(x - dx, y - dy)`, yaitu (dx, dy) adalah perpindahan KONTEN gambar
 * dalam piksel frame kecil. dx > 0 = konten bergeser ke kanan (kamera pan ke kiri); dy > 0 =
 * konten bergeser ke bawah (kamera tilt ke atas). ds = ln(skala relatif) konten di sekitar pusat
 * frame: ds > 0 = konten membesar (zoom in / dolly in), ds < 0 = zoom out.
 *
 * Algoritme: blok tengah (margin `maxShift`), pencarian SAD penuh pada ±maxShift, lalu
 * penghalusan subpiksel sudut-sama per sumbu; pada translasi bulat terbaik diuji skala
 * pada rentang {1/1,04; 1; 1,04} (disampel tiap setengah langkah log: 5 titik, bilinear) dan ds
 * dihaluskan dengan cara yang sama. Bila SAD terbaik 0 (cocok sempurna) hasilnya bilangan bulat
 * tanpa penghalusan. Gerak > maxShift px per pasangan jenuh di ±maxShift (tetap terhitung berarah).
 */
export function estimateShift(a, b, w, h, maxShift = 6) {
  const m = Math.max(0, Math.min(maxShift, Math.floor((Math.min(w, h) - 2) / 2)));
  const pts = cachedPoints(w, h, m);
  if (!pts.length) return { dx: 0, dy: 0, ds: 0 };
  const side = 2 * m + 1;
  const sads = new Float64Array(side * side);
  let best = Infinity, bx = 0, by = 0;
  for (let dy = -m; dy <= m; dy++) {
    for (let dx = -m; dx <= m; dx++) {
      const s = sadShift(a, b, pts, dy * w + dx);
      sads[(dy + m) * side + (dx + m)] = s;
      // Seri: pilih yang paling dekat ke nol agar bidang datar tidak memberi gerak palsu.
      if (s < best || (s === best && Math.abs(dx) + Math.abs(dy) < Math.abs(bx) + Math.abs(by))) {
        best = s; bx = dx; by = dy;
      }
    }
  }
  const at = (dx, dy) => sads[(dy + m) * side + (dx + m)];
  let dxF = bx, dyF = by;
  if (Math.abs(bx) < m) dxF += subpixel(at(bx - 1, by), best, at(bx + 1, by));
  if (Math.abs(by) < m) dyF += subpixel(at(bx, by - 1), best, at(bx, by + 1));

  let ds = 0;
  if (best > 0) {
    // Rentang {1/1,04; 1; 1,04} disampel tiap setengah langkah log agar lembah V bisa dihaluskan
    // di mana pun minimumnya (tiga titik saja menggandakan estimasi zoom ~2 %/pasang).
    const step = Math.log(SCALE_STEP) / 2;
    const ks = [-2, -1, 0, 1, 2];
    const ss = ks.map((k) => sadScale(a, b, w, h, pts, bx, by, Math.exp(k * step)));
    let j = 2;
    for (let i = 0; i < ss.length; i++) if (ss[i] < ss[j]) j = i;
    ds = ks[j] * step;
    if (j > 0 && j < ss.length - 1) ds += subpixel(ss[j - 1], ss[j], ss[j + 1]) * step;
  }
  return { dx: dxF, dy: dyF, ds };
}

/**
 * Gerak per pasangan frame berurutan.
 * Pasangan i merentang [i/fps, (i+1)/fps]; `t` = titik tengahnya. Pasangan yang memuat titik potong
 * adegan beserta satu pasangan di kiri-kanannya dibuang. `energy` = rata-rata |selisih| piksel.
 * Tambahan: `fx = dx / w`, `fy = dy / h` (pecahan ukuran frame) agar gerbang tak perlu tahu w, h.
 */
export function analyzeMotion(frames, w, h, fps, cuts) {
  const n = Math.max(0, (frames?.length ?? 0) - 1);
  const drop = new Set();
  for (const c of cuts || []) {
    for (let i = 0; i < n; i++) {
      if (i / fps < c && c <= (i + 1) / fps) { drop.add(i - 1); drop.add(i); drop.add(i + 1); }
    }
  }
  const pairs = [];
  const size = w * h;
  for (let i = 0; i < n; i++) {
    if (drop.has(i)) continue;
    const a = frames[i], b = frames[i + 1];
    let e = 0;
    for (let p = 0; p < size; p++) { const d = a[p] - b[p]; e += d < 0 ? -d : d; }
    const { dx, dy, ds } = estimateShift(a, b, w, h);
    pairs.push({ t: (i + 0.5) / fps, dx, dy, ds, energy: size ? e / size : 0, fx: dx / w, fy: dy / h });
  }
  return { pairs };
}

function inferFps(pairs) {
  let dt = Infinity;
  for (let i = 1; i < pairs.length; i++) {
    const d = pairs[i].t - pairs[i - 1].t;
    if (d > 1e-6 && d < dt) dt = d;
  }
  return Number.isFinite(dt) ? 1 / dt : ANALYSIS_FPS;
}

/** Satu komponen gerak berarah cukup jauh: |Σ| >= thr dan |Σ| >= directionality * Σ|·|. */
function directed(vals, thr, directionality) {
  let s = 0, abs = 0;
  for (const v of vals) { s += v; abs += Math.abs(v); }
  return abs > 0 && Math.abs(s) >= thr && Math.abs(s) >= directionality * abs;
}

/** Komponen gerak sebuah jendela: fx, fy (pecahan bingkai) dan ds (log skala) per pasangan. */
function components(win) {
  return {
    fx: win.map((p) => p.fx ?? p.dx / ANALYSIS_W),
    fy: win.map((p) => p.fy ?? p.dy / 54), // pasangan tanpa fx/fy: anggap 96x54
    ds: win.map((p) => p.ds),
  };
}

function windowQualifies(win, c) {
  const { fx, fy, ds } = components(win);
  const thr = c.minShiftPct / 100;
  return directed(fx, thr, c.directionality) || directed(fy, thr, c.directionality)
    || directed(ds, c.minLogScale, c.directionality);
}

/**
 * Jendela geser `g6.windowSec` atas pasangan berurutan (dipakai bersama oleh G6 dan windowKinds):
 * jendela tidak boleh merentang celah pasangan yang dibuang; bila pasangan lebih sedikit dari satu
 * jendela, seluruhnya dinilai sebagai satu jendela. Tanpa pasangan -> [].
 */
function slidingWindows(pairs, c, fps) {
  if (!pairs.length) return [];
  const L = Math.max(1, Math.round(c.windowSec * fps));
  const span = (L - 1) / fps + 0.5 / fps;
  const wins = [];
  for (let k = 0; k + L <= pairs.length; k++) {
    const win = pairs.slice(k, k + L);
    if (win[L - 1].t - win[0].t <= span) wins.push(win);
  }
  if (!wins.length) wins.push(pairs);
  return wins;
}

/** Pangsa jendela berkualitas dalam satu bab; null bila bab tak punya pasangan. */
function chapterShare(pairs, ch, c, fps) {
  const inCh = pairs.filter((p) => p.t >= ch.start && p.t < ch.end);
  if (!inCh.length) return null;
  const wins = slidingWindows(inCh, c, fps);
  const good = wins.filter((win) => windowQualifies(win, c)).length;
  return good / wins.length;
}

/**
 * Jenis gerak per jendela G6 (jendela dan celah persis sama, atas seluruh pasangan):
 * `zoom` bila komponen skala berarah lolos; selain itu `sweep` bila translasi berarah lolos;
 * selain itu `breath` bila Σ|fx|+Σ|fy| >= g7.breathMinAbsFactor × minShiftPct/100 atau
 * Σ|ds| >= g7.breathMinAbsFactor × minLogScale (gerak ada tapi tanpa arah); selain itu `still`.
 * `t` = titik tengah jendela (rata-rata t pasangan pertama dan terakhir).
 * @returns {{t:number, kind:'sweep'|'zoom'|'breath'|'still'}[]}
 */
export function windowKinds(pairs, cfg) {
  const c = cfg.g6;
  const factor = cfg.g7.breathMinAbsFactor;
  const thr = c.minShiftPct / 100;
  const out = [];
  for (const win of slidingWindows(pairs || [], c, inferFps(pairs || []))) {
    const { fx, fy, ds } = components(win);
    const abs = (v) => v.reduce((s, x) => s + Math.abs(x), 0);
    let kind;
    if (directed(ds, c.minLogScale, c.directionality)) kind = 'zoom';
    else if (directed(fx, thr, c.directionality) || directed(fy, thr, c.directionality)) kind = 'sweep';
    else if (abs(fx) + abs(fy) >= factor * thr || abs(ds) >= factor * c.minLogScale) kind = 'breath';
    else kind = 'still';
    out.push({ t: (win[0].t + win[win.length - 1].t) / 2, kind });
  }
  return out;
}

/**
 * Bab untuk G6 saja: end hold [duration − holdSeconds, duration] dikeluarkan. Bab yang mulai di dalam
 * hold dibuang; bab yang menimpanya dipotong; bab hasil potong yang lebih pendek dari minLen digabung
 * ke bab sebelumnya (atau ke bab berikutnya bila ia bab pertama) dan ditandai `merged: true`.
 * Tanpa hold, atau bila hold menutupi seluruh video, bab dikembalikan apa adanya (`excluded: false`).
 * @returns {{list: object[], excluded: boolean}}
 */
function chaptersWithoutHold(chapters, holdSeconds, duration, minLen) {
  const list = (chapters || []).map((ch) => ({ ...ch }));
  const asIs = { list, excluded: false };
  if (!(holdSeconds > 0) || !(duration > 0)) return asIs;
  const cut = duration - holdSeconds;
  if (!(cut > 0)) return asIs;
  const kept = [];
  for (const ch of list) {
    if (ch.start >= cut) continue;
    if (ch.end > cut) kept.push({ ...ch, end: cut, trimmed: true });
    else kept.push(ch);
  }
  if (!kept.length) return asIs;
  const out = [];
  for (let i = 0; i < kept.length; i++) {
    const ch = kept[i];
    const short = ch.trimmed && ch.end - ch.start < minLen;
    delete ch.trimmed;
    // Bab yang terpotong di cut selalu bab terakhir yang disimpan: bab setelahnya mulai ≥ cut dan
    // sudah dibuang, jadi tidak ada bab berikutnya yang bisa menerima gabungan ke depan.
    if (short && out.length) {
      out[out.length - 1] = { ...out[out.length - 1], end: ch.end, merged: true };
    } else {
      out.push(ch);
    }
  }
  return { list: out, excluded: true };
}

/**
 * G6: gerak kamera berarah per bab. End hold (`o.holdSeconds`, butuh `o.duration`) tidak dinilai.
 * FAIL bila bab diam ≥ maxStillShare × n **dan** ≥ min(minStillChapters, n).
 * @returns {{gate: object, perChapter: {start:number,end:number,moves:boolean,windowShare:number,merged?:true}[]}}
 */
export function cameraGate(pairs, chapters, cfg, o = {}) {
  const id = 'G6', title = 'Gerak kamera berarah per bab';
  if (o.cameraOff) {
    return { gate: { id, title, status: 'NA', value: 'kamera dinyatakan nonaktif', advice: '' }, perChapter: [] };
  }
  const c = cfg.g6;
  const fps = inferFps(pairs || []);
  const { list: judged, excluded } = chaptersWithoutHold(chapters, o.holdSeconds, o.duration, cfg.chapters.minLen);
  const perChapter = [];
  for (const ch of judged) {
    const share = chapterShare(pairs || [], ch, c, fps);
    if (share == null) continue;
    const row = { start: ch.start, end: ch.end, moves: share >= c.minWindowShare, windowShare: share };
    if (ch.merged) row.merged = true;
    perChapter.push(row);
  }
  if (!perChapter.length) {
    return {
      gate: { id, title, status: 'NA', value: 'klip terlalu pendek untuk menilai gerak kamera', advice: '' },
      perChapter,
    };
  }
  const still = perChapter.filter((p) => !p.moves);
  const n = perChapter.length;
  const failing = still.length >= c.maxStillShare * n && still.length >= Math.min(c.minStillChapters, n);
  const value = `bab bergerak ${n - still.length}/${n}`
    + ` (jendela berarah ${perChapter.map((p) => pct(p.windowShare)).join(', ')})`
    + (excluded ? `; end hold ${fmt(o.holdSeconds)} dtk tidak dinilai` : '');
  const where = still.map((p) => `${fmt(p.start)}–${fmt(p.end)} dtk`).join(', ');
  const advice = `kamera cuma diam/napas di bab ${where}: beri sapuan, tilt atau zoom searah`
    + ` (≥ ${fmt2(c.minShiftPct)}% bingkai atau ≥ ${fmt2(c.minLogScale)} log-skala per ${fmt2(c.windowSec)} dtk)`
    + ` di minimal ${pct(c.minWindowShare)} durasi tiap bab`;
  return { gate: gate(id, title, failing, cfg, value, advice), perChapter };
}

/**
 * G8: ritme = koefisien variasi (std/mean) energi gerak per detik.
 * Detik tanpa pasangan (mis. di sekitar potongan adegan) dilewati. Mean 0 → FAIL "datar" tanpa NaN.
 * Hasil memuat `cv` (angka, atau null bila tidak terukur).
 */
export function rhythmGate(pairs, cuts, duration, cfg) {
  const id = 'G8', title = 'Ritme energi gerak';
  const min = cfg.g8.minEnergyCv;
  const sums = new Map();
  for (const p of pairs || []) {
    const s = Math.floor(p.t);
    if (duration > 0 && p.t > duration) continue;
    const b = sums.get(s) || { e: 0, n: 0 };
    b.e += p.energy; b.n += 1;
    sums.set(s, b);
  }
  const per = [...sums.values()].map((b) => b.e / b.n);
  const shots = (cuts || []).filter((t) => t > 0 && (!(duration > 0) || t < duration)).length + 1;
  const shotText = `${shots} shot`;
  if (!per.length) {
    return { id, title, status: 'NA', value: `tidak ada pasangan frame untuk diukur (${shotText})`, advice: '', cv: null };
  }
  const mean = per.reduce((a, b) => a + b, 0) / per.length;
  if (!(mean > 0)) {
    return {
      ...gate(id, title, true, cfg, `datar: tak ada energi gerak (${shotText})`,
        'video diam total: tambah gerak (kamera, elemen masuk/keluar, potongan) dengan tempo naik-turun'),
      cv: 0,
    };
  }
  if (per.length < 2) {
    return { id, title, status: 'NA', value: `klip terlalu pendek untuk menilai ritme (${shotText})`, advice: '', cv: null };
  }
  const sd = Math.sqrt(per.reduce((a, v) => a + (v - mean) ** 2, 0) / per.length);
  const cv = sd / mean;
  const value = `CV energi ${fmt2(cv)} (${per.length} dtk, ${shotText})`;
  const advice = `energi gerak terlalu rata (CV ${fmt2(cv)} < ${fmt2(min)}): selingi momen cepat dengan jeda/tahan,`
    + ' ubah tempo antarbab';
  return { ...gate(id, title, cv < min, cfg, value, advice), cv };
}
