# Addendum: hasil uji coba (spike) adapter HyperFrames

Tanggal: 2026-11-26. Menjawab langkah 1 Task 2 pada `docs/superpowers/plans/2026-11-26-bridge-handoff.md`
dan risiko pertama di `2026-11-26-bridge-handoff-design.md`.

**Pertanyaan:** apakah pembungkusan satu scene bersih untuk starter Three.js (`starter-opener`)
dan satu starter 2D (`starter-explainer-kartun`)?

**Jawaban: ya, dengan satu perubahan bentuk dari desain.** Halaman starter dijadikan
*root composition* HyperFrames (satu `index.html`, `#root` dengan `data-composition-id="main"`),
bukan berkas `compositions/main.html` di dalam `<template>`. Alasan: starter memakai CSS `html,body`,
`fit()` dari ukuran viewport, dan pencari DOM global; menulis ulang semua itu ke dalam `<template>`
rapuh, sedangkan root-document lolos `hyperframes check` (v0.9.98) tanpa itu. Pemecahan per scene tetap
ditunda seperti di desain.

## Hasil `hyperframes check`

| Starter | lint | runtime | layout/kontras | Catatan |
|---|---|---|---|---|
| `starter-opener` (Three.js) | bersih (1 peringatan ukuran berkas) | bersih | bersih (peringatan: kanvas menyentuh tepi) | **OK = true** |
| `starter-explainer-kartun` (2D) | bersih (1 peringatan `z-index:-1`) | bersih | 2 galat layout + 1 galat kontras | Semuanya isi *placeholder* starter (teks tumpang tindih, kontras rendah), bukan akibat pembungkus |

## Perbandingan frame (t = 3,5 dtk, 1920×1080) terhadap `snap.mjs`

| Starter | PSNR rata-rata |
|---|---|
| `starter-opener` | 56,4 dB |
| `starter-explainer-kartun` | 39,0 dB |

Target rencana ≥ 35 dB: terpenuhi.

## Aturan penulisan ulang yang ditemukan (adapter harus menerapkannya)

1. Pasang `history.replaceState(null,'','?clean=1')` di awal agar starter tidak autoplay.
2. Ganti `<audio id="vo" src="">` kosong dengan `<span id="vo" hidden></span>` (kode starter memanggil
   `getAttribute('src')`; `<audio>` tanpa `src` melanggar kontrak).
3. Daftarkan `window.__timelines["main"]=tl;` **di dalam blok skrip yang sama** dengan `window.OPENER=`
   (lint memeriksa teks statis).
4. `repeat:-1` → angka terhingga (`ceil(DURATION)+1`).
5. Hapus loop `tl.eventCallback('onComplete', …tl.play(0)…)` (kalau tidak, timeline jalan sendiri di akhir).
6. `requestAnimationFrame(namaFungsi)` (loop render) dibuang; `requestAnimationFrame(function…)`
   dijalankan langsung. Mengganti loop dengan panggilan langsung menyebabkan rekursi tak berujung.
7. `Math.random()` → PRNG ber-seed agar render deterministik.
8. Event `hf-seek` memanggil `OPENER.seek(t)` dengan penjaga re-entrancy (seek memicu `hf-seek` lagi).
9. GSAP dan Three.js (peta impor `./assets/...`, plus semua impor relatif addons) diunduh ke `assets/vendor/`.
   Font Google dibiarkan: kompiler HyperFrames mengambil dan men-cache-nya sendiri.

## Hasil adapter (`to-hyperframes.mjs`), diukur setelah implementasi

| Starter | `hyperframes check` | PSNR t = 3,5 dtk |
|---|---|---|
| `starter-opener` | ok = true | 56,4 dB (vs `snap.mjs`) |
| `starter-explainer-panggung` | ok = true | 51,4 dB (vs `export-frames.mjs`, berurutan) |
| `starter-explainer-kartun` | ok = false (hanya isi placeholder: teks tumpang tindih, kontras) | 39,0 dB (vs `snap.mjs`) |

Satu koreksi selama implementasi: `repeat:-1` harus jadi `ceil(DURATION*100)+1`, bukan `ceil(DURATION)+1`;
animasi ayun berperiode 0,18 dtk berhenti setelah ~2 dtk pada aturan pertama.

## Temuan: output `starter-explainer-panggung` bergantung pada riwayat seek

Melompat langsung ke t = 3,5 (`snap.mjs`) memberi pose tokoh berbeda dari menuju t = 3,5 bertahap
(`export-frames.mjs`, atau runtime HyperFrames): PSNR hanya 26,7 dB di antara keduanya, 51,4 dB antara
export berurutan dan HyperFrames. Halaman hasil konversi identik dengan aslinya bila di-snap langsung (PSNR tak hingga),
jadi ini sifat starter, bukan akibat adapter. Rujukan yang benar untuk membandingkan adalah `export-frames.mjs`.
Belum diselidiki penyebabnya; `snap.mjs` pada panggung sebaiknya dibaca dengan hati-hati.

## Temuan di luar adapter

`starter-opener` adalah satu-satunya starter yang tidak mengisi `W,H` pada `window.OPENER`, padahal
`export-frames.mjs` mengklaim semua starter mengisinya. Sudah diperbaiki (satu token) agar 9:16 benar.

## Batasan yang tetap berlaku

- Layer footage `clip()` (video) tidak ikut: HyperFrames menangani `<video>` sendiri; gunakan jalur MP4 (`pack-artcraft.mjs`).
- Render pertama membutuhkan jaringan (Google Fonts lewat kompiler HyperFrames).
