import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  LedgerError, canonicalJson, entryHash, readLedger, verifyChain, appendEntry, history,
} from '../../scripts/review/ledger.mjs';
import { ReviewError } from '../../scripts/review/ffmpeg.mjs';

const LEDGER_URL = pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../scripts/review/ledger.mjs')).href;
const isRoot = process.getuid?.() === 0;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const fixedNow = () => new Date('2026-12-04T10:00:00.000Z');

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bm-ledger-'));
}
function withDir(fn) {
  const dir = tmpDir();
  try {
    return fn(dir);
  } finally {
    try { fs.chmodSync(dir, 0o755); } catch { /* sudah hilang */ }
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
function fields(episode, seed = episode, extra = {}) {
  return {
    episode,
    tool: { name: 'bang-motion-review', version: '1.22.0' },
    video: { name: `${episode}.mp4`, sha256: sha(seed), duration: 61.5, width: 1920, height: 1080 },
    seriesSha256: null,
    declared: null,
    fingerprint: { v: 1, duration: 61.5, chapters: 2, shots: [0.5, 0.5], energy: null, camera: null, palette: null, layout: null, loudness: null },
    verdict: { G0: 'PASS', G7: 'NA' },
    ...extra,
  };
}
function build(dir, n) {
  for (let i = 1; i <= n; i++) appendEntry(dir, fields(`ep0${i}`), { now: fixedNow });
}
const ledgerPath = (dir) => path.join(dir, 'LEDGER.json');
const bytes = (dir) => fs.readFileSync(ledgerPath(dir));
function rewrite(dir, fn) {
  const doc = JSON.parse(fs.readFileSync(ledgerPath(dir), 'utf8'));
  fn(doc);
  fs.writeFileSync(ledgerPath(dir), `${JSON.stringify(doc, null, 2)}\n`);
}
const listing = (dir) => fs.readdirSync(dir).sort();

test('ledger kosong: baca, tambah entri pertama, rantai valid', () => withDir((dir) => {
  const r = readLedger(dir);
  assert.equal(r.entries.length, 0);
  assert.equal(r.path, ledgerPath(dir));
  const { appended, entry } = appendEntry(dir, fields('ep01'), { now: fixedNow });
  assert.equal(appended, true);
  assert.equal(entry.seq, 1);
  assert.equal(entry.prev, '0'.repeat(64));
  assert.equal(entry.revision, 1);
  assert.equal(entry.recordedAt, '2026-12-04T10:00:00.000Z');
  assert.equal(entry.hash, entryHash(entry));
  const back = readLedger(dir);
  assert.equal(back.entries.length, 1);
  assert.deepEqual(back.entries[0], entry);
  assert.deepEqual(verifyChain(back.entries), { ok: true });
  const raw = bytes(dir).toString('utf8');
  assert.ok(raw.endsWith('\n') && raw.startsWith('{\n  "format": "bang-motion-ledger/1"'));
  assert.deepEqual(listing(dir), ['LEDGER.json']); // tanpa sisa sementara atau kunci
}));

test('rantai: entri berikutnya menaut ke hash sebelumnya', () => withDir((dir) => {
  build(dir, 3);
  const { entries } = readLedger(dir);
  assert.deepEqual(entries.map((e) => e.seq), [1, 2, 3]);
  assert.equal(entries[1].prev, entries[0].hash);
  assert.equal(entries[2].prev, entries[1].hash);
}));

test('canonicalJson: urutan kunci tidak memengaruhi, array tetap berurutan, hash stabil', () => {
  assert.equal(canonicalJson({ b: 1, a: { d: [3, 1, 2], c: 'x' } }), '{"a":{"c":"x","d":[3,1,2]},"b":1}');
  assert.equal(canonicalJson({ a: 1, b: 2 }), canonicalJson({ b: 2, a: 1 }));
  assert.notEqual(canonicalJson([1, 2]), canonicalJson([2, 1]));
  assert.equal(canonicalJson(null), 'null');
  assert.equal(canonicalJson('a"b'), '"a\\"b"');
  const e1 = { z: 1, a: [1, { y: 2, x: 3 }], hash: 'ignored' };
  const e2 = { a: [1, { x: 3, y: 2 }], z: 1 };
  assert.equal(entryHash(e1), entryHash(e2)); // kunci "hash" tidak ikut
  assert.match(entryHash(e2), /^[0-9a-f]{64}$/);
  // dua jalan dengan now tetap menghasilkan hash identik
  const a = withDir((d) => appendEntry(d, fields('ep01'), { now: fixedNow }).entry.hash);
  const b = withDir((d) => appendEntry(d, fields('ep01'), { now: fixedNow }).entry.hash);
  assert.equal(a, b);
});

test('canonicalJson: -0 ditulis "0" (sama dengan 0)', () => {
  assert.equal(canonicalJson(-0), '0');
  assert.equal(canonicalJson({ a: -0 }), canonicalJson({ a: 0 }));
  assert.equal(entryHash({ a: -0 }), entryHash({ a: 0 }));
});

test('canonicalJson menolak nilai yang tak setia (tidak dibuang, tidak jadi null)', () => {
  const circ = { a: 1 };
  circ.self = circ;
  const circArr = [];
  circArr.push(circArr);
  // eslint-disable-next-line no-sparse-arrays
  const sparse = [1, , 3];
  class K { constructor() { this.a = 1; } }
  const bad = {
    undefined_top: undefined,
    undefined_in_object: { a: undefined },
    undefined_in_array: [1, undefined],
    NaN: { a: NaN },
    Infinity: [Infinity],
    '-Infinity': { a: -Infinity },
    function: { f() {} },
    symbol: { s: Symbol('x') },
    bigint: { n: 10n },
    circular_object: circ,
    circular_array: circArr,
    sparse,
    date: { d: new Date(0) },
    map: { m: new Map() },
    class_instance: new K(),
    typed_array: { t: new Uint8Array(2) },
  };
  for (const [name, v] of Object.entries(bad)) {
    assert.throws(() => canonicalJson(v), (e) => e instanceof LedgerError && e.exit === 2, name);
    assert.throws(() => entryHash(name === 'undefined_top' || name === 'class_instance' || name === 'circular_array' || name === 'sparse' ? { v } : v), LedgerError, `entryHash ${name}`);
  }
  // pesan menyebut letak nilai bermasalah
  assert.throws(() => canonicalJson({ fingerprint: { energy: [1, NaN] } }), /fingerprint\.energy\[1\]/);
  // referensi bersama yang tidak melingkar boleh
  const shared = { k: 1 };
  assert.equal(canonicalJson({ a: shared, b: shared }), '{"a":{"k":1},"b":{"k":1}}');
  // objek tanpa prototipe boleh
  const bare = Object.create(null);
  bare.q = 1;
  assert.equal(canonicalJson(bare), '{"q":1}');
});

test('canonicalJson menolak struktur terlalu dalam tanpa crash tumpukan', () => {
  let v = 1;
  for (let i = 0; i < 5000; i++) v = [v];
  assert.throws(() => canonicalJson(v), LedgerError);
});

test('appendEntry menolak fields yang memuat nilai tak setia, berkas tak berubah', () => withDir((dir) => {
  build(dir, 1);
  const before = bytes(dir);
  assert.throws(() => appendEntry(dir, fields('ep02', 'x', { verdict: { G0: undefined } })), LedgerError);
  assert.throws(() => appendEntry(dir, fields('ep02', 'x', { fingerprint: { energy: [NaN] } })), LedgerError);
  assert.deepEqual(bytes(dir), before);
  assert.deepEqual(listing(dir), ['LEDGER.json']);
}));

test('appendEntry memvalidasi fields minimal dengan pesan jelas', () => withDir((dir) => {
  const cases = [
    [null, /fields/],
    [{ ...fields('a'), episode: '' }, /episode/],
    [{ ...fields('a'), episode: 5 }, /episode/],
    [{ ...fields('a'), episode: '   ' }, /episode/],
    [{ ...fields('a'), video: undefined }, /video\.sha256/],
    [{ ...fields('a'), video: { sha256: 'abc' } }, /video\.sha256/],
    [{ ...fields('a'), video: { sha256: sha('a').toUpperCase() } }, /video\.sha256/],
    [fields('a', 'a', { seq: 9 }), /seq/],
    [fields('a', 'a', { hash: 'x' }), /hash/],
    [fields('a', 'a', { prev: 'x' }), /prev/],
    [fields('a', 'a', { revision: 4 }), /revision/],
    [fields('a', 'a', { recordedAt: 'x' }), /recordedAt/],
  ];
  for (const [f, re] of cases) assert.throws(() => appendEntry(dir, f), (e) => e instanceof LedgerError && re.test(e.message), JSON.stringify(f)?.slice(0, 60));
  assert.deepEqual(listing(dir), []);
}));

test('idempoten: sha sama tidak menambah; sha berbeda menaikkan revision', () => withDir((dir) => {
  const first = appendEntry(dir, fields('ep02', 'v1'), { now: fixedNow });
  assert.equal(first.appended, true);
  const before = bytes(dir);
  const again = appendEntry(dir, fields('ep02', 'v1'), { now: () => new Date('2027-01-01T00:00:00Z') });
  assert.equal(again.appended, false);
  assert.deepEqual(again.entry, first.entry);
  assert.equal(readLedger(dir).entries.length, 1);
  assert.deepEqual(bytes(dir), before);
  const rev = appendEntry(dir, fields('ep02', 'v2'), { now: fixedNow });
  assert.equal(rev.appended, true);
  assert.equal(rev.entry.seq, 2);
  assert.equal(rev.entry.revision, 2);
  // kembali ke sha pertama: entri terakhir episode ini berbeda, jadi menjadi revision 3
  const back = appendEntry(dir, fields('ep02', 'v1'), { now: fixedNow });
  assert.equal(back.appended, true);
  assert.equal(back.entry.revision, 3);
  // episode lain tidak ikut menghitung revision
  const other = appendEntry(dir, fields('ep03', 'v1'), { now: fixedNow });
  assert.equal(other.entry.revision, 1);
  assert.deepEqual(verifyChain(readLedger(dir).entries), { ok: true });
}));

test('entri yang dikembalikan tidak berbagi referensi dengan masukan', () => withDir((dir) => {
  const f = fields('ep01');
  const { entry } = appendEntry(dir, f, { now: fixedNow });
  f.verdict.G0 = 'FAIL';
  entry.verdict.G7 = 'FAIL';
  assert.equal(readLedger(dir).entries[0].verdict.G0, 'PASS');
  assert.equal(readLedger(dir).entries[0].verdict.G7, 'NA');
}));

test('history: mengecualikan episode berjalan, revisi terbaru per episode, urut seq, n terakhir', () => withDir((dir) => {
  const a = appendEntry(dir, fields('ep01', 'a1'), { now: fixedNow }).entry; // seq1
  appendEntry(dir, fields('ep02', 'b1'), { now: fixedNow }); // seq2
  const a2 = appendEntry(dir, fields('ep01', 'a2'), { now: fixedNow }).entry; // seq3
  const c = appendEntry(dir, fields('ep03', 'c1'), { now: fixedNow }).entry; // seq4
  const b2 = appendEntry(dir, fields('ep02', 'b2'), { now: fixedNow }).entry; // seq5
  const d = appendEntry(dir, fields('ep04', 'd1'), { now: fixedNow }).entry; // seq6
  const { entries } = readLedger(dir);
  assert.deepEqual(history(entries, 'ep04', 10).map((e) => e.hash), [a2, c, b2].map((e) => e.hash));
  assert.deepEqual(history(entries, 'ep04', 2).map((e) => e.seq), [4, 5]);
  assert.deepEqual(history(entries, 'ep01', 10).map((e) => e.episode), ['ep03', 'ep02', 'ep04']);
  assert.ok(!history(entries, 'ep04', 10).some((e) => e.episode === 'ep04'));
  assert.ok(!history(entries, 'ep01', 10).some((e) => e.hash === a.hash));
  assert.deepEqual(history(entries, 'zzz', 99).length, 4);
  assert.equal(d.seq, 6);
}));

test('history: n <= 0, NaN, kosong → []', () => withDir((dir) => {
  build(dir, 3);
  const { entries } = readLedger(dir);
  assert.deepEqual(history(entries, 'x', 0), []);
  assert.deepEqual(history(entries, 'x', -3), []);
  assert.deepEqual(history(entries, 'x', NaN), []);
  assert.deepEqual(history([], 'x', 5), []);
  assert.equal(history(entries, 'x', 2.9).length, 2);
}));

function expectTamper(dir, entryNo) {
  const before = bytes(dir);
  assert.throws(() => readLedger(dir), (e) => e instanceof LedgerError && e instanceof ReviewError && e.exit === 2
    && /entri/.test(e.message) && new RegExp(`entri ${entryNo}\\b`).test(e.message), 'readLedger');
  assert.throws(() => appendEntry(dir, fields('ep99'), { now: fixedNow }), (e) => e instanceof LedgerError && e.exit === 2
    && new RegExp(`entri ${entryNo}\\b`).test(e.message), 'appendEntry');
  assert.deepEqual(bytes(dir), before, 'byte berkas tidak berubah');
  assert.deepEqual(listing(dir), ['LEDGER.json'], 'tanpa sisa sementara/kunci');
}

test('tamper: ubah satu angka sidik jari entri 1', () => withDir((dir) => {
  build(dir, 3);
  rewrite(dir, (d) => { d.entries[0].fingerprint.duration = 99.5; });
  expectTamper(dir, 1);
}));

test('tamper: hapus entri 1 dari tiga', () => withDir((dir) => {
  build(dir, 3);
  rewrite(dir, (d) => { d.entries.splice(0, 1); });
  expectTamper(dir, 1);
}));

test('tamper: hapus entri di tengah', () => withDir((dir) => {
  build(dir, 3);
  rewrite(dir, (d) => { d.entries.splice(1, 1); });
  expectTamper(dir, 2);
}));

test('tamper: tukar entri 2 dan 3', () => withDir((dir) => {
  build(dir, 3);
  rewrite(dir, (d) => { [d.entries[1], d.entries[2]] = [d.entries[2], d.entries[1]]; });
  expectTamper(dir, 2);
}));

test('tamper: ubah episode entri terakhir', () => withDir((dir) => {
  build(dir, 3);
  rewrite(dir, (d) => { d.entries[2].episode = 'palsu'; });
  expectTamper(dir, 3);
}));

test('tamper: hash dihitung ulang tanpa menyambung entri sesudahnya', () => withDir((dir) => {
  build(dir, 3);
  rewrite(dir, (d) => {
    d.entries[0].verdict.G0 = 'FAIL';
    const { hash: _h, ...rest } = d.entries[0];
    d.entries[0].hash = entryHash(rest);
  });
  expectTamper(dir, 2); // prev entri 2 tidak lagi cocok
}));

test('tamper: kunci hash hilang, seq melompat, prev diubah, revision diubah', () => {
  const muts = [
    [(d) => { delete d.entries[1].hash; }, 2],
    [(d) => { d.entries[1].seq = 5; }, 2],
    [(d) => { d.entries[1].prev = 'f'.repeat(64); }, 2],
    [(d) => { d.entries[0].prev = ''; }, 1],
    [(d) => { d.entries[1].hash = 'xyz'; }, 2],
    [(d) => { d.entries[0] = null; }, 1],
    [(d) => { d.entries[2] = 'bukan objek'; }, 3],
  ];
  for (const [mut, no] of muts) {
    withDir((dir) => {
      build(dir, 3);
      rewrite(dir, mut);
      expectTamper(dir, no);
    });
  }
});

test('revision tidak berurutan terdeteksi walau hash dihitung ulang benar', () => withDir((dir) => {
  build(dir, 2);
  rewrite(dir, (d) => {
    const e = d.entries[1];
    e.revision = 7;
    e.hash = entryHash(e);
  });
  expectTamper(dir, 2);
}));

test('JSON rusak, format salah, entries bukan array, isi paling luar bukan objek, kunci ekstra → LedgerError', () => {
  const cases = {
    'json rusak': '{"format": "bang-motion-ledger/1", "entries": [',
    kosong: '',
    bom: '﻿{"format":"bang-motion-ledger/1","entries":[]}',
    'format salah': '{"format":"lain/9","entries":[]}',
    'format hilang': '{"entries":[]}',
    'entries bukan array': '{"format":"bang-motion-ledger/1","entries":{}}',
    'entries hilang': '{"format":"bang-motion-ledger/1"}',
    'array paling luar': '[]',
    'null paling luar': 'null',
    'kunci ekstra': '{"format":"bang-motion-ledger/1","entries":[],"catatan":"x"}',
  };
  for (const [name, text] of Object.entries(cases)) {
    withDir((dir) => {
      fs.writeFileSync(ledgerPath(dir), text);
      assert.throws(() => readLedger(dir), (e) => e instanceof LedgerError && e.exit === 2, name);
      assert.throws(() => appendEntry(dir, fields('ep01')), LedgerError, name);
      assert.equal(bytes(dir).toString('utf8'), text, `${name}: berkas tak berubah`);
      assert.deepEqual(listing(dir), ['LEDGER.json'], name);
    });
  }
});

test('entries kosong yang valid dibaca; LEDGER.json berupa folder → LedgerError bukan crash', () => {
  withDir((dir) => {
    fs.writeFileSync(ledgerPath(dir), '{"format":"bang-motion-ledger/1","entries":[]}\n');
    assert.equal(readLedger(dir).entries.length, 0);
    assert.equal(appendEntry(dir, fields('ep01'), { now: fixedNow }).entry.seq, 1);
  });
  withDir((dir) => {
    fs.mkdirSync(ledgerPath(dir));
    assert.throws(() => readLedger(dir), LedgerError);
    assert.throws(() => appendEntry(dir, fields('ep01')), LedgerError);
    assert.deepEqual(listing(dir), ['LEDGER.json']);
  });
});

test('verifyChain mengembalikan index dan alasan', () => withDir((dir) => {
  build(dir, 3);
  const { entries } = readLedger(dir);
  assert.deepEqual(verifyChain([]), { ok: true });
  const tampered = structuredClone(entries);
  tampered[1].video.duration = 1;
  const r = verifyChain(tampered);
  assert.equal(r.ok, false);
  assert.equal(r.index, 1);
  assert.match(r.reason, /hash/);
  assert.equal(verifyChain('x').ok, false);
}));

test('appendEntry read-only: LedgerError "tidak bisa ditulis", tanpa sisa, byte sama', { skip: isRoot }, () => withDir((dir) => {
  build(dir, 1);
  const before = bytes(dir);
  fs.chmodSync(dir, 0o555);
  assert.throws(() => appendEntry(dir, fields('ep02'), { now: fixedNow }),
    (e) => e instanceof LedgerError && e.exit === 2 && /tidak bisa ditulis/.test(e.message));
  fs.chmodSync(dir, 0o755);
  assert.deepEqual(listing(dir), ['LEDGER.json']);
  assert.deepEqual(bytes(dir), before);
}));

test('appendEntry read-only pada folder kosong: tidak ada berkas dibuat', { skip: isRoot }, () => withDir((dir) => {
  fs.chmodSync(dir, 0o555);
  assert.throws(() => appendEntry(dir, fields('ep01'), { now: fixedNow }), /tidak bisa ditulis/);
  fs.chmodSync(dir, 0o755);
  assert.deepEqual(listing(dir), []);
}));

test('folder seri tidak ada → ReviewError exit 2, folder tidak dibuat', () => {
  const base = tmpDir();
  try {
    const missing = path.join(base, 'tidak', 'ada');
    assert.throws(() => appendEntry(missing, fields('ep01')),
      (e) => e instanceof ReviewError && e.exit === 2 && e.message === `folder seri tidak ada: ${missing}`);
    assert.equal(fs.existsSync(missing), false);
    assert.equal(fs.existsSync(path.join(base, 'tidak')), false);
    // bukan folder
    const f = path.join(base, 'berkas');
    fs.writeFileSync(f, 'x');
    assert.throws(() => appendEntry(f, fields('ep01')), /folder seri tidak ada/);
    // readLedger pada folder yang tidak ada: tidak ada berkas → kosong
    assert.equal(readLedger(missing).entries.length, 0);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('kegagalan sebelum rename: berkas sementara dan kunci dibersihkan, ledger tak berubah', () => withDir((dir) => {
  build(dir, 1);
  const before = bytes(dir);
  let seen = null;
  assert.throws(() => appendEntry(dir, fields('ep02'), {
    now: fixedNow,
    beforeRename: (tmp) => { seen = tmp; assert.ok(fs.existsSync(tmp)); throw new Error('simulasi gagal'); },
  }), LedgerError);
  assert.ok(seen && path.dirname(seen) === dir, 'berkas sementara di folder yang sama');
  assert.ok(path.basename(seen).includes(String(process.pid)));
  assert.deepEqual(listing(dir), ['LEDGER.json']);
  assert.deepEqual(bytes(dir), before);
  // dapat menambah lagi setelahnya (kunci terlepas)
  assert.equal(appendEntry(dir, fields('ep02'), { now: fixedNow }).appended, true);
}));

test('nama berkas sementara unik antar panggilan', () => withDir((dir) => {
  const names = [];
  for (let i = 1; i <= 3; i++) {
    appendEntry(dir, fields(`ep0${i}`), { now: fixedNow, beforeRename: (t) => names.push(path.basename(t)) });
  }
  assert.equal(new Set(names).size, 3);
  assert.ok(names.every((n) => n.endsWith('.tmp') && n.startsWith('.LEDGER.json.')));
}));

test('penulis lain mengubah berkas sebelum rename → tidak ditimpa, LedgerError, tanpa sisa', () => withDir((dir) => {
  build(dir, 1);
  const intruder = '{"format":"bang-motion-ledger/1","entries":[]}\n';
  assert.throws(() => appendEntry(dir, fields('ep02'), {
    now: fixedNow,
    beforeRename: () => fs.writeFileSync(ledgerPath(dir), intruder),
  }), (e) => e instanceof LedgerError && /berubah/.test(e.message));
  assert.equal(bytes(dir).toString('utf8'), intruder);
  assert.deepEqual(listing(dir), ['LEDGER.json']);
}));

test('kunci: kunci milik proses hidup menahan penulisan, tidak ada perubahan', () => withDir((dir) => {
  build(dir, 1);
  const before = bytes(dir);
  const lock = path.join(dir, 'LEDGER.json.lock');
  fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, token: 'lain' }));
  assert.throws(() => appendEntry(dir, fields('ep02'), { now: fixedNow, lockTimeoutMs: 60 }),
    (e) => e instanceof LedgerError && /sedang ditulis/.test(e.message));
  assert.deepEqual(bytes(dir), before);
  assert.ok(fs.existsSync(lock), 'kunci orang lain tidak dihapus');
  assert.deepEqual(listing(dir), ['LEDGER.json', 'LEDGER.json.lock']);
}));

test('kunci basi (pemilik sudah mati) diambil alih', () => withDir((dir) => {
  const dead = spawnSync(process.execPath, ['-e', '0']);
  assert.equal(dead.status, 0);
  fs.writeFileSync(path.join(dir, 'LEDGER.json.lock'), JSON.stringify({ pid: dead.pid, token: 'mati' }));
  const r = appendEntry(dir, fields('ep01'), { now: fixedNow, lockTimeoutMs: 200 });
  assert.equal(r.appended, true);
  assert.deepEqual(listing(dir), ['LEDGER.json']);
}));

test('kunci basi (terlalu tua) dan kunci rusak diambil alih', () => {
  for (const content of [JSON.stringify({ pid: process.pid, token: 'tua' }), 'bukan json']) {
    withDir((dir) => {
      const lock = path.join(dir, 'LEDGER.json.lock');
      fs.writeFileSync(lock, content);
      const old = new Date(Date.now() - 3_600_000);
      fs.utimesSync(lock, old, old);
      const r = appendEntry(dir, fields('ep01'), { now: fixedNow, lockTimeoutMs: 200, lockStaleMs: 1000 });
      assert.equal(r.appended, true);
      assert.deepEqual(listing(dir), ['LEDGER.json']);
    });
  }
});

test('idempoten tidak meninggalkan kunci', () => withDir((dir) => {
  build(dir, 1);
  appendEntry(dir, fields('ep01'), { now: fixedNow });
  assert.deepEqual(listing(dir), ['LEDGER.json']);
}));

test('balapan: banyak proses menambah bersamaan, tidak ada entri yang hilang, rantai valid', async () => {
  const dir = tmpDir();
  try {
    const script = `
      import { appendEntry } from ${JSON.stringify(LEDGER_URL)};
      import crypto from 'node:crypto';
      const who = process.argv[1];
      for (let i = 0; i < 5; i++) {
        const sha = crypto.createHash('sha256').update(who + i).digest('hex');
        appendEntry(${JSON.stringify(dir)}, {
          episode: who + '-' + i, tool: {name:'t', version:'1'},
          video: {name:'v.mp4', sha256: sha, duration: 1, width: 2, height: 2},
          seriesSha256: null, declared: null, fingerprint: null, verdict: {},
        }, { lockTimeoutMs: 20000 });
      }`;
    const run = (who) => new Promise((resolve) => {
      const p = spawn(process.execPath, ['--input-type=module', '-e', script, who], { stdio: ['ignore', 'ignore', 'pipe'] });
      let err = '';
      p.stderr.on('data', (d) => { err += d; });
      p.on('close', (code) => resolve({ code, err }));
    });
    const results = await Promise.all(['a', 'b', 'c', 'd'].map(run));
    for (const r of results) assert.equal(r.code, 0, r.err);
    const { entries } = readLedger(dir);
    assert.equal(entries.length, 20);
    assert.deepEqual(verifyChain(entries), { ok: true });
    assert.equal(new Set(entries.map((e) => e.episode)).size, 20);
    assert.deepEqual(listing(dir), ['LEDGER.json']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ---- Fix round 1 ----

test('BATAS: pemotongan entri terbaru, entries dikosongkan, berkas dihapus/diganti TIDAK terdeteksi rantai', () => {
  withDir((dir) => {
    build(dir, 3);
    rewrite(dir, (d) => { d.entries.length = 2; }); // rollback ke N-1
    const r = readLedger(dir);
    assert.equal(r.entries.length, 2);
    assert.deepEqual(verifyChain(r.entries), { ok: true });
    // dan penulisan berikutnya menyambung dari ekor yang dipotong tanpa protes
    assert.equal(appendEntry(dir, fields('ep09'), { now: fixedNow }).entry.seq, 3);
  });
  withDir((dir) => {
    build(dir, 3);
    rewrite(dir, (d) => { d.entries.length = 0; });
    assert.equal(readLedger(dir).entries.length, 0);
    assert.equal(appendEntry(dir, fields('ep09'), { now: fixedNow }).entry.seq, 1);
  });
  withDir((dir) => {
    build(dir, 3);
    fs.unlinkSync(ledgerPath(dir));
    assert.equal(readLedger(dir).entries.length, 0);
  });
  withDir((dir) => { // berkas lama dikembalikan utuh
    build(dir, 2);
    const old = bytes(dir);
    build(dir, 3);
    fs.writeFileSync(ledgerPath(dir), old);
    assert.equal(readLedger(dir).entries.length, 2);
  });
  withDir((dir) => { // symlink menggantung: dianggap tidak ada berkas
    build(dir, 2);
    fs.unlinkSync(ledgerPath(dir));
    fs.symlinkSync(path.join(dir, 'tidak-ada'), ledgerPath(dir));
    assert.equal(readLedger(dir).entries.length, 0);
  });
});

test('opsi kunci divalidasi', () => withDir((dir) => {
  for (const o of [{ lockTimeoutMs: 0 }, { lockTimeoutMs: -1 }, { lockTimeoutMs: NaN }, { lockTimeoutMs: Infinity },
    { lockTimeoutMs: '5' }, { lockStaleMs: 0 }, { lockStaleMs: 999 }, { lockStaleMs: -5 }, { lockStaleMs: NaN },
    { lockStaleMs: Infinity }]) {
    assert.throws(() => appendEntry(dir, fields('ep01'), o), (e) => e instanceof LedgerError && /opsi lock/.test(e.message), JSON.stringify(o));
  }
  assert.deepEqual(listing(dir), []);
}));

test('kunci symlink menggantung tidak membuat putaran tanpa akhir; tautan diambil alih', () => withDir((dir) => {
  const lock = path.join(dir, 'LEDGER.json.lock');
  const target = path.join(dir, 'tidak-ada');
  fs.symlinkSync(target, lock);
  const t0 = Date.now();
  const r = appendEntry(dir, fields('ep01'), { now: fixedNow, lockTimeoutMs: 200 });
  assert.ok(Date.now() - t0 < 2000);
  assert.equal(r.appended, true);
  assert.equal(fs.existsSync(target), false, 'target tidak pernah dibuat');
  assert.deepEqual(listing(dir), ['LEDGER.json']);
}));

test('kunci symlink ke berkas korban: korban tidak ditulis dan tidak dihapus', () => withDir((dir) => {
  const victim = path.join(dir, 'korban.txt');
  fs.writeFileSync(victim, 'asli');
  fs.symlinkSync(victim, path.join(dir, 'LEDGER.json.lock'));
  const r = appendEntry(dir, fields('ep01'), { now: fixedNow, lockTimeoutMs: 200 });
  assert.equal(r.appended, true);
  assert.equal(fs.readFileSync(victim, 'utf8'), 'asli');
  assert.deepEqual(listing(dir), ['LEDGER.json', 'korban.txt']);
}));

test('kunci berupa folder → LedgerError dalam batas waktu, folder tidak disentuh', () => withDir((dir) => {
  const lock = path.join(dir, 'LEDGER.json.lock');
  fs.mkdirSync(lock);
  fs.writeFileSync(path.join(lock, 'x'), 'x');
  const t0 = Date.now();
  assert.throws(() => appendEntry(dir, fields('ep01'), { lockTimeoutMs: 200 }), (e) => e instanceof LedgerError && /bukan berkas biasa/.test(e.message));
  assert.ok(Date.now() - t0 < 2000);
  assert.ok(fs.existsSync(path.join(lock, 'x')));
}));

test('kunci diambil proses lain sebelum rename → LedgerError, ledger tak berubah, kunci orang lain utuh', () => withDir((dir) => {
  build(dir, 1);
  const before = bytes(dir);
  const lock = path.join(dir, 'LEDGER.json.lock');
  const other = JSON.stringify({ pid: process.pid, token: 'orang-lain' });
  assert.throws(() => appendEntry(dir, fields('ep02'), {
    now: fixedNow, beforeRename: () => fs.writeFileSync(lock, other),
  }), (e) => e instanceof LedgerError && /kunci/.test(e.message));
  assert.deepEqual(bytes(dir), before);
  assert.equal(fs.readFileSync(lock, 'utf8'), other, 'kunci milik orang lain tidak dihapus');
  assert.deepEqual(listing(dir).filter((n) => n.includes('.tmp') || n.includes('.stale')), []);
}));

test('entri hilang setelah rename (ditimpa penulis lain) → LedgerError, bukan appended:true', () => withDir((dir) => {
  build(dir, 1);
  assert.throws(() => appendEntry(dir, fields('ep02'), {
    now: fixedNow,
    afterRename: (file) => fs.writeFileSync(file, '{"format":"bang-motion-ledger/1","entries":[]}\n'),
  }), (e) => e instanceof LedgerError && /hilang/.test(e.message));
}));

const KNOWN_RACE = /kunci LEDGER\.json\.lock hilang atau diambil proses lain|LEDGER\.json berubah saat sedang ditulis|entri baru hilang akibat balapan/;

test('balapan terkendali dari kunci basi (pid mati): 10 penambah serentak x 20 putaran, cabang race terpicu, tidak ada entri yang dikabarkan lalu hilang', async (t) => {
  let raceCount = 0;
  const dead = spawnSync(process.execPath, ['-e', '0']);
  // Injeksi terkendali: sebagian penambah melepas kunci tepat sebelum rename untuk memicu cabang
  // "kunci hilang atau diambil proses lain" (sisa balapan yang didokumentasikan di ledger.mjs).
  // Ini memperkuat uji: cabang race benar-benar dilalui, bukan sekadar dihitung dari 0.
  const script = (dir) => `
    import { appendEntry } from ${JSON.stringify(LEDGER_URL)};
    import fs from 'node:fs';
    import path from 'node:path';
    import crypto from 'node:crypto';
    const dir = ${JSON.stringify(dir)};
    const who = process.argv[1];
    const race = process.argv[2] === 'race';
    const sha = crypto.createHash('sha256').update('r' + who).digest('hex');
    const o = { lockTimeoutMs: 30000 };
    if (race) o.beforeRename = () => { try { fs.unlinkSync(path.join(dir, 'LEDGER.json.lock')); } catch {} };
    try {
      const r = appendEntry(dir, {
        episode: 'ep-' + who, tool: {name:'t', version:'1'},
        video: {name:'v.mp4', sha256: sha, duration: 1, width: 2, height: 2},
        seriesSha256: null, declared: null, fingerprint: null, verdict: {},
      }, o);
      console.log(JSON.stringify({ ok: true, appended: r.appended, hash: r.entry.hash, episode: 'ep-' + who }));
    } catch (e) { console.log(JSON.stringify({ ok: false, err: e.message, episode: 'ep-' + who })); }`;
  const ROUNDS = 20;
  const ADDERS = 10;
  let totalEntries = 0;
  for (let round = 0; round < ROUNDS; round++) {
    const dir = tmpDir();
    try {
      fs.writeFileSync(path.join(dir, 'LEDGER.json.lock'), JSON.stringify({ pid: dead.pid, token: 'mati' }));
      const run = (who, race) => new Promise((resolve) => {
        const args = ['--input-type=module', '-e', script(dir), who];
        if (race) args.push('race');
        const p = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
        let out = '';
        let err = '';
        p.stdout.on('data', (d) => { out += d; });
        p.stderr.on('data', (d) => { err += d; });
        p.on('close', (code) => resolve({ code, out, err }));
      });
      // Empat dari sepuluh penambah disuntik agar cabang race terpicu tiap putaran; sisanya menulis normal.
      const res = await Promise.all(Array.from({ length: ADDERS }, (_, i) => run(`w${i}`, i % 3 === 0)));
      const { entries } = readLedger(dir);
      assert.deepEqual(verifyChain(entries), { ok: true });
      const hashes = new Set(entries.map((e) => e.hash));
      const episodes = new Set(entries.map((e) => e.episode));
      // Sisa balapan yang didokumentasikan di ledger.mjs: yang kalah mendapat LedgerError yang
      // DILAPORKAN (bukan kehilangan diam-diam). Yang tetap ketat: tiap "berhasil" ada di ledger,
      // tiap galat balapan dilaporkan, entri penambah yang gagal sebelum rename TIDAK tertulis,
      // verifyChain ok, dan kunci orang lain tidak dihapus (tidak ada sisa .lock/.tmp/.stale).
      let ok = 0;
      let raced = 0;
      let racedAfterRename = 0;
      for (const r of res) {
        assert.equal(r.code, 0, r.err);
        const j = JSON.parse(r.out.trim());
        if (j.ok) {
          assert.equal(j.appended, true, `putaran ${round}: video unik harus ditambah`);
          ok++;
          assert.ok(hashes.has(j.hash), `putaran ${round}: entri yang dikabarkan hilang dari ledger`);
          assert.ok(episodes.has(j.episode), `putaran ${round}: episode yang dikabarkan hilang dari ledger`);
        } else {
          assert.match(j.err, KNOWN_RACE, `putaran ${round}: galat di luar balapan yang dikenal: ${j.err}`);
          raced++;
          if (/entri baru hilang/.test(j.err)) racedAfterRename++;
          else assert.ok(!episodes.has(j.episode), `putaran ${round}: entri penambah yang gagal sebelum rename tidak boleh tertulis: ${j.episode}`);
        }
      }
      assert.equal(ok + raced, ADDERS, `putaran ${round}: tiap penambah melapor (berhasil + galat dilaporkan)`);
      assert.ok(ok >= 1, `putaran ${round}: setidaknya satu berhasil`);
      assert.ok(raced >= 1, `putaran ${round}: cabang race harus terpicu`);
      assert.ok(entries.length >= ok && entries.length <= ok + racedAfterRename,
        `putaran ${round}: entri ${entries.length}, berhasil ${ok}, galat sesudah rename ${racedAfterRename}`);
      raceCount += raced;
      totalEntries += entries.length;
      assert.deepEqual(listing(dir), ['LEDGER.json']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  assert.ok(raceCount > 0, 'cabang race harus benar-benar terpicu dalam uji stres terkendali');
  t.diagnostic(`putaran=${ROUNDS} penambah=${ROUNDS * ADDERS} race=${raceCount} entri=${totalEntries}`);
});

test('idempoten hanya bila video, declared dan seriesSha256 sama; selain itu revisi baru', () => withDir((dir) => {
  const base = { seriesSha256: 'a'.repeat(64), declared: { 'camera-signature': 'orbit', 'pacing-curve': 'flat' } };
  const first = appendEntry(dir, fields('ep02', 'v1', base), { now: fixedNow });
  assert.equal(first.appended, true);
  // urutan kunci declared tidak penting (canonicalJson)
  const same = appendEntry(dir, fields('ep02', 'v1', { ...base, declared: { 'pacing-curve': 'flat', 'camera-signature': 'orbit' } }), { now: fixedNow });
  assert.equal(same.appended, false);
  const decl = appendEntry(dir, fields('ep02', 'v1', { ...base, declared: { 'pacing-curve': 'rising' } }), { now: fixedNow });
  assert.equal(decl.appended, true);
  assert.equal(decl.entry.revision, 2);
  const ser = appendEntry(dir, fields('ep02', 'v1', { seriesSha256: 'b'.repeat(64), declared: { 'pacing-curve': 'rising' } }), { now: fixedNow });
  assert.equal(ser.appended, true);
  assert.equal(ser.entry.revision, 3);
  const nul = appendEntry(dir, fields('ep02', 'v1', { seriesSha256: 'b'.repeat(64), declared: null }), { now: fixedNow });
  assert.equal(nul.appended, true);
  assert.equal(nul.entry.revision, 4);
  assert.equal(readLedger(dir).entries.length, 4);
  assert.deepEqual(verifyChain(readLedger(dir).entries), { ok: true });
}));
