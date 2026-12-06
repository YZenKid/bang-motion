# Uji earshot opsional (v1.23 Task 6)

Dijalankan dengan izin eksplisit user ("Ya kerjain") setelah sumber dan ukuran disebut. **earshot
bukan gerbang**: tidak ada berkas di `scripts/` yang memanggilnya, dan hasil di bawah tidak
mengubah ambang atau vonis peninjau. Ini **satu kali jalan di satu mesin** (Linux, 20 core,
CPU saja, Python 3.14.8, 2026-12-06); angkanya bukti anekdot, bukan kalibrasi.

## 1. Pemasangan (terisolasi, di scratch)

```bash
T=$SCRATCH/earshot-trial; mkdir -p $T && cd $T
python3 -m venv venv
venv/bin/pip install torch --index-url https://download.pytorch.org/whl/cpu   # 36 dtk, torch 2.15.0+cpu
venv/bin/pip install "earshot[listen] @ git+https://github.com/Leonxlnx/earshot"  # 60 dtk
venv/bin/earshot doctor --fetch                                                  # 96 dtk
```

| hal | hasil |
|---|---|
| versi | `earshot 1.0.0`, commit `7a7f7c5c70d4a763a1eca4b3666af7c77e313f97` |
| model | `laion/larger_clap_general@16c8cc3` (±776 MB) dan `MIT/ast-finetuned-audioset-10-10-0.4593@f826b80` (±346 MB), dari Hugging Face tanpa login |
| disk venv | 1,7 GB (torch CPU + transformers + librosa; jauh di atas perkiraan "±350 MB paket") |
| disk cache | `~/.cache/earshot` 2,0 GB setelah semua jalan: `hf/` 1,1 GB model, `decoded/` 900 MB audio terdekode dari video yang didengar, `emb/` 11 MB |
| efek samping | `~/.cache/huggingface` (112 KB, log xet) dibuat oleh huggingface-hub; sebelumnya tidak ada |
| galat | tidak ada. Hanya peringatan "unauthenticated requests to the HF Hub" (tanpa token, tetap jalan) |
| `doctor` | `earshot looks healthy`, `problems: []`, `torch_cuda_used: False` |

Model **tidak** tersimpan di `~/.cache/huggingface` seperti perkiraan rencana, melainkan di
`~/.cache/earshot/hf`.

## 2. `critique` pada tiga A5 dekat ambang

```bash
venv/bin/earshot critique <final.mp4> --out crit-<n>.json
```

Waktu: ep04 297 dtk, ep10 310 dtk (video ±640 dtk), oltify 13 dtk (30 dtk). Pembanding:
7 film launch bawaan earshot.

| berkas | A5 peninjau (v1.21) | vonis earshot | fade/ring-out akhir (≤ 3,04) | udara mati di akhir (≤ 2,15) | momen akhir vs integrated | 10% terakhir |
|---|---|---|---|---|---|---|
| RustJunior ep04 | FAIL 2,8 dtk / 3,3 LU | launch-grade, 21/23 | 0,96 dtk ok | 0,24 dtk ok | +0,8 LU ok | −0,9 LU ok |
| RustJunior ep10 | FAIL 2,7 dtk / 2,6 LU | launch-grade, 21/23 | 0,94 dtk ok | 0,19 dtk ok | +1,8 LU ok | −1,3 LU ok |
| oltify-motion-ad | FAIL 2,6 dtk / 5,6 LU | needs work, 15/23 (2 major) | 0,86 dtk ok | 1,24 dtk ok | +4,8 LU ok | −7,1 LU ok |

Temuan lain earshot (ringkas): ep04 dan ep10 hanya `minor` "nearly mono" (side −18,8 dB) dan
"thin bottom" (sub 20–60 Hz −21,8 dB); suara 100% jendela. oltify: `major` integrated −7,8 LUFS
(sama dengan A1 FAIL peninjau, −7,8) dan LRA 25,7 LU (bagian tengah 0:12,9–0:15,9 di −37,8 LUFS
short-term), ditambah empat `minor` spektrum.

**Jawaban untuk tindak lanjut v1.21 #3:** menurut `critique`, akhir ketiga berkas berada di dalam
rentang film referensi: fade/ring-out 0,86–0,96 dtk terhadap batas referensi 3,04 dtk, tanpa
udara mati berarti. Jadi tidak ada yang dianggap ekor melorot yang salah. Tetapi definisinya
**tidak sama** dengan A5 (A5 mengukur lama penurunan dari P90 momentary − 2 LU; earshot mengukur
fade/ring-out setelah momen akhir), jadi angka ini tidak bisa dipakai untuk menggeser ambang 2,5
dtk. Paling jauh ia mendukung dugaan lama bahwa A5 pada ketiganya adalah fade penutup yang wajar,
bukan cacat. Ini tetap bukan telinga manusia.

## 3. `timeline` ep02 terhadap `cues.json`

```bash
CUES=$(python3 -c "import json;print(','.join(str(c['t']) for c in json.load(open('cues.json'))))")
venv/bin/earshot timeline ep02/video/out/final.mp4 --cues "$CUES" --out tl-ep02.json   # 98 dtk
```

ep02: 486,1 dtk, −14,2 LUFS, 27 cue (`swipe`, `pop`, `stamp`). earshot mendengar 3084 onset
(6,3/dtk) dan memberi tag pada 20 peristiwa (`detail normal`).

Statistik sinkron bawaan earshot: 67% cue punya onset dalam ±40 ms (peluang acak 48%), 89% dalam
±100 ms (peluang 86%), median |selisih| 20 ms; 2 cue hanya dijawab puncak level (1,03 dtk dan
5:55,80), **1 cue tanpa bunyi sama sekali: 2:53,70** (`pop`, ch2; bunyi kuat baru +218 ms).

Hitungan sendiri (cue dianggap kena bila ada peristiwa earshot dalam toleransi; peluang acak =
rerata 200 set cue acak dengan jumlah sama):

| peristiwa yang dihitung | n | ±0,1 dtk | ±0,25 dtk |
|---|---|---|---|
| semua onset | 3084 | 24/27 (89%; acak 86%) | 27/27 (100%; acak 100%) |
| onset ≥ 6 dB di atas bed | 1238 | 17/27 (63%; acak 40%) | 22/27 (81%; acak 72%) |
| onset ≥ 11 dB di atas bed | 596 | 8/27 (30%; acak 21%) | 14/27 (52%; acak 43%) |
| 20 peristiwa bertag | 20 | 15/27 (56%; acak 1%) | 16/27 (59%; acak 2%) |

Bacaannya: dengan 6 onset per detik di atas narasi dan musik, "ada onset dekat cue" hampir pasti
terjadi secara acak, jadi tingkat kena mentah tidak membuktikan selaras. Sinyal nyata hanya pada
peristiwa yang menonjol: 20 peristiwa bertag menjatuhi 15 cue dalam ±0,1 dtk, jauh di atas acak.
Catatan jujur: earshot diberi `--cues`, sehingga pilihan peristiwa yang ditag mungkin condong ke
dekat cue; angka 56% itu bukan uji buta. Satu temuan yang bisa ditindaklanjuti telinga: cue
`pop` di 173,7 dtk (2:53,70) tidak terdengar menurut earshot.

## 4. `make`

```bash
venv/bin/earshot make "a soft paper swipe" -o $T/swipe.ogg   # 3 dtk, tanpa model, tanpa jaringan
ffprobe swipe.ogg
```

earshot: `swipe/paper (0.67 s, peak at 0.15 s, -14 LUFS, clean)`, menyebut alternatif
(paper/card, paper/page, slide/paper) dan terus terang `not followed: "soft"` (efek ini tidak
punya kendali kekerasan). ffprobe: vorbis, 48 kHz, 2 kanal, 0,672 dtk, 145 kb/s; ebur128
integrated −14,7 LUFS.

## 5. Kesimpulan jujur

- **Berguna sebagai telinga kedua, bukan gerbang.** `critique` memberi jawaban yang selama ini
  tidak bisa diberikan agen: akhir ep04/ep10/oltify berada di rentang film referensi. Ia juga
  mengulang A1 oltify (−7,8 LUFS) secara mandiri. Tetapi rentangnya berasal dari 7 film launch,
  bukan dari explainer bernarasi, dan definisinya beda dari A5, jadi ia tidak boleh menggeser
  ambang.
- **`timeline` paling bernilai untuk cue yang hilang**, bukan untuk persentase selaras: tingkat
  kena mentah tidak lebih baik dari acak pada video bernarasi padat. Daftar "tanpa bunyi" dan
  "hanya puncak level" adalah daftar periksa telinga yang konkret.
- **`make`** cepat (3 dtk, tanpa model) dan jujur soal apa yang tidak diikuti; layak sebagai
  sumber SFX lokal bila user sudah memasang earshot.
- **Biaya nyata lebih besar dari perkiraan:** venv 1,7 GB + cache 2,0 GB (termasuk 900 MB audio
  terdekode dari video user), dan `critique` ±5 menit per video 10 menit di CPU. Persyaratan izin
  eksplisit di `references/suara.md` tetap tepat.
- Tidak ada yang berubah di `scripts/`; gerbang tetap tidak bergantung earshot.

## 6. Lokasi untuk dibersihkan (tidak dihapus tanpa izin)

- venv dan keluaran uji: `$SCRATCH/earshot-trial` (venv 1,7 GB)
- model dan cache dengar: `~/.cache/earshot` (2,0 GB)
- log huggingface-hub: `~/.cache/huggingface` (112 KB, dibuat oleh uji ini)
