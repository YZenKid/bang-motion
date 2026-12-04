import { test } from 'node:test';
import assert from 'node:assert/strict';
import { videoHealthGates } from '../../scripts/review/gates-video.mjs';
import { chapterBounds } from '../../scripts/review/chapters.mjs';
import { ffprobeInfo, loadDefaults } from '../../scripts/review/ffmpeg.mjs';
import { makeClip } from './fixtures.mjs';

const cfg = loadDefaults();

async function gatesFor(name, spec, opts = {}, chapters = null) {
  const p = await makeClip(name, spec);
  const info = await ffprobeInfo(p);
  const chs = chapters ?? [{ start: 0, end: info.duration }];
  const r = await videoHealthGates(p, info, chs, cfg, opts);
  const by = Object.fromEntries(r.gates.map((g) => [g.id, g]));
  return { ...r, by, info };
}

test('G0: klip hitam penuh → FAIL', async () => {
  const { by } = await gatesFor('black-all', { seconds: 4, video: 'black', audio: null });
  assert.equal(by.G0.status, 'FAIL');
});

test('G0: klip normal → PASS', async () => {
  const { by } = await gatesFor('g-normal', { seconds: 4, video: 'sweep', audio: null });
  assert.equal(by.G0.status, 'PASS');
});

test('G0: expect 1920x1080 pada klip 640x360 → FAIL', async () => {
  const { by } = await gatesFor('g-normal', { seconds: 4, video: 'sweep', audio: null },
    { expect: { w: 1920, h: 1080 } });
  assert.equal(by.G0.status, 'FAIL');
  assert.match(by.G0.advice, /1920/);
});

test('G0: vertikal 360x640 tanpa expect → PASS', async () => {
  const { by } = await gatesFor('g-vertical', { seconds: 4, video: 'sweep', w: 360, h: 640, audio: null });
  assert.equal(by.G0.status, 'PASS');
});

test('G2: freeze 2 dtk di tengah → FAIL dan nilai memuat 2', async () => {
  const { by } = await gatesFor('g-freeze2', { seconds: 8, video: 'sweep', freeze: [3, 5], audio: null });
  assert.equal(by.G2.status, 'FAIL');
  assert.match(by.G2.value, /2/);
});

test('G2: freeze 0,5 dtk → PASS', async () => {
  const { by } = await gatesFor('g-freeze05', { seconds: 8, video: 'sweep', freeze: [3, 3.5], audio: null });
  assert.equal(by.G2.status, 'PASS');
});

test('G2: ekor diam tidak dihitung sebagai G2', async () => {
  const { by, holdSeconds } = await gatesFor('g-tail3', { seconds: 8, video: 'sweep', tailHold: 3, audio: null });
  assert.equal(by.G2.status, 'PASS');
  assert.ok(holdSeconds > 2.5 && holdSeconds < 3.5, `hold ${holdSeconds}`);
});

test('G3: tailHold 1.0 → PASS', async () => {
  const { by } = await gatesFor('g-tail1', { seconds: 8, video: 'sweep', tailHold: 1.0, audio: null });
  assert.equal(by.G3.status, 'PASS', by.G3.value);
});

test('G3: tailHold 3.0 → FAIL dan advice memuat "potong"', async () => {
  const { by } = await gatesFor('g-tail3', { seconds: 8, video: 'sweep', tailHold: 3, audio: null });
  assert.equal(by.G3.status, 'FAIL');
  assert.match(by.G3.advice, /potong/);
});

test('G3: opts.endHoldMax mempersempit batas atas', async () => {
  const { by } = await gatesFor('g-tail1', { seconds: 8, video: 'sweep', tailHold: 1.0, audio: null },
    { endHoldMax: 0.7 });
  assert.equal(by.G3.status, 'FAIL');
});

test('G3: tanpa hold → FAIL "ekor tidak diam"', async () => {
  const { by } = await gatesFor('g-nohold', { seconds: 8, video: 'sweep', audio: null });
  assert.equal(by.G3.status, 'FAIL');
  assert.match(by.G3.advice + by.G3.value, /ekor tidak diam/);
});

test('G3: bab terakhir 30% durasi → FAIL', async () => {
  const chapters = [{ start: 0, end: 7 }, { start: 7, end: 10 }];
  const { by } = await gatesFor('g-tail1-10', { seconds: 10, video: 'sweep', tailHold: 1.0, audio: null }, {}, chapters);
  assert.equal(by.G3.status, 'FAIL');
  assert.match(by.G3.advice + by.G3.value, /bab terakhir/i);
});

test('G3: klip ~20 dtk tanpa cut (bab sintetis) dengan end hold normal tidak gagal di porsi bab', async () => {
  const p = await makeClip('g-20s', { seconds: 20, video: 'breath', tailHold: 1.0, audio: null });
  const info = await ffprobeInfo(p);
  const chapters = chapterBounds(info.duration, [], null, cfg); // 0-10, 10-20 (last 50%, synthetic)
  assert.equal(chapters.at(-1).synthetic, true);
  const r = await videoHealthGates(p, info, chapters, cfg, {});
  const g3 = r.gates.find((g) => g.id === 'G3');
  assert.equal(g3.status, 'PASS', `${g3.value} | ${g3.advice}`);
});

test('G3: bab terakhir eksplisit 30% tetap FAIL', async () => {
  const p = await makeClip('g-tail1-10', { seconds: 10, video: 'sweep', tailHold: 1.0, audio: null });
  const info = await ffprobeInfo(p);
  const chapters = chapterBounds(info.duration, [], [0, 7], cfg);
  assert.equal(chapters.at(-1).synthetic, undefined);
  const r = await videoHealthGates(p, info, chapters, cfg, {});
  assert.equal(r.gates.find((g) => g.id === 'G3').status, 'FAIL');
});

test('klip 2 dtk tidak melempar', async () => {
  const { gates } = await gatesFor('g-short', { seconds: 2, video: 'sweep', tailHold: 1.0, audio: null });
  assert.deepEqual(gates.map((g) => g.id), ['G0', 'G2', 'G3']);
});

test('severity warn → status WARN', async () => {
  const p = await makeClip('black-all', { seconds: 4, video: 'black', audio: null });
  const info = await ffprobeInfo(p);
  const warnCfg = { ...cfg, severity: { ...cfg.severity, G0: 'warn' } };
  const r = await videoHealthGates(p, info, [{ start: 0, end: info.duration }], warnCfg, {});
  assert.equal(r.gates.find((g) => g.id === 'G0').status, 'WARN');
});
