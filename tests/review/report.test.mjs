import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { exitCodeFor, renderReport, writeContactSheet, consoleSummary, sheetChapters } from '../../scripts/review/report.mjs';
import { ffprobeInfo } from '../../scripts/review/ffmpeg.mjs';
import { makeClip } from './fixtures.mjs';

const g = (id, status, value = 'v', advice = '') => ({ id, title: `judul ${id}`, status, value, advice });

const base = () => ({
  file: 'klip.mp4',
  info: { path: 'klip.mp4', duration: 6, width: 640, height: 360, fps: 30 },
  gates: [g('G0', 'PASS'), g('G6', 'FAIL', 'bab bergerak 0/1', 'beri sapuan'), g('A1', 'NA', 'video bisu')],
  chapters: [{ start: 0, end: 3 }, { start: 3, end: 6, synthetic: true }],
  sheet: 'contact-sheet.jpg',
  frames: 6,
  changes: [],
});

test('exitCodeFor: tanpa FAIL → 0, ada FAIL → 1', () => {
  assert.equal(exitCodeFor([g('G0', 'PASS'), g('G2', 'WARN'), g('A1', 'NA')]), 0);
  assert.equal(exitCodeFor([g('G0', 'PASS'), g('G2', 'FAIL')]), 1);
  assert.equal(exitCodeFor([]), 0);
});

test('renderReport: tiga judul blok persis dan G1/G4 di DINILAI MATA', () => {
  const { markdown, json } = renderReport(base());
  for (const h of ['DIUKUR', 'DINILAI MATA', 'TIDAK DIUKUR']) {
    assert.match(markdown, new RegExp(`^#+ ${h}$`, 'm'), h);
  }
  const iMata = markdown.indexOf('DINILAI MATA');
  const iTak = markdown.indexOf('TIDAK DIUKUR');
  const mata = markdown.slice(iMata, iTak);
  assert.match(mata, /G1/);
  assert.match(mata, /G4/);
  assert.ok(json.chapters[1].synthetic === true, 'flag synthetic ikut ke JSON');
});

test('renderReport: satu baris "[ ] frame N:" kosong per frame', () => {
  const { markdown } = renderReport(base());
  const lines = markdown.split('\n').filter((l) => l.includes('[ ] frame'));
  assert.equal(lines.length, 6);
  assert.match(lines[0], /^\[ \] frame 1:\s*$/);
  assert.match(lines[5], /^\[ \] frame 6:\s*$/);
  const none = renderReport({ ...base(), sheet: null, frames: 0 }).markdown;
  assert.equal(none.split('\n').filter((l) => l.includes('[ ] frame')).length, 0);
});

test('renderReport: TIDAK DIUKUR memuat gate NA dan daftar tetap; DIUKUR memuat sisanya', () => {
  const { markdown } = renderReport(base());
  const tak = markdown.slice(markdown.indexOf('TIDAK DIUKUR'));
  assert.match(tak, /A1/);
  assert.match(tak, /video bisu/);
  assert.match(tak, /teks di canvas\/WebGL/);
  assert.match(tak, /selaras suara↔gambar/);
  assert.match(tak, /selera/);
  const ukur = markdown.slice(markdown.indexOf('DIUKUR'), markdown.indexOf('DINILAI MATA'));
  assert.match(ukur, /G6/);
  assert.match(ukur, /FAIL/);
  assert.doesNotMatch(ukur, /video bisu/);
});

test('renderReport: ambang diubah dicetak bila ada, tidak bila kosong', () => {
  const withChanges = renderReport({ ...base(), changes: ['--end-hold-max 2', '--camera off'] }).markdown;
  assert.match(withChanges, /ambang diubah: --end-hold-max 2, --camera off/);
  assert.doesNotMatch(renderReport(base()).markdown, /ambang diubah/);
});

test('renderReport: json memuat gerbang, bab, sheet, exit', () => {
  const { json } = renderReport(base());
  assert.equal(json.file, 'klip.mp4');
  assert.equal(json.gates.length, 3);
  assert.equal(json.chapters.length, 2);
  assert.equal(json.sheet, 'contact-sheet.jpg');
  assert.equal(json.exit, 1);
  JSON.stringify(json);
});

test('consoleSummary: satu baris per gerbang + baris akhir arti exit', () => {
  const lines = consoleSummary(base().gates).split('\n');
  assert.equal(lines.length, 4);
  assert.match(lines[1], /^G6\s+FAIL\s+bab bergerak 0\/1 — beri sapuan$/);
  assert.match(lines[2], /^A1\s+NA\s+video bisu$/);
  assert.match(lines[3], /exit 1/);
  assert.match(consoleSummary([g('G0', 'PASS')]).split('\n').pop(), /exit 0/);
});

test('writeContactSheet: JPEG dengan tile per bab, jalur berspasi/Unicode aman', async () => {
  const clip = await makeClip('cs-6', { seconds: 6, video: 'sweep', audio: null });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rev sheet é-'));
  try {
    const r = await writeContactSheet(clip, [{ start: 0, end: 3 }, { start: 3, end: 6 }], path.join(dir, 'keluar'));
    assert.equal(r.frames, 6);
    assert.ok(fs.existsSync(r.path));
    const b = fs.readFileSync(r.path);
    assert.equal(b[0], 0xff); assert.equal(b[1], 0xd8, 'JPEG SOI');
    const info = await ffprobeInfo(r.path).catch(() => null);
    if (info) assert.ok(info.width > info.height * 0.5);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('writeContactSheet: klip 2 dtk dengan satu bab', async () => {
  const clip = await makeClip('cs-2', { seconds: 2, video: 'sweep', audio: null });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rev-sheet-'));
  try {
    const r = await writeContactSheet(clip, [{ start: 0, end: 2 }], dir);
    assert.equal(r.frames, 3);
    assert.ok(fs.statSync(r.path).size > 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('consoleSummary/renderReport: saran yang diawali nilai tidak menggandakan teks', () => {
  const gates = [g('G3', 'FAIL', 'ekor tidak diam', 'ekor tidak diam: tahan frame terakhir 0,6-1,4 dtk')];
  const line = consoleSummary(gates).split('\n')[0];
  assert.equal(line.match(/ekor tidak diam/g).length, 1, line);
  const md = renderReport({ ...base(), gates }).markdown;
  assert.equal(md.match(/ekor tidak diam/g).length, 1);
});

test('renderReport: contact sheet gagal dicatat, laporan tetap lengkap', () => {
  const { markdown, json } = renderReport({ ...base(), sheet: null, frames: 0, sheetError: 'Gagal menyusun contact sheet: x' });
  const mata = markdown.slice(markdown.indexOf('DINILAI MATA'), markdown.indexOf('TIDAK DIUKUR'));
  assert.match(mata, /contact sheet gagal: Gagal menyusun contact sheet: x/);
  const tak = markdown.slice(markdown.indexOf('TIDAK DIUKUR'));
  assert.match(tak, /contact sheet gagal/);
  assert.equal(json.sheet, null);
  assert.equal(json.sheetError, 'Gagal menyusun contact sheet: x');
});

test('renderReport: label frame mengikuti bab contact sheet bila dibatasi', () => {
  const chapters = Array.from({ length: 30 }, (_, i) => ({ start: i * 2, end: i * 2 + 2 }));
  const sheetChapters = [chapters[0], chapters[29]];
  const { markdown, json } = renderReport({ ...base(), chapters, sheetChapters, frames: 6 });
  assert.match(markdown, /bab 1 \(0,0–2,0 dtk\):/);
  assert.match(markdown, /bab 30 \(58,0–60,0 dtk\):/);
  assert.match(markdown, /2 dari 30 bab/);
  assert.equal(json.chapters.length, 30);
});

test('sheetChapters: maksimal 24, merata, bab pertama dan terakhir tetap', () => {
  const chapters = Array.from({ length: 40 }, (_, i) => ({ start: i, end: i + 1 }));
  const picked = sheetChapters(chapters);
  assert.equal(picked.length, 24);
  assert.equal(picked[0], chapters[0]);
  assert.equal(picked.at(-1), chapters[39]);
  assert.equal(new Set(picked).size, 24);
  assert.deepEqual(sheetChapters(chapters.slice(0, 5)), chapters.slice(0, 5));
});
