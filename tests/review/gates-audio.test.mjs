import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audioGates, parseEbur, assertFrames, findDips, plannedSilenceGate } from '../../scripts/review/gates-audio.mjs';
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

const IDS = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'];

test('selalu tujuh gate A1..A7 (A6/A7 NA tanpa cue map)', async () => {
  const { gates, by } = await gatesFor('au-ln14', { gainDb: 0, loudnorm: -14 });
  assert.deepEqual(gates.map((g) => g.id), IDS);
  for (const id of ['A6', 'A7']) {
    assert.equal(by[id].status, 'NA');
    assert.match(by[id].value, /tanpa cue map/);
  }
});

test('tanpa audio + optional → ketujuh gate NA "video bisu"', async () => {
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
  const { by } = await gatesFor('au-g17_5', { gainDb: 17.5 });
  // Jaga agar fixture benar-benar berada di sekitar 0 dBFS. Puncak AAC bergantung versi ffmpeg;
  // bila bergeser, uji ini gagal di sini (minta gain fixture dikalibrasi ulang), bukan di vonis A2.
  const peak = Number((/-?\d+[,.]\d+/.exec(by.A2.value)?.[0] ?? '').replace(',', '.'));
  assert.ok(peak >= -1 && peak <= 1, `puncak fixture ${by.A2.value} tidak lagi dekat 0 dBFS`);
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
  assert.ok(gates.slice(0, 5).every((g) => ['PASS', 'WARN', 'FAIL'].includes(g.status)));
  assert.ok(gates.slice(5).every((g) => g.status === 'NA'));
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

test('trek audio senyap + optional → A1..A7 NA "audio senyap (tanpa suara)"', async () => {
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

// --- A6/A7: cue map (v1.23). Kehadiran suara/hening yang direncanakan, bukan selaras suara↔gambar. ---

// Logika deteksi diuji dengan severity fail eksplisit (pola v1.21); default A6/A7 = warn.
const strict = { ...cfg, severity: { ...cfg.severity, A6: 'fail', A7: 'fail' } };
const cue = (kind, start, end, row = 1) => ({
  row, chapter: 1, start, end, image: 'gambar', sound: 'suara', kind, cause: null, explicitEnd: true,
});

async function cueGates(name, audio, cues, extra = {}, seconds = 10) {
  const p = await makeClip(name, { seconds, video: 'static', audio });
  const info = await ffprobeInfo(p);
  const gates = await audioGates(p, info, { mode: 'optional', allowSilence: [], cues, ...extra }, strict);
  return Object.fromEntries(gates.map((g) => [g.id, g]));
}

const curve = (hole, depth = -40) => Array.from({ length: 101 }, (_, i) => {
  const t = Math.round(i) / 10;
  return { t, m: t >= hole[0] - 1e-9 && t <= hole[1] + 1e-9 ? depth : -14 };
});

// Kurva M ebur128 = jendela 0,4 dtk (a6.windowSec) yang BERAKHIR di t: hening nyata a–b tampak
// sebagai frame rendah kira-kira dari a + 0,4 sampai b. findDips mengembalikan rentang waktu audio.
test('findDips: frame rendah 5,4–6,0 (hening nyata 5–6) → satu dip ≈5–6 dalam waktu audio', () => {
  const dips = findDips(curve([5.4, 6]), -14, cfg);
  assert.equal(dips.length, 1);
  assert.ok(Math.abs(dips[0].start - 5) < 0.11, String(dips[0].start));
  assert.ok(Math.abs(dips[0].end - 6) < 0.11, String(dips[0].end));
  assert.ok(dips[0].depthLu >= cfg.a6.minDipLu);
});

test('findDips: panjang dip = rentang frame + a6.windowSec; lebih pendek dari minDipSec → tidak ada dip', () => {
  // satu frame rendah = 0,4 dtk audio ≥ 0,3: dip
  assert.equal(findDips(curve([5, 5]), -14, cfg).length, 1);
  // minDipSec 1 dtk: rentang 0,2 + 0,4 = 0,6 dtk < 1 → bukan dip
  const long = { ...cfg, a6: { ...cfg.a6, minDipSec: 1 } };
  assert.deepEqual(findDips(curve([5, 5.2]), -14, long), []);
  assert.equal(findDips(curve([3, 4], -Infinity), -14, cfg).length, 1);
  // turun 3 LU saja bukan dip
  assert.deepEqual(findDips(curve([3, 6], -17), -14, cfg), []);
});

// Lubang nyata pendek pada klip sine (Important 1, fix round 1): lubang 0,5 dan 0,65 dtk dulu
// "terlalu singkat" karena panjang diukur pada kurva M tanpa panjang jendela.
for (const [len, ok] of [[0.5, true], [0.65, true], [0.75, true], [0.2, false]]) {
  test(`A6: lubang nyata ${len} dtk + cue hening yang sama → ${ok ? 'PASS' : 'gagal'}`, async () => {
    const by = await cueGates(`au-hole-${len}`, { gainDb: 10, holes: [[4, 4 + len]] }, [cue('hening', 4, 4 + len)]);
    if (ok) assert.equal(by.A6.status, 'PASS', by.A6.value + by.A6.advice);
    else {
      assert.equal(by.A6.status, 'FAIL');
      assert.match(by.A6.advice, /tidak ada hening/);
      assert.doesNotMatch(by.A6.advice, /< 0,3 dtk\)/); // tidak pernah mengaku lubang < minDipSec tanpa ukuran
    }
  });
}

test('A6: lubang 4–5 dtk + cue hening 4–5 → PASS "hening terencana ada 1/1"', async () => {
  const by = await cueGates('au-holes45', { gainDb: 10, holes: [[4, 5]] }, [cue('hening', 4, 5)]);
  assert.equal(by.A6.status, 'PASS', by.A6.value + by.A6.advice);
  assert.match(by.A6.value, /hening terencana ada 1\/1/);
});

test('A6: cue hening 7–8 pada klip tanpa lubang → gagal, saran menyebut 7,0', async () => {
  const by = await cueGates('au-g10', { gainDb: 10 }, [cue('hening', 7, 8)]);
  assert.equal(by.A6.status, 'FAIL');
  assert.match(by.A6.value, /0\/1/);
  assert.match(by.A6.advice, /7,0/);
  assert.match(by.A6.advice, /≥ 8,1 LU/);
  assert.match(by.A6.advice, /hapus baris hening/);
});

test('A6: turun 3 dB di 4–5 (bukan bisu) → gagal "hanya turun"', async () => {
  const by = await cueGates('au-dip3', { gainDb: 10, holes: [[4, 5]], dipDb: 3 }, [cue('hening', 4, 5)]);
  assert.equal(by.A6.status, 'FAIL');
  assert.match(by.A6.advice, /hanya turun \d/);
});

test('A6/A7: severity default warn → WARN, bukan FAIL', async () => {
  const p = await makeClip('au-g10', { seconds: 10, video: 'static', audio: { gainDb: 10 } });
  const info = await ffprobeInfo(p);
  const gates = await audioGates(p, info, { mode: 'optional', allowSilence: [], cues: [cue('hening', 7, 8)] }, cfg);
  assert.equal(gates.find((g) => g.id === 'A6').status, 'WARN');
});

test('A7: cue musik 2–4 pada klip bersuara → PASS, nilai memuat "(hadir, bukan selaras)"', async () => {
  const by = await cueGates('au-g10', { gainDb: 10 }, [cue('musik', 2, 4)]);
  assert.equal(by.A7.status, 'PASS', by.A7.value + by.A7.advice);
  assert.match(by.A7.value, /\(hadir, bukan selaras\)/);
  assert.equal(by.A6.status, 'NA'); // tanpa baris hening
});

test('A7: cue musik 4–6 pada klip bisu 4–6 → gagal, nilai tetap "(hadir, bukan selaras)"', async () => {
  const by = await cueGates('au-holes46', { gainDb: 10, holes: [[4, 6]] }, [cue('musik', 4, 6)]);
  assert.equal(by.A7.status, 'FAIL');
  assert.match(by.A7.value, /\(hadir, bukan selaras\)/);
  assert.match(by.A7.advice, /4,0/);
});

test('A6/A7: cue di luar durasi diabaikan, yang muat tetap dinilai', async () => {
  const by = await cueGates('au-g10', { gainDb: 10 }, [cue('musik', 2, 4, 1), cue('hening', 12, 14, 2), cue('musik', 15, 20, 3)]);
  assert.equal(by.A7.status, 'PASS');
  assert.match(by.A7.value, /1\/1/);
  assert.equal(by.A6.status, 'NA');
});

test('bisu dengan cue suara → A1..A7 NA "video bisu"', async () => {
  const by = await cueGates('au-silent-video', null, [cue('musik', 0, 4), cue('hening', 4, 5)]);
  for (const id of IDS) {
    assert.equal(by[id].status, 'NA', id);
    assert.match(by[id].value, /video bisu/);
  }
});

test('trek senyap dengan cue suara → A6/A7 NA "audio senyap"', async () => {
  const by = await cueGates('au-anullsrc', { silent: true }, [cue('musik', 0, 4)], {}, 6);
  assert.match(by.A7.value, /audio senyap/);
  assert.equal(by.A7.status, 'NA');
});

test('parseEbur: "M: nan" (senyap digital) tidak masuk frames tetapi masuk curve sebagai -inf', () => {
  const canned = '[Parsed_ebur128_0 @ 0x1] t: 0.4 TARGET:-23 LUFS    M: -20.5 S: -120.7 I: -20.5 LUFS LRA: 0.0 LU\n'
    + '[Parsed_ebur128_0 @ 0x1] t: 0.5 TARGET:-23 LUFS    M:   nan S: -12.9 I: -20.5 LUFS LRA: 0.0 LU\n'
    + 'Summary:\n  I:   -20.5 LUFS\n  Peak:  -3.0 dBFS\n';
  const parsed = parseEbur(canned);
  assert.deepEqual(parsed.frames, [{ t: 0.4, m: -20.5 }]);
  assert.deepEqual(parsed.curve, [{ t: 0.4, m: -20.5 }, { t: 0.5, m: -Infinity }]);
});

test('A6 (murni): turun dalam tetapi lebih singkat dari minDipSec → saran menyebut panjang terukur', () => {
  const long = { ...strict, a6: { ...cfg.a6, minDipSec: 1 } };
  const frames = curve([5.0, 5.2], -40); // 0,2 + 0,4 = 0,6 dtk audio < 1
  const g = plannedSilenceGate([cue('hening', 5, 6)], { I: -14, frames, curve: frames }, long);
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /turun 26,0 LU tetapi hanya 0,6 dtk \(< 1 dtk\)/);
  assert.doesNotMatch(g.advice, /hanya turun/);
  const flat = curve([5, 6], -17);
  const h = plannedSilenceGate([cue('hening', 5, 6)], { I: -14, frames: flat, curve: flat }, strict);
  assert.match(h.advice, /hanya turun 3,0 LU/);
});
