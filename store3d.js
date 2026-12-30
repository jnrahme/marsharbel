/* The light of the store: scStore3D.can(), .vigil(hour), .rooms(canvas, { room, view }), .thing(canvas, { handle, size, room }).
   Both give ready() -> Promise (false: keep the still), light(0 morning .. 1 vigil, null as in the still), hour(h), pause, play, destroy, onLost.
   hour() first follows the clock, softly; another hour later is the switch. Rooms: pointer(x, y), scroll(p), glow(handle).
   Things: turn(yaw, tilt) in radians, zoom(.75..2.6), side('front' | 'back'), size('15 oz'). */
(() => {
  const { PI, sin, cos, exp, abs, min, max, round, hypot } = Math, IDLE = 45000, SOFT = /swiftshader|llvmpipe|softpipe|software|basic render/i;
  const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, near = (rate, dt) => 1 - exp(-rate * dt);
  const chance = n => { n = sin(n * 127.1) * 43758.5453; return (n - Math.floor(n)) * 2 - 1; }, noise = x => { const i = Math.floor(x); return mix(chance(i), chance(i + 1), ease(0, 1, x - i)); };
  const breath = () => new Promise(go => setTimeout(go));

  function context(canvas, options) {
    try {
      const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance', ...options }), d = gl.getExtension('WEBGL_debug_renderer_info');
      return SOFT.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) || gl.isContextLost() ? null : gl;
    } catch { return null; }
  }
  const release = canvas => canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  let able;
  function can() {
    if (navigator.connection?.saveData) return false;
    if (able === undefined) { const c = document.createElement('canvas'); able = !!context(c); if (able) release(c); }
    return able;
  }

  // Whatever is missing is null, never an error.
  const files = {};
  const file = (url, kind) => files[url] ||= fetch(url).then(r => r.ok ? r[kind]() : null).catch(() => null).then(x => { if (!x) delete files[url]; return x; });
  const picture = (url, alpha) => file(url, 'blob').then(b => b && createImageBitmap(b, { premultiplyAlpha: alpha ? 'premultiply' : 'none', colorSpaceConversion: 'none' }).catch(() => createImageBitmap(b))).catch(() => null);
  function pixels(img, w = img.width, h = img.height) {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    c.width = w; c.height = h; g.drawImage(img, 0, 0, w, h);
    return { w, h, d: g.getImageData(0, 0, w, h).data };
  }

  // ---- Size, frames and rest of a canvas
  const owners = new Map();
  function stage(canvas, api, draw, busy) {
    const s = { t: 0, live: 0, w: 2, h: 2, px: 1, bin: [], gl: null }, still = matchMedia('(prefers-reduced-motion:reduce)'), signs = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'scroll', 'touchmove'];
    let raf = 0, last = 0, seen = true, held = false, since = performance.now(), box = [canvas.clientWidth, canvas.clientHeight], n = 0, sum = 0, was = 0, fine = 1, good = 0;
    const awake = () => s.gl && !s.dead && !held && seen && !document.hidden;
    // Slow frames get fewer points, unless that does not help.
    function pace(gap) {
      if (gap > .25 || was < 0) return;
      sum += gap; if (++n < 45) return;
      const a = sum / n; n = sum = 0;
      if (a < 1 / 45) { was = 0; if (fine < 1 && ++good === 8) fine = 1; } else if (was && a > was * .88) { was = -1; fine = 1; } else if (fine > .6) { was = a; fine *= .8; }
    }
    s.paint = dt => {
      if (!s.gl || s.gl.isContextLost()) return;
      s.px = min(devicePixelRatio || 1, box[0] < 700 ? 2 : 1.5) * fine; s.w = max(2, round(box[0] * s.px)); s.h = max(2, round(box[1] * s.px));
      if (canvas.width !== s.w || canvas.height !== s.h) { canvas.width = s.w; canvas.height = s.h; }
      draw(dt);
    };
    function frame(now) {
      raf = 0; if (!awake()) { last = 0; return; }
      const gap = last ? (now - last) / 1000 : 1 / 60, dt = clamp(gap, .001, .05), rest = performance.now() - since > IDLE;
      if (last) pace(gap);
      s.real = min(gap, .5); // Lights and rests follow the clock, also where one picture takes half a second.
      last = now; s.t += dt; s.live = s.still ? 0 : clamp(s.live + (rest ? -.8 * s.real : .9 * dt), 0, 1); s.paint(dt); s.real = 0;
      if (busy() || (!s.still && (!rest || s.live))) raf = requestAnimationFrame(frame); else last = 0;
    }
    const hush = () => { cancelAnimationFrame(raf); raf = last = 0; }, wake = s.wake = () => { since = performance.now(); if (!raf && awake()) raf = requestAnimationFrame(frame); };
    const hidden = () => document.hidden ? hush() : wake(), calm = () => { s.still = still.matches; if (awake()) s.paint(0); wake(); };
    const lost = e => { e.preventDefault(); hush(); if (s.gl) s.gl.made = null; s.gl = null; canvas.style.visibility = 'hidden'; api.onLost?.(e); };
    const io = new IntersectionObserver(l => { seen = l.at(-1).isIntersecting; if (seen) wake(); else hush(); }), ro = new ResizeObserver(l => { const r = l.at(-1).contentRect; box = [r.width, r.height]; if (awake() && !raf) s.paint(0); });
    owners.get(canvas)?.destroy(); owners.forEach((a, c) => { if (!a && !c.isConnected) { owners.delete(c); release(c); } }); owners.set(canvas, api); // canvases that left the page
    canvas.style.visibility = ''; s.still = still.matches; io.observe(canvas); ro.observe(canvas); still.addEventListener('change', calm); document.addEventListener('visibilitychange', hidden); canvas.addEventListener('webglcontextlost', lost);
    signs.forEach(k => addEventListener(k, wake, { passive: true, capture: true }));
    api.pause = () => { held = true; hush(); };
    api.play = () => { held = false; wake(); };
    api.destroy = () => {
      if (s.dead) return;
      s.dead = true; hush(); io.disconnect(); ro.disconnect(); still.removeEventListener('change', calm); document.removeEventListener('visibilitychange', hidden); canvas.removeEventListener('webglcontextlost', lost);
      signs.forEach(k => removeEventListener(k, wake, { capture: true }));
      if (s.gl && !s.gl.isContextLost()) s.bin.forEach(f => f());
      s.gl = null; owners.set(canvas, null);
    };
    return s;
  }
  // First the clock, then the switch.
  function clock(gentle, firm) { let before; return h => { h = h === null || h === undefined ? null : ((+h % 24) + 24) % 24; if (h === before) return; const first = before === undefined; before = h; (first ? gentle : firm)(h); }; }

  // Built beside the page, kept for the next thing.
  async function programs(gl, list) {
    if (gl.made) return gl.made;
    const ext = gl.getExtension('KHR_parallel_shader_compile'), ps = list.map(src => {
      const p = gl.createProgram();
      src.forEach((x, i) => { const h = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(h, '#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n' + x); gl.compileShader(h); gl.attachShader(p, h); });
      gl.linkProgram(p); return p;
    });
    while (ext && ps.some(p => !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) && !gl.isContextLost()) await new Promise(go => setTimeout(go, 12));
    return ps.every(p => gl.getProgramParameter(p, gl.LINK_STATUS)) ? gl.made = ps : null;
  }
  // Uniforms by name; [0] takes an array of vec4.
  function put(gl, p, o) {
    const at = p.at ||= {};
    for (const k in o) {
      const v = o[k], l = k in at ? at[k] : at[k] = gl.getUniformLocation(p, k), n = v.length; if (!l) continue;
      if (!n) gl.uniform1f(l, v); else if (k.includes('[') || n === 4) gl.uniform4fv(l, v); else if (n < 9) gl[`uniform${n}fv`](l, v); else gl[`uniformMatrix${n > 9 ? 4 : 3}fv`](l, false, v);
    }
  }
  const units = (gl, p, names) => { gl.useProgram(p); names.forEach((n, i) => gl.uniform1i(gl.getUniformLocation(p, n), i)); };
  function texture(s, gl, unit, img, { round: turn, mips, rgb, mirror } = {}) {
    const T = gl.TEXTURE_2D, t = gl.createTexture(), set = (k, v) => gl.texParameteri(T, gl['TEXTURE_' + k], v);
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(T, t); s.bin.push(() => gl.deleteTexture(t));
    if (img) gl.texImage2D(T, 0, rgb ? gl.RGB8 : gl.RGBA8, rgb ? gl.RGB : gl.RGBA, gl.UNSIGNED_BYTE, img);
    const edge = mirror ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE; set('WRAP_S', turn ? gl.REPEAT : edge); set('WRAP_T', edge); set('MAG_FILTER', gl.LINEAR); set('MIN_FILTER', mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    return t;
  }

  const FULL = 'out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,1,1);}';
  // agx(): the grading of grade.py, minimal AgX after B. Wrensch; undo() finds the light behind a finished picture.
  const COMMON = `
const mat3 IN=mat3(.842479062,.0423282423,.0423756549,.0784336,.878468636,.0784336,.0792237451,.0791661275,.879142974),OUT=mat3(1.196879005,-.0528968518,-.0529716355,-.0980208811,1.15190313,-.0980434501,-.0990297441,-.0989611768,1.15107367);
vec3 bend(vec3 c){vec3 a=c*c,b=a*a;return 15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;}
vec3 agx(vec3 c){
  c=pow(max(bend(clamp((log2(max(IN*max(c,0.),1e-10))+12.47393)/16.5,0.,1.)),0.),vec3(1.12));
  return clamp(OUT*mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.06),0.,1.);
}
vec3 undo(vec3 d){
  vec3 c=inverse(OUT)*d,x;c=pow(max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,.9434),0.),vec3(.8929));x=.24+.5*c;
  for(int i=0;i<4;i++){vec3 a=x*x,b=a*a;x=clamp(x-(bend(x)-c)/max(93.*b*x-200.7*b+127.84*a*x-20.604*a+.8596*x+.1191,.1),0.,1.);}
  return inverse(IN)*exp2(x*16.5-12.47393);
}
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
vec4 shown(vec3 c){vec2 p=gl_FragCoord.xy;return vec4(agx(c)+(hash(p)-hash(p+71.7))/255.,1);}
`;

  // =====================================================================================
  // THE LIVING ROOM. Day and fire are added as light and graded; the eye moves a little inside the depth picture.
  // uView cover, eye | uT time, alive, aspect, still depth | uN flames, steams, beams, hearths | uP, uQ piece under the finger
  // uA flame: foot, height, depth | uB brightness, lean, stretch, time | uS steam | uW beams | uE hearths | uK sparks
  const ROOM = COMMON + `
in vec2 v;out vec4 o;
uniform sampler2D uDay,uFire,uDeep;uniform vec3 uD,uF,uH;uniform vec4 uView,uT,uN,uP,uQ,uA[12],uB[12],uS[2],uW[4],uE[2],uK[8];
float deep(vec2 p){return texture(uDeep,p).r;}
vec3 light(sampler2D s,vec2 p){return pow(texture(s,p).rgb,vec3(2.4))*4.;}
float before(float a,float b){return smoothstep(.07,.015,a-b);}
vec3 flame(vec2 q,vec4 b,float dof){
  float y=q.y/b.z,k=clamp(y,0.,1.),x=q.x-b.y*pow(k,1.7)-(.006+.03*abs(b.y))*k*sin(k*8.-b.w*8.);
  float w=.395*pow(k+.004,.50)*pow(1.-k,1.1)*(1.+.05*sin(b.w*2.3+k*5.)),e=.012+.03*dof;
  float r=abs(x)/(w+e),m=smoothstep(1.,.62-e*4.,r)*smoothstep(-.03,.05,y)*smoothstep(1.02,.86,y);if(m<=0.)return vec3(0);
  float up=smoothstep(.10,.46,y),L=pow(max(1.-r*r,0.),.8)*mix(1.,.5,smoothstep(.66,1.,y));
  vec3 c=mix(vec3(1.7,.42,.035),mix(vec3(3.2,.95,.07),vec3(13.,7.4,1.9),L),up);
  c*=1.-.86*smoothstep(1.,.2,length(vec2(x/.055,(y-.12)/.13)));
  c=mix(c,vec3(.10,.16,.55),smoothstep(.13,.0,y)*(.25+.7*r));
  return (c*m+vec3(6.,.9,.06)*smoothstep(.030,.008,length(vec2(x,(y-.165)*.8))))*b.x;
}
void main(){
  float alive=uT.y,t=uT.x,asp=uT.z;vec2 s=uView.zw,a=vec2(asp,1),b=(v*vec2(1,-1)+vec2(-.5,.5))*uView.xy;
  b=b*(1.-1.25*max(abs(s.x),abs(s.y)))+.5;vec2 p=b;
  for(int i=0;i<int(uN.w);i++){vec4 e=uE[i];vec2 d=(b-e.xy)*a/e.z;p.x+=(noise(vec2(b.x*70.,b.y*46.+t*1.9))-.5)*.0026*alive*exp(-d.x*d.x*3.)*smoothstep(.1,-.25,d.y)*smoothstep(-1.5,-.4,d.y);}
  if(dot(s,s)>1e-9){
    vec2 c=p;float h=1.,g=-1.;
    for(int i=0;i<10;i++){float n=h-.1,f=deep(c+s*(n-uT.w))-n;if(f>=0.){h=mix(h,n,g/(g-f));f=deep(c+s*(h-uT.w))-h;h+=f*.6;break;}h=n;g=f;}
    p=c+s*(h-uT.w);
  }
  float z=deep(p),w=1e-3,f=1e-3;vec3 day=light(uDay,p),fire=light(uFire,p),add=vec3(0);day=mix(day,dot(day,vec3(.2126,.7152,.0722))*uH,clamp(uD.g*.2-.2,0.,.65)); // a dark pass opened wide shows no stains of color
  
  // Morning light crosses the plaster before it reaches the table. Keep the shadow
  // in the room as the eye moves. A near object intercepts the same ray sooner.
  if(uQ.w>0.){
    float breeze=uQ.z,open=smoothstep(.2,3.7,t),sun=smoothstep(.08,.76,uD.g)*uQ.w;
    vec2 q=(p-vec2(asp>1.?.765:.65,asp>1.?.27:.36))*a;
    q+=vec2(.14,.07)*(z-.16)+vec2(.024*sin(t*.46)+breeze*.09,.017*sin(t*.71));
    vec2 ray=vec2(.87,-.493),r=vec2(dot(q,ray),dot(q,vec2(.493,.87)));
    float band=r.x+.55*(1.-open)-.042*sin(t*.38);
    float fall=exp(-band*band*17.),dust=exp(-band*band*54.);
    float pen=smoothstep(.08,.46,z),plaster=(1.-pen)*(1.-smoothstep(.46,.74,p.y));
    if(plaster>.0&&abs(r.x)<.43){
      float twig=r.x+.067*sin(7.*r.y+t*.32)+.28*r.y;
      float n=noise(vec2(twig*21.,r.y*34.)+vec2(.4*sin(.8*t+9.*r.y),.16*t));
      float shade=(1.-smoothstep(.01,.24,abs(twig)))*smoothstep(.25,.83,n);
      day*=1.-sun*plaster*shade*.32;
    }
    day*=1.+sun*(fall*.31-.070)*vec3(1.,.87,.61);
    add+=vec3(.041,.028,.009)*sun*(.25+.75*plaster)*dust;
  }
  for(int i=0;i<int(uN.x);i++){
    vec4 A=uA[i],B=uB[i];vec2 d=(p-A.xy)*a;float q=z-A.w,k=A.z/(dot(d,d)+q*q*.5+.006);w+=k;f+=k*B.x;
    d=(b+s*(A.w-uT.w)-A.xy)*a/A.z;d.y=-d.y;float open=before(z,A.w)*alive,r=length(d-vec2(B.y*.35,.45));
    add+=open*B.x*vec3(1.,.47,.13)*(.30/(1.+pow(r*2.1,3.2))+.040*exp(-r*.95));
    if(abs(d.x)<.6&&d.y>-.1&&d.y<1.5)add+=open*flame(d,B,abs(A.w-uT.w));
  }
  f=f/w-1.;fire*=uF*max(1.+f*vec3(1.,1.25,1.7),.2);
  for(int i=0;i<int(uN.w);i++){
    vec4 e=uE[i];float m=smoothstep(1.3,.2,length((p-e.xy)*a)/e.z);vec2 q=p*a/e.z;float n=noise(q*9.+vec2(t*.07,t*.13))+.5*noise(q*23.-vec2(t*.11,-t*.21))-.75;
    fire*=1.+alive*(m*n*1.1*smoothstep(.15,1.5,fire.r)+.055*sin(t*.9)+.035*sin(t*2.17+1.));
  }
  vec3 lin=day*uD+fire+add*sqrt(uF);
  for(int i=0;i<int(uN.z);i++){
    vec4 B=uW[i*2],C=uW[i*2+1];vec2 e=(B.zw-B.xy)*a,d=(b-B.xy)*a;float L=dot(e,e),k=dot(d,e)/L,x=d.x*e.y-d.y*e.x,r=abs(x)/sqrt(L)/(C.x*asp*.5);
    float m=smoothstep(1.,.35,r)*smoothstep(1.02,.80,k)*alive*(.72+.28*sin(r*9.*sign(x)+1.2));if(m<=0.)continue;
    lin+=uD*vec3(1.,.86,.62)*.016*m;
    for(int l=0;l<3;l++){float n=float(l),g=15.+n*12.;vec2 q=(b*a+s*(1.-n*.4)*a+vec2(.008*t*(1.+n*.4)+.006*sin(t*.21+n*2.),.004*t*(n-.7)+.005*sin(t*.33+n)))*g,I=floor(q);
      float h=hash(I+n*37.),j=hash(I+n*37.+9.7);if(h<.62)continue;
      vec2 c=.5+.32*vec2(sin(t*.31+h*40.),cos(t*.27+j*40.));float u=length(q-I-c)/(mix(.016,.050,j*j*j)*(1.+n*.35));
      lin+=uD*vec3(1.,.86,.62)*m*exp(-u*u)*(.04+.9*pow(.5+.5*sin(t*(.4+j*.9)+h*60.),6.))*mix(1.,.16,j*j);}
  }
  for(int i=0;i<int(uN.y);i++){
    vec4 S=uS[i];vec2 q=(b+s*(S.w-uT.w)-S.xy)*a/S.z;q.y=-q.y;if(abs(q.x)>.7||q.y<-.03||q.y>1.25)continue;
    float y=max(q.y,0.),W=.11+.17*y;q.x-=(.075*sin(t*.66-y*3.2)+.041*sin(t*.31+y*5.6)+uQ.z*.48*y)*y;
    vec2 u=vec2(q.x*4.2,y*1.9-t*.27);float n=noise(u*.8+7.);u+=(n-.5)*vec2(1.7,.8);u+=.30*vec2(sin(u.y*2.5+t*.31),cos(u.x*2.1-t*.23));
    float g=noise(u*1.35+vec2(0,-t*.10)),k=1.-abs(g*1.45+noise(u*vec2(3.1,1.4)+g*1.8)*.28-.82)*1.25,sheet=.55*pow(clamp(k,0.,1.),2.2)*(.2+n)+.62*smoothstep(.30,.95,g*.55+n*.60);
    float m=exp(-q.x*q.x/(W*W)*1.5)*smoothstep(-.02,.14,y)*smoothstep(1.15,.12,y)*before(z,S.w+.05)*alive;
    lin=mix(lin,lin*.62+uD*vec3(.82,.72,.60)*.70+uF*vec3(.085,.046,.018),min(sheet*m*.50,.7));
  }
  for(int i=0;i<4;i++){
    vec4 K=uK[i*2],H=uK[i*2+1];if(H.x<=0.)continue;vec2 e=(K.zw-K.xy)*a,d=(b+s*(H.z-uT.w)-K.xy)*a;float k=clamp(dot(d,e)/max(dot(e,e),1e-9),0.,1.),r=length(d-e*k)/H.y;
    lin+=before(z,H.z)*mix(vec3(7.,1.1,.08),vec3(30.,13.,3.),H.x)*H.x*(1.-.8*k)*(smoothstep(1.,.3,r)+.045/(1.+r*r*.35));
  }
  if(uQ.y>0.){vec2 d=abs(p-uP.xy)/uP.zw;lin*=1.+uQ.y*.55*smoothstep(1.12,.90,max(d.x,d.y))*smoothstep(.16,.05,abs(z-uQ.x));}
  o=shown(lin);
}`;

  function rooms(canvas, { room = 'morning', view, base = '/media/store', onLost } = {}) {
    const api = { onLost }, asIs = { d: [1, 1, 1], f: [1, 1, 1] }, s = stage(canvas, api, draw, () => k < 1 || abs(want - shine) > .01), eye = [0, 0], aim = [0, 0, 0], count = [0, 0, 0, 0], F = n => new Float32Array(n), A = F(48), B = F(48), S = F(8), W = F(16), E = F(8), K = F(32), things = [], sparks = [];
    let now = asIs, from = asIs, to = asIs, k = 1, span = 1, bright = [.2, .1], hue = [1, 1, 1], asp = .75, gust = 0, hand, flames = [], hearths = [], boxes = [], prog, evening, held, want = 0, shine = 0;
    view ||= canvas.clientHeight > canvas.clientWidth ? 'p' : 'l';

    // A dark pass is opened like a lens, so that every room can be seen by day and by candle.
    function mood(v) {
      const a = clamp(.21 / bright[0], 1, 5), fire = .32 * clamp(.09 / bright[1], .5, 2), e = evening ||= night();
      return { d: e.d.map(c => mix(a, c, v)), f: e.f.map(c => mix(fire, c, v)) };
    }
    // The evening never swallows a piece: every motif keeps 64 percent of its best contrast.
    function night() {
      const day = clamp(.21 / bright[0], 1, 5), contrast = (d, f) => things.map(l => {
        const y = l.map(c => { const x = clamp((Math.log2(max(1e-6, c[0] * d + c[1] * f)) + 12.47) / 16.5, 0, 1), q = x * x, r = q * q; return 15.5 * r * q - 40.14 * r * x + 31.96 * r - 6.868 * q * x + .4298 * q + .1191 * x; }).sort((p, q) => p - q);
        return y[y.length * .94 | 0] - y[y.length * .06 | 0];
      }), noon = contrast(day, .32), best = contrast(1, 1).map((c, i) => max(c, noon[i]));
      let m = clamp(.030 / bright[0], .06, .8), g = clamp(.10 / bright[1], 1.15, 7), n = 24;
      while (n-- && contrast(m * .8, g).some((c, i) => c < best[i] * .64)) { g = min(g * 1.05, 9); m *= 1.10; }
      return { d: [.86, .93, 1.02].map((c, i) => m * mix(c, c / hue[i], .7)), f: [g, g, g] };
    }
    function go(light, sec) { from = now; to = light; k = 0; span = sec; if (s.still) { k = 1; now = to; s.paint(0); } s.wake(); }
    api.light = v => go(v === null || v === undefined ? asIs : mood(clamp(+v, 0, 1)), .65);
    // Rose at dawn, gold at dusk; after dark moon and candles.
    const tint = (h, day) => {
      const dark = 1 - ease(5.2, 7.4, h) * (1 - ease(17.6, 20.2, h)), dawn = ease(5.2, 6.6, h) * (1 - ease(7, 9, h)), dusk = ease(15.2, 17.8, h) * (1 - ease(18, 20, h)), v = mood(1);
      return { d: [1 + .02 * dawn + .06 * dusk, 1 - .10 * dawn - .12 * dusk, 1 - .10 * dawn - .34 * dusk].map((c, i) => mix(c * day.d[i], v.d[i], dark)), f: v.f.map((c, i) => mix(day.f[i], c, dark)) };
    };
    api.hour = clock(h => go(h === null ? asIs : tint(h, asIs), 3.2), h => go(h === null ? asIs : tint(h, mood(0)), .65));
    api.pointer = (x, y) => {
      x = clamp(+x || 0, -1, 1); y = clamp(+y || 0, -1, 1);
      const t = performance.now(), dt = hand ? max(8, t - hand[2]) / 1000 : 1; // a quick hand moves the air
      if (dt < .2) flames.forEach(f => { const dx = f.x - (x + 1) / 2, dy = f.y - .05 - (y + 1) / 2; f.v += clamp((x - hand[0]) / dt, -9, 9) * .42 * exp(-(dx * dx + dy * dy) * 34) * min(1, dt * 60); });
      hand = [x, y, t]; aim[0] = x; aim[1] = y; s.wake();
    };
    api.scroll = p => { p = clamp(+p || 0, -1, 1); gust = clamp(gust + (p - aim[2]) * 1.2, -.5, .5); aim[2] = p; s.wake(); };
    api.glow = handle => { const b = boxes.find(q => q.handle === handle); if (b) held = b; want = b ? 1 : 0; s.wake(); };

    function draw(dt) {
      const { gl, t, still } = s, live = still ? 0 : s.live, c = canvas.width / canvas.height;
      if (k < 1) { k = min(1, k + (s.real || dt) / span); const q = ease(0, 1, k), blend = n => from[n].map((v, i) => mix(v, to[n][i], q)); now = { d: blend('d'), f: blend('f') }; }
      const f = still ? 1 : near(4.2, dt); shine += (want - shine) * near(9, dt); gust *= exp(-3 * dt);
      const pull = room === 'morning' ? .0065 * live * (1 - ease(.65, 4, t)) : 0;
      eye[0] += ((still ? 0 : aim[0] * .0125 + pull) - eye[0]) * f;
      eye[1] += ((still ? 0 : aim[1] * .006 - aim[2] * .014 - .45 * pull) - eye[1]) * f;
      // One draught for all; every flame answers in its own time.
      flames.forEach((f, i) => {
        const puff = ease(.45, .95, noise(t * .13 - f.x * .35 + 7)), wind = .035 * noise(t * .42 - f.x * 1.1) + puff * (.17 + .07 * noise(t * 6.3 + i * 5)) + gust * .22, own = noise(t * 1.55 + i * 19.7) * .5 + noise(t * 4.7 + i * 7.3) * .28;
        if (dt) { f.v += ((wind - f.p) * 62 - f.v * 5.2) * dt; f.p = clamp(f.p + f.v * dt, -.6, .6); }
        B.set([1 + live * (.085 * own - .5 * abs(f.p) - .10 * puff * abs(noise(t * 9 + i * 3))), f.p * live, 1 + live * (.075 * own - .16 * abs(f.p)), t + i * 2.4], i * 4);
      });
      // Two or three sparks, never more.
      if (hearths[0]) for (let i = 0; i < 4; i++) {
        const e = hearths[0], R = Math.random, j = i * 8, p = sparks[i] ||= { wait: 1.2 + i * 2.1 + R() * 2, age: 9, life: 1 };
        if (p.age > p.life) { K[j + 4] = 0; p.wait -= dt; if (p.wait > 0 || live < .5) continue; Object.assign(p, { age: 0, life: .9 + R() * .9, wait: 2 + R() * 5, x: e.x + (R() - .5) * e.s * .5, y: e.y - e.s * .05, u: (R() - .4) * .05, v: -.07 - R() * .05, r: R() * 9 }); }
        p.age += dt; const q = p.age / p.life; p.u += (noise(p.r + p.age * 3.1) * .42 - p.u * 1.6) * dt * .5; p.v += (-.05 - p.v) * dt * .9; p.x += p.u * dt; p.y += p.v * dt;
        K.set([p.x, p.y, p.x - p.u * .03, p.y - p.v * .03, live * ease(0, .06, q) * (1 - ease(.35, 1, q)) * (.75 + .25 * noise(t * 17 + i * 3)), .00105 * (1.2 - .5 * q) * (asp < 1 ? 1 : 1.25), e.z + .05, 0], j);
      }
      gl.viewport(0, 0, s.w, s.h); gl.useProgram(prog);
      put(gl, prog, { uView: [min(1, c / asp), min(1, asp / c), ...eye], uT: [t, still ? 1 : live, asp, .56], uD: now.d, uF: now.f, uH: hue, uN: count, uP: held ? [held.x + held.w / 2, held.y + held.h / 2, held.w / 2, held.h / 2] : [0, 0, 1, 1], uQ: [held ? held.z : 0, shine, live * gust, room === 'morning' ? live : 0], 'uA[0]': A, 'uB[0]': B, 'uS[0]': S, 'uW[0]': W, 'uE[0]': E, 'uK[0]': K });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function survey(day, fire, deep) {
      const a = pixels(day, 240, round(240 / asp)), b = pixels(fire, a.w, a.h), z = deep && pixels(deep, a.w, a.h), n = a.w * a.h, p = v => Math.pow(v / 255, 2.4) * 4, lum = (q, i) => .2126 * p(q.d[i]) + .7152 * p(q.d[i + 1]) + .0722 * p(q.d[i + 2]);
      let d = 0, f = 0, c = [0, 0, 0]; for (let i = 0; i < n; i += 7) { d += lum(a, i * 4); f += lum(b, i * 4); c = c.map((h, j) => h + p(a.d[i * 4 + j])); }
      bright = [max(1e-4, d * 7 / n), max(1e-4, f * 7 / n)]; hue = c.map(h => clamp(h / max(1e-4, d), .35, 2));
      const at = (x, y) => (clamp(round(y * a.h), 0, a.h - 1) * a.w + clamp(round(x * a.w), 0, a.w - 1)) * 4;
      boxes.forEach(q => { const l = []; for (let y = .2; y < .9; y += .035) for (let x = .25; x < .85; x += .03) { const i = at(q.x + q.w * x, q.y + q.h * y); l.push([lum(a, i), lum(b, i)]); } things.push(l); q.z = z ? z.d[at(q.x + q.w * .55, q.y + q.h * .6)] / 255 : .5; });
    }
    const list = (a, n) => Array.isArray(a) ? a.slice(0, n) : [], load = async () => {
      const path = `${base}/rooms/${room}-${view}`, [all, day, fire, deep] = await Promise.all([file(base + '/rooms.json', 'json'), ...['-day', '-fire', '-depth'].map(n => picture(path + n + '.webp'))]);
      if (s.dead || !day || !fire) return false;
      const gl = context(canvas, { alpha: false, antialias: false, depth: false }), made = gl && await programs(gl, [[FULL, ROOM]]); if (!made || s.dead) return false;
      prog = made[0]; units(gl, prog, ['uDay', 'uFire', 'uDeep']); asp = day.width / day.height;
      const m = all?.[room]?.[view] || {}, deepOf = (o, d) => o.z ?? d; boxes = list(m.things, 12); survey(day, fire, deep); await breath(); if (s.dead) return false;
      [day, fire, deep].forEach((img, u) => { texture(s, gl, u, img, { rgb: true }); if (img) img.close?.(); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4).fill(143)); });
      flames = list(m.flames, 12).map((f, j) => { A.set([f.x, f.y, f.s || .05, deepOf(f, .5)], j * 4); return { x: f.x, y: f.y, p: 0, v: 0 }; }); hearths = list(m.sparks, 2).map((q, j) => { q = { s: .2, z: .1, ...q }; E.set([q.x, q.y, q.s, q.z], j * 4); return q; });
      const st = list(m.steam, 2), be = list(m.beams, 2); st.forEach((q, j) => S.set([q.x, q.y, q.s || .2, deepOf(q, .6)], j * 4)); be.forEach((q, j) => W.set([q.x0, q.y0, q.x1, q.y1, q.w || .2], j * 8));
      count.splice(0, 4, flames.length, st.length, be.length, hearths.length); s.gl = gl; s.paint(0); s.wake(); return true;
    }, ready = can() ? load().catch(() => false) : Promise.resolve(false);
    api.ready = () => ready;
    return api;
  }

  // =====================================================================================
  // THE THING IN YOUR HAND. At rest it is its own path-traced picture (shots/<handle>.webp): lens, pose and lamps are those of the shot, so the still and
  // the living thing are one. As soon as something moves or the light changes, the same place without the piece (places/<handle>.webp) steps in, and the light
  // that falls on its stone now is set against the light that fell when it was empty. Centimetres; x right, y up, z to the viewer.
  // Cloth: the straps twist on their peg, the hem follows late. uBend late hem, wave, time, bow | uSize foot, height, turn of the bag
  const BEND = `
uniform vec4 uBend,uSize,uBall;uniform mat3 uR;uniform vec3 uAt,uGrow;layout(location=0) in vec3 aP;
void drape(inout vec3 p,inout vec3 n,inout vec3 t){
  float k=clamp(1.-(p.y-uSize.x)/uSize.y,0.,1.),a=uSize.z*smoothstep(.02,.50,k)+uBend.x*smoothstep(.45,1.,k),s=p.x*.21+p.y*.085+uBend.z,c=cos(a);
  vec2 g=uBend.y*k*cos(s)*vec2(.21,.085)+vec2(2.*uBend.w*p.x,0);p.z+=uBend.y*k*sin(s)+uBend.w*p.x*p.x;n=normalize(n-vec3(g,0)*n.z);
  mat2 m=mat2(c,-sin(a),sin(a),c);p.xz=m*p.xz;n.xz=m*n.xz;t.xz=m*t.xz;
}
`, THING_V = BEND + `
layout(location=1) in vec3 aN;layout(location=2) in vec4 aT;layout(location=3) in vec2 aU;layout(location=4) in float aO;uniform mat4 uVP;uniform vec3 uLine;
out vec3 vW,vN,vL,vU;out vec4 vT;
void main(){
  vec3 p=aP,n=normalize(aN),t=normalize(aT.xyz+1e-5);vL=p;drape(p,n,t);
  vW=uR*(p*uGrow)+uAt;vN=uR*(n/uGrow);vT=vec4(uR*t,aT.w<0.?-1.:1.);vU=vec3(aU,aO);gl_Position=uVP*vec4(vW,1);
  if(uLine.x>0.){vec2 e=(uVP*vec4(vN,0)).xy;gl_Position.xy+=normalize(e*uLine.yz+1e-6)*uLine.x*2./uLine.yz*gl_Position.w;}
}`, SHADE_V = BEND + `
uniform vec3 uX,uY,uZ;uniform float uD;
void main(){vec3 p=aP,n=vec3(0,0,1),t=n;drape(p,n,t);p=(uR*(p*uGrow)+uAt-uBall.xyz)/uBall.w;float z=dot(p,uZ),k=.96*sqrt(1.-1./uD/uD);gl_Position=vec4(dot(p,uX)*k,dot(p,uY)*k,1./uD-z,1.-z/uD);}`;

  // uBall around the thing | uWorld turn of the room, ground, wall | uView width, height and horizon of the lens
  // uL place and half width of a lamp | uX, uY, uZ its axes; its distance squared, and in balls (0: no shadow) | uC color, share for the stone (below 0: for the stone alone)
  const LIGHT = COMMON + `
uniform sampler2DShadow uShade;uniform vec3 uEye,uAir;uniform vec4 uBall,uWorld,uView,uL[6],uX[6],uY[6],uZ[6],uC[6];
vec3 ray(int i,vec3 p,out float at){vec3 l=uL[i].xyz-p;float d=dot(l,l);at=uX[i].w/(d+9.);return l/sqrt(d);}
float shade(int i,vec3 p,float r,float t,int taps){
  float D=uY[i].w,s=0.;if(D<=1.)return 1.;vec3 q=(p-uBall.xyz)/uBall.w;q=vec3(dot(q,uX[i].xyz),dot(q,uY[i].xyz),dot(q,uZ[i].xyz));float w=1.-q.z/D,z=.496+.5*(1./D-q.z)/w;q*=.96*sqrt(1.-1./D/D);
  for(int n=0;n<taps;n++){t+=2.39996;vec2 a=(q.xy+vec2(cos(t),sin(t))*r/uBall.w*sqrt((float(n)+.5)/float(taps)))/w;s+=max(abs(a.x),abs(a.y))>1.?1.:texture(uShade,vec3((a*.5+.5+vec2(i%3,i/3))*vec2(1./3.,.5),z));}
  return s/float(taps);
}
`;
  // uMat rough, ink rough, mirror, fuzz | uKind kind, light through, weave | uCup radius, inner radius, height | uGhost outline | uS two strips of light: place, half width; color, half height
  const THING = LIGHT + `
in vec3 vW,vN,vL,vU;in vec4 vT;out vec4 o;uniform mat3 uR;uniform sampler2D uInk,uMark,uSoft,uDim,uEmpty,uNow;uniform vec3 uBare,uFloor,uGlass,uUp,uMean;uniform vec4 uPlace,uPlace2,uMat,uKind,uCup,uGhost,uS[4];uniform float uBreath,uBlack;
vec4 ink(sampler2D s,vec4 q){vec2 p=(vU.xy-q.xy)/(q.zw-q.xy),e=clamp(.5-(abs(p-.5)-.5)/max(fwidth(p),1e-5),0.,1.);return texture(s,p,-.7)*e.x*e.y;}
vec3 pano(sampler2D s,vec3 d){d.xz=mat2(uWorld.x,-uWorld.y,uWorld.y,uWorld.x)*d.xz;return pow(textureLod(s,vec2(.5+atan(d.x,-d.z)*.15915494,acos(clamp(d.y,-1.,1.))*.31830989),0.).rgb,vec3(2.4))/uMean;}
vec3 even(vec3 n){return mix(uFloor,uAir*pano(uDim,n),.5+.5*dot(n,uUp));}
vec3 room(vec3 p,vec3 d,float r){
  vec3 c=min(mix(pano(uSoft,d),pano(uDim,d),smoothstep(.3,.62,r)),3.)*uGlass;
  float t=d.y<-1e-3?(uWorld.z-p.y)/d.y:900.;if(d.z<-1e-3)t=min(t,(uWorld.w-p.z)/d.z);vec3 q=p+d*t-uEye;if(t>=900.||q.z>-9.)return c;
  vec2 u=vec2(.5-q.x/q.z/uView.x,uView.z+q.y/q.z/uView.y);vec2 f=vec2(u.x,min(u.y,.98));
  return mix(undo(textureLod(uEmpty,f,3.+r*9.).rgb)*texture(uNow,f).rgb,c,max(smoothstep(1.02,1.1,u.y),smoothstep(.6,1.2,abs(u.x-.5))));
}
vec3 strip(vec3 p,vec3 r,int i,float b){
  vec4 a=uS[i],c=uS[i+2];vec2 n=normalize(a.xz);float t=dot(a.xz-p.xz,n)/dot(r.xz,n);if(!(t>0.))return vec3(0);vec3 q=p+r*t-a.xyz;vec2 u=vec2(dot(q.xz,vec2(-n.y,n.x))/a.w,q.y/c.w);
  vec2 h=vec2(a.w,c.w),g=h+b;u*=h/g;u=.25-.25*u*u;return c.rgb*smoothstep(0.,.22,u.x)*smoothstep(0.,.13,u.y)*h.x*h.y/g.x/g.y;
}
vec2 seam(vec2 c){
  vec2 r=vec2(abs(c.x-(c.x<20.3?10.7:29.8)),abs(c.y-1.3));float d=abs(c.y-2.55),b=max(r.x-1.05,r.y-1.03),x=abs(r.x*.70-r.y*.714),k=c.x;
  if(abs(b)<d&&b<.3){d=abs(b);k=r.x-1.05>r.y-1.03?c.y:c.x;}if(b<0.&&x<d){d=x;k=c.y*1.4;}
  return vec2(smoothstep(.045,.02,d)*smoothstep(.40,.28,abs(fract(k*3.1)-.5)),smoothstep(.16,.0,d));
}
void main(){
  if(uGhost.a>0.){o=uGhost;return;}
  vec3 V=normalize(uEye-vW),N=normalize(vN),T=normalize(vT.xyz-N*dot(N,vT.xyz)),B=cross(N,T)*vT.w,base=uBare;int kind=int(uKind.x);
  float rough=uMat.x,ao=max(vU.z,.3),f0=uMat.z;vec2 tilt=vec2(0);vec4 a=ink(uInk,uPlace),m=ink(uMark,uPlace2);a+=m*(1.-a.a);
  if(kind==2){
    vec2 c=vU.xy*uKind.zw,z=vec2(c.x*.23,c.y*.055)+2.;float f=dot(c,vec2(.919,-.394))*80.7,g=dot(c,vec2(.394,.919))*58.,w=exp(-.15*(dFdx(f)*dFdx(f)+dFdy(f)*dFdy(f))),n=noise(z);
    float yarn=noise(vec2(c.x*17.,c.y*1.3))*.3+noise(vec2(c.x*2.1,c.y*23.))*.2+noise(vec2(c.x*6.3,c.y*.9))*.3+noise(vec2(c.x*.8,c.y*7.1)+9.)*.2-.5;
    base*=1.+.13*w*(cos(f)+.28*cos(2.*f+.7+.5*cos(g)))+.24*yarn+.06*(noise(c*.42)-.5);
    tilt=(vec2(.919,-.394)*sin(f)*.34+vec2(.394,.919)*sin(g)*.10)*w+.05*vec2(yarn,-yarn)+vec2(noise(z+vec2(.11,0))-n,(noise(z+vec2(0,.06))-n)*.4)*2.2;
    if(uKind.w<40.){vec2 s=seam(c);base*=1.-.36*s.y*(1.-s.x)+.10*s.x;tilt.y+=.30*smoothstep(.22,.0,abs(c.y-2.62))*sign(c.y-2.62);}
  }else if(kind==4){float n=noise(vL.xy*9.+vL.z*7.)+.5*noise(vL.xy*31.+vL.z*19.)-.75;tilt=.05*vec2(n,noise(vL.yx*11.+5.)-.5);base*=1.+.022*n;}
  else if(kind==0)tilt=.0042*vec2(sin(vL.y*1.31+vL.x*1.9)+sin(vL.y*2.9-vL.z*1.7),sin(vL.y*2.1+vL.z*2.3+1.)+.7*sin(vL.x*3.1+vL.y*.9));
  N=normalize(N+T*tilt.x+B*tilt.y);
  if(a.a>.003){vec3 c=pow(min(a.rgb/a.a,1.),vec3(2.2));if(kind==2)c*=mix(1.,base.g/uBare.g,.75);base=mix(base,c,a.a);rough=mix(rough,uMat.y,a.a);}
  vec3 dx=dFdx(N),dy=dFdy(N),R=reflect(-V,N),E=vec3(0),shine=vec3(0),G=normalize(vN);rough=sqrt(sqrt(rough*rough*rough*rough+min(.35*(dot(dx,dx)+dot(dy,dy)),.16)));
  float nv=clamp(dot(N,V),0.,1.),j=fract(52.983*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.28,free=1.,al=max(rough*rough,.018);
  for(int i=0;i<6;i++){
    vec3 C=uC[i].rgb;if(C.r+C.b<=0.||uC[i].w<0.)continue;float at,w=uL[i].w,q=w*.4;vec3 l=ray(i,vW,at);float c=(dot(N,l)+q)/(1.+q);if(c<=0.)continue;
    q=w*uBall.w*.6+.04;C*=c*at*uBreath*shade(i,vW+G*(uBall.w*.012+q*length(cross(G,l))),q,j,8);E+=C;
    if(w<.03||kind%2==1&&kind<4&&i>1){vec3 h=normalize(l+V);float n=max(dot(N,h),0.),d=n*n*(al*al-1.)+1.;shine+=C*min(al*al/(d*d),400.)*(f0+(1.-f0)*pow(1.-max(dot(h,l),0.),5.))*.25/mix(max(nv*c,.05),1.,al);}
  }
  vec3 w=base*.9;E+=even(N)*max(vec3(ao),((ao*(2.0404*w-.3324)-4.7951*w+.6417)*ao+2.7552*w+.6903)*ao);if(uKind.y>0.)E+=uKind.y*even(-N)*ao;
  if(uCup.y>0.){
    vec3 r=normalize(transpose(uR)*R);float l=length(vL.xz),A=dot(r.xz,r.xz),H=dot(vL.xz,r.xz);bool in_=l<(uCup.x+uCup.y)*.5;float C=in_?uCup.y:uCup.x*.9925,D=H*H-A*(l*l-C*C),S=sqrt(max(D,0.));
    if(in_&&D>0.)free=smoothstep(-.15,.15,vL.y+r.y*(S-H)/max(A,1e-4)-uCup.z);else if(l>uCup.x*1.03&&D>0.&&H<0.){float y=vL.y-r.y*(H+S)/max(A,1e-4);free=1.-smoothstep(-.1,.1,y)*smoothstep(uCup.z+.1,uCup.z-.1,y);}
  }
  vec3 mirror=mix(uBare*even(-R)*.8,room(vW,R,rough)+strip(vW,R,0,rough*rough*34.)+strip(vW,R,1,rough*rough*34.),free);if(kind==4)mirror=E*uGlass; // paper shines like the light that lies on it
 
  vec4 k=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float e=min(k.x*k.x,exp2(-9.28*nv))*k.x+k.y,g=pow(1.-nv,3.);
  vec3 F=(kind==3?uBare:vec3(f0))*(k.z-1.04*e)+k.w+1.04*e,c=base*E*(1.-F)*(kind==3?0.:1.)+mirror*F*mix(clamp(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao,0.,1.),1.,kind==0?.55:0.)+shine;
  o=shown(c+uMat.w*g*mix(vec3(dot(base,vec3(.33))),vec3(1),.35)*(even(normalize(N+R*.4))+E*.5)*ao*.55);o.rgb=(o.rgb-uBlack)/(1.-.8*uBlack);
}`;
  // The light that falls on ledge and wall now, over the light that fell when the place was empty (uD, uAir0). uFoot half sizes of the foot, its height, darkness under it
  const FALL = LIGHT + `
in vec2 v;out vec4 o;uniform vec4 uFoot,uD[6];uniform vec3 uAir0;
vec3 fall(vec3 d,float t,vec3 O){
  vec3 p=uEye+d*t,E=uAir,F=uAir0;bool ledge=O.y>.5;if(!ledge)p.y=max(p.y,uWorld.z);else p.z=max(p.z,uWorld.w);
  float at,far=max(length(p-uBall.xyz)-uBall.w*.45,1.),n=max(length(p.xz/uFoot.xy)-1.,0.),j=fract(52.983*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.28;if(ledge)E*=1.-uFoot.w*exp(-n*3.-uFoot.z*.7);
  for(int i=0;i<6;i++){vec3 l=ray(i,p,at);float k=dot(O,l)*at;if(k<=0.)continue;F+=uD[i].rgb*k;if(uC[i].r+uC[i].b>0.&&uC[i].w!=0.)E+=uC[i].rgb*k*abs(uC[i].w)*(uC[i].w<0.?1.:shade(i,p,uL[i].w*far+.2,j,14));}
  return (ledge?E*(1.-uFoot.w*.8*exp(-n*15.-uFoot.z*2.)):E)/max(F,1e-4);
}
void main(){ // the corner of ledge and wall lies far behind the sharpness of the lens
  vec3 d=vec3((v.x-.5)*uView.x,(uView.z-v.y)*uView.y,-1),c=vec3(0);float w=uEye.z-uWorld.w,h=uWorld.z-uEye.y,k=smoothstep(-.022,.022,d.y-h/w);
  if(k>0.)c=fall(d,w,vec3(0,0,1))*k;if(k<1.)c+=fall(d,d.y<0.?min(h/d.y,w):w,vec3(0,1,0))*(1.-k);o=vec4(c,1);
}`;
  // The picture. uFrame canvas to shot | uFlame foot, height, lean | uMelt its sides melt into their own blurred light | uHow breath, near the flames, picture of the shot or of the empty place
  const BACK = COMMON + `
in vec2 v;out vec4 o;uniform sampler2D uPlate,uEmpty,uNow;uniform vec4 uFrame,uFlame[4];uniform vec3 uHow;uniform float uMelt;
vec3 look(sampler2D s,vec2 q,vec2 w,float m){
  vec3 c=texture(s,q,-.6).rgb;if(m>0.){vec3 b=vec3(0);for(float i=.5;i<12.;i++)b+=textureLod(s,w+vec2(cos(i*2.4),1.1*sin(i*2.4))*sqrt(i)*.026,4.6).rgb/12.;c=mix(c,b,m);}return undo(c);
}
void main(){
  vec2 w=vec2(v.x,1.-v.y),u=w*uFrame.xy+uFrame.zw,q=u,e=vec2(.0015,0);float warm=0.,m=uMelt*clamp((abs(u.x-.5)-.34)*6.25,0.,1.);vec3 c=vec3(0);w=(w+.1)/1.2;
  for(int i=0;i<4;i++){vec4 f=uFlame[i];if(f.z<=0.)continue;vec2 e=(u-f.xy)*vec2(.8,-1)/f.z;float r=e.x*e.x;q.x-=f.w*f.z*1.25*smoothstep(.1,1.,e.y)*smoothstep(1.7,1.1,e.y)*exp(-r*7.);warm+=exp(-(r+(e.y-.5)*(e.y-.5))*.16);}
  if(uHow.z<1.)c=look(uPlate,q,w,m);
  if(uHow.z>0.)c=mix(c,look(uEmpty,q,w,m)*.25*(texture(uNow,u+e.xy).rgb+texture(uNow,u-e.xy).rgb+texture(uNow,u+e.yx).rgb+texture(uNow,u-e.yx).rgb),uHow.z);
  o=shown(c*(1.+uHow.x+uHow.y*min(warm,1.)));
}`;

  // The lamps of the shots (render/shots.py): place in widths of the picture, half width, light on white, share for the stone | air, light from the ledge, light in the glaze | two strips beside the mugs
  const ROOMS = {
    morning: { lamps: [[-663, 500, 557, .0096, 2.29, 1.75, 1.14, 1], [3.6, 2, 4, .27, .097, .083, .066, 1]], air: [.2, .22, .25], floor: [.74, .67, .58], dusk: .6, glass: [.19, .17, .16], strips: [[-1, 124, 3.65, .2, 13.7, 5.7, 5.1, 4.3], [1, 132, 2.73, .5, 11.8, 1.1, 1.2, 1.3]] },
    candle: { lamps: [[-2.6, 2.9, 4.6, .19, 1.1, .86, .59, .3], [3.6, 1.6, 2.6, .17, .32, .21, .12, 1]], air: [.029, .015, .006], floor: [.1, .052, 0], glass: [.035, .019, .009], strips: [[-1, 121.5, 2.96, -.5, 13.2, 8.5, 4, 1.1], [1, 126, 2.73, -.5, 12.7, 6.7, 2.9, .74]] },
    forge: { lamps: [[3.4, 3.6, 4.2, .16, 2.02, 2.07, 2.13, .46], [-3.6, .5, .4, .13, .34, .14, .045, 1], [-1.7, .22, -1.1, .1, .3, .12, .03, -1]], air: [.064, .076, .1], floor: [.17, .16, .18], glass: [.035, .042, .056], strips: [[-1, 123, 3.19, -.5, 9.3, 11.6, 4.6, 1.3], [1, 125, 3.19, 1, 14.7, 5.2, 5.9, 6.7]] }
  }, MORE = {
    tumbler: { candle: { lamps: [[-2.6, 2.9, 4.6, .19, 1.02, .79, .55, .3], [3.6, 1.6, 2.6, .17, .28, .18, .1, 1], [-1.89, .95, -.71, .08, 2.98, 1.55, .57, 1], [1.89, .95, -.71, .08, 1.87, .97, .35, 1]], air: [.026, .013, .005], floor: [.18, .068, 0], strips: [[-1, 36, 3.6, 17, 32, 5.2, 4.2, 3], [1, 78, 4.6, 17, 32, 2.6, 1.6, .9]], glass: [.13, .066, .03] } },
    tote: { morning: { lamps: [[-539, 545, 642, .019, 1.95, 1.49, .97, 1], [1.42, 1.18, 2.13, .27, .42, .36, .28, 1]], air: [.33, .36, .42], floor: [1.58, 1.34, 1.06], dusk: .65 }, candle: { lamps: [[-1.3, 1.42, 2.25, .2, .96, .75, .52, .42], [1.54, .76, 1.18, .18, .38, .25, .14, 1], [-2.13, 1.02, .59, .1, 5.22, 3.76, 2.35, 0], [1.89, .38, .45, .1, 1.95, 1.09, .51, 0]], air: [.028, .014, .006], floor: [0, .18, .11] } },
    poster: { forge: { black: .085, lamps: [[2.07, 2.73, 2.5, .17, 3, 3.06, 3.16, .42], [-2.07, .47, 1.17, .14, .59, .25, .076, 1], [-1.2, .1, .3, .1, .11, .042, .011, -1]], air: [.085, .1, .14], floor: [1.72, 1.79, 1.72], glass: [1, 1, 1] } },
    sticker: { forge: { black: .003, lamps: [[3.4, 3.6, 4.2, .16, 1.99, 2.03, 2.09, .46], [-3.6, .5, .4, .13, .35, .15, .046, 1], [-1.7, .22, -1.1, .1, .3, .12, .03, -1]], air: [.061, .073, .098], floor: [.35, .38, .33], glass: [.5, .55, .65] } },
    gift: { forge: { black: .035, lamps: [[3.4, 3.6, 4.2, .16, 2.74, 2.8, 2.89, .46], [-3.6, .5, .4, .13, .44, .18, .057, 1], [-1.7, .22, -1.1, .1, .5, .19, .05, -1]], air: [.081, .097, .13], floor: [.14, .13, .17], strips: [], glass: [1, 1, 1] } }
  };
  // Lens and pose: width of the picture at the piece, height and place of its middle, degrees above it, wall | turn, lean, roll | foot over the ledge, forward | aside
  const LENS = { mug: [15.6, 0, .555, 8.5, 29, 5.2, 0, 0, 0, 0], tumbler: [26.2, 11.6, .482, 7, 32, 0, 0, 0, 0, 0], tote: [65.5, 36.2, .48, 6, 5, 0, 0, 0, 3.29, 0], poster: [46.5, 20.3, .495, 6, 6.2, 0, -8, 0, .12, .6], sticker: [16, 8.2, .478, 7, 2.6, 0, -7, -1.5, 3.2, -1.5, .13], gift: [37.5, 17.6, .462, 8, 36, 24, 0, 0, 0, 0, .6] };
  const TURN = { 'saint-charbel-prayer-mug': .01, 'saint-charbel-winter-chapel-mug': -1.8 }, FIRES = { mug: [.123, .288, .142, .923, .149, .113], tumbler: [.140, .375, .088, .8025, .585, .08, .925, .252, .076], tote: [.075, .739, .046, .861, .706, .041, .135, .854, .038, .923, .802, .036] }, FOCUS = .5 / Math.tan(7 * PI / 180);
  // kind, rough, ink rough, mirror, fuzz, light through, own color: the numbers of the path-traced pictures
  const STUFF = { glaze: [0, .055, .165, .0426, 0, 0], matte: [1, .46, .52, .0375, 0, 0], cloth: [2, .88, .82, .020, .34, .05], steel: [3, .19, .19, .6, 0, 0, [.60, .585, .57]], paper: [4, .78, .74, .024, .10, .10], vinyl: [5, .34, .30, .040, 0, .03] };
  const unit = v => { const n = hypot(...v) || 1; return v.map(x => x / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], wrap = a => a - 2 * PI * round(a / (2 * PI)), OFF = [2, 2, 3, 3], F0 = new Float32Array(16);

  // Round things stay round: four triangles for one, new points on the curve of the normals.
  function finer(buf, { blocks: b, vertices: n, indices, bounds: { min: lo, max: hi }, parts }) {
    const v = [], ids = new Uint16Array(buf, b.index.offset, indices), out = [], mids = new Map(), sewn = new Set(); let o = 0;
    [[b.position, Int16Array, 3, 32767], [b.normal, Int8Array, 3, 127], [b.tangent, Int8Array, 4, 127], [b.uv, Uint16Array, 2, 65535], [b.ao, Uint8Array, 1, 255]].forEach(([q, Type, m, top]) => {
      const a = new Type(buf, q.offset), st = q.stride / Type.BYTES_PER_ELEMENT; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) v[i * 13 + o + j] = a[i * st + j] / top; o += m;
    });
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) v[i * 13 + j] = (lo[j] + hi[j] + v[i * 13 + j] * (hi[j] - lo[j])) / 2;
    parts.forEach(p => { if (/strap/.test(p.part)) for (let i = 0; i < p.count; i++) { const j = ids[p.first + i]; if (abs(v[j * 13 + 11] - .5) > .499) sewn.add(j * 13); } }); // straps are sewn inside the hem
    sewn.forEach(j => { v[j + 1] -= 2.6; v[j + 2] += v[j + 2] > -.9 ? -.7 : .7; });
    const mid = (a, b) => {
      const key = a < b ? a * 65536 + b : b * 65536 + a, k = mids.get(key) ?? v.length / 13; if (mids.has(key)) return k; mids.set(key, k); a *= 13; b *= 13;
      const p = [], off = q => (p[0] - v[q]) * v[q + 3] + (p[1] - v[q + 1]) * v[q + 4] + (p[2] - v[q + 2]) * v[q + 5]; for (let j = 0; j < 13; j++) p[j] = (v[a + j] + v[b + j]) / 2;
      const da = off(a), db = off(b); for (let j = 0; j < 3; j++) p[j] -= .25 * (da * v[a + 3 + j] + db * v[b + 3 + j]); v.push(...p); return k;
    };
    for (let i = 0; i < ids.length; i += 3) { const [a, c, d] = ids.subarray(i, i + 3), x = mid(a, c), y = mid(c, d), z = mid(d, a); out.push(a, x, z, x, c, y, z, y, d, x, y, z); }
    return { v: new Float32Array(v), fine: new Uint16Array(out), plain: ids };
  }

  function thing(canvas, { handle, size: first, base = '/media/store', onLost } = {}) {
    const api = { onLost }, T = {}, meshes = {}, own = { o: 1, x: 0, m: 0 }, s = stage(canvas, api, draw, () => k < 1 || grow < 1 || ghost > 0 || hello < 2.4 || way || pend[0] || pend[1] || touch < .3 || abs(spin) + abs(spinT) > .004 || abs(aim - yaw) + abs(aimT - tilt) + abs(aimZ - zoom) > .002);
    let gl, P, all, prod, kind, mesh, home, old, room, lamps, lens, way, now = own, last = own, to = own, k = 1, span = 1, flat, cloth, cup, small, middle = 0, fit = 1, from = [1, 1, 1], pend = [0, 0];
    let yaw = 0, aim = 0, spin = 0, tilt = 0, aimT = 0, spinT = 0, zoom = 1, aimZ = 1, lift = 0, touch = 9, grow = 1, ghost = 0, hello = -.5, swing = 0, swingV = 0, bend = 0, bendV = 0;

    api.turn = (dx, dy) => { way = null; pend[0] += +dx || 0; pend[1] += +dy || 0; touch = 0; s.wake(); };
    api.zoom = f => { aimZ = clamp(+f || 1, 1, 2.6); s.wake(); };
    api.side = name => { if (!mesh) return; const a = side(name === 'back' ? 'back' : 'front'); way = { t: 0, a: yaw, b: cloth ? a : yaw + wrap(a - yaw), c: tilt }; spin = spinT = 0; s.wake(); };
    api.size = name => { const next = prod?.sizes?.[name] || name; if (next && next !== kind && all?.[next]) show(next); };
    // o: the lamps of its own picture, x: those of the other half of the day, m: moon instead of sun
    const go = v => {
      last = now; k = 0; span = hello < .3 ? 1.6 : .65; // the still gives way softly, the switch is quick
      to = v === null || v === undefined || !prod ? own : (v = clamp(+v, 0, 1), prod.room === 'candle' ? { o: 1, x: .5 - .5 * v, m: 0 } : { o: mix(1, prod.room === 'forge' ? .30 : .12, v), x: v, m: v });
      if (s.still) { k = 1; now = to; s.paint(0); } s.wake();
    };
    api.light = go; api.hour = clock(h => go(h !== null && vigil(h) ? 1 : null), h => go(h === null ? null : vigil(h)));

    const mine = () => prod.bySize?.[Object.keys(prod.sizes || {}).find(n => prod.sizes[n] === kind)] || prod, box = p => p ? [p.u0, p.v0, p.u1, p.v1] : OFF, place = () => { const q = mine().place || {}; T.place = box(q.print); T.place2 = box(prod.back && q.back); };
    const side = name => ((mine().sides?.[name] ?? (name === 'back' ? 180 : 0)) + (cup && name === 'back' ? 0 : TURN[handle] || lens[5])) * PI / 180;
    function keep(q) {
      const B = gl.ARRAY_BUFFER, I = gl.ELEMENT_ARRAY_BUFFER, vb = gl.createBuffer(), all = [vb]; gl.bindBuffer(B, vb); gl.bufferData(B, q.v, gl.STATIC_DRAW);
      [q.vao, q.low] = [q.fine, q.plain].map(ids => { const a = gl.createVertexArray(), b = gl.createBuffer(); let o = 0; all.push(b); gl.bindVertexArray(a); gl.bindBuffer(I, b); gl.bufferData(I, ids, gl.STATIC_DRAW); [3, 3, 4, 2, 1].forEach((n, j) => { gl.enableVertexAttribArray(j); gl.vertexAttribPointer(j, n, gl.FLOAT, false, 52, o); o += n * 4; }); return a; });
      gl.bindVertexArray(null); s.bin.push(() => { all.forEach(b => gl.deleteBuffer(b)); gl.deleteVertexArray(q.vao); gl.deleteVertexArray(q.low); }); return q;
    }
    async function load(name) {
      const m = all[name], buf = m && !meshes[name] && await file(`${base}/things/${m.file || name + '.bin'}`, 'arrayBuffer');
      if (buf && !s.dead && !meshes[name]) {
        const q = keep(finer(buf, m)), { min: lo, max: hi } = m.bounds, foot = [.4, .4]; for (let i = 0; i < q.v.length; i += 13) if (q.v[i + 1] < lo[1] + .8) foot.forEach((v, j) => { foot[j] = max(v, abs(q.v[i + 2 * j])); });
        meshes[name] = { ...m, ...q, name, lo, hi, foot, half: lo.map((v, i) => max(1e-4, (hi[i] - v) / 2)) };
      }
      return meshes[name];
    }
    async function show(name) {
      const m = await load(name).catch(() => null); if (!m || s.dead || m === mesh) return;
      const was = side('front'); old = mesh; from = m.half.map((v, i) => clamp(old.half[i] / v, .3, 3)); mesh = m; kind = name; place(); const by = side('front') - was; yaw += by; aim += by; if (way) { way.a += by; way.b += by; }
      grow = s.still ? 1 : 0; ghost = .9; if (s.still) s.paint(0); s.wake();
    }

    // ---- The hand: the thing has weight, runs on when let go, and comes to rest softly.
    function move(dt) {
      const was = yaw, front = side('front'), sheet = flat || cloth;
      if (k < 1) { k = min(1, k + (s.real || dt) / span); const f = ease(0, 1, k); now = {}; for (const q in own) now[q] = mix(last[q], to[q], f); }
      if (!dt) return;
      hello += dt; grow = min(1, grow + dt / .55); ghost = max(0, ghost - dt); touch += dt;
      if (pend[0] || pend[1]) {
        spin = mix(spin, clamp(pend[0] / dt, -14, 14), .4); spinT = mix(spinT, clamp(pend[1] / dt, -8, 8), .4);
        aim += pend[0] * (cloth && abs(aim - front) > 3.3 && (aim - front) * pend[0] > 0 ? .25 : 1); aimT += pend[1] * (abs(aimT) > .5 && aimT * pend[1] > 0 ? .3 : 1); pend = [0, 0];
      } else if (touch > .05) { aim += spin * dt; aimT += spinT * dt; const f = exp(-(s.still ? 14 : flat ? 7 : cloth ? 6 : 4.6) * dt); spin *= f; spinT *= f * f; }
      if (abs(aimT) > .56) { aimT += (.56 * Math.sign(aimT) - aimT) * near(11, dt); spinT *= exp(-20 * dt); }
      if (cloth && abs(aim - front) > 3.4) { aim += (3.4 * Math.sign(aim - front) + front - aim) * near(7, dt); spin *= exp(-14 * dt); } // the straps can only be wound so far
      if (touch > .12 && sheet && abs(spin) < 1.2) { const e = wrap(aim - front), h = abs(e) > PI / 2 ? wrap(e - PI) : e; if (abs(h) > .95) aim -= (h - .95 * Math.sign(h)) * near(3.2, dt); } // a sheet never rests on its edge
      if (way) { way.t = min(1, way.t + dt / .42); const f = ease(0, 1, way.t); yaw = aim = mix(way.a, way.b, f); tilt = aimT = way.c * (1 - f); if (way.t === 1) way = null; }
      else { yaw += (aim - yaw) * near(26, dt); tilt += (aimT - tilt) * near(20, dt); }
      zoom += (aimZ - zoom) * near(9, dt); lift += ((touch < .25 || abs(spin) > .5 || abs(tilt) > .02 ? 1 : 0) - lift) * near(touch < .25 ? 10 : 4, dt);
      const v = clamp((yaw - was) / dt, -9, 9);
      if (cloth) { bendV += ((-v * .10 - bend) * 60 - bendV * 4.6) * dt; bend = clamp(bend + bendV * dt, -.5, .5); swingV += ((-v * .012 + .006 * s.live * noise(s.t * .33) - swing) * 26 - swingV * 1.5) * dt; swing += swingV * dt; }
      else if (flat) bend += (clamp(-v * .0011, -.004, .004) - bend) * near(9, dt);
    }
    function draw(dt) {
      if (!mesh) return; move(dt);
      const { t, w: W, h: H } = s, live = s.still ? 0 : s.live, m = mesh, [fw, ml, py, el, wall,, lean, roll, foot, ahead] = lens, mh = ml || home.hi[1] / 2, rad = PI / 180, late = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3), F = n => new Float32Array(n), rest = side('front');
      const size = m.half.map((v, i) => mix(from[i], 1, late(grow))), low = m.lo[1] * size[1], high = m.hi[1] * size[1] - low, wide = max(m.hi[0], -m.lo[0], m.hi[2], -m.lo[2]) * size[0];
      // It comes to the hand with one small welcoming turn. A leaning sheet leaves its wall as soon as it turns.
      const h = max(0, hello), wave = s.still ? 0 : exp(-2.2 * h) * sin(2.6 * h) * 2.73, a = yaw - .28 * wave, off = abs(sin(a - rest)), free = flat ? ease(0, .3, hypot(wrap(a - rest), tilt)) : 1;
      const tl = clamp(tilt, -.62, .62) * (cloth ? .3 : 1) + (cloth ? -.10 * off : lean * rad * (1 - free)), sw = cloth ? swing : roll * rad * (1 - free);
      const c1 = cos(cloth ? 0 : a), s1 = sin(cloth ? 0 : a), c2 = cos(tl), s2 = sin(tl), c3 = cos(sw), s3 = sin(sw), Q = [c1 * c3 - s1 * s2 * s3, c1 * s3 + s1 * s2 * c3, -s1 * c2, -c2 * s3, c2 * c3, s2, s1 * c3 + c1 * s2 * s3, s1 * s3 - c1 * s2 * c3, c1 * c2];
      const up = cloth ? 0 : (lift * .012 + wave * .03 * (flat ? free : 1)) * high + (flat ? free * .02 * high : high / 2 * c2 + min(wide, m.size[0] / 2) * abs(s2) - high / 2), py0 = cloth ? high : high / 2, y0 = foot + (flat ? (home.hi[1] - high) / 2 * (lens === LENS.sticker) : 0) + up;
      const pin = flat ? [Q[3] * py0, y0 + Q[4] * py0, ahead + Q[5] * py0 * (1 - free) + free * max(0, wide * off - wall + 1.5)] : [0, y0 + py0, 0], at = pin.map((v, i) => v - Q[3 + i] * (low + py0)), mid = low + high / 2, ball = at.map((v, i) => v + Q[3 + i] * mid).concat(hypot(wide, high / 2) * 1.04);
      // The lens of the shot. The living picture lies exactly where the page shows the still, and goes on around it.
      if (T.W !== W || T.H !== H) {
        const e = canvas.parentNode?.querySelector('.stage-still'), i = e?.offsetWidth ? e : canvas, a = i.getBoundingClientRect(), b = canvas.getBoundingClientRect(), c = getComputedStyle(i), p = c.objectPosition.split(' ').map(v => parseFloat(v) / 100), w = i.offsetWidth || 1, h = i.offsetHeight || 1, k = max(w / 960, h / 1200);
        T.W = W; T.H = H; T.melt = i === e && c.maskImage !== 'none' ? 1 : 0; T.frame = [b.width / 960 / k, b.height / 1200 / k, (b.left - (a.left + a.right - w) / 2 - (w - 960 * k) * p[0]) / 960 / k, (b.top - (a.top + a.bottom - h) / 2 - (h - 1200 * k) * p[1]) / 1200 / k];
      }
      const D = fw * FOCUS, eye = [middle, mh + D * Math.tan(el * rad), D], hy = py - Math.tan(el * rad) * FOCUS * .8, f0 = T.frame, low0 = min(1, f0[3] + f0[1]), tops = hy - (foot + high - eye[1]) * FOCUS * .8 / D - .03;
      fit += ((m === home ? 1 : max(1, (low0 - tops) / (low0 - max(0, f0[3])))) - fit) * (dt ? near(3.2, dt) : 1);
      const cx = .5, cy = clamp(py, f0[3], low0), z = fit / zoom, frame = [f0[0] * z, f0[1] * z, cx - (cx - f0[2]) * z, cy - (cy - (low0 - (low0 - f0[3]) * fit)) / zoom];
      const nf = D * .2, fr = D * 3, view = ([fw, fh, fx, fy]) => { const A = 2 * FOCUS / fw, B = 1.6 * FOCUS / fh, mx = (1 - 2 * fx) / fw - 1, my = 1 - 2 * (hy - fy) / fh, za = (fr + nf) / (fr - nf), V = F(16); V[0] = A; V[5] = B; V.set([-mx, -my, -za, -1, -A * eye[0] + mx * D, -B * eye[1] + my * D, za * D - 2 * fr * nf / (fr - nf), D], 8); return V; };

      // The lamps of the shot, and those of the other half of the day.
      const S = fw / 1.55, L = F(24), X = F(24), Y = F(24), Z = F(24), C = F(24), E0 = F(24), one = lamps[0], two = lamps[1], moon = [.72, .87, 1.08].map(v => mix(1, v, now.m)), both = key => one[key].map((v, i) => v * now.o * moon[i] + two[key][i] * now.x);
      [...one.lamps, ...two.lamps].forEach(([x, y, z, w, r, g, b, share], i) => {
        const p = [x * S, y * S, z * S], q = p.map((v, j) => v - ball[j]), n = hypot(...q), d = unit(q), u = unit(cross([0, 1, 0], d)), e = [r, g, b].map((v, j) => v * (i < one.lamps.length ? now.o * moon[j] : now.x));
        L.set([...p, w], i * 4); X.set([...u, p[0] * p[0] + (p[1] - mh) * (p[1] - mh) + p[2] * p[2] + 9], i * 4); Y.set([...cross(d, u), n / ball[3]], i * 4); Z.set(d, i * 4); C.set([...e, share], i * 4); if (i < one.lamps.length) E0.set([r, g, b].map(v => v * abs(share)), i * 4);
      });
      const air = both('air'), fire = prod.room === 'candle' ? 1 : now.x, turn = .16 * sin(wrap(a - rest)), breath = live * fire * (.022 * noise(t * 1.7) + .014 * noise(t * 5.1)), strips = F(16);
      if (!flat && !cloth) one.strips.forEach(([sg, deg, w, a0, a1, ...rgb], i) => { strips.set([sg * sin(deg * rad) * 26, (a0 + a1) / 2, cos(deg * rad) * 26, w], i * 4); strips.set([...rgb.map((v, j) => v * now.o * moon[j] + two.strips[i][5 + j] * now.x * cup), (a1 - a0) / 2], i * 4 + 8); });
      T.strips = strips; const share = { uEye: eye, uAir: air, uBall: ball, uWorld: [cos(turn), sin(turn), cloth ? 0 : 0, -wall], uView: [1 / FOCUS, 1.25 / FOCUS, hy, 0], 'uL[0]': L, 'uX[0]': X, 'uY[0]': Y, 'uZ[0]': Z, 'uC[0]': C };
      const pose = { uR: Q, uAt: at, uGrow: size, uBend: cloth ? [bend, live * .12 + min(1, abs(bendV) * .10), t * 1.1, 0] : [0, 0, 0, flat ? bend : 0], uSize: [m.lo[1], m.hi[1] - m.lo[1], cloth ? a : 0, 0], uBall: ball };
      const { TRIANGLES: TRI, UNSIGNED_SHORT: US, FRAMEBUFFER: FB } = gl, pass = (fb, w, h) => { gl.bindFramebuffer(FB, fb); gl.viewport(0, 0, w, h); }, full = (i, o) => { gl.useProgram(P[i]); put(gl, P[i], o); gl.bindVertexArray(T.none); gl.drawArrays(TRI, 0, 3); };
      const moved = abs(a - rest) + abs(tl - (cloth ? 0 : lean * rad)) + abs(swing) + abs(bend) + abs(up) * .1 + abs(now.o - 1) + now.x + (m === home ? 0 : 1), sign = [a, tl, sw, bend, bendV, up, now.o, now.x, ...size, m.name].join();

      // 1. what has moved throws new shadows, and other light falls on the stone
      gl.disable(gl.BLEND);
      if (sign !== T.sign) {
        gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.useProgram(P[1]); pass(T.shade, small * 3, small * 2); gl.clear(gl.DEPTH_BUFFER_BIT); put(gl, P[1], pose); gl.bindVertexArray(m.low);
        for (let i = 0; i < 6; i++) if (C[i * 4] + C[i * 4 + 2] > 0) { const v = a => a.subarray(i * 4, i * 4 + 3); gl.viewport(i % 3 * small, (i / 3 | 0) * small, small, small); put(gl, P[1], { uX: v(X), uY: v(Y), uZ: v(Z), uD: Y[i * 4 + 3] }); gl.drawElements(TRI, m.plain.length, US, 0); }
        gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); pass(T.now, T.fw, T.fh); { const dusk = one.dusk || 1; full(3, { ...share, uAir: air.map(v => v * dusk), 'uD[0]': E0, uAir0: one.air.map(v => v * dusk), uFoot: [m.foot[0] * size[0], m.foot[1] * size[2], up, cloth ? 0 : prod.color === 'black' ? .8 : .5] }); }
        T.sign = sign;
      }
      // 2. the thing, its picture, the outline of its former size
      pass(null, W, H); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); const V = view(frame);
      gl.useProgram(P[0]); put(gl, P[0], share); put(gl, P[0], pose); put(gl, P[0], { uVP: V, uLine: [0, W, H], uBreath: 1 + breath, uMean: T.mean, uGlass: both('glass'), uFloor: both('floor'), uUp: cloth ? [0, .7, .7] : [0, 1, 0], uBlack: one.black || 0 }); m.parts.forEach(p => piece(p, m));
      const fires = F(16); if (!s.still) for (let i = 0; i * 3 < T.fires.length; i++) fires.set([...T.fires.slice(i * 3, i * 3 + 3), live * (.10 * noise(t * .9 - i * .4) + .035 * noise(t * 4.3 + i * 7))], i * 4);
      gl.disable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL); full(2, { uFrame: frame, 'uFlame[0]': fires, uMelt: T.melt, uHow: [breath, live * (.09 * noise(t * 2.1) + .05 * noise(t * 6.3)), min(1, moved * 330)] }); gl.depthFunc(gl.LESS);
      if (ghost > 0 && old) {
        gl.useProgram(P[0]); put(gl, P[0], { uGrow: [1, 1, 1], uAt: at.map((v, i) => i === 1 ? foot - old.lo[1] : v), uGhost: [.79, .62, .36, min(1, ghost / .35) * .85], uSize: [old.lo[1], old.hi[1] - old.lo[1], 0, 0] }); gl.bindVertexArray(old.vao); gl.disable(gl.DEPTH_TEST); gl.enable(gl.STENCIL_TEST); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.colorMask(false, false, false, false); gl.drawElements(TRI, old.fine.length, US, 0);
        gl.colorMask(true, true, true, true); gl.stencilFunc(gl.NOTEQUAL, 1, 255); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); put(gl, P[0], { uLine: [1.3 * s.px, W, H] }); gl.drawElements(TRI, old.fine.length, US, 0); gl.disable(gl.STENCIL_TEST);
      }
    }
    function piece(p, m) {
      const q = STUFF[p.material] || STUFF.paper, mug = /^mug/.test(m.name), r = m.size[0] / 2, [cw, ch] = m.cloth || [1, 1], ro = prod.rough || {};
      gl.bindVertexArray(m.vao);
      put(gl, P[0], { uBare: q[6] || prod.base, uMat: [q[6] ? q[1] : ro.bare ?? q[1], ro.ink ?? q[2], q[6] ? q[3] : prod.mirror ?? q[3], q[6] ? 0 : prod.fuzz ?? q[4]], uKind: [q[0], q[5], cw, /strap/.test(p.part) ? 62 : ch], uPlace: p.print ? T.place : OFF, uPlace2: p.print ? T.place2 : OFF, uCup: [r, mug ? r - .42 : 0, mug ? m.hi[1] : 0, 0], uGhost: [0, 0, 0, 0], 'uS[0]': q[0] === 1 ? F0 : T.strips });
      gl.drawElements(gl.TRIANGLES, p.count * 4, gl.UNSIGNED_SHORT, p.first * 8);
    }

    async function begin() {
      const [things, products] = await Promise.all(['things', 'products'].map(n => file(`${base}/${n}.json`, 'json'))); all = things && (things.things || things); prod = products?.[handle]; kind = prod?.kind; if (!all?.[kind] || !ROOMS[prod.room] || s.dead) return false;
      const light = `${base}/light/${prod.room}`, group = kind.split('-')[0], pic = n => n ? picture(`${base}/prints/${n}.webp`, true) : null; cup = group === 'mug'; lamps = [{ ...ROOMS[prod.room], ...MORE[group]?.[prod.room] }, ROOMS[prod.room === 'candle' ? 'morning' : 'candle']]; lens = LENS[group];
      gl = context(canvas, { alpha: false, antialias: true, stencil: true }); if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return false; gl.getExtension('OES_texture_float_linear');
      const [made, body, ...pics] = await Promise.all([programs(gl, [[THING_V, THING], [SHADE_V, 'void main(){}'], [FULL, BACK], [FULL, FALL]]), load(kind), picture(`${base}/shots/${handle}.webp`), picture(`${base}/places/${handle}.webp`), picture(light + '-soft.webp'), picture(light + '-softer.webp'), pic(prod.print), pic(prod.back)]);
      if (s.dead || !made || !body || !pics.slice(0, 4).every(Boolean) || prod.print && !pics[4] || prod.back && !pics[5]) return false;
      P = made; const G = gl.TEXTURE_2D, FB = gl.FRAMEBUFFER, aniso = gl.getExtension('EXT_texture_filter_anisotropic'), names = ['uSoft', 'uDim', '', 'uShade', 'uInk', 'uMark', 'uEmpty', 'uNow', 'uPlate']; P.forEach((p, i) => i === 1 || units(gl, p, names));
      const dim = pixels(pics[3]).d; T.mean = [0, 1, 2].map(c => { let v = 0; for (let i = c; i < dim.length; i += 4) v += Math.pow(dim[i] / 255, 2.4); return max(1e-5, v * 4 / dim.length); });
      pics.slice(2, 4).forEach((img, i) => texture(s, gl, i, img, { round: true, rgb: true }));
      [8, 6].forEach((unit, i) => { texture(s, gl, unit, pics[i], { mips: true, rgb: true, mirror: true }); gl.generateMipmap(G); }); await breath(); if (s.dead) return false;
      [pics[4], pics[5]].forEach((img, i) => { texture(s, gl, 4 + i, img, { mips: true }); if (!img) gl.texImage2D(G, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.generateMipmap(G); if (aniso) gl.texParameterf(G, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); });
      small = canvas.clientWidth < 700 ? 512 : 1024; [T.fw, T.fh] = small < 1024 ? [320, 400] : [480, 600];
      const now0 = texture(s, gl, 7); gl.texImage2D(G, 0, gl.RGBA16F, T.fw, T.fh, 0, gl.RGBA, gl.HALF_FLOAT, null); T.now = gl.createFramebuffer(); gl.bindFramebuffer(FB, T.now); gl.framebufferTexture2D(FB, gl.COLOR_ATTACHMENT0, G, now0, 0);
      T.shade = gl.createFramebuffer(); T.none = gl.createVertexArray(); const depth = texture(s, gl, 3); gl.texImage2D(G, 0, gl.DEPTH_COMPONENT16, small * 3, small * 2, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null); gl.texParameteri(G, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.bindFramebuffer(FB, T.shade); gl.framebufferTexture2D(FB, gl.DEPTH_ATTACHMENT, G, depth, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      s.bin.push(() => { gl.deleteFramebuffer(T.now); gl.deleteFramebuffer(T.shade); gl.deleteVertexArray(T.none); });
      mesh = home = body; place(); cloth = !!mesh.cloth; flat = /^(poster|sticker)/.test(kind); T.fires = FIRES[prod.room === 'candle' ? group : ''] || []; yaw = aim = side('front');
      if (cup) { let lo = 9, hi = -9; for (let i = 0; i < body.v.length; i += 13) { const x = body.v[i] * cos(yaw) + body.v[i + 2] * sin(yaw); lo = min(lo, x); hi = max(hi, x); } middle = (lo + hi) / 2; } else middle = lens[10] || 0;
      if (s.still) hello = 9; s.gl = gl; s.paint(0); if (first) api.size(first); s.wake(); return true;
    }
    const ready = can() ? begin().catch(() => false) : Promise.resolve(false);
    api.ready = () => ready;
    return api;
  }

  const vigil = (h = new Date().getHours() + new Date().getMinutes() / 60) => h < 6.5 || h >= 18 ? 1 : 0;
  function lightRooms(rooms, { vigil, lamps, asked, calm, dusk }) {
    rooms.forEach(room => {
      const { classList } = room.el, late = !!vigil[room.name] && lamps.has(room.engine), mine = asked.has(room.name);
      classList.toggle('is-chosen', mine);
      if (late === classList.contains('is-vigil')) return;
      classList.toggle('is-vigil', late);
      clearTimeout(room.turn);
      room.turn = setTimeout(() => { classList.toggle('is-late', late); dusk(); }, calm.matches ? 0 : mine ? 260 : 1500);
    });
  }

  // Bind once, and resolve the current model when an interaction begins.
  function gestures(stage, target, turned, rooms, lamps) {
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      for (const { engine } of rooms) {
        if (lamps.has(engine)) engine.pointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
      }
    }, { passive: true });
    addEventListener('scroll', () => {
      for (const { engine, view, near } of rooms) {
        if (!near || !lamps.has(engine)) continue;
        const r = view.getBoundingClientRect();
        engine.scroll((r.top + r.height / 2) / innerHeight - .5);
      }
    }, { passive: true });
    let held;
    const current = () => (held = target());
    const fingers = new Map(), onModel = e => current() && e.target === stage.querySelector('.stage-canvas'), closer = by => held.zoom(held.near = clamp((held.near || 1) * by, .75, 2.6));
    let spread = 0;
    stage.addEventListener('pointerdown', e => {
      if (!onModel(e)) return;
      fingers.set(e.pointerId, e);
      e.target.setPointerCapture(e.pointerId);
      spread = 0;
    });
    stage.addEventListener('pointermove', e => {
      const was = fingers.get(e.pointerId);
      if (!was || held !== target() || !held) return;
      fingers.set(e.pointerId, e);
      if (fingers.size > 1) {
        const [a, b] = [...fingers.values()], apart = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (spread) closer(apart / spread);
        spread = apart;
      } else held.turn((e.clientX - was.clientX) * .009, (e.clientY - was.clientY) * .006);
      turned();
    });
    ['pointerup', 'pointercancel'].forEach(type => stage.addEventListener(type, e => { fingers.delete(e.pointerId); spread = 0; }));
    stage.addEventListener('dblclick', e => { if (onModel(e)) closer(held.near > 1.2 ? 1 / held.near : 1.8); });
    stage.addEventListener('keydown', e => {
      const by = { ArrowLeft: [-.26, 0], ArrowRight: [.26, 0], ArrowUp: [0, -.14], ArrowDown: [0, .14] }[e.key];
      if (!by || !onModel(e)) return;
      e.preventDefault();
      held.turn(...by);
      turned();
    });
  }

  window.scStore3D = { can, vigil, rooms, thing, gestures, lightRooms };
})();
