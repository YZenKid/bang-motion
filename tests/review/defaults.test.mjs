import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDefaults } from '../../scripts/review/ffmpeg.mjs';

// Menyematkan default yang dikirim (hasil kalibrasi Task 7, references/review.md).
// Mengubah nilai-nilai ini berarti mengkalibrasi ulang dan memperbarui dokumen.
const cfg = loadDefaults();

test('severity default: G2, G8, L3, S2 = warn; gerbang lain (termasuk L1) = fail', () => {
  const warn = new Set(['G2', 'G8', 'L3', 'S2']);
  const ids = ['G0', 'G2', 'G3', 'G6', 'G7', 'G8', 'A1', 'A2', 'A3', 'A4', 'A5', 'L1', 'L3',
    'T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'S1', 'S2'];
  assert.deepEqual(Object.keys(cfg.severity).sort(), [...ids].sort());
  for (const id of ids) {
    assert.equal(cfg.severity[id], warn.has(id) ? 'warn' : 'fail', `severity ${id}`);
  }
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

test('treatment default: ambang dan severity T0–T8 = fail', () => {
  assert.deepEqual(cfg.treatment, {
    maxCandidateSimilarity: 0.6, minCandidateWords: 12, minReasonWords: 3, minCameraKinds: 4, minDifferentAspects: 4,
  });
  for (let i = 0; i <= 8; i++) assert.equal(cfg.severity[`T${i}`], 'fail', `severity T${i}`);
});

// g7.dims.*.maxDistance adalah TEBAKAN awal (belum dikalibrasi; kalibrasi nyata di Task 9 v1.22,
// references/review.md). review.defaults.json adalah JSON murni tanpa komentar, jadi catatan itu
// ada di sini. Mengubahnya berarti mengkalibrasi ulang dan memperbarui dokumen.
test('g7 default: lastN, minDifferent, lantai, dims dan severity G7/S1 = fail, S2 = warn', () => {
  const d = (maxDistance) => ({ maxDistance, enabled: true });
  assert.deepEqual(cfg.g7, {
    lastN: 3, minDifferent: 3, minDifferentFloor: 2, breathMinAbsFactor: 0.5,
    dims: {
      shots: d(0.15), energy: d(0.12), camera: d(0.15), palette: d(0.2), layout: d(0.15), loudness: d(0.12),
    },
  });
  assert.equal(cfg.severity.G7, 'fail');
  assert.equal(cfg.severity.S1, 'fail');
  assert.equal(cfg.severity.S2, 'warn');
});

test('s2 default: ambang heuristik deklarasi ↔ terukur', () => {
  assert.deepEqual(cfg.s2, {
    minSignatureShare: 0.15, cutOnlyMax: 0.1, flatCv: 0.25, risingRatio: 1.2, peakRatio: 1.2, peakGap: 3,
  });
});
