# Desain: hasil e2e yang bagus, tidak monoton, anti-slop (Bang Motion v1.21–v1.23)

Status: DRAF untuk disetujui (revisi 2). Belum ada kode.
Berkas ini awalnya hanya "gerbang review + variasi" (pilihan C); lingkupnya diperluas
user dengan empat repo rujukan. Nama berkas dipertahankan.

## 1. Maksud dan alasan

User ingin bang-motion menghasilkan video yang **bagus dari satu kali jalan (e2e)**,
**tidak perlu di-tuning berulang**, **tidak monoton**, dan **anti-slop**.

Keluhan awal: (1) verifikasi akhir minim, (2) gaya visual kadang monoton dan kurang
kreatif. Bukti dari `content-claude/RustJunior` (10 episode, kebanyakan dikerjakan
opencode dengan model kecil):

- `lib.js` identik di ep01–ep10; `SERIES-STYLE.md` mengunci 7 komposisi + peran bab;
  brief pekerja: "salin pola ep03". Keseragaman itu diminta, dan bang-motion dipakai
  sebagai daftar periksa, bukan mesin kreatif.
- Pekerja kecil patuh pada skrip yang gagal/lulus (`npm run check`), tetapi melewati
  prosa panjang (hanya membaca §3, 4, 7, 9 dari ringkasan).
- Verifikasi akhir mereka: `check` + potret titik tengah. Tidak ada pengukuran gerak,
  frame mati, end hold, suara, atau kemiripan dengan episode sebelumnya.
- bang-motion tidak punya konsep "seri" dan menyerahkan suara ke user.

**Akar masalah "tuning berulang":** pekerjaan mahal (kode, render) dimulai sebelum idenya
diuji, dan sesudahnya tidak ada penutup yang mengukur. Maka tiga hal sekaligus:
**cegah di depan** (treatment + bukti tampilan), **ukur di belakang** (peninjau berskrip),
**batasi putaran** (satu putaran perbaikan, lalu lapor jujur).

**Alasan satu kalimat:** pekerja kecil patuh pada skrip yang memblokir penyerahan dan
mengabaikan prosa, jadi aturan penting harus berupa pengukuran atau pemeriksa struktur
yang keluar dengan kode lulus/gagal.

## 2. Sumber rujukan dan lisensi

| Repo | Lisensi | Yang diterapkan ulang |
|---|---|---|
| Tejashmakwana/motionmaxxing | Apache-2.0 | gerbang G0–G5 berskrip, laporan jujur (`NOTE.md`), memori selera |
| nexu-io/motion-anything | Apache-2.0 | anggaran restraint, `avoid_when` per teknik, token durasi/easing, definisi selesai |
| lemomo-ai/lemo-opuscar | **khusus (LemoLab)**, bahan berlisensi campur | **metode saja**, dengan kata-kata kami: treatment-first, 3 kandidat, benchmark, "bukan demo lagi", satu putaran perbaikan, aturan waktu baca, pacing, kegagalan umum |
| Leonxlnx/earshot (+ skill `real-sound`) | MIT | profil suara film launch terukur; CLI dipakai **opsional** |

Aturan: **tidak ada teks, kode, gaya, atau prompt gaya yang disalin** dari lemo-opuscar
(lisensinya khusus); dari repo lain pun yang diambil adalah ide yang ditulis ulang.
Kredit di CHANGELOG dan bagian "Terinspirasi dari" di README. Repo yang dibaca tersimpan
di scratchpad dan **bukan** bagian repo ini.

## 3. Tujuan, bukan-tujuan, anti-tujuan

**Tujuan**
- T1. `node scripts/review.mjs` mengukur MP4 (gambar **dan** suara) dan keluar dengan
  kode lulus/gagal, untuk engine apa pun (starter bang-motion, HyperFrames, Remotion,
  hasil `export-frames.mjs`).
- T2. Laporan jujur: **diukur** / **dinilai dengan mata** / **tidak diukur**.
- T3. **Lapisan sutradara**: `TREATMENT.md` wajib sebelum kode (semua jenis, termasuk
  explainer), diperiksa strukturnya oleh skrip; bukti tampilan sebelum membangun semua;
  satu putaran perbaikan setelah review.
- T4. **Anti-slop**: daftar slop konkret dengan pemeriksa bila bisa diukur; anggaran
  restraint dan `avoid_when` pada tiap teknik.
- T5. **Variasi antar-episode** (sidik jari terukur + `LEDGER.json`) dan **mode seri**
  (identitas tetap, slot variabel wajib berbeda).
- T6. **Panduan suara** + gerbang audio terukur dengan ffmpeg (tanpa memasang apa pun).
- T7. **Templat brief pekerja** untuk orkestrator yang mendelegasikan ke model kecil.

**Bukan-tujuan**
- Tidak menilai selera dengan satu skor. Lulus = lantai, bukan vonis kualitas.
- Tidak memperbaiki otomatis; skrip melapor, pekerja memperbaiki.
- Tidak mengubah kontrak `window.OPENER`, starter, jalur AE/handoff.
- Tidak menambah dependensi wajib selain Node + ffmpeg/ffprobe (yang sudah dibutuhkan).
  Tanpa Python. `puppeteer` tetap opsional.
- Tidak membundel earshot, tidak mengimpor 403 recipe motion-anything, tidak membawa
  gaya/film lemo-opuscar, tidak membuat generator suara sendiri.
- Tidak mengunduh apa pun tanpa izin eksplisit user (earshot, model dengar, dll.).

**Anti-tujuan (gagal walau teknis jalan)**
- Gerbang lulus pada video buruk **tanpa** menyebut apa yang tidak diukur.
- Gerbang yang mudah dikelabui (getaran kecil agar "ada gerak kamera"; senyap palsu).
- Pekerja menyunting ambang, `LEDGER.json`, atau `SERIES.json` agar lulus.
- Treatment diisi formalitas: tiga kandidat yang sebenarnya satu ide dengan nama beda.
- "Bukan yang sebelumnya" menjadi pembenaran menyalin dengan kosmetik.
- Loop tuning tak berujung: pekerja mengulang review tanpa batas.

## 4. Kendala

- Linux/macOS/Windows; Node ≥ 18; ffmpeg dengan filter `freezedetect`, `blackdetect`,
  `scdet`, `ebur128`, `silencedetect`.
- Keluaran skrip berbahasa Indonesia, satu baris per gerbang, dengan **kode keluar**:
  `0` lulus, `1` ada gagal, `2` tidak bisa mengukur (bukan lulus).
- Pesan gagal memuat **apa yang harus dilakukan**, bukan hanya angka.
- Ambang awal adalah tebakan terinformasi; **dikalibrasi** sebelum rilis (§8).
- Bahasa dokumen skill: Indonesia, sama dengan yang sudah ada.

## 5. Pendekatan yang dipertimbangkan

| | Isi | Kelebihan | Kekurangan |
|---|---|---|---|
| A | Teks saja | Murah | prosa dilewati pekerja kecil |
| B | Skrip peninjau saja | Dipatuhi pekerja kecil | tidak mencegah ide lemah dan tuning di depan |
| **C+ (dipilih)** | B + sutradara + anti-slop + variasi/seri + suara terukur + brief | Mencegah di depan, mengukur di belakang | Terbesar; dibagi tiga rilis |

User memilih C, lalu memperluasnya dengan empat repo rujukan, dan memilih untuk suara:
**ukur + panduan** (bukan integrasi earshot penuh).

## 6. Desain

### 6.1 Peninjau `scripts/review.mjs` (v1.21.0)

```
node scripts/review.mjs <video.mp4> [--html index.html] [--chapters 0,31,70,...]
     [--audio none|optional|required] [--end-hold-max 1.4]
     [--allow-silence 12.0-13.5] [--out review/] [--json]
```

Alur: `ffprobe` → satu lintasan `ffmpeg` untuk freeze/black/scene/loudness/silence →
deret frame abu-abu 96×54 ±5 fps untuk perhitungan gerak di Node. Tidak merender ulang
halaman.

**Gambar**

| Kode | Mengukur | Gagal bila (nilai awal) |
|---|---|---|
| G0 | berkas ada, terdekode, resolusi/fps/durasi sesuai, tidak hitam penuh | salah satu tidak terpenuhi |
| G2 | frame mati: freeze beruntun terpanjang (di luar end hold) | > 0,8 dtk |
| G3 | end hold di ekor; bab terakhir | di luar 0,6–1,4 dtk; atau > 25 % durasi |
| G6 | **gerak kamera nyata per bab** (translasi + skala global; menolak osilasi "napas") | ≥ setengah bab napas/diam |
| G8 | ritme: sebaran panjang shot dan energi gerak | koefisien variasi < nilai kalibrasi |

**Suara** (hanya ffmpeg; default `--audio optional`: tanpa jalur audio → "TIDAK DIUKUR:
video bisu", bukan gagal; `required` → gagal)

| Kode | Mengukur | Gagal bila (nilai awal) |
|---|---|---|
| A1 | loudness terintegrasi (`ebur128`) | di luar −16…−12 LUFS (target −14) |
| A2 | true peak | > 0 dBTP gagal; > −1 dBTP peringatan |
| A3 | suara pertama | > 0,5 dtk (kecuali `--allow-silence` di awal) |
| A4 | lubang senyap tak disengaja (`silencedetect`) | > 1,5 dtk di luar `--allow-silence` |
| A5 | akhir: 3 dtk terakhir mencapai level tubuh, fade pendek | ekor > 2,5 dtk fade atau jatuh > 6 LU |

Angka A1–A5 dikalibrasi pada korpus nyata (`references/review.md`); profil earshot hanya orientasi
(tidak dipakai sebagai ambang, §6.5); film cerita dengan hening disengaja memakai `--allow-silence`.

**Halaman** (hanya bila `--html`)

| Kode | Mengukur | Keluaran |
|---|---|---|
| L1 | `Math.random`, `Date.now`, `setTimeout`, animasi CSS | peringatan keras (gagal untuk starter bang-motion) |
| L3 | keseragaman timing: bagian tween yang memakai pasangan (durasi, ease) paling umum | peringatan bila > 60 % ("semua 0,5 s ease-out") |
| L2 | teks terpotong / < 0,04 H (butuh puppeteer + kontrak `OPENER`/`__seek`) | opsional; "tidak diukur" bila syarat tak ada |

**Keluaran** (`--out`): `contact-sheet.jpg` (awal/tengah/akhir tiap bab + titik potong),
`review.json`, `REVIEW.md` dengan tiga blok tetap:

```
DIUKUR        G0 PASS · G2 PASS · G3 FAIL (3,1 dtk) · G6 FAIL · A1 PASS (−14,2 LUFS)
DINILAI MATA  G1 teks terbaca · G4 satu hero per frame → lihat contact-sheet.jpg
TIDAK DIUKUR  teks di canvas/WebGL; selaras suara↔gambar; selera
```

Blok "dinilai mata" wajib diisi satu kalimat per frame contact-sheet.

### 6.2 Lapisan sutradara (v1.22.0)

**`TREATMENT.md` wajib sebelum kode**, untuk opener maupun explainer (menggantikan
"tulis rundown" yang kini hanya tabel `detik | adegan | kalimat | visual`; rundown
menjadi bagian dari treatment). Isi tetap:

1. **Tiga kandidat struktur** (opener: sudah ada di `opener-konsep.md`; explainer:
   metafora visual keseluruhan + perangkat tiap bab), satu dipilih beserta alasan.
2. **Logline dan busur** (pembuka → belok → akhir).
3. **Benchmark**: apa yang dipelajari / apa yang TIDAK diambil.
4. **Daftar shot**: ukuran shot, gerak kamera, durasi, dan **mengapa**.
5. **Cue map**: ritme gambar dan suara per bagian (ambience / foley / musik / hening).
6. **Bukan yang sebelumnya**: tabel enam aspek (struktur, pembuka, shot khas, jalur
   kamera, bentuk suara, penutup) dibandingkan dengan episode/video sebelumnya dan
   contoh skill; **minimal 4 dari 6 berbeda**.
7. **Sidik jari struktur** (dipakai G7, §6.4).

**`scripts/review.mjs --treatment TREATMENT.md`** memeriksa struktur: tiga kandidat
ada dan bukan salinan satu sama lain (kemiripan teks), benchmark ada keduanya,
daftar shot ≥ jumlah bab dengan kolom alasan terisi, tabel "bukan yang sebelumnya"
terisi dengan ≥ 4 beda, ada paling sedikit empat jenis gerak kamera (kecuali dinyatakan
alasannya). Ini memeriksa bentuk, bukan mutu ide; mutu tetap dinilai mata.

**Bukti tampilan sebelum membangun semuanya:** render tiga frame gaya (satu
shot khas) dengan `snap.mjs`, nilai dengan mata terhadap style brief, baru lanjut.
Menggantikan "tahap bangun dulu, lihat belakangan".

**Satu putaran perbaikan:** setelah review pertama, perbaiki **semua** temuan sekaligus,
jalankan review sekali lagi. Bila masih gagal, **berhenti dan lapor** (dengan
`REVIEW.md`) alih-alih mengulang tanpa batas; sisa temuan diserahkan ke user dengan
jujur. Batas dua kali jalan review untuk pekerja (§6.6).

**Aturan pacing** (ditulis ulang dengan kata kami): subtitle/teks ditahan sedikitnya
waktu baca (≈ huruf ÷ 15 + 1,5 dtk), kartu judul ≥ 4 dtk, tempo bervariasi dengan
satu percepatan dan satu napas.

### 6.3 Anti-slop (v1.22.0)

Bukan berkas baru yang tumpang tindih: **memperluas `references/anti-ppt.md`** dengan
bagian "Slop" dan tabel detektor; `techniques.md` mendapat `avoid_when` + anggaran
tiap teknik (terinspirasi motion-anything).

Daftar slop (draf; diselesaikan setelah mengaudit korpus):
- semua elemen masuk dengan efek yang sama (geser-naik + fade) dan durasi/ease seragam;
- transisi default (fade/hard cut) di setiap batas;
- judul tengah + subjudul di atas gradien ungu/biru, kartu kaca, emoji sebagai ikon;
- layar padat teks; lebih dari satu "hero" per frame;
- kamera hanya "napas" tanpa gerak berarah; atau tanpa kamera sama sekali;
- ujung film membeku lama; suara menutup tiba-tiba atau tanpa hening yang disengaja;
- salinan komposisi episode sebelumnya dengan kosmetik.

Detektor yang terukur: G6 (kamera), G2/G3 (frame/akhir), G8 (ritme), L3 (timing
seragam), G7 (kemiripan antar-episode), A1–A5 (suara). Sisanya "dinilai mata" dengan
butir di checklist yang ditandai.

**Anggaran restraint** (video, bukan UI): ≤ 1 momen perayaan/penekanan terbesar per
adegan; ≤ 3 entrance bersamaan, sisanya digilir; tidak ada loop yang bersaing;
satu "shot khas" saja yang memakai efek termahal. Tiap teknik di `techniques.md`
mendapat dua baris: `Pakai bila` dan `Jangan bila`.

### 6.4 Variasi, `LEDGER.json`, mode seri (v1.22.0)

- Setiap review dengan `--series <dir> --episode <id>` menghitung **sidik jari**:
  histogram panjang shot, profil energi gerak per bab, jumlah per jenis gerak kamera
  (sapuan, zoom, diam, napas), palet dominan per bab, hash persepsi frame awal bab,
  bentuk kurva loudness.
- Disimpan di `<series>/LEDGER.json` (append-only, entri berantai hash).
- **G7** membandingkan dengan N episode terakhir (default 3) pada dimensi **variabel**;
  gagal bila ≥ K dimensi di atas ambang. Dimensi **identitas** tidak dibandingkan.
- Sidik jari yang dideklarasikan di `episode.brief.json` dicek terhadap yang terukur.

`SERIES.json`:

```json
{
  "identity": ["palette", "font", "grid", "wordmark", "end-card"],
  "variable": {
    "opening-device": ["cold-open-claim", "object-in-motion", "question-on-screen"],
    "camera-signature": ["push-in", "lateral-sweep", "orbit", "cut-rhythm-only"],
    "hero-moment": [],
    "pacing-curve": ["flat", "rising", "two-peaks"],
    "transition-set": [],
    "sound-shape": ["music-led", "foley-led", "silence-then-drop"]
  },
  "min-different-from-last": 3
}
```

Bila user tidak meminta seri, mode seri tidak berlaku; yang berlaku hanya aturan
"berbeda dari sebelumnya".

### 6.5 Panduan suara (v1.23.0)

`references/suara.md` (pendek, bergaya resep):
- Musik memimpin (pilih trek dulu, tempatkan reveal/logo di ketukan kuat); 2–5 efek
  per film yang dipimpin musik; tiap suara punya penyebab di layar; palet bahan
  tunggal; sedikitnya satu hening yang disengaja sebelum belokan; suara masuk lebih
  awal/keluar lebih lambat sebagai transisi sesekali.
- Cue map ditulis di `TREATMENT.md` (§6.2) dan dipakai menempatkan suara.
- Penyerahan: naskah VO dan peta cue bila suara akan dibuat user; nyatakan jujur bahwa
  selaras suara↔gambar **tidak** diukur oleh peninjau.
- **earshot (opsional, tidak dibundel):** satu bagian pendek menjelaskan bahwa bila
  user sudah memasangnya, `earshot make "..." -o` dapat membuat efek, dan
  `earshot timeline <file> --video <v>` / `earshot critique` dapat memeriksa selaras
  dan profil. Memasangnya (Python + ±350 MB, model dengar ±2,2 GB) **butuh izin
  eksplisit user** dan tidak pernah menjadi syarat gerbang.

**Catatan hasil (v1.23.0):**
- **Status uji earshot:** uji earshot dijalankan satu kali di satu mesin pada 2026-12-06 dengan izin
  eksplisit user. `critique`: ep04 launch-grade 21/23, ep10 launch-grade 21/23, oltify needs work
  15/23. `timeline` ep02: 67% cue dalam ±40 ms (peluang acak 48%), 89% dalam ±100 ms (peluang acak
  86%). earshot adalah telinga kedua opsional, **bukan gerbang**, bukan sumber ambang; satu jalan di
  satu mesin (`docs/superpowers/proof/v1.23/earshot-trial.md`). Profil angkanya juga **tidak** dipakai sebagai ambang
  (koreksi atas kalimat lama di bagian gerbang suara yang menyebut A1–A5 berasal dari profil earshot: angka A1–A5
  adalah kalibrasi korpus sendiri, `references/review.md`).
- **A6 (hening terencana) dan A7 (suara yang dijanjikan hadir)** hanya memeriksa **kehadiran**,
  tidak pernah selaras suara↔gambar (tetap TIDAK DIUKUR). A6 menghitung jeda bicara VO juga
  (penempatan acak lolos ±50%), A7 bisa lolos dengan musik latar walau efeknya hilang. Severity
  A6, A7, dan S2 `warn`. Kalibrasi pada tiga episode RustJunior menurunkan `a6.minDipLu` dari 10
  ke 8,1 LU (positif terendah 9,1; negatif tertinggi 7,1); tidak ada yang didengar.

### 6.6 Templat brief pekerja (`references/brief-pekerja.md`, v1.22.0)

Satu halaman untuk ditempel orkestrator ke pekerja model kecil: (1) tujuan;
(2) identitas boleh disalin vs slot variabel wajib berbeda; (3) urutan wajib:
TREATMENT → bukti tampilan → bangun → `review.mjs` → **satu** putaran perbaikan →
`review.mjs` sekali lagi; (4) berhenti dan lapor bila masih gagal, tempel
`REVIEW.md`; (5) dilarang menyunting ambang, `LEDGER.json`, `SERIES.json`.

### 6.7 Perubahan di SKILL.md

- Alur kerja: langkah baru "Treatment" (menggantikan "tulis rundown"), "Bukti
  tampilan", dan "Gerbang review (wajib)" sebelum menyerahkan; `REVIEW.md` disalin
  ke pesan penutup.
- Checklist: butir yang kini terukur diganti rujukan satu baris; butir yang dinilai
  mata tetap dan ditandai.
- Bagian pendek tentang mode seri dan suara dengan rujukan ke referensi.
- Versi: 1.21.0, 1.22.0, 1.23.0, 1.24.0.

## 7. Anti-curang

- Ambang ada di `scripts/review.defaults.json` di dalam skill, di luar folder kerja
  pekerja; CLI hanya mengizinkan `--end-hold-max`, `--allow-silence`, `--audio`, `--camera off` dan
  **mencatat** perubahan di `REVIEW.md` ("ambang diubah: ...").
- G6 butuh akumulasi gerak searah, bukan amplitudo sesaat.
- `--allow-silence` dihitung: > 20 % durasi senyap yang diizinkan → peringatan.
- `LEDGER.json` append-only dengan hash berantai.
- Pemeriksa treatment membandingkan teks tiga kandidat; terlalu mirip → gagal.

## 8. Pengujian dan kalibrasi

- **Uji sintetis** (ffmpeg membuat klip): hitam, beku di tengah, end hold 3 dtk, hanya
  napas, sapuan nyata, dua klip hampir sama (G7), audio terlalu pelan/keras/clipping,
  senyap di tengah, mulai terlambat, treatment dengan tiga kandidat identik.
  Tiap gerbang gagal pada klip buruknya dan lulus pada klip baiknya.
- **Korpus kalibrasi:** `content-claude/RustJunior/ep*/video/out/final.mp4` (monoton)
  vs video dari starter bang-motion dan keluaran HyperFrames/Remotion kita. Ambang
  diatur supaya ep monoton **gagal G6/G7 dengan alasan yang benar**. Hasil dicatat di
  `references/review.md`.
- **Uji pekerja kecil** (tahap 2): satu episode nyata lewat `brief-pekerja.md` dengan
  model kecil; ukur apakah ia menulis treatment, menjalankan review, dan berhenti
  setelah satu putaran.

## 9. Tahapan rilis

1. **v1.21.0 — peninjau:** G0, G2, G3, G6, G8, A1–A5, L1, L3, contact
   sheet, `REVIEW.md`, uji sintetis, kalibrasi, wiring SKILL.md.
2. **v1.22.0 — selesai (v1.22.0) — sutradara + anti-slop + variasi:** `TREATMENT.md` + pemeriksa, bukti
   tampilan, satu putaran perbaikan, bagian slop di `anti-ppt.md`, `avoid_when` di
   `techniques.md`, G7, `LEDGER.json`, `SERIES.json`, `seri.md`, `brief-pekerja.md`,
   uji pekerja kecil.
3. **v1.23.0 — selesai (v1.23.0) — panduan suara:** `suara.md`, cue map di treatment (T8/T9),
   video + `--treatment` (bab dan hening dari treatment), A6/A7 (warn, kehadiran saja), S2
   `silence-then-drop`, catatan earshot opsional (uji earshot dijalankan satu kali di satu mesin,
   bukan gerbang).

Tiap rilis lewat siklus rencana → implementasi sendiri.

## 10. Keputusan saya (user boleh koreksi)

- Hanya Node + ffmpeg, tanpa Python; keluaran Indonesia; kode keluar 0/1/2.
- Nama berkas: `scripts/review.mjs`, `review.defaults.json`, `SERIES.json`,
  `LEDGER.json`, `episode.brief.json`, `TREATMENT.md`.
- Ambang awal, N=3 episode, "≥ 4 dari 6 berbeda", batas 2 kali review: tebakan
  terinformasi, bukan fakta.
- Tabel anti-slop memperluas `anti-ppt.md`, tidak membuat berkas baru.
- Urutan tiga rilis adalah keputusan saya.
- Dokumen ini belum di-commit (menunggu persetujuan dan perintah commit user).

## 11. Diserahkan ke pembangun

- Algoritma tepat estimasi gerak global dari frame 96×54 dan pemisahan "napas".
- Deteksi batas bab bila `--chapters` tidak diberikan.
- Bobot dan ambang akhir G7, L3, A1–A5 setelah kalibrasi.
- Format tepat `episode.brief.json`, hash-chain `LEDGER.json`, dan heuristik kemiripan
  teks untuk pemeriksa treatment.
- Daftar slop final setelah audit korpus.
- Apakah L2 (DOM) masuk v1.21.0 atau digeser. **L2 digeser ke v1.22.0.**

### Keputusan yang diambil saat membangun v1.22.0

Sudah diputuskan dan dikunci di kode, `review.defaults.json`, dan uji; angka kalibrasi di
`references/review.md` bagian (d) dan (e).

- **Kemiripan teks treatment = koefisien overlap kata isi, ambang 0,6** (`treatment.maxCandidateSimilarity`).
  Alasan: murah, deterministik, tanpa model, dan menangkap "ganti kata bendanya saja" yang
  dimaksud T1/T6.
- **`LEDGER.json` berformat `bang-motion-ledger/1`, rantai hash dengan kanonisasi `canonicalJson`**
  (kunci objek diurut rekursif, hash = sha256 UTF-8). Alasan: hash harus sama di mesin mana pun
  agar penghapusan atau penyuntingan riwayat terdeteksi.
- **`episode.brief.json`: `{"episode", "declared": {<aspek variable>: nilai}}`**, semua aspek
  `variable` dari `SERIES.json` wajib diisi. Alasan: menutup jalan pintas menurunkan syarat S1 dengan
  mendeklarasikan lebih sedikit.
- **G7 punya enam dimensi (shots, energy, camera, palette, layout, loudness) yang dipetakan ke aspek
  `SERIES.json` (`transition-set`, `pacing-curve`, `camera-signature`, `palette`, `grid`,
  `sound-shape`); dimensi yang aspeknya `identity` tidak dibandingkan.** Hasil kalibrasi jujur:
  hanya palette (0,014) dan layout (0,044) yang aktif; keempat lainnya dimatikan karena tidak
  memisahkan kelompok pada korpus. Severity **`warn`**. G7 menangkap video kembar/hampir kembar,
  **bukan** monoton gaya; pertahanan monoton adalah T6 + S1/S2. Mode seri dengan palette+grid
  sebagai identitas membuat G7 `NA`.
- **L2 memakai `minTextFrac` 0,0278 (bukan 0,04 H) dan severity `warn`.** Alasan: 0,0278 × tinggi
  adalah lantai 30 px SKILL pada 1080p; pada kalibrasi ketujuh starter 26 dari 30 temuan unik adalah
  salah-positif bersebab jelas (teks transit, angka dekor, placeholder), jadi tidak layak `fail`.
- **G6 aturan dua bab:** bab diam menggagalkan hanya bila ≥ 50% bab **dan** ≥ min(2, n) bab;
  ekor end hold dikeluarkan dari G6. Alasan: end hold 1 dtk yang diminta G3 tidak boleh terbaca
  sebagai bab diam yang menggagalkan G6 (cacat v1.21).

Belum dikerjakan di v1.22.0 (ditulis supaya tidak terbaca sebagai selesai): earshot **tidak**
dijalankan (menunggu izin eksplisit user, rencana v1.23). Lompatan frame 0 pada
`starter-opener.html` (dan pola sama di explainer) diperbaiki di gelombang perbaikan akhir. T6 dulu meloloskan sel "tidak tersedia";
diperbaiki di gelombang perbaikan akhir v1.22.0 (sel tanpa pengetahuan nyata dihitung kosong).
