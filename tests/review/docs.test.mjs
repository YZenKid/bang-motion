import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDefaults } from '../../scripts/review/ffmpeg.mjs';

// Uji dokumen skill (references/*.md, SKILL.md). Hanya membaca; tidak menulis apa pun.
// Helper di bawah sengaja kecil supaya bisa dipakai ulang oleh uji dokumen lain.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cfg = loadDefaults();

/** Baca berkas relatif ke akar skill (mis. 'references/anti-ppt.md'). */
function readDoc(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
}

/**
 * Ambil isi satu bagian Markdown: dari baris judul yang diawali `heading` sampai judul
 * berikutnya dengan tingkat sama atau lebih tinggi. `null` bila tidak ada.
 */
function section(md, heading) {
  const level = heading.match(/^#+/)[0].length;
  const lines = md.split('\n');
  const start = lines.findIndex((l) => l.trim().startsWith(heading));
  if (start < 0) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#+)\s/);
    if (m && m[1].length <= level) { end = i; break; }
  }
  return lines.slice(start + 1, end).join('\n');
}

/** Pecah satu baris tabel `| a | b |` menjadi sel yang sudah di-trim. */
function cells(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

/** Semua tabel Markdown di `md`: `[{ header: [...], rows: [[...], ...] }]`. */
function tables(md) {
  const out = [];
  const lines = md.split('\n');
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].trim().startsWith('|') || !/^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) continue;
    const t = { header: cells(lines[i]), rows: [] };
    let j = i + 2;
    for (; j < lines.length && lines[j].trim().startsWith('|'); j++) t.rows.push(cells(lines[j]));
    out.push(t);
    i = j - 1;
  }
  return out;
}

/** Tabel pertama yang judul kolomnya sama persis dengan `header` (huruf kecil, tanpa backtick). */
function findTable(md, header) {
  const norm = (h) => h.map((c) => c.replace(/`/g, '').toLowerCase());
  const want = norm(header).join('|');
  return tables(md).find((t) => norm(t.header).join('|') === want) ?? null;
}

/** Token gerbang dalam satu sel: `G6, T5` → ['G6', 'T5']; `mata` → ['mata']. */
function gateTokens(cell) {
  return cell.replace(/[`*]/g, '').split(/[\s,+/]+/).filter(Boolean);
}

// --- anti-ppt.md: bagian Slop (Task 11) ----------------------------------------------------

const SLOP = '## Slop — daftar dan detektor';
const antiPpt = () => readDoc('references/anti-ppt.md');
const slop = () => section(antiPpt(), SLOP);

test('anti-ppt punya bagian Slop', () => {
  const s = slop();
  assert.ok(s, `bagian "${SLOP}" tidak ada`);
  assert.ok(s.trim().length > 200, 'bagian Slop kosong');
});

test('tabel detektor: tiap baris berisi id gerbang yang ada di cfg.severity atau "mata"', () => {
  const t = findTable(slop() ?? '', ['slop', 'gerbang', 'ambang/aturan', 'catatan']);
  assert.ok(t, 'tabel detektor `slop | gerbang | ambang/aturan | catatan` tidak ada');
  assert.ok(t.rows.length > 0, 'tabel detektor kosong');
  for (const [name, gates] of t.rows) {
    const toks = gateTokens(gates);
    assert.ok(toks.length > 0, `baris "${name}": kolom gerbang kosong`);
    for (const tok of toks) {
      assert.ok(tok === 'mata' || Object.hasOwn(cfg.severity, tok), `baris "${name}": "${tok}" bukan id di cfg.severity dan bukan "mata"`);
    }
    if (toks.includes('mata')) {
      assert.equal(toks.length, 1, `baris "${name}": "mata" tidak dicampur dengan id gerbang`);
      assert.ok(name.includes('[mata]'), `baris "${name}": baris mata ditandai [mata]`);
    }
  }
});

test('ada ≥ 1 baris mata dan ≥ 5 baris terukur', () => {
  const t = findTable(slop() ?? '', ['slop', 'gerbang', 'ambang/aturan', 'catatan']);
  assert.ok(t, 'tabel detektor tidak ada');
  const mata = t.rows.filter((r) => gateTokens(r[1]).includes('mata')).length;
  const measured = t.rows.length - mata;
  assert.ok(mata >= 1, `baris mata ${mata}, perlu ≥ 1`);
  assert.ok(measured >= 5, `baris terukur ${measured}, perlu ≥ 5`);
});

test('tabel bukti audit punya ≥ 5 baris dengan angka', () => {
  const t = findTable(slop() ?? '', ['pola', 'bukti di RustJunior (berkas/angka)', 'jumlah episode']);
  assert.ok(t, 'tabel bukti `pola | bukti di RustJunior (berkas/angka) | jumlah episode` tidak ada');
  assert.ok(t.rows.length <= 12, `tabel bukti ${t.rows.length} baris, maksimal 12`);
  const withNumbers = t.rows.filter((r) => /\d/.test(r[1] ?? '') && /\d/.test(r[2] ?? '')).length;
  assert.ok(withNumbers >= 5, `baris bukti berangka ${withNumbers}, perlu ≥ 5`);
});

test('bagian Slop mencatat pola yang tidak terbukti', () => {
  const s = slop() ?? '';
  // Blok "Tidak terbukti": butir sampai baris kosong berikutnya.
  const block = s.match(/\*\*Tidak terbukti\*\*[^\n]*\n((?:- [^\n]*\n(?: {2}[^\n]*\n)*)+)/);
  assert.ok(block, 'blok "**Tidak terbukti**" dengan butir tidak ada');
  const items = block[1];
  for (const [what, re] of [
    ['pasangan timing dominan (L3)', /pasangan \(durasi, ease\)[\s\S]*L3/],
    ['ritme datar (G8)', /Ritme datar[\s\S]*G8/],
    ['gradien/kaca/emoji', /Gradien[\s\S]*emoji/],
    ['layar padat teks', /padat teks/],
  ]) assert.match(items, re, `pola tidak terbukti "${what}" tidak dicatat`);
  // Daftar final menandai pola yang tidak terbukti, bukan menghapusnya.
  const final = section(s, '### Daftar slop final') ?? '';
  assert.ok((final.match(/tidak terbukti/gi) ?? []).length >= 3, 'daftar final menandai ≥ 3 pola "tidak terbukti"');
});

test('G7 tidak diklaim sebagai detektor monoton gaya', () => {
  const t = findTable(slop() ?? '', ['slop', 'gerbang', 'ambang/aturan', 'catatan']);
  assert.ok(t, 'tabel detektor tidak ada');
  const g7 = t.rows.filter((row) => gateTokens(row[1]).includes('G7'));
  assert.ok(g7.length >= 1, 'tabel detektor tidak punya baris G7');
  for (const r of g7) {
    assert.doesNotMatch(r[0], /monoton/i, `baris G7 "${r[0]}" mengklaim monoton gaya`);
    assert.match(r[3], /bukan/i, `catatan baris G7 menyebut apa yang BUKAN ditangkap`);
  }
});

test('tabel pelanggaran → perbaikan merujuk bagian Slop', () => {
  const s = section(antiPpt(), '## Tabel pelanggaran → perbaikan');
  assert.ok(s, 'tabel pelanggaran tidak ada');
  assert.match(s, /Slop — daftar dan detektor/);
});
