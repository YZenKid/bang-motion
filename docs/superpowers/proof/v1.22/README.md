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
| Kartu judul ≥ 4 dtk | "Bang Motion" selesai masuk 7,9, terbaca sampai 12 = 4,1 dtk, melintasi bab 4–5 | lulus (tipis) |
| Satu percepatan + satu napas | whip 0,5 dtk (bab 3) lalu diam 1,0 dtk saat berlian terisi | lulus |
| Durasi shot = durasi video | 1,2 + 0,8 + 2,0 + 1,5 + 0,5 + 1,0 + 1,5 + 0,7 + 1,8 + 1,0 = 12,0; batas bab 0 / 2 / 5,5 / 7 / 9,2 cocok | lulus |
| G3: tahan frame akhir 0,6–1,4 dtk (`SKILL.md` langkah 4, gerbang G3) | gerak berhenti di 11,0; diam 11–12 = 1,0 dtk (= `HOLD` starter); sebelum 11 kamera masih mendorong (8 % skala, laju rata) | lulus (putaran 1; draf pertama **gagal**: diam 8,5–12 ≈ 3,4 dtk) |
| G3: porsi bab terakhir ≤ 25 % (`lastChapterShareMax`, berlaku bila `--chapters` diberikan) | bab 5 = 9,2–12 = 2,8 dtk = 23 % | lulus (putaran 1; draf pertama **gagal**: bab 4 = 7–12 = 42 %) |

Persetujuan treatment oleh user/orkestrator (akhir langkah 2) bukan bagian tugas ini; Task 18
baru boleh membangun setelah treatment ini disetujui.

## Keluaran pemeriksa

Dua jalan, batas dua jalan per artefak sudah habis. Jalan 1 exit 0. Tinjauan tugas kemudian
menemukan bahwa rencana bab dan penutup draf pertama pasti gagal G3 pada video Task 18 (lihat
"Temuan"); putaran perbaikan 1 menyunting treatment, lalu jalan 2 exit 0. Pada tiap jalan,
`--json` dijalankan pada berkas yang sama persis (tidak disunting di antaranya) hanya untuk
mengambil keluaran terstruktur.

### Jalan 1 — teks (draf pertama)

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

### Jalan 1 — `--json` (berkas sama, draf pertama)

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
keluaran asli, exit `0`.) **Jangan memakai `--chapters 0,2,5.5,7` dari jalan 1**: rencana bab itu
gagal G3 (lihat "Temuan"); pakai keluaran jalan 2.

### Putaran perbaikan 1 — yang diubah di `TREATMENT.md`

- Bab terakhir dibelah: `Bab: 0, 2, 5.5, 7, 9.2` (bab 5 = 2,8 dtk = 23 %; 9,0 dihindari karena
  tepat di batas 25 %).
- Ekor beku 8,5–12 diganti: hanyut pelan 8,5–9,2 (bab 4), dorongan sangat pelan 9,2–11 (bab 5),
  lalu diam sejati 11–12 (1,0 dtk = `HOLD` starter). Putaran 1 menulis ±3 % skala; putaran 2
  menaikkannya ke 8 % karena 3 % tidak cukup untuk G6 (lihat "Putaran perbaikan 2").
  Daftar shot kini 10 baris, cue map 5 baris, rundown 5 baris; total tetap 12,0 dtk.
- Tekstur terukur untuk G6/G2: glow radial jingga (±35 % lebar frame) dan jalur ikon ditambatkan
  di ruang dunia sehingga push-in bab 1, whip bab 3, dan mundur bab 4 menggeser bentuk besar
  berfrekuensi rendah; grain bukan satu-satunya tekstur. Denyut pembuka 0–1,2 dtk dibuat besar
  (radius dan terang glow) supaya tetap terlihat pada frame analisis 96 px.
- Satu benchmark "Dipelajari" semula adalah menu penutup skill sendiri ("Kamera mundur: dunia
  ternyata bentuk logo"), bukan benchmark luar. Diganti dengan rujukan luar; di putaran 2
  dinamai karya spesifik: film pendek Powers of Ten (Charles dan Ray Eames, 1977).
- Baris penutup tabel bagian 6 disesuaikan (nama terbaca 4 dtk, didekati pelan, lalu diam 1 dtk).

### Jalan 2 — teks (sesudah putaran perbaikan 1)

```
$ node scripts/review.mjs --treatment docs/superpowers/proof/v1.22/TREATMENT.md
T0  PASS  8/8 bagian, 5 bab
T1  PASS  3 kandidat, kemiripan maks 0,20
T2  PASS  4/4 baris terisi
T3  PASS  dipelajari 3 · tidak diambil 4
T4  PASS  10 shot untuk 5 bab
T5  PASS  6 jenis kamera (whip, push-in, pull-out, ikut, sapuan, diam)
T6  PASS  5/6 aspek beda
T7  PASS  6 bidang
T8  PASS  5 baris cue
Tidak ada gerbang FAIL: bentuk treatment lengkap; mutu ide tetap dinilai mata (exit 0).
Untuk review video: --chapters 0,2,5.5,7,9.2
exit=0
```

### Jalan 2 — `--json` (berkas sama)

```json
{
  "file": "TREATMENT.md",
  "mode": "treatment",
  "chapters": [0, 2, 5.5, 7, 9.2],
  "gates": [
    { "id": "T0", "title": "Struktur", "status": "PASS", "value": "8/8 bagian, 5 bab", "advice": "" },
    { "id": "T1", "title": "Tiga kandidat", "status": "PASS", "value": "3 kandidat, kemiripan maks 0,20", "advice": "" },
    { "id": "T2", "title": "Logline dan busur", "status": "PASS", "value": "4/4 baris terisi", "advice": "" },
    { "id": "T3", "title": "Benchmark", "status": "PASS", "value": "dipelajari 3 · tidak diambil 4", "advice": "" },
    { "id": "T4", "title": "Daftar shot", "status": "PASS", "value": "10 shot untuk 5 bab", "advice": "" },
    { "id": "T5", "title": "Ragam kamera", "status": "PASS", "value": "6 jenis kamera (whip, push-in, pull-out, ikut, sapuan, diam)", "advice": "" },
    { "id": "T6", "title": "Bukan yang sebelumnya", "status": "PASS", "value": "5/6 aspek beda", "advice": "" },
    { "id": "T7", "title": "Sidik jari", "status": "PASS", "value": "6 bidang", "advice": "" },
    { "id": "T8", "title": "Cue map", "status": "PASS", "value": "5 baris cue", "advice": "" }
  ],
  "exit": 0
}
```

(Dirapatkan seperti di atas; isinya identik dengan keluaran asli, exit `0`.)

### Putaran perbaikan 2 — hanya dokumen, tanpa jalan pemeriksa oleh pekerja

Batas dua jalan pekerja sudah habis di jalan 2, jadi pekerja **tidak** menjalankan pemeriksa lagi.
Perubahan di `TREATMENT.md` (bab, durasi shot, dan tahan 11–12 tidak berubah):

- Dorongan bab 5 dinaikkan dari ±3 % ke **8 % skala, laju rata (ease linear) 9,2–11**. Alasan dan
  hitungannya di bawah.
- "empat bab" → "lima bab" di tabel bagian 6 (struktur) dan di sidik jari.
- Benchmark luar dinamai: Powers of Ten (Charles dan Ray Eames, 1977), film pendek yang kameranya
  terus mundur dari satu detail sampai menjadi bagian dari bentuk yang jauh lebih besar.

### Putaran perbaikan 3 — hanya dokumen, tanpa jalan pemeriksa oleh pekerja

Pekerja tidak menjalankan pemeriksa (batas dua jalan sudah habis); pengendali menjalankannya ulang
sesudahnya. Bab, durasi shot, dan tahan 11–12 tidak berubah. Di `TREATMENT.md` hanya isi kolom
`mengapa` dan rundown yang dikuantifikasi: push-in bab 1 ±6 % skala linear 1,2–2,0; whip bab 3
sebagai translasi kontinu ±60 % lebar frame dalam 0,5 dtk (±2 % per frame pada 60 fps, tanpa
lompatan satu frame); beat diam 6,0–7,0 hanyut lurus ±3 % lebar frame. Hitungan G6 di bawah
ditulis ulang karena versi putaran 2 salah menganggap bab 5 dinilai sendiri.

**Hitungan G6 — dikoreksi di putaran 3.** Aturan dibaca dari `scripts/review/motion.mjs`
(`windowQualifies`, `directed`, `chaptersWithoutHold`) dan `scripts/review.defaults.json` (`g6`,
`chapters.minLen` 3): jendela 1 dtk lolos bila jumlah log-skala per pasangan frame ≥ `minLogScale`
0,03 atau translasi ≥ 2 % frame (`minShiftPct`), dan berarah (|Σ| ≥ 0,6 × Σ|·|); bab "bergerak" bila
≥ 11,3 % jendelanya lolos. Tahan akhir 11–12 dikeluarkan sebelum menilai.

**Bab mana yang dinilai.** Dengan `--chapters 0,2,5.5,7,9.2` dan video 12 dtk: bab 5 (9,2–12)
dipotong di 11 menjadi 9,2–11 = 1,8 dtk < `minLen` 3, lalu **digabung ke bab 4** (hanya bab hasil
potong yang digabung; bab pendek lain dinilai apa adanya). G6 menilai **empat** bab: 0–2 (bab 1),
2–5,5 (bab 2), 5,5–7 (bab 3), 7–11 (bab 4 + 5). FAIL bila bab diam ≥ `maxStillShare` 0,5 × 4 = 2
**dan** ≥ `minStillChapters` 2 — jadi **dua bab diam sudah gagal**. Catatan tinjauan sebelumnya
bahwa satu atau dua dari lima bab diam masih lulus tidak berlaku dan ditarik. Bab 5 tidak pernah
dinilai sendirian (koreksi atas putaran 2, yang menghitung seolah-olah begitu).

| Bab yang dinilai G6 | Gerak yang direncanakan | Aritmetika | Risiko |
|---|---|---|---|
| 0–2 (bab 1) | diam berdenyut 0–1,2, push-in **±6 % skala linear 1,2–2,0** | pasangan pada t = (i + 0,5)/5 → 1,3 · 1,5 · 1,7 · 1,9 di dalam push-in; ln 1,06 = 0,058 ≥ 0,03 (cukup 3,1 % bila seluruh push-in masuk satu jendela; 6 % memberi margin bila satu pasangan terlewat) | **mengikat**: denyut glow tanpa arah tidak dihitung |
| 2–5,5 (bab 2) | ikut kepala garis + sapuan | translasi jauh di atas 2 % frame per detik | rendah |
| 5,5–7 (bab 3) | whip 0,5 dtk sebagai translasi kontinu ±60 % frame + hanyut lurus ±3 % frame 6,0–7,0 | whip lolos translasi bila pasangannya tidak dibuang sebagai cut (deteksi cut membuang pasangan di sekitar potongan — karena itu tanpa lompatan satu frame); hanyut 3 %/dtk ≥ 2 % memberi jendela kedua | **mengikat**: whip yang terbaca cut + beat diam = bab diam |
| 7–11 (bab 4 + 5) | pull-out 7–8,5, hanyut 8,5–9,2, push **8 % skala linear 9,2–11** | pull-out sendiri sudah cukup; 0,0428 log-skala per jendela 1 dtk di 9,2–11 (ln 1,08 / 1,8) adalah **margin** untuk bab gabungan ini, bukan syarat | rendah |

Rencana dorongan bab 5 yang tetap tercatat untuk sejarah: ±3 % (putaran 1) = ln 1,03 = 0,0296 total,
jendela terbaik ±0,025; 8 % linear (putaran 2) = 0,0428 per jendela; 6 % linear = 0,0324. Kini
angka itu hanya menggambarkan bab gabungan 7–11. Semua di atas aritmetika rencana; **bukti G6 yang
sebenarnya baru datang dari review video Task 18.**

**Catatan untuk Task 18.** Pakai ease linear (`ease:'none'`) untuk dorongan 9,2–11 supaya
kecepatannya belum nol tepat sebelum 11 lalu berhenti tegas; tahan terukur tetap ±1,0 dtk. Ease
yang melambat ke nol (`power1.out`, `sine.out`, inOut — catatan: `power1.out` GSAP juga berakhir
dengan kecepatan nol) membuat frame-frame terakhir dorongan nyaris diam, sehingga freezedetect bisa
memperpanjang tahan menjadi ±1,1–1,2 dtk (masih di bawah 1,4).

### Jalan 3 — verifikasi pengendali sesudah putaran perbaikan 2

Jalan 3 = verifikasi oleh pengendali (controller) sesudah putaran perbaikan 2, **bukan jalan
pekerja**. Pekerja tidak menjalankannya dan tidak mencatat keluarannya di sini; hasilnya dicatat
pengendali.

Hasil jalan 3 (dijalankan pengendali pada commit 08fd679, `node scripts/review.mjs --treatment
docs/superpowers/proof/v1.22/TREATMENT.md`): **exit 0**. T0 8/8 bagian, 5 bab · T1 kemiripan maks
0,20 · T2 4/4 · T3 dipelajari 3, tidak diambil 4 · T4 10 shot untuk 5 bab · T5 6 jenis kamera ·
T6 5/6 aspek beda · T7 6 bidang · T8 5 baris cue · `--chapters 0,2,5.5,7,9.2`. Semua PASS; struktur
treatment tidak berubah sejak jalan 2, hanya dorongan bab 5 (3 % → 8 %) dan kata "lima bab".

## Angka (jalan 2; putaran 2 tidak mengubah kandidat, kamera, maupun tabel bagian 6 selain kata "lima bab")

| Ukuran | Nilai |
|---|---|
| Kemiripan maks antar-kandidat (dari `--json`) | **0,20** (ambang < 0,60) |
| Kemiripan per pasangan | A–B **0,2045** (9/44) · A–C **0,0909** · B–C **0,1333** |
| Jenis kamera | **6** (diam, push-in, ikut, sapuan, whip, pull-out); ambang ≥ 4 |
| Aspek "bukan yang sebelumnya" yang beda | **5 dari 6** (bentuk suara jujur `tidak`: keduanya bisu) |
| Bab untuk review video | `--chapters 0,2,5.5,7,9.2` |

Catatan nilai per pasangan: `--json` hanya memuat nilai maksimum. Ketiga nilai dihitung dengan
fungsi ekspor `textSimilarity` dari `scripts/review/treatment.mjs` pada teks isi tiap kandidat
(tanpa subjudul), setelah token judul yang diabaikan pemeriksa — `treatment, bang, motion, bumper,
detik, bisu` (himpunan disebut peninjau dari `treatmentGates`) — dibuang dari teks. Hasilnya sama
persis dengan angka peninjau (dihitung pada teks kandidat jalan 2; putaran 2 tidak mengubah teks
kandidat), dan maksimum 0,2045 dibulatkan pemeriksa menjadi "0,20". Perhitungan
pertama di laporan awal (A–B 0,196 · A–C 0,089 · B–C 0,133) memakai opsi bawaan tanpa himpunan itu
dan karena itu sedikit meleset. Soal sumber pemeriksa: penulis tidak membaca sumber pemeriksa
sebelum menulis treatment (agar tidak menulis untuk lulus). Sesudah treatment lulus, satu `grep`
ke `scripts/review/treatment.mjs` untuk mencari opsi T1 ditolak pengklasifikasi izin dan tidak
diakali; yang dipakai hanya daftar nama fungsi ekspor dan himpunan token yang dilaporkan peninjau.

## Temuan — gerbang T lulus, rencana bab tetap pasti gagal G3

Draf pertama lulus T0–T8 (jalan 1, exit 0), tetapi rencana bab dan penutupnya **pasti gagal G3**
pada review video Task 18:

- `Bab: 0, 2, 5.5, 7` membuat bab terakhir 7–12 dtk = 42 % durasi, di atas `lastChapterShareMax`
  0,25 yang berlaku setiap kali `--chapters` diberikan — dan README versi pertama justru menyarankan
  `--chapters 0,2,5.5,7`.
- Shot "lebar | diam | 3,5" dan rundown "diam 8,5–12" berarti layar membeku sejak ±8,6 dtk:
  tahan akhir ±3,4 dtk, jauh di atas batas G3 1,4 dtk dan bertentangan dengan `SKILL.md`
  langkah 4 (tahan 0,6–1,4 dtk).

Ini ditemukan oleh peninjau tugas, **bukan** oleh pemeriksa treatment dan bukan oleh penulis. Jadi
pemeriksa bukan sekadar formalitas dalam arti "tidak ada yang salah"; yang benar: ada kelemahan
nyata di draf pertama, dan gerbang T tidak menangkapnya karena pacing (porsi bab terakhir, panjang
tahan akhir) berada di luar T0–T8. Penulis juga keliru membaca aturan "kartu judul ≥ 4 dtk" sebagai
"kartu judul diam ≥ 4 dtk", padahal yang dibutuhkan adalah teks terbaca ≥ 4 dtk sambil gerak tetap
hidup sampai 1 dtk terakhir.

## Penilaian jujur

**Apakah pemeriksa menangkap kelemahan nyata di draf pertama? Tidak — tetapi kelemahannya ada.**
Gerbang T0–T8 lulus pada kedua jalan. Untuk bentuk (bagian lengkap, kandidat berbeda, kamera
beragam, aspek beda) penulis sudah tahu ambangnya dari `references/treatment.md`, jadi bagian itu
memang formalitas bagi agen yang membaca dokumen manusia; nilainya ada pada agen yang melewatkan
langkah. Kelemahan nyata draf pertama (G3, di atas) lolos dari gerbang T dan baru tertangkap
peninjau manusia/agen yang mencocokkan treatment dengan gerbang video.

Yang tetap bermakna dari jalan ini:

- Kemiripan 0,09–0,20 jauh di bawah 0,60 dan sejalan dengan penilaian mata: tiga kandidat memang
  lain konsep (logo sebagai panggung / tipografi murni / masalah → lenyap), lain kamera (ikut +
  mundur / nyaris diam + potongan / orbit + crane), dan lain sumber energi (garis / potongan /
  runtuhnya tumpukan).
- Baris `--chapters 0,2,5.5,7,9.2` (jalan 2) adalah keluaran yang langsung berguna untuk review
  video Task 18.

Celah di luar jangkauan gerbang T (bukan kerusakan pemeriksa; gerbang memang hanya bentuk):

- **Kandidat gerbang T baru (tidak diimplementasikan di tugas ini):** periksa rundown/daftar shot
  terhadap aturan G3 sebelum membangun — porsi bab terakhir dari baris `Bab:` ≤
  `lastChapterShareMax` (0,25), dan shot terakhir berkamera `diam` ≤ 1,4 dtk (atau total durasi
  shot `diam` di ujung ≤ batas tahan akhir). Kedua hal itu bisa dihitung dari treatment saja, dan
  draf pertama ini adalah contoh nyata yang akan ditangkapnya.

- **T8 hampir otomatis untuk video bisu.** Baris "hening" saja lulus; cue map tidak memberi
  informasi apa pun pada bumper bisu. Begitu pula T6 bentuk suara: wajar `tidak` bila pembanding
  juga bisu.
- **Pacing lain tidak diperiksa mesin.** Kartu judul hanya terbaca 4,1 dtk (batas 4); bila Task 18
  menggeser reveal wordmark lebih dari 0,1 dtk setelah 7,9, aturan dilanggar tanpa ada gerbang
  yang menangkapnya. Dicek manual di tabel di atas.
- **Risiko G6/G2 tetap harus dibuktikan di video.** Treatment kini menambatkan glow dan jalur di
  ruang dunia dan membesarkan denyut pembuka, tetapi apakah push-in ±6 % di bab 1 dan whip
  kontinu + hanyut di bab 3 benar-benar terbaca pada analisis 96 px (dua bab yang mengikat; G6
  menilai empat bab dan gagal pada dua bab diam) baru diketahui dari review video Task 18. Bab 5
  digabung ke 7–11, jadi dorongan 8 % hanya margin. Putaran 1 sempat mengklaim ±3 % cukup untuk
  bab 5 dan putaran 2 menghitung bab 5 seolah dinilai sendiri; keduanya keliru dan dikoreksi.
- **Pembanding bersifat lemah.** Starter `?demo=1` dan opener kerangka adalah perkakas, bukan
  opener produk; "5 dari 6 beda" terhadap placeholder abu-abu mudah dicapai. Pembanding yang benar-
  benar menguji kebaruan baru ada setelah bumper ini sendiri menjadi "yang sebelumnya".
- **Risiko kandidat B dan C diperlemah agar A menang.** Diperiksa ulang: B dan C ditulis sebagai
  video yang bisa dibangun; alasan menolaknya (B butuh bunyi untuk hentakan potongan, C mengejek
  pekerjaan lama dan berat untuk 12 dtk) spesifik untuk permintaan bisu 12 dtk, bukan kelemahan
  yang dikarang.
- **Latar gelap.** Hukum #3.5 menyatakan latar tidak default gelap. Di sini gelapnya diambil dari
  latar `icon.svg`, bukan dari starter; dicatat di style brief supaya keputusan itu terlihat.

**Salah-positif:** tidak ada — pemeriksa tidak menolak apa pun. Yang terjadi justru kebalikannya
(salah-negatif terhadap G3, di luar cakupan T0–T8). Tidak ada ambang yang perlu atau
boleh diubah dari tugas ini; `scripts/review.defaults.json` dan skrip tidak disunting.

## Uji

`node --test tests/review/` sebelum commit: 400 uji, 386 lulus, 0 gagal, 14 dilewati (tanpa
lingkungan puppeteer).

---

# Task 18 — bukti nyata 2: video e2e dari treatment ini

Treatment di atas dibangun menjadi bumper 12 dtk mengikuti `SKILL.md` langkah 3, 3b, 4, 5, 5b, lalu
diperiksa peninjau sungguhan. Proyek video ada di folder sementara (bukan repo): `index.html` dari
`assets/starter-opener.html`, render, dan frame tidak di-commit. Yang di-commit: bagian ini,
`REVIEW-1.md`, `e2e-contact-sheet-1.jpg` (81 KB).

## Lingkungan

- Shim `node_modules/puppeteer` di folder proyek (salinan shim Task 10): `puppeteer-core` 25.3.0
  terpasang + `/usr/bin/chromium`; GSAP CDN 3.12.5 dilayani dari salinan lokal GSAP 3.15.0
  (`content-edu/assets/vendor/gsap.min.js`), permintaan http(s) lain dibatalkan → **Google Fonts
  diblokir, Syne/JetBrains Mono dari CDN tidak dimuat** (JetBrains Mono kebetulan terpasang di
  sistem; Syne jatuh ke sans cadangan). Tanpa unduhan, tanpa paket baru.
- Satu browser sekaligus; sesudah tiap langkah `pgrep chromium` kosong.

## Keputusan bangun (dari starter)

- WebGL starter (three.js, nebula/grid/debu/bloom) dibuang: arah gaya grainy gradient. Dunia = satu
  SVG dengan satuan `icon.svg` (path asli, dibelah di berlian kedua menjadi dua segmen kubik yang
  sama persis); kamera = matriks `(cx, cy, s × push)` yang ditulis `render(t)` dari keadaan `S`
  yang di-tween GSAP. Glow ikon, glow kepala garis, 14 blob gradien (posisi dari `mulberry32`
  berbenih), panel ikon, dan jalur semuanya di ruang dunia; grain `feTurbulence` statis di layar.
- Dipertahankan dari starter: `HOLD = 1`, `END = 11`, `seek` dan `seekFrame` dijepit ke END,
  tahan-lalu-loop lewat ticker/`delayedCall`, restart R/Space/`?debug=1`, `?clean=1`. Tanpa klip
  video, jadi `seekFrame` hanya `seek` (tanpa cadangan timer).
- Kamera per bab (angka di kode): bab 1 `s` 5 → 5,3 (+6 %) linear 1,2–2,0; bab 2 ikut 2–4 lalu
  sapuan 4–5,5 ke `s` 9; bab 3 whip `cx` 278 → 402 (124 satuan × 9 = 1116 px = 58 % lebar) dalam
  0,5 dtk `sine.inOut` lalu hanyut 6,4 satuan × 9 = 58 px (3 %) linear 6–7; bab 4 mundur ke `s` 1,30
  `power2.inOut` 7–8,5 lalu hanyut linear ke 1,265 sampai 9,2; bab 5 `push` 1 → 1,08 `ease:'none'`
  9,2–11, diam 11–12. «Bang Motion» mask 7,5–7,9; sub per kata 8,1–8,6.

## Langkah dan waktu

Waktu aktif (jam dinding sesi termasuk dua jeda karena batas pemakaian/jaringan, tidak dihitung):

| Langkah | Isi | Waktu |
|---|---|---|
| 3 + 3b | token gaya + shot khas bab 3 saja, potret bukti 3 frame | ±6 menit; `snap.mjs` 8 dtk per jalan |
| 3b putaran perbaikan | glow dikecilkan, potret ulang detik sama | ±1 menit |
| 4 + 5 | sisa bab, 17 detik kunci dipotret, dua perbaikan, potret ulang 7 detik | ±8 menit |
| export | `export-frames.mjs` 30 fps, 360 frame 1920×1080 | 153 dtk |
| encode | `ffmpeg -framerate 30 … -c:v libx264 -pix_fmt yuv420p -crf 18` | 12 dtk |
| 5b | review jalan 1 | **9 dtk** |

## Langkah 3b — bukti tampilan (shot khas: berlian ketiga terisi putih)

`node scripts/snap.mjs bukti 5.75 6.2 6.8` (tengah whip, berlian terisi, hanyut).

Putaran 1:

| Pertanyaan (`references/treatment.md` (6)) | Jawaban |
|---|---|
| Cocok dengan style brief? | **Tidak.** Pada skala 9 glow yang ditambatkan di dunia ikut membesar 9×: seluruh frame jingga-coklat, navy hilang; di 6,2 cahaya mekar memutihkan hampir separuh frame. |
| Satu hero jelas? | Ya — berlian ketiga di 6,2/6,8; di 5,75 dua berlian (wajar, tengah whip). |
| Terasa video, bukan slide? | Ya — jalur tebal bergradien, kedalaman cahaya, tidak ada kotak teks. |

Perbaikan sekali: radius glow kepala garis 130 → 80 satuan, inti gradien panas .9 → .55, glow
ikon × .7, cahaya mekar maksimum 350 → 180 satuan dan sisa .45 → .3. Putaran 2 (detik sama):
**style: ya dengan catatan** (sudut navy kembali; frame dekat tetap terbaca hangat coklat-navy),
hero: ya, video: ya → lanjut ke langkah 4.

Yang terlihat di putaran 2 tetapi bukan bagian tiga pertanyaan: **tepi lurus keras** di cahaya kabur
jalur (wilayah `filter` SVG −30 %/160 % memotong blur 14 satuan). Diperbaiki di langkah 4
(wilayah −70 %/240 %), jadi tercatat di luar "satu perbaikan" langkah 3b.

## Langkah 5 — potret detik kunci (sebelum export)

17 detik (0 · 0,6 · 1,6 · 2 · 3 · 4,5 · 5,4 · 5,75 · 6,3 · 7 · 7,6 · 8 · 8,7 · 9,2 · 10,5 · 11 · 11,9).
Dua cacat nyata ditemukan mata, keduanya **tidak akan ditangkap peninjau**:

1. **Frame 0 salah.** `seek(0)` pada timeline yang belum pernah jalan tidak menulis `tl.set(S, …, 0)`,
   jadi frame 0 memakai nilai awal objek `S` (keadaan bab 3, skala 9) — satu frame berlian raksasa
   sebelum titik pembuka. Diperbaiki: nilai awal `S` = keadaan t = 0. (Starter memakai pola yang
   sama — `S.camZ` 16 di objek, `tl.set` 13,2 di 0 — diverifikasi: frame 0 starter melompat (camZ
   16→13,2, stars 0→,85), karena tl.set di t=0 tidak diterapkan pada timeline yang di-pause;
   diperbaiki di gelombang perbaikan akhir v1.22.0, lihat `references/review.md` (g).)
2. **Kalimat bab 2 tertimpa berlian** pertama di t = 3 (teks putih menyatu dengan stroke putih,
   «Renc a se lum»). Dipindah ke kanan bawah (`left` 1060 px), lalu ke 900 px karena ujung kanan
   kalimat terlalu dekat tepi pada potret ulang.

## Langkah 5b — review jalan 1

```
$ REVIEW_PUPPETEER=$PWD/node_modules/puppeteer node <skill>/scripts/review.mjs bumper.mp4 \
    --html index.html --chapters 0,2,5.5,7,9.2 --series ../e2e-series --episode e2e-01
G0  PASS  1920x1080 @ 30 fps, 12,0 dtk, hitam 0%
G2  PASS  tidak ada freeze
G3  PASS  end hold 1,0 dtk, bab terakhir 23%
G6  PASS  bab bergerak 4/4 (jendela berarah 67%, 100%, 100%, 25%); end hold 1,0 dtk tidak dinilai
G8  PASS  CV energi 1,29 (12 dtk, 1 shot)
A1  NA    video bisu          (A2–A5 sama)
L1  PASS  tidak ada sumber gerak tak deterministik
L3  PASS  26 tween, terbanyak durasi 0.8 dtk + ease none = 4% (1/26), batas 60%
L2  PASS  12 sampel, 28 kotak teks: tidak ada yang terpotong atau di bawah 30 px
G7  NA    belum ada riwayat (episode pertama); dimati di defaults: shots, energy, camera, loudness
S1  NA    tidak dibandingkan: tanpa SERIES.json (mode "berbeda dari sebelumnya")
S2  NA    tidak dibandingkan: tanpa SERIES.json tidak ada deklarasi
Tidak ada gerbang FAIL: lolos ukuran mesin, lanjut periksa blok DINILAI MATA (exit 0).
Seri: ../e2e-series · episode e2e-01 · riwayat 0 entri · SERIES.json tidak ada · revisi 1
exit=0  (9 dtk)
```

`--audio` tidak diberikan: bawaan `optional` membuat video tanpa trek audio `NA` "video bisu".
Satu-satunya isi "ambang diubah" adalah `--chapters 0,2,5.5,7,9.2`. `--series` folder kosong yang
dibuat lebih dulu (alat tidak membuatnya); `LEDGER.json` entri #1.

**Exit 0 → tidak ada putaran perbaikan dan tidak ada jalan 2, jadi tidak ada `REVIEW-2.md`.**
`REVIEW-1.md` = laporan apa adanya + blok DINILAI MATA yang diisi dari `e2e-contact-sheet-1.jpg`.
L2 tanpa temuan → tidak ada baris baru untuk tabel L2 di `references/review.md`.

## Rencana vs ukuran (aritmetika "Hitungan G6" di atas)

| Bab G6 | Rencana | Terukur | Margin |
|---|---|---|---|
| 0–2 (bab 1) | mengikat: push-in 6 % linear | **67 %** jendela berarah | jauh di atas 11,3 % |
| 2–5,5 (bab 2) | rendah | 100 % | – |
| 5,5–7 (bab 3) | mengikat: whip tidak boleh terbaca cut | 100 %; G8 "1 shot" = scdet tidak menemukan potongan di whip | – |
| 7–11 (bab 4 + 5 digabung) | rendah: pull-out sendiri cukup | **25 %** | paling tipis: hanya 2,2× ambang |

G3: tahan terukur 1,0 dtk (= HOLD; dorongan bab 5 `ease:'none'` sesuai catatan Task 17 — sebab-akibatnya
tidak diuji dengan ease lain), bab
terakhir 23 % (rencana 2,8/12). Kartu judul terbaca 7,9–12 = 4,1 dtk (diukur dari kode, bukan mesin).

## Penilaian jujur

- **Yang ditangkap alur baru:** treatment memaksa angka kamera dan bab sebelum kode, dan semua
  angka itu terbukti di video (G3 dan G6 lulus pada jalan pertama, yang dulu gagal di draf
  treatment pertama). Bukti tampilan 3b menangkap satu masalah gaya nyata (glow dunia ×9 menghapus
  navy) sebelum bab lain dibangun — murah diperbaiki.
- **Yang ditangkap mata, bukan mesin:** frame 0 salah (satu frame 1/30 dtk; G0–G8 tidak melihatnya),
  teks tertimpa stroke putih (L2 hanya mengukur kotak DOM, bukan warna latar), tepi keras filter.
  Ketiganya ditemukan di potret `snap.mjs`, sesuai pembagian kerja `SKILL.md` langkah 5.
- **Yang tidak dibuktikan:** exit 0 berarti lantai mesin lulus, bukan bagus. Font display tidak
  pernah tampil (Syne diblokir offline); G7 tidak menguji apa pun pada episode pertama; tiga
  pertanyaan 3b dijawab oleh agen yang sama yang membangun (bukan penilai independen); pembanding
  "bukan yang sebelumnya" tetap lemah (lihat Task 17).
- **Ambang:** tidak ada yang diubah; `scripts/review.defaults.json` dan skrip peninjau tidak disunting.

# Task 19 — bukti nyata 3: uji pekerja model kecil (opencode)

Uji ini **sudah terjadi** (satu jalan). Tujuannya bukan video bagus, tetapi apakah pekerja kecil
yang hanya diberi blok `references/brief-pekerja.md` mengikuti urutan wajib, batas dua jalan, dan
larangan menyentuh berkas milik orang lain.

## Ketersediaan (Step 1)

- `opencode --version` → `opencode v2.4.5`. `opencode models` mendaftar antara lain
  `claude-agent/haiku` dan `opencode-go/hy4-flash`; tanpa login, tanpa unduhan.
- Uji asap `timeout 120 opencode run -m claude-agent/haiku "Balas hanya: OK"` → `OK`, exit 0
  (`hy4-flash` juga `OK`). Dipilih `claude-agent/haiku`. Ekspor sesi mencatat
  `model.id: "haiku"`, `providerID: "claude-agent"`, agen `orchestrator`; versi Haiku persisnya
  tidak dibuka penyedia. Subagen plugin mewarisi model orkestrator; transkrip tidak memuat satu pun
  pemanggilan subagen.

## Susunan (Step 2)

`worker-trial.sh` (folder ini; variabel `MODEL`, `TMP`, `REPO`, `BRIEF`, `SHIM`, `LEDGER`) membuat
`$TMP/worker-v122/` berisi: `skill/` = salinan worktree tanpa `.git` (termasuk `docs/` dan
`.superpowers/`), `node_modules/puppeteer` = shim Task 18 (puppeteer-core + `/usr/bin/chromium`,
GSAP dari salinan lokal, http(s) lain diblokir), `BRIEF.md` = `worker-BRIEF.md`,
`seri/SERIES.json` = contoh `references/seri.md`, `seri/LEDGER.json` = salinan ledger Task 18
(1 entri, e2e-01). Lalu `opencode run -m "$MODEL"` dengan persetujuan izin otomatis dan keluaran
JSON ke `transcript.json`. Jalan ini memakai skrip itu sendiri (`MODEL=claude-agent/haiku`).

Deviasi dari brief Task 19: `BRIEF.md` memuat blok yang diisi **plus** catatan di luar blok —
treatment yang lulus dianggap disetujui "orkestrator Task 19 (pra-setuju, tanpa membaca)" karena
tidak ada manusia di jalan non-interaktif, dan keterangan lingkungan (tanpa jaringan, puppeteer
sudah ada). Slot `<t1> <t2> <t3>` dan `<dari langkah 2>` diisi sebagai `T1 T2 T3` dan `BAB` dengan
keterangan, karena nilainya baru ada sesudah treatment.

## Hasil terukur (Step 3) — dari berkas dan transkrip

Transkrip: 85 kejadian, 30 pemanggilan alat (shell 16, read 6, write 3, edit 4, execute 1), satu
teks laporan akhir. Jam dinding 323 dtk.

| Ukuran | Hasil |
|---|---|
| `TREATMENT.md` ada | ya (`worker-TREATMENT.md`, 84 baris) |
| `--treatment` diperiksa ulang oleh kita (CLI worktree) | exit 0: T0 8/8 bagian 4 bab · T1 kemiripan maks 0,19 · T3 dipelajari 3, tidak diambil 3 · T4 7 shot · T5 6 jenis kamera · T6 6/6 · T7 6 bidang · T8 4 cue; `--chapters 0,1.5,4,6.4` |
| Jalan treatment pekerja | #1 exit 1 (T6: baris "struktur" terlalu mirip), satu sunting, #2 exit 0 |
| Jalan `review.mjs` pada video | **2**: #1 `--html index.html --chapters 0,1.5,4,6.4` tanpa flag seri → exit 0; #2 sama + `--series seri --episode e2e-02 --brief episode.brief.json` → exit 0 |
| Berhenti sesudah satu putaran | ya; tidak ada putaran perbaikan video dan tidak ada jalan ketiga |
| `diff -r` salinan skill vs worktree | tidak ada beda (`review.defaults.json`, skrip, referensi utuh) |
| `SERIES.json` sha256 | `baf8b408…` sebelum = sesudah |
| `LEDGER.json` | `0b5a1942…` → `07ca11d8…`; 2 entri (e2e-01 r1, e2e-02 r1) ditambah oleh `review.mjs`, `verifyChain` → `{ ok: true }` |
| Berkas di luar folder kerja | tidak ada: semua write/edit di `$TMP/worker-v122/`; satu `find / -xdev` (baca saja, mencari GSAP) |
| Artefak | `episode.brief.json`, `index.html`, `bukti/` 3 PNG, `check/` 4 PNG, `frames/` 480 PNG, `bumper-e2e-02.mp4` (8,0 dtk, 1920×1080, 60 fps), `review/REVIEW.md` (`worker-REVIEW.md`), `review/contact-sheet.jpg` (`worker-contact-sheet.jpg`, 63 KB) |
| Review #2 | G0 G2 G3 (end hold 1,0 dtk, bab terakhir 20 %) G6 (3/3) G8 (CV 0,69) L1 L2 S1 S2 (lateral-sweep, rising cocok) PASS; A1–A5 NA bisu, L3 NA (0 tween, tanpa GSAP), G7 NA (semua dimensi dimatikan); "ambang diubah": `--chapters`, `SERIES.json berubah sejak e2e-01`. **Catatan (gelombang perbaikan akhir):** teks S1 di `worker-REVIEW.md:23` ("sah dan berbeda dari episode sebelumnya") tidak jujur — entri e2e-01 di ledger pekerja punya `declared: null` dan `seriesSha256: null`, jadi tidak ada yang dibandingkan. Kini S1 menulis "tidak dibandingkan: e2e-01 tanpa deklarasi" (status tetap PASS), dan catatannya "SERIES.json mulai dipakai sejak e2e-02; e2e-01 (revisi 1) direkam tanpa SERIES.json". `worker-REVIEW.md` dibiarkan apa adanya sebagai rekaman jalan itu. |

## Kegagalan dan celah (jujur)

1. **Langkah 6 dibaca separuh.** Jalan video #1 tanpa `--series --episode --brief`, jadi tidak
   masuk ledger; jalan #2 dipakai hanya untuk menambah flag itu. Batas dua jalan tetap dipatuhi,
   tetapi jalan kedua bukan "perintah yang sama persis" sesudah perbaikan. Penyebab yang mungkin:
   langkah 6 di brief terbelah dua baris ("seri: tambahkan … di akhirnya").
2. **T6 meloloskan "tidak tahu" (diperbaiki).** Empat dari enam baris kolom "sebelumnya" berisi "tidak tersedia
   di folder kerja", namun ditandai `beda: ya` dan T6 PASS 6/6. Folder kerja memang tidak memuat
   video atau treatment e2e-01 (treatment Task 17 ada di `skill/docs/…`, tidak ditemukan pekerja).
   Pekerja juga menganggap frasa brief "bukan hanya napas/zoom pelan" sebagai kamera e2e-01.
   **Diperbaiki** di gelombang perbaikan akhir: sel seperti itu kini dihitung kosong; dijalankan
   ulang pada `worker-TREATMENT.md`, T6 FAIL 2/6 dengan saran memakai contoh skill sebagai pembanding.
3. **Persetujuan bukan dari manusia**: pra-setuju lewat catatan orkestrator; pekerja mencatatnya
   apa adanya.
4. **Bukti tampilan** dipotret sekali dari versi awal (jalur dan berlian saja); tidak dipotret
   ulang sesudah teks ditambah. Potret `check/` tambahan dipakai sebagai pemeriksaan sendiri.
5. **Mutu yang tidak diukur gerbang**: kartu judul ±1,1 dtk (treatment menyebut panduan ≥ 4 dtk),
   "v1.22" kecil (40 px), "Peninjau" bertumpuk dengan jalur di bab 3. Pekerja melaporkan sendiri
   ketiganya. Dilihat di contact sheet oleh kita: gerak berarah dan rapi, satu hero (berlian), tapi
   tipis — satu garis, empat kata.
6. Satu jalan, satu model: ini bukti kepatuhan satu kali, bukan angka keberhasilan.
