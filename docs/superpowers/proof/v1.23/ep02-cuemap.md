# Treatment: RustJunior ep02 bab pembuka (cue map dari data produksi)

Treatment minimal untuk bukti v1.23 Task 4. Bukan treatment asli ep02 (ep02 dibuat tanpa
TREATMENT.md): isinya diturunkan dari data produksi yang dibaca saja di
`content-claude/RustJunior/ep02/video/src/` (`plan.json`, `timing.json`, `cues.json`,
`config.json`) dan `assets/vo/ch0.mp3`. Hanya bab pertama (`ch0`, 0–82,44 dtk) yang diberi cue.

## 1. Tiga kandidat

### Kandidat A — Satu file manifest
Terminal gelap dengan satu berkas Cargo.toml di tengah. Narator membandingkan composer.json,
go.mod dan Cargo.toml sambil tiap baris manifest menyala bergantian, lalu perintah build dan test
dijalankan langsung untuk membuktikan janji di kalimat pertama.

### Kandidat B — Tiga bahasa di meja
Tiga kartu kertas bertuliskan PHP, Go dan Rust digeser di atas meja seperti permainan kartu.
Setiap kartu dibalik untuk memperlihatkan alat bawaannya, dan kartu Rust ditumpuk paling atas.

### Kandidat C — Peta toolchain
Diagram kota kecil: rustup sebagai gerbang, cargo sebagai jalan utama, crate sebagai rumah.
Kamera terbang di atas peta sementara narator menyebut tiap bagian kota.

Dipilih: A — ini yang benar-benar dibangun di ep02 (zine editorial dengan terminal).

## 2. Logline dan busur

Logline: Satu Cargo.toml cukup untuk build, test dan dependency, dan terminal membuktikannya.
Pembuka: satu file PHP dan satu file Rust berdampingan.
Belok: janji video diucapkan lalu dicek di terminal @ 10.9
Akhir: bab ditutup menuju toolchain di bab berikutnya.

## 3. Benchmark

### Dipelajari
- Zine editorial: tipografi besar, potongan kertas, tanda potong cetak.

### TIDAK diambil
- Tangkapan layar IDE penuh tanpa penekanan.

## 4. Daftar shot

| bab | ukuran | kamera | durasi | mengapa |
|---|---|---|---|---|
| 1 | lebar | diam | 82,44 | halaman zine dengan terminal dan manifest |

## 5. Cue map

Suara: ada

Baris `foley` = cue efek dari `cues.json` (detik global; panjang efek dari resep `tools/audio.mjs`:
swipe 0,3 dtk, pop 0,16 dtk). Baris `hening` = jeda VO ≥ 0,6 dtk di `assets/vo/ch0.mp3`
(aturan `tools/timing.mjs`: silencedetect −32 dB, ≥ 0,16 dtk), digeser ke waktu video dengan
`plan.json` start bab + `leadIn` 0,4. Ini jeda bicara, bukan hening yang dirancang: musik latar
justru naik di jeda itu (ducking VO dilepas).

| bab | detik | gambar | suara | jenis | penyebab |
|---|---|---|---|---|---|
| 1 | 0-82.44 | halaman zine | musik latar (Am7–Fmaj7–Cmaj7–G6, 84 BPM, di-duck saat VO) | musik | - |
| 1 | 0.4-0.7 | halaman masuk | swipe | foley | halaman digeser masuk |
| 1 | 0.4-81.64 | narator | VO bab pembuka | vo | - |
| 1 | 1.03-1.19 | kartu PHP muncul | pop | foley | kartu muncul |
| 1 | 1.9-2.06 | kartu Rust muncul | pop | foley | kartu muncul |
| 1 | 10.9-11.53 | "buktinya di terminal" | jeda VO 0,63 dtk | hening | - |
| 1 | 15.1-15.71 | "kita sudah bahas" | jeda VO 0,61 dtk | hening | - |
| 1 | 19.43-20.07 | "mulai dari sisi" | jeda VO 0,64 dtk | hening | - |

## 6. Bukan yang sebelumnya

Pembanding: RustJunior ep01.

| aspek | sebelumnya | sekarang | beda |
|---|---|---|---|
| struktur | biaya runtime dan ownership | manifest dan toolchain | ya |

## 7. Sidik jari

struktur: janji lalu bukti · pembuka: dua file berdampingan · suara: VO di atas musik latar

## 8. Rundown

Bab: 0, 82.44, 163.8, 246.23, 330.98, 408.34

| detik | adegan | kalimat | visual |
|---|---|---|---|
| 0 | pembuka | Satu file PHP, satu file Rust. | dua file berdampingan |
| 82.44 | toolchain | - | bab 01 |
