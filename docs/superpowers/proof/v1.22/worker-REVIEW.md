# REVIEW bumper-e2e-02.mp4

8,0 dtk, 1920x1080, 60 fps

Hasil: tidak ada gerbang FAIL.

ambang diubah: --chapters 0,1.5,4,6.4, SERIES.json berubah sejak e2e-01 (revisi 1)

Seri: seri · episode e2e-02 · riwayat 1 entri · SERIES.json ada · revisi 1
LEDGER.json: ditambah #2

Bab (4): 0,0–1,5, 1,5–4,0, 4,0–6,4, 6,4–8,0

## DIUKUR

- G0 PASS — Berkas sehat: 1920x1080 @ 60 fps, 8,0 dtk, hitam 0%
- G2 PASS — Tidak ada freeze di tengah: freeze terlama 0,3 dtk di 1,5 dtk
- G3 PASS — Penutup (end hold): end hold 1,0 dtk, bab terakhir 20%
- G6 PASS — Gerak kamera berarah per bab: bab bergerak 3/3 (jendela berarah 100%, 89%, 100%); end hold 1,0 dtk tidak dinilai
- G8 PASS — Ritme energi gerak: CV energi 0,69 (8 dtk, 1 shot)
- L1 PASS — Gerak deterministik: tidak ada sumber gerak tak deterministik
- L2 PASS — Teks utuh dan terbaca (DOM): 8 sampel, 7 kotak teks: tidak ada yang terpotong atau di bawah 30 px
- S1 PASS — Deklarasi episode: 6 aspek dideklarasikan, sah dan berbeda dari episode sebelumnya; SERIES.json berubah sejak e2e-01 (revisi 1)
- S2 PASS — Deklarasi ↔ terukur: camera-signature lateral-sweep: sapuan 0,54, zoom 0,34 (perlu sapuan ≥ 0,15 dan ≥ zoom) cocok; pacing-curve rising: 3 bin akhir 0,11 vs awal 0,04 (perlu ≥ 1,20×) cocok

## DINILAI MATA

Buka contact-sheet.jpg lalu centang satu per satu.

- G1: teks terbaca: ukuran, kontras, tidak terpotong, bertahan cukup lama di layar
- G4: satu hero per frame: mata tahu harus melihat ke mana

Frame disusun bab demi bab, tiap bab 3 frame (awal, tengah, akhir), kiri ke kanan lalu ke bawah:

bab 1 (0,0–1,5 dtk):
[ ] frame 1:
[ ] frame 2:
[ ] frame 3:
bab 2 (1,5–4,0 dtk):
[ ] frame 4:
[ ] frame 5:
[ ] frame 6:
bab 3 (4,0–6,4 dtk):
[ ] frame 7:
[ ] frame 8:
[ ] frame 9:
bab 4 (6,4–8,0 dtk):
[ ] frame 10:
[ ] frame 11:
[ ] frame 12:

## TIDAK DIUKUR

- A1 NA — Loudness terukur: video bisu
- A2 NA — True peak aman: video bisu
- A3 NA — Suara mulai segera: video bisu
- A4 NA — Tidak ada lubang senyap: video bisu
- A5 NA — Ekor suara tidak melorot: video bisu
- L3 NA — Variasi tween: 0 tween, kurang dari 5 untuk dinilai
- G7 NA — Variasi antar-episode: tidak dibandingkan: semua dimensi dimatikan; SERIES.json berubah sejak e2e-01 (revisi 1); identitas seri: palette, layout (tidak dibandingkan); dimati di defaults: shots, energy, camera, loudness
- teks di canvas/WebGL (tidak ada di DOM, tak bisa dibaca mesin)
- selaras suara↔gambar (aksen suara jatuh pada momen visual yang tepat)
- selera (bagus/jelek, cocok untuk penonton, brand)
- mutu ide dan kebaruan yang tidak tercermin di sidik jari
- slot seri yang tidak terukur (opening-device, hero-moment, transition-set)
- L2: teks di shadow DOM dan iframe tidak ditelusuri; teks yang dipotong clip-path/mask, warna sama dengan latar, atau di luar detik sampel tidak dinilai
- L2: ukuran teks yang diputar ditaksir dari kotak pembatas, jadi bisa terbaca lebih besar dari aslinya
