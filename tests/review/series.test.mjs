import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  DIM_ASPECT, INVALID_SERIES, seriesNotes, readSeries, validateSeries, readBrief, validateBrief, seriesGates,
} from '../../scripts/review/series.mjs';
import { ReviewError } from '../../scripts/review/ffmpeg.mjs';
import { loadDefaults } from '../../scripts/review/ffmpeg.mjs';

// Uji ini menguji LOGIKA G7/S1/S2, bukan default kiriman. Sejak kalibrasi G7 (v1.22 Task 9,
// references/review.md "(d) Kalibrasi G7") default mematikan shots/energy/camera/loudness dan
// severity.G7 = warn; di sini keenam dimensi dinyalakan dengan ambang pra-kalibrasi dan G7 = fail
// supaya jalur "dibandingkan/gagal" tetap teruji. Default kiriman disematkan di defaults.test.mjs.
const shipped = loadDefaults();
const cfg = {
  ...shipped,
  g7: {
    ...shipped.g7,
    dims: {
      shots: { maxDistance: 0.15, enabled: true },
      energy: { maxDistance: 0.12, enabled: true },
      camera: { maxDistance: 0.15, enabled: true },
      palette: { maxDistance: 0.2, enabled: true },
      layout: { maxDistance: 0.15, enabled: true },
      loudness: { maxDistance: 0.12, enabled: true },
    },
  },
  severity: { ...shipped.severity, G7: 'fail' },
};
const DIMS = ['shots', 'energy', 'camera', 'palette', 'layout', 'loudness'];

// Sidik jari sintetis. `far(d)` memberi nilai yang jaraknya ke BASE >= 0,9 pada dimensi d.
const pal = (bin) => Array.from({ length: 64 }, (_, i) => (i === bin ? 1 : 0));
const BASE = {
  v: 1, duration: 60, chapters: 4,
  shots: [1, 0, 0, 0, 0, 0],
  energy: new Array(10).fill(0.1),
  camera: [0, 0, 0, 1],
  palette: pal(0),
  layout: ['0000000000000000'],
  loudness: new Array(10).fill(0.1),
};
const FAR = {
  shots: [0, 0, 0, 0, 0, 1],
  energy: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  camera: [1, 0, 0, 0],
  palette: pal(63),
  layout: ['ffffffffffffffff'],
  loudness: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
};
const fp = (farDims = [], extra = {}) => {
  const f = structuredClone(BASE);
  for (const d of farDims) f[d] = structuredClone(FAR[d]);
  return { ...f, ...extra };
};
let seq = 0;
const entry = (episode, fingerprint, extra = {}) => ({
  seq: ++seq, episode, revision: 1, recordedAt: '2026-12-04T10:00:00.000Z',
  tool: { name: 'bang-motion', version: '1.22.0' },
  video: { name: `${episode}.mp4`, sha256: 'a'.repeat(64), duration: 60, width: 1920, height: 1080 },
  seriesSha256: null, declared: null, fingerprint, verdict: {}, prev: '0'.repeat(64), hash: 'b'.repeat(64),
  ...extra,
});

const SPEC_SERIES = {
  identity: ['palette', 'font', 'grid', 'wordmark', 'end-card'],
  variable: {
    'opening-device': ['cold-open-claim', 'object-in-motion', 'question-on-screen'],
    'camera-signature': ['push-in', 'lateral-sweep', 'orbit', 'cut-rhythm-only'],
    'hero-moment': [],
    'pacing-curve': ['flat', 'rising', 'two-peaks'],
    'transition-set': [],
    'sound-shape': ['music-led', 'foley-led', 'silence-then-drop'],
  },
  'min-different-from-last': 3,
};
const DECL_A = {
  'opening-device': 'object-in-motion', 'camera-signature': 'lateral-sweep',
  'hero-moment': 'pipa air bocor membeku', 'pacing-curve': 'two-peaks',
  'transition-set': 'match cut bentuk', 'sound-shape': 'foley-led',
};
const DECL_B = {
  'opening-device': 'question-on-screen', 'camera-signature': 'push-in',
  'hero-moment': 'jam pasir terbalik', 'pacing-curve': 'rising',
  'transition-set': 'whip pan', 'sound-shape': 'music-led',
};
const brief = (declared, episode = 'ep03', extra = {}) => ({ episode, declared, ...extra });

const run = (o) => {
  const gates = seriesGates({
    fingerprint: fp(), entries: [], episode: 'ep03', series: null, seriesSha256: null, brief: null, cfg, ...o,
  });
  return Object.fromEntries(gates.map((g) => [g.id, g]));
};

// --- G7 ------------------------------------------------------------------------------------

test('urutan gerbang G7, S1, S2 dan pemetaan dimensi → aspek', () => {
  const gates = seriesGates({ fingerprint: fp(), entries: [], episode: 'ep03', series: null, seriesSha256: null, brief: null, cfg });
  assert.deepEqual(gates.map((g) => g.id), ['G7', 'S1', 'S2']);
  assert.deepEqual(DIM_ASPECT, {
    shots: 'transition-set', energy: 'pacing-curve', camera: 'camera-signature',
    palette: 'palette', layout: 'grid', loudness: 'sound-shape',
  });
});

test('tanpa --series (entries null) → G7/S1/S2 NA "tidak dibandingkan"', () => {
  const g = run({ entries: null, fingerprint: fp(), series: SPEC_SERIES });
  for (const id of ['G7', 'S1', 'S2']) {
    assert.equal(g[id].status, 'NA', id);
    assert.match(g[id].value, /tidak dibandingkan/);
  }
});

test('riwayat kosong → G7 NA "episode pertama"', () => {
  const g = run({ entries: [] });
  assert.equal(g.G7.status, 'NA');
  assert.match(g.G7.value, /belum ada riwayat \(episode pertama\)/);
  // entri episode yang sama (putaran perbaikan) bukan riwayat
  const g2 = run({ entries: [entry('ep03', fp())] });
  assert.equal(g2.G7.status, 'NA');
  assert.match(g2.G7.value, /episode pertama/);
});

test('SERIES.json tidak ada → mode biasa: 6 dimensi dibandingkan, minDiff = g7.minDifferent', () => {
  // 3 dimensi jauh (= minDifferent 3) → lulus; 2 jauh → gagal
  const ok = run({ entries: [entry('ep02', fp())], fingerprint: fp(['shots', 'energy', 'camera']) });
  assert.equal(ok.G7.status, 'PASS', ok.G7.value);
  assert.match(ok.G7.value, /3\/6 berbeda/);
  const bad = run({ entries: [entry('ep02', fp())], fingerprint: fp(['shots', 'energy']) });
  assert.equal(bad.G7.status, 'FAIL', bad.G7.value);
  assert.match(bad.G7.value, /2\/6 berbeda/);
  assert.match(bad.G7.value, /perlu ≥ 3/);
  // S1/S2 tidak berlaku tanpa SERIES.json
  assert.equal(ok.S1.status, 'NA');
  assert.equal(ok.S2.status, 'NA');
});

test('kembar gagal G7: value menyebut episode pembanding, advice bisa dikerjakan', () => {
  const g = run({ entries: [entry('ep01', fp(DIMS)), entry('ep02', fp())], fingerprint: fp() });
  assert.equal(g.G7.status, 'FAIL');
  assert.match(g.G7.value, /ep02/);
  assert.match(g.G7.value, /0\/6 berbeda/);
  assert.match(g.G7.advice, /ubah ritme potong/);
  assert.match(g.G7.advice, /ubah kurva tempo/);
  assert.match(g.G7.advice, /ganti jalur kamera/);
  assert.match(g.G7.advice, /dan 3 lainnya/);
  assert.doesNotMatch(g.G7.advice, /ganti palet/);
});

test('advice G7 menyebut dimensi mirip yang tepat (palet, tata letak, suara)', () => {
  const g = run({ entries: [entry('ep02', fp())], fingerprint: fp(['shots', 'energy', 'camera']), cfg: { ...cfg, g7: { ...cfg.g7, minDifferent: 4 } } });
  assert.equal(g.G7.status, 'FAIL');
  assert.match(g.G7.advice, /ganti palet/);
  assert.match(g.G7.advice, /ubah tata letak bab/);
  assert.match(g.G7.advice, /ubah bentuk suara/);
  assert.doesNotMatch(g.G7.advice, /lainnya/);
});

test('berbeda lulus G7: 4 dari 6 dimensi jauh', () => {
  const g = run({ entries: [entry('ep02', fp())], fingerprint: fp(['shots', 'energy', 'camera', 'loudness']) });
  assert.equal(g.G7.status, 'PASS');
  assert.equal(g.G7.advice, '');
  assert.match(g.G7.value, /ep02/);
});

test('identitas tidak dibandingkan: palette dan grid di identity → 4 dimensi', () => {
  const series = { identity: ['palette', 'grid'], variable: {}, 'min-different-from-last': 3 };
  // palette/layout identik (mirip) tidak dihitung; 3 dari 4 lainnya jauh → lulus
  const g = run({
    entries: [entry('ep02', fp())], series, fingerprint: fp(['shots', 'energy', 'camera']),
    brief: brief({}),
  });
  assert.equal(g.G7.status, 'PASS', g.G7.value);
  assert.match(g.G7.value, /3\/4 berbeda/);
  assert.match(g.G7.value, /identitas seri: palette, layout/);
  // tanpa identity, palette+layout mirip ikut dihitung → 3/6 tetap lulus dgn minDiff 3, jadi pakai 2 jauh
  const g2 = run({ entries: [entry('ep02', fp())], series, fingerprint: fp(['shots', 'energy']), brief: brief({}) });
  assert.equal(g2.G7.status, 'FAIL');
  assert.match(g2.G7.value, /2\/4 berbeda/);
});

test('semua aspek identitas → G7 NA "semua aspek adalah identitas seri" (bukan PASS diam)', () => {
  const series = { identity: Object.values(DIM_ASPECT), variable: {} };
  const g = run({ entries: [entry('ep02', fp())], series, fingerprint: fp(), brief: brief({}) });
  assert.equal(g.G7.status, 'NA');
  assert.match(g.G7.value, /semua aspek adalah identitas seri/);
});

test('lantai min-different: SERIES.json meminta 0 → dipakai 2, value memuat "batas bawah"', () => {
  const series = { identity: [], variable: {}, 'min-different-from-last': 0 };
  const g = run({ entries: [entry('ep02', fp())], series, fingerprint: fp(['shots']), brief: brief({}) });
  assert.equal(g.G7.status, 'FAIL', g.G7.value);
  assert.match(g.G7.value, /SERIES\.json meminta 0 < batas bawah 2: dipakai 2/);
  const g2 = run({ entries: [entry('ep02', fp())], series, fingerprint: fp(['shots', 'energy']), brief: brief({}) });
  assert.equal(g2.G7.status, 'PASS', g2.G7.value);
  // di atas lantai dipakai apa adanya
  const g3 = run({
    entries: [entry('ep02', fp())], series: { ...series, 'min-different-from-last': 5 },
    fingerprint: fp(['shots', 'energy', 'camera', 'palette']), brief: brief({}),
  });
  assert.equal(g3.G7.status, 'FAIL');
  assert.match(g3.G7.value, /perlu ≥ 5/);
});

test('min-different tak valid di SERIES.json → tidak menurunkan ambang (dipakai minDifferent) dan S1 FAIL', () => {
  const series = { identity: [], variable: {}, 'min-different-from-last': '0' };
  const g = run({ entries: [entry('ep02', fp())], series, fingerprint: fp(['shots', 'energy']), brief: brief({}) });
  assert.equal(g.G7.status, 'FAIL');
  assert.match(g.G7.value, /perlu ≥ 3/);
  assert.equal(g.S1.status, 'FAIL');
  assert.match(g.S1.value, /min-different-from-last/);
});

test('pembanding hanya N=3 terakhir: kembar di episode ke-4 dari belakang tidak membuat FAIL', () => {
  const entries = [entry('ep01', fp()), entry('ep02', fp(DIMS)), entry('ep03', fp(DIMS)), entry('ep04', fp(DIMS))];
  const g = run({ entries, episode: 'ep05', fingerprint: fp() });
  assert.equal(g.G7.status, 'PASS', g.G7.value);
  assert.doesNotMatch(g.G7.value, /ep01/);
  assert.match(g.G7.value, /ep02.*ep03.*ep04|ep04/);
});

test('G7: dimensi null di salah satu sisi tidak dihitung; D < 2 → NA; tidak pernah melempar', () => {
  const nulls = { shots: null, energy: null, camera: null, palette: null, loudness: null };
  const g = run({ entries: [entry('ep02', fp())], fingerprint: fp([], nulls) });
  assert.equal(g.G7.status, 'NA');
  assert.match(g.G7.value, /kurang dari 2 dimensi/);
  // bisu: loudness null → D = 5, minDiff tetap 3
  const g2 = run({ entries: [entry('ep02', fp())], fingerprint: fp(['shots', 'energy', 'camera'], { loudness: null }) });
  assert.equal(g2.G7.status, 'PASS');
  assert.match(g2.G7.value, /3\/5 berbeda/);
  // D kecil: minDiff = min(3, D)
  const few = { shots: null, energy: null, camera: null, palette: null };
  const g3 = run({ entries: [entry('ep02', fp())], fingerprint: fp(['layout'], few) });
  assert.equal(g3.G7.status, 'FAIL');
  assert.match(g3.G7.value, /1\/2 berbeda/);
  assert.match(g3.G7.value, /perlu ≥ 2/);
});

test('G7: sidik jari riwayat versi lain/rusak → NA dengan alasan, tidak melempar', () => {
  const bad = [
    entry('ep01', { ...fp(), v: 2 }),
    entry('ep02', { v: 1, duration: 60 }),
    entry('ep04', null),
    entry('ep05', { ...fp(), layout: 'bukan-array' }),
  ];
  const g = run({ entries: bad, episode: 'ep06', cfg: { ...cfg, g7: { ...cfg.g7, lastN: 10 } } });
  assert.equal(g.G7.status, 'NA');
  assert.match(g.G7.value, /sidik jari riwayat tidak sebanding/);
  // sidik jari sekarang rusak pun tidak melempar
  const g2 = run({ entries: [entry('ep02', fp())], fingerprint: null });
  assert.equal(g2.G7.status, 'NA');
});

test('G7: dimensi dimatikan di cfg tidak dibandingkan', () => {
  const dims = structuredClone(cfg.g7.dims);
  dims.palette.enabled = false;
  dims.layout.enabled = false;
  const g = run({ entries: [entry('ep02', fp())], fingerprint: fp(['shots', 'energy', 'camera']), cfg: { ...cfg, g7: { ...cfg.g7, dims } } });
  assert.match(g.G7.value, /3\/4 berbeda/);
});

test('SERIES.json berubah → value G7 memuat "berubah sejak"', () => {
  const series = { identity: [], variable: {} };
  const entries = [entry('ep02', fp(), { seriesSha256: 'c'.repeat(64) })];
  const g = run({ entries, series, seriesSha256: 'd'.repeat(64), fingerprint: fp(['shots', 'energy', 'camera']), brief: brief({}) });
  assert.match(g.G7.value, /SERIES\.json berubah sejak ep02/);
  const same = run({ entries, series, seriesSha256: 'c'.repeat(64), fingerprint: fp(['shots', 'energy', 'camera']), brief: brief({}) });
  assert.doesNotMatch(same.G7.value, /berubah sejak/);
});

// --- S1 ------------------------------------------------------------------------------------

test('S1: brief hilang dalam mode seri → FAIL', () => {
  const g = run({ entries: [], series: SPEC_SERIES, brief: null });
  assert.equal(g.S1.status, 'FAIL');
  assert.match(g.S1.value, /episode\.brief\.json tidak ada/);
  assert.notEqual(g.S1.advice, '');
});

test('S1: nilai di luar daftar → FAIL', () => {
  const g = run({ entries: [], series: SPEC_SERIES, brief: brief({ ...DECL_A, 'camera-signature': 'dolly-zoom' }) });
  assert.equal(g.S1.status, 'FAIL');
  assert.match(g.S1.value, /camera-signature/);
  assert.match(g.S1.value, /dolly-zoom/);
});

test('S1: kunci di luar variable, kunci brief tak dikenal, episode salah → FAIL', () => {
  const g = run({ entries: [], series: SPEC_SERIES, brief: brief({ ...DECL_A, warna: 'merah' }) });
  assert.equal(g.S1.status, 'FAIL');
  assert.match(g.S1.value, /warna/);
  const g2 = run({ entries: [], series: SPEC_SERIES, brief: brief(DECL_A, 'ep03', { catatan: 'x' }) });
  assert.equal(g2.S1.status, 'FAIL');
  assert.match(g2.S1.value, /catatan/);
  const g3 = run({ entries: [], series: SPEC_SERIES, brief: brief(DECL_A, 'ep09') });
  assert.equal(g3.S1.status, 'FAIL');
  assert.match(g3.S1.value, /ep09/);
});

test('S1: sama dengan deklarasi terakhir di semua kunci → FAIL; valid → PASS', () => {
  const entries = [entry('ep02', fp(), { declared: DECL_A })];
  const same = run({ entries, series: SPEC_SERIES, brief: brief(DECL_A) });
  assert.equal(same.S1.status, 'FAIL');
  assert.match(same.S1.value, /ep02/);
  const ok = run({ entries, series: SPEC_SERIES, brief: brief(DECL_B) });
  assert.equal(ok.S1.status, 'PASS', ok.S1.value);
  assert.equal(ok.S1.advice, '');
  // hanya 2 kunci berbeda (minDiff 3) → FAIL
  const two = run({ entries, series: SPEC_SERIES, brief: brief({ ...DECL_A, 'hero-moment': 'lain', 'transition-set': 'lain' }) });
  assert.equal(two.S1.status, 'FAIL');
  // putaran perbaikan episode yang sama tidak dibandingkan dengan dirinya sendiri
  const rerun = run({ entries: [...entries, entry('ep03', fp(), { declared: DECL_B })], series: SPEC_SERIES, brief: brief(DECL_B) });
  assert.equal(rerun.S1.status, 'PASS', rerun.S1.value);
});

test('S1: deklarasi sebagian tidak bisa menurunkan syarat (semua aspek variable wajib)', () => {
  const entries = [entry('ep02', fp(), { declared: DECL_A })];
  // Celah lama: satu aspek baru → shared 1 → need 1 → PASS. Kini FAIL dengan aspek yang hilang.
  const one = run({ entries, series: SPEC_SERIES, brief: brief({ 'opening-device': 'question-on-screen' }) });
  assert.equal(one.S1.status, 'FAIL', one.S1.value);
  assert.match(one.S1.value, /belum mengisi aspek variable: camera-signature, hero-moment, pacing-curve, transition-set, sound-shape/);
  assert.match(one.S1.advice, /deklarasikan juga camera-signature/);
  // Tanpa kunci bersama (need 0 di celah lama) juga FAIL; episode pertama pun sama.
  const none = run({ entries: [entry('ep02', fp(), { declared: { 'hero-moment': 'x' } })], series: SPEC_SERIES,
    brief: brief({ 'opening-device': 'question-on-screen' }) });
  assert.equal(none.S1.status, 'FAIL');
  const first = run({ entries: [], series: SPEC_SERIES, brief: brief({ 'pacing-curve': 'rising' }) });
  assert.equal(first.S1.status, 'FAIL');
  // Deklarasi lengkap tetap lulus seperti sebelumnya.
  const full = run({ entries, series: SPEC_SERIES, brief: brief(DECL_B) });
  assert.equal(full.S1.status, 'PASS', full.S1.value);
  // validateBrief: lengkap → [], sebagian → menyebut yang hilang.
  assert.deepEqual(validateBrief(brief(DECL_B), SPEC_SERIES, 'ep03'), []);
  const { 'sound-shape': _s, ...partial } = DECL_B;
  assert.deepEqual(validateBrief(brief(partial), SPEC_SERIES, 'ep03'),
    ['declared belum mengisi aspek variable: sound-shape (semua aspek variable SERIES.json wajib dideklarasikan)']);
});

test('S1: mode "berbeda dari sebelumnya" (tanpa SERIES.json) tidak berubah oleh aturan aspek wajib', () => {
  const g = run({ entries: [entry('ep02', fp())], series: null, brief: brief({ 'opening-device': 'question-on-screen' }) });
  assert.equal(g.S1.status, 'NA');
  assert.match(g.S1.value, /tanpa SERIES\.json/);
  // SERIES.json tak sah: tidak ada daftar "hilang" tambahan (masalah SERIES.json sudah menggagalkan).
  assert.ok(!validateBrief(brief({ 'pacing-curve': 'rising' }), { variable: ['x'] }, 'ep03').some((p) => /belum mengisi/.test(p)));
});

test('S1: nilai placeholder dihitung tidak valid dan tidak berbeda', () => {
  const entries = [entry('ep02', fp(), { declared: DECL_A })];
  const g = run({
    entries, series: SPEC_SERIES,
    brief: brief({ ...DECL_A, 'hero-moment': 'TBD', 'transition-set': '…', 'opening-device': 'question-on-screen' }),
  });
  assert.equal(g.S1.status, 'FAIL');
  assert.match(g.S1.value, /hero-moment/);
});

test('S1: masalah SERIES.json (kunci tak dikenal) dicantumkan → FAIL', () => {
  const g = run({ entries: [], series: { ...SPEC_SERIES, 'max-distance': 1 }, brief: brief(DECL_A) });
  assert.equal(g.S1.status, 'FAIL');
  assert.match(g.S1.value, /max-distance/);
});

// --- Fix wave post-v1.23: penyusutan syarat S1 ----------------------------------------------

test('S1: SERIES.json menghapus aspek variable yang dideklarasikan episode sebelumnya → FAIL', () => {
  const { 'sound-shape': _dropped, ...variable } = SPEC_SERIES.variable;
  const series = { ...SPEC_SERIES, variable };
  // Semua aspek yang tersisa sengaja dibuat berbeda supaya celah lama lolos (5 ≥ need 3).
  const declared = {
    'opening-device': 'question-on-screen', 'camera-signature': 'push-in',
    'hero-moment': 'baru', 'pacing-curve': 'rising', 'transition-set': 'baru',
  };
  const g = run({ entries: [entry('ep02', fp(), { declared: DECL_A })], series, brief: brief(declared) });
  assert.equal(g.S1.status, 'FAIL', g.S1.value);
  assert.match(g.S1.value, /sound-shape/);
  assert.match(g.S1.value, /dideklarasikan ep02/);
});

test('S1: deklarasi parsial episode sebelumnya tidak menyusutkan need (kunci hilang dihitung berbeda)', () => {
  const prevPartial = { 'opening-device': 'object-in-motion' };
  // Hanya satu aspek yang benar-benar diubah; celah lama menghitung need = min(3, 1) = 1.
  const declared = { ...DECL_A, 'opening-device': 'question-on-screen' };
  const g = run({ entries: [entry('ep02', fp(), { declared: prevPartial })], series: SPEC_SERIES, brief: brief(declared) });
  assert.equal(g.S1.status, 'PASS', g.S1.value);
  assert.match(g.S1.value, /6\/6 aspek/);
  assert.match(g.S1.value, /5 tanpa deklarasi di ep02 dihitung berbeda/);
  assert.doesNotMatch(g.S1.value, /1\/1 aspek bersama/);
});

test('S1: penurunan min-different tidak terukur dari ledger (hanya sha256) → jujur, bukan klaim terdeteksi', () => {
  const entries = [entry('ep02', fp(), { declared: DECL_A, seriesSha256: 'c'.repeat(64) })];
  const series = { ...SPEC_SERIES, 'min-different-from-last': 2 };
  const declared = { ...DECL_A, 'opening-device': 'question-on-screen', 'camera-signature': 'push-in' };
  const g = run({ entries, series, seriesSha256: 'd'.repeat(64), brief: brief(declared) });
  assert.equal(g.S1.status, 'PASS', g.S1.value);
  assert.match(g.S1.value, /SERIES\.json berubah sejak ep02/);
  assert.doesNotMatch(g.S1.value, /min-different.*(turun|diturunkan)/);
});

// --- S2 ------------------------------------------------------------------------------------

test('S2: lateral-sweep [0.6,0,0.2,0.2] → PASS; [0,0,0.3,0.7] → WARN; orbit → PASS "tidak terukur"', () => {
  const b = brief({ 'camera-signature': 'lateral-sweep' });
  const ok = run({ series: SPEC_SERIES, brief: b, fingerprint: fp([], { camera: [0.6, 0, 0.2, 0.2] }) });
  assert.equal(ok.S2.status, 'PASS', ok.S2.value);
  const bad = run({ series: SPEC_SERIES, brief: b, fingerprint: fp([], { camera: [0, 0, 0.3, 0.7] }) });
  assert.equal(bad.S2.status, 'WARN', bad.S2.value);
  assert.match(bad.S2.value, /lateral-sweep/);
  assert.notEqual(bad.S2.advice, '');
  const orbit = run({ series: SPEC_SERIES, brief: brief({ 'camera-signature': 'orbit' }), fingerprint: fp([], { camera: [0, 0, 0.3, 0.7] }) });
  assert.equal(orbit.S2.status, 'PASS');
  assert.match(orbit.S2.value, /tidak terukur/);
});

test('S2: push-in dan cut-rhythm-only', () => {
  const at = (sig, camera) => run({ series: SPEC_SERIES, brief: brief({ 'camera-signature': sig }), fingerprint: fp([], { camera }) }).S2.status;
  assert.equal(at('push-in', [0.1, 0.3, 0, 0.6]), 'PASS');
  assert.equal(at('push-in', [0.4, 0.3, 0, 0.3]), 'WARN');
  assert.equal(at('cut-rhythm-only', [0.04, 0.04, 0.2, 0.72]), 'PASS');
  assert.equal(at('cut-rhythm-only', [0.1, 0.05, 0, 0.85]), 'WARN');
});

test('S2: pacing-curve flat / rising / two-peaks', () => {
  const at = (curve, energy) => run({ series: SPEC_SERIES, brief: brief({ 'pacing-curve': curve }), fingerprint: fp([], { energy }) }).S2.status;
  assert.equal(at('flat', new Array(10).fill(0.1)), 'PASS');
  assert.equal(at('flat', [0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0.5]), 'WARN');
  assert.equal(at('rising', [0.02, 0.02, 0.02, 0.05, 0.08, 0.1, 0.13, 0.16, 0.2, 0.22]), 'PASS');
  assert.equal(at('rising', new Array(10).fill(0.1)), 'WARN');
  assert.equal(at('two-peaks', [0.02, 0.2, 0.2, 0.02, 0.02, 0.02, 0.02, 0.25, 0.23, 0.02]), 'PASS');
  assert.equal(at('two-peaks', [0.02, 0.02, 0.02, 0.02, 0.4, 0.4, 0.02, 0.02, 0.02, 0.06]), 'WARN');
});

test('S2: nilai tak dikenal atau dimensi null → "tidak terukur", bukan gagal; tanpa seri NA', () => {
  const g = run({ series: SPEC_SERIES, brief: brief({ 'pacing-curve': 'zigzag', 'sound-shape': 'foley-led' }), fingerprint: fp() });
  assert.equal(g.S2.status, 'PASS');
  assert.match(g.S2.value, /tidak terukur/);
  const g2 = run({ series: SPEC_SERIES, brief: brief({ 'camera-signature': 'push-in' }), fingerprint: fp([], { camera: null }) });
  assert.equal(g2.S2.status, 'PASS');
  assert.match(g2.S2.value, /tidak terukur/);
  const g3 = run({ series: null, brief: brief({ 'camera-signature': 'push-in' }) });
  assert.equal(g3.S2.status, 'NA');
});

// --- S2 sound-shape (v1.23) ----------------------------------------------------------------

// Kurva M sintetis tiap 0,1 dtk: -14 LUFS, lubang -60 di [holeAt, holeAt+holeLen), lalu naik ke `after`.
const curve = ({ n = 100, holeAt = null, holeLen = 0.8, after = -13 } = {}) => Array.from({ length: n }, (_, i) => {
  const t = Math.round((i + 1) * 10) / 100;
  if (holeAt != null && t > holeAt && t <= holeAt + holeLen + 1e-9) return { t, m: -60 };
  if (holeAt != null && t > holeAt + holeLen) return { t, m: after };
  return { t, m: -14 };
});
const shape = (value, extra) => run({
  series: SPEC_SERIES, brief: brief({ 'sound-shape': value }), fingerprint: fp(), integrated: -14, ...extra,
}).S2;

test('S2 sound-shape silence-then-drop: lubang 0,8 dtk lalu naik ke -13 → PASS', () => {
  const g = shape('silence-then-drop', { loud: curve({ holeAt: 4 }) });
  assert.equal(g.status, 'PASS');
  assert.match(g.value, /silence-then-drop/);
  assert.match(g.value, /cocok/);
});

test('S2 sound-shape silence-then-drop: tanpa lubang → WARN; lubang tanpa naik kembali → WARN', () => {
  const none = shape('silence-then-drop', { loud: curve() });
  assert.equal(none.status, 'WARN');
  assert.match(none.value, /TIDAK cocok/);
  const stay = shape('silence-then-drop', { loud: curve({ holeAt: 4, after: -30 }) });
  assert.equal(stay.status, 'WARN');
  const short = shape('silence-then-drop', { loud: curve({ holeAt: 4, holeLen: 0.1 }) });
  assert.equal(short.status, 'WARN');
});

test('S2 sound-shape: naik terlambat (> s2.dropRiseSec) tidak cocok; naik dalam −3 LU cocok', () => {
  const late = curve({ holeAt: 4, after: -18 }).map((f) => (f.t > 7.5 ? { ...f, m: -13 } : f));
  assert.equal(shape('silence-then-drop', { loud: late }).status, 'WARN');
  assert.equal(shape('silence-then-drop', { loud: curve({ holeAt: 4, after: -16.5 }) }).status, 'PASS');
  assert.equal(shape('silence-then-drop', { loud: curve({ holeAt: 4, after: -18 }) }).status, 'WARN');
});

test('S2 sound-shape music-led / foley-led / nilai lain → "tidak terukur (dinilai telinga)", tidak gagal', () => {
  for (const v of ['music-led', 'foley-led', 'whatever']) {
    const g = shape(v, { loud: curve({ holeAt: 4 }) });
    assert.equal(g.status, 'PASS', v);
    assert.match(g.value, /tidak terukur \(dinilai telinga\)/, v);
    assert.doesNotMatch(g.value, /selaras/, v);
  }
});

test('S2 sound-shape: video bisu → "video bisu" (NA); audio tidak dianalisis → tidak terukur', () => {
  const mute = shape('silence-then-drop', { loud: null });
  assert.equal(mute.status, 'NA');
  assert.match(mute.value, /video bisu/);
  const withOther = run({
    series: SPEC_SERIES, brief: brief({ 'sound-shape': 'silence-then-drop', 'camera-signature': 'push-in' }),
    fingerprint: fp([], { camera: [0.1, 0.3, 0, 0.6] }), loud: null, integrated: null,
  }).S2;
  assert.equal(withOther.status, 'PASS');
  assert.match(withOther.value, /video bisu/);
  assert.match(withOther.value, /push-in/);
  const none = shape('silence-then-drop', {});
  assert.notEqual(none.status, 'WARN');
  assert.match(none.value, /tidak terukur/);
});

// --- validasi dan berkas -------------------------------------------------------------------

test('validateSeries: contoh spec §6.4 → []; variable bukan objek → masalah; kunci lain → masalah', () => {
  assert.deepEqual(validateSeries(SPEC_SERIES), []);
  assert.ok(validateSeries({ ...SPEC_SERIES, variable: ['a'] }).some((p) => /variable/.test(p)));
  assert.ok(validateSeries({ ...SPEC_SERIES, identity: 'palette' }).some((p) => /identity/.test(p)));
  assert.ok(validateSeries({ ...SPEC_SERIES, 'min-different-from-last': 1.5 }).some((p) => /min-different-from-last/.test(p)));
  assert.ok(validateSeries({ ...SPEC_SERIES, 'min-different-from-last': -1 }).some((p) => /min-different-from-last/.test(p)));
  assert.ok(validateSeries({ ...SPEC_SERIES, threshold: 0.1 }).some((p) => /threshold/.test(p)));
  assert.ok(validateSeries({ ...SPEC_SERIES, variable: { x: 'a' } }).some((p) => /x/.test(p)));
  assert.ok(validateSeries({ ...SPEC_SERIES, identity: ['camera-signature'] }).some((p) => /camera-signature/.test(p)));
  assert.ok(validateSeries([]).length > 0);
  assert.ok(validateSeries(null).length > 0);
});

test('validateBrief: chapters diterima tetapi tidak divalidasi dan tidak memengaruhi gerbang', () => {
  const b = { episode: 'ep03', declared: DECL_A, chapters: [0, 31, 70] };
  assert.deepEqual(validateBrief(b, SPEC_SERIES, 'ep03'), []);
  assert.deepEqual(validateBrief({ ...b, chapters: [5, 3] }, SPEC_SERIES, 'ep03'), [], 'nilai apa pun diabaikan');
  assert.deepEqual(validateBrief({ ...b, chapters: 'bukan array' }, SPEC_SERIES, 'ep03'), [], 'bentuk apa pun diabaikan');
  assert.ok(validateBrief({ ...b, declared: 'x' }, SPEC_SERIES, 'ep03').some((p) => /declared/.test(p)));
  assert.ok(validateBrief('x', SPEC_SERIES, 'ep03').length > 0);
});

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bm-series-'));

test('readSeries: tidak ada → null; ada → sha256 byte mentah + problems; rusak → ReviewError exit 2', () => {
  const dir = tmp();
  try {
    assert.deepEqual(readSeries(dir), { series: null, sha256: null, problems: [] });
    const text = `﻿${JSON.stringify({ ...SPEC_SERIES, extra: 1 }, null, 2)}\r\n`;
    fs.writeFileSync(path.join(dir, 'SERIES.json'), text);
    const r = readSeries(dir);
    assert.equal(r.sha256, crypto.createHash('sha256').update(Buffer.from(text, 'utf8')).digest('hex'));
    assert.deepEqual(r.series.identity, SPEC_SERIES.identity);
    assert.ok(r.problems.some((p) => /extra/.test(p)));
    fs.writeFileSync(path.join(dir, 'SERIES.json'), '{ "identity": [');
    assert.throws(() => readSeries(dir), (e) => e instanceof ReviewError && e.exit === 2 && /SERIES\.json/.test(e.message));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('readBrief: tidak ada → null; ada → objek; rusak → ReviewError exit 2', () => {
  const dir = tmp();
  try {
    const p = path.join(dir, 'episode.brief.json');
    assert.equal(readBrief(p), null);
    fs.writeFileSync(p, JSON.stringify({ episode: 'ep03', declared: DECL_A }));
    assert.equal(readBrief(p).episode, 'ep03');
    fs.writeFileSync(p, 'bukan json');
    assert.throws(() => readBrief(p), (e) => e instanceof ReviewError && e.exit === 2 && /episode\.brief\.json/.test(e.message));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('seriesGates murni: tidak mengubah masukan', () => {
  const entries = [entry('ep02', fp(), { declared: DECL_A })];
  const input = { fingerprint: fp(), entries, episode: 'ep03', series: SPEC_SERIES, seriesSha256: null, brief: brief(DECL_B), cfg };
  const snap = JSON.stringify(input);
  seriesGates(input);
  assert.equal(JSON.stringify(input), snap);
});

// --- Fix round 1: visibilitas anti-curang ---------------------------------------------------

const OLD = 'o'.repeat(64);
const NEW = 'n'.repeat(64);

test('SERIES.json dihapus/dikosongkan setelah mode seri → S1 FAIL "hilang/kosong", G7 menyebutnya', () => {
  const entries = [entry('ep01', fp(DIMS), { seriesSha256: OLD, declared: DECL_A })];
  for (const sha of [null, NEW]) {
    const g = run({ entries, episode: 'ep02', series: null, seriesSha256: sha, fingerprint: fp() });
    assert.equal(g.S1.status, 'FAIL', `sha ${sha}`);
    assert.match(g.S1.value, /SERIES\.json hilang\/kosong sejak ep01/);
    assert.notEqual(g.S1.advice, '');
    assert.match(g.G7.value, /SERIES\.json hilang\/kosong sejak ep01/);
    assert.match(g.G7.value, /SERIES\.json berubah sejak ep01/);
  }
  // tanpa riwayat mode seri: tetap NA biasa
  const plain = run({ entries: [entry('ep01', fp(DIMS))], episode: 'ep02', series: null });
  assert.equal(plain.S1.status, 'NA');
  assert.doesNotMatch(plain.G7.value, /hilang|berubah/);
});

test('readSeries: isi null/0/false/""/[]/string → ada tapi tidak sah (S1 FAIL), bukan mode biasa', () => {
  const dir = tmp();
  try {
    for (const text of ['null', '0', 'false', '""', '[]', '"seri"']) {
      fs.writeFileSync(path.join(dir, 'SERIES.json'), text);
      const r = readSeries(dir);
      assert.notEqual(r.series, null, text);
      assert.ok(r.sha256, text);
      assert.ok(r.problems.some((p) => /harus objek JSON/.test(p)), text);
      assert.ok(Object.hasOwn(r.series, INVALID_SERIES), text);
      const g = run({ entries: [], series: r.series, seriesSha256: r.sha256, brief: brief(DECL_A) });
      assert.equal(g.S1.status, 'FAIL', text);
      assert.match(g.S1.value, /harus objek JSON/);
      // ambang tidak turun: mode seri, minDiff = max(lantai, minDifferent)
      const g7 = run({ entries: [entry('ep02', fp())], series: r.series, fingerprint: fp(['shots', 'energy']), brief: brief(DECL_A) });
      assert.equal(g7.G7.status, 'FAIL', text);
    }
    // berkas hilang → tanpa seri
    fs.rmSync(path.join(dir, 'SERIES.json'));
    assert.equal(readSeries(dir).series, null);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  // nilai falsy langsung dari pemanggil juga dianggap ada-tapi-tidak-sah
  for (const series of [0, false, '']) {
    const g = run({ entries: [], series, brief: brief(DECL_A) });
    assert.equal(g.S1.status, 'FAIL', JSON.stringify(series));
  }
});

test('"SERIES.json berubah" tetap terlihat di putaran perbaikan dan episode berikutnya', () => {
  const series = { identity: [], variable: {} };
  const base = { series, seriesSha256: NEW, fingerprint: fp(['shots', 'energy', 'camera']), brief: brief({}, 'ep02') };
  const e1 = entry('ep01', fp(), { seriesSha256: OLD });
  const e2 = entry('ep02', fp(), { seriesSha256: NEW });
  // putaran perbaikan ep02 (entri ep02 sudah membawa sha baru)
  const rerun = run({ ...base, entries: [e1, e2], episode: 'ep02' });
  assert.match(rerun.G7.value, /SERIES\.json berubah sejak ep01 \(revisi 1\)/);
  assert.match(rerun.S1.value, /SERIES\.json berubah sejak ep01/);
  // episode berikutnya
  const next = run({ ...base, entries: [e1, e2], episode: 'ep03', brief: brief({}, 'ep03') });
  assert.match(next.G7.value, /SERIES\.json berubah sejak ep01/);
  // revisi pertama episode ini sendiri sebagai pembanding
  const own = run({ ...base, entries: [entry('ep02', fp(), { seriesSha256: OLD })], episode: 'ep02' });
  assert.match(own.G7.value, /SERIES\.json berubah sejak ep02 \(revisi 1\)/);
  // sha sama di semua pembanding → tidak ada catatan
  const same = run({ ...base, entries: [entry('ep01', fp(), { seriesSha256: NEW })], episode: 'ep02' });
  assert.doesNotMatch(same.G7.value, /berubah sejak/);
});

test('id episode dipakai ulang (bukan episode terbaru) → catatan di G7 dan S1', () => {
  const entries = [entry('ep01', fp(DIMS)), entry('ep02', fp()), entry('ep03', fp(DIMS))];
  const g = run({ entries, episode: 'ep02', fingerprint: fp(), series: SPEC_SERIES, brief: brief(DECL_A, 'ep02') });
  const note = 'episode ep02 sudah ada (revisi 1); dibandingkan hanya dengan episode lain';
  assert.ok(g.G7.value.includes(note), g.G7.value);
  assert.ok(g.S1.value.includes(note), g.S1.value);
  assert.ok(seriesNotes({ entries, episode: 'ep02', seriesSha256: null, series: null }).includes(note));
  // putaran perbaikan episode terbaru: tidak ada catatan
  const rerun = run({ entries, episode: 'ep03', fingerprint: fp(DIMS) });
  assert.doesNotMatch(rerun.G7.value, /sudah ada/);
  assert.deepEqual(seriesNotes({ entries: [], episode: 'ep01' }), []);
});

test('S2: nilai deklarasi dinormalisasi (huruf besar/spasi) sama seperti S1', () => {
  const g = run({ series: SPEC_SERIES, brief: brief({ 'camera-signature': ' LATERAL-SWEEP ' }), fingerprint: fp([], { camera: [0, 0, 0.3, 0.7] }) });
  assert.equal(g.S2.status, 'WARN', g.S2.value);
  const ok = run({ series: SPEC_SERIES, brief: brief({ 'pacing-curve': 'Flat' }), fingerprint: fp() });
  assert.equal(ok.S2.status, 'PASS');
  assert.doesNotMatch(ok.S2.value, /tidak terukur/);
});

test('S2 rising: rasio tepat 1,2× lulus (epsilon); energi awal dan akhir nol → tidak terukur', () => {
  const at = (energy) => run({ series: SPEC_SERIES, brief: brief({ 'pacing-curve': 'rising' }), fingerprint: fp([], { energy }) }).S2;
  const exact = at([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.06, 0.12, 0.12, 0.12]);
  assert.equal(exact.status, 'PASS', exact.value);
  const zero = at([0, 0, 0, 0.3, 0.4, 0.3, 0, 0, 0, 0]);
  assert.equal(zero.status, 'PASS');
  assert.match(zero.value, /tidak terukur/);
});

// --- Fix wave v1.22: teks S1 jujur, "mulai dipakai", presisi jarak kecil ----------------------

test('S1: episode sebelumnya tanpa deklarasi → teks "tidak dibandingkan", bukan "berbeda"', () => {
  const g = run({ entries: [entry('ep02', fp(), { declared: null })], series: SPEC_SERIES, brief: brief(DECL_B) });
  assert.equal(g.S1.status, 'PASS', g.S1.value);
  assert.match(g.S1.value, /tidak dibandingkan: ep02 tanpa deklarasi/);
  assert.doesNotMatch(g.S1.value, /berbeda dari/);
});

test('S1: episode sebelumnya mendeklarasikan kunci asing → FAIL "tidak lagi memuat aspek variable"', () => {
  const g = run({ entries: [entry('ep02', fp(), { declared: { lama: 'x' } })], series: SPEC_SERIES, brief: brief(DECL_B) });
  assert.equal(g.S1.status, 'FAIL', g.S1.value);
  assert.match(g.S1.value, /tidak lagi memuat aspek variable "lama"/);
});

test('S1: episode pertama → "belum ada episode sebelumnya"; dibandingkan → menyebut episode dan hitungan', () => {
  const first = run({ entries: [], series: SPEC_SERIES, brief: brief(DECL_B) });
  assert.equal(first.S1.status, 'PASS', first.S1.value);
  assert.match(first.S1.value, /belum ada episode sebelumnya/);
  assert.doesNotMatch(first.S1.value, /berbeda dari/);
  const ok = run({ entries: [entry('ep02', fp(), { declared: DECL_A })], series: SPEC_SERIES, brief: brief(DECL_B) });
  assert.equal(ok.S1.status, 'PASS', ok.S1.value);
  assert.match(ok.S1.value, /berbeda dari ep02 \(6\/6 aspek bersama\)/);
});

test('seriesNotes: SERIES.json pertama kali dipakai → "mulai dipakai sejak", bukan "berubah sejak"', () => {
  const entries = [entry('e2e-01', fp(), { seriesSha256: null })];
  const notes = seriesNotes({ entries, episode: 'e2e-02', seriesSha256: NEW, series: {} });
  assert.ok(notes.some((n) => /^SERIES\.json mulai dipakai sejak e2e-02; e2e-01 \(revisi 1\) direkam tanpa SERIES\.json$/.test(n)), notes.join(' | '));
  assert.ok(!notes.some((n) => /berubah sejak/.test(n)), notes.join(' | '));
  // perubahan sungguhan tetap "berubah sejak"
  const changed = seriesNotes({ entries: [entry('e2e-01', fp(), { seriesSha256: OLD })], episode: 'e2e-02', seriesSha256: NEW, series: {} });
  assert.ok(changed.some((n) => /SERIES\.json berubah sejak e2e-01/.test(n)));
});

test('G7: jarak dan ambang < 0,1 dicetak tiga desimal', () => {
  const dims = structuredClone(cfg.g7.dims);
  dims.palette.maxDistance = 0.014;
  const g = run({ entries: [entry('ep02', fp())], fingerprint: fp(), cfg: { ...cfg, g7: { ...cfg.g7, dims } } });
  assert.match(g.G7.value, /palette 0,000 ≤ 0,014/);
  assert.match(g.G7.value, /layout 0,000 ≤ 0,15\b/);
});
