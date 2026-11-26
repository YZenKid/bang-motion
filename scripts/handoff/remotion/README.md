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
| `still` frame 100, `starter-opener` 16:9 | PNG 1920×1080 |
| `still` frame 100, `starter-opener` diubah 9:16 | PNG 1080×1920 |
| Frame 100 vs `export-frames.mjs` (30 fps, berurutan) | `starter-opener` 51,3 dB; `starter-explainer-kartun` 45,0 dB (PSNR) |
| `render` penuh `starter-opener` | MP4 1920×1080, 8,0 dtk, 240 frame, 44 dtk |
| Tanpa `prep.mjs` | gagal dengan pesan yang menyebut `prep.mjs` |

## Batas dan catatan

- Remotion melihat **satu layer utuh** (iframe). Elemen di dalam halaman tidak bisa dianimasikan dari React;
  ubah isi lewat `index.html`, bukan lewat Remotion.
- `remotion.config.ts` memasang GL `angle`. Tanpa itu, render Three.js di mesin uji sangat lambat dan browser crash.
- Pakai `--concurrency=1` untuk `starter-explainer-panggung`: outputnya bergantung pada riwayat seek
  (lihat `docs/superpowers/specs/2026-11-26-bridge-handoff-spike.md`), dan konkurensi membagi frame antar tab.
- Halaman memuat GSAP/font dari CDN, jadi render butuh jaringan kecuali aset sudah di-vendor.
- Layer footage `clip()` belum diuji lewat Remotion.
- Suara/VO tidak ikut; tambahkan `<Audio>` Remotion sendiri.
