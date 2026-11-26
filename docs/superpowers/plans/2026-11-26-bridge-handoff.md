# Bridge Handoff Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Carry a Bang Motion `index.html` into HyperFrames, Remotion, and an ArtCraft-ready folder with one command each.

**Architecture:** Every adapter opens the page headless, waits for `window.OPENER.ready`, reads `{W,H,DURATION}`, and then either wraps the page (HyperFrames, Remotion) or renders it (ArtCraft pack). A shared `lib.mjs` holds puppeteer loading and meta reading so the three adapters do not repeat it.

**Tech Stack:** Node ESM (`.mjs`), puppeteer (found via cwd-first resolution), ffmpeg, `node:test`; Remotion and HyperFrames CLI only as optional destinations.

**Spec:** `docs/superpowers/specs/2026-11-26-bridge-handoff-design.md`

## Global Constraints

- Starters' public contract is unchanged: `window.OPENER = {W,H,DURATION,tl,ready,seek,seekFrame,clipsReady}`, `?clean=1`, `?debug=1`.
- Size, duration, and aspect come from `OPENER.W/H/DURATION`; nothing hard-coded to 1920×1080 or 16:9.
- Adapters are optional: a missing puppeteer, ffmpeg, Remotion, or HyperFrames CLI prints one line with the install hint and exits non-zero. Nothing becomes a hard dependency of the skill.
- No native build inside any destination; no two-way sync; no ArtCraft tool calls written or run.
- Every ArtCraft command in docs is labelled **belum terverifikasi**.
- Docs and script comments in Indonesian, matching the existing style.
- HyperFrames rules to respect: scene inside `<template>` with `#root`; timeline at `window.__timelines["<id>"]`; host id = scene root id = timeline key; no `Date.now`, unseeded `Math.random`, network fetch, timers, `repeat:-1`; assets relative `assets/...`; fonts only via `@font-face` to `assets/fonts/`; Three.js/canvas drawn from an `hf-seek` listener.
- Every "Commit" step runs only after the user explicitly asks for a commit; until then work stays uncommitted.
- Test frames at `FPS=5` with `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium` unless a task says otherwise; test scratch lives in the session scratchpad, never in the repo.

## Review Focus

1. A 9:16 page (`W=1080,H=1920`): every adapter must emit 1080×1920, not 1920×1080. Pinned in Tasks 1, 2, 3, 4.
2. A page with `clip()` video layers (`clipsReady`/`seekFrame` present): adapters must wait on `clipsReady` and use `seekFrame`. Pinned in Tasks 1 and 3.
3. Output folder already exists and is non-empty: refuse with a clear message unless `--force`. Pinned in Tasks 2 and 4.
4. Input path with spaces or a `file://` URL: must not break. Pinned in Task 1.
5. Page throws (`pageerror`) or never sets `OPENER.ready`: exit non-zero with the page error, within the timeout, no hang. Pinned in Task 1.

---

### Task 1: Shared library `scripts/handoff/lib.mjs`

**Files:**
- Create: `scripts/handoff/lib.mjs`
- Test: `scripts/handoff/test/lib.test.mjs`

**Interfaces:**
- Produces: `loadPuppeteer(): Promise<Puppeteer>` (cwd-first, same resolution as `scripts/snap.mjs`); `readMeta(htmlPath: string, opts?: { timeoutMs?: number }): Promise<{ W: number, H: number, DURATION: number, hasSeekFrame: boolean, hasClips: boolean }>`; `toFileUrl(htmlPath: string): string` (adds `?clean=1`, handles spaces); `needOrExit(cmd: string, hint: string): void` (exits with one line if `cmd` is not on PATH).

- [ ] **Step 1: Write the failing tests** (`node:test`, each starter copied to a temp dir under the scratchpad): `readMeta` on `assets/starter-opener.html` returns `W=1920, H=1080, DURATION=8`; on `starter-explainer-panggung.html` `DURATION=12`; on `starter-explainer.html` `DURATION=22`; on a copy whose `const W=1920,H=1080` is edited to `1080,1920` returns `W=1080, H=1920`; a path containing a space works; a page with `throw new Error('x')` at top rejects with a message containing `x`; a page that never sets `ready` rejects within `timeoutMs: 3000`.
- [ ] **Step 2: Run to verify failure:** `node --test scripts/handoff/test/lib.test.mjs` → FAIL (module not found).
- [ ] **Step 3: Implement** the four functions in `scripts/handoff/lib.mjs`; reuse the `waitForFunction` expression from `export-frames.mjs` (`OPENER.ready && (!clipsReady || clipsReady())`); collect `pageerror` and include it in the rejection.
- [ ] **Step 4: Run tests** → all PASS.
- [ ] **Step 5: Commit** `feat(handoff): shared puppeteer + meta reader`.

### Task 2: HyperFrames adapter `scripts/handoff/to-hyperframes.mjs`

**Files:**
- Create: `scripts/handoff/to-hyperframes.mjs`
- Test: `scripts/handoff/test/to-hyperframes.test.mjs`

**Interfaces:**
- Consumes: `readMeta`, `needOrExit`, `loadPuppeteer` from Task 1.
- Produces: CLI `node to-hyperframes.mjs <index.html> <outdir> [--force]`. Writes `outdir/index.html` (root `data-composition-id="main"`, `data-duration`, `data-width`, `data-height` from meta, one scene host `id="main-scene"`), `outdir/compositions/main.html` (`<template>` + `#root`), `outdir/assets/` (vendored GSAP, Three.js when the page imports it, fonts the page uses), `outdir/bang-meta.json`. Prints the `hyperframes check --json` result when the CLI is available.

- [ ] **Step 1: Spike first (throwaway, report results before building).** By hand on `starter-opener` and `starter-explainer-kartun`: wrap the page as one scene and try `hyperframes check` plus a render of one frame. Record in `docs/superpowers/specs/` an addendum: does a clean one-scene wrap hold for the Three.js starter? If not, the fallback in the spec applies (documented limitation plus the MP4 path); stop and tell the user before continuing.
- [ ] **Step 2: Write failing tests:** output tree exists with the files above; `index.html` carries `data-duration="8"` for `starter-opener`; for the 9:16 copy `data-width="1080" data-height="1920"`; no remaining `https://` URL to a CDN in `compositions/main.html`; non-empty `outdir` without `--force` exits non-zero with a message naming the folder.
- [ ] **Step 3: Run** → FAIL.
- [ ] **Step 4: Implement** `convert(htmlPath, outDir, force): Promise<void>` plus the CLI wrapper. Approach: parse the page's `<style>`, body markup, and scripts into the template; replace CDN GSAP/Three.js/font URLs with downloads into `assets/` (needs network at conversion time only); add a shim registering `window.__timelines["main"] = OPENER.tl` and an `hf-seek` listener calling `OPENER.seek(e.detail.time)`.
- [ ] **Step 5: Run tests** → PASS; then run `hyperframes check --json` on the output of both spike starters and record results (clean, or each warning explained).
- [ ] **Step 6: Frame comparison:** render one frame at t=3.5 s via the HyperFrames CLI and compare with `export-frames.mjs` frame 17 at FPS=5 using `ffmpeg -i a.png -i b.png -lavfi psnr -f null -`. Report the PSNR; target ≥ 35 dB (builder's call; state the number achieved).
- [ ] **Step 7: Commit** `feat(handoff): HyperFrames adapter`.

### Task 3: Remotion template `scripts/handoff/remotion/`

**Files:**
- Create: `scripts/handoff/remotion/package.json`, `src/index.ts`, `src/Root.tsx`, `src/BangMotion.tsx`, `prep.mjs`, `README.md`
- Test: `scripts/handoff/test/remotion.test.mjs` (renders a still and a short range; skipped with a printed reason when Remotion is not installed)

**Interfaces:**
- Consumes: `readMeta` from Task 1.
- Produces: `node prep.mjs <index.html>` copies the page and its relative assets to `public/bang/` and writes `public/bang-meta.json` (`{W,H,DURATION}`); `BangMotion: React.FC` renders `<iframe src={staticFile('bang/index.html?clean=1')}>`, calls `delayRender()` until `contentWindow.OPENER.ready` (and `clipsReady()` when present), and on each frame calls `OPENER.seekFrame?.(t) ?? OPENER.seek(t)` with `t = frame / fps`, then waits two animation frames before `continueRender`. `Root.tsx` registers a `Composition` with `width`, `height`, `durationInFrames = Math.ceil(DURATION * fps)`, `fps = 30` default overridable via `--props`.

- [ ] **Step 1: Write failing test:** after `prep.mjs` on `starter-opener`, `npx remotion still src/index.ts BangMotion out.png --frame=100` yields a PNG of 1920×1080; for the 9:16 copy, 1080×1920; with a missing `public/bang/index.html` the render fails with a message naming `prep.mjs`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the files above; install Remotion only in the scratchpad copy for the test (`npm i` there, never in the repo).
- [ ] **Step 4: Run test** → PASS.
- [ ] **Step 5: Frame comparison:** frame 100 at 30 fps (t = 3.333 s) versus the `export-frames.mjs` frame at the same time (FPS=30 for that run); report PSNR; target ≥ 35 dB.
- [ ] **Step 6: Commit** `feat(handoff): Remotion template`.

### Task 4: ArtCraft pack `scripts/handoff/pack-artcraft.mjs`

**Files:**
- Create: `scripts/handoff/pack-artcraft.mjs`
- Test: `scripts/handoff/test/pack.test.mjs`

**Interfaces:**
- Consumes: `readMeta`, `needOrExit` from Task 1; `scripts/export-frames.mjs` invoked as a child process with `URL`, `FPS`, `OUT`.
- Produces: CLI `node pack-artcraft.mjs <index.html> <outdir> [--fps 30] [--frames] [--seg 0,2.2,4.3] [--force]`. Writes `outdir/video.mp4` (H.264, yuv420p), optional `outdir/frames/`, `outdir/manifest.json` = `{ "W":number, "H":number, "fps":number, "duration":number, "frames":number, "seg":number[]|null }`.

- [ ] **Step 1: Write failing tests:** for `starter-opener` at `--fps 5`: `manifest.json` has `W=1920,H=1080,fps=5,duration=8,frames=40`; `ffprobe` of `video.mp4` reports 1920×1080 and 40 frames; the 9:16 copy yields 1080×1920; `--seg 0,2.2,4.3` is stored in `seg`; missing ffmpeg prints one line naming the install hint (simulate with a PATH that has no ffmpeg); non-empty `outdir` without `--force` exits non-zero.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the CLI; encode with `ffmpeg -framerate <fps> -i frames/f%05d.png -c:v libx264 -pix_fmt yuv420p -crf 16`; delete the frames folder unless `--frames`.
- [ ] **Step 4: Run tests** → PASS.
- [ ] **Step 5: Commit** `feat(handoff): ArtCraft pack`.

### Task 5: Reference page and doc updates

**Files:**
- Create: `references/handoff.md`
- Modify: `SKILL.md` (files table near line 534 plus one paragraph near the AE section at line 514), `README.md` (feature table near line 39, tools table near line 233, tree near lines 263–273, FAQ near line 312), `references/roadmap.md` ("Sudah dikerjakan"), `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` (description only; version untouched)

**Interfaces:**
- Consumes: CLI usage and measured PSNR values from Tasks 2–4.

- [ ] **Step 1: Write `references/handoff.md`:** when to use which destination; the three commands with exact flags; a "teruji / belum teruji" table filled from real results; per-ArtCraft-product recipe (FilmCraft, SoundCraft, VectorCraft, EffectCraft) each marked **belum terverifikasi**; known limits (Remotion sees one opaque layer; HyperFrames one scene).
- [ ] **Step 2: Update the five listed files** with a short mention and link to `references/handoff.md`; keep README English and SKILL Indonesian as each file already is.
- [ ] **Step 3: Verify:** both JSON files still parse (`python3 -c "import json;json.load(open(...))"`); `grep -rn "handoff.md" SKILL.md README.md references/roadmap.md` shows each link; every file path named in `handoff.md` exists.
- [ ] **Step 4: Commit** `docs(handoff): reference page and mentions`.

### Task 6: End-to-end verification

**Files:** none created in the repo; scratch only.

- [ ] **Step 1:** Run all three adapters on `starter-opener` and one 2D explainer at 16:9, then on a 9:16 copy of each; record dimensions, frame counts, PSNR, and any warnings.
- [ ] **Step 2:** Run `node --test scripts/handoff/test/` and `node --check` on every new `.mjs`; confirm no scratch or `__pycache__`/`node_modules` leaked into the repo (`git status --short`).
- [ ] **Step 3:** Update the "teruji / belum teruji" table in `references/handoff.md` with the final numbers; report honestly any destination that fell back (spec risk) and every ArtCraft step still unverified.
- [ ] **Step 4: Commit** `test(handoff): record verification results`, only if the user has asked for commits.
