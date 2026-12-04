import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audioGates, parseEbur, assertFrames } from '../../scripts/review/gates-audio.mjs';
import { ffprobeInfo, loadDefaults, ReviewError } from '../../scripts/review/ffmpeg.mjs';
import { makeClip } from './fixtures.mjs';

const cfg = loadDefaults();

// Sine mentah ~ -21,7 LUFS dengan puncak ~ -17 dBFS; gainDb menggeser keduanya.
async function gatesFor(name, audio, o = {}, seconds = 10) {
  const p = await makeClip(name, { seconds, video: 'static', audio });
  const info = await ffprobeInfo(p);
  const gates = await audioGates(p, info, { mode: 'optional', allowSilence: [], ...o }, cfg);
  return { gates, by: Object.fromEntries(gates.map((g) => [g.id, g])), info };
}

const IDS = ['A1', 'A2', 'A3', 'A4', 'A5'];

test('selalu lima gate A1..A5', async () => {
  const { gates } = await gatesFor('au-ln14', { gainDb: 0, loudnorm: -14 });
  assert.deepEqual(gates.map((g) => g.id), IDS);
});

test('tanpa audio + optional → kelima gate NA "video bisu"', async () => {
  const { gates } = await gatesFor('au-silent-video', null);
  assert.deepEqual(gates.map((g) => g.id), IDS);
  for (const g of gates) {
    assert.equal(g.status, 'NA');
    assert.match(g.value, /video bisu/);
  }
});

test('tanpa audio + required → A1 FAIL', async () => {
  const { by } = await gatesFor('au-silent-video', null, { mode: 'required' });
  assert.equal(by.A1.status, 'FAIL');
  assert.match(by.A1.value, /video bisu/);
  assert.notEqual(by.A1.advice, '');
});

test('mode none → semua NA, juga pada klip beraudio', async () => {
  const { gates } = await gatesFor('au-ln14', { gainDb: 0, loudnorm: -14 }, { mode: 'none' });
  assert.deepEqual(gates.map((g) => g.id), IDS);
  assert.ok(gates.every((g) => g.status === 'NA'));
});

test('A1: loudnorm -14 → PASS', async () => {
  const { by } = await gatesFor('au-ln14', { gainDb: 0, loudnorm: -14 });
  assert.equal(by.A1.status, 'PASS');
  assert.match(by.A1.value, /LUFS/);
});

test('A1: terlalu pelan (-30 dB) → FAIL', async () => {
  const { by } = await gatesFor('au-g-30', { gainDb: -30 });
  assert.equal(by.A1.status, 'FAIL');
  assert.notEqual(by.A1.advice, '');
});

test('A1: sine mentah ~ -21,7 LUFS → FAIL', async () => {
  const { by } = await gatesFor('au-g0', { gainDb: 0 });
  assert.equal(by.A1.status, 'FAIL');
});

test('A1: severity warn → WARN', async () => {
  const p = await makeClip('au-g0', { seconds: 10, video: 'static', audio: { gainDb: 0 } });
  const info = await ffprobeInfo(p);
  const c = { ...cfg, severity: { ...cfg.severity, A1: 'warn' } };
  const gates = await audioGates(p, info, { mode: 'optional', allowSilence: [] }, c);
  assert.equal(gates[0].status, 'WARN');
});

test('A2: puncak ~ -0,5 dBFS → WARN atau FAIL', async () => {
  const { by } = await gatesFor('au-g15.8', { gainDb: 15.8 });
  assert.ok(['WARN', 'FAIL'].includes(by.A2.status), by.A2.value);
});

test('A2: +6 dB di atas 0 dBFS → FAIL', async () => {
  const { by } = await gatesFor('au-g24', { gainDb: 24 });
  assert.equal(by.A2.status, 'FAIL');
  assert.notEqual(by.A2.advice, '');
});

test('A2: sine sekitar -6 dBFS → PASS', async () => {
  const { by } = await gatesFor('au-g10', { gainDb: 10 });
  assert.equal(by.A2.status, 'PASS');
  assert.match(by.A2.value, /dBFS/);
});

test('A3: suara baru mulai di 1,0 dtk → FAIL', async () => {
  const { by } = await gatesFor('au-delay1', { gainDb: 10, startDelay: 1.0 });
  assert.equal(by.A3.status, 'FAIL');
});

test('A3: suara mulai di 0,1 dtk → PASS', async () => {
  const { by } = await gatesFor('au-delay01', { gainDb: 10, startDelay: 0.1 });
  assert.equal(by.A3.status, 'PASS');
});

test('A3: delay 1,0 dtk tapi allowSilence [[0,1.2]] → PASS', async () => {
  const { by } = await gatesFor('au-delay1', { gainDb: 10, startDelay: 1.0 }, { allowSilence: [[0, 1.2]] });
  assert.equal(by.A3.status, 'PASS');
});

test('A4: senyap 4-6 dtk → FAIL, nilai memuat "2"', async () => {
  const { by } = await gatesFor('au-sil46', { gainDb: 10, silence: [4, 6] });
  assert.equal(by.A4.status, 'FAIL');
  assert.match(by.A4.value, /2/);
  assert.equal(by.A3.status, 'PASS'); // senyap di tengah bukan urusan A3
  assert.equal(by.A5.status, 'PASS'); // dan bukan urusan A5
});

test('A4: senyap 4-6 dtk dengan allowSilence [[4,6]] → PASS', async () => {
  const { by } = await gatesFor('au-sil46', { gainDb: 10, silence: [4, 6] }, { allowSilence: [[4, 6]] });
  assert.equal(by.A4.status, 'PASS');
});

test('A4: allowSilence > 20% durasi → WARN "senyap diizinkan > 20 %"', async () => {
  const { by } = await gatesFor('au-sil46', { gainDb: 10, silence: [4, 6] }, { allowSilence: [[4, 6], [0, 1]] });
  assert.equal(by.A4.status, 'WARN');
  assert.ok(by.A4.value.includes('senyap diizinkan > 20 %') || by.A4.advice.includes('senyap diizinkan > 20 %'));
});

test('A4: allowSilence tepat di bawah ambang (<= 20%) tidak WARN', async () => {
  const { by } = await gatesFor('au-sil46', { gainDb: 10, silence: [4, 6] }, { allowSilence: [[4, 6]] });
  assert.equal(by.A4.status, 'PASS');
});

test('A5: fade-out 4 dtk → FAIL', async () => {
  const { by } = await gatesFor('au-fade4', { gainDb: 10, fadeOutLast: 4 });
  assert.equal(by.A5.status, 'FAIL');
  assert.notEqual(by.A5.advice, '');
});

test('A5: tanpa fade → PASS', async () => {
  const { by } = await gatesFor('au-g10', { gainDb: 10 });
  assert.equal(by.A5.status, 'PASS');
});

test('A5: fade-out 1 dtk → PASS', async () => {
  const { by } = await gatesFor('au-fade1', { gainDb: 10, fadeOutLast: 1 });
  assert.equal(by.A5.status, 'PASS');
});

test('klip 2 dtk beraudio tidak melempar', async () => {
  const { gates } = await gatesFor('au-short2', { gainDb: 10 }, {}, 2);
  assert.deepEqual(gates.map((g) => g.id), IDS);
  assert.ok(gates.every((g) => ['PASS', 'WARN', 'FAIL'].includes(g.status)));
});

test('senyap sampai akhir dihitung ke A5, bukan A4', async () => {
  const { by } = await gatesFor('au-sil-tail4', { gainDb: 10, silence: [6, 10] });
  assert.equal(by.A4.status, 'PASS');
  assert.equal(by.A5.status, 'FAIL');
});

test('senyap sampai akhir yang diizinkan → A5 PASS', async () => {
  const { by } = await gatesFor('au-sil-tail4', { gainDb: 10, silence: [6, 10] }, { allowSilence: [[6, 10]] });
  assert.equal(by.A5.status, 'PASS');
});

test('senyap ujung 2 dtk (> a4.maxHole 1,5) → A5 FAIL, saran menyebut --allow-silence', async () => {
  const { by } = await gatesFor('au-sil-tail2', { gainDb: 10, silence: [8, 10] });
  assert.equal(by.A4.status, 'PASS');
  assert.equal(by.A5.status, 'FAIL');
  assert.match(by.A5.advice, /--allow-silence/);
});

test('senyap ujung 2 dtk yang diizinkan penuh → A5 tidak gagal karenanya', async () => {
  const { by } = await gatesFor('au-sil-tail2', { gainDb: 10, silence: [8, 10] }, { allowSilence: [[8, 10]] });
  assert.equal(by.A5.status, 'PASS');
});

test('parseEbur: keluaran tanpa baris frame → frames kosong, assertFrames melempar ReviewError', () => {
  const canned = 'Summary:\n\n  Integrated loudness:\n    I:         -14.0 LUFS\n\n  True peak:\n    Peak:       -8.8 dBFS\n';
  const parsed = parseEbur(canned);
  assert.equal(parsed.I, -14);
  assert.equal(parsed.frames.length, 0);
  assert.throws(() => assertFrames(parsed, 10, 'x.mp4'), (e) => e instanceof ReviewError && e.exit === 2 && /Kurva loudness/.test(e.message));
  assert.doesNotThrow(() => assertFrames(parsed, 0.5, 'x.mp4'));
});

test('parseEbur: baris frame normal terbaca', () => {
  const canned = '[Parsed_ebur128_0 @ 0x1] t: 0.4 TARGET:-23 LUFS    M: -20.5 S: -120.7 I: -20.5 LUFS LRA: 0.0 LU\nSummary:\n  I:   -20.5 LUFS\n  Peak:  -3.0 dBFS\n';
  const parsed = parseEbur(canned);
  assert.deepEqual(parsed.frames, [{ t: 0.4, m: -20.5 }]);
  assert.equal(parsed.peak, -3);
});

test('trek audio senyap + optional → A1..A5 NA "audio senyap (tanpa suara)"', async () => {
  const { gates } = await gatesFor('au-anullsrc', { silent: true }, {}, 6);
  assert.deepEqual(gates.map((g) => g.id), IDS);
  for (const g of gates) {
    assert.equal(g.status, 'NA', `${g.id} ${g.value}`);
    assert.match(g.value, /audio senyap \(tanpa suara\)/);
  }
});

test('trek audio senyap + required → A1 FAIL dengan saran menambah suara', async () => {
  const { by } = await gatesFor('au-anullsrc', { silent: true }, { mode: 'required' }, 6);
  assert.equal(by.A1.status, 'FAIL');
  assert.match(by.A1.value, /audio senyap/);
  assert.match(by.A1.advice, /narasi|musik/);
});

test('trek pelan tapi ada (-30 dB) tetap diukur, bukan NA', async () => {
  const { by } = await gatesFor('au-g-30', { gainDb: -30 });
  assert.notEqual(by.A1.status, 'NA');
  assert.match(by.A1.value, /LUFS/);
  assert.notEqual(by.A4.status, 'NA');
});
