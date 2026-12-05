# REVIEW bumper.mp4 — jalan 1 (Task 18, exit 0)

Salinan apa adanya `review/REVIEW.md` jalan 1; hanya blok DINILAI MATA yang diisi.

12,0 dtk, 1920x1080, 30 fps

Hasil: tidak ada gerbang FAIL.

ambang diubah: --chapters 0,2,5.5,7,9.2

Seri: ../e2e-series · episode e2e-01 · riwayat 0 entri · SERIES.json tidak ada · revisi 1
LEDGER.json: ditambah #1

Bab (5): 0,0–2,0, 2,0–5,5, 5,5–7,0, 7,0–9,2, 9,2–12,0

## DIUKUR

- G0 PASS — Berkas sehat: 1920x1080 @ 30 fps, 12,0 dtk, hitam 0%
- G2 PASS — Tidak ada freeze di tengah: tidak ada freeze
- G3 PASS — Penutup (end hold): end hold 1,0 dtk, bab terakhir 23%
- G6 PASS — Gerak kamera berarah per bab: bab bergerak 4/4 (jendela berarah 67%, 100%, 100%, 25%); end hold 1,0 dtk tidak dinilai
- G8 PASS — Ritme energi gerak: CV energi 1,29 (12 dtk, 1 shot)
- L1 PASS — Gerak deterministik: tidak ada sumber gerak tak deterministik
- L3 PASS — Variasi tween: 26 tween, terbanyak durasi 0.8 dtk + ease none = 4% (1/26), batas 60%
- L2 PASS — Teks utuh dan terbaca (DOM): 12 sampel, 28 kotak teks: tidak ada yang terpotong atau di bawah 30 px

## DINILAI MATA

Buka contact-sheet.jpg lalu centang satu per satu.

- G1: teks terbaca: ukuran, kontras, tidak terpotong, bertahan cukup lama di layar
- G4: satu hero per frame: mata tahu harus melihat ke mana

Frame disusun bab demi bab, tiap bab 3 frame (awal, tengah, akhir), kiri ke kanan lalu ke bawah:

Dilihat di `e2e-contact-sheet-1.jpg` (salinan `contact-sheet.jpg` jalan 1, folder ini).

- G1 teks terbaca: [x] «Rencana sebelum gerak» (76 px) dan «Bang Motion» (128 px) jelas di atas
  navy/coklat gelap; «v1.22 · sutradara + peninjau» (40 px mono) terbaca tetapi kecil di lembar
  kontak — di atas lantai 30 px, di 1080p cukup. Tidak ada teks terpotong.
- G4 satu hero per frame: [x] hero tetap jelas di semua frame; frame 6, 7, 8, 9 dan 10 menampilkan
  garis luar putih berlian kedua yang terpotong tepi kiri (frame 6–7 juga tepi berlian ketiga di
  kanan) — akibat sapuan/whip, mata tetap ke berlian tengah.

bab 1 (0,0–2,0 dtk):
[x] frame 1: navy gelap, satu titik jingga di kiri bawah dengan glow redup — sesuai pembuka.
[x] frame 2: titik sama, glow lebih besar (denyut terlihat bahkan di lembar kontak kecil).
[x] frame 3: push-in; titik sudah menjadi berlian keyframe berongga putih.
bab 2 (2,0–5,5 dtk):
[x] frame 4: berlian pertama turun ke kiri bawah (kamera ikut ke atas), garis belum tampak jelas.
[~] frame 5: garis jingga menggambar naik, berlian pertama terpotong tepi bawah frame; kalimat
    masuk di kanan bawah. Berlian setengah keluar frame terasa sedikit kebetulan, tidak salah.
[x] frame 6: sapuan ke kanan atas, berlian kedua besar, tepi berlian ketiga di kanan; kalimat terbaca.
bab 3 (5,5–7,0 dtk):
[x] frame 7: awal whip; berlian kedua masih di tengah, kalimat di kanan bawah (keluar 5,45–5,75).
[x] frame 8: berlian ketiga terisi putih, cahaya mekar — momen istimewa terbaca. Frame paling
    terang dan paling hangat di video; navy hilang di dekat (skala 9), latar terbaca coklat-jingga.
[x] frame 9: kamera hampir diam, berlian putih tetap pusat.
bab 4 (7,0–9,2 dtk):
[x] frame 10: masih dekat (kamera baru mulai mundur), berlian putih + garis.
[x] frame 11: tengah mundur; panel ikon masih terpotong tepi kiri (jalur + tiga berlian terlihat,
    "ternyata ikon" mulai terbaca); «Bang Motion» sudah tampil, sub belum. Panel utuh baru di frame 12.
[x] frame 12: ikon + nama + sub; komposisi kiri-kanan seimbang.
bab 5 (9,2–12,0 dtk):
[x] frame 13–15: dorongan 8 % nyaris tak terasa di lembar kontak (frame 13→14 sedikit membesar),
    14 dan 15 identik (tahan). Bulatan blob jingga redup di latar terlihat sebagai bintik "bokeh"
    di kanan — sedikit ramai, bukan cacat.

Catatan mata: font display bukan Syne (render offline memakai font cadangan sistem, sans
grotesk); karakter huruf yang dimaksud style brief tidak terbukti di render ini.

## TIDAK DIUKUR

- A1 NA — Loudness terukur: video bisu
- A2 NA — True peak aman: video bisu
- A3 NA — Suara mulai segera: video bisu
- A4 NA — Tidak ada lubang senyap: video bisu
- A5 NA — Ekor suara tidak melorot: video bisu
- G7 NA — Variasi antar-episode: belum ada riwayat (episode pertama); dimati di defaults: shots, energy, camera, loudness
- S1 NA — Deklarasi episode: tidak dibandingkan: tanpa SERIES.json (mode "berbeda dari sebelumnya")
- S2 NA — Deklarasi ↔ terukur: tidak dibandingkan: tanpa SERIES.json tidak ada deklarasi
- teks di canvas/WebGL (tidak ada di DOM, tak bisa dibaca mesin)
- selaras suara↔gambar (aksen suara jatuh pada momen visual yang tepat)
- selera (bagus/jelek, cocok untuk penonton, brand)
- L2: teks di shadow DOM dan iframe tidak ditelusuri; teks yang dipotong clip-path/mask, warna sama dengan latar, atau di luar detik sampel tidak dinilai
- L2: ukuran teks yang diputar ditaksir dari kotak pembatas, jadi bisa terbaca lebih besar dari aslinya
