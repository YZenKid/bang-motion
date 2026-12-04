import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ReviewError, ffprobeInfo, grayFrames, loadDefaults, run, processErrorMessage } from '../../scripts/review/ffmpeg.mjs';
import { makeClip } from './fixtures.mjs';

test('ffprobeInfo membaca klip sintetis', async () => {
  const p = await makeClip('plain', { seconds: 4, video: 'sweep', audio: { gainDb: -11 } });
  const info = await ffprobeInfo(p);
  assert.ok(Math.abs(info.duration - 4) <= 0.1, `duration ${info.duration}`);
  assert.equal(info.width, 640);
  assert.equal(info.height, 360);
  assert.equal(info.hasAudio, true);
});

test('ffprobeInfo klip bisu → hasAudio false', async () => {
  const p = await makeClip('mute', { seconds: 2, video: 'static', audio: null });
  const info = await ffprobeInfo(p);
  assert.equal(info.hasAudio, false);
  assert.equal(info.width, 640);
});

test('berkas hilang → ReviewError dengan exit 2', async () => {
  await assert.rejects(ffprobeInfo('/tidak/ada.mp4'), (e) => {
    assert.ok(e instanceof ReviewError);
    assert.equal(e.exit, 2);
    return true;
  });
});

test('grayFrames mengembalikan fps*durasi frame (±1) dengan panjang w*h', async () => {
  const p = await makeClip('plain', { seconds: 4, video: 'sweep', audio: { gainDb: -11 } });
  const frames = await grayFrames(p, { fps: 10, w: 96, h: 54 });
  assert.ok(Math.abs(frames.length - 40) <= 1, `frames ${frames.length}`);
  for (const f of frames) {
    assert.ok(f instanceof Uint8Array);
    assert.equal(f.length, 96 * 54);
  }
  // fitur halus: bukan gambar datar
  const f0 = frames[0];
  assert.ok(Math.max(...f0) - Math.min(...f0) > 20);
});

test('path dengan spasi dan Unicode tetap terbaca', async () => {
  const p = await makeClip('plain', { seconds: 4, video: 'sweep', audio: { gainDb: -11 } });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-review-'));
  const sub = path.join(dir, 'ber spasi é');
  fs.mkdirSync(sub);
  const q = path.join(sub, 'x.mp4');
  fs.copyFileSync(p, q);
  const info = await ffprobeInfo(q);
  assert.equal(info.width, 640);
  const frames = await grayFrames(q, { fps: 5, w: 32, h: 18 });
  assert.ok(frames.length >= 19);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('loadDefaults membaca nilai persis', () => {
  const d = loadDefaults();
  assert.equal(d.g2.maxFreeze, 0.8);
  assert.equal(d.g6.minLogScale, 0.03);
  assert.equal(d.a1.min, -16);
  assert.equal(d.severity.L3, 'warn');
  assert.equal(d.chapters.fallbackWindow, 10);
  assert.equal(d.allowSilenceWarnShare, 0.2);
  assert.equal(d.a5.declineLu, 2);
  assert.equal(d.a5.declinePercentile, 0.9);
  assert.equal(d.a5.declineWarmupSec, 0.4);
});

test('proses yang dibunuh sinyal → ReviewError satu kalimat menyebut sinyal, tanpa argv', async () => {
  await assert.rejects(run('sh', ['-c', 'kill -KILL $$', 'argv-rahasia-panjang']), (e) => {
    assert.ok(e instanceof ReviewError);
    assert.match(e.message, /SIGKILL/);
    assert.match(e.message, /jalankan ulang/);
    assert.doesNotMatch(e.message, /argv-rahasia-panjang|kill -KILL/);
    assert.equal(e.message.split('\n').length, 1);
    return true;
  });
});

test('processErrorMessage: galat non-sinyal pendek, tanpa daftar argumen', () => {
  const err = Object.assign(new Error('Command failed: ffmpeg -i a.mp4 -vf panjang sekali\nstderr baris'), { code: 'EPIPE' });
  const m = processErrorMessage('ffmpeg', err);
  assert.doesNotMatch(m, /-vf panjang/);
  assert.equal(m.split('\n').length, 1);
  assert.match(m, /ffmpeg/);
  const big = Object.assign(new Error('stdout maxBuffer length exceeded'), { code: 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER' });
  assert.match(processErrorMessage('ffmpeg', big), /maxBuffer/);
  const sig = Object.assign(new Error('Command failed: ffmpeg x'), { code: null, signal: 'SIGTERM' });
  assert.match(processErrorMessage('ffmpeg', sig), /SIGTERM/);
});
