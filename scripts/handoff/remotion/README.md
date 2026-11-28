# Template Remotion untuk Bang Motion

Memutar halaman Bang Motion (`index.html`) di dalam Remotion. Halaman tetap sumber tunggal; Remotion
hanya menggerakkannya: tiap frame memanggil `OPENER.seekFrame(t)` / `OPENER.seek(t)` dengan
`t = frame / fps`, lalu menunggu dua `requestAnimationFrame` — urutan yang sama dengan `scripts/export-frames.mjs`.

## Pakai

```bash
cp -r scripts/handoff/remotion ~/proyek-remotion && cd ~/proyek-remotion
npm i
node prep.mjs /jalan/ke/index.html          # menyalin ke public/bang/ + menulis public/bang-meta.json
npx remotion studio src/index.ts
npx remotion render src/index.ts BangMotion out.mp4 --concurrency=1
npx remotion render src/index.ts BangMotion out.mp4 --props='{"fps":60}'
```

Ukuran (16:9 atau 9:16) dan durasi dibaca dari `window.OPENER` oleh `prep.mjs`; tidak ada yang ditulis keras.
Tanpa Chrome terpasang, Remotion mengunduh Chrome Headless Shell; atau tambahkan
`--browser-executable=/usr/bin/chromium` (dan `PUPPETEER_EXECUTABLE_PATH` untuk `prep.mjs`).

## Yang sudah teruji (Remotion 4.0.547, Chromium sistem)

| Uji | Hasil |
|---|---|
| `still` frame 100, `starter-opener` 16:9 dan 9:16 | PNG 1920×1080 dan 1080×1920 |
| `render` penuh ketujuh starter, 30 fps, `--concurrency=1` | semua MP4 1920×1080 dengan jumlah frame penuh (opener 240; explainer 660; panggung 360; lainnya 540); 50–80 dtk per starter |
| PSNR frame di 25/50/75 % durasi vs `export-frames.mjs` berurutan | 38,6–54,2 dB (opener 48,6–49,1; kartun 38,8–46,8; panggung 41,5–45,7; explainer 40,1–47,0; jurnalisme 38,6–48,0; katalog 41,8–54,2; sketsa 38,6–41,8) |
| `render --props='{"fps":60}'` `starter-opener` | 480 frame @ 60 fps; frame t = 2,0 dtk vs referensi 48,3 dB |
| Layer footage `clip()` (klip 4 dtk mulai detik 1) dengan `--gl=swangle` | klip tampil di tempat dan waktu yang benar; PSNR 40,1 dan 37,1 dB. Dengan GL `angle` bawaan template: gagal "Error creating WebGL context" (2 dari 2 percobaan) |
| Tanpa `prep.mjs` | gagal dengan pesan yang menyebut `prep.mjs` |

## Batas dan catatan

- Remotion melihat **satu layer utuh** (iframe). Elemen di dalam halaman tidak bisa dianimasikan dari React;
  ubah isi lewat `index.html`, bukan lewat Remotion.
- `remotion.config.ts` memasang GL `angle`. Tanpa itu, render Three.js di mesin uji sangat lambat dan browser crash.
- Pakai `--concurrency=1` untuk `starter-explainer-panggung`: outputnya bergantung pada riwayat seek
  (lihat `docs/superpowers/specs/2026-11-26-bridge-handoff-spike.md`), dan konkurensi membagi frame antar tab.
- Halaman memuat GSAP/font dari CDN, jadi render butuh jaringan kecuali aset sudah di-vendor.
- Halaman dengan layer footage `clip()` (`<video>`): render dengan `--gl=swangle` (software; lebih lambat: 61 frame ≈ 164 dtk). `prep.mjs` mencetak petunjuk ini bila menemukan `<video>`.
- Suara/VO tidak ikut; tambahkan `<Audio>` Remotion sendiri.
