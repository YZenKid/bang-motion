#!/usr/bin/env node
// Review video bang-motion: gerbang terukur + laporan untuk mata.
// Pemakaian: node scripts/review.mjs <video> [opsi]; lihat scripts/review/args.mjs.
//           node scripts/review.mjs --treatment TREATMENT.md [--json] (pemeriksa treatment, v1.22).
//           node scripts/review.mjs <video> --treatment TREATMENT.md [opsi] (v1.23: bab dan hening dari cue map).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs, HELP } from './review/args.mjs';
import { ffprobeInfo, grayFrames, loadDefaults, ReviewError } from './review/ffmpeg.mjs';
import { sceneCuts, chapterBounds } from './review/chapters.mjs';
import { videoHealthGates } from './review/gates-video.mjs';
import { audioGates, isSilentAudio, fitCues, SOUND_KINDS, fmt as fmt1 } from './review/gates-audio.mjs';
import { analyzeMotion, cameraGate, rhythmGate, analysisSize, ANALYSIS_FPS } from './review/motion.mjs';
import { htmlGates } from './review/gates-html.mjs';
import { domGate } from './review/gates-dom.mjs';
import { parseTreatment, treatmentGates, parseCueMap } from './review/treatment.mjs';
import { extractFingerprint } from './review/fingerprint.mjs';
import { readLedger, appendEntry } from './review/ledger.mjs';
import { readSeries, readBrief, validateBrief, seriesGates, seriesNotes } from './review/series.mjs';
import {
  exitCodeFor, renderReport, writeContactSheet, consoleSummary, treatmentSummary, seriesLines, emptyHistoryWarning,
  atomicWriteFile,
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

const SERIES_TITLES = { G7: 'Variasi antar-episode', S1: 'Deklarasi episode', S2: 'Deklarasi ↔ terukur' };
const firstLine = (err) => String(err?.message ?? err).split('\n')[0];

/** Versi alat untuk entri ledger, dari manifest plugin; tidak terbaca → "unknown". */
function toolVersion() {
  try {
    const m = JSON.parse(fs.readFileSync(new URL('../.claude-plugin/plugin.json', import.meta.url), 'utf8'));
    return typeof m.version === 'string' ? m.version : 'unknown';
  } catch { return 'unknown'; }
}

function sha256File(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    fs.createReadStream(file).on('error', (err) => reject(new ReviewError(`Video tidak bisa dibaca untuk sha256: ${err.code ?? err.message}`)))
      .on('data', (d) => h.update(d)).on('end', () => resolve(h.digest('hex')));
  });
}

/**
 * Mode seri, bagian baca (sebelum analisis mahal dan sebelum menulis apa pun): folder harus ada,
 * rantai LEDGER.json utuh (putus → LedgerError exit 2), SERIES.json dan brief terbaca.
 */
function readSeriesContext(o) {
  let st;
  try { st = fs.statSync(o.series); } catch { st = null; }
  if (!st || !st.isDirectory()) throw new ReviewError(`folder seri tidak ada: ${o.series} (buat foldernya dulu; review tidak pernah membuatnya)`);
  const { entries } = readLedger(o.series);
  const { series, sha256, problems } = readSeries(o.series);
  // Dibaca juga tanpa SERIES.json: ./episode.brief.json yang rusak menghentikan review (exit 2) walau
  // deklarasinya tidak dipakai; disengaja, berkas rusak di folder kerja tidak boleh diam-diam diabaikan.
  const brief = readBrief(o.brief);
  const briefProblems = series != null && brief != null ? validateBrief(brief, series, o.episode) : [];
  return { entries, series, seriesSha256: sha256, seriesProblems: problems, brief, briefProblems };
}

/** Catatan "ambang diubah" mode seri: seriesNotes + jumlah versi SERIES.json di ledger (≥ 2). */
function seriesChangeNotes(ctx, episode, cfg) {
  const notes = seriesNotes({
    entries: ctx.entries, episode, seriesSha256: ctx.seriesSha256, series: ctx.series, lastN: cfg.g7.lastN,
  });
  const versions = new Set(ctx.entries.map((e) => e?.seriesSha256 ?? null).filter((x) => x !== null));
  // Run ini dihitung bila hash-nya belum ada di ledger; disebut eksplisit karena entrinya bisa gagal ditulis.
  const own = ctx.seriesSha256 && !versions.has(ctx.seriesSha256);
  if (own) versions.add(ctx.seriesSha256);
  if (versions.size >= 2) notes.push(`SERIES.json punya ${versions.size} versi di ledger${own ? ' (termasuk run ini)' : ''}`);
  return notes;
}

function readTreatment(file) {
  try { return parseTreatment(fs.readFileSync(file, 'utf8')); } catch {
    throw new ReviewError(`Berkas treatment tidak bisa dibaca: ${file}`);
  }
}

const secs = (n) => String(Math.round(n * 100) / 100);

/**
 * Video + --treatment (v1.23): bab dan hening yang diizinkan diturunkan dari TREATMENT.md dan dicatat.
 * - Bab: --chapters eksplisit menang (Bab: treatment dicatat sebagai tidak dipakai); selain itu Bab:
 *   treatment dipotong ke durasi video (bab yang mulai ≥ durasi dibuang, satu PERINGATAN).
 * - Hening: hanya baris `hening` cue map dengan rentang EKSPLISIT (`a-b`) yang muat di durasi ditambahkan ke
 *   --allow-silence (ikut aturan 20 %). Baris titik (akhir diturunkan) tetap dinilai A6 tetapi tidak melebarkan izin.
 * - Cue yang mulai ≥ durasi dilewati (nomor barisnya dilaporkan); A6/A7 hanya menilai yang muat.
 * - Geser: batas Bab: treatment (> 0, di dalam durasi) yang jaraknya ke potongan scdet terdekat
 *   > chapters.treatmentDriftSec → satu PERINGATAN (bukan gerbang, tidak mengubah kode keluar).
 */
function treatmentPlan(t, duration, o, cfg, cuts, hasAudio = false) {
  const changes = [];
  const warnings = [];
  let chapters = null;
  if (t.chapters?.length) {
    if (o.chapters) changes.push(`Bab TREATMENT.md ${t.chapters.join(',')} tidak dipakai (--chapters eksplisit menang)`);
    else {
      const kept = t.chapters.filter((c) => c < duration);
      const dropped = t.chapters.filter((c) => c >= duration);
      if (dropped.length) {
        warnings.push(`bab TREATMENT.md yang mulai di ${dropped.join(', ')} dtk melewati durasi video (${fmt1(duration)} dtk): bab dipotong ke durasi`);
      }
      chapters = kept;
      changes.push(`--chapters dari TREATMENT.md ${kept.join(',')}`);
      const tol = cfg.chapters.treatmentDriftSec;
      const drift = kept.filter((b) => b > 0).map((b) => {
        const near = cuts.reduce((best, c) => (best == null || Math.abs(c - b) < Math.abs(best - b) ? c : best), null);
        return { b, near };
      }).filter(({ b, near }) => near == null || Math.abs(near - b) > tol);
      if (drift.length) {
        const parts = drift.map(({ b, near }) => (near == null
          ? `${b} dtk (scdet tanpa potongan)`
          : `${b} dtk (potongan scdet terdekat ${fmt1(near)} dtk, selisih ${fmt1(Math.abs(near - b))} dtk)`));
        warnings.push(`bab TREATMENT.md di ${parts.join('; ')} bergeser > ${fmt1(tol)} dtk dari potongan adegan scdet: samakan Bab: dengan video atau pakai --chapters`);
      }
    }
  }
  const { cues } = parseCueMap(t, undefined, cfg);
  if (t.sound === 'bisu' && hasAudio) {
    warnings.push('Suara: bisu di treatment, tetapi video punya audio');
  }
  const { cues: fit, skipped } = fitCues(cues, duration);
  const hening = fit.filter((c) => c.kind === 'hening' && c.explicitEnd && c.end > c.start).map((c) => [c.start, c.end]);
  if (hening.length) changes.push(`--allow-silence dari cue map ${hening.map(([a, b]) => `${secs(a)}-${secs(b)}`).join(',')}`);
  return {
    chapters, changes, warnings, cues, skipped,
    allowSilence: [...o.allowSilence, ...hening],
    soundPromised: t.sound === 'ada' || (t.sound !== 'bisu' && cues.some((c) => SOUND_KINDS.has(c.kind))),
  };
}

/** Mode --treatment: baca, periksa T0–T10, cetak. Tidak menulis berkas apa pun. */
function reviewTreatment(file, cfg, asJson) {
  const t = readTreatment(file);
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
  if (o.treatment != null && o.video == null) return reviewTreatment(o.treatment, cfg, o.json);
  removeStaleOutputs(o.out);
  // Mode seri dibaca lebih dulu: ledger yang rantainya putus menghentikan review sebelum
  // analisis mahal dan sebelum menulis apa pun (exit 2, keluaran lama sudah dihapus di atas).
  const ctx = o.series != null ? readSeriesContext(o) : null;

  let html = null;
  if (o.html != null) {
    try { html = fs.readFileSync(o.html, 'utf8'); } catch {
      throw new ReviewError(`Berkas HTML tidak bisa dibaca: ${o.html}`);
    }
  }

  const treatment = o.treatment != null ? readTreatment(o.treatment) : null;

  const info = await ffprobeInfo(o.video);
  const cuts = await sceneCuts(o.video, cfg);
  const plan = treatment ? treatmentPlan(treatment, info.duration, o, cfg, cuts, info.hasAudio) : null;
  const chapters = chapterBounds(info.duration, cuts, o.chapters ?? plan?.chapters ?? null, cfg);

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

  // Kurva loudness dari lintasan ebur128 gerbang A dipakai ulang untuk sidik jari (tanpa decode kedua). Dengan
  // --audio none gerbang A tidak jalan: sidik jari men-decode audio sendiri dan keputusan "senyap"
  // tidak tersedia, jadi loudness trek yang sangat pelan bergantung pada flag (yang sudah dicatat di
  // "ambang diubah").
  let loud;
  let integrated = null;
  const audio = await audioGates(o.video, info, {
    mode: o.audio, allowSilence: plan ? plan.allowSilence : o.allowSilence,
    cues: plan ? plan.cues : [], turn: treatment?.turn ?? null,
    onLoudness: (frames, I) => { loud = frames; integrated = I; },
  }, cfg);
  // L2 (opsional) hanya dengan --html: browser dijalankan sekali, berurutan, sesudah gerbang lain; tanpa
  // puppeteer/Chromium → NA. Tanpa --html tidak ada baris L2 sama sekali.
  const page = html != null ? [...htmlGates(html, cfg), await domGate(o.html, chapters, info.duration, cfg)] : [];

  // Sidik jari selalu diekstrak (review.json.fingerprint). Gagal → hasil gerbang tetap, sidik jari
  // null, catatan di TIDAK DIUKUR, gerbang seri NA, dan tidak ada entri ledger.
  // Trek yang menurut gerbang A senyap → loudness null (keputusan "senyap" yang sama).
  let fingerprint = null;
  let fingerprintError = null;
  try {
    fingerprint = await extractFingerprint(o.video, info, chapters, cuts, pairs, cfg, {
      loud: (isSilentAudio(audio) || !info.hasAudio) ? null : loud,
    });
  } catch (err) {
    fingerprintError = firstLine(err);
  }

  let series = [];
  let seriesInfo = null;
  const changes = [...o.changes, ...(plan ? plan.changes : [])];
  if (ctx) {
    if (fingerprint) {
      series = seriesGates({
        fingerprint, entries: ctx.entries, episode: o.episode, series: ctx.series,
        seriesSha256: ctx.seriesSha256, brief: ctx.brief, cfg,
        loud: (isSilentAudio(audio) || !info.hasAudio) ? null : loud, integrated,
      });
    } else {
      const v = `sidik jari gagal diekstrak: ${fingerprintError}`;
      series = Object.entries(SERIES_TITLES).map(([id, title]) => ({ id, title, status: 'NA', value: v, advice: '' }));
    }
    changes.push(...seriesChangeNotes(ctx, o.episode, cfg));
    const warn = emptyHistoryWarning(o.episode, ctx.entries.length);
    seriesInfo = {
      dir: o.series, episode: o.episode, historyCount: ctx.entries.length, seriesPresent: ctx.series != null,
      seriesSha256: ctx.seriesSha256, problems: [...ctx.seriesProblems, ...ctx.briefProblems],
      ledger: null,
      ledgerError: fingerprint ? 'status ledger belum dipastikan' : `sidik jari gagal diekstrak: ${fingerprintError}`,
      revision: null, warnings: warn ? [warn] : [],
    };
  } else {
    series = seriesGates({ fingerprint, entries: null, episode: null, series: null, seriesSha256: null, brief: null, cfg });
  }
  const gates = [...video, camera, rhythm, ...audio, ...page, ...series, ...(treatment ? treatmentGates(treatment, cfg) : [])];

  fs.mkdirSync(o.out, { recursive: true });
  // Contact sheet gagal tidak membatalkan hasil gerbang: dicatat di laporan, exit tetap dari gerbang.
  let sheet = null;
  let sheetError = null;
  try {
    sheet = await writeContactSheet(o.video, chapters, o.out);
  } catch (err) {
    sheetError = firstLine(err);
  }
  // Kode akhir dihitung SEKALI dan dipakai di REVIEW.md, review.json, konsol/--json dan proses.
  // Mode seri: sidik jari gagal atau ledger tidak ditulis → 2 (episode tak tercatat = tidak diukur penuh),
  // juga bila gerbang FAIL.
  const final = { exit: exitCodeFor(gates), reason: '' };
  const fail2 = (reason) => { final.exit = 2; final.reason = reason; };
  if (ctx && !fingerprint) fail2(`sidik jari gagal diekstrak (${fingerprintError}), ledger tidak ditulis`);
  const write = () => {
    const { markdown, json } = renderReport({
      file: path.basename(o.video), info, gates, chapters,
      sheet: sheet ? path.basename(sheet.path) : null, frames: sheet ? sheet.frames : 0,
      sheetChapters: sheet ? sheet.chapters : null, sheetError, changes,
      fingerprint, fingerprintError, series: seriesInfo, exit: final.exit, exitReason: final.reason,
      warnings: plan ? plan.warnings : [], cueSkipped: plan ? plan.skipped : [], soundPromised: plan ? plan.soundPromised : false,
    });
    atomicWriteFile(path.join(o.out, 'REVIEW.md'), markdown);
    atomicWriteFile(path.join(o.out, 'review.json'), `${JSON.stringify(json, null, 2)}\n`);
    return json;
  };
  let json;
  if (ctx && fingerprint) {
    // Laporan ditulis dulu dengan status pesimis (exit 2, "status ledger belum dipastikan"), baru entri
    // ditambahkan, lalu laporan ditulis ulang dengan hasilnya: proses yang mati di antaranya tidak
    // meninggalkan laporan yang mengaku lulus atau mengaku entri sudah tercatat.
    const gatesExit = final.exit;
    fail2('status ledger belum dipastikan');
    write();
    try {
      const { appended, entry } = appendEntry(o.series, {
        episode: o.episode,
        tool: { name: 'bang-motion-review', version: toolVersion() },
        video: {
          name: path.basename(o.video), sha256: await sha256File(o.video),
          duration: info.duration, width: info.width, height: info.height,
        },
        seriesSha256: ctx.seriesSha256,
        // Deklarasi hanya dicatat bila SERIES.json ada; tanpa itu bukan mode seri penuh.
        declared: ctx.series != null && ctx.brief && typeof ctx.brief === 'object' && !Array.isArray(ctx.brief)
          && ctx.brief.declared && typeof ctx.brief.declared === 'object' && !Array.isArray(ctx.brief.declared)
          ? ctx.brief.declared : null,
        fingerprint,
        verdict: Object.fromEntries(gates.map((g) => [g.id, g.status])),
      });
      seriesInfo.ledger = appended ? `ditambah #${entry.seq}` : `tidak ditambah (sama dengan #${entry.seq})`;
      seriesInfo.ledgerError = null;
      seriesInfo.revision = entry.revision;
      final.exit = gatesExit;
      final.reason = '';
    } catch (err) {
      seriesInfo.ledgerError = firstLine(err);
      fail2('ledger tidak ditulis');
    }
  }
  json = write();

  if (o.json) console.log(JSON.stringify(json, null, 2));
  else {
    const extra = seriesInfo ? `${seriesLines(seriesInfo).join('\n')}\n` : '';
    console.log(`${consoleSummary(gates, final)}\n${extra}Laporan: ${path.join(o.out, 'REVIEW.md')}`);
  }
  if (final.exit === 2) {
    const why = seriesInfo?.ledgerError && fingerprint
      ? `LEDGER.json tidak ditulis: ${seriesInfo.ledgerError.replace(/^LEDGER\.json tidak bisa ditulis: /, '')}`
      : `sidik jari gagal diekstrak: ${fingerprintError}; LEDGER.json tidak ditulis`;
    console.error(why);
  }
  return final.exit;
}

main(process.argv.slice(2)).then(
  (code) => { process.exitCode = code; },
  (err) => {
    const msg = err instanceof ReviewError ? err.message : `Kesalahan tak terduga: ${err?.message ?? err}`;
    console.error(msg.split('\n')[0]);
    process.exitCode = 2;
  },
);
