# Treatment — rencana sutradara sebelum kode

`TREATMENT.md` ditulis **sebelum** satu baris HTML pun, untuk opener maupun explainer. Rundown lama
(tabel `detik | adegan | kalimat | visual`) kini menjadi bagian terakhir treatment. Bentuknya
diperiksa mesin dengan `node scripts/review.mjs --treatment TREATMENT.md`; mutu idenya tetap
dinilai mata (user, orkestrator, atau Anda sendiri saat membaca ulang).

Isi dokumen ini: (1) mengapa treatment dulu, (2) arti tiap bagian dan gerbang T0–T10,
(3) templat salin-tempel, (4) contoh terisi yang lulus, (5) aturan pacing, (6) bukti tampilan,
(7) batas putaran.

## (1) Mengapa treatment dulu

Kode adalah tempat paling mahal untuk berganti pikiran. Begitu adegan pertama sudah bergerak,
godaannya adalah menambal, bukan memilih ulang; video akhirnya mengikuti apa yang kebetulan
dibangun lebih dulu. Treatment memaksa keputusan besar diambil saat masih murah: ide mana yang
dipakai dan mengapa, shot apa yang ada dan apa gunanya, kapan suara masuk, dan apa yang membuat
video ini **berbeda** dari yang terakhir dibuat.

Tiga kebiasaan yang ingin dicegah:

- **Ide pertama langsung dibangun.** Tiga kandidat yang benar-benar lain arah membuat pilihan
  menjadi pilihan, bukan kebetulan. Kandidat yang hanya berganti kata benda tidak dihitung.
- **Kamera tanpa niat.** Tiap shot harus punya alasan tertulis; gerak kamera yang semuanya sama
  (mis. diam lalu potong) terlihat seperti slide.
- **Mengulang episode lalu dengan warna baru.** Tabel "bukan yang sebelumnya" membuat
  pengulangan terlihat sebelum terlanjur dibangun.

## (2) Bagian dan gerbang

Delapan bagian, masing-masing judul `##`. Nomor di depan judul (`## 3. Benchmark`), huruf besar,
dan spasi ekstra tidak masalah; judul yang sama dua kali menggagalkan T0. Kata pada judul `#`
treatment (nama produk, dsb.) diabaikan saat mengukur kemiripan.

| Gerbang | Bagian | Yang diperiksa | Cara lulus |
|---|---|---|---|
| T0 | semua | delapan bagian ada, tanpa ganda; baris `Bab:` terbaca | tulis `Bab: 0, 5, 11` di rundown: detik mulai tiap bab, urut naik, mulai 0, **titik** desimal (`4.5`) |
| T1 | Tiga kandidat | tiga subjudul `### Kandidat …`, tiap kandidat ≥ 12 kata isi unik, kemiripan antar-kandidat < 0,60, baris `Dipilih:` menyebut kandidat yang ada dengan alasan ≥ 3 kata | `Dipilih: B — <alasan>`; ganti **idenya**, bukan kata bendanya |
| T2 | Logline dan busur | baris `Logline:`, `Pembuka:`, `Belok:`, `Akhir:` terisi | satu kalimat per baris |
| T3 | Benchmark | `### Dipelajari` dan `### TIDAK diambil` masing-masing ≥ 1 butir | tulis apa yang ditiru dan apa yang sengaja ditolak |
| T4 | Daftar shot | tabel `bab \| ukuran \| kamera \| durasi \| mengapa`; tiap bab punya ≥ 1 shot; durasi angka > 0; `mengapa` ≥ 3 kata | nomor bab di kolom `bab` mulai 1 |
| T5 | Daftar shot | ≥ 4 jenis gerak kamera di kolom `kamera` | ragamkan, atau tulis `Alasan kamera: …` (≥ 3 kata) bila memang sengaja sedikit |
| T6 | Bukan yang sebelumnya | baris `Pembanding:`; tabel `aspek \| sebelumnya \| sekarang \| beda` dengan tepat enam aspek; ≥ 4 baris `ya` yang teksnya benar-benar beda | jujur: tulis `tidak` bila memang sama |
| T7 | Sidik jari | satu baris dengan ≥ 5 bidang dipisah `·` | struktur · pembuka · shot khas · kamera · suara · penutup |
| T8 | Cue map | tabel `bab \| detik \| gambar \| suara \| jenis` (+ kolom opsional `penyebab`); tiap bab dari `Bab:` punya ≥ 1 baris; `detik` (`5` atau `5-7.5`) jatuh di dalam bab yang disebut barisnya; baris urut naik; jenis dikenal | jenis: ambience, foley, musik, hening, vo (alias: music, sfx, silence, senyap, narasi, voice-over). Dengan `Suara: bisu` baris hening tetap dinilai bentuknya |
| T9 | Cue map + Logline | **peringatan**, bukan gagal; `NA` bila `Suara: bisu`. Ada baris `hening` yang berakhir ≤ 3 dtk sebelum detik belokan (`Belok: … @ 7.5`) atau baris `Alasan tanpa hening: …` (≥ 3 kata); bila ada baris `Bentuk suara: musik memimpin`, foley 2–5 baris; tiap foley punya `penyebab` di layar | tulis `@ detik` di baris Belok, isi kolom `penyebab`, beri hening sebelum belokan |
| T10 | Rundown | **peringatan**, bukan gagal; pangsa bab terakhir ≤ 25% dan tahan akhir `diam … (HOLD x)` 0,6–1,4 dtk, keduanya dari baris rundown; `PASS` tanpa vonis bila tak ada baris `diam`/`HOLD` yang terbaca | sebutkan akhir dengan `frame akhir diam 11–12 (HOLD 1,0)`; ambang di `scripts/review.defaults.json` (`g3`) |

Jenis gerak kamera yang dikenali T5: diam, napas, sapuan (pan/geser), tilt, push-in (dolly-in,
mendekat), pull-out (mundur), zoom, orbit, whip, rack fokus, ikut (follow), crane (naik-turun),
potong (cut). Kemiripan T1/T6 dihitung dari kata isi bersama (koefisien overlap), jadi
menambah kalimat ke salinan tidak menolong. Semua ambang ada di `scripts/review.defaults.json`
(`treatment`), bukan di treatment atau argumen.

**Batas deteksi T6 (satu tempat).** Sel `sebelumnya`/`sekarang` yang isinya hanya pernyataan tidak
tahu dihitung kosong: frasa langsung ("tidak tersedia …", "tidak tahu", "belum …", "unknown",
"n/a") **atau** kalimat pendek (≤ 6 kata) yang menggabungkan kata pengetahuan
(tahu/tau/informasi/data/idea/known) dengan kata sangkalan (tidak/gak/belum/tanpa/no), misalnya
"aku gak tau", "informasinya tidak ada", "no idea", "gatau". "Tidak ada musik" dan deskripsi
nyata lain tidak terkena: "musik" bukan kata pengetahuan. Kalimat panjang yang menyebut
ketidaktahuan di tengahnya masih dianggap terisi dan dinilai mata — itu batas deteksi, bukan izin
untuk mengakalinya.

**Cara ukur T10.** Ambangnya tetap `g3.lastChapterShareMax` 0,25 dan `g3.holdMin`/`holdMax`
0,6–1,4 dtk di `scripts/review.defaults.json`; kode tidak menyalin angkanya. Baris rundown
terakhir yang memuat `HOLD` (atau `diam <a>–<b>`) memberi tahan akhir dan ujung rentangnya sebagai
durasi video; pangsa bab terakhir dihitung dari ujung itu dikurangi entri terakhir `Bab:`. Tanpa
baris itu (atau hanya satu bab) T10 `PASS` tanpa vonis karena tidak terukur — bukan berarti pacing
sudah dibuktikan. Dua ukuran lain di §(5) (waktu baca teks, kartu judul, variasi tempo) tetap
dinilai mata.

**Menjalankan:**

```
node scripts/review.mjs --treatment TREATMENT.md [--json]
```

Satu baris per gerbang ke stdout; tidak ada berkas yang ditulis. Bila T0 lulus, baris penutup
memberi `Untuk review video: --chapters 0,5,11,…` (untuk ditengok saja). Kode keluar:
`0` semua lulus, `1` ada FAIL, `2` berkas tidak terbaca atau argumen salah. Sejak v1.23 treatment
juga boleh digabung dengan video: `node scripts/review.mjs <video>.mp4 --treatment TREATMENT.md`
mengambil bab dari `Bab:` dan hening dari cue map (dicatat di "ambang diubah"), memuat T0–T10 di
laporan, dan A6/A7 menilai cue map terhadap suara video (hadir, bukan selaras).

## (3) Templat

Salin isi blok ini ke `TREATMENT.md`, lalu ganti semua `<…>`. Templat apa adanya sengaja gagal
di semua gerbang T0–T10 yang bisa diukur — itu tanda belum diisi, bukan kerusakan (T10 tidak
terukur tanpa baris `diam`/`HOLD`, jadi `PASS` tanpa vonis). Placeholder `<…>` (juga sesudah
label seperti `struktur: <…>`), `…`, `TBD`, dan `isi` dihitung kosong.

<!-- templat:mulai -->
````markdown
# Treatment: <nama produk/topik>

## 1. Tiga kandidat

### Kandidat A — <nama ide>
<ide dalam 2–4 kalimat: dunia atau metafora, apa yang dilihat, bagaimana bergerak, seperti apa bunyinya>

### Kandidat B — <nama ide>
<ide yang lain arah, bukan variasi A>

### Kandidat C — <nama ide>
<ide ketiga yang lain arah>

Dipilih: <A/B/C> — <alasan dari produk atau penonton>

## 2. Logline dan busur

Logline: <satu kalimat>
Pembuka: <frame pertama>
Belok: <momen yang mengubah arah> @ <detik>
Akhir: <frame terakhir dan rasa yang ditinggalkan>

## 3. Benchmark

### Dipelajari
- <yang ditiru dan dari mana>

### TIDAK diambil
- <yang sengaja ditolak dan mengapa>

## 4. Daftar shot

| bab | ukuran | kamera | durasi | mengapa |
|---|---|---|---|---|
| 1 | <lebar/sedang/dekat/detail/makro> | <gerak kamera> | <dtk> | <mengapa shot ini ada> |

## 5. Cue map

Suara: <ada/bisu>

| bab | detik | gambar | suara | jenis | penyebab |
|---|---|---|---|---|---|
| 1 | 0 | <gambar> | <bunyi> | <ambience/foley/musik/hening> | <apa di layar yang membuat bunyi ini> |

## 6. Bukan yang sebelumnya

Pembanding: <episode/video sebelumnya, atau contoh skill bila ini yang pertama>

| aspek | sebelumnya | sekarang | beda |
|---|---|---|---|
| struktur | <…> | <…> | <ya/tidak> |
| pembuka | <…> | <…> | <ya/tidak> |
| shot khas | <…> | <…> | <ya/tidak> |
| jalur kamera | <…> | <…> | <ya/tidak> |
| bentuk suara | <…> | <…> | <ya/tidak> |
| penutup | <…> | <…> | <ya/tidak> |

## 7. Sidik jari

struktur: <…> · pembuka: <…> · shot khas: <…> · kamera: <…> · suara: <…> · penutup: <…>

## 8. Rundown

Bab: 0, <detik mulai bab 2>, <…>

| detik | adegan | kalimat | visual |
|---|---|---|---|
| 0 | <adegan> | <teks di layar atau -> | <visual> |
````
<!-- templat:selesai -->

## (4) Contoh terisi

Produk fiktif: **Ketel Arus**, ketel leher angsa untuk seduh manual yang alirannya dijaga tetap
4 ml per detik. Opener 28 detik, lima bab. Contoh ini lulus T0–T10 dengan ambang bawaan; perhatikan
bahwa satu aspek di tabel bagian 6 jujur ditulis `tidak`.

<!-- contoh:mulai -->
````markdown
# Treatment: Ketel Arus — opener 28 detik

## 1. Tiga kandidat

### Kandidat A — Satu garis air
Seluruh video adalah satu aliran yang tidak pernah putus. Dari tetes yang menggantung di ujung
cerat dalam gelap, kamera turun mengikuti garis bening itu ke bubuk kopi yang mengembang, lalu
ke cangkir. Tidak ada tangan yang tampil penuh, tidak ada wajah; hanya air, uap, dan cahaya
samping dari jendela pagi.

### Kandidat B — Pagi yang terburu
Kontras dua tempo. Dapur sempit penuh dering alarm, ketel murahan menyembur, kopi tumpah ke
meja, dipotong cepat setiap setengah detik. Lalu semuanya berhenti: satu shot panjang seorang
barista menuang pelan, suara kota surut, dan penonton ikut menarik napas.

### Kandidat C — Peta aliran
Gaya cetak biru teknis. Leher ketel digambar sebagai garis vektor putih di atas kertas biru,
angka mililiter per detik berdetak di sampingnya, grafik membandingkan semburan ketel biasa
dengan aliran yang rata. Penonton memahami mekanismenya sebelum melihat produk aslinya.

Dipilih: A — janji produk adalah aliran yang tetap, dan garis air utuh memperlihatkan janji itu tanpa perlu kata; murah dibangun tanpa aktor.

## 2. Logline dan busur

Logline: Satu garis air yang tidak putus membuktikan bahwa seduhan enak dimulai dari aliran yang sabar.
Pembuka: dapur gelap, satu tetes bening menggantung di ujung cerat dan menangkap cahaya jendela.
Belok: air menyentuh bubuk, bubuk mengembang, dan untuk sesaat semuanya diam menunggu @ 9.5
Akhir: cangkir penuh di meja kayu, nama produk muncul di atas uap tipis.

## 3. Benchmark

### Dipelajari
- Film iklan jam mekanik: satu objek kecil, cahaya samping keras, potongan jarang.
- Video resep tanpa narasi: bunyi bahan menggantikan suara pembawa acara.
- Fotografi makro cairan: kecepatan rana tinggi membuat air terlihat seperti kaca.

### TIDAK diambil
- Montase gaya hidup dengan model tersenyum memegang cangkir.
- Daftar fitur bertumpuk di layar seperti slide presentasi.
- Musik penuh yang menutup bunyi air sejak detik pertama.

## 4. Daftar shot

| bab | ukuran | kamera | durasi | mengapa |
|---|---|---|---|---|
| 1 | detail | diam | 3 | penonton menunggu tetes jatuh, ketegangan kecil sebelum apa pun bergerak |
| 1 | dekat | napas | 2 | tetes lepas; gerak halus menandai video sudah hidup |
| 2 | sedang | tilt turun | 3 | mata mengikuti garis air dari cerat sampai kertas saring |
| 2 | makro | push-in pelan | 3 | bubuk mengembang adalah momen istimewa, napas video |
| 3 | dekat | ikut | 4 | kamera menemani tuangan melingkar sehingga garis air tetap utuh |
| 3 | detail | rack fokus | 3 | perhatian pindah dari aliran ke angka 4 ml/dtk di leher ketel |
| 4 | lebar | whip | 1,5 | satu-satunya percepatan, membawa kita ke cangkir |
| 4 | sedang | crane turun | 3,5 | cangkir terisi, ruang dapur akhirnya terlihat utuh |
| 5 | sedang | diam | 5 | kartu judul butuh ruang tenang agar nama terbaca |

## 5. Cue map

Suara: ada

| bab | detik | gambar | suara | jenis | penyebab |
|---|---|---|---|---|---|
| 1 | 0 | dapur gelap, tetes menggantung | dengung kulkas jauh, detak jam pelan | ambience | - |
| 1 | 4 | tetes jatuh | "tik" kecil di pelat logam | foley | tetes air mengenai pelat logam |
| 2 | 5 | garis air turun | desis tipis air menyentuh kertas saring | foley | air mengalir ke kertas saring |
| 2 | 8-9.5 | bubuk mengembang | hening satu setengah detik | hening | - |
| 3 | 11 | tuangan melingkar | petik bas pelan, dua nada | musik | - |
| 4 | 18 | whip ke cangkir | sapuan udara pendek searah whip | foley | kamera menyapu cepat ke cangkir |
| 4 | 19.5 | cangkir terisi | bas berlanjut, sikat snare lembut masuk | musik | - |
| 5 | 23 | kartu judul | akor tertahan, lalu cangkir diletakkan di kayu | musik | - |

## 6. Bukan yang sebelumnya

Pembanding: episode 01 seri ini, "Ketel Arus — pagi pertama", dan contoh opener bawaan skill.

| aspek | sebelumnya | sekarang | beda |
|---|---|---|---|
| struktur | tiga fitur berurutan dengan teks besar | satu aliran air utuh dari cerat sampai cangkir | ya |
| pembuka | logo muncul dari kepulan uap | tetes bening menggantung di dapur gelap | ya |
| shot khas | ketel berputar di atas alas putih | makro bubuk kopi mengembang disiram air | ya |
| jalur kamera | orbit tetap mengelilingi produk | tilt turun mengikuti air lalu whip ke cangkir | ya |
| bentuk suara | musik akustik penuh dari detik pertama | sunyi dapur, bunyi air, musik baru masuk di bab tiga | ya |
| penutup | logo di tengah dengan latar krem | logo di tengah dengan latar krem dan uap | tidak |

## 7. Sidik jari

struktur: satu aliran utuh · pembuka: tetes dalam gelap · shot khas: makro bubuk mengembang · kamera: diam-tilt-ikut-whip · suara: sunyi ke foley ke bas · penutup: kartu judul di atas uap

## 8. Rundown

Bab: 0, 5, 11, 18, 23

| detik | adegan | kalimat | visual |
|---|---|---|---|
| 0 | tetes | - | dapur gelap, tetes menggantung di cerat |
| 5 | garis air | Air punya kecepatan. (6–10,5) | air turun ke kertas saring, bubuk mengembang |
| 11 | lingkaran | Kopi enak butuh yang pelan. (12–17) | tuangan melingkar, angka 4 ml/dtk menajam |
| 18 | cangkir | Empat ml per detik. (19,5–23) | whip ke cangkir, kamera turun memperlihatkan dapur |
| 23 | kartu judul | Ketel Arus — Aliran yang sabar. (23–28) | nama di atas uap tipis, cangkir di meja kayu |
````
<!-- contoh:selesai -->

Mengapa contoh ini bekerja, di luar lulus mesin: ketiga kandidat berangkat dari pertanyaan yang
berbeda (A: apa yang dilihat bila waktu diperlambat; B: apa rasanya tanpa produk; C: bagaimana
cara kerjanya), jadi pilihan A sungguh menyingkirkan dua video lain. Tiap shot punya tugas, dan
satu-satunya percepatan (whip, bab 4) diletakkan setelah satu-satunya napas (bubuk mengembang,
bab 2) agar keduanya terasa.

## (5) Aturan pacing

Ditulis ulang dari spec v1.22 §6.2; periksa rundown terhadap ketiganya sebelum membangun.

- **Teks ditahan ≥ jumlah huruf ÷ 15 + 1,5 dtk** (waktu baca). "Kopi enak butuh yang pelan."
  punya 22 huruf → 22 ÷ 15 + 1,5 ≈ 3,0 dtk; di contoh ditahan 5 dtk. Hitung dari saat teks
  selesai masuk, bukan saat animasi masuknya dimulai.
- **Kartu judul ≥ 4 dtk.** Nama produk/judul di akhir (atau awal) diam cukup lama untuk dibaca
  dan diingat; di contoh 5 dtk.
- **Tempo bervariasi: satu percepatan dan satu napas.** Satu momen cepat (whip, potongan
  beruntun) dan satu momen yang ditahan (diam, hening, gerak sangat pelan). Bukan tempo rata
  sepanjang video, bukan juga percepatan di setiap bab. Tandai keduanya di daftar shot.

Dari ketiga aturan itu, T10 hanya mengukur dua yang tertulis di rundown: pangsa bab terakhir
(≤ 25%) dan tahan akhir (0,6–1,4 dtk). Waktu baca teks, lama kartu judul, dan variasi tempo
tidak diukur mesin — tetap dinilai mata sebelum build.

## (6) Bukti tampilan

Setelah treatment lulus pemeriksa **dan** disetujui (user atau orkestrator), jangan langsung
membangun semua bab. Buktikan dulu tampilannya:

1. Bangun hanya **token gaya** (warna, huruf, tekstur, cahaya) dan **satu shot khas** dari daftar
   shot — shot yang paling menentukan rasa video (di contoh: makro bubuk mengembang).
2. Potret tiga frame dari shot itu. Jalankan dari folder proyek (skrip membuka
   `index.html?clean=1` di folder kerja; `URL=…` untuk berkas lain); argumen pertama adalah
   folder keluaran, sisanya detik:

   ```
   node <skill>/scripts/snap.mjs bukti <t1> <t2> <t3>
   ```

   Hasilnya `bukti/t<detik>.png` (mis. `bukti/t8_50.png`). Butuh `puppeteer` di folder proyek;
   tanpa itu, buka `index.html?debug=1` dan nilai dengan mata langsung.
3. Nilai dengan tiga pertanyaan:
   - Cocok dengan style brief (warna, huruf, suasana)?
   - Ada satu hero yang jelas di tiap frame — mata tahu harus ke mana?
   - Terasa seperti video, bukan slide (kedalaman, gerak, cahaya, bukan kotak teks di latar datar)?
4. Ketiganya "ya" → bangun sisanya. Ada yang "tidak" → perbaiki **sekali**, potret lagi dengan
   detik yang sama, lalu lanjut atau laporkan masalahnya bila masih belum.

## (7) Batas putaran

Pemeriksa treatment dijalankan **paling banyak dua kali** per treatment: jalan → perbaiki semua
temuan sekaligus → jalan sekali lagi. Bila masih ada FAIL, berhenti dan tanyakan ke
user/orkestrator dengan menyertakan keluaran pemeriksa; jangan mengulang sampai lulus dengan
menambal kata. Gerbang hanya memeriksa bentuk — treatment yang lulus tetap boleh ditolak karena
idenya lemah.
