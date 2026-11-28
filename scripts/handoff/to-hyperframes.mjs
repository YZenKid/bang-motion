/* =========================================================
   Handoff Bang Motion → HyperFrames.

   Halaman starter dijadikan ROOT composition HyperFrames (satu index.html), bukan sub-composition:
   hasil uji coba (docs/superpowers/specs/2026-11-26-bridge-handoff-spike.md) menunjukkan bentuk ini
   lolos `hyperframes check` untuk starter Three.js dan 2D, sedangkan pembungkus <template> rapuh
   (starter memakai html/body, fit() dari viewport, dan pencari DOM global).

   Pakai:
     node <path>/to-hyperframes.mjs <index.html> <folder-keluaran> [--force] [--check]
     --force  timpa folder keluaran yang sudah berisi
     --check  jalankan `hyperframes check --json` (perintah dari HYPERFRAMES_CLI, default `npx hyperframes`)

   Prasyarat: puppeteer (npm i puppeteer, folder proyek atau induknya) dan jaringan saat konversi
   (GSAP/Three.js diunduh ke assets/vendor/). Font Google dibiarkan: kompiler HyperFrames
   mengambil dan men-cache-nya sendiri saat check/render pertama.

   Batas: layer footage clip() (video) tidak ikut — HyperFrames mengurus <video> sendiri;
   pakai jalur MP4 (pack-artcraft.mjs). VO: tambahkan <audio id="..." src="assets/..."> di HyperFrames.
   Aturan penulisan ulang: lihat addendum spike di atas.
   ========================================================= */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname, join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readMeta, needOrExit } from './lib.mjs';

/* PRNG ber-seed (mulberry32) — tanpa kata kunci pengacak asli agar lint HyperFrames tidak menolak */
const HEAD_SHIM = (seeded) =>
  `<script>history.replaceState(null,'','?clean=1')` +
  (seeded ? `;window.__hfRand=(function(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})(20260101)` : '') +
  `</script>\n`;

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Gagal mengunduh ${url} (${r.status})`);
  return Buffer.from(await r.arrayBuffer());
}
function save(outDir, rel, data) {
  const dst = join(outDir, rel); mkdirSync(dirname(dst), { recursive: true }); writeFileSync(dst, data);
}

/* Unduh skrip klasik berbasis URL dan peta impor ke assets/vendor/, tulis ulang rujukannya jadi relatif. */
async function vendor(html, outDir) {
  const classic = [...html.matchAll(/<script\b[^>]*?\ssrc="(https?:\/\/[^"]+)"[^>]*><\/script>/g)];
  for (const m of classic) {
    const name = new URL(m[1]).pathname.split('/').pop();
    save(outDir, `assets/vendor/${name}`, await get(m[1]));
    html = html.replace(m[1], `assets/vendor/${name}`);
  }
  const im = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  if (im) {
    const map = JSON.parse(im[1]);
    const used = [...html.matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g)].map(x => x[1]);
    for (const [spec, url] of Object.entries(map.imports || {})) {
      if (!url.endsWith('/')) {
        const file = new URL(url).pathname.split('/').pop();
        save(outDir, `assets/vendor/${spec}/${file}`, await get(url));
        map.imports[spec] = `./assets/vendor/${spec}/${file}`;
      } else {
        const dir = spec.replace(/\/$/, '').replace(/[^\w.-]/g, '_');
        const todo = used.filter(u => u.startsWith(spec)).map(u => u.slice(spec.length)), seen = new Set();
        while (todo.length) {
          const rel = todo.pop();
          if (seen.has(rel)) continue; seen.add(rel);
          const buf = await get(url + rel);
          save(outDir, `assets/vendor/${dir}/${rel}`, buf);
          for (const r of buf.toString('utf8').matchAll(/(?:from|import)\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
            const next = posix.normalize(posix.join(posix.dirname(rel), r[1]));
            if (!next.startsWith('..')) todo.push(next);
          }
        }
        map.imports[spec] = `./assets/vendor/${dir}/`;
      }
    }
    html = html.replace(im[0], `<script type="importmap">\n${JSON.stringify(map)}\n</script>`);
  }
  return html;
}

/* Aturan penulisan ulang — semuanya hasil uji coba HyperFrames check, lihat addendum spike. */
function rewrite(html, meta) {
  const seeded = /Math\.random/.test(html);
  html = html.replace(/tl\.eventCallback\('onComplete',\(\)=>\{tl\.play\(0\);?\}\);?/g, '');        // loop bawaan starter
  html = html.replace(/repeat\s*:\s*-1/g, `repeat:${Math.ceil(meta.DURATION * 100) + 1}`);            // tak ada repeat tak hingga; periode ≥ 0,01 dtk tetap hidup sepanjang durasi
  html = html.replace(/requestAnimationFrame\(\s*[A-Za-z_$][\w$]*\s*\)/g, 'void 0');                 // loop render dibuang
  html = html.replace(/requestAnimationFrame\(/g, '(function(f){f()})(');                            // callback literal: langsung
  if (seeded) html = html.replace(/Math\.random/g, '__hfRand');
  html = html.replace(/<audio id="vo"[^>]*>\s*<\/audio>/g, '<span id="vo" hidden></span>');          // <audio> tanpa src melanggar kontrak
  const head = html.match(/<head[^>]*>/);
  html = head ? html.replace(head[0], head[0] + '\n' + HEAD_SHIM(seeded)) : HEAD_SHIM(seeded) + html;

  const i = html.indexOf('window.OPENER='), j = html.indexOf('</script>', i);
  if (j < 0) throw new Error('Blok skrip yang memuat window.OPENER= tidak tertutup');
  html = html.slice(0, j) +
    '\nwindow.__timelines=window.__timelines||{};window.__timelines["main"]=tl;' +
    'var __b=false;addEventListener("hf-seek",function(e){if(__b)return;__b=true;try{window.OPENER.seek(e.detail.time)}finally{__b=false}});\n' +
    html.slice(j);

  const body = html.match(/<body[^>]*>/);
  if (!body) throw new Error('Tag <body> tidak ditemukan');
  const k = body.index + body[0].length, s = html.indexOf('<script', k);
  if (s < 0) throw new Error('Skrip di dalam <body> tidak ditemukan');
  const root = `<div id="root" data-composition-id="main" data-start="0" data-duration="${meta.DURATION}" data-width="${meta.W}" data-height="${meta.H}">`;
  return html.slice(0, k) + '\n' + root + html.slice(k, s) + '</div>\n' + html.slice(s);
}

export async function convert(htmlPath, outDir, { force = false } = {}) {
  let html = readFileSync(htmlPath, 'utf8');
  if (!html.includes('window.OPENER=')) throw new Error(`Bukan halaman Bang Motion: window.OPENER= tidak ditemukan di ${htmlPath}`);
  outDir = resolve(outDir);
  if (existsSync(outDir) && readdirSync(outDir).length && !force) throw new Error(`Folder keluaran tidak kosong: ${outDir} (pakai --force untuk menimpa)`);
  const meta = await readMeta(htmlPath);
  mkdirSync(join(outDir, 'assets', 'vendor'), { recursive: true });
  html = rewrite(await vendor(html, outDir), meta);
  writeFileSync(join(outDir, 'index.html'), html);
  writeFileSync(join(outDir, 'bang-meta.json'), JSON.stringify({ W: meta.W, H: meta.H, DURATION: meta.DURATION }) + '\n');
  return { warnings: footageWarnings(html) };
}

/* Layer footage clip(): HyperFrames mengurus <video> sendiri (data-start/-duration/-track-index) dan aset lokal tidak
   disalin adapter, jadi klip tidak ikut. Komentar dibuang dulu — starter memuat contoh <video> di dalam komentar. */
function footageWarnings(html) {
  const live = html.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');
  if (!/<video[\s>]/.test(live)) return [];
  return ['halaman memuat <video> (layer footage clip()): klip TIDAK ikut ke proyek HyperFrames — aset tidak disalin dan <video> tanpa data-start. ' +
    'Beri <video> data-start/data-duration/data-track-index, salin filenya, hapus pemanggilan clip(); atau pakai jalur MP4 (pack-artcraft.mjs). Lihat references/handoff.md.'];
}

function runCheck(outDir) {
  const cli = (process.env.HYPERFRAMES_CLI || 'npx hyperframes').split(' ');
  needOrExit(cli[0], 'Pasang Node.js, atau isi HYPERFRAMES_CLI dengan perintah hyperframes.');
  const r = spawnSync(cli[0], [...cli.slice(1), 'check', '--json'], { cwd: outDir, encoding: 'utf8', timeout: 280000 });
  const at = (r.stdout || '').indexOf('{');
  if (at < 0) { console.log('hyperframes check: tidak ada keluaran JSON.\n' + (r.stderr || '').split('\n').slice(-3).join('\n')); return; }
  const j = JSON.parse(r.stdout.slice(at));
  console.log(`hyperframes check: ok=${j.ok}`);
  for (const [k, v] of Object.entries(j)) if (v && typeof v === 'object' && 'errorCount' in v) {
    console.log(`  ${k}: ${v.errorCount} galat, ${v.warningCount} peringatan`);
    for (const f of (v.findings || []).filter(x => x.severity === 'error')) console.log(`    galat ${f.code}: ${String(f.message).slice(0, 120)}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const flag = f => process.argv.includes(f);
  if (args.length < 2) { console.log('pakai: node to-hyperframes.mjs <index.html> <folder-keluaran> [--force] [--check]'); process.exit(1); }
  try {
    const { warnings } = await convert(args[0], args[1], { force: flag('--force') });
    for (const w of warnings) console.error(`peringatan: ${w}`);
    console.log(`selesai — proyek HyperFrames di ${resolve(args[1])}`);
    if (flag('--check')) runCheck(resolve(args[1]));
  } catch (e) { console.error(e.message); process.exit(1); }
}
