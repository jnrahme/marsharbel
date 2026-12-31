// The page loads the small build. Simulations inspect individual pieces in its readable source.
import { transform } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const input = new URL('./store-tote.src.js', import.meta.url);
const output = new URL('../store-tote.js', import.meta.url);
const check = process.argv[2] === '--check';
if (process.argv.length !== (check ? 3 : 2)) throw new Error('Usage: node scripts/build-store-tote.mjs [--check]');

const { code } = await transform(await readFile(input, 'utf8'), {
  sourcefile: 'scripts/store-tote.src.js',
  target: 'es2020',
  minifySyntax: true,
  minifyWhitespace: true,
  // Only private fields of in-memory objects may be renamed. The public API
  // and storage format must also work with scripts in older windows.
  mangleProps: /^_[a-z]/,
  minifyIdentifiers: true
});
const bytes = gzipSync(code).length;
if (bytes > 5.25 * 1024) {
  throw new Error(`store-tote.js exceeds the 5.25 KiB download budget (${bytes} bytes with zlib ${process.versions.zlib})`);
}
if (check) {
  if (await readFile(output, 'utf8') !== code) throw new Error('Stale store-tote.js. Run npm run build:store-tote.');
} else {
  await writeFile(output, code);
}
console.log('store-tote.js matches the readable source, ' + bytes + ' bytes gzipped.');
