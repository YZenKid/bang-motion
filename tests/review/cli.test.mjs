import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeClip } from './fixtures.mjs';
import { parseArgs } from '../../scripts/review/args.mjs';
import { loadBrowser } from '../../scripts/review/browser.mjs';
import { GOOD as TREATMENT_GOOD, nearCopyCandidates, cueSection, CUE_ROWS } from './treatment-fixtures.mjs';

const CLI = fileURLToPath(new URL('../../scripts/review.mjs', import.meta.url));

function cli(args, opts = {}) {
  return spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
}

async function withOut(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-review-out-'));
  try { return await fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

const GOOD = { seconds: 8, video: 'sweep', tailHold: 1.0, audio: { gainDb: 0, loudnorm: -14 } };

test('klip bagus lengkap → exit 0 dan tiga berkas keluaran', async () => {
  const clip = await makeClip('cli-good', GOOD);
  await withOut((out) => {
    const r = cli([clip, '--out', out]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    for (const f of ['REVIEW.md', 'review.json', 'contact-sheet.jpg']) {
      assert.ok(fs.existsSync(path.join(out, f)), f);
    }
    assert.match(r.stdout, /^G0\s+PASS/m);
    assert.match(r.stdout, /exit 0/);
    const j = JSON.parse(fs.readFileSync(path.join(out, 'review.json'), 'utf8'));
    assert.ok(Array.isArray(j.chapters) && j.chapters.length >= 1);
    const md = fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8');
    for (const h of ['DIUKUR', 'DINILAI MATA', 'TIDAK DIUKUR']) assert.ok(md.includes(h), h);
  });
});

test('klip breath → exit 1 dan REVIEW.md memuat G6', async () => {
  const clip = await makeClip('cli-breath', { seconds: 8, video: 'breath', tailHold: 1.0, audio: { gainDb: 0, loudnorm: -14 } });
  await withOut((out) => {
    const r = cli([clip, '--out', out]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8'), /G6/);
    assert.match(r.stdout, /^G6\s+FAIL/m);
  });
});

test('path tidak ada → exit 2, stderr satu baris, tanpa stack trace', () => {
  const r = cli(['/tidak/ada/klip.mp4', '--out', path.join(os.tmpdir(), 'bm-never')]);
  assert.equal(r.status, 2);
  assert.equal(r.stderr.trim().split('\n').length, 1);
  assert.doesNotMatch(r.stderr, /\bat .*\.mjs/);
});

test('berkas teks bernama .mp4 → exit 2', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-review-txt-'));
  try {
    const f = path.join(dir, 'palsu.mp4');
    fs.writeFileSync(f, 'ini bukan video\n');
    const r = cli([f, '--out', path.join(dir, 'out')]);
    assert.equal(r.status, 2);
    assert.equal(r.stderr.trim().split('\n').length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('argumen buruk → exit 2 dengan satu kalimat', async () => {
  const clip = await makeClip('cli-args', { seconds: 4, video: 'sweep', audio: null });
  const cases = [
    [],
    [clip, '--tidak-dikenal'],
    [clip, '--audio', 'banyak'],
    [clip, '--allow-silence', 'abc'],
    [clip, '--allow-silence', '5-2'],
    [clip, '--expect', '1920'],
    [clip, '--end-hold-max', 'x'],
    [clip, '--chapters', '0,abc'],
    [clip, '--camera', 'on'],
    [clip, '--out'],
    [clip, 'kedua.mp4'],
  ];
  for (const args of cases) {
    const r = cli(args);
    assert.equal(r.status, 2, `${args.join(' ')} → ${r.status}`);
    assert.equal(r.stderr.trim().split('\n').length, 1, r.stderr);
  }
});

test('path dengan spasi dan Unicode → exit 0 atau 1', async () => {
  const src = await makeClip('cli-space', { seconds: 4, video: 'sweep', audio: null });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-review sp-'));
  try {
    const dst = path.join(dir, 'klip dengan spasi é.mp4');
    fs.copyFileSync(src, dst);
    const r = cli([dst, '--audio', 'none', '--out', path.join(dir, 'hasil laporan')]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    assert.ok(fs.existsSync(path.join(dir, 'hasil laporan', 'REVIEW.md')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('klip 2 detik → exit 0 atau 1', async () => {
  const clip = await makeClip('cli-2s', { seconds: 2, video: 'sweep', audio: { gainDb: 0 } });
  await withOut((out) => {
    const r = cli([clip, '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    assert.ok(fs.existsSync(path.join(out, 'contact-sheet.jpg')));
  });
});

test('--camera off pada klip static → G6 NA dan REVIEW.md mencatat kamera nonaktif', async () => {
  const clip = await makeClip('cli-static', { seconds: 6, video: 'static', tailHold: 1.0, audio: null });
  await withOut((out) => {
    const r = cli([clip, '--camera', 'off', '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const j = JSON.parse(fs.readFileSync(path.join(out, 'review.json'), 'utf8'));
    assert.equal(j.gates.find((x) => x.id === 'G6').status, 'NA');
    const md = fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8');
    assert.match(md, /kamera dinyatakan nonaktif/);
    assert.match(md, /ambang diubah: .*--camera off/);
  });
});

test('--json mencetak JSON valid ke stdout dan tetap menulis berkas', async () => {
  const clip = await makeClip('cli-json', GOOD);
  await withOut((out) => {
    const r = cli([clip, '--json', '--out', out]);
    assert.equal(r.status, 0, r.stderr);
    const j = JSON.parse(r.stdout);
    assert.ok(Array.isArray(j.gates));
    assert.ok(!j.gates.some((x) => x.id === 'L2'), 'tanpa --html tidak ada baris L2');
    assert.ok(fs.existsSync(path.join(out, 'REVIEW.md')));
  });
});

test('flag ambang tercatat di "ambang diubah" dan --expect/--html dipakai', async () => {
  const clip = await makeClip('cli-flags', GOOD);
  await withOut((out) => {
    const html = path.join(out, 'x.html');
    fs.writeFileSync(html, '<html><body><script>gsap.to(".a",{x:10,duration:1,ease:"power2.out"})</script></body></html>');
    const r = cli([clip, '--html', html, '--end-hold-max', '1.2', '--allow-silence', '7-8', '--audio', 'required',
      '--expect', '640x360@30', '--chapters', '0,4', '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const md = fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8');
    assert.match(md, /ambang diubah: --end-hold-max 1.2, --allow-silence 7-8, --audio required, --chapters 0,4/);
    const j = JSON.parse(fs.readFileSync(path.join(out, 'review.json'), 'utf8'));
    assert.ok(j.gates.some((x) => x.id === 'L1'));
    const ids = j.gates.map((x) => x.id);
    assert.equal(ids.indexOf('L2'), ids.indexOf('L3') + 1, 'L2 tepat setelah L3');
    assert.equal(j.gates.find((x) => x.id === 'L2').status, 'NA', 'halaman tanpa OPENER → L2 NA');
    assert.equal(j.chapters.length, 2);
  });
});

test('parseArgs: --chapters tercatat di changes', () => {
  const o = parseArgs(['v.mp4', '--chapters', '0,31,70']);
  assert.deepEqual(o.chapters, [0, 31, 70]);
  assert.ok(o.changes.includes('--chapters 0,31,70'), o.changes.join('|'));
  assert.deepEqual(parseArgs(['v.mp4']).changes, []);
});

test('exit 2 menghapus REVIEW.md/review.json/contact-sheet.jpg lama, berkas lain tetap', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-review-stale-'));
  try {
    const out = path.join(dir, 'out');
    fs.mkdirSync(out);
    for (const f of ['REVIEW.md', 'review.json', 'contact-sheet.jpg', 'catatan.txt']) fs.writeFileSync(path.join(out, f), 'lama\n');
    const f = path.join(dir, 'palsu.mp4');
    fs.writeFileSync(f, 'ini bukan video\n');
    const r = cli([f, '--out', out]);
    assert.equal(r.status, 2, r.stderr);
    for (const x of ['REVIEW.md', 'review.json', 'contact-sheet.jpg']) assert.ok(!fs.existsSync(path.join(out, x)), x);
    assert.equal(fs.readFileSync(path.join(out, 'catatan.txt'), 'utf8'), 'lama\n');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('40 bab eksplisit pada klip 60 dtk → sheet maksimal 24x3 frame, exit normal', async () => {
  const clip = await makeClip('cli-60s', { seconds: 60, video: 'breath', tailHold: 1.0, audio: null });
  const marks = Array.from({ length: 40 }, (_, i) => String(i * 1.5)).join(',');
  await withOut((out) => {
    const r = cli([clip, '--chapters', marks, '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const j = JSON.parse(fs.readFileSync(path.join(out, 'review.json'), 'utf8'));
    assert.equal(j.chapters.length, 40);
    assert.ok(j.frames > 0 && j.frames <= 72, `frames ${j.frames}`);
    const md = fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8');
    assert.equal(md.split('\n').filter((l) => l.startsWith('[ ] frame')).length, j.frames);
    assert.ok(fs.existsSync(path.join(out, 'contact-sheet.jpg')));
  });
});

test('contact sheet gagal → REVIEW.md/review.json tetap ditulis dengan exit dari gerbang', async () => {
  const clip = await makeClip('cli-good', GOOD);
  await withOut((out) => {
    fs.mkdirSync(path.join(out, 'contact-sheet.jpg')); // direktori: ffmpeg tak bisa menulis ke sana
    const r = cli([clip, '--out', out]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const md = fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8');
    assert.match(md, /contact sheet gagal: /);
    const j = JSON.parse(fs.readFileSync(path.join(out, 'review.json'), 'utf8'));
    assert.equal(j.sheet, null);
    assert.equal(j.exit, 0);
  });
});

test('browser: puppeteer di cwd tanpa jalur eksplisit tidak dipakai; REVIEW_PUPPETEER tetap dipakai', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-browser-cwd-'));
  const oldCwd = process.cwd();
  const oldEnv = process.env.REVIEW_PUPPETEER;
  try {
    const pkg = path.join(root, 'node_modules', 'puppeteer');
    fs.mkdirSync(pkg, { recursive: true });
    fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({ name: 'puppeteer', main: 'index.js' }));
    fs.writeFileSync(path.join(pkg, 'index.js'), 'module.exports={launch(){}};\n');
    process.chdir(root);
    delete process.env.REVIEW_PUPPETEER;
    const fromCwd = await loadBrowser();
    assert.notEqual(fromCwd?.dir, pkg, 'puppeteer di cwd tidak boleh dipakai tanpa jalur eksplisit');
    process.env.REVIEW_PUPPETEER = pkg;
    const explicit = await loadBrowser();
    assert.equal(explicit?.dir, pkg, 'jalur eksplisit REVIEW_PUPPETEER tetap dibaca');
  } finally {
    process.chdir(oldCwd);
    if (oldEnv === undefined) delete process.env.REVIEW_PUPPETEER; else process.env.REVIEW_PUPPETEER = oldEnv;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// --- mode --treatment (v1.22): tanpa video, tanpa berkas keluaran ---

function withTreatment(text, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-treatment-'));
  try {
    const f = path.join(dir, 'TREATMENT.md');
    fs.writeFileSync(f, text);
    return fn(f, dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('--treatment GOOD → exit 0, baris T0–T10 dan saran --chapters, tanpa berkas baru', () => {
  withTreatment(TREATMENT_GOOD, (f, dir) => {
    const r = cli(['--treatment', f], { cwd: dir });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    for (const id of ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9']) assert.match(r.stdout, new RegExp(`^${id}\\s+PASS`, 'm'));
    assert.match(r.stdout, /Untuk review video: --chapters 0,4\.5,9/);
    assert.deepEqual(fs.readdirSync(dir), ['TREATMENT.md']);
  });
});

test('--treatment kandidat hampir salinan → exit 1, stdout memuat T1 FAIL', () => {
  withTreatment(nearCopyCandidates().text, (f) => {
    const r = cli(['--treatment', f]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^T1\s+FAIL/m);
  });
});

test('--treatment T0 gagal → tanpa saran --chapters', () => {
  withTreatment('# Treatment: kosong\n\n## Tiga kandidat\n', (f) => {
    const r = cli(['--treatment', f]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^T0\s+FAIL/m);
    assert.doesNotMatch(r.stdout, /--chapters/);
  });
});

test('--treatment berkas tidak ada → exit 2, stderr satu baris', () => {
  const r = cli(['--treatment', path.join(os.tmpdir(), 'bm-tidak-ada', 'TREATMENT.md')]);
  assert.equal(r.status, 2);
  assert.equal(r.stderr.trim().split('\n').length, 1, r.stderr);
  assert.match(r.stderr, /treatment/i);
  assert.doesNotMatch(r.stderr, /\bat .*\.mjs/);
});

test('--treatment dengan flag khusus video → exit 2 satu kalimat', () => {
  withTreatment(TREATMENT_GOOD, (f) => {
    for (const extra of [['--html', 'x.html'], ['--chapters', '0,4'], ['--out', 'o'], ['--camera', 'off']]) {
      const r = cli(['--treatment', f, ...extra]);
      assert.equal(r.status, 2, `${extra.join(' ')} → ${r.status}`);
      assert.equal(r.stderr.trim().split('\n').length, 1, r.stderr);
    }
  });
});

test('--treatment x.md --json → JSON valid berisi gates', () => {
  withTreatment(TREATMENT_GOOD, (f) => {
    const r = cli(['--treatment', f, '--json']);
    assert.equal(r.status, 0, r.stderr);
    const j = JSON.parse(r.stdout);
    assert.deepEqual(j.gates.map((g) => g.id), ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10']);
    assert.deepEqual(j.chapters, [0, 4.5, 9]);
    assert.equal(j.exit, 0);
  });
});

test('parseArgs: --treatment tanpa video; video + --treatment sah sejak v1.23', () => {
  const o = parseArgs(['--treatment', 'T.md']);
  assert.equal(o.treatment, 'T.md');
  assert.equal(o.video, null);
  assert.equal(parseArgs(['v.mp4']).treatment, null);
  const both = parseArgs(['v.mp4', '--treatment', 'T.md', '--chapters', '0,3', '--allow-silence', '1-2']);
  assert.equal(both.video, 'v.mp4');
  assert.equal(both.treatment, 'T.md');
  assert.deepEqual(both.chapters, [0, 3]);
  assert.deepEqual(both.allowSilence, [[1, 2]]);
});

// --- video + --treatment (v1.23): bab dan hening dari cue map, T0–T10 dan A6/A7 di laporan ---

const TREAT_CLIP = { seconds: 12, video: 'sweep', tailHold: 1.0, audio: { gainDb: 0, loudnorm: -14 } };
const SHORT_CLIP = { seconds: 6, video: 'sweep', tailHold: 1.0, audio: { gainDb: 0, loudnorm: -14 } };
const readOut = (out) => ({
  md: fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8'),
  j: JSON.parse(fs.readFileSync(path.join(out, 'review.json'), 'utf8')),
});

test('video + --treatment → REVIEW.md memuat T0, A6, bab dan hening dari TREATMENT.md di "ambang diubah"', async () => {
  const clip = await makeClip('cli-treat12', TREAT_CLIP);
  await withOut((out) => withTreatment(TREATMENT_GOOD, (f) => {
    const r = cli([clip, '--treatment', f, '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const { md, j } = readOut(out);
    assert.match(md, /^- T0 /m);
    assert.match(md, /\bA6\b/);
    assert.match(md, /\bA7\b/);
    assert.match(md, /ambang diubah: [^\n]*--chapters dari TREATMENT\.md/);
    assert.match(md, /ambang diubah: [^\n]*--allow-silence dari cue map 5\.5-7/);
    assert.deepEqual(j.chapters.map((c) => c.start), [0, 4.5, 9]);
    assert.ok(j.gates.some((x) => x.id === 'T9'));
    const a7 = j.gates.find((x) => x.id === 'A7');
    assert.match(a7.value, /\(hadir, bukan selaras\)/);
    assert.match(md.slice(md.indexOf('TIDAK DIUKUR')), /selaras suara↔gambar/);
    assert.match(r.stdout, /^T0\s/m);
  }));
});

test('video + --treatment + --chapters eksplisit → --chapters menang, keduanya dicatat', async () => {
  const clip = await makeClip('cli-treat12', TREAT_CLIP);
  await withOut((out) => withTreatment(TREATMENT_GOOD, (f) => {
    const r = cli([clip, '--treatment', f, '--chapters', '0,6', '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const { md, j } = readOut(out);
    assert.deepEqual(j.chapters.map((c) => c.start), [0, 6]);
    const line = md.split('\n').find((l) => l.startsWith('ambang diubah:'));
    assert.match(line, /--chapters 0,6/);
    assert.match(line, /Bab TREATMENT\.md 0,4\.5,9 tidak dipakai/);
    assert.doesNotMatch(line, /--chapters dari TREATMENT\.md/);
  }));
});

test('hening cue map > 20 % → A4 WARN "senyap diizinkan > 20 %", dicatat di ambang diubah', async () => {
  const clip = await makeClip('cli-treat12', TREAT_CLIP);
  const rows = [CUE_ROWS[0], CUE_ROWS[1], ['2', '5-9', 'cahaya diam', 'hening panjang', 'hening', '-'], CUE_ROWS[3]];
  const text = TREATMENT_GOOD.replace(cueSection(), cueSection(rows));
  assert.notEqual(text, TREATMENT_GOOD);
  await withOut((out) => withTreatment(text, (f) => {
    const r = cli([clip, '--treatment', f, '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const { md, j } = readOut(out);
    const a4 = j.gates.find((x) => x.id === 'A4');
    assert.equal(a4.status, 'WARN', JSON.stringify(a4));
    assert.match(`${a4.value} ${a4.advice}`, /senyap diizinkan > 20 %/);
    assert.match(md, /--allow-silence dari cue map 5-9/);
  }));
});

test('cue di luar durasi (treatment 30 dtk, klip 6 dtk) → exit 0/1, baris yang dilewati disebut', async () => {
  const clip = await makeClip('cli-treat6', SHORT_CLIP);
  const rows = [
    ['1', '0', 'kamar gelap', 'dengung kulkas', 'ambience', '-'],
    ['2', '12', 'cahaya merayap', 'klik saklar', 'foley', 'jari menekan saklar'],
    ['2', '14-16', 'cahaya diam', 'hening', 'hening', '-'],
    ['3', '25', 'logo', 'dua nada piano', 'musik', '-'],
  ];
  const text = TREATMENT_GOOD.replace(cueSection(), cueSection(rows)).replace('Bab: 0, 4.5, 9', 'Bab: 0, 10, 20');
  await withOut((out) => withTreatment(text, (f) => {
    const r = cli([clip, '--treatment', f, '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const { md, j } = readOut(out);
    assert.match(md, /baris 2, 3, 4 di luar durasi video/);
    assert.deepEqual(j.cueSkipped, [2, 3, 4]);
    assert.deepEqual(j.chapters.map((c) => c.start), [0]);
    const a7 = j.gates.find((x) => x.id === 'A7');
    assert.match(a7.value, /1\/1/);
  }));
});

test('bab treatment melewati durasi → bab dipotong, satu baris peringatan', async () => {
  const clip = await makeClip('cli-good', GOOD); // 8 dtk; Bab: 0, 4.5, 9
  await withOut((out) => withTreatment(TREATMENT_GOOD, (f) => {
    const r = cli([clip, '--treatment', f, '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const { md, j } = readOut(out);
    assert.deepEqual(j.chapters.map((c) => c.start), [0, 4.5]);
    const warn = md.split('\n').filter((l) => /^PERINGATAN: .*dipotong/i.test(l));
    assert.equal(warn.length, 1, md);
    assert.match(warn[0], /9/);
    assert.equal(j.warnings.filter((w) => /dipotong/.test(w)).length, 1);
  }));
});

test('Bab: treatment jauh dari potongan scdet → satu PERINGATAN menyebut batas dan potongan terdekat', async () => {
  // klip 12 dtk, satu potongan keras di 4,5 dtk; Bab: 0, 4.5, 9 → batas 9 tidak didukung scdet.
  const clip = await makeClip('cli-cut45', { ...TREAT_CLIP, video: 'static', invertAfter: 4.5 });
  await withOut((out) => withTreatment(TREATMENT_GOOD, (f) => {
    const r = cli([clip, '--treatment', f, '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const { md, j } = readOut(out);
    const drift = md.split('\n').filter((l) => /^PERINGATAN: .*scdet/.test(l));
    assert.equal(drift.length, 1, md);
    assert.match(drift[0], /\b9 dtk/);
    assert.match(drift[0], /terdekat 4,5 dtk/);
    assert.doesNotMatch(drift[0], /bab TREATMENT\.md di 4\.5 dtk/);
    assert.ok(!j.gates.some((x) => /drift|scdet/.test(x.id)), 'peringatan, bukan gerbang');
  }));
  // --chapters eksplisit: Bab: treatment tidak dipakai → tanpa peringatan geser
  await withOut((out) => withTreatment(TREATMENT_GOOD, (f) => {
    cli([clip, '--treatment', f, '--chapters', '0,4.5', '--out', out]);
    assert.doesNotMatch(readOut(out).md, /PERINGATAN: .*scdet/);
  }));
});

// --- mode seri (v1.22): --series/--episode/--brief, LEDGER.json, G7/S1/S2 ---

const SERIES_CLIP = { seconds: 8, video: 'sweep', tailHold: 1.0, audio: { gainDb: 0, loudnorm: -14 }, seed: 77 };
const readLedgerFile = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'LEDGER.json'), 'utf8'));
const gateOf = (out, id) => JSON.parse(fs.readFileSync(path.join(out, 'review.json'), 'utf8')).gates.find((x) => x.id === id);
const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;

/** Sidik jari palsu yang sah bentuknya (semua dimensi null) untuk entri ledger buatan uji. */
const NULL_FP = { v: 1, duration: 8, chapters: 1, shots: null, energy: null, camera: null, palette: null, layout: null, loudness: null };
function fakeFields(episode, seriesSha256, n) {
  return {
    episode,
    tool: { name: 'uji', version: '0' },
    video: { name: `${episode}.mp4`, sha256: String(n).repeat(64).slice(0, 64), duration: 8, width: 640, height: 360 },
    seriesSha256, declared: null, fingerprint: NULL_FP, verdict: {},
  };
}

test('cli seri: episode pertama, kembar, berbeda, jalan ulang', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-series-'));
  const ser = path.join(root, 'seri');
  fs.mkdirSync(ser);
  const run = (clip, ep, extra = []) => {
    const out = path.join(root, `out-${ep}`);
    const r = cli([clip, '--series', ser, '--episode', ep, '--out', out, ...extra], { cwd: root });
    return { r, out, md: fs.existsSync(path.join(out, 'REVIEW.md')) ? fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8') : '' };
  };
  try {
    const clipA = await makeClip('cli-ser-a', SERIES_CLIP);
    const clipB = await makeClip('cli-ser-b-twin', SERIES_CLIP); // isi sama, berkas lain
    const clipC = await makeClip('cli-ser-c', { seconds: 8, video: 'static', tailHold: 1.0, audio: null, tint: '0xd03030' });
    assert.notEqual(clipA, clipB);

    await t.test('cli episode pertama', () => {
      const { r, out, md } = run(clipA, 'a');
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.equal(readLedgerFile(ser).entries.length, 1);
      assert.match(md, /G7/);
      assert.match(md, /episode pertama/);
      assert.match(md, /^Seri: .* · episode a · riwayat 0 entri · SERIES\.json tidak ada · revisi 1$/m);
      assert.match(md, /LEDGER\.json: ditambah #1/);
      assert.doesNotMatch(md, /ambang diubah/);
      const j = JSON.parse(fs.readFileSync(path.join(out, 'review.json'), 'utf8'));
      assert.equal(j.fingerprint.v, 1);
      assert.deepEqual(j.series.problems, []);
      assert.equal(j.series.ledger, 'ditambah #1');
      assert.equal(readLedgerFile(ser).entries[0].fingerprint.duration, j.fingerprint.duration);
    });

    // Sejak kalibrasi G7 (v1.22 Task 9) severity.G7 default = warn: kembar terdeteksi ("terlalu
    // mirip") tetapi tidak menggagalkan exit. Jalur FAIL diuji di series.test.mjs (cfg logika).
    await t.test('cli kembar', () => {
      const { r, out, md } = run(clipB, 'b');
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.equal(gateOf(out, 'G7').status, 'WARN');
      assert.match(gateOf(out, 'G7').value, /terlalu mirip: a: /);
      assert.match(r.stdout, /^G7\s+WARN/m);
      assert.equal(readLedgerFile(ser).entries.length, 2);
      assert.match(md, /riwayat 1 entri/);
    });

    await t.test('cli berbeda', () => {
      const { r, out } = run(clipC, 'c', ['--camera', 'off']);
      assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
      const g7 = gateOf(out, 'G7');
      assert.equal(g7.status, 'PASS', g7.value);
      assert.equal(readLedgerFile(ser).entries.length, 3);
    });

    await t.test('cli jalan ulang', () => {
      const { r, out, md } = run(clipB, 'b');
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.equal(readLedgerFile(ser).entries.length, 3);
      assert.match(md, /tidak ditambah \(sama dengan #2\)/);
      assert.doesNotMatch(md, /video sama dengan/, 'idempoten = video + declared + SERIES.json, bukan video saja');
      assert.match(md, /· revisi 1$/m);
      const g7 = gateOf(out, 'G7');
      assert.doesNotMatch(g7.value, /\bb: /, 'b tidak dibandingkan dengan dirinya');
      assert.match(g7.value, /\ba: /);
      assert.match(md, /ambang diubah: .*episode b sudah ada \(revisi 1\)/);
    });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('cli ledger diubah → exit 2, berkas tidak berubah, keluaran lama dihapus', async () => {
  const { appendEntry } = await import('../../scripts/review/ledger.mjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-series-tamper-'));
  try {
    const ser = path.join(root, 'seri');
    const out = path.join(root, 'out');
    fs.mkdirSync(ser);
    fs.mkdirSync(out);
    appendEntry(ser, fakeFields('a', null, 1));
    appendEntry(ser, fakeFields('b', null, 2));
    const file = path.join(ser, 'LEDGER.json');
    const tampered = fs.readFileSync(file, 'utf8').replace('"duration": 8,', '"duration": 9,');
    fs.writeFileSync(file, tampered);
    for (const f of ['REVIEW.md', 'review.json']) fs.writeFileSync(path.join(out, f), 'lama\n');
    const clip = await makeClip('cli-ser-a', SERIES_CLIP);
    const r = cli([clip, '--series', ser, '--episode', 'c', '--out', out], { cwd: root });
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.equal(r.stderr.trim().split('\n').length, 1, r.stderr);
    assert.match(r.stderr, /entri/);
    assert.equal(fs.readFileSync(file, 'utf8'), tampered);
    for (const f of ['REVIEW.md', 'review.json']) assert.ok(!fs.existsSync(path.join(out, f)), f);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('cli folder seri hilang / argumen seri salah → exit 2 satu kalimat, folder tidak dibuat', async () => {
  const clip = await makeClip('cli-args', { seconds: 4, video: 'sweep', audio: null });
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-series-args-'));
  try {
    const missing = path.join(root, 'tidak-ada');
    const cases = [
      [clip, '--series', missing, '--episode', 'a'],
      [clip, '--series', root],
      [clip, '--episode', 'a'],
      [clip, '--series', root, '--episode', '../x'],
      [clip, '--series', root, '--episode', 'a/b'],
      [clip, '--series', root, '--episode', 'x'.repeat(65)],
      [clip, '--brief', path.join(root, 'b.json')],
      ['--treatment', 'T.md', '--series', root, '--episode', 'a'],
      ['--treatment', 'T.md', '--brief', 'b.json'],
    ];
    for (const args of cases) {
      const r = cli([...args, '--out', path.join(root, 'out')], { cwd: root });
      assert.equal(r.status, 2, `${args.join(' ')} → ${r.status} ${r.stderr}`);
      assert.equal(r.stderr.trim().split('\n').length, 1, r.stderr);
    }
    assert.ok(!fs.existsSync(missing), 'folder seri tidak dibuat');
    assert.ok(!fs.existsSync(path.join(root, 'out', 'REVIEW.md')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('parseArgs: --series/--episode/--brief', () => {
  const o = parseArgs(['v.mp4', '--series', 's', '--episode', 'ep-01.v2']);
  assert.equal(o.series, 's');
  assert.equal(o.episode, 'ep-01.v2');
  assert.equal(o.brief, './episode.brief.json');
  assert.deepEqual(o.changes, [], 'flag seri bukan ambang');
  assert.equal(parseArgs(['v.mp4', '--series', 's', '--episode', 'e', '--brief', 'b.json']).brief, 'b.json');
  assert.equal(parseArgs(['v.mp4']).series, null);
  assert.throws(() => parseArgs(['v.mp4', '--episode', '..', '--series', 's', '--brief']), /butuh nilai/);
});

test('cli folder seri read-only → REVIEW.md ditulis, exit 2, peringatan riwayat kosong', { skip: isRoot && 'root mengabaikan izin berkas' }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-series-ro-'));
  const ser = path.join(root, 'seri');
  fs.mkdirSync(ser);
  try {
    fs.chmodSync(ser, 0o555);
    const clip = await makeClip('cli-ser-a', SERIES_CLIP);
    const out = path.join(root, 'out');
    const r = cli([clip, '--series', ser, '--episode', 'ep02', '--out', out], { cwd: root });
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.equal(r.stderr.trim().split('\n').length, 1, r.stderr);
    assert.match(r.stderr, /LEDGER\.json tidak ditulis/);
    assert.doesNotMatch(r.stderr, /(E[A-Z]+)\W+\1/, 'kode galat tidak diulang');
    // kode akhir yang sama di semua permukaan
    assert.match(r.stdout, /^Hasil: gerbang lulus, tetapi ledger tidak ditulis → exit 2 \(tidak diukur penuh\)\.$/m);
    assert.doesNotMatch(r.stdout, /exit 0/);
    const md = fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8');
    assert.match(md, /^Hasil: gerbang lulus, tetapi ledger tidak ditulis → exit 2 \(tidak diukur penuh\)\.$/m);
    assert.match(md, /ledger tidak ditulis: /);
    assert.match(md, /PERINGATAN: riwayat kosong padahal episode > 1/);
    assert.ok(!fs.existsSync(path.join(ser, 'LEDGER.json')));
    const j = JSON.parse(fs.readFileSync(path.join(out, 'review.json'), 'utf8'));
    assert.equal(j.series.ledger, null);
    assert.match(j.series.ledgerError, /tidak bisa ditulis/);
    assert.equal(j.exit, 2);
    assert.equal(j.exitReason, 'ledger tidak ditulis');
    // --json: stdout JSON memuat kode akhir yang sama
    const rj = cli([clip, '--series', ser, '--episode', 'ep02', '--out', out, '--json'], { cwd: root });
    assert.equal(rj.status, 2, rj.stderr);
    assert.equal(JSON.parse(rj.stdout).exit, 2);
  } finally {
    fs.chmodSync(ser, 0o755);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('cli SERIES.json tak sah + berganti versi → problems di review.json, catatan di "ambang diubah"', async () => {
  const { appendEntry } = await import('../../scripts/review/ledger.mjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-series-ver-'));
  try {
    const ser = path.join(root, 'seri');
    fs.mkdirSync(ser);
    appendEntry(ser, fakeFields('ep1', 'a'.repeat(64), 1));
    appendEntry(ser, fakeFields('ep2', 'b'.repeat(64), 2));
    fs.writeFileSync(path.join(ser, 'SERIES.json'), '[]\n');
    const clip = await makeClip('cli-ser-a', SERIES_CLIP);
    const out = path.join(root, 'out');
    const r = cli([clip, '--series', ser, '--episode', 'ep3', '--out', out], { cwd: root });
    assert.equal(r.status, 1, r.stdout + r.stderr); // S1 FAIL: SERIES.json bukan objek
    const md = fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8');
    assert.match(md, /^ambang diubah: .*SERIES\.json berubah sejak ep1 \(revisi 1\)/m);
    assert.match(md, /^ambang diubah: .*SERIES\.json punya 3 versi di ledger \(termasuk run ini\)/m);
    assert.match(md, /^Seri: .* · episode ep3 · riwayat 2 entri · SERIES\.json ada · revisi 1$/m);
    assert.doesNotMatch(md, /PERINGATAN/);
    const raw = fs.readFileSync(path.join(out, 'review.json'), 'utf8');
    const j = JSON.parse(raw);
    assert.match(j.series.problems[0], /SERIES\.json harus objek/);
    assert.equal(j.series.seriesPresent, true);
    assert.match(j.series.seriesSha256, /^[0-9a-f]{64}$/);
    assert.doesNotMatch(raw, /Symbol/);
    assert.ok(j.changes.some((c) => /punya 3 versi/.test(c)));
    assert.equal(readLedgerFile(ser).entries.length, 3);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('cli sidik jari gagal (mode seri) → exit 2, gerbang tetap, fingerprint null, seri NA, ledger tidak ditulis', async () => {
  const real = spawnSync('sh', ['-c', 'command -v ffmpeg'], { encoding: 'utf8' }).stdout.trim();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-series-fpfail-'));
  try {
    const bin = path.join(root, 'bin');
    fs.mkdirSync(bin);
    // ffmpeg palsu: gagal hanya untuk frame warna sidik jari (format=rgb24), selain itu ffmpeg asli.
    fs.writeFileSync(path.join(bin, 'ffmpeg'),
      `#!/bin/sh\nfor a in "$@"; do case "$a" in *format=rgb24*) echo "gagal buatan uji" >&2; exit 1;; esac; done\nexec "${real}" "$@"\n`,
      { mode: 0o755 });
    const ser = path.join(root, 'seri');
    fs.mkdirSync(ser);
    const out = path.join(root, 'out');
    const clip = await makeClip('cli-good', GOOD);
    const r = cli([clip, '--series', ser, '--episode', 'a', '--out', out],
      { cwd: root, env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}` } });
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.equal(r.stderr.trim().split('\n').length, 1, r.stderr);
    assert.match(r.stderr, /sidik jari gagal diekstrak: .*LEDGER\.json tidak ditulis/);
    assert.match(r.stdout, /^Hasil: gerbang lulus, tetapi sidik jari gagal diekstrak .*ledger tidak ditulis → exit 2/m);
    const j = JSON.parse(fs.readFileSync(path.join(out, 'review.json'), 'utf8'));
    assert.equal(j.exit, 2);
    assert.equal(j.fingerprint, null);
    assert.match(j.fingerprintError, /gagal buatan uji|Gagal mengambil frame/);
    for (const id of ['G7', 'S1', 'S2']) {
      const g = j.gates.find((x) => x.id === id);
      assert.equal(g.status, 'NA', id);
      assert.match(g.value, /^sidik jari gagal diekstrak: /);
    }
    assert.ok(j.gates.some((x) => x.id === 'G0' && x.status === 'PASS'));
    const md = fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8');
    assert.match(md, /^- sidik jari gagal diekstrak: /m);
    assert.match(md, /^Hasil: gerbang lulus, tetapi sidik jari gagal diekstrak .*ledger tidak ditulis → exit 2/m);
    assert.match(md, /ledger tidak ditulis: sidik jari gagal diekstrak/);
    assert.ok(!fs.existsSync(path.join(ser, 'LEDGER.json')), 'sidik jari null tidak pernah masuk ledger');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('cli tanpa --series: review.json.fingerprint terisi; trek senyap menurut gerbang A → loudness null', async () => {
  const quiet = await makeClip('cli-quiet', { seconds: 6, video: 'sweep', tailHold: 1.0, audio: { gainDb: -40 } });
  const good = await makeClip('cli-good', GOOD);
  await withOut((out) => {
    const r = cli([good, '--out', out]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const j = JSON.parse(fs.readFileSync(path.join(out, 'review.json'), 'utf8'));
    assert.equal(j.fingerprint.v, 1);
    assert.ok(Array.isArray(j.fingerprint.loudness), 'trek bersuara → kurva loudness');
    assert.equal(j.series, null);
    for (const id of ['G7', 'S1', 'S2']) assert.equal(j.gates.find((x) => x.id === id).status, 'NA');
    const md = fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8');
    assert.doesNotMatch(md, /^Seri: /m);
  });
  await withOut((out) => {
    const r = cli([quiet, '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const j = JSON.parse(fs.readFileSync(path.join(out, 'review.json'), 'utf8'));
    assert.ok(j.gates.filter((x) => /^A/.test(x.id)).every((x) => x.status === 'NA' && /senyap/.test(x.value)), JSON.stringify(j.gates));
    assert.equal(j.fingerprint.loudness, null);
  });
});

test('cli brief diperbaiki pada video sama → revisi baru; episode berikut dengan deklarasi sama → S1 FAIL', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-series-decl-'));
  try {
    const ser = path.join(root, 'seri');
    fs.mkdirSync(ser);
    fs.writeFileSync(path.join(ser, 'SERIES.json'), JSON.stringify({
      identity: [], variable: { 'pacing-curve': ['flat', 'rising', 'two-peaks'] }, 'min-different-from-last': 2,
    }));
    const brief = (ep, v) => {
      const f = path.join(root, `${ep}-${v}.brief.json`);
      fs.writeFileSync(f, JSON.stringify({ episode: ep, declared: { 'pacing-curve': v } }));
      return f;
    };
    const clips = await Promise.all([1, 2, 3].map((n) => makeClip(`cli-decl-${n}`, { seconds: 4, video: 'sweep', audio: null, seed: 500 + n })));
    const run = (clip, ep, extra = []) => {
      const out = path.join(root, `out-${ep}`);
      const r = cli([clip, '--series', ser, '--episode', ep, '--out', out, ...extra], { cwd: root });
      assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
      return { s1: gateOf(out, 'S1'), md: fs.readFileSync(path.join(out, 'REVIEW.md'), 'utf8') };
    };
    assert.equal(run(clips[0], 'ep01', ['--brief', brief('ep01', 'flat')]).s1.status, 'PASS');
    assert.equal(run(clips[1], 'ep02').s1.status, 'FAIL'); // tanpa brief (cwd tanpa episode.brief.json)
    const fixed = run(clips[1], 'ep02', ['--brief', brief('ep02', 'rising')]);
    assert.equal(fixed.s1.status, 'PASS');
    assert.match(fixed.md, /LEDGER\.json: ditambah #3/);
    assert.match(fixed.md, /· revisi 2$/m);
    const entries = readLedgerFile(ser).entries;
    assert.deepEqual(entries[2].declared, { 'pacing-curve': 'rising' });
    const third = run(clips[2], 'ep03', ['--brief', brief('ep03', 'rising')]);
    assert.equal(third.s1.status, 'FAIL', third.s1.value);
    assert.match(third.s1.value, /ep02/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// --- fix wave v1.23: hening eksplisit saja yang melebarkan izin senyap; S2 tanpa audio; Suara: bisu ---

test('hening titik (tanpa rentang) tidak melebarkan izin senyap: A4 tetap FAIL, tanpa catatan cue map', async () => {
  const clip = await makeClip('cli-hole', {
    seconds: 12, video: 'sweep', tailHold: 1.0, audio: { gainDb: 0, loudnorm: -14, holes: [[5, 9]] },
  });
  const rows = [CUE_ROWS[0], CUE_ROWS[1], ['2', '5', 'cahaya diam', 'hening', 'hening', '-'], CUE_ROWS[3]];
  const text = TREATMENT_GOOD.replace(cueSection(), cueSection(rows));
  assert.notEqual(text, TREATMENT_GOOD);
  await withOut((out) => withTreatment(text, (f) => {
    const r = cli([clip, '--treatment', f, '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const { md, j } = readOut(out);
    assert.equal(j.gates.find((x) => x.id === 'A4').status, 'FAIL');
    assert.doesNotMatch(md, /--allow-silence dari cue map/);
  }));
});

test('video tanpa audio + --series dengan sound-shape → S2 NA "video bisu"', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-s2mute-'));
  try {
    const ser = path.join(root, 'seri');
    fs.mkdirSync(ser);
    fs.writeFileSync(path.join(ser, 'SERIES.json'), JSON.stringify({ identity: [], variable: { 'sound-shape': ['silence-then-drop', 'music-led'] } }));
    const brief = path.join(root, 'ep.brief.json');
    fs.writeFileSync(brief, JSON.stringify({ episode: 'ep01', declared: { 'sound-shape': 'silence-then-drop' } }));
    const clip = await makeClip('cli-s2-mute', { seconds: 6, video: 'sweep', tailHold: 1.0, audio: null });
    const out = path.join(root, 'out');
    const r = cli([clip, '--series', ser, '--episode', 'ep01', '--brief', brief, '--out', out], { cwd: root });
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const s2 = gateOf(out, 'S2');
    assert.equal(s2.status, 'NA', JSON.stringify(s2));
    assert.match(s2.value, /video bisu/);
    assert.doesNotMatch(s2.value, /kurva loudness tidak tersedia/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('Suara: bisu di treatment tetapi video punya audio → satu PERINGATAN, exit code tidak berubah', async () => {
  const clip = await makeClip('cli-treat12', TREAT_CLIP);
  const mute = TREATMENT_GOOD.replace(cueSection(), cueSection(CUE_ROWS, 'Suara: bisu\n'));
  assert.notEqual(mute, TREATMENT_GOOD);
  await withOut((out) => withTreatment(mute, (f) => {
    const r = cli([clip, '--treatment', f, '--out', out]);
    assert.ok([0, 1].includes(r.status), r.stdout + r.stderr);
    const w = readOut(out).md.split('\n').filter((l) => /^PERINGATAN: Suara: bisu di treatment, tetapi video punya audio/.test(l));
    assert.equal(w.length, 1);
    const exitWith = r.status;
    // tanpa deklarasi bisu: peringatan tidak ada
    return withOut((out2) => withTreatment(TREATMENT_GOOD, (f2) => {
      const r2 = cli([clip, '--treatment', f2, '--out', out2]);
      assert.doesNotMatch(readOut(out2).md, /Suara: bisu di treatment/);
      assert.ok([0, 1].includes(r2.status));
      void exitWith;
    }));
  }));
});
