# Anti-PPT — hukum desain adegan

Dokumen ini adalah alasan skill ini ada: hasil yang "secara teknis benar" tetap
gagal bila terasa seperti presentasi PPT.

## Kenapa model selalu jatuh ke pola slide

Model dilatih menyusun INFORMASI: judul → penjelas → bukti pendukung.
Struktur itu bagus untuk dokumen, dan fatal untuk motion graphic.
Video promosi tidak menjelaskan — ia **menyatakan**, satu pukulan per shot,
dan membiarkan gerakan + musik yang membawa emosinya. Kalau kamu merasa
sebuah adegan "kurang informasi", itu justru tanda adegannya sudah benar.

## Tabel pelanggaran → perbaikan

| Pelanggaran | Perbaikan |
|---|---|
| Kicker "02 — FITUR" + judul 2 baris + body copy 2 baris + 4 chip badge, layout kolom kiri-kanan | Satu kalimat ≤ 5 kata di tengah-atas + satu objek produk naik ke tengah |
| Tiga baris teks besar berisi tiga klaim "TANPA …" | Headline 2 kata + satu cara dari menu fitur (`opener-konsep.md`): satu fitur didemokan, kata berganti, objek bertransformasi, kartu dikocok, grid tile… — dipilih per proyek |
| Opener produk B memakai kulit opener produk A (palet, glow, nebula, font yang sama) karena diambil dari starter/proyek lama | Gaya diturunkan dari brand B lewat style brief: palet dari logo/ikon B, font berkarakter lain, bahasa latar lain, tanda tangan gerak lain (SKILL.md Hukum #3) |
| Semua judul KAPITAL SEMUA, font lebar bobot 800, selalu di tengah, masuk dengan stagger huruf yang sama — terasa kaku | Sentence case bobot 500, penekanan pada kata kunci (sorotan kata opsional — bisa juga kata per kata, ukuran, jeda, objek di samping kata), tanpa titik otomatis (tanda baca hanya bila mengubah arti), ukuran/arah/posisi bergantian (techniques.md §1) |
| Setiap judul/klaim diakhiri titik, termasuk frase dua kata — terasa kaku dan seperti template | Default tanpa titik; `?` untuk pertanyaan sungguhan, titik hanya untuk gaya dua kalimat pendek yang disengaja dan konsisten (techniques.md §1 aturan 5) |
| Ladang 96 batang cahaya putih ber-bloom di belakang judul — latar ramai, teks tidak kontras | Kantong gelap di bawah teks, partikel berwarna sisi gelap palet dan redup, ≤ 40 elemen terang, bloom hanya di objek (techniques.md §1b) |
| Semua opener gelap dengan nebula/partikel, latar tidak pernah dipertimbangkan per segmen | Latar dari tema (gradien terang, warna lembut, blok warna, kertas, foto, atau gelap); pergantian diputuskan per segmen di style brief dan terjadi di balik cut/wipe (techniques.md §7b) |
| Setiap opener memberi kata sorotan (garis bawah/pill) di setiap kalimat, atau memakai pill + bintang yang sama persis dengan proyek lain | Sorotan kata opsional dan diputuskan di style brief; bila dipakai, satu bentuk per video yang dipilih per proyek, tidak di setiap kalimat, ornamen hanya dari bentuk brand (techniques.md §1) |
| Opener app/SaaS hanya menampilkan screenshot diam yang di-zoom atau digeser | UI dirakit ulang dari komponen produk, dipakai (kursor, jari, atau UI yang bereaksi sendiri), data mengisi, transisi dibawa UI (`opener-konsep.md` bagian animasi UI) |
| Video ditempel layar penuh dengan `autoplay loop`, berjalan dengan jamnya sendiri, dan animasi lain berhenti selama klip diputar | Klip dipasang lewat `clip()` sebagai layer footage yang terikat timeline, dibungkus wadah/perangkat/bingkai yang ikut dianimasikan, teks dan anotasi tetap hidup di atasnya (techniques.md §9b) |
| Dua opener untuk produk berbeda sama-sama berlatar batang/potongan cahaya melesat ke samping ("lane" / "range") — hasil aturan "objek melintas tiap detik" | Gerak latar dipilih dari menu techniques.md §7c (gradien berpindah, blob, grain hidup, sapuan cahaya, bentuk berputar, partikel naik, grid bernapas…) dan berbeda dari proyek sebelumnya; aliran horizontal hanya untuk tema kecepatan/aliran |
| Transisi: balok/persegi warna datar raksasa menyapu miring di setiap cut ("kotak persegi aneh"), atau garis tipis menyapu | Menu transisi techniques.md §4c: push-through 3D, kartu berputar dari kedalaman, objek berketebalan melewati lensa, mask bentuk brand, sapuan cahaya; minimal dua jenis, satu berkedalaman, wipe ≤ 2 |
| Latar flat satu warna (gelap atau terang) dari awal sampai akhir | Permukaan latar ≥ 2 lapis dari menu §7d: glow horizon, duotone diagonal, mesh blob, spotlight + tint, langit berlapis, tekstur — warna dari palet |
| Latar diam, atau warna latar tidak pernah berganti walau segmen/energi berubah | Latar selalu bergerak (§7c); warna latar boleh berganti kapan dibutuhkan asal ada pemicu terlihat: benda menutup lensa, aksi UI, push ke bidang warna, medan menyapu, cut di ketukan (techniques.md §7b) |
| Menyalin palet, font, dan tata letak video referensi yang disodorkan user | Ambil ritme dan energinya saja; kulit lahir dari tema produk — katakan itu ke user satu kalimat |
| Menampilkan `com.example.app` (nama package) di adegan CTA | Dihapus. User tidak peduli; kalau perlu, cukup baris hasil pencarian store |
| Teks in/out dengan kamera statis | Ukuran shot berganti ke elemen yang sedang bercerita (techniques.md §3b) + koreografi elemen beririsan (§4b); napas kamera sebagai lapisan dasar; push-through hanya bila termotivasi, ±1 per video |
| "Zoom in-out" dikerjakan sebagai napas kamera beberapa persen — tidak terlihat, video tetap terasa statis | Pergantian ukuran shot yang jelas: kamera mendekat ke elemen (medium close-up / close-up) lalu mundur ke wide saat komposisi butuh seluruh frame; label di lapisan layar supaya tidak terpotong (techniques.md §3b) |
| Glow tebal 4 lapis di semua judul | Judul putih bersih + drop shadow tipis; glow disimpan untuk OBJEK (objek produk, ornamen) |
| Latar warp 520 garis putih panjang | 300 partikel pendek berwarna gelap senada — latar tidak boleh bersaing dengan subjek |
| Latar biru merata (flat) | Gradasi vertikal tegas: nyaris hitam di atas, menyala di horizon bawah |
| Elemen UI (badge status) muncul mendahului kalimat utamanya | Urutan atensi: kalimat → objek utama → detail pendukung |
| Zoom push-through dipakai di SEMUA transisi | Perpustakaan gerakan: spin, yaw 3D, roll, elemen terbang melewati lensa; zoom hanya saat termotivasi (mis. menyelam ke layar mockup). "Satu jenis transisi di semua cut" = template transisi PPT, cuma versi mahal |
| Whip-pan translasi — tepi panggung tersingkap jadi gap hitam | Terbaca "pindah halaman". Jangan pernah menggeser dunia sampai tepinya terlihat |
| Spin/yaw/roll kejut (zoom+putar tiba-tiba dengan blur di tiap cut) | Itu bahasa PRESET editor video, bukan motion design. Ganti: kamera bernapas + koreografi elemen beririsan + object wipe |
| Demo UI terasa statis: UI penuh di frame, kamera diam, hanya kursor bergerak, klik terlalu kecil untuk terbaca | Kamera mengikuti interaksi bila perlu: dekati area yang akan diklik (scale 1,4–2,2, 0,6–0,9 dtk ease in-out), klik terbaca, lalu mundur/geser ke hasilnya; tidak di setiap klik (techniques.md §8) |
| Opener produk berbeda-beda keluar dengan kerangka sama: teks zoom lalu keluar ke kiri, tiga tile fitur, kotak input diketik, hook → fitur → fitur → janji → logo → CTA — kesannya template walau warnanya baru | Tiga kandidat konsep dari `opener-konsep.md`, satu dipilih dari sifat produk; sidik jari struktur berbeda dari opener sebelumnya; komponen kanonik maks dua dan hanya bila dituntut konsep |
| Episode seri dibangun dari pustaka helper yang sama tanpa diubah: tiap bab kamera hanya napas, elemen masuk dengan "tempel" yang sama, kartu pembuka dan penutup identik — rapi tapi terasa cetakan | Pakai daftar dan detektor di bagian "Slop — daftar dan detektor" di bawah: yang terukur dijalankan lewat `scripts/review.mjs`, yang `[mata]` dicek dari preview; beda dari episode sebelumnya diputuskan di `TREATMENT.md` (T6), bukan di kosmetik |

## Pola gagal yang umum pada explainer

Contoh explainer sejarah 30 dtk, 6 adegan, yang terasa seperti PPT. Kodenya:

| Yang dibuat | Kenapa PPT | Yang seharusnya |
|---|---|---|
| 6 × `<section class="scene">` berisi foto full-bleed, dinyalakan `autoAlpha` bergantian | Ganti section = ganti slide, apa pun transisinya | Satu dunia yang mengalir; adegan berganti karena kamera/dunia bergerak atau whip ke sudut lain |
| Tiap section: eyebrow (kicker) + judul 2 baris + kredit | Tiga tingkat teks = layout slide | Satu angka/kalimat besar + satu label yang hidup di dunia |
| Gerak hanya Ken Burns foto 1.08 → 1.015 dan scale bump `#world` 1.12 → .96 di tiap cut | Gerak yang sama di semua cut = template | Parallax, objek melintas, whip, instrumen (peta/profil/speedometer), kamera bernapas beda per momen |
| Light leak di setiap cut | Preset editor video | Simpan untuk satu momen istimewa |
| Tidak ada subjek yang bertahan antar adegan | Tidak ada yang "dibawa" penonton | Hero hadir > 60 % durasi |

Pelajaran: hukum naratif saja tidak cukup; perlu larangan struktural yang bisa diperiksa dari kode
(SKILL.md → "Larangan struktural") dan starter yang memaksa rig yang benar
(`assets/starter-explainer.html`).

## Slop — daftar dan detektor

"Slop" di sini artinya pilihan bawaan yang muncul karena tidak ada keputusan. Satu per satu
tidak salah; menumpuk di setiap bab dan setiap episode, hasilnya terasa dicetak dari satu
cetakan walau isinya berganti. Daftar di bawah tidak diambil dari selera: ia disusun dari audit
seri RustJunior (`content-claude/RustJunior`, 10 episode, 73 bab, dibaca saja pada 2026-12-05)
dan dari hasil peninjau v1.21/v1.22 di `references/review.md`. Pola yang dicurigai tetapi tidak
didukung angka ditulis "tidak terbukti", tidak dihapus diam-diam.

Cara audit (bisa diulang): `md5sum ep*/video/src/lib.js` dan `lib.css`; hitung panggilan helper
(`say|slap|fly|popIn|fade|look|breath|home|into|cut|wipeSheet|type|draw|reveal|count|slam|stk`)
per berkas `ep*/video/src/ch*.src.html` dengan regex `\bnama\(`; urutan nama komposisi pertama
kali muncul di `ep*/STORYBOARD.md`; L1/L3 (`htmlGates`) dijalankan pada `ep*/video/index.html`
dan pada `lib.js`. Angka G-/A- untuk enam episode yang punya `video/out/final.mp4` (ep02, ep03,
ep04, ep07, ep08, ep10) diambil dari tabel kalibrasi di `references/review.md`.

### Bukti audit

| pola | bukti di RustJunior (berkas/angka) | jumlah episode |
|---|---|---|
| Pustaka gerak dipakai utuh, tidak pernah disesuaikan per episode | `lib.js` (380 baris) satu md5 `7d02bcc5…` di semua episode; `lib.css` juga satu md5 `be16299e…` | 10/10 |
| Kamera hanya napas | 70 dari 73 bab memanggil `breath()` tepat sekali (dari ±0,5 dtk sampai akhir bab, zoom akhir 1,03 di 49 bab, 1,05 di 19, 1,06 di 3, 1,02 di 2) tanpa `look/home/into/cut`; hanya ep08 ch1, ch2, ch4 memakai `look()`. G6 pada render: 1 dari 24 bab bergerak (ep08), lima episode lain 0 | 10/10 |
| Elemen masuk dengan "tempel" yang sama | `slap()` 152 panggilan di 71 dari 73 bab, semuanya durasi bawaan 0,28 dtk + `power4.out` (0 penimpaan) = 40% dari 378 panggilan masuk; `say()` 66 panggilan (`power4.out`, 63 di antaranya 0,4 dtk). `fly()` memilih gaya dari kelas elemen: dari 69 target, 65 `widen` (scaleX ±0,19 dtk `power3.out`), 3 `rise` (`power3.out`), 1 `slap`. Total `power4.out` = 66 + 152 + 1 = 219 dari 378 (58%) | 10/10 |
| Bab pembuka dengan resep sama | `ch0` memuat `say` + `slap` + `breath` + `bg` di 10/10; persis empat itu saja hanya di 2 episode (ep02, ep10), 8 lainnya menambah fly/fade/slam/stiker/sapuan | 10/10 inti, 2/10 identik |
| Urutan komposisi terkunci | urutan pertama-muncul HOOK-FIG → CONCEPT-HEAD → TYPE-SCENE → DEBUG-4 → TRADE-2COL → PAYOFF-FIG sama di 10 storyboard (CARD-PAIR hanya di 3: ep01, ep02, ep05); kartu HIPOTESIS di `ch3` pada 8 episode, `ch4` pada 2 | 10/10 |
| Kartu "FIG." berulang tanpa berubah | label `FIG. 01` muncul 22 kali: di `ch0` 10/10, di bab terakhir 8/10 (ep05 dan ep09 menaruh kartu penutup di `ch6`, bab terakhirnya `ch7`), di dua bab terakhir 10/10; nomornya tidak pernah naik | 10/10 |
| Satu jenis transisi antar bab | bab dirangkai berurutan (`data-start` = akhir bab sebelumnya); `wipeSheet()` hanya 8 kali (7 di ep07, 1 di ep01), jadi 8 episode berganti bab dengan potong saja | 8/10 |
| Stiker yang sama berulang | 22 `stk()`: `03_thinking` 8, `12_pointing` 8, `11_idea` 4, lainnya 2; ep05 dan ep07 tanpa stiker | 8/10 |
| Ekor film tidak diputuskan | G3 FAIL di 5 dari 6 render (hold 0,3–1,7 dtk atau tanpa hold); A5 FAIL 2 dari 6 (fade 2,7–2,8 dtk); A2 WARN 6 dari 6 (puncak −0,3…−0,7 dBFS) | 6/6 render |
| Diam beku di tengah | G2 WARN di 6 dari 6 render (freeze terpanjang 2,7–5,9 dtk) | 6/6 render |
| Episode kembar | G7 mode biasa: ep03–ep10 WARN "terlalu mirip", 15 dari 15 pasangan kembar terpicu, 0 dari 84 pasangan lintas. Episode ini bersaudara dengan isi berbeda; terpicu karena semua frame awal bab kertas krem kosong yang sama (artefak sampel, `review.md` (d)) | 5/6 render |

**Tidak terbukti** di korpus ini (dicurigai, angka tidak mendukung):
- *Satu pasangan (durasi, ease) mendominasi.* L3 pada `index.html` = NA (0 tween: semua tween ada
  di `lib.js` eksternal); L3 pada `lib.js` = 28 tween, pasangan terbanyak 7%. Bahkan dihitung per
  panggilan, `slap` (0,28 dtk + `power4.out`) = 152 dari 378 panggilan masuk (40%), di bawah batas
  60%. Yang berulang adalah **jenis gerak** (`slap` di 71/73 bab) dan ease (`power4.out` 58% dari
  panggilan masuk — mayoritas, bukan hampir semua); L3 tidak mengukur keduanya.
- *Ritme datar.* G8 PASS di 6 dari 6 render (CV 2,16–3,07, batas 0,25).
- *Gradien ungu/biru, kartu kaca, emoji sebagai ikon.* 0 `backdrop-filter`, 0 emoji di sumber
  bab; latar kertas + grid. Tetap di daftar karena umum di video lain, tetapi bukan pola korpus ini.
- *Layar padat teks / lebih dari satu hero.* Tidak diukur dalam audit ini; L2 hanya memeriksa teks
  terpotong atau terlalu kecil, bukan kepadatan.
- *Aturan seri sebagai penyebab.* Sebagian pola di atas memang diminta `SERIES-STYLE.md` (komposisi
  terkunci §2–3, tanda tangan gerak tetap §7.9). Audit ini tidak membuktikan bahwa penonton
  merasakannya sebagai monoton; ia hanya membuktikan bahwa variasinya nyaris nol.

### Daftar slop final

1. **Kamera hanya napas atau tanpa kamera** — satu zoom pelan dari awal sampai akhir bab; tidak
   ada shot yang mendekat, menyusur, atau mundur karena cerita. Terbukti (70/73 bab).
2. **Satu gerak masuk yang dominan** — satu cara "tempel" dengan durasi dan ease tetap muncul di
   hampir setiap bab, sehingga penonton menebak gerak berikutnya sebelum terjadi. Terbukti
   sebagian: `slap` ada di 71/73 bab dengan timing tetap, tetapi hanya 40% panggilan masuk;
   `power4.out` 58% (mayoritas). Bukan "semua elemen masuk sama" — `fly` sebagian besar `widen`.
3. **Resep pembuka dan penutup tetap** — bab pertama dan kartu penutup dibangun dari helper dan
   kartu yang sama (`FIG. 01` di `ch0` 10/10, di dua bab terakhir 10/10). Terbukti.
4. **Pustaka atau starter dipakai utuh** — rig dan nilai bawaannya tidak pernah disentuh per
   proyek, sehingga semua pilihan gerak adalah pilihan pembuat rig. Terbukti (md5 sama 10/10).
5. **Satu jenis transisi di semua batas** — potong saja, atau satu sapuan yang sama di setiap
   bab. Terbukti untuk potong (8/10).
6. **Ekor film tidak diputuskan** — berhenti mendadak, beku terlalu lama, suara melorot panjang,
   atau puncak tanpa ruang. Terbukti (G3 5/6, A2 6/6).
7. **Beku di tengah** — frame diam lebih dari sekejap karena tidak ada yang dijadwalkan. Terbukti
   sebagai WARN (G2 6/6).
8. **Episode kembar** — episode baru hampir identik dengan sebelumnya di palet dan tata letak.
   Terpicu di G7 15/15, tetapi "kembar" itu episode RustJunior bersaudara yang isinya berbeda:
   terpicu karena semua frame awal babnya kertas krem kosong yang sama (artefak sampel,
   `review.md` (d)). Salinan encode ulang resolusi sama tertangkap (bumper 12 dtk: palette 0,0019,
   layout 0,0094); salinan yang diperkecil ke 720p lolos (layout 0,078).
9. **Salinan komposisi dengan kosmetik** — kerangka, urutan, dan shot episode sebelumnya dipakai
   lagi; yang berganti hanya teks dan warna. Terbukti di tingkat sumber (urutan komposisi 10/10);
   tidak ada gerbang video yang mengukurnya langsung.
10. **Stiker/ornamen tanda tangan berulang tanpa makna baru** — terbukti (2 stiker = 16 dari 22).
11. **Satu pasangan timing seragam** — tidak terbukti di korpus (lihat atas), tetap dijaga L3.
12. **Ritme datar** — tidak terbukti di korpus, tetap dijaga G8.
13. **Kulit template umum** (gradien ungu/biru, kaca, emoji) dan **layar padat teks / banyak
    hero** — tidak terbukti di korpus, dinilai mata.

### Tabel detektor

Kolom `gerbang` memakai id dari `scripts/review.defaults.json` (`cfg.severity`); `mata` berarti
tidak ada pengukur yang jujur dan butirnya dicek dari preview (ditandai `[mata]`). Ambang tidak
ditulis ulang di sini selain untuk dibaca: sumbernya tetap berkas default.

| slop | gerbang | ambang/aturan | catatan |
|---|---|---|---|
| Kamera hanya napas atau tanpa kamera | G6 | bab diam bila pangsa jendela 1 dtk yang berarah < 0,113; gagal bila ≥ 50% bab **dan** ≥ 2 bab diam (fail) | Terbukti: 6/6 render RustJunior FAIL. Ini detektor utama untuk pola korpus |
| Kamera hanya napas — sudah di rencana | T5 | daftar shot di `TREATMENT.md` memuat ≥ 4 jenis gerak kamera, atau `Alasan kamera:` (fail) | Menangkap sebelum render; murah dan lebih awal dari G6 |
| Ekor film tidak diputuskan | G3 | end hold 0,6–1,4 dtk; bab terakhir ≤ 25% (hanya dengan `--chapters`) (fail) | 5/6 render FAIL |
| Suara melorot atau berhenti mendadak di ekor | A5 | fade ≤ 2,5 dtk, jatuh ≤ 6 LU (fail) | 2/6 render FAIL tipis, belum dicek telinga |
| Loudness salah, puncak tanpa ruang | A1, A2 | −16…−12 LUFS; true peak > 0 dBFS gagal, > −1 dBFS peringatan (fail) | A2 6/6 WARN di korpus |
| Mulai bisu atau lubang senyap tak disengaja | A3, A4 | suara pertama ≤ 0,5 dtk; lubang ≤ 1,5 dtk (fail) | Korpus PASS; dijaga karena umum pada render baru |
| Beku di tengah | G2 | freeze terpanjang di luar end hold ≤ 0,8 dtk (warn) | 6/6 WARN; warn karena hold yang disengaja juga terbaca freeze |
| Ritme datar | G8 | CV energi gerak per detik ≥ 0,25 (warn) | Tidak terbukti di korpus (6/6 PASS) |
| Satu pasangan timing seragam | L3 | pasangan (durasi, ease) terbanyak ≤ 60% tween di halaman (warn) | Buta terhadap helper di berkas `.js` terpisah dan terhadap pemanggilan helper yang sama berulang (RustJunior: NA / 7%). Untuk pola "satu gerak masuk" lihat baris `[mata]` |
| Animasi yang berjalan sendiri (loop CSS, timer, acak) | L1 | nol `Math.random`, `Date.now`, `setTimeout`, `setInterval`, `@keyframes`/`animation:` (fail) | Korpus 10/10 PASS (`index.html` dan `lib.js`); loop yang bersaing melanggar anggaran restraint |
| Teks terpotong atau terlalu kecil | L2 | tepi > 2 px; tinggi terlihat < 0,0278 tinggi frame (warn, hanya `--html`) | Bukan pengukur kepadatan teks |
| Episode kembar | G7 | `palette` ≤ 0,014 dan `layout` ≤ 0,044, keduanya mirip → terpicu (warn, hanya `--series`) | Menangkap video yang nyaris identik, **bukan** gaya yang monoton; di mode seri G7 NA karena palet dan grid adalah identitas |
| Salinan komposisi dengan kosmetik | T6 | `TREATMENT.md`: `Pembanding:` + enam aspek, ≥ 4 `ya` dengan teks benar-benar beda (fail) | Pertahanan utama terhadap monoton antar-episode, sebelum produksi |
| Deklarasi seri tidak ada atau tidak sah | S1 | `episode.brief.json` ada, sah terhadap `SERIES.json`, dan cukup kunci deklarasinya berbeda dari episode sebelumnya (fail, hanya `--series`) | Memaksa episode menyatakan apa yang berbeda |
| Deklarasi tidak ditepati di video | S2 | `camera-signature`/`pacing-curve` yang dideklarasikan terukur di video (warn) | Menghubungkan janji di brief dengan hasil |
| Tiga kandidat yang sebenarnya satu ide | T1 | kemiripan antar-kandidat < 0,60, tiap kandidat ≥ 12 kata unik (fail) | Mencegah "variasi" yang hanya ganti kata benda |
| [mata] Satu gerak masuk yang dominan | mata | per bab ≥ 2 jenis gerak masuk yang dipilih karena isi; tidak ada helper yang dipakai > separuh panggilan masuk episode | RustJunior: `slap` 152/378 (40%) di 71/73 bab, `power4.out` 58%; L3 tidak melihatnya |
| [mata] Resep pembuka/penutup dan kartu tanda tangan yang sama | mata | bab pertama dan penutup berbeda dari episode sebelumnya; kartu berulang hanya bila isinya berubah | RustJunior: `FIG. 01` di `ch0` 10/10, di bab terakhir 8/10, di dua bab terakhir 10/10 |
| [mata] Pustaka/starter dipakai utuh | mata | nilai bawaan rig ditinjau per proyek; perubahan dicatat di treatment | md5 `lib.js` sama 10/10 |
| [mata] Satu jenis transisi di semua batas | mata | ≥ 2 jenis perpindahan antar bab, dipilih karena isi | 8/10 episode hanya potong |
| [mata] Kulit template umum (gradien ungu/biru, kaca, emoji ikon) | mata | tidak dipakai kecuali diturunkan dari brand | Tidak terbukti di korpus |
| [mata] Layar padat teks atau lebih dari satu hero | mata | maks dua tingkat teks, satu subjek utama per frame | Tidak diukur di audit ini |

## Prinsip yang bisa dibawa ke proyek mana pun

1. **Satu shot = satu pernyataan.** Kalimat ≤ 5 kata lebih kuat daripada
   kalimat lengkap. "Dua kata. Satu pukulan." mengalahkan "Aplikasi ini
   bisa melakukan X, Y, dan Z untuk kamu".
2. **Hierarki atensi per adegan:** kalimat dulu, objek utama menyusul,
   detail paling akhir — jangan pernah terbalik.
3. **Teks panjang adalah bug.** Kalau sebuah klaim butuh > 6 kata,
   pecah jadi dua adegan atau ubah jadi visual (ikon, angka, mockup).
4. **Metadata bukan konten.** Nama package, URL panjang, versi, footnote —
   buang. Penonton awam tidak membacanya, penonton teknis tidak membutuhkannya.
5. **Mockup UI adalah pengecualian teks banyak** — layar aplikasi boleh penuh
   teks kecil karena ia dibaca sebagai GAMBAR, bukan sebagai teks. Justru
   itu: mockup harus setia pada aplikasi aslinya (font, warna, layout).
6. **Gerakan adalah kalimatnya juga.** Zoom masuk = penekanan; pan menyusur =
   pengungkapan bertahap; pull-back = reveal; bounce kecil = playful.
   Pilih gerakan yang searti dengan kalimatnya, jangan acak.
7. **Transisi ala motion designer, bukan preset editor.** Dua kegagalan
   umum: whip translasi menyingkap tepi ("pindah halaman"); spin/yaw kejut
   terbaca efek preset editor. Yang benar:
   (a) kamera BERNAPAS — drift zoom pelan tanpa henti, tak pernah
   menyentak; (b) perpindahan dikerjakan KOREOGRAFI ELEMEN yang keluar-
   masuk beririsan waktu; (c) OBJECT WIPE — sebuah elemen/ornamen menyapu
   dekat lensa menutup frame, adegan berganti di baliknya; (d) zoom cepat
   hanya bila TERMOTIVASI (menyelam ke layar mockup). Efek kejut apa pun
   (zoom/putar tiba-tiba + blur di tiap cut) adalah tanda bahaya.
8. **Kamera adalah pemersatu.** Sekali kamu punya rig kamera yang menggerakkan
   seluruh dunia, adegan-adegan terpisah terasa satu film. Tanpa itu,
   berapapun polesan per adegan, hasilnya tetap deck yang di-autoplay.
9. **Ritme keluar-masuk asimetris.** Masuk pelan-tegas (0.7–1.3 detik,
   `power4.out`), keluar cepat (0.35–0.55 detik, `power2.in`). Simetris
   terasa mekanis.
10. **Pilih 1–2 momen istimewa.** Efek paling mahal (pan 3D per kata, logo
   build-on) dipakai sekali-dua kali saja. Dipakai di semua tempat,
   berhenti terasa istimewa.
11. **Kalau ragu, gelapkan latarnya dan besarkan teksnya.** Kontras adalah
    produksi termurah yang paling sering dilupakan.

## Kalibrasi rasa (heuristik cepat)

Screenshot sebuah frame lalu tanya:

- Bisakah frame ini jadi slide korporat tanpa diubah? → gagal, rombak.
- Apakah mataku tahu harus melihat ke mana dalam 0,2 detik? → kalau tidak,
  kurangi elemen.
- Kalau semua teks disembunyikan, apakah latarnya masih menarik tapi tidak
  berisik? → keduanya harus ya.
- Apakah ada sesuatu yang BERGERAK karena kamera, bukan karena elemen
  menganimasikan dirinya sendiri? → harus ya di tiap transisi.
