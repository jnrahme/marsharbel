// Shared by the prayer room and the sky. A phone locked to 30 Hz gains
// nothing by drawing fewer pixels. Try once, then give it the fine image.
export function resolution() {
  let level = 0, old = 0, cap = 1 / 42, good = 0, nap = 7, rest = 0;
  function points(next, gap) { level = next; old = gap; good = 0; rest = 1; }
  function judge(gap) {
    if (rest) rest--;
    else if (old && gap > old * .88 && gap < .045) { cap = .045; points(level - 1, 0); }
    else if (gap > cap && level < 2) points(level + 1, gap);
    else if (old = 0, gap > .036 || !level) good = 0;
    else if (++good > nap) { nap *= 4; points(level - 1, 0); }
  }
  return { judge, get fine() { return [1, .71, .5][level]; } };
}

export function sceneClock({ box, calm, signal, ready, draw, flame = false }) {
  const root = document.documentElement, quality = resolution();
  let visible = false, away = false, running = false, raf = 0, timer = 0, last = 0;
  let start = 0, painted = 0, sum = 0, count = 0, age = 0, duration = 4.9;
  const inView = () => !signal.aborted && visible && !away && !document.hidden && !root.classList.contains('sc-menu-open');
  function pause() {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    running = false;
    raf = timer = start = last = painted = sum = count = 0;
    if (age) duration = Math.max(2, 3.2 - age);
  }
  function next() {
    if (timer) clearTimeout(timer);
    timer = 0;
    if (!raf && inView() && ready()) { running = true; raf = requestAnimationFrame(frame); }
  }
  function frame(t) {
    raf = 0;
    if (!inView() || !ready()) return pause();
    const now = performance.now(), gap = last ? (t - last) / 1000 : 1 / 60;
    start ||= now;
    const elapsed = (now - start) / 1000;
    if (calm.matches) {
      pause();
      running = true;
      age = 9;
      draw(0, 0, age, 1);
    } else {
      const moving = elapsed < duration;
      if (!moving && flame && now - painted < 50) return next();
      if (moving) {
        sum += Math.min(gap, .2);
        if (++count === 45 || sum > 1.6) { quality.judge(sum / count); sum = count = 0; }
      }
      // The wall clock ends the arrival even on a very slow card. Only the
      // lamp and breathing see time after the last second's gentle taper.
      const dt = painted ? Math.min((now - painted) / 1000, .15) : 1 / 60;
      const speed = Math.min(1, Math.max(0, duration - elapsed));
      age = moving ? age + (painted ? (now - painted) / 1000 : dt) : 9;
      painted = now;
      last = t;
      draw(dt, dt * speed * speed * (3 - 2 * speed), age, moving || flame ? quality.fine : 1);
      if (moving) next();
      else if (flame) timer = setTimeout(next, 36);
    }
    box.classList.add('is-lit');
  }
  function wake() {
    if (!inView()) return pause();
    if (!running) next();
  }
  const eyes = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; wake(); });
  const menu = new MutationObserver(wake);
  eyes.observe(box);
  menu.observe(root, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', wake, { signal });
  window.addEventListener('pagehide', () => { away = true; pause(); }, { signal });
  window.addEventListener('pageshow', () => { away = false; wake(); }, { signal });
  calm.addEventListener('change', () => { pause(); wake(); }, { signal });
  signal.addEventListener('abort', () => { pause(); eyes.disconnect(); menu.disconnect(); });
  // A new window size can replace a still once, without replaying the arrival.
  return next;
}
