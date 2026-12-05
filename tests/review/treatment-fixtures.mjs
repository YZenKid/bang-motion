// Fixture teks TREATMENT.md sintetis (belum ada treatment nyata; Task 17 menulis yang pertama).
// Produk fiktif: "Teduh", lampu tidur pintar. Tiga bab: 0, 4.5, 9 detik.

export const CANDIDATE_A = [
  'Satu ruangan gelap, kamera diam menatap ranjang kosong. Cahaya jingga muncul pelan dari sudut',
  'meja, merayap ke dinding, lalu menyentuh selimut. Kita tidak pernah melihat orangnya, hanya',
  'bayangan napas yang makin tenang. Pesan: istirahat dimulai dari cahaya yang sabar.',
].join('\n');

export const CANDIDATE_B = [
  'Jam dinding berdetak cepat, layar ponsel menyala biru dan notifikasi menumpuk. Satu sentuhan',
  'memutar warna kota menjadi jingga hangat; suara jalanan meredup bersama kecerahan. Kontras',
  'ritme: hiruk-pikuk siang dipotong cepat, malam ditahan panjang.',
].join('\n');

export const CANDIDATE_C = [
  'Diorama kertas sebuah rumah kecil di bulan. Seorang astronaut mainan mematikan bintang satu per',
  'satu, menyisakan satu bola pijar di jendela. Gaya buku cerita anak, tekstur karton, kamera',
  'mengorbit miniatur seperti dongeng pengantar tidur.',
].join('\n');

const KANDIDAT = `## 1. Tiga kandidat

### Kandidat A — Cahaya yang sabar
${CANDIDATE_A}

### Kandidat B — Kota yang meredup
${CANDIDATE_B}

### Kandidat C — Dongeng diorama
${CANDIDATE_C}

Dipilih: A — paling dekat dengan janji produk dan murah dibangun tanpa aktor.
`;

const logline = (belok) => `## 2. Logline dan busur

Logline: Lampu yang meredup sendiri mengajak kamar ikut beristirahat.
Pembuka: kamar gelap total, satu titik jingga menyala di sudut meja.
Belok: ${belok}
Akhir: kamar hangat diam, logo muncul di dinding seperti pantulan lampu.
`;
const LOGLINE = logline('cahaya merayap ke ranjang dan napas bayangan melambat @ 7');
const LOGLINE_V122 = logline('cahaya merayap ke ranjang dan napas bayangan melambat.');

const BENCHMARK = `## 3. Benchmark

### Dipelajari
- Iklan jam tangan mekanik: satu objek, cahaya samping, potongan lambat.
- Film pendek tanpa dialog: suara ruangan menggantikan narasi.

### TIDAK diambil
- Montase gaya hidup dengan model tersenyum ke kamera.
- Teks fitur bertumpuk seperti slide presentasi.
`;

export const SHOT_ROWS = [
  ['1', 'lebar', 'diam', '2', 'memperkenalkan kegelapan sebelum ada cahaya'],
  ['1', 'dekat', 'push-in pelan', '2,5', 'mata diarahkan ke titik jingga pertama'],
  ['2', 'sedang', 'orbit setengah', '3', 'memperlihatkan cahaya merayap di dinding'],
  ['3', 'detail', 'rack fokus', '2', 'perhatian pindah dari selimut ke lampu'],
  ['3', 'lebar', 'whip ke logo', '2,5', 'percepatan tunggal sebelum penutup tenang'],
];

const table = (header, rows) => [
  `| ${header.join(' | ')} |`,
  `|${header.map(() => '---').join('|')}|`,
  ...rows.map((r) => `| ${r.join(' | ')} |`),
].join('\n');

const shotSection = (rows, extra = '') => `## 4. Daftar shot

${table(['bab', 'ukuran', 'kamera', 'durasi', 'mengapa'], rows)}
${extra}`;

const CUE_HEADER = ['bab', 'detik', 'gambar', 'suara', 'jenis', 'penyebab'];
export const CUE_ROWS = [
  ['1', '0', 'kamar gelap', 'dengung kulkas jauh', 'ambience', '-'],
  ['2', '4.5', 'cahaya merayap', 'klik saklar lembut', 'foley', 'jari menekan saklar'],
  ['2', '5.5-7', 'cahaya berhenti di selimut', 'hening satu setengah detik', 'hening', '-'],
  ['3', '9', 'logo di dinding', 'dua nada piano', 'musik', '-'],
];
export const cueSection = (rows = CUE_ROWS, extra = 'Suara: ada\n', header = CUE_HEADER) => `## 5. Cue map

${extra}
${table(header, rows)}
`;
const CUE = cueSection();
const CUE_V122 = `## 5. Cue map

${table(['bab', 'detik', 'gambar', 'suara', 'jenis'], [
  ['1', '0', 'kamar gelap', 'dengung kulkas jauh', 'ambience'],
  ['2', '4.5', 'cahaya merayap', 'klik saklar lembut', 'foley'],
  ['3', '9', 'logo di dinding', 'dua nada piano', 'musik'],
])}
`;

export const ASPECT_ROWS = [
  ['struktur', 'daftar fitur berurutan', 'satu ruangan berubah dari gelap ke hangat', 'ya'],
  ['pembuka', 'logo besar berputar', 'titik jingga kecil di sudut gelap', 'ya'],
  ['shot khas', 'close-up produk berputar', 'orbit setengah melihat cahaya merayap', 'ya'],
  ['jalur kamera', 'diam lalu potong', 'diam lalu potong', 'tidak'],
  ['bentuk suara', 'musik penuh dari awal', 'ruangan sunyi menuju dua nada piano', 'ya'],
  ['penutup', 'logo di tengah layar', 'logo di tengah layar', 'tidak'],
];

const sebelumnyaSection = (rows) => `## 6. Bukan yang sebelumnya

Pembanding: episode 03 "Teduh untuk anak" dan contoh opener skill.

${table(['aspek', 'sebelumnya', 'sekarang', 'beda'], rows)}
`;

const SIDIK = `## 7. Sidik jari

struktur: satu ruang berubah · pembuka: titik cahaya · shot khas: orbit · kamera: diam-orbit-whip · suara: hening ke piano · penutup: logo pantulan
`;

const RUNDOWN = `## 8. Rundown

Bab: 0, 4.5, 9

${table(['detik', 'adegan', 'kalimat', 'visual'], [
  ['0', 'gelap', '-', 'kamar gelap total'],
  ['4.5', 'cahaya', 'Biarkan malam datang pelan.', 'cahaya merayap'],
  ['9', 'logo', 'Teduh.', 'logo di dinding'],
])}
`;

function build({
  kandidat = KANDIDAT, shots = shotSection(SHOT_ROWS), sebelumnya = sebelumnyaSection(ASPECT_ROWS),
  cue = CUE, logline: ll = LOGLINE,
} = {}) {
  return [
    '# Treatment: Teduh lampu tidur pintar',
    '',
    kandidat,
    ll,
    BENCHMARK,
    shots,
    cue,
    sebelumnya,
    SIDIK,
    RUNDOWN,
  ].join('\n');
}

export const GOOD = build();

export const withCRLF = (s = GOOD) => s.replace(/\n/g, '\r\n');
export const withBOM = (s = GOOD) => `﻿${s}`;

/** Bagian Benchmark ditulis dua kali. */
export const duplicateHeading = () => `${GOOD}\n## Benchmark\n\n### Dipelajari\n- lagi\n`;

/**
 * Kandidat B dan C = A dengan dua kata benda diganti + satu kalimat tambahan.
 */
export function nearCopyCandidates() {
  const b = `${CANDIDATE_A.replace('ranjang', 'sofa').replace('selimut', 'bantal')}\nDitambah musik lembut di akhir.`;
  const c = `${CANDIDATE_A.replace('ranjang', 'kasur').replace('meja', 'lemari')}\nPenutup memakai warna biru tua.`;
  const kandidat = `## 1. Tiga kandidat

### Kandidat A — Cahaya yang sabar
${CANDIDATE_A}

### Kandidat B — Cahaya di sofa
${b}

### Kandidat C — Cahaya di kasur
${c}

Dipilih: A — paling dekat dengan janji produk dan murah dibangun tanpa aktor.
`;
  return { text: build({ kandidat }), a: CANDIDATE_A, b, c };
}

/** Dua baris `ya` yang teks sebelumnya = sekarang (beda kosmetik). */
export function cosmeticDifferent() {
  const rows = ASPECT_ROWS.map((r) => [...r]);
  rows[0][2] = rows[0][1];
  rows[1][2] = rows[1][1];
  return build({ sebelumnya: sebelumnyaSection(rows) });
}

const TWO_KINDS = SHOT_ROWS.map((r, i) => [r[0], r[1], i % 2 ? 'push-in pelan' : 'diam', r[3], r[4]]);

export const twoCameraKinds = () => build({ shots: shotSection(TWO_KINDS) });
export const twoCameraKindsWithReason = () => build({
  shots: shotSection(TWO_KINDS, '\nAlasan kamera: produk kecil, gerak sedikit menjaga perhatian pada cahaya.\n'),
});

export const CANONICAL_HEADINGS = {
  kandidat: '## 1. Tiga kandidat',
  logline: '## 2. Logline dan busur',
  benchmark: '## 3. Benchmark',
  shot: '## 4. Daftar shot',
  cue: '## 5. Cue map',
  sebelumnya: '## 6. Bukan yang sebelumnya',
  sidik: '## 7. Sidik jari',
  rundown: '## 8. Rundown',
};

/** GOOD tanpa satu bagian (judul + isinya). */
export function missingSection(name) {
  const h = CANONICAL_HEADINGS[name];
  const start = GOOD.indexOf(h);
  const next = GOOD.indexOf('\n## ', start + h.length);
  return GOOD.slice(0, start) + (next === -1 ? '' : GOOD.slice(next + 1));
}

/** Kolom `mengapa` berisi placeholder. */
export function placeholderReasons() {
  const ph = ['…', 'TBD', 'isi', '...', '<alasan>'];
  return build({ shots: shotSection(SHOT_ROWS.map((r, i) => [...r.slice(0, 4), ph[i]])) });
}

/** Templat kosong: hanya judul bagian, plus baris Bab di rundown. */
export const EMPTY_TEMPLATE = [
  '# Treatment: <judul>',
  ...Object.values(CANONICAL_HEADINGS).flatMap((h) => ['', h, '']),
  'Bab: 0, 4.5, 9',
  '',
].join('\n');

/** GOOD versi v1.22: cue map tanpa kolom penyebab, Belok tanpa `@ detik`, tanpa baris Suara:. */
export const v122Treatment = build({ cue: CUE_V122, logline: LOGLINE_V122 });
/** v1.22 ditambah rencana suara lengkap (sama dengan GOOD). */
export const withSoundPlan = (text = v122Treatment) => text
  .replace(/## 5\. Cue map[\s\S]*?(?=## 6\.)/, `${CUE}\n`)
  .replace(/^Belok:.*$/m, 'Belok: cahaya merayap ke ranjang dan napas bayangan melambat @ 7');
const withCue = (rows, extra) => build({ cue: cueSection(rows, extra) });
export const cueMissingChapter = () => withCue(CUE_ROWS.filter((r) => r[0] !== '2'));
export const cueOutsideChapter = () => withCue(CUE_ROWS.map((r, i) => (i === 3 ? [r[0], '3', ...r.slice(2)] : r)));
export const cueUnsorted = () => withCue([CUE_ROWS[0], CUE_ROWS[3], CUE_ROWS[1], CUE_ROWS[2]]);
export const cueUnknownKind = () => withCue(CUE_ROWS.map((r, i) => (i === 1 ? [...r.slice(0, 4), 'dentuman', r[5]] : r)));
export const musicLedSevenSfx = () => {
  const foley = Array.from({ length: 7 }, (_, i) => ['2', String(4.6 + i * 0.1), 'cahaya merayap', 'klik', 'foley', 'jari menekan saklar']);
  return build({ cue: cueSection([CUE_ROWS[0], CUE_ROWS[1], ...foley.slice(0, 6), CUE_ROWS[2], CUE_ROWS[3]], 'Suara: ada\nBentuk suara: musik memimpin\n') });
};
export const noTurnTime = () => build({ logline: LOGLINE_V122 });
export const muteTreatment = () => build({
  cue: cueSection([CUE_ROWS[0], ['2', '5.5-7', 'cahaya berhenti', 'hening', 'hening', '-'], ['3', '9', 'logo', 'hening', 'hening', '-']], 'Suara: bisu\n'),
  logline: logline('cahaya merayap ke ranjang @ 7'),
});
