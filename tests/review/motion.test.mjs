import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateShift, analyzeMotion, cameraGate, rhythmGate, analysisSize, ANALYSIS_FPS,
} from '../../scripts/review/motion.mjs';
import { ffprobeInfo, grayFrames, loadDefaults } from '../../scripts/review/ffmpeg.mjs';
import { makeClip } from './fixtures.mjs';

// Uji logika deteksi dengan severity 'fail' tetap; default kalibrasi Task 7 menurunkan
// severity gerbang ini jadi 'warn' (references/review.md), yang diuji terpisah.
const base = loadDefaults();
const cfg = { ...base, severity: { ...base.severity, G8: 'fail' } };

/** Frame bertekstur halus deterministik (bukan derau per piksel, agar SAD punya lembah jelas). */
function texture(w, h, ox = 0, oy = 0) {
  const f = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const X = x - ox, Y = y - oy;
      f[y * w + x] = Math.round(128 + 50 * Math.sin(X * 0.31 + Y * 0.07) + 40 * Math.cos(Y * 0.23 - X * 0.11)
        + 20 * Math.sin((X + Y) * 0.53));
    }
  }
  return f;
}

async function motionOf(name, spec) {
  const p = await makeClip(name, spec);
  const info = await ffprobeInfo(p);
  const { w, h } = analysisSize(info.width, info.height);
  const frames = await grayFrames(p, { fps: ANALYSIS_FPS, w, h });
  const { pairs } = analyzeMotion(frames, w, h, ANALYSIS_FPS, []);
  return { pairs, info, w, h };
}

test('estimateShift: frame digeser tepat 3 px → |dx| = 3, dy = 0', () => {
  const w = 96, h = 54;
  const a = texture(w, h), b = texture(w, h, 3, 0);
  const r = estimateShift(a, b, w, h);
  assert.equal(Math.abs(r.dx), 3);
  assert.equal(r.dy, 0);
  assert.equal(r.dx, 3, 'konten bergeser ke kanan → dx positif');
});

test('estimateShift: frame identik → nol', () => {
  const a = texture(96, 54);
  const r = estimateShift(a, a, 96, 54);
  assert.deepEqual([r.dx, r.dy, r.ds], [0, 0, 0]);
});

test('estimateShift: zoom 2 %/pasang → ds ≈ ln(1,02); pan 0,4 px subpiksel', () => {
  const w = 96, h = 54, cx = (w - 1) / 2, cy = (h - 1) / 2;
  const zoomed = (s) => {
    const f = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = cx + (x - cx) / s, Y = cy + (y - cy) / s;
      f[y * w + x] = Math.round(128 + 50 * Math.sin(X * 0.31 + Y * 0.07) + 40 * Math.cos(Y * 0.23 - X * 0.11)
        + 20 * Math.sin((X + Y) * 0.53));
    }
    return f;
  };
  const z = estimateShift(zoomed(1), zoomed(1.02), w, h);
  assert.ok(Math.abs(z.ds - Math.log(1.02)) < 0.004, `ds ${z.ds}`);
  const p = estimateShift(texture(w, h), texture(w, h, 0.4, 0), w, h);
  assert.ok(Math.abs(p.dx - 0.4) < 0.05, `dx ${p.dx}`);
});

test('analysisSize: lebar 96, tinggi mengikuti rasio asli', () => {
  assert.deepEqual(analysisSize(1920, 1080), { w: 96, h: 54 });
  assert.deepEqual(analysisSize(360, 640), { w: 96, h: 171 });
});

test('G6: sweep 8 dtk (1 bab) → PASS', async () => {
  const { pairs, info } = await motionOf('m-sweep8', { seconds: 8, video: 'sweep', audio: null });
  const r = cameraGate(pairs, [{ start: 0, end: info.duration }], cfg, { cameraOff: false });
  assert.equal(r.gate.status, 'PASS', r.gate.value);
  assert.equal(r.perChapter[0].moves, true);
});

test('G6: breath 8 dtk → FAIL', async () => {
  const { pairs, info } = await motionOf('m-breath8', { seconds: 8, video: 'breath', audio: null });
  const r = cameraGate(pairs, [{ start: 0, end: info.duration }], cfg, { cameraOff: false });
  assert.equal(r.gate.status, 'FAIL', r.gate.value);
  assert.ok(r.gate.advice.length > 0);
});

test('G6: static 8 dtk → FAIL', async () => {
  const { pairs, info } = await motionOf('m-static8', { seconds: 8, video: 'static', audio: null });
  const r = cameraGate(pairs, [{ start: 0, end: info.duration }], cfg, { cameraOff: false });
  assert.equal(r.gate.status, 'FAIL', r.gate.value);
});

// v1.22 aturan dua bab: 1 dari 2 bab diam tidak lagi otomatis FAIL (butuh ≥ g6.minStillChapters bab diam).
test('G6: sweep-then-static 2 bab → PASS (1/2); 3 bab dengan 2 bergerak → PASS', async () => {
  const { pairs } = await motionOf('m-sts12', { seconds: 12, video: 'sweep-then-static', audio: null });
  const two = cameraGate(pairs, [{ start: 0, end: 6 }, { start: 6, end: 12 }], cfg, { cameraOff: false });
  assert.equal(two.gate.status, 'PASS', two.gate.value);
  assert.deepEqual(two.perChapter.map((c) => c.moves), [true, false]);
  const three = cameraGate(pairs, [{ start: 0, end: 3 }, { start: 3, end: 6 }, { start: 6, end: 12 }], cfg,
    { cameraOff: false });
  assert.equal(three.gate.status, 'PASS', three.gate.value);
  assert.deepEqual(three.perChapter.map((c) => c.moves), [true, true, false]);
});

test('G6: cameraOff → NA dengan pesan', async () => {
  const { pairs, info } = await motionOf('m-static8', { seconds: 8, video: 'static', audio: null });
  const r = cameraGate(pairs, [{ start: 0, end: info.duration }], cfg, { cameraOff: true });
  assert.equal(r.gate.status, 'NA');
  assert.match(r.gate.value, /kamera dinyatakan nonaktif/);
});

test('G6: vertikal 360x640 sweep → PASS', async () => {
  const { pairs, info, w, h } = await motionOf('m-vert-sweep', { seconds: 8, video: 'sweep', w: 360, h: 640, audio: null });
  assert.deepEqual([w, h], [96, 171]);
  const r = cameraGate(pairs, [{ start: 0, end: info.duration }], cfg, { cameraOff: false });
  assert.equal(r.gate.status, 'PASS', r.gate.value);
});

test('G6: klip sangat pendek tidak crash', async () => {
  const { pairs, info } = await motionOf('m-short', { seconds: 0.5, video: 'sweep', audio: null });
  const r = cameraGate(pairs, [{ start: 0, end: info.duration }], cfg, { cameraOff: false });
  assert.ok(['PASS', 'FAIL', 'NA'].includes(r.gate.status));
  const g = rhythmGate(pairs, [], info.duration, cfg);
  assert.ok(['PASS', 'FAIL', 'NA'].includes(g.status));
  // Nol frame / satu frame
  assert.deepEqual(analyzeMotion([], 96, 54, 5, []).pairs, []);
  assert.deepEqual(analyzeMotion([new Uint8Array(96 * 54)], 96, 54, 5, []).pairs, []);
  assert.equal(cameraGate([], [{ start: 0, end: 0.1 }], cfg, { cameraOff: false }).gate.status, 'NA');
});

test('analyzeMotion: pasangan di sekitar titik potong dibuang', () => {
  const fr = Array.from({ length: 11 }, () => texture(96, 54));
  const all = analyzeMotion(fr, 96, 54, 5, []).pairs;
  assert.equal(all.length, 10);
  // Potongan di 1,1 dtk berada di pasangan 5 (1,0–1,2 dtk) → buang 4, 5, 6.
  const cut = analyzeMotion(fr, 96, 54, 5, [1.1]).pairs;
  assert.equal(cut.length, 7);
  assert.ok(cut.every((p) => p.t < 0.8 || p.t > 1.4), cut.map((p) => p.t).join(','));
});

/**
 * Pasangan sintetis 5 fps: tiap segmen {from, to, moving}; bergerak = geser searah 1% bingkai per pasangan
 * (5% per jendela 1 dtk, jauh di atas minShiftPct 2%), diam = nol.
 */
function synthPairs(segments, fps = 5) {
  const pairs = [];
  for (const s of segments) {
    for (let i = Math.round(s.from * fps); i < Math.round(s.to * fps); i++) {
      const fx = s.moving ? 0.01 : 0;
      pairs.push({ t: (i + 0.5) / fps, dx: fx * 96, dy: 0, ds: 0, energy: s.moving ? 1 : 0, fx, fy: 0 });
    }
  }
  return pairs;
}

/** n bab 10 dtk; `moving[i]` menentukan bab ke-i bergerak atau diam. */
function chaptersOf(moving) {
  const pairs = synthPairs(moving.map((m, i) => ({ from: i * 10, to: (i + 1) * 10, moving: m })));
  const chapters = moving.map((_, i) => ({ start: i * 10, end: (i + 1) * 10 }));
  return { pairs, chapters };
}

test('G6: hold dikeluarkan dari bab terakhir (sisa < minLen digabung ke bab sebelumnya)', () => {
  const pairs = synthPairs([{ from: 0, to: 10, moving: true }, { from: 10, to: 13, moving: false }]);
  const chapters = [{ start: 0, end: 10 }, { start: 10, end: 13 }];
  const before = cameraGate(pairs, chapters, cfg, { cameraOff: false });
  assert.equal(before.perChapter.length, 2);
  const r = cameraGate(pairs, chapters, cfg, { cameraOff: false, holdSeconds: 1, duration: 13 });
  assert.equal(r.perChapter.length, 1, JSON.stringify(r.perChapter));
  assert.equal(r.perChapter[0].start, 0);
  assert.equal(r.perChapter[0].end, 12);
  assert.equal(r.perChapter[0].merged, true);
  assert.equal(r.gate.status, 'PASS', r.gate.value);
});

test('G6: bab pertama terpotong pendek tetap dinilai, tidak digabung ke bab yang belum ada', () => {
  const pairs = synthPairs([{ from: 0, to: 3.5, moving: true }]);
  const r = cameraGate(pairs, [{ start: 0, end: 3.5 }], cfg, { cameraOff: false, holdSeconds: 1, duration: 3.5 });
  assert.deepEqual(r.perChapter.map((c) => [c.start, c.end, Boolean(c.merged)]), [[0, 2.5, false]]);
});

test('G6: bab terakhir terpotong pendek digabung ke bab sebelumnya; bab tetap urut tanpa tumpang tindih', () => {
  const pairs = synthPairs([{ from: 0, to: 10, moving: true }, { from: 10, to: 13, moving: false }]);
  const chapters = [{ start: 0, end: 10 }, { start: 10, end: 13 }];
  const r = cameraGate(pairs, chapters, cfg, { cameraOff: false, holdSeconds: 1, duration: 13 });
  assert.deepEqual(r.perChapter.map((c) => [c.start, c.end, Boolean(c.merged)]), [[0, 12, true]]);
  for (let i = 1; i < r.perChapter.length; i++) {
    assert.ok(r.perChapter[i].start >= r.perChapter[i - 1].end, 'bab tidak saling menimpa');
  }
});

test('G6: bab yang mulai di dalam hold dibuang; bab sisa ≥ minLen tidak digabung', () => {
  const pairs = synthPairs([{ from: 0, to: 10, moving: true }, { from: 10, to: 20, moving: true },
    { from: 20, to: 22, moving: false }]);
  const chapters = [{ start: 0, end: 10 }, { start: 10, end: 19.5 }, { start: 19.5, end: 22 }];
  const r = cameraGate(pairs, chapters, cfg, { cameraOff: false, holdSeconds: 3, duration: 22 });
  assert.deepEqual(r.perChapter.map((c) => [c.start, c.end, Boolean(c.merged)]), [[0, 10, false], [10, 19, false]]);
  assert.equal(r.gate.status, 'PASS', r.gate.value);
});

test('G6: hold menutupi seluruh video → bab tidak dipangkas (tidak jadi NA diam-diam)', () => {
  const pairs = synthPairs([{ from: 0, to: 8, moving: false }]);
  const r = cameraGate(pairs, [{ start: 0, end: 8 }], cfg, { cameraOff: false, holdSeconds: 8, duration: 8 });
  assert.equal(r.gate.status, 'FAIL', r.gate.value);
  assert.equal(r.perChapter.length, 1);
});

test('G6: satu dari dua bab diam tidak otomatis FAIL', () => {
  const { pairs, chapters } = chaptersOf([true, false]);
  const r = cameraGate(pairs, chapters, cfg, { cameraOff: false });
  assert.equal(r.gate.status, 'PASS', r.gate.value);
  assert.match(r.gate.value, /1\/2/);
});

test('G6: dua dari dua bab diam FAIL', () => {
  const { pairs, chapters } = chaptersOf([false, false]);
  assert.equal(cameraGate(pairs, chapters, cfg, { cameraOff: false }).gate.status, 'FAIL');
});

test('G6: satu dari satu bab diam FAIL', () => {
  const { pairs, chapters } = chaptersOf([false]);
  assert.equal(cameraGate(pairs, chapters, cfg, { cameraOff: false }).gate.status, 'FAIL');
});

test('G6: dua dari tiga bab diam FAIL', () => {
  const { pairs, chapters } = chaptersOf([true, false, false]);
  assert.equal(cameraGate(pairs, chapters, cfg, { cameraOff: false }).gate.status, 'FAIL');
});

test('G6: satu dari tiga bab diam PASS', () => {
  const { pairs, chapters } = chaptersOf([false, true, true]);
  assert.equal(cameraGate(pairs, chapters, cfg, { cameraOff: false }).gate.status, 'PASS');
});

test('G6: tanpa holdSeconds bab tidak dipangkas (perilaku lama)', () => {
  const pairs = synthPairs([{ from: 0, to: 10, moving: true }, { from: 10, to: 13, moving: false }]);
  const chapters = [{ start: 0, end: 10 }, { start: 10, end: 13 }];
  const r = cameraGate(pairs, chapters, cfg, { cameraOff: false, duration: 13 });
  assert.deepEqual(r.perChapter.map((c) => [c.start, c.end, Boolean(c.merged)]), [[0, 10, false], [10, 13, false]]);
});

test('G8: static → FAIL "datar" tanpa NaN', async () => {
  const { pairs, info } = await motionOf('m-static8', { seconds: 8, video: 'static', audio: null });
  const g = rhythmGate(pairs, [], info.duration, cfg);
  assert.equal(g.status, 'FAIL');
  assert.match(g.value, /datar/);
  assert.equal(Number.isNaN(g.cv), false);
  assert.ok(!/NaN/.test(g.value + g.advice));
});

test('G8: sapuan–diam–sapuan → PASS; sapuan rata → FAIL', async () => {
  const { pairs: ss, info } = await motionOf('m-sss12', { seconds: 12, video: 'sweep', freeze: [4, 8], audio: null });
  const g = rhythmGate(ss, [8], info.duration, cfg);
  assert.equal(g.status, 'PASS', g.value);
  const { pairs: sw, info: i2 } = await motionOf('m-sweep8', { seconds: 8, video: 'sweep', audio: null });
  const flat = rhythmGate(sw, [], i2.duration, cfg);
  assert.equal(flat.status, 'FAIL', flat.value);
});
