// The contrast of every letter against the pixels that are really behind it. Two pictures, once with and once without the letters: their difference is where letters are.
// Nothing is left out: the lowest value counts, over the mean of three by three pixels. Returns [name, large, ratio] for each text of `inside`, as far as it lies in the window.
module.exports = async (page, inside, moments = 1) => {
  const words = await page.evaluate(inside => [...document.querySelectorAll(inside)].filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && !e.closest('.sr')).map(e => {
    const t = document.createRange(); t.selectNodeContents(e); const r = t.getBoundingClientRect(), s = getComputedStyle(e), size = parseFloat(s.fontSize);
    return { name: `${e.tagName} "${e.textContent.trim().slice(0, 24)}"`, colour: s.color, large: size >= 24 || size >= 18.66 && s.fontWeight >= 700, x: r.left, y: r.top, w: r.width, h: r.height };
  }).filter(r => r.w > 4 && r.y + r.h > 8 && r.y < innerHeight - 8), inside), worst = new Map();
  for (let m = 0; m < moments; m++) {
    const a = (await page.screenshot({ scale: 'css' })).toString('base64');
    await page.evaluate(() => { const s = document.createElement('style'); s.id = 'without-letters'; s.textContent = 'main *, .topbar * { color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; transition: none !important; }'; document.head.append(s); });
    const z = (await page.screenshot({ scale: 'css' })).toString('base64');
    const all = await page.evaluate(async ([a, z, words]) => {
      document.getElementById('without-letters').remove();
      const read = async t => { const i = new Image(); i.src = 'data:image/png;base64,' + t; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return g; }, A = await read(a), Z = await read(z);
      const f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, light = (r, g, b) => .2126 * f(r) + .7152 * f(g) + .0722 * f(b);
      return words.map(w => {
        const x = Math.max(0, Math.floor(w.x)), y = Math.max(0, Math.floor(w.y)), W = Math.ceil(Math.min(w.x + w.w, innerWidth) - x), H = Math.ceil(Math.min(w.y + w.h, innerHeight) - y); if (W < 3 || H < 3) return null;
        const p = A.getImageData(x, y, W, H).data, q = Z.getImageData(x, y, W, H).data, ink = light(...w.colour.match(/[\d.]+/g).map(Number)); let low = 99, n = 0;
        for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
          const o = (j * W + i) * 4; if (Math.abs(p[o] - q[o]) + Math.abs(p[o + 1] - q[o + 1]) + Math.abs(p[o + 2] - q[o + 2]) < 60) continue; n++;
          let r = 0, g = 0, b = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const k = ((j + v) * W + i + u) * 4; r += q[k]; g += q[k + 1]; b += q[k + 2]; }
          const l = light(r / 9, g / 9, b / 9); low = Math.min(low, (Math.max(l, ink) + .05) / (Math.min(l, ink) + .05));
        }
        return n > 8 ? [w.name, w.large, low] : null;
      }).filter(Boolean);
    }, [a, z, words]);
    for (const [name, large, c] of all) worst.set(name, [large, Math.min(c, worst.get(name)?.[1] ?? 99)]);
    if (m < moments - 1) await page.waitForTimeout(500);
  }
  return [...worst].map(([name, [large, c]]) => [name, large, +c.toFixed(2)]);
};
module.exports.bad = all => all.filter(([, large, c]) => c < (large ? 3 : 4.5));
