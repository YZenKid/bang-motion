# Bukti v1.23

## Task 4 — Kalibrasi A6/A7/S2 pada data produksi RustJunior

Rincian lengkap (tabel, aturan waktu, keputusan) ada di `references/review.md` bagian (h).

- **Data.** RustJunior ep02, ep04 dan ep07: `final.mp4`, `plan.json`, `timing.json`,
  `cues.json` dan VO per bab. Korpus hanya dibaca. Skrip ukur ada di scratchpad, tidak di repo.
- **Positif A6.** 133 jeda VO ≥ 0,6 dtk. `timing.json` tidak menyimpan celah antar-kata (jeda
  tertelan dalam satu kata), jadi jeda diambil dari VO dengan aturan `tools/timing.mjs` dan
  dicocokkan dengan kata `timing.json` yang memuatnya. Waktu video = start bab + 0,4 (`leadIn`).
- **Negatif A6.** 41 titik di tengah kalimat. Juga dicatat: 515 jeda bicara pendek dan tiga
  video bersuara lain (oltify, idempotency, optiva).
- **Hasil.**
  - Positif turun ≥ 9,1 LU, negatif ≤ 7,1 LU. `a6.minDipLu` 10 → **8,1** (titik tengah celah).
  - Ambang lain tetap: `minDipSec` 0,3, `tolSec` 0,25, `windowSec` 0,4,
    `a7.maxSilentShare` 0,8, `s2.drop*` 0,5/2,0/3.
  - Severity A6/A7 tetap `warn`.
- **Batas.**
  - A6 juga menghitung jeda bicara. Baris hening acak di narasi lolos ±50 %.
  - A7 mengukur senyap pada mix, dan musik latar selalu ada.
  - S2 `silence-then-drop` tidak punya positif nyata, jadi hanya teruji sintetis.
  - A6 dan A7 hanya cek kehadiran, bukan selaras suara↔gambar.
- **Jalan gabungan nyata.**
  - Berkas: `ep02-cuemap.md` (treatment minimal; cue map bab 1 dari `cues.json` dan tiga jeda
    VO nyata) dan `REVIEW-ep02.md` (laporan).
  - Hasil: A6 PASS 3/3, A7 PASS 5/5 (hadir, bukan selaras), T0 PASS. T4–T8 FAIL karena
    treatment sengaja minimal. Exit 1.
  - **Belum didengar.**
