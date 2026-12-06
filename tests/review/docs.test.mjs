import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDefaults } from '../../scripts/review/ffmpeg.mjs';
import { validateSeries, validateBrief, readSeries, DIM_ASPECT } from '../../scripts/review/series.mjs';
import { parseArgs } from '../../scripts/review/args.mjs';

// Uji dokumen skill (references/*.md, SKILL.md). Membaca; satu uji menulis ke os.tmpdir().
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

// --- techniques.md: Pakai bila / Jangan bila + anggaran restraint (Task 12-14) ---------------

const techniques = () => readDoc('references/techniques.md');

/**
 * Bagian resep teknik: judul `##`/`###` dari 1 sampai 9b plus "Grainy gradient". Tidak
 * termasuk Daftar isi, "0. Anggaran restraint", dan "10. Jebakan". Mengembalikan
 * `[{ id, title, head }]` dengan `head` = 6 baris pertama setelah judul.
 */
function techniqueSections(md) {
  const lines = md.split('\n');
  const out = [];
  lines.forEach((l, i) => {
    const m = l.match(/^#{2,3}\s+(?:([1-9][a-e]?)\.\s|(Grainy gradient))/);
    if (m) out.push({ id: m[1] ?? 'grainy', title: l, head: lines.slice(i + 1, i + 7).join('\n') });
  });
  return out;
}

const hasUseAvoid = (s) => /^\*\*Pakai bila:\*\* \S.*$/m.test(s.head) && /^\*\*Jangan bila:\*\* \S.*$/m.test(s.head);

test('techniques.md punya 19 bagian resep', () => {
  assert.equal(techniqueSections(techniques()).length, 19);
});

test('semua 19 bagian punya Pakai bila dan Jangan bila', () => {
  const secs = techniqueSections(techniques());
  assert.equal(secs.length, 19);
  for (const id of ['1', '1b', '2', '3', '3b', '4', '4b', '4c', '5', '6', '7', '7b', '7c', '7d', 'grainy', '7e', '8', '9', '9b']) {
    const s = secs.find((x) => x.id === id);
    assert.ok(s, `bagian ${id} tidak ada`);
    assert.ok(hasUseAvoid(s), `bagian ${id} tidak punya baris Pakai bila/Jangan bila dalam 6 baris pertama`);
  }
});

function menuJanganBila(heading, titleRe, n) {
  const s = section(techniques(), heading);
  assert.ok(s, `bagian ${heading} tidak ada`);
  const t = tables(s).find((x) => titleRe.test(x.header.slice(0, 2).join(' ')));
  assert.ok(t, `tabel menu ${heading} tidak ada`);
  assert.equal(t.header.at(-1).toLowerCase(), 'jangan bila');
  assert.equal(t.rows.length, n);
  for (const r of t.rows) {
    assert.equal(r.length, t.header.length, `baris ${r[0]} jumlah kolom salah`);
    assert.ok(r.at(-1).length >= 15, `baris ${r[0]} sel Jangan bila kosong/terlalu pendek`);
  }
  assert.equal(new Set(t.rows.map((r) => r.at(-1))).size, n, 'sel Jangan bila harus unik per baris');
}

test('menu 7c 12 baris dan 7e 9 baris punya Jangan bila', () => {
  menuJanganBila('## 7c.', /gerak latar/i, 12);
  menuJanganBila('## 7e.', /gaya render/i, 9);
});

test('menu 4c punya kolom Jangan bila terisi di 9 baris', () => {
  const s = section(techniques(), '### 4c.');
  assert.ok(s, 'bagian 4c tidak ada');
  const t = tables(s).find((x) => x.header[0] === '#' && /transisi/i.test(x.header[1]));
  assert.ok(t, 'tabel menu transisi tidak ada');
  assert.equal(t.header.at(-1).toLowerCase(), 'jangan bila');
  assert.equal(t.rows.length, 9);
  for (const r of t.rows) {
    assert.equal(r.length, t.header.length, `baris ${r[0]} jumlah kolom salah`);
    assert.ok(r.at(-1).length >= 15, `baris ${r[0]} sel Jangan bila kosong/terlalu pendek`);
  }
  assert.equal(new Set(t.rows.map((r) => r.at(-1))).size, 9, 'sel Jangan bila harus unik per baris');
});

test('ada bagian Anggaran restraint dengan ≥ 4 butir', () => {
  const s = section(techniques(), '## 0. Anggaran restraint');
  assert.ok(s, 'bagian "0. Anggaran restraint" tidak ada');
  assert.ok((s.match(/^- /gm) ?? []).length >= 4, 'kurang dari 4 butir');
  const t = tables(s).find((x) => /teknik/i.test(x.header[0]));
  assert.ok(t && t.rows.length >= 5, 'tabel teknik mahal ≥ 5 baris tidak ada');
  for (const name of [/push-through/i, /light leak/i, /motion blur/i, /bloom/i, /grainy/i])
    assert.ok(t.rows.some((r) => name.test(r[0])), `tabel tidak memuat ${name}`);
  assert.match(s, /mata/i, 'harus jujur: batas dinilai mata');
});

// --- seri.md dan brief-pekerja.md (Task 15) ------------------------------------------------

const seri = () => readDoc('references/seri.md');
const briefDoc = () => readDoc('references/brief-pekerja.md');
const BRIEF_START = '<!-- brief:mulai -->';
const BRIEF_END = '<!-- brief:selesai -->';

/** Isi semua blok berpagar dengan bahasa `lang` (mis. 'json'); '' = blok apa pun. */
function fencedBlocks(md, lang = '') {
  const out = [];
  const re = /^```([\w-]*)[^\n]*\n([\s\S]*?)^```\s*$/gm;
  let m;
  while ((m = re.exec(md))) if (!lang || m[1] === lang) out.push(m[2]);
  return out;
}

/** Objek JSON dari blok ```json yang punya kunci `key`. */
function jsonExample(md, key) {
  const found = fencedBlocks(md, 'json').map((b) => JSON.parse(b)).filter((o) => o && Object.hasOwn(o, key));
  assert.equal(found.length, 1, `harus tepat satu blok \`\`\`json dengan kunci "${key}" (ada ${found.length})`);
  return found[0];
}

/** Baris di antara penanda brief (tanpa penandanya). */
function briefBlock() {
  const md = briefDoc();
  assert.equal(md.split(BRIEF_START).length - 1, 1, `penanda ${BRIEF_START} harus tepat sekali`);
  assert.equal(md.split(BRIEF_END).length - 1, 1, `penanda ${BRIEF_END} harus tepat sekali`);
  const a = md.indexOf(BRIEF_START) + BRIEF_START.length;
  const b = md.indexOf(BRIEF_END);
  assert.ok(b > a, 'penanda selesai harus sesudah penanda mulai');
  return md.slice(a, b).replace(/^\n/, '').replace(/\n$/, '');
}

/** Butir Markdown yang cocok `re` beserta baris lanjutannya yang menjorok (≥ 2 spasi). */
function listItems(text, re = /^(?:- |\d+\. )/) {
  const items = [];
  let open = false;
  for (const line of text.split('\n')) {
    if (re.test(line)) { items.push(line); open = true; }
    else if (open && /^ {2,}\S/.test(line)) items[items.length - 1] += ` ${line.trim()}`;
    else open = false;
  }
  return items;
}

/** Flag yang dikenal parser CLI: isi VALUE_FLAGS dan BOOL_FLAGS di scripts/review/args.mjs. */
function knownFlags() {
  const src = readDoc('scripts/review/args.mjs');
  const flags = new Set();
  for (const name of ['VALUE_FLAGS', 'BOOL_FLAGS']) {
    const m = src.match(new RegExp(`const ${name} = new Set\\(\\[([\\s\\S]*?)\\]\\)`));
    assert.ok(m, `${name} tidak ditemukan di args.mjs`);
    for (const f of m[1].matchAll(/'(-{1,2}[a-z-]+)'/g)) flags.add(f[1]);
  }
  assert.ok(flags.has('--series') && flags.has('--json'), 'ekstraksi flag args.mjs gagal');
  return flags;
}

test('contoh SERIES.json di seri.md lulus validateSeries', () => {
  const s = jsonExample(seri(), 'identity');
  assert.deepEqual(validateSeries(s), []);
  // Contoh RustJunior: identitas yang sah.
  for (const a of ['palette', 'font', 'grid', 'wordmark', 'end-card']) assert.ok(s.identity.includes(a), `identity tanpa ${a}`);
  // Dibaca lewat readSeries yang sebenarnya dari folder sementara.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seri-doc-'));
  try {
    fs.writeFileSync(path.join(dir, 'SERIES.json'), JSON.stringify(s, null, 2));
    const r = readSeries(dir);
    assert.deepEqual(r.problems, []);
    assert.ok(r.series && r.sha256);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('contoh episode.brief.json lulus validateBrief', () => {
  const md = seri();
  const s = jsonExample(md, 'identity');
  const b = jsonExample(md, 'declared');
  assert.match(b.episode, /^[A-Za-z0-9._-]{1,64}$/, 'id episode harus cocok dengan regex --episode');
  assert.deepEqual(validateBrief(b, s, b.episode), []);
  // Brief mewajibkan semua aspek variable diisi; contohnya harus memberi teladan itu.
  assert.deepEqual(Object.keys(b.declared).sort(), Object.keys(s.variable).sort());
  // Perintah di seri.md memakai id episode contoh yang sama.
  assert.ok(md.includes(`--episode ${b.episode}`), `seri.md tidak menjalankan --episode ${b.episode}`);
});

test('brief memuat urutan wajib', () => {
  const block = briefBlock();
  const steps = listItems(block, /^\d+\. /);
  assert.ok(steps.length >= 6, `urutan wajib bernomor terlalu pendek (${steps.length} langkah)`);
  steps.forEach((s, i) => assert.ok(s.startsWith(`${i + 1}. `), `langkah ${i + 1} salah nomor: ${s.slice(0, 20)}`));
  // Kata kunci muncul berurutan (tanpa membedakan huruf besar) di dalam langkah bernomor saja,
  // bukan di bagian lain blok: tiap kata dicari sesudah posisi kata sebelumnya.
  const text = steps.join('\n');
  const lower = text.toLowerCase();
  let at = 0;
  for (const kw of ['TREATMENT', '--treatment', 'bukti', 'snap.mjs', 'bangun', 'export', 'review.mjs',
    '--html', '--treatment', '--series', '--episode', 'satu putaran', 'sekali lagi']) {
    const i = lower.indexOf(kw.toLowerCase(), at);
    assert.ok(i >= 0, `"${kw}" tidak muncul sesudah kata kunci sebelumnya di urutan wajib`);
    at = i + kw.length;
  }
  // Bukti tampilan: tiga frame.
  assert.match(text, /3 frame|tiga frame/);
  // Berhenti dan lapor dengan REVIEW.md bila masih gagal.
  assert.match(block, /berhenti[\s\S]*REVIEW\.md/i);
});

test('brief melarang menyunting tiga berkas', () => {
  const items = listItems(briefBlock(), /^- /);
  const names = ['scripts/review.defaults.json', 'LEDGER.json', 'SERIES.json'];
  const hit = items.filter((it) => names.every((n) => it.includes(n)));
  assert.equal(hit.length, 1, 'ketiga nama berkas harus ada di SATU butir');
  assert.match(hit[0], /dilarang|jangan/i);
  assert.ok(items.some((it) => /lebih dari dua kali/.test(it)), 'larangan review lebih dari dua kali per artefak tidak ada');
  assert.ok(items.some((it) => /kode keluar/i.test(it)), 'bentuk laporan akhir (kode keluar tiap jalan) tidak ada');
});

test('brief ≤ 60 baris', () => {
  const n = briefBlock().split('\n').length;
  assert.ok(n <= 60, `blok brief ${n} baris, maksimal 60`);
  assert.ok(n >= 15, `blok brief ${n} baris, terlalu pendek`);
});

test('setiap --flag di seri.md dan brief-pekerja.md dikenal args.mjs', () => {
  const known = knownFlags();
  for (const [name, md] of [['seri.md', seri()], ['brief-pekerja.md', briefDoc()]]) {
    const used = new Set([...md.matchAll(/(?<![\w-])--[a-z][a-z-]*/g)].map((m) => m[0]));
    assert.ok(used.size > 0, `${name} tidak menyebut flag apa pun`);
    for (const f of used) assert.ok(known.has(f), `${name}: ${f} bukan flag scripts/review.mjs`);
  }
});

test('perintah review.mjs di blok kode seri.md dan brief-pekerja.md terbaca parseArgs', () => {
  let n = 0;
  for (const md of [seri(), briefDoc()]) {
    for (const block of fencedBlocks(md)) {
      for (const line of block.split('\n')) {
        const m = line.match(/review\.mjs\s+(.*)$/);
        if (!m) continue;
        n++;
        const argv = m[1].trim().split(/\s+/);
        assert.doesNotThrow(() => parseArgs(argv), `perintah tidak sah: ${line.trim()}`);
      }
    }
  }
  assert.ok(n >= 2, `perintah review.mjs di blok kode terlalu sedikit (${n})`);
});

/** Ganti placeholder `<…>` dengan nilai contoh yang sah untuk flag di depannya. */
function fillPlaceholders(cmd) {
  return cmd
    .replace(/(--chapters\s+)<[^>]*>/g, '$10,5,11')
    .replace(/(--episode\s+)<[^>]*>/g, '$1ep11')
    .replace(/<[^>]*>/g, 'x');
}

test('perintah review.mjs inline di blok brief terbaca parseArgs', () => {
  const spans = [...briefBlock().matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  const reviews = spans.filter((c) => /review\.mjs(\s|$)/.test(c));
  assert.ok(reviews.length >= 2, `perintah review.mjs inline terlalu sedikit (${reviews.length})`);
  const parse = (c) => parseArgs(fillPlaceholders(c).trim().split(/\s+/));
  let video = null;
  for (const c of reviews) {
    const argv = fillPlaceholders(c).replace(/^.*?review\.mjs\s*/, '');
    let o;
    assert.doesNotThrow(() => { o = parse(argv); }, `perintah tidak sah: ${c}`);
    if (o.video) video = argv;
  }
  assert.ok(video, 'tidak ada perintah review video di brief');
  // Tambahan mode seri ditempel di akhir perintah review video: hasil gabungannya harus sah.
  const extra = spans.filter((c) => c.startsWith('--series'));
  assert.equal(extra.length, 1, 'tambahan --series di brief harus tepat satu');
  let o;
  assert.doesNotThrow(() => { o = parse(`${video} ${extra[0]}`); }, `gabungan seri tidak sah: ${video} ${extra[0]}`);
  assert.equal(o.episode, 'ep11');
});

test('seri.md jujur tentang G7 dan batas ledger', () => {
  const md = seri();
  const limits = section(md, '## Batas yang jujur');
  assert.ok(limits, 'bagian "## Batas yang jujur" tidak ada');
  for (const [what, re] of [
    ['pemotongan entri terbaru', /entri (paling )?(baru|terbaru)/i],
    ['salinan lama dikembalikan', /dikembalikan/i],
    ['entries dikosongkan', /dikosongkan/i],
    ['berkas dihapus/diganti', /dihapus atau diganti/i],
    ['hash dihitung ulang', /menghitung ulang/i],
  ]) assert.match(limits, re, `batas ledger tidak menyebut ${what}`);
  assert.match(md, /severity[^\n]*warn|warn[^\n]*severity/i, 'severity G7 = warn tidak disebut');
  assert.match(md, /monoton/i);
  assert.match(md, /identik/i, 'kembar identik → G7 NA di mode seri tidak disebut');
  assert.match(md, /berbeda dari sebelumnya/);
  assert.match(md, /\^\[A-Za-z0-9\._-\]\{1,64\}\$/, 'regex id episode tidak disebut');
  // Pemetaan dimensi → aspek sama dengan kode.
  for (const [dim, aspect] of Object.entries(DIM_ASPECT)) {
    assert.match(md, new RegExp(`\\|\\s*\`?${dim}\`?\\s*\\|\\s*\`?${aspect}\`?\\s*\\|`), `pemetaan ${dim} → ${aspect} tidak ada di tabel`);
  }
});

// --- SKILL.md wiring + rujukan explainer.md / opener-konsep.md (Task 16) ------------------

const skill = () => readDoc('SKILL.md');
const alur = () => section(skill(), '## Alur kerja');

/** Span kode inline (satu baris) di `md`. */
const codeSpans = (md) => [...md.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);

/** Butir checklist `- [ ] …` beserta baris lanjutannya. */
const checklist = () => listItems(section(skill(), '## Checklist sebelum menyerahkan') ?? '', /^- \[ \] /);

test('SKILL dan references/*.md tidak lagi memuat "Tulis rundown dari konsep"', () => {
  const docs = ['SKILL.md', ...fs.readdirSync(path.join(ROOT, 'references')).filter((f) => f.endsWith('.md')).map((f) => `references/${f}`)];
  assert.ok(docs.length >= 10, `dokumen terlalu sedikit (${docs.length})`);
  for (const d of docs) assert.doesNotMatch(readDoc(d), /Tulis rundown dari konsep/, `${d} masih memuat frasa lama`);
});

test('SKILL memuat --treatment, Bukti tampilan, --series, dua kali jalan', () => {
  const md = skill();
  for (const s of ['--treatment', 'Bukti tampilan', '--series', 'dua kali jalan', 'TREATMENT.md §1/§7']) {
    assert.ok(md.includes(s), `SKILL.md tidak memuat "${s}"`);
  }
  // Aturan batas ditulis sekali (tidak diduplikasi); kalimat lama "putaran ketiga" tetap ada.
  assert.equal(md.split('paling banyak dua kali jalan per artefak').length - 1, 1, 'kalimat batas dua kali jalan harus tepat sekali');
  assert.equal((alur().match(/putaran ketiga/g) ?? []).length, 1, 'kalimat lama "putaran ketiga" harus tetap ada, sekali');
});

test('urutan di Alur kerja: nomor langkah tetap, Treatment < Bukti tampilan < Gerbang review', () => {
  const lines = (alur() ?? '').split('\n');
  const steps = lines.map((l, i) => ({ i, m: l.match(/^(\d+b?)\. \*\*([^*]+)\*\*/) })).filter((x) => x.m);
  assert.deepEqual(steps.map((x) => x.m[1]), ['0', '0b', '1', '2', '3', '3b', '4', '5', '5b', '6', '7']);
  const at = (re) => {
    const hit = steps.filter((x) => re.test(x.m[2]));
    assert.equal(hit.length, 1, `judul langkah ${re} harus tepat satu`);
    return hit[0];
  };
  const t = at(/^Treatment \(wajib sebelum kode\)/);
  const b = at(/^Bukti tampilan/);
  const g = at(/^Gerbang review/);
  assert.equal(t.m[1], '2');
  assert.equal(b.m[1], '3b');
  assert.ok(t.i < b.i && b.i < g.i, 'urutan Treatment < Bukti tampilan < Gerbang review');
  // Treatment memakai templat dan pemeriksa, dan meminta persetujuan atas treatment.
  const tBody = lines.slice(t.i, b.i).join('\n');
  for (const s of ['references/treatment.md', 'review.mjs --treatment TREATMENT.md', 'Bab:', 'persetujuan']) {
    assert.ok(tBody.includes(s), `langkah Treatment tidak memuat "${s}"`);
  }
  assert.match(lines.slice(b.i, steps.find((x) => x.m[1] === '4').i).join('\n'), /snap\.mjs[\s\S]*tiga frame|tiga frame[\s\S]*snap\.mjs/);
});

test('setiap references/*.md yang disebut SKILL ada di disk', () => {
  const refs = new Set([...skill().matchAll(/references\/[\w.-]+\.md/g)].map((m) => m[0]));
  assert.ok(refs.size >= 10, `rujukan terlalu sedikit (${refs.size})`);
  for (const r of refs) assert.ok(fs.existsSync(path.join(ROOT, r)), `${r} disebut SKILL.md tetapi tidak ada`);
  for (const r of ['references/treatment.md', 'references/seri.md', 'references/brief-pekerja.md']) assert.ok(refs.has(r), `SKILL.md tidak menyebut ${r}`);
});

test('explainer.md dan opener-konsep.md menyebut references/treatment.md', () => {
  const nol = section(readDoc('references/explainer.md'), '## Langkah nol') ?? '';
  assert.match(nol, /references\/treatment\.md/, 'explainer.md "Langkah nol" tidak merujuk treatment');
  const hk = section(readDoc('references/opener-konsep.md'), '## Hukum kerangka') ?? '';
  const items = listItems(hk, /^\d+\. /);
  assert.match(items[0] ?? '', /references\/treatment\.md[\s\S]*§ ?1|§ ?1[\s\S]*references\/treatment\.md/, 'Hukum kerangka 1 tidak merujuk treatment §1');
  assert.match(items[1] ?? '', /treatment\.md[\s\S]*§ ?7|§ ?7[\s\S]*treatment\.md/, 'Hukum kerangka 2 tidak merujuk treatment §7');
});

test('setiap --flag di SKILL.md dikenal args.mjs (kecuali node --test)', () => {
  const known = knownFlags();
  const md = skill().replace(/`node --test [^`]*`/g, '');
  const used = new Set([...md.matchAll(/(?<![\w-])--[a-z][a-z-]*/g)].map((m) => m[0]));
  for (const f of ['--treatment', '--series', '--episode', '--chapters', '--html']) assert.ok(used.has(f), `SKILL.md tidak menyebut ${f}`);
  for (const f of used) assert.ok(known.has(f), `SKILL.md: ${f} bukan flag scripts/review.mjs`);
});

test('perintah review.mjs di SKILL.md terbaca parseArgs (treatment sendiri atau bersama video sejak v1.23)', () => {
  const cmds = codeSpans(skill()).filter((c) => /review\.mjs\s+\S/.test(c));
  assert.ok(cmds.length >= 3, `perintah review.mjs terlalu sedikit (${cmds.length})`);
  const kinds = { video: 0, treatment: 0, series: 0 };
  for (const c of cmds) {
    const argv = fillPlaceholders(c.replace(/[[\]]/g, '')).replace(/^.*?review\.mjs\s*/, '').trim().split(/\s+/);
    let o;
    assert.doesNotThrow(() => { o = parseArgs(argv); }, `perintah tidak sah: ${c}`);
    if (o.treatment) kinds.treatment++;
    if (o.video) kinds.video++;
    if (o.series) kinds.series++;
  }
  assert.ok(kinds.video >= 1 && kinds.treatment >= 1 && kinds.series >= 1, `jenis perintah kurang: ${JSON.stringify(kinds)}`);
});

test('checklist: treatment T0–T10, G7 jujur, butir [mata] sama dengan tabel detektor Slop', () => {
  const items = checklist();
  assert.ok(items.some((it) => it.includes('Treatment lulus `--treatment` (T0–T10)')), 'butir treatment tidak ada');
  assert.ok(!items.some((it) => /tiga kandidat konsep ditulis/.test(it)), 'butir lama tiga kandidat masih ada');
  const beda = items.filter((it) => it.includes('Berbeda dari opener'));
  assert.equal(beda.length, 1);
  // Butir ini sendiri memuat batas G7 yang positif, bukan sekadar "terukur G7 bila mode seri".
  for (const [what, re] of [
    ['G7 hanya dengan --series', /G7[^.]*hanya bila review memakai\s+`--series`/],
    ['jalur tanpa SERIES.json', /tanpa `SERIES\.json`/],
    ['jalur palet/grid bukan identitas', /palet maupun\s+grid-nya bukan\s+identitas/],
    ['kasus NA', /palet atau grid sebagai identitas → G7 NA, bahkan untuk video kembar/],
    ['hanya video nyaris kembar', /G7 hanya\s+menangkap video nyaris kembar/],
    ['bukan monoton gaya', /bukan monoton gaya/],
    ['gaya dijaga T6 dan S1/S2', /gaya dijaga treatment T6 dan S1\/S2/],
  ]) assert.match(beda[0], re, `butir "Berbeda dari opener" tanpa ${what}`);
  assert.doesNotMatch(beda[0], /terukur G7 bila mode seri/, 'klaim lama tanpa batas');
  // [mata] di checklist = baris [mata] di tabel detektor, satu-satu, masing-masing merujuk § Slop.
  const t = findTable(slop() ?? '', ['slop', 'gerbang', 'ambang/aturan', 'catatan']);
  const want = t.rows.filter((r) => gateTokens(r[1]).includes('mata')).map((r) => r[0].replace('[mata]', '').trim());
  const mata = items.filter((it) => it.includes('[mata]'));
  assert.equal(mata.length, want.length, `butir [mata] ${mata.length}, tabel detektor ${want.length}`);
  for (const name of want) {
    const hit = mata.filter((it) => it.startsWith(`- [ ] [mata] ${name}`));
    assert.equal(hit.length, 1, `butir [mata] "${name}" tidak ada (atau ganda)`);
    assert.match(hit[0], /anti-ppt\.md` § Slop/, `butir [mata] "${name}" tidak merujuk anti-ppt.md § Slop`);
  }
});

test('SKILL tidak mengklaim G7 mendeteksi monoton gaya', () => {
  for (const line of skill().split('\n')) {
    if (/G7/.test(line) && /monoton/i.test(line)) assert.match(line, /bukan/i, `klaim G7 ↔ monoton: ${line.trim()}`);
  }
  // Tiap "--series menambah G7" menyebut kasus NA-nya; tidak ada "mode seri menambah G7" polos.
  const md = skill().replace(/\n\s+/g, ' ');
  assert.doesNotMatch(md, /mode seri menambah G7/);
  const adds = [...md.matchAll(/`--series` menambah G7 \(([^)]*)\)/g)];
  assert.ok(adds.length >= 2, `"\`--series\` menambah G7 (…)" muncul ${adds.length} kali, perlu ≥ 2`);
  for (const m of adds) assert.match(m[1], /NA bila palet atau grid identitas seri/, `G7 tanpa kasus NA: ${m[0]}`);
  const s = section(skill(), '## Seri dan variasi');
  assert.ok(s, 'bagian "## Seri dan variasi" tidak ada');
  const n = s.split('\n').filter((l) => l.trim()).length;
  assert.ok(n <= 10, `bagian Seri dan variasi ${n} baris, maksimal 10`);
  for (const re of [/hanya bila user meminta seri/i, /references\/seri\.md/, /G7[^.]*kembar/, /bukan monoton gaya/,
    /tanpa `SERIES\.json`/, /palet atau grid sebagai identitas → G7 NA/, /S1[^.]*semua aspek `variable`/, /T6/]) {
    assert.match(s, re, `bagian Seri dan variasi tidak memuat ${re}`);
  }
});

test('Isi paket: treatment, seri, brief-pekerja; baris review menyebut gerbang yang ada', () => {
  const t = findTable(skill(), ['berkas', 'kapan dibaca']);
  assert.ok(t, 'tabel Isi paket tidak ada');
  for (const f of ['references/treatment.md', 'references/seri.md', 'references/brief-pekerja.md']) {
    assert.ok(t.rows.some((r) => r[0] === `\`${f}\``), `Isi paket tanpa baris ${f}`);
  }
  // Baris alat review menyebut semua keluarga gerbang; baris review.md hanya yang ia jelaskan.
  const rv = t.rows.find((r) => r[0].startsWith('`scripts/review.mjs`'));
  assert.ok(rv, 'baris scripts/review.mjs tidak ada');
  for (const id of ['G7', 'S1', 'S2', 'L2', 'T0–T10', '--treatment']) assert.ok(rv[1].includes(id), `baris review tidak menyebut ${id}`);
  /** Id gerbang di satu sel (rentang A1–A5 / T0–T10 diurai). */
  const gateIds = (cell) => {
    const ids = [];
    for (const m of cell.matchAll(/\b([AGLST])(\d+)(?:–\1?(\d+))?\b/g)) {
      for (let k = Number(m[2]); k <= Number(m[3] ?? m[2]); k++) ids.push(`${m[1]}${k}`);
    }
    return ids;
  };
  // Tepat semua id cfg.severity: tidak ada yang hilang, tidak ada id karangan.
  assert.deepEqual([...new Set(gateIds(rv[1]))].sort(), Object.keys(cfg.severity).sort(), 'baris review.mjs harus mencakup tepat semua id cfg.severity');
  const doc = t.rows.find((r) => r[0] === '`references/review.md`');
  assert.ok(doc, 'baris review.md tidak ada');
  const docIds = gateIds(doc[1]);
  for (const id of docIds) assert.ok(Object.hasOwn(cfg.severity, id), `baris review.md menyebut ${id} yang tidak ada di cfg.severity`);
  assert.ok(docIds.includes('G7') && docIds.includes('L2'), 'baris review.md tanpa G7/L2');
  assert.ok(skill().includes('references/brief-pekerja.md'), 'baris brief pekerja tidak ada');
});

// --- suara.md: resep, cue map, penyerahan, terukur vs tidak, earshot (v1.23 Task 5) ---------

const SUARA_HEADINGS = [
  '## (1) Resep',
  '## (2) Cue map di `TREATMENT.md`',
  '## (3) Penyerahan bila suara dibuat user',
  '## (4) Apa yang diukur vs tidak',
  '## (5) earshot (opsional, tidak dibundel)',
];
const suara = () => readDoc('references/suara.md');
const suaraTable = () => findTable(section(suara(), SUARA_HEADINGS[3]) ?? '', ['gerbang', 'memeriksa', 'TIDAK memeriksa']);

test('suara.md: lima judul bagian ada berurutan', () => {
  const lines = suara().split('\n');
  const idx = SUARA_HEADINGS.map((h) => lines.findIndex((l) => l.trim() === h));
  idx.forEach((i, k) => assert.ok(i >= 0, `judul "${SUARA_HEADINGS[k]}" tidak ada`));
  for (let k = 1; k < idx.length; k++) assert.ok(idx[k] > idx[k - 1], `judul "${SUARA_HEADINGS[k]}" tidak berurutan`);
});

test('suara.md: tabel terukur vs tidak memuat A1–A7, S2, G7, semuanya ada di cfg.severity', () => {
  const t = suaraTable();
  assert.ok(t, 'tabel `gerbang | memeriksa | TIDAK memeriksa` tidak ada di bagian (4)');
  const ids = t.rows.flatMap((r) => gateTokens(r[0]).filter((tok) => /^[A-Z]\d$/.test(tok)));
  for (const id of ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'S2', 'G7']) assert.ok(ids.includes(id), `tabel tanpa ${id}`);
  for (const id of ids) assert.ok(Object.hasOwn(cfg.severity, id), `${id} bukan id di cfg.severity`);
  for (const r of t.rows) assert.ok((r[2] ?? '').length > 0, `baris "${r[0]}": kolom TIDAK memeriksa kosong`);
});

test('suara.md: selaras suara↔gambar tercatat "tidak diukur", baris terakhir tabel', () => {
  const t = suaraTable();
  assert.ok(t, 'tabel tidak ada');
  const last = t.rows.at(-1).join(' | ');
  assert.match(last, /selaras aksen suara dengan momen visual/, 'baris terakhir bukan baris selaras');
  assert.match(last, /tidak diukur siapa pun di skill ini/);
  assert.match(last, /dinilai telinga/);
  // Tidak ada gerbang yang mengklaim memeriksa selaras.
  for (const r of t.rows.slice(0, -1)) assert.doesNotMatch(r[1], /selaras/i, `baris "${r[0]}" mengklaim memeriksa selaras`);
  // A6/A7 hanya kehadiran; batas lemahnya dinyatakan.
  const row = (id) => t.rows.find((r) => gateTokens(r[0]).includes(id)).join(' ');
  assert.match(row('A6'), /jeda/i, 'A6 tidak menyebut bahwa jeda bicara ikut terhitung');
  assert.match(row('A7'), /musik latar/i, 'A7 tidak menyebut bisa lulus karena musik latar');
});

test('suara.md: resep menandai angka profil earshot sebagai sampel kecil dengan kredit, bukan ambang', () => {
  const s = section(suara(), SUARA_HEADINGS[0]) ?? '';
  assert.match(s, /sampel kecil/);
  assert.match(s, /earshot/);
  assert.match(s, /bukan ambang/);
  for (const k of ['2–5', 'penyebab', 'hening', 'J/L']) assert.ok(s.includes(k), `resep tanpa "${k}"`);
});

test('suara.md: contoh cue map = tiga bab pertama contoh treatment.md', () => {
  const head = ['bab', 'detik', 'gambar', 'suara', 'jenis', 'penyebab'];
  const mine = findTable(section(suara(), SUARA_HEADINGS[1]) ?? '', head);
  assert.ok(mine, 'contoh cue map tidak ada di bagian (2)');
  const ex = readDoc('references/treatment.md').split('<!-- contoh:mulai -->')[1].split('<!-- contoh:selesai -->')[0];
  const theirs = findTable(ex, head);
  assert.deepEqual(mine.rows, theirs.rows.filter((r) => ['1', '2', '3'].includes(r[0])));
});

test('suara.md: penyerahan menyertakan naskah VO + cue map dan kalimat jujur', () => {
  const s = section(suara(), SUARA_HEADINGS[2]) ?? '';
  assert.match(s, /Naskah VO/);
  assert.match(s, /cue map/i);
  assert.match(s, /selaras suara↔gambar tidak diukur peninjau/);
});

test('suara.md: earshot opsional, butuh izin, tidak pernah gerbang', () => {
  const s = section(suara(), SUARA_HEADINGS[4]) ?? '';
  assert.match(s, /opsional/);
  assert.match(s, /izin/);
  assert.match(s, /tidak pernah/);
  for (const k of ['earshot make', 'earshot timeline', 'earshot critique']) assert.ok(s.includes(k), `bagian earshot tanpa "${k}"`);
});

test('tidak ada gerbang bergantung earshot (scripts/**/*.mjs)', () => {
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : e.name.endsWith('.mjs') ? [p] : [];
  });
  const files = walk(path.join(ROOT, 'scripts'));
  assert.ok(files.length >= 5, `berkas scripts terlalu sedikit (${files.length})`);
  for (const f of files) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /earshot/i, `${path.relative(ROOT, f)} memuat "earshot"`);
});

// --- wiring v1.23.0 (Task 7) -----------------------------------------------------------------

const readJson = (rel) => JSON.parse(readDoc(rel));

test('SKILL: langkah 5b menyebut references/suara.md dan review.mjs <video> --treatment', () => {
  const s = skill();
  const i = s.indexOf('5b. **Gerbang review');
  assert.ok(i > 0, 'langkah 5b tidak ada');
  const step = s.slice(i, s.indexOf('\n6. **Serahkan', i));
  assert.match(step, /--treatment TREATMENT\.md/);
  assert.match(step, /review\.mjs hasil\.mp4[^`]*--treatment TREATMENT\.md/, '5b tanpa perintah video + --treatment');
  assert.match(step, /references\/suara\.md/);
  assert.doesNotMatch(step, /Berikan `--chapters` dari baris/, 'instruksi --chapters manual lama masih ada');
  assert.match(skill(), /references\/suara\.md/);
  const t = findTable(skill(), ['berkas', 'kapan dibaca']);
  assert.ok(t.rows.some((r) => r[0] === '`references/suara.md`'), 'Isi paket tanpa baris suara.md');
});

test('SKILL: "Ada suara?"/checklist suara merujuk references/suara.md; A6/A7 jujur', () => {
  const items = checklist();
  const suaraItem = items.find((it) => /references\/suara\.md/.test(it));
  assert.ok(suaraItem, 'checklist tanpa butir suara → references/suara.md');
  assert.match(suaraItem, /selaras suara↔gambar tidak diukur/);
  assert.match(skill(), /A1–A7/);
});

test('explainer.md Penyerahan: naskah VO + cue map + kalimat jujur', () => {
  const s = section(readDoc('references/explainer.md'), '## Penyerahan') ?? '';
  assert.match(s, /cue map/i);
  assert.match(s, /references\/suara\.md/);
  assert.match(s, /selaras suara↔gambar tidak diukur peninjau/);
});

test('brief-pekerja memuat perintah review video dengan --treatment (satu baris, sah)', () => {
  const m = briefDoc().match(/^\d+\. Review: `([^`]*review\.mjs[^`]*)`/m);
  assert.ok(m, 'langkah Review tidak ada');
  assert.match(m[1], /--treatment TREATMENT\.md/);
  const o = parseArgs(m[1].replace(/^.*?review\.mjs\s*/, '').trim().split(/\s+/).map((a) => (a === '<video>.mp4' ? 'v.mp4' : a)));
  assert.ok(o.video && o.treatment);
});

test('versi 1.24.0 di README, SKILL, plugin.json, marketplace.json, CHANGELOG', () => {
  assert.match(readDoc('README.md'), /badge\/version-1\.24\.0-/);
  assert.match(skill(), /version: "1\.24\.0"/);
  assert.match(skill(), /\*\*v1\.24\.0 ·/);
  assert.equal(readJson('.claude-plugin/plugin.json').version, '1.24.0');
  const mk = readJson('.claude-plugin/marketplace.json');
  assert.equal(mk.version ?? mk.plugins?.[0]?.version, '1.24.0');
  assert.match(readDoc('CHANGELOG.md'), /^## 1\.24\.0 — 2026-12-06$/m);
});

test('CHANGELOG 1.24.0 mencatat gerbang T10 dan perbaikan tanpa klaim yang tidak diukur', () => {
  const cl = section(readDoc('CHANGELOG.md'), '## 1.24.0') ?? '';
  assert.ok(cl.length > 0, 'bagian CHANGELOG 1.24.0 tidak ada');
  for (const re of [/T10/, /0,25/, /0,6–1,4/, /ledger/i, /S1/, /starter/i, /GSAP 3\.12\.5/, /tidak dibundel|belum diverifikasi|belum didengar/i]) {
    assert.match(cl, re, `CHANGELOG 1.24.0 tanpa ${re}`);
  }
  assert.doesNotMatch(cl, /rujukan awal rentang A1–A5/i, 'klaim earshot lama tidak boleh masuk lagi');
});

test('label usang T0–T8 / "jalan terpisah" / A1–A5 hilang dari dokumen dan komentar aktif', () => {
  const files = ['SKILL.md', 'README.md', 'references/treatment.md', 'references/review.md', 'references/brief-pekerja.md', 'references/seri.md',
    'scripts/review/report.mjs', 'scripts/review/args.mjs', 'scripts/review.mjs', 'tests/review/cli.test.mjs'];
  for (const f of files) {
    const t = readDoc(f);
    assert.doesNotMatch(t, /T0–T8/, `${f} masih menyebut T0–T8`);
    assert.doesNotMatch(t, /tidak bisa digabung dengan video/, `${f}: klaim lama video + treatment`);
    assert.doesNotMatch(t, /tetap jalan terpisah dan lebih dulu/, `${f}: klaim lama "terpisah dan lebih dulu"`);
  }
  assert.doesNotMatch(readDoc('SKILL.md'), /A1–A5/, 'SKILL.md masih menyebut A1–A5');
  // README: baris tabel "A1–A5" sah (A6/A7 punya baris sendiri), tetapi tidak boleh mengklaim A1–A5 sebagai seluruh gerbang suara.
  assert.doesNotMatch(readDoc('README.md'), /starting ranges of the sound gates A1–A5/);
  assert.doesNotMatch(readDoc('references/review.md').split('## (c)')[0], /A1–A5/, 'review.md bagian (a)/(b) menyebut A1–A5');
});

test('earshot: README, suara.md, CHANGELOG, spec sepakat (dijalankan satu kali di satu mesin, bukan sumber ambang, bukan gerbang)', () => {
  const readme = readDoc('README.md');
  assert.doesNotMatch(readme, /informed the starting ranges/);
  assert.match(readme, /not used as thresholds/);
  assert.doesNotMatch(readme, /comes in v1\.23\.0/);
  const cl = section(readDoc('CHANGELOG.md'), '## 1.23.0') ?? '';
  assert.doesNotMatch(cl, /tidak dijalankan \(menunggu izin pengguna\)/);
  assert.match(cl, /earshot dijalankan satu kali di satu mesin/);
  assert.match(cl, /bukan gerbang/);
  assert.match(cl, /67%/);
  const spec = readDoc('docs/superpowers/specs/2026-12-04-review-gates-and-variety-design.md');
  const s65 = section(spec, '### 6.5') ?? '';
  assert.doesNotMatch(s65, /tidak dijalankan \(menunggu izin pengguna\)/);
  assert.match(s65, /earshot dijalankan satu kali di satu mesin/);
  assert.match(s65, /bukan gerbang/);
  assert.match(s65, /67%/);
  assert.match(suara(), /1,7 GB/);
  assert.match(suara(), /~\/\.cache\/earshot\/hf/);
  assert.doesNotMatch(suara(), /350 MB|2,2 GB/);
  assert.doesNotMatch(readme, /trial was \*\*not run\*\*|trial was not run/);
  assert.match(spec, /v1\.23\.0 — selesai \(v1\.23\.0\)/);
  assert.match(suara(), /bukan ambang/);
});

test('CHANGELOG 1.21.0 tidak mengklaim earshot sebagai rujukan awal A1–A5', () => {
  const cl = section(readDoc('CHANGELOG.md'), '## 1.21.0') ?? '';
  assert.ok(cl.length > 0, 'bagian CHANGELOG 1.21.0 tidak ada');
  // Kredit opsional earshot tetap ada; yang dihapus hanya klaim bahwa profil film
  // launch-nya menjadi rujukan awal rentang A1–A5 (klaim itu bukan riwayat).
  assert.match(cl, /earshot/i, 'kredit earshot di 1.21.0 ikut terhapus');
  assert.doesNotMatch(cl, /rujukan awal/i, '1.21.0 masih menyebut "rujukan awal"');
  assert.doesNotMatch(cl, /earshot[\s\S]{0,200}A1[–-]A5/i,
    '1.21.0 masih menyatakan earshot sebagai dasar rentang A1–A5');
});

test('CHANGELOG 1.23.0 jujur: A6 menghitung jeda bicara, A7 hanya kehadiran, A6/A7/S2 warn', () => {
  const cl = section(readDoc('CHANGELOG.md'), '## 1.23.0') ?? '';
  for (const re of [/T8/, /T9/, /--treatment/, /A6/, /A7/, /8,1/, /S2/, /silence-then-drop/, /suara\.md/, /jeda/i, /musik latar/, /warn/, /selaras suara↔gambar/, /motion-anything/, /motionmaxxing/, /lemo-opuscar/]) {
    assert.match(cl, re, `CHANGELOG 1.23.0 tanpa ${re}`);
  }
});

test('skema cue map: explainer.md dan CHANGELOG menamai kolom yang sama dengan treatment.md', () => {
  const COLS = 'bab | detik | gambar | suara | jenis | penyebab';
  assert.ok(readDoc('references/treatment.md').includes(COLS), 'treatment.md');
  assert.ok(readDoc('references/explainer.md').includes(COLS), 'explainer.md');
  assert.ok((section(readDoc('CHANGELOG.md'), '## 1.23.0') ?? '').replace(/\s+/g, ' ').includes(COLS), 'CHANGELOG 1.23.0');
  assert.doesNotMatch(readDoc('references/explainer.md'), /detik \| jenis \| apa/);
});
