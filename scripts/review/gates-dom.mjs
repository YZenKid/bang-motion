// L2 (opsional): teks DOM terpotong atau terlalu kecil, diukur di browser pada beberapa detik timeline.
// Tanpa puppeteer/Chromium → NA. Browser selalu ditutup (juga saat galat/batas waktu), profilnya dihapus,
// dan tidak ada jaringan: hanya file:// dan apa yang dilayani pemuat (mis. shim yang mencegat CDN).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gate } from './gate.mjs';
import { loadBrowser } from './browser.mjs';

const TITLE = 'Teks utuh dan terbaca (DOM)';
const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
const firstLine = (err) => String(err?.message ?? err).split('\n')[0].slice(0, 160);
const na = (value) => ({ id: 'L2', title: TITLE, status: 'NA', value, advice: '' });
const clip = (s, n = 24) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** Semua lalu lintas http(s)/ws ke proxy mati + DNS kosong: tidak ada yang keluar mesin. Respons yang
 *  dipenuhi lewat request interception (shim) tidak menyentuh jaringan, jadi tetap jalan. */
const NO_NETWORK = [
  '--proxy-server=http://127.0.0.1:9',
  '--proxy-bypass-list=<-loopback>',
  '--host-resolver-rules=MAP * ~NOTFOUND',
];

/** Ambang ukuran teks dalam piksel utuh: minTextFrac × sisi pendek panggung, dibulatkan (0,0278 × 1080 = 30). */
export const minTextPx = (stage, cfg) => Math.round(cfg.l2.minTextFrac * Math.min(stage.W, stage.H));

/** Seberapa jauh kotak `r` melewati tiap tepi wadah `c` (px, positif = keluar). */
function overshoot(r, c) {
  return {
    'tepi kiri': c.x - r.x,
    'tepi kanan': (r.x + r.w) - (c.x + c.w),
    'tepi atas': c.y - r.y,
    'tepi bawah': (r.y + r.h) - (c.y + c.h),
  };
}

/** Kotak sepenuhnya di luar wadah (bersentuhan tepi pun dihitung di luar). */
const outside = (r, c) => r.x >= c.x + c.w || r.x + r.w <= c.x || r.y >= c.y + c.h || r.y + r.h <= c.y;

/**
 * Fungsi murni. Terpotong: kotak memotong tepi panggung > edgePx sementara sebagian masih di dalam, atau
 * memotong clipRect (wadah overflow ≠ visible terdekat) > edgePx. Sepenuhnya di luar panggung atau di luar
 * clipRect = belum masuk/tersembunyi: tidak dinilai sama sekali. Terlalu kecil: fontPx < minTextPx.
 * @returns {{clipped: {t:number,text:string,where:string,px:number}[], small: {t:number,text:string,fontPx:number,minPx:number}[]}}
 */
export function judgeTextBoxes(boxes, stage, cfg) {
  const edge = cfg.l2.edgePx;
  const minPx = minTextPx(stage, cfg);
  const st = { x: 0, y: 0, w: stage.W, h: stage.H };
  const clipped = [];
  const small = [];
  for (const b of boxes) {
    const r = b.rect;
    if (!r || !(r.w > 0) || !(r.h > 0) || outside(r, st)) continue;
    if (b.clipRect && outside(r, b.clipRect)) continue;
    const cut = (c, label) => {
      const [side, px] = Object.entries(overshoot(r, c)).sort((a, z) => z[1] - a[1])[0];
      return px > edge ? { where: label ? `${side} wadahnya` : side, px } : null;
    };
    const hit = cut(st, false) ?? (b.clipRect ? cut(b.clipRect, true) : null);
    if (hit) clipped.push({ t: b.t, text: b.text, ...hit });
    if (b.fontPx < minPx) small.push({ t: b.t, text: b.text, fontPx: b.fontPx, minPx });
  }
  return { clipped, small };
}

/** Dijalankan di halaman: kotak teks terlihat saat ini. Shadow DOM, iframe, canvas/WebGL tidak ditelusuri. */
function collectBoxes() {
  const out = [];
  const body = document.body;
  if (!body) return out;
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  const opacity = new Map();
  const effOpacity = (el) => {
    if (!el || el === document.documentElement.parentNode) return 1;
    if (opacity.has(el)) return opacity.get(el);
    const s = getComputedStyle(el);
    const v = s.display === 'none' ? 0 : parseFloat(s.opacity) * effOpacity(el.parentElement);
    opacity.set(el, v);
    return v;
  };
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.nodeValue.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const el = n.parentElement;
    if (!el || el.closest('script,style,noscript,template,#dbg,[data-review-ignore]')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility !== 'visible') continue;
    if (effOpacity(el) < 0.05) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const rr = range.getBoundingClientRect();
    if (!(rr.width > 0) || !(rr.height > 0)) continue;
    let clipRect = null;
    for (let a = el; a && a !== body && a !== document.documentElement; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') {
        const c = a.getBoundingClientRect();
        clipRect = { x: c.x, y: c.y, w: c.width, h: c.height };
        break;
      }
    }
    let scale = 1;
    if (el instanceof SVGElement) {
      const m = el.getScreenCTM && el.getScreenCTM();
      if (m) scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
    } else if (el.offsetHeight > 0) {
      scale = el.getBoundingClientRect().height / el.offsetHeight;
    }
    out.push({
      text,
      rect: { x: rr.x, y: rr.y, w: rr.width, h: rr.height },
      clipRect,
      fontPx: parseFloat(cs.fontSize) * scale,
    });
  }
  return out;
}

/** Detik sampel: tiap sampleSec dalam [0, durasi); lebih dari maxSamples → maxSamples merata. */
export function sampleTimes(duration, cfg) {
  const { sampleSec, maxSamples } = cfg.l2;
  if (!(duration > 0)) return [0];
  const n = Math.max(1, Math.ceil(duration / sampleSec - 1e-9));
  if (n <= maxSamples) return Array.from({ length: n }, (_, i) => Math.round(i * sampleSec * 1000) / 1000);
  return Array.from({ length: maxSamples }, (_, i) => Math.round((i * duration / maxSamples) * 1000) / 1000);
}

/** Tutup browser; bila close macet atau gagal, bunuh prosesnya dan tunggu sampai benar-benar keluar. */
async function shutdown(browser) {
  if (!browser) return;
  const proc = typeof browser.process === 'function' ? browser.process() : null;
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
  if (proc && proc.exitCode === null && proc.signalCode === null) {
    const exited = new Promise((r) => proc.once('exit', r));
    try { proc.kill('SIGKILL'); } catch { /* sudah mati */ }
    await Promise.race([exited, new Promise((r) => setTimeout(r, 3000))]);
  }
}

class NaError extends Error {}

async function measure(state, b, htmlPath, duration, cfg) {
  const browser = await b.launch({
    headless: true,
    userDataDir: state.profile,
    defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
    args: [...NO_NETWORK, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio'],
  });
  state.browser = browser;
  if (state.cancelled) throw new NaError('dibatalkan');
  const page = await browser.newPage();
  const failed = [];
  const errors = [];
  page.on('requestfailed', (r) => failed.push(r.url()));
  page.on('pageerror', (e) => errors.push(firstLine(e)));
  const readyMs = cfg.l2.readyTimeoutSec * 1000;
  const notReady = () => {
    const hosts = [...new Set(failed.filter((u) => /^https?:/.test(u)).map((u) => new URL(u).host))];
    const why = hosts.length ? ` (gagal memuat: ${hosts.slice(0, 3).join(', ')})` : errors.length ? ` (${errors[0]})` : '';
    return `halaman tidak siap: CDN tak terjangkau?${why}; L2 tidak diukur`;
  };
  try {
    await page.goto(`${pathToFileURL(path.resolve(htmlPath)).href}?clean=1`, { waitUntil: 'load', timeout: readyMs });
  } catch {
    throw new NaError(notReady());
  }
  const kind = await page.evaluate(() => (window.OPENER ? typeof window.OPENER.seek : 'none'));
  if (kind === 'none') {
    if (failed.length || errors.length) throw new NaError(notReady());
    throw new NaError('halaman tanpa window.OPENER.seek; L2 tidak diukur');
  }
  if (kind !== 'function') throw new NaError('window.OPENER.seek tidak ada; L2 tidak diukur');
  try {
    await page.waitForFunction(
      () => window.OPENER && window.OPENER.ready === true && (!window.OPENER.clipsReady || window.OPENER.clipsReady()),
      { timeout: readyMs, polling: 100 },
    );
  } catch {
    throw new NaError(notReady().replace('halaman tidak siap:', `halaman tidak siap dalam ${cfg.l2.readyTimeoutSec} dtk:`));
  }
  const { W, H } = await page.evaluate(() => ({ W: window.OPENER.W || 1920, H: window.OPENER.H || 1080 }));
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  const boxes = [];
  const times = sampleTimes(duration, cfg);
  for (const t of times) {
    try {
      await page.evaluate(async (time) => {
        window.OPENER.seek(time);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }, t);
    } catch (err) {
      throw new NaError(`halaman gagal di seek(t=${fmt(t)}): ${firstLine(err)}; L2 tidak diukur`);
    }
    const found = await page.evaluate(collectBoxes);
    for (const x of found) boxes.push({ t, ...x });
  }
  return { boxes, stage: { W, H }, samples: times.length };
}

/** Rangkai vonis dari kotak terukur: ≤ 5 temuan unik pertama (urut waktu) di nilai. */
export function domVerdict({ boxes, stage, samples }, cfg) {
  const { clipped, small } = judgeTextBoxes(boxes, stage, cfg);
  const minPx = minTextPx(stage, cfg);
  const items = [
    ...clipped.map((c) => ({ t: c.t, key: `c|${c.text}|${c.where}`, s: `«${clip(c.text)}» terpotong di ${c.where}` })),
    ...small.map((c) => ({ t: c.t, key: `s|${c.text}`, s: `«${clip(c.text)}» terlalu kecil (${Math.round(c.fontPx)} px < ${c.minPx} px)` })),
  ].sort((a, z) => a.t - z.t);
  const seen = new Set();
  const uniq = items.filter((x) => (seen.has(x.key) ? false : seen.add(x.key)));
  const failing = uniq.length > 0;
  const value = failing
    ? `${uniq.length} temuan unik (${clipped.length}× terpotong, ${small.length}× terlalu kecil dalam ${samples} sampel): `
      + `${uniq.slice(0, 5).map((x) => `t=${fmt(x.t)} dtk: ${x.s}`).join('; ')}${uniq.length > 5 ? '; …' : ''}`
    : `${samples} sampel, ${boxes.length} kotak teks: tidak ada yang terpotong atau di bawah ${minPx} px`;
  const advice = `geser atau perkecil teks supaya utuh di dalam panggung dan wadahnya, dan besarkan teks ke ≥ ${minPx} px; `
    + 'periksa detik yang disebut di snap. Teks dekoratif yang memang sengaja terpotong boleh ditandai data-review-ignore';
  return gate('L2', TITLE, failing, cfg, value, advice);
}

/**
 * @param {string} htmlPath  @param {object[]} chapters (tidak dipakai; sampel merata di seluruh durasi)
 * @param {number} duration detik  @param {object} cfg
 * @param {{loadBrowser?: Function, tmpDir?: string, onMeasured?: Function}} [opts]  tmpDir: induk folder profil
 *   Chromium sementara; onMeasured({boxes, stage, samples}): kotak mentah (kalibrasi)
 */
export async function domGate(htmlPath, chapters, duration, cfg, opts = {}) {
  const b = await (opts.loadBrowser ?? loadBrowser)();
  if (!b) return na('puppeteer/Chromium tidak ditemukan; L2 tidak diukur');
  const state = { profile: fs.mkdtempSync(path.join(opts.tmpDir ?? os.tmpdir(), 'bm-review-l2-')), browser: null, cancelled: false };
  const work = measure(state, b, htmlPath, duration, cfg);
  work.catch(() => {});
  let timer;
  const limit = cfg.l2.totalTimeoutSec;
  const timeout = new Promise((r) => { timer = setTimeout(() => r('timeout'), limit * 1000); });
  try {
    const r = await Promise.race([work, timeout]);
    if (r === 'timeout') return na(`batas waktu ${limit} dtk habis (halaman macet?); L2 tidak diukur`);
    opts.onMeasured?.(r);
    return domVerdict(r, cfg);
  } catch (err) {
    return na(err instanceof NaError ? err.message : `browser gagal: ${firstLine(err)}; L2 tidak diukur`);
  } finally {
    clearTimeout(timer);
    state.cancelled = true;
    // Peluncuran yang masih berjalan saat batas waktu habis: tunggu sampai selesai supaya prosesnya bisa ditutup.
    if (!state.browser) await Promise.race([work.catch(() => {}), new Promise((r) => setTimeout(r, 35000))]);
    await shutdown(state.browser);
    fs.rmSync(state.profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}
