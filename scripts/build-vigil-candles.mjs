// Writes /vigil-candles.js from its readable source. With --check it only compares. With --search it first looks for better
// short names for the shaders and keeps them in the last line of the source; that takes a minute and is needed only when bytes
// are short. With --draft and a path it writes a trial version of any size there; with --plain the script keeps its longer names.
import { transform } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const from = 'scripts/vigil-candles.src.js', to = 'vigil-candles.js', most = 12800, notes = /\/\* names (.*) \*\/\s*$/;
const source = await readFile(from, 'utf8');
// Shaders: comments and needless spaces go. A line that starts with # keeps its end.
const shaders = source.replace(notes, '').replace(/`[^`]*`/g, text => text.replace(/\/\/.*$/gm, '').replace(/^(`?)\s*(#.*)$/gm, '$1\u0001$2\u0001')
  .replace(/\s+/g, ' ').replace(/ ?([-+*/=<>(){}[\],;:?&|!^%]) ?/g, '$1').replace(/\u0001+ ?/g, '\n')
  .replace(/`\n#version/, '`#version'));

// Names of our own in the shaders become one or two letters. u and s are known to the script.
const language = new Set(`version es precision highp float int bool uniform sampler2D vec2 vec3 vec4 ivec2 mat2 const in out inout flat layout location void return if else for continue break discard
  define true false u s clamp smoothstep exp2 exp floor fract textureLod texture texelFetch textureSize mix max min abs length dot normalize sqrt inversesqrt pow round sin cos reflect sign
  main step`.split(/\s+/));
const words = /\$\{[^}]*\}|(?<![\w.])[A-Za-z_]\w*/g, blocks = /`[^`]*;[^`]*`/g;
const ours = word => !/^(\$|gl_|GL_)/.test(word) && !language.has(word);
// Which function every letter of a shader belongs to; what stands before its first brace in brackets counts too. 0 is outside.
function rooms(text) {
  let deep = 0, round = 0, n = 0;
  return [...text.replace(/\$\{[^}]*\}/g, t => ' '.repeat(t.length))].map(c => {
    if (c === '}') deep--;
    if (c === ')') round--;
    const at = deep > 0 ? n : round > 0 ? n + 1 : 0;
    if (c === '{') { if (!deep) n++; deep++; }
    if (c === '(') round++;
    return at;
  });
}
const found = [...shaders.matchAll(blocks)].map(([text], n) => { const at = rooms(text); return [...text.matchAll(words)].filter(m => ours(m[0])).map(m => ({ word: m[0], room: at[m.index] && `${n}.${at[m.index]}` })); });
// A name that is used outside of functions is one for all. Any other belongs to its function, and its letter may be used again elsewhere.
const open = new Set(found.flat().filter(m => !m.room).map(m => m.word)), times = {}, meets = {};
for (const { word, room } of found.flat()) {
  const key = open.has(word) ? 'all' : room;
  ((times[key] ||= {})[word] ||= [0])[0]++;
  if (key === 'all') (meets[room] ||= new Set()).add(word);
}
const lists = Object.fromEntries(Object.entries(times).map(([key, list]) => [key, Object.keys(list).sort((a, b) => list[b][0] - list[a][0])]));
let block = 0;
const marked = shaders.replace(blocks, text => { let i = 0; const list = found[block++]; return text.replace(words, word => { if (!ours(word)) return word; const key = open.has(word) ? 'all' : list[i].room; i++; return `$${key}_${lists[key].indexOf(word)}$`; }); });

// The names of the graphics library are numbers in the end.
const numbers = { TEXTURE_2D: 3553, TEXTURE0: 33984, RGBA: 6408, RGBA8: 32856, UNSIGNED_BYTE: 5121, LINEAR: 9729, LINEAR_MIPMAP_LINEAR: 9987, REPEAT: 10497, CLAMP_TO_EDGE: 33071, TEXTURE_MIN_FILTER: 10241,
  TEXTURE_MAG_FILTER: 10240, TEXTURE_WRAP_S: 10242, TEXTURE_WRAP_T: 10243, FRAMEBUFFER: 36160, BLEND: 3042, TRIANGLE_STRIP: 5, COLOR_BUFFER_BIT: 16384, ZERO: 0, ONE: 1, ONE_MINUS_SRC_ALPHA: 771 };
const plain = marked.replace(/\bgl\.([A-Z][A-Z0-9_]+)\b/g, (name, key) => { if (!(key in numbers)) throw new Error(`Unknown: ${name}`); return numbers[key]; });
const { code } = await transform(plain, { minify: true, target: 'es2020', ...(process.argv.includes('--plain') ? {} : { mangleProps: /^(sharp|fresh|look|seen|spark|tall|wait|age|values|sheets|close|met|high|warm|lend|lendDir|sPhase|sDir|nextDrop|lastTouch|lastX|lastZ|lastT)$/ }) });

// choice: which letters the names of all shaders have, and those of each shader.
const letters = [...'abcdefghijklmnopqrtvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'], free = [...letters, ...letters.map(a => a + '0'), ...letters.map(a => a + '1')];
const parts = ('/* From scripts/vigil-candles.src.js */\n' + code).split(/\$((?:all|[\d.]+)_\d+)\$/).map((text, i) => i % 2 ? text.split('_') : text);
const write = choice => parts.map(part => typeof part === 'string' ? part : choice[part[0]][part[1]]).join('');
const size = text => gzipSync(text, { level: 9 }).length + to.length + 1; // As the gzip program counts, with the name of the file.
// Keeps what it can of the wanted letters; names that meet must differ.
function settle(want) {
  const choice = {};
  for (const key of ['all', ...Object.keys(lists).filter(k => k !== 'all')]) {
    const taken = new Set([...(key === 'all' ? [] : meets[key] || [])].map(word => choice.all[lists.all.indexOf(word)]));
    choice[key] = lists[key].map((_, i) => { const a = want[key]?.[i]; if (!a || taken.has(a)) return ''; taken.add(a); return a; });
    choice[key] = choice[key].map(a => { if (!a) { a = free.find(b => !taken.has(b)); taken.add(a); } return a; });
  }
  return choice;
}
const known = notes.exec(source);
let choice = settle(known ? Object.fromEntries(known[1].split(' ').map(t => { const [key, list] = t.split(':'); return [key, list.split(',')]; })) : {});
if (process.argv.includes('--search')) {
  let best = size(write(choice)), s = 1898;
  const any = n => (s = s * 16807 % 2147483647) % n, keys = Object.keys(lists), end = Date.now() + 50000;
  while (Date.now() < end) {
    const key = keys[any(keys.length)], i = any(lists[key].length), want = { ...choice, [key]: [...choice[key]] }, letter = letters[any(letters.length)], other = want[key].indexOf(letter);
    if (other >= 0) want[key][other] = want[key][i];
    want[key][i] = letter;
    const next = settle(want), now = size(write(next));
    if (now <= best) { best = now; choice = next; }
  }
  await writeFile(from, `${source.replace(notes, '')}/* names ${Object.entries(choice).map(([key, list]) => `${key}:${list}`).join(' ')} */\n`);
}
const output = write(choice), bytes = size(output), draft = process.argv.indexOf('--draft');
if (draft > 0) {
  await writeFile(process.argv[draft + 1], output);
  console.log(`${bytes} bytes compressed`);
} else {
  const allowed = most - (/^v20\./.test(process.version) ? 0 : 200); // GitHub's Node 20 presses up to 190 bytes less than newer versions.
  if (bytes > allowed) throw new Error(`Too large: ${bytes} bytes of at most ${allowed}.`);
  if (process.argv.includes('--check')) {
    if (await readFile(to, 'utf8') !== output) throw new Error(`${to} is stale. Run node scripts/build-vigil-candles.mjs.`);
    console.log(`The candles match their source: ${bytes} bytes compressed.`);
  } else {
    await writeFile(to, output);
    console.log(`Generated ${to}: ${bytes} bytes compressed`);
  }
}
