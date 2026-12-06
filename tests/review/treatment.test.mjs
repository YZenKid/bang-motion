import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  parseTreatment, parseTable, parseCueMap, textSimilarity, treatmentGates, SECTIONS,
} from '../../scripts/review/treatment.mjs';
import { loadDefaults } from '../../scripts/review/ffmpeg.mjs';
import {
  GOOD, CANDIDATE_A, CANDIDATE_B, CANDIDATE_C, withCRLF, withBOM, duplicateHeading,
  nearCopyCandidates, cosmeticDifferent, twoCameraKinds, twoCameraKindsWithReason,
  missingSection, placeholderReasons, EMPTY_TEMPLATE, CANONICAL_HEADINGS,
  v122Treatment, withSoundPlan, cueMissingChapter, cueOutsideChapter, cueUnsorted, cueUnknownKind,
  musicLedSevenSfx, noTurnTime, muteTreatment, cueSection, CUE_ROWS,
} from './treatment-fixtures.mjs';

const cfg = loadDefaults();
const IDS = ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10'];
const run = (text) => treatmentGates(parseTreatment(text), cfg);
const byId = (gates, id) => gates.find((g) => g.id === id);
const statuses = (gates) => gates.map((g) => `${g.id}:${g.status}`);
// Kata judul treatment diabaikan seperti di treatmentGates.
const TITLE = new Set(['treatment', 'teduh', 'lampu', 'tidur', 'pintar']);

test('GOOD → semua T0–T10 PASS', () => {
  const t = parseTreatment(GOOD);
  assert.deepEqual(t.chapters, [0, 4.5, 9]);
  const gates = treatmentGates(t, cfg);
  assert.deepEqual(gates.map((g) => g.id), IDS);
  for (const g of gates) {
    assert.equal(g.status, 'PASS', `${g.id} ${g.value} ${g.advice}`);
    assert.equal(g.advice, '');
    assert.equal(typeof g.value, 'string');
  }
});

test('treatment CRLF+BOM lulus sama', () => {
  const clean = statuses(run(GOOD));
  assert.deepEqual(statuses(run(withCRLF())), clean);
  assert.deepEqual(statuses(run(withBOM())), clean);
  assert.deepEqual(statuses(run(withBOM(withCRLF()))), clean);
  assert.deepEqual(parseTreatment(withBOM(withCRLF())).chapters, [0, 4.5, 9]);
});

test('spasi ekor di tiap baris dibaca sama', () => {
  const padded = GOOD.split('\n').map((l) => `${l}   `).join('\n');
  assert.deepEqual(statuses(run(padded)), statuses(run(GOOD)));
});

test('judul dengan nomor/huruf besar/spasi berbeda dikenali', () => {
  const text = GOOD.replace(CANONICAL_HEADINGS.sebelumnya, '##  6) BUKAN yang Sebelumnya ')
    .replace(CANONICAL_HEADINGS.shot, '## 4)   Daftar SHOT:')
    .replace(CANONICAL_HEADINGS.sidik, '## Sidik Jari Struktur');
  const t = parseTreatment(text);
  assert.ok(t.sections.sebelumnya, 'sebelumnya dikenali');
  assert.ok(t.sections.shot, 'shot dikenali');
  assert.ok(t.sections.sidik, 'sidik dikenali');
  assert.deepEqual(statuses(treatmentGates(t, cfg)), statuses(run(GOOD)));
});

test('judul ganda gagal T0', () => {
  const t = parseTreatment(duplicateHeading());
  assert.deepEqual(t.duplicates, ['benchmark']);
  const t0 = byId(treatmentGates(t, cfg), 'T0');
  assert.equal(t0.status, 'FAIL');
  assert.match(t0.advice, /bagian ganda/);
  assert.match(t0.advice, /Benchmark/);
});

for (const name of Object.keys(CANONICAL_HEADINGS)) {
  test(`bagian hilang gagal T0: ${name}`, () => {
    const t = parseTreatment(missingSection(name));
    assert.equal(t.sections[name], undefined);
    const t0 = byId(treatmentGates(t, cfg), 'T0');
    assert.equal(t0.status, 'FAIL');
    assert.ok(t0.advice.includes(SECTIONS[name].label), t0.advice);
  });
}

test('Bab hilang atau tak valid → chapters null, T0 FAIL dengan saran Bab', () => {
  for (const bad of ['Bab: 2, 4.5, 9', 'Bab: 0, 9, 4.5', 'Bab: 0, x, 9', 'Bab:']) {
    const t = parseTreatment(GOOD.replace('Bab: 0, 4.5, 9', bad));
    assert.equal(t.chapters, null, bad);
    const t0 = byId(treatmentGates(t, cfg), 'T0');
    assert.equal(t0.status, 'FAIL');
    assert.match(t0.advice, /Bab: 0/);
  }
  assert.deepEqual(parseTreatment(GOOD.replace('Bab: 0, 4.5, 9', '**Bab:** 0,4.5,9')).chapters, [0, 4.5, 9]);
});

test('parseTable: pemisah dilewati, \\| dihormati, sel di-trim', () => {
  const t = parseTable('teks\n\n| a | b \\| c |  d|\n|:---|---:|---|\n|  1 | x \\| y | 3 |\n| 4 | 5 | 6 |\n\nlain');
  assert.deepEqual(t.header, ['a', 'b | c', 'd']);
  assert.deepEqual(t.rows, [['1', 'x | y', '3'], ['4', '5', '6']]);
  assert.deepEqual(parseTable('tanpa tabel'), { header: [], rows: [] });
  assert.deepEqual(parseTable(''), { header: [], rows: [] });
});

test('textSimilarity: identik 1, kosong 0, nearCopy ≥ 0,75, kandidat GOOD < 0,45', () => {
  assert.equal(textSimilarity(CANDIDATE_A, CANDIDATE_A), 1);
  assert.equal(textSimilarity('', CANDIDATE_A), 0);
  assert.equal(textSimilarity('', ''), 0);
  assert.equal(textSimilarity('dan yang di ke', CANDIDATE_A), 0); // hanya stopword → kosong
  const n = nearCopyCandidates();
  const near = [[n.a, n.b], [n.a, n.c], [n.b, n.c]].map(([x, y]) => textSimilarity(x, y, { ignore: TITLE }));
  for (const s of near) assert.ok(s >= 0.75, `nearCopy ${s}`);
  const good = [[CANDIDATE_A, CANDIDATE_B], [CANDIDATE_A, CANDIDATE_C], [CANDIDATE_B, CANDIDATE_C]]
    .map(([x, y]) => textSimilarity(x, y, { ignore: TITLE }));
  for (const s of good) assert.ok(s < 0.45, `GOOD ${s}`);
});

test('textSimilarity: akhiran -nya dibuang dan ignore dihormati', () => {
  assert.equal(textSimilarity('cahayanya merayap pelan', 'cahaya merayap pelan'), 1);
  assert.equal(textSimilarity('lampu teduh menyala', 'lampu teduh padam', { ignore: new Set(['lampu', 'teduh']) }), 0);
});

test('kandidat hampir sama gagal T1', () => {
  const t1 = byId(run(nearCopyCandidates().text), 'T1');
  assert.equal(t1.status, 'FAIL');
  assert.match(t1.value, /\d,\d\d/);
  assert.match(t1.advice, /mirip/);
});

test('T1: kurang dari tiga kandidat, kandidat pendek, Dipilih tanpa alasan', () => {
  const two = GOOD.replace(/### Kandidat C[\s\S]*?(?=\nDipilih)/, '');
  assert.equal(byId(run(two), 'T1').status, 'FAIL');
  const short = GOOD.replace(CANDIDATE_C, 'Diorama kertas di bulan.');
  assert.match(byId(run(short), 'T1').advice, /Kandidat C/);
  const noReason = GOOD.replace(/Dipilih: .*/, 'Dipilih: A — bagus');
  assert.equal(byId(run(noReason), 'T1').status, 'FAIL');
  const unknown = GOOD.replace(/Dipilih: A/, 'Dipilih: Z');
  assert.equal(byId(run(unknown), 'T1').status, 'FAIL');
  const byName = GOOD.replace(/Dipilih: A/, 'Dipilih: Kandidat A');
  assert.equal(byId(run(byName), 'T1').status, 'PASS');
});

test('T2: baris busur kosong gagal', () => {
  const g = byId(run(GOOD.replace(/Belok: .*/, 'Belok: …')), 'T2');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /Belok/);
});

test('T3: TIDAK diambil tanpa butir gagal', () => {
  const g = byId(run(GOOD.replace(/- Montase[^\n]*\n- Teks[^\n]*\n/, '- …\n')), 'T3');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /TIDAK diambil/);
});

test('alasan placeholder gagal T4', () => {
  const g = byId(run(placeholderReasons()), 'T4');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /mengapa/);
});

test('T4: durasi bukan angka dan bab tanpa baris gagal', () => {
  assert.equal(byId(run(GOOD.replace('| 2,5 | mata', '| pelan | mata')), 'T4').status, 'FAIL');
  const noBab2 = GOOD.replace('| 2 | sedang |', '| 3 | sedang |');
  const g = byId(run(noBab2), 'T4');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /bab 2/);
});

test('dua jenis kamera gagal T5; dengan Alasan kamera lulus', () => {
  const g = byId(run(twoCameraKinds()), 'T5');
  assert.equal(g.status, 'FAIL');
  assert.match(g.value, /2 jenis/);
  assert.equal(byId(run(twoCameraKindsWithReason()), 'T5').status, 'PASS');
  assert.match(byId(run(GOOD), 'T5').value, /5 jenis/);
});

test('beda kosmetik dihitung tidak (T6 FAIL, advice "kosmetik")', () => {
  const g = byId(run(cosmeticDifferent()), 'T6');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /kosmetik/);
  assert.match(g.value, /2\/6/);
});

test('T6: tanpa Pembanding atau aspek kurang gagal', () => {
  assert.equal(byId(run(GOOD.replace(/Pembanding: .*/, 'Pembanding: …')), 'T6').status, 'FAIL');
  assert.equal(byId(run(GOOD.replace(/\| penutup \|.*\n/, '')), 'T6').status, 'FAIL');
});

test('T7/T8: sidik jari kurang bidang dan cue map tanpa baris gagal', () => {
  const g7 = byId(run(GOOD.replace(/struktur: satu ruang.*/, 'struktur · pembuka · orbit')), 'T7');
  assert.equal(g7.status, 'FAIL');
  const g8 = byId(run(GOOD.replace(/\| 1 \| 0 \| kamar gelap[^\n]*\n\| 2 \| 4.5[^\n]*\n\| 2 \| 5.5-7[^\n]*\n\| 3 \| 9 \| logo[^\n]*\n/, '')), 'T8');
  assert.equal(g8.status, 'FAIL');
});

test('templat kosong tidak crash: 11 gerbang, T0 PASS, T1–T8 FAIL, T9 WARN, T10 PASS (tak terukur)', () => {
  const gates = run(EMPTY_TEMPLATE);
  assert.deepEqual(gates.map((g) => g.id), IDS);
  assert.equal(gates[0].status, 'PASS', gates[0].advice);
  for (const g of gates.slice(1)) {
    const expected = g.id === 'T9' ? 'WARN' : g.id === 'T10' ? 'PASS' : 'FAIL';
    assert.equal(g.status, expected, g.id);
    if (expected !== 'PASS') assert.ok(g.advice.length > 0, `${g.id} advice`);
  }
});

test('masukan aneh tidak crash: kosong, hanya judul, sampah, sangat besar', () => {
  const huge = `${GOOD}\n${'kata '.repeat(200000)}\n${'| a | b |\n'.repeat(20000)}`;
  const inputs = ['', '﻿', '##', '## \n## \n###', '#####\n|||\n|---|', '\0\u0001 ¿?', null, undefined, 42, huge,
    '## Tiga kandidat\n### Kandidat\n### Kandidat\nDipilih:\n## Daftar shot\n| bab |\n|---|\n| |'];
  for (const input of inputs) {
    const gates = run(input);
    assert.deepEqual(gates.map((g) => g.id), IDS);
    for (const g of gates) assert.ok(['PASS', 'FAIL', 'WARN', 'NA'].includes(g.status));
  }
  assert.equal(statuses(run(huge)).filter((s) => !s.endsWith('PASS')).length, 0);
});

test('severity warn dihormati lewat gate()', () => {
  const warnCfg = { ...cfg, severity: { ...cfg.severity, T5: 'warn' } };
  assert.equal(byId(treatmentGates(parseTreatment(twoCameraKinds()), warnCfg), 'T5').status, 'WARN');
});

// Fix round 1

const sixRowsYa = (pairs) => {
  // Empat baris pertama "ya" dengan teks yang diberikan; dua sisanya seperti GOOD ("tidak").
  const aspects = ['struktur', 'pembuka', 'shot khas', 'bentuk suara'];
  let text = GOOD;
  aspects.forEach((a, i) => {
    text = text.replace(new RegExp(`\\| ${a} \\|[^\\n]*`), `| ${a} | ${pairs[i][0]} | ${pairs[i][1]} | ya |`);
  });
  return text;
};

test('T6: teks identik pendek/stopword dihitung tidak (bukan bypass)', () => {
  const real = ['daftar fitur berurutan', 'satu ruangan berubah dari gelap ke hangat'];
  for (const pair of [['ok', 'ok'], ['tidak ada', 'tidak ada'], ['di', 'di'], ['x', 'y']]) {
    const g = byId(run(sixRowsYa([pair, real, real.slice().reverse(), real])), 'T6');
    assert.equal(g.status, 'FAIL', pair.join('/'));
    assert.match(g.value, /3\/6/);
    assert.match(g.advice, /kosmetik|terlalu pendek/);
  }
  const g = byId(run(sixRowsYa([['ok', 'ok'], real, real, real])), 'T6');
  assert.match(g.advice, /kosmetik/);
  const short = byId(run(sixRowsYa([['x', 'y'], real, real, real])), 'T6');
  assert.match(short.advice, /terlalu pendek untuk dibandingkan/);
});

test('T6: tujuh baris aspek atau aspek ganda gagal', () => {
  const seven = GOOD.replace(/(\| penutup \|[^\n]*\n)/, '$1| tempo | lambat | cepat sekali | ya |\n');
  assert.equal(byId(run(seven), 'T6').status, 'FAIL');
  const dup = GOOD.replace('| penutup |', '| struktur |');
  const g = byId(run(dup), 'T6');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /hilang: penutup/);
});

test('T1: kandidat dihitung per token unik (padding kata berulang tidak lulus)', () => {
  const g = byId(run(GOOD.replace(CANDIDATE_C, 'alpha '.repeat(12).trim())), 'T1');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /Kandidat C \(1 kata isi\)/);
});

test('kata placeholder tidak dihitung sebagai kata (T1, T2, T4, T5, T6)', () => {
  for (const r of ['TBD TBD TBD', 'isi isi isi', '<alasan> <alasan> <alasan>']) {
    assert.equal(byId(run(GOOD.replace(/Dipilih: A — .*/, `Dipilih: A — ${r}`)), 'T1').status, 'FAIL', `T1 ${r}`);
    const shots = GOOD.replace('memperkenalkan kegelapan sebelum ada cahaya', r);
    assert.equal(byId(run(shots), 'T4').status, 'FAIL', `T4 ${r}`);
    assert.equal(byId(run(twoCameraKindsWithReason().replace(/Alasan kamera: .*/, `Alasan kamera: ${r}`)), 'T5').status, 'FAIL', `T5 ${r}`);
    assert.equal(byId(run(GOOD.replace(/Pembanding: .*/, `Pembanding: ${r}`)), 'T6').status, 'FAIL', `T6 ${r}`);
  }
  for (const v of ['isi isi', 'TBD', '<tulis belok>', '… …']) {
    assert.equal(byId(run(GOOD.replace(/Belok: .*/, `Belok: ${v}`)), 'T2').status, 'FAIL', `T2 ${v}`);
  }
});

test('Bab: N entri vs shot lebih sedikit gagal T4 dengan saran titik desimal', () => {
  const g = byId(run(GOOD.replace('Bab: 0, 4.5, 9', 'Bab: 0, 3, 6, 9')), 'T4');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /bab 4 tanpa shot/);
  assert.match(g.advice, /titik desimal/);
  // Koma desimal terbaca sebagai empat bab; saran yang sama muncul.
  const comma = parseTreatment(GOOD.replace('Bab: 0, 4.5, 9', 'Bab: 0, 4,5, 9'));
  assert.deepEqual(comma.chapters, [0, 4, 5, 9]);
  assert.match(byId(treatmentGates(comma, cfg), 'T4').advice, /4\.5, bukan 4,5/);
  const t0 = byId(run(GOOD.replace('Bab: 0, 4.5, 9', 'Bab: 0, 9, 4,5')), 'T0');
  assert.match(t0.advice, /titik desimal/);
  assert.equal(byId(run(GOOD), 'T4').advice, '');
});

// --- references/treatment.md: templat dan contoh di antara penanda HTML ---

const REF = new URL('../../references/treatment.md', import.meta.url);

/** Teks di antara `<!-- nama:mulai -->` dan `<!-- nama:selesai -->`; pagar kode pembungkus dibuang. */
function refBlock(name) {
  const md = fs.readFileSync(REF, 'utf8');
  const start = md.indexOf(`<!-- ${name}:mulai -->`);
  const end = md.indexOf(`<!-- ${name}:selesai -->`);
  assert.ok(start >= 0 && end > start, `penanda ${name} ada dan berurutan`);
  const lines = md.slice(start, end).split('\n').slice(1);
  while (lines.length && lines[0].trim() === '') lines.shift();
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  if (/^(`{3,}|~{3,})/.test(lines[0] ?? '') && lines[lines.length - 1]?.trim() === lines[0].match(/^(`{3,}|~{3,})/)[1]) {
    return lines.slice(1, -1).join('\n');
  }
  return lines.join('\n');
}

test('contoh di references/treatment.md lulus', () => {
  const t = parseTreatment(refBlock('contoh'));
  const gates = treatmentGates(t, cfg);
  assert.deepEqual(gates.map((g) => g.id), IDS);
  for (const g of gates) assert.equal(g.status, 'PASS', `${g.id} ${g.value} ${g.advice}`);
  assert.ok(t.chapters && t.chapters.length >= 3, 'contoh punya Bab');
});

test('templat di references/treatment.md gagal tanpa crash', () => {
  const text = refBlock('templat');
  let gates;
  assert.doesNotThrow(() => { gates = treatmentGates(parseTreatment(text), cfg); });
  assert.deepEqual(gates.map((g) => g.id), IDS);
  // Templat yang belum diisi gagal di semua gerbang yang bisa diukur: placeholder tidak boleh
  // lolos di mana pun (T9 warn; T10 tidak punya baris diam/HOLD, jadi tak terukur → PASS).
  for (const g of gates) {
    const expected = g.id === 'T9' ? 'WARN' : g.id === 'T10' ? 'PASS' : 'FAIL';
    assert.equal(g.status, expected, `${g.id} ${g.value}`);
  }
  // Struktur templat lengkap: delapan bagian dikenali.
  assert.equal(Object.keys(parseTreatment(text).sections).length, Object.keys(SECTIONS).length);
});

test('T7: sidik jari berlabel dengan isi placeholder gagal', () => {
  const sidik = 'struktur: <…> · pembuka: <…> · shot khas: <…> · kamera: <…> · suara: <…> · penutup: <…>';
  const g = byId(run(GOOD.replace(/^struktur: satu ruang berubah.*$/m, sidik)), 'T7');
  assert.equal(g.status, 'FAIL');
  assert.equal(g.value, '0 bidang');
  // Label dengan isi nyata tetap dihitung.
  assert.equal(byId(run(GOOD), 'T7').value, '6 bidang');
});

test('T8: baris cue dengan gambar/suara/jenis placeholder gagal', () => {
  const cue = `## 5. Cue map

| bab | detik | gambar | suara | jenis |
|---|---|---|---|---|
| 1 | 0 | <gambar> | <bunyi> | <ambience/foley/musik/hening> |
| 2 | 4.5 | … | TBD | isi |
`;
  const text = GOOD.replace(/## 5\. Cue map[\s\S]*?(?=## 6\.)/, cue);
  assert.notEqual(text, GOOD);
  const g = byId(run(text), 'T8');
  assert.equal(g.status, 'FAIL');
  assert.equal(g.value, '0 baris cue');
  assert.equal(byId(run(GOOD), 'T8').value, '4 baris cue');
});

// Fix wave v1.22: sel "sebelumnya" tanpa pengetahuan nyata dihitung kosong.

const NOW_TEXTS = [
  'satu ruangan berubah dari gelap ke hangat',
  'titik jingga kecil di sudut gelap',
  'orbit setengah melihat cahaya merayap',
  'kamera diam lalu dorong maju perlahan',
  'ruangan sunyi menuju dua nada piano',
  'ikon kecil di pojok kanan bawah ditahan',
];
const ALL_ASPECTS = ['struktur', 'pembuka', 'shot khas', 'jalur kamera', 'bentuk suara', 'penutup'];
const allYa = (beforeOf) => {
  let text = GOOD;
  ALL_ASPECTS.forEach((a, i) => {
    text = text.replace(new RegExp(`\\| ${a} \\|[^\\n]*`), `| ${a} | ${beforeOf(i)} | ${NOW_TEXTS[i]} | ya |`);
  });
  return text;
};

test('T6: sel "sebelumnya" tidak tahu/tidak tersedia di keenam baris → FAIL 0/6', () => {
  for (const unknown of ['tidak tahu', 'tidak tersedia', 'tidak tersedia di folder kerja', 'tidak diketahui',
    'belum ada', 'belum tahu', 'unknown', 'n/a', 'NA', '-', '?', 'TBD', 'isi', '<…>']) {
    const g = byId(run(allYa(() => unknown)), 'T6');
    assert.equal(g.status, 'FAIL', unknown);
    assert.match(g.value, /^0\/6/, unknown);
    assert.match(g.advice, /contoh skill/, unknown);
  }
  const g = byId(run(allYa(() => 'tidak tahu')), 'T6');
  assert.match(g.advice, /tanpa pengetahuan nyata/);
});

test('T6: campuran sel tidak tahu dan nilai nyata dihitung hanya yang nyata', () => {
  const real = ['daftar fitur berurutan', 'logo besar berputar', 'close-up produk berputar',
    'napas terus-menerus sepanjang video', 'musik penuh dari awal', 'logo di tengah layar'];
  const g = byId(run(allYa((i) => (i < 4 ? 'tidak tahu' : real[i]))), 'T6');
  assert.equal(g.status, 'FAIL');
  assert.match(g.value, /^2\/6/);
  // Nilai sebelumnya yang nyata tetap lulus (regresi).
  const ok = byId(run(allYa((i) => real[i])), 'T6');
  assert.equal(ok.status, 'PASS', ok.advice);
  assert.match(ok.value, /^6\/6/);
  // "tidak ada musik" adalah deskripsi nyata, bukan ketidaktahuan.
  const noMusic = byId(run(allYa((i) => (i === 4 ? 'tidak ada musik sama sekali' : real[i]))), 'T6');
  assert.equal(noMusic.status, 'PASS', noMusic.advice);
});

test('T6: "tidak tahu" ditulis dengan kata lain tetap dihitung kosong', () => {
  for (const unknown of ['aku gak tau', 'belum diketahui', 'informasinya tidak ada', 'no idea', 'gatau', 'tidak ada keterangan']) {
    const g = byId(run(allYa(() => unknown)), 'T6');
    assert.equal(g.status, 'FAIL', unknown);
    assert.match(g.value, /^0\/6/, unknown);
    assert.match(g.advice, /tanpa pengetahuan nyata/, unknown);
  }
  const mixed = byId(run(allYa((i) => ['aku gak tau', 'belum diketahui', 'informasinya tidak ada',
    'no idea', 'gatau', 'tidak ada keterangan'][i])), 'T6');
  assert.match(mixed.value, /^0\/6/, 'enam variasi berbeda');
});

test('T6: deskripsi nyata yang memakai kata sangkalan tidak dihitung kosong', () => {
  const real = ['daftar fitur berurutan', 'logo besar berputar', 'close-up produk berputar',
    'napas terus-menerus sepanjang video', 'musik penuh dari awal', 'logo di tengah layar'];
  const g = byId(run(allYa((i) => (i === 4 ? 'tidak ada musik sama sekali' : i === 5 ? 'tanpa teks di layar' : real[i]))), 'T6');
  assert.equal(g.status, 'PASS', g.advice);
  assert.match(g.value, /^6\/6/);
});

test('T6: treatment bukti v1.22 tetap lulus setelah perbaikan', () => {
  const text = fs.readFileSync(new URL('../../docs/superpowers/proof/v1.22/TREATMENT.md', import.meta.url), 'utf8');
  const g = byId(run(text), 'T6');
  assert.equal(g.status, 'PASS', g.advice);
});

// --- v1.23 Task 1: cue map penuh (T8) dan resep suara (T9) ---

const cueTable = (rows) => parseTreatment(cueSection(rows, '').replace(/^## 5\. Cue map/, '## 5. Cue map') && GOOD.replace(/## 5\. Cue map[\s\S]*?(?=## 6\.)/, `${cueSection(rows)}\n`));

test('parseCueMap: 5-7.5, 5,5 dan alias jenis', () => {
  const rows = [
    ['2', '5-7.5', 'a', 'b', 'musik', '-'],
    ['2', '5,5', 'a', 'b', 'SFX', 'tangan'],
    ['2', '6', 'a', 'b', 'silence', '-'],
    ['3', '9', 'a', 'b', 'voice-over', '-'],
  ];
  const { cues, problems } = parseCueMap(cueTable(rows));
  assert.deepEqual(problems, []);
  assert.equal(cues[0].start, 5);
  assert.equal(cues[0].end, 7.5);
  assert.equal(cues[1].start, 5.5);
  assert.equal(cues[1].kind, 'foley');
  assert.equal(cues[1].cause, 'tangan');
  assert.equal(cues[2].kind, 'hening');
  assert.equal(cues[3].kind, 'vo');
  // `a` saja: akhir = awal baris berikutnya; baris terakhir = akhir bab (durasi bila ada).
  assert.equal(cues[1].end, 6);
  assert.equal(cues[3].end, 9);
  assert.equal(parseCueMap(cueTable(rows), 12).cues[3].end, 12);
  assert.equal(cues[0].cause, null);
});

test('parseCueMap: tanpa kolom penyebab cause null; kolom wajib hilang jadi problem', () => {
  const t = parseTreatment(v122Treatment);
  const { cues, problems } = parseCueMap(t);
  assert.deepEqual(problems, []);
  assert.ok(cues.length === 3 && cues.every((c) => c.cause === null));
  const bad = parseCueMap(parseTreatment(GOOD.replace('| bab | detik | gambar | suara | jenis | penyebab |', '| bab | detik | gambar | bunyi | jenis | penyebab |')));
  assert.ok(bad.problems[0].includes('suara'));
});

test('parseTreatment: turn dan sound', () => {
  const t = parseTreatment(GOOD);
  assert.equal(t.turn, 7);
  assert.equal(t.sound, 'ada');
  assert.equal(parseTreatment(v122Treatment).turn, null);
  assert.equal(parseTreatment(v122Treatment).sound, null);
  assert.equal(parseTreatment(muteTreatment()).sound, 'bisu');
  assert.equal(parseTreatment(GOOD.replace('@ 7', '@ 6,5')).turn, 6.5);
});

test('bab tanpa cue gagal T8 (advice menyebut nomor bab)', () => {
  const g = byId(run(cueMissingChapter()), 'T8');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /bab 2/);
});

test('cue di luar babnya gagal T8', () => {
  const g = byId(run(cueOutsideChapter()), 'T8');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /di luar bab 3/);
});

test('cue tidak urut gagal T8', () => {
  const g = byId(run(cueUnsorted()), 'T8');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /tidak urut/);
});

test('jenis tak dikenal gagal T8', () => {
  const g = byId(run(cueUnknownKind()), 'T8');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /dentuman/);
});

test('rencana suara lengkap lulus T8 dan T9', () => {
  for (const text of [GOOD, withSoundPlan()]) {
    const gates = run(text);
    assert.equal(byId(gates, 'T8').status, 'PASS', byId(gates, 'T8').advice);
    assert.equal(byId(gates, 'T9').status, 'PASS', byId(gates, 'T9').advice);
  }
});

test('tanpa hening sebelum belokan → T9 WARN; Alasan tanpa hening → PASS', () => {
  const noDip = GOOD.replace(/\| 2 \| 5\.5-7 \|[^\n]*\n/, '');
  const g = byId(run(noDip), 'T9');
  assert.equal(g.status, 'WARN');
  assert.match(g.advice, /hening/);
  const reasoned = noDip.replace('Suara: ada', 'Suara: ada\nAlasan tanpa hening: belokan datang dari ledakan musik, bukan dari sunyi.');
  assert.equal(byId(run(reasoned), 'T9').status, 'PASS');
  // hening yang berakhir lebih dari 3 dtk sebelum belokan tidak dihitung
  const early = GOOD.replace('5.5-7', '1-2.5');
  assert.equal(byId(run(early), 'T9').status, 'WARN');
});

test('musik memimpin dengan 7 foley → T9 WARN (value memuat 7)', () => {
  const g = byId(run(musicLedSevenSfx()), 'T9');
  assert.equal(g.status, 'WARN');
  assert.match(g.value, /7/);
  assert.match(g.advice, /musik memimpin/);
  // tanpa deklarasi musik memimpin, jumlah foley bebas
  assert.equal(byId(run(musicLedSevenSfx().replace('Bentuk suara: musik memimpin', 'Bentuk suara: ruang memimpin')), 'T9').status, 'PASS');
});

test('foley tanpa penyebab → T9 WARN menyebut penyebab', () => {
  const g = byId(run(GOOD.replace('jari menekan saklar', '-')), 'T9');
  assert.equal(g.status, 'WARN');
  assert.match(g.advice, /penyebab/);
});

test('belokan tanpa @ detik → T9 WARN', () => {
  const g = byId(run(noTurnTime()), 'T9');
  assert.equal(g.status, 'WARN');
  assert.match(g.advice, /@ detik/);
});

test('bisu → T9 NA, T8 tetap menilai baris', () => {
  const gates = run(muteTreatment());
  assert.equal(byId(gates, 'T9').status, 'NA');
  assert.equal(byId(gates, 'T8').status, 'PASS', byId(gates, 'T8').advice);
  const broken = muteTreatment().replace('| 3 | 9 |', '| 3 | 3 |');
  assert.equal(byId(run(broken), 'T8').status, 'FAIL');
  assert.equal(byId(run(broken), 'T9').status, 'NA');
});

test('treatment v1.22 tetap terbaca: T0–T8 PASS, T9 WARN menyebut penyebab dan @ detik', () => {
  const gates = run(v122Treatment);
  for (const g of gates.slice(0, 9)) assert.equal(g.status, 'PASS', `${g.id} ${g.advice}`);
  const g9 = byId(gates, 'T9');
  assert.equal(g9.status, 'WARN');
  assert.match(g9.advice, /penyebab/);
  assert.match(g9.advice, /@ detik/);
});

// --- Fix round 1: batas bab, hening eksplisit ---

test('cue tepat di awal bab berikutnya bukan milik bab sebelumnya (bab 1 hilang → T8 FAIL)', () => {
  const rows = [
    ['1', '4.5', 'a', 'b', 'ambience', '-'],
    ['2', '9', 'a', 'b', 'ambience', '-'],
    ['3', '9', 'a', 'b', 'musik', '-'],
  ];
  const text = GOOD.replace(/## 5\. Cue map[\s\S]*?(?=## 6\.)/, `${cueSection(rows)}\n`);
  const g = byId(run(text), 'T8');
  assert.equal(g.status, 'FAIL');
  assert.match(g.advice, /bab 1/);
  // pesan bab 1 hanya sekali
  assert.equal((g.advice.match(/bab 1\b/g) ?? []).length, 1, g.advice);
});

test('end di bawah start ditolak', () => {
  const t = parseTreatment(GOOD.replace('5.5-7', '7-5.5'));
  assert.ok(parseCueMap(t).problems.some((p) => /sebelum mulai/.test(p)));
});

const withHening = (rows) => GOOD.replace(/## 5\. Cue map[\s\S]*?(?=## 6\.)/, `${cueSection([CUE_ROWS[0], ...rows, CUE_ROWS[3]])}\n`);

test('hening tanpa rentang (akhir disimpulkan) tidak memenuhi T9', () => {
  const g = byId(run(withHening([['2', '4.5', 'x', 'hening', 'hening', '-'], ['2', '4.6', 'y', 'klik', 'foley', 'jari']])), 'T9');
  assert.equal(g.status, 'WARN');
  assert.match(g.advice, /rentang a-b/);
});

test('hening 4.5-5.5 sebelum belokan 7 memenuhi T9; terlalu pendek tidak', () => {
  const ok = byId(run(withHening([['2', '5.9-7', 'x', 'hening', 'hening', '-']])), 'T9');
  assert.equal(ok.status, 'PASS', ok.advice);
  const ok2 = byId(run(withHening([['2', '4.5-5.5', 'x', 'hening', 'hening', '-']])), 'T9');
  assert.equal(ok2.status, 'PASS', ok2.advice);
});

test('hening di bawah cueMinHeningSec tidak dihitung', () => {
  const g = byId(run(withHening([['2', '6.5-7', 'x', 'hening', 'hening', '-']])), 'T9');
  assert.equal(g.status, 'WARN');
  assert.match(g.advice, /rentang a-b/);
});

test('toleransi bab dibaca dari cfg.treatment', () => {
  assert.equal(cfg.treatment.cueBabToleranceSec, 0.05);
  assert.equal(cfg.treatment.cueMinHeningSec, 1);
});

// --- Gerbang pacing sebelum build (T10): ambang dari cfg.g3, bukan dari kode ---

const PROOF = fs.readFileSync(new URL('../../docs/superpowers/proof/v1.22/TREATMENT.md', import.meta.url), 'utf8');
const proofGates = (text = PROOF) => treatmentGates(parseTreatment(text), cfg);
const PROOF_BAB = 'Bab: 0, 2, 5.5, 7, 9.2';
const PROOF_HOLD = 'frame akhir diam 11–12 (HOLD 1,0)';

test('T10: treatment bukti v1.22 lulus (bab akhir 0,23 ≤ 0,25; HOLD 1,0)', () => {
  assert.ok(PROOF.includes(PROOF_BAB) && PROOF.includes(PROOF_HOLD));
  const g = byId(proofGates(), 'T10');
  assert.equal(g.status, 'PASS', g.advice);
  assert.match(g.value, /0,23/);
  assert.match(g.value, /1,0/);
});

test('T10: bab terakhir > 0,25 → WARN (bukan FAIL)', () => {
  const g = byId(proofGates(PROOF.replace(PROOF_BAB, 'Bab: 0, 2, 5.5, 7, 8')), 'T10');
  assert.equal(g.status, 'WARN');
  assert.match(g.value, /0,33/);
  assert.match(g.advice, /bab terakhir/);
});

test('T10: tahan akhir < 0,6 dtk → WARN', () => {
  const g = byId(proofGates(PROOF.replace(PROOF_HOLD, 'frame akhir diam 11.6–12 (HOLD 0,4)')), 'T10');
  assert.equal(g.status, 'WARN');
  assert.match(g.value, /0,4/);
  assert.match(g.advice, /0,6/);
});

test('T10: tahan akhir > 1,4 dtk → WARN', () => {
  const g = byId(proofGates(PROOF.replace(PROOF_HOLD, 'frame akhir diam 10.2–12 (HOLD 1,8)')), 'T10');
  assert.equal(g.status, 'WARN');
  assert.match(g.value, /1,8/);
  assert.match(g.advice, /1,4/);
});

test('T10: status berasal dari cfg.severity, bukan nilai tertanam', () => {
  assert.equal(cfg.severity.T10, 'warn');
  assert.equal(cfg.g3.lastChapterShareMax, 0.25);
  assert.equal(cfg.g3.holdMin, 0.6);
  assert.equal(cfg.g3.holdMax, 1.4);
  const text = PROOF.replace(PROOF_BAB, 'Bab: 0, 2, 5.5, 7, 8');
  const failCfg = { ...cfg, severity: { ...cfg.severity, T10: 'fail' } };
  assert.equal(byId(treatmentGates(parseTreatment(text), failCfg), 'T10').status, 'FAIL');
});

test('T10: tanpa Bab/baris diam-yang-terbaca tidak terukur → PASS tanpa vonis', () => {
  const g = byId(run(GOOD), 'T10');
  assert.equal(g.status, 'PASS', g.advice);
  assert.match(g.value, /tidak terukur/);
  assert.equal(g.advice, '');
});
