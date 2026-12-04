# Review — gerbang terukur `scripts/review.mjs`

Peninjau video bang-motion: mengukur apa yang bisa diukur mesin (gambar, gerak, suara, kode
halaman), lalu menyerahkan sisanya ke mata lewat `contact-sheet.jpg`. Dokumen ini berisi
(a) cara pakai, (b) arti tiap gerbang dan ambang akhir, (c) hasil kalibrasi pada korpus nyata
(v1.21.0, Task 7), serta catatan render dan jawaban pertanyaan terbuka.

## (a) Cara pakai

```
node scripts/review.mjs <video.mp4> [--html index.html] [--chapters 0,31,70]
     [--audio none|optional|required] [--end-hold-max 1.4] [--allow-silence 12.0-13.5[,a-b]]
     [--camera off] [--expect 1920x1080@60] [--out review/] [--json]
```

- `--html` menambah gerbang halaman L1/L3 (kode sumber starter/proyek).
- `--chapters` memberi batas bab sendiri (detik). Tanpa ini bab diambil dari potongan adegan
  (`scdet`); bila tak ada potongan, dipakai jendela sintetis 10 dtk (lihat pertanyaan f).
- `--audio optional` (default): video bisu → A1–A5 `NA`, bukan gagal. `required` → gagal.
- `--allow-silence a-b`: hening yang disengaja (A3/A4 tidak menghitungnya).
- `--camera off`: video memang tanpa kamera (G6 `NA`). Dicatat di laporan sebagai perubahan.
- `--expect WxH[@fps]`: G0 juga memeriksa resolusi/fps.
- Keluaran di `--out` (default `./review/`): `REVIEW.md`, `review.json`, `contact-sheet.jpg`.
  `--json` mencetak `review.json` ke stdout.
- Kode keluar: `0` tidak ada FAIL (WARN boleh), `1` ada FAIL, `2` kesalahan pemakaian/berkas.
- Lama jalan: klip < 1 menit 5–170 dtk; episode 8–11 menit 300–330 dtk (tiga jalan paralel)
  sampai ±650 dtk saat CPU dibagi dengan proses lain. Kalibrasi tidak melewatkan satu pun.

Ambang ada di `scripts/review.defaults.json`; `severity` per gerbang menentukan apakah
pelanggaran jadi `FAIL` atau `WARN`.

## (b) Arti tiap gerbang dan ambang akhir

| Kode | Mengukur | Ambang akhir | Severity |
|---|---|---|---|
| G0 | berkas terdekode, resolusi/fps (bila `--expect`), tidak hitam penuh (`blackdetect d=0.5 pix_th=0.1`) | porsi hitam ≤ 0,5; fps ±0,5 | fail |
| G2 | freeze beruntun terpanjang (`freezedetect -60dB d=0.25`) di luar end hold | ≤ 0,8 dtk | fail |
| G3 | end hold di ekor; porsi bab terakhir | hold 0,6–1,4 dtk; bab terakhir ≤ 25% | fail |
| G6 | gerak kamera berarah per bab: jendela 1 dtk dianggap berarah bila geser searah ≥ 2% bingkai atau ≥ 0,03 log-skala dengan keterarahan ≥ 0,6; bab "bergerak" bila pangsa jendela berarah ≥ `minWindowShare` | `minWindowShare` **0,113** (sebelumnya 0,2); gagal bila bab diam ≥ 50% bab | fail |
| G8 | ritme: koefisien variasi (std/mean) energi gerak per detik | CV ≥ 0,25 | **warn** (sebelumnya fail) |
| A1 | loudness terintegrasi | −16…−12 LUFS | fail |
| A2 | true peak (`ebur128=peak=true`; alat mencetaknya dalam dBFS, skala yang sama dengan dBTP) | > 0 dBFS gagal; > −1 dBFS peringatan | fail |
| A3 | suara pertama | ≤ 0,5 dtk | fail |
| A4 | lubang senyap tak disengaja | ≤ 1,5 dtk | fail |
| A5 | ekor suara: fade ≤ 2,5 dtk, jatuh ≤ 6 LU (penurunan diukur dari P90 loudness momentary − 2 LU) | lihat kiri | fail |
| L1 | `Math.random`, `Date.now`, `setTimeout`, `setInterval`, `@keyframes`/`animation:` di halaman | nol temuan | **warn** (sebelumnya fail) |
| L3 | keseragaman timing: porsi tween dengan pasangan (durasi, ease) terbanyak | ≤ 60% | warn |

Yang berubah dari nilai awal hanya `g6.minWindowShare`, `severity.G8` dan `severity.L1`;
alasannya di bagian (c).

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

| Berkas | Kel. | G0 | G2 | G3 | G6 (pangsa jendela berarah per bab) | G8 CV | A1 LUFS | A2 true peak (dBFS) | A3 | A4 | A5 | L1 | L3 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ep02 | mono | PASS | FAIL 3,4 dtk | FAIL bab akhir 32% | FAIL 0/3 (1,1,1%) | PASS 2,70 | PASS −14,3 | WARN −0,5 | PASS | PASS | PASS 1,5 dtk/0,1 LU | – | – |
| ep03 | mono | PASS | FAIL 4,0 | FAIL ekor tak diam, 42% | FAIL 0/4 (1,0,0,1%) | PASS 2,37 | PASS −14,5 | WARN −0,6 | PASS | PASS | PASS 1,4/0,5 | – | – |
| ep04 | mono | PASS | FAIL 5,0 | FAIL hold 0,3 | FAIL 0/4 (1,0,1,0%) | PASS 3,07 | PASS −14,4 | WARN −0,3 | PASS | PASS | FAIL 2,8 dtk/3,3 LU | – | – |
| ep07 | mono | PASS | FAIL 5,4 | FAIL bab akhir 37% | FAIL 0/4 (1,8,0,2%) | PASS 2,16 | PASS −14,2 | WARN −0,4 | PASS | PASS 1,3 | PASS 1,3/0,0 | – | – |
| ep08 | mono | PASS | FAIL 5,9 | FAIL bab akhir 43% | FAIL 1/4 (5,**69**,0,1%) | PASS 2,35 | PASS −14,2 | WARN −0,7 | PASS | PASS | PASS 1,9/1,6 | – | – |
| ep10 | mono | PASS | FAIL 2,7 | FAIL hold 0,5 | FAIL 0/5 (1,0,0,1,1%) | PASS 2,17 | PASS −14,3 | WARN −0,6 | PASS | PASS | FAIL 2,7/2,6 | – | – |
| starter kartun (18 dtk) | var | PASS | PASS 0,3 | FAIL ekor tak diam | PASS 2/2 (50,46%) | PASS 0,99 | NA | NA | NA | NA | NA | WARN setTimeout×1 | PASS 17% |
| starter jurnalisme (18 dtk) | var | PASS | PASS 0,5 | FAIL ekor tak diam | PASS 2/2 (43,54%) | PASS 0,89 | NA | NA | NA | NA | NA | WARN setTimeout×1 | PASS 17% |
| starter panggung (12 dtk) | var | PASS | FAIL 0,8 | FAIL ekor tak diam | PASS 1/1 (42%) | PASS 1,26 | NA | NA | NA | NA | NA | WARN setTimeout×1 | PASS 13% |
| starter sketsa (18 dtk, 960×540) | var | PASS | PASS 0,3 | FAIL ekor tak diam | PASS 2/2 (39,46%) | PASS 0,78 | NA | NA | NA | NA | NA | WARN setTimeout×1 | PASS 17% |
| oltify-motion-ad | var | PASS | FAIL 3,0 | FAIL bab akhir 37% | PASS 3/3 (15,33,20%) | PASS 1,35 | FAIL −7,8 | PASS −1,1 | PASS 0,1 | PASS | FAIL 2,6 dtk/5,6 LU | – | – |
| remotion idempotency-v2 | var | PASS (hitam 3%) | PASS 0,7 | PASS | PASS 4/4 (81,65,34,45%) | PASS 1,24 | FAIL −24,6 | PASS −7,1 | PASS | PASS | PASS 1,8/1,1 | – | – |
| remotion optiva-revamp | var | PASS | FAIL 3,1 | FAIL hold 2,0 | PASS 4/4 sintetis (59,35,24,36%) | PASS 2,31 | FAIL −25,2 | PASS −8,6 | PASS | PASS | PASS 1,2/0,8 | – | – |
| starter opener kerangka (8 dtk) | lain | **FAIL hitam 88%** | PASS | FAIL ekor tak diam | FAIL 0/1 (0%) | **WARN 0,04** | NA | NA | NA | NA | NA | WARN Math.random×4, setTimeout×1 | PASS 16% |
| starter opener `?demo=1` (8 dtk, 960×540) | lain | PASS hitam 0% | PASS | FAIL ekor tak diam | **FAIL 0/1 (0%)** | **WARN 0,19** | NA | NA | NA | NA | NA | WARN Math.random×4, setTimeout×1 | PASS 16% |
| content-edu 20-58-19 | lain | PASS | FAIL 6,4 | FAIL hold 2,1 | FAIL 0/9 sintetis (0–11%) | PASS 2,76 | PASS −13,8 | PASS −2,5 | PASS | PASS | PASS 0,3/0,8 | – | – |
| laravel-rust-taylor | lain | PASS | FAIL 2,5 | FAIL ekor tak diam | FAIL 10/37 sintetis (0–26%) | PASS 2,66 | PASS −15,4 | PASS −1,7 | PASS | PASS | PASS 1,0/0,0 | – | – |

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

Pada tingkat video, rentang `minWindowShare` yang memisahkan kedua kelompok adalah sekitar
**0,01–0,199**. Batas bawah: di bawah ±0,01 sebagian besar bab episode monoton (kebanyakan bernilai ≤ 0,01) tidak lagi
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

**L1 — severity → `warn`.** Ketujuh starter masih gagal L1 pada kode sungguhan: semua punya
`var to = setTimeout(res, 4000)` (cadangan bila klip tidak termuat) dan starter-opener.html
memakai `Math.random` (posisi debu ditabur sekali saat setup, baris 223–224). Keduanya tidak
membuat render tak deterministik dalam praktik, tetapi L1 memang mendeteksinya. **Tindak lanjut
terpisah (bukan rencana ini):** bersihkan starter — PRNG berbenih untuk debu, hapus timeout
cadangan pemuatan klip — lalu kembalikan L1 ke `fail`.

**Gerbang lain (tidak dikalibrasi di rencana ini, dicatat jujur):**
- G2 (freeze > 0,8 dtk) gagal di hampir semua video bersuara, termasuk oltify (3,0) dan optiva
  (3,1); panggung pas di batas (0,8). Ambangnya mungkin terlalu ketat untuk video dengan tahan
  baca, tetapi `g2.*` di luar cakupan Task 7.
- G3 gagal di semua starter ("ekor tidak diam"): starter memang tidak punya end hold; ini
  sesuai fungsi starter sebagai kerangka.
- A1: dua render Remotion −24,6/−25,2 LUFS dan oltify −7,8 LUFS — temuan benar (terlalu pelan /
  terlalu keras), bukan salah ukur.
- A2: semua episode RustJunior WARN (−0,3…−0,7 dBFS): headroom kurang dari 1 dB, temuan benar.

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
(`?demo=1`) hitam 0%. `g0.*` di luar cakupan
Task 7; dicatat sebagai kekhawatiran.

**(f) Bab dari scdet pada video panjang — kasar.** Episode 8–11 menit hanya mendapat 3–5 bab
(bab terpanjang 245 dtk) dari 7 bab sungguhan, sehingga penilaian G6 per bab dan porsi bab
terakhir G3 menjadi kasar. Video tanpa potongan terdeteksi (optiva, content-edu, laravel,
explainer starter) jatuh ke jendela sintetis 10 dtk — itu bekerja (laravel 37 jendela) tetapi
bukan bab. Saran: pakai `--chapters` dari rundown untuk video panjang.
