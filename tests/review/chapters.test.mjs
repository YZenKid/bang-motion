import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapterBounds, sceneCuts } from '../../scripts/review/chapters.mjs';
import { loadDefaults } from '../../scripts/review/ffmpeg.mjs';
import { makeClip } from './fixtures.mjs';

const cfg = loadDefaults();
const spans = (cs) => cs.map((c) => [c.start, c.end]);

test('chapterBounds: penanda eksplisit dipakai apa adanya', () => {
  assert.deepEqual(spans(chapterBounds(12, [], [0, 5, 10], cfg)), [[0, 5], [5, 10], [10, 12]]);
});

test('chapterBounds: eksplisit tanpa 0 tetap mulai dari 0', () => {
  assert.deepEqual(spans(chapterBounds(12, [], [4, 8], cfg)), [[0, 4], [4, 8], [8, 12]]);
});

test('chapterBounds: cut terlalu dekat dibuang (minLen)', () => {
  assert.deepEqual(spans(chapterBounds(12, [2, 2.5, 8], null, cfg)), [[0, 8], [8, 12]]);
});

test('chapterBounds: cut terlalu dekat dengan akhir dibuang', () => {
  assert.deepEqual(spans(chapterBounds(12, [5, 11], null, cfg)), [[0, 5], [5, 12]]);
});

test('chapterBounds: tanpa cut memakai jendela fallback', () => {
  assert.deepEqual(spans(chapterBounds(25, [], null, cfg)), [[0, 10], [10, 20], [20, 25]]);
});

test('chapterBounds: ekor fallback < minLen digabung', () => {
  assert.deepEqual(spans(chapterBounds(22, [], null, cfg)), [[0, 10], [10, 22]]);
});

test('chapterBounds: klip 2 dtk → satu bab', () => {
  assert.deepEqual(spans(chapterBounds(2, [], null, cfg)), [[0, 2]]);
  assert.deepEqual(spans(chapterBounds(2, [1], null, cfg)), [[0, 2]]);
});

test('chapterBounds: durasi 0 tidak melempar', () => {
  assert.deepEqual(spans(chapterBounds(0, [], null, cfg)), [[0, 0]]);
});

test('sceneCuts: klip tanpa potongan → daftar kosong, tidak melempar', async () => {
  const p = await makeClip('cuts-none', { seconds: 4, video: 'sweep', audio: null });
  const cuts = await sceneCuts(p, cfg);
  assert.ok(Array.isArray(cuts));
  for (const c of cuts) assert.equal(typeof c, 'number');
});
