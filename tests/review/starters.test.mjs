import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { htmlGates } from '../../scripts/review/gates-html.mjs';
import { loadDefaults } from '../../scripts/review/ffmpeg.mjs';

// Kontrak starter (v1.22 Task 2): lulus L1 dengan severity fail, tanpa jam dinding/acak,
// dan menahan frame akhir HOLD = 1,0 dtk. Uji statis: hanya membaca teks berkas.
const base = loadDefaults();
const cfg = { ...base, severity: { ...base.severity, L1: 'fail' } };
const STARTERS = [
  'starter-opener.html',
  'starter-explainer.html',
  'starter-explainer-kartun.html',
  'starter-explainer-jurnalisme.html',
  'starter-explainer-katalog.html',
  'starter-explainer-panggung.html',
  'starter-explainer-sketsa.html',
];
const read = (f) => fs.readFileSync(fileURLToPath(new URL(`../../assets/${f}`, import.meta.url)), 'utf8');

for (const f of STARTERS) {
  test(`${f}: L1 PASS dengan severity fail`, () => {
    const g = htmlGates(read(f), cfg).find((x) => x.id === 'L1');
    assert.equal(g.status, 'PASS', g.value);
  });

  test(`${f}: tanpa setTimeout(, Math.random, Date.now di teks`, () => {
    const html = read(f);
    for (const s of ['setTimeout(', 'Math.random', 'Date.now']) assert.ok(!html.includes(s), s);
  });

  test(`${f}: HOLD = 1.0 dan seek menjepit ke END`, () => {
    const html = read(f);
    assert.match(html, /\bHOLD\s*=\s*1(\.0)?\b/);
    assert.match(html, /\bEND\s*=\s*(DUR|DURATION)\s*-\s*HOLD\b/);
    assert.match(html, /Math\.min\(\s*t\s*,\s*END\s*\)/);
  });
}

test('starter-opener: debu dari PRNG berbenih konstanta', () => {
  const html = read('starter-opener.html');
  assert.match(html, /function\s+mulberry32\s*\(/);
  assert.match(html, /mulberry32\(\s*(0x[0-9a-fA-F]+|\d+|[A-Z_]+)\s*\)/);
  assert.match(html, /\bconst\s+[A-Z_]*SEED\s*=\s*(0x[0-9a-fA-F]+|\d+)\s*;/);
});

// Fix wave v1.22: tl.set(...) di 0 tidak berlaku pada seek(0) pertama timeline yang dijeda, jadi
// keadaan awal literal harus sama dengan keadaan t=0 (frame 0 tidak boleh melompat ke frame 1).
const num = (s) => Number(s);
const objLit = (src) => Object.fromEntries([...src.matchAll(/(\w+)\s*:\s*(-?[\d.]+)/g)].map((m) => [m[1], num(m[2])]));

test('starter-opener: literal S = keadaan tl.set(S,…,0)', () => {
  const html = read('starter-opener.html');
  const lit = objLit(/const S=\{([^}]*)\}/.exec(html)[1]);
  const at0 = objLit(/tl\.set\(S,\{([^}]*)\},0\)/.exec(html)[1]);
  for (const [k, v] of Object.entries(at0)) assert.equal(lit[k], v, `S.${k}`);
});

for (const f of ['starter-explainer-kartun.html', 'starter-explainer-jurnalisme.html',
  'starter-explainer-katalog.html', 'starter-explainer-sketsa.html']) {
  test(`${f}: literal C = keadaan tl.set(C,…,0); draw() menyembunyikan garis langsung`, () => {
    const html = read(f);
    const lit = objLit(/const C=\{([^}]*)\}/.exec(html)[1]);
    const at0 = objLit(/tl\.set\(C,\{([^}]*)\},0\)/.exec(html)[1]);
    for (const k of ['x', 'y', 'z']) assert.equal(lit[k], at0[k], `C.${k}`);
    assert.match(html, /const draw=[^\n]*gsap\.set\(p,\{opacity:0\}\)/);
  });
}

test('starter-explainer-panggung: adegan pertama tampil langsung (bukan hanya tl.set di 0)', () => {
  assert.match(read('starter-explainer-panggung.html'), /gsap\.set\(P1\.g,\{display:'block'\}\)/);
});

// Lanjutan v1.23, item 7. Semua uji statis: hanya membaca teks berkas, tidak menulis apa pun.
test('starter-opener: ?demo=1 menyalakan kalimat pada pintu pertama, bukan di frame 0', () => {
  const html = read('starter-opener.html');
  const from = html.indexOf("if(Q.has('demo')){");
  const to = html.indexOf('tl.to({},{duration:.01},DURATION)', from);
  assert.ok(from >= 0 && to > from, 'blok demo tidak ditemukan');
  const demo = html.slice(from, to);
  assert.doesNotMatch(demo, /tl\.set\(\s*\[\s*scA\s*,\s*la\s*\]\s*,\s*\{[^}]*autoAlpha\s*:\s*1[^}]*\}\s*,\s*0\s*\)/);
  assert.match(demo, /tl\.set\(\s*\[\s*scA\s*,\s*la\s*\]\s*,\s*\{\s*autoAlpha\s*:\s*1\s*\}\s*,\s*t\s*\)/);
});

test('ketujuh starter: komentar header memakai versi plugin saat ini', () => {
  const plugin = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../../.claude-plugin/plugin.json', import.meta.url)), 'utf8'));
  const version = plugin.version.replaceAll('.', '\\.');
  for (const f of STARTERS) {
    const header = read(f).split('\n')[2];
    assert.match(header, new RegExp(`v${version}\\b`), `${f}: ${header}`);
    assert.doesNotMatch(header, /v1\.19\.0/, f);
  }
});

const inlinePx = (html, id, prop) => {
  const m = new RegExp(`id="${id}"[^>]*style="[^"]*\\b${prop}:(-?\\d+)px`).exec(html);
  assert.ok(m, `${id}.${prop}`);
  return Number(m[1]);
};

test('starter-explainer-jurnalisme: klaster tak naik melewati tepi bawah saat breath', () => {
  const html = read('starter-explainer-jurnalisme.html');
  assert.ok(inlinePx(html, 'line1', 'top') <= 830, 'line1.top');
  assert.ok(inlinePx(html, 'nameA', 'top') <= 790, 'nameA.top');
  assert.ok(inlinePx(html, 'handA', 'top') <= 790, 'handA.top');
  assert.ok(inlinePx(html, 'line2', 'left') <= 2400, 'line2.left');
});

test('starter-explainer-katalog: label dokumen tidak lebih kecil dari label .name (30 px)', () => {
  const html = read('starter-explainer-katalog.html');
  const rule = /\.doc h6\{[^}]*\}/.exec(html);
  const h6 = /font:\s*600\s+(\d+)px/.exec(rule?.[0] ?? '');
  const name = /\.name\{[^}]*font-size:\s*(\d+)px/.exec(html);
  assert.ok(rule && h6 && name, 'ukuran .doc h6 / .name');
  assert.ok(Number(h6[1]) >= Number(name[1]), `h6 ${h6[1]} px < .name ${name[1]} px`);
  assert.match(rule[0], /text-wrap:\s*balance/, 'label dua baris seimbang, bukan baris kedua berawalan tanda titik');
});

test('review.md: frame 0 GSAP 3.12.5 tetap tercatat batas terbuka', () => {
  const doc = fs.readFileSync(fileURLToPath(new URL('../../references/review.md', import.meta.url)), 'utf8');
  assert.match(doc, /Frame 0 pada GSAP 3\.12\.5[^\n]*belum diverifikasi/);
});
