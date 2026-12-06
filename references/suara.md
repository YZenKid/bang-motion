# Suara — resep, cue map, penyerahan

Halaman ini dibaca bila videonya bersuara (atau akan diberi suara oleh user). Isinya:
(1) resep pendek, (2) cara menulis cue map di `TREATMENT.md`, (3) apa yang diserahkan bila
suaranya dibuat user, (4) apa yang benar-benar diukur peninjau dan apa yang tidak,
(5) earshot sebagai alat luar yang opsional.

## (1) Resep

- **Musik memimpin.** Pilih trek dulu, baru susun gambar. Reveal dan logo diletakkan di
  ketukan kuat. Jangan menempelkan musik setelah semua animasi selesai.
- **2–5 efek per film yang dipimpin musik.** Lebih dari itu, efek saling menutupi dan
  musik kehilangan tempat. Film yang dipimpin foley boleh punya lebih banyak efek.
- **Tiap suara punya penyebab di layar.** Bunyi tanpa sumber yang terlihat terasa
  ditempel. Tulis penyebabnya di kolom `penyebab` cue map.
- **Satu palet bahan.** Pilih satu keluarga bahan (kertas, logam, kayu, kaca) dan
  bertahanlah. Mencampur banyak bahan membuat dunia video terasa tidak utuh.
- **Sedikitnya satu hening yang disengaja sebelum belokan.** Musik turun atau berhenti
  sejenak (≥ 1 dtk) tepat sebelum momen yang mengubah cerita. Hening membuat belokan terdengar.
- **Sesekali, potong suara secara J/L.** Suara adegan berikutnya masuk sedikit lebih awal
  daripada gambarnya (J), atau suara adegan sebelumnya tertinggal sebentar setelah gambar
  berganti (L). Teknik ini menyambung transisi tanpa efek tambahan. Pakai seperlunya.
- **Loudness, sebagai orientasi.** Film launch yang diprofilkan earshot (Leonxlnx/earshot, MIT)
  berada di sekitar −14 LUFS terintegrasi. Puncaknya menyisakan ruang di bawah 0 dBTP, dan
  ekornya tidak menghilang perlahan. Profil itu hanya sampel kecil (7 film). Angka profil
  **bukan ambang**: ambang gerbang ada di `scripts/review.defaults.json` dan dijelaskan di
  `references/review.md`.

## (2) Cue map di `TREATMENT.md`

Cue map adalah bagian 5 `TREATMENT.md`. Ia ditulis sebelum kode, bersama daftar shot.
Kolomnya:

- `bab`: nomor bab dari baris `Bab:`.
- `detik`: satu titik (`5`) atau rentang (`8-9.5`). Titik dianggap berlangsung sampai baris
  berikutnya atau sampai akhir bab. Detik harus jatuh di dalam bab yang disebut barisnya,
  dan baris diurutkan naik.
- `gambar`: apa yang terlihat saat itu.
- `suara`: apa yang terdengar, dalam kata-kata biasa.
- `jenis`: `ambience`, `foley`, `musik`, `hening`, atau `vo`. Alias yang diterima: `music`,
  `sfx`, `silence`, `senyap`, `narasi`, `voice-over`.
- `penyebab` (opsional, tetapi dianjurkan): benda atau gerak di layar yang membuat bunyi itu.
  Tulis `-` bila bunyinya tidak bersumber di layar (musik, ambience).

Di atas tabel tulis `Suara: ada` atau `Suara: bisu`. Di bagian logline, beri detik belokan:
`Belok: … @ 9.5`.

Contoh, yaitu tiga bab pertama dari contoh terisi di `references/treatment.md`:

| bab | detik | gambar | suara | jenis | penyebab |
|---|---|---|---|---|---|
| 1 | 0 | dapur gelap, tetes menggantung | dengung kulkas jauh, detak jam pelan | ambience | - |
| 1 | 4 | tetes jatuh | "tik" kecil di pelat logam | foley | tetes air mengenai pelat logam |
| 2 | 5 | garis air turun | desis tipis air menyentuh kertas saring | foley | air mengalir ke kertas saring |
| 2 | 8-9.5 | bubuk mengembang | hening satu setengah detik | hening | - |
| 3 | 11 | tuangan melingkar | petik bas pelan, dua nada | musik | - |

Belokannya `@ 9.5`. Baris hening 8–9,5 berakhir tepat di belokan, jadi resep "hening
sebelum belokan" terpenuhi.

Cara memakainya saat membangun:

1. Letakkan tiap efek di detik barisnya. Bila animasi bergeser, perbarui cue map dulu, baru
   pindahkan suaranya. Cue map adalah sumber kebenaran, bukan berkas audio.
2. Baris `hening` adalah janji bahwa musik benar-benar turun. Saat dijalankan dengan
   `review.mjs <video> --treatment TREATMENT.md`, rentang hening ikut diizinkan untuk A4
   (dicatat di "ambang diubah", tetap tunduk pada aturan 20 %), dan A6 memeriksa bahwa
   loudness memang turun di sana.
3. Baris `musik`/`foley`/`ambience`/`vo` adalah janji bahwa ada suara di rentang itu. A7
   memeriksa bahwa rentang itu tidak senyap.
4. T8 menilai bentuk cue map (kolom, bab, urutan, jenis). T9 memberi peringatan bila
   resep di atas tidak terbaca (tanpa hening sebelum belokan, foley di luar 2–5 untuk
   film yang dipimpin musik, foley tanpa penyebab).

## (3) Penyerahan bila suara dibuat user

Bila user yang merekam atau membuat suaranya, video dibangun dulu tanpa suara dengan timing
baca, lalu diserahkan. Pola dasarnya sama dengan bagian "Penyerahan" di
`references/explainer.md`. Bedanya, cue map ikut ditempel di pesan penutup, bukan hanya
disimpan di berkas. Contoh penutup:

> Naskah VO (satu paragraf = satu adegan, angka ditulis dengan kata):
> 1. …
> 2. …
>
> Cue map (detik di video sekarang; suara ditempatkan di sini):
>
> | bab | detik | gambar | suara | jenis | penyebab |
> |---|---|---|---|---|---|
> | … | … | … | … | … | … |
>
> Rekam atau generate VO dengan suara pilihanmu, bicara wajar, jeda ±1 detik antar
> paragraf, lalu kirim ke sini. Video akan saya sinkronkan ke suara itu.
> Catatan jujur: peninjau mengukur loudness, puncak, lubang senyap, dan kehadiran suara di
> baris cue map. Namun selaras suara↔gambar tidak diukur peninjau. Itu perlu didengar.

Kalimat terakhir wajib ada. Jangan menulis "suara sudah sinkron" berdasarkan laporan
peninjau.

## (4) Apa yang diukur vs tidak

| gerbang | memeriksa | TIDAK memeriksa |
|---|---|---|
| A1 | loudness terintegrasi (ebur128) di dalam rentang default | apakah campuran enak didengar; keseimbangan musik, VO, dan efek |
| A2 | true peak di bawah batas | distorsi yang bukan puncak, kualitas rekaman |
| A3 | detik suara pertama (kecuali rentang yang diizinkan) | apakah suara pertama itu tepat untuk pembuka |
| A4 | lubang senyap tak disengaja di luar `--allow-silence` dan hening cue map | apakah hening yang diizinkan memang bermakna |
| A5 | ekor: 3 dtk terakhir tidak memudar terlalu lama atau jatuh terlalu dalam | apakah akhir musik jatuh di ketukan yang benar |
| A6 | ada turunan loudness (dip) di tiap baris `hening` cue map | apakah hening itu dirancang: jeda bicara VO ikut terhitung, jadi di video bernarasi baris hening yang diletakkan sembarang sering lulus (sekitar separuhnya pada data kalibrasi) |
| A7 | rentang baris suara cue map tidak didominasi senyap (hadir) | apakah efek yang dijanjikan benar-benar ada: musik latar yang terus berbunyi membuat A7 lulus walau efeknya tidak ada; juga bukan selaras |
| S2 | bentuk suara seri `silence-then-drop`: dip lalu suara naik lagi dalam waktu singkat | bentuk lain (`music-led`, `foley-led`) tidak terukur; di video bernarasi hampir selalu cocok karena jeda bicara |
| G7 | sidik jari `loudness` (kurva loudness) dibandingkan dengan episode sebelumnya, bila dimensi itu dinyalakan (default mati) | apakah suara episode ini terdengar berbeda atau lebih baik |
| — | selaras aksen suara dengan momen visual | tidak diukur siapa pun di skill ini; dinilai telinga |

Ambang A6 (`a6.minDipLu` 8,1) dikalibrasi pada tiga episode bernarasi dari satu resep
produksi. Karena itu A6, A7, dan S2 berstatus peringatan, bukan gagal. Rinciannya ada di
`references/review.md` bagian (h). Setiap vonis suara di laporan tetap berstatus
"belum didengar" sampai seseorang benar-benar mendengarnya.

## (5) earshot (opsional, tidak dibundel)

earshot (Leonxlnx/earshot, MIT) adalah alat luar opsional berbasis Python. Skill ini tidak
membundelnya, tidak memanggilnya dari `scripts/`, dan tidak pernah menjadikannya syarat
gerbang. Hasilnya juga tidak mengubah vonis peninjau.

Bila user **sudah** memasangnya sendiri:

- `earshot make "a soft paper swipe" -o swipe.ogg` membuat satu efek dari deskripsi.
- `earshot timeline <video>` mendengar peristiwa suara beserta waktunya. Hasilnya bisa
  dibandingkan dengan cue map untuk menilai selaras.
- `earshot critique <video>` membandingkan profil suara video dengan profil film launch.

Memasangnya butuh **izin eksplisit user**, karena terukur memakan venv 1,7 GB (torch CPU +
earshot) dan cache 2,0 GB (model 1,1 GB, audio terdekode dari video yang didengar 0,9 GB), model
tersimpan di `~/.cache/earshot/hf`. Agen tidak memasang atau
mengunduhnya atas inisiatif sendiri. Paling jauh, agen boleh menyebut bahwa alat ini ada dan
bertanya. Tanpa earshot, selaras tetap dinilai telinga.

Satu uji nyata dengan izin user (satu mesin, `docs/superpowers/proof/v1.23/earshot-trial.md`)
memakan venv 1,7 GB dan cache 2,0 GB; `critique` menilai akhir ep04/ep10/oltify wajar terhadap
film referensi, dan `timeline` ep02 berguna untuk menemukan cue tanpa bunyi, bukan untuk persen
selaras (onset padat membuat kena acak ±0,1 dtk 86%), jadi hasilnya bukan ambang.
