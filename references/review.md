# Review — gerbang terukur `scripts/review.mjs`

Peninjau video bang-motion: mengukur apa yang bisa diukur mesin (gambar, gerak, suara, kode
halaman), lalu menyerahkan sisanya ke mata lewat `contact-sheet.jpg`. Dokumen ini berisi
(a) cara pakai, (b) arti tiap gerbang dan ambang akhir, (c) hasil kalibrasi pada korpus nyata
(v1.21.0, Task 7), serta catatan render dan jawaban pertanyaan terbuka, (d) kalibrasi G7
(v1.22.0, Task 9), (e) L2 teks DOM (v1.22.0, Task 10), dan (f) bukti e2e v1.22 (Task 18).

## (a) Cara pakai

```
node scripts/review.mjs <video.mp4> [--html index.html] [--chapters 0,31,70]
     [--audio none|optional|required] [--end-hold-max 1.4] [--allow-silence 12.0-13.5[,a-b]]
     [--camera off] [--expect 1920x1080@60] [--out review/] [--json]
node scripts/review.mjs <video.mp4> --treatment TREATMENT.md [--html index.html]   # video + treatment (v1.23)
node scripts/review.mjs --treatment TREATMENT.md [--json]                          # treatment saja, tanpa video
```

- `--treatment` sendiri (tanpa video) hanya memeriksa bentuk `TREATMENT.md` (T0–T10). Bersama video
  (sejak v1.23) bab diambil dari baris `Bab:` dan hening dari cue map (keduanya dicatat di "ambang
  diubah"; `--chapters` eksplisit menang), T0–T10 ikut di laporan, dan A6/A7 menilai cue map terhadap
  suara video. Cue di luar durasi video diabaikan dan disebut di laporan.

- `--html` menambah gerbang halaman L1/L3 (kode sumber starter/proyek) dan L2 (teks DOM
  terpotong/terlalu kecil, dibuka di browser; `NA` tanpa puppeteer/Chromium, bagian (e)).
  Tanpa `--html` tidak ada baris L2 sama sekali.
- `--chapters` memberi batas bab sendiri (detik). Tanpa ini bab diambil dari potongan adegan
  (`scdet`); bila tak ada potongan, dipakai jendela sintetis 10 dtk (lihat pertanyaan f).
  `--chapters` dicatat di "ambang diubah" karena menentukan porsi bab terakhir (G3) dan penilaian
  G6 per bab. Porsi bab terakhir G3 **hanya** dinilai untuk bab dari `--chapters`; bab scdet dan
  sintetis tidak dinilai porsinya (scdet kasar pada video panjang). Bila rundown punya waktu bab,
  berikan.
- `--audio optional` (default): video bisu, atau trek audio yang senyap total (loudness
  terintegrasi ≤ −69,9 LUFS atau senyap sepanjang durasi) → A1–A7 `NA` "audio senyap (tanpa
  suara)", bukan gagal. `required` → A1 gagal dengan saran menambah suara.
- `--end-hold-max N` hanya bisa **mempersempit**: batas atas efektif = min(1,4; N). Nilai di atas
  1,4 tidak melonggarkan apa pun (tetap dicatat di "ambang diubah").
- `--allow-silence a-b`: hening yang disengaja (A3/A4 tidak menghitungnya).
- `--camera off`: video memang tanpa kamera (G6 `NA`). Dicatat di laporan sebagai perubahan.
- `--expect WxH[@fps]`: G0 juga memeriksa resolusi/fps.
- Keluaran di `--out` (default `./review/`): `REVIEW.md`, `review.json`, `contact-sheet.jpg`.
  `--json` mencetak `review.json` ke stdout. Ketiga berkas itu (dan hanya itu) dihapus di awal
  tiap run, jadi run yang berakhir `2` tidak meninggalkan laporan lama. Contact sheet memuat
  paling banyak 24 bab (dipilih merata, pertama dan terakhir selalu ada); bila contact sheet gagal
  dibuat, `REVIEW.md` mencatat "contact sheet gagal: …" dan hasil gerbang tetap ditulis.
- ffmpeg yang dihentikan sinyal (mis. SIGKILL saat memori/CPU penuh) → exit 2 dengan satu kalimat
  yang menyebut sinyalnya; jalankan ulang review sendirian.
- Kode keluar: `0` tidak ada FAIL (WARN boleh), `1` ada FAIL, `2` kesalahan pemakaian/berkas.
- Lama jalan: klip < 1 menit 5–170 dtk; episode 8–11 menit 300–330 dtk (tiga jalan paralel)
  sampai ±650 dtk saat CPU dibagi dengan proses lain. Kalibrasi tidak melewatkan satu pun.

Ambang ada di `scripts/review.defaults.json`; `severity` per gerbang menentukan apakah
pelanggaran jadi `FAIL` atau `WARN`.

## (b) Arti tiap gerbang dan ambang akhir

| Kode | Mengukur | Ambang akhir | Severity |
|---|---|---|---|
| G0 | berkas terdekode, resolusi/fps (bila `--expect`), frame hitam (`blackdetect d=0.5 pix_th=g0.pixTh`) | porsi hitam ≤ 0,5; `g0.pixTh` **0,05** (sebelumnya 0,1 tertanam di kode); fps ±0,5 | fail |
| G2 | freeze beruntun terpanjang (`freezedetect -60dB d=0.25`) di luar end hold | ≤ 0,8 dtk | **warn** (sebelumnya fail) |
| G3 | end hold di ekor; porsi bab terakhir (hanya bab dari `--chapters`) | hold 0,6–1,4 dtk (tetap fail); bab terakhir ≤ 25% | fail |
| G6 | gerak kamera berarah per bab: jendela 1 dtk dianggap berarah bila geser searah ≥ 2% bingkai atau ≥ 0,03 log-skala dengan keterarahan ≥ 0,6; bab "bergerak" bila pangsa jendela berarah ≥ `minWindowShare` | `minWindowShare` **0,113** (sebelumnya 0,2); end hold tidak dinilai (v1.22); gagal bila bab diam ≥ 50% bab **dan** ≥ min(`minStillChapters` **2**, n) bab (v1.22) | fail |
| G8 | ritme: koefisien variasi (std/mean) energi gerak per detik | CV ≥ 0,25 | **warn** (sebelumnya fail) |
| A1 | loudness terintegrasi | −16…−12 LUFS | fail |
| A2 | true peak (`ebur128=peak=true`; alat mencetaknya dalam dBFS, skala yang sama dengan dBTP) | > 0 dBFS gagal; > −1 dBFS peringatan | fail |
| A3 | suara pertama | ≤ 0,5 dtk | fail |
| A4 | lubang senyap tak disengaja | ≤ 1,5 dtk | fail |
| A5 | ekor suara: fade ≤ 2,5 dtk, jatuh ≤ 6 LU (penurunan diukur dari P90 loudness momentary − 2 LU) | lihat kiri | fail |
| A6 | hening terencana: tiap baris `hening` cue map harus beririsan dengan dip nyata (turun ≥ `a6.minDipLu` **8,1** LU selama ≥ 0,3 dtk waktu audio; toleransi 0,25 dtk). Hanya dengan `--treatment` dan cue map; menghitung jeda bicara VO juga; **tidak** menilai selaras suara↔gambar | lihat kiri; bagian (h) | **warn** (v1.23) |
| A7 | suara yang dijanjikan hadir: tiap baris musik/foley/ambience/vo cue map tidak lebih dari `a7.maxSilentShare` **0,8** senyap. Mengukur campuran: musik latar yang menyala terus meloloskannya walau efeknya hilang; **bukan** cek selaras | lihat kiri; bagian (h) | **warn** (v1.23) |
| L1 | `Math.random`, `Date.now`, `setTimeout`, `setInterval`, `@keyframes`/`animation:` di halaman | nol temuan | **fail** (v1.22; warn di v1.21) |
| L3 | keseragaman timing: porsi tween dengan pasangan (durasi, ease) terbanyak | ≤ 60% | warn |
| L2 | teks DOM pada sampel tiap 1 dtk (≤ 60): terpotong tepi panggung/wadah `overflow` > 2 px, atau ukuran terlihat < 30 px @1080 (opsional, hanya dengan `--html`) | `l2.edgePx` 2, `l2.minTextFrac` 0,0278 | **warn** (v1.22, bagian (e)) |
| G7 | variasi antar-episode (hanya dengan `--series`): jarak sidik jari ke ≤ 3 episode terakhir per dimensi; gagal bila dimensi berbeda < min(`minDifferent`, D) | hanya `palette` ≤ **0,014** dan `layout` ≤ **0,044** dinyalakan; `shots`, `energy`, `camera`, `loudness` **mati** (v1.22, bagian (d)) | **warn** (v1.22, bagian (d)) |
| T10 | pacing dalam TREATMENT.md sebelum build: pangsa bab terakhir dan tahan akhir dari baris rundown `diam … (HOLD x)`; tanpa baris itu `PASS` tanpa vonis (tak terukur) | `g3.lastChapterShareMax` **0,25**, `g3.holdMin`/`holdMax` **0,6–1,4** dtk (nilai sama dengan G3, tidak diubah); rincian di `references/treatment.md` §(2) | **warn** (v1.23) |

Yang berubah dari nilai awal: `g6.minWindowShare`, `severity.G8` dan `severity.L1` (kalibrasi
Task 7), lalu pada putaran konvergensi `severity.G2` → warn, `g0.pixTh` 0,05, porsi bab G3 hanya
untuk bab eksplisit, dan trek senyap → NA. Alasannya di bagian (c), "Putaran konvergensi".
v1.22 menambah `g6.minStillChapters` dan pemangkasan end hold di G6 (catatan di bawah).
v1.22 juga mengembalikan `severity.L1` ke `fail` setelah ketujuh starter dibersihkan ("Starter v1.22").
v1.23 menambah T10 dengan `severity` **warn** dan memakai ambang `g3` yang sudah ada (0,25 dan
0,6–1,4 dtk), tanpa mengubah angkanya.

**G6 v1.22 — ekor end hold dan aturan dua bab.** Tinjauan akhir v1.21 menemukan cacat: end hold
1 dtk yang sengaja diminta G3 membuat 2 dtk terakhir adegan penutup terbaca sebagai bab sendiri
yang diam, lalu "1 dari 2 bab diam" = 50% → FAIL. Aturan sekarang (hanya untuk G6; bab di G3,
contact sheet, dan laporan tidak berubah):

1. Rentang `[durasi − hold, durasi]` (hold dari G3) dikeluarkan: bab yang mulai di dalam hold
   dibuang, bab yang menimpanya dipotong. Bila hold menutupi seluruh video, bab tidak dipangkas
   (video diam total tetap FAIL, bukan NA).
2. Bab hasil potong yang lebih pendek dari `chapters.minLen` (3 dtk) digabung ke bab sebelumnya
   (bab pertama yang pendek digabung ke berikutnya); `perChapter` menandainya `merged: true`.
3. FAIL bila bab diam ≥ `maxStillShare` × n **dan** ≥ min(`minStillChapters`, n). Jadi 1 dari 2
   bab diam tidak otomatis FAIL; 1 dari 1, 2 dari 2, dan 2 dari 3 tetap FAIL.

Nilai G6 menambahkan "; end hold X dtk tidak dinilai" bila pemangkasan dipakai. Aturan 3 juga
berlaku tanpa hold: uji lama "sweep-then-static 2 bab (6 + 6 dtk)" kini PASS 1/2, bukan FAIL.

Verifikasi pada data nyata (sebelum = v1.21, sesudah = CLI v1.22 dijalankan ulang):

| Video | Hold (G3) | G6 v1.21 | G6 v1.22 |
|---|---|---|---|
| starter explainer-panggung + hold | 1,0 dtk | **FAIL** 1/2 (50%, 0%) | **PASS** 1/1 (41%) — sisa bab penutup 2 dtk digabung |
| starter explainer-kartun + hold | 1,2 dtk | PASS 2/2 (50%, 40%) | PASS 2/2 (50%, 46%) |
| ep02 / ep04 / ep07 / ep10 | 1,1 / 0,3 / 1,5 / 0,5 | FAIL 0/3, 0/4, 0/4, 0/5 | FAIL, pangsa per bab sama |
| ep08 | 1,7 dtk | FAIL 1/4 | FAIL 1/4 |
| content-edu 20-58-19 | 2,1 dtk | FAIL 0/9 | FAIL 0/9 |
| oltify-ad | 0,9 dtk | PASS 3/3 (…, 20%) | PASS 3/3 (…, 22%) |
| remotion idempotency-v2 | 0,8 dtk | PASS 4/4 (…, 45%) | PASS 4/4 (…, 41%) |
| remotion optiva-revamp | 2,0 dtk | PASS 4/4 (…, 36%) | PASS 4/4 (…, 56%) |

Delapan video korpus lain tidak punya end hold (pemangkasan tidak berlaku); aturan 3 dihitung
ulang dari pangsa per bab di JSON kalibrasi v1.21. Hasil: **ke-17 vonis G6 korpus tidak
berubah** — video monoton punya ≥ 3 bab diam (atau 1/1 pada opener), video bervariasi 0 bab diam.
Yang berubah hanya pangsa bab terakhir pada video ber-hold (frame hold tidak lagi ikut dinilai).

Teks G3: nilai menyebut keadaannya ("ekor tidak diam", "end hold 2,1 dtk"), saran tidak
mengulanginya ("tahan frame terakhir 0,6-1,4 dtk agar akhir terasa selesai"). Pada klip < 3 dtk
saran hanya menyebut rentang ("end hold yang diharapkan 0,6-1,4 dtk (klip hanya 2,0 dtk)"),
tanpa menuntut hold yang mungkin tak muat. G2 mencetak dua desimal bila pembulatan satu desimal
membuat nilai dan ambang tampak sama ("freeze 0,84 dtk > 0,80").

## (c) Hasil kalibrasi

### Korpus

| Kelompok | Berkas | Asal |
|---|---|---|
| monoton | RustJunior ep02, ep03, ep04, ep07, ep08, ep10 `video/out/final.mp4` (486–644 dtk, 1920×1080, bersuara) | `content-claude/RustJunior` (ep01/05/06/09 tak punya final.mp4). Dibaca saja. |
| bervariasi (starter) | starter-explainer-kartun, -jurnalisme, -panggung (aksi kontinu), -sketsa | dirender ulang untuk kalibrasi (lihat "Catatan render"); bisu |
| bervariasi (render lama) | oltify-motion-ad-delivery.mp4 (30 dtk, 9:16), Remotion `idempotency-v2.mp4` (50 dtk, 9:16), Remotion `optiva-revamp.mp4` (36 dtk) | `oltify-motion-ad/renders/`, `content-creation/remotion/out/`; bersuara |
| lain (pembanding) | starter-opener tanpa `?demo` (kerangka: hanya latar WebGL + kamera napas), starter-opener `?demo=1` (katalog delapan pintu teks di atas kamera yang hanya napas), content-edu render 20-58-19 (85 dtk, 9:16), `laravel-rust-taylor-30fps.mp4` (370 dtk) | render ulang / `content-edu/renders/` / `content-claude/Laravel-Rust/` |

Keluaran HyperFrames/Remotion dari uji handoff (`scripts/handoff/test`) tidak tersisa di mesin
(uji memakai folder sementara); dua render Remotion lama di atas dipakai sebagai gantinya.

### Tabel (berkas × gerbang × nilai × status), dengan default AKHIR

Default akhir = setelah putaran konvergensi (G2 warn, `g0.pixTh` 0,05, porsi bab G3 hanya untuk
bab eksplisit). Sebelas video pendek (starter, oltify, idempotency, optiva, content-edu, laravel)
**dijalankan ulang** dengan CLI final; enam episode 8–11 menit **dihitung ulang dari JSON jalan
sebelumnya** dengan aritmetika ambang (nilai terukur tidak berubah: hanya severity G2 dan aturan
porsi G3 yang berlaku ulang; `pix_th` yang lebih rendah hanya bisa mengurangi porsi hitam, dan
G0 episode sudah PASS). Tidak ada video korpus yang dijalankan dengan `--chapters`.

| Berkas | Kel. | G0 | G2 | G3 | G6 (pangsa jendela berarah per bab) | G8 CV | A1 LUFS | A2 true peak (dBFS) | A3 | A4 | A5 | L1 | L3 | exit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ep02 | mono | PASS | WARN 3,4 dtk | PASS hold 1,1 (porsi scdet 32% tak dinilai) | FAIL 0/3 (1,1,1%) | PASS 2,70 | PASS −14,3 | WARN −0,5 | PASS | PASS | PASS 1,5 dtk/0,1 LU | – | – | 1 |
| ep03 | mono | PASS | WARN 4,0 | FAIL ekor tak diam | FAIL 0/4 (1,0,0,1%) | PASS 2,37 | PASS −14,5 | WARN −0,6 | PASS | PASS | PASS 1,4/0,5 | – | – | 1 |
| ep04 | mono | PASS | WARN 5,0 | FAIL hold 0,3 | FAIL 0/4 (1,0,1,0%) | PASS 3,07 | PASS −14,4 | WARN −0,3 | PASS | PASS | FAIL 2,8 dtk/3,3 LU | – | – | 1 |
| ep07 | mono | PASS | WARN 5,4 | FAIL hold 1,5 | FAIL 0/4 (1,8,0,2%) | PASS 2,16 | PASS −14,2 | WARN −0,4 | PASS | PASS 1,3 | PASS 1,3/0,0 | – | – | 1 |
| ep08 | mono | PASS | WARN 5,9 | FAIL hold 1,7 | FAIL 1/4 (5,**69**,0,1%) | PASS 2,35 | PASS −14,2 | WARN −0,7 | PASS | PASS | PASS 1,9/1,6 | – | – | 1 |
| ep10 | mono | PASS | WARN 2,7 | FAIL hold 0,5 | FAIL 0/5 (1,0,0,1,1%) | PASS 2,17 | PASS −14,3 | WARN −0,6 | PASS | PASS | FAIL 2,7/2,6 | – | – | 1 |
| starter kartun (18 dtk) | var | PASS | PASS 0,3 | FAIL ekor tak diam | PASS 2/2 (50,46%) | PASS 0,99 | NA | NA | NA | NA | NA | WARN setTimeout×1 | PASS 17% | 1 |
| starter jurnalisme (18 dtk) | var | PASS | PASS 0,5 | FAIL ekor tak diam | PASS 2/2 (43,54%) | PASS 0,89 | NA | NA | NA | NA | NA | WARN setTimeout×1 | PASS 17% | 1 |
| starter panggung (12 dtk) | var | PASS | WARN 0,83 | FAIL ekor tak diam | PASS 1/1 (42%) | PASS 1,26 | NA | NA | NA | NA | NA | WARN setTimeout×1 | PASS 13% | 1 |
| starter sketsa (18 dtk, 960×540) | var | PASS | PASS 0,3 | FAIL ekor tak diam | PASS 2/2 (39,46%) | PASS 0,78 | NA | NA | NA | NA | NA | WARN setTimeout×1 | PASS 17% | 1 |
| oltify-motion-ad | var | PASS | WARN 3,0 | PASS hold 0,9 | PASS 3/3 (15,33,20%) | PASS 1,35 | FAIL −7,8 | PASS −1,1 | PASS 0,1 | PASS | FAIL 2,6 dtk/5,6 LU | – | – | 1 |
| remotion idempotency-v2 | var | PASS (hitam 0%, sebelumnya 3%) | PASS 0,7 | PASS 0,8 | PASS 4/4 (81,65,34,45%) | PASS 1,24 | FAIL −24,6 | PASS −7,1 | PASS | PASS | PASS 1,8/1,1 | – | – | 1 |
| remotion optiva-revamp | var | PASS | WARN 3,1 | FAIL hold 2,0 | PASS 4/4 sintetis (59,35,24,36%) | PASS 2,31 | FAIL −25,2 | PASS −8,6 | PASS | PASS | PASS 1,2/0,8 | – | – | 1 |
| starter opener kerangka (8 dtk) | lain | PASS hitam 0% (sebelumnya **FAIL 88%**) | PASS | FAIL ekor tak diam | FAIL 0/1 (0%) | **WARN 0,04** | NA | NA | NA | NA | NA | WARN Math.random×4, setTimeout×1 | PASS 16% | 1 |
| starter opener `?demo=1` (8 dtk, 960×540) | lain | PASS hitam 0% | PASS | FAIL ekor tak diam | **FAIL 0/1 (0%)** | **WARN 0,19** | NA | NA | NA | NA | NA | WARN Math.random×4, setTimeout×1 | PASS 16% | 1 |
| content-edu 20-58-19 | lain | PASS | WARN 6,4 | FAIL hold 2,1 | FAIL 0/9 sintetis (0–11%) | PASS 2,76 | PASS −13,8 | PASS −2,5 | PASS | PASS | PASS 0,3/0,8 | – | – | 1 |
| laravel-rust-taylor | lain | PASS | WARN 2,5 | FAIL ekor tak diam | FAIL 10/37 sintetis (0–26%) | PASS 2,66 | PASS −15,4 | PASS −1,7 | PASS | PASS | PASS 1,0/0,0 | – | – | 1 |

L1/L3 untuk dua starter yang tidak dirender (`starter-explainer.html`, `-katalog`): L1 WARN
setTimeout×1; L3 PASS 8% dan 14%.

### Keputusan per gerbang

**G6 — terpisah; ambang di titik tengah celah.** Pada tingkat video, kedua kelompok terpisah
penuh: keenam episode monoton FAIL (bab diam 75–100%), ketujuh video bervariasi PASS (bab diam
0%, dan 33% untuk oltify dengan ambang lama). Pada tingkat bab, bab "diam" episode monoton bernilai
paling tinggi **0,0775** (ep07 bab 2), sedangkan bab terendah kelompok bervariasi **0,1493** (oltify
bab 1). Titik tengah celah (0,0775 + 0,1493) / 2 = 0,1134 → `minWindowShare` **0,113**. Nilai lama
0,2 berada di tepi celah: oltify bab 3 (0,204) lolos hanya dengan selisih 0,004 dan oltify bab 1
dihitung diam.

Pada tingkat video, rentang `minWindowShare` yang memisahkan kedua kelompok adalah
**≈0,01–0,2 (data mentah: tepi atas 0,204)**. Batas bawah: di bawah ±0,01 sebagian besar bab episode monoton (kebanyakan bernilai ≤ 0,01) tidak lagi
dihitung diam dan video monoton lolos. Batas atas: oltify punya tiga bab (0,149, 0,204, dan yang
tertinggi sekitar 0,33); di atas ±0,2 dua dari tiga babnya dihitung diam dan video bervariasi itu
gagal. Nilai lama 0,2 berada tepat di tepi atas rentang itu, sedangkan 0,113 dan 0,115 sama-sama
jauh di dalamnya, sehingga selisih keduanya tidak berarti. Ini argumen yang lebih kuat daripada celah
tingkat bab (0,0775–0,1493), yang hanya menunjukkan bab mana yang paling dekat dengan ambang.

Dua batas kejujuran atas klaim "terpisah":
- Pemisahan bergantung pada **memindahkan starter-opener `?demo=1` keluar dari kelompok bervariasi**.
  Pemindahan itu dibenarkan oleh kodenya: di `assets/starter-opener.html` baris 362 kamera hanya
  menjalankan `breathe(0, DURATION)`, yaitu napas dari detik 0 sampai akhir, persis pola yang
  ingin ditangkap G6. Bila video itu tetap dihitung bervariasi, G6 tidak lagi terpisah penuh.
- Korpus kecil dan mengelompok: keenam episode monoton berasal dari satu seri (RustJunior), dan empat
  dari tujuh video bervariasi berasal dari satu keluarga (starter). Ambang ini dikalibrasi pada
  korpus itu, bukan bukti untuk semua video.

Kasus yang bertentangan dengan dugaan:
- ep08 bab 2 (164–233 dtk) bernilai **0,69**. Ini bukan salah ukur: bab itu rekaman layar editor
  yang dimiringkan dan digeser perlahan (dilihat dari frame), jadi memang gerak berarah. ep08 tetap
  FAIL karena tiga bab lain diam. Label "monoton" berlaku per video, jadi bab ini tidak dipakai
  sebagai batas bawah celah.
- starter-opener `?demo=1` semula dimasukkan ke kelompok bervariasi (banyak teks masuk/keluar),
  tetapi G6 = 0%: kameranya hanya `breathe()` dari detik 0 sampai akhir. Itu persis pola "kamera
  hanya napas" yang ingin ditangkap G6 (spesifikasi §6.3), jadi FAIL ini benar dan video itu
  dipindah ke kelompok pembanding. Gerak teks tidak dihitung sebagai gerak kamera, sesuai desain.
- Chapter yang mendekati ambang baru: content-edu dan laravel punya beberapa jendela sintetis
  0,1087 (tetap diam pada 0,113). Jendela sintetis laravel-rust-taylor jatuh di kedua sisi
  ambang: tepat di bawahnya (0,0870–0,1087) dan di atasnya (0,1304–0,1957). Karena itu G6 laravel
  bergerak dari 2/37 (ambang 0,2) menjadi 10/37 (ambang 0,113) bersama ambang yang baru;
  verdict-nya tidak berubah (tetap FAIL, 27 dari 37 jendela sintetis diam pada tabel akhir).

`maxStillShare` 0,5 ("≥ setengah bab diam", aturan spesifikasi) tidak diubah: rentang yang memisahkan
kedua kelompok adalah 0,34–0,74 dan 0,5 ada di dalamnya.

**G8 — tidak terpisah (dan arahnya terbalik); severity → `warn`.** Dugaan awal: video monoton
punya CV energi rendah. Data: monoton **2,16–3,07**, bervariasi **0,78–2,31**. Rentangnya tumpang
tindih (optiva 2,31 > ep07 2,16), dan justru episode monoton yang lebih tinggi: video yang
kebanyakan diam (53–88% pasangan frame berenergi < 0,5; ep03 85%, ep08 88%, ep07 53%) lalu melonjak saat slide/adegan berganti
menghasilkan std besar terhadap mean kecil. Ambang 0,25 dibiarkan: yang ia tangkap di korpus hanya
opener kerangka (CV 0,04, hanya napas) dan opener `?demo=1` (CV 0,19: pintu teks berganti tiap
1,7 dtk dengan tempo sama — rata, temuan masuk akal). Keduanya juga sudah ditangkap G6. Karena
tidak terpisah, G8 menjadi peringatan, bukan gagal.

**L1 — severity → `warn` (v1.21), kembali `fail` (v1.22).** Di v1.21 ketujuh starter gagal L1 pada
kode sungguhan: semua punya `var to = setTimeout(res, 4000)` (cadangan bila klip tidak termuat) dan
starter-opener.html memakai `Math.random` (posisi debu ditabur sekali saat setup). Keduanya tidak
membuat render tak deterministik dalam praktik, tetapi L1 memang mendeteksinya, jadi severity
diturunkan sementara. **v1.22 membersihkan starter** (lihat "Starter v1.22" di bawah): debu dari
PRNG berbenih konstanta (`mulberry32(DUST_SEED)`), `seekClips` selesai pada `seeked`/`error` atau
klip tanpa sumber dengan cadangan terbatas 240 frame `requestAnimationFrame` (bukan jam dinding).
Ketujuh starter kini L1 PASS dengan severity `fail` (`tests/review/starters.test.mjs`), sehingga
`severity.L1` kembali **`fail`**.

**Gerbang lain (tidak dikalibrasi di rencana ini, dicatat jujur):**
- G2 (freeze > 0,8 dtk) melewati ambang di hampir semua video bersuara, termasuk oltify (3,0) dan
  optiva (3,1); panggung pas di batas (0,83). Ambang `g2.maxFreeze` tidak diubah; severity-nya
  turun ke `warn` pada putaran konvergensi (lihat di bawah).
- G3 gagal di semua starter ("ekor tidak diam"): starter memang tidak punya end hold; ini
  sesuai fungsi starter sebagai kerangka. `SKILL.md` kini memuat aturan bangun "tahan frame
  terakhir 0,6–1,4 dtk".
- A1: dua render Remotion −24,6/−25,2 LUFS dan oltify −7,8 LUFS — temuan benar (terlalu pelan /
  terlalu keras), bukan salah ukur.
- A2: semua episode RustJunior WARN (−0,3…−0,7 dBFS): headroom kurang dari 1 dB, temuan benar.

### Putaran konvergensi (sesudah tinjauan akhir)

Dengan ambang pertama, ketujuh belas video korpus keluar `1`, sehingga putaran langkah 5b di
`SKILL.md` tidak bisa selesai: sebagian FAIL adalah derau gerbang, bukan cacat. Empat perubahan:

- **G2 → `warn`.** Freeze tidak memisahkan kelompok: bervariasi oltify 3,0 dtk dan optiva 3,1 dtk,
  monoton ep10 2,7 dtk dan ep02 3,4 dtk (preseden yang sama dengan G8). Pesannya tetap; monoton
  tetap ditangkap G6 dan G3. Akibat bila salah: freeze sungguhan di tengah klip hanya diperingatkan.
- **G3: porsi bab terakhir hanya untuk bab dari `--chapters`.** Bab scdet kasar pada video panjang:
  ep02 punya hold 1,1 dtk yang benar dan semula gagal hanya karena "bab akhir 32%" dari 3 bab scdet
  (episode punya 7 bab sungguhan). Rentang end hold 0,6–1,4 dtk tetap `fail`.
- **`g0.pixTh` 0,05** (sebelumnya 0,1 tertanam di kode). Render opener kerangka: 88% hitam pada
  0,1, tetapi 0 dtk hitam pada 0,06/0,04/0,02; hitam murni dan latar navy #0a0a14 tetap tertangkap
  pada 0,05 (diuji dengan klip sintetis), latar #14141e berisi gerak lolos. idempotency turun dari
  3% ke 0% hitam.
- **Trek audio senyap total → A1–A7 NA** (`--audio required` → A1 FAIL), bukan lima kegagalan ukur.
  Tidak ada video korpus yang trek audionya senyap; perubahan ini dari tinjauan akhir, diuji sintetis.

**Ringkasan: 0 dari 17 video korpus keluar `0`, 17 keluar `1` — tetapi kini setiap FAIL yang tersisa
adalah cacat yang bisa diperbaiki pembuat video, bukan derau gerbang:**

| Video | FAIL yang tersisa | Mengapa cacat sungguhan |
|---|---|---|
| ep02 | G6 | kamera hanya diam/napas di 3 dari 3 bab (pola monoton yang ingin ditangkap) |
| ep03 | G3 ekor tak diam; G6 | tidak ada end hold; kamera diam |
| ep04 | G3 hold 0,3; G6; A5 2,8 dtk | hold terlalu pendek; kamera diam; ekor suara melorot (tipis di atas 2,5, belum dicek telinga) |
| ep07 | G3 hold 1,5; G6 | hold sedikit terlalu panjang; kamera diam |
| ep08 | G3 hold 1,7; G6 | hold terlalu panjang; 3 dari 4 bab diam |
| ep10 | G3 hold 0,5; G6; A5 2,7 dtk | hold terlalu pendek; kamera diam; ekor suara (tipis, belum dicek telinga) |
| starter kartun, jurnalisme, panggung, sketsa | G3 ekor tak diam | starter tidak punya end hold; `SKILL.md` langkah 4 kini menyuruh menahan frame terakhir 0,6–1,4 dtk |
| starter opener kerangka, opener `?demo=1` | G3 ekor tak diam; G6 | tanpa end hold; kamera hanya `breathe()` dari awal sampai akhir |
| oltify-motion-ad | A1 −7,8 LUFS; A5 2,6 dtk | terlalu keras 4 LU di atas batas; ekor suara (tipis, belum dicek telinga) |
| remotion idempotency-v2 | A1 −24,6 LUFS | terlalu pelan 8,6 LU |
| remotion optiva-revamp | G3 hold 2,0; A1 −25,2 LUFS | hold terlalu panjang; terlalu pelan |
| content-edu 20-58-19 | G3 hold 2,1; G6 0/9 | hold terlalu panjang; kamera diam di semua jendela sintetis |
| laravel-rust-taylor | G3 ekor tak diam; G6 10/37 | tanpa end hold; 27 dari 37 jendela sintetis diam |

Dua kelompok tetap layak dicurigai dan dinyatakan terus terang: (1) A5 pada ep04, ep10, oltify
gagal tipis (2,6–2,8 dtk vs 2,5) dan belum diverifikasi dengan telinga; (2) G6 pada content-edu
dan laravel dinilai atas jendela sintetis 10 dtk, bukan bab sungguhan (beri `--chapters`). Tidak
ada ambang yang disetel supaya episode monoton gagal: mereka gagal lewat G6 dengan ambang Task 7.

Setelah putaran ini `node --test tests/review/` → 136 lulus. Uji deteksi G2 di
`tests/review/gates-video.test.mjs` memakai severity `fail` tetap (seperti G8/L1); default `warn`
disematkan di `tests/review/defaults.test.mjs`.

### Verifikasi (Step 4)

Seluruh korpus dijalankan ulang dengan default akhir; status di tabel di atas adalah hasil
jalan ulang itu. Jalan ulang pertama memakai `minWindowShare` 0,115 (titik tengah dari nilai
ep07 yang dibulatkan, 8%); setelah nilai pastinya (0,0775) keluar, ambang ditetapkan 0,113 dan
ep08, ep10, content-edu serta dua render starter terakhir dijalankan dengan 0,113. Dari data
mentah per bab, tidak ada satu bab pun di korpus yang bernilai di antara 0,113 dan 0,115, jadi
status semua berkas sama untuk kedua nilai. Pada jalan ulang paralel (11 proses sekaligus dengan
Chromium), ffmpeg di dalam review tiga kali mati oleh sinyal (ep08 di `scdet`, ep10 di
`freezedetect`, content-edu di contact sheet) → exit 2; ketiganya diulang sendiri-sendiri dan
lulus normal (lihat kekhawatiran di laporan Task 7). `node --test tests/review/` → 113 lulus (111 + dua uji default di `tests/review/defaults.test.mjs`). Dua berkas uji diubah agar uji logika
deteksi tetap memakai severity `fail` (`tests/review/gates-html.test.mjs` untuk L1,
`tests/review/motion.test.mjs` untuk G8): tanpa itu enam uji yang menegaskan `FAIL` akan membaca
`WARN` dari default baru. Uji "severity warn → WARN" yang sudah ada tetap menguji jalur warn.

## Starter v1.22 (ketujuh starter dibersihkan)

Kontrak starter sejak v1.22: `const HOLD = 1.0`, `END = DUR|DURATION − HOLD`; `OPENER.seek(t)` dan
`OPENER.seekFrame(t)` menjepit `t` ke `END` (konten, kamera, loop `repeat:-1`, klip lewat
`clipTime(c, min(t, END))`). Pemutaran langsung ditahan di `END` lewat ticker GSAP lalu loop dengan
`gsap.delayedCall(HOLD, …)`. Catatan: `onComplete` lama tidak pernah terpanggil di keenam explainer
karena tween `repeat:-1` membuat `tl.duration()` ≈ 1e10 (diukur di browser), jadi loop lama mati;
penahanan di ticker juga memperbaikinya. Pemutaran langsung `?demo=1` di opener ditahan di ujung timeline
demo sendiri (±12,57 dtk), tetapi `OPENER.seek`/`seekFrame` tetap menjepit ke END = 7 dtk juga dengan
`?demo=1`: snap/ekspor tidak bisa mencapai frame demo setelah 7 dtk (dan `DURATION` 8 dtk memang
sudah memotong ekspor demo sebelumnya).
Debu opener: `mulberry32(DUST_SEED)`. `seekClips`: tanpa timer; selesai pada `seeked`/`error`, langsung
bila `v.error` atau `NETWORK_NO_SOURCE`, cadangan 240 frame rAF.

Dua perbaikan starter dipaksa gerbang (cacat starter, bukan derau gerbang; ambang tidak diubah):
- `starter-explainer.html` G3 **FAIL hold 2,0 dtk**: setelah `home()` selesai 19,4 dtk dan noteA 19,9 dtk
  hanya ada ujung ayunan float yang lambat sampai END 21,0; freezedetect menggabungkannya ke hold.
  Diperbaiki dengan napas kamera kolase 19,4 → DUR (pola `breath()` explainer lain) → hold 1,0.
- `starter-opener.html` G6 **FAIL 0/1 (0%)** dengan dorongan `camZ` 13,2 → 12,0 (`sine.inOut`): terlalu
  pelan untuk terbaca berarah (< 0,03 log-skala per detik). Uji 960×540: 11,0 `power2.inOut` → 23%,
  10,0 → 42%. Dipakai 11,0 (yang terkecil di antara nilai yang diuji — 12,0, 11,0, 10,0 — yang lulus); render 1080p → 19%. Dorongan ini placeholder
  untuk diganti konsep (komentar di berkas).

Render 1920×1080, 30 fps, berurutan; review `node scripts/review.mjs <mp4> --html assets/<f>`:

| Starter | G0 | G2 | G3 | G6 | G8 | L1 | L3 | exit |
|---|---|---|---|---|---|---|---|---|
| opener (8 dtk) | PASS | PASS | PASS hold 1,0 | PASS 1/1 (19%) | PASS 0,39 | PASS | PASS 16% | 0 |
| explainer (22 dtk) | PASS | WARN 1,8 di 13,0 | PASS hold 1,0 | PASS 2/2 (98, 63%) | PASS 0,98 | PASS | PASS 8% | 0 |
| explainer-kartun (18 dtk) | PASS | PASS 0,3 | PASS hold 1,0 | PASS 2/2 (50, 52%) | PASS 1,00 | PASS | PASS 17% | 0 |
| explainer-jurnalisme (18 dtk) | PASS | PASS 0,5 | PASS hold 1,0 | PASS 2/2 (43, 61%) | PASS 0,91 | PASS | PASS 17% | 0 |
| explainer-katalog (18 dtk) | PASS | PASS 0,5 | PASS hold 1,0 | PASS 2/2 (52, 55%) | PASS 0,92 | PASS | PASS 14% | 0 |
| explainer-panggung (12 dtk) | PASS | WARN 0,83 di 5,0 | PASS hold 1,0 | PASS 1/1 (45%) | PASS 1,30 | PASS | PASS 13% | 0 |
| explainer-sketsa (18 dtk) | PASS | PASS 0,3 | PASS hold 1,0 | PASS 2/2 (39, 52%) | PASS 0,82 | PASS | PASS 17% | 0 |

Lama (ef59fdb) vs baru, SSIM pada t = 1, tengah, END − 0,5. **Diukur pada frame PNG lossless** dari
jalur ekspor (`export-frames.mjs`, render berurutan, frame t·30): keenam explainer **identik byte demi
byte** di t = 1, tengah, dan END − 0,5 (sketsa juga di frame 480, 495, 509), kecuali `starter-explainer`
END − 0,5 (frame 615) = **0,9805** — itu napas kamera kolase baru setelah 19,4 dtk (perubahan sah).

Angka dari MP4 (x264 `-crf 18`) yang semula dilaporkan di sini — kartun 0,997, jurnalisme 0,999,
katalog 0,999, panggung 0,9996, sketsa **0,989**, explainer 0,982 — **tidak mengukur perbedaan kode**,
dan penjelasan lama ("jitter raster Chromium") salah. Penyebabnya encoder: SSIM per frame MP4 lama vs
baru tepat 1,0 sampai n = 475 (sketsa; kartun 473), lalu turun mulus dan monoton (0,9968 di 480, 0,989
di 496, 0,9865 di 510) — mulai ±35–40 frame (≈ `rc-lookahead` 40 bawaan x264) sebelum hold statis
baru dimulai di frame 510. Lookahead/mbtree x264 bereaksi pada ekor statis baru dan mengubah alokasi
bit frame sebelumnya. Peninjau mengonfirmasi langsung: frame MP4 lama di-encode ulang dua kali dengan
pengaturan sama, sekali dengan ekor statis kloning dari frame 510 dan sekali tanpa → SSIM 1,0 di
n = 100/450/470, lalu 0,998 di 480, 0,993 di 495, 0,991 di 505. Render ulang berkas LAMA (0,977 di
frame 90) memang ada, tetapi di frame 270 dan 495 kedua render lama identik, jadi tidak menjelaskan
frame ini. Sebab sama berlaku untuk angka END − 0,5 MP4 starter lain, termasuk 0,982 explainer
(sebagian napas, sebagian encoder; nilai lossless 0,9805). **Pemeriksaan SSIM di dekat END harus
memakai frame PNG lossless atau encode dengan ekor yang disamakan**, bukan MP4 lama vs baru.

Opener (debu dari PRNG baru + dorongan) dinilai mata dari
contact sheet: komposisi sama, bintang ornamen bergeser keluar dan membesar pelan, tidak ada
lompatan — dorongan diterima sebagai placeholder sederhana.

## Catatan render

- Mesin tidak punya `puppeteer` dan unduhan tidak diizinkan. Yang dipakai: `puppeteer-core`
  25.3.0 yang sudah terpasang (`~/.omp/plugins/node_modules/puppeteer-core`) +
  `/usr/bin/chromium` 155, lewat shim lokal bernama `puppeteer` di folder sementara agar
  `scripts/export-frames.mjs` memakainya tanpa diubah.
- Shim mencegat permintaan jaringan: GSAP CDN (3.12.5) dilayani dari salinan lokal **GSAP 3.15.0**
  (`content-edu/assets/vendor/gsap.min.js`); importmap three.js 0.161.0 (starter-opener) dilayani
  dari salinan lokal **three 0.184.0** (`~/anime/node_modules/three`). Google Fonts diblokir, jadi
  teks memakai font cadangan. Versi pustaka dan font berbeda dari produksi; untuk gerbang gerak ini
  tidak penting, tetapi tampilan bukan acuan.
- Perintah: `URL="file://…/assets/starter-<nama>.html?clean=1" FPS=30 OUT=<tmp> node
  scripts/export-frames.mjs`, lalu `ffmpeg -framerate 30 -i f%05d.png -c:v libx264 -pix_fmt
  yuv420p -crf 18`. Kartun, jurnalisme, panggung, opener kerangka: 1920×1080. Sketsa dan opener `?demo=1`:
  `SCALE=0.5` (960×540) karena /tmp (tmpfs) penuh oleh PNG 1080p; analisis gerak memakai frame
  96 px, jadi skala tidak mengubah G6/G8.
- Lima render paralel (dan render saat 11 review berjalan) membuat Chromium macet/crash
  (`Target closed`, `Page.captureScreenshot timed out`); dirender ulang berurutan saat mesin
  sepi. Opener 8 dtk ±31–52 dtk, explainer 18 dtk ±160–200 dtk, panggung 12 dtk ±114 dtk.
- Starter `-explainer` dan `-katalog` tidak dirender (empat sudah cukup); L1/L3 tetap dinilai.
- Starter-opener tanpa `?demo=1` adalah kerangka tanpa adegan (sengaja: "tidak ada adegan contoh
  supaya tidak ada kerangka yang bisa ditiru"); dipakai sebagai pembanding "napas saja".

## Pertanyaan terbuka — jawaban dari data

**(a) G8 tidak memakai sebaran panjang shot — tetap.** `scdet` hanya menemukan 2–4 potongan
dalam episode 8–11 menit (padahal episode punya 7 bab, terbaca di judul "BAB 02 / 07"), dan 0
potongan di optiva, content-edu, laravel, kartun, jurnalisme. CV panjang shot pada sampel 3–9 shot
(0,41–1,33) tidak stabil dan tidak memisahkan kelompok. Jangan ditambahkan sebelum deteksi
potongan lebih andal.

**(b) Lantai derau untuk video diam berbutir — belum perlu.** Episode monoton punya energi dasar
0,05–0,16 (P10–median, kompresi), tetapi pangsa jendela berarah G6 tetap 0–2%: derau tidak
menghasilkan gerak berarah palsu. Korpus tidak memuat rekaman kamera berbutir sungguhan, jadi
belum teruji di sana.

**(c) Sapuan rata gagal G8 (CV ≈ 0,01) — tidak ada salah-gagal di video nyata.** CV terendah
video nyata yang kameranya bergerak 0,78 (sketsa); CV < 0,25 hanya ada pada opener kerangka
(0,04, hanya napas) dan opener `?demo=1` (0,19, teks bertempo sama di atas kamera napas). Dengan G8 kini `warn`, risiko salah-gagal hilang sama sekali.

**(d) Batas ±6 px/pasangan pada whip pan — tidak menjadi masalah.** Pasangan jenuh: idempotency
18/239 (7,5%), laravel 36/1850, jurnalisme 11/89, kartun 9/89, sketsa 2/89, episode monoton
3–8 dari ±2700–3200. Pasangan jenuh tetap dihitung berarah; tidak ada video yang hasil G6-nya
bergantung pada pasangan jenuh (laravel gagal karena 27 dari 37 jendela sintetisnya diam, bukan
karena whip pan).

**(e) A5 dan blackdetect.** A5 gagal di ep04 (2,8 dtk/3,3 LU), ep10 (2,7/2,6) dan oltify
(2,6/5,6): semua tipis di atas 2,5 dtk; ini kemungkinan fade musik penutup sungguhan, belum
diperiksa dengan telinga. Tidak ada A5 yang gagal karena patokan P90−2 LU pada video bersuara
datar (ep07 0,0 LU, laravel 0,0 LU lolos). **Blackdetect salah-gagal pada render gelap:** opener
kerangka (latar hitam dengan grid dan bintang yang jelas terlihat) dihitung **hitam 88%** →
G0 FAIL. `pix_th=0.1` dengan ambang gambar bawaan 98% menganggap frame gelap berisi garis tipis
sebagai hitam. Video gelap lain di korpus (idempotency, hitam 3%) aman, dan opener yang sama dengan teks
(`?demo=1`) hitam 0%. **Diperbaiki pada putaran konvergensi:** `g0.pixTh` 0,05 → opener kerangka
hitam 0%, idempotency 0%; hitam murni dan #0a0a14 tetap gagal.

**(f) Bab dari scdet pada video panjang — kasar.** Episode 8–11 menit hanya mendapat 3–5 bab
(bab terpanjang 245 dtk) dari 7 bab sungguhan, sehingga penilaian G6 per bab dan porsi bab
terakhir G3 menjadi kasar. Video tanpa potongan terdeteksi (optiva, content-edu, laravel,
explainer starter) jatuh ke jendela sintetis 10 dtk — itu bekerja (laravel 37 jendela) tetapi
bukan bab. Saran: pakai `--chapters` dari rundown untuk video panjang. Sejak putaran
konvergensi porsi bab terakhir G3 hanya dinilai untuk bab dari `--chapters`.

## (d) Kalibrasi G7 (v1.22.0, Task 9)

G7 dikalibrasi pada video nyata, bukan sintetis. Ambang awal (`shots` 0,15, `energy` 0,12,
`camera` 0,15, `palette` 0,20, `layout` 0,15, `loudness` 0,12) adalah tebakan rencana. Aturan
kalibrasi: tiap dimensi diputuskan dari jarak pasangan **kembar** (dua episode satu seri) dibanding
pasangan **bervariasi** (dua video dari keluarga berbeda). Rentang tidak bertumpuk → `maxDistance` =
titik tengah celah. Bertumpuk → `enabled:false` dengan alasan. Ambang tidak digeser supaya
RustJunior gagal atau supaya kelompok bervariasi lulus.

### Korpus dan jalan

| Kelompok | Berkas | Catatan |
|---|---|---|
| kembar | RustJunior ep02, ep03, ep04, ep07, ep08, ep10 `video/out/final.mp4` (486–644 dtk, bersuara), urutan itu | `--chapters` dari `epNN/video/src/plan.json` (`plan[].start`, 6–8 bab). Dibaca saja. |
| bervariasi (starter) | ketujuh starter v1.22 (opener, explainer, -kartun, -jurnalisme, -katalog, -panggung, -sketsa), 8–22 dtk, bisu | render Task 2 dipakai ulang: HTML render identik byte demi byte dengan `assets/` sekarang, kecuali komentar di `starter-opener.html` (7e1a431). Bab dari scdet/jendela sintetis. |
| bervariasi (render lama) | oltify-motion-ad-delivery (30 dtk), Remotion idempotency-v2 (50 dtk), Remotion optiva-revamp (36 dtk), bersuara | sama dengan v1.21; ketiganya ditemukan |

Jalan: (a) RustJunior mode biasa (folder seri tanpa `SERIES.json`); (b) RustJunior mode seri dengan
`SERIES.json` yang mencerminkan `RustJunior/SERIES-STYLE.md`: `identity` palette, font, grid,
wordmark, end-card (kertas krem + aksen vermilion, judul serif, komposisi tetap §3, watermark,
kartu penutup), `variable` seperti spec §6.4, `min-different-from-last` 3; (c) kelompok
bervariasi dalam satu folder seri, mode biasa, urutan tetap (tujuh starter, lalu oltify,
idempotency, optiva). Tanpa `episode.brief.json` (S1 FAIL "tidak ada"; G7 tidak bergantung padanya).
Pasangan dalam jalan (≤ 3 pembanding): 12 kembar, 24 bervariasi. Untuk rentang, semua pasangan
dihitung dari sidik jari di `LEDGER.json` dengan `fingerprintDistance` yang sama: 15 kembar,
84 lintas-keluarga (RustJunior × lain dan lain × lain kecuali starter × starter), 21 starter × starter.

### Data: jarak per dimensi

Rentang (min–maks) semua pasangan:

| Dimensi | kembar (n=15) | lintas-keluarga (n=84) | starter × starter (n=21) | Terpisah? |
|---|---|---|---|---|
| shots | 0,000–0,200 | 0,000–1,000 | 0,000–1,000 | tidak (RustJunior × optiva = 0) |
| energy | 0,106–0,291 | 0,126–0,700 | 0,092–0,521 | tidak |
| camera | 0,006–0,136 | 0,089–0,960 | 0,059–0,600 | tidak (5 pasangan lintas < 0,136) |
| palette | **0,000–0,000** | 0,029–1,000 | 0,042–1,000 | ya, celah 0–0,029 |
| layout | **0,000–0,000** | 0,088–0,510 | 0,156–0,410 | ya, celah 0–0,088 |
| loudness | 0,028–0,071 | 0,033–0,684 (n=21, hanya video bersuara) | – (starter bisu) | tidak |

Pasangan dalam jalan (episode × pembanding ≤ 3; shots | energy | camera | palette | layout | loudness):

| Episode | Pembanding | shots | energy | camera | palette | layout | loudness |
|---|---|---|---|---|---|---|---|
| ep03 | ep02 | 0,000 | 0,161 | 0,008 | 0,000 | 0,000 | 0,028 |
| ep04 | ep02 | 0,000 | 0,181 | 0,006 | 0,000 | 0,000 | 0,037 |
| ep04 | ep03 | 0,000 | 0,288 | 0,006 | 0,000 | 0,000 | 0,047 |
| ep07 | ep02 | 0,200 | 0,199 | 0,056 | 0,000 | 0,000 | 0,029 |
| ep07 | ep03 | 0,200 | 0,141 | 0,059 | 0,000 | 0,000 | 0,050 |
| ep07 | ep04 | 0,200 | 0,291 | 0,053 | 0,000 | 0,000 | 0,061 |
| ep08 | ep03 | 0,000 | 0,249 | 0,136 | 0,000 | 0,000 | 0,069 |
| ep08 | ep04 | 0,000 | 0,246 | 0,130 | 0,000 | 0,000 | 0,056 |
| ep08 | ep07 | 0,200 | 0,243 | 0,081 | 0,000 | 0,000 | 0,064 |
| ep10 | ep04 | 0,000 | 0,146 | 0,067 | 0,000 | 0,000 | 0,046 |
| ep10 | ep07 | 0,200 | 0,219 | 0,025 | 0,000 | 0,000 | 0,061 |
| ep10 | ep08 | 0,000 | 0,106 | 0,095 | 0,000 | 0,000 | 0,071 |
| st-explainer | st-opener | 1,000 | 0,293 | 0,600 | 1,000 | 0,227 | – |
| st-explainer-kartun | st-opener | 1,000 | 0,291 | 0,299 | 1,000 | 0,270 | – |
| st-explainer-kartun | st-explainer | 0,000 | 0,354 | 0,301 | 0,384 | 0,371 | – |
| st-explainer-jurnalisme | st-opener | 1,000 | 0,211 | 0,319 | 0,042 | 0,254 | – |
| st-explainer-jurnalisme | st-explainer | 0,000 | 0,343 | 0,301 | 0,996 | 0,316 | – |
| st-explainer-jurnalisme | st-explainer-kartun | 0,000 | 0,129 | 0,118 | 0,993 | 0,410 | – |
| st-explainer-katalog | st-explainer | 0,000 | 0,359 | 0,266 | 0,304 | 0,238 | – |
| st-explainer-katalog | st-explainer-kartun | 0,000 | 0,092 | 0,106 | 0,552 | 0,297 | – |
| st-explainer-katalog | st-explainer-jurnalisme | 0,000 | 0,124 | 0,153 | 0,990 | 0,375 | – |
| st-explainer-panggung | st-explainer-kartun | 1,000 | 0,355 | 0,169 | 0,506 | 0,371 | – |
| st-explainer-panggung | st-explainer-jurnalisme | 1,000 | 0,281 | 0,216 | 0,984 | 0,309 | – |
| st-explainer-panggung | st-explainer-katalog | 1,000 | 0,300 | 0,128 | 0,159 | 0,238 | – |
| st-explainer-sketsa | st-explainer-jurnalisme | 0,000 | 0,189 | 0,129 | 0,985 | 0,402 | – |
| st-explainer-sketsa | st-explainer-katalog | 0,000 | 0,134 | 0,165 | 0,975 | 0,375 | – |
| st-explainer-sketsa | st-explainer-panggung | 1,000 | 0,383 | 0,216 | 0,928 | 0,355 | – |
| oltify | st-explainer-katalog | 1,000 | 0,443 | 0,435 | 0,134 | 0,290 | – |
| oltify | st-explainer-panggung | 0,500 | 0,518 | 0,306 | 0,131 | 0,141 | – |
| oltify | st-explainer-sketsa | 1,000 | 0,495 | 0,423 | 0,864 | 0,439 | – |
| idempotency | st-explainer-panggung | 0,278 | 0,363 | 0,541 | 0,855 | 0,088 | – |
| idempotency | st-explainer-sketsa | 0,889 | 0,245 | 0,325 | 0,916 | 0,397 | – |
| idempotency | oltify | 0,667 | 0,399 | 0,714 | 0,841 | 0,206 | 0,614 |
| optiva | st-explainer-sketsa | 1,000 | 0,592 | 0,135 | 0,957 | 0,357 | – |
| optiva | oltify | 1,000 | 0,528 | 0,363 | 0,161 | 0,245 | 0,668 |
| optiva | idempotency | 1,000 | 0,452 | 0,460 | 0,756 | 0,201 | 0,106 |

### Keputusan per dimensi

- **shots → mati.** Sidik jari shot satu-panas di hampir semua video: `scdet` menemukan 2–3
  potongan per episode RustJunior (semua shot ≥ 32 dtk, ep07 satu shot pendek), 0 potongan di
  starter dan optiva. Jarak jadi biner (0 / 0,2 / 1): RustJunior × optiva = 0, starter × starter
  sering 0. `--chapters` tidak mengubahnya: dimensi ini memakai titik potong, bukan bab.
- **energy → mati.** Kembar 0,106–0,291, lintas mulai 0,126 (ep10 × opener), starter × starter
  0,092. Kurva energi per sepersepuluh durasi bergeser cukup besar antar-episode satu seri; tidak
  ada celah. Tebakan 0,12 berada di bawah derau kembar.
- **camera → mati.** Kembar 0,006–0,136 (≈ 85–98% jendela "diam"), tetapi lima pasangan lintas
  jatuh di 0,089–0,135: optiva × panggung/kartun/katalog/sketsa dan **ep08 × oltify 0,111**.
  Sinyal nyata (median kembar 0,067 vs median lintas 0,550), tetapi tidak terpisah. Histogram
  empat jenis gerak terlalu kasar untuk membedakan dua video yang sama-sama "kebanyakan diam".
- **palette → nyala, 0,014** (titik tengah 0 dan 0,0286). **layout → nyala, 0,044** (titik tengah
  0 dan 0,0879). Celah palette sempit: pembanding lintas terdekat starter-katalog (0,029).
- **loudness → mati.** Kembar 0,028–0,071, RustJunior × optiva 0,033–0,075 dan × idempotency
  0,098–0,129: narasi rata dan musik latar rata punya kurva loudness per sepersepuluh yang mirip.

**Peringatan penting tentang palette dan layout.** Keduanya terpisah karena cara mengambil
sampel, bukan karena isi. Frame diambil di awal bab dan 0,2 dtk sesudahnya. Pada RustJunior,
dengan `--chapters` dari `plan.json` sekalipun, kedua frame itu **kertas krem kosong** sebelum
elemen bab masuk: dHash ke-44 awal bab di keenam episode sama persis (`030f0f0f0f07070f`) dan
histogram warnanya identik, jadi jarak kembar tepat 0. Percobaan (tidak dikirim): sampel di
**tengah** bab memberi palette kembar 0,043–0,114 vs lintas 0,085–1,000, layout kembar
0,245–0,341 vs lintas 0,264–0,500 — **bertumpuk**. Jadi yang terdeteksi adalah "bab dibuka dengan
frame kosong yang sama", bukan "isi bab sama".

### Vonis

Dengan default akhir (dijalankan ulang lewat CLI: mode biasa, mode seri, kelompok bervariasi):
- **Mode biasa:** D = 2 (palette, layout), perlu = min(3, 2) = 2, artinya G7 terpicu hanya bila
  **keduanya** mirip. ep03, ep04, ep07, ep08, ep10 terpicu terhadap setiap pembanding (0/2
  berbeda); kelompok bervariasi tidak terpicu (semua 2/2 berbeda). Semua pasangan: 15/15 kembar
  terpicu, 0/84 lintas, 0/21 starter × starter. CLI: ep03–ep10 G7 **WARN** "terlalu mirip";
  kesepuluh video bervariasi G7 PASS (opener NA, episode pertama).
- **Mode seri (SERIES-STYLE):** palette dan grid adalah identitas → tidak dibandingkan; empat
  dimensi lain mati → G7 `NA` "tidak dibandingkan: semua dimensi dimatikan" untuk semua episode.
  Mode seri dengan default lama (dihitung dari sidik jari yang sama): D = 4 (shots, energy, camera,
  loudness), perlu 3, semua episode FAIL. Harapan rencana "ep03…ep10 FAIL juga di mode seri"
  dengan default akhir **tidak terpenuhi**, dan tidak bisa dipenuhi dengan jujur dari data ini.
- **`severity.G7` = warn.** Alasan: (1) di mode seri, yang memang dimaksud untuk seri, G7 tidak
  mengukur apa pun; (2) di mode biasa pemisahan di tingkat vonis seluruhnya bersandar pada satu
  sumber ukur (frame awal bab), yang pada isi tengah bab tidak memisahkan; (3) seri lain yang
  isinya sungguh bervariasi tetapi membuka bab dengan latar kosong yang sama akan terpicu juga —
  salah-gagal yang belum bisa diuji di korpus ini. G7 tetap dilaporkan ("terlalu mirip: …") supaya
  terlihat, tetapi tidak menggagalkan exit.

Sebagai pembanding, default lama (tebakan) memisahkan juga di tingkat vonis pada korpus ini
(mode biasa: kembar FAIL, bervariasi lintas-keluarga PASS, satu starter × starter FAIL:
katalog × kartun 2/5), tetapi lewat dimensi yang tidak terpisah per dimensi (shots biner, camera
dan loudness bertumpuk) — itu kebetulan korpus, bukan bukti.

### Yang TIDAK dibuktikan

- Korpus kecil: satu seri (6 episode, satu pembuat, satu rig), 7 starter dari **satu keluarga**
  (rig kolase sama; kemiripan antar-starter adalah temuan, bukan galat), 3 render lama. Tidak
  ada seri kedua yang sungguh bervariasi antar-episode, jadi salah-gagal pada seri bervariasi
  tidak terukur.
- Kelompok bervariasi pendek (8–50 dtk) dan kembar panjang (8–11 menit): sebagian jarak
  mungkin mencerminkan durasi/jumlah bab, bukan gaya.
- Loudness hanya terukur pada 9 dari 16 video (starter bisu → `null`).
- Ambang palette 0,014 sangat dekat dengan nol. Derau encode diukur (gelombang perbaikan akhir,
  bumper e2e 12 dtk, `--chapters 0,2,5.5,7,9.2`): encode ulang x264 CRF 23 dan CRF 30 resolusi
  sama → palette 0,0019, layout 0,0094 (tertangkap, G7 WARN 0/2 berbeda); diperkecil ke 720p lalu
  CRF 26 → palette 0,0027, layout 0,078 > 0,044 (lolos, 1/2 berbeda). Peninjau Task 9 melaporkan
  salinan RustJunior yang di-encode ulang di palette 0,0006–0,0052 dan layout ≤ 0,031 (angka
  peninjau, tidak diulang di sini). Satu elemen yang masuk lebih awal di awal bab tetap bisa membuat
  kembar "berbeda"; itu tidak diuji.
- Tidak ada uji mata bahwa episode RustJunior "terlalu mirip" dalam arti yang dimaksud spec
  (komposisi tetap memang aturan seri itu, SERIES-STYLE §2–3, §7.9).

### Kalibrasi ulang

1. Kumpulkan sedikitnya dua seri (kembar) dan satu kelompok video lintas-keluarga yang bukan dari
   rig yang sama; beri `--chapters` dari rundown untuk video panjang.
2. Jalankan berurutan, satu folder seri per kelompok:
   `node scripts/review.mjs <mp4> --series <dir> --episode <id> --chapters <…> --out <dir>/out-<id> --json`.
3. Hitung semua pasangan dari `<dir>/LEDGER.json` dengan `fingerprintDistance`
   (`scripts/review/fingerprint.mjs`); bandingkan rentang kembar vs lintas per dimensi.
4. Terpisah → `maxDistance` = titik tengah celah; bertumpuk → `enabled:false`. Lalu cek vonis
   per episode di mode biasa dan mode seri; bila tidak terpisah → `severity.G7` tetap `warn`.
5. Perbarui `tests/review/defaults.test.mjs` dan bagian ini.

### Lama jalan

Berurutan, mesin 20 inti tanpa beban lain: episode RustJunior per review (dengan
`--chapters`; 65–124 dtk di ketiga putaran), klip 8–50 dtk 1–29 dtk. Satu putaran (16 video)
±10 menit; tiga putaran (pass 1 + verifikasi mode biasa dan mode seri) ±35 menit. Sidik jari
identik byte demi byte antara pass 1 dan verifikasi (16/16 video).

## (e) L2 — teks DOM terpotong/terlalu kecil (v1.22.0, Task 10)

Gerbang opsional, hanya dengan `--html`, urutan setelah L3. Berkas: `scripts/review/browser.mjs`
(pemuat), `scripts/review/gates-dom.mjs` (aturan + jalan browser).

### Cara kerja

- **Pemuat** (`loadBrowser`): env `REVIEW_PUPPETEER` (folder paket `puppeteer` atau
  `puppeteer-core`), lalu `puppeteer`/`puppeteer-core` yang ter-resolve dari folder kerja lalu folder
  skrip (pola `loadPuppeteer` di `snap.mjs`). `puppeteer-core` memakai `PUPPETEER_EXECUTABLE_PATH` atau
  Chromium/Chrome pertama yang ada di daftar tetap (`/usr/bin/chromium`, …, path macOS/Windows
  standar). Tidak ketemu → L2 `NA` "puppeteer/Chromium tidak ditemukan". Tidak pernah mengunduh.
  Karena folder kerja dicoba lebih dulu, paket puppeteer milik proyek menang atas milik skill.
- **Isolasi**: satu Chromium per review (berurutan, tidak paralel), profil `user-data-dir` sementara
  yang unik dan dihapus sesudahnya; browser ditutup di `finally` (galat, batas waktu, seek gagal),
  dan bila `close()` macet prosesnya di-`SIGKILL`; unduhan ditolak (`Browser.setDownloadBehavior deny`).
- **Apa yang dihubungi L2, dan kapan.** Hanya saat `--html` diberikan dan browser ditemukan, hanya
  dari halaman itu sendiri:
  - `l2.allowCdn: true` (default): permintaan **GET https** (port bawaan) ke empat host ini saja,
    tanpa wildcard — `cdnjs.cloudflare.com`, `cdn.jsdelivr.net` (GSAP/three di starter),
    `fonts.googleapis.com`, `fonts.gstatic.com` (Google Fonts di starter). Daftar dibaca dari
    `assets/*.html` dan `SKILL.md`; `unpkg.com` tidak dipakai di mana pun, jadi tidak diizinkan.
  - `REVIEW_NO_NETWORK=1` atau `l2.allowCdn: false`: keempat host itu pun tidak; yang jalan hanya
    `file://`/`data:`/`blob:` dan respons yang dipenuhi pemuat lewat request interception (shim
    kalibrasi yang melayani GSAP/three lokal). Halaman yang memuat GSAP dari CDN tanpa shim lalu `NA`
    "halaman tidak siap…: CDN tak terjangkau? (gagal memuat: cdnjs.cloudflare.com)" — jujur `NA`.
  - Lapisan (`networkArgs` dan `lockdown` di `gates-dom.mjs`): (1) proxy mati `127.0.0.1:9` untuk
    semua http(s)/ws seluruh browser, termasuk loopback; hanya keempat host CDN dikecualikan, dan
    offline tidak ada pengecualian; (2) DNS Chromium hanya menjawab keempat host (offline: tidak
    satu pun); (3) filter permintaan halaman `isAllowedRequest` (fungsi murni yang diuji: GET, https,
    port bawaan, host persis); (4) WebRTC: `--force-webrtc-ip-handling-policy=disable_non_proxied_udp`
    (STUN/ICE UDP tidak tunduk pada proxy maupun DNS) dan `RTCPeerConnection` dihapus sebelum skrip
    halaman jalan; (5) `window.open` mengembalikan `null` dan tab baru langsung ditutup; (6) lalu
    lintas latar Chromium mati (`--disable-background-networking`, `--disable-component-update`, …);
    unduhan ditolak. Handler pemuat (shim) yang sudah menjawab didahulukan.
  - **Yang diverifikasi** (uji integrasi, kedua mode, sink HTTP dan UDP di 127.0.0.1 — host di luar
    daftar; tidak ada jaringan nyata dalam uji): `fetch`, `<img>`, `<iframe>`, `fetch` dari
    dedicated worker, `<link rel=preload>`, `sendBeacon` (POST), `EventSource`, `WebSocket`,
    `window.open`, dan STUN WebRTC → **nol** permintaan dan **nol** paket UDP. Dengan semua lapisan
    dicopot kesembilan jalur HTTP sampai ke sink (plus `favicon.ico`), dan tanpa lapisan WebRTC (4)
    ada 4 paket STUN — uji itu membedakan. Per lapisan (mode CDN): proxy saja memblokir semua jalur
    HTTP/ws; filter halaman saja **meloloskan WebSocket**; aturan DNS saja juga memblokir IP literal
    127.0.0.1; untuk UDP, flag WebRTC saja atau penghapusan `RTCPeerConnection` saja masing-masing
    cukup. Tidak diuji: service worker, `<a download>`/navigasi atas, WebTransport, plugin, dan
    perilaku CDN asli saat online (uji tidak boleh memakai jaringan).
- **Batas waktu**: siap (`OPENER.ready === true`, dan `clipsReady()` bila ada) dalam
  `l2.readyTimeoutSec` 30 dtk, lalu `NA` "halaman tidak siap dalam 30 dtk (timeout; …)" — CDN hanya
  disebut bila permintaan ke CDN benar-benar gagal; selain itu alasannya menyebut permintaan yang
  diblokir L2, dialog/popup yang ditutup, atau galat skrip pertama. Dialog (`alert`/`confirm`/
  `prompt`) langsung ditutup dan jendela/tab baru langsung ditutup (dan `window.open` mengembalikan
  `null`), jadi keduanya tidak menghabiskan batas waktu; seluruh kerja browser dalam `l2.totalTimeoutSec` 120 dtk → lewat
  batas `NA` "batas waktu 120 dtk habis (halaman macet?)". Halaman yang melempar galat saat
  `seek(t)` → `NA` "halaman gagal di seek(t=…)"; tidak pernah vonis sebagian.
- **Sampel**: `?clean=1`, viewport `OPENER.W×H`, `seek(t)` + dua rAF tiap `l2.sampleSec` (1 dtk)
  dalam [0, durasi video), maksimal `l2.maxSamples` (60) merata.
- **Teks yang dinilai**: node teks (TreeWalker `SHOW_TEXT`) di `body`, tanpa `script/style/noscript/
  template`, `#dbg`, `[data-review-ignore]`; `visibility` terhitung `visible`; opasitas efektif
  (perkalian leluhur, `display:none` = 0) ≥ 0,05. Kotak = `Range.getBoundingClientRect()` (kotak
  baris, bukan tinta). `clipRect` = leluhur terdekat (di bawah `body`) dengan `overflow` ≠ `visible`.
  `fontPx` = `font-size` terhitung × skala transform (tinggi `getBoundingClientRect` / `offsetHeight`;
  SVG: determinan `getScreenCTM`).
- **Terpotong**: kotak melewati tepi panggung > `edgePx` (2) px sementara sebagian masih di dalam,
  atau melewati `clipRect` > 2 px. Tepat 2 px = utuh. Sepenuhnya di luar panggung atau di luar
  `clipRect` = belum masuk/tersembunyi, tidak dinilai (juga tidak dinilai ukurannya).
- **Terlalu kecil**: `fontPx` < round(`minTextFrac` × sisi pendek panggung) = 30 px pada 1920×1080
  dan 1080×1920. `minTextFrac` 0,0278 adalah lantai Checklist SKILL.md (30 px @1080); spec menulis
  0,04 H (43 px) yang akan menggagalkan label 34 px dan kredit 30 px yang diizinkan SKILL.
  Pembulatan ke piksel utuh supaya 0,0278 (≈ 30/1080) tidak membuat teks 30 px tepat jadi "kecil";
  sisi pendek supaya panggung 9:16 tidak menuntut 53 px (diterima controller, Task 10 putaran 1).
- **Nilai**: jumlah temuan unik (teks + jenis + tepi; kemunculan pertama), jumlah kejadian, lalu ≤ 5
  temuan pertama — semua "terpotong" dulu (urut waktu), baru "terlalu kecil" (urut waktu):
  "t=3,0 dtk: «kata…» terpotong di tepi kanan"; lebih dari 5 → "… dan N lainnya (lihat review.json)".
- **Daftar lengkap** ada di `review.json`, `gates[L2].details`: `{samples, boxes, minPx, ignored, findings}`,
  tiap temuan `{kind: 'clipped'|'small', t, text, rect{x,y,w,h}}` plus `where`/`px` atau
  `fontPx`/`minPx`, urutan sama dengan nilai.
- **`data-review-ignore`**: node teks di bawahnya dilewati, tetapi jumlahnya (maksimum per sampel)
  dilaporkan di nilai dan `details.ignored` (anti-curang).
- **Tidak diukur** (masuk `TIDAK DIUKUR` bila L2 mengukur): teks di canvas/WebGL, shadow DOM dan
  iframe (tidak ditelusuri), teks yang dipotong `clip-path`/mask, warna teks sama dengan latar, dan
  apa pun di antara detik sampel. Ukuran teks yang diputar ditaksir dari kotak pembatas (tinggi
  `getBoundingClientRect` / `offsetHeight`), jadi bisa terbaca lebih besar dari aslinya.

### Kalibrasi kecil pada ketujuh starter

Jalan: `domGate` langsung per starter (durasi dari tabel "Starter v1.22"), berurutan, pemuat = shim
render Task 2 (`REVIEW_PUPPETEER` → shim; GSAP/three lokal, **Google Fonts diblokir** → font
cadangan sistem, sama seperti render kalibrasi Task 2). **Tabel ini diukur dengan font cadangan.**
Sejak putaran perbaikan 1, L2 mengizinkan Google Fonts saat online (bagian "Apa yang dihubungi"),
jadi pada mesin online pengukuran memakai font asli dan lebar/tinggi kotak teks bisa bergeser,
terutama temuan di ambang tepi (sorotan jurnalisme 10–22 px) dan ukuran 28–30 px (katalog). Kalibrasi
dengan font asli tidak dijalankan: shim tidak bisa melayani font starter secara offline (Archivo,
Caveat, Barlow Condensed, IBM Plex Mono, Bricolage Grotesque, EB Garamond, Cinzel, Sora, Unbounded,
Plus Jakarta Sans tidak ada di mesin; hanya Inter dan Playfair terpasang), dan uji/kalibrasi tidak
boleh memakai jaringan. Putaran perbaikan 1 menjalankan ulang ketujuh starter offline
(`REVIEW_NO_NETWORK=1` + shim): jumlah temuan unik identik (0/3/5/8/10/0/4). Tiap temuan diperiksa pada potret di detik
yang sama lewat shim yang sama (seek + dua rAF, kotak temuan digambar merah, `clipRect` biru),
bukan dari angka. Lama jalan: 0,9–1,7 dtk per explainer, 13 dtk opener (memuat three).

Kelas: **B** = benar dan cacat yang akan terlihat di video jadi; **SP-transit** = teks masuk/keluar
bingkai karena geser/dorong kamera (disengaja); **SP-dekor** = angka tahun raksasa latar yang memang
dibuat keluar bingkai; **SP-placeholder** = teks "GANTI: …" di slot foto yang akan diganti gambar
(terpotong saat kamera mendorong ke slot, atau 28–30 px saat kamera menjauh). Semua SP di bawah
**benar secara geometri** pada potret (teks memang terpotong/kecil di layar); salahnya ada di
"apakah ini cacat", bukan di pengukuran.

| Starter | Kotak teks | Vonis L2 | Temuan unik | B | SP-transit | SP-dekor | SP-placeholder |
|---|---|---|---|---|---|---|---|
| opener (8 dtk) | 0 | PASS | 0 | 0 | 0 | 0 | 0 |
| explainer (22 dtk) | 18 | WARN | 3 | 0 | 3 («350» kanan/kiri, «km/jam» kiri) | 0 | 0 |
| explainer-kartun (18 dtk) | 112 | WARN | 5 | 0 | 0 | 3 («1526») | 2 |
| explainer-jurnalisme (18 dtk) | 132 | WARN | 8 | **3** | 0 | 3 («2026») | 2 |
| explainer-katalog (18 dtk) | 116 | WARN | 10 | **1** | 0 | 3 («1972») | 6 (2 terpotong, 4 kecil 28,7–29,5 px pada kemunculan pertama; 28,3–29,9 px di semua sampel) |
| explainer-panggung (12 dtk) | 11 | PASS | 0 | 0 | 0 | 0 | 0 |
| explainer-sketsa (18 dtk) | 115 | WARN | 4 | 0 | 0 | 2 («1769») | 2 |
| **Jumlah** | | 5 WARN / 2 PASS | **30** | **4** | 3 | 11 | 12 |

Benar-positif (4), semuanya cacat starter yang belum diketahui sebelumnya:
- jurnalisme t = 6–10 dtk: «sorotan kuning» dan «.» melewati tepi bawah 10–22 px saat kamera
  mendorong; ekor huruf "g" terpotong di potret.
- jurnalisme t = 17 dtk (END, frame hold): titik di «Peringatan pakai merah.» melewati tepi kanan
  11 px; terpotong di frame terakhir.
- katalog t = 10 dtk: «SUMBER · TANGGAL · TEMPAT» 25 px (< 30 px lantai SKILL).

Opener: 0 kotak teks pada `?clean=1` karena adegan teksnya hanya placeholder `?demo=1`; L2 PASS di
sini berarti "tidak ada teks DOM", bukan "teks lolos". Panggung: 11 kotak, tidak ada temuan.

Salah-positif ukur (di luar tabel karena tergabung oleh deduplikasi): sketsa t = 11 dtk «1769»
"tepi atas 20 px" — kotak baris (ascent + `line-height`) melewati tepi, tinta angka jelas di dalam.
Kotak `Range` bukan batas tinta; teks display raksasa bisa terbaca "terpotong" beberapa puluh piksel
lebih awal. Mengukur tinta (mis. `measureText` di canvas) berada di luar aturan brief, jadi tidak
dipasang.

**Keputusan.** Ambang tidak diubah (2 px dan 30 px tetap), severity **`warn`**. 26 dari 30 temuan
unik adalah salah-positif dengan sebab jelas: teks lewat saat kamera bergerak (aturan brief menilai
"sebagian masih di dalam" sebagai terpotong, sesaat pun), angka dekoratif yang sengaja keluar
bingkai, dan teks placeholder. Tidak ada aturan dalam brief yang menghapus kelas itu tanpa juga
membuang benar-positif (sorotan jurnalisme juga terpotong karena dorong kamera). Opasitas dan
`visibility` sudah dinilai sebelum kalibrasi dan tidak menghasilkan salah-positif. Jalan keluar yang
tersedia sekarang: `data-review-ignore` pada angka dekoratif (bukan pada teks isi), dan membaca
temuan bersama potret `snap.mjs` di detik yang disebut. Lima temuan pertama di nilai sering
didominasi kelas dekor/placeholder (pada jurnalisme ketiga benar-positif ada setelah "…"): bila nilai
berakhir "… dan N lainnya", baca daftar lengkap di `review.json` → `gates[L2].details.findings`
(waktu, teks, jenis, kotak) dan periksa potret di detik-detik itu. Jumlah node teks yang dilewati
lewat `data-review-ignore` selalu tercetak di nilai ("N node teks diabaikan lewat data-review-ignore")
dan di `details.ignored`, jadi penandaan itu terlihat oleh peninjau.

Video e2e Task 18 (bagian (f)): L2 PASS, 28 kotak teks, 0 temuan — tidak ada baris baru untuk tabel ini.

### Lanjutan v1.23 (item 7: starter)

- **Frame 0 pada GSAP 3.12.5 belum diverifikasi.** Versi CDN yang dipakai starter itu tidak tersedia lokal; yang ada hanya 3.14.2 dan 3.15.0, dan tidak ada unduhan. Perbaikan frame 0 yang diuji memakai 3.14/3.15, jadi klaim bahwa frame 0 benar pada 3.12.5 tidak dibuat. Potret L2 di bawah memakai shim GSAP 3.14.2 lokal dengan font cadangan, bukan CDN 3.12.5 dan bukan font asli.
- **`?demo=1` opener.** Pola lama `tl.set([scA,la],{autoAlpha:1},0)` diganti `tl.set([scA,la],{autoAlpha:1},t)` dengan `t = 0,3`, mengikuti pola rundown `tl.set(elN,{autoAlpha:1},T)`. Kedua target tetap disetel karena `.scene` punya `opacity:0;visibility:hidden` di CSS; menghapus `scA` membuat demo gelap total (dicoba dan dibatalkan). Potret shim 3.14.2: `#line-a` `visibility:hidden` dan `opacity:0` di `t = 0/0,15`, lalu `visible` dan `opacity:1` di `t = 0,5/1,0`.
- **Header.** Komentar `v1.19.0` di ketujuh starter diganti `v1.24.0`, mengikuti `.claude-plugin/plugin.json`.
- **Linter anti-slop.** `tells.mjs` pada tiga starter yang disentuh masih melaporkan `BLOCK no-viewport` dan `NOTE no-main/h1-count` yang sudah ada sebelumnya: ketujuh starter adalah kanvas render tetap 1920×1080 untuk ekspor video, bukan halaman responsif, jadi viewport dan landmark HTML tidak relevan di sini. `TELL default-font` (katalog) dan `ambient-blobs` (opener) juga berasal dari placeholder lama. Tidak ada temuan baru pada baris yang diubah.
- **Dua cacat L2 benar dan sudah diperbaiki di sumber.** Potret sebelum (shim 3.14.2, 1920×1080, `?clean=1`, seek + dua rAF): jurnalisme `t = 6/8/10` «sorotan kuning» dan «.» melewati tepi bawah 10,6/14,5/22,3 px; `t = 17` «.» di «Peringatan pakai merah.» melewati tepi kanan 10,8 px; katalog `t = 9/10` «SUMBER · TANGGAL · TEMPAT» terukur 26,5/22,1 px (tabel kalibrasi mencatat 25 px), di bawah lantai 30 px. Sumber diubah: klaster keterangan jurnalisme (`#line1`, `#nameA`, `#handA`) naik 30 px dan `#line2` geser kiri 40 px; `.doc h6` katalog naik dari 18 px menjadi 30 px, menyamai label `.name` di starter yang sama, plus `text-wrap:balance` supaya baris kedua tidak diawali tanda titik. Potret sesudah: jurnalisme `t = 6/8/10` sisa bawah −19,5/−15,9/−8,6 px, `t = 17` titik akhir utuh (sisa kanan −30,2 px); katalog `t = 9/10` 32/31,6 px, dua baris seimbang. Ambang L2 tidak diubah (2 px dan 30 px). Potret sebelum ada di `/tmp/l5-jurnalisme.html-before-{6,10,17}.png` dan `/tmp/l5-katalog.html-before-10.png`, potret sesudah di `/tmp/l5-*-after-*.png`.

## (f) Bukti e2e v1.22 (Task 18)

Satu bumper nyata (12 dtk, 16:9, bisu) dibangun dari treatment `docs/superpowers/proof/v1.22/TREATMENT.md`
lewat `SKILL.md` langkah 3 → 3b → 4 → 5 → 5b. Rincian, potret, dan penilaian: folder
`docs/superpowers/proof/v1.22/` (`README.md` bagian Task 18, `REVIEW-1.md`, `e2e-contact-sheet-1.jpg`).

Perintah (dari folder proyek, shim `node_modules/puppeteer` seperti "Catatan render"; offline):

```
node <skill>/scripts/snap.mjs bukti 5.75 6.2 6.8                       # 3b, dua kali
URL="file://$PWD/index.html?clean=1" FPS=30 OUT=frames node <skill>/scripts/export-frames.mjs
ffmpeg -framerate 30 -i frames/f%05d.png -c:v libx264 -pix_fmt yuv420p -crf 18 bumper.mp4
REVIEW_PUPPETEER=$PWD/node_modules/puppeteer node <skill>/scripts/review.mjs bumper.mp4 \
  --html index.html --chapters 0,2,5.5,7,9.2 --series <folder seri> --episode e2e-01
```

| Jalan | Exit | Gerbang | Lama |
|---|---|---|---|
| 1 | **0** | G0 G2 G3 (hold 1,0, bab terakhir 23%) G6 4/4 (67, 100, 100, 25%) G8 1,29 L1 L3 4% L2 PASS · A1–A5, G7 (episode pertama), S1, S2 `NA` | 9 dtk |

Tidak ada jalan 2: exit 0, jadi tidak ada gerbang yang berubah antar-jalan. "Ambang diubah" hanya
`--chapters`; `--audio` tidak perlu (bawaan `optional` → video bisu `NA`). Render 153 dtk + encode
12 dtk; review 9 dtk.

Yang tetap dinilai mata, dan memang ditemukan mata, bukan mesin: frame 0 yang salah (nilai awal
objek keadaan ≠ `tl.set` di 0 — `seek(0)` pada timeline baru tidak menulisnya), kalimat yang
menyatu dengan stroke putih berlian (L2 tidak menilai warna latar), tepi keras wilayah filter SVG,
dan glow dunia yang menghapus navy pada skala dekat (bukti 3b). Juga tidak diukur: font display
(Syne diblokir offline), mutu ide, dan G7 (episode pertama). Margin G6 paling tipis ada di bab
gabungan 7–11 (25% vs ambang 11,3%).

## (g) Batas yang diketahui (v1.22.0)

- **A5 dekat ambang, belum dicek telinga.** A5 gagal di ep04 (2,8 dtk), ep10 (2,7 dtk) dan
  oltify-motion-ad (2,6 dtk) terhadap batas 2,5 dtk. Selisihnya tipis dan kemungkinan fade musik
  penutup sungguhan; agen tidak bisa mendengar, jadi ketiganya **belum** diperiksa telinga. Jalur
  pengecekan: uji earshot opsional di rencana v1.23 (hanya dengan izin eksplisit user; earshot
  perlu Python dan unduhan model besar), atau telinga user sendiri. Sampai itu terjadi, ambang 2,5
  dtk tetap tebakan terinformasi, bukan fakta. Uji earshot opsional v1.23 (satu jalan, dengan
  izin user, `docs/superpowers/proof/v1.23/earshot-trial.md`) menilai fade/ring-out akhir ketiganya
  0,86–0,96 dtk, di dalam rentang film referensi (≤ 3,04 dtk); definisinya beda dari A5, jadi ini
  mendukung dugaan fade wajar tetapi bukan ambang dan bukan telinga manusia.
- **G7 mengukur kembar/hampir kembar, bukan monoton gaya.** Hanya dimensi palette dan layout yang
  aktif, keduanya dari frame awal bab, dan severity `warn` (bagian (d)). Pertahanan terhadap
  monoton gaya ada di gerbang treatment T6 dan di S1/S2, bukan di G7.
- **T6 dan sel "tidak tahu" (diperbaiki).** Uji pekerja (Task 19) menunjukkan T6 dulu menganggap
  sel "sebelumnya" berisi "tidak tersedia" sebagai terisi. Kini sel tanpa pengetahuan nyata
  ("tidak tersedia …", "tidak tahu", "tidak diketahui", "belum ada", "belum tahu", "unknown",
  "n/a", "na", "-", "?", kata placeholder) dihitung kosong untuk hitungan "beda", dan saran T6
  menunjuk contoh skill sebagai pembanding bila belum ada episode sebelumnya. Deteksi kini juga
  menangkap kalimat pendek (≤ 6 kata) yang menggabungkan kata pengetahuan (tahu/tau/informasi/
  data/idea) dengan kata sangkalan (tidak/gak/belum/no), mis. "aku gak tau", "informasinya tidak
  ada", "no idea", "gatau"; batasnya dicatat di `references/treatment.md` §(2). "Tidak ada musik"
  tetap deskripsi nyata; kalimat panjang yang menyebut ketidaktahuan di tengahnya belum terdeteksi.
- **Starter: frame 0 melompat (diperbaiki).** `assets/starter-opener.html` menulis keadaan awal
  lewat `tl.set` di 0 yang tidak berlaku pada `seek(0)` pertama timeline yang dijeda (kamera 16 →
  13,2 dan bintang 0 → 0,85 di frame 1). Pola sama ada di keempat explainer kolase (kamera `C`
  penuh → close-up, garis `draw()` tampak di frame 0) dan `-panggung` (adegan pertama kosong di
  frame 0). Kini nilai awal literal = keadaan t=0 dan `draw()`/adegan pertama diset langsung; potret
  Chromium t=0 vs t=1/60: SSIM opener 0,82 → 0,92 (sisa napas + dorongan kamera), kartun 0,92 →
  1,00, panggung 0,88 → 1,00 (GSAP lokal 3.15 menggantikan CDN 3.12.5).
- **Uji pekerja = satu kali jalan satu model** (bukti kepatuhan, bukan bukti mutu atau
  keandalan).

## (h) Kalibrasi suara v1.23 (Task 4)

Brief Task 4 menyebut bagian ini "(f) Kalibrasi suara v1.23"; huruf (f) dan (g) sudah dipakai di
dokumen ini, jadi kalibrasi suara memakai (h).

**Data positif nyata**: tiga episode RustJunior (`content-claude/RustJunior/ep02`, `ep04`,
`ep07`, hanya dibaca). Skrip ukur ada di scratchpad dan tidak masuk repo. Skrip itu memanggil
`parseEbur` dan `findDips` dari `scripts/review/gates-audio.mjs` atas keluaran ebur128 tiap
`out/final.mp4`, dengan aturan A6 yang sama: dip harus beririsan dengan jendela ± `tolSec`.
Untuk A7 skrip memakai silencedetect −50 dB/0,05 dtk, sama seperti `silences()`. Tidak ada
jalan ffmpeg baru di repo.

### Aturan waktu produksi (diperiksa sebelum dipercaya)

- **Waktu absolut kata VO** = `plan.json` start bab + `config.leadIn` (0,4) + detik dalam bab.
  Ini sama dengan rumus `tools/build.mjs`, yang meletakkan `<audio vo-chN>` di start + 0,4. Durasi
  `final.mp4` cocok dengan `plan.total`: 486,2/486,15, 644,0/643,98 dan 636,6/636,59 dtk. Durasi
  semua `assets/vo/chN.mp3` cocok dengan `timing.json` `dur` (selisih 0 dari 22 bab).
- **`timing.json` tidak punya celah antar-kata.** Di 986 + 1338 + 1319 pasangan kata, jarak
  antar-kata selalu 0. `tools/timing.mjs` mencari jeda VO dengan silencedetect (−32 dB, ≥ 0,16 dtk)
  lalu membagi waktu bicara ke kata menurut jumlah huruf, sehingga jeda **tertelan di dalam
  rentang satu kata**.
- **Akibatnya, positif A6 diambil dari sumber `timing.json` itu sendiri.** Skrip menjalankan
  silencedetect dengan aturan yang sama pada `assets/vo/chN.mp3`. Jeda ≥ 0,6 dtk menjadi
  positif. Tiap jeda diperiksa: ia harus jatuh di dalam satu kata `timing.json` yang kelebihan
  panjangnya (panjang kata − huruf × laju median) ≈ panjang jeda. Ini cocok untuk 35/35, 56/56
  dan 40/42 jeda.
- **Contoh pengecekan.** Di ep02 ch0, jeda VO jatuh di 10,50–11,13 dtk dalam berkas VO, yaitu
  10,90–11,53 dtk di video. Di `timing.json` jeda itu ada di dalam kata "buktinya" (10,19–11,46,
  kelebihan 0,63 dtk). Pada kurva M `final.mp4`, M turun 13,8 LU di bawah I dengan rentang rendah
  0,7 dtk waktu audio.
- **Jeda VO bukan hening musik.** `tools/audio.mjs` men-duck musik ke 0,42 selama bicara dan
  melepasnya di jeda ≥ 0,35 dtk. Jadi di jeda VO musik latar justru naik; yang turun hanya
  suara narator.

**Negatif A6**: titik di tengah kalimat. Jendela 0,6 dtk diambil di tengah lima kata
berturut-turut yang tidak berisi jeda (|kelebihan| < 0,08 dtk). Jendela itu berjarak ≥ 1,5 dtk
dari jeda VO mana pun (≥ 0,16 dtk) dan dari awal/akhir VO bab. Kelompok ketiga adalah jeda bicara
pendek (0,16–0,6 dtk). Kelompok ini dicatat terpisah: bukan hening terencana, tetapi juga bukan
tengah kalimat.

### Tabel (berkas × positif/negatif × nilai × status)

"Turun" adalah I − M terendah di jendela ± tolSec, dalam LU. "Terdeteksi" berarti A6 menemukan
dip di jendela itu.

| Berkas | Kelompok | n | Turun min–median–maks (LU) | Terdeteksi @10 (awal) | Terdeteksi @8,1 (akhir) |
|---|---|---|---|---|---|
| ep02 final.mp4 (I −14,3) | positif: jeda VO ≥ 0,6 dtk | 35 | 10,4 – 12,5 – 14,5 | 35/35 | 35/35 |
| ep02 | negatif: tengah kalimat | 13 | 1,0 – 2,9 – 6,8 | 0/13 | 0/13 |
| ep02 | jeda bicara 0,16–0,6 dtk | 141 | 1,8 – 10,3 – 13,4 | 81/141 | 99/141 |
| ep04 final.mp4 (I −14,4) | positif | 56 | **9,1** – 12,5 – 14,6 | **52/56** | 56/56 |
| ep04 | negatif | 10 | 1,7 – 3,9 – 5,5 | 0/10 | 0/10 |
| ep04 | jeda bicara | 181 | 2,6 – 10,6 – 15,0 | 105/181 | 135/181 |
| ep07 final.mp4 (I −14,2) | positif | 42 | 10,7 – 27,5 – 43,0 | 42/42 | 42/42 |
| ep07 | negatif | 18 | 1,2 – 3,7 – **7,1** | 0/18 | 0/18 |
| ep07 | jeda bicara | 193 | 1,8 – 15,9 – 43,5 | 149/193 | 162/193 |
| **Gabungan** | positif / negatif | 133 / 41 | positif ≥ 9,1; negatif ≤ 7,1 | 129/133 · 0/41 | 133/133 · 0/41 |

Di ep04 empat positif gagal pada ambang 10 dengan turun 9,1–9,9 LU: 158,8 / 250,2 / 455,9 /
491,2 dtk.

Dip per menit dan peluang lolos baris hening acak (0,6 dtk, setiap 1,7 dtk sepanjang berkas):

| Berkas | Dip/menit @10 → @8,1 | Hening acak lolos @10 → @8,1 |
|---|---|---|
| ep02 | 15,1 → 17,6 | 40 % → 50 % |
| ep04 | 15,6 → 18,5 | 42 % → 54 % |
| ep07 | 18,9 → 20,1 | 51 % → 56 % |
| oltify-motion-ad-delivery (30 dtk, I −7,8) — negatif tambahan | 2 dip (3,4–25,7 dtk 34,1 LU; 27,7–30,0 dtk 45,5 LU) | 93 % → 93 % |
| remotion idempotency-v2 (50 dtk, I −24,6) — negatif tambahan | 2 → 7 dip (di @10: 4,2–4,6 dtk 10,5 LU dan ekor 48,9–50,3) | 4 % → 19 % |
| remotion optiva-revamp (36 dtk, I −25,2) — negatif tambahan | 1 dip (ekor 35,4–36,0, 10,8 LU) | 0 % → 0 % |

Ketiga video tambahan tidak punya hening terencana yang diketahui. Hasilnya dicatat apa adanya.
Di oltify, I didominasi bagian akhir yang keras, sehingga hampir seluruh video berada > 10 LU di
bawah I dan dihitung sebagai satu dip panjang.

**A7.** Positifnya adalah cue efek nyata dari `cues.json`: 27 + 28 + 24 = 79 cue swipe, pop,
stamp, whoosh dan draw. Jendela tiap efek memakai panjang dari resep `tools/audio.mjs`.

| Berkas | Cue efek | Pangsa senyap maks di jendela efek | Pangsa senyap maks di 1 dtk sesudah cue | Rentang senyap ≥ 0,3 dtk di mix |
|---|---|---|---|---|
| ep02 | 27 | 0 | 0 | 0 |
| ep04 | 28 | 0 | 0 | 0 (hanya 0,07 dtk di ujung) |
| ep07 | 24 | 0,054 (3 whoosh di batas bab) | 0,29 | 14 (batas bab, 0,3–1,3 dtk) |

**S2 `silence-then-drop`.** Tidak ada positif nyata di data ini. Tidak satu pun `cues.json`
RustJunior ep01–ep10 memuat `bgmdip`, satu-satunya resep "hening lalu masuk" di `tools/audio.mjs`.
Sebaliknya, setiap episode bernarasi punya ratusan dip ≥ 0,5 dtk yang pulih ke ≥ I − 3 LU dalam
2 dtk: 118 di ep02, 169 di ep04, 174 di ep07 (@8,1). Itu adalah jeda bicara.

### Keputusan per ambang

- **`a6.minDipLu` 10 → 8,1 (diubah).** Di sampel ini positif dan negatif terpisah: positif
  terendah 9,1 LU, negatif tertinggi 7,1 LU. Nilai baru adalah titik tengah celah,
  (7,1 + 9,1) / 2 = 8,1. Dengan 10, empat jeda VO nyata di ep04 tidak terdeteksi. Harganya:
  lebih banyak jeda bicara pendek ikut terhitung (65 % → 77 % dari 515), dan baris hening acak di
  narasi lebih sering lolos (±44 % → ±53 %). `s2` memakai `findDips` yang sama, jadi S2 ikut
  memakai 8,1.
- **`a6.minDipSec` 0,3 (tetap).** Data tidak bisa membedakannya. Dengan `windowSec` 0,4, satu
  frame rendah sudah dihitung 0,4 dtk waktu audio, jadi minDipSec ≤ 0,4 tidak menyaring apa pun.
  Tidak ada negatif yang punya frame di bawah ambang, sehingga panjang tidak pernah menjadi
  pembeda.
- **`a6.tolSec` 0,25 dan `a6.windowSec` 0,4 (tetap).** windowSec adalah sifat ebur128, bukan
  ambang. Untuk tolSec tidak ada bukti yang mendukung perubahan: negatif tetap 0/41 dengan 0,25.
- **Severity A6 tetap `warn`.** Celahnya hanya 2 LU, dari 133 + 41 titik dan satu resep produksi
  (musik yang sama, ducking yang sama). Positifnya pun adalah jeda VO, bukan hening yang
  dirancang. Yang lebih penting: A6 menghitung **turun ≥ 8,1 LU selama ≥ 0,3 dtk waktu audio**,
  dan jeda bicara biasa memenuhi itu. Di narasi, dip muncul ±18 kali per menit, sehingga ±50 %
  baris hening yang diletakkan acak tetap lolos. A6 menangkap baris hening yang jatuh di tengah
  kalimat (0/41 lolos), tetapi **tidak** bisa membuktikan bahwa hening itu dirancang.
- **`a7.maxSilentShare` 0,8 (tetap).** Tidak ada efek nyata yang tertimbun senyap. Pangsa senyap
  maksimum di jendela efek adalah 0,054. Rentang senyap nyata (ep07, batas bab) bernilai 1,0
  bila diberi cue. Celahnya 0,054–1,0, dan 0,8 ada di dalamnya; titik tengah (±0,53) memberi
  vonis yang sama untuk semua titik di sampel ini. Brief meminta 0,8 tetap kecuali ada efek yang
  tertimbun, jadi nilai tidak diubah. Severity A7 tetap `warn`, karena A7 mengukur senyap pada
  **mix**. Musik latar RustJunior terus berbunyi, sehingga A7 lolos juga bila efeknya sendiri
  tidak ada. A7 hanya cek kehadiran suara di rentang itu.
- **`s2.dropMinSec` 0,5, `dropRiseSec` 2,0, `dropRecoverLu` 3 (tetap).** Tidak ada positif nyata,
  jadi aturan `silence-then-drop` **hanya teruji sintetis** (`tests/review/series.test.mjs`). Di
  video bernarasi, deklarasi ini praktis selalu "cocok" karena jeda bicara memenuhi syaratnya.

### Jalan gabungan nyata (ep02)

Treatment minimal `docs/superpowers/proof/v1.23/ep02-cuemap.md` berisi cue map ch0 dari
`cues.json` dan tiga jeda VO ≥ 0,6 dtk. Perintahnya: `node scripts/review.mjs
…/ep02/video/out/final.mp4 --treatment ep02-cuemap.md --chapters
0,82.44,163.8,246.23,330.98,408.34`. Laporannya disimpan di `proof/v1.23/REVIEW-ep02.md`.
Hasilnya:

- A6 PASS "hening terencana ada 3/3".
- A7 PASS "5/5 (hadir, bukan selaras)".
- T0 PASS. T4–T8 FAIL karena treatment sengaja minimal dan hanya bab 1 yang diberi cue.
- Exit 1. Lama jalan 2 menit 1 dtk.

Hasil ini **belum didengar**. Agen tidak bisa mendengar, jadi kecocokan vonis dengan telinga
belum diperiksa.

### Batas yang jujur

- **Sampel kecil.** Tiga episode dari satu kanal dan satu resep audio. 133 positif dan 41 negatif.
- **Positif A6 adalah jeda bicara, bukan hening yang dirancang.** Karena itu A6 juga menghitung
  jeda bicara sebagai hening terencana.
- **A6 dan A7 hanya cek kehadiran.** A6 memeriksa turun loudness dan A7 memeriksa tidak senyap.
  Keduanya tidak mengukur selaras suara↔gambar, dan laporan tetap mencantumkannya di TIDAK DIUKUR.
- **Kalibrasi ulang.** Bila ada video dengan hening desain sungguhan (mis. `bgmdip` atau musik
  berhenti), ulangi pengukuran ini dengan hening itu sebagai positif sebelum mengubah severity.

Ringkasan batas untuk A6 dan A7: nilai `a6.minDipLu` 8,1 dipilih dari celah 7,1–9,1 LU pada tiga
episode dari **satu kanal** dengan satu resep audio yang sama, dan `a7.maxSilentShare` 0,8 hanya
diuji pada 79 cue efek dari berkas yang sama — sampel kecil, bukan populasi video. Kedua vonis juga
**belum didengar** oleh telinga manusia: agen hanya mengukur loudness dan pangsa senyap, jadi
kecocokan "hening terencana" dan "efek hadir" dengan persepsi pendengar belum diverifikasi. Nilai
kedua ambang tidak diubah oleh catatan ini.
