/* Prayer rooms. CSS chooses the still. See vigil-visual-revamp.md, Part 6. */
(() => {
  const hero = document.querySelector('main > .hero'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  if (!hero || !getComputedStyle(hero).getPropertyValue('--room') || navigator.connection?.saveData || matchMedia('(forced-colors:active)').matches) return;
  // Monk: knees and height. Candles: foot and height, back to front on either side of the lamp. Plants: anchor, height, kind (1 ivy, 2 thyme, negative mirrors).
  const ROOMS = {
    wide: { wick: [.6295, .806], monk: [.496, .954, .548], candles: [[.690, .858, .017], [.605, .860, .018], [.620, .864, .019], [.713, .868, .021], [.612, .870, .023], [.697, .872, .027], [.722, .874, .033], [.675, .876, .035], [.705, .879, .048]], green: [[.858, .150, .30, 1], [.985, -.02, .56, -1], [.950, 1.02, .235, 2]] },
    tall: { wick: [.5635, .8235], monk: [.285, .886, .31], candles: [[.532, .845, .012], [.547, .847, .013], [.514, .849, .015], [.665, .851, .016], [.690, .852, .017], [.632, .853, .020], [.649, .854, .022], [.583, .855, .023], [.678, .857, .030]], green: [[.862, .462, .150, 1], [.965, .395, .215, -1], [.900, 1.0, .118, 2]] }
  };
  const box = document.createElement('div'), plate = document.createElement('i'), canvas = document.createElement('canvas');
  box.className = 'prayer-room'; box.setAttribute('aria-hidden', 'true'); box.setAttribute('data-sc-vigil', ''); box.append(plate, canvas);
  const { min, max, round, sin, exp, sqrt } = Math, clamp = (v, a, b) => max(a, min(b, v)), ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  let gl;
  try {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, failIfMajorPerformanceCaveat: true, powerPreference: 'low-power' });
    const d = gl.getExtension('WEBGL_debug_renderer_info');
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) return;
  } catch { return; }
  const hour = new Date().getHours(), sky = hour < 5 || hour > 20 ? [.30, .42, .66] : hour < 9 ? [.86, .62, .42] : hour < 17 ? [.66, .64, .58] : [.84, .50, .32];
  const day = +(/novena-day-(\d)/.exec(location.pathname)?.[1] || 0), flip = document.documentElement.dir === 'rtl';

  const FRAG = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
in vec2 s;out vec4 o;
uniform sampler2D uPlate,uDeep,uMonk,uGreen;uniform vec4 uPlant[3];uniform vec4 uFit,uMonkAt,uWick;uniform vec4 uFire[10];uniform vec3 uEye;uniform vec2 uSize;uniform vec3 uSky;uniform float uTime,uLit,uAsp,uDawn,uWide,uFlip;
float rise(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float h2(vec2 p){p=fract(p*vec2(.1031,.1030)+.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*31.7);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float cloud(vec2 p){return soft(p)*.55+soft(p*2.1+7.3)*.29+soft(p*4.3+1.7)*.16;}
float D(vec2 p){return textureLod(uDeep,p,0.).r;}
float foot(vec2 v){return exp(-dot(v,v));}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 place(vec2 p,float d){return vec3((p.x-.5)*uAsp,.5-p.y,(d-.5)*.62);}
// Ivy and thyme. r: from the hold, in heights of the picture. What is far from the hold moves most.
vec4 plant(vec2 r,vec4 g,float seed,float blur){
  float kind=abs(g.w),ivy=step(kind,1.5);vec2 q=vec2(r.x*sign(g.w)/(g.z*mix(1.48,.596,ivy))+.5,r.y/g.z+1.-ivy);float far=ivy>.5?q.y:1.-q.y;if(far<-.02||far>1.05||abs(q.x-.5)>.62)return vec4(0.);
  q.x+=far*far*(.050*sin(uTime*.62+seed)+.026*sin(uTime*1.17+seed*2.3))+far*(soft(q*6.+vec2(uTime*.55,seed))-.5)*.030;q.y+=far*(soft(q*7.+vec2(seed,uTime*.6))-.5)*.018;
  if(q.x<.0||q.x>1.||q.y<.0||q.y>1.)return vec4(0.);vec4 b=ivy>.5?vec4(.0085,.0117,.4233,.9766):vec4(.4489,.4922,.5341,.4961);
  return textureLod(uGreen,b.xy+q*b.zw,log2(max(1.,b.w*512.*uFit.w/(g.z*uSize.y)))+blur);
}
// A small flame: a teardrop that leans in the draught. q: 0 at the wick, 1 at the tip.
vec3 fire(vec2 q,float seed,float on){
  float y=q.y,lean=(soft(vec2(uTime*1.7+seed*9.,seed))-.5)*.5+(soft(vec2(uTime*5.3,seed*7.))-.5)*.16;q.x-=lean*y*y*.55;
  float tall=(.85+.14*sin(seed*5.)+.20*soft(vec2(uTime*(2.7+.6*sin(seed)),seed*3.)))*on,k=clamp(y/max(tall,.01),0.,1.),w=(.28+.04*sin(seed*4.))*pow(k+.02,.45)*pow(1.-k,.72);
  float body=rise(1.,.35,abs(q.x)/(w+.004))*step(0.,y)*step(k,.995),core=rise(.05,.30,k)*rise(1.,.45,k);
  return (mix(vec3(1.,.38,.07),vec3(1.,.86,.52),core)*body*1.5+vec3(.10,.20,.55)*body*rise(.16,.0,k)*.7)*on;
}
void main(){
  vec2 uv=uFit.xy+vec2(s.x,1.-s.y)*uFit.zw;float d=D(uv);vec2 p=uv+uEye.xy*(d-.42);d=D(p);p=uv+uEye.xy*(d-.42);p=(p-.5)*(1.-uEye.z*d)+.5;
  vec2 e=vec2(1./512.,0.);float dx=D(p+e.xy*1.4)-D(p-e.xy*1.4),dy=D(p+e.yx*1.4*uAsp)-D(p-e.yx*1.4*uAsp);d=D(p);
  vec3 t=texture(uPlate,p).rgb,a=lin(t),base=lin(textureLod(uPlate,p,5.5).rgb);vec2 g=vec2(1./1100.,0.);
  float lx=dot(texture(uPlate,p+g.xy).rgb-texture(uPlate,p-g.xy).rgb,vec3(.33)),ly=dot(texture(uPlate,p+g.yx*uAsp).rgb-texture(uPlate,p-g.yx*uAsp).rgb,vec3(.33));
  vec3 n=normalize(vec3(-dx*7.-lx*1.7,dy*7.*uAsp+ly*1.7,1.)),P=place(p,d);
  vec3 alb=a/(dot(base,vec3(.34,.5,.16))+.012)*.17;
  // The lamp, and with it the candles. Shadows are looked for on the way to the light.
  vec3 light=vec3(0.);float flick=.80+.27*soft(vec2(uTime*3.7,1.))+.11*soft(vec2(uTime*8.9,5.))-.08;
  float damp=rise(.46,.66,cloud(p*vec2(uAsp*5.,9.)))*rise(.82,.89,p.y),rough=mix(.66,.34,damp),air=0.;vec3 spec=vec3(0.),V=normalize(vec3((.5-p.x)*uAsp*.5,(p.y-.42)*.5,1.));
  vec3 F=place(uWick.xy-vec2(0.,uWick.w*.7),uWick.z)+vec3((soft(vec2(uTime*2.3,8.))-.5)*.012,(soft(vec2(uTime*2.9,3.))-.5)*.010,.075),L=F-P;float r2=dot(L,L),seen=1.;
  if(uLit>.01&&r2<1.6){vec2 way=(uWick.xy-p);float z0=P.z+.012,j=h2(gl_FragCoord.xy+fract(uTime)*17.);for(int i=0;i<12;i++){float k=(float(i)+j)/12.5;vec2 q=p+way*k;float zq=(D(q)-.5)*.62,ray=mix(z0,F.z,k);seen-=rise(.012,.05,zq-ray)*.17*(1.-k*.4);air+=rise(.055,.0,zq-F.z+.05);}seen=clamp(seen,.10,1.);air/=12.;}
  {vec3 l=normalize(L),h=normalize(l+V);vec3 nd=normalize(mix(n,vec3(n.x*.25,.96,.28),damp*.8));float a2=rough*rough;a2*=a2;float nh=max(0.,dot(nd,h)),q=nh*nh*(a2-1.)+1.;spec=vec3(1.,.62,.28)*uLit*flick*seen*(a2/(3.14159*q*q))*mix(.010,.034,damp)*(.2+1.2*dot(t,vec3(.33)))/(r2*1.3+.09);}
  light+=vec3(1.,.46,.125)*uLit*flick*(max(0.,dot(n,normalize(L)))*.88+.12)*seen*.14/(r2+.016);
  for(int i=0;i<10;i++){vec4 f=uFire[i];if(f.w<=0.)continue;vec3 K=place(f.xy-vec2(0.,f.z),uWick.z)+vec3(0.,0.,.07)-P;float q=dot(K,K);light+=vec3(1.,.48,.14)*f.w*(.8+.35*soft(vec2(uTime*4.7+float(i)*3.1,float(i))))*(max(0.,dot(n,normalize(K)))*.85+.15)*.009/(q+.010);}
  float shadow=0.;for(int i=0;i<2;i++){vec4 g=uPlant[i];vec2 q=(p-g.xy)*vec2(uAsp,1.),way=(p-uWick.xy)*vec2(uAsp,1.);shadow=max(shadow,plant(q-normalize(way)*(.019+.010*flick)-vec2(0.,.004),g,float(i)*2.7,1.4).a);}light*=1.-.80*shadow;
  vec3 dusk=a*(1.+.10*sin(uTime*.23))*mix(vec3(1.06),vec3(.34,.36,.45),uLit)*(1.-.35*shadow);
  // Dawn or evening from the opening on the far side.
  vec2 w=vec2(p.x*uAsp,p.y);float slant=(w.x*.62-w.y*.78+.10)*3.1,beam=exp(-slant*slant)*rise(1.25,.1,w.x)*(.55+.6*cloud(w*3.+vec2(uTime*.05,uTime*.03)));
  vec3 c=dusk*(1.-.25*damp)+alb*light*(1.-.35*damp)+min(spec,vec3(.55))+uSky*beam*uDawn*(.070+.17*dot(a,vec3(.33)))*(1.-.55*uLit);
  for(int i=0;i<2;i++){vec4 g=uPlant[i],k=plant((uv+uEye.xy*(.56-.42)-g.xy)*vec2(uAsp,1.),g,float(i)*2.7,.4);if(k.a>.003){vec3 q=lin(k.rgb/k.a);q=mix(vec3(dot(q,vec3(.34,.5,.16))),q,.56)*vec3(.92,.86,.70);vec2 way=(uv-uWick.xy)*vec2(uAsp,1.);q=q*vec3(.62,.72,.84)*(.18+.18*uDawn)+(q*vec3(1.,.66,.34)+vec3(.05,.035,.0)*k.a)*uLit*flick*.26/(dot(way,way)+.12);c=mix(c,q,k.a);}}
  // The hem rests on the stone. The low lamp throws his shadow across it to the left.
  vec2 m=(uv+uEye.xy*(.60-.42)-uMonkAt.xy)/uMonkAt.zw;
  float hem=rise(.76,.94,m.y)*textureLod(uMonk,m+vec2(.013,-.012),4.5).a;
  float shade=(1.-.93*hem)*(1.-.84*foot((m-vec2(.48,.966))*vec2(1.7,10.)))*(1.-.82*foot((m-vec2(-.13,1.02))*vec2(1.14,6.7)));
  c*=shade;
  m.x+=(1.-m.y)*.0060*sin(uTime*.7)+rise(.45,.05,m.y)*.0045*sin(uTime*.7-.7);m.y+=(1.-m.y)*(.0085*sin(uTime*1.25)+.0030*sin(uTime*.61));
  float wool=0.;vec2 mx=dFdx(m),my=dFdy(m);
  if(m.x>.004&&m.x<.996&&m.y>.004&&m.y<.996){
    vec4 k=textureGrad(uMonk,m,mx,my);wool=rise(.02,.98,k.a);
    float y=dot(lin(k.rgb/max(k.a,.003)),vec3(.34,.5,.16));
    vec3 q=vec3(.39,.32,.26)+vec3(.96,.52,.23)*uLit*flick*rise(.1,.98,m.x)*(.44+.66*rise(.1,.9,m.y));
    c=mix(c,q*y/(1.+3.*y),wool);}
  vec2 stone=vec2(uAsp,1.);
  c*=1.-.76*foot(((p-uWick.xy)*stone-(uWide>.5?vec2(.044,.062):vec2(.009,.032)))/vec2(.065,.013));
  c*=1.-.75*foot((p-uPlant[2].xy)*stone/uPlant[2].z*vec2(1.4,5.));
  // Flames, their wax and their air.
  // Move the little flames together at the measured depth of the shelf beneath them.
  float px=uSize.y,shelf=mix(.30,.43,uWide);vec2 anchor=uv+uEye.xy*(shelf-.42);anchor=(anchor-.5)*(1.-uEye.z*shelf)+.5;
  vec2 q=(anchor-uWick.xy)*stone/uWick.w;c+=fire(vec2(q.x,-q.y),1.,uLit)*1.25;
  float near=length(q+vec2(0.,.5));c+=vec3(1.,.50,.17)*uLit*flick*(1.-wool)*shade*(.068/(near*near*.22+1.)+(.008+.060*air*air)/(near*near*.010+1.)*(.75+.5*cloud(uv*vec2(uAsp,1.)*3.+vec2(uTime*.03,-uTime*.05))));
  // Lay all the shadows on the stone before painting the wax.
  for(int i=0;i<9;i++){vec4 f=uFire[i];if(f.z<=0.)break;
    c*=1.-.84*foot(((anchor-f.xy)*stone+vec2(.06*sign(uWick.x-f.x)*uWick.w,0.))*vec2(3.2,13.)/uWick.w);}
  for(int i=0;i<9;i++){vec4 f=uFire[i];if(f.z<=0.)break;vec2 r=(anchor-f.xy)*stone;if(abs(r.x)>uWick.w*2.||abs(r.y)>uWick.w*3.)continue;
    float ww=(.09*uWick.w+.046*f.z)*(1.+.09*sin(float(i)*2.4)),side=sign(uWick.x-f.x);
    float k=clamp(-r.y/f.z,0.,1.),id=float(i)+2.;r.x+=sin(id*4.1)*k*ww*.32;
    float dx=r.x/ww-.62*sin(id*7.),run=.63+.2*sin(id);
    float drip=rise(.22,.09,abs(dx))*rise(run-.04,run+.06,k)+foot(vec2(dx*6.,(k-run)*20.));
    float w0=ww*(1.+.14*(1.-k)+.10*(soft(vec2(k*6.+id*5.,sign(r.x)))-.5)),x=r.x/w0,arc=sqrt(max(0.,1.-x*x))*ww*.34,e=1.08*uFit.w/px;
    float body=rise(w0+e,w0-e,abs(r.x))*rise(arc+e,arc-e,r.y+(.35-t.r)*ww*.28)*rise(-f.z-arc-e,-f.z-arc+e,r.y),pool=rise(e,-e,length(vec2(r.x,(r.y+f.z)*2.94))-ww*.96),way=length((uWick.xy-f.xy)*vec2(uAsp,1.));
    vec3 wx=vec3(.87,.48,.16)*(.032+uLit*flick*(.30+.70*max(0.,.25+.75*side*x))*.040/(way*way+.03)+.12*f.w+.25*drip)*(.37+.63*sqrt(max(0.,1.-x*x)))+vec3(1.,.44,.12)*f.w*(.98*exp(-(1.-k)*f.z*78.)+.04)*(1.-.35*x*x);
    float wax=rise(2.,1.44,length(r*vec2(1.,3.7))/ww+(.38-t.r)*1.16+.29*sin(x*6.+id));
    c=mix(c,vec3(.40,.20,.07)*(.3+t.r)*(.22+uLit),wax*.86);
    wx*=1.+.11*(h2(gl_FragCoord.xy+id)-.5)+.20*(soft(vec2(x*3.+id,k*12.))-.5)+.45*drip;
    wx=mix(wx,vec3(1.,.66,.30)*(.10+.95*f.w)*(1.-.5*rise(.2,1.,length(vec2(r.x,(r.y+f.z)*2.94))/ww)),pool*.85);c=mix(c,wx*(.54+.46*k),body);c=mix(c,vec3(.008,.005,.003),.98*rise(e*.84,e*.10,abs(r.x))*rise(-f.z-uWick.w*.083,-f.z-uWick.w*.047,r.y)*rise(-f.z+e,-f.z-e,r.y));
    vec2 v=vec2(r.x,-r.y-f.z)/(uWick.w*(.41+.058*sin(id*2.1)));c+=fire(v-vec2(0.,.028),id,f.w);float nn=length(v-vec2(0.,.5));c+=vec3(1.,.52,.18)*f.w*.025*(1.-wool)*rise(4.,2.8,nn)/(nn*nn*.3+1.);}
  {vec4 g=uPlant[2],k=plant((uv+uEye.xy*(.95-.42)-g.xy)*vec2(uAsp,1.),g,5.1,1.6);if(k.a>.003){vec3 q=lin(k.rgb/k.a);q=q*vec3(.55,.66,.80)*(.10+.10*uDawn)+q*vec3(1.,.62,.30)*uLit*flick*.12*(1.6-k.a);c=mix(c,q,k.a);}}
  // Dust that rises through the light.
  for(int i=0;i<2;i++){float z=float(i),k=z>.5?46.:27.;vec2 b=vec2(uv.x*uAsp,uv.y)*k+vec2(sin(uTime*.21+z*3.)*.7,uTime*(.34+.2*z)),c0=floor(b),f=fract(b)-.5;float h=h2(c0+z*91.);vec2 of=(vec2(h,fract(h*57.))-.5)*.6;float a0=step(.86,h)*rise(.09,.0,length(f-of))*(.5+.5*sin(uTime*(1.+h*2.)+h*40.));
    c+=vec3(1.,.66,.34)*a0*rise(.14,.38,uv.y)*(uLit*.042/(r2*3.+.10)+uDawn*beam*.30)*(1.-wool)*shade;}
  c*=1.-.30*rise(.45,1.15,length((s-vec2(.56,.42))*vec2(1.1,1.)));
  c*=mix(1.,uWide>.5?rise(-.35,.62,uFlip>.5?1.-s.x:s.x):rise(1.35,.55,s.y),.72)*mix(.50,1.,rise(1.,uWide>.5?.84:.90,s.y));
  if(uFit.y<0.)c=mix(vec3(.005,.003,.002),c,rise(0.,.18,uv.y));
  c=mix(c,vec3(.0026,.0014,.0008),max(rise(.95,1.,uv.y),rise(.16,0.,uv.x)));
  c=c/(1.+c*.32);o=vec4(pow(max(c,0.),vec3(1./2.2))+(h2(gl_FragCoord.xy)-.5)/255.,1.);
}`;

  const root = document.documentElement, end = new AbortController(), on = (el, type, then) => el.addEventListener(type, then, { passive: true, signal: end.signal }), over = () => end.signal.aborted || gl.isContextLost();
  let raf = 0, last = 0, seen = false, ready = false, lit = 0, time = 0, begun = 0, kind = '', asked = '', turn = 0, at, tex = {}, prog = null, fine = 1, lv = 0, old = 0, cap = 1 / 42, good = 0, nap = 7, sum = 0, n = 0, rest = 0, W = 0, H = 0, eye = [0, 0], aim = [0, 0], sizes = {};
  function stop() {
    if (end.signal.aborted) return;
    end.abort(); cancelAnimationFrame(raf); [eyes, shape, menu].forEach(w => w.disconnect()); box.remove(); delete window.scPrayerRoom; Object.values(tex).forEach(t => gl.deleteTexture(t)); gl.deleteProgram(prog); tex = {}; gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  const load = src => new Promise((yes, no) => { const i = new Image(); i.onload = () => i.decode().then(() => yes(i), () => yes(i)); i.onerror = no; i.src = src; });
  function put(slot, img, mips) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, slot > 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    const set = (k, v) => gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v); set('WRAP_S', gl.CLAMP_TO_EDGE); set('WRAP_T', gl.CLAMP_TO_EDGE); set('MAG_FILTER', gl.LINEAR); set('MIN_FILTER', mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mips) gl.generateMipmap(gl.TEXTURE_2D); return t;
  }
  function build() {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, '#version 300 es\nout vec2 s;void main(){s=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(s*2.-1.,0,1);}'], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); return p;
  }
  const form = () => getComputedStyle(hero).getPropertyValue('--room-shape').trim();
  const plateFor = shape => load(`/media/prayer/cave-${shape}.avif`).catch(() => load(`/media/prayer/cave-${shape}.webp`));
  async function dress() {
    if (over() || !box.clientWidth || !box.clientHeight) return;
    const want = form(); if (want === asked) return;
    asked = want; const mine = ++turn; canvas.style.opacity = +(want === kind); if (want === kind) return;
    let all;
    try { all = await Promise.all([plateFor(want), load(`/media/prayer/cave-${want}-depth.webp`), ...(tex.monk ? [] : ['monk', 'green'].map(n => load(`/media/prayer/${n}.webp`)))]); }
    catch { if (mine !== turn || over()) return; if (form() !== want) { asked = kind; return dress(); } throw Error('picture'); }
    if (over() || mine !== turn) return;
    const [plate, deep, monk, green] = all; for (const k of ['plate', 'deep']) if (tex[k]) gl.deleteTexture(tex[k]);
    tex.plate = put(0, plate, true); tex.deep = put(1, deep); if (monk) { tex.monk = put(2, monk, true); tex.green = put(3, green, true); sizes.monk = monk.width / monk.height; } sizes.plate = plate.width / plate.height; at = ROOMS[want]; kind = want; canvas.style.opacity = 1;
  }
  function draw() {
    const px = min(clamp(devicePixelRatio || 1, 1, innerWidth < 700 ? 1.4 : 1.6), sqrt(2.6e6 / max(1, box.clientWidth * box.clientHeight))) * fine, w = max(2, round(box.clientWidth * px)), h = max(2, round(box.clientHeight * px)); if (w !== W || h !== H) { canvas.width = W = w; canvas.height = H = h; } gl.viewport(0, 0, W, H);
    const A = sizes.plate, width = plate.offsetWidth, height = plate.offsetHeight;
    const cw = box.clientWidth / width, ch = box.clientHeight / height, x0 = -plate.offsetLeft / width, y0 = -plate.offsetTop / height, fires = new Float32Array(40);
    for (let i = 0; i < day; i++) { const [x, y, high] = at.candles[i]; fires.set([x, y, high, i < day - 1 ? ease(0, .9, begun) : ease(2, 2.9, begun)], i * 4); } // The days before burn already. Today's candle catches now.
    const m = at.monk, mh = m[2], mw = mh * sizes.monk / A, u = (k, ...v) => { const l = prog.at[k] ??= gl.getUniformLocation(prog, k); if (l) gl[`uniform${v.length}f`](l, ...v); };
    gl.useProgram(prog); for (const [k, i] of [['uPlate', 0], ['uDeep', 1], ['uMonk', 2], ['uGreen', 3]]) gl.uniform1i(prog.at[k] ??= gl.getUniformLocation(prog, k), i);
    for (const [i, k] of [[0, 'plate'], [1, 'deep'], [2, 'monk'], [3, 'green']]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[k]); }
    u('uFit', flip ? x0 + cw : x0, y0, flip ? -cw : cw, ch); u('uMonkAt', m[0] - mw * .46, m[1] - mh, mw, mh); u('uWick', at.wick[0], at.wick[1], .47, kind === 'wide' ? .046 : .030); gl.uniform4fv(prog.at.uFire ??= gl.getUniformLocation(prog, 'uFire'), fires); gl.uniform4fv(prog.at.uPlant ??= gl.getUniformLocation(prog, 'uPlant'), at.green.flat());
    u('uEye', eye[0] * (flip ? -1 : 1), eye[1], .018 * sin(time * .13)); u('uSize', W, H); u('uSky', ...sky); u('uTime', time); u('uLit', lit); u('uAsp', A); u('uDawn', .55 + .25 * sin(time * .11)); u('uWide', kind === 'wide' ? 1 : 0); u('uFlip', flip ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const looked = () => seen && !document.hidden && !root.classList.contains('sc-menu-open');
  // Fewer points win no time: the phone saves its battery. The fine picture returns.
  const points = (l, a) => { fine = [1, .71, .5][lv = l]; old = a; good = 0; rest = 1; };
  function judge(a) {
    if (rest) rest--;
    else if (old && a > old * .88 && a < .045) { cap = .045; points(lv - 1, 0); }
    else if (a > cap && lv < 2) points(lv + 1, a);
    else if (old = 0, a > .036 || !lv) good = 0;
    else if (++good > nap) { nap *= 4; points(lv - 1, 0); }
  }
  function frame(t) {
    raf = 0; if (over() || !looked() || !kind) { last = sum = n = 0; return; }
    if (calm.matches) { last = 0; begun = 99; lit = 1; draw(); box.classList.add('is-lit'); return; }
    const gap = last ? (t - last) / 1000 : 1 / 60; last = t;
    sum += min(gap, .2); if (++n === 45 || sum > 1.6) { judge(sum / n); n = sum = 0; }
    const dt = min(gap, .05); time += dt; begun += dt; lit = ease(.55, 1.9, begun) * (1 + .5 * exp(-(((begun - 1.25) / .28) ** 2)));
    const slow = 1 - exp(-dt * 2.2); eye[0] += (.017 * sin(time * .21) + aim[0] * .016 - eye[0]) * slow; eye[1] += (.007 * sin(time * .27 + 1) + aim[1] * .012 - eye[1]) * slow; draw(); box.classList.add('is-lit'); raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && ready && !over() && looked() && kind) raf = requestAnimationFrame(frame); };
  const eyes = new IntersectionObserver(l => { seen = l.at(-1).isIntersecting; wake(); }), shape = new ResizeObserver(() => dress().then(wake, stop)), menu = new MutationObserver(wake);
  on(window, 'resize', () => requestAnimationFrame(wake)); on(canvas, 'webglcontextlost', stop); on(document, 'visibilitychange', wake); on(calm, 'change', wake);
  const plain = matchMedia('(forced-colors:active)'), line = navigator.connection; on(plain, 'change', () => { if (plain.matches) stop(); }); if (line?.addEventListener) on(line, 'change', () => { if (line.saveData) stop(); });
  on(window, 'pointermove', e => { if (e.pointerType === 'mouse' && !calm.matches) aim = [.5 - e.clientX / innerWidth, .5 - e.clientY / innerHeight]; }); on(window, 'scroll', () => { aim[1] = -clamp(scrollY / innerHeight, 0, 1) * 1.6; });
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  prog = build(); prog.at = {}; hero.append(box); window.scPrayerRoom = { get state() { return { lit, fine, kind, day, time, rooms: ROOMS }; } };
  menu.observe(root, { attributes: true, attributeFilter: ['class'] }); shape.observe(box); shape.observe(plate); eyes.observe(box);
  const fence = ext ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), done = () => ext ? gl.getProgramParameter(prog, ext.COMPLETION_STATUS_KHR) : gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED; gl.flush();
  (async () => {
    const pause = ms => new Promise(go => setTimeout(go, ms)); if (!ext) await pause(120); for (let i = 0; i < 600 && !over() && !done(); i++) await pause(16);
    if (over()) return;
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog) + (gl.getAttachedShaders(prog) ?? []).map(s => gl.getShaderInfoLog(s)).join(''));
    ready = true; wake();
  })().catch(e => { if (!end.signal.aborted) console.warn('prayer-room', e.message); stop(); });
})();
