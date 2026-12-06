# Changelog

## 1.24.0 — 2026-12-06

**Tindak lanjut v1.23.0** — gerbang pacing baru, perbaikan deteksi, dan Starter yang lebih bersih. Ambang lama tidak diubah; `0,25` dan `0,6–1,4` dipakai apa adanya dari `scripts/review.defaults.json`.

- **T10 (pacing sebelum build, `warn`).** Pangsa bab terakhir dihitung dari `Bab:` dan ujung rentang pada baris rundown; tahan akhir dibaca dari `diam … (HOLD x)`. Keduanya memakai `g3.lastChapterShareMax` 0,25 dan `g3.holdMin`/`holdMax` 0,6–1,4 dtk. T10 `PASS` tanpa vonis bila tidak ada baris `diam`/`HOLD` yang terbaca — itu berarti tidak terukur, bukan bukti pacing sudah benar. Treatment bukti v1.22 tetap exit 0 (T10 `PASS`, bab akhir 0,23, tahan akhir 1,0 dtk).
- **T6 lebih ketat.** Sel "tidak tahu" yang ditulis sebagai kalimat pendek (≤ 6 kata) dengan kata pengetahuan dan kata sangkalan ("aku gak tau", "informasinya tidak ada", "no idea", "gatau") kini dihitung kosong. "Tidak ada musik" tetap deskripsi nyata; kalimat panjang yang menyebut ketidaktahuan di tengahnya belum terdeteksi. Batasnya ditulis di satu tempat di `references/treatment.md`.
- **Uji race ledger benar-benar terpicu.** Uji stres 20 putaran × 10 penambah dari kunci basi menghasilkan 80 galat balapan yang dilaporkan dan 120 entri; tiap "berhasil" ada di ledger, rantai valid, tidak ada kunci orang lain yang dihapus. Kode `ledger.mjs` tidak perlu diubah: jalur `LedgerError` sudah melaporkan, bukan kehilangan diam-diam.
- **S1 tidak bisa disusutkan diam-diam.** Aspek `variable` yang pernah dideklarasikan episode sebelumnya tidak boleh hilang dari `SERIES.json` (FAIL). Deklarasi parsial episode sebelumnya dihitung berbeda supaya `need` tidak turun. Kunci `chapters` di `episode.brief.json` diterima tetapi tidak lagi divalidasi atau dipakai. Dua batas jujur tetap dicatat di `references/seri.md`: penurunan `min-different-from-last` tidak bisa dibandingkan karena ledger menyimpan `seriesSha256`, dan nilai teks bebas yang beda nama saja belum terdeteksi.
- **Riwayat diperbaiki.** Klaim di CHANGELOG 1.21.0 bahwa profil film earshot menjadi rujukan awal A1–A5 dihapus dan dikunci tes docs. earshot tetap kredit opsional, tidak dibundel, tidak ada kode di `scripts/`.
- **Starter.** Komentar header ketujuh starter memakai v1.24.0. Pola `?demo=1` opener menyalakan adegan dan kalimat pada pintu pertama, bukan di frame 0. Dua cacat L2 di jurnalisme (teks terpotong) dan katalog (label 18 px) diperbaiki di sumber dan diverifikasi dengan potret Chromium lokal; ambang L2 tidak diubah. **Frame 0 pada GSAP 3.12.5 belum diverifikasi** — hanya 3.14.2/3.15.0 yang tersedia lokal, dan tidak ada unduhan. Potret memakai shim 3.14.2 dengan font cadangan.
- **Batas A6/A7 dicatat ulang.** `a6.minDipLu` 8,1 berasal dari tiga episode satu kanal dengan satu resep audio; `a7.maxSilentShare` 0,8 hanya diuji pada 79 cue dari berkas yang sama. Sampel kecil dan belum didengar telinga; kedua nilai tidak diubah.
- **Kecil.** `REVIEW.md`/`review.json` ditulis atomik lewat berkas sementara lalu rename; `browser.mjs` memuat puppeteer dari jalur eksplisit, bukan cwd; cabang `motion.mjs` yang tidak pernah tercapai dihapus. Fixture A2 dikalibrasi ulang: puncak AAC bergantung versi ffmpeg, jadi tes kini menjaga puncak tetap dekat 0 dBFS sebelum menilai vonis (ambang A2 tidak diubah).
- **Uji.** `node --test tests/review/`: 511 tes, 497 lulus, 0 gagal, 14 dilewati tanpa `REVIEW_PUPPETEER`; 511/511 lulus dengan `REVIEW_PUPPETEER`. Uji DOM browser 28/28 lulus. `node scripts/review.mjs --treatment docs/superpowers/proof/v1.22/TREATMENT.md` exit 0.

## 1.23.0 — 2026-12-05

**Panduan suara, cue map penuh, dan A6/A7** (pada `scripts/review.mjs`)

- **Cue map penuh di treatment (T8/T9).** `TREATMENT.md` memuat cue map (tabel `bab | detik | gambar | suara |
  jenis | penyebab`, ditambah `Suara:` dan `Belok: … @ detik`). T8 (fail) memeriksa tiap bab punya
  cue dan bentuk barisnya; T9 (warn) memeriksa ada hening yang disengaja sebelum belokan dan 2–5
  efek untuk film yang dipimpin musik. Treatment v1.22 tanpa cue map tetap terbaca (T9 WARN).
- **Video + `--treatment`.** `review.mjs <video> --treatment TREATMENT.md` sah (v1.22: exit 2). Bab
  diambil dari `Bab:` dan hening dari cue map (ditambahkan ke `--allow-silence`); keduanya dicatat di
  "ambang diubah", `--chapters` eksplisit menang, bab yang melewati durasi dipotong dengan satu
  PERINGATAN, dan bab treatment yang bergeser > 1 dtk dari potongan scdet diperingatkan. T0–T9 ikut di
  laporan; cue di luar durasi video diabaikan dan disebut.
- **A6 (hening terencana) dan A7 (suara yang dijanjikan hadir), severity `warn`.** A6: tiap baris
  `hening` harus beririsan dengan dip nyata (turun ≥ `a6.minDipLu` selama ≥ 0,3 dtk waktu audio).
  A7: tiap baris musik/foley/ambience/vo tidak lebih dari 80% senyap. **Keduanya hanya memeriksa
  kehadiran, bukan selaras suara↔gambar** (tetap TIDAK DIUKUR). A6 menghitung jeda bicara VO juga:
  penempatan acak lolos ±50% pada episode bernarasi. A7 mengukur campuran, jadi musik latar yang
  menyala terus bisa meloloskannya walau efeknya hilang.
- **Hasil kalibrasi jujur** (tiga episode RustJunior ep02/ep04/ep07 dan tiga video pembanding,
  `references/review.md` (h)): `a6.minDipLu` **10 → 8,1** (positif terendah 9,1 LU, 133 titik; negatif
  tertinggi 7,1 LU, 41 titik di tengah kalimat; 8,1 titik tengah). `a7.maxSilentShare` 0,8 tetap (tidak
  ada efek nyata terkubur; maksimum 0,054). Celahnya hanya 2 LU dari satu resep produksi, positifnya
  jeda bicara, bukan hening yang dirancang, sehingga A6 tetap `warn`. Menurunkan ambang juga
  melonggarkan A6 sedikit dan memengaruhi S2. Tidak ada yang didengar telinga.
- **S2 `silence-then-drop`.** S2 kini mengukur bentuk suara yang dideklarasikan: dip ≥ 0,5 dtk lalu
  naik kembali dalam 2 dtk. `music-led`/`foley-led` tetap "dinilai telinga". Pada video bernarasi
  deklarasi ini hampir selalu cocok, dan tidak ada positif nyata (tidak ada `bgmdip` di cues RustJunior);
  diuji hanya sintetis. S2 `warn`.
- **`references/suara.md`.** Resep (musik memimpin, 2–5 efek, tiap suara punya penyebab di layar,
  palet bahan tunggal, hening sebelum belokan), cara menulis cue map, penyerahan naskah VO + cue map
  (`explainer.md` "Penyerahan"), tabel apa yang diukur vs tidak, dan bagian earshot opsional.
- **earshot: uji earshot dijalankan satu kali di satu mesin (2026-12-06), dengan izin eksplisit user.**
  `critique` menilai ep04 launch-grade 21/23, ep10 launch-grade 21/23, oltify needs work 15/23;
  `timeline` pada ep02: 67% cue punya onset dalam ±40 ms (peluang acak 48%), 89% dalam ±100 ms
  (peluang acak 86%). earshot adalah telinga kedua yang opsional, **bukan gerbang** dan bukan sumber
  ambang: tidak dibundel, dan tidak ada kode di `scripts/` yang menyebut atau memanggilnya (dijaga
  uji). Batas jujur: satu jalan, satu mesin, bukti anekdot; rentang referensinya dari 7 film launch,
  bukan explainer bernarasi; definisi fade akhirnya beda dari A5. Ambang A1–A5 tetap dari kalibrasi
  korpus sendiri. Rincian: `docs/superpowers/proof/v1.23/earshot-trial.md`.
- **Label dan dokumen.** T0–T8 → T0–T9 dan A1–A5 → A1–A7 di SKILL.md, `treatment.md`, `review.md`,
  README; klaim "jalan terpisah" untuk treatment dan video dihapus; langkah 5b memakai
  `--treatment TREATMENT.md` menggantikan `--chapters` manual; `brief-pekerja.md` memakai perintah
  gabungan yang sama.
- **Kredit.** motion-anything (Apache-2.0) dan motionmaxxing (Apache-2.0): gagasan, ditulis ulang;
  lemo-opuscar (lisensi khusus): hanya metode dan gagasan dengan kata sendiri, tanpa kode atau teks
  disalin; earshot (MIT): gagasan pemeriksaan telinga saja, tidak dibundel.

**Batas yang diketahui**
- Selaras suara↔gambar tidak diukur siapa pun di skill ini; A6/A7 hanya kehadiran. "Belum didengar".
- A5 ep04/ep10/oltify (2,6–2,8 dtk vs 2,5) masih belum dicek telinga.

## 1.22.0 — 2026-12-05

**Lapisan sutradara, anti-slop, dan variasi** (pada `scripts/review.mjs` v1.21)

- **Treatment + pemeriksa.** `TREATMENT.md` ditulis sebelum membangun (tiga kandidat, pilihan beralasan,
  rencana kamera, tabel "bukan yang sebelumnya") dan diperiksa `review.mjs --treatment` (gerbang T0–T8;
  kemiripan = koefisien overlap kata isi, ambang 0,6). Sel "sebelumnya" tanpa pengetahuan nyata ("tidak tahu", "tidak tersedia …",
  "belum ada", "n/a", "?", placeholder) dihitung kosong untuk hitungan "beda"; bila belum ada episode
  sebelumnya, pembandingnya contoh skill (`references/treatment.md`, Contoh terisi).
- **Bukti tampilan + batas dua jalan.** Potret `snap.mjs` di detik kunci sebelum render akhir; perbaikan
  dibatasi dua kali jalan review (jalan kedua, bila masih `1`, diserahkan apa adanya).
- **Sidik jari + LEDGER + G7/S1/S2.** Tiap review mencatat sidik jari video ke `LEDGER.json`
  (`bang-motion-ledger/1`, rantai hash dengan kanonisasi `canonicalJson`); `SERIES.json` dan
  `episode.brief.json` untuk mode seri. **Hasil kalibrasi jujur:** G7 dikirim sebagai **warn**, dengan
  hanya dimensi palette dan layout yang aktif (empat lainnya mati karena tidak memisahkan kelompok).
  G7 menangkap video kembar/hampir kembar (15/15 kembar terpicu, 0/84 lintas), **bukan** monoton gaya.
  "Kembar" kalibrasi itu adalah episode RustJunior bersaudara yang isinya berbeda; terpicu hanya karena
  semua frame awal babnya kertas krem kosong yang sama (artefak pengambilan sampel, `references/review.md`
  (d)). Salinan encode ulang diukur: bumper 12 dtk CRF 23/30 resolusi sama palette 0,0019, layout 0,0094
  (tertangkap); diperkecil ke 720p layout 0,078 > 0,044 (lolos).
  Di mode seri dengan palette+grid sebagai identitas G7 `NA`. Pertahanan terhadap monoton adalah
  gerbang treatment T6 dan S1/S2, bukan G7. Korpus kecil (satu seri, tujuh starter satu keluarga).
- **L2 (teks DOM terpotong/terlalu kecil).** Browser tanpa kepala lewat `--html`; `minTextFrac` 0,0278,
  severity **warn**. Diukur pada ketujuh starter: 30 temuan unik, 4 benar-positif (cacat starter yang
  belum diketahui), 26 salah-positif bersebab jelas (teks transit, angka dekor, placeholder).
- **Slop + anggaran.** Daftar slop dari audit korpus di `references/anti-ppt.md`; `Pakai bila` /
  `Jangan bila` untuk ke-19 teknik dan 30 baris menu; anggaran menahan diri (restraint budget).
- **Starter bersih + L1 `fail`.** Ketujuh starter dibersihkan dari kode tak deterministik; L1 naik dari
  `warn` ke `fail`. Starter opener mendapat dorongan kamera berarah.
- **G6 end hold.** Ekor end hold dikeluarkan dari G6 dan aturan dua bab (bab diam ≥ 50% **dan**
  ≥ min(2, n) bab); 0/17 vonis korpus berubah.
- **Bukti nyata.** Treatment nyata lolos pemeriksa; bumper e2e 12 dtk dari treatment itu, review exit
  `0` tanpa putaran perbaikan (frame 0 yang salah ditemukan mata, bukan mesin). Uji pekerja: **satu kali
  jalan satu model kecil** lewat opencode — bukti kepatuhan terhadap brief, bukan bukti mutu atau
  keandalan; videonya bersih tapi tipis.

**Batas yang diketahui**
- earshot **tidak** dijalankan; A5 ep04/ep10/oltify (2,6–2,8 dtk vs 2,5) belum dicek telinga. Jalur:
  uji earshot opsional v1.23 hanya dengan izin user, atau telinga user.
- Lompatan frame 0 pada starter (`tl.set` di 0 tidak berlaku pada `seek(0)` pertama timeline yang
  dijeda) **diperbaiki** di gelombang perbaikan akhir: nilai awal `S` di `starter-opener.html` dan `C`
  di keempat explainer kolase = keadaan t=0; `draw()` dan adegan pertama `-panggung` langsung diset.
  Diverifikasi dengan potret Chromium t=0 vs t=1/60 (GSAP lokal 3.15, bukan 3.12.5 CDN): SSIM
  opener 0,82 → 0,92 (sisa = napas kamera dan dorongan), kartun 0,92 → 1,00, panggung 0,88 → 1,00.
- Dibiarkan (minor): `REVIEW.md`/`review.json` tidak ditulis atomik; puppeteer untuk L2 ter-resolve
  dari folder kerja lebih dulu; cabang tak terjangkau di `motion.mjs`; komentar kepala starter masih
  menyebut v1.19.0; tiga cacat L2 starter (jurnalisme ×2, katalog 25 px); trailer commit campuran.
- T6 dulu meloloskan sel "tidak tersedia" (terlihat di uji pekerja); **diperbaiki** di gelombang
  perbaikan akhir: sel seperti itu dihitung kosong. Treatment pekerja (`worker-TREATMENT.md`) kini
  gagal T6 2/6; treatment bukti (`TREATMENT.md`) tetap lulus. Frasa dicocokkan di awal sel; "tidak
  ada …" sengaja tidak termasuk ("tidak ada musik" deskripsi nyata), jadi ketidaktahuan yang ditulis
  dengan kata lain masih lolos.
- Sisa celah S1 (`references/seri.md` "Batas yang jujur"): (a) menyusutkan `variable`/mengosongkan
  daftarnya bersama brief menurunkan syarat = min(`min-different-from-last`, aspek bersama) — terlihat
  sebagai "SERIES.json berubah", tidak diblokir; (b) entri sebelumnya yang deklarasinya tidak lengkap
  menurunkan syarat episode berikutnya; (c) nilai teks bebas yang beda nama saja dihitung berbeda.
  Teks S1 kini jujur bila tidak ada yang dibandingkan ("tidak dibandingkan: <ep> tanpa deklarasi",
  "tidak ada aspek bersama", "belum ada episode sebelumnya").
- Ubahan langsung pada `scripts/review.defaults.json` tidak terdeteksi dan tidak dicatat di
  `REVIEW.md` (hanya flag CLI); jaga berkas itu di git.
- Cue map penuh, `suara.md`, A6/A7 menyusul di v1.23.

**Uji**
- `node --test tests/review/` — 400 lulus, 14 dilewati (integrasi DOM butuh `REVIEW_PUPPETEER`); sesudah gelombang perbaikan akhir.

**Terinspirasi dari / kredit**
- motion-anything (Apache-2.0): lapisan sutradara yang merencanakan sebelum membangun.
- motionmaxxing (Apache-2.0): gerbang berskrip, laporan jujur, dan daftar yang dihindari.
- lemo-opuscar (lisensi khusus): **metode saja**, kata-kata kami sendiri, tanpa kode atau teks disalin.
- earshot (MIT): hanya ide, **tidak dibundel**, tidak dijalankan.

## 1.21.0 — 2026-12-04

**Peninjau Mekanis — gerbang review (`scripts/review.mjs`)**
- Satu perintah mengukur MP4 jadi dengan ffmpeg + Node (tanpa unduhan, tanpa paket baru):
  `node scripts/review.mjs hasil.mp4 [--html index.html]`. Keluaran: `REVIEW.md` (tiga blok tetap
  DIUKUR / DINILAI MATA / TIDAK DIUKUR), `review.json`, `contact-sheet.jpg`. Kode keluar `0` tidak ada
  FAIL, `1` ada FAIL, `2` tidak bisa mengukur.
- Gerbang: G0 (berkas, resolusi/fps, frame hitam > 50 %), G2 (frame mati, peringatan), G3 (end hold, bab terakhir), G6 (gerak
  kamera berarah per bab, menolak napas), G8 (ritme), A1–A5 (loudness, true peak, suara pertama, lubang
  senyap, ekor suara), dan dengan `--html` L1 (kode tak deterministik) serta L3 (keseragaman tween).
- Anti-curang: ambang di `scripts/review.defaults.json`; opsi `--end-hold-max`, `--allow-silence`,
  `--audio`, `--camera off`, `--chapters` hanya boleh lewat CLI dan **dicatat** di `REVIEW.md`.
  `--end-hold-max` hanya bisa mempersempit (batas efektif = min(1,4; nilai)).
- Keluaran lama (`REVIEW.md`, `review.json`, `contact-sheet.jpg`) dihapus di awal tiap run, jadi run
  yang gagal (exit 2) tidak meninggalkan laporan lama yang terbaca sebagai hasil baru. Contact sheet
  dibatasi 24 bab (merata) dan bila gagal dibuat, hasil gerbang tetap ditulis. Proses ffmpeg yang
  dihentikan sinyal (mis. SIGKILL karena memori penuh) dilaporkan satu kalimat dengan nama sinyalnya.
- `SKILL.md` langkah 5b "Gerbang review (wajib)": `0` boleh menyerahkan; `1` perbaiki semua temuan lalu
  jalankan sekali lagi, masih `1` → serahkan dengan `REVIEW.md` apa adanya; `2` perbaiki masalah ukur.
  Butir Checklist yang kini terukur dialihkan ke satu baris rujukan; butir yang tetap dinilai mata ditandai.

**Kalibrasi pada korpus nyata** (`references/review.md`)
- Enam episode monoton, tujuh video bervariasi, dan empat pembanding. Hanya tiga nilai yang berubah dari
  tebakan awal: `g6.minWindowShare` 0,2 → **0,113**; severity G8 `fail` → **warn** (tidak memisahkan
  kelompok, arahnya terbalik); severity L1 `fail` → **warn** (ketujuh starter memakai `setTimeout` cadangan
  pemuatan; hanya starter-opener memakai `Math.random` (debu)). L3 juga `warn`; gerbang lain `fail`.
- Putaran konvergensi (agar langkah 5b bisa selesai — dengan ambang pertama ketujuh belas video korpus
  keluar `1`): severity G2 `fail` → **warn** (freeze bervariasi 3,0–3,1 dtk dan monoton 2,7–3,4 dtk
  tumpang tindih); porsi bab terakhir G3 hanya dinilai untuk bab dari `--chapters` (bab scdet kasar);
  `g0.pixTh` **0,05** (render gelap starter-opener tidak lagi terhitung 88 % hitam; hitam murni dan
  #0a0a14 tetap tertangkap); trek audio senyap total → A1–A5 **NA** (`--audio required` → FAIL);
  `--chapters` dicatat di "ambang diubah".
- Batas yang dinyatakan terus terang: pemisahan G6 bergantung pada memindahkan starter-opener `?demo=1`
  dari kelompok bervariasi; korpus kecil dan mengelompok (enam episode satu seri, empat dari tujuh
  video bervariasi dari keluarga starter).

**Batas yang diketahui**
- Bab dari `scdet` kasar pada video panjang; pakai `--chapters`.
- G0 masih menghitung latar hampir hitam (sekitar #0a0a14 dan lebih gelap) sebagai hitam.
- Lama jalan: menit untuk video 8–11 menit.
- Peninjau mengukur lantai, bukan selera: blok DINILAI MATA tetap butuh mata.
- L2 (teks terpotong, DOM) **tidak** ada di rilis ini; digeser ke v1.22.0 bersama lapisan sutradara
  dan variasi. Panduan suara (`suara.md`) menyusul di rilis berikutnya.

**Uji**
- `node --test tests/review/` — 136 uji (klip sintetis dari ffmpeg; termasuk uji yang mengunci default
  terkirim).

**Terinspirasi dari**
- motionmaxxing (Apache-2.0): gerbang berskrip sebelum diserahkan dan laporan jujur yang memisahkan terukur dari tidak.
- motion-anything (Apache-2.0): memperlakukan ragam durasi/easing sebagai hal yang bisa diperiksa.
- lemo-opuscar (lisensi khusus): **metode saja**, ditulis ulang dengan kata-kata kami, tanpa kode atau
  teks yang disalin — satu putaran perbaikan sebelum diserahkan.
- earshot (MIT, opsional, tidak dibundel): gagasan pemeriksaan telinga; panduan suara menyusul.

## 1.20.0 — 2026-11-28

**Handoff ke HyperFrames, Remotion, dan ArtCraft**
- `index.html` tetap sumber tunggal; satu adapter opsional per tujuan di `scripts/handoff/`:
  `to-hyperframes.mjs` (proyek HyperFrames, root composition), `remotion/` (template Remotion yang
  memutar halaman lewat iframe), `pack-artcraft.mjs` (MP4 + manifest). Panduan, pilihan tujuan, dan
  tabel teruji/belum teruji di `references/handoff.md`.
- HyperFrames dan Remotion diuji penuh pada ketujuh starter (render penuh, PSNR terhadap
  `export-frames.mjs`, 9:16, Remotion 60 fps); HyperFrames juga pada kualitas, jumlah worker, format,
  GPU, dan `--docker`.
- Layer footage `clip()`: di HyperFrames belum otomatis (adapter mencetak peringatan; langkah manual
  di panduan); di Remotion render dengan `--gl=swangle` (`prep.mjs` mengingatkan).
- Sisi ArtCraft ditandai **on going**: paket MP4 + manifest sudah jalan dan teruji, resep per produk
  belum diverifikasi.

**Perbaikan alat**
- `scripts/export-frames.mjs` dan `scripts/snap.mjs` memakai `--disable-accelerated-video-decode`:
  halaman ber-`<video>` tidak lagi gagal membuat konteks WebGL atau menampilkan klip hitam.
- `starter-opener` mengisi `W,H` di `window.OPENER`, sehingga 9:16 terbaca benar.

## 1.19.0 — 2026-09-15

**Ukuran shot — kamera ke elemen**
- "Zoom in-out" dirumuskan sebagai pergantian ukuran shot (wide ↔ medium close-up ↔ close-up) ke
  elemen yang sedang bercerita, bukan napas kamera beberapa persen yang hampir tak terlihat.
- Panduan memilih target dan waktu, dua tempo gerak, rig kamera dengan skala dari ukuran elemen
  dan klem tepi dunia, label di lapisan layar (`references/techniques.md` §3b).

## 1.18.0 — 2026-09-15

**Video sebagai layer footage**
- Semua starter membawa helper `clip(el, {at, in, out, rate, hold})`: klip video mengikuti jam
  timeline — sinkron saat diputar, tepat saat scrub — dan bisa dipotong, diperlambat, ditahan,
  di-mask, serta dianimasikan bersama elemen lain.
- `scripts/snap.mjs` dan `scripts/export-frames.mjs` menunggu frame klip siap, sehingga ekspor MP4
  tetap presisi frame.
- Panduan pemakaian, sumber klip (file sendiri, generate lewat MCP, stok berlisensi), format, dan
  pola layout di `references/techniques.md` §9b.
- Deliverable tetap `index.html` (+ `assets/` bila memakai klip atau audio), tanpa file peluncur.

## 1.17.0 — 2026-09-14

**Opener dan promo**
- Kerangka dipilih, bukan diwarisi: tiga kandidat konsep dari menu 19 konsep, sidik jari
  struktur yang dibandingkan dengan proyek sebelumnya, komponen kanonik paling banyak dua,
  dan starter opener tanpa urutan adegan contoh (`references/opener-konsep.md`,
  `assets/starter-opener.html`).
- Contoh urutan tiap konsep adalah prinsip, bukan naskah: pembuka/penutup dan momen khas
  tidak disalin; palet, bentuk, dan properti diturunkan dari brand, tiap warna menyebut
  sumbernya.
- Panduan animasi UI untuk app/SaaS, kamera yang mengikuti klik penting, dan foto dalam
  opener (foto user, generate lewat MCP, atau stok berlisensi).

**Tipografi, latar, render**
- Sorotan kata opsional; judul dan klaim tanpa titik otomatis.
- Latar tidak pernah statis; warna latar boleh berganti kapan dibutuhkan dengan pemicu
  terlihat. Grainy gradient dengan jaga-jaga encode. Menu gaya render objek.

**Explainer**
- Enam gaya: aksi kontinu, kartun kolase, jurnalisme visual, katalog putih, sketsa vintage,
  dan kartun panggung (`references/explainer.md`, `references/kartun-panggung.md`).

**After Effects**
- Dibangun langsung lewat bridge/MCP Higgsfield (`references/ae-bridge-higgsfield.md`,
  `scripts/ae/bridge/`).

**Alat kerja**
- Verifikasi visual per detik kunci (`scripts/snap.mjs`), ekspor MP4
  (`scripts/export-frames.mjs`), pemotong jeda VO (`scripts/vo-pauses.html`).
