import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDefaults } from '../../scripts/review/ffmpeg.mjs';

// Menyematkan default yang dikirim (hasil kalibrasi Task 7, references/review.md).
// Mengubah nilai-nilai ini berarti mengkalibrasi ulang dan memperbarui dokumen.
const cfg = loadDefaults();

test('severity default: G2, G7, G8, A6, A7, L2, L3, S2, T9, T10 = warn; gerbang lain (termasuk L1) = fail', () => {
  const warn = new Set(['G2', 'G7', 'G8', 'A6', 'A7', 'L2', 'L3', 'S2', 'T9', 'T10']);
  const ids = ['G0', 'G2', 'G3', 'G6', 'G7', 'G8', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'L1', 'L2', 'L3',
    'T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'S1', 'S2'];
  assert.deepEqual(Object.keys(cfg.severity).sort(), [...ids].sort());
  for (const id of ids) {
    assert.equal(cfg.severity[id], warn.has(id) ? 'warn' : 'fail', `severity ${id}`);
  }
});

// A6/A7 (v1.23 Task 4): dikalibrasi pada RustJunior ep02/ep04/ep07 (references/review.md bagian h).
// minDipLu 8,1 = titik tengah celah: jeda VO ≥ 0,6 dtk turun ≥ 9,1 LU, titik tengah kalimat turun ≤ 7,1 LU.
// minDipSec, tolSec, windowSec, maxSilentShare tetap (tidak ada bukti untuk mengubahnya). Severity tetap warn:
// jeda bicara biasa ikut terhitung dan baris hening acak di narasi lulus ±50 %.
test('a6/a7 default: terkalibrasi RustJunior (minDipLu 8,1), severity warn', () => {
  assert.deepEqual(cfg.a6, { minDipLu: 8.1, minDipSec: 0.3, tolSec: 0.25, windowSec: 0.4 });
  assert.deepEqual(cfg.a7, { maxSilentShare: 0.8 });
  assert.equal(cfg.severity.A6, 'warn');
  assert.equal(cfg.severity.A7, 'warn');
});

test('chapters.treatmentDriftSec = 1 (peringatan Bab: treatment jauh dari potongan scdet)', () => {
  assert.equal(cfg.chapters.treatmentDriftSec, 1);
});

test('severity.L1 = fail (starter bersih sejak v1.22)', () => {
  assert.equal(cfg.severity.L1, 'fail');
});

test('g6.minWindowShare default = 0.113', () => {
  assert.equal(cfg.g6.minWindowShare, 0.113);
});

test('g0.pixTh default = 0.05', () => {
  assert.equal(cfg.g0.pixTh, 0.05);
});

test('g6.minStillChapters default = 2', () => {
  assert.equal(cfg.g6.minStillChapters, 2);
});

test('treatment default: ambang dan severity T0–T8 = fail, T9 = warn', () => {
  assert.deepEqual(cfg.treatment, {
    maxCandidateSimilarity: 0.6, minCandidateWords: 12, minReasonWords: 3, minCameraKinds: 4, minDifferentAspects: 4,
    cueTurnWindowSec: 3, cueSfxMin: 2, cueSfxMax: 5, cueBabToleranceSec: 0.05, cueMinHeningSec: 1,
  });
  for (let i = 0; i <= 8; i++) assert.equal(cfg.severity[`T${i}`], 'fail', `severity T${i}`);
  assert.equal(cfg.severity.T9, 'warn');
  assert.equal(cfg.severity.T10, 'warn');
});

// G7 dikalibrasi pada korpus nyata (v1.22 Task 9, references/review.md "(d) Kalibrasi G7"):
// hanya palette dan layout yang terpisah (kembar RustJunior 0 vs lintas-keluarga >= 0,029 / 0,088,
// ambang = titik tengah celah); shots, energy, camera, loudness tumpang tindih -> enabled:false
// (maxDistance tebakan lama dibiarkan, tidak dipakai). severity.G7 = warn: pemisahan di tingkat
// vonis hanya bersandar pada frame awal bab (kertas kosong) dan mode seri RustJunior jadi NA.
// review.defaults.json adalah JSON murni tanpa komentar, jadi catatan itu ada di sini. Mengubahnya
// berarti mengkalibrasi ulang dan memperbarui dokumen.
test('g7 default: hasil kalibrasi (palette/layout saja), severity G7 = warn, S1 = fail, S2 = warn', () => {
  assert.deepEqual(cfg.g7, {
    lastN: 3, minDifferent: 3, minDifferentFloor: 2, breathMinAbsFactor: 0.5,
    dims: {
      shots: { maxDistance: 0.15, enabled: false },
      energy: { maxDistance: 0.12, enabled: false },
      camera: { maxDistance: 0.15, enabled: false },
      palette: { maxDistance: 0.014, enabled: true },
      layout: { maxDistance: 0.044, enabled: true },
      loudness: { maxDistance: 0.12, enabled: false },
    },
  });
  assert.equal(cfg.severity.G7, 'warn');
  assert.equal(cfg.severity.S1, 'fail');
  assert.equal(cfg.severity.S2, 'warn');
});

test('s2 default: ambang heuristik deklarasi ↔ terukur', () => {
  assert.deepEqual(cfg.s2, {
    minSignatureShare: 0.15, cutOnlyMax: 0.1, flatCv: 0.25, risingRatio: 1.2, peakRatio: 1.2, peakGap: 3,
    dropMinSec: 0.5, dropRiseSec: 2.0, dropRecoverLu: 3,
  });
});

test('g7 default dipakai seriesGates: kembar → WARN (tidak FAIL); identitas palette+grid → NA semua dimensi mati', async () => {
  const { seriesGates } = await import('../../scripts/review/series.mjs');
  const fp = {
    v: 1, duration: 600, chapters: 7, shots: [0, 0, 0, 0, 0, 1], energy: Array(10).fill(0.1),
    camera: [0, 0, 0, 1], palette: Array.from({ length: 64 }, (_, i) => (i === 63 ? 1 : 0)),
    layout: ['030f0f0f0f07070f'], loudness: Array(10).fill(0.1),
  };
  const entries = [{ seq: 1, episode: 'ep02', revision: 1, fingerprint: fp }];
  const base = { fingerprint: fp, entries, episode: 'ep03', seriesSha256: null, brief: null, cfg };
  const [plain] = seriesGates({ ...base, series: null });
  assert.equal(plain.status, 'WARN', plain.value);
  assert.match(plain.value, /0\/2 berbeda/);
  assert.match(plain.value, /dimati di defaults: shots, energy, camera, loudness/);
  const [ser] = seriesGates({ ...base, series: { identity: ['palette', 'grid'], variable: {}, 'min-different-from-last': 3 } });
  assert.equal(ser.status, 'NA', ser.value);
  assert.match(ser.value, /semua dimensi dimatikan/);
});

// L2 opsional (v1.22 Task 10): 30 px @1080 = lantai Checklist SKILL.md (bukan 0,04 H dari spec);
// totalTimeoutSec membatasi seluruh kerja browser supaya halaman macet tidak menggantung CLI.
// severity warn: korpus kecil dan salah-positif starter dicatat di references/review.md "(e) L2".
test('l2 default: ambang DOM, batas waktu, allowCdn, severity L2 = warn', () => {
  assert.deepEqual(cfg.l2, {
    sampleSec: 1, maxSamples: 60, edgePx: 2, minTextFrac: 0.0278, readyTimeoutSec: 30, totalTimeoutSec: 120, allowCdn: true,
  });
  assert.equal(cfg.severity.L2, 'warn');
});
