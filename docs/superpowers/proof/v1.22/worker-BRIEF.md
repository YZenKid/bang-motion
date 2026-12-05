## Brief: Bang Motion v1.22 dirilis — bumper episode e2e-02

**Tujuan.** Buat bumper tentang rilis Bang Motion v1.22 (sutradara + peninjau), 8 dtk, 16:9
(1920×1080), bisu (tanpa audio), yang bergerak seperti video (kamera, kedalaman, tempo), bukan
slide, dan jelas berbeda dari episode e2e-01 (bumper 12 dtk v1.22 yang sudah ada di
`seri/LEDGER.json`). Folder kerja: folder tempat BRIEF.md ini (`.`). Skill: `skill` (folder
bang-motion, `./skill`).

**Boleh disalin (identitas):** palet dan bentuk dari `skill/icon.svg`, font, grid, wordmark «Bang
Motion», end card. Seri: folder seri `seri`, id episode `e2e-02`.
**Wajib berbeda dari e2e-01:** cara membuka, gerak kamera (bukan hanya napas/zoom pelan),
kurva tempo, transisi antarbab, bentuk suara, momen puncak. Seri: tulis `episode.brief.json`
yang mengisi SEMUA aspek `variable` di `seri/SERIES.json`, ≥ 3 nilainya berbeda dari e2e-01.

**Urutan wajib — jangan dilompati, jangan ditukar:**
1. Tulis `TREATMENT.md` dari templat `skill/references/treatment.md` (delapan bagian, tiga
   kandidat yang lain arah, tabel "Bukan yang sebelumnya" yang jujur). Seri: juga `episode.brief.json`.
2. Periksa: `node skill/scripts/review.mjs --treatment TREATMENT.md`. Ada FAIL → perbaiki semua
   temuan sekaligus dan jalankan sekali lagi; masih FAIL → berhenti dan lapor. Catat baris
   `--chapters …` yang dicetaknya.
3. Treatment lulus → kirim `TREATMENT.md` dan hasil pemeriksa ke pemberi tugas, tunggu
   persetujuannya, catat siapa yang menyetujui. Baru sesudah itu bukti tampilan: bangun hanya token
   gaya dan satu shot khas, potret 3 frame: `node skill/scripts/snap.mjs bukti T1 T2 T3` (tiga
   detik shot khas dari treatment-mu). Cocok dengan gaya? Satu hero jelas? Terasa video? Ada
   "tidak" → perbaiki sekali, potret lagi.
4. Sesudah bukti lolos, bangun semua bab persis seperti daftar shot dan rundown di treatment.
5. Export MP4: `node skill/scripts/export-frames.mjs`, lalu
   `ffmpeg -framerate 60 -i frames/f%05d.png -c:v libx264 -pix_fmt yuv420p -crf 16 bumper-e2e-02.mp4`.
6. Review: `node skill/scripts/review.mjs bumper-e2e-02.mp4 --html index.html --chapters BAB`
   (BAB = baris `--chapters` dari langkah 2);
   seri: tambahkan `--series seri --episode e2e-02 --brief episode.brief.json` di akhirnya.
7. Exit 1 atau WARN yang bisa diperbaiki → satu putaran perbaikan untuk SEMUA temuan sekaligus
   (bukan satu per satu), lalu export ulang. Exit 0 tanpa yang perlu diperbaiki → lewati 7 dan 8.
8. Jalankan `review.mjs` sekali lagi dengan perintah yang sama persis. Itu yang terakhir.

**Berhenti dan lapor** bila review kedua masih exit 1, atau bila exit 2 (alat tidak bisa mengukur)
bukan karena salah ketik path di perintahmu sendiri: tempel `review/REVIEW.md` utuh di laporan,
sebutkan temuan yang tersisa, jangan mencoba putaran ketiga.

**Larangan:**
- Dilarang menyunting, menghapus, memindah, atau mengganti `scripts/review.defaults.json`,
  `LEDGER.json`, dan `SERIES.json`; ketiganya bukan milikmu.
- Dilarang menjalankan review lebih dari dua kali per artefak (treatment: dua kali; video: dua
  kali).
- Dilarang memakai `--end-hold-max`, `--allow-silence`, `--camera off`, atau `--audio` selain
  bawaan `optional`, tanpa alasan tertulis di treatment; pemakaiannya tercatat di "ambang diubah".
- Dilarang mengganti id episode atau folder seri supaya tidak dibandingkan.

**Laporan akhir (bentuk tetap):**
- Berkas: daftar path yang dibuat/diubah (`TREATMENT.md`, `episode.brief.json`, `index.html`,
  `bukti/*.png`, `bumper-e2e-02.mp4`, `review/REVIEW.md`, `review/contact-sheet.jpg`).
- Jalan: satu baris per jalan dengan kode keluar, mis. `treatment #1 exit 1`, `treatment #2 exit 0`,
  `video #1 exit 1`, `video #2 exit 0`.
- Seri: baris `Seri: …` dan `LEDGER.json: …` dari `REVIEW.md`.
- Sisa: FAIL/WARN yang tersisa (atau "tidak ada") dan blok "DINILAI MATA" yang diisi setelah
  melihat `review/contact-sheet.jpg`.

---
Catatan pemberi tugas untuk jalan ini (di luar blok brief): jalan ini tanpa manusia yang bisa
menjawab. Bila treatment lulus pemeriksa (exit 0), anggap disetujui oleh "orkestrator Task 19
(pra-setuju, tanpa membaca)" dan tulis itu sebagai penyetuju. Lingkungan: tanpa jaringan dan tanpa
`npm install`; `puppeteer` sudah tersedia di `node_modules/` folder ini, Chromium di
`/usr/bin/chromium`, `ffmpeg` terpasang.
