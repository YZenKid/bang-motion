#!/usr/bin/env node
// Review video bang-motion: gerbang terukur + laporan untuk mata.
// Pemakaian: node scripts/review.mjs <video> [opsi]; lihat scripts/review/args.mjs.
//           node scripts/review.mjs --treatment TREATMENT.md [--json] (pemeriksa treatment, v1.22).
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, HELP } from './review/args.mjs';
import { ffprobeInfo, grayFrames, loadDefaults, ReviewError } from './review/ffmpeg.mjs';
import { sceneCuts, chapterBounds } from './review/chapters.mjs';
import { videoHealthGates } from './review/gates-video.mjs';
import { audioGates } from './review/gates-audio.mjs';
import { analyzeMotion, cameraGate, rhythmGate, analysisSize, ANALYSIS_FPS } from './review/motion.mjs';
import { htmlGates } from './review/gates-html.mjs';
import { parseTreatment, treatmentGates } from './review/treatment.mjs';
import {
  exitCodeFor, renderReport, writeContactSheet, consoleSummary, treatmentSummary,
} from './review/report.mjs';

const OUTPUTS = ['REVIEW.md', 'review.json', 'contact-sheet.jpg'];

/** Hapus keluaran run sebelumnya (hanya tiga berkas ini) agar run yang gagal tidak terbaca sebagai hasil terbaru. */
function removeStaleOutputs(outDir) {
  for (const f of OUTPUTS) {
    const p = path.join(outDir, f);
    let st;
    try { st = fs.lstatSync(p); } catch { continue; }
    if (st.isFile() || st.isSymbolicLink()) fs.rmSync(p, { force: true });
  }
}

/** Mode --treatment: baca, periksa T0–T8, cetak. Tidak menulis berkas apa pun. */
function reviewTreatment(file, cfg, asJson) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch {
    throw new ReviewError(`Berkas treatment tidak bisa dibaca: ${file}`);
  }
  const t = parseTreatment(text);
  const gates = treatmentGates(t, cfg);
  const exit = exitCodeFor(gates);
  if (asJson) {
    console.log(JSON.stringify({ file: path.basename(file), mode: 'treatment', chapters: t.chapters, gates, exit }, null, 2));
  } else console.log(treatmentSummary(gates, t.chapters));
  return exit;
}

async function main(argv) {
  const o = parseArgs(argv);
  if (o.help) { console.log(HELP); return 0; }
  const cfg = loadDefaults();
  if (o.treatment != null) return reviewTreatment(o.treatment, cfg, o.json);
  removeStaleOutputs(o.out);

  let html = null;
  if (o.html != null) {
    try { html = fs.readFileSync(o.html, 'utf8'); } catch {
      throw new ReviewError(`Berkas HTML tidak bisa dibaca: ${o.html}`);
    }
  }

  const info = await ffprobeInfo(o.video);
  const cuts = await sceneCuts(o.video, cfg);
  const chapters = chapterBounds(info.duration, cuts, o.chapters, cfg);

  const { gates: video, holdSeconds } = await videoHealthGates(o.video, info, chapters, cfg, {
    endHoldMax: o.endHoldMax ?? undefined, expect: o.expect,
  });

  const { w, h } = analysisSize(info.width, info.height);
  const frames = await grayFrames(o.video, { fps: ANALYSIS_FPS, w, h });
  const { pairs } = analyzeMotion(frames, w, h, ANALYSIS_FPS, cuts);
  const camera = cameraGate(pairs, chapters, cfg, {
    cameraOff: o.cameraOff, holdSeconds, duration: info.duration,
  }).gate;
  const rhythm = rhythmGate(pairs, cuts, info.duration, cfg);

  const audio = await audioGates(o.video, info, { mode: o.audio, allowSilence: o.allowSilence }, cfg);
  const page = html != null ? htmlGates(html, cfg) : [];
  const gates = [...video, camera, rhythm, ...audio, ...page];

  fs.mkdirSync(o.out, { recursive: true });
  // Contact sheet gagal tidak membatalkan hasil gerbang: dicatat di laporan, exit tetap dari gerbang.
  let sheet = null;
  let sheetError = null;
  try {
    sheet = await writeContactSheet(o.video, chapters, o.out);
  } catch (err) {
    sheetError = String(err?.message ?? err).split('\n')[0];
  }
  const { markdown, json } = renderReport({
    file: path.basename(o.video), info, gates, chapters,
    sheet: sheet ? path.basename(sheet.path) : null, frames: sheet ? sheet.frames : 0,
    sheetChapters: sheet ? sheet.chapters : null, sheetError, changes: o.changes,
  });
  fs.writeFileSync(path.join(o.out, 'REVIEW.md'), markdown);
  fs.writeFileSync(path.join(o.out, 'review.json'), `${JSON.stringify(json, null, 2)}\n`);

  if (o.json) console.log(JSON.stringify(json, null, 2));
  else console.log(`${consoleSummary(gates)}\nLaporan: ${path.join(o.out, 'REVIEW.md')}`);
  return exitCodeFor(gates);
}

main(process.argv.slice(2)).then(
  (code) => { process.exitCode = code; },
  (err) => {
    const msg = err instanceof ReviewError ? err.message : `Kesalahan tak terduga: ${err?.message ?? err}`;
    console.error(msg.split('\n')[0]);
    process.exitCode = 2;
  },
);
