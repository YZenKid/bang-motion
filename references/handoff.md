# Handoff — membawa karya Bang Motion ke Remotion, HyperFrames, dan ArtCraft

Dibaca bila user sudah punya `index.html` Bang Motion (atau akan membuatnya) dan ingin hasilnya
dilanjutkan di tool lain. Beda dengan bridge After Effects (`ae-bridge-higgsfield.md`, agen MEMBANGUN
scene di dalam AE): di sini `index.html` tetap **sumber tunggal** dan tiap tujuan punya satu adapter.
Tidak ada sinkron balik: suntingan di tujuan tidak kembali ke `index.html`.

Semua adapter membaca ukuran dan durasi dari `window.OPENER.W/H/DURATION`, jadi 16:9 dan 9:16 sama-sama
benar. Semuanya opsional: bila puppeteer/ffmpeg/Remotion/HyperFrames tidak ada, skrip mencetak satu baris
petunjuk dan berhenti.

## Pilih tujuan

| User ingin… | Pakai | Hasil |
|---|---|---|
| Menyunting/merender sebagai proyek **HyperFrames** (Studio, preview, render) | `scripts/handoff/to-hyperframes.mjs` | folder proyek HyperFrames: satu root composition |
| Menyusun di **Remotion** (overlay, audio, komposisi React di sekitarnya) | `scripts/handoff/remotion/` | proyek Remotion yang memutar halaman lewat iframe |
| Melanjutkan di **FilmCraft/SoundCraft/EffectCraft/VectorCraft** (timeline, VO, titel) — *on going* | `scripts/handoff/pack-artcraft.mjs` | `video.mp4` + `manifest.json` (+ PNG) |
| Hanya MP4 | `scripts/export-frames.mjs` + ffmpeg | MP4 |

## HyperFrames — `to-hyperframes.mjs`

```bash
node <path>/scripts/handoff/to-hyperframes.mjs index.html hf-proyek [--force] [--check]
```

Halaman dijadikan **root composition** (satu `index.html`, `data-composition-id="main"`, durasi/ukuran dari
meta), bukan sub-composition `<template>`: uji coba menunjukkan bentuk root lolos `hyperframes check`
dan memuat Three.js maupun starter 2D apa adanya. GSAP dan Three.js (peta impor `./assets/vendor/...`)
diunduh ke `assets/vendor/`; font Google dibiarkan (kompiler HyperFrames mengambilnya sendiri).
`--check` menjalankan `hyperframes check --json` (perintah dari env `HYPERFRAMES_CLI`, default `npx hyperframes`).
Hasilnya juga memuat `bang-meta.json`.

Aturan penulisan ulang yang diterapkan (semuanya ditemukan lewat `hyperframes check`; rinciannya di
`docs/superpowers/specs/2026-11-26-bridge-handoff-spike.md`):

- `?clean=1` dipaksa lewat `history.replaceState`; `<audio id="vo">` kosong menjadi `<span hidden>`.
- timeline didaftarkan `window.__timelines["main"]=tl` dalam blok skrip yang sama dengan `window.OPENER=`.
- `repeat:-1` menjadi `ceil(DURATION*100)+1` (cukup panjang untuk ayunan 0,18 dtk tanpa loop tak hingga).
- loop `onComplete→play(0)` dihapus; loop `requestAnimationFrame(nama)` dibuang.
- `Math.random` menjadi PRNG ber-seed, jadi render deterministik tetapi hiasan acak tidak persis sama
  dengan memuat halaman asli.
- event `hf-seek` memanggil `OPENER.seek(t)` dengan penjaga re-entrancy.

Batas: satu scene utuh (tidak dipecah per adegan); suara tidak ikut (tambahkan `<audio>` di HyperFrames);
render pertama butuh jaringan untuk font.

**Layer footage `clip()` tidak ikut otomatis.** Adapter tidak menyalin aset lokal dan `<video>` tidak punya
`data-start`, jadi `hyperframes check` melapor `media_missing_data_start` dan `missing_local_asset`; adapter
mencetak satu baris `peringatan:` bila halaman memuat `<video>` aktif. Jalan manual yang sudah dicoba dan
berhasil (klip 4 dtk mulai detik 1, `in:0`): salin file klip ke `assets/` proyek, tambahkan
`data-start="1" data-duration="4" data-track-index="1"` pada `<video>`, hapus pemanggilan `clip(...)`.
Klip tampil di tempat dan waktu yang sama dengan referensi (PSNR 29,5 dB; selisihnya selisih warna dekode video
di dalam kotak klip). Otomatisasi langkah ini belum dibuat; alternatifnya jalur MP4.

## Remotion — `scripts/handoff/remotion/`

Template yang disalin keluar repo (rinci di `README.md` di dalamnya):

```bash
cp -r scripts/handoff/remotion ~/proyek-remotion && cd ~/proyek-remotion && npm i
node prep.mjs /jalan/ke/index.html
npx remotion render src/index.ts BangMotion out.mp4 --concurrency=1
```

Tambahkan `--props='{"fps":60}'` untuk 60 fps. `BangMotion` memutar halaman di iframe, menahan render
sampai `OPENER.ready`, lalu tiap frame memanggil `OPENER.seekFrame/seek(frame/fps)` + dua `requestAnimationFrame`
(urutan yang sama dengan `export-frames.mjs`). `remotion.config.ts` memasang GL `angle` (tanpanya render
Three.js sangat lambat dan browser crash). Versi Remotion dipin ke 4.0.547 (yang diuji).
Batas: Remotion melihat satu layer utuh; elemen di dalam halaman tidak bisa dianimasikan dari React.
Halaman dengan layer footage `clip()`: render dengan `--gl=swangle` (GL `angle` gagal membuat WebGL pada halaman ber-`<video>`); `prep.mjs` mengingatkan.

## ArtCraft — `pack-artcraft.mjs` (ON GOING)

> **Status: on going.** Paket MP4 + manifest sudah jalan dan teruji, tetapi sambungan ke produk
> ArtCraft sendiri belum dikerjakan. Anggap bagian ini draf sampai selesai.

```bash
node <path>/scripts/handoff/pack-artcraft.mjs index.html paket [--fps 30] [--frames] [--seg 0,2.2,4.3] [--force]
```

Menulis `paket/video.mp4` (H.264, yuv420p), `paket/manifest.json` = `{ W, H, fps, duration, frames, seg }`
dan, dengan `--frames`, `paket/frames/f00000.png …`. `--seg` menyimpan titik potong VO (isi
`const SEG=[…]` dari `scripts/vo-pauses.html`). Frame dirender oleh `scripts/export-frames.mjs`.

**Resep per produk — ON GOING, belum terverifikasi.** Saat adapter ini dibangun hanya `artcraft-router` yang
terpasang; skill FilmCraft, SoundCraft, EffectCraft, dan VectorCraft tidak ada, jadi nama perintah
ArtCraft sengaja tidak ditulis. Baca skill produknya saat dipakai (`artcraft-router` memilihkan).
Yang diketahui hanya berkas dan niatnya:

| Produk | Peran | Berkas dari paket |
|---|---|---|
| FilmCraft | timeline akhir: impor `video.mp4`, samakan ukuran/fps sekuens dengan manifest, potong di titik `seg`, caption, color grade, ekspor | `video.mp4`, `manifest.json` |
| SoundCraft | suara naratif dari naskah, lalu diimpor ke trek audio FilmCraft | `manifest.json` (`duration`, `seg`) |
| EffectCraft | titel/lower third tambahan di atas video bila tidak dibuat di Bang Motion | `video.mp4` sebagai latar |
| VectorCraft | arah sebaliknya: logo/ikon/ilustrasi SVG yang kemudian dipakai sebagai aset starter | — (aset masuk, bukan keluar) |

## Teruji / belum teruji

Mesin uji: Chromium sistem, Remotion 4.0.547, `node --test`. Perbandingan frame memakai PSNR
(`ffmpeg -lavfi psnr`) terhadap `export-frames.mjs` berurutan; ≥ 35 dB dianggap cocok.

| Bagian | Hasil |
|---|---|
| `lib.mjs` | 10 tes lulus |
| HyperFrames | 9 tes lulus + 1 tes `HF_CHECK` (opsional, lulus); termasuk peringatan footage |
| HyperFrames, ketujuh starter: `hyperframes check` + `hyperframes render` penuh (v0.9.98, 30 fps, draft, 1 worker) | semua `check` exit 0; semua MP4 1920×1080 dengan jumlah frame penuh (opener 240; explainer 660; kartun/jurnalisme/katalog/sketsa 540; panggung 360); render 16–56 dtk |
| HyperFrames, PSNR frame di 25/50/75 % durasi vs `export-frames.mjs` | opener 45,5–46,1; explainer 37,7–43,7; panggung 38,6–40,6; kartun 32,2–40,1; jurnalisme 29,9–38,8; katalog 28,2–39,4; sketsa 31,7–36,8 dB |
| HyperFrames, 9:16 (kartun dengan W/H dibalik) | `check` jalan, render 0–3 dtk = MP4 1080×1920, 90 frame |
| HyperFrames, kualitas `draft`/`looks`/`delivery` × worker 1/4 (v0.9.99; opener, panggung, katalog) | semua exit 0 dengan jumlah frame penuh (240/360/540). PSNR vs `export-frames.mjs`: opener draft 45,5–46,1 → looks 50,2–50,8 → delivery 50,5–51,0; panggung looks 40,8–43,7; katalog looks dan delivery 28,3–39,6 (frame padat teks tetap ~28 dB). Berkas: opener 2,6 → 2,9 → 3,3 MB; katalog 5,2 → 5,8 MB (looks → delivery) |
| HyperFrames, `looks` + `--workers auto` (20 inti → 6 worker), ketujuh starter | semua exit 0 dengan jumlah frame penuh. PSNR: opener 50,2–50,8; explainer 39,7–44,2; panggung 40,8–43,7; kartun 32,5–39,2; jurnalisme 30,5–37,3; katalog 28,3–39,6; sketsa 32,4–37,8 dB. Render 14–84 dtk; katalog (84) dan sketsa (80) lebih lambat dari 1 worker karena penentuan worker dan peluncuran browser memakan puluhan detik |
| HyperFrames, `delivery` + 4 worker | panggung 40,9–43,8 dB (16 dtk); katalog 28,2–39,1 dB (sekali 199 dtk karena peluncuran browser worker macet >2 menit; diulang 17 dtk, hasil sama) |
| HyperFrames, opsi pada opener (looks, 2 worker) | `--crf 28`: 0,8 MB (CRF 16: 2,9 MB); `--chroma-subsampling 444`: H.264 yuv444p, 2,8 MB; `--format webm`: VP9, 240 frame, 2,7 MB; `--format mov`: ProRes 4444 dengan alfa, 240 frame, 96 MB; `--format gif --fps 15 --start 0 --end 2`: 30 frame, 3,0 MB; `--format png-sequence --start 0 --end 1`: 30 PNG 1920×1080; `--format hls --start 0 --end 4`: satu segmen 4 dtk + playlist. Semua exit 0 |
| HyperFrames, `delivery` + 4 worker, starter sisa | explainer 39,7–44,2 dB (55 dtk); kartun 33,3–40,5 (53 dtk; 14,7 MB vs looks 10,6); jurnalisme 30,4–37,5 (46 dtk; 8,9 MB vs 7,4); sketsa 31,8–37,5 (457 dtk, 59 MB: 0 frame selama >240 dtk karena peluncuran browser worker, lalu cepat). PSNR setara `looks`; delivery hanya menambah ukuran berkas |
| HyperFrames, PSNR format non-MP4 (opener vs `export-frames.mjs`) | WebM 51,0 dB; MOV ProRes 56,7–57,6; PNG-sequence 54,9–55,6; GIF 55,3–56,9 (frame ke-k pada 15 fps = frame 2k rujukan) |
| HyperFrames, opsi GPU/HDR pada opener (looks, 2 worker) | default sudah memakai GPU Intel Iris Xe (probe `hardware`): 15 dtk, 50,2–50,8 dB; `--browser-gpu` sama persis; `--no-browser-gpu` (software): 120 dtk, 47,8 dB; `--gpu` (encode GPU): 16 dtk, 4,1 MB, 50,6–51,1 dB; `--sdr` sama persis dengan default; `--hdr`: log menyatakan HLG BT.2020 10-bit H.265, tetapi berkas keluaran H.264 8-bit bt709 dan byte-identik dengan SDR (opsi diakui, tidak berefek pada starter SDR) |
| HyperFrames, `--docker` pada opener (looks, 2 worker; v0.9.104) | exit 0, 207 dtk termasuk membangun image `hyperframes-renderer:0.9.104` (3,37 GB; base `node:22-bookworm-slim` + apt + chrome-headless-shell). MP4 H.264 1920×1080, 240 frame, 3,0 MB; PSNR 47,8 dB vs rujukan (sama dengan `--no-browser-gpu`: render software deterministik) dan 52,5 dB vs render lokal. Peringatan tak fatal: `recordRenderSuccess` gagal "read-only file system" di `/project/.hyperframes` (render sudah berhasil) |
| HyperFrames, 4 worker vs 1 worker (seluruh video, PSNR) | opener 62,0 (looks) dan 62,8 (delivery); panggung 68,0; katalog 50,3 dB. Waktu: opener 24 → 18 dtk, panggung 24 → 12, katalog 36 → 29 |
| HyperFrames, `clip()` | tidak ikut otomatis (lihat atas); jalan manual berhasil |
| Remotion | 8 tes lulus (prep, still 16:9 dan 9:16, render 30 frame, pesan jelas tanpa `prep.mjs`, petunjuk footage) |
| Remotion, ketujuh starter: render penuh 30 fps, `--concurrency=1` | semua MP4 1920×1080 dengan jumlah frame penuh; 50–80 dtk per starter |
| Remotion, PSNR frame di 25/50/75 % durasi vs `export-frames.mjs` | 38,6–54,2 dB di semua starter (opener 48,6–49,1; kartun 38,8–46,8; panggung 41,5–45,7; explainer 40,1–47,0; jurnalisme 38,6–48,0; katalog 41,8–54,2; sketsa 38,6–41,8) |
| Remotion, 60 fps `starter-opener` | 480 frame @ 60 fps; PSNR 48,3 dB |
| Remotion, `clip()` | berhasil dengan `--gl=swangle` (PSNR 40,1 dan 37,1 dB); GL `angle` gagal WebGL pada halaman ber-`<video>` |
| `pack-artcraft.mjs` | 6 tes lulus (manifest, MP4 16:9 dan 9:16, `--seg`/`--frames`, ffmpeg hilang, folder berisi) |
| Render 60 fps penuh ketujuh starter lewat `export-frames.mjs` | semua OK |

**Belum diuji:** `--docker` pada starter selain opener;
HDR dengan sumber HDR sungguhan (starter Bang Motion SDR); GPU selain Intel Iris Xe;
otomatisasi layer footage di HyperFrames (belum dibuat, baru jalan manual); semua produk ArtCraft (on going).

Catatan yang ditemukan saat menguji:

- `starter-explainer-panggung` menghasilkan pose berbeda bila waktu dilompati dibanding dituju bertahap
  (bergantung riwayat seek). Rujukan yang benar adalah `export-frames.mjs`; `snap.mjs` bisa menyesatkan
  untuk starter ini; render Remotion pakai `--concurrency=1`.
- Default `hyperframes render` adalah kualitas `looks` (CRF 16), bukan `draft`; `standard`/`high` sama dengan `delivery`.
  Render banyak worker aman untuk starter yang bergantung riwayat seek (panggung 68 dB vs 1 worker), tetapi tidak
  bit-identik (katalog 50 dB): jangan mengandalkan kesamaan piksel antar-jumlah worker. Uji kualitas/worker memakai
  hyperframes v0.9.99 (`npx` mengambil rilis terbaru); uji sebelumnya v0.9.98.
- `--workers auto` tidak selalu tercepat: di mesin uji (20 inti) ia memilih 6 worker dan, pada starter berat
  (katalog, sketsa), menghabiskan puluhan detik menentukan worker; `--workers 4` lebih cepat dan konsisten.
  Peluncuran browser worker sesekali macet beberapa menit (katalog 199 dtk lalu diulang 17 dtk; sketsa 457 dtk, 0 frame
  selama >240 dtk): bila render tampak diam di "Starting frame capture" dengan `framesCompleted: 0`, tunggu atau ulangi
  dulu sebelum menyalahkan adapter. Hasilnya tetap benar setelah macet.
- `--hdr` pada starter SDR hanya mencetak peringatan "defaulting to HLG": berkas keluaran tetap H.264 8-bit bt709,
  byte-identik dengan render SDR. Jangan mengandalkannya untuk menghasilkan video HDR dari Bang Motion.
- Tanpa opsi apa pun HyperFrames memakai GPU mesin bila ada (probe `browserGpuMode`); `--no-browser-gpu` ~8× lebih
  lambat dan sedikit berbeda (47,8 vs 50,2 dB).
- PSNR HyperFrames di bawah 35 dB pada frame yang padat teks (katalog, jurnalisme, kartun, sketsa) BUKAN galat
  adapter: halaman hasil konversi dan aslinya identik di Chromium yang sama (tak hingga/>100 dB pada t = 9 dtk),
  dan render PNG lossless HyperFrames tetap 28 dB. Sumber selisih: render teks (anti-aliasing tepi huruf)
  di Chrome milik HyperFrames. Bandingkan dengan mata, bukan hanya dB, untuk frame padat teks.
- Halaman ber-`<video>` di Chromium mesin uji sering gagal "Error creating WebGL context" dan klip tampil
  hitam di `export-frames.mjs`/`snap.mjs`; flag `--disable-accelerated-video-decode` (kini ada di kedua
  skrip) membuatnya stabil (4 dari 4 ekspor bersih, sebelumnya 2 dari 3 gagal).
- `starter-opener` dulu tidak mengisi `W,H` di `window.OPENER` (satu-satunya dari tujuh starter);
  sudah diperbaiki agar 9:16 terbaca benar.
