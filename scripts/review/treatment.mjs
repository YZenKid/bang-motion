// Pemeriksa TREATMENT.md (v1.22): parser Markdown toleran, kemiripan teks, gerbang T0–T10.
// Memeriksa bentuk treatment, bukan mutu ide. Ambang hanya dari cfg.treatment.
import { gate } from './gate.mjs';
import { loadDefaults } from './ffmpeg.mjs';

/** Delapan bagian kanonik: kunci → judul ternormalisasi dan label untuk pesan. */
export const SECTIONS = {
  kandidat: { canon: 'tiga kandidat', label: 'Tiga kandidat' },
  logline: { canon: 'logline dan busur', label: 'Logline dan busur' },
  benchmark: { canon: 'benchmark', label: 'Benchmark' },
  shot: { canon: 'daftar shot', label: 'Daftar shot' },
  cue: { canon: 'cue map', label: 'Cue map' },
  sebelumnya: { canon: 'bukan yang sebelumnya', label: 'Bukan yang sebelumnya' },
  sidik: { canon: 'sidik jari', label: 'Sidik jari' },
  rundown: { canon: 'rundown', label: 'Rundown' },
};
const KEYS = Object.keys(SECTIONS);

const ASPECTS = ['struktur', 'pembuka', 'shot khas', 'jalur kamera', 'bentuk suara', 'penutup'];

// Daftar tetap kata fungsi ID+EN (≥ 3 huruf) yang tidak membawa ide.
const STOPWORDS = new Set([
  'yang', 'dan', 'dari', 'ini', 'itu', 'dengan', 'untuk', 'pada', 'adalah', 'dalam', 'tidak', 'akan',
  'juga', 'atau', 'kita', 'kami', 'ada', 'oleh', 'saat', 'lalu', 'karena', 'sebagai', 'bisa', 'sudah',
  'satu', 'hanya', 'seperti', 'makin', 'lebih', 'tetapi', 'tapi', 'agar', 'supaya', 'para', 'tiap',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'are', 'was', 'but', 'not',
]);

// Jenis gerak kamera kanonik dan sinonimnya. Urutan penting: yang lebih spesifik dulu
// ("whip pan" bukan "pan"), dan teks yang cocok dihapus sebelum pola berikutnya.
const CAMERA_KINDS = [
  ['whip', 'whip(?:[\\s-]?pan)?'],
  ['rack fokus', 'rack[\\s-]?(?:fokus|focus)'],
  ['push-in', 'push[\\s-]?in|dolly[\\s-]?in|mendekat'],
  ['pull-out', 'pull[\\s-]?out|mundur'],
  ['crane', 'crane|naik[\\s-]turun'],
  ['ikut', 'ikut|follow'],
  ['orbit', '(?:meng)?orbit'],
  ['zoom', 'zoom'],
  ['tilt', 'tilt'],
  ['sapuan', 'sapuan|pan|geser'],
  ['napas', 'napas|nafas'],
  ['diam', 'diam'],
  ['potong', 'potong|cut'],
].map(([kind, src]) => [kind, new RegExp(`(?<![\\p{L}\\p{N}])(?:${src})(?![\\p{L}\\p{N}])`, 'gu')]);

const fixed2 = (n) => n.toFixed(2).replace('.', ',');
const sec1 = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');

/** Huruf kecil, buang nomor depan `1.`/`1)`, tanda baca jadi spasi, spasi ganda dirapatkan. */
function norm(s) {
  return String(s ?? '').toLowerCase().replace(/^\s*\d+\s*[.)]\s*/, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const matches = (n, canon) => n === canon || n.startsWith(`${canon} `);

/** Sel/baris dianggap kosong bila hanya placeholder. */
function isPlaceholder(s) {
  const t = String(s ?? '').replace(/\*\*|__/g, '').trim();
  return t === '' || /^(?:…|\.\.\.|-|—|–|tbd|isi)$/i.test(t) || /^<[^>]*>$/.test(t);
}
const filled = (s) => s != null && !isPlaceholder(s);
const PLACEHOLDER_WORDS = new Set(['tbd', 'isi']);
/** Jumlah kata setelah placeholder (`…`, `-`, `TBD`, `isi`, `<…>`) dibuang. */
const wordCount = (s) => (filled(s)
  ? (String(s).replace(/<[^>]*>/g, ' ').match(/[\p{L}\p{N}]+/gu) || [])
    .filter((w) => !PLACEHOLDER_WORDS.has(w.toLowerCase())).length
  : 0);
/**
 * Sel tanpa pengetahuan nyata dihitung kosong di T6. Deteksinya umum, bukan daftar kalimat:
 * (1) frasa langsung di awal sel ("tidak tersedia …", "tidak tahu", "belum …", "unknown", "n/a");
 * (2) kalimat pendek (≤ 6 kata) yang memuat kata pengetahuan (tahu/tau/informasi/data/idea/…)
 *     bersama kata sangkalan (tidak/gak/belum/no/…), apa pun urutannya — mis. "aku gak tau",
 *     "informasinya tidak ada", "no idea" — atau kata gabungan seperti "gatau".
 * "tidak ada musik" sengaja tidak masuk: "musik" bukan kata pengetahuan, jadi itu deskripsi nyata.
 * Batas: kalimat panjang yang menyebut ketidaktahuan di tengahnya tetap dianggap terisi dan
 * dinilai mata; rinciannya di references/treatment.md §(2).
 */
const UNKNOWN_PHRASES = ['tidak tersedia', 'tidak tahu', 'tidak diketahui', 'belum ada', 'belum tahu', 'unknown', 'n a', 'na'];
const KNOWLEDGE_WORDS = new Set(['tahu', 'tau', 'ketahui', 'diketahui', 'informasi', 'info', 'data', 'keterangan', 'detail', 'idea', 'known', 'clue']);
const DENIAL_WORDS = new Set(['tidak', 'tak', 'gak', 'ga', 'nggak', 'belum', 'tanpa', 'no', 'not']);
const CONCAT_UNKNOWN = /^(?:tidak|belum|gak|nggak|ga|no|not)(?:tahu|tau|diketahui|ketahui|informasi|info|data|idea|known)/;
const stem = (w) => (w.endsWith('nya') && w.length - 3 >= 3 ? w.slice(0, -3) : w);
function isUnknown(s) {
  if (!filled(s)) return true;
  const n = norm(String(s).replace(/<[^>]*>/g, ' '));
  if (n === '') return true;
  const words = n.split(' ');
  if (words.every((w) => PLACEHOLDER_WORDS.has(w))) return true;
  if (UNKNOWN_PHRASES.some((p) => matches(n, p))) return true;
  if (words.length <= 6) {
    const st = words.map(stem);
    if (st.some((w) => CONCAT_UNKNOWN.test(w))) return true;
    if (st.some((w) => KNOWLEDGE_WORDS.has(w)) && st.some((w) => DENIAL_WORDS.has(w))) return true;
  }
  return false;
}
const BAB_HINT = 'pakai titik desimal di Bab: (4.5, bukan 4,5)';

/** Daftar pendek untuk pesan: tiga butir pertama + "dan N lainnya". */
function list(items, max = 3) {
  const head = items.slice(0, max).join(', ');
  return items.length > max ? `${head}, dan ${items.length - max} lainnya` : head;
}

/** Nilai baris `Kunci: nilai` (boleh berawalan butir, boleh tebal) pertama; null bila tidak ada. */
function fieldValue(body, key) {
  const re = new RegExp(`^\\s*(?:[-*+]\\s+)?${key.replace(/ /g, '\\s+')}\\s*:\\s*(.*)$`, 'iu');
  for (const line of String(body ?? '').split('\n')) {
    const m = re.exec(line.replace(/\*\*|__/g, ''));
    if (m) return m[1].trim();
  }
  return null;
}

/** Potong body pada subjudul `###`; preamble (sebelum subjudul pertama) dibuang. */
function subsections(body) {
  const out = [];
  let cur = null;
  for (const line of String(body ?? '').split('\n')) {
    const m = /^ {0,3}###(?!#)\s*(.*)$/.exec(line);
    if (m) {
      cur = { heading: m[1].replace(/#+\s*$/, '').trim(), lines: [] };
      out.push(cur);
    } else if (cur) cur.lines.push(line);
  }
  return out.map((s) => ({ heading: s.heading, body: s.lines.join('\n') }));
}

function tokens(s, ignore) {
  const out = [];
  for (const m of String(s ?? '').toLowerCase().matchAll(/[\p{L}\p{N}]+/gu)) {
    let w = m[0];
    if (w.endsWith('nya') && w.length - 3 >= 3) w = w.slice(0, -3);
    if (w.length < 3 || STOPWORDS.has(w) || ignore?.has(w)) continue;
    out.push(w);
  }
  return out;
}

/**
 * Koefisien overlap atas himpunan token: |A ∩ B| / min(|A|, |B|); 0 bila salah satu kosong.
 * Salinan yang diberi padding tetap terdeteksi (Jaccard akan turun, overlap tidak).
 */
export function textSimilarity(a, b, o = {}) {
  const A = new Set(tokens(a, o.ignore));
  const B = new Set(tokens(b, o.ignore));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / Math.min(A.size, B.size);
}

const SEP = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

function cells(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  return s.split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, '|').trim());
}

/** Tabel pipa Markdown pertama dalam body; baris pemisah dilewati; `\|` dihormati. */
export function parseTable(body) {
  const lines = String(body ?? '').split('\n');
  for (let i = 0; i + 1 < lines.length; i++) {
    if (!lines[i].includes('|') || SEP.test(lines[i]) || !SEP.test(lines[i + 1])) continue;
    const header = cells(lines[i]);
    const rows = [];
    for (let j = i + 2; j < lines.length && lines[j].includes('|'); j++) {
      if (!SEP.test(lines[j])) rows.push(cells(lines[j]));
    }
    return { header, rows };
  }
  return { header: [], rows: [] };
}

function parseChapters(body) {
  const v = fieldValue(body, 'bab');
  if (v == null) return null;
  const parts = v.split(',').map((p) => p.trim());
  if (!parts.every((p) => /^\d+(?:\.\d+)?$/.test(p))) return null;
  const nums = parts.map(Number);
  if (nums[0] !== 0 || nums.some((n, i) => i > 0 && n <= nums[i - 1])) return null;
  return nums;
}

/** Detik belokan dari baris `Belok: … @ 7.5`; null bila tidak ada `@ angka`. */
function parseTurn(body) {
  const m = new RegExp(`@\\s*(${NUM})`).exec(fieldValue(body, 'belok') ?? '');
  return m ? Number(m[1].replace(',', '.')) : null;
}

/** `Suara: ada|bisu` di bagian cue map; null bila tidak ada. */
function parseSoundFlag(body) {
  const v = norm(fieldValue(body, 'suara') ?? '');
  return v === 'ada' || v === 'bisu' ? v : null;
}

/**
 * Baca TREATMENT.md: BOM dibuang, CRLF→LF, spasi ekor tiap baris dibuang. Judul `##` dicocokkan
 * ke bagian kanonik; judul kanonik kedua masuk `duplicates` (isinya diabaikan).
 */
export function parseTreatment(text) {
  const src = typeof text === 'string' ? text : '';
  const lines = src.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/\s+$/, ''));
  const sections = {};
  const duplicates = [];
  let title = '';
  let cur = null;
  let fence = false;
  for (const line of lines) {
    if (/^ {0,3}(?:```|~~~)/.test(line)) fence = !fence;
    const h2 = fence ? null : /^ {0,3}##(?!#)\s*(.*)$/.exec(line);
    if (h2) {
      const n = norm(h2[1].replace(/#+\s*$/, ''));
      const key = KEYS.find((k) => matches(n, SECTIONS[k].canon));
      if (key && sections[key]) {
        if (!duplicates.includes(key)) duplicates.push(key);
        cur = null;
      } else if (key) {
        cur = { heading: h2[1].trim(), lines: [] };
        sections[key] = cur;
      } else cur = null;
      continue;
    }
    const h1 = fence || title ? null : /^ {0,3}#(?!#)\s+(.*)$/.exec(line);
    if (h1) { title = h1[1].trim(); continue; }
    if (cur) cur.lines.push(line);
  }
  const out = {};
  for (const k of KEYS) if (sections[k]) out[k] = { heading: sections[k].heading, body: sections[k].lines.join('\n') };
  return {
    title,
    text: lines.join('\n'),
    sections: out,
    duplicates,
    chapters: out.rundown ? parseChapters(out.rundown.body) : null,
    turn: out.logline ? parseTurn(out.logline.body) : null,
    sound: out.cue ? parseSoundFlag(out.cue.body) : null,
  };
}

const body = (t, key) => t.sections?.[key]?.body ?? '';

/** Indeks kolom yang judulnya (ternormalisasi) sama atau diawali `name`; -1 bila tidak ada. */
const colIndex = (header, name) => header.findIndex((h) => matches(norm(h), name));

function tableCols(table, names) {
  const idx = Object.fromEntries(names.map((n) => [n, colIndex(table.header, n)]));
  const missing = names.filter((n) => idx[n] < 0);
  const rows = table.rows.filter((r) => r.some(filled));
  return { idx, missing, rows, cell: (r, n) => (idx[n] < 0 ? '' : r[idx[n]] ?? '') };
}

function gateT0(t, cfg) {
  const missing = KEYS.filter((k) => !t.sections?.[k]);
  const dups = t.duplicates ?? [];
  const problems = [];
  if (missing.length) {
    problems.push(`bagian hilang: ${missing.map((k) => SECTIONS[k].label).join(', ')}; tambahkan judul ## untuk tiap bagian`);
  }
  if (dups.length) {
    problems.push(`bagian ganda: ${dups.map((k) => SECTIONS[k].label).join(', ')}; gabungkan jadi satu bagian`);
  }
  if (!t.chapters) problems.push(`tulis \`Bab: 0, …\` di rundown (detik mulai tiap bab, urut naik, mulai 0); ${BAB_HINT}`);
  const value = `${KEYS.length - missing.length}/${KEYS.length} bagian, ${t.chapters ? `${t.chapters.length} bab` : 'Bab belum ada'}`
    + (dups.length ? `, ${dups.length} ganda` : '');
  return gate('T0', 'Struktur', problems.length > 0, cfg, value, problems.join('; '));
}

function gateT1(t, cfg, ignore) {
  const { maxCandidateSimilarity: maxSim, minCandidateWords, minReasonWords } = cfg.treatment;
  const sec = body(t, 'kandidat');
  const isChoice = (l) => fieldValue(l, 'dipilih') != null;
  const cands = subsections(sec).filter((s) => matches(norm(s.heading), 'kandidat')).map((s) => {
    const rest = norm(s.heading).replace(/^kandidat\s*/, '');
    const text = s.body.split('\n').filter((l) => !isChoice(l)).join('\n');
    return {
      label: s.heading.split(/\s+[—–-]\s+|\s*[—–]\s*/)[0].trim() || 'Kandidat',
      id: rest.split(' ')[0] ?? '',
      rest,
      title: norm(s.heading.split(/\s*[—–]\s*|\s+-\s+/).slice(1).join(' ')),
      text,
      words: new Set(tokens(text, ignore)).size,
    };
  });
  const problems = [];
  if (cands.length < 3) problems.push(`baru ${cands.length} kandidat: tulis tiga subjudul "### Kandidat …" dengan ide berbeda`);
  const short = cands.filter((c) => c.words < minCandidateWords);
  if (short.length) {
    problems.push(`${list(short.map((c) => `${c.label} (${c.words} kata isi)`))} terlalu pendek (< ${minCandidateWords}): jelaskan idenya lebih lengkap`);
  }
  let worst = 0;
  const similar = [];
  for (let i = 0; i < cands.length; i++) {
    for (let j = i + 1; j < cands.length; j++) {
      const s = textSimilarity(cands[i].text, cands[j].text, { ignore });
      worst = Math.max(worst, s);
      if (s >= maxSim) similar.push(`${cands[i].label} dan ${cands[j].label} ${fixed2(s)}`);
    }
  }
  if (similar.length) {
    problems.push(`kandidat mirip (≥ ${fixed2(maxSim)}): ${list(similar)}; ganti idenya, bukan hanya kata bendanya`);
  }
  const choice = fieldValue(sec, 'dipilih');
  const fmtHint = `tulis baris "Dipilih: <nama kandidat> — <alasan ≥ ${minReasonWords} kata>"`;
  if (choice == null) problems.push(`tidak ada pilihan: ${fmtHint}`);
  else {
    const [name, ...reasonParts] = choice.split(/\s*[—–]\s*|\s+-\s+/);
    const n = norm(name).replace(/^kandidat\s*/, '');
    const known = n && cands.some((c) => (c.id && (n === c.id || n.startsWith(`${c.id} `))) || n === c.rest || (c.title && n === c.title));
    const reason = reasonParts.join(' ');
    if (!known) problems.push(`"Dipilih" tidak menyebut kandidat yang ada: ${fmtHint}`);
    else if (wordCount(reason) < minReasonWords) problems.push(`alasan pilihan kurang dari ${minReasonWords} kata: ${fmtHint}`);
  }
  const value = `${cands.length} kandidat, kemiripan maks ${fixed2(worst)}`;
  return gate('T1', 'Tiga kandidat', problems.length > 0, cfg, value, problems.join('; '));
}

function gateT2(t, cfg) {
  const sec = body(t, 'logline');
  const keys = ['Logline', 'Pembuka', 'Belok', 'Akhir'];
  const empty = keys.filter((k) => wordCount(fieldValue(sec, k.toLowerCase())) < 1);
  const value = `${keys.length - empty.length}/${keys.length} baris terisi`;
  const advice = `isi baris ${empty.map((k) => `"${k}:"`).join(', ')} di bagian Logline dan busur (pembuka → belok → akhir)`;
  return gate('T2', 'Logline dan busur', empty.length > 0, cfg, value, advice);
}

function bulletCount(text) {
  let n = 0;
  for (const line of String(text ?? '').split('\n')) {
    const m = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (m && filled(m[1])) n++;
  }
  return n;
}

function gateT3(t, cfg) {
  const subs = subsections(body(t, 'benchmark'));
  const count = (canon) => subs.filter((s) => matches(norm(s.heading), canon)).reduce((a, s) => a + bulletCount(s.body), 0);
  const learned = count('dipelajari');
  const skipped = count('tidak diambil');
  const problems = [];
  if (!learned) problems.push('"### Dipelajari" tanpa butir terisi: tulis apa yang dipelajari dari benchmark');
  if (!skipped) problems.push('"### TIDAK diambil" tanpa butir terisi: tulis apa yang sengaja tidak ditiru');
  return gate('T3', 'Benchmark', problems.length > 0, cfg, `dipelajari ${learned} · tidak diambil ${skipped}`, problems.join('; '));
}

function parseDuration(s) {
  const m = /^(\d+(?:[.,]\d+)?)\s*(?:s|dtk|detik)?$/i.exec(String(s ?? '').trim());
  return m ? Number(m[1].replace(',', '.')) : NaN;
}

function gateT4(t, cfg) {
  const { minReasonWords } = cfg.treatment;
  const tab = tableCols(parseTable(body(t, 'shot')), ['bab', 'ukuran', 'kamera', 'durasi', 'mengapa']);
  const nCh = t.chapters?.length ?? 0;
  const problems = [];
  if (tab.missing.length) problems.push(`tabel shot tanpa kolom ${tab.missing.join(', ')}: pakai kolom bab | ukuran | kamera | durasi | mengapa`);
  const hint = nCh ? ` (${BAB_HINT})` : '';
  if (tab.rows.length < Math.max(nCh, 1)) problems.push(`baru ${tab.rows.length} shot untuk ${nCh} bab: minimal satu shot per bab${hint}`);
  if (!tab.missing.length) {
    const babs = new Set(tab.rows.map((r) => (/^\d+$/.test(tab.cell(r, 'bab')) ? Number(tab.cell(r, 'bab')) : NaN)));
    const uncovered = [];
    for (let i = 1; i <= nCh; i++) if (!babs.has(i)) uncovered.push(`bab ${i}`);
    if (uncovered.length) problems.push(`${list(uncovered)} tanpa shot: tambahkan barisnya${hint}`);
    const badDur = [];
    const badWhy = [];
    tab.rows.forEach((r, i) => {
      const d = parseDuration(tab.cell(r, 'durasi'));
      if (!(d > 0)) badDur.push(`baris ${i + 1}`);
      if (wordCount(tab.cell(r, 'mengapa')) < minReasonWords) badWhy.push(`baris ${i + 1}`);
    });
    if (badDur.length) problems.push(`durasi bukan angka > 0 di ${list(badDur)}: tulis detik, mis. 2,5`);
    if (badWhy.length) problems.push(`kolom mengapa kurang dari ${minReasonWords} kata di ${list(badWhy)}: tulis alasan shot itu ada`);
  }
  return gate('T4', 'Daftar shot', problems.length > 0, cfg, `${tab.rows.length} shot untuk ${nCh} bab`, problems.join('; '));
}

function cameraKinds(cellsText) {
  const found = new Set();
  for (const raw of cellsText) {
    let s = String(raw).toLowerCase();
    for (const [kind, re] of CAMERA_KINDS) {
      re.lastIndex = 0;
      if (re.test(s)) found.add(kind);
      re.lastIndex = 0;
      s = s.replace(re, ' ');
    }
  }
  return CAMERA_KINDS.map(([k]) => k).filter((k) => found.has(k));
}

function gateT5(t, cfg) {
  const { minCameraKinds, minReasonWords } = cfg.treatment;
  const tab = tableCols(parseTable(body(t, 'shot')), ['kamera']);
  const kinds = cameraKinds(tab.missing.length ? [] : tab.rows.map((r) => tab.cell(r, 'kamera')));
  const reasoned = wordCount(fieldValue(t.text, 'alasan kamera')) >= minReasonWords;
  const failing = kinds.length < minCameraKinds && !reasoned;
  const value = `${kinds.length} jenis kamera${kinds.length ? ` (${kinds.join(', ')})` : ''}${reasoned ? ', ada Alasan kamera' : ''}`;
  const advice = `baru ${kinds.length} jenis gerak kamera (< ${minCameraKinds}): ragamkan kolom kamera (diam, napas, sapuan, tilt, push-in, pull-out, zoom, orbit, whip, rack fokus, ikut, crane, potong) atau tulis "Alasan kamera: …" (≥ ${minReasonWords} kata)`;
  return gate('T5', 'Ragam kamera', failing, cfg, value, advice);
}

function gateT6(t, cfg, ignore) {
  const { maxCandidateSimilarity: maxSim, minDifferentAspects } = cfg.treatment;
  const sec = body(t, 'sebelumnya');
  const tab = tableCols(parseTable(sec), ['aspek', 'sebelumnya', 'sekarang', 'beda']);
  const problems = [];
  if (wordCount(fieldValue(sec, 'pembanding')) < 1) problems.push('isi baris "Pembanding:" dengan episode/video yang dibandingkan');
  if (tab.missing.length) problems.push(`tabel tanpa kolom ${tab.missing.join(', ')}: pakai aspek | sebelumnya | sekarang | beda`);
  const aspects = tab.rows.map((r) => norm(tab.cell(r, 'aspek')));
  const absent = ASPECTS.filter((a) => !aspects.includes(a));
  const extra = aspects.filter((a) => !ASPECTS.includes(a));
  if (tab.rows.length !== ASPECTS.length || absent.length || extra.length) {
    problems.push(`tabel harus tepat enam aspek (${ASPECTS.join(', ')})${absent.length ? `; hilang: ${absent.join(', ')}` : ''}${extra.length ? `; lebih/asing: ${list(extra)}` : ''}`);
  }
  let differ = 0;
  const cosmetic = [];
  const empty = [];
  const unknown = [];
  const tooShort = [];
  for (const r of tab.rows) {
    if (!/^ya\b/.test(norm(tab.cell(r, 'beda')))) continue;
    const before = tab.cell(r, 'sebelumnya');
    const now = tab.cell(r, 'sekarang');
    const name = tab.cell(r, 'aspek') || '?';
    if (!filled(before) || !filled(now)) empty.push(name);
    else if (isUnknown(before) || isUnknown(now)) unknown.push(name);
    else if (norm(before) === norm(now)) cosmetic.push(name);
    else if (!tokens(before, ignore).length || !tokens(now, ignore).length) tooShort.push(name);
    else if (textSimilarity(before, now, { ignore }) >= maxSim) cosmetic.push(name);
    else differ++;
  }
  if (cosmetic.length) {
    problems.push(`beda kosmetik dihitung tidak (teks sebelumnya dan sekarang mirip ≥ ${fixed2(maxSim)}): ${list(cosmetic)}`);
  }
  if (empty.length) problems.push(`baris "ya" dengan teks kosong dihitung tidak: ${list(empty)}`);
  if (unknown.length) {
    problems.push(`baris "ya" dengan sel tanpa pengetahuan nyata ("tidak tahu", "tidak tersedia", "n/a", "?") dihitung kosong: ${list(unknown)}`);
  }
  if (tooShort.length) {
    problems.push(`baris "ya" dengan teks terlalu pendek untuk dibandingkan dihitung tidak: ${list(tooShort)}; tulis bedanya dengan kata yang jelas`);
  }
  if (differ < minDifferentAspects) {
    problems.push(`baru ${differ} aspek benar-benar beda (< ${minDifferentAspects}): ubah ${minDifferentAspects - differ} aspek lagi dari episode sebelumnya; bila belum ada episode sebelumnya atau isinya tidak diketahui, pakai contoh skill (references/treatment.md, Contoh terisi) sebagai pembanding`);
  }
  return gate('T6', 'Bukan yang sebelumnya', problems.length > 0, cfg, `${differ}/${ASPECTS.length} aspek beda`, problems.join('; '));
}

function gateT7(t, cfg) {
  let best = 0;
  for (const line of body(t, 'sidik').split('\n')) {
    if (!line.includes('·')) continue;
    // Label "struktur:" dibuang dulu agar "struktur: <…>" terhitung kosong.
    const fields = line.replace(/^\s*[-*+]\s+/, '').split('·').map((f) => f.replace(/^\s*[^:·]{1,30}:\s*/, ''));
    best = Math.max(best, fields.filter(filled).length);
  }
  const advice = 'tulis satu baris sidik jari dengan ≥ 5 bidang dipisah "·" (struktur · pembuka · shot khas · kamera · suara · penutup)';
  return gate('T7', 'Sidik jari', best < 5, cfg, `${best} bidang`, advice);
}

const KIND_ALIASES = {
  ambience: 'ambience', foley: 'foley', sfx: 'foley', musik: 'musik', music: 'musik',
  hening: 'hening', silence: 'hening', senyap: 'hening', vo: 'vo', 'voice over': 'vo', narasi: 'vo',
};
const NUM = '\\d+(?:[.,]\\d+)?';
const toNum = (s) => Number(String(s).replace(',', '.'));

/**
 * Cue map penuh: kolom wajib bab|detik|gambar|suara|jenis, opsional penyebab. `problems` memuat
 * temuan struktur (nomor baris = urutan baris isi di tabel); baris yang tak terbaca tidak masuk `cues`.
 * `duration` (opsional) menjadi akhir bab terakhir; tanpa itu bab terakhir tak berbatas.
 */
export function parseCueMap(t, duration, cfg = loadDefaults()) {
  const table = parseTable(body(t, 'cue'));
  const tab = tableCols(table, ['bab', 'detik', 'gambar', 'suara', 'jenis']);
  const problems = [];
  const cues = [];
  const rejected = new Set();
  if (tab.missing.length) {
    problems.push(`tabel cue tanpa kolom ${tab.missing.join(', ')}: pakai bab | detik | gambar | suara | jenis (+ penyebab)`);
    return { cues, problems, rejected };
  }
  const causeIdx = colIndex(table.header, 'penyebab');
  const chs = t.chapters ?? [];
  const chEnd = (i) => (i + 1 < chs.length ? chs[i + 1] : (Number.isFinite(duration) ? duration : Infinity));
  const rows = tab.rows.filter((r) => ['gambar', 'suara', 'jenis'].every((c) => filled(tab.cell(r, c))));
  const EPS = cfg.treatment.cueBabToleranceSec;
  let prev = -Infinity;
  const parsed = [];
  rows.forEach((r, i) => {
    const row = i + 1;
    const bab = /^\d+$/.test(tab.cell(r, 'bab')) ? Number(tab.cell(r, 'bab')) : NaN;
    const m = new RegExp(`^(${NUM})(?:\\s*[-–]\\s*(${NUM}))?$`).exec(tab.cell(r, 'detik').trim());
    const kind = KIND_ALIASES[norm(tab.cell(r, 'jenis'))];
    if (!m) { problems.push(`baris ${row}: detik "${tab.cell(r, 'detik')}" bukan angka (tulis 5 atau 5-7.5)`); return; }
    if (!kind) { problems.push(`baris ${row}: jenis "${tab.cell(r, 'jenis')}" tak dikenal (ambience, foley, musik, hening, vo)`); return; }
    const start = toNum(m[1]);
    const end = m[2] != null ? toNum(m[2]) : null;
    if (end != null && end < start) { problems.push(`baris ${row}: detik ${m[1]}-${m[2]} berakhir sebelum mulai`); return; }
    if (start < prev) problems.push(`baris ${row}: detik ${start} tidak urut naik (baris sebelumnya ${prev})`);
    prev = Math.max(prev, start);
    const ci = Number.isInteger(bab) && bab >= 1 && bab <= chs.length ? bab - 1 : -1;
    if (chs.length && ci < 0) { problems.push(`baris ${row}: bab ${tab.cell(r, 'bab') || '?'} tidak ada di Bab: (1–${chs.length})`); return; }
    if (ci >= 0) {
      const hi = chEnd(ci);
      // Awal harus di dalam bab (tepat di awal bab berikutnya milik bab itu); titik akhir bab terakhir boleh.
      const lastClosed = ci === chs.length - 1 && Number.isFinite(hi);
      if (start < chs[ci] - EPS || (lastClosed ? start > hi : start >= hi) || (end != null && end > hi + EPS)) {
        rejected.add(bab);
        problems.push(`baris ${row}: detik ${tab.cell(r, 'detik')} di luar bab ${bab} (${chs[ci]}–${Number.isFinite(hi) ? hi : '…'})`);
        return;
      }
    }
    const cause = causeIdx >= 0 && filled(r[causeIdx]) ? r[causeIdx].trim() : null;
    parsed.push({ row, chapter: Number.isInteger(bab) ? bab : 0, start, end, image: tab.cell(r, 'gambar'), sound: tab.cell(r, 'suara'), kind, cause });
  });
  parsed.forEach((c, i) => {
    let end = c.end;
    if (end == null) {
      const nxt = parsed[i + 1];
      const ci = c.chapter - 1;
      const cEnd = ci >= 0 && ci < chs.length ? chEnd(ci) : Infinity;
      end = nxt && nxt.start > c.start ? Math.min(nxt.start, cEnd) : (Number.isFinite(cEnd) ? cEnd : c.start);
    }
    cues.push({ ...c, end, explicitEnd: c.end != null });
  });
  return { cues, problems, rowCount: rows.length, rejected };
}

function gateT8(t, cfg) {
  const { cues, problems, rowCount = 0, rejected } = parseCueMap(t, undefined, cfg);
  const out = [...problems];
  if (!rowCount && !problems.some((p) => p.startsWith('tabel cue tanpa kolom'))) {
    out.push('cue map belum punya baris terisi (gambar, suara, jenis): tulis minimal satu cue per bagian (ambience/foley/musik/hening)');
  }
  if (rowCount && t.chapters) {
    const have = new Set(cues.map((c) => c.chapter));
    // Bab yang barisnya ditolak sudah disebut di pesan barisnya; jangan diulang.
    const uncovered = t.chapters.map((_, i) => i + 1).filter((b) => !have.has(b) && !rejected.has(b));
    if (uncovered.length) out.push(`bab ${uncovered.join(', ')} tanpa cue: tiap bab butuh ≥ 1 baris cue`);
  }
  return gate('T8', 'Cue map', out.length > 0, cfg, `${rowCount} baris cue`, out.join('; '));
}

function gateT9(t, cfg) {
  const base = { id: 'T9', title: 'Resep suara' };
  if (t.sound === 'bisu') return { ...base, status: 'NA', value: 'Suara: bisu', advice: '' };
  const { cueTurnWindowSec: win, cueSfxMin, cueSfxMax, minReasonWords, cueMinHeningSec: minHen } = cfg.treatment;
  const { cues } = parseCueMap(t, undefined, cfg);
  const problems = [];
  const hasTurn = Number.isFinite(t.turn);
  let dips = 0;
  if (!hasTurn) problems.push('tulis `Belok: … @ detik` di Logline dan busur agar hening sebelum belokan bisa dicek');
  else {
    // Hening harus berupa rentang a-b yang ditulis eksplisit dan cukup panjang; akhir yang disimpulkan tidak dihitung.
    dips = cues.filter((c) => c.kind === 'hening' && c.explicitEnd && c.end - c.start >= minHen - 1e-9
      && c.end >= t.turn - win - 1e-9 && c.end <= t.turn + 1e-9).length;
    const reasoned = wordCount(fieldValue(t.text, 'alasan tanpa hening')) >= minReasonWords;
    if (!dips && !reasoned) {
      problems.push(`tidak ada baris hening yang berakhir dalam ${win} detik sebelum belokan (${t.turn} dtk): tambahkan baris hening, atau tulis "Alasan tanpa hening: …" (≥ ${minReasonWords} kata); tulis hening sebagai rentang a-b (mis. 5.9-7) sepanjang ≥ ${minHen} detik`);
    }
  }
  const foley = cues.filter((c) => c.kind === 'foley');
  if (/^musik memimpin/.test(norm(fieldValue(t.text, 'bentuk suara') ?? '')) && (foley.length < cueSfxMin || foley.length > cueSfxMax)) {
    problems.push(`bentuk suara musik memimpin dengan ${foley.length} baris foley: pakai ${cueSfxMin}–${cueSfxMax}`);
  }
  const noCause = foley.filter((c) => !c.cause).map((c) => `baris ${c.row}`);
  if (noCause.length) problems.push(`tiap suara butuh penyebab di layar: isi kolom penyebab untuk foley ${list(noCause)}`);
  const value = `${foley.length} foley, ${hasTurn ? `hening menjelang belokan ${dips}` : 'belokan tanpa detik'}`;
  return gate('T9', base.title, problems.length > 0, cfg, value, problems.join('; '));
}

/**
 * Tahan akhir dari baris rundown terakhir yang menyebut `HOLD` atau `diam <a>–<b>`.
 * `end` (ujung rentang terakhir) dipakai sebagai durasi video untuk pangsa bab terakhir;
 * bila hanya `HOLD` tanpa rentang, durasi tidak bisa dihitung → null (tidak terukur).
 */
function parseEndHold(t) {
  const lines = body(t, 'rundown').split('\n');
  const lastOf = (pred) => {
    for (let i = lines.length - 1; i >= 0; i--) if (pred(lines[i])) return lines[i];
    return null;
  };
  const rangeSrc = `(${NUM})\\s*[–—-]\\s*(${NUM})`;
  const line = lastOf((l) => /HOLD/i.test(l))
    ?? lastOf((l) => /diam/i.test(l) && new RegExp(rangeSrc).test(l));
  if (!line) return null;
  const hm = /HOLD\s*(\d+(?:[.,]\d+)?)/i.exec(line);
  const ranges = [...line.matchAll(new RegExp(rangeSrc, 'g'))];
  const last = ranges[ranges.length - 1];
  const toSec = (s) => Number(String(s).replace(',', '.'));
  const end = last ? toSec(last[2]) : NaN;
  const hold = hm ? toSec(hm[1]) : (last ? toSec(last[2]) - toSec(last[1]) : NaN);
  return Number.isFinite(end) && end > 0 && Number.isFinite(hold) && hold > 0 ? { hold, end } : null;
}

/** Gerbang pacing sebelum build (T10, peringatan): pangsa bab terakhir dan tahan akhir dari rundown. */
function gateT10(t, cfg) {
  const base = { id: 'T10', title: 'Pacing' };
  const held = parseEndHold(t);
  const chapters = t.chapters ?? [];
  if (!held || chapters.length < 2) {
    return { ...base, status: 'PASS', value: 'tidak terukur (tanpa Bab/baris diam atau HOLD yang terbaca)', advice: '' };
  }
  const { hold, end } = held;
  const share = end > chapters[chapters.length - 1] ? (end - chapters[chapters.length - 1]) / end : NaN;
  const { lastChapterShareMax: maxShare, holdMin: minHold, holdMax: maxHold } = cfg.g3 ?? {};
  const problems = [];
  if (Number.isFinite(maxShare) && Number.isFinite(share) && share > maxShare + 1e-9) {
    problems.push(`bab terakhir ${fixed2(share)} > ${fixed2(maxShare)} dari durasi ${fixed2(end)} dtk: pendekkan bab terakhir atau tambah bab sebelum akhir`);
  }
  if (Number.isFinite(minHold) && Number.isFinite(maxHold) && (hold < minHold - 1e-9 || hold > maxHold + 1e-9)) {
    problems.push(`tahan akhir ${sec1(hold)} dtk di luar ${fixed2(minHold)}–${fixed2(maxHold)} dtk: tahan frame terakhir dalam rentang itu`);
  }
  const value = `bab akhir ${Number.isFinite(share) ? fixed2(share) : '?'} · tahan akhir ${sec1(hold)} dtk`;
  return gate('T10', base.title, problems.length > 0, cfg, value, problems.join('; '));
}

/** Gerbang T0–T10 berurutan; tidak pernah melempar untuk treatment aneh/kosong. */
export function treatmentGates(t, cfg) {
  const tr = t && typeof t === 'object' ? t : parseTreatment('');
  const safe = { ...tr, sections: tr.sections ?? {}, duplicates: tr.duplicates ?? [], text: tr.text ?? '' };
  const ignore = new Set(tokens(safe.title));
  return [
    gateT0(safe, cfg),
    gateT1(safe, cfg, ignore),
    gateT2(safe, cfg),
    gateT3(safe, cfg),
    gateT4(safe, cfg),
    gateT5(safe, cfg),
    gateT6(safe, cfg, ignore),
    gateT7(safe, cfg),
    gateT8(safe, cfg),
    gateT9(safe, cfg),
    gateT10(safe, cfg),
  ];
}
