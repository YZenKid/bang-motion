# Changelog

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
- earshot (MIT, opsional, tidak dibundel): profil film launch terukur menjadi rujukan awal rentang A1–A5
  (sampel kecil); panduan suara menyusul.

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
