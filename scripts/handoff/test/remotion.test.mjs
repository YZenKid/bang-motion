// Tes template Remotion — dilewati bila Remotion belum terpasang.
//   REMOTION_DEPS=<folder berisi node_modules dengan remotion, @remotion/cli, react, react-dom>
//   PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium HANDOFF_TMP=<folder> node --test <path>/remotion.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync, mkdirSync, cpSync, symlinkSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = join(HERE, '..', 'remotion');
const ASSETS = join(HERE, '..', '..', '..', 'assets');
const DEPS = process.env.REMOTION_DEPS;
const skip = DEPS ? false : 'isi REMOTION_DEPS=<folder berisi node_modules remotion> untuk menjalankan tes ini';
const BROWSER = process.env.PUPPETEER_EXECUTABLE_PATH;
const base = mkdtempSync(join(process.env.HANDOFF_TMP || tmpdir(), 'handoff-rem-'));

function makeProject(name) {
  const proj = join(base, name);
  cpSync(TEMPLATE, proj, { recursive: true });
  symlinkSync(join(DEPS, 'node_modules'), join(proj, 'node_modules'));
  return proj;
}
function starter(name, dirName, edit) {
  const dir = join(base, 'src-' + dirName); mkdirSync(dir, { recursive: true });
  const dst = join(dir, 'index.html');
  copyFileSync(join(ASSETS, `starter-${name}.html`), dst);
  if (edit) writeFileSync(dst, edit(readFileSync(dst, 'utf8')));
  return dst;
}
const run = (proj, args, timeout = 280000) =>
  spawnSync(process.execPath, args, { cwd: proj, encoding: 'utf8', timeout, env: { ...process.env } });
const prep = (proj, page) => run(proj, [join(proj, 'prep.mjs'), page], 120000);
const still = (proj, out, frame) => run(proj, [
  join(proj, 'node_modules/@remotion/cli/remotion-cli.js'), 'still', 'src/index.ts', 'BangMotion', out, `--frame=${frame}`,
  ...(BROWSER ? [`--browser-executable=${BROWSER}`] : []),
]);
const pngSize = f => { const d = readFileSync(f); return [d.readUInt32BE(16), d.readUInt32BE(20)]; };

test('prep.mjs: menyalin halaman ke public/bang dan menulis bang-meta.json', { skip }, () => {
  const proj = makeProject('prep');
  const r = prep(proj, starter('opener', 'opener-prep'));
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(proj, 'public', 'bang', 'index.html')));
  assert.deepEqual(JSON.parse(readFileSync(join(proj, 'public', 'bang-meta.json'), 'utf8')), { W: 1920, H: 1080, DURATION: 8 });
});

test('prep.mjs: starter polos tidak mencetak petunjuk footage', { skip }, () => {
  const r = prep(makeProject('prep-plain'), starter('opener', 'opener-plain'));
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout + r.stderr, /swangle/);
});

test('prep.mjs: halaman ber-<video> mencetak petunjuk --gl=swangle', { skip }, () => {
  const page = starter('opener', 'opener-vid', s => s
    .replace('<div class="leak"', '<video id="v1" class="clip" src="assets/klip.mp4" muted playsinline preload="auto"></video>\n  <div class="leak"')
    .replace('document.fonts.ready.then(', "clip(document.getElementById('v1'),{at:1,in:0,out:2,hold:false});\ndocument.fonts.ready.then("));
  mkdirSync(join(dirname(page), 'assets'), { recursive: true });
  const ff = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=30', '-t', '3',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(dirname(page), 'assets', 'klip.mp4')], { encoding: 'utf8' });
  assert.equal(ff.status, 0, ff.stderr);
  const r = prep(makeProject('prep-vid'), page);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout + r.stderr, /--gl=swangle/);
});

test('still 16:9 menghasilkan PNG 1920x1080 untuk starter Three.js',{ skip }, () => {
  const proj = makeProject('still169');
  assert.equal(prep(proj, starter('opener', 'opener-169')).status, 0);
  const r = still(proj, join(proj, 'out.png'), 100);
  assert.equal(r.status, 0, r.stderr.slice(-800));
  assert.deepEqual(pngSize(join(proj, 'out.png')), [1920, 1080]);
});

test('still 9:16 menghasilkan PNG 1080x1920', { skip }, () => {
  const proj = makeProject('still916');
  const page = starter('opener', 'opener-916', s => s.replace('const W=1920,H=1080;', 'const W=1080,H=1920;'));
  assert.equal(prep(proj, page).status, 0);
  const r = still(proj, join(proj, 'out.png'), 100);
  assert.equal(r.status, 0, r.stderr.slice(-800));
  assert.deepEqual(pngSize(join(proj, 'out.png')), [1080, 1920]);
});

test('render MP4 pendek memakai konfigurasi bawaan template (GL angle) dan menghasilkan 30 frame', { skip }, () => {
  const proj = makeProject('render');
  assert.match(readFileSync(join(proj, 'remotion.config.ts'), 'utf8'), /setChromiumOpenGlRenderer\('angle'\)/);
  assert.equal(prep(proj, starter('opener', 'opener-render')).status, 0);
  const out = join(proj, 'out.mp4');
  const r = run(proj, [
    join(proj, 'node_modules/@remotion/cli/remotion-cli.js'), 'render', 'src/index.ts', 'BangMotion', out,
    '--frames=0-29', '--concurrency=1', ...(BROWSER ? [`--browser-executable=${BROWSER}`] : []),
  ]);
  assert.equal(r.status, 0, r.stderr.slice(-800));
  const p = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=width,height,nb_read_frames', '-of', 'csv=p=0', out], { encoding: 'utf8' });
  assert.match(p.stdout, /^1920,1080,30/);
});

test('tanpa public/bang/index.html render gagal dengan pesan yang menyebut prep.mjs', { skip }, () => {
  const proj = makeProject('noprep');
  mkdirSync(join(proj, 'public'), { recursive: true });
  writeFileSync(join(proj, 'public', 'bang-meta.json'), JSON.stringify({ W: 1920, H: 1080, DURATION: 8 }));
  const r = still(proj, join(proj, 'out.png'), 0);
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /prep\.mjs/);
});

test('prep.mjs tanpa argumen: keluar non-nol dengan petunjuk pakai', () => {
  const r = spawnSync(process.execPath, [join(TEMPLATE, 'prep.mjs')], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /pakai: node prep\.mjs/);
});
