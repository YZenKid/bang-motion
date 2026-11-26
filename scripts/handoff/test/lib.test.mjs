// Tes untuk scripts/handoff/lib.mjs — jalankan dari folder yang punya node_modules/puppeteer:
//   PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium HANDOFF_TMP=<folder-sementara> node --test <path>/lib.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readMeta, toFileUrl, needOrExit } from '../lib.mjs';

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets');
const base = mkdtempSync(join(process.env.HANDOFF_TMP || tmpdir(), 'handoff-lib-'));

function copyStarter(name, dirName = name) {
  const dir = join(base, dirName); mkdirSync(dir, { recursive: true });
  const dst = join(dir, 'index.html');
  copyFileSync(join(ASSETS, `starter-${name}.html`), dst);
  return dst;
}
function writePage(dirName, html) {
  const dir = join(base, dirName); mkdirSync(dir, { recursive: true });
  const dst = join(dir, 'index.html'); writeFileSync(dst, html); return dst;
}

test('readMeta: starter-opener = 1920x1080, 8 dtk', async () => {
  const m = await readMeta(copyStarter('opener'));
  assert.equal(m.W, 1920); assert.equal(m.H, 1080); assert.equal(m.DURATION, 8);
});

test('readMeta: starter-explainer-panggung = 12 dtk', async () => {
  assert.equal((await readMeta(copyStarter('explainer-panggung'))).DURATION, 12);
});

test('readMeta: starter-explainer = 22 dtk', async () => {
  assert.equal((await readMeta(copyStarter('explainer'))).DURATION, 22);
});

test('readMeta: halaman 9:16 melaporkan 1080x1920', async () => {
  const p = copyStarter('opener', 'opener916');
  writeFileSync(p, readFileSync(p, 'utf8').replace('const W=1920,H=1080;', 'const W=1080,H=1920;'));
  const m = await readMeta(p);
  assert.equal(m.W, 1080); assert.equal(m.H, 1920);
});

test('readMeta: path berspasi tetap jalan', async () => {
  const p = copyStarter('opener', 'folder dengan spasi');
  assert.equal((await readMeta(p)).DURATION, 8);
});

test('readMeta: starter memiliki seekFrame dan clipsReady', async () => {
  const m = await readMeta(copyStarter('explainer-kartun'));
  assert.equal(m.hasSeekFrame, true); assert.equal(m.hasClips, true);
});

test('readMeta: pageerror masuk ke pesan penolakan', async () => {
  const p = writePage('error', '<!doctype html><script>throw new Error("boom-x")</script>');
  await assert.rejects(readMeta(p, { timeoutMs: 3000 }), /boom-x/);
});

test('readMeta: halaman yang tak pernah siap ditolak sebelum timeout + 5 dtk', async () => {
  const p = writePage('never', '<!doctype html><script>window.OPENER={W:10,H:10,DURATION:1,ready:false}</script>');
  const t0 = Date.now();
  await assert.rejects(readMeta(p, { timeoutMs: 3000 }), /ready|timeout/i);
  assert.ok(Date.now() - t0 < 8000);
});

test('toFileUrl: menambah ?clean=1 dan meng-encode spasi', () => {
  const u = toFileUrl('/tmp/a b/index.html');
  assert.match(u, /^file:\/\/\/tmp\/a%20b\/index\.html\?clean=1$/);
});

test('needOrExit: perintah yang tak ada keluar dengan satu baris petunjuk', async () => {
  const { spawnSync } = await import('node:child_process');
  const lib = join(dirname(fileURLToPath(import.meta.url)), '..', 'lib.mjs');
  const r = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import {needOrExit} from ${JSON.stringify('file://' + lib)}; needOrExit('perintah-yang-tidak-ada-xyz','pasang dulu: contoh')`], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /pasang dulu: contoh/);
  assert.equal(r.stderr.trim().split('\n').length, 1);
});
