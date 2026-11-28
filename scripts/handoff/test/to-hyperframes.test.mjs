// Tes adapter HyperFrames — butuh puppeteer (cwd) dan jaringan (GSAP/Three.js diunduh ke assets/vendor).
//   PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium HANDOFF_TMP=<folder> node --test <path>/to-hyperframes.test.mjs
// HF_CHECK=1 menambah uji `hyperframes check` (lambat; butuh CLI lewat HYPERFRAMES_CLI atau npx).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { convert } from '../to-hyperframes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ASSETS = join(HERE, '..', '..', '..', 'assets');
const base = mkdtempSync(join(process.env.HANDOFF_TMP || tmpdir(), 'handoff-hf-'));

function copyStarter(name, dirName = name) {
  const dir = join(base, 'src-' + dirName); mkdirSync(dir, { recursive: true });
  const dst = join(dir, 'index.html');
  copyFileSync(join(ASSETS, `starter-${name}.html`), dst);
  return dst;
}
const read = (...p) => readFileSync(join(...p), 'utf8');

test('opener: pohon keluaran, root dari meta, timeline terdaftar', async () => {
  const out = join(base, 'out-opener');
  await convert(copyStarter('opener'), out);
  const html = read(out, 'index.html');
  assert.match(html, /data-composition-id="main"/);
  assert.match(html, /data-duration="8"/);
  assert.match(html, /data-width="1920"/);
  assert.match(html, /data-height="1080"/);
  assert.ok(html.includes('window.__timelines["main"]=tl;'));
  assert.ok(existsSync(join(out, 'bang-meta.json')));
  assert.deepEqual(JSON.parse(read(out, 'bang-meta.json')), { W: 1920, H: 1080, DURATION: 8 });
  assert.ok(readdirSync(join(out, 'assets', 'vendor')).some(f => /gsap/i.test(f)));
});

test('opener 9:16: ukuran root 1080x1920', async () => {
  const src = copyStarter('opener', 'opener916');
  writeFileSync(src, readFileSync(src, 'utf8').replace('const W=1920,H=1080;', 'const W=1080,H=1920;'));
  const out = join(base, 'out-opener916');
  await convert(src, out);
  const html = read(out, 'index.html');
  assert.match(html, /data-width="1080"/); assert.match(html, /data-height="1920"/);
});

test('opener: tidak ada CDN, loop rAF, repeat:-1, Math.random, loop onComplete', async () => {
  const out = join(base, 'out-opener-clean');
  await convert(copyStarter('opener', 'opener-b'), out);
  const html = read(out, 'index.html');
  assert.doesNotMatch(html, /<script[^>]+src="https?:/);
  assert.doesNotMatch(html, /"three(\/addons\/)?"\s*:\s*"https?:/);
  assert.match(html, /"three"\s*:\s*"\.\/assets\/vendor\//);
  assert.doesNotMatch(html, /requestAnimationFrame/);
  assert.doesNotMatch(html, /repeat:\s*-1/);
  assert.doesNotMatch(html, /Math\.random/);
  assert.doesNotMatch(html, /eventCallback\('onComplete'/);
  assert.ok(existsSync(join(out, 'assets', 'vendor', 'three', 'three.module.js')) ||
            readdirSync(join(out, 'assets', 'vendor'), { recursive: true }).some(f => /three\.module\.js$/.test(String(f))));
});

test('kartun: <audio> kosong diganti span#vo, repeat:-1 terhingga', async () => {
  const out = join(base, 'out-kartun');
  await convert(copyStarter('explainer-kartun'), out);
  const html = read(out, 'index.html');
  assert.doesNotMatch(html, /<audio/);
  assert.match(html, /<span id="vo" hidden><\/span>/);
  assert.match(html, /repeat:1801/);        // ceil(18 * 100) + 1: animasi periodik sependek 0,01 dtk tetap hidup sepanjang durasi
  assert.match(html, /history\.replaceState\(null,'','\?clean=1'\)/);
});

test('folder keluaran berisi tanpa --force ditolak dengan nama foldernya', async () => {
  const out = join(base, 'out-nonempty'); mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'sudah-ada.txt'), 'x');
  await assert.rejects(convert(copyStarter('opener', 'opener-c'), out), new RegExp('out-nonempty'));
  await convert(copyStarter('opener', 'opener-c'), out, { force: true });
  assert.ok(existsSync(join(out, 'index.html')));
});

test('halaman non-Bang Motion (tanpa window.OPENER=) ditolak dengan pesan jelas', async () => {
  const dir = join(base, 'src-bukan'); mkdirSync(dir, { recursive: true });
  const p = join(dir, 'index.html'); writeFileSync(p, '<!doctype html><body><p>halo</p></body>');
  await assert.rejects(convert(p, join(base, 'out-bukan')), /window\.OPENER/);
});

test('CLI tanpa argumen: keluar non-nol dengan petunjuk pakai', () => {
  const r = spawnSync(process.execPath, [join(HERE, '..', 'to-hyperframes.mjs')], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /pakai: node to-hyperframes\.mjs/);
});

test('starter polos: tanpa peringatan footage', async () => {
  const r = await convert(copyStarter('opener', 'opener-w'), join(base, 'out-opener-w'));
  assert.deepEqual(r.warnings, []);
});

test('halaman dengan <video> aktif: peringatan menyebut clip() dan jalur MP4', async () => {
  const src = copyStarter('opener', 'opener-vid');
  writeFileSync(src, readFileSync(src, 'utf8').replace('<div class="leak"', '<video id="v1" class="clip" src="assets/klip.mp4" muted></video>\n  <div class="leak"'));
  const r = await convert(src, join(base, 'out-opener-vid'));
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /clip\(\)/);
  assert.match(r.warnings[0], /pack-artcraft/);
});

test('HF_CHECK: hasil konversi opener lolos hyperframes check',{ skip: !process.env.HF_CHECK }, async () => {
  const out = join(base, 'out-opener-check');
  await convert(copyStarter('opener', 'opener-d'), out);
  const cli = (process.env.HYPERFRAMES_CLI || 'npx hyperframes').split(' ');
  const r = spawnSync(cli[0], [...cli.slice(1), 'check', '--json'], { cwd: out, encoding: 'utf8', timeout: 280000 });
  const json = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  assert.equal(json.ok, true, JSON.stringify(json.lint?.findings ?? json));
});
