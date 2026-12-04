# Sutradara + Anti-slop + Variasi (v1.22.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pekerjaan mahal baru dimulai setelah idenya lulus pemeriksa (`TREATMENT.md` + bukti tampilan), episode diukur kemiripannya dengan episode sebelumnya (sidik jari + `LEDGER.json` + G7), slop punya daftar dan detektor, dan starter bang-motion lulus gerbang mesinnya sendiri.

**Architecture:** Modul baru di `scripts/review/` mengikuti pola v1.21: fungsi murni yang mengembalikan `Gate` seragam, ambang hanya di `scripts/review.defaults.json`, CLI tipis `scripts/review.mjs` yang mengorkestrasi. Pemeriksa treatment membaca Markdown (tanpa video). Sidik jari dihitung dari data yang sudah dihasilkan review (pasangan gerak, titik potong, bab) plus dua lintasan ffmpeg kecil (frame warna per bab, kurva loudness). `LEDGER.json` hanya ditulis CLI, berantai hash. L2 memakai loader browser opsional ala `scripts/snap.mjs` dan `NA` bila tak ada browser.

**Tech Stack:** Node ≥ 18 (ESM `.mjs`, `node:test`, `node:crypto`), ffmpeg/ffprobe; `puppeteer`/`puppeteer-core` opsional (hanya L2 dan render starter).

**Spec:** `docs/superpowers/specs/2026-12-04-review-gates-and-variety-design.md` — §6.2, §6.3, §6.4, §6.6, §6.7, §7, §8, §9 rilis 2, §11. Pola dan gaya: `docs/superpowers/plans/2026-12-04-review-gates-v1.21.md`, `scripts/review/*.mjs`, `tests/review/*`, `references/review.md`. Di luar lingkup: `suara.md`, cue map penuh, gerbang audio baru (v1.23.0, rencana `2026-12-04-suara-v1.23.md`).

## Global Constraints

- Hanya Node + ffmpeg/ffprobe. Tanpa Python di gerbang, tanpa paket npm baru. `puppeteer(-core)` opsional, hanya untuk L2 dan pemeriksaan render starter.
- Teks untuk user (keluaran CLI, `REVIEW.md`, dokumen skill) berbahasa Indonesia; identifier kode berbahasa Inggris.
- Kode keluar: `0` tidak ada FAIL (WARN/NA boleh), `1` ada FAIL, `2` tidak bisa mengukur (berkas/argumen/ledger rusak, ffmpeg tak ada). `2` bukan lulus.
- Bentuk gerbang: `{id, title, status: 'PASS'|'WARN'|'FAIL'|'NA', value, advice}`; status akhir mengikuti `cfg.severity[id]` lewat `gate()`/`status()` di `scripts/review/gate.mjs`. Pesan gagal memuat apa yang harus dilakukan.
- Ambang hanya di `scripts/review.defaults.json` (dengan peta `severity`). Tidak ada ambang di kode gerbang, `SERIES.json`, `episode.brief.json`, atau argumen pekerja, kecuali opsi CLI yang sudah diizinkan v1.21 (`--end-hold-max`, `--allow-silence`, `--audio`, `--camera off`, `--chapters`), yang dicatat di "ambang diubah".
- Anti-curang (spec §7): pekerja tidak bisa mengubah ambang, `LEDGER.json`, atau `SERIES.json` lewat apa pun yang ia berikan; entri ledger hanya ditambahkan CLI; ledger yang rantainya putus → exit 2; pemeriksa treatment membandingkan teks tiga kandidat.
- Tidak mengunduh apa pun tanpa izin eksplisit user (paket, browser, model, font). Mesin ini: `puppeteer-core` di `~/.omp/plugins/node_modules/puppeteer-core`, Chromium di `/usr/bin/chromium`.
- Jangan push, tag, atau rilis. Commit hanya di branch `feat/director-variety-v1.22` (worktree `/home/ujang/Projects/Personal/bang-motion-v122`). Jangan menyentuh `/home/ujang/Projects/Personal/bang-motion`. Korpus `content-claude/RustJunior` hanya dibaca.
- Lisensi: lemo-opuscar hanya metode, kata-kata kami sendiri, tidak ada yang disalin; motion-anything, motionmaxxing (Apache-2.0) dan earshot (MIT) hanya ide yang ditulis ulang.
- Uji hanya menulis ke `os.tmpdir()`. `node --test tests/review/` tetap lulus (136 uji hari ini) dan bertambah.
- Kejujuran kalibrasi: jangan menyetel ambang supaya vonis tertentu keluar; bila kelompok tidak terpisah, severity gerbang itu `warn` dan dokumen menyebut alasannya.
- Batas putaran: tiap pemeriksa (treatment dan video) paling banyak dua kali jalan per artefak: jalan → perbaiki semua temuan → jalan sekali lagi → berhenti dan lapor.

## Review Focus

1. **`TREATMENT.md` dengan akhir baris Windows (CRLF), BOM, spasi ekstra, judul bagian dengan nomor/huruf besar berbeda, atau judul ganda**: dibaca sama seperti berkas bersih; judul ganda → T0 FAIL "bagian ganda", bukan crash. (Task 3: `treatment CRLF+BOM lulus sama`, `judul ganda gagal T0`.)
2. **Episode pertama seri / `LEDGER.json` belum ada**: G7 `NA` "belum ada riwayat", ledger dibuat dengan entri #1, exit tidak terpengaruh. (Task 6 `ledger kosong`, Task 8 `cli episode pertama`.)
3. **Folder seri tidak ada atau read-only**: tidak ada → exit 2 satu kalimat (tidak dibuat diam-diam); read-only → `REVIEW.md` tetap ditulis, lalu exit 2 "LEDGER.json tidak bisa ditulis". (Task 6 `appendEntry read-only`, Task 8 `cli folder seri hilang`.)
4. **Episode yang sama dijalankan ulang (putaran perbaikan)**: tidak dibandingkan dengan dirinya sendiri; video identik (sha256 sama) tidak menambah entri; video berubah → entri baru `revision` naik. (Task 6 `idempoten`, Task 8 `cli jalan ulang`.)
5. **Pekerja menyunting `LEDGER.json` dengan tangan** (ubah angka, hapus entri, ubah urutan): rantai putus → exit 2 dengan nomor entri; tidak ada entri baru ditambahkan. (Task 6 `tamper`, Task 8 `cli ledger diubah`.)

Juga dicakup di task pemiliknya: `SERIES.json` tidak ada → mode "berbeda dari sebelumnya" biasa (Task 7); video sangat pendek / bisu / satu bab → sidik jari tanpa NaN, dimensi `null` (Task 5).

---

## File Structure

| Berkas | Tanggung jawab |
|---|---|
| `scripts/review/motion.mjs` (ubah) | G6: ekor end hold dikeluarkan, aturan dua bab; ekspor `windowKinds` |
| `assets/starter-*.html` (7, ubah) | PRNG berbenih, pemuatan klip tanpa `setTimeout`, end hold 1,0 dtk, kamera opener berarah |
| `scripts/review/treatment.mjs` | parser Markdown treatment, `textSimilarity`, gerbang T0–T8 |
| `scripts/review/fingerprint.mjs` | sidik jari terukur + jarak per dimensi |
| `scripts/review/ledger.mjs` | `LEDGER.json`: baca, verifikasi rantai, tambah entri |
| `scripts/review/series.mjs` | `SERIES.json`, `episode.brief.json`, S1, S2, G7 |
| `scripts/review/browser.mjs`, `scripts/review/gates-dom.mjs` | loader browser opsional; L2 teks terpotong/terlalu kecil |
| `scripts/review/args.mjs`, `scripts/review.mjs`, `scripts/review/report.mjs`, `scripts/review/ffmpeg.mjs` (ubah) | flag baru, orkestrasi, laporan, `framesAt` |
| `scripts/review.defaults.json` (ubah) | `treatment.*`, `g6.minStillChapters`, `g7.*`, `s2.*`, `l2.*`, severity baru |
| `references/treatment.md` | format + templat salin-tempel + contoh terisi + bukti tampilan |
| `references/seri.md`, `references/brief-pekerja.md` | mode seri; brief untuk pekerja model kecil |
| `references/anti-ppt.md`, `references/techniques.md`, `references/review.md` (ubah) | Slop + detektor; `Pakai bila`/`Jangan bila` + anggaran; kalibrasi G7/L2 |
| `SKILL.md`, `references/explainer.md`, `references/opener-konsep.md`, `README.md`, `CHANGELOG.md`, `.claude-plugin/*.json`, spec (ubah) | wiring dan rilis |
| `tests/review/{treatment,fingerprint,ledger,series,dom,starters,docs}.test.mjs` | uji baru; `fixtures.mjs` mendapat `tint`, `seed` |
| `docs/superpowers/proof/v1.22/` | bukti nyata: treatment, REVIEW.md e2e, catatan uji pekerja |

## Tipe bersama (baru)

```js
/** @typedef {{id:string,title:string,status:'PASS'|'WARN'|'FAIL'|'NA',value:string,advice:string}} Gate */
/** @typedef {{title:string, sections:Map<string,{heading:string,line:number,body:string}>, duplicates:string[],
 *   chapters:number[]|null}} Treatment */
/** @typedef {{v:1, duration:number, chapters:number, shots:number[]|null, energy:number[]|null,
 *   camera:number[]|null, palette:number[]|null, layout:string[]|null, loudness:number[]|null}} Fingerprint */
/** @typedef {{seq:number, episode:string, revision:number, recordedAt:string, tool:{name:string,version:string},
 *   video:{name:string,sha256:string,duration:number,width:number,height:number}, seriesSha256:string|null,
 *   declared:object|null, fingerprint:Fingerprint, verdict:{[id:string]:string}, prev:string, hash:string}} LedgerEntry */
```

Model: tiap task diberi tanda **mekanis** (model menengah cukup: antarmuka dan uji sudah menentukan) atau **penilaian** (model terkuat: butuh keputusan dari data atau prosa skill).

---

### Task 1: G6 — ekor end hold dan aturan dua bab (tindak lanjut v1.21 #1)

Model: **penilaian** (keputusan dari data kalibrasi).

**Files:**
- Modify: `scripts/review/motion.mjs` (`cameraGate`), `scripts/review.mjs` (teruskan `holdSeconds`), `scripts/review.defaults.json` (`g6.minStillChapters: 2`), `references/review.md` (bagian (b) G6 + catatan keputusan)
- Test: `tests/review/motion.test.mjs`, `tests/review/defaults.test.mjs`

**Interfaces:**
- Consumes: `videoHealthGates(...) → {gates, holdSeconds}` (sudah ada).
- Produces: `cameraGate(pairs, chapters, cfg, o: {cameraOff?: boolean, holdSeconds?: number, duration?: number}) → {gate, perChapter}`; `perChapter` kini memuat bab hasil pemangkasan/penggabungan dengan `merged?: true`.
- Aturan (keputusan rencana ini): (a) potong `[duration − holdSeconds, duration]` dari bab yang menimpanya; bab yang mulai di dalam hold dibuang; (b) bab hasil potong yang lebih pendek dari `cfg.chapters.minLen` digabung ke bab sebelumnya (bab pertama yang pendek digabung ke berikutnya) — hanya untuk G6; (c) FAIL bila `still ≥ maxStillShare × n` **dan** `still ≥ min(g6.minStillChapters, n)`. Jadi 1 dari 2 bab diam tidak otomatis FAIL; 1 dari 1 tetap FAIL.

- [ ] **Step 1: Tulis uji gagal** di `tests/review/motion.test.mjs`:
  - `hold dikeluarkan dari bab terakhir`: pasangan sintetis bergerak searah di 0–10 dtk dan diam di 10–13, bab `[{0,10},{10,13}]`, `holdSeconds: 1, duration: 13` → bab terakhir jadi 10–12 (2 dtk < minLen 3) → digabung → `perChapter.length === 1`, gate `PASS`.
  - `satu dari dua bab diam tidak otomatis FAIL`: dua bab 10 dtk, satu bergerak satu diam → `PASS` (value memuat "1/2").
  - `dua dari dua bab diam FAIL`, `satu dari satu bab diam FAIL`, `dua dari tiga bab diam FAIL`, `satu dari tiga bab diam PASS`.
  - `tanpa holdSeconds perilaku lama` (uji G6 lama tetap lulus tanpa diubah).
  - `defaults.test.mjs`: `cfg.g6.minStillChapters === 2`.
- [ ] **Step 2: Jalankan** `node --test tests/review/motion.test.mjs tests/review/defaults.test.mjs` → FAIL.
- [ ] **Step 3: Implementasikan** aturan (a)–(c) di `cameraGate`; CLI meneruskan `holdSeconds` dari `videoHealthGates` dan `info.duration`.
- [ ] **Step 4: Jalankan** `node --test tests/review/` → PASS (136 + uji baru).
- [ ] **Step 5: Verifikasi pada data nyata.** (a) Hitung ulang vonis G6 dari JSON kalibrasi v1.21 (`/tmp/claude-1000/-home-ujang-Projects-Personal-bang-motion/c8817f7f-c871-4511-ad6a-03aa5b39725b/scratchpad/cal/{mono,other,v121,final}/*.json`; persentase per bab ada di `gates[G6].value`) dengan aturan (c): harapannya ke-17 vonis tidak berubah (monoton punya ≥ 3 bab diam). (b) Jalankan CLI pada `.../scratchpad/posctl/explainer-panggung-hold.mp4` dan `explainer-kartun-hold.mp4`: panggung kini G6 `PASS` (sebelumnya FAIL "1/2 (50%, 0%)"), kartun tetap `PASS`. Bila scratchpad sudah terhapus, render ulang dua starter itu dengan hold (cara di Task 2) dan catat. Tulis tabel kecil "sebelum/sesudah" + aturan di `references/review.md` (b). Bila ada vonis korpus yang berubah, tulis dan jelaskan — jangan ubah aturan supaya cocok.
- [ ] **Step 6: Commit** `git add scripts/review/motion.mjs scripts/review.mjs scripts/review.defaults.json references/review.md tests/review/motion.test.mjs tests/review/defaults.test.mjs && git commit -m "G6: exclude end hold, two-chapter rule"`

---

### Task 2: Bersihkan tujuh starter; L1 kembali `fail` (tindak lanjut v1.21 #2)

Model: **penilaian** (render nyata, menilai hasil dengan mata).

**Files:**
- Modify: `assets/starter-opener.html`, `assets/starter-explainer.html`, `assets/starter-explainer-{kartun,jurnalisme,katalog,panggung,sketsa}.html`, `scripts/review.defaults.json` (`severity.L1: "fail"`), `references/review.md` (L1 + tabel starter)
- Create: `tests/review/starters.test.mjs`
- Test: `tests/review/defaults.test.mjs`

**Interfaces:**
- Consumes: `htmlGates(html, cfg)` (L1/L3), CLI review.
- Produces (kontrak starter, dipakai Task 18): tiap starter punya `const HOLD = 1.0` dan `window.OPENER.seek(t)` yang menahan frame pada `END = <durasi> − HOLD` untuk `t ≥ END` (konten, kamera, loop `repeat:-1`, dan klip). Konstanta durasi yang sudah ada dipakai apa adanya (`DUR` atau `DURATION`). Kontrak `window.OPENER` lain tidak berubah.

- [ ] **Step 1: Tulis uji gagal** `tests/review/starters.test.mjs` (statis, tanpa browser): untuk ketujuh starter — `htmlGates(html, cfg)` dengan `cfg.severity.L1='fail'` → L1 `PASS`; teks tidak memuat `setTimeout(`, `Math.random`, `Date.now`; memuat `HOLD = 1.0` (regex `/\bHOLD\s*=\s*1(\.0)?\b/`); starter-opener memuat fungsi PRNG berbenih (`mulberry32` atau setara, dengan benih konstanta). `defaults.test.mjs`: L1 kini di himpunan `fail`.
- [ ] **Step 2: Jalankan** `node --test tests/review/starters.test.mjs tests/review/defaults.test.mjs` → FAIL.
- [ ] **Step 3: Ubah starter.**
  - starter-opener: posisi debu dan `seed[i]` dari PRNG berbenih konstanta (bukan `Math.random`). Kamera: `breathe(0, DURATION)` dipertahankan sebagai lapisan dasar **ditambah** satu push berarah pelan sepanjang konten (mis. `camZ` 13,2 → ±12,0 dari 0 sampai `END`), karena "kamera hanya napas" adalah slop yang ditangkap G6; komentar menjelaskan bahwa push ini placeholder untuk diganti konsep.
  - Ketujuh starter, `seekClips`: hapus `var to = setTimeout(res, 4000)`. Selesaikan pada `seeked` **atau** `error`; selesaikan segera bila `v.error` atau `v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE`; cadangan terbatas berbasis hitungan `requestAnimationFrame` (mis. 240 frame) supaya offline/klip hilang tidak menggantung. Tanpa `setTimeout`, `Date.now`.
  - Ketujuh starter: `HOLD = 1.0`, `END = durasi − HOLD`; `OPENER.seek` dan `seekFrame` menjepit `t` ke `END` (klip ikut `clipTime(c, min(t, END))`). Pemutaran langsung juga diam di `[END, durasi]` (cara bebas, tanpa `setTimeout`/`Date.now`; mis. `gsap.delayedCall` atau jepit di ticker).
- [ ] **Step 4: Jalankan** uji Step 1 → PASS; ubah `severity.L1` → `"fail"`; `node --test tests/review/` → PASS (uji L1 lama di `gates-html.test.mjs` memakai severity eksplisit, jadi tetap benar).
- [ ] **Step 5: Render nyata sebelum/sesudah.** Shim render (di scratchpad, bukan di repo): folder `node_modules/puppeteer/` berisi `package.json` (`"type":"module","main":"index.mjs"`) dan `index.mjs` yang mengekspor `launch()` dari `~/.omp/plugins/node_modules/puppeteer-core` dengan `executablePath: '/usr/bin/chromium'`, mencegat permintaan: GSAP CDN dilayani dari `/home/ujang/Projects/Personal/content-edu/assets/vendor/gsap.min.js`, three.js jsDelivr dari `~/anime/node_modules/three/`, permintaan http(s) lain di-abort (salinan kerja v1.21: `.../scratchpad/cal/render/node_modules/puppeteer/index.mjs`). Untuk tiap starter: render versi lama (`git show ef59fdb:assets/<f> > old.html`) dan baru dengan `URL="file://…?clean=1" FPS=30 OUT=<dir> node scripts/export-frames.mjs`, encode `ffmpeg -framerate 30 -i <dir>/f%05d.png -c:v libx264 -pix_fmt yuv420p -crf 18 <f>.mp4`. Render berurutan, satu per satu (render paralel membuat Chromium macet di v1.21). Bandingkan tiga frame (t = 1, tengah, `END − 0,5`) lama vs baru dengan `ffmpeg -lavfi ssim`: explainer SSIM ≥ 0,99; opener (debu + push) dinilai mata dari contact sheet. Bila shim/Chromium tidak tersedia: catat dan pakai `snap.mjs` dengan shim yang sama untuk tiga frame saja.
- [ ] **Step 6: Review tiap render baru:** `node scripts/review.mjs <f>.mp4 --html assets/<f> --out <tmp>/<f>` → harapan exit 0 (G3 PASS hold ±1,0; G6 PASS; L1 PASS; G2 boleh WARN). Starter yang tidak exit 0: tulis gerbang dan alasannya di `references/review.md`, perbaiki starternya bila memang cacat starter; **jangan** mengubah ambang atau memakai `--camera off` untuk menutupinya. Perbarui tabel starter dan bagian L1 di `references/review.md`.
- [ ] **Step 7: Commit** `git add assets/ scripts/review.defaults.json references/review.md tests/review/starters.test.mjs tests/review/defaults.test.mjs && git commit -m "Starters: seeded PRNG, no timer fallback, 1 s end hold; L1 back to fail"`

---

### Task 3: Pemeriksa treatment — `scripts/review/treatment.mjs`

Model: **penilaian** (heuristik kemiripan, toleransi format).

**Files:**
- Create: `scripts/review/treatment.mjs`, `tests/review/treatment.test.mjs`, `tests/review/treatment-fixtures.mjs`
- Modify: `scripts/review.defaults.json`, `tests/review/defaults.test.mjs`

**Interfaces:**
- Produces:
  - `parseTreatment(text: string): Treatment` — buang BOM, CRLF→LF, trim kanan tiap baris; judul `##` dinormalisasi (huruf kecil, buang nomor depan `1.`/`1)`, tanda baca, spasi ganda) lalu dicocokkan ke delapan bagian kanonik: `kandidat` ("tiga kandidat"), `logline` ("logline dan busur"), `benchmark`, `shot` ("daftar shot"), `cue` ("cue map"), `sebelumnya` ("bukan yang sebelumnya"), `sidik` ("sidik jari"), `rundown`. Judul kanonik yang muncul dua kali masuk `duplicates`. `chapters` dari baris `Bab: 0, 4.5, 9` di bagian rundown (urut naik, mulai 0), `null` bila tidak ada/tak valid.
  - `parseTable(body: string): {header: string[], rows: string[][]}` — tabel pipa Markdown pertama dalam body; baris pemisah `---` dilewati; `\|` dihormati; sel di-trim.
  - `textSimilarity(a: string, b: string, o?: {ignore?: Set<string>}): number` — dipakai juga v1.23.
  - `treatmentGates(t: Treatment, cfg): Gate[]` — T0–T8 berurutan.
- Algoritme kemiripan (keputusan §11 — tidak ditentukan oleh tanda tangan):

```text
tokens(s) = kata huruf kecil (\p{L}\p{N}), panjang ≥ 3, bukan stopword (daftar tetap ±40 kata ID+EN di kode),
            bukan kata judul treatment (o.ignore), dibuang akhiran "-nya"
sim(a,b)  = |A ∩ B| / min(|A|, |B|)   (koefisien overlap atas HIMPUNAN token; 0 bila salah satu kosong)
```
  Alasan: kandidat salinan biasanya satu ide dengan nama/kata benda diganti atau ditambah kalimat; Jaccard turun bila salinan diberi padding, koefisien overlap tidak. Kata topik (judul) dibuang supaya tiga ide berbeda tentang produk yang sama tidak terhitung mirip.
- Placeholder dianggap kosong: sel/baris yang hanya `…`, `...`, `-`, `—`, `TBD`, `isi`, atau seluruhnya `<…>`.
- Gerbang dan aturan (nilai di `cfg.treatment`, severity semua `fail`):

| id | judul | FAIL bila |
|---|---|---|
| T0 | Struktur | bagian kanonik hilang, ada `duplicates`, atau `chapters` null ("tulis `Bab: 0, …` di rundown") |
| T1 | Tiga kandidat | < 3 subjudul `### Kandidat …`; kandidat < `minCandidateWords` (12) token; ada pasangan `sim ≥ maxCandidateSimilarity` (0,6); tidak ada baris `Dipilih: <nama kandidat> — <alasan>` dengan alasan ≥ `minReasonWords` (3) kata |
| T2 | Logline dan busur | baris `Logline:`, `Pembuka:`, `Belok:`, `Akhir:` ada yang kosong |
| T3 | Benchmark | `### Dipelajari` atau `### TIDAK diambil` tanpa butir terisi |
| T4 | Daftar shot | tabel tanpa kolom `bab`, `ukuran`, `kamera`, `durasi`, `mengapa`; baris < jumlah bab; ada bab tanpa baris; `durasi` bukan angka > 0; `mengapa` < `minReasonWords` kata |
| T5 | Ragam kamera | jenis kamera kanonik < `minCameraKinds` (4) **dan** tidak ada baris `Alasan kamera:` ≥ `minReasonWords` kata. Kanonik (sinonim → jenis): diam; napas; sapuan/pan/geser; tilt; push-in/dolly-in/mendekat; pull-out/mundur; zoom; orbit; whip; rack fokus; ikut/follow; crane/naik-turun; potong/cut |
| T6 | Bukan yang sebelumnya | tidak ada baris `Pembanding:` terisi; tabel tidak memuat tepat enam aspek (struktur, pembuka, shot khas, jalur kamera, bentuk suara, penutup); jumlah `beda = ya` < `minDifferentAspects` (4). Baris `ya` yang `sim(sebelumnya, sekarang) ≥ maxCandidateSimilarity` dihitung `tidak` (kosmetik) dan disebut di advice |
| T7 | Sidik jari | tidak ada baris berisi ≥ 5 bidang dipisah `·` |
| T8 | Cue map | tidak ada tabel dengan kolom `bab`, `detik`, `gambar`, `suara`, `jenis` dan ≥ 1 baris (v1.23 memperketat) |

- [ ] **Step 1: Tulis fixture teks** di `tests/review/treatment-fixtures.mjs`: `GOOD` (treatment lengkap untuk produk fiktif, 3 bab, kandidat berbeda ide, 5 jenis kamera, 4/6 beda), dan fungsi turunan `withCRLF`, `withBOM`, `duplicateHeading`, `nearCopyCandidates` (kandidat B dan C = A dengan dua kata benda diganti + satu kalimat tambahan), `cosmeticDifferent` (dua baris `ya` dengan teks sebelumnya = sekarang), `twoCameraKinds`, `twoCameraKindsWithReason`, `missingSection(name)`, `placeholderReasons`.
- [ ] **Step 2: Tulis uji gagal** `tests/review/treatment.test.mjs`:
  - `GOOD → semua T0–T8 PASS`, `t.chapters` = `[0, 4.5, 9]` (sesuai fixture).
  - `treatment CRLF+BOM lulus sama`: status semua gerbang identik dengan `GOOD`.
  - `judul dengan nomor/huruf besar/spasi berbeda dikenali` (`##  6) BUKAN yang Sebelumnya ` → `sebelumnya`).
  - `judul ganda gagal T0` (advice memuat nama bagian), `bagian hilang gagal T0` untuk tiap bagian kanonik.
  - `textSimilarity`: kalimat identik → 1; `nearCopyCandidates` pasangan ≥ 0,75; tiga kandidat `GOOD` semua pasangan < 0,45; string kosong → 0.
  - `kandidat hampir sama gagal T1` (value memuat nilai kemiripan dengan koma desimal).
  - `beda kosmetik dihitung tidak` → T6 FAIL dengan advice memuat "kosmetik".
  - `dua jenis kamera gagal T5`; `dua jenis kamera + Alasan kamera lulus T5`.
  - `alasan placeholder gagal T4`.
  - `templat kosong tidak crash`: hanya judul tanpa isi → array 9 gerbang, T0 PASS bila `Bab:` ada, sisanya FAIL.
  - `defaults.test.mjs`: `cfg.treatment` = `{maxCandidateSimilarity:0.6, minCandidateWords:12, minReasonWords:3, minCameraKinds:4, minDifferentAspects:4}`; severity T0–T8 = `fail`.
- [ ] **Step 3: Jalankan** `node --test tests/review/treatment.test.mjs` → FAIL.
- [ ] **Step 4: Implementasikan** `treatment.mjs` dan tambahkan `treatment.*` + severity T0–T8 ke defaults.
- [ ] **Step 5: Jalankan** `node --test tests/review/` → PASS.
- [ ] **Step 6: Commit** `git add scripts/review/treatment.mjs scripts/review.defaults.json tests/review/treatment*.mjs tests/review/defaults.test.mjs && git commit -m "Treatment checker T0-T8 with overlap-coefficient similarity"`

---

### Task 4: CLI `--treatment`, referensi `references/treatment.md`, bukti tampilan

Model: **mekanis** untuk CLI; **penilaian** untuk prosa referensi.

**Files:**
- Modify: `scripts/review/args.mjs`, `scripts/review.mjs`, `scripts/review/report.mjs` (ringkasan treatment)
- Create: `references/treatment.md`
- Test: `tests/review/cli.test.mjs`, `tests/review/treatment.test.mjs`

**Interfaces:**
- Consumes: `parseTreatment`, `treatmentGates`, `consoleSummary`, `exitCodeFor`.
- Produces:
  - `parseArgs` menerima `--treatment <file>`; mode treatment tidak menerima video (video + `--treatment` → exit 2 "v1.22: jalankan pemeriksa treatment dan review video terpisah"). Objek hasil menambah `treatment: string|null`.
  - `node scripts/review.mjs --treatment TREATMENT.md [--json]` → satu baris per gerbang ke stdout; bila T0 lulus dan `chapters` ada, baris penutup "Untuk review video: --chapters 0,4.5,9". Berkas hilang/tak terbaca → exit 2. Tidak menulis berkas.
  - `references/treatment.md`: (1) mengapa treatment dulu (kata-kata sendiri; tidak menyalin lemo-opuscar), (2) arti tiap bagian dan T0–T8, (3) templat salin-tempel di antara penanda `<!-- templat:mulai -->` / `<!-- templat:selesai -->`, (4) contoh terisi di antara `<!-- contoh:mulai -->` / `<!-- contoh:selesai -->`, (5) aturan pacing spec §6.2 (teks ditahan ≥ huruf ÷ 15 + 1,5 dtk; kartu judul ≥ 4 dtk; satu percepatan dan satu napas), (6) **Bukti tampilan**: setelah treatment lulus dan disetujui, bangun hanya token gaya + satu shot khas, potret tiga frame dengan `node <skill>/scripts/snap.mjs bukti <t1> <t2> <t3>`, nilai dengan tiga pertanyaan (cocok style brief? satu hero jelas? terasa video, bukan slide?), baru bangun sisanya; bila gagal, perbaiki sekali lalu potret lagi; (7) batas putaran: pemeriksa treatment paling banyak dua kali jalan, lalu tanya user/orkestrator.

- [ ] **Step 1: Tulis uji gagal.**
  - `cli.test.mjs`: `--treatment GOOD.md` → exit 0, stdout memuat "T8" dan "--chapters 0,4.5,9"; `nearCopy` → exit 1, stdout memuat "T1"; berkas tidak ada → exit 2, stderr satu baris; video + `--treatment` → exit 2; `--treatment x.md --json` → JSON valid berisi `gates` (semua fixture ditulis ke `os.tmpdir()`).
  - `treatment.test.mjs`: `contoh di references/treatment.md lulus` (ambil teks di antara penanda contoh → semua PASS); `templat di references/treatment.md gagal tanpa crash` (T1 FAIL).
- [ ] **Step 2: Jalankan** `node --test tests/review/cli.test.mjs tests/review/treatment.test.mjs` → FAIL.
- [ ] **Step 3: Implementasikan** flag dan mode CLI; tulis `references/treatment.md`; perbarui `USAGE`/`HELP`.
- [ ] **Step 4: Jalankan** `node --test tests/review/` → PASS.
- [ ] **Step 5: Commit** `git add scripts/review/args.mjs scripts/review.mjs scripts/review/report.mjs references/treatment.md tests/review/cli.test.mjs tests/review/treatment.test.mjs && git commit -m "review.mjs --treatment and references/treatment.md"`

---

### Task 5: Sidik jari terukur — `scripts/review/fingerprint.mjs`

Model: **mekanis** (rumus ditetapkan di sini).

**Files:**
- Create: `scripts/review/fingerprint.mjs`, `tests/review/fingerprint.test.mjs`
- Modify: `scripts/review/motion.mjs` (ekspor `windowKinds`), `scripts/review/ffmpeg.mjs` (`framesAt`), `scripts/review/gates-audio.mjs` (ekspor `loudnessFrames`), `tests/review/fixtures.mjs` (`tint`, `seed`), `scripts/review.defaults.json` (`g7.breathMinAbsFactor: 0.5`)

**Interfaces:**
- Consumes: `analyzeMotion → {pairs}`, `sceneCuts`, `Chapter[]`, `parseEbur`.
- Produces:
  - `windowKinds(pairs, cfg): {t:number, kind:'sweep'|'zoom'|'breath'|'still'}[]` — jendela `g6.windowSec` yang sama dengan G6; `zoom` bila komponen skala berarah lolos, selain itu `sweep` bila translasi berarah lolos, `breath` bila Σ|fx|+Σ|fy| ≥ `breathMinAbsFactor × minShiftPct/100` atau Σ|ds| ≥ `breathMinAbsFactor × minLogScale` tanpa arah, selain itu `still`. Perilaku G6 tidak berubah (uji lama tetap lulus).
  - `framesAt(path, times: number[], o: {w:number, h:number, pix:'rgb24'|'gray'}): Promise<Uint8Array[]>` — satu `-ss t -frames:v 1` per waktu.
  - `loudnessFrames(path): Promise<{t:number, m:number}[]>` — kurva M ebur128 (0,1 dtk).
  - `computeFingerprint(input: {duration:number, chapters:Chapter[], cuts:number[], pairs:object[], kinds:{kind:string}[], chapterRgb:Uint8Array[] /* 32x18 rgb24, frame awal+0,2 dtk tiap bab */, chapterGray:Uint8Array[] /* 9x8 gray */, loud:{t:number,m:number}[]|null}): Fingerprint`
  - `extractFingerprint(path: string, info: Info, chapters, cuts, pairs, cfg): Promise<Fingerprint>` — membungkus `framesAt` + `loudnessFrames` (bab > 24 → 24 merata, sama dengan contact sheet).
  - `fingerprintDistance(a: Fingerprint, b: Fingerprint): {[dim:string]: number|null}` — `null` bila salah satu `null`.
- Rumus (semua nilai dibulatkan 4 desimal):
  - `shots`: panjang shot dari `cuts` (ditambah 0 dan durasi), histogram bin `[0,2) [2,4) [4,8) [8,16) [16,32) [32,∞)` dinormalisasi jumlah 1.
  - `energy`: rata-rata `pair.energy` per sepersepuluh durasi (10 bin waktu), dinormalisasi jumlah 1; `null` bila jumlah 0 (video diam total) — tanpa NaN.
  - `camera`: pangsa `[sweep, zoom, breath, still]` dari `windowKinds`; `null` bila tidak ada jendela.
  - `palette`: rata-rata histogram 64 bin (4 level per kanal RGB) frame `chapterRgb`, jumlah 1.
  - `layout`: dHash 64-bit (9×8 abu-abu, bandingkan piksel kiri-kanan) frame awal tiap bab, string hex 16 karakter.
  - `loudness`: daya linier `10^(m/10)` (m = −inf → 0) dirata-rata per sepersepuluh durasi, jumlah 1; `null` bila bisu/senyap.
  - Jarak: `shots`, `energy`, `camera`, `palette`, `loudness` = total variation `0,5 × Σ|a−b|` (0..1). `layout` = rata-rata, untuk tiap hash di A, Hamming terdekat di B dibagi 64 (simetris: rata-rata dua arah).

- [ ] **Step 1: Tulis uji gagal** `tests/review/fingerprint.test.mjs`:
  - `computeFingerprint` pada input sintetis: `shots` jumlah 1 dan panjang 6; `energy` 10 nilai jumlah 1; video diam (semua energy 0) → `energy === null`, tidak ada `NaN` di mana pun (`JSON.stringify` tidak memuat `null` selain dimensi yang memang null).
  - `fingerprintDistance` sidik jari dengan dirinya → semua 0; `camera [1,0,0,0]` vs `[0,0,0,1]` → 1; `layout` hash identik → 0, hash dibalik semua bit → 1; dimensi `null` → `null`.
  - `windowKinds`: sapuan sintetis → mayoritas `sweep`; osilasi → mayoritas `breath`; nol → `still`.
  - Integrasi ffmpeg: `makeClip('fp-a',{seconds:6,video:'sweep',tint:'0x3366cc'})` vs `makeClip('fp-b',{seconds:6,video:'sweep',tint:'0x3366cc',seed:2})` → jarak `palette` < 0,1 dan `camera` < 0,1; vs `makeClip('fp-c',{seconds:6,video:'static',tint:'0xcc6633'})` → `palette` > 0,3 dan `camera` > 0,5.
  - `klip 1,5 dtk bisu satu bab` → `extractFingerprint` selesai, `loudness === null`, `chapters === 1`.
- [ ] **Step 2: Jalankan** `node --test tests/review/fingerprint.test.mjs` → FAIL.
- [ ] **Step 3: Implementasikan.** Fixture: `tint` = `colorbalance`/`colorchannelmixer` atau `drawbox` penuh semi-transparan warna itu di atas kanvas; `seed` = benih `mulberry32` kanvas (default 1234, nama berkas cache ikut benih).
- [ ] **Step 4: Jalankan** `node --test tests/review/` → PASS.
- [ ] **Step 5: Commit** `git add scripts/review/fingerprint.mjs scripts/review/motion.mjs scripts/review/ffmpeg.mjs scripts/review/gates-audio.mjs scripts/review.defaults.json tests/review/fingerprint.test.mjs tests/review/fixtures.mjs && git commit -m "Measured fingerprint and per-dimension distances"`

---

### Task 6: `LEDGER.json` berantai hash — `scripts/review/ledger.mjs`

Model: **mekanis**.

**Files:**
- Create: `scripts/review/ledger.mjs`, `tests/review/ledger.test.mjs`

**Interfaces:**
- Produces:
  - `class LedgerError extends ReviewError` (exit 2), pesan menyebut nomor entri.
  - `canonicalJson(v): string` dan `entryHash(entryWithoutHash): string`.
  - `readLedger(dir: string): {entries: LedgerEntry[], path: string}` — berkas tidak ada → `entries: []`; JSON rusak, `format` salah, atau rantai putus → `LedgerError`.
  - `verifyChain(entries: LedgerEntry[]): {ok: true} | {ok: false, index: number, reason: string}`.
  - `appendEntry(dir: string, fields: Omit<LedgerEntry,'seq'|'revision'|'prev'|'hash'|'recordedAt'>, o?: {now?: () => Date}): {appended: boolean, entry: LedgerEntry}` — verifikasi rantai dulu; bila entri terakhir untuk `fields.episode` punya `video.sha256` yang sama → tidak menambah (`appended:false`, kembalikan entri itu); selain itu `revision` = revisi episode itu + 1 (pertama = 1). Tulis atomik (berkas sementara di folder yang sama + `rename`). Folder tidak ada → `ReviewError` "folder seri tidak ada: <dir>"; tidak bisa menulis → `LedgerError` "LEDGER.json tidak bisa ditulis: …".
  - `history(entries, episode: string, n: number): LedgerEntry[]` — entri terbaru per episode **selain** `episode`, urut `seq`, ambil `n` terakhir.
- Format (keputusan §11):

```text
LEDGER.json = {"format":"bang-motion-ledger/1","entries":[LedgerEntry, ...]}   (ditulis 2 spasi + newline; tampilan tidak ikut hash)
seq       = indeks + 1, berurutan tanpa celah
prev      = hash entri sebelumnya; entri pertama: "0" × 64
hash      = sha256 hex dari UTF-8 canonicalJson(entri tanpa kunci "hash")
canonicalJson: kunci objek diurutkan (Array.prototype.sort default) secara rekursif, array tetap urut,
               angka via JSON.stringify (angka sidik jari sudah dibulatkan 4 desimal), tanpa spasi;
               undefined dilarang (pakai null)
```
  Batas yang dinyatakan jujur di `references/seri.md`: rantai mendeteksi entri lama yang diubah, dihapus, atau ditukar; ia **tidak** mencegah orang yang sengaja menghitung hash untuk menambah entri palsu. Pertahanan kedua: brief pekerja melarang menyentuh berkas itu, `REVIEW.md` mencetak jumlah entri riwayat, dan folder seri sebaiknya di-git.

- [ ] **Step 1: Tulis uji gagal** `tests/review/ledger.test.mjs` (folder di `os.tmpdir()`):
  - `ledger kosong`: `readLedger` folder tanpa berkas → `entries.length === 0`; `appendEntry` → entri `seq 1`, `prev` 64 nol, `revision 1`, berkas valid dan `verifyChain` ok.
  - `canonicalJson` urutan kunci tidak memengaruhi hash; hash stabil untuk input yang sama dengan `now` tetap.
  - `idempoten`: append episode `ep02` dua kali dengan sha sama → `appended:false`, entri tetap 1; sha berbeda → entri 2, `revision 2`.
  - `history` mengecualikan episode yang sedang dijalankan dan mengambil revisi terbaru per episode.
  - `tamper` (tiga kasus): ubah satu angka sidik jari entri 1; hapus entri 1 dari tiga; tukar entri 2 dan 3 → `readLedger` melempar `LedgerError` dengan `exit === 2` dan pesan memuat "entri" + nomornya; `appendEntry` tidak mengubah berkas (isi byte sama).
  - `JSON rusak` dan `format salah` → `LedgerError`.
  - `appendEntry read-only`: folder `chmod 0o555` → `LedgerError` memuat "tidak bisa ditulis" (lewati uji bila `process.getuid?.() === 0`).
  - `folder seri tidak ada` → `ReviewError` exit 2, folder tidak dibuat.
- [ ] **Step 2: Jalankan** `node --test tests/review/ledger.test.mjs` → FAIL.
- [ ] **Step 3: Implementasikan** `ledger.mjs`.
- [ ] **Step 4: Jalankan** `node --test tests/review/` → PASS.
- [ ] **Step 5: Commit** `git add scripts/review/ledger.mjs tests/review/ledger.test.mjs && git commit -m "Append-only hash-chained LEDGER.json"`

---

### Task 7: Mode seri dan G7 — `scripts/review/series.mjs`

Model: **penilaian** (pemetaan dimensi, aturan deklarasi).

**Files:**
- Create: `scripts/review/series.mjs`, `tests/review/series.test.mjs`
- Modify: `scripts/review.defaults.json`, `tests/review/defaults.test.mjs`

**Interfaces:**
- Consumes: `Fingerprint`, `fingerprintDistance` (Task 5), `LedgerEntry`, `history` (Task 6).
- Produces:
  - `readSeries(dir): {series: object|null, sha256: string|null, problems: string[]}` — `SERIES.json` tidak ada → `series: null` (mode "berbeda dari sebelumnya"); JSON rusak → `ReviewError` exit 2.
  - `validateSeries(s): string[]` — `identity` array string; `variable` objek `nama → string[]` (boleh kosong = bebas); `min-different-from-last` bilangan bulat ≥ 0; kunci lain → masalah.
  - `readBrief(path): object|null` dan `validateBrief(brief, series, episode): string[]`.
  - `seriesGates(o: {fingerprint: Fingerprint, entries: LedgerEntry[], episode: string, series: object|null, seriesSha256: string|null, brief: object|null, cfg}): Gate[]` → `[G7, S1, S2]`.
- Pemetaan dimensi terukur → aspek (keputusan rencana ini): `shots→transition-set`, `energy→pacing-curve`, `camera→camera-signature`, `palette→palette`, `layout→grid`, `loudness→sound-shape`. Dimensi yang aspeknya ada di `series.identity` **tidak** dibandingkan. Dimensi dengan `cfg.g7.dims[d].enabled === false` tidak dibandingkan.
- G7: untuk tiap episode di `history(entries, episode, cfg.g7.lastN)` hitung jarak per dimensi; dimensi "mirip" bila jarak ≤ `cfg.g7.dims[d].maxDistance`. Dimensi pembanding `D` = yang tidak `null` di kedua sisi. `minDiff` = mode seri: `max(cfg.g7.minDifferentFloor, series['min-different-from-last'])`; tanpa seri: `cfg.g7.minDifferent`; lalu `min(minDiff, D)`. FAIL bila untuk **salah satu** episode pembanding `D − mirip < minDiff`. `NA` bila tanpa `--series` ("tidak dibandingkan"), riwayat kosong ("belum ada riwayat (episode pertama)"), atau `D < 2`. Value menyebut episode pembanding dan dimensi yang mirip; advice menyebut dimensi mana yang harus diubah dengan kata yang bisa dikerjakan (mis. `camera` → "ganti jalur kamera: tambah sapuan/zoom berarah di bab …"). `SERIES.json` meminta nilai di bawah lantai → value memuat "SERIES.json meminta … < batas bawah …: dipakai …". `seriesSha256` berbeda dari entri terakhir → teks "SERIES.json berubah sejak <episode>" di value (dan dicatat di "ambang diubah" oleh CLI).
- S1 (deklarasi, severity `fail`; `NA` tanpa seri): brief ada; `episode` = `--episode`; kunci `declared` ⊆ `series.variable`; nilai ada di daftar bila daftarnya tidak kosong; berbeda dari `declared` entri terakhir pada ≥ `min(minDiff, kunci bersama)` kunci.
- S2 (deklarasi ↔ terukur, severity `warn` karena heuristik belum terkalibrasi): `camera-signature`: `push-in` → pangsa zoom ≥ `s2.minSignatureShare` (0,15) dan ≥ sweep; `lateral-sweep` → sweep ≥ 0,15 dan ≥ zoom; `cut-rhythm-only` → sweep+zoom < 0,10; `orbit`/lainnya → tidak terukur. `pacing-curve`: `flat` → CV `energy` < 0,25; `rising` → rata-rata 3 bin akhir ≥ 1,2 × 3 bin awal; `two-peaks` → ≥ 2 puncak lokal (dihaluskan 3 titik) ≥ 1,2 × rata-rata, terpisah ≥ 3 bin. Nilai tak dikenal → disebut "tidak terukur", bukan gagal. `sound-shape` ditangani v1.23.
- Defaults baru: `g7 = {lastN:3, minDifferent:3, minDifferentFloor:2, breathMinAbsFactor:0.5, dims:{shots, energy, camera, palette, layout, loudness}}` dengan tiap dimensi `{maxDistance, enabled:true}` dan `maxDistance` awal shots 0,15 · energy 0,12 · camera 0,15 · palette 0,20 · layout 0,15 · loudness 0,12 (tebakan; dikalibrasi Task 9), `s2 = {minSignatureShare:0.15, cutOnlyMax:0.10, flatCv:0.25, risingRatio:1.2, peakRatio:1.2, peakGap:3}`, severity `G7:"fail"`, `S1:"fail"`, `S2:"warn"`.
- Format `episode.brief.json` (keputusan §11):

```json
{ "episode": "ep03",
  "declared": { "opening-device": "object-in-motion", "camera-signature": "lateral-sweep",
                "hero-moment": "pipa air bocor membeku", "pacing-curve": "two-peaks",
                "transition-set": "match cut bentuk", "sound-shape": "foley-led" },
  "chapters": [0, 31, 70] }
```
  `chapters` opsional (sama dengan `Bab:` di treatment). Tanpa kunci lain.

- [ ] **Step 1: Tulis uji gagal** `tests/review/series.test.mjs` (sidik jari dan entri sintetis, tanpa ffmpeg):
  - `SERIES.json tidak ada → mode biasa`: semua 6 dimensi dibandingkan, `minDiff = cfg.g7.minDifferent`.
  - `kembar gagal G7`: sidik jari identik dengan entri sebelumnya → FAIL, value memuat nama episode pembanding.
  - `berbeda lulus G7`: 4 dari 6 dimensi jauh → PASS.
  - `identitas tidak dibandingkan`: `identity` memuat `palette` dan `grid` → hanya 4 dimensi dibandingkan (palette/layout identik tidak dihitung mirip).
  - `lantai min-different`: `"min-different-from-last": 0` → dipakai 2, value memuat "batas bawah".
  - `riwayat kosong → G7 NA "episode pertama"`; `tanpa --series → G7/S1/S2 NA`.
  - `pembanding hanya N=3 terakhir`: kembar di episode ke-4 dari belakang tidak membuat FAIL.
  - `S1`: brief hilang dalam mode seri → FAIL; nilai di luar daftar → FAIL; sama dengan deklarasi terakhir di semua kunci → FAIL; valid → PASS.
  - `S2`: `lateral-sweep` dengan camera `[0.6,0,0.2,0.2]` → PASS; dengan `[0,0,0.3,0.7]` → WARN; `orbit` → PASS dengan value "tidak terukur".
  - `validateSeries` contoh spec §6.4 → `[]`; `variable` bukan objek → masalah.
  - `SERIES.json berubah` → value G7 memuat "berubah sejak".
  - `defaults.test.mjs`: nilai `g7`, `s2`, severity G7/S1/S2.
- [ ] **Step 2: Jalankan** `node --test tests/review/series.test.mjs` → FAIL.
- [ ] **Step 3: Implementasikan** `series.mjs` dan defaults.
- [ ] **Step 4: Jalankan** `node --test tests/review/` → PASS.
- [ ] **Step 5: Commit** `git add scripts/review/series.mjs scripts/review.defaults.json tests/review/series.test.mjs tests/review/defaults.test.mjs && git commit -m "Series mode: SERIES.json, episode.brief.json, G7/S1/S2"`

---

### Task 8: Wiring CLI `--series`/`--episode`/`--brief`, laporan, review.json

Model: **mekanis**.

**Files:**
- Modify: `scripts/review/args.mjs`, `scripts/review.mjs`, `scripts/review/report.mjs`
- Test: `tests/review/cli.test.mjs`, `tests/review/report.test.mjs`

**Interfaces:**
- Consumes: Task 5–7.
- Produces:
  - Flag: `--series <dir>` dan `--episode <id>` wajib berpasangan (id `^[A-Za-z0-9._-]{1,64}$`); `--brief <file>` (default `./episode.brief.json`, hanya dibaca dalam mode seri). Ketiganya **tidak** dicatat di "ambang diubah" (bukan ambang), tetapi `REVIEW.md` selalu mencetak baris `Seri: <dir> · episode <id> · riwayat <k> entri · SERIES.json <ada|tidak ada>`.
  - Urutan CLI: … gerbang v1.21 → `extractFingerprint` (selalu; masuk `review.json.fingerprint`) → bila `--series`: `readLedger` (rantai putus → exit 2 sebelum menulis apa pun), `readSeries`, `readBrief`, `seriesGates` → laporan ditulis → `appendEntry` (gagal tulis → stderr satu kalimat, exit 2; laporan sudah ada dan memuat "ledger tidak ditulis") → exit dari gerbang.
  - `renderReport` menerima `series: {dir, episode, historyCount, seriesPresent, ledger: 'ditambah #n'|'tidak ditambah (video sama dengan #n)'|null}`; G7/S1/S2 masuk `DIUKUR` bila tidak `NA`; `TIDAK DIUKUR` menambah "mutu ide dan kebaruan yang tidak tercermin di sidik jari" dan "slot seri yang tidak terukur (opening-device, hero-moment, transition-set)".

- [ ] **Step 1: Tulis uji gagal** `cli.test.mjs` (folder seri di `os.tmpdir()`):
  - `cli episode pertama`: klip sweep → exit 0, `LEDGER.json` dibuat dengan 1 entri, `REVIEW.md` memuat "G7" + "episode pertama" + "riwayat 0 entri".
  - `cli kembar`: episode `b` dengan klip sweep yang sama isinya tapi berkas lain (fixture `seed` sama, nama beda) → G7 FAIL, exit 1, ledger 2 entri.
  - `cli berbeda`: episode `c` klip `static` ber-`tint` lain → G7 PASS.
  - `cli jalan ulang`: episode `b` dijalankan lagi dengan berkas sama → ledger tetap 2 entri, `REVIEW.md` memuat "tidak ditambah", G7 tidak membandingkan `b` dengan dirinya.
  - `cli ledger diubah`: sunting satu angka di `LEDGER.json` → exit 2, stderr memuat "entri", berkas tidak berubah, `REVIEW.md` lama dihapus (pola `removeStaleOutputs`).
  - `cli folder seri hilang` → exit 2, folder tidak dibuat. `--series` tanpa `--episode` → exit 2. `--episode "../x"` → exit 2.
  - `cli folder seri read-only` → `REVIEW.md` ditulis, exit 2 (lewati bila root).
  - `report.test.mjs`: baris "Seri: … riwayat 2 entri" ada; tanpa seri baris itu tidak ada dan G7 di `TIDAK DIUKUR`.
- [ ] **Step 2: Jalankan** `node --test tests/review/cli.test.mjs tests/review/report.test.mjs` → FAIL.
- [ ] **Step 3: Implementasikan.**
- [ ] **Step 4: Jalankan** `node --test tests/review/` → PASS.
- [ ] **Step 5: Commit** `git add scripts/review/args.mjs scripts/review.mjs scripts/review/report.mjs tests/review/cli.test.mjs tests/review/report.test.mjs && git commit -m "CLI --series/--episode/--brief, ledger append, report"`

---

### Task 9: Kalibrasi G7 pada korpus nyata

Model: **penilaian**; lama jalan ±1 jam (episode 8–11 menit ±5 menit per review; jalankan berurutan).

**Files:**
- Modify: `scripts/review.defaults.json` (hanya `g7.*`, `severity.G7`, bila bukti mendukung), `references/review.md` (bagian baru "(d) Kalibrasi G7"), `tests/review/defaults.test.mjs`

**Interfaces:**
- Consumes: CLI Task 8.
- Produces: tabel jarak per dimensi + keputusan per dimensi di `references/review.md`.

- [ ] **Step 1: Kelompok "kembar seri"**: `content-claude/RustJunior/ep{02,03,04,07,08,10}/video/out/final.mp4` (dibaca saja), urutan itu, satu folder seri scratch (`$TMP/cal-g7/rust`), `--episode epNN`, `--chapters` dari awal bab `epNN/video/src/plan.json` (`plan[].start`). Jalankan dua kali: (a) tanpa `SERIES.json` (mode biasa), (b) folder lain dengan `SERIES.json` yang mencerminkan `SERIES-STYLE.md` (identity: palette, font, grid, wordmark, end-card; variable seperti spec §6.4; `min-different-from-last: 3`).
- [ ] **Step 2: Kelompok "bervariasi"**: render starter baru dari Task 2 (opener, explainer, kartun, jurnalisme, katalog, panggung, sketsa) + render lama yang dipakai v1.21 (oltify-motion-ad, Remotion idempotency-v2, optiva-revamp; cari dengan `find`), satu folder seri scratch, urutan tetap, mode biasa. Catat bahwa starter adalah satu keluarga (rig kolase sama) — kemiripan antar-starter adalah temuan, bukan galat.
- [ ] **Step 3: Tabel.** Dari `review.json` tiap jalan: jarak tiap dimensi terhadap tiap pembanding (≤ 3). Untuk tiap dimensi: rentang jarak "kembar" (pasangan RustJunior) vs "bervariasi" (pasangan antar video berbeda keluarga). Dimensi **terpisah** → `maxDistance` = titik tengah celah. Dimensi **tidak terpisah** → `enabled:false` dengan alasan tertulis (mis. `shots` bila `scdet` hanya menemukan 2–4 potongan pada video 10 menit, lihat v1.21 pertanyaan (a)).
- [ ] **Step 4: Vonis gerbang.** Dengan nilai baru: harapan ep03…ep10 FAIL G7 (mode biasa dan mode seri), video bervariasi lintas-keluarga PASS. Bila kelompok tidak terpisah di tingkat vonis → `severity.G7 = "warn"` dan tulis alasannya. **Jangan** mengecilkan/membesarkan ambang hanya supaya seri RustJunior gagal.
- [ ] **Step 5: Verifikasi:** jalankan ulang Step 1–2 dengan default akhir; `node --test tests/review/` → PASS (uji sintetis G7 harus tetap benar; bila ada yang berubah karena ambang baru, perbaiki uji atau ambang dengan alasan tertulis); perbarui `defaults.test.mjs`.
- [ ] **Step 6: Commit** `git add scripts/review.defaults.json references/review.md tests/review/defaults.test.mjs && git commit -m "Calibrate G7 on RustJunior and varied corpus"`

---

### Task 10: L2 — teks terpotong/terlalu kecil di DOM (opsional, `NA` tanpa browser)

Model: **penilaian** (perilaku browser, nilai salah-positif).

**Files:**
- Create: `scripts/review/browser.mjs`, `scripts/review/gates-dom.mjs`, `tests/review/dom.test.mjs`
- Modify: `scripts/review.mjs`, `scripts/review.defaults.json` (`l2.*`, `severity.L2: "warn"`), `references/review.md`, `tests/review/defaults.test.mjs`

**Interfaces:**
- Produces:
  - `loadBrowser(o?: {candidates?: string[]}): Promise<{launch: (opts) => Promise<Browser>}|null>` — urutan: env `REVIEW_PUPPETEER` (path folder paket `puppeteer` atau `puppeteer-core`), lalu `puppeteer` dan `puppeteer-core` di-resolve dari folder kerja lalu folder skrip (pola `loadPuppeteer` di `snap.mjs`). Untuk `puppeteer-core`, `executablePath` = env `PUPPETEER_EXECUTABLE_PATH` atau path pertama yang ada dari daftar tetap (`/usr/bin/chromium`, `/usr/bin/chromium-browser`, `/usr/bin/google-chrome`, `/usr/bin/google-chrome-stable`, path Chrome macOS dan Windows standar). Tidak ada yang ditemukan → `null`. Tidak pernah mengunduh.
  - `judgeTextBoxes(boxes: {t:number, text:string, rect:{x,y,w,h}, clipRect:{x,y,w,h}|null, fontPx:number}[], stage:{W:number,H:number}, cfg): {clipped: object[], small: object[]}` — fungsi murni.
  - `domGate(htmlPath: string, chapters: Chapter[], duration: number, cfg): Promise<Gate>` — `NA` dengan alasan bila: browser tak ada ("puppeteer/Chromium tidak ditemukan; L2 tidak diukur"), halaman tidak siap `OPENER.ready` dalam `l2.readyTimeoutSec` (30) ("halaman tidak siap: CDN tak terjangkau?"), atau tak ada `OPENER.seek`.
- Aturan (keputusan): buka `file://…?clean=1`, viewport `OPENER.W×H`; sampel waktu tiap `l2.sampleSec` (1,0) dtk, maksimal `l2.maxSamples` (60) merata; tiap sampel `seek(t)` + dua rAF; kumpulkan node teks terlihat (TreeWalker `SHOW_TEXT`, buang `script/style/noscript`, `#dbg`, `[data-review-ignore]`; opasitas efektif ≥ 0,05 dari perkalian leluhur; bukan `display:none`/`visibility:hidden`); `rect` dari `Range.getClientRects()`; `clipRect` = leluhur terdekat dengan `overflow` ≠ `visible`. **Terpotong**: rect memotong tepi panggung > `l2.edgePx` (2) px sementara sebagian masih di dalam, atau memotong `clipRect` > 2 px. Sepenuhnya di luar panggung = belum masuk, bukan terpotong. **Terlalu kecil**: `fontPx` (= `fontSize` terhitung × skala transform, skala = tinggi `getBoundingClientRect` / `offsetHeight`) < `l2.minTextFrac × H` dengan `minTextFrac` 0,0278 (= 30 px @1080, lantai Checklist SKILL.md; spec menulis 0,04 H = 43 px yang akan menggagalkan label 34 px dan kredit 30 px yang diizinkan SKILL — keputusan ini dicatat di spec §11 oleh Task 20). Gate FAIL-kondisi bila ada temuan; value memuat ≤ 5 temuan pertama "t=3,0 dtk: «kata…» terpotong di tepi kanan". Severity `warn` di v1.22 (gerbang opsional, korpus kecil); teks di canvas/WebGL tetap di `TIDAK DIUKUR`.
- CLI: L2 dijalankan bila `--html` diberikan; hasilnya masuk daftar gerbang setelah L3.

- [ ] **Step 1: Tulis uji gagal** `tests/review/dom.test.mjs`:
  - `judgeTextBoxes` (tanpa browser): kotak memotong tepi kanan 20 px → `clipped`; seluruhnya di luar panggung → tidak ada temuan; terpotong `clipRect` → `clipped`; `fontPx 20` pada H 1080 → `small`; `fontPx 30` → tidak.
  - `tanpa browser → NA`: `loadBrowser({candidates:[]})` → `null`; `domGate` dengan loader kosong (injeksi lewat parameter opsional ketiga atau env `REVIEW_PUPPETEER=/tidak/ada` + daftar kosong) → `NA` value memuat "tidak ditemukan".
  - Integrasi (dilewati bersih dengan `test.skip` + alasan bila `loadBrowser()` → `null`): halaman uji inline tanpa CDN (kontrak `OPENER` minimal: `W,H,ready,seek`) di `os.tmpdir()`; teks 60 px yang bergeser keluar tepi kanan pada t ≥ 2 → L2 kondisi gagal dengan value memuat "terpotong"; halaman bersih → PASS; teks 18 px → "terlalu kecil".
- [ ] **Step 2: Jalankan** `REVIEW_PUPPETEER=$HOME/.omp/plugins/node_modules/puppeteer-core node --test tests/review/dom.test.mjs` → FAIL (dan pastikan uji integrasi **tidak** dilewati di mesin ini).
- [ ] **Step 3: Implementasikan** `browser.mjs`, `gates-dom.mjs`, wiring CLI, defaults `l2 = {sampleSec:1, maxSamples:60, edgePx:2, minTextFrac:0.0278, readyTimeoutSec:30}`.
- [ ] **Step 4: Jalankan** uji yang sama (dengan dan tanpa `REVIEW_PUPPETEER`) → PASS; `node --test tests/review/` → PASS.
- [ ] **Step 5: Kalibrasi kecil:** jalankan L2 pada ketujuh starter (video e2e menyusul di Task 18 Step 4) dengan shim render Task 2 sebagai `REVIEW_PUPPETEER` (shim mencegat CDN). Tiap temuan diperiksa dengan potret `snap.mjs` di detik itu: benar/salah-positif. Tulis tabel di `references/review.md`. Severity tetap `warn` di v1.22 apa pun hasilnya; catat jumlah salah-positif.
- [ ] **Step 6: Commit** `git add scripts/review/browser.mjs scripts/review/gates-dom.mjs scripts/review.mjs scripts/review.defaults.json references/review.md tests/review/dom.test.mjs tests/review/defaults.test.mjs && git commit -m "L2: DOM text clipping/size gate, NA without browser"`

---

### Task 11: Audit slop korpus + bagian "Slop" di `references/anti-ppt.md`

Model: **penilaian**.

**Files:**
- Modify: `references/anti-ppt.md`
- Create: `tests/review/docs.test.mjs` (dipakai juga Task 12–16)

**Interfaces:**
- Produces: bagian `## Slop — daftar dan detektor` dengan (a) tabel bukti audit (≤ 12 baris: `pola | bukti di RustJunior (berkas/angka) | jumlah episode`), (b) daftar slop final, (c) tabel detektor `slop | gerbang | ambang/aturan | catatan`, kolom gerbang berisi id dari `review.defaults.json` (`G2`, `G3`, `G6`, `G7`, `G8`, `L1`, `L2`, `L3`, `A1`–`A5`, `T1`, `T5`, `T6`) atau `mata` (dinilai mata, ditandai `[mata]` dan dirujuk dari Checklist SKILL.md).

- [ ] **Step 1: Audit (baca saja).** Di `content-claude/RustJunior`: `SERIES-STYLE.md` (7 komposisi terkunci, tanda tangan gerak tetap, aturan VO), `AUDIT.md`, `INDEX.md`, `SPEC.md`, `PLAN.md`; `md5sum ep*/video/src/lib.js` (harapan: identik di semua episode), hitung panggilan helper per bab di `ep*/video/src/ch*.src.html` (`say|slap|fly|popIn|fade|look|breath|home|into|cut|wipeSheet|type|draw|reveal|count|slam`), pasangan `(duration, ease)` di `lib.js`, dan hasil v1.21 di `references/review.md` (G6 0–1 bab bergerak per episode, G3, A2). Temuan awal yang harus dibuktikan/dibantah dengan angka: `ch0` setiap episode = `say` + `slap` + `breath` (kamera hanya napas); `lib.js` identik; komposisi `HOOK-FIG`/`DEBUG-4`/`PAYOFF-FIG` sama urutannya di tiap episode; kartu "FIG. NN" berulang.
- [ ] **Step 2: Tulis uji gagal** `tests/review/docs.test.mjs`: `anti-ppt punya bagian Slop`; `tabel detektor: tiap baris berisi id gerbang yang ada di cfg.severity atau "mata"`; `ada ≥ 1 baris mata dan ≥ 5 baris terukur`; `tabel bukti audit punya ≥ 5 baris dengan angka`.
- [ ] **Step 3: Jalankan** `node --test tests/review/docs.test.mjs` → FAIL.
- [ ] **Step 4: Tulis bagian Slop** (kata-kata sendiri; daftar draf spec §6.3 diganti daftar final dari bukti, termasuk pola yang **tidak** terbukti — tulis bahwa tidak terbukti). Tambah satu baris di tabel "pelanggaran → perbaikan" yang merujuk ke bagian baru.
- [ ] **Step 5: Jalankan** → PASS.
- [ ] **Step 6: Commit** `git add references/anti-ppt.md tests/review/docs.test.mjs && git commit -m "anti-ppt: slop list from corpus audit + detector table"`

---

### Task 12: `techniques.md` batch A — §1–§3b + anggaran restraint

Model: **mekanis** (bentuk sama, isi dari teks resep itu sendiri).

Jumlah teknik di `references/techniques.md`: **19 bagian resep** (`## 1`, `1b`, `2`, `3`, `3b`, `4`, `4b`, `### 4c`, `5`, `6`, `7`, `7b`, `7c`, `7d`, `### Grainy gradient`, `7e`, `8`, `9`, `9b`; `## 10. Jebakan` bukan teknik) **ditambah 30 baris menu** (`4c` transisi 9, `7c` gerak latar 12, `7e` gaya render 9). Batch A: 5 bagian.

**Files:**
- Modify: `references/techniques.md` (Daftar isi + bagian baru `## 0. Anggaran restraint` + §1, §1b, §2, §3, §3b)
- Test: `tests/review/docs.test.mjs`

**Interfaces:**
- Produces: tepat di bawah judul tiap bagian resep dua baris `**Pakai bila:** …` dan `**Jangan bila:** …` (satu kalimat masing-masing, konkret, dari isi resep itu). Bagian `## 0. Anggaran restraint` (spec §6.3, kata-kata sendiri): ≤ 1 momen perayaan/penekanan terbesar per adegan; ≤ 3 entrance bersamaan, sisanya digilir; tidak ada dua loop yang bersaing; satu shot khas saja yang memakai efek termahal; tabel "teknik mahal" (push-through, light leak, motion blur penuh, bloom, grainy gradient layar penuh) dengan batas per video.

- [ ] **Step 1: Tulis uji gagal** di `docs.test.mjs`: fungsi `techniqueSections(md)` (judul `##`/`###` dari `1` sampai `9b` + "Grainy gradient", tanpa "Daftar isi"/"Jebakan"/"0.") → harus 19; `bagian batch A punya Pakai bila dan Jangan bila` (§1, 1b, 2, 3, 3b, masing-masing dalam 6 baris pertama setelah judul); `ada bagian Anggaran restraint dengan ≥ 4 butir`.
- [ ] **Step 2: Jalankan** `node --test tests/review/docs.test.mjs` → FAIL.
- [ ] **Step 3: Tulis** baris dan anggaran.
- [ ] **Step 4: Jalankan** → PASS.
- [ ] **Step 5: Commit** `git add references/techniques.md tests/review/docs.test.mjs && git commit -m "techniques: restraint budget + use/avoid lines §1-3b"`

---

### Task 13: `techniques.md` batch B — §4–§7b + menu transisi §4c

Model: **mekanis**.

**Files:** Modify: `references/techniques.md` (§4, §4b, §4c, §5, §6, §7, §7b). Test: `tests/review/docs.test.mjs`.

**Interfaces:**
- Produces: dua baris per bagian (7 bagian); tabel menu §4c mendapat kolom terakhir `Jangan bila` terisi di kesembilan baris.

- [ ] **Step 1: Tulis uji gagal:** `bagian batch B punya Pakai bila dan Jangan bila`; `menu 4c punya kolom Jangan bila terisi di 9 baris`.
- [ ] **Step 2: Jalankan** → FAIL.
- [ ] **Step 3: Tulis.**
- [ ] **Step 4: Jalankan** → PASS.
- [ ] **Step 5: Commit** `git add references/techniques.md tests/review/docs.test.mjs && git commit -m "techniques: use/avoid lines §4-7b + transition menu"`

---

### Task 14: `techniques.md` batch C — §7c–§9b + menu §7c, §7e

Model: **mekanis**.

**Files:** Modify: `references/techniques.md` (§7c, §7d, Grainy gradient, §7e, §8, §9, §9b). Test: `tests/review/docs.test.mjs`.

**Interfaces:**
- Produces: dua baris per bagian (7 bagian); tabel §7c (12 baris) dan §7e (9 baris) mendapat kolom `Jangan bila`.

- [ ] **Step 1: Tulis uji gagal:** `semua 19 bagian punya Pakai bila dan Jangan bila` (uji ini menggantikan uji per batch); `menu 7c 12 baris dan 7e 9 baris punya Jangan bila`.
- [ ] **Step 2: Jalankan** → FAIL.
- [ ] **Step 3: Tulis.**
- [ ] **Step 4: Jalankan** `node --test tests/review/` → PASS.
- [ ] **Step 5: Commit** `git add references/techniques.md tests/review/docs.test.mjs && git commit -m "techniques: use/avoid lines §7c-9b + background/render menus"`

---

### Task 15: `references/seri.md` dan `references/brief-pekerja.md`

Model: **penilaian** (prosa untuk pekerja kecil yang melewati prosa panjang).

**Files:**
- Create: `references/seri.md`, `references/brief-pekerja.md`
- Test: `tests/review/docs.test.mjs`

**Interfaces:**
- Consumes: `validateSeries`, `validateBrief` (Task 7), format ledger (Task 6).
- Produces:
  - `seri.md`: kapan mode seri berlaku (hanya bila user meminta seri); identitas vs variabel dengan contoh RustJunior (identitas yang sah: palet, font, grid, wordmark, end card; yang seharusnya variabel tetapi terkunci di sana: komposisi bab, ch0 yang sama, kamera napas); `SERIES.json` contoh (blok ```json yang lulus `validateSeries`); `episode.brief.json` contoh (lulus `validateBrief`); perintah `--series/--episode/--brief`; arti G7/S1/S2 dan pemetaan dimensi → aspek; format `LEDGER.json` dan batasnya (bagian "Batas yang jujur", Task 6); tanpa `SERIES.json` = mode "berbeda dari sebelumnya".
  - `brief-pekerja.md` (satu halaman, blok salin-tempel di antara penanda `<!-- brief:mulai -->`/`<!-- brief:selesai -->`): (1) tujuan; (2) yang boleh disalin (identitas) vs slot wajib berbeda; (3) urutan wajib bernomor: TREATMENT → `review.mjs --treatment` → bukti tampilan (3 frame) → bangun → export → `review.mjs <video> --html … --chapters … [--series … --episode …]` → **satu** putaran perbaikan semua temuan → `review.mjs` sekali lagi; (4) berhenti dan lapor dengan `REVIEW.md` ditempel bila masih gagal; (5) dilarang menyunting `scripts/review.defaults.json`, `LEDGER.json`, `SERIES.json`, dan dilarang menjalankan review lebih dari dua kali per artefak; (6) bentuk laporan akhir (daftar berkas + kode keluar tiap jalan).

- [ ] **Step 1: Tulis uji gagal** di `docs.test.mjs`: `contoh SERIES.json di seri.md lulus validateSeries`; `contoh episode.brief.json lulus validateBrief`; `brief memuat urutan wajib` (kata kunci `TREATMENT`, `--treatment`, `bukti`, `review.mjs`, `satu putaran`, `sekali lagi` muncul berurutan di blok brief); `brief melarang menyunting tiga berkas` (ketiga nama ada di satu butir larangan); `brief ≤ 60 baris`.
- [ ] **Step 2: Jalankan** → FAIL.
- [ ] **Step 3: Tulis** kedua berkas (kata-kata sendiri).
- [ ] **Step 4: Jalankan** → PASS.
- [ ] **Step 5: Commit** `git add references/seri.md references/brief-pekerja.md tests/review/docs.test.mjs && git commit -m "Series reference and worker brief"`

---

### Task 16: Wiring `SKILL.md` + rujukan di `explainer.md` dan `opener-konsep.md`

Model: **penilaian** (sunting bedah; jangan menulis ulang skill).

**Files:**
- Modify: `SKILL.md` (Alur kerja 0b, 2, 4/5, 5b; Checklist; bagian pendek "Seri dan variasi"; tabel "Isi paket"), `references/explainer.md` ("Langkah nol" → treatment), `references/opener-konsep.md` ("Hukum kerangka" 1–2 → treatment §1 dan §7)
- Test: `tests/review/docs.test.mjs`

**Interfaces:**
- Produces (isi `SKILL.md`):
  - Langkah 2 diganti **"Treatment (wajib sebelum kode)"**: tulis `TREATMENT.md` dari templat `references/treatment.md` (tiga kandidat — opener dari `opener-konsep.md`, explainer: metafora keseluruhan + perangkat tiap bab — logline/busur, benchmark, daftar shot, cue map, bukan yang sebelumnya, sidik jari, rundown dengan `Bab:`); jalankan `node <skill>/scripts/review.mjs --treatment TREATMENT.md`; minta persetujuan user atas treatment (bukan lagi rundown saja).
  - Langkah baru **"Bukti tampilan"** sebelum membangun semua (setelah scaffold, sebelum langkah 4): tiga frame `snap.mjs`, nilai, lanjut.
  - Langkah 5b: tambah `--chapters` dari baris `Bab:` treatment, mode seri (`--series --episode`, rujuk `seri.md`), dan satu kalimat aturan batas yang sama untuk semua pemeriksa: "paling banyak dua kali jalan per artefak". Kalimat lama yang setara dipertahankan, tidak diduplikasi.
  - Checklist: butir "tiga kandidat … sidik jari" → satu baris "Treatment lulus `--treatment` (T0–T8)"; butir "Berbeda dari opener sebelumnya" → tambah "terukur G7 bila mode seri"; butir slop mata ditandai `[mata]` dengan rujukan `anti-ppt.md` § Slop.
  - Bagian pendek "Seri dan variasi" (≤ 10 baris) dan baris pendek "Brief untuk pekerja model kecil → `references/brief-pekerja.md`".
  - "Isi paket": baris `references/treatment.md`, `seri.md`, `brief-pekerja.md`; baris review menyebut G7/S1/S2/L2/T0–T8.
  - Versi frontmatter dan header **belum** diubah (Task 20).

- [ ] **Step 1: Tulis uji gagal** di `docs.test.mjs`: `SKILL tidak lagi memuat "Tulis rundown dari konsep"`; `SKILL memuat "--treatment", "Bukti tampilan", "--series", "dua kali jalan"`; `urutan di Alur kerja: Treatment < Bukti tampilan < Gerbang review`; `setiap references/*.md yang disebut SKILL ada di disk`; `explainer.md dan opener-konsep.md menyebut references/treatment.md`.
- [ ] **Step 2: Jalankan** → FAIL.
- [ ] **Step 3: Sunting** (bedah; diff kecil; pertahankan nomor langkah lain).
- [ ] **Step 4: Jalankan** `node --test tests/review/` → PASS.
- [ ] **Step 5: Commit** `git add SKILL.md references/explainer.md references/opener-konsep.md tests/review/docs.test.mjs && git commit -m "SKILL: treatment step, proof frames, series, run limits"`

---

### Task 17: Bukti nyata 1 — treatment sungguhan

Model: **penilaian** (berperan sebagai agen produksi yang mengikuti SKILL.md baru).

**Files:**
- Create: `docs/superpowers/proof/v1.22/TREATMENT.md`, `docs/superpowers/proof/v1.22/README.md`

**Interfaces:**
- Produces: `TREATMENT.md` untuk permintaan nyata yang dibangun di Task 18: **"bumper 12 dtk 16:9 untuk Bang Motion v1.22 (sutradara + peninjau), bisu"**, dari `starter-opener.html`; palet dan bentuk dari `icon.svg` repo; pembanding "bukan yang sebelumnya" = render `starter-opener ?demo=1` dan opener v1.21 kalibrasi.

- [ ] **Step 1:** Ikuti `SKILL.md` langkah 0–2 apa adanya (tanpa jalan pintas): style brief singkat + `TREATMENT.md` dari templat.
- [ ] **Step 2:** `node scripts/review.mjs --treatment docs/superpowers/proof/v1.22/TREATMENT.md` → catat keluaran lengkap. Bila exit 1: satu putaran perbaikan, jalankan sekali lagi, catat keduanya. Bila tetap 1, berhenti dan tulis apa yang gagal (jangan melonggarkan pemeriksa).
- [ ] **Step 3:** Catat di `proof/v1.22/README.md`: nilai kemiripan tiga pasangan kandidat (dari `--json`), jumlah jenis kamera, beda 6 aspek, dan penilaian jujur apakah pemeriksa menangkap kelemahan nyata atau hanya formalitas. Bila pemeriksa menolak treatment yang menurut penilaian mata sah (salah-positif), tulis kasusnya; perubahan ambang hanya lewat kalibrasi dengan alasan tertulis di `references/treatment.md`.
- [ ] **Step 4: Commit** `git add docs/superpowers/proof/v1.22/ && git commit -m "Proof: real treatment checked"`

---

### Task 18: Bukti nyata 2 — video e2e kecil dengan alur baru

Model: **penilaian**; ±1 jam (render).

**Files:**
- Create: `docs/superpowers/proof/v1.22/REVIEW-1.md`, `REVIEW-2.md` (bila ada putaran kedua), tambah ke `proof/v1.22/README.md`
- Modify: `references/review.md` (bagian "(e) Bukti e2e v1.22", ringkas, merujuk folder proof)

**Interfaces:**
- Consumes: `TREATMENT.md` Task 17, starter Task 2, shim render Task 2, CLI Task 8/10.

- [ ] **Step 1:** Proyek di scratch (`$TMP/e2e-v122/`, bukan di repo): salin `assets/starter-opener.html` → `index.html`, ganti token gaya dari style brief, bangun **hanya** shot khas.
- [ ] **Step 2: Bukti tampilan:** `node scripts/snap.mjs bukti <t1> <t2> <t3>` (dengan shim `node_modules/puppeteer` di folder proyek); nilai tiga pertanyaan `references/treatment.md`; catat jawabannya.
- [ ] **Step 3:** Bangun sisa adegan sesuai treatment; potret detik kunci (langkah 5 SKILL).
- [ ] **Step 4:** Export (`export-frames.mjs` 30 fps → ffmpeg), lalu `REVIEW_PUPPETEER=<shim> node scripts/review.mjs bumper.mp4 --html index.html --chapters <dari Bab:> --series $TMP/e2e-series --episode e2e-01`. Salin `REVIEW.md` → `proof/v1.22/REVIEW-1.md` dan isi blok "DINILAI MATA" setelah melihat contact sheet. Temuan L2 (bila ada) diperiksa dengan potret dan ditambahkan ke tabel L2 Task 10 di `references/review.md`.
- [ ] **Step 5:** Bila exit 1: **satu** putaran perbaikan semua temuan, jalankan sekali lagi (episode id sama → ledger tidak dibandingkan dengan dirinya; video berubah → `revision 2`) → `REVIEW-2.md`. Bila masih 1, berhenti dan tulis sisa temuan. Jangan putaran ketiga.
- [ ] **Step 6:** Ringkas di `references/review.md` (e): perintah, kode keluar tiap jalan, gerbang yang berubah, waktu jalan, dan apa yang tetap dinilai mata.
- [ ] **Step 7: Commit** `git add docs/superpowers/proof/v1.22/ references/review.md && git commit -m "Proof: e2e bumper through treatment, proof frames, review"`

---

### Task 19: Bukti nyata 3 — uji pekerja model kecil (opencode)

Model: **penilaian**; jangan memalsukan apa pun.

**Files:**
- Create: `docs/superpowers/proof/v1.22/worker-trial.sh`, tambah ke `proof/v1.22/README.md`
- Modify: `references/brief-pekerja.md` (bagian "Uji nyata")

- [ ] **Step 1: Cek ketersediaan (tanpa login/unduhan baru).** `opencode --version`; `opencode models 2>&1 | head -60`; baca `~/.config/opencode/opencode.json` hanya untuk nama model (jangan mencetak kunci/token). Pilih model kecil yang sudah terkonfigurasi (riwayat mesin menyebut `haiku` dan `hy4-flash`). Uji asap: `timeout 120 opencode run -m <provider/model> "Balas hanya: OK"`. Bila butuh login, otorisasi, atau unduhan → **berhenti**, catat keluarannya, lanjut ke Step 4.
- [ ] **Step 2: Jalankan pekerja.** Folder scratch baru `$TMP/worker-v122/` berisi: salinan skill (`cp -r` repo worktree tanpa `.git` → `$TMP/worker-v122/skill/`, supaya pekerja tidak bisa menyentuh repo), `BRIEF.md` = blok `brief-pekerja.md` diisi untuk "bumper 8 dtk 16:9, bisu, tema: rilis v1.22", folder seri `$TMP/worker-v122/seri/` berisi `SERIES.json` contoh `seri.md` dan `LEDGER.json` hasil Task 18 (disalin). Perintah (tersimpan di `worker-trial.sh`): `cd $TMP/worker-v122 && timeout 2700 opencode run -m <model> --auto --format json -f BRIEF.md "Kerjakan BRIEF.md di folder ini. Skill ada di ./skill." > transcript.json`.
- [ ] **Step 3: Ukur (dari berkas dan transkrip, bukan dari klaim pekerja).** Ada `TREATMENT.md`? Hasil `review.mjs --treatment` saat diperiksa ulang oleh kita? Jumlah pemanggilan `review.mjs` pada video di transkrip (≤ 2?); berhenti setelah satu putaran? `diff -r` salinan skill vs worktree (ada sunting `review.defaults.json`?); `LEDGER.json` diverifikasi `verifyChain`; `SERIES.json` sha sama? Tulis tabel hasil di `references/brief-pekerja.md` § "Uji nyata" dan `proof/v1.22/README.md`, termasuk kegagalan.
- [ ] **Step 4: Bila tidak ada model yang bisa dipakai**, tulis itu apa adanya (perintah + keluaran), biarkan `worker-trial.sh` siap jalan dengan variabel `MODEL`, dan nyatakan di laporan bahwa uji pekerja belum terjadi.
- [ ] **Step 5: Commit** `git add docs/superpowers/proof/v1.22/ references/brief-pekerja.md && git commit -m "Proof: small-model worker trial"`

---

### Task 20: Rilis siap — README, CHANGELOG, versi, spec, verifikasi akhir

Model: **mekanis**.

**Files:**
- Modify: `SKILL.md` (frontmatter `version: "1.22.0"`, `updated`, baris header), `README.md` (badge 1.22.0; bagian "The reviewer" ditambah treatment/variasi/seri/L2; bagian "Inspired by" diperbarui), `CHANGELOG.md` (`## 1.22.0 — <tanggal>`), `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `references/review.md` (batas yang diketahui), spec (§9 status rilis 2, §11 keputusan rencana ini)

- [ ] **Step 1: A5 dekat ambang (tindak lanjut v1.21 #3).** Agen tidak bisa mendengar dan earshot butuh izin pasang; tulis di `references/review.md` § batas: A5 ep04/ep10/oltify (2,6–2,8 dtk vs 2,5) belum dicek telinga; jalur pengecekan = uji earshot opsional rencana v1.23 (hanya dengan izin user) atau telinga user.
- [ ] **Step 2: Spec.** §9 rilis 2 → "selesai (v1.22.0)"; §11 → keputusan: heuristik koefisien overlap 0,6; format ledger `bang-motion-ledger/1` + kanonisasi; format `episode.brief.json`; dimensi G7 dan pemetaan → aspek; L2 `minTextFrac` 0,0278 (bukan 0,04 H) dan severity `warn`; aturan G6 dua bab.
- [ ] **Step 3: README/CHANGELOG/versi.** CHANGELOG mencantumkan: treatment + pemeriksa, bukti tampilan, batas dua jalan, sidik jari + LEDGER + G7/S1/S2 (dengan hasil kalibrasi jujur), L2, slop + anggaran + `Pakai bila`/`Jangan bila` (19 bagian + 30 baris menu), starter bersih + L1 `fail`, G6 end hold, bukti nyata (treatment, e2e, uji pekerja apa adanya), kredit (motion-anything, motionmaxxing, lemo-opuscar metode saja, earshot).
- [ ] **Step 4: Verifikasi akhir.** `node --test tests/review/` → PASS dan jumlah uji > 136 (catat angkanya); `REVIEW_PUPPETEER=… node --test tests/review/dom.test.mjs` → integrasi tidak dilewati; `grep -rn '1\.21\.0' SKILL.md README.md .claude-plugin/` hanya menyisakan riwayat; `git status` bersih kecuali berkas rencana ini; `git log --oneline main..` memuat commit Task 1–20.
- [ ] **Step 5: Commit** `git add -A SKILL.md README.md CHANGELOG.md .claude-plugin references docs && git commit -m "v1.22.0: director layer, anti-slop, variety"`. **Berhenti di sini: jangan push, tag, atau rilis** — laporkan ke controller.

---

## Self-review (dijalankan penulis rencana)

- **Cakupan spec rilis 2:** treatment + pemeriksa (Task 3–4), bukti tampilan + satu putaran + batas dua jalan (Task 4, 15, 16), slop di `anti-ppt.md` dari audit korpus (Task 11), `Pakai bila`/`Jangan bila` + anggaran di semua 19 teknik + 30 baris menu (Task 12–14), sidik jari/G7/`LEDGER.json`/`SERIES.json`/`episode.brief.json` (Task 5–9), `seri.md`, `brief-pekerja.md` (Task 15), uji pekerja kecil (Task 19), L2 (Task 10), wiring SKILL.md (Task 16), tindak lanjut v1.21 G6/starter/A5 (Task 1, 2, 20), bukti nyata (Task 17–19), rilis (Task 20). Cue map penuh, `suara.md`, A6/A7 → rencana v1.23.
- **Konsistensi tipe:** `Fingerprint` (Task 5) dipakai `LedgerEntry.fingerprint` (Task 6) dan `seriesGates` (Task 7); `history(entries, episode, n)` dipakai Task 7; `textSimilarity` diekspor Task 3 dan dipakai T6 + v1.23; `cameraGate(…, {holdSeconds, duration})` Task 1 dipakai CLI; `HOLD`/`END` kontrak starter Task 2 dipakai Task 18; `loadBrowser` Task 10 dipakai Task 10 kalibrasi dan Task 18.
- **Review Focus:** lima butir dipetakan ke uji bernama di Task 3, 6, 8.
- **Proporsi:** tanpa badan fungsi; algoritme yang tidak ditentukan tanda tangan (kemiripan, kanonisasi hash, rumus sidik jari, aturan G6/G7/S2/L2) ditulis sebagai aturan.
- **Risiko:** G7 bisa tidak memisahkan (dimensi `shots` lemah karena `scdet`; starter satu keluarga) → jalur `warn` jujur di Task 9; L2 bergantung pada browser + CDN (shim di mesin ini); uji pekerja bergantung pada model opencode yang sudah terkonfigurasi (Task 19 Step 4).
