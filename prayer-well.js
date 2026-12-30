/* Only the open tabs on this origin hear Amen. One completed prayer survives
   navigation in this tab. A fresh visit, or the next local day, starts empty. */
window.scPrayerWell = (stage, wake) => {
  const key = 'scPrayerWell', pool = stage.querySelector('.pv-pool');
  const verse = stage.querySelector('.pv-verse'), again = stage.querySelector('.pv-bless-btn');
  let prayer, channel, midnight, still, origin, available = false, stopped = false;
  let inView = false, time = -1, door;
  const today = value => value && typeof value.page === 'string' &&
    new Date(value.date).toDateString() === new Date().toDateString();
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
  function stillFigure() {
    if (!still) {
      still = new Image(512, 768);
      still.className = 'pv-still-saint';
      still.alt = '';
      still.src = '/media/prayer/charbel-resting.webp';
      pool.after(still);
    }
  }
  const announce = document.createElement('span');
  announce.className = 'pv-announcement';
  announce.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
  announce.setAttribute('role', 'status');
  verse.after(announce);
  function words() {
    if (stage.dataset.well === 'peace') return;
    const caption = stage.nextElementSibling;
    const y = caption.getBoundingClientRect().top;
    again.hidden = !available || stopped;
    stage.dataset.well = 'peace';
    if (y < 100) scrollBy({ top: caption.getBoundingClientRect().top - y, behavior: 'instant' });
    announce.textContent = verse.textContent;
  }
  function finish() {
    if (!prayer) return;
    remember();
    time = 11;
    origin = null;
    words();
    if (stopped) stillFigure();
    again.hidden = !available || stopped;
  }
  function receive(value) {
    clearTimeout(midnight);
    if (!today(value)) {
      save(null);
      prayer = null;
      time = -1;
      origin = null;
      still?.remove(); still = null;
      delete stage.dataset.well;
      announce.textContent = '';
      again.hidden = true;
      return;
    }
    const next = new Date();
    next.setHours(24, 0, 0, 0);
    midnight = setTimeout(refresh, next.getTime() - Date.now() + 10);
    if (prayer?.date === value.date) return;
    prayer = value;
    const slug = path => path.split('#')[0].replace(/\.html$/, '').split('/').at(-1).replace(/^novena$/, 'saint-charbel-novena');
    door = [...stage.querySelectorAll('.pv-cave')].find(a => slug(a.pathname) === slug(value.page));
    origin = null;
    time = 0;
    stage.dataset.well = 'waiting';
    if (stopped || prayer.seen) finish();
    wake();
  }
  function refresh() {
    let value = prayer;
    try { value = JSON.parse(sessionStorage.getItem(key)); } catch {}
    receive(value);
  }
  function listen() {
    try {
      channel = new BroadcastChannel(key);
      channel.onmessage = e => {
        if (!today(e.data)) return;
        save(e.data);
        receive(e.data);
      };
    } catch {}
  }
  again.addEventListener('click', () => {
    if (!available || stopped || !prayer || origin != null) return;
    // Leave the verse and keyboard focus in place on replay.
    origin = null; time = 0;
    announce.textContent = '';
    if (!inView) pool.scrollIntoView({ block: 'center', behavior: 'instant' });
    wake();
  });
  const observer = new IntersectionObserver(entries => {
    inView = entries.at(-1).isIntersecting;
    if (!inView && origin != null) finish();
    if (inView) wake();
  }, { rootMargin: '-60px 0px 0px', threshold: .3 });
  function connect() {
    observer.observe(pool);
    listen();
    refresh();
  }
  addEventListener('pagehide', () => {
    if (origin != null) finish();
    channel?.close(); observer.disconnect(); clearTimeout(midnight);
  });
  addEventListener('pageshow', e => { if (e.persisted) connect(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  queueMicrotask(connect);

  return {
    get active() { return !!prayer; },
    get source() { return door?.dataset[stage.dataset.frame]; },
    get time() { return time; },
    get visible() { return inView; },
    ready() {
      available = true;
      if (time >= 10) again.hidden = false;
    },
    stop() {
      stopped = true;
      available = false;
      finish();
    },
    leave() { if (origin != null) finish(); },
    tick(now) {
      if (!prayer || !available || !inView || time >= 10) return;
      if (origin == null) { origin = now; remember(); }
      time = (now - origin) / 1000;
      if (time >= 8.15) {
        if (stage.dataset.well !== 'peace') words();
        else if (!announce.textContent) announce.textContent = verse.textContent;
      }
      if (time >= 10) finish();
    }
  };
};

// The plate and its depth map use photograph coordinates. The pool is an
// ellipse fitted inside the bottom course of stones, behind the front rim.
window.scWellWater = `
  vec2 basin=(uv-uBasin.xy)*2./uBasin.zw;
  float radius=length(basin),angle=atan(basin.y,basin.x+.0001);
  vec3 gold=vec3(1.,.636,.25);
  if(radius<2.8){
    float phase=t*.52+uRite.y*1.8;
    float ripple=vn(basin*vec2(4.,18.)+vec2(t*.24,-t*.45));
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
    float gauze=fbm(fog*vec2(2.,4.)-vec2(t*.12,-t*.16));
    col+=vec3(1.,.79,.46)*rise(.3,.82,gauze)*.28*exp(-dot(fog,fog)*1.5);
  }
`;

// Tiny quads in the same camera as the well. A handful orbit the water,
// the rest pulse independently in the low bushes.
window.scWellMotes = (HEAD, COVER) => [
  HEAD + COVER + `layout(location=0)in vec2 q;uniform vec4 uBasin,uSun,uRing,uRite;
out vec2 vQ; out float vLight;
void main(){
  float k=float(gl_InstanceID),a=h21(vec2(37.,k)),b=h21(vec2(k,7.)),t=uFocus.w;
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
