// LEDGER.json: catatan episode seri, hanya-tambah, berantai hash (spec §11, v1.22.0).
//
// BATAS YANG DINYATAKAN JUJUR (kalimat yang sama dipakai di references/seri.md):
//   Rantai hash mendeteksi entri lama yang diubah, dihapus, atau ditukar urutannya.
//   Rantai TIDAK mencegah orang yang sengaja menghitung ulang hash untuk menambah
//   atau menulis ulang entri palsu: itu hanya bisa dicegah oleh pertahanan kedua,
//   yaitu brief pekerja yang melarang menyentuh berkas ini, REVIEW.md yang mencetak
//   jumlah entri riwayat, dan folder seri yang sebaiknya disimpan di git.
//
// Format berkas:
//   {"format":"bang-motion-ledger/1","entries":[LedgerEntry, ...]}   (2 spasi + newline;
//   tampilan tidak ikut hash)
//   seq  = indeks + 1 tanpa celah; prev = hash entri sebelumnya ("0" x 64 untuk yang pertama)
//   hash = sha256 hex dari UTF-8 canonicalJson(entri tanpa kunci "hash")
//   revision = jumlah entri episode yang sama sebelumnya + 1 (ikut diperiksa rantai)
//
// canonicalJson: kunci objek diurutkan (sort bawaan, urutan unit kode UTF-16) secara rekursif,
//   array tetap berurutan, angka via JSON.stringify, tanpa spasi. Nilai yang tidak punya bentuk
//   JSON yang setia DITOLAK dengan LedgerError, tidak pernah dibuang diam-diam atau diubah
//   menjadi null: undefined, NaN, Infinity, fungsi, symbol, BigInt, struktur melingkar,
//   lubang pada array, dan objek selain objek polos/array (Date, Map, Set, instance kelas).
//   Pilihan -0: ditulis "0", sama persis dengan 0 (sama dengan JSON.stringify), jadi -0 dan 0
//   menghasilkan hash yang sama dan berkas yang ditulis tidak berbeda dari hash-nya.
//   Kunci ganda dalam teks JSON tidak bisa dideteksi setelah parse; yang diverifikasi adalah
//   nilai hasil parse, dan penulisan berikutnya selalu menormalkan berkas.
//
// Penulisan (appendEntry): satu penulis pada satu waktu lewat berkas kunci LEDGER.json.lock
//   (dibuat dengan flag O_EXCL; kunci yang pemiliknya sudah mati atau umurnya melewati batas
//   dianggap basi dan diambil alih). Di dalam kunci: rantai diverifikasi, isi berkas dibaca,
//   dan tepat sebelum rename isinya dibaca lagi lalu dibandingkan; berbeda berarti penulis lain
//   yang tidak memakai kunci menyentuh berkas, jadi penulisan dibatalkan (tidak menimpa).
//   Berkas sementara bernama unik (pid + acak dari crypto) di folder yang sama, di-fsync, lalu
//   di-rename; tidak pernah tersisa bila gagal.
//   Sisa balapan yang diketahui: (1) dua proses sama-sama menganggap satu kunci basi lalu
//   mengambilnya bersamaan; (2) penulis tanpa kunci yang menyentuh berkas di antara pembacaan
//   terakhir dan rename (jendela sangat sempit). Keduanya butuh proses lain yang sengaja
//   berjalan bersamaan di folder yang sama; tanpa dependensi tidak ada kunci lintas-proses di
//   atas sistem berkas biasa yang menutupnya sepenuhnya.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ReviewError } from './ffmpeg.mjs';

export const LEDGER_FORMAT = 'bang-motion-ledger/1';
export const LEDGER_FILE = 'LEDGER.json';
const LOCK_FILE = 'LEDGER.json.lock';
const ZERO_HASH = '0'.repeat(64);
const HEX64 = /^[0-9a-f]{64}$/;
const MAX_DEPTH = 100;
const RESERVED = ['seq', 'revision', 'prev', 'hash', 'recordedAt'];

export class LedgerError extends ReviewError {
  constructor(message) {
    super(message);
    this.name = 'LedgerError';
    this.exit = 2;
  }
}

const isPlain = (v) => {
  if (v === null || typeof v !== 'object') return false;
  const p = Object.getPrototypeOf(v);
  return p === Object.prototype || p === null;
};

/** Serialisasi kanonik; lihat catatan di atas berkas. Melempar LedgerError untuk nilai yang tak setia. */
export function canonicalJson(value) {
  const stack = [];
  const walk = (v, where, depth) => {
    if (depth > MAX_DEPTH) throw new LedgerError(`struktur terlalu dalam di ${where} (batas ${MAX_DEPTH})`);
    if (v === null) return 'null';
    switch (typeof v) {
      case 'string':
      case 'boolean':
        return JSON.stringify(v);
      case 'number':
        if (!Number.isFinite(v)) throw new LedgerError(`angka tidak valid di ${where}: ${v} (pakai null)`);
        return JSON.stringify(v); // -0 menjadi "0"
      case 'undefined':
        throw new LedgerError(`nilai undefined di ${where} (pakai null)`);
      case 'bigint':
      case 'function':
      case 'symbol':
        throw new LedgerError(`tipe tidak didukung di ${where}: ${typeof v}`);
      default:
        break;
    }
    if (stack.includes(v)) throw new LedgerError(`struktur melingkar di ${where}`);
    stack.push(v);
    let out;
    if (Array.isArray(v)) {
      const parts = [];
      for (let i = 0; i < v.length; i++) {
        if (!(i in v)) throw new LedgerError(`lubang pada array di ${where}[${i}]`);
        parts.push(walk(v[i], `${where}[${i}]`, depth + 1));
      }
      out = `[${parts.join(',')}]`;
    } else if (isPlain(v)) {
      const parts = Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${walk(v[k], `${where}.${k}`, depth + 1)}`);
      out = `{${parts.join(',')}}`;
    } else {
      throw new LedgerError(`objek bukan polos di ${where}: ${v.constructor?.name ?? 'objek'} (hanya objek polos dan array)`);
    }
    stack.pop();
    return out;
  };
  return walk(value, '$', 0);
}

/** sha256 hex dari canonicalJson(entri tanpa kunci "hash"). */
export function entryHash(entry) {
  if (!isPlain(entry)) throw new LedgerError('entri harus objek polos');
  const { hash: _drop, ...rest } = entry;
  return crypto.createHash('sha256').update(canonicalJson(rest), 'utf8').digest('hex');
}

function checkShape(e) {
  if (!isPlain(e)) return 'bukan objek';
  if (typeof e.hash !== 'string' || !HEX64.test(e.hash)) return 'kunci "hash" hilang atau bukan sha256 hex 64 karakter';
  if (typeof e.episode !== 'string' || e.episode === '') return 'kunci "episode" hilang atau kosong';
  if (!Number.isInteger(e.revision) || e.revision < 1) return 'kunci "revision" harus bilangan bulat >= 1';
  if (typeof e.recordedAt !== 'string' || e.recordedAt === '') return 'kunci "recordedAt" hilang';
  if (!isPlain(e.video) || typeof e.video.sha256 !== 'string' || !HEX64.test(e.video.sha256)) {
    return 'kunci "video.sha256" hilang atau bukan sha256 hex 64 karakter';
  }
  return null;
}

/** Periksa seluruh rantai. Mengembalikan {ok:true} atau {ok:false, index (0-based), reason}. */
export function verifyChain(entries) {
  if (!Array.isArray(entries)) return { ok: false, index: 0, reason: 'daftar entri bukan array' };
  let prev = ZERO_HASH;
  const revisions = new Map();
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const bad = (reason) => ({ ok: false, index: i, reason });
    const shape = checkShape(e);
    if (shape) return bad(shape);
    if (e.seq !== i + 1) return bad(`seq ${JSON.stringify(e.seq)} tidak sesuai urutan (seharusnya ${i + 1}); entri dihapus, ditambah, atau ditukar`);
    if (e.prev !== prev) return bad('prev tidak sama dengan hash entri sebelumnya; rantai putus');
    let h;
    try {
      h = entryHash(e);
    } catch (err) {
      return bad(`isi entri tidak bisa di-hash: ${err.message}`);
    }
    if (h !== e.hash) return bad('hash tidak cocok dengan isi entri; entri diubah');
    const expectRev = (revisions.get(e.episode) ?? 0) + 1;
    if (e.revision !== expectRev) return bad(`revision ${e.revision} untuk episode "${e.episode}" tidak sesuai (seharusnya ${expectRev})`);
    revisions.set(e.episode, expectRev);
    prev = e.hash;
  }
  return { ok: true };
}

function parseLedger(text, file) {
  let doc;
  try {
    doc = JSON.parse(text);
  } catch (err) {
    throw new LedgerError(`LEDGER.json rusak (bukan JSON valid): ${err.message}; periksa ${file}, jangan disunting dengan tangan`);
  }
  if (!isPlain(doc)) throw new LedgerError(`LEDGER.json rusak: isi paling luar harus objek; periksa ${file}`);
  if (doc.format !== LEDGER_FORMAT) {
    throw new LedgerError(`LEDGER.json berformat tidak dikenal: ${JSON.stringify(doc.format)} (diharapkan "${LEDGER_FORMAT}")`);
  }
  if (!Array.isArray(doc.entries)) throw new LedgerError('LEDGER.json rusak: "entries" harus array');
  const extra = Object.keys(doc).filter((k) => k !== 'format' && k !== 'entries');
  if (extra.length) throw new LedgerError(`LEDGER.json memuat kunci tak dikenal di tingkat atas: ${extra.join(', ')}`);
  const v = verifyChain(doc.entries);
  if (!v.ok) throw new LedgerError(`LEDGER.json rantainya putus di entri ${v.index + 1}: ${v.reason}`);
  return doc.entries;
}

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw new LedgerError(`LEDGER.json tidak bisa dibaca: ${err.code ?? err.message}`);
  }
}

/** Baca dan verifikasi. Berkas tidak ada → entries: []. */
export function readLedger(dir) {
  const file = path.join(dir, LEDGER_FILE);
  const text = readText(file);
  if (text === null) return { entries: [], path: file };
  return { entries: parseLedger(text, file), path: file };
}

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

function writeFail(err) {
  if (err instanceof LedgerError) return err;
  const why = [err.code, err.message].filter(Boolean).join(' ');
  return new LedgerError(`LEDGER.json tidak bisa ditulis: ${why}`);
}

function acquireLock(dir, o) {
  const lockPath = path.join(dir, LOCK_FILE);
  const token = crypto.randomBytes(8).toString('hex');
  const staleMs = o.lockStaleMs ?? 60_000;
  const deadline = Date.now() + (o.lockTimeoutMs ?? 3000);
  for (;;) {
    let fd;
    try {
      fd = fs.openSync(lockPath, 'wx', 0o644);
    } catch (err) {
      if (err.code !== 'EEXIST') throw writeFail(err);
      // Kunci sudah ada: basi (pemilik mati / terlalu tua) atau masih dipakai.
      let stale = false;
      try {
        const age = Date.now() - fs.statSync(lockPath).mtimeMs;
        let pid = null;
        try { pid = JSON.parse(fs.readFileSync(lockPath, 'utf8')).pid; } catch { /* isi rusak: hanya umur yang menentukan */ }
        stale = age > staleMs || (pid !== null && !pidAlive(pid));
      } catch (e2) {
        if (e2.code === 'ENOENT') continue; // baru dilepas, coba lagi
        throw writeFail(e2);
      }
      if (stale) {
        try { fs.unlinkSync(lockPath); } catch (e3) { if (e3.code !== 'ENOENT') throw writeFail(e3); }
        continue;
      }
      if (Date.now() >= deadline) {
        throw new LedgerError('LEDGER.json sedang ditulis proses lain (berkas kunci LEDGER.json.lock ada); tunggu lalu jalankan ulang');
      }
      sleep(25);
      continue;
    }
    try {
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, token }));
      fs.fsyncSync(fd);
    } catch (err) {
      try { fs.closeSync(fd); fd = undefined; fs.unlinkSync(lockPath); } catch { /* abaikan */ }
      throw writeFail(err);
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
    }
    return { lockPath, token };
  }
}

function releaseLock({ lockPath, token }) {
  try {
    const info = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    if (info.token === token) fs.unlinkSync(lockPath);
  } catch { /* sudah hilang atau diambil alih; tidak ada yang bisa dilakukan */ }
}

function fsyncDir(dir) {
  let fd;
  try {
    fd = fs.openSync(dir, 'r');
    fs.fsyncSync(fd);
  } catch { /* beberapa sistem berkas tidak mendukung; abaikan */ } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch { /* abaikan */ }
  }
}

function checkFields(fields) {
  if (!isPlain(fields)) throw new LedgerError('fields entri harus objek polos');
  if (typeof fields.episode !== 'string' || fields.episode.trim() === '') {
    throw new LedgerError('fields.episode harus string tidak kosong');
  }
  if (!isPlain(fields.video) || typeof fields.video.sha256 !== 'string' || !HEX64.test(fields.video.sha256)) {
    throw new LedgerError('fields.video.sha256 harus sha256 hex huruf kecil 64 karakter');
  }
  const bad = RESERVED.filter((k) => k in fields);
  if (bad.length) throw new LedgerError(`fields tidak boleh memuat kunci yang diisi ledger: ${bad.join(', ')}`);
}

/**
 * Tambah satu entri (kontrak: rencana v1.22 Task 6; catatan penulisan di atas berkas).
 * `fields` hanya divalidasi minimal: episode string tidak kosong, video.sha256 64 hex,
 * tidak memuat kunci yang diisi ledger, dan seluruhnya bisa di-canonicalJson.
 * Opsi: now; lockTimeoutMs; lockStaleMs; beforeRename (pengait uji: dipanggil dengan path berkas
 * sementara setelah ditulis dan sebelum rename).
 */
export function appendEntry(dir, fields, o = {}) {
  let st;
  try { st = fs.statSync(dir); } catch { st = null; }
  if (!st || !st.isDirectory()) throw new ReviewError(`folder seri tidak ada: ${dir}`);
  checkFields(fields);
  canonicalJson(fields); // tolak nilai yang tak setia sebelum menyentuh disk

  const file = path.join(dir, LEDGER_FILE);
  const lock = acquireLock(dir, o);
  let tmp = null;
  try {
    const before = readText(file);
    const entries = before === null ? [] : parseLedger(before, file);

    let last = null;
    for (const e of entries) if (e.episode === fields.episode) last = e;
    if (last && last.video.sha256 === fields.video.sha256) {
      return { appended: false, entry: structuredClone(last) };
    }

    const entry = {
      ...structuredClone(fields),
      seq: entries.length + 1,
      revision: last ? last.revision + 1 : 1,
      recordedAt: (o.now ? o.now() : new Date()).toISOString(),
      prev: entries.length ? entries[entries.length - 1].hash : ZERO_HASH,
    };
    entry.hash = entryHash(entry);
    const check = verifyChain([...entries, entry]);
    if (!check.ok) throw new LedgerError(`entri baru tidak lolos verifikasi rantai: ${check.reason}`);

    const text = `${JSON.stringify({ format: LEDGER_FORMAT, entries: [...entries, entry] }, null, 2)}\n`;
    tmp = path.join(dir, `.${LEDGER_FILE}.${process.pid}.${crypto.randomBytes(8).toString('hex')}.tmp`);
    try {
      const fd = fs.openSync(tmp, 'wx', 0o644);
      try {
        fs.writeSync(fd, text);
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      if (o.beforeRename) o.beforeRename(tmp);
      // Baca ulang tepat sebelum rename: berubah sejak dibaca di atas → jangan menimpa.
      if (readText(file) !== before) {
        throw new LedgerError('LEDGER.json berubah saat sedang ditulis (ada penulis lain); tidak ditimpa, jalankan ulang');
      }
      fs.renameSync(tmp, file);
      tmp = null;
    } catch (err) {
      throw writeFail(err);
    }
    fsyncDir(dir);
    return { appended: true, entry: structuredClone(entry) };
  } finally {
    if (tmp) try { fs.unlinkSync(tmp); } catch { /* sudah hilang */ }
    releaseLock(lock);
  }
}

/** Entri terbaru per episode selain `episode`, urut seq, ambil n terakhir. */
export function history(entries, episode, n) {
  const count = Math.floor(Number(n));
  if (!(count > 0)) return [];
  const newest = new Map();
  for (const e of entries) if (e.episode !== episode) newest.set(e.episode, e);
  return [...newest.values()].sort((a, b) => a.seq - b.seq).slice(-count);
}
