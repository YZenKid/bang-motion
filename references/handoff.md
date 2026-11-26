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
| Melanjutkan di **FilmCraft/SoundCraft/EffectCraft/VectorCraft** (timeline, VO, titel) | `scripts/handoff/pack-artcraft.mjs` | `video.mp4` + `manifest.json` (+ PNG) |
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

Batas: satu scene utuh (tidak dipecah per adegan); layer footage `clip()` tidak ikut (pakai jalur MP4);
suara tidak ikut (tambahkan `<audio>` di HyperFrames); render pertama butuh jaringan untuk font.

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

## ArtCraft — `pack-artcraft.mjs`

```bash
node <path>/scripts/handoff/pack-artcraft.mjs index.html paket [--fps 30] [--frames] [--seg 0,2.2,4.3] [--force]
```

Menulis `paket/video.mp4` (H.264, yuv420p), `paket/manifest.json` = `{ W, H, fps, duration, frames, seg }`
dan, dengan `--frames`, `paket/frames/f00000.png …`. `--seg` menyimpan titik potong VO (isi
`const SEG=[…]` dari `scripts/vo-pauses.html`). Frame dirender oleh `scripts/export-frames.mjs`.

**Resep per produk — BELUM TERVERIFIKASI.** Saat adapter ini dibangun hanya `artcraft-router` yang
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
| HyperFrames | 7 tes lulus + 1 tes `HF_CHECK`; `hyperframes check` ok untuk `starter-opener` dan `starter-explainer-panggung` |
| HyperFrames, PSNR frame t = 3,5 dtk | opener 56,4 dB; panggung 51,4 dB; kartun 39,0 dB |
| HyperFrames, `hyperframes render` (v0.9.98) cuplikan 0–3 dtk `starter-opener`, 30 fps, kualitas draft | MP4 1920×1080, 90 frame, 8,6 dtk render; PSNR frame 30 dan 60 vs `export-frames.mjs`: 46,2 dan 45,5 dB |
| Remotion | 6 tes lulus (still 16:9 dan 9:16, render 30 frame, pesan jelas tanpa `prep.mjs`) |
| Remotion, PSNR frame 100 @ 30 fps | opener 51,3 dB; kartun 45,0 dB |
| Remotion, render penuh `starter-opener` | MP4 1920×1080, 8,0 dtk, 240 frame, 44 dtk |
| `pack-artcraft.mjs` | 6 tes lulus (manifest, MP4 16:9 dan 9:16, `--seg`/`--frames`, ffmpeg hilang, folder berisi) |
| Render 60 fps penuh ketujuh starter lewat `export-frames.mjs` | semua OK |

**Belum diuji:** `hyperframes render` untuk durasi penuh atau starter selain opener; HyperFrames/Remotion dengan layer footage `clip()`;
HyperFrames untuk starter selain opener, kartun, dan panggung; semua produk ArtCraft.

Catatan yang ditemukan saat menguji:

- `starter-explainer-panggung` menghasilkan pose berbeda bila waktu dilompati dibanding dituju bertahap
  (bergantung riwayat seek). Rujukan yang benar adalah `export-frames.mjs`; `snap.mjs` bisa menyesatkan
  untuk starter ini; render Remotion pakai `--concurrency=1`.
- `starter-opener` dulu tidak mengisi `W,H` di `window.OPENER` (satu-satunya dari tujuh starter);
  sudah diperbaiki agar 9:16 terbaca benar.
