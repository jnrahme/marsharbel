/* Only the open tabs on this origin hear Amen. One completed prayer survives
   navigation in this tab. A fresh visit, or the next local day, starts empty. */
window.scPrayerWell = (stage, wake) => {
  const key = 'scPrayerWell', pool = stage.querySelector('.pv-pool');
  const verse = stage.querySelector('.pv-verse'), again = stage.querySelector('.pv-bless-btn');
  let prayer, channel, midnight, still, origin, available = false, stopped = false;
  let inView = false, time = -1, door, until;
  const slug = path => path.replace(/^\/(ar\/)?/, '').replace(/(?:\.html)?\/?(?:#day-[1-9])?$/, '')
    .replace(/^novena$/, 'saint-charbel-novena');
  const today = value => value && typeof value.page === 'string' &&
    value.date === new Date().toDateString() &&
    [...stage.querySelectorAll('.pv-cave')].find(a => slug(a.pathname) === slug(value.page));
  function save(value) {
    try {
      if (value) sessionStorage.setItem(key, JSON.stringify(value));
      else sessionStorage.removeItem(key);
    } catch {}
  }
  function remember() {
    if (!prayer || prayer.seen) return;
    prayer.seen = true;
    save(prayer);
  }
  // A device that slept delivers the midnight timer late. Every step that
  // shows or asks for something looks at the clock first.
  const over = () => prayer && Date.now() >= until && (refresh(), true);
  // Whole or not at all. A lost or stuck file is asked for three more times,
  // each after its own eight seconds or failure, and the first good one wins.
  function stillFigure() {
    if (still) return;
    const mine = still = { remove() {} };
    let n = 0, lost = 0, timer;
    (function ask() {
      const turn = n++, image = new Image(512, 768);
      if (still !== mine || over()) return;
      timer = turn < 3 && setTimeout(ask, 8000);
      image.className = 'pv-still-saint';
      image.alt = '';
      image.src = '/media/prayer/charbel-resting.webp' + (turn ? '?retry=' + turn : '');
      image.decode().then(() => {
        if (still !== mine || over()) return;
        clearTimeout(timer);
        still = image;
        pool.after(image);
      }, () => {
        if (still !== mine) return;
        if (++lost > 3) still = null;
        else if (n < 4 && turn === n - 1) {
          clearTimeout(timer);
          timer = setTimeout(ask, 1500 * n);
        }
      });
    })();
  }
  const announce = document.createElement('span');
  announce.className = 'pv-announcement';
  announce.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
  announce.setAttribute('role', 'status');
  announce.setAttribute('aria-live', 'polite');
  stage.append(announce);
  // The verse and replay control take their space together, at the top only.
  const band = verse.parentElement, invitation = band.querySelector('.pv-invitation');
  // The media query prevents a flash. Older browsers need this choice too.
  function showVerse(active) {
    verse.hidden = !active;
    invitation.hidden = active;
  }
  let pending, arrival = location.hash === '#blessing' &&
    performance.getEntriesByType('navigation')[0]?.type === 'navigate';
  addEventListener('scroll', () => {
    if (scrollY > 1) arrival = false;
    if ((pending || band.style.minHeight) && scrollY < 2) {
      band.style.minHeight = '';
      if (pending) receive(pending, true);
    }
  }, { passive: true });
  // Only the ink and its shade recede. The accessible name, hit area,
  // focus outline and the actual doorway never leave the document.
  const names = {
    wide: stage.querySelector('[data-wide=W05] span'),
    tall: stage.querySelector('[data-tall=T11] span')
  };
  let bright;
  function letters(age) {
    const label = age > 3.5 && age < 8.2 && names[stage.dataset.frame];
    const next = label && getComputedStyle(label.parentElement).position === 'absolute' && label;
    if (bright && bright !== next) bright.style.removeProperty('opacity');
    bright = next;
    if (bright) bright.style.opacity = Math.max(0, 1 - Math.min((age - 3.5) / .3, (8.2 - age) / .6)).toFixed(3);
  }
  // Animate only the two arrivals. Recover a cancelled cave visit immediately.
  let fade;
  function show(element, duration) {
    fade?.cancel();
    fade = element.animate?.([{ opacity: 0 }, { opacity: 1 }], duration);
  }
  function words() {
    if (stage.dataset.well === 'peace') return;
    stage.dataset.well = 'peace';
    band.style.removeProperty('--echo');
    verse.style.visibility = '';
    if (time < 10) show(band, 1150);
    announce.textContent = verse.textContent;
  }
  let late;
  function cancelWait() {
    clearTimeout(late);
    late = null;
  }
  function limitWait() {
    if (!prayer || !inView || stopped || document.hidden || time >= 10 ||
        origin != null && !stage.classList.contains('is-held')) return cancelWait();
    if (!late) late = setTimeout(() => {
      stage.classList.remove('is-live', 'is-held');
      finish();
    }, 8000);
  }
  function finish() {
    cancelWait();
    if (!prayer || over()) return;
    stage.classList.remove('is-held');
    fade?.cancel();
    remember();
    letters(0);
    time = 11;
    origin = null;
    words();
    stillFigure();
    again.style.visibility = available && !stopped ? '' : 'hidden';
  }
  function receive(value, fromTab = false) {
    clearTimeout(midnight);
    const cave = today(value);
    pending = null;
    if (!cave) {
      cancelWait();
      fade?.cancel();
      save(null);
      // Only a fresh draw may reveal the canvas again.
      if (prayer) stage.classList.remove('is-live', 'is-held');
      prayer = null;
      letters(0);
      time = -1;
      origin = null;
      still?.remove(); still = null;
      if (stage.dataset.well && observer && scrollY >= 2)
        band.style.minHeight = band.getBoundingClientRect().height + 'px';
      delete stage.dataset.well;
      showVerse(false);
      band.style.removeProperty('--echo');
      verse.style.visibility = '';
      announce.textContent = '';
      again.hidden = true;
      wake();
      return;
    }
    until = new Date().setHours(24, 0, 0, 0);
    midnight = setTimeout(refresh, Math.min(until - Date.now() + 10, 30000));
    if (!fromTab && prayer?.date === value.date && prayer.page === value.page && prayer.seen === value.seen) return;
    // A second tab can finish between a scroll and its observer delivery.
    if (observer && scrollY >= 2 && (!inView || !waterInWindow())) {
      pending = value;
      return;
    }
    letters(0);
    prayer = value;
    if (prayer.seen) arrival = false;
    // On a fresh return only the well should place the window. WebKit
    // re-applies the figure's native fragment on subsequent layouts.
    const target = arrival && stage.closest('#blessing');
    if (target) {
      target.removeAttribute('id');
      addEventListener('hashchange', () => { target.id = 'blessing'; }, { once: true });
    }
    door = cave;
    still?.remove(); still = null;
    announce.textContent = '';
    again.hidden = stopped;
    again.style.visibility = 'hidden';
    origin = null;
    time = 0;
    stage.dataset.well = 'waiting';
    showVerse(true);
    verse.style.visibility = 'hidden';
    if (stopped || prayer.seen) finish();
    limitWait();
    wake();
  }
  function refresh() {
    let value = pending || prayer;
    try { value = JSON.parse(sessionStorage.getItem(key)); } catch {}
    receive(value);
  }
  function listen() {
    try {
      channel = new BroadcastChannel(key);
      channel.onmessage = e => {
        if (!today(e.data)) return;
        save(e.data);
        receive(e.data, true);
      };
    } catch {}
  }
  // A middle click opens a fresh storage area. Ask only the prayer page
  // that sent this visit. Independent tabs with a bare fragment stay empty.
  function askSender() {
    if (!arrival || prayer || !document.referrer) return;
    try {
      if (sessionStorage.getItem(key)) return;
      const from = new URL(document.referrer);
      if (from.origin !== location.origin) return;
      const reply = new BroadcastChannel(key + ':' + from.pathname);
      const close = () => reply.close();
      addEventListener('pagehide', close, { once: true });
      setTimeout(close, 2500);
      reply.onmessage = e => {
        if (prayer || !today(e.data) || e.data.page.split('#')[0] !== from.pathname) return;
        close();
        save(e.data);
        receive(e.data, true);
        land();
      };
      reply.postMessage('return');
    } catch {}
  }
  again.addEventListener('click', () => {
    if (!available || stopped || !prayer || origin != null || over()) return;
    // Leave the verse and keyboard focus in place on replay.
    origin = null; time = 0;
    announce.textContent = '';
    if (!inView) reveal();
    wake();
  });
  // The observed size of the header. Reading offsetHeight during startup
  // forces the whole library to lay out.
  let observer;
  const header = document.querySelector('.topbar');
  function land() {
    if (!arrival || !prayer || !pool.offsetHeight) return;
    arrival = false;
    if (scrollY < 2) reveal();
  }
  function reveal() {
    const { top, bottom } = stage.querySelector('.pv-still-rim').getBoundingClientRect();
    const inset = (header?.offsetHeight || 0) + 16;
    let dy = top < inset ? top - inset : Math.max(0, bottom + 16 - innerHeight);
    // Never half a header.
    const bar = header?.getBoundingClientRect().bottom;
    if (dy > 0 && dy < bar && top - bar > innerHeight / 3) dy = bar;
    if (!dy) return;
    // A late font shortens the title. Over the picture that moves nothing,
    // and the browser must not make up for it.
    const { style } = document.body;
    if (getComputedStyle(stage.querySelector('.pv-head')).position === 'absolute') style.overflowAnchor = 'none';
    setTimeout(() => { style.overflowAnchor = ''; }, 3000);
    window.scrollBy({ top: dy, behavior: 'instant' });
  }
  function waterInWindow() {
    const { top, bottom, height } = pool.getBoundingClientRect();
    return height > 0 && Math.min(innerHeight, bottom) - Math.max(header?.offsetHeight || 0, top) >= height * .3;
  }
  const top = new ResizeObserver(([entry]) => {
    observer?.disconnect();
    const height = header ? Math.ceil(entry.borderBoxSize[0].blockSize) : 0;
    observer = new IntersectionObserver(entries => {
      inView = entries.at(-1).intersectionRatio >= .3;
      land();
      if (inView && pending) receive(pending, true);
      if (!inView && origin != null && entries.at(-1).boundingClientRect.top < height) finish();
      limitWait();
      wake();
    }, { rootMargin: [-height, 0, 0].map(n => n + 'px').join(' '), threshold: .3 });
    observer.observe(pool);
  });
  function connect() {
    top.observe(header || stage, { box: 'border-box' });
    listen();
    refresh();
  }
  addEventListener('pagehide', () => {
    arrival = false;
    inView = false;
    cancelWait();
    if (origin != null) finish();
    channel?.close(); top.disconnect(); observer?.disconnect(); clearTimeout(midnight);
  });
  addEventListener('pageshow', e => { if (e.persisted) connect(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
    limitWait();
  });
  queueMicrotask(() => { connect(); askSender(); });

  // Restore only the layout properties we freeze. The status line keeps
  // its original size and the verse can become visible during a press.
  const props = ['display', 'position', 'order', 'top', 'right', 'bottom', 'left', 'width', 'height',
    'margin', 'margin-right', 'padding', 'transform', 'font-size', 'grid-template-columns', 'grid-area', 'gap', 'align-items', 'justify-self'];
  function hold() {
    const boxes = [stage, ...stage.querySelectorAll(':scope > *, .pv-head *, .pv-cave, i, .pv-blessing *')].map(el => {
      const css = getComputedStyle(el);
      return [el, props.map(k => k + ':' + css.getPropertyValue(k)).join(';'),
        props.map(k => el.style.getPropertyValue(k))];
    });
    boxes.forEach(([el, box]) => {
      el.style.cssText += ';' + box;
      // Centered links and rows can report zero margins.
      if (el.matches('.pv-caves,.pv-cave,.pv-blessing')) {
        el.style.removeProperty('margin-left');
        el.style.removeProperty('margin-right');
      }
    });
    stage.style.marginRight = 'auto';
    return () => boxes.forEach(([el, , old]) => props.forEach((k, i) => el.style.setProperty(k, old[i])));
  }

  return {
    hold,
    progress(value) {
      cancelWait();
      limitWait();
      return value;
    },
    // Safari can start deferred scripts before their styles arrive. The
    // receipt still works while we wait, even if the sheet fails entirely.
    styled() {
      return new Promise(resolve => {
        let deadline, retry;
        function check() {
          clearTimeout(retry);
          const ready = getComputedStyle(stage).getPropertyValue('--H');
          if (document.readyState === 'complete') deadline ??= performance.now() + 1000;
          if (!ready && (!deadline || performance.now() < deadline)) {
            retry = setTimeout(check, 125);
            return;
          }
          removeEventListener('load', check, true);
          removeEventListener('error', check, true);
          resolve(ready);
        }
        addEventListener('load', check, true);
        addEventListener('error', check, true);
        check();
      });
    },
    get active() { return !!prayer; },
    get source() { return door?.dataset[stage.dataset.frame]; },
    get time() { return time; },
    start() { stopped = false; },
    ready() {
      available = true;
      if (time >= 10) {
        again.hidden = false;
        again.style.visibility = '';
      }
    },
    stop() {
      stopped = true;
      available = false;
      // Check the date before showing the still. A long timer can be late
      // in Firefox, especially when the last draw stopped during a turn.
      if (prayer) refresh();
      finish();
    },
    leave() { if (origin != null) finish(); },
    tick(now) {
      if (!prayer || !available || (!inView && origin == null) || time >= 10 || over()) return;
      cancelWait();
      if (origin == null) { origin = now; remember(); }
      // The previous picture is held during a turn. If the water is still
      // visible, resume from the last painted beat after a slow download.
      else if (now - origin - time * 1000 > 250 && stage.classList.contains('is-held') && waterInWindow())
        origin = now - time * 1000;
      time = (now - origin) / 1000;
      letters(time);
      // The light comes to rest where the verse will appear. Keep the
      // finished verse and its keyboard focus steady during a replay.
      if (stage.dataset.well === 'waiting' && time < 8.15) {
        const glow = Math.cbrt(Math.sin(Math.PI * time / 8.15));
        band.style.setProperty('--echo', Math.round(100 * (glow - 1)) + '%');
      }
      if (time >= 8.15) {
        if (stage.dataset.well !== 'peace') words();
        else if (!announce.textContent) announce.textContent = verse.textContent;
      }
      if (time >= 10) {
        const first = again.style.visibility === 'hidden';
        finish();
        if (first) show(again, 850);
      }
    }
  };
};

// Photograph coordinates. The pool is an ellipse behind the front rim.
window.scWellLight = `
float shaft(vec2 p,float age){
  float altitude=-p.y;
  float head=rise(2.8,4.91,age)*6.3;
  float reach=rise(head+.46,head*.14,altitude)*rise(-.12,.04,altitude);
  float h=max(0.,altitude),x=p.x/(.236+.112*h);
  return reach*exp(-.415*h)*(1.17*exp(-1.13*x*x)+.35*exp(-.29*x*x));
}
`;
window.scWellWater = `
  vec2 basin=(uv-uBasin.xy)*2./uBasin.zw;
  float radius=length(basin),angle=atan(basin.y,basin.x+.0001);
  vec3 gold=vec3(1.,.636,.25);
  if(radius<2.8){
    float phase=uStream*.52+uRite.y*1.8;
    float ripple=vn(basin*vec2(4.,18.)+vec2(uStream*.24,-uStream*.45));
    float sheen=sin(radius*15.+ripple*4.-phase*1.3+sin(angle*5.+phase));
    float mirror=rise(.5,1.,sheen)*(.35+.65*ripple);
    float water=rise(1.06,.86,radius+.04*(ripple-.5))*(1.-m.r);
    vec3 surface=mix(vec3(.33,.185,.078),vec3(1.,.81,.49),.76-.52*radius+.15*ripple);
    col=mix(col,surface+vec3(.41,.39,.32)*mirror,water*.89);
    float sides=exp(-3.*abs(radius-1.1))*(.17+.058*sin(phase+angle*5.)+.04*mirror);
    col+=gold*(sides*(.33+col.r)+exp(-radius*radius*.82)*(.135+.11*mirror));
  }
  vec2 fog=basin*vec2(1.,.34)+vec2(0.,.5);
  if(dot(fog,fog)<4.){
    float gauze=fbm(fog*vec2(2.,4.)-vec2(uStream*.12,-uStream*.16));
    col+=vec3(1.,.79,.46)*rise(.3,.82,gauze)*.28*exp(-dot(fog,fog)*1.5);
  }
`;

// Tiny quads in the same camera as the well. A handful orbit the water,
// the rest pulse independently in the low bushes.
window.scWellMotes = (HEAD, COVER) => [
  HEAD + COVER + `layout(location=0)in vec2 q;uniform vec4 uBasin,uSun,uRing;uniform float uStream;
out vec2 vQ; out float vLight;
void main(){
  float k=float(gl_InstanceID),a=h21(vec2(37.,k)),b=h21(vec2(k,7.)),t=uStream;
  float life=fract(a+t*(.092+.06*b)),theta=k*2.4+t*.54;
  float w=uBasin.z, h=w*uRing.w;
  vec2 p=uBasin.xy+vec2(cos(theta)*(.29+.11*b)*w,sin(theta)*uBasin.w*.4-life*h*(.25+.35*b));
  vLight=sin(life*3.14159)*(.5+.5*b);
  if(k>15.){
    p=uBasin.xy+vec2((a-.5)*w*3.6+.01*sin(t*.8+k),(.30-b*.95)*h+.008*cos(t*.9+k));
    vLight=rise(.25,1.,sin(t*(1.+b)+k*3.4))*.8;
  }
  vQ=q;
  vec2 s=p2s(p+uCam.xy*(uSun.w-.36)+q*vec2(w,h)*(.016+.028*b));
  gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);
}`,
  HEAD + `in vec2 vQ;in float vLight;out vec4 o;
void main(){float d=dot(vQ,vQ);o=vec4(vec3(1.,.82,.45)*exp(-38.*d)+vec3(.33,.145,.025)*exp(-4.*d),vLight);}`
];
