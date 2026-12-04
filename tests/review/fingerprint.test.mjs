import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeFingerprint, extractFingerprint, fingerprintDistance } from '../../scripts/review/fingerprint.mjs';
import { windowKinds, analyzeMotion, analysisSize, ANALYSIS_FPS } from '../../scripts/review/motion.mjs';
import { sceneCuts, chapterBounds } from '../../scripts/review/chapters.mjs';
import { ffprobeInfo, grayFrames, framesAt, loadDefaults, ReviewError } from '../../scripts/review/ffmpeg.mjs';
import { loudnessFrames } from '../../scripts/review/gates-audio.mjs';
import { makeClip } from './fixtures.mjs';

const cfg = loadDefaults();
const sum = (a) => a.reduce((s, v) => s + v, 0);

function synth(extra = {}) {
  const pairs = [];
  for (let i = 0; i < 100; i++) {
    pairs.push({ t: (i + 0.5) / 5, dx: 0, dy: 0, ds: 0, energy: 1 + (i % 7), fx: 0, fy: 0 });
  }
  const rgb = () => new Uint8Array(32 * 18 * 3).map((_, i) => (i * 7) % 256);
  const gray = () => new Uint8Array(72).map((_, i) => (i * 13) % 256);
  const loud = Array.from({ length: 200 }, (_, i) => ({ t: (i + 1) / 10, m: -20 - (i % 10) }));
  return {
    duration: 20,
    chapters: [{ start: 0, end: 7 }, { start: 7, end: 20 }],
    cuts: [3, 7, 40],
    pairs,
    kinds: [{ kind: 'sweep' }, { kind: 'sweep' }, { kind: 'zoom' }, { kind: 'still' }],
    chapterRgb: [rgb(), rgb()],
    chapterGray: [gray(), gray()],
    loud,
    ...extra,
  };
}

/** Pasangan sintetis 5 fps; fx dihitung dari indeks pasangan. */
function pairsFrom(n, fn) {
  return Array.from({ length: n }, (_, i) => {
    const v = fn(i);
    return { t: (i + 0.5) / 5, dx: (v.fx ?? 0) * 96, dy: 0, ds: v.ds ?? 0, energy: 1, fx: v.fx ?? 0, fy: v.fy ?? 0 };
  });
}

test('computeFingerprint: bentuk dan normalisasi', () => {
  const fp = computeFingerprint(synth());
  assert.equal(fp.v, 1);
  assert.equal(fp.duration, 20);
  assert.equal(fp.chapters, 2);
  assert.equal(fp.shots.length, 6);
  assert.ok(Math.abs(sum(fp.shots) - 1) < 1e-3);
  // cut 40 di luar durasi diabaikan: shot 3, 4, 13 dtk -> bin [2,4), [4,8), [8,16)
  assert.deepEqual(fp.shots.map((v) => Math.round(v * 3)), [0, 1, 1, 1, 0, 0]);
  assert.equal(fp.energy.length, 10);
  assert.ok(Math.abs(sum(fp.energy) - 1) < 1e-3);
  assert.deepEqual(fp.camera, [0.5, 0.25, 0, 0.25]);
  assert.equal(fp.palette.length, 64);
  assert.ok(Math.abs(sum(fp.palette) - 1) < 1e-3);
  assert.equal(fp.layout.length, 2);
  assert.match(fp.layout[0], /^[0-9a-f]{16}$/);
  assert.equal(fp.loudness.length, 10);
  assert.ok(Math.abs(sum(fp.loudness) - 1) < 1e-3);
});

test('computeFingerprint: semua angka dibulatkan 4 desimal', () => {
  const fp = computeFingerprint(synth({ duration: 17.123456789 }));
  const nums = [fp.duration, ...fp.shots, ...fp.energy, ...fp.camera, ...fp.palette, ...fp.loudness];
  for (const v of nums) assert.equal(v, Math.round(v * 1e4) / 1e4);
});

test('computeFingerprint: video diam (energy 0) -> energy null, tanpa NaN/Infinity', () => {
  const s = synth();
  s.pairs = s.pairs.map((p) => ({ ...p, energy: 0 }));
  const fp = computeFingerprint(s);
  assert.equal(fp.energy, null);
  const json = JSON.stringify(fp);
  assert.doesNotMatch(json, /NaN|Infinity/);
  const nullKeys = Object.keys(fp).filter((k) => fp[k] === null);
  assert.deepEqual(nullKeys, ['energy']);
});

test('computeFingerprint: tanpa jendela -> camera null; tanpa frame -> palette/layout null; loud bisu -> null', () => {
  const fp = computeFingerprint(synth({
    kinds: [], chapterRgb: [], chapterGray: [],
    loud: Array.from({ length: 30 }, (_, i) => ({ t: (i + 1) / 10, m: -120.7 })),
  }));
  assert.equal(fp.camera, null);
  assert.equal(fp.palette, null);
  assert.equal(fp.layout, null);
  assert.equal(fp.loudness, null);
  assert.equal(computeFingerprint(synth({ loud: null })).loudness, null);
  const allInf = computeFingerprint(synth({ loud: [{ t: 0.1, m: -Infinity }, { t: 0.2, m: -Infinity }] }));
  assert.equal(allInf.loudness, null);
  assert.doesNotMatch(JSON.stringify(computeFingerprint(synth({ pairs: [], cuts: [], loud: [] }))), /NaN|Infinity/);
});

test('computeFingerprint: durasi 0 tidak melempar dan tanpa NaN', () => {
  const fp = computeFingerprint(synth({ duration: 0, chapters: [], cuts: [], pairs: [], loud: [] }));
  assert.equal(fp.shots, null);
  assert.equal(fp.energy, null);
  assert.equal(fp.chapters, 0);
  assert.doesNotMatch(JSON.stringify(fp), /NaN|Infinity/);
});

test('computeFingerprint: dHash 9x8, kiri > kanan = bit 1 (urutan baris, MSB dulu)', () => {
  const ramp = new Uint8Array(72);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) ramp[y * 9 + x] = 200 - x * 10; // menurun ke kanan
  const rev = new Uint8Array(72);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) rev[y * 9 + x] = x * 10; // menaik ke kanan
  const flat = new Uint8Array(72).fill(90);
  const fp = computeFingerprint(synth({ chapterGray: [ramp, rev, flat] }));
  assert.deepEqual(fp.layout, ['ffffffffffffffff', '0000000000000000', '0000000000000000']);
});

test('fingerprintDistance: dengan dirinya sendiri semua 0', () => {
  const fp = computeFingerprint(synth());
  const d = fingerprintDistance(fp, fp);
  assert.deepEqual(Object.keys(d).sort(), ['camera', 'energy', 'layout', 'loudness', 'palette', 'shots']);
  for (const v of Object.values(d)) assert.equal(v, 0);
});

test('fingerprintDistance: camera [1,0,0,0] vs [0,0,0,1] = 1; layout identik 0, dibalik semua bit 1', () => {
  const a = computeFingerprint(synth());
  const b = { ...a, camera: [1, 0, 0, 0], layout: ['00ff00ff00ff00ff', '0123456789abcdef'] };
  const c0 = { ...a, layout: ['0123456789abcdef'] };
  const c = { ...a, camera: [0, 0, 0, 1], layout: ['ff00ff00ff00ff00', 'fedcba9876543210'] };
  const c1 = { ...a, layout: ['fedcba9876543210'] };
  const d = fingerprintDistance(b, c);
  assert.equal(d.camera, 1);
  assert.equal(fingerprintDistance(c0, c1).layout, 1);
  assert.equal(fingerprintDistance(b, b).layout, 0);
});

test('fingerprintDistance: layout memakai Hamming terdekat dua arah (urutan bab tak penting)', () => {
  const a = computeFingerprint(synth());
  const x = { ...a, layout: ['0000000000000000', 'ffffffffffffffff'] };
  const y = { ...a, layout: ['ffffffffffffffff', '0000000000000000'] };
  assert.equal(fingerprintDistance(x, y).layout, 0);
  const z = { ...a, layout: ['0000000000000001'] }; // satu bit dari hash pertama x
  // x->z: (1/64 + 63/64)/2 = 0,5 ; z->x: 1/64 ; rata-rata dua arah
  const d = fingerprintDistance(x, z).layout;
  assert.equal(d, Math.round(((1 / 64 + 63 / 64) / 2 + 1 / 64) / 2 * 1e4) / 1e4);
});

test('fingerprintDistance: dimensi null di salah satu sisi -> null', () => {
  const a = computeFingerprint(synth());
  const quiet = { ...a, loudness: null, energy: null, layout: null, camera: null, palette: null, shots: null };
  const d = fingerprintDistance(a, quiet);
  for (const v of Object.values(d)) assert.equal(v, null);
  assert.equal(fingerprintDistance(quiet, quiet).loudness, null);
});

test('windowKinds: sapuan -> sweep, zoom -> zoom, osilasi -> breath, nol -> still', () => {
  const kindsOf = (pairs) => windowKinds(pairs, cfg).map((w) => w.kind);
  const share = (ks, k) => ks.filter((x) => x === k).length / ks.length;
  const sweep = kindsOf(pairsFrom(40, () => ({ fx: 0.01 })));
  assert.ok(share(sweep, 'sweep') > 0.9, sweep.join());
  const tilt = kindsOf(pairsFrom(40, () => ({ fy: 0.01 })));
  assert.ok(share(tilt, 'sweep') > 0.9);
  const zoom = kindsOf(pairsFrom(40, () => ({ ds: 0.01 })));
  assert.ok(share(zoom, 'zoom') > 0.9);
  const both = kindsOf(pairsFrom(40, () => ({ fx: 0.01, ds: 0.01 })));
  assert.ok(share(both, 'zoom') > 0.9, 'zoom menang atas sweep');
  const breath = kindsOf(pairsFrom(40, (i) => ({ fx: i % 2 ? 0.004 : -0.004 })));
  assert.ok(share(breath, 'breath') > 0.9, breath.join());
  const still = kindsOf(pairsFrom(40, () => ({})));
  assert.ok(still.length > 0 && still.every((k) => k === 'still'));
  assert.deepEqual(windowKinds([], cfg), []);
});

test('windowKinds: jendela sama dengan G6 (g6.windowSec, tanpa merentang celah)', () => {
  const pairs = pairsFrom(40, () => ({ fx: 0.01 })).filter((p) => p.t < 3 || p.t > 4); // celah 1 dtk
  const ks = windowKinds(pairs, cfg);
  // 5 pasangan/jendela, jendela yang merentang celah dibuang: tidak ada jendela dengan t di celah
  for (const w of ks) assert.ok(w.t < 3 || w.t > 4, `t=${w.t}`);
  const L = Math.round(cfg.g6.windowSec * ANALYSIS_FPS);
  assert.ok(ks.length > 0 && ks.length < pairs.length - L + 1, 'jendela di tepi celah dibuang');
});

test('framesAt: ukuran frame sesuai pix dan satu array per waktu', async () => {
  const p = await makeClip('fp-a', { seconds: 6, video: 'sweep', tint: '0x3366cc' });
  const rgb = await framesAt(p, [0, 0.2, 3], { w: 32, h: 18, pix: 'rgb24' });
  assert.equal(rgb.length, 3);
  for (const f of rgb) assert.equal(f.length, 32 * 18 * 3);
  const gray = await framesAt(p, [0], { w: 9, h: 8, pix: 'gray' });
  assert.equal(gray[0].length, 72);
  assert.deepEqual(await framesAt(p, [], { w: 9, h: 8, pix: 'gray' }), []);
  // sapuan: frame t=0 dan t=3 berbeda
  assert.notDeepEqual(Array.from(rgb[0]), Array.from(rgb[2]));
});

test('framesAt: waktu tepat di ujung klip memakai mundur terdokumentasi; jauh melewati akhir -> ReviewError satu baris', async () => {
  const p = await makeClip('fp-a', { seconds: 6, video: 'sweep', tint: '0x3366cc' });
  const end = await framesAt(p, [6], { w: 8, h: 8, pix: 'gray' });
  assert.equal(end[0].length, 64);
  await assert.rejects(framesAt(p, [100], { w: 8, h: 8, pix: 'gray' }), (e) => {
    assert.ok(e instanceof ReviewError);
    assert.equal(e.message.split('\n').length, 1);
    assert.match(e.message, /100/);
    return true;
  });
});

test('framesAt: berkas rusak/tidak ada -> ReviewError satu baris', async () => {
  await assert.rejects(framesAt('/tidak/ada/video.mp4', [0], { w: 8, h: 8, pix: 'gray' }), (e) => {
    assert.ok(e instanceof ReviewError);
    assert.equal(e.message.split('\n').length, 1);
    return true;
  });
});

test('loudnessFrames: kurva M per 0,1 dtk', async () => {
  const p = await makeClip('fp-loud', { seconds: 3, video: 'static', audio: { gainDb: -11 } });
  const fr = await loudnessFrames(p);
  assert.ok(fr.length >= 25 && fr.length <= 31, `n=${fr.length}`);
  assert.ok(Math.abs(fr[1].t - fr[0].t - 0.1) < 0.01);
  assert.ok(fr[fr.length - 1].m > -40);
});

/** Pipeline yang sama dengan scripts/review.mjs. */
async function fingerprintOf(file) {
  const info = await ffprobeInfo(file);
  const cuts = await sceneCuts(file, cfg);
  const chapters = chapterBounds(info.duration, cuts, null, cfg);
  const { w, h } = analysisSize(info.width, info.height);
  const frames = await grayFrames(file, { fps: ANALYSIS_FPS, w, h });
  const { pairs } = analyzeMotion(frames, w, h, ANALYSIS_FPS, cuts);
  return { fp: await extractFingerprint(file, info, chapters, cuts, pairs, cfg), info };
}

test('ffmpeg: klip serupa berdekatan, klip beda jauh', async () => {
  const a = await makeClip('fp-a', { seconds: 6, video: 'sweep', tint: '0x3366cc' });
  const b = await makeClip('fp-b', { seconds: 6, video: 'sweep', tint: '0x3366cc', seed: 2 });
  const c = await makeClip('fp-c', { seconds: 6, video: 'static', tint: '0xcc6633' });
  const [fa, fb, fc] = (await Promise.all([a, b, c].map(fingerprintOf))).map((r) => r.fp);
  const ab = fingerprintDistance(fa, fb);
  const ac = fingerprintDistance(fa, fc);
  assert.ok(ab.palette < 0.1, `palette a-b ${ab.palette}`);
  assert.ok(ab.camera < 0.1, `camera a-b ${ab.camera}`);
  assert.ok(ac.palette > 0.3, `palette a-c ${ac.palette}`);
  assert.ok(ac.camera > 0.5, `camera a-c ${ac.camera}`);
  assert.doesNotMatch(JSON.stringify([fa, fb, fc]), /NaN|Infinity/);
});

test('ffmpeg: klip 1,5 dtk bisu satu bab -> loudness null, chapters 1, tanpa NaN', async () => {
  const p = await makeClip('fp-short', { seconds: 1.5, video: 'static', audio: { silent: true } });
  const { fp, info } = await fingerprintOf(p);
  assert.equal(info.hasAudio, true);
  assert.equal(fp.loudness, null);
  assert.equal(fp.chapters, 1);
  assert.doesNotMatch(JSON.stringify(fp), /NaN|Infinity/);
});

test('ffmpeg: klip tanpa trek audio -> loudness null', async () => {
  const p = await makeClip('fp-noaudio', { seconds: 4, video: 'sweep', tint: '0x3366cc' });
  const { fp, info } = await fingerprintOf(p);
  assert.equal(info.hasAudio, false);
  assert.equal(fp.loudness, null);
});

test('extractFingerprint: bab > 24 diambil 24 merata (sama dengan contact sheet)', async () => {
  const p = await makeClip('fp-a', { seconds: 6, video: 'sweep', tint: '0x3366cc' });
  const info = await ffprobeInfo(p);
  const chapters = Array.from({ length: 30 }, (_, i) => ({ start: i * 0.2, end: (i + 1) * 0.2 }));
  const fp = await extractFingerprint(p, info, chapters, [], [], cfg);
  assert.equal(fp.chapters, 30);
  assert.equal(fp.layout.length, 24);
  assert.equal(fp.camera, null); // tanpa pasangan gerak
});
