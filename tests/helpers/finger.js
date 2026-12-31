// A finger on the glass, through the browser's own touch input (Chromium). It keeps its own time and does not wait for the page, as a real one does.
const now = () => Number(process.hrtime.bigint() / 1000n) / 1000;
async function until(t) {
  while (now() < t - 1.5) await new Promise(go => setTimeout(go, Math.max(0, t - now() - 1.5)));
  while (now() < t);
}

/* way: [[x, y, ms], …], the first point is where it comes down. hold: how long it stays at the end before it is lifted. lift: false leaves it on the glass. */
async function finger(page, way, { hold = 0, lift = true } = {}) {
  const client = await page.context().newCDPSession(page), sent = [];
  const send = (type, x, y) => sent.push(client.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] }));
  const start = now();
  send('touchStart', way[0][0], way[0][1]);
  for (const [x, y, ms] of way.slice(1)) {
    await until(start + ms);
    send('touchMove', x, y);
  }
  if (hold) await until(now() + hold);
  const up = async () => { send('touchEnd'); await Promise.all(sent); await client.detach(); };
  if (lift) return up();
  await Promise.all(sent);
  return up;
}
/* From one point to another in a straight line, one point every 8 ms. */
const stroke = ([x, y], [X, Y], ms, from = 0) => {
  const n = Math.max(2, Math.round(ms / 8));
  return Array.from({ length: n + 1 }, (_, i) => [Math.round(x + (X - x) * i / n), Math.round(y + (Y - y) * i / n), from + i * 8]);
};
module.exports = { finger, stroke };
