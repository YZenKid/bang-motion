import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadBrowser } from '../../scripts/review/browser.mjs';
import { judgeTextBoxes, domGate, domVerdict, isAllowedRequest, CDN_HOSTS } from '../../scripts/review/gates-dom.mjs';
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

test('isAllowedRequest: allowCdn → GET https ke host daftar boleh, sisanya diblokir', () => {
  const env = {};
  assert.equal(cfg.l2.allowCdn, true);
  assert.deepEqual([...CDN_HOSTS].sort(), ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com']);
  assert.equal(isAllowedRequest('https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js', cfg, env), true);
  assert.equal(isAllowedRequest('https://fonts.gstatic.com/s/inter/v1/x.woff2', cfg, env), true);
  assert.equal(isAllowedRequest('https://FONTS.googleapis.com/css2?family=Sora', cfg, env), true);
  assert.equal(isAllowedRequest('https://example.com/x.js', cfg, env), false, 'host lain');
  assert.equal(isAllowedRequest('https://unpkg.com/gsap', cfg, env), false, 'unpkg tidak dipakai skill');
  assert.equal(isAllowedRequest('https://evil.cdnjs.cloudflare.com/x.js', cfg, env), false, 'tanpa wildcard subdomain');
  assert.equal(isAllowedRequest('https://cdnjs.cloudflare.com.evil.net/x.js', cfg, env), false);
  assert.equal(isAllowedRequest('http://cdnjs.cloudflare.com/x.js', cfg, env), false, 'hanya https');
  assert.equal(isAllowedRequest('https://cdnjs.cloudflare.com:8443/x.js', cfg, env), false, 'port lain');
  assert.equal(isAllowedRequest('https://cdnjs.cloudflare.com/x', cfg, env, 'POST'), false, 'hanya GET');
  assert.equal(isAllowedRequest('wss://cdn.jsdelivr.net/x', cfg, env), false);
  assert.equal(isAllowedRequest('file:///tmp/a.html', cfg, env), true);
  assert.equal(isAllowedRequest('data:text/plain,x', cfg, env), true);
  assert.equal(isAllowedRequest('bukan url', cfg, env), false);
});

test('isAllowedRequest: REVIEW_NO_NETWORK=1 atau allowCdn:false → tanpa jaringan sama sekali', () => {
  const gsap = 'https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js';
  assert.equal(isAllowedRequest(gsap, cfg, { REVIEW_NO_NETWORK: '1' }), false);
  assert.equal(isAllowedRequest(gsap, { ...cfg, l2: { ...cfg.l2, allowCdn: false } }, {}), false);
  assert.equal(isAllowedRequest('file:///tmp/a.html', cfg, { REVIEW_NO_NETWORK: '1' }), true);
});

test('domVerdict: terpotong sebelum terlalu kecil, ≤ 5 di nilai + "dan N lainnya", daftar lengkap di details', () => {
  const r = (x) => ({ x, y: 100, w: 200, h: 40 });
  const boxes = [
    { t: 0, text: 'kecil-a', rect: r(100), clipRect: null, fontPx: 20 },
    { t: 0, text: 'kecil-b', rect: r(400), clipRect: null, fontPx: 22 },
    ...Array.from({ length: 5 }, (_, i) => ({ t: 5 - i, text: `potong-${i}`, rect: { x: 1800, y: 100 + i * 60, w: 200, h: 40 }, clipRect: null, fontPx: 60 })),
    { t: 6, text: 'potong-0', rect: { x: 1800, y: 100, w: 200, h: 40 }, clipRect: null, fontPx: 60 },
  ];
  const g = domVerdict({ boxes, stage, samples: 7 }, cfg);
  assert.equal(g.status, 'FAIL');
  const f = g.details.findings;
  assert.equal(f.length, 7, 'unik: potong-0 kedua kali tidak dihitung lagi');
  assert.deepEqual(f.map((x) => x.kind), ['clipped', 'clipped', 'clipped', 'clipped', 'clipped', 'small', 'small']);
  assert.deepEqual(f.slice(0, 5).map((x) => x.t), [1, 2, 3, 4, 5]);
  assert.deepEqual(f[0], { kind: 'clipped', t: 1, text: 'potong-4', where: 'tepi kanan', px: 80, rect: { x: 1800, y: 340, w: 200, h: 40 } });
  assert.deepEqual(f[5], { kind: 'small', t: 0, text: 'kecil-a', fontPx: 20, minPx: 30, rect: { x: 100, y: 100, w: 200, h: 40 } });
  assert.match(g.value, /… dan 2 lainnya \(lihat review\.json\)$/);
  assert.doesNotMatch(g.value, /kecil-a/);
  const ok = domVerdict({ boxes: [boxes[2]], stage, samples: 1 }, cfg);
  assert.doesNotMatch(ok.value, /lainnya/);
  assert.equal(ok.details.findings.length, 1);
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

async function run(name, page, duration, over = {}, env = {}) {
  const { f, dir } = pageFile(name, page);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `bm-dom-prof-${name}-`));
  try {
    const c = { ...cfg, l2: { ...cfg.l2, ...over } };
    const g = await domGate(f, [], duration, c, { tmpDir, env });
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

test('integrasi: REVIEW_NO_NETWORK=1 → tetap jalan offline, permintaan luar gagal cepat', { skip }, async () => {
  const { g, left } = await run('offline', {
    body: '<script src="https://cdnjs.cloudflare.com/ajax/libs/tidak-ada/0/x.js"></script>'
      + '<div class="t" style="font-size:60px;left:200px;top:400px">Ok</div>',
  }, 2, { totalTimeoutSec: 20 }, { REVIEW_NO_NETWORK: '1' });
  assert.equal(g.status, 'PASS', g.value);
  assert.equal(left, '');
});
