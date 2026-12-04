import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapterBounds, sceneCuts } from '../../scripts/review/chapters.mjs';
import { run, loadDefaults } from '../../scripts/review/ffmpeg.mjs';
import { makeClip } from './fixtures.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const cfg = loadDefaults();
const spans = (cs) => cs.map((c) => [c.start, c.end]);
const synth = (cs) => cs.map((c) => c.synthetic === true);

test('chapterBounds: penanda eksplisit dipakai apa adanya', () => {
  const cs = chapterBounds(12, [], [0, 5, 10], cfg);
  assert.deepEqual(spans(cs), [[0, 5], [5, 10], [10, 12]]);
  assert.deepEqual(synth(cs), [false, false, false]);
});

test('chapterBounds: eksplisit tanpa 0 tetap mulai dari 0', () => {
  assert.deepEqual(spans(chapterBounds(12, [], [4, 8], cfg)), [[0, 4], [4, 8], [8, 12]]);
});

test('chapterBounds: cut terlalu dekat dibuang (minLen)', () => {
  const cs = chapterBounds(12, [2, 2.5, 8], null, cfg);
  assert.deepEqual(spans(cs), [[0, 8], [8, 12]]);
  assert.deepEqual(synth(cs), [false, false]);
});

test('chapterBounds: cut terlalu dekat dengan akhir dibuang', () => {
  assert.deepEqual(spans(chapterBounds(12, [5, 11], null, cfg)), [[0, 5], [5, 12]]);
});

test('chapterBounds: tanpa cut memakai jendela fallback', () => {
  const cs = chapterBounds(25, [], null, cfg);
  assert.deepEqual(spans(cs), [[0, 10], [10, 20], [20, 25]]);
  assert.deepEqual(synth(cs), [true, true, true]);
});

test('chapterBounds: ekor fallback < minLen digabung', () => {
  const cs = chapterBounds(22, [], null, cfg);
  assert.deepEqual(spans(cs), [[0, 10], [10, 22]]);
  assert.deepEqual(synth(cs), [true, true]);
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

test('sceneCuts: klip gabungan dua sumber → potongan dekat titik sambung', async () => {
  const a = await makeClip('cuts-a', { seconds: 4, video: 'sweep', audio: null });
  const b = await makeClip('cuts-b', { seconds: 4, video: 'black', audio: null });
  const out = path.join(os.tmpdir(), 'bang-motion-review-fixtures', `cuts-join-${process.pid}.mp4`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const r = await run('ffmpeg', [
    '-y', '-v', 'error', '-nostdin', '-i', a, '-i', b,
    '-filter_complex', '[0:v][1:v]concat=n=2:v=1:a=0[v]', '-map', '[v]',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', out,
  ]);
  assert.equal(r.code, 0, r.stderr);
  try {
    const cuts = await sceneCuts(out, cfg);
    assert.ok(cuts.some((t) => Math.abs(t - 4) <= 0.2), `cuts ${JSON.stringify(cuts)}`);
  } finally {
    fs.rmSync(out, { force: true });
  }
});

test('sceneCuts: berkas rusak → ReviewError', async () => {
  await assert.rejects(sceneCuts('/tidak/ada.mp4', cfg), (e) => e.name === 'ReviewError');
});

test('chapterBounds: asal bab tercatat di source (explicit | scdet | synthetic)', () => {
  assert.ok(chapterBounds(12, [], [0, 5], cfg).every((c) => c.source === 'explicit'));
  assert.ok(chapterBounds(12, [6], null, cfg).every((c) => c.source === 'scdet'));
  const fb = chapterBounds(25, [], null, cfg);
  assert.ok(fb.every((c) => c.source === 'synthetic' && c.synthetic === true));
});
