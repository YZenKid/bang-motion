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
