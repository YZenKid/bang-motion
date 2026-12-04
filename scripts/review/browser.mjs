// Pemuat browser opsional untuk L2: puppeteer atau puppeteer-core yang sudah terpasang. Tidak pernah mengunduh.
// Pola resolusi mengikuti loadPuppeteer di scripts/snap.mjs (folder kerja, lalu folder skrip), tanpa mengimpornya.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

/** Executable Chromium/Chrome yang dicoba untuk puppeteer-core, berurutan. */
export const EXECUTABLES = [
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];

const exists = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };

/** Titik masuk ESM/CJS dari package.json sebuah folder paket. */
function entryOf(dir) {
  let pkg;
  try { pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch { return null; }
  let e = pkg.exports;
  if (e && typeof e === 'object' && '.' in e) e = e['.'];
  if (e && typeof e === 'object') e = e.import ?? e.default ?? e.require ?? e.node;
  const rel = typeof e === 'string' ? e : (pkg.module ?? pkg.main ?? 'index.js');
  const file = path.resolve(dir, rel);
  return exists(file) ? { file, name: pkg.name } : null;
}

/** Folder paket `name` yang bisa di-resolve dari folder `base` (naik ke node_modules induk). */
function packageDirFrom(base, name) {
  try {
    const req = createRequire(path.join(path.resolve(base), 'noop.js'));
    const p = req.resolve.paths(name) ?? [];
    for (const nm of p) {
      const dir = path.join(nm, name);
      if (fs.existsSync(path.join(dir, 'package.json'))) return dir;
    }
  } catch { /* tidak ada */ }
  return null;
}

/** Daftar folder paket kandidat dari asal default: env REVIEW_PUPPETEER, folder kerja, folder skrip. */
function defaultCandidates() {
  const out = [];
  if (process.env.REVIEW_PUPPETEER) out.push(process.env.REVIEW_PUPPETEER);
  for (const base of [process.cwd(), SCRIPT_DIR]) {
    for (const name of ['puppeteer', 'puppeteer-core']) {
      const d = packageDirFrom(base, name);
      if (d) out.push(d);
    }
  }
  return out;
}

/**
 * @param {{candidates?: string[], executables?: string[]}} [o]  candidates: folder paket puppeteer(-core)
 *   yang dicoba berurutan (default: env REVIEW_PUPPETEER, lalu resolusi dari folder kerja dan folder skrip).
 * @returns {Promise<{launch: (opts: object) => Promise<object>, name: string, dir: string}|null>}
 */
export async function loadBrowser(o = {}) {
  const candidates = o.candidates ?? defaultCandidates();
  const executables = o.executables ?? EXECUTABLES;
  for (const dir of candidates) {
    const entry = entryOf(dir);
    if (!entry) continue;
    let mod;
    try { mod = await import(pathToFileURL(entry.file).href); } catch { continue; }
    const pp = [mod.default, mod.default?.default, mod].find((m) => m && typeof m.launch === 'function');
    if (!pp) continue;
    let executablePath;
    if (entry.name === 'puppeteer-core') {
      executablePath = [process.env.PUPPETEER_EXECUTABLE_PATH, ...executables].find((p) => p && exists(p));
      if (!executablePath) continue;
    }
    return {
      name: entry.name, dir,
      launch: (opts = {}) => pp.launch(executablePath ? { ...opts, executablePath } : opts),
    };
  }
  return null;
}
