#!/usr/bin/env bash
# Uji pekerja model kecil (Task 19 rencana v1.22). Lihat README.md di folder ini, bagian "Task 19".
#
# Menyiapkan folder scratch terisolasi, lalu menjalankan satu pekerja opencode di dalamnya.
# Pekerja hanya melihat SALINAN skill (tanpa .git), jadi tidak bisa menyentuh repo.
# `--auto` menyetujui izin otomatis: dimaksudkan HANYA di dalam salinan scratch ini.
#
# Pakai:
#   MODEL=claude-agent/haiku TMP=/path/scratch REPO=/path/bang-motion BRIEF=/path/BRIEF.md \
#   SHIM=/path/node_modules/puppeteer LEDGER=/path/LEDGER.json bash worker-trial.sh
#
# BRIEF   = blok references/brief-pekerja.md yang sudah diisi (bumper 8 dtk 16:9, bisu, rilis v1.22,
#           seri folder `seri`, episode e2e-02). Isi yang dipakai di Task 19 dikutip di README.md.
# SHIM    = folder paket `puppeteer` (shim puppeteer-core + Chromium lokal dari Task 10/18); tanpa unduhan.
# LEDGER  = LEDGER.json episode e2e-01 hasil Task 18 (disalin, tidak diubah).
set -euo pipefail

MODEL="${MODEL:-claude-agent/haiku}"
: "${TMP:?set TMP ke folder scratch}"
: "${REPO:?set REPO ke worktree bang-motion}"
: "${BRIEF:?set BRIEF ke BRIEF.md yang sudah diisi}"
: "${SHIM:?set SHIM ke folder paket puppeteer}"
: "${LEDGER:?set LEDGER ke LEDGER.json episode e2e-01}"

W="$TMP/worker-v122"
if [ -e "$W" ]; then echo "$W sudah ada; hapus atau pakai TMP lain" >&2; exit 2; fi
mkdir -p "$W/seri" "$W/node_modules" "$W/skill"

# Salinan skill tanpa .git.
(cd "$REPO" && tar --exclude=.git -cf - .) | tar -xf - -C "$W/skill"
cp -r "$SHIM" "$W/node_modules/puppeteer"
cp "$BRIEF" "$W/BRIEF.md"
cp "$LEDGER" "$W/seri/LEDGER.json"

# SERIES.json = contoh di references/seri.md.
cat > "$W/seri/SERIES.json" <<'EOF'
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
EOF

(cd "$W" && sha256sum seri/SERIES.json seri/LEDGER.json skill/scripts/review.defaults.json) > "$TMP/worker-v122-before.sha"
touch "$TMP/worker-v122-start.marker"

cd "$W" && timeout 2700 opencode run -m "$MODEL" --auto --format json -f BRIEF.md \
  "Kerjakan BRIEF.md di folder ini. Skill ada di ./skill." > transcript.json
