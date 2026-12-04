import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeClip } from './fixtures.mjs';
import { parseArgs } from '../../scripts/review/args.mjs';
import { GOOD as TREATMENT_GOOD, nearCopyCandidates } from './treatment-fixtures.mjs';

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

test('--treatment GOOD → exit 0, baris T0–T8 dan saran --chapters, tanpa berkas baru', () => {
  withTreatment(TREATMENT_GOOD, (f, dir) => {
    const r = cli(['--treatment', f], { cwd: dir });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    for (const id of ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8']) assert.match(r.stdout, new RegExp(`^${id}\\s+PASS`, 'm'));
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

test('video + --treatment → exit 2 dengan pesan v1.22', () => {
  withTreatment(TREATMENT_GOOD, (f) => {
    const r = cli(['klip.mp4', '--treatment', f]);
    assert.equal(r.status, 2);
    assert.equal(r.stderr.trim().split('\n').length, 1, r.stderr);
    assert.match(r.stderr, /v1\.22: jalankan pemeriksa treatment dan review video terpisah/);
  });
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
    assert.deepEqual(j.gates.map((g) => g.id), ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8']);
    assert.deepEqual(j.chapters, [0, 4.5, 9]);
    assert.equal(j.exit, 0);
  });
});

test('parseArgs: --treatment tanpa video; video+treatment ditolak', () => {
  const o = parseArgs(['--treatment', 'T.md']);
  assert.equal(o.treatment, 'T.md');
  assert.equal(o.video, null);
  assert.equal(parseArgs(['v.mp4']).treatment, null);
  assert.throws(() => parseArgs(['v.mp4', '--treatment', 'T.md']), /v1\.22: jalankan pemeriksa treatment dan review video terpisah/);
});
