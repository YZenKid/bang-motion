# Peninjau Mekanis (v1.21.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `node scripts/review.mjs <video.mp4>` mengukur gambar dan suara sebuah MP4, menulis `REVIEW.md` + `review.json` + `contact-sheet.jpg`, dan keluar dengan kode 0/1/2.

**Architecture:** Satu CLI tipis (`scripts/review.mjs`) memanggil modul gerbang kecil di `scripts/review/`. Semua pengukuran memakai ffmpeg/ffprobe lewat `execFile` (tanpa shell) dan perhitungan gerak sendiri di Node atas frame abu-abu kecil. Setiap gerbang mengembalikan objek `Gate` seragam; laporan dan kode keluar diturunkan dari daftar `Gate`. Ambang ada di `scripts/review.defaults.json`.

**Tech Stack:** Node ≥ 18 (ESM `.mjs`, `node:test`, tanpa dependensi npm), ffmpeg/ffprobe.

**Spec:** `docs/superpowers/specs/2026-12-04-review-gates-and-variety-design.md` (§6.1, §7, §8, §9 rilis 1). Lingkup rencana ini: G0, G2, G3, G6, G8, A1–A5, L1, L3, contact sheet, `REVIEW.md`, uji sintetis, kalibrasi, wiring SKILL.md. **Di luar lingkup:** G7/`LEDGER.json`/mode seri/treatment (v1.22.0), `suara.md` (v1.23.0), L2 (DOM; digeser ke v1.22.0 — keputusan rencana ini, spec §11 menyerahkannya ke pembangun).

## Global Constraints

- Hanya Node + ffmpeg/ffprobe. Tanpa Python, tanpa paket npm baru. `puppeteer` tidak dipakai di rilis ini.
- Keluaran CLI berbahasa Indonesia, satu baris per gerbang. Kode keluar: `0` semua lulus (PASS/WARN/NA), `1` ada FAIL, `2` tidak bisa mengukur (berkas hilang/rusak, ffmpeg tak ada). `2` bukan lulus.
- Status gerbang: `PASS` | `WARN` | `FAIL` | `NA` ("tidak diukur"). Hanya `FAIL` mengubah kode keluar menjadi 1.
- Pesan gagal memuat apa yang harus dilakukan, bukan hanya angka (contoh spec: "end hold 3,1 dtk > 1,4: potong ekor atau tambah gerak di 1,7 dtk terakhir").
- Ambang awal (spec §6.1): G2 freeze > 0,8 dtk; G3 end hold di luar 0,6–1,4 dtk atau bab terakhir > 25 % durasi; G6 gagal bila bab tanpa gerak ≥ setengah jumlah bab; A1 di luar −16…−12 LUFS; A2 > 0 dBTP gagal, > −1 dBTP peringatan; A3 suara pertama > 0,5 dtk; A4 senyap > 1,5 dtk; A5 ekor fade > 2,5 dtk atau 3 dtk terakhir jatuh > 6 LU; L3 peringatan bila > 60 % tween memakai pasangan (durasi, ease) yang sama. Semua nilai hidup di `review.defaults.json`, bukan di kode gerbang.
- `REVIEW.md` selalu memuat tiga blok: `DIUKUR`, `DINILAI MATA`, `TIDAK DIUKUR` (spec §6.1).
- Anti-curang (spec §7): CLI hanya mengizinkan mengubah `--end-hold-max`, `--allow-silence`, `--audio`, `--camera off`; tiap perubahan dicatat di `REVIEW.md` sebagai "ambang diubah: …". `--allow-silence` > 20 % durasi → peringatan. (`--camera off` ditambahkan rencana ini untuk desain tanpa kamera yang sah; Task 8 menambahkannya ke spec §7.)
- **Jangan commit atau push tanpa perintah user.** Rencana ini sengaja tidak punya langkah commit per task; Task 8 hanya menyiapkan perubahan.
- Teks bantu (`REVIEW.md`, pesan, dokumen) berbahasa Indonesia; identifier kode berbahasa Inggris.

## Review Focus

Masukan yang tidak diuji eksplisit oleh spec tetapi akan menggigit pengguna:

1. Video **tanpa jalur audio** (explainer default "tanpa suara"): A1–A5 harus `NA` dengan pesan "video bisu", exit 0; dengan `--audio required` harus FAIL. (Diuji di Task 3.)
2. Klip **sangat pendek** (< 3 dtk): bab, end hold, dan jendela 3 dtk terakhir tidak boleh crash atau membagi nol. (Task 2, 3, 6.)
3. Video **vertikal 9:16**: frame kecil harus mengikuti rasio asli dan G0 tidak gagal hanya karena bukan 16:9. (Task 2, 4.)
4. Berkas **hilang, rusak, atau bukan video**, serta **path dengan spasi/Unicode**: exit 2 dengan satu kalimat, bukan stack trace. (Task 1, 6.)
5. Video **seluruhnya diam** (rata-rata energi 0): G8 tidak boleh menghasilkan NaN; hasilnya FAIL "datar". (Task 4.)

---

## File Structure

| Berkas | Tanggung jawab |
|---|---|
| `scripts/review.mjs` | CLI: parse argumen, orkestrasi, tulis keluaran, kode keluar |
| `scripts/review.defaults.json` | Semua ambang + `severity` per gerbang (`"fail"`/`"warn"`) |
| `scripts/review/ffmpeg.mjs` | `run`, `ffprobeInfo`, `grayFrames`, `loadDefaults`, `ReviewError` |
| `scripts/review/chapters.mjs` | `sceneCuts`, `chapterBounds` |
| `scripts/review/gates-video.mjs` | G0, G2, G3 |
| `scripts/review/motion.mjs` | estimasi gerak global, G6, G8 |
| `scripts/review/gates-audio.mjs` | A1–A5 |
| `scripts/review/gates-html.mjs` | L1, L3 |
| `scripts/review/report.mjs` | `renderReport`, `exitCodeFor`, `writeContactSheet` |
| `tests/review/fixtures.mjs` | pembuat klip sintetis via ffmpeg (cache di folder temp) |
| `tests/review/*.test.mjs` | satu berkas uji per modul + `cli.test.mjs` |
| `references/review.md` | cara memakai, arti tiap gerbang, hasil kalibrasi |

Uji dijalankan dengan `node --test tests/review/`.

## Tipe bersama (dipakai semua task)

```js
/** @typedef {{id:string,title:string,status:'PASS'|'WARN'|'FAIL'|'NA',value:string,advice:string}} Gate */
/** @typedef {{duration:number,width:number,height:number,fps:number,hasAudio:boolean}} Info */
/** @typedef {{start:number,end:number}} Chapter */
```

Status akhir tiap gerbang mengikuti `cfg.severity[id]`: bila `"warn"`, kondisi gagal dilaporkan sebagai `WARN`.

---

### Task 1: Fondasi — ffmpeg wrapper, defaults, fixtures

**Files:**
- Create: `scripts/review/ffmpeg.mjs`, `scripts/review.defaults.json`, `tests/review/fixtures.mjs`, `tests/review/ffmpeg.test.mjs`

**Interfaces:**
- Produces:
  - `class ReviewError extends Error { exit: 2 }`
  - `run(bin: 'ffmpeg'|'ffprobe', args: string[]): Promise<{stdout:string, stderr:string, code:number}>` — `execFile`, tanpa shell, `maxBuffer` ≥ 256 MB; bila biner tak ditemukan lempar `ReviewError("ffmpeg tidak ditemukan di PATH")`.
  - `ffprobeInfo(path: string): Promise<Info>` — lempar `ReviewError` bila berkas hilang/bukan video.
  - `grayFrames(path: string, o: {fps:number, w:number, h:number}): Promise<Uint8Array[]>` — satu `Uint8Array(w*h)` per frame (`-vf fps=…,scale=w:h,format=gray -f rawvideo -`).
  - `loadDefaults(): object` — membaca `scripts/review.defaults.json`.
  - `makeClip(name: string, spec: ClipSpec): Promise<string>` di `fixtures.mjs` (mengembalikan path MP4, di-cache per `name`). `ClipSpec = {seconds:number, w?:number, h?:number, fps?:number, video:'sweep'|'breath'|'static'|'black'|'sweep-then-static', freeze?:[number,number], tailHold?:number, audio?: null | {gainDb:number, startDelay?:number, silence?:[number,number], fadeOutLast?:number, loudnorm?:number}}`. Default `w=640,h=360,fps=30`.
- `review.defaults.json` berisi, dengan nilai persis dari Global Constraints: `g2.maxFreeze=0.8`, `g3.holdMin=0.6`, `g3.holdMax=1.4`, `g3.lastChapterShareMax=0.25`, `g6.windowSec=1`, `g6.minShiftPct=2`, `g6.minLogScale=0.03`, `g6.directionality=0.6`, `g6.minWindowShare=0.2`, `g8.minEnergyCv=0.25`, `a1.min=-16`, `a1.max=-12`, `a2.failAbove=0`, `a2.warnAbove=-1`, `a3.maxFirstSound=0.5`, `a4.maxHole=1.5`, `a5.maxFade=2.5`, `a5.maxDropLu=6`, `l3.maxShare=0.6`, `chapters.minLen=3`, `chapters.fallbackWindow=10`, `allowSilenceWarnShare=0.2`, dan `severity` = `{"G0":"fail","G2":"fail","G3":"fail","G6":"fail","G8":"fail","A1":"fail","A2":"fail","A3":"fail","A4":"fail","A5":"fail","L1":"fail","L3":"warn"}`.

- [ ] **Step 1: Tulis uji gagal** di `tests/review/ffmpeg.test.mjs`:
  - `ffprobeInfo membaca klip sintetis`: `makeClip('plain', {seconds:4,video:'sweep',audio:{gainDb:-11}})` → `duration≈4 (±0.1)`, `width===640`, `height===360`, `hasAudio===true`.
  - `ffprobeInfo klip bisu → hasAudio false`.
  - `berkas hilang → ReviewError dengan exit 2` (`assert.rejects` pada path `/tidak/ada.mp4`).
  - `grayFrames mengembalikan fps*durasi frame (±1) dengan panjang w*h`.
  - `path dengan spasi dan Unicode tetap terbaca` (salin klip ke `tmp/ber spasi é/x.mp4`).
- [ ] **Step 2: Jalankan** `node --test tests/review/ffmpeg.test.mjs` → FAIL (modul belum ada).
- [ ] **Step 3: Implementasikan** `ffmpeg.mjs`, `review.defaults.json`, dan `fixtures.mjs`. Fixture video: kanvas fitur halus (derau kecil 32×18 di-scale bicubic ke 1920×1080) lalu `crop` jendela bergerak → skala ke w×h; `sweep` = `crop x='t*60'`, `breath` = osilasi ±3 px pada ≈1,5 Hz, `static` = crop tetap, `black` = `color=black`, `sweep-then-static` = sapuan separuh pertama lalu diam; `freeze:[a,b]` menahan frame pada [a,b]; `tailHold` menahan frame terakhir N detik. Audio: `sine=f=440` + `volume={gainDb}dB`, `startDelay` via `adelay`, `silence` via `volume=0:enable='between(t,a,b)'`, `fadeOutLast` via `afade`, `loudnorm` memasang `loudnorm=I=<n>`. Encode `libx264 -pix_fmt yuv420p` + `aac`.
- [ ] **Step 4: Jalankan** uji yang sama → PASS.

---

### Task 2: Bab dan kesehatan video — G0, G2, G3

**Files:**
- Create: `scripts/review/chapters.mjs`, `scripts/review/gates-video.mjs`, `tests/review/chapters.test.mjs`, `tests/review/gates-video.test.mjs`

**Interfaces:**
- Consumes: `run`, `Info`, `loadDefaults()` (Task 1).
- Produces:
  - `sceneCuts(path: string, cfg): Promise<number[]>` — detik titik potong dari filter `scdet`.
  - `chapterBounds(duration: number, cuts: number[], explicit: number[] | null, cfg): Chapter[]` — fungsi murni.
  - `videoHealthGates(path: string, info: Info, chapters: Chapter[], cfg, opts: {endHoldMax?: number, expect?: {w:number,h:number,fps?:number} | null}): Promise<{gates: Gate[], holdSeconds: number}>` — mengembalikan `Gate` G0, G2, G3.

- [ ] **Step 1: Tulis uji gagal.**
  - `chapterBounds`: `explicit [0,5,10]`, durasi 12 → `[{0,5},{5,10},{10,12}]`; `cuts [2,2.5,8]`, `minLen 3`, durasi 12 → `[{0,8},{8,12}]` (cut diterima bila ≥ `minLen` dari batas sebelumnya dan dari akhir); tanpa cut, durasi 25, `fallbackWindow 10` → `[{0,10},{10,20},{20,25}]`; durasi 22 → `[{0,10},{10,22}]` (ekor < `minLen` digabung); durasi 2 → satu bab `{0,2}`.
  - G0: klip `black` penuh → G0 `FAIL`; klip normal → `PASS`; `expect {w:1920,h:1080}` pada klip 640×360 → `FAIL`; klip 360×640 tanpa `expect` → `PASS` (vertikal tidak gagal).
  - G2: freeze 2 dtk di tengah → `FAIL` (nilai memuat "2"); freeze 0,5 dtk → `PASS`; ekor yang diam (end hold) **tidak** dihitung sebagai G2.
  - G3: `tailHold 1.0` → `PASS`; `tailHold 3.0` → `FAIL` dan `advice` memuat "potong"; tanpa hold (bergerak sampai akhir) → `FAIL` dengan pesan memuat "ekor tidak diam"; bab terakhir 30 % durasi → `FAIL`; klip 2 dtk tidak melempar.
- [ ] **Step 2: Jalankan** `node --test tests/review/chapters.test.mjs tests/review/gates-video.test.mjs` → FAIL.
- [ ] **Step 3: Implementasikan.** `sceneCuts`: `ffmpeg -vf scdet=threshold=10:sc_pass=1` ke stderr dan parse `lavfi.scd.time`. `videoHealthGates`: satu lintasan `freezedetect=n=-60dB:d=0.25,blackdetect=d=0.5:pix_th=0.1`; pembeku yang berakhir di ≥ `duration-0.1` adalah end hold (`holdSeconds = duration - start`), sisanya masuk G2 (ambil yang terpanjang); G3 membandingkan `holdSeconds` dengan `holdMin..min(holdMax, opts.endHoldMax ?? holdMax)` dan bab terakhir/durasi dengan `lastChapterShareMax`.
- [ ] **Step 4: Jalankan** uji yang sama → PASS.

---

### Task 3: Gerbang suara — A1–A5

**Files:**
- Create: `scripts/review/gates-audio.mjs`, `tests/review/gates-audio.test.mjs`

**Interfaces:**
- Consumes: `run`, `Info`, `cfg`.
- Produces: `audioGates(path: string, info: Info, o: {mode:'none'|'optional'|'required', allowSilence:[number,number][]}, cfg): Promise<Gate[]>` — selalu mengembalikan lima gate `A1`…`A5` (atau lima `NA`).

- [ ] **Step 1: Tulis uji gagal** (klip 10 dtk, sine):
  - Tanpa audio + `optional` → kelima gate `NA`, nilai memuat "video bisu". `required` → `A1` `FAIL`. `none` → semua `NA`.
  - A1: klip `loudnorm:-14` → `PASS`; `gainDb -30` → `FAIL`; `gainDb 0` → `FAIL`.
  - A2: sine −0,5 dBFS → status ∈ {`WARN`,`FAIL`}; `gainDb +6` → `FAIL`; sine −6 dB → `PASS`.
  - A3: `startDelay 1.0` → `FAIL`; `startDelay 0.1` → `PASS`; `startDelay 1.0` dengan `allowSilence [[0,1.2]]` → `PASS`.
  - A4: `silence [4,6]` → `FAIL` (nilai memuat "2"); dengan `allowSilence [[4,6]]` → `PASS`; `allowSilence` > 20 % durasi → `A4` `WARN` dengan pesan memuat "senyap diizinkan > 20 %".
  - A5: `fadeOutLast 4` → `FAIL`; tanpa fade → `PASS`.
  - Klip 2 dtk berisi audio tidak melempar (jendela 3 dtk terakhir diperpendek ke durasi).
- [ ] **Step 2: Jalankan** `node --test tests/review/gates-audio.test.mjs` → FAIL.
- [ ] **Step 3: Implementasikan.** Satu panggilan `-af ebur128=peak=true` (parse `I:` dan `Peak:` dari ringkasan stderr), satu `silencedetect=noise=-50dB:d=0.05` (A3 = akhir senyap yang dimulai di 0; A4 = senyap terpanjang di luar `allowSilence`; senyap sampai akhir dihitung ke A5), dan satu `ebur128` terpisah atas 3 dtk terakhir (`-ss duration-min(3,duration)`) untuk A5 (selisih LU dengan integrasi penuh).
- [ ] **Step 4: Jalankan** → PASS.

---

### Task 4: Gerak — estimasi global, G6, G8

**Files:**
- Create: `scripts/review/motion.mjs`, `tests/review/motion.test.mjs`

**Interfaces:**
- Consumes: `grayFrames`, `Chapter`, `cfg`.
- Produces:
  - `estimateShift(a: Uint8Array, b: Uint8Array, w: number, h: number, maxShift?: number): {dx:number, dy:number, ds:number}` — `dx,dy` dalam piksel frame kecil (konvensi tanda didokumentasikan di kepala fungsi), `ds` = log skala relatif. Algoritme: blok tengah (margin `maxShift`, default 6), pencarian SAD penuh pada `±maxShift` untuk translasi, lalu pada translasi terbaik coba skala {0,96; 1; 1,04} di sekitar pusat untuk `ds`.
  - `analyzeMotion(frames: Uint8Array[], w: number, h: number, fps: number, cuts: number[]): {pairs: {t:number, dx:number, dy:number, ds:number, energy:number}[]}` — pasangan yang melintasi titik potong (±1 pasang) dibuang; `energy` = rata-rata |selisih| piksel.
  - `cameraGate(pairs, chapters: Chapter[], cfg, o: {cameraOff:boolean}): {gate: Gate, perChapter: {start:number,end:number,moves:boolean,windowShare:number}[]}`.
  - `rhythmGate(pairs, cuts: number[], duration: number, cfg): Gate`.
- Aturan G6: jendela `windowSec` (= `windowSec × fps_analisis` pasang); jendela berkualitas bila `|Σdx|` atau `|Σdy|` ≥ `minShiftPct`% lebar/tinggi **atau** `|Σds|` ≥ `minLogScale`, **dan** searah (`|Σ| ≥ directionality × Σ|·|`, menolak osilasi). Bab "bergerak" bila ≥ `minWindowShare` jendelanya berkualitas. FAIL bila bab tak bergerak ≥ 50 % jumlah bab. `cameraOff` → `NA` dengan pesan "kamera dinyatakan nonaktif".
- Aturan G8: koefisien variasi (std/mean) energi per detik; bila mean = 0 → `FAIL` "datar" (tanpa NaN); FAIL bila CV < `g8.minEnergyCv`.

- [ ] **Step 1: Tulis uji gagal.**
  - `estimateShift` pada dua frame sintetis yang digeser tepat 3 px → `Math.abs(dx)===3`, `dy===0`.
  - `analyzeMotion` pada klip `sweep` 8 dtk (1 bab) → `cameraGate` `PASS`; klip `breath` → `FAIL`; klip `static` → `FAIL`.
  - `sweep-then-static` 2 bab → `FAIL` (tak bergerak = 1 dari 2 = setengah); 3 bab di mana 2 bergerak → `PASS`.
  - `cameraOff:true` → `NA`.
  - Klip vertikal 360×640 `sweep` → `PASS` (frame kecil dihitung dari rasio asli: `w=96`, `h=round(96*H/W)`).
  - `rhythmGate`: klip `static` → `FAIL` dan `Number.isNaN` pada nilai → false; klip sapuan–diam–sapuan → `PASS`.
- [ ] **Step 2: Jalankan** `node --test tests/review/motion.test.mjs` → FAIL.
- [ ] **Step 3: Implementasikan** sesuai antarmuka dan aturan di atas; frame diambil 5 fps.
- [ ] **Step 4: Jalankan** → PASS.

---

### Task 5: Pemeriksa halaman — L1, L3

**Files:**
- Create: `scripts/review/gates-html.mjs`, `tests/review/gates-html.test.mjs`

**Interfaces:**
- Produces: `htmlGates(html: string, cfg): Gate[]` — mengembalikan `L1` dan `L3`.
- Aturan: halaman dianggap starter bang-motion bila memuat `window.OPENER`; untuk halaman lain temuan L1 dilunakkan ke `WARN`. L1 mencari `Math.random`, `Date.now`, `setTimeout`, `setInterval`, `@keyframes`/`animation:` (abaikan di dalam komentar). L3: ekstrak pasangan `(duration, ease)` dari argumen panggilan `.to(`/`.from(`/`.fromTo(` (jendela ≤ 300 karakter setelah pembuka); `WARN` bila pasangan paling umum > `l3.maxShare` dari total (minimal 5 tween; kurang dari itu `NA`).

- [ ] **Step 1: Tulis uji gagal** (string HTML inline): `Math.random()` pada halaman ber-`window.OPENER` → L1 `FAIL`; pada halaman tanpa `OPENER` → `WARN`; `Math.random` hanya di dalam komentar → `PASS`; 10 tween semuanya `duration:0.5, ease:'power2.out'` → L3 `WARN` (nilai memuat "100"); 10 tween dengan 5 pasangan berbeda → `PASS`; 3 tween → `NA`.
- [ ] **Step 2: Jalankan** `node --test tests/review/gates-html.test.mjs` → FAIL.
- [ ] **Step 3: Implementasikan** `htmlGates`.
- [ ] **Step 4: Jalankan** → PASS.

---

### Task 6: Laporan, contact sheet, dan CLI

**Files:**
- Create: `scripts/review/report.mjs`, `scripts/review.mjs`, `tests/review/report.test.mjs`, `tests/review/cli.test.mjs`

**Interfaces:**
- Consumes: semua fungsi Task 1–5.
- Produces:
  - `exitCodeFor(gates: Gate[]): 0 | 1`.
  - `renderReport(r: {file:string, info:Info, gates:Gate[], chapters:Chapter[], sheet:string|null, frames:number, changes:string[]}): {markdown:string, json:object}` — `markdown` selalu memuat judul blok `DIUKUR`, `DINILAI MATA`, `TIDAK DIUKUR`; `DINILAI MATA` memuat G1 dan G4 plus satu baris kosong `[ ] frame N: …` per frame contact sheet (`frames`); `TIDAK DIUKUR` memuat gate berstatus `NA` ditambah daftar tetap (teks di canvas/WebGL; selaras suara↔gambar; selera); `changes` dicetak sebagai "ambang diubah: …".
  - `writeContactSheet(path: string, chapters: Chapter[], outDir: string): Promise<{path:string, frames:number}>` — frame awal/tengah/akhir tiap bab, ubin `tile`, JPEG.
  - CLI: `node scripts/review.mjs <video> [--html f] [--chapters 0,31,70] [--audio none|optional|required] [--end-hold-max N] [--allow-silence a-b[,c-d]] [--camera off] [--expect WxH[@fps]] [--out dir] [--json]`. Default `--out` = `./review/`. Pesan error argumen/berkas → satu kalimat ke stderr, exit 2.

- [ ] **Step 1: Tulis uji gagal.**
  - `exitCodeFor`: `[PASS,WARN,NA]` → 0; ada `FAIL` → 1.
  - `renderReport.markdown` memuat tiga judul blok persis, memuat "ambang diubah: --end-hold-max" bila `changes` berisi itu, dan jumlah baris `[ ] frame` = `frames`.
  - CLI (`spawnSync(process.execPath, ['scripts/review.mjs', …])`): klip bagus lengkap (sweep, `tailHold 1.0`, audio `loudnorm:-14`) → exit 0 dan `review/REVIEW.md`, `review.json`, `contact-sheet.jpg` ada; klip `breath` → exit 1 dan `REVIEW.md` memuat "G6"; path tidak ada → exit 2 dan stderr satu baris; berkas teks bernama `.mp4` → exit 2; path dengan spasi → exit ∈ {0,1}; klip 2 dtk → exit ∈ {0,1}; `--camera off` pada klip `static` → G6 `NA` dan `REVIEW.md` memuat "kamera dinyatakan nonaktif"; `--json` mencetak JSON valid ke stdout.
- [ ] **Step 2: Jalankan** `node --test tests/review/report.test.mjs tests/review/cli.test.mjs` → FAIL.
- [ ] **Step 3: Implementasikan** `report.mjs` dan `review.mjs`. Urutan di CLI: `ffprobeInfo` → `sceneCuts` → `chapterBounds` (`--chapters` jadi `explicit`) → `videoHealthGates` → `grayFrames`+`analyzeMotion`+`cameraGate`+`rhythmGate` → `audioGates` → `htmlGates` (bila `--html`) → `writeContactSheet` → laporan → cetak ringkasan satu baris per gerbang → exit. Bungkus semua dengan penangkap `ReviewError` → stderr + exit 2.
- [ ] **Step 4: Jalankan** seluruh `node --test tests/review/` → PASS.

---

### Task 7: Kalibrasi pada korpus nyata

**Files:**
- Modify: `scripts/review.defaults.json` (hanya `g6.*`, `g8.*`, `severity`, bila bukti mendukung)
- Create: `references/review.md`

**Interfaces:**
- Consumes: CLI Task 6.
- Produces: `references/review.md` berisi (a) cara pakai, (b) arti tiap gerbang dan nilai ambang akhir, (c) tabel hasil kalibrasi.

- [ ] **Step 1: Kumpulkan korpus.** Kelompok "monoton": semua `…/content-claude/RustJunior/ep*/video/out/final.mp4` (cari dengan `find`). Kelompok "bervariasi": render ≥ 4 video dari starter bang-motion dengan `scripts/export-frames.mjs` (opener, explainer kartun, jurnalisme, aksi kontinu) dan ≥ 1 keluaran HyperFrames/Remotion dari uji handoff sebelumnya bila masih ada. Bila tak ada hasil render yang bisa dipakai, buat ulang dan catat di dokumen. Tidak ada unduhan.
- [ ] **Step 2: Jalankan** `node scripts/review.mjs <file> --json` pada tiap berkas; simpan nilai mentah G6 (`windowShare` per bab), G8 (CV), A1–A5.
- [ ] **Step 3: Tetapkan ambang berdasarkan bukti.** Untuk tiap gerbang terkalibrasi (G6, G8): bila kedua kelompok **terpisah**, letakkan ambang di titik tengah celah; bila **tidak terpisah**, ubah `severity` gerbang itu menjadi `"warn"` dan tulis alasannya. **Jangan** menggeser ambang hanya agar episode monoton gagal. Rekam hasil sebagai tabel (berkas × gerbang × nilai × status) di `references/review.md`, termasuk kasus yang bertentangan dengan dugaan awal.
- [ ] **Step 4: Verifikasi:** jalankan ulang seluruh korpus dengan ambang baru dan `node --test tests/review/` → PASS (uji sintetis harus tetap benar setelah ambang berubah; bila ada yang gagal, perbaiki ambang atau uji dengan alasan tertulis di dokumen).

---

### Task 8: Wiring skill, versi, spec

**Files:**
- Modify: `SKILL.md` (Alur kerja §5 dan Checklist), `README.md`, `CHANGELOG.md`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `docs/superpowers/specs/2026-12-04-review-gates-and-variety-design.md` (§7, §11)

**Interfaces:**
- Consumes: `references/review.md` (Task 7).

- [ ] **Step 1: SKILL.md.** Tambah langkah "5b. Gerbang review (wajib)" setelah langkah 5: perintah `node <skill>/scripts/review.mjs hasil.mp4 [--html index.html]` bila MP4 ada; `0` boleh menyerahkan, `1` perbaiki **semua** temuan lalu jalankan sekali lagi, masih `1` → serahkan dengan `REVIEW.md` apa adanya dan nyatakan sisa temuan; `2` perbaiki masalah ukur. Salin `REVIEW.md` ke pesan penutup dan isi blok "dinilai mata". Di Checklist, ganti butir yang kini terukur (frame mati/akhir/gerak kamera/loudness) dengan satu baris rujukan ke gerbang; tandai butir yang tetap dinilai mata. Perbarui `version: "1.21.0"` dan tanggal di frontmatter serta baris header.
- [ ] **Step 2: Versi dan dokumen.** `README.md` (badge 1.21.0, bagian ringkas "Peninjau", bagian "Terinspirasi dari": motionmaxxing, motion-anything, lemo-opuscar [metode saja], earshot); `CHANGELOG.md` entri `## 1.21.0` (peninjau, gerbang, kalibrasi, kredit); `plugin.json` dan `marketplace.json` → `1.21.0`.
- [ ] **Step 3: Spec.** Tambahkan `--camera off` ke daftar CLI yang diizinkan di §7 dan catat "L2 digeser ke v1.22.0" di §11.
- [ ] **Step 4: Verifikasi akhir.** `node --test tests/review/` → PASS; `node scripts/review.mjs` pada satu video hasil render nyata menghasilkan `REVIEW.md` tiga blok; `grep -rn '1\.20\.0'` pada berkas versi tidak menyisakan nilai lama; `git status` menunjukkan hanya berkas yang disebut rencana ini. **Berhenti di sini: jangan commit** — laporkan kepada user dan tunggu perintah commit/rilis.

---

## Self-review (dijalankan penulis rencana)

- **Cakupan spec rilis 1:** G0/G2/G3 (Task 2), G6/G8 (Task 4), A1–A5 (Task 3), L1/L3 (Task 5), contact sheet/`REVIEW.md`/kode keluar/anti-curang (Task 6), `review.defaults.json` (Task 1), uji sintetis (Task 1–6), kalibrasi (Task 7), wiring SKILL.md (Task 8). L2 dikecualikan dan dicatat.
- **Konsistensi tipe:** `Gate`, `Info`, `Chapter` dipakai sama di semua task; `cameraGate` mengembalikan `{gate, perChapter}` dan dipakai CLI di Task 6 dengan nama itu; `videoHealthGates` menerima `chapters` dari `chapterBounds`; `writeContactSheet` mengembalikan `{path, frames}` dan `renderReport` menerima `sheet` + `frames`.
- **Proporsi:** rencana tidak memuat badan fungsi; hanya tanda tangan, nilai spec, dan kasus uji.
- **Risiko yang diketahui:** estimasi G6/G8 adalah tebakan terinformasi; Task 7 memuat jalur jujur (turunkan ke WARN bila korpus tidak terpisah) agar gerbang tidak dipaksa menyesuaikan jawaban.
