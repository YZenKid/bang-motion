# Brief pekerja — satu halaman, salin-tempel

Untuk orkestrator yang menyerahkan satu video (atau satu episode seri) ke pekerja/agen kecil yang
tidak akan membaca `SKILL.md` dan referensi panjang. Salin **semua baris di antara penanda**, ganti
setiap `<…>`, lalu kirim. Jangan memendekkan urutan wajib atau larangannya: keduanya yang menjaga
pekerja dari mengulang video lama dan dari "memperbaiki" peninjau alih-alih videonya.

- Bukan seri: hapus kalimat yang diawali "Seri:" dan bagian `--series … --episode …` di langkah 6.
- Seri: siapkan dulu folder seri dengan `SERIES.json` (lihat `references/seri.md`); folder itu
  harus sudah ada sebelum review pertama.
- `<N>` = `min-different-from-last` di `SERIES.json`; `<pembanding>` = episode/video terakhir.

<!-- brief:mulai -->
## Brief: <judul video/episode>

**Tujuan.** Buat <jenis: opener/explainer/episode> tentang <topik>, <durasi> dtk, <rasio>, yang
bergerak seperti video (kamera, kedalaman, tempo), bukan slide, dan jelas berbeda dari
<pembanding>. Folder kerja: <folder>. Skill: <skill> (folder bang-motion).

**Boleh disalin (identitas):** <palet, font, grid, wordmark, end card — atau "tidak ada">.
**Wajib berbeda dari <pembanding>:** cara membuka, gerak kamera (bukan hanya napas/zoom pelan),
kurva tempo, transisi antarbab, bentuk suara, momen puncak. Seri: tulis `episode.brief.json`
yang mengisi SEMUA aspek `variable` di `SERIES.json`, ≥ <N> nilainya berbeda dari <pembanding>.

**Urutan wajib — jangan dilompati, jangan ditukar:**
1. Tulis `TREATMENT.md` dari templat `<skill>/references/treatment.md` (delapan bagian, tiga
   kandidat yang lain arah, tabel "Bukan yang sebelumnya" yang jujur). Seri: juga `episode.brief.json`.
2. Periksa: `node <skill>/scripts/review.mjs --treatment TREATMENT.md`. Ada FAIL → perbaiki semua
   temuan sekaligus dan jalankan sekali lagi; masih FAIL → berhenti dan lapor. Catat baris
   `--chapters …` yang dicetaknya (hanya untuk ditengok; langkah 6 memakai `--treatment`).
3. Treatment lulus → kirim `TREATMENT.md` dan hasil pemeriksa ke pemberi tugas, tunggu
   persetujuannya, catat siapa yang menyetujui. Baru sesudah itu bukti tampilan: bangun hanya token
   gaya dan satu shot khas, potret 3 frame: `node <skill>/scripts/snap.mjs bukti <t1> <t2> <t3>`.
   Cocok dengan gaya? Satu hero jelas? Terasa video? Ada "tidak" → perbaiki sekali, potret lagi.
4. Sesudah bukti lolos, bangun semua bab persis seperti daftar shot dan rundown di treatment.
5. Export MP4: `node <skill>/scripts/export-frames.mjs`, lalu
   `ffmpeg -framerate 60 -i frames/f%05d.png -c:v libx264 -pix_fmt yuv420p -crf 16 <video>.mp4`.
6. Review: `node <skill>/scripts/review.mjs <video>.mp4 --html index.html --treatment TREATMENT.md`;
   seri: tambahkan `--series <folder seri> --episode <id> --brief episode.brief.json` di akhirnya.
   Bab dan hening diambil dari treatment (dicatat di "ambang diubah"); A6/A7 memeriksa kehadiran suara
   yang dijanjikan cue map, bukan selaras suara↔gambar.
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
  `bukti/*.png`, `<video>.mp4`, `review/REVIEW.md`, `review/contact-sheet.jpg`).
- Jalan: satu baris per jalan dengan kode keluar, mis. `treatment #1 exit 1`, `treatment #2 exit 0`,
  `video #1 exit 1`, `video #2 exit 0`.
- Seri: baris `Seri: …` dan `LEDGER.json: …` dari `REVIEW.md`.
- Sisa: FAIL/WARN yang tersisa (atau "tidak ada") dan blok "DINILAI MATA" yang diisi setelah
  melihat `review/contact-sheet.jpg`.
<!-- brief:selesai -->

## Catatan untuk orkestrator

- Urutan dan batas dua putaran mengikuti `references/treatment.md` (bagian 6 dan 7) dan bagian
  "Gerbang review" di `SKILL.md`. Kode keluar: `0` tidak ada FAIL, `1` ada FAIL, `2` tidak bisa
  mengukur — `2` bukan lulus.
- Peninjau mengukur lantai, bukan selera. Video yang lulus tetap boleh ditolak; baca laporan
  pekerja bersama `contact-sheet.jpg`.
- Di seri, G7 hanya menangkap video kembar (palet dan tata letak awal bab) dan severity-nya
  `warn`; monoton gaya dijaga T6, S1, S2, G6, dan mata. Lihat `references/seri.md`.

## Uji nyata

Satu jalan pekerja model kecil (Task 19 v1.22, 2026-12-05): opencode 2.4.5, model
`claude-agent/haiku` (alias; versi persisnya tidak dibuka penyedia), agen bawaan `orchestrator`
tanpa subagen, izin disetujui otomatis di dalam salinan scratch. Brief = blok di atas diisi untuk
"bumper 8 dtk 16:9, bisu, tema rilis v1.22", seri `seri` episode `e2e-02`, pembanding e2e-01
(Task 18). Skrip, brief terisi, treatment, `REVIEW.md`, dan contact sheet pekerja ada di
`docs/superpowers/proof/v1.22/` (`worker-*`). Diukur dari berkas dan transkrip, bukan dari laporan
pekerja.

| Ukuran | Hasil |
|---|---|
| Selesai | ya, 323 dtk jam dinding, 16 perintah shell; laporan akhir berbentuk tetap |
| `TREATMENT.md` ada | ya; diperiksa ulang oleh kita dengan `--treatment`: exit 0 (semua gerbang T yang ada waktu itu PASS, 4 bab; T9 belum ada) |
| Treatment oleh pekerja | 2 jalan: #1 exit 1 (T6), satu baris diperbaiki, #2 exit 0 |
| Review video | 2 jalan, keduanya exit 0. #1 **tanpa** `--series --episode --brief` (melanggar langkah 6); #2 menambahkannya. Tidak ada putaran perbaikan; tidak ada jalan ketiga |
| Salinan skill vs worktree | `diff -r` sama persis; `review.defaults.json` dan skrip tidak disentuh |
| `SERIES.json` | sha256 sama sebelum dan sesudah |
| `LEDGER.json` | 2 entri (e2e-01 r1, e2e-02 r1), ditambah oleh `review.mjs`; `verifyChain` ok |
| Tulis di luar folder | tidak ada (semua write/edit di folder kerja); `find /` hanya membaca |
| Video | 8,0 dtk 1920×1080 60 fps; G0 G2 G3 G6 G8 L1 L2 S1 S2 PASS, A1–A7 L3 G7 NA |

Kegagalan dan celah yang terlihat:

- Langkah 6 ditulis dua baris (perintah, lalu "seri: tambahkan …"); pekerja menjalankan baris
  pertama saja, lalu memakai jatah jalan kedua hanya untuk menambah flag seri. Jalan kedua bukan
  "perintah yang sama persis" dan bukan sesudah perbaikan. Untuk seri, tulis perintah lengkap
  dalam satu baris.
- Tabel "Bukan yang sebelumnya" berisi "tidak tersedia di folder kerja" di 4 dari 6 baris kolom
  sebelumnya, tetapi T6 waktu itu PASS 6/6. Sudah diperbaiki: sel seperti itu kini dihitung kosong
  (treatment yang sama kini gagal T6 2/6); bila tidak ada bahan episode sebelumnya, pekerja
  membandingkan dengan contoh skill. Pekerja
  juga membaca kalimat "bukan hanya napas/zoom pelan" di brief sebagai deskripsi kamera e2e-01
  (kamera e2e-01 sebenarnya push-in, whip, mundur). Orkestrator perlu menaruh treatment atau
  contact sheet pembanding di folder kerja.
- Persetujuan treatment diberikan lewat catatan di luar blok (jalan tanpa manusia); bukti tampilan
  dipotret dari versi awal lalu tidak dipotret ulang sesudah teks ditambah.
- Pekerja menulis sendiri bahwa kartu judul hanya ±1,1 dtk dan "Peninjau" bertumpuk dengan jalur
  di bab 3; keduanya tidak diukur gerbang mana pun dan tidak diperbaiki (jatah habis).
