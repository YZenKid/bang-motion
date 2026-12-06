import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  exitCodeFor, renderReport, writeContactSheet, consoleSummary, sheetChapters, emptyHistoryWarning,
} from '../../scripts/review/report.mjs';
import * as reportModule from '../../scripts/review/report.mjs';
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

// --- penulisan laporan atomik (item 9a) ---

test('atomicWriteFile: isi ditulis ke tmp di os.tmpdir lalu rename; tanpa sisa berkas sementara', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-atomic-'));
  const dest = path.join(dir, 'review.json');
  let prefix;
  try {
    fs.writeFileSync(dest, 'lama\n');
    reportModule.atomicWriteFile(dest, 'baru\n', {
      mkdtempSync: (p) => { prefix = p; return fs.mkdtempSync(p); },
    });
    assert.equal(fs.readFileSync(dest, 'utf8'), 'baru\n');
    assert.equal(prefix, path.join(os.tmpdir(), 'bm-report-'));
    assert.deepEqual(fs.readdirSync(dir), ['review.json'], 'tidak ada berkas .tmp yang tertinggal');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('atomicWriteFile: gagal menulis isi ke tmp tidak menyentuh berkas tujuan', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-atomic-'));
  const dest = path.join(dir, 'REVIEW.md');
  try {
    fs.writeFileSync(dest, 'lama\n');
    assert.throws(() => reportModule.atomicWriteFile(dest, 'setengah ditulis', {
      writeFileSync: () => { throw new Error('gagal buatan uji'); },
    }), /gagal buatan uji/);
    assert.equal(fs.readFileSync(dest, 'utf8'), 'lama\n', 'tujuan tidak pernah berisi tulisan setengah');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('atomicWriteFile: gagal rename tidak menyentuh berkas tujuan', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-atomic-'));
  const dest = path.join(dir, 'REVIEW.md');
  try {
    fs.writeFileSync(dest, 'lama\n');
    assert.throws(() => reportModule.atomicWriteFile(dest, 'baru\n', {
      renameSync: () => { const e = new Error('gagal rename buatan uji'); e.code = 'EACCES'; throw e; },
    }), /gagal rename buatan uji/);
    assert.equal(fs.readFileSync(dest, 'utf8'), 'lama\n', 'tujuan tetap utuh bila rename gagal');
    assert.deepEqual(fs.readdirSync(dir), ['REVIEW.md']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('atomicWriteFile: EXDEV lintas perangkat tetap mengganti tujuan utuh tanpa sisa tmp', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-atomic-'));
  const dest = path.join(dir, 'REVIEW.md');
  let calls = 0;
  try {
    fs.writeFileSync(dest, 'lama\n');
    reportModule.atomicWriteFile(dest, 'baru\n', {
      renameSync: (from, to) => {
        if (calls++ === 0) { const e = new Error('lintas perangkat'); e.code = 'EXDEV'; throw e; }
        return fs.renameSync(from, to);
      },
    });
    assert.equal(fs.readFileSync(dest, 'utf8'), 'baru\n');
    assert.deepEqual(fs.readdirSync(dir), ['REVIEW.md']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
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

// --- mode seri (v1.22) ---

const SERI = {
  dir: 'seri/rust', episode: 'ep03', historyCount: 2, seriesPresent: true, seriesSha256: 'a'.repeat(64),
  problems: [], ledger: 'ditambah #3', revision: 1, warnings: [],
};

test('renderReport: baris "Seri: … riwayat 2 entri" dan G7/S1/S2 di DIUKUR bila terukur', () => {
  const r = base();
  r.gates = [...r.gates, g('G7', 'PASS', 'ep01: 4/6 berbeda'), g('S1', 'PASS'), g('S2', 'WARN')];
  r.series = SERI;
  const { markdown, json } = renderReport(r);
  assert.match(markdown, /^Seri: seri\/rust · episode ep03 · riwayat 2 entri · SERIES\.json ada · revisi 1$/m);
  assert.match(markdown, /^LEDGER\.json: ditambah #3$/m);
  const diukur = markdown.slice(markdown.indexOf('## DIUKUR'), markdown.indexOf('## DINILAI MATA'));
  for (const id of ['G7', 'S1', 'S2']) assert.match(diukur, new RegExp(`- ${id} `), id);
  const tak = markdown.slice(markdown.indexOf('## TIDAK DIUKUR'));
  assert.match(tak, /mutu ide dan kebaruan yang tidak tercermin di sidik jari/);
  assert.match(tak, /slot seri yang tidak terukur \(opening-device, hero-moment, transition-set\)/);
  assert.deepEqual(json.series, { ...SERI });
});

test('renderReport: tanpa seri tidak ada baris Seri dan G7 di TIDAK DIUKUR', () => {
  const r = base();
  r.gates = [...r.gates, g('G7', 'NA', 'tidak dibandingkan: review tanpa --series')];
  const { markdown, json } = renderReport(r);
  assert.doesNotMatch(markdown, /^Seri: /m);
  const tak = markdown.slice(markdown.indexOf('## TIDAK DIUKUR'));
  assert.match(tak, /- G7 NA — .*review tanpa --series/);
  assert.doesNotMatch(tak, /mutu ide dan kebaruan/);
  assert.equal(json.series, null);
  assert.equal(json.fingerprint, null);
});

test('renderReport: ledger gagal, peringatan, dan sidik jari gagal', () => {
  const r = base();
  r.series = { ...SERI, ledger: null, ledgerError: 'LEDGER.json tidak bisa ditulis: EACCES', revision: null,
    warnings: [emptyHistoryWarning('ep03', 0)], historyCount: 0 };
  r.fingerprintError = 'Gagal mengambil frame';
  const { markdown, json } = renderReport(r);
  assert.match(markdown, /^Seri: .* riwayat 0 entri · SERIES\.json ada$/m);
  assert.match(markdown, /^ledger tidak ditulis: LEDGER\.json tidak bisa ditulis: EACCES$/m);
  assert.match(markdown, /^PERINGATAN: riwayat kosong padahal episode > 1/m);
  assert.match(markdown, /^- sidik jari gagal diekstrak: Gagal mengambil frame$/m);
  assert.equal(json.fingerprintError, 'Gagal mengambil frame');
  assert.equal(json.series.ledger, null);
});

test('emptyHistoryWarning: id berakhiran angka > 1 dengan riwayat 0', () => {
  for (const ep of ['ep03', 'E3', 'episode-12', 'ep02']) assert.ok(emptyHistoryWarning(ep, 0), ep);
  for (const ep of ['ep01', 'a', 'pilot', 'ep0', 'ep1']) assert.equal(emptyHistoryWarning(ep, 0), null, ep);
  assert.equal(emptyHistoryWarning('ep03', 2), null);
});

test('renderReport/consoleSummary: kode akhir 2 dari CLI dipakai di Hasil, json dan konsol', () => {
  const r = base();
  r.gates = [g('G0', 'PASS')];
  r.exit = 2;
  r.exitReason = 'ledger tidak ditulis';
  const { markdown, json } = renderReport(r);
  assert.match(markdown, /^Hasil: gerbang lulus, tetapi ledger tidak ditulis → exit 2 \(tidak diukur penuh\)\.$/m);
  assert.equal(json.exit, 2);
  assert.equal(json.exitReason, 'ledger tidak ditulis');
  const c = consoleSummary(r.gates, { exit: 2, reason: 'ledger tidak ditulis' });
  assert.match(c, /tetapi ledger tidak ditulis → exit 2/);
  assert.doesNotMatch(c, /exit 0/);
  const f = renderReport({ ...base(), exit: 2, exitReason: 'x' });
  assert.match(f.markdown, /^Hasil: ada gerbang FAIL, tetapi x → exit 2/m);
  assert.equal(renderReport(base()).json.exit, 1, 'tanpa override: dari gerbang');
  assert.equal(renderReport(base()).json.exitReason, undefined);
});

// --- v1.23: cue map dari TREATMENT.md (A6/A7, peringatan, baris di luar durasi) ---

test('renderReport: TIDAK DIUKUR selalu memuat "selaras suara↔gambar" walau A6/A7 PASS', () => {
  const gates = [g('A6', 'PASS', 'hening terencana ada 1/1'), g('A7', 'PASS', 'suara yang dijanjikan terdengar 2/2 (hadir, bukan selaras)')];
  const { markdown } = renderReport({ ...base(), gates });
  const tak = markdown.slice(markdown.indexOf('TIDAK DIUKUR'));
  assert.match(tak, /selaras suara↔gambar/);
});

test('renderReport: cue map menjanjikan suara tetapi video bisu → baris di TIDAK DIUKUR', () => {
  const gates = [g('A1', 'NA', 'video bisu'), g('A6', 'NA', 'video bisu'), g('A7', 'NA', 'video bisu')];
  const tak = (r) => r.markdown.slice(r.markdown.indexOf('TIDAK DIUKUR'));
  assert.match(tak(renderReport({ ...base(), gates, soundPromised: true })), /cue map menjanjikan suara tetapi video bisu/);
  assert.doesNotMatch(tak(renderReport({ ...base(), gates, soundPromised: false })), /cue map menjanjikan/);
  // bersuara: tidak ada baris itu walau suara dijanjikan
  assert.doesNotMatch(tak(renderReport({ ...base(), gates: [g('A1', 'PASS', '-14 LUFS')], soundPromised: true })), /cue map menjanjikan/);
});

test('renderReport: baris cue di luar durasi disebut di bawah tabel gerbang; peringatan dicetak; json memuatnya', () => {
  const r = renderReport({
    ...base(),
    cueSkipped: [2, 4],
    warnings: ['bab TREATMENT.md 9 melewati durasi video (6,0 dtk): bab dipotong ke durasi'],
  });
  const ukur = r.markdown.slice(r.markdown.indexOf('## DIUKUR'), r.markdown.indexOf('## DINILAI MATA'));
  assert.match(ukur, /baris 2, 4 di luar durasi video/);
  assert.match(r.markdown, /^PERINGATAN: bab TREATMENT\.md 9 melewati durasi/m);
  assert.deepEqual(r.json.cueSkipped, [2, 4]);
  assert.deepEqual(r.json.warnings, ['bab TREATMENT.md 9 melewati durasi video (6,0 dtk): bab dipotong ke durasi']);
  const plain = renderReport(base());
  assert.doesNotMatch(plain.markdown, /PERINGATAN|di luar durasi/);
});
