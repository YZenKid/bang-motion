# Changelog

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
