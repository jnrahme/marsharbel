// The morning over the first case: a low sun, clouds and three folded cranes. Each is a small model in space: its facets take the
// light from the upper left, the wings let the sun shine through. They fly in once, land on the case and rest; a tap sends one on a round.
window.scShelfSky = canvas => {
  const pen = canvas.getContext('2d'), rtl = document.dir === 'rtl'; // From right to left the whole morning is mirrored.
  if (!pen) return null;
  const clamp = v => Math.max(0, Math.min(1, v)), smooth = v => (v = clamp(v)) * v * (3 - 2 * v), mix = (a, b, t) => a + (b - a) * t;
  // Outer side and inner side of the paper, as red, green, blue.
  const PAPER = [[[240, 150, 44], [255, 244, 220]], [[44, 142, 148], [246, 250, 240]], [[214, 82, 48], [255, 240, 222]]];
  // Corners of a folded crane that flies to the right: x forward, y up, z toward the one who looks. The left half mirrors the right.
  const HALF = [
    // body: keel, side, back
    [[-.36, .02, 0], [0, -.26, 0], [-.02, -.02, .15]], [[0, -.26, 0], [.36, .02, 0], [-.02, -.02, .15]],
    [[-.36, .02, 0], [-.02, -.02, .15], [-.02, .13, 0]], [[-.02, -.02, .15], [.36, .02, 0], [-.02, .13, 0]],
    // neck and beak
    [[.12, -.12, .03], [.37, .0, 0], [.74, .66, 0]], [[.12, -.12, .03], [.74, .66, 0], [.2, .08, .05]],
    [[.74, .66, 0], [1, .5, 0], [.7, .54, .035]],
    // tail
    [[-.12, -.12, .03], [-.92, .6, 0], [-.37, .0, 0]], [[-.12, -.12, .03], [-.2, .08, .05], [-.92, .6, 0]],
  ];
  // A wing in two parts: the outer one follows a little later, as paper does.
  const ROOT = [[.31, .04, .05], [-.33, .04, .05]], MID = [[.3, 0, .6], [-.42, 0, .54]];
  const LIGHT = [-.42, .62, .66], SUN = [.12, -.1, .98];
  function facets(up, bend) {
    const all = [];
    for (const side of [1, -1]) {
      for (const face of HALF) all.push([face.map(([x, y, z]) => [x, y, z * side]), 0, side]);
      const turn = ([x, , z], a, [, hy, hz]) => { const r = z - hz; return [x, hy + Math.sin(a) * r, hz + Math.cos(a) * r]; };
      const m = MID.map(p => turn(p, up, ROOT[0])), t = turn([-.1, 0, m[0][2] + .76], up + bend, m[0]);
      const flip = p => [p[0], p[1], p[2] * side];
      all.push([[ROOT[0], m[0], m[1]].map(flip), 1, side], [[ROOT[0], m[1], ROOT[1]].map(flip), 1, side], [[m[0], t, m[1]].map(flip), 1, side]);
    }
    return all;
  }
  function crane({ x, y, size, yaw, pitch, roll, up, bend }, [outer, inner]) {
    const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
    const place = ([a, b, c]) => {
      [b, c] = [b * cr - c * sr, b * sr + c * cr];     // it leans into its curve,
      [a, b] = [a * cp - b * sp, a * sp + b * cp];     // rises or sinks,
      return [a * cy + c * sy, b, -a * sy + c * cy];   // and turns about its height
    };
    const faces = facets(up, bend).map(([points, wing, side]) => {
      const p = points.map(place), [u, v] = [1, 2].map(i => p[i].map((q, k) => q - p[0][k]));
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const long = Math.hypot(...n) || 1;
      n = n.map(q => q / long);
      // Which side of the paper do we see? The inner, white one shows on the upper side of the wings.
      const seen = n[2] < 0;
      if (seen) n = n.map(q => -q);
      const white = wing && (seen === (side > 0));
      const [lit, through] = [LIGHT, SUN].map(light => Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]));
      const base = white ? inner : outer, power = (white ? .74 : .68) + .46 * lit;
      const tone = base.map((q, k) => Math.min(255, q * power + [255, 196, 96][k] * through * wing * (white ? .25 : .21)));
      return { p, tone, deep: (p[0][2] + p[1][2] + p[2][2]) / 3 };
    }).sort((a, b) => a.deep - b.deep);
    const at = ([a, b, c]) => { const near = 5 / (5 - c); return [x + a * size * near, y - b * size * near]; };
    pen.lineJoin = 'round';
    for (const { p, tone } of faces) {
      const [a, b, c] = p.map(at), far = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
      // Paper is never quite even.
      const fill = pen.createLinearGradient(a[0], a[1], far[0], far[1]), rgb = k => `rgb(${tone.map(q => Math.round(Math.min(255, q * k))).join()})`;
      fill.addColorStop(0, rgb(1.07)); fill.addColorStop(1, rgb(.93));
      pen.beginPath(); pen.moveTo(...a); pen.lineTo(...b); pen.lineTo(...c); pen.closePath();
      pen.fillStyle = pen.strokeStyle = fill; pen.lineWidth = Math.max(.5, size * .012); pen.fill(); pen.stroke();
    }
  }
  const puffs = [[.03, .58, .15], [.2, .74, .12], [.36, .82, .1], [.62, .66, .13], [.79, .76, .14], [.95, .54, .15]];
  function cloud(x, y, r) {
    for (const [dx, dy, k] of [[-.95, .06, .5], [-.45, -.12, .72], [.1, -.2, .9], [.62, -.06, .68], [1.05, .08, .45]]) {
      const g = pen.createRadialGradient(x + dx * r, y + dy * r, 0, x + dx * r, y + dy * r, r * k);
      g.addColorStop(0, 'rgba(252,253,244,.62)'); g.addColorStop(.55, 'rgba(252,250,232,.34)'); g.addColorStop(1, 'rgba(252,248,224,0)');
      pen.fillStyle = g; pen.beginPath(); pen.ellipse(x + dx * r, y + dy * r, r * k * 1.25, r * k * .62, 0, 0, 7); pen.fill();
    }
  }
  const birds = [{ seat: .27, size: .84, late: .1 }, { seat: .53, size: 1.12, late: .05 }, { seat: .8, size: .92, late: 0 }].map((bird, i) => ({ ...bird, i, trip: 0 }));
  let w = 0, h = 0, air = 0, edge = 0;
  // Where a crane is at a time of its flight from 0 to 1, and how it holds itself.
  function flight(bird, time, lean) {
    const v = clamp((time - bird.late) / (1 - .12)), unit = Math.min(w / 430, h / 78) * 34 * bird.size, seat = w * bird.seat, ground = air + h - unit * .25;
    const way = t => {
      const u = smooth(t), swing = Math.sin(t * Math.PI * 1.15 + .4) * (1 - u);
      return [mix(w * (.02 + .1 * bird.i), seat, u) + swing * w * .07 - (1 - smooth(t * 5)) * w * .22, ground - (1 - u) * h * [.2, .5, .34][bird.i] - Math.sin(Math.PI * t) ** 2 * h * [.26, .24, .34][bird.i], mix(.52, 1, smooth(t * 1.15))];
    };
    const [x, y, near] = way(v), [x2, y2] = way(Math.min(1, v + .012)), [x0, y0] = way(Math.max(0, v - .012));
    const speed = Math.hypot(x2 - x0, y2 - y0) / Math.max(1, w) * 40, sit = smooth((v - .86) / .14);
    // Quick beats, a glide, one wide stroke before the board, then the wings rest half open.
    const beat = Math.sin(v * 44 + bird.i * 1.7) * (1 - smooth((v - .55) / .2)) + Math.sin((v - .78) * 60) * smooth((v - .76) / .06) * (1 - smooth((v - .9) / .1));
    return { x, y, size: unit * near, yaw: mix(-.32 + .1 * bird.i, .42 - .3 * bird.i, sit) + lean * .35, pitch: Math.atan2(y0 - y2, Math.max(1, x2 - x0)) * .5 * (1 - sit) + .04, roll: Math.sin(v * 9 + bird.i) * .22 * (1 - sit),
      up: mix(.22 + beat * .72, .74 - .07 * bird.i, sit), bend: mix(-Math.cos(v * 44 + bird.i * 1.7) * .4 * clamp(speed), -.3, sit) };
  }
  // A round after a tap: up, once about its own place, and down again.
  function round(bird, rest) {
    const t = bird.trip, s = Math.sin(Math.PI * t), turn = smooth(t) * Math.PI * 2;
    return { ...rest, x: rest.x + Math.sin(turn) * w * .11, y: rest.y - s ** .8 * h * .62, yaw: rest.yaw + turn, roll: s * .4, pitch: Math.cos(Math.PI * t) * .28, size: rest.size * (1 - .16 * s),
      up: mix(rest.up, .25 + Math.sin(t * 62) * .8, smooth(s * 2.4)), bend: mix(rest.bend, -Math.cos(t * 62) * .45, smooth(s * 2.4)) };
  }
  return {
    birds,
    // The crane under a finger.
    find: (x, y) => birds.find(({ at }) => at && Math.hypot(at[0] - (rtl ? w - x : x), at[1] - y) < Math.max(24, at[2] * .9)),
    size() {
      // The lower part is the free strip above the case; the cranes may fly higher, behind the buttons, and stand 11 points behind the edge.
      const dense = Math.min(3, window.devicePixelRatio || 1), tall = canvas.clientHeight;
      w = canvas.clientWidth; h = tall / 1.7; air = tall - h - 11; edge = (w - canvas.nextElementSibling.offsetWidth) / 2;
      canvas.width = Math.round(w * dense); canvas.height = Math.round(tall * dense);
      pen.setTransform(rtl ? -dense : dense, 0, 0, dense, rtl ? w * dense : 0, 0);
    },
    // time: the arrival from 0 to 1; lean: where the shelf stands in the window, from -1 to 1
    draw(time, lean = 0) {
      pen.clearRect(0, 0, w, 999);
      // No red of 255 in light that is half clear: Safari's rounding can go beyond it, and the pixel turns green.
      const sunrise = smooth(time * 1.1), sx = w * .57, sy = air + h * mix(1.3, .62, sunrise), r = h * .36;
      let g = pen.createRadialGradient(sx, sy, 0, sx, sy, r * 4.6);
      g.addColorStop(0, 'rgba(252,253,236,.95)'); g.addColorStop(.2, 'rgba(252,240,178,.72)'); g.addColorStop(.5, 'rgba(252,226,140,.26)'); g.addColorStop(1, 'rgba(252,220,130,0)');
      pen.fillStyle = g; pen.fillRect(0, 0, w, 999);
      g = pen.createRadialGradient(sx, sy, r * .5, sx, sy, r);
      g.addColorStop(0, '#fcfcf0'); g.addColorStop(.82, '#fcf6d0'); g.addColorStop(1, 'rgba(252,246,200,0)');
      pen.fillStyle = g; pen.beginPath(); pen.arc(sx, sy, r, 0, 7); pen.fill();
      puffs.forEach(([x, y, k]) => cloud(w * (x + sunrise * .03 + lean * .012), air + h * y, Math.min(h * .46, Math.max(26, w * k * .5))));
      // No sky before the top of the case (shelf-pieces.css), which lies behind.
      const back = edge > 0 ? edge + 34 : 0, top = back ? -21 : -15;
      pen.fillStyle = '#000'; pen.globalCompositeOperation = 'destination-out'; pen.beginPath();
      for (const [x, y] of [[edge, 11], [back, top], [w - back, top], [w - edge, 11]]) pen.lineTo(x, air + h + y);
      pen.fill(); pen.globalCompositeOperation = 'source-over';
      for (const bird of birds) {
        const rest = flight(bird, time, lean), pose = bird.trip ? round(bird, rest) : rest;
        bird.at = [pose.x, pose.y, pose.size];
        const off = clamp((air + h - pose.y) / h);   // the closer, the darker its shadow
        if (off < .3) { pen.fillStyle = `rgba(70,30,6,${.34 * (1 - off / .3)})`; pen.beginPath(); pen.ellipse(pose.x, air + h - .5, pose.size * .62, 2.2, 0, 0, 7); pen.fill(); }
        crane(pose, PAPER[bird.i]);
      }
    },
  };
};
