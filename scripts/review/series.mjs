// Mode seri (v1.22): SERIES.json, episode.brief.json, gerbang G7 (variasi antar-episode),
// S1 (deklarasi episode) dan S2 (deklarasi ↔ terukur).
//
// seriesGates murni: tanpa fs, tanpa jam, tidak mengubah masukan, tidak pernah melempar untuk
// masukan aneh (sidik jari null/versi lain, SERIES.json salah bentuk). readSeries/readBrief yang
// menyentuh berkas; JSON rusak → ReviewError exit 2. Rantai LEDGER.json TIDAK diverifikasi di
// sini (itu tugas CLI); `entries` diterima apa adanya.
//
// `entries === null` (atau undefined) berarti review dijalankan tanpa --series: G7/S1/S2 NA.
// `entries === []` berarti --series ada tetapi belum ada riwayat.
//
// Anti-curang: SERIES.json hanya boleh MENAIKKAN min-different-from-last; nilai di bawah
// cfg.g7.minDifferentFloor diganti lantai (dan disebut di value), nilai tak valid diabaikan
// (dipakai cfg.g7.minDifferent) dan membuat S1 FAIL. `identity` boleh mengeluarkan dimensi
// (itu identitas yang dinyatakan), tetapi dimensi yang dikeluarkan selalu disebut di value,
// dan bila semua aspek identitas hasilnya NA dengan alasan, bukan PASS.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ReviewError } from './ffmpeg.mjs';
import { gate } from './gate.mjs';
import { fingerprintDistance } from './fingerprint.mjs';
import { history } from './ledger.mjs';
import { findDips } from './gates-audio.mjs';

export const SERIES_FILE = 'SERIES.json';

/**
 * Kunci simbol untuk SERIES.json yang ADA tetapi isinya bukan objek (null, 0, false, "", [],
 * string). readSeries membungkusnya menjadi `{[INVALID_SERIES]: isi}` supaya tetap dianggap
 * "ada tapi tidak sah" (S1 FAIL), tidak pernah jatuh diam-diam ke mode biasa. Hanya berkas
 * yang benar-benar tidak ada (ENOENT) berarti "tanpa seri".
 */
export const INVALID_SERIES = Symbol('invalid SERIES.json');

/** Dimensi terukur → aspek SERIES.json (keputusan rencana v1.22). */
export const DIM_ASPECT = Object.freeze({
  shots: 'transition-set',
  energy: 'pacing-curve',
  camera: 'camera-signature',
  palette: 'palette',
  layout: 'grid',
  loudness: 'sound-shape',
});
const DIMS = Object.keys(DIM_ASPECT);

/** Saran yang bisa dikerjakan per dimensi yang terlalu mirip. */
const DIM_ADVICE = {
  shots: 'ubah ritme potong: variasikan panjang shot (sisipkan potongan cepat < 2 dtk dan satu shot panjang)',
  energy: 'ubah kurva tempo: pindahkan puncak gerak ke bab lain atau buat dua puncak dengan napas di antaranya',
  camera: 'ganti jalur kamera: tambah sapuan/zoom berarah di bab yang kini diam atau hanya bernapas',
  palette: 'ganti palet: warna dominan tiap bab jangan sama dengan episode sebelumnya',
  layout: 'ubah tata letak bab: komposisi frame awal bab (posisi judul/objek/kartu) jangan sama',
  loudness: 'ubah bentuk suara: kurva loudness berbeda (mis. hening lalu masuk, atau musik memimpin)',
};
const MAX_ADVICE = 3;

const SERIES_KEYS = ['identity', 'variable', 'min-different-from-last'];
const BRIEF_KEYS = ['episode', 'declared', 'chapters'];
const PLACEHOLDERS = new Set(['', 'tbd', '-', '—', '…', '...', 'isi', '?', 'todo', 'n/a']);

const EPS = 1e-9; // toleransi pembulatan floating point untuk perbandingan rasio

const TITLES = { G7: 'Variasi antar-episode', S1: 'Deklarasi episode', S2: 'Deklarasi ↔ terukur' };

const fixed2 = (n) => n.toFixed(2).replace('.', ',');
/** Jarak/ambang G7: tiga desimal bila < 0,1 (0,0052 tidak tercetak "0,01 ≤ 0,01"). */
const fixedDist = (n) => (Math.abs(n) < 0.1 ? n.toFixed(3) : n.toFixed(2)).replace('.', ',');
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isPlaceholder = (v) => typeof v !== 'string' || PLACEHOLDERS.has(v.trim().toLowerCase()) || /^<.*>$/.test(v.trim());
const norm = (v) => (typeof v === 'string' ? v.trim().toLowerCase().replace(/\s+/g, ' ') : v);
const na = (id, value) => ({ id, title: TITLES[id], status: 'NA', value, advice: '' });
const isNonNegInt = (v) => Number.isInteger(v) && v >= 0;

// --- Berkas --------------------------------------------------------------------------------

function readJson(file, label) {
  let buf;
  try {
    buf = fs.readFileSync(file);
  } catch (err) {
    if (err?.code === 'ENOENT') return null;
    throw new ReviewError(`${label} tidak bisa dibaca (${err?.code ?? err?.message}): periksa izin berkas ${file}`);
  }
  const text = buf.toString('utf8').replace(/^﻿/, '');
  try {
    return { value: JSON.parse(text), buf };
  } catch (err) {
    throw new ReviewError(`${label} rusak (JSON tidak valid: ${String(err.message).split('\n')[0].slice(0, 120)}): perbaiki ${file}`);
  }
}

/** SERIES.json di folder seri. Tidak ada → series null (mode "berbeda dari sebelumnya"). */
export function readSeries(dir) {
  const r = readJson(path.join(dir, SERIES_FILE), SERIES_FILE);
  if (!r) return { series: null, sha256: null, problems: [] };
  const series = isPlainObject(r.value) ? r.value : { [INVALID_SERIES]: r.value };
  return {
    series,
    sha256: crypto.createHash('sha256').update(r.buf).digest('hex'),
    problems: validateSeries(r.value),
  };
}

/** episode.brief.json; tidak ada → null. */
export function readBrief(file) {
  const r = readJson(file, 'episode.brief.json');
  return r ? r.value : null;
}

// --- Validasi ------------------------------------------------------------------------------

export function validateSeries(s) {
  if (!isPlainObject(s) || Object.hasOwn(s, INVALID_SERIES)) {
    const raw = isPlainObject(s) ? s[INVALID_SERIES] : s;
    return [`SERIES.json harus objek JSON {"identity", "variable", "min-different-from-last"} (isinya: ${JSON.stringify(raw ?? null).slice(0, 40)})`];
  }
  const problems = [];
  for (const k of Object.keys(s)) {
    if (!SERIES_KEYS.includes(k)) problems.push(`SERIES.json: kunci tak dikenal "${k}" (yang boleh: ${SERIES_KEYS.join(', ')})`);
  }
  if ('identity' in s) {
    if (!Array.isArray(s.identity) || s.identity.some((x) => typeof x !== 'string' || !x.trim())) {
      problems.push('SERIES.json: "identity" harus array nama aspek (string)');
    }
  }
  if ('variable' in s) {
    if (!isPlainObject(s.variable)) {
      problems.push('SERIES.json: "variable" harus objek nama-aspek → daftar nilai (array string, boleh kosong)');
    } else {
      for (const [k, list] of Object.entries(s.variable)) {
        if (!Array.isArray(list) || list.some((x) => typeof x !== 'string' || isPlaceholder(x))) {
          problems.push(`SERIES.json: variable "${k}" harus array string terisi (kosong = bebas)`);
        }
      }
      if (Array.isArray(s.identity)) {
        for (const a of s.identity) {
          if (Object.hasOwn(s.variable, a)) problems.push(`SERIES.json: aspek "${a}" ada di identity dan variable sekaligus`);
        }
      }
    }
  }
  if ('min-different-from-last' in s && !isNonNegInt(s['min-different-from-last'])) {
    problems.push('SERIES.json: "min-different-from-last" harus bilangan bulat ≥ 0');
  }
  return problems;
}

/** Aspek `variable` SERIES.json (yang sah) yang tidak ada di brief.declared; [] bila tidak berlaku. */
function missingAspects(brief, series) {
  if (!isPlainObject(brief?.declared) || validateSeries(series).length || !isPlainObject(series.variable)) return [];
  return Object.keys(series.variable).filter((k) => !Object.hasOwn(brief.declared, k));
}

export function validateBrief(brief, series, episode) {
  if (!isPlainObject(brief)) return ['episode.brief.json harus objek JSON {"episode", "declared", "chapters"?}'];
  const problems = [];
  for (const k of Object.keys(brief)) {
    if (!BRIEF_KEYS.includes(k)) problems.push(`episode.brief.json: kunci tak dikenal "${k}" (yang boleh: ${BRIEF_KEYS.join(', ')})`);
  }
  if (brief.episode !== episode) {
    problems.push(`episode.brief.json: "episode" ${JSON.stringify(brief.episode ?? null)} ≠ --episode ${episode}`);
  }
  if (!isPlainObject(brief.declared)) {
    problems.push('episode.brief.json: "declared" harus objek aspek → nilai');
  } else {
    const variable = isPlainObject(series?.variable) ? series.variable : {};
    const keys = Object.keys(brief.declared);
    if (!keys.length) problems.push('episode.brief.json: "declared" kosong: deklarasikan nilai tiap aspek variable SERIES.json');
    // Anti-curang: S1 membandingkan aspek yang dideklarasikan di kedua episode, jadi deklarasi
    // yang dikurangi akan menurunkan syaratnya. Dengan SERIES.json sah, SEMUA aspek variable wajib.
    const missing = missingAspects(brief, series);
    if (keys.length && missing.length) {
      problems.push(`declared belum mengisi aspek variable: ${missing.join(', ')} (semua aspek variable SERIES.json wajib dideklarasikan)`);
    }
    for (const k of keys) {
      const v = brief.declared[k];
      if (!Object.hasOwn(variable, k)) {
        problems.push(`declared "${k}" bukan aspek variable di SERIES.json`);
      } else if (isPlaceholder(v)) {
        problems.push(`declared "${k}" belum diisi (${JSON.stringify(v ?? null)})`);
      } else if (Array.isArray(variable[k]) && variable[k].length && !variable[k].some((x) => norm(x) === norm(v))) {
        problems.push(`declared "${k}" = "${v}" tidak ada di daftar SERIES.json (${variable[k].join(', ')})`);
      }
    }
  }
  if ('chapters' in brief) {
    const c = brief.chapters;
    const ok = Array.isArray(c) && c.length > 0 && c.every((x) => Number.isFinite(x)) && c[0] === 0
      && c.every((x, i) => i === 0 || x > c[i - 1]);
    if (!ok) problems.push('episode.brief.json: "chapters" harus array angka detik, mulai 0, naik');
  }
  return problems;
}

// --- Pembantu ambang -----------------------------------------------------------------------

/** minDiff efektif dan catatan untuk value. */
function minDifferent(series, cfg) {
  const g7 = cfg.g7;
  if (series == null) return { minDiff: g7.minDifferent, note: '' };
  const req = isPlainObject(series) ? series['min-different-from-last'] : undefined;
  if (!isNonNegInt(req)) return { minDiff: Math.max(g7.minDifferentFloor, g7.minDifferent), note: '' };
  if (req < g7.minDifferentFloor) {
    return {
      minDiff: g7.minDifferentFloor,
      note: `SERIES.json meminta ${req} < batas bawah ${g7.minDifferentFloor}: dipakai ${g7.minDifferentFloor}`,
    };
  }
  return { minDiff: req, note: '' };
}

function identitySet(series) {
  return isPlainObject(series) && Array.isArray(series.identity)
    ? new Set(series.identity.filter((x) => typeof x === 'string'))
    : new Set();
}

const isNumArray = (a) => Array.isArray(a) && a.length > 0 && a.every((x) => Number.isFinite(x));
const isHashArray = (a) => Array.isArray(a) && a.length > 0 && a.every((x) => typeof x === 'string' && /^[0-9a-f]{16}$/i.test(x));

/** Sidik jari v1 dengan keenam kunci; tiap dimensi null atau berbentuk benar. */
function comparable(f) {
  if (!isPlainObject(f) || f.v !== 1) return false;
  return DIMS.every((d) => Object.hasOwn(f, d)
    && (f[d] === null || (d === 'layout' ? isHashArray(f[d]) : isNumArray(f[d]))));
}

// --- Catatan seri (juga untuk "ambang diubah" di CLI) --------------------------------------

/**
 * Catatan yang harus terlihat (tidak menggagalkan sendiri) tentang perubahan mode seri.
 * Substring stabil yang bisa dipakai CLI:
 *   "SERIES.json berubah sejak <ep> (revisi N)" — sha256 sekarang berbeda dari entri pembanding
 *     tertua yang berbeda: entri terbaru tiap episode lain di jendela G7 (lastN) dan revisi
 *     pertama episode ini sendiri (jadi tetap muncul di putaran perbaikan dan episode berikutnya);
 *   "SERIES.json hilang/kosong sejak <ep> (revisi N)" — sekarang tanpa SERIES.json padahal ada
 *     entri sebelumnya yang direkam dalam mode seri (seriesSha256 atau declared tidak null);
 *   "episode <ep> sudah ada (revisi N); dibandingkan hanya dengan episode lain" — id episode
 *     dipakai ulang padahal bukan episode terbaru di ledger.
 * @returns {string[]}
 */
export function seriesNotes({ entries, episode, seriesSha256 = null, series = null, lastN = 3 }) {
  if (!Array.isArray(entries) || !entries.length) return [];
  const notes = [];
  const sha = seriesSha256 ?? null;
  const own = entries.filter((e) => e?.episode === episode);
  const refs = [...history(entries, episode, lastN), ...(own.length ? [own[0]] : [])]
    .sort((a, b) => a.seq - b.seq);
  const changed = refs.find((e) => (e.seriesSha256 ?? null) !== sha);
  const rev = (e) => `${e.episode} (revisi ${e.revision ?? '?'})`;
  if (series == null) {
    const seriesMode = entries.filter((e) => e && ((e.seriesSha256 ?? null) !== null || (e.declared ?? null) !== null));
    if (seriesMode.length) notes.push(`SERIES.json hilang/kosong sejak ${rev(seriesMode[seriesMode.length - 1])}: mode seri dimatikan`);
  }
  if (changed && (changed.seriesSha256 ?? null) === null && sha !== null) {
    notes.push(`SERIES.json mulai dipakai sejak ${episode}; ${rev(changed)} direkam tanpa SERIES.json`);
  } else if (changed) notes.push(`SERIES.json berubah sejak ${rev(changed)}`);
  if (own.length && entries[entries.length - 1]?.episode !== episode) {
    notes.push(`episode ${episode} sudah ada (revisi ${own[own.length - 1].revision ?? own.length}); dibandingkan hanya dengan episode lain`);
  }
  return notes;
}

// --- G7 ------------------------------------------------------------------------------------

function gateG7({ fingerprint, entries, episode, series, seriesSha256, cfg }) {
  const notes = seriesNotes({ entries, episode, seriesSha256, series, lastN: cfg.g7.lastN });
  const { minDiff, note } = minDifferent(series, cfg);
  if (note) notes.push(note);
  const withNotes = (s) => [s, ...notes].join('; ');

  const identity = identitySet(series);
  const byIdentity = DIMS.filter((d) => identity.has(DIM_ASPECT[d]));
  const disabled = DIMS.filter((d) => !byIdentity.includes(d) && cfg.g7.dims?.[d]?.enabled === false);
  const dims = DIMS.filter((d) => !byIdentity.includes(d) && !disabled.includes(d));
  if (byIdentity.length) notes.push(`identitas seri: ${byIdentity.join(', ')} (tidak dibandingkan)`);
  if (disabled.length) notes.push(`dimati di defaults: ${disabled.join(', ')}`);

  if (byIdentity.length === DIMS.length) {
    return na('G7', withNotes('tidak dibandingkan: semua aspek adalah identitas seri (SERIES.json identity memuat keenam aspek terukur)'));
  }
  if (!dims.length) return na('G7', withNotes('tidak dibandingkan: semua dimensi dimatikan'));

  const hist = history(entries, episode, cfg.g7.lastN);
  if (!hist.length) return na('G7', withNotes('belum ada riwayat (episode pertama)'));
  if (!comparable(fingerprint)) return na('G7', withNotes('sidik jari episode ini tidak terbaca: tidak dibandingkan'));

  const rows = [];
  const skipped = [];
  for (const e of hist) {
    if (!comparable(e?.fingerprint)) { skipped.push(`${e?.episode} (sidik jari tidak sebanding)`); continue; }
    let dist;
    try { dist = fingerprintDistance(fingerprint, e.fingerprint); } catch { dist = null; }
    if (!dist) { skipped.push(`${e.episode} (sidik jari tidak sebanding)`); continue; }
    const measured = dims.filter((d) => Number.isFinite(dist[d]));
    if (measured.length < 2) { skipped.push(`${e.episode} (kurang dari 2 dimensi terukur di kedua sisi)`); continue; }
    const similar = measured.filter((d) => dist[d] <= cfg.g7.dims[d].maxDistance);
    const need = Math.min(minDiff, measured.length);
    const different = measured.length - similar.length;
    rows.push({ episode: e.episode, measured, similar, need, different, dist, fail: different < need });
  }
  if (!rows.length) {
    const allVersion = skipped.every((s) => /tidak sebanding/.test(s));
    const why = allVersion
      ? 'sidik jari riwayat tidak sebanding (versi lain atau rusak)'
      : 'kurang dari 2 dimensi terukur di kedua sisi';
    return na('G7', withNotes(`tidak dibandingkan: ${why}: ${skipped.join(', ')}`));
  }

  const describe = (r) => {
    const sim = r.similar.map((d) => `${d} ${fixedDist(r.dist[d])} ≤ ${fixedDist(cfg.g7.dims[d].maxDistance)}`);
    return `${r.episode}: ${r.different}/${r.measured.length} berbeda (perlu ≥ ${r.need}`
      + `${sim.length ? `; mirip: ${sim.join(', ')}` : ''})`;
  };
  const failing = rows.filter((r) => r.fail);
  const parts = [(failing.length ? 'terlalu mirip: ' : '') + rows.map(describe).join(' · ')];
  if (skipped.length) parts.push(`dilewati: ${skipped.join(', ')}`);
  const value = [...parts, ...notes].join('; ');

  let advice = '';
  if (failing.length) {
    const dimsToChange = DIMS.filter((d) => failing.some((r) => r.similar.includes(d)));
    const items = dimsToChange.slice(0, MAX_ADVICE).map((d) => DIM_ADVICE[d]);
    const rest = dimsToChange.length - items.length;
    advice = `buat berbeda dari ${failing.map((r) => r.episode).join(', ')}: ${items.join('; ')}`
      + `${rest > 0 ? `; dan ${rest} lainnya (${dimsToChange.slice(MAX_ADVICE).join(', ')})` : ''}`;
  }
  return gate('G7', TITLES.G7, failing.length > 0, cfg, value, advice);
}

// --- S1 ------------------------------------------------------------------------------------

function gateS1({ entries, episode, series, seriesSha256, brief, cfg }) {
  const notes = seriesNotes({ entries, episode, seriesSha256, series, lastN: cfg.g7.lastN });
  if (series == null) {
    const lost = notes.find((n) => n.startsWith('SERIES.json hilang/kosong'));
    const base = 'tidak dibandingkan: tanpa SERIES.json (mode "berbeda dari sebelumnya")';
    if (!lost) return na('S1', [base, ...notes].join('; '));
    return gate('S1', TITLES.S1, true, cfg, notes.join('; '),
      'kembalikan SERIES.json seri ini (dari git) dan episode.brief.json; mode seri tidak boleh dimatikan dengan menghapus/mengosongkan SERIES.json');
  }
  const problems = validateSeries(series);
  let compared = '';
  if (brief == null) {
    problems.push('episode.brief.json tidak ada');
  } else {
    problems.push(...validateBrief(brief, series, episode));
    const prev = history(entries, episode, 1)[0];
    const variable = isPlainObject(series?.variable) ? series.variable : {};
    if (!prev) compared = 'tidak dibandingkan: belum ada episode sebelumnya';
    else if (!isPlainObject(prev.declared)) compared = `tidak dibandingkan: ${prev.episode} tanpa deklarasi`;
    if (prev && isPlainObject(prev.declared) && isPlainObject(brief.declared)) {
      // Anti-penyusutan: deklarasi episode sebelumnya adalah saksi aspek variable yang berlaku saat
      // itu. Aspek yang dulu dideklarasikan tidak boleh hilang dari SERIES.json, karena mengurangi
      // jumlah aspek yang wajib berbeda. Ledger tidak menyimpan angka min-different lama (hanya
      // sha256), jadi penurunan angka itu tidak dibedakan dari nilai yang memang baru — lihat seri.md.
      const removed = Object.keys(prev.declared).filter((k) => !Object.hasOwn(variable, k));
      for (const k of removed) {
        problems.push(`SERIES.json tidak lagi memuat aspek variable "${k}" yang dideklarasikan ${prev.episode}: syarat diturunkan`);
      }
      // Deklarasi parsial episode sebelumnya tidak boleh menyusutkan need. Kunci variable yang tidak
      // dideklarasikan di episode itu dihitung berbeda dan disebut di value, supaya tidak ada
      // kehilangan yang diam-diam menurunkan batas.
      const variableKeys = Object.keys(variable);
      const missingPrev = variableKeys.filter((k) => !Object.hasOwn(prev.declared, k));
      const shared = variableKeys.filter((k) => Object.hasOwn(prev.declared, k) && Object.hasOwn(brief.declared, k));
      const differ = shared.filter((k) => !isPlaceholder(brief.declared[k])
        && norm(brief.declared[k]) !== norm(prev.declared[k]));
      const different = differ.length + missingPrev.length;
      const need = Math.min(minDifferent(series, cfg).minDiff, variableKeys.length);
      const detail = missingPrev.length
        ? `${different}/${variableKeys.length} aspek (${missingPrev.length} tanpa deklarasi di ${prev.episode} dihitung berbeda: ${missingPrev.join(', ')})`
        : `${differ.length}/${shared.length} aspek bersama`;
      compared = shared.length || missingPrev.length
        ? `berbeda dari ${prev.episode} (${detail})`
        : `tidak dibandingkan: tidak ada aspek variable dibandingkan dengan ${prev.episode}`;
      if (different < need) {
        const same = shared.filter((k) => !differ.includes(k));
        problems.push(`deklarasi hanya ${different} kunci berbeda dari ${prev.episode} (perlu ≥ ${need}; sama: ${same.join(', ')})`);
      }
    }
  }
  const n = isPlainObject(brief?.declared) ? Object.keys(brief.declared).length : 0;
  const value = [problems.length ? problems.join('; ') : `${n} aspek dideklarasikan, sah${compared ? `; ${compared}` : ''}`,
    ...notes].join('; ');
  const missing = brief == null ? [] : missingAspects(brief, series);
  const advice = (missing.length ? `deklarasikan juga ${missing.join(', ')}; ` : '')
    + 'tulis/perbaiki episode.brief.json: {"episode": "<--episode>", "declared": {aspek: nilai dari daftar'
    + ' variable SERIES.json, semua aspek variable}}; ganti nilai yang sama dengan episode sebelumnya; jangan menyunting SERIES.json';
  return gate('S1', TITLES.S1, problems.length > 0, cfg, value, advice);
}

// --- S2 ------------------------------------------------------------------------------------

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

function smooth3(a) {
  return a.map((_, i) => {
    const w = a.slice(Math.max(0, i - 1), i + 2);
    return mean(w);
  });
}

function countPeaks(energy, s2) {
  const s = smooth3(energy);
  const th = s2.peakRatio * mean(s);
  const peaks = s
    .map((v, i) => ({ v, i }))
    .filter(({ v, i }) => v >= th && (i === 0 || v >= s[i - 1]) && (i === s.length - 1 || v > s[i + 1]))
    .sort((a, b) => b.v - a.v || a.i - b.i);
  const kept = [];
  for (const p of peaks) if (kept.every((k) => Math.abs(k.i - p.i) >= s2.peakGap)) kept.push(p);
  return kept.length;
}

/** {ok: boolean|null, text}; ok null = tidak terukur. */
function checkCamera(sig, camera, s2) {
  sig = norm(sig);
  if (!['push-in', 'lateral-sweep', 'cut-rhythm-only'].includes(sig)) return { ok: null, text: `camera-signature ${sig}: tidak terukur` };
  if (!isNumArray(camera) || camera.length < 2) return { ok: null, text: `camera-signature ${sig}: tidak terukur (kamera tidak terukur)` };
  const [sweep, zoom] = camera;
  const share = `sapuan ${fixed2(sweep)}, zoom ${fixed2(zoom)}`;
  if (sig === 'push-in') {
    return { ok: zoom >= s2.minSignatureShare && zoom >= sweep, text: `camera-signature push-in: ${share} (perlu zoom ≥ ${fixed2(s2.minSignatureShare)} dan ≥ sapuan)` };
  }
  if (sig === 'lateral-sweep') {
    return { ok: sweep >= s2.minSignatureShare && sweep >= zoom, text: `camera-signature lateral-sweep: ${share} (perlu sapuan ≥ ${fixed2(s2.minSignatureShare)} dan ≥ zoom)` };
  }
  return { ok: sweep + zoom < s2.cutOnlyMax, text: `camera-signature cut-rhythm-only: ${share} (perlu sapuan+zoom < ${fixed2(s2.cutOnlyMax)})` };
}

function checkPacing(curve, energy, s2) {
  curve = norm(curve);
  if (!['flat', 'rising', 'two-peaks'].includes(curve)) return { ok: null, text: `pacing-curve ${curve}: tidak terukur` };
  if (!isNumArray(energy) || energy.length < 6) return { ok: null, text: `pacing-curve ${curve}: tidak terukur (energi tidak terukur)` };
  if (curve === 'flat') {
    const m = mean(energy);
    const cv = m > 0 ? Math.sqrt(mean(energy.map((v) => (v - m) ** 2))) / m : Infinity;
    return { ok: cv < s2.flatCv, text: `pacing-curve flat: CV energi ${Number.isFinite(cv) ? fixed2(cv) : '∞'} (perlu < ${fixed2(s2.flatCv)})` };
  }
  if (curve === 'rising') {
    const head = mean(energy.slice(0, 3));
    const tail = mean(energy.slice(-3));
    if (!(head > 0) && !(tail > 0)) return { ok: null, text: 'pacing-curve rising: tidak terukur (energi awal dan akhir nol)' };
    const ok = tail >= s2.risingRatio * head - EPS;
    return { ok, text: `pacing-curve rising: 3 bin akhir ${fixed2(tail)} vs awal ${fixed2(head)} (perlu ≥ ${fixed2(s2.risingRatio)}×)` };
  }
  const n = countPeaks(energy, s2);
  return { ok: n >= 2, text: `pacing-curve two-peaks: ${n} puncak (perlu ≥ 2, terpisah ≥ ${s2.peakGap} bin)` };
}

/**
 * sound-shape (v1.23). Hanya `silence-then-drop` terukur: ada Dip ≥ s2.dropMinSec (waktu audio) yang dalam
 * s2.dropRiseSec dtk sesudahnya kembali ke ≥ integrated − s2.dropRecoverLu LU. music-led, foley-led dan nilai
 * lain TIDAK terukur (dinilai telinga). Ini cek bentuk kurva loudness, bukan selaras suara↔gambar.
 * loud null = video bisu; loud undefined = audio tidak dianalisis (--audio none).
 */
function checkSoundShape(shapeValue, loud, integrated, cfg) {
  const sh = norm(shapeValue);
  const s2 = cfg.s2;
  if (sh !== 'silence-then-drop') return { ok: null, text: `sound-shape ${sh}: tidak terukur (dinilai telinga)` };
  if (loud === null) return { ok: null, na: true, text: `sound-shape ${sh}: tidak dinilai, video bisu` };
  if (!Array.isArray(loud) || !Number.isFinite(integrated)) {
    return { ok: null, text: `sound-shape ${sh}: tidak terukur (kurva loudness tidak tersedia)` };
  }
  const need = `perlu hening ≥ ${fixed2(s2.dropMinSec)} dtk lalu naik ke ≥ ${fixed2(integrated - s2.dropRecoverLu)} LUFS dalam ${fixed2(s2.dropRiseSec)} dtk`;
  const dips = findDips(loud, integrated, cfg).filter((d) => d.end - d.start >= s2.dropMinSec - EPS);
  if (!dips.length) return { ok: false, text: `sound-shape ${sh}: tidak ada hening ≥ ${fixed2(s2.dropMinSec)} dtk (${need})` };
  const back = integrated - s2.dropRecoverLu;
  const hit = dips.find((d) => loud.some((f) => f.t > d.end + EPS && f.t <= d.end + s2.dropRiseSec + EPS && f.m >= back - EPS));
  if (hit) return { ok: true, text: `sound-shape ${sh}: hening ${fixed2(hit.start)}–${fixed2(hit.end)} dtk lalu kembali ke ≥ ${fixed2(back)} LUFS dalam ${fixed2(s2.dropRiseSec)} dtk` };
  return { ok: false, text: `sound-shape ${sh}: ada ${dips.length} hening tetapi suara tidak kembali ke ≥ ${fixed2(back)} LUFS dalam ${fixed2(s2.dropRiseSec)} dtk (${need})` };
}

function gateS2({ fingerprint, series, brief, cfg, loud, integrated }) {
  if (series == null) return na('S2', 'tidak dibandingkan: tanpa SERIES.json tidak ada deklarasi');
  if (!isPlainObject(brief?.declared)) return na('S2', 'tidak ada deklarasi untuk dicek (episode.brief.json tidak ada/salah bentuk)');
  const d = brief.declared;
  const f = isPlainObject(fingerprint) ? fingerprint : {};
  const checks = [];
  if (typeof d['camera-signature'] === 'string') checks.push(checkCamera(d['camera-signature'], f.camera, cfg.s2));
  if (typeof d['pacing-curve'] === 'string') checks.push(checkPacing(d['pacing-curve'], f.energy, cfg.s2));
  if (typeof d['sound-shape'] === 'string') checks.push(checkSoundShape(d['sound-shape'], loud, integrated, cfg));
  if (checks.length && checks.every((c) => c.na)) return na('S2', checks.map((c) => c.text).join('; '));
  if (!checks.length) return gate('S2', TITLES.S2, false, cfg, 'tidak terukur: tidak ada camera-signature/pacing-curve yang dideklarasikan', '');
  const bad = checks.filter((c) => c.ok === false);
  const value = checks.map((c) => `${c.text}${c.ok === true ? ' cocok' : c.ok === false ? ' TIDAK cocok' : ''}`).join('; ');
  const advice = `deklarasi tidak cocok dengan video: ${bad.map((c) => c.text.split(':')[0]).join(', ')}`
    + ' — ubah gerak/tempo video supaya sesuai deklarasi, atau perbaiki deklarasi di episode.brief.json bila memang berubah rencana';
  return gate('S2', TITLES.S2, bad.length > 0, cfg, value, advice);
}

// --- Gerbang -------------------------------------------------------------------------------

/**
 * @param {{fingerprint: object|null, entries: object[]|null, episode: string, series: object|null,
 *   seriesSha256: string|null, brief: object|null, cfg: object,
 *   loud?: {t:number,m:number}[]|null, integrated?: number|null}} o  loud null = video bisu, tanpa loud = audio tidak dianalisis
 * @returns {{id:string,title:string,status:string,value:string,advice:string}[]} [G7, S1, S2]
 */
export function seriesGates(o) {
  if (!Array.isArray(o.entries)) {
    const v = 'tidak dibandingkan: review tanpa --series';
    return [na('G7', v), na('S1', v), na('S2', v)];
  }
  const input = { ...o, series: o.series ?? null, brief: o.brief ?? null, integrated: o.integrated ?? null };
  return [
    gateG7(input),
    gateS1(input),
    gateS2(input),
  ];
}
