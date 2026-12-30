// Writes /way.js from scripts/way.src.js and from the path in media/travel/way-points.json. Run it after every change of one of them.
//   node scripts/build-way.mjs                     write way.js
//   node scripts/build-way.mjs --check             only compare
//   node scripts/build-way.mjs --plain <file>      also write a copy with long names there, to look for the slow places
//   node scripts/build-way.mjs --still <address>   draw way-still.webp with the scene itself, from a local server. A real graphics
//                                                  card and cwebp are needed. Run it after every change of the evening picture.
import { transform } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const from = 'scripts/way.src.js', to = 'way.js', still = 'way-still.webp', most = 8192;

// The path as the scene knows it has 56 points. Those that lie on the line between their neighbours are left out.
// A lamp that is hidden behind the hill has a negative size.
function simple(points, tolerance = 1.6) {
  const [a, b] = [points[0], points.at(-1)], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let far = 0, at = 0;
  points.slice(1, -1).forEach((p, i) => {
    const off = p[3] !== a[3] && points[i][3] !== p[3] ? 99 : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / long;
    if (off > far) { far = off; at = i + 1; }
  });
  return far > tolerance ? [...simple(points.slice(0, at + 1), tolerance).slice(0, -1), ...simple(points.slice(at), tolerance)] : [a, b];
}
// One blade of grass hides no lamp: three points in a row have to be out of sight.
const hidden = path => path.map((_, i) => [0, 1, 2].some(back => [0, 1, 2].every(n => path[i - back + n]?.[3] === 0)));
const known = JSON.parse(await readFile('media/travel/way-points.json', 'utf8')), way = {};
for (const shape of ['wide', 'tall']) way[shape] = simple(known[shape].path.map((p, i, path) => [...p.slice(0, 3), hidden(path)[i] ? 0 : 1])).flatMap(([x, y, size, seen]) => [x, y, Math.round(size) * (seen ? 1 : -1)]);

// The names of the graphics library are numbers in the end.
const numbers = { TEXTURE_2D:3553, TEXTURE0:33984, TEXTURE2:33986, RGBA:6408, RED:6403, R8:33321, UNSIGNED_BYTE:5121, REPEAT:10497, CLAMP_TO_EDGE:33071, LINEAR_MIPMAP_LINEAR:9987,
  TEXTURE_MIN_FILTER:10241, TEXTURE_WRAP_S:10242, TEXTURE_WRAP_T:10243, FRAMEBUFFER:36160, COLOR_ATTACHMENT0:36064, TRIANGLES:4, VERTEX_SHADER:35633, FRAGMENT_SHADER:35632, LINK_STATUS:35714,
  RENDERER:7937, UNMASKED_RENDERER_WEBGL:37446, COMPLETION_STATUS_KHR:37297, SYNC_GPU_COMMANDS_COMPLETE:37143, SYNC_STATUS:37140, SIGNALED:37145 };
// Shaders: comments and needless spaces go, long names become letters that are free there. The first line keeps its end.
const letters = { rise:'S', soft:'N', white:'W', cloud:'C', strip:'K', photo:'P', fire:'F', near:'B', turn:'O', blur:'U', wide:'Q', shade:'E', page:'G', light:'J', deep:'I', hill:'H', air:'M', ray:'V', top:'X', far:'Y', low:'Z', fine:'j0', halo:'j1',
  uAll:'j', uFit:'j[0]', uLens:'j[1]', uLamp:'j[2]', uGlow:'j[3]', uGo:'j[3].w', uT:'j[4].x', uMix:'j[4].y', uFar:'j[4].z', uLod:'j[4].w', uOpen:'j[5].x', uBox:'j[5].zw',
  uAir:'j[6].rgb', uMist:'j[6].w', uBank:'j[7].rgb', uLight:'j[7].w', uPage:'j[8].rgb', uStars:'j[8].w' };
const source = (await readFile(from, 'utf8')).replace(/\b(?:gl|info|ext)\.([A-Z][A-Z0-9_]+)\b/g, (name, key) => { if (!numbers[key]) throw new Error(`Unknown: ${name}`); return numbers[key]; }).replace("'uAll'", "'j'").replace(/`#version 300 es\n([^`]*)`/g, (_, text) => '`#version 300 es\n' +
  text.replace(/\/\/.*$/gm, '').replace(/\s+/g, ' ').replace(/ ?([-+*/=<>(){}[\],;:?&|!]) ?/g, '$1').replace(/[A-Za-z_]\w*/g, name => letters[name] || name).trim() + '`');
const plain = process.argv.indexOf('--plain'), pack = minify => transform(source, { minify, mangleProps:/^(program|kit|ready|strips|fields)$/, target:'es2021', define:{ WAY_POINTS:JSON.stringify(way) } });
if (plain > 0) await writeFile(process.argv[plain + 1], (await pack(false)).code);
const { code } = await pack(true);
const output = '/* From scripts/way.src.js */\n' + code, bytes = gzipSync(output).length;
if (bytes >= most) throw new Error(`Too large: ${bytes} bytes compressed, less than ${most} are allowed.`);

if (process.argv.includes('--check')) {
  if (await readFile(to, 'utf8') !== output) throw new Error(`${to} is stale. Run node scripts/build-way.mjs.`);
  console.log(`The way matches its source: ${bytes} bytes compressed.`);
} else {
  await writeFile(to, output);
  console.log(`Generated ${to}: ${bytes} bytes compressed`);
}

const base = process.argv[process.argv.indexOf('--still') + 1];
if (process.argv.includes('--still')) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ args:[process.platform === 'darwin' ? '--use-angle=metal' : '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport:{ width:1520, height:1000 }, reducedMotion:'reduce', serviceWorkers:'block' });
  await page.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner:'draw' }; });
  await page.route(url => /^https?:/.test(url.protocol) && url.origin !== new URL(base).origin, route => route.abort());
  await page.clock.setFixedTime(new Date('2026-03-21T16:20:00Z')); // Evening in Lebanon: all lamps are lit, and the ridge still has the sun.
  await page.goto(base + '/travel');
  await page.locator('.way-view').scrollIntoViewIfNeeded();
  await page.locator('.way-view[data-arrived]').waitFor({ state:'attached', timeout:30_000 });
  // Clear edges stay clear, so that the picture melts into any page and into white paper.
  const data = await page.evaluate(() => {
    const canvas = document.querySelector('.way-view'), gl = canvas.getContext('webgl2');
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await browser.close();
  await writeFile(still + '.png', Buffer.from(data, 'base64'));
  // As good as 90,000 bytes allow. The clear edges are a picture of their own in the file.
  let size = 1e9;
  for (let q = 90; size > 90000 && q > 20; q -= 4) {
    execFileSync('cwebp', ['-quiet', '-m', '6', '-q', q, '-alpha_q', '70', '-alpha_filter', 'best', '-sharp_yuv', still + '.png', '-o', still]);
    size = (await stat(still)).size;
    console.log(`quality ${q}: ${size} bytes`);
  }
  await unlink(still + '.png');
}
