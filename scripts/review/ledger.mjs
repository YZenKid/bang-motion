// LEDGER.json: catatan episode seri, hanya-tambah, berantai hash (spec §11, v1.22.0).
//
// BATAS YANG DINYATAKAN JUJUR (kalimat yang sama dipakai di references/seri.md):
//   Rantai hash mendeteksi entri yang diubah isinya, entri yang dihapus atau disisipkan di
//   tengah, dan entri yang ditukar urutannya, yaitu setiap perubahan pada entri yang masih
//   punya entri sesudahnya. Rantai TIDAK mendeteksi: (a) pemotongan entri paling baru
//   (rollback ke N-1 atau 0 entri tetap rantai yang valid), (b) berkas lama yang dikembalikan
//   utuh, (c) "entries" yang dikosongkan, (d) LEDGER.json yang dihapus atau diganti (dianggap
//   belum ada riwayat), dan (e) orang yang sengaja menghitung ulang hash untuk menulis ulang
//   atau menambah entri palsu. Semua itu hanya tertangkap oleh pertahanan kedua: brief pekerja
//   yang melarang menyentuh berkas ini, REVIEW.md yang mencetak jumlah entri riwayat (jumlah
//   yang tiba-tiba turun terlihat), dan folder seri yang disimpan di git. Hak akses berkas
//   bukan pertahanan: penulisan memakai rename, yang mengganti LEDGER.json walau berkasnya
//   read-only selama foldernya bisa ditulis.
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
// Idempoten: entri terakhir episode yang sama dianggap SAMA (tidak ditambah) hanya bila video.sha256,
//   declared (canonicalJson) dan seriesSha256 ketiganya tidak berubah; selain itu revisi baru.
// Penulisan (appendEntry): satu penulis pada satu waktu lewat berkas kunci LEDGER.json.lock
//   (dibuat dengan flag O_EXCL; kunci yang pemiliknya sudah mati atau umurnya melewati batas
//   dianggap basi dan diambil alih). Di dalam kunci: rantai diverifikasi, isi berkas dibaca,
//   dan tepat sebelum rename isinya dibaca lagi lalu dibandingkan; berbeda berarti penulis lain
//   yang tidak memakai kunci menyentuh berkas, jadi penulisan dibatalkan (tidak menimpa).
//   Berkas sementara bernama unik (pid + acak dari crypto) di folder yang sama, di-fsync, lalu
//   di-rename; tidak pernah tersisa bila gagal.
//   Pengambilalihan kunci basi tidak menghapus begitu saja: kunci dipindah (rename) ke nama
//   unik, lalu dipastikan inode dan isinya sama dengan yang tadi dinilai basi; bila ternyata
//   kunci segar milik orang lain, dikembalikan (link tanpa menimpa). Kunci yang bukan berkas
//   biasa (symlink) diperlakukan basi: yang dihapus tautannya, tidak pernah targetnya.
//   Pemilik kunci yang pid-nya didaur ulang oleh proses lain hanya dianggap basi lewat umur
//   (default 60 detik). Tepat sebelum dan sesudah rename LEDGER.json, kunci harus masih
//   milik kita dan entri kita harus ada di berkas; bila tidak, hasilnya LedgerError, tidak
//   pernah {appended:true} untuk entri yang hilang.
//   Sisa balapan yang diketahui (jendela beberapa syscall, butuh banyak proses bersamaan di
//   folder yang sama): pengambilalihan kunci basi yang berlapis dengan pengembalian kunci
//   segar, dan penulis tanpa kunci. Tanpa dependensi tidak ada kunci lintas-proses di atas
//   sistem berkas biasa yang menutupnya sepenuhnya.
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
  const msg = String(err.message ?? '');
  // err.message dari fs sudah diawali kodenya ("EACCES: permission denied, …"): jangan diulang.
  const why = err.code && !msg.startsWith(err.code) ? `${err.code} ${msg}`.trim() : (msg || err.code || 'galat tak dikenal');
  return new LedgerError(`LEDGER.json tidak bisa ditulis: ${why}`);
}

function positive(name, v, min) {
  if (v === undefined) return;
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min) {
    throw new LedgerError(`opsi ${name} harus angka terhingga >= ${min}`);
  }
}

function lockOptions(o) {
  positive('lockTimeoutMs', o.lockTimeoutMs, 1);
  positive('lockStaleMs', o.lockStaleMs, 1000); // 0 akan meniadakan saling-eksklusi
  return { staleMs: o.lockStaleMs ?? 60_000, timeoutMs: o.lockTimeoutMs ?? 3000 };
}

/** Pindahkan kunci yang dinilai basi ke nama unik dan pastikan itu memang yang tadi dilihat. */
function takeOver(lockPath, seen, token) {
  const stalePath = `${lockPath}.${token}.stale`;
  try {
    try {
      fs.renameSync(lockPath, stalePath);
    } catch (err) {
      if (err.code === 'ENOENT') return;
      throw writeFail(err);
    }
    let moved;
    try { moved = fs.lstatSync(stalePath); } catch { return; }
    let same = moved.ino === seen.ino && moved.dev === seen.dev && moved.isFile() === seen.isFile;
    if (same && seen.text !== null) {
      try { same = fs.readFileSync(stalePath, 'utf8') === seen.text; } catch { same = false; }
    }
    if (!same && moved.isFile()) {
      // Yang terambil ternyata kunci segar orang lain: kembalikan tanpa menimpa.
      try { fs.linkSync(stalePath, lockPath); } catch { /* sudah ada kunci baru; pemilik lama akan melihatnya hilang */ }
    }
  } finally {
    try { fs.unlinkSync(stalePath); } catch { /* sudah hilang */ }
  }
}

function acquireLock(dir, o) {
  const { staleMs, timeoutMs } = lockOptions(o);
  const lockPath = path.join(dir, LOCK_FILE);
  const token = crypto.randomBytes(8).toString('hex');
  const deadline = Date.now() + timeoutMs;
  for (let attempt = 0; ; attempt++) {
    // Setiap jalur yang mengulang melewati pemeriksaan tenggat ini.
    if (attempt > 0 && Date.now() >= deadline) {
      throw new LedgerError('LEDGER.json sedang ditulis proses lain (berkas kunci LEDGER.json.lock ada); tunggu lalu jalankan ulang');
    }
    let fd;
    try {
      fd = fs.openSync(lockPath, 'wx', 0o644); // O_EXCL: tidak pernah mengikuti symlink
    } catch (err) {
      if (err.code !== 'EEXIST') throw writeFail(err);
      let st;
      try { st = fs.lstatSync(lockPath); } catch (e2) {
        if (e2.code === 'ENOENT') continue; // baru dilepas, coba lagi
        throw writeFail(e2);
      }
      if (st.isDirectory() || !(st.isFile() || st.isSymbolicLink())) {
        throw new LedgerError('LEDGER.json.lock bukan berkas biasa; hapus dengan tangan setelah memastikan tidak ada proses review yang berjalan');
      }
      let text = null;
      let stale;
      if (st.isSymbolicLink()) {
        stale = true; // kunci kita selalu berkas biasa
      } else {
        let pid = null;
        try {
          text = fs.readFileSync(lockPath, 'utf8');
          pid = JSON.parse(text).pid;
        } catch (e3) {
          if (e3.code === 'ENOENT') continue;
          /* isi rusak: hanya umur yang menentukan */
        }
        stale = Date.now() - st.mtimeMs > staleMs || (pid !== null && !pidAlive(pid));
      }
      if (stale) {
        takeOver(lockPath, { ino: st.ino, dev: st.dev, isFile: st.isFile(), text }, token);
        continue;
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

function holdsLock({ lockPath, token }) {
  try {
    return JSON.parse(fs.readFileSync(lockPath, 'utf8')).token === token;
  } catch {
    return false;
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
 * Opsi: now; lockTimeoutMs (>= 1); lockStaleMs (>= 1000); beforeRename dan afterRename (pengait
 * uji: path berkas sementara sebelum rename, path LEDGER.json sesudahnya).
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
    if (last && last.video.sha256 === fields.video.sha256
      && canonicalJson(last.declared ?? null) === canonicalJson(fields.declared ?? null)
      && (last.seriesSha256 ?? null) === (fields.seriesSha256 ?? null)) {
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
      if (!holdsLock(lock)) {
        throw new LedgerError('kunci LEDGER.json.lock hilang atau diambil proses lain; tidak ditulis, jalankan ulang');
      }
      // Baca ulang tepat sebelum rename: berubah sejak dibaca di atas → jangan menimpa.
      if (readText(file) !== before) {
        throw new LedgerError('LEDGER.json berubah saat sedang ditulis (ada penulis lain); tidak ditimpa, jalankan ulang');
      }
      fs.renameSync(tmp, file);
      tmp = null;
      if (o.afterRename) o.afterRename(file);
    } catch (err) {
      throw writeFail(err);
    }
    // Entri yang dikabarkan berhasil harus benar-benar ada di berkas dan kunci masih milik kita.
    const after = readText(file);
    const written = after === null ? [] : parseLedger(after, file);
    if (written[entry.seq - 1]?.hash !== entry.hash || !holdsLock(lock)) {
      throw new LedgerError('entri baru hilang akibat balapan dengan penulis lain; jalankan ulang');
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
