import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlGates } from '../../scripts/review/gates-html.mjs';
import { loadDefaults } from '../../scripts/review/ffmpeg.mjs';

// Uji logika deteksi dengan severity 'fail' tetap; default kalibrasi Task 7 menurunkan
// severity gerbang ini jadi 'warn' (references/review.md), yang diuji terpisah.
const base = loadDefaults();
const cfg = { ...base, severity: { ...base.severity, L1: 'fail' } };
const page = (js, { opener = true, css = '', body = '' } = {}) =>
  `<!doctype html><html><head><style>${css}</style></head><body>${body}<script>${opener ? 'window.OPENER={};' : ''}${js}</script></body></html>`;
const by = (html) => Object.fromEntries(htmlGates(html, cfg).map((g) => [g.id, g]));
const tweens = (n, mk) => Array.from({ length: n }, (_, i) => `tl.to('.a${i}',${mk(i)},${i});`).join('\n');

test('htmlGates mengembalikan tepat L1 lalu L3', () => {
  assert.deepEqual(htmlGates(page(''), cfg).map((g) => g.id), ['L1', 'L3']);
});

test('L1: Math.random di halaman ber-OPENER → FAIL, nilai menyebut temuan', () => {
  const g = by(page('var r = Math.random();')).L1;
  assert.equal(g.status, 'FAIL');
  assert.match(g.value, /Math\.random/);
  assert.ok(g.advice.length > 0);
});

test('L1: halaman tanpa OPENER dilunakkan ke WARN', () => {
  assert.equal(by(page('var r = Math.random();', { opener: false })).L1.status, 'WARN');
});

test('L1: Math.random hanya di komentar (//, /* */, <!-- -->) → PASS', () => {
  const js = '// Math.random() jangan dipakai\n/* Date.now() */\nvar x = 1;';
  const html = page(js, { body: '<!-- setTimeout(f) -->' });
  assert.equal(by(html).L1.status, 'PASS');
});

test('L1: http:// di dalam string bukan komentar baris', () => {
  const html = page("var u = 'http://x.test/a'; var r = Math.random();");
  assert.equal(by(html).L1.status, 'FAIL');
});

test('L1: nama terlarang di dalam string literal tidak dihitung', () => {
  assert.equal(by(page("var s = 'Math.random dan Date.now';")).L1.status, 'PASS');
});

test('L1: Date.now, setTimeout, setInterval terdeteksi', () => {
  for (const code of ['Date.now()', 'setTimeout(f,10)', 'setInterval(f,10)']) {
    assert.equal(by(page(`var a = ${code};`)).L1.status, 'FAIL', code);
  }
});

test('L1: @keyframes dan animation: di CSS terdeteksi, di komentar CSS tidak', () => {
  assert.equal(by(page('', { css: '@keyframes spin{to{opacity:0}}' })).L1.status, 'FAIL');
  assert.equal(by(page('', { css: '.a{animation: spin 1s}' })).L1.status, 'FAIL');
  assert.equal(by(page('', { css: '/* @keyframes spin{} .a{animation: x} */ .a{color:red}' })).L1.status, 'PASS');
});

test('L1: severity warn di cfg menurunkan FAIL jadi WARN', () => {
  const soft = { ...cfg, severity: { ...cfg.severity, L1: 'warn' } };
  const g = htmlGates(page('Math.random()'), soft)[0];
  assert.equal(g.status, 'WARN');
});

test('L3: 10 tween identik (0.5, power2.out) → WARN, nilai memuat 100', () => {
  const g = by(page(tweens(10, () => "{opacity:1,duration:0.5,ease:'power2.out'}"))).L3;
  assert.equal(g.status, 'WARN');
  assert.match(g.value, /100/);
  assert.match(g.value, /power2\.out/);
  assert.ok(g.advice.length > 0);
});

test('L3: 0.5 dan .5 dihitung pasangan yang sama', () => {
  const g = by(page(tweens(10, (i) => `{opacity:1,duration:${i % 2 ? '.5' : '0.5'},ease:"power2.out"}`))).L3;
  assert.equal(g.status, 'WARN');
});

test('L3: 10 tween dengan 5 pasangan berbeda → PASS', () => {
  const pairs = [[0.3, 'power2.out'], [0.5, 'power3.in'], [0.8, 'sine.inOut'], [1.2, 'expo.out'], [0.2, 'back.out(1.7)']];
  const g = by(page(tweens(10, (i) => `{x:1,duration:${pairs[i % 5][0]},ease:'${pairs[i % 5][1]}'}`))).L3;
  assert.equal(g.status, 'PASS');
  assert.match(g.value, /20%/);
});

test('L3: 3 tween → NA', () => {
  const g = by(page(tweens(3, () => "{x:1,duration:0.5,ease:'power2.out'}"))).L3;
  assert.equal(g.status, 'NA');
  assert.equal(g.advice, '');
});

test('L3: .from dan .fromTo ikut dihitung; fromTo memakai duration di objek kedua', () => {
  const js = Array.from({ length: 6 }, (_, i) =>
    i % 2 ? `tl.fromTo('.a',{x:0},{x:9,duration:0.5,ease:'power2.out'},${i});` : `tl.from('.a',{x:9,duration:0.5,ease:'power2.out'},${i});`).join('\n');
  const g = by(page(js)).L3;
  assert.equal(g.status, 'WARN');
  assert.match(g.value, /6 tween/);
});

test('L3: panggilan tanpa duration eksplisit dilewati; tanpa ease = default GSAP power1.out', () => {
  const js = tweens(5, () => '{x:1,duration:0.4}') + "\ntl.to('.z',{x:1,ease:'sine.in'},9);";
  const g = by(page(js)).L3;
  assert.match(g.value, /5 tween/);
  assert.match(g.value, /power1\.out/);
});

test('L3: panggilan di dalam komentar tidak dihitung', () => {
  const js = '// tl.to(a,{duration:1,ease:"x"})\n' + tweens(3, () => '{duration:0.5,ease:"power2.out"}');
  assert.equal(by(page(js)).L3.status, 'NA');
});

test('L3: jendela tidak mencuri duration dari panggilan berikutnya', () => {
  const js = "tl.to('.a',{x:1},0).to('.b',{y:1,duration:0.5,ease:'power2.out'},1);\n" + tweens(4, () => '{duration:0.5,ease:"power2.out"}');
  assert.match(by(page(js)).L3.value, /5 tween/);
});
