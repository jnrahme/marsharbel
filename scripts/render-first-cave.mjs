import { markQa } from './qa/qa_marker.cjs';
// The first picture of the prayer rooms, drawn by the room itself: the cave before the lamp is lit, with the one who prays already in it.
//   node scripts/render-first-cave.mjs <address of a local server> <folder for the pictures> [folder with inside-tall.png and inside-wide.png]
// Draw it again after every change of the light in prayer-room.js, or the change from the picture to the living room can be seen.
// The two PNG files that come out are then encoded (docs/specs/vigil-visual-revamp.md, Part 6). A real graphics card is needed.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const [base, out, source] = process.argv.slice(2);
const browser = markQa(await chromium.launch({ args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] }));
for (const [shape, window_, size] of [['tall', { width: 390, height: 844 }, [941, 1672]], ['wide', { width: 1366, height: 768 }, [1672, 941]]]) {
  const context = await browser.newContext({ viewport: window_, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'draw' }; });
  await context.route('**/*', route => (/^(127\.0\.0\.1|localhost)$/.test(new URL(route.request().url()).hostname) ? route.continue() : route.abort()));
  const original = source && join(source, `inside-${shape}.png`);
  if (original && existsSync(original)) await context.route(new RegExp(`/cave-${shape}\\.(avif|webp)$`), route => route.fulfill({ contentType: 'image/png', body: readFileSync(original) }));
  const page = await context.newPage();
  await page.goto(`${base}/saint-charbel-novena`); await page.waitForSelector('.prayer-room.is-lit', { state: 'attached' });
  const data = await page.evaluate(([w, h]) => {
    const canvas = document.querySelector('.prayer-room canvas'), gl = canvas.getContext('webgl2'), program = gl.getParameter(gl.CURRENT_PROGRAM), at = name => gl.getUniformLocation(program, name);
    canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h);
    gl.uniform4f(at('uFit'), 0, 0, 1, 1); gl.uniform2f(at('uSize'), w, h); gl.uniform3f(at('uEye'), 0, 0, 0); gl.uniform1f(at('uTime'), 0); gl.uniform1f(at('uLit'), 0); gl.uniform1f(at('uDawn'), .55); gl.uniform3f(at('uSky'), .66, .64, .58);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas.toDataURL('image/png').split(',')[1];
  }, size);
  writeFileSync(join(out, `first-${shape}.png`), Buffer.from(data, 'base64')); await context.close();
}
await browser.close();
