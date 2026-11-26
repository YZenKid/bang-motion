// Tes pack-artcraft.mjs — butuh puppeteer (cwd), ffmpeg, dan jaringan (GSAP/font dari CDN).
//   PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium HANDOFF_TMP=<folder> node --test <path>/pack.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const PACK = join(HERE, '..', 'pack-artcraft.mjs');
const ASSETS = join(HERE, '..', '..', '..', 'assets');
const base = mkdtempSync(join(process.env.HANDOFF_TMP || tmpdir(), 'handoff-pack-'));

function starter(name, dirName, edit) {
  const dir = join(base, 'src-' + dirName); mkdirSync(dir, { recursive: true });
  const dst = join(dir, 'index.html');
  copyFileSync(join(ASSETS, `starter-${name}.html`), dst);
  if (edit) writeFileSync(dst, readFileSync(dst, 'utf8').replace(...edit));
  return dst;
}
const pack = (args, env = {}) => spawnSync(process.execPath, [PACK, ...args], { encoding: 'utf8', timeout: 280000, env: { ...process.env, ...env } });
const probe = f => spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=width,height,nb_read_frames', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim();
const manifest = o => JSON.parse(readFileSync(join(o, 'manifest.json'), 'utf8'));

test('opener @5 fps: manifest, MP4 1920x1080 dengan 40 frame, tanpa folder frames', () => {
  const out = join(base, 'out-opener');
  const r = pack([starter('opener', 'opener'), out, '--fps', '5']);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(manifest(out), { W: 1920, H: 1080, fps: 5, duration: 8, frames: 40, seg: null });
  assert.match(probe(join(out, 'video.mp4')), /^1920,1080,40/);
  assert.equal(existsSync(join(out, 'frames')), false);
});

test('9:16: MP4 1080x1920 dan manifest sesuai', () => {
  const out = join(base, 'out-916');
  const r = pack([starter('opener', 'opener916', ['const W=1920,H=1080;', 'const W=1080,H=1920;']), out, '--fps', '5']);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(manifest(out).W, 1080); assert.equal(manifest(out).H, 1920);
  assert.match(probe(join(out, 'video.mp4')), /^1080,1920,40/);
});

test('--seg disimpan di manifest dan --frames mempertahankan PNG', () => {
  const out = join(base, 'out-seg');
  const r = pack([starter('opener', 'opener-seg'), out, '--fps', '5', '--seg', '0,2.2,4.3', '--frames']);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(manifest(out).seg, [0, 2.2, 4.3]);
  assert.equal(readdirSync(join(out, 'frames')).filter(f => f.endsWith('.png')).length, 40);
});

test('ffmpeg tidak ada di PATH: keluar non-nol dengan SATU baris yang menyebut ffmpeg', () => {
  const out = join(base, 'out-noff');
  const r = pack([starter('opener', 'opener-noff'), out, '--fps', '5'], { PATH: dirname(process.execPath) });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /ffmpeg/);
  assert.equal(r.stderr.trim().split('\n').length, 1);
});

test('folder keluaran berisi tanpa --force ditolak dengan nama foldernya', () => {
  const out = join(base, 'out-nonempty'); mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'sudah-ada.txt'), 'x');
  const r = pack([starter('opener', 'opener-ne'), out, '--fps', '5']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /out-nonempty/);
});

test('tanpa argumen: petunjuk pakai dan keluar non-nol', () => {
  const r = pack([]);
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /pakai: node pack-artcraft\.mjs/);
});
