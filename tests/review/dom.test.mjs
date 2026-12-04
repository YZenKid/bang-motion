import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadBrowser } from '../../scripts/review/browser.mjs';
import { judgeTextBoxes, domGate } from '../../scripts/review/gates-dom.mjs';
import { loadDefaults } from '../../scripts/review/ffmpeg.mjs';

// Logika deteksi diuji dengan severity 'fail'; default v1.22 = warn (diuji di defaults.test.mjs).
const base = loadDefaults();
const cfg = { ...base, severity: { ...base.severity, L2: 'fail' } };
const stage = { W: 1920, H: 1080 };
const box = (o) => ({ t: 1, text: 'kata', clipRect: null, fontPx: 60, ...o });

test('judgeTextBoxes: memotong tepi kanan 20 px → clipped', () => {
  const r = judgeTextBoxes([box({ rect: { x: 1800, y: 500, w: 140, h: 60 } })], stage, cfg);
  assert.equal(r.clipped.length, 1);
  assert.equal(r.clipped[0].where, 'tepi kanan');
  assert.equal(r.small.length, 0);
});

test('judgeTextBoxes: tepat edgePx (2) terpotong → tidak; 2,01 → clipped (tiap tepi)', () => {
  const at = (rect) => judgeTextBoxes([box({ rect })], stage, cfg).clipped.length;
  assert.equal(at({ x: 1900, y: 500, w: 22, h: 60 }), 0);
  assert.equal(at({ x: 1900, y: 500, w: 22.01, h: 60 }), 1);
  assert.equal(at({ x: -2, y: 500, w: 100, h: 60 }), 0);
  assert.equal(at({ x: -2.01, y: 500, w: 100, h: 60 }), 1);
  assert.equal(at({ x: 100, y: -2, w: 100, h: 60 }), 0);
  assert.equal(at({ x: 100, y: -2.01, w: 100, h: 60 }), 1);
  assert.equal(at({ x: 100, y: 1022, w: 100, h: 60 }), 0);
  assert.equal(at({ x: 100, y: 1022.01, w: 100, h: 60 }), 1);
});

test('judgeTextBoxes: seluruhnya di luar panggung → tidak ada temuan (juga tidak "kecil")', () => {
  const r = judgeTextBoxes([
    box({ rect: { x: 1920, y: 500, w: 200, h: 60 } }),
    box({ rect: { x: -300, y: 500, w: 300, h: 60 } }),
    box({ rect: { x: 100, y: 1200, w: 300, h: 60 }, fontPx: 10 }),
  ], stage, cfg);
  assert.deepEqual(r, { clipped: [], small: [] });
});

test('judgeTextBoxes: terpotong clipRect → clipped; seluruhnya di luar clipRect → tidak', () => {
  const clipRect = { x: 100, y: 100, w: 400, h: 100 };
  const r = judgeTextBoxes([box({ rect: { x: 100, y: 150, w: 200, h: 60 }, clipRect })], stage, cfg);
  assert.equal(r.clipped.length, 1);
  assert.match(r.clipped[0].where, /wadah/);
  const edge = judgeTextBoxes([box({ rect: { x: 100, y: 142, w: 200, h: 60 }, clipRect })], stage, cfg);
  assert.equal(edge.clipped.length, 0, 'tepat 2 px melewati wadah bukan terpotong');
  const out = judgeTextBoxes([box({ rect: { x: 100, y: 300, w: 200, h: 60 }, clipRect, fontPx: 10 })], stage, cfg);
  assert.deepEqual(out, { clipped: [], small: [] });
});

test('judgeTextBoxes: fontPx 20 pada H 1080 → small; 30 dan tepat minTextFrac×H → tidak', () => {
  const r = (fontPx) => judgeTextBoxes([box({ rect: { x: 100, y: 100, w: 200, h: 40 }, fontPx })], stage, cfg).small.length;
  assert.equal(r(20), 1);
  assert.equal(r(29.4), 1);
  assert.equal(r(30), 0);
  assert.equal(r(cfg.l2.minTextFrac * stage.H), 0);
});

test('judgeTextBoxes: panggung 9:16 (1080×1920) memakai sisi pendek, label 34 px tidak "kecil"', () => {
  const r = judgeTextBoxes([box({ rect: { x: 100, y: 100, w: 200, h: 40 }, fontPx: 34 })], { W: 1080, H: 1920 }, cfg);
  assert.equal(r.small.length, 0);
});

test('tanpa browser: loadBrowser({candidates:[]}) → null', async () => {
  assert.equal(await loadBrowser({ candidates: [] }), null);
});

test('tanpa browser: REVIEW_PUPPETEER tidak ada → loader tak menemukan apa pun', async () => {
  const old = process.env.REVIEW_PUPPETEER;
  process.env.REVIEW_PUPPETEER = '/tidak/ada';
  try {
    assert.equal(await loadBrowser({ candidates: [] }), null);
  } finally {
    if (old === undefined) delete process.env.REVIEW_PUPPETEER; else process.env.REVIEW_PUPPETEER = old;
  }
});

test('tanpa browser: domGate → NA "tidak ditemukan"', async () => {
  const g = await domGate('/tidak/ada.html', [], 5, cfg, { loadBrowser: async () => null });
  assert.equal(g.id, 'L2');
  assert.equal(g.status, 'NA');
  assert.match(g.value, /tidak ditemukan/);
});

// ---- Integrasi: butuh puppeteer(-core) + Chromium; dilewati bersih bila tidak ada. ----
const browser = await loadBrowser();
const skip = browser ? false : 'puppeteer/Chromium tidak ditemukan (set REVIEW_PUPPETEER)';

/** Halaman uji tanpa CDN: kontrak OPENER minimal; `step(t)` menulis style tiap seek. */
function pageFile(name, { body, step = '', ready = 'true', extra = '' }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `bm-dom-${name}-`));
  const f = path.join(dir, 'index.html');
  fs.writeFileSync(f, `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#111;color:#fff;font-family:sans-serif}
.t{position:absolute;white-space:nowrap}
</style></head><body>${body}<script>
window.OPENER={W:1920,H:1080,ready:${ready},seek(t){${step}}};${extra}
</script></body></html>`);
  return { f, dir };
}

/** Folder induk unik untuk user-data-dir: pgrep atasnya membuktikan Chromium sudah mati. */
function leftovers(parent) {
  try {
    return execFileSync('pgrep', ['-f', parent], { encoding: 'utf8' }).trim();
  } catch { return ''; }
}

async function run(name, page, duration, over = {}) {
  const { f, dir } = pageFile(name, page);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `bm-dom-prof-${name}-`));
  try {
    const c = { ...cfg, l2: { ...cfg.l2, ...over } };
    const g = await domGate(f, [], duration, c, { tmpDir });
    return { g, left: leftovers(tmpDir), profiles: fs.readdirSync(tmpDir) };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('integrasi: teks 60 px bergeser keluar tepi kanan pada t ≥ 2 → FAIL "terpotong"', { skip }, async () => {
  const { g, left, profiles } = await run('clip', {
    body: '<div id="a" class="t" style="font-size:60px;left:200px;top:400px">Judul bergeser</div>',
    step: "document.getElementById('a').style.left=(t>=2?1800:200)+'px';",
  }, 4);
  assert.equal(g.status, 'FAIL', g.value);
  assert.match(g.value, /terpotong/);
  assert.match(g.value, /t=2,0 dtk/);
  assert.match(g.value, /tepi kanan/);
  assert.equal(left, '', 'Chromium masih hidup');
  assert.deepEqual(profiles, [], 'user-data-dir tidak dihapus');
});

test('integrasi: halaman bersih → PASS', { skip }, async () => {
  const { g } = await run('clean', {
    body: '<div class="t" style="font-size:60px;left:200px;top:400px">Bersih</div>'
      + '<div class="t" style="font-size:60px;left:2200px;top:400px">Belum masuk</div>'
      + '<div class="t" style="font-size:12px;left:200px;top:600px;opacity:0">tak terlihat</div>'
      + '<div class="t" style="font-size:12px;left:200px;top:700px;visibility:hidden">tersembunyi</div>'
      + '<div class="t" data-review-ignore style="font-size:12px;left:200px;top:800px">diabaikan</div>',
  }, 3);
  assert.equal(g.status, 'PASS', g.value);
});

test('integrasi: teks 18 px → FAIL "terlalu kecil"; transform scale ikut dihitung', { skip }, async () => {
  const { g } = await run('small', {
    body: '<div class="t" style="font-size:18px;left:200px;top:400px">Kredit mini</div>'
      + '<div class="t" style="font-size:60px;left:200px;top:600px;transform:scale(0.3);transform-origin:0 0">Diskalakan</div>',
  }, 2);
  assert.equal(g.status, 'FAIL', g.value);
  assert.match(g.value, /terlalu kecil/);
  assert.match(g.value, /Kredit mini/);
  assert.match(g.value, /Diskalakan/);
});

test('integrasi: seek melempar galat → NA "gagal di seek", tanpa vonis sebagian, Chromium mati', { skip }, async () => {
  const { g, left, profiles } = await run('throw', {
    body: '<div class="t" style="font-size:60px;left:1880px;top:400px">Terpotong</div>',
    step: "if(t>=2)throw new Error('rusak');",
  }, 4);
  assert.equal(g.status, 'NA', g.value);
  assert.match(g.value, /halaman gagal di seek\(t=2/);
  assert.equal(left, '', 'Chromium masih hidup');
  assert.deepEqual(profiles, []);
});

test('integrasi: halaman macet → NA batas waktu total, Chromium dimatikan', { skip }, async () => {
  const { g, left, profiles } = await run('hang', {
    body: '<div class="t" style="font-size:60px;left:200px;top:400px">Macet</div>',
    step: 'if(t>=1){for(;;){}}',
  }, 4, { totalTimeoutSec: 4 });
  assert.equal(g.status, 'NA', g.value);
  assert.match(g.value, /batas waktu/);
  assert.equal(left, '', 'Chromium masih hidup');
  assert.deepEqual(profiles, []);
});

test('integrasi: OPENER.ready tak pernah true → NA "halaman tidak siap"', { skip }, async () => {
  const { g, left } = await run('notready', {
    body: '<div class="t">x</div>', ready: 'false',
  }, 2, { readyTimeoutSec: 1 });
  assert.equal(g.status, 'NA', g.value);
  assert.match(g.value, /halaman tidak siap/);
  assert.equal(left, '');
});

test('integrasi: tanpa OPENER.seek → NA', { skip }, async () => {
  const { g } = await run('noseek', {
    body: '<div class="t">x</div>', extra: 'delete window.OPENER.seek;',
  }, 2);
  assert.equal(g.status, 'NA', g.value);
  assert.match(g.value, /OPENER\.seek/);
});

test('integrasi: tanpa jaringan — permintaan http(s) tidak keluar', { skip }, async () => {
  // Skrip eksternal gagal dimuat → OPENER dibuat setelahnya tetap jalan; halaman lulus dan tidak menunggu jaringan.
  const { g } = await run('net', {
    body: '<script src="http://192.0.2.1/x.js"></script><script src="https://example.invalid/y.js"></script>'
      + '<div class="t" style="font-size:60px;left:200px;top:400px">Ok</div>',
  }, 2, { totalTimeoutSec: 20 });
  assert.equal(g.status, 'PASS', g.value);
});
