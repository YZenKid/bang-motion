# Bridge handoff: Bang Motion → Remotion, HyperFrames, ArtCraft

Status: draft, waiting for approval. Date: 2026-11-26.

## Intent and why

The After Effects bridge (`references/ae-bridge-higgsfield.md`, `scripts/ae/bridge/`) lets an
agent build a cartoon explainer *inside* a host tool. The user wants the same reach for three
more destinations: **Remotion**, **HyperFrames**, and **ArtCraft products**. The user chose
**handoff** over native build: Bang Motion's `index.html` stays the single source of truth, and
each destination gets an adapter that carries it across. Reason: the piece is already a
deterministic, seekable timeline (`window.OPENER = {W,H,DURATION,tl,ready,seek,seekFrame,clipsReady}`),
so moving it is cheaper and more testable than rebuilding it in each tool.

## Goals

1. **HyperFrames adapter**: one command turns a starter-based `index.html` into a HyperFrames
   project that passes `hyperframes check` and renders frames matching `export-frames.mjs`.
2. **Remotion adapter**: a small template project whose composition loads the Bang Motion page
   and drives it with `OPENER.seek(frame / fps)`; `npx remotion render` produces an MP4 that
   matches `export-frames.mjs` frame for frame (within a stated tolerance).
3. **ArtCraft handoff pack**: one command writes a folder (`video.mp4`, optional PNG sequence,
   `manifest.json`, voice-over cut points) plus a written recipe per ArtCraft product that fits
   (FilmCraft for the timeline, SoundCraft for voice, VectorCraft for vector assets, EffectCraft
   for titles).
4. Size, duration and aspect (16:9 and 9:16) come from `OPENER.W/H/DURATION`, never hard-coded.
5. Every adapter says plainly what was tested and what was not.

## Non-goals

- No native build inside Remotion, HyperFrames, or ArtCraft apps (that is the AE-bridge style).
- No change to the seven starters' public contract (`window.OPENER`, `?clean=1`, `?debug=1`).
- No two-way sync: edits made in a destination do not flow back to `index.html`.
- No ArtCraft tool calls are written or run; see the constraint below.

## Anti-goals (failure even if it "works")

- A handoff that only works for one starter or one aspect ratio.
- Forking the starters into per-destination copies that drift apart.
- Documentation that implies ArtCraft steps were verified when they were not.
- Making `puppeteer` / `ffmpeg` / Remotion / HyperFrames hard requirements of the skill: each
  adapter is optional and fails with a one-line install hint.

## Constraints (found while reading)

- **HyperFrames contract** (skill `hyperframes`): scenes live in `<template>` with a `#root`;
  the timeline is registered as `window.__timelines["<composition-id>"]`; no `Date.now`,
  unseeded `Math.random`, network fetches, timers or `repeat: -1`; fonts only from bundled
  families or `@font-face` to `assets/fonts/`; asset paths relative (`assets/...`); Three.js and
  canvas must draw from an `hf-seek` listener, not a `requestAnimationFrame` clock; host id,
  scene root id and timeline key must be identical or each render stalls 45 s per scene.
  Starters load GSAP and fonts from a CDN, so the adapter must vendor them into `assets/`.
- **Remotion**: frame-driven React; rendering waits on `delayRender`/`continueRender`. Remotion is
  not installed on this machine; it would be installed in a scratch folder for the test only.
- **ArtCraft**: only the router skill (`artcraft-router`) is installed here. The skills for
  FilmCraft, EffectCraft, VectorCraft, and SoundCraft are not, so their real commands cannot be
  checked. The ArtCraft deliverable is therefore a **file handoff plus a recipe whose commands
  are marked unverified**, not a tested integration.
- Network: GSAP/font vendoring and Remotion install need internet at conversion time, not at
  render time.

## Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| **A. Adapter per destination over one source** (chosen) | Small, testable, no drift; each adapter is its own optional script | Picked by the user ("Handoff dulu") |
| B. Native rebuild per tool, like the AE bridge | Best fidelity inside the tool, but 3 large builds, and ArtCraft cannot be done honestly without its tools | Rejected for now |
| C. One universal export (MP4 only) | Trivial, but loses editability in HyperFrames and gives Remotion nothing to compose with | Kept only as the ArtCraft path |

Within A, two sub-choices were made as the builder's calls (see "My calls"): HyperFrames gets
the whole piece as **one scene** first; Remotion embeds the page via **iframe**.

## Design

```
scripts/handoff/
  to-hyperframes.mjs      <index.html> <outdir>   → HyperFrames project (index.html, compositions/main.html, assets/)
  remotion/               template: package.json, src/Root.tsx, src/BangMotion.tsx, public/  (+ prep script)
  pack-artcraft.mjs       <index.html> <outdir>   → video.mp4, manifest.json, (frames/)
references/handoff.md     one page: when to use which, per-destination steps, tested / not tested
```

**Shared first step.** Each script opens the page headless (same `loadPuppeteer()` as
`snap.mjs`), waits for `OPENER.ready`, and reads `{W, H, DURATION}`. Meta is written to the
output as `bang-meta.json`.

**to-hyperframes.mjs.** Copies the page's CSS/markup/script into `compositions/main.html`
inside `<template>` with root `#root`; vendors GSAP (and Three.js if the starter imports it) and
the fonts the page uses into `assets/`; rewrites URLs to relative `assets/...`; adds a small
shim that registers `window.__timelines["main"] = OPENER.tl` and forwards `hf-seek` to
`OPENER.seek(t)`; root gets `data-duration`, `data-width`, `data-height` from the meta. Runs
`hyperframes check --json` and prints its result.

**remotion/.** `BangMotion.tsx` renders an `<iframe>` of the page with `?clean=1`; holds a
`delayRender` until `contentWindow.OPENER.ready` (and `clipsReady` if present); on every frame
calls `OPENER.seek(frame / fps)` (or `seekFrame`) then waits two animation frames before
`continueRender`. `Root.tsx` reads `bang-meta.json` for width, height, and `durationInFrames`.

**pack-artcraft.mjs.** Reuses `export-frames.mjs` for frames, encodes `video.mp4` with ffmpeg,
writes `manifest.json` (`W,H,fps,duration`, optional `SEG` / `PARA` cut points when a
voice-over analysis is supplied). `references/handoff.md` gives the recipe per product and tags
each ArtCraft command **unverified**.

**Verification plan** (what "done" means):
- HyperFrames: `hyperframes check` clean; rendered frame at a chosen time vs. the matching
  `export-frames.mjs` frame (pixel diff reported, not hidden).
- Remotion: `npx remotion render` MP4; same frame comparison; both 16:9 and 9:16.
- Pack: MP4 plays, frame count = `ceil(DURATION × fps)`, manifest matches the page.
- All run on at least two starters (one with Three.js: `starter-opener`; one 2D explainer).

## My calls (the user did not decide these; reverse any you dislike)

1. **Folder** is `scripts/handoff/`, separate from `scripts/ae/bridge/`, and one reference page
   `references/handoff.md`, because the AE bridge is a *build* bridge and these are *carry-over*.
2. **HyperFrames granularity**: the whole piece becomes one scene. Splitting into per-scene
   sub-compositions (the editable form HyperFrames prefers) is deferred; starters do not mark
   scene boundaries today, so splitting needs a rule that does not exist yet.
3. **Remotion embeds via iframe**, not by porting the page into React. Cheapest, keeps one
   source, and Remotion renders through Chromium so WebGL works. Cost: Remotion sees one opaque
   layer, so it cannot animate Bang Motion's inner elements.
4. **ArtCraft products covered**: FilmCraft, SoundCraft (voice-over), VectorCraft (vector assets
   via the existing `aset-svg.py` output), EffectCraft (titles). The remaining ArtCraft apps do
   not fit a motion-graphics handoff.
5. Docs in Indonesian to match the rest of the skill; script comments follow the existing style.
6. The skill's `SKILL.md`, `README.md`, `roadmap.md`, and plugin `description` get a short
   mention of the new handoff; version bump left to the maintainer.

## Open risks

- **HyperFrames scene wrapping may not hold** for starters with a Three.js render loop or heavy
  setup (`buildReady`). First step of the plan is a spike on `starter-opener` and one 2D
  explainer; if a clean wrap is not possible, the fallback is a documented limitation plus the
  MP4 path (approach C), stated plainly.
- Remotion iframe timing: a mismatch of one frame is possible; the plan measures it.
- HyperFrames CLI and Remotion require network and installs the user may not have; adapters must
  detect this and say so.

## Left to the builder

Exact file names inside `remotion/`, pixel-diff threshold, CLI flags, and how `hyperframes
check` output is surfaced.
