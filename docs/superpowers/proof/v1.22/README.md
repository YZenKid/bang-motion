# Bukti nyata v1.22 — treatment sungguhan, diperiksa pemeriksa sungguhan

Task 17 rencana v1.22. Agen produksi mengikuti `SKILL.md` baru (Alur kerja langkah 0, 0b, 1, 2)
untuk permintaan nyata, menulis `TREATMENT.md` dari templat `references/treatment.md`, lalu
memeriksanya dengan `node scripts/review.mjs --treatment`. Treatment ini dibangun di Task 18.

## Permintaan

> bumper 12 dtk 16:9 untuk Bang Motion v1.22 (sutradara + peninjau), bisu

Dibangun dari `assets/starter-opener.html`; palet dan bentuk dari `icon.svg` repo; pembanding
"bukan yang sebelumnya" = render starter-opener `?demo=1` dan opener kalibrasi v1.21.

## Langkah yang diikuti

**0. Kenali jenisnya.** Tabel "Jenis pekerjaan" `SKILL.md`: bumper/ident lazimnya 3–8 dtk,
intro/outro kanal 5–12 dtk; 12 dtk berada di ujung intro kanal, tetap memakai
`starter-opener.html` (kategori opener/promo/bumper/intro). Rasio (16:9), durasi (12 dtk), dan
suara (bisu) sudah ada di brief, jadi tidak ada pertanyaan yang perlu diajukan.

**0b. Style brief** (Hukum #3; ditunjukkan bersama treatment):

- Tema/produk: Bang Motion v1.22 — lapisan sutradara (treatment, tiga kandidat, daftar shot)
  dan peninjau (gerbang mekanis `review.mjs`). Rasa: terencana, presisi, yakin-tenang.
- Konsep & sidik jari struktur: `TREATMENT.md` §1 (kandidat A, konsep 12 "Logo sebagai panggung"
  dari `references/opener-konsep.md`) dan §7.
- Palet, semuanya dari `icon.svg`: utama `#FF6A3D` (glow + jejak blur jalur), gradien jalur
  `#FF4D3D → #FF8A3D → #FFC24D` (gradien `path`); latar `#0A0D1C → #151A33` (gradien `bg`); aksen
  `#FFFFFF` (berlian keyframe aktif). Tidak ada warna turunan.
- Font: display Syne (lebar, berkarakter, alat kreatif) + JetBrains Mono kecil untuk label waktu.
  Catatan: lingkungan render kalibrasi memblokir Google Fonts (`references/review.md` "Catatan
  render"), jadi frame bukti di Task 18 mungkin memakai font cadangan.
- Penekanan teks: tanpa sorotan kata; penekanan lewat kata per kata dari redup ke penuh.
- Bahasa latar: satu arah untuk semua bab — Grainy gradient (dasar navy dalam, cahaya jingga dari
  dalam, butiran halus). Latar gelap di sini BUKAN default starter: ia diambil dari latar ikon
  (Hukum #3.5). Berbeda baris tabel dari starter (Sinematik gelap: nebula, grid, debu).
- Tanda tangan gerak: garis yang menggambar diri (jalur gerak ikon).
- Gerak latar (`techniques.md` §7c no. 1): latar bertekstur + kamera bernapas + satu gerak halus,
  yaitu glow `#FF6A3D` yang bergeser mengikuti kepala garis.
- Permukaan latar (§7d): gradien linear navy + radial glow jingga + grain = tiga lapis.
- Gaya render objek (§7e): garis neon di gelap (stroke bergradien + glow tipis, berlian outline).
- Aset foto: tidak ada.
- Transisi: tanpa cut; bab 2→3 dibawa whip, bab 3→4 dibawa kamera mundur.
- Momen istimewa: berlian ketiga terisi putih dan cahayanya mekar, sekali.

**1. Serap sumber brand.** Path vektor asli dari `icon.svg` (kurva
`M104 372 C 190 372, 188 152, 292 152 S 372 244, 408 150`, berlian di 104,372 / 292,152 /
408,150) dipakai apa adanya, tidak digambar ulang. Klaim produk ("sutradara + peninjau") dari
permintaan dan dari isi `SKILL.md` v1.22 (langkah 2 treatment, langkah 5b gerbang review).
Tidak ada video referensi.

**Pembanding — fakta yang ditemukan di disk:**

- Starter-opener `?demo=1` (dibaca dari `assets/starter-opener.html`): satu kalimat "Pintu teks
  dipilih dari arti kalimat" dengan sorotan garis bawah, masuk-keluar lewat pintu teks bergantian
  (naik di 0,3 dtk, turun 2,0, kiri 3,7, kanan 5,4 → keluar 6,55; pintu kedalaman di 7,1 sudah
  melewati END) di atas latar WebGL abu-abu (grid, debu, bintang, bloom), kamera napas + dorongan
  `camZ` 13,2 → 11,0. `DURATION` 8, `HOLD` 1, `OPENER.seek` menjepit ke END = 7 dtk, jadi
  render 8 dtk berakhir pada latar kosong yang ditahan.
- Opener kalibrasi v1.21: `references/review.md` §(c) — "starter-opener tanpa `?demo`
  (kerangka: hanya latar WebGL + kamera napas)", 8 dtk, bisu; ditambah render `?demo=1` (960×540)
  di korpus yang sama. **Berkas MP4 render kalibrasi itu tidak ditemukan di disk** (dicari di
  `/tmp`, worktree, dan repo utama; render kalibrasi dibuat di folder sementara). Pembanding
  ditulis dari kode starter dan catatan kalibrasi tertulis, bukan dari menonton ulang render.
  Tidak ada opener nyata lain sebelumnya untuk produk ini.

**2. Treatment.** `TREATMENT.md` ditulis dari templat (delapan bagian), lalu diperiksa. Aturan
pacing `references/treatment.md` (5) diperiksa manual karena pemeriksa tidak mengklaimnya:

| Aturan | Hitungan | Hasil |
|---|---|---|
| Teks ≥ huruf ÷ 15 + 1,5 | "Rencana sebelum gerak" 19 huruf → 2,8 dtk; terbaca 2,5–5,5 = 3,0 dtk | lulus |
| | "v1.22 · sutradara + peninjau" ±22 huruf/angka → ±3,0 dtk; terbaca 8,6–12 = 3,4 dtk | lulus |
| Kartu judul ≥ 4 dtk | "Bang Motion" selesai masuk 7,9, diam sampai 12 = 4,1 dtk | lulus (tipis) |
| Satu percepatan + satu napas | whip 0,5 dtk (bab 3) lalu diam 1,0 dtk saat berlian terisi | lulus |
| Durasi shot = durasi video | 1,2 + 0,8 + 2,0 + 1,5 + 0,5 + 1,0 + 1,5 + 3,5 = 12,0; batas bab 0 / 2 / 5,5 / 7 cocok | lulus |

Persetujuan treatment oleh user/orkestrator (akhir langkah 2) bukan bagian tugas ini; Task 18
baru boleh membangun setelah treatment ini disetujui.

## Keluaran pemeriksa

Satu putaran sudah cukup: jalan pertama exit 0, jadi tidak ada putaran perbaikan. Pemanggilan
`--json` dijalankan pada berkas yang sama persis (tidak disunting di antaranya) hanya untuk
mengambil keluaran terstruktur; itu bukan putaran kedua perbaikan.

### Jalan 1 — teks

```
$ node scripts/review.mjs --treatment docs/superpowers/proof/v1.22/TREATMENT.md
T0  PASS  8/8 bagian, 4 bab
T1  PASS  3 kandidat, kemiripan maks 0,20
T2  PASS  4/4 baris terisi
T3  PASS  dipelajari 3 · tidak diambil 4
T4  PASS  8 shot untuk 4 bab
T5  PASS  6 jenis kamera (whip, push-in, pull-out, ikut, sapuan, diam)
T6  PASS  5/6 aspek beda
T7  PASS  6 bidang
T8  PASS  4 baris cue
Tidak ada gerbang FAIL: bentuk treatment lengkap; mutu ide tetap dinilai mata (exit 0).
Untuk review video: --chapters 0,2,5.5,7
exit=0
```

### Jalan 1 — `--json` (berkas sama)

```json
{
  "file": "TREATMENT.md",
  "mode": "treatment",
  "chapters": [0, 2, 5.5, 7],
  "gates": [
    { "id": "T0", "title": "Struktur", "status": "PASS", "value": "8/8 bagian, 4 bab", "advice": "" },
    { "id": "T1", "title": "Tiga kandidat", "status": "PASS", "value": "3 kandidat, kemiripan maks 0,20", "advice": "" },
    { "id": "T2", "title": "Logline dan busur", "status": "PASS", "value": "4/4 baris terisi", "advice": "" },
    { "id": "T3", "title": "Benchmark", "status": "PASS", "value": "dipelajari 3 · tidak diambil 4", "advice": "" },
    { "id": "T4", "title": "Daftar shot", "status": "PASS", "value": "8 shot untuk 4 bab", "advice": "" },
    { "id": "T5", "title": "Ragam kamera", "status": "PASS", "value": "6 jenis kamera (whip, push-in, pull-out, ikut, sapuan, diam)", "advice": "" },
    { "id": "T6", "title": "Bukan yang sebelumnya", "status": "PASS", "value": "5/6 aspek beda", "advice": "" },
    { "id": "T7", "title": "Sidik jari", "status": "PASS", "value": "6 bidang", "advice": "" },
    { "id": "T8", "title": "Cue map", "status": "PASS", "value": "4 baris cue", "advice": "" }
  ],
  "exit": 0
}
```

(Array `chapters` dan objek gerbang dirapatkan satu baris di sini; isinya identik dengan
keluaran asli, exit `0`.)

## Angka

| Ukuran | Nilai |
|---|---|
| Kemiripan maks antar-kandidat (dari `--json`) | **0,20** (ambang < 0,60) |
| Kemiripan per pasangan | A–B **0,196** · A–C **0,089** · B–C **0,133** |
| Jenis kamera | **6** (diam, push-in, ikut, sapuan, whip, pull-out); ambang ≥ 4 |
| Aspek "bukan yang sebelumnya" yang beda | **5 dari 6** (bentuk suara jujur `tidak`: keduanya bisu) |
| Bab untuk review video | `--chapters 0,2,5.5,7` |

Catatan nilai per pasangan: `--json` hanya memuat nilai maksimum, bukan tiga pasangan. Ketiga nilai
di atas dihitung sesudah treatment final dan lulus, dengan memanggil fungsi ekspor
`textSimilarity` dari `scripts/review/treatment.mjs` dengan opsi bawaan pada teks isi tiap
kandidat (tanpa subjudul). Maksimumnya (0,196) cocok dengan 0,20 dari pemeriksa, tetapi apakah
pemeriksa memakai opsi yang persis sama (mis. membuang kata judul `#`) tidak diverifikasi: sumber
pemeriksa sengaja tidak dibaca. Anggap ketiganya perkiraan yang konsisten, bukan keluaran resmi.

## Penilaian jujur

**Apakah pemeriksa menangkap kelemahan nyata di draf pertama? Tidak — di sini ia formalitas.**
Draf pertama lulus semua gerbang pada jalan pertama, jadi pemeriksa tidak mengubah apa pun dalam
treatment ini. Alasan yang jujur: penulis membaca `references/treatment.md` (tabel gerbang, ambang
0,60, ≥ 4 jenis kamera, ≥ 4 aspek `ya`) sebelum menulis, sehingga bentuk yang diminta sudah
diketahui. Bagi agen yang membaca dokumen manusia itu, T0–T8 terutama mencegah bagian yang
terlupa atau dibiarkan placeholder; nilainya terlihat pada agen yang melewatkan langkah, bukan
pada draf yang ditulis dengan cermat.

Yang tetap bermakna dari jalan ini:

- Kemiripan 0,09–0,20 jauh di bawah 0,60 dan sejalan dengan penilaian mata: tiga kandidat memang
  lain konsep (logo sebagai panggung / tipografi murni / masalah → lenyap), lain kamera (ikut +
  mundur / nyaris diam + potongan / orbit + crane), dan lain sumber energi (garis / potongan /
  runtuhnya tumpukan).
- Baris `--chapters 0,2,5.5,7` adalah keluaran yang langsung berguna untuk review video Task 18.

Kelemahan yang dilihat mata tetapi di luar jangkauan gerbang (bukan salah pemeriksa; gerbang
memang hanya bentuk):

- **T8 hampir otomatis untuk video bisu.** Empat baris "hening" lulus; cue map tidak memberi
  informasi apa pun pada bumper bisu. Begitu pula T6 bentuk suara: wajar `tidak` bila pembanding
  juga bisu.
- **Pacing tidak diperiksa mesin.** Kartu judul hanya 4,1 dtk (batas 4) dan baru lulus karena
  wordmark harus selesai masuk sebelum kamera berhenti; bila Task 18 menggeser reveal 0,2 dtk,
  aturan dilanggar tanpa ada gerbang yang menangkapnya. Dicek manual di tabel di atas.
- **Pembanding bersifat lemah.** Starter `?demo=1` dan opener kerangka adalah perkakas, bukan
  opener produk; "5 dari 6 beda" terhadap placeholder abu-abu mudah dicapai. Pembanding yang benar-
  benar menguji kebaruan baru ada setelah bumper ini sendiri menjadi "yang sebelumnya".
- **Risiko kandidat B dan C diperlemah agar A menang.** Diperiksa ulang: B dan C ditulis sebagai
  video yang bisa dibangun; alasan menolaknya (B butuh bunyi untuk hentakan potongan, C mengejek
  pekerjaan lama dan berat untuk 12 dtk) spesifik untuk permintaan bisu 12 dtk, bukan kelemahan
  yang dikarang.
- **Latar gelap.** Hukum #3.5 menyatakan latar tidak default gelap. Di sini gelapnya diambil dari
  latar `icon.svg`, bukan dari starter; dicatat di style brief supaya keputusan itu terlihat.

**Salah-positif:** tidak ada — pemeriksa tidak menolak apa pun. Tidak ada ambang yang perlu atau
boleh diubah dari tugas ini; `scripts/review.defaults.json` dan skrip tidak disunting.

## Uji

`node --test tests/review/` sebelum commit: 400 uji, 386 lulus, 0 gagal, 14 dilewati (tanpa
lingkungan puppeteer).
