/* The light over the pages that are not prayer: drifting clouds and sunbeams for most, a halo round the sun for the saints, sunrise for news and pictures,
   the window of an old chapel for the pages of his life. vigil.js asks for this file where styles.css sets --sky; the finished still picture belongs to the stylesheet.
   Contract: docs/specs/vigil-visual-revamp.md, Part 7. */
(() => {
  const hero = document.querySelector('main > .hero'), calm = matchMedia('(prefers-reduced-motion:reduce)'), root = document.documentElement, kind = hero ? getComputedStyle(hero).getPropertyValue('--sky').trim() : '';
  if (!kind || navigator.connection?.saveData || matchMedia('(forced-colors:active)').matches) return;
  const { min, max, round, sin, exp, sqrt } = Math, clamp = (v, a, b) => max(a, min(b, v)), chapel = kind === 'chapel', rtl = root.dir === 'rtl';
  const still = () => root.classList.add('sc-sky-still'); // Where nothing can move the stylesheet shows its finished picture. Before that only its colors are there, so that no picture is waited for.
  const box = document.createElement('div'), canvas = document.createElement('canvas');
  box.className = 'living-sky'; box.setAttribute('aria-hidden', 'true'); box.setAttribute('data-sc-vigil', ''); box.append(canvas);
  let gl;
  try {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, failIfMajorPerformanceCaveat: true, powerPreference: 'low-power' });
    const d = gl.getExtension('WEBGL_debug_renderer_info');
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) return still();
  } catch { return still(); }

  // Everything is measured in points of the page, from the upper corner where a line begins.
  const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
in vec2 s;out vec4 o;
uniform sampler2D uA,uB;uniform vec4 uRa,uRb;uniform vec2 uBox;uniform vec3 uSun;uniform float uTime,uFlip,uIn,uWide,uKind;
float rise(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float h2(vec2 p){p=fract(p*vec2(.1031,.1030)+.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*31.7);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float cloud(vec2 p){return soft(p)*.54+soft(p*2.07+7.3)*.29+soft(p*4.21+1.7)*.17;}
vec3 dust(vec3 c,vec2 p,float light){ // Motes that catch the light.
  for(int i=0;i<2;i++){float z=float(i),k=mix(84.,150.,z);vec2 b=p/k+vec2(sin(uTime*.19+z*3.)*.5+uTime*.03,uTime*(.10+.07*z)),n=floor(b),f=fract(b)-.5;float h=h2(n+z*71.);vec2 of=(vec2(h,fract(h*57.))-.5)*.62;
    float r=mix(1.3,2.3,fract(h*13.)),a=step(.52,fract(h*7.7))*rise(r,0.,length(f-of)*k)*(.35+.65*sin(uTime*(.7+h)+h*40.));c+=vec3(1.,.97,.86)*max(0.,a)*light*.55;}
  return c;
}
void end(vec3 c,vec2 p){c=mix(c,vec3(.9529,.9294,.8902),rise(uBox.y-84.,uBox.y-6.,p.y));o=vec4(c+(h2(gl_FragCoord.xy)-.5)/255.,1.);}
`;
  const HEAVEN = HEAD + `
vec3 pic(sampler2D t,vec2 u){return texture(t,u).rgb;}
void main(){
  vec2 p=vec2(mix(s.x,1.-s.x,uFlip),1.-s.y)*uBox;float T=uTime;vec3 c=mix(vec3(.996,.961,.906),vec3(.996,.945,.858),p.y/uBox.y);
  // The towers: they boil slowly and lean with the wind.
  vec2 u=(p-uRa.xy)/uRa.zw;float in_=rise(0.,.05,u.y)*mix(rise(1.,.84,u.y),1.,uWide),body=rise(.955,.80,textureLod(uA,clamp(u,.0,1.),4.5).g);
  vec2 b=vec2(cloud(u*vec2(8.,5.)+vec2(T*.085,-T*.06)),cloud(u*vec2(7.,6.)+vec2(4.-T*.07,T*.09)))-.5,v=vec2(-.034,-.016)*(.4+body);u+=b*.034*body;
  float f=fract(T*.075),g=fract(T*.075+.5);vec3 k=mix(pic(uA,u+v*(f-.5)),pic(uA,u+v*(g-.5)),abs(1.-2.*f));float far=dot(k,vec3(.3,.5,.2));
  k*=1.+.20*(cloud(p/uBox.x*3.+vec2(T*.13,T*.03))-.5)*body;c=mix(c,k,in_);
  // Two decks of the sea of cloud, the near one faster.
  for(int i=0;i<2;i++){float z=float(i),w=uRb.z*(1.15+.55*z),h=uRb.w*(1.05+.30*z);vec2 q=vec2((p.x+T*(14.+15.*z)+z*317.)/w,(p.y-uBox.y+h*(.93-.16*z))/h);q+=(vec2(cloud(q*vec2(5.,4.)+T*.04),cloud(q*vec2(6.,5.)-T*.035))-.5)*.05;
    vec3 m=pic(uB,q);m=clamp((m-vec3(.985,.93,.83))*1.75+vec3(.985,.93,.83),0.,1.);c=mix(c,m,rise(.02,.42,q.y)*mix(.72,.86,z)*step(q.y,1.));}
  // The sun and its beams. Where no light falls the air is golden, so that the light can be seen.
  vec2 d=p-uSun.xy;float L=length(d),R=min(uBox.x,900.);vec2 way=d/max(L,1.);float ray=soft(way*7.+vec2(T*.115,T*.10))*.5+soft(way*17.+vec2(-T*.17,T*.13+3.))*.3+soft(way*37.+vec2(T*.24,9.))*.2; // Round the sun without a seam.
  ray=rise(.36,.72,ray)*exp(-L/(R*.95));bool ice=uKind>.5&&uKind<1.5;float glow=exp(-L*L/(R*R*(ice?.010:.055))),low=rise(1.,.50,p.y/uBox.y),light=clamp(glow*1.15+ray*(ice?.62:1.25),0.,1.)*uIn;
  if(uKind>1.5&&uKind<2.5)low=rise(-.25,.55,p.y/uBox.y);
  c*=mix(vec3(1.),mix(vec3(.952,.868,.702),vec3(1.035,1.028,1.012),light),low);c+=vec3(1.,.95,.80)*glow*.16*uIn;
  if(ice){ // A halo round the sun, as ice in high cloud makes it, with its two mock suns.
    float r=uSun.z,x=(L-r)/r;float ring=exp(-pow(max(0.,x)*8.5,1.25))*rise(-.045,.012,x),glint=.72+.28*soft(way*4.+vec2(T*.12,T*.25));vec3 hue=mix(vec3(1.,.93,.80),vec3(1.,.995,.965),rise(-.02,.03,x));
    float inside=rise(.0,-.05,x);c*=1.-.045*inside*(1.-glow)*uIn;c=mix(c,hue,min(1.,ring*.92*glint)*uIn);
    for(int i=0;i<2;i++){vec2 e=(d-vec2(i==0?-r*1.03:r*1.03,0.))/vec2(26.,15.);c=mix(c,vec3(1.,.985,.93),exp(-dot(e,e))*.9*uIn);}}
  c*=1.+.15*(cloud(p/210.+vec2(T*.20,T*.06))-.5); // A breath of light over the whole sky, also high above the clouds of a long opening.
  c=dust(c,p,.25+.75*light);end(min(c,1.),p);
}`;
  const CHAPEL = HEAD + `
float leaves(vec2 q){return texture(uB,q).r;}
void main(){
  vec2 p=vec2(mix(s.x,1.-s.x,uFlip),1.-s.y)*uBox;float T=uTime;vec2 u=(p-uRa.xy)/uRa.zw;
  vec4 W=uWide>.5?vec4(.698,.853,.225,.773):vec4(.730,.887,.110,.270);vec2 mid=vec2(W.x+W.y,W.z+W.w)*.5; // The opening in the picture.
  // The bough outside and the olive twigs move a little in the air.
  float out_=rise(W.x-.004,W.x+.03,u.x)*rise(W.y+.004,W.y-.02,u.x)*rise(W.z-.02,W.z+.04,u.y),high=rise(W.w-(W.w-W.z)*.52,W.z,u.y),sway=sin(T*.9)*.6+sin(T*1.73+1.)*.4;
  vec2 uv=u;uv+=out_*high*vec2(.0042*sway,.0030*sin(T*1.21+u.x*30.));uv.x+=out_*(1.-high)*rise(W.w-(W.w-W.z)*.22,W.w-(W.w-W.z)*.60,u.y)*.0022*sin(T*1.4+u.y*20.);
  vec3 c=mix(texture(uA,clamp(uv,0.,1.)).rgb,vec3(.965,.922,.868),rise(.90,1.,u.y));
  // Sunlight on the wall from a window behind us, broken by an olive tree that moves in the wind.
  vec2 w=vec2(p.x+p.y*.30,p.y-p.x*.10)/min(uBox.x,1100.),q=w*2.05+vec2(.014*sin(T*.55)+.009*sin(T*1.31),.010*sin(T*.73+1.));
  float a=leaves(q*.92+vec2(.11,.05)),b=leaves(q*.63*mat2(.8,.6,-.6,.8)+vec2(.37+.012*sin(T*.9),.21)),shade=(1.-.74*rise(.12,.75,a))*(1.-.60*rise(.10,.8,b));
  float panes=0.;for(int i=0;i<2;i++){vec2 e=w-vec2(uWide>.5?.05+.33*float(i):.02+.52*float(i),uWide>.5?.09:.16);float half_=uWide>.5?.115:.19,tall=uWide>.5?.46:.80,x=abs(e.x-half_)-half_,top=e.y-half_*.9;float d=top<0.?length(vec2(e.x-half_,top))-half_:max(x,e.y-tall);panes=max(panes,rise(.020,-.020,d));}
  float sun=panes*shade*uIn*rise(uBox.y,uBox.y*.62,p.y);
  c*=mix(vec3(.925,.880,.815),vec3(1.055,1.030,.985),sun);
  // The light that comes in through the window: one shaft with dust in it.
  vec2 o0=uRa.xy+mid*uRa.zw,dir=normalize(vec2(-.80,.60)),e=p-o0;float along=dot(e,dir),hw=uRa.z*(W.y-W.x)*.74,across=dot(e,vec2(-dir.y,dir.x))/hw,wide=1.+max(0.,along)/uBox.x*.35;
  float shaft=rise(1.06*wide,.62*wide,abs(across))*rise(-hw*.7,hw*1.3,along)*exp(-max(0.,along)/(uBox.x*.52)),streak=.45+.75*soft(vec2(across*5.+T*.10,along*.0012-T*.03))*soft(vec2(across*11.-T*.16,2.));
  float beam=shaft*streak*(.75+.5*cloud(p/210.+vec2(T*.05,-T*.03)))*uIn;c+=vec3(1.,.93,.76)*beam*.42*(1.-c*.55);
  c+=vec3(1.,.95,.82)*exp(-dot(e/(hw*1.5),e/(hw*1.5)))*.10*uIn*(.9+.1*sin(T*.5));
  c=dust(c,p,.10+1.5*beam+.35*sun);end(min(c,1.),p);
}`;

  const end = new AbortController(), on = (el, type, then) => el.addEventListener(type, then, { passive: true, signal: end.signal }), over = () => end.signal.aborted || gl.isContextLost();
  let raf = 0, last = 0, seen = false, ready = false, time = 0, begun = 0, sun = [], fine = 1, sum = 0, n = 0, rest = 0, W = 0, H = 0, shape = '', asked = '', turn = 0, tex = {}, prog = null, scroll = 0, lean = 0;
  function stop() { // Back to the still picture, whatever ended it. Once.
    if (end.signal.aborted) return;
    end.abort(); cancelAnimationFrame(raf); [eyes, size, menu].forEach(w => w.disconnect()); still(); box.remove(); delete window.scLivingSky;
    gl.deleteTexture(tex.a ?? null); gl.deleteTexture(tex.b ?? null); gl.deleteProgram(prog); tex = {}; prog = null; gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  const load = async name => { const i = new Image(); i.src = `/media/sky/${name}.webp`; await i.decode(); return i; };
  function put(slot, img, wrap) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [['WRAP_S', wrap], ['WRAP_T', chapel && slot ? wrap : gl.CLAMP_TO_EDGE], ['MAG_FILTER', gl.LINEAR], ['MIN_FILTER', gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v); return t;
  }
  const form = () => getComputedStyle(hero).getPropertyValue('--sky-shape').trim();
  async function dress() { // The stylesheet decides which picture fits. What is asked for may change while it is on its way.
    if (over() || !box.clientWidth || !box.clientHeight) return;
    const want = form(); if (want === asked) return;
    asked = want; const mine = ++turn; if (want === shape) return;
    let all; try { all = await Promise.all([load(chapel ? `chapel-${want}` : want === 'wide' ? 'heaven-wide' : 'heaven-top'), ...(tex.b ? [] : [load(chapel ? 'leaves' : 'heaven-sea')])]); }
    catch { if (mine !== turn || over()) return; if (form() !== want) { asked = shape; return dress(); } throw Error('picture'); } // The picture that fits now does not come: the still one of the stylesheet fits.
    if (over() || mine !== turn) return;
    if (tex.a) gl.deleteTexture(tex.a); tex.a = put(0, all[0], gl.CLAMP_TO_EDGE); tex.ratio = all[0].width / all[0].height; if (all[1]) { tex.b = put(1, all[1], gl.MIRRORED_REPEAT); tex.low = all[1].width / all[1].height; } shape = want;
  }
  function draw() {
    const bw = box.clientWidth, bh = box.clientHeight, px = min(clamp(devicePixelRatio || 1, 1, 1.5), sqrt(2.2e6 / max(1, bw * bh))) * fine, w = max(2, round(bw * px)), h = max(2, round(bh * px)); if (w !== W || h !== H) { canvas.width = W = w; canvas.height = H = h; } gl.viewport(0, 0, W, H);
    const wide = shape === 'wide', u = (k, ...v) => { const l = prog.at[k] ??= gl.getUniformLocation(prog, k); if (l) gl[`uniform${v.length}f`](l, ...v); }, bar = max(0, parseFloat(getComputedStyle(hero).paddingTop) - (wide ? 57 : 17)); // As high as the line of the menu.
    const aw = wide ? max(bw, 1240) : bw, ah = aw / tex.ratio, drift = scroll * .10;
    gl.useProgram(prog); gl.uniform1i(prog.at.uA ??= gl.getUniformLocation(prog, 'uA'), 0); gl.uniform1i(prog.at.uB ??= gl.getUniformLocation(prog, 'uB'), 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.b);
    u('uRa', bw - aw + lean * 6, chapel ? (wide ? bar * .3 : bar - 16) + drift : wide ? bh - ah + drift : drift, aw, ah); u('uRb', 0, 0, max(bw, 720), max(bw, 720) / (tex.low || 2)); u('uBox', bw, bh); u('uTime', time); u('uFlip', rtl ? 1 : 0); u('uWide', wide ? 1 : 0);
    u('uKind', { halo: 1, sunrise: 2 }[kind] || 0); u('uIn', clamp(begun / 1.6, 0, 1));
    const top = min(bh, 900), ring = clamp(bw * (wide ? .20 : .27), 78, 250), side = ring * 1.03 + 34; // Both mock suns stay in the picture, and the ring below the menu.
    u('uSun', ...sun = [...(kind === 'sunrise' ? [bw * .80, bh * .80] : kind === 'halo' ? [min(bw * .80, bw - side), max(bar + ring + 8, wide ? top * .30 : 0)] : [bw * (wide ? .86 : .88), wide ? top * .02 : 24]), ring]); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const looked = () => seen && !document.hidden && !root.classList.contains('sc-menu-open');
  function frame(t) {
    raf = 0; if (over() || !looked() || !shape) { last = sum = n = 0; return; }
    if (calm.matches) { last = 0; begun = 9; time ||= 7; draw(); box.classList.add('is-lit'); return; } // Less motion: one finished picture.
    const gap = last ? (t - last) / 1000 : 1 / 60; last = t;
    sum += min(gap, .2); if (++n === 45 || sum > 1.6) { const a = sum / n; if (rest) rest--; else if (a > 1 / 42 && fine > .5) { fine *= .84; rest = 2; } n = sum = 0; } // Fewer points when it is slow. The slowest frames count too.
    const dt = min(gap, .05); time += dt; begun += dt; draw(); box.classList.add('is-lit'); raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && ready && !over() && looked() && shape) raf = requestAnimationFrame(frame); };
  const eyes = new IntersectionObserver(l => { seen = l.at(-1).isIntersecting; wake(); }), size = new ResizeObserver(() => dress().then(wake, stop)), menu = new MutationObserver(wake);
  const plain = matchMedia('(forced-colors:active)'), line = navigator.connection; on(plain, 'change', () => { if (plain.matches) stop(); }); if (line?.addEventListener) on(line, 'change', () => { if (line.saveData) stop(); });
  on(canvas, 'webglcontextlost', stop); on(document, 'visibilitychange', wake); on(calm, 'change', wake); on(window, 'scroll', () => { scroll = clamp(scrollY, 0, 900); }); on(window, 'pointermove', e => { if (e.pointerType === 'mouse' && !calm.matches) lean = e.clientX / innerWidth - .5; });
  const ext = gl.getExtension('KHR_parallel_shader_compile'); // Before the first program: only then does the card compile beside the page.
  {
    prog = gl.createProgram(); prog.at = {};
    for (const [type, text] of [[gl.VERTEX_SHADER, '#version 300 es\nout vec2 s;void main(){s=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(s*2.-1.,0,1);}'], [gl.FRAGMENT_SHADER, chapel ? CHAPEL : HEAVEN]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(prog, s); }
    gl.linkProgram(prog);
  }
  hero.append(box); window.scLivingSky = { get state() { return { kind, shape, fine, time, sun }; } };
  menu.observe(root, { attributes: true, attributeFilter: ['class'] }); size.observe(box); eyes.observe(box); // The first look at the size fetches the pictures.
  const fence = ext ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), done = () => ext ? gl.getProgramParameter(prog, ext.COMPLETION_STATUS_KHR) : gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED; gl.flush(); // Firefox cannot say when it has compiled: there a fence stands behind it, and it is asked a little later. Nobody waits.
  (async () => {
    const pause = ms => new Promise(go => setTimeout(go, ms)); if (!ext) await pause(120); for (let i = 0; i < 600 && !over() && !done(); i++) await pause(16);
    if (over()) return;
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog) + (gl.getAttachedShaders(prog) ?? []).map(s => gl.getShaderInfoLog(s)).join(''));
    ready = true; wake();
  })().catch(e => { if (!end.signal.aborted) console.warn('living-sky', e.message); stop(); });
})();
