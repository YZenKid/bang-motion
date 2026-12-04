import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDefaults } from '../../scripts/review/ffmpeg.mjs';

// Menyematkan default yang dikirim (hasil kalibrasi Task 7, references/review.md).
// Mengubah nilai-nilai ini berarti mengkalibrasi ulang dan memperbarui dokumen.
const cfg = loadDefaults();

test('severity default: G2, G8, L3 = warn; gerbang lain (termasuk L1) = fail', () => {
  const warn = new Set(['G2', 'G8', 'L3']);
  const ids = ['G0', 'G2', 'G3', 'G6', 'G8', 'A1', 'A2', 'A3', 'A4', 'A5', 'L1', 'L3'];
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
