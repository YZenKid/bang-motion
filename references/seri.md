# Seri — identitas, variasi, dan `LEDGER.json`

Dokumen ini untuk video yang **diminta sebagai seri** (beberapa episode dengan satu wajah). Isinya:
kapan mode seri berlaku, apa yang boleh tetap dan apa yang wajib berganti, dua berkas yang ditulis
manusia (`SERIES.json`, `episode.brief.json`), perintah review, arti gerbang G7/S1/S2, format
`LEDGER.json`, dan batas yang jujur. Brief salin-tempel untuk pekerja ada di
`references/brief-pekerja.md`; treatment dan batas dua putaran ada di `references/treatment.md`.

## Kapan mode seri berlaku

- **Hanya bila user meminta seri.** Tanpa permintaan itu tidak ada `SERIES.json`; yang berlaku
  adalah aturan **"berbeda dari sebelumnya"**: tabel `## 6. Bukan yang sebelumnya` di
  `TREATMENT.md` (gerbang T6) wajib menunjukkan ≥ 4 dari 6 aspek yang benar-benar berganti.
- Riwayat tetap boleh dicatat tanpa seri: jalankan review dengan `--series <folder>` yang **tidak**
  berisi `SERIES.json`. Itu mode "berbeda dari sebelumnya": G7 membandingkan palet dan tata letak
  dengan ≤ 3 episode terakhir, S1/S2 `NA`, entri tetap masuk `LEDGER.json`.
- Tanpa `--series` sama sekali: G7, S1, S2 semuanya `NA` ("review tanpa --series").

## Identitas vs variabel

Identitas adalah yang membuat penonton tahu "ini seri yang sama". Variabel adalah keputusan
sutradara per episode. Yang salah bukan punya identitas, tetapi mengunci hal yang seharusnya
variabel lalu menyebutnya identitas.

Contoh nyata, audit seri RustJunior (`content-claude/RustJunior`, 10 episode, 73 bab; angka dari
bagian Slop di `references/anti-ppt.md`):

| | Aspek | Di RustJunior |
|---|---|---|
| identitas yang sah | palet, font, grid, wordmark, end card | kertas krem + aksen vermilion, judul serif, grid latar, watermark, kartu penutup — tetap di semua episode, dan memang harus |
| seharusnya variabel, tetapi terkunci | komposisi bab | urutan komposisi pertama-muncul HOOK-FIG → … → PAYOFF-FIG sama di 10/10 storyboard |
| seharusnya variabel, tetapi terkunci | bab pembuka (`ch0`) yang sama | `say` + `slap` + `breath` + `bg` di `ch0` 10/10, label `FIG. 01` di `ch0` 10/10 |
| seharusnya variabel, tetapi terkunci | kamera napas | 70 dari 73 bab hanya memanggil `breath()` (zoom pelan sepanjang bab); G6 pada render: 1 dari 24 bab bergerak |

Aturan praktis: masukkan ke `identity` hanya yang dilihat penonton sebagai **merek** (warna, huruf,
grid, logo, kartu penutup). Cara membuka, gerak kamera, kurva tempo, transisi, bentuk suara, dan
momen puncak adalah `variable`.

## `SERIES.json`

Satu berkas di folder seri, ditulis oleh user/orkestrator **sekali**, disimpan di git. Pekerja
tidak pernah menyuntingnya. Contoh yang mencerminkan RustJunior:

```json
{
  "identity": ["palette", "font", "grid", "wordmark", "end-card"],
  "variable": {
    "opening-device": ["cold-open-claim", "object-in-motion", "question-on-screen"],
    "camera-signature": ["push-in", "lateral-sweep", "orbit", "cut-rhythm-only"],
    "hero-moment": [],
    "pacing-curve": ["flat", "rising", "two-peaks"],
    "transition-set": [],
    "sound-shape": ["music-led", "foley-led", "silence-then-drop"]
  },
  "min-different-from-last": 3
}
```

- Kunci yang boleh hanya tiga ini; kunci lain, aspek yang ada di `identity` **dan** `variable`,
  atau daftar berisi placeholder (`""`, `tbd`, `-`, `<...>`) membuat S1 FAIL.
- Daftar kosong (`[]`) berarti nilainya bebas, asal terisi.
- `min-different-from-last`: berapa aspek yang dideklarasikan harus berbeda dari episode
  sebelumnya. Hanya bisa **menaikkan**: nilai di bawah `g7.minDifferentFloor` (2, di
  `scripts/review.defaults.json`) diganti 2 dan disebut di laporan; nilai bukan bilangan bulat
  ≥ 0 membuat S1 FAIL.
- `SERIES.json` yang berubah di tengah seri dicatat di "ambang diubah" (`SERIES.json berubah sejak
  …`). `SERIES.json` yang dihapus sesudah ada entri mode seri membuat S1 FAIL ("hilang/kosong
  sejak …"); isi `null` atau bukan objek juga S1 FAIL, dan `{}` S1 FAIL karena deklarasi episode
  tidak lagi cocok dengan `variable` yang kosong. Berkas nol byte atau JSON rusak bukan S1: review
  berhenti dengan exit 2 ("SERIES.json rusak").
- Aspek `variable` yang pernah dideklarasikan episode sebelumnya tidak boleh hilang dari
  `SERIES.json`: S1 FAIL ("tidak lagi memuat aspek variable … yang dideklarasikan <ep>"). Deklarasi
  lama di `LEDGER.json` adalah saksi aspek yang wajib berbeda. Angka `min-different-from-last`
  lama tidak direkam di ledger (yang disimpan hanya `seriesSha256` dan `declared`), jadi penurunan
  angka itu tidak dibedakan dari nilai yang memang baru; lihat "Batas yang jujur".

## `episode.brief.json`

Ditulis per episode sebelum membangun, berisi nilai tiap aspek `variable` untuk episode ini.
Contoh (episode ke-11 seri di atas):

```json
{
  "episode": "ep11",
  "declared": {
    "opening-device": "question-on-screen",
    "camera-signature": "lateral-sweep",
    "hero-moment": "jam pasir pecah menjadi grafik waktu kompilasi",
    "pacing-curve": "two-peaks",
    "transition-set": "whip pan + match cut pada bentuk",
    "sound-shape": "silence-then-drop"
  }
}
```

- `episode` harus sama persis dengan `--episode`. Id episode cocok dengan regex
  `^[A-Za-z0-9._-]{1,64}$` (huruf, angka, titik, garis, garis bawah; 1–64 karakter).
- `declared`: hanya aspek yang ada di `variable`; nilai dari daftarnya bila daftarnya tidak kosong
  (huruf besar/kecil dan spasi tidak dibedakan).
- **Semua aspek `variable` wajib diisi.** Bila `SERIES.json` sah, aspek yang tidak dideklarasikan
  membuat S1 FAIL ("declared belum mengisi aspek variable: …", sarannya menyebut aspek yang
  hilang). Aturan ini menutup jalan pintas menurunkan syarat dengan mendeklarasikan lebih sedikit.
- Deklarasi episode sebelumnya juga dipakai sebagai saksi. Aspek yang tidak dideklarasikan di entri
  sebelumnya dihitung berbeda dan disebut di value ("<N> tanpa deklarasi di <ep> dihitung berbeda"),
  sehingga `need` tetap min(`min-different-from-last`, semua aspek `variable`) dan deklarasi parsial
  tidak menurunkan batas episode berikutnya. Tanpa deklarasi sama sekali (`declared: null`) S1
  menulis "tidak dibandingkan: <ep> tanpa deklarasi" — NA dengan alasan, bukan PASS yang menyembunyikan
  pengurangan.
- Kunci `chapters` diterima untuk kompatibilitas tetapi tidak divalidasi dan tidak dipakai gerbang
  apa pun; batas bab untuk review tetap dari `--chapters` atau `Bab:` di TREATMENT.md.

## Perintah

Folder seri harus **sudah ada** (review tidak pernah membuatnya; tidak ada → exit 2). Dari folder
proyek episode:

```
node <skill>/scripts/review.mjs out/ep11.mp4 --html index.html --chapters 0,42,95,160 --series ../seri-rustjunior --episode ep11 --brief episode.brief.json --out review
```

- `--series` dan `--episode` wajib berpasangan; `--brief` hanya bersama keduanya (default
  `./episode.brief.json`). Ketiganya bukan ambang: tidak masuk "ambang diubah", tetapi `REVIEW.md`
  selalu mencetak baris `Seri: <folder> · episode <id> · riwayat N entri · SERIES.json ada/tidak ada`.
- Kode keluar: `0` tidak ada FAIL (WARN/NA boleh), `1` ada FAIL, `2` tidak bisa mengukur. Di mode
  seri, `2` juga bila `LEDGER.json` rusak/rantainya putus (disebut nomor entrinya, tidak ada entri
  baru), folder seri tidak ada, atau entri tidak bisa ditulis (folder read-only: `REVIEW.md` tetap
  ditulis, lalu exit 2). `2` bukan lulus.
- Episode pertama: `LEDGER.json` dibuat dengan entri #1. G7 `NA`; pesannya "belum ada riwayat
  (episode pertama)" bila masih ada dimensi yang dibandingkan (mis. tanpa `SERIES.json`), tetapi
  dengan contoh `SERIES.json` di atas (palette dan grid identitas) pesannya "tidak dibandingkan:
  semua dimensi dimatikan", di episode pertama maupun sesudahnya. Riwayat kosong padahal id episode berakhir dengan angka > 1 → baris `PERINGATAN` di
  laporan (rantai tidak bisa membuktikan riwayat tidak dihapus).
- **Putaran perbaikan** (episode yang sama dijalankan lagi): tidak dibandingkan dengan dirinya
  sendiri. Video, `declared`, dan sha256 `SERIES.json` yang sama dengan entri terakhir episode itu
  → tidak ada entri baru ("tidak ditambah"). Video yang berubah → entri baru dengan `revision` naik.

Pemeriksa treatment: jalankan dulu sendiri; review video memakai `--treatment` juga:

```
node <skill>/scripts/review.mjs --treatment TREATMENT.md
```

## Gerbang G7, S1, S2

| Gerbang | Severity | Yang diukur | Bukan |
|---|---|---|---|
| G7 Variasi antar-episode | **warn** | jarak sidik jari video ini ke episode terbaru lain (≤ 3, `g7.lastN`) per dimensi; terpicu bila dimensi yang berbeda < min(`min-different-from-last`, dimensi terukur); tanpa `SERIES.json` dipakai `g7.minDifferent` (3) | bukan detektor monoton gaya |
| S1 Deklarasi episode | **fail** | `SERIES.json` sah, `episode.brief.json` ada dan sah dengan **semua** aspek `variable` terisi, dan ≥ min(`min-different-from-last`, aspek `variable`) aspek berbeda dari episode sebelumnya; aspek yang dulu dideklarasikan tidak boleh hilang, kunci yang tidak dideklarasikan di episode sebelumnya dihitung berbeda | tidak melihat video sama sekali; makna teks bebas |
| S2 Deklarasi ↔ terukur | **warn** | `camera-signature` (`push-in`, `lateral-sweep`, `cut-rhythm-only`) dan `pacing-curve` (`flat`, `rising`, `two-peaks`) dicocokkan dengan sidik jari; `sound-shape: silence-then-drop` dicek pada kurva loudness | nilai lain (mis. `orbit`), `music-led`, `foley-led`, dan aspek lain "tidak terukur (dinilai telinga)" |

**G7 jujur.** Severity G7 = `warn`: ia dilaporkan, tetapi tidak pernah membuat exit 1. Dari enam dimensi sidik jari, hanya `palette` dan `layout` yang menyala di
`scripts/review.defaults.json`; empat lainnya mati karena pada korpus kalibrasi kembar dan
bervariasi bertumpuk (`references/review.md` bagian (d)). Keduanya diambil dari frame **awal bab**,
jadi yang tertangkap adalah video kembar/hampir kembar ("bab dibuka dengan frame yang sama"),
**bukan** monoton gaya (gerak masuk sama, kamera napas, resep pembuka sama). Di mode seri dengan
`palette` dan `grid` sebagai identitas — seperti contoh di atas; juga bila hanya salah satunya yang identitas, karena satu dimensi G7 yang tersisa tidak cukup untuk memicu — G7 selalu `NA`,
**bahkan untuk dua video yang identik byte demi byte**. Pesannya "semua dimensi dimatikan" bila
keduanya identitas, dan "kurang dari 2 dimensi terukur di kedua sisi" bila hanya salah satunya
(di episode pertama: "belum ada riwayat").

Pertahanan terhadap monoton adalah: T6 di treatment (tabel "bukan yang sebelumnya"), S1
(deklarasi wajib berbeda dari episode sebelumnya), S2 (deklarasi kamera/tempo dicek pada video),
G6 untuk kamera yang hanya bernapas, dan mata.

### `sound-shape` (v1.23)

Hanya `silence-then-drop` yang diukur, dan yang diukur adalah **bentuk kurva loudness**: ada hening
(turun ≥ `a6.minDipLu` LU dari loudness terpadu) sepanjang ≥ `s2.dropMinSec` (0,5 dtk, waktu audio)
yang dalam `s2.dropRiseSec` (2,0 dtk) sesudahnya naik kembali ke ≥ loudness terpadu − `s2.dropRecoverLu`
(3 LU). Tidak ada hening seperti itu → S2 WARN. `music-led` dan `foley-led` **tidak terukur** (dinilai
telinga); video bisu → bagian ini `NA` ("video bisu"). Pengecekan ini tidak mengatakan apa pun tentang
selaras suara↔gambar; itu tetap dinilai telinga dan mata.

Pemetaan dimensi terukur → aspek `SERIES.json` (dimensi yang aspeknya ada di `identity` tidak
dibandingkan):

| Dimensi | Aspek | Di defaults |
|---|---|---|
| `shots` | `transition-set` | mati |
| `energy` | `pacing-curve` | mati |
| `camera` | `camera-signature` | mati |
| `palette` | `palette` | nyala, `maxDistance` 0,014 |
| `layout` | `grid` | nyala, `maxDistance` 0,044 |
| `loudness` | `sound-shape` | mati |

## `LEDGER.json`

Ditulis **hanya** oleh `review.mjs` di folder seri; tidak pernah dengan tangan. Bentuknya:

```text
{"format": "bang-motion-ledger/1", "entries": [
  {episode, tool, video {name, sha256, duration, width, height}, seriesSha256, declared,
   fingerprint, verdict {G0: "PASS", …}, seq, revision, recordedAt, prev, hash}, …]}
```

- `seq` = urutan entri tanpa celah, mulai 1; `revision` = entri ke-berapa untuk episode itu.
- `prev` = `hash` entri sebelumnya (64 nol untuk entri pertama); `hash` = sha256 dari JSON kanonik
  entri tanpa kunci `hash` (kunci diurutkan, tanpa spasi). Spasi tampilan berkas tidak ikut hash.
- Satu penulis pada satu waktu (berkas kunci `LEDGER.json.lock`); ditulis ke berkas sementara lalu
  diganti, tidak pernah setengah jadi.

## Batas yang jujur

Rantai hash menangkap perubahan pada entri yang **masih punya entri sesudahnya**: isi entri yang
diubah, entri yang dihapus atau disisipkan di tengah, dan urutan yang ditukar. Hasilnya exit 2
dengan nomor entri, dan tidak ada entri baru ditambahkan.

Rantai **tidak** menangkap:

1. pemotongan entri paling baru (mundur ke N−1 entri, atau ke 0, tetap rantai yang sah);
2. salinan lama berkas yang dikembalikan utuh;
3. `entries` yang dikosongkan;
4. `LEDGER.json` yang dihapus atau diganti (dibaca sebagai "belum ada riwayat");
5. orang yang sengaja menghitung ulang hash untuk menulis ulang riwayat atau menambah entri palsu.

Kelima hal itu hanya tertangkap pertahanan kedua: brief pekerja yang melarang menyentuh
`LEDGER.json`, `SERIES.json`, dan `scripts/review.defaults.json`; jumlah entri riwayat yang selalu
dicetak di `REVIEW.md` (angka yang tiba-tiba turun terlihat, plus `PERINGATAN` riwayat kosong);
dan folder seri yang disimpan di git (`git diff` memperlihatkan apa pun yang berubah). Hak akses
berkas **bukan** pertahanan: berkas diganti lewat rename, yang berhasil walau `LEDGER.json`
read-only selama foldernya bisa ditulis.

S1 juga punya sisa celah yang diketahui (hanya membandingkan deklarasi, bukan video):

1. **Menyusutkan daftar nilai `variable` atau menurunkan `min-different-from-last`.** Aspek yang
   pernah dideklarasikan episode sebelumnya kini tidak boleh hilang: S1 FAIL ("tidak lagi memuat
   aspek variable … yang dideklarasikan <ep>"). Angka `min-different-from-last` lama tidak bisa
   dibandingkan karena `LEDGER.json` menyimpan `seriesSha256` dan `declared`, bukan angkanya;
   penurunannya hanya tercatat sebagai "SERIES.json berubah sejak …" dan tertangkap `git diff`
   folder seri, bukan FAIL otomatis. Mengosongkan daftar nilai aspek tetap FAIL di `validateBrief`
   bila brief memakai nilai di luar daftar.
2. **Entri sebelumnya dengan deklarasi parsial.** Kunci `variable` yang tidak dideklarasikan di
   episode itu dihitung berbeda dan disebut di value ("<N> tanpa deklarasi di <ep> dihitung berbeda"),
   supaya `need` tidak turun mengikuti jumlah aspek bersama. Tanpa deklarasi sama sekali
   (`declared: null`) S1 menulis "tidak dibandingkan: <ep> tanpa deklarasi": NA dengan alasan jelas.
3. **Nilai teks bebas yang beda nama saja** (mis. `hero-moment` "jam pasir terbalik" lalu "jam pasir
   dibalik") belum terdeteksi dan belum ditutup oleh S1, karena S1 membandingkan teks yang dinormalkan,
   bukan makna; yang menangkapnya tetap mata dan T6.
