/* How hanging clothes move in the store. The shirts on the rack (store-rack.js) and the clothes stands (store-wardrobe.js) both hang from this. */
window.storeSway = (() => {
  const { PI, max, min } = Math, clamp = (v, a, b) => max(a, min(b, v));
  // One small step of a spring: o[x] is drawn to a place, o[v] is its speed, hz its swings in a second, damp how soon they die away (1 has none).
  const spring = (o, x, v, to, hz, damp, dt) => { const w = 2 * PI * hz; o[v] += (w * w * (to - o[x]) - 2 * damp * w * o[v]) * dt; o[x] += o[v] * dt; };
  // How far a hook that moves with this speed, in lengths of a shirt, makes the cloth lean.
  const lean = speed => clamp(speed * .036, -.145, .145);
  const TEE = Object.freeze([1.36, .31]), HOODIE = Object.freeze([1.1, .36]); // Swings in a second, and how soon they die away.
  // One small step of a piece on its hook. a is the lean of its shoulders, b of its hem, a moment later; h is the turn of the hem, which follows the turn of the hook within reach.
  function cloth(g, lean, turn, [hz, damp], reach, dt) {
    spring(g, 'a', 'av', lean, hz, damp, dt); spring(g, 'b', 'bv', g.a * 1.12 + lean * .4, hz * 1.5, .25, dt);
    spring(g, 'h', 'hv', turn, 2.3, .38, dt); g.h = clamp(g.h, turn - reach, turn + reach);
  }
  return { spring, lean, cloth, TEE, HOODIE };
})();
