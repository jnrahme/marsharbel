/* The clothes rack of the store: scRack(canvas, { list, cdn, still, onLost, onReady, onBad }) -> null where WebGL2 is missing or slow.
   Every garment is a cloth made of its own photographs, cut by four shared outlines, and hangs from its hook by three springs.
   at(p) puts garment p in front (a fraction stands between two), turn(i, front), over(x, y), pick(x, y) -> index or -1, enter(), rest(). */
window.scRack = (canvas, { list, cdn, still, onLost, onReady, onBad }) => {
  const { PI, sin, cos, exp, abs, min, max, round, sqrt, tanh, sign } = Math, SOFT = /swiftshader|llvmpipe|softpipe|software|basic render/i;
  const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  let gl;
  try {
    if (navigator.connection?.saveData) return null;
    gl = canvas.getContext('webgl2', { alpha: false, antialias: true, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' });
    const d = gl.getExtension('WEBGL_debug_renderer_info');
    if (SOFT.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) || gl.isContextLost()) return null;
  } catch { return null; }

  // ---- The rack, in units of one photograph's width. The rail is y = 0, the wall stands behind it.
  const SIDE = 1.13, WALL = -.62, DROP = .075, FAR = 3.3, EYE = -.44, LIGHT = [-.24, .58, .78];
  let STEP = .2, OPEN = .425;
  const place = d => STEP * d + OPEN * tanh(1.2 * d), aside = d => -sign(d) * SIDE * ease(.05, .82, abs(d));

  // ---- Shaders
  const HEAD = '#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n';
  const VIEW = `
uniform vec4 uView;uniform vec3 uL;uniform float uCast,uHalf;
vec4 lit(vec3 p){return vec4((p.x-uL.x/uL.z*(p.z-(${WALL})))/uHalf,(p.y-uL.y/uL.z*(p.z-(${WALL}))+.72)/1.02,-p.z/1.1,1);}
vec4 seen(vec3 p){
  if(uCast>.5)return lit(p);
  float w=1.-p.z/${FAR};return vec4(p.x*uView.x,(p.y-(${EYE}))*uView.y+uView.z*w,(-p.z*.6)*w,w);
}`;
  const SHADE = `
uniform sampler2DShadow uShade;uniform vec3 uL;uniform float uHalf;
float turnOf(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))*6.2831853;}
float shade(vec3 p,float soft,float lift){
  vec2 c=vec2((p.x-uL.x/uL.z*(p.z-(${WALL})))/uHalf,(p.y-uL.y/uL.z*(p.z-(${WALL}))+.72)/1.02)*.5+.5;
  if(c.y>1.||c.y<0.)return 1.;
  float z=(-p.z/1.1)*.5+.5-lift,a=turnOf(gl_FragCoord.xy),s=0.;
  for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.),t=float(i)*2.3999632+a;s+=texture(uShade,vec3(c+vec2(cos(t)/uHalf,sin(t)/1.02)*r*soft*.5,z));}
  return s/12.;
}`;
  // uPose place, yaw at the hook, yaw at the hem, seed | uSway lean at the hook, lean at the hem, folds, thickness | uSide 1 the back with the art, -1 the front
  const CLOTH = [VIEW + `
in vec2 q;uniform sampler2D uCut;uniform vec4 uPose,uSway;uniform float uSide;out vec2 vq;out vec3 vp,vn;out float vb;
vec3 cloth(vec2 q){
  float g=1.-textureLod(uCut,q,1.).g,X=(q.x-.5)*uSide,low=smoothstep(.12,1.,q.y);
  // The hook changes direction before the hem. The fold follows the twist down
  // each side of the garment and dies towards the neck.
  float twist=uPose.y-uPose.z,drag=uSway.y-uSway.x;
  float phase=(twist*1.8+drag*5.)*(.3+low);
  float fold=(sin(X*31.+uPose.w+phase)+.7*sin(X*19.-uPose.w*1.7+q.y*2.6-phase*.6)+.4*sin(X*52.+uPose.w*2.3+phase))*uSway.z*low*low;
  vec3 p=vec3(X,-(${DROP}+q.y),uSide*(uSway.w*(1.-g*g)-.0032)+fold);
  p.y+=low*low*(abs(fold)*.35+twist*twist*X*X*.12);
  float t=mix(uPose.y,uPose.z,clamp(pow(q.y,1.25)+.45*abs(X),0.,1.15));
  p=vec3(p.x*cos(t)+p.z*sin(t),p.y,p.z*cos(t)-p.x*sin(t));
  float h=-p.y/1.05,a=mix(uSway.x,uSway.y,max(h*h,smoothstep(.24,.42,abs(X))*.8));
  p.xy=vec2(p.x*cos(a)-p.y*sin(a),p.x*sin(a)+p.y*cos(a));p.x+=uPose.x;return p;
}
void main(){
  vec3 p=cloth(q),u=cloth(q+vec2(.014,0))-p,v=cloth(q+vec2(0,.014))-p;
  vq=q;vp=p;vn=-cross(u,v);vb=q.y;gl_Position=seen(p);
}`, SHADE + `
in vec2 vq;in vec3 vp,vn;in float vb;uniform sampler2D uCut,uPhoto;uniform vec4 uTone;uniform float uCast,uBare;out vec4 o;
void main(){
  float k=texture(uCut,vq).r;
  if(uCast>.5){if(k<.5)discard;o=vec4(1);return;}
  if(k<.74)discard;
  vec3 c=texture(uPhoto,vq,-.6).rgb,n=normalize(vn);c=clamp((c-(1.-k))/max(k,.25),0.,1.);
  if(uBare>.5)c=textureLod(uPhoto,vec2(.5,.82),4.).rgb;
  vec3 eye=normalize(vec3(-vp.x,${EYE}-vp.y,${FAR}-vp.z));
  float in_=step(dot(n,eye),-.12);if(in_>.5&&texture(uCut,vq).g<.07)discard;n*=1.-2.*in_;c*=mix(1.,mix(.86,.45,smoothstep(.1,.45,texture(uCut,vq).g)),in_);
  float key=max(0.,dot(n,uL)*.62+.38),sh=shade(vp+n*.018,.03,.012),flat_=uL.z*.62+.38;
  float light=(.50+.50*key*mix(.3,1.,sh)/flat_);
  float pool=mix(.80,1.,exp(-vp.x*vp.x*.9));
  c*=mix(vec3(.86,.72,.60),vec3(1.),clamp(light*1.02,0.,1.))*min(light,1.13)*mix(pool,1.,uTone.x);
  c*=mix(mix(.50,1.,smoothstep(-.34,.06,vp.z)),1.,uTone.x);
  float rim=pow(1.-clamp(dot(n,eye),0.,1.),2.6);
  c+=vec3(1.,.74,.52)*(rim*(.07+.12*sh)*smoothstep(1.05,.5,vb)+mix(.036,.010,uTone.x))*uTone.y;
  // Raking light on the cloth as an angled sleeve passes the window.
  float grazing=1.-clamp(dot(n,eye),0.,1.);
  float sleeve=smoothstep(.09,.34,abs(vq.x-.5))*smoothstep(.08,.4,vq.y);
  float nap=pow(grazing,1.5)*max(0.,dot(n,uL))*(.22+.78*sleeve);
  c+=vec3(1.,.87,.70)*nap*sh*.20;
  o=vec4(c*uTone.z,1);
}`];
  // uAt place, yaw, lean, drop | uKind 0 brass, 1 cedar | uRun moves the grain with the rack
  const SOLID = [VIEW + `
in vec3 p;in vec3 n;in float m;uniform vec4 uAt;uniform float uRun,uBack;out vec3 vp,vn,vg;out float vm;
vec3 bent(vec3 p){p=vec3(p.x*cos(uAt.y)+p.z*sin(uAt.y),p.y,p.z*cos(uAt.y)-p.x*sin(uAt.y));return vec3(p.x*cos(uAt.z)-p.y*sin(uAt.z),p.x*sin(uAt.z)+p.y*cos(uAt.z),p.z);}
void main(){vg=p+vec3(uRun,0,0);vec3 w=bent(p+vec3(0,-uAt.w,0));w.x+=uAt.x;vp=w;vn=bent(n);vm=m;gl_Position=seen(w);gl_Position.z+=uBack*smoothstep(-.05,-.08,w.y)*gl_Position.w;}`, SHADE + `
in vec3 vp,vn,vg;in float vm;uniform sampler2D uGrain;uniform float uCast;out vec4 o;
void main(){
  if(uCast>.5){o=vec4(1);return;}
  vec3 n=normalize(vn),e=normalize(vec3(-vp.x,${EYE}-vp.y,${FAR}-vp.z)),h=normalize(e+uL);
  float key=max(0.,dot(n,uL)),sh=shade(vp+n*.012,.016,.012),pool=mix(.42,1.,exp(-vp.x*vp.x*.8));vec3 c;
  if(vm>.5){
    vec2 g=vm>1.5?vec2(vg.y*.6,vg.x*7.+vg.z*5.):vec2(vg.x*.6,vg.y*7.+vg.z*5.);
    float r=texture(uGrain,g*vec2(1.,1.3)).r,f=texture(uGrain,g*vec2(5.,2.7)).r;
    c=mix(vec3(.262,.178,.112),vec3(.50,.362,.235),smoothstep(.2,.85,r))*(.88+.24*f);
    c*=.3+.95*key*mix(.35,1.,sh);c+=vec3(1.,.82,.6)*pow(max(0.,dot(n,h)),20.)*.07*sh;
  }else{
    float s=pow(max(0.,dot(n,h)),46.),b=max(0.,-dot(n,uL)*.5+n.x*.35);
    c=vec3(.36,.225,.085)*(.38+.8*key)+vec3(1.,.86,.56)*(s*1.15+pow(max(0.,dot(reflect(-e,n),vec3(.1,.92,.36))),9.)*.55)*mix(.4,1.,sh)+vec3(.5,.22,.07)*b*.5;
  }
  o=vec4(mix(vec3(.09,.071,.055),c*pool,smoothstep(-1.62,-1.1,vp.y)),1);
}`];
  const WALLS = ['in vec2 q;uniform vec4 uPlane;out vec2 w,s;void main(){s=q;w=vec2((q.x*2.-1.)*uPlane.x,uPlane.y-q.y*uPlane.z);gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,.999,1);}', SHADE + `
in vec2 w,s;uniform sampler2D uGrain,uSoft;out vec4 o;
float pane(vec2 p,float half_,float tall,float blur){
  float d=abs(p.x)-half_,y=p.y-tall;if(y>0.){float r=half_*2.1;d=length(vec2(abs(p.x)+r-half_,y))-r;}
  return smoothstep(blur,-blur,d)*smoothstep(-blur,blur,p.y);
}
void main(){
  vec2 g=w;
  float rough=texture(uGrain,g*.34).r*.6+texture(uGrain,g*1.3+.37).r*.28+texture(uGrain,g*4.1).r*.12;
  vec2 c=vec2(w.x*.62,(w.y+.5)*.86);float glow=exp(-dot(c,c)*1.5);
  vec3 base=mix(vec3(.098,.078,.070),vec3(.50,.325,.215),glow)*(.80+.42*rough);
  vec2 p=vec2(g.x-.17*(w.y+.6)+.05,w.y+1.52);float b=.06+.03*rough,win=0.;
  for(int i=-1;i<2;i++){vec2 r=vec2(p.x-float(i)*1.5,p.y);win+=pane(r-vec2(-.40,0),.17,1.16,b)+pane(r,.17,1.36,b)+pane(r-vec2(.40,0),.17,1.16,b);}
  float sh=texture(uSoft,vec2(w.x/uHalf,(w.y+.72)/1.02)*.5+.5).r;
  base+=vec3(.40,.225,.11)*win*(.12+.42*glow)*mix(.3,1.,sh);
  float haze=exp(-pow(abs(w.x+.44*w.y-.04),2.)*5.);
  base+=vec3(.046,.031,.015)*haze*glow*(.32+.68*sh);
  base*=mix(vec3(.38,.33,.31),vec3(1),sh);
  float edge=smoothstep(0.,.2,s.y)*smoothstep(1.,.66,s.y);
  base=mix(mix(vec3(.098,.078,.070),vec3(.09,.071,.051),smoothstep(.7,1.,s.y)),base,edge);
  float d=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  o=vec4(base+d/255.,1);
}`];

  const BLUR = ['in vec2 q;out vec2 s;void main(){s=q;gl_Position=vec4(q*2.-1.,0,1);}', `
in vec2 s;uniform sampler2DShadow uShade;uniform sampler2D uSoft;uniform vec4 uStep;out vec4 o;
void main(){
  float a=0.,n=0.;
  for(int i=-9;i<=9;i++){float f=float(i),k=exp(-f*f/30.);vec2 c=s+uStep.xy*f;a+=k*(uStep.z>.5?texture(uShade,vec3(c,.775)):texture(uSoft,c).r);n+=k;}
  o=vec4(a/n);
}`];

  let dead = false, raf = 0, last = 0, seen_ = false, ready = false, P = {}, M = {}, T = {}, soft, shadow, W = 2, H = 2, box = null, fine = 1, slow = 0, lower = 0, count = 0, was = 0;
  let want = 0, shown = 0, speed = 0, intro = 0, introV = 0, hover = -1, waits = true, awake = 0, unit = 300, railY = 200, half = 2;
  const FINE = 90, shapes = [];
  const items = list.map((g, i) => ({ g, i, hood: g.handle.endsWith('-hoodie'), x: 0, was: null, a: 0, av: 0, b: 0, bv: 0, y: aside(i), yv: 0, h: aside(i), hv: 0, t: 0, tv: 0, front: false, lift: 0, tries: [0, 0], bad: [false, false], seed: (i * 2.399) % 6.28, tilt: sin(i * 4.7 + 1) * .045, swing: g.handle.endsWith('-hoodie') ? [1.1, .36] : [1.36, .31], art: [null, null], asked: [0, 0] }));

  function program([vs, fs]) {
    const p = gl.createProgram();
    [vs, fs].forEach((x, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, HEAD + x); gl.compileShader(s); gl.attachShader(p, s); });
    ['q', 'p', 'n', 'm'].forEach((n, i) => gl.bindAttribLocation(p, n === 'q' ? 0 : i, n)); gl.linkProgram(p); return p;
  }
  const good = p => { if (gl.getProgramParameter(p, gl.LINK_STATUS)) return p; throw Error(gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(p)); };
  function put(p, o) {
    gl.useProgram(p); const at = p.at ||= {};
    for (const k in o) { const v = o[k], l = at[k] === undefined ? at[k] = gl.getUniformLocation(p, k) : at[k]; if (!l) continue; if (v.length) gl[`uniform${v.length}fv`](l, v); else if (k.length > 3 && /^u(Cut|Photo|Grain|Shade|Soft)$/.test(k)) gl.uniform1i(l, v); else gl.uniform1f(l, v); }
  }
  function mesh(data, index, sizes) {
    const vao = gl.createVertexArray(), bin = [gl.createBuffer(), gl.createBuffer()]; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, bin[0]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    const all = sizes.reduce((a, b) => a + b); let at = 0;
    sizes.forEach((n, i) => { const slot = sizes.length === 1 ? 0 : i + 1; gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, n, gl.FLOAT, false, all * 4, at * 4); at += n; });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bin[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, n: index.length, bin };
  }
  const draw = m => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
  function grid(nx, ny) {
    const v = [], t = [];
    for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { v.push(x / nx, y / ny); if (x < nx && y < ny) { const a = y * (nx + 1) + x; t.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } }
    return mesh(v, t, [2]);
  }
  // A tube along points [x, y, z, radius, flatness]; several tubes in one mesh.
  function tubes(all) {
    const v = [], t = [];
    all.forEach(({ path, m, sides = 12 }) => {
      const from = v.length / 7;
      path.forEach((p, i) => {
        const a = path[max(0, i - 1)], b = path[min(path.length - 1, i + 1)]; let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1; d = d.map(x => x / l);
        const s = abs(d[2]) > .9 ? [1, 0, 0] : [0, 0, 1], u = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]], ul = Math.hypot(...u), U = u.map(x => x / ul), V = [d[1] * U[2] - d[2] * U[1], d[2] * U[0] - d[0] * U[2], d[0] * U[1] - d[1] * U[0]], f = p[4] || 1;
        for (let k = 0; k <= sides; k++) { const w = k / sides * 2 * PI, c = cos(w), z = sin(w), n = U.map((x, j) => x * c + V[j] * z / f), nl = Math.hypot(...n); v.push(...U.map((x, j) => p[j] + p[3] * (x * c + V[j] * z * f)), ...n.map(x => x / nl), m); }
        if (i) for (let k = 0; k < sides; k++) { const a0 = from + (i - 1) * (sides + 1) + k, b0 = a0 + sides + 1; t.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
      });
    });
    return mesh(v, t, [3, 3, 1]);
  }
  const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  function texture(unit_, img, { inner = gl.RGBA8, form = gl.RGBA, w, h, mips = true, wrap = gl.CLAMP_TO_EDGE } = {}) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit_); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (img.byteLength) gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, form, gl.UNSIGNED_BYTE, img); else gl.texImage2D(gl.TEXTURE_2D, 0, inner, form, gl.UNSIGNED_BYTE, img);
    const set = (k, v) => gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v); set('WRAP_S', wrap); set('WRAP_T', wrap); set('MAG_FILTER', gl.LINEAR); set('MIN_FILTER', mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D); const any = gl.getExtension('EXT_texture_filter_anisotropic'); if (any && mips) gl.texParameterf(gl.TEXTURE_2D, any.TEXTURE_MAX_ANISOTROPY_EXT, 6);
    return t;
  }
  function cloud(n) { // Soft noise that repeats, for plaster and wood.
    const d = new Uint8Array(n * n), dots = {}; let id = 7; const rnd = () => (id = (id * 16807) % 2147483647) / 2147483647;
    [4, 8, 16, 32, 64].forEach(s => { dots[s] = Float32Array.from({ length: s * s }, rnd); });
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let v = 0, w = .5; for (const s of [4, 8, 16, 32, 64]) { const X = x / n * s, Y = y / n * s, i = X | 0, j = Y | 0, a = ease(0, 1, X - i), b = ease(0, 1, Y - j), at = (p, q) => dots[s][(q % s) * s + p % s]; v += w * mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b); w *= .52; }
      d[y * n + x] = clamp((v / .98 - .5) * 1.7 + .5, 0, 1) * 255;
    }
    return d;
  }
  function bar() {
    const end = STEP * (items.length - 1), left = -.92, right = end + .92, rail = .0205;
    return tubes([{ m: 1, sides: 18, path: curve(24, k => [mix(left, right, k), 0, 0, rail]) }, ...[left, right].flatMap(x => [
      { m: 2, sides: 18, path: [[x, .1, 0, .03], [x, -.7, 0, .03], [x, -2.4, 0, .034]] }, { m: 0, sides: 18, path: [[x, .094, 0, .034], [x, .112, 0, .036], [x, .128, 0, .03], [x, .15, 0, .017], [x, .157, 0, .002]] }, { m: 0, sides: 18, path: [[x - .001, .034, 0, .0325], [x, .03, 0, .0355], [x, -.03, 0, .0355], [x, -.034, 0, .0325]] }]),
      ...[left + .05, right - .05].map(x => ({ m: 0, sides: 18, path: [[x - .014, 0, 0, rail + .004], [x + .014, 0, 0, rail + .004]] }))]);
  }
  // A request ends when the line has been silent for a while, never because it is slow.
  const under = new Set(), asked_ = performance.now(); let heard = asked_, weak = false;
  async function image(url, job = {}) {
    const stop = new AbortController(), parts = []; let quiet; under.add(stop);
    const hear = got => { job.heard = performance.now(); if (got) heard = job.heard; clearTimeout(quiet); quiet = setTimeout(() => stop.abort(), 12000); };
    try {
      hear(false); const r = await fetch(url, { signal: stop.signal }); if (!r.ok) throw Error(url);
      for (const reader = r.body.getReader(); ;) { const { done, value } = await reader.read(); hear(true); if (done) break; parts.push(value); }
      const b = new Blob(parts, { type: r.headers.get('content-type') || '' });
      return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => createImageBitmap(b));
    } finally { clearTimeout(quiet); under.delete(stop); }
  }

  async function build() {
    P = { cloth: program(CLOTH), solid: program(SOLID), wall: program(WALLS), blur: program(BLUR) };
    const ext = gl.getExtension('KHR_parallel_shader_compile'), cuts = Promise.all(['tee-back', 'tee-front', 'hoodie-back', 'hoodie-front'].map(n => image(`/media/store/vespers/cut/${n}.webp`))); cuts.catch(() => {}); // Told below.
    while (ext && Object.values(P).some(p => !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) && !gl.isContextLost()) await new Promise(go => setTimeout(go, 12));
    Object.values(P).forEach(good);
    M.cloth = grid(44, 46); M.shade = grid(18, 22); M.wall = grid(1, 1);
    const R = .036, wire = .0062;
    M.hook = tubes([{ m: 0, sides: 10, path: [...curve(26, k => { const a = PI * (1.12 - 1.42 * k); return [R * cos(a), .004 + R * sin(a), 0, wire * (k < .04 ? .7 : 1)]; }), ...curve(9, k => { const a = -PI * .30; return [mix(R * cos(a), 0, ease(0, 1, k)), mix(.004 + R * sin(a), -.075, k), 0, wire]; }).slice(1), [0, -.2, 0, wire], [0, -.34, 0, wire]] }]);
    M.wood = tubes([{ m: 1, path: curve(30, k => { const x = (k - .5) * .42, e = abs(x) / .21; return [x, -.026 - .185 * Math.pow(e, 1.15) * (e < .12 ? e / .12 : 1) , 0, .0155 - .003 * e, .62]; }) }, { m: 0, sides: 14, path: [[0, -.006, 0, .012], [0, -.022, 0, .0135]] }]);
    T.grain = texture(3, cloud(256), { inner: gl.R8, form: gl.RED, w: 256, h: 256, wrap: gl.REPEAT });
    const lines = await cuts; weak = performance.now() - asked_ > 1500; // On a weak line the photographs come a little smaller.
    T.cut = lines.map((img, i) => {
      const t = texture(1, img, { inner: gl.RG8, form: gl.RG }), c = document.createElement('canvas'), pen = c.getContext('2d', { willReadFrequently: true });
      c.width = c.height = FINE; pen.drawImage(img, 0, 0, FINE, FINE); shapes[i] = pen.getImageData(0, 0, FINE, FINE).data; img.close(); return t;
    });
    const S = innerWidth < 700 ? [1024, 1024] : [2048, 1024], depth = size => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, ...size);
    [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE], ['COMPARE_MODE', gl.COMPARE_REF_TO_TEXTURE], ['COMPARE_FUNC', gl.LEQUAL]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v)); return t; };
    M.rail = bar();
    shadow = { size: S, none: depth([1, 1]), tex: depth(S), fb: gl.createFramebuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow.tex, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    soft = [0, 1].map(() => { const tex = texture(4, new Uint8Array(512 * 256), { inner: gl.R8, form: gl.RED, w: 512, h: 256, mips: false }), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { tex, fb }; });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    Object.values(P).forEach(p => put(p, { uCut: 1, uPhoto: 0, uGrain: 3, uShade: 2, uSoft: 4 }));
  }
  // The photographs come one after another, the nearest first; the plain side only for the garment in front.
  // One that fails is asked for three times, and again when the line returns or its garment comes to the front.
  // A garment never shows bare cloth in place of its print.
  const sizeOf = () => (weak ? 600 : box && box.width * min(devicePixelRatio || 1, 2) < 900 ? 800 : 900), hangs = g => g.art[0] || (g.bad[0] && g.art[1]); let busy = 0, built = false, overdue = false;
  async function fetchNext() {
    if (!built || busy > (weak ? 1 : 2) || dead) return; // Photographs in the cache may be quicker than the card.
    const me = items[round(want)], near = [...items].sort((a, b) => abs(a.i - want) - abs(b.i - want)), other = me && !me.asked[1];
    const g = me?.asked[0] && other && me.front ? me : near.find(g => !g.asked[0]) || (other ? me : near.find(g => g.bad[0] && !g.asked[1])); if (!g) return;
    const side = g.asked[0] ? 1 : 0; let counted = 1; g.asked[side] = 1; busy++;
    const job = {}, done = () => { busy -= counted; counted = 0; }, slow = setInterval(() => { if (counted && performance.now() - job.heard > 3500) { done(); fetchNext(); } }, 1000); // A silent request does not hold up the others.
    const over = () => { if (g.bad[0] && g.art[1] && !g.art[0]) { g.y += (1 - g.t) * PI; g.h += (1 - g.t) * PI; g.t = 1; g.tv = 0; g.front = true; } }; // Hung with its other side out, not turned before your eyes.
    try {
      const img = await image(cdn(g.g.pictures[side], sizeOf()), job);
      if (!dead) { g.art[side] = texture(0, img, { inner: gl.RGB8, form: gl.RGB }); g.tries[side] = 0; if (g.bad[side]) { g.bad[side] = false; onBad?.(g.i, side, false); } else if (!g.lift) over(); if (!g.lift && still()) g.lift = 1; }
      img.close();
    } catch { if (!dead) { if (navigator.onLine === false) g.asked[side] = 0; else if (++g.tries[side] < 3) setTimeout(() => { g.asked[side] = 0; fetchNext(); }, 900 * g.tries[side] ** 2); else { const fresh = !hangs(g); g.lost = performance.now(); if (!g.bad[side]) { g.bad[side] = true; if (fresh) over(); onBad?.(g.i, side, true); } } } }
    clearInterval(slow); done(); if (dead) return; if (navigator.onLine === false) return show(); // It goes on when the line is back.
    show(); wake(); fetchNext();
  }
  // It is shown with the garments near the front, or after a moment with those that came. Drawn before it is shown.
  function show() {
    if (ready || dead) return;
    if (items.some(hangs) && (overdue || items.filter(x => abs(x.i - want) < 2.5).every(x => hangs(x) || x.tries[0]))) { ready = true; step(1 / 60); paint(); onReady?.(); }
    else if (items.every(x => x.bad[0] && x.bad[1])) lose(); // Not one photograph came.
  }
  const again = g => { g.lost = performance.now(); [0, 1].forEach(side => { if (g.bad[side] && g.asked[side]) { g.asked[side] = 0; g.tries[side] = 2; } }); };
  const back = () => { if (dead) return removeEventListener('online', back); items.forEach(again); fetchNext(); fetchNext(); fetchNext(); };
  addEventListener('online', back);
  const lose = () => { if (!dead) { under.forEach(c => c.abort()); dead = true; cancelAnimationFrame(raf); onLost?.(); } };

  // ---- Springs. dt is one small step.
  const spring = (o, x, v, to, hz, damp, dt) => { const w = 2 * PI * hz; o[v] += (w * w * (to - o[x]) - 2 * damp * w * o[v]) * dt; o[x] += o[v] * dt; };
  const faces = g => g.front && g.art[1] ? 1 : 0; // It turns once there is something to show.
  function pose() {
    shown = want; intro = min(1.1, items.length - 1 - want); introV = 0;
    items.forEach(g => { const d = g.i - shown - intro; g.x = g.was = place(d); g.y = g.h = aside(d) + g.tilt * ease(.2, .9, abs(d)) + (g.t % 2) * PI; Object.assign(g, { a: 0, av: 0, b: 0, bv: 0, yv: 0, hv: 0 }); if (hangs(g)) g.lift = 1; });
  }
  function step(dt) {
    const calm = still();
    if (waits && !calm) { pose(); awake -= dt; speed = 0; return; }
    if (calm) { shown = want; intro = introV = 0; } else { shown += (want - shown) * (1 - exp(-34 * dt)); const w = 2 * PI * .42; introV += (-w * w * intro - 1.9 * w * introV) * dt; intro += introV * dt; }
    const p = shown + intro, turning = items.reduce((s, g) => max(s, sin(clamp(g.t, 0, 1) * PI) * (abs(g.i - p) < .8 ? 1 : 0)), 0);
    items.forEach(g => {
      const d = g.i - p, over = hover === g.i && abs(d) > .5 ? 1 : 0, gap = turning * .15 * tanh(d * 2) + (hover >= 0 && hover !== round(p) ? .05 * tanh((g.i - hover) * 2) : 0);
      const x = place(d) + gap; if (g.was === null) g.was = x;
      g.x = calm ? x : g.x === 0 && g.was === x ? x : g.x + (x - g.x) * (1 - exp(-60 * dt)); const vx = calm ? 0 : clamp((g.x - g.was) / dt, -9, 9); g.was = g.x;
      const near = items[g.i - 1], next = items[g.i + 1], push = ((near ? near.a : g.a) + (next ? next.a : g.a) - 2 * g.a) * .22;
      const lean = clamp(vx * .036, -.145, .145) * mix(1, .72, ease(.4, 1.4, abs(d))) + push;
      const to = aside(d) + g.tilt * ease(.2, .9, abs(d)) + over * .34 * sign(d) + (g.t % 2) * PI;
      if (calm) { g.t = faces(g); Object.assign(g, { a: 0, b: 0, av: 0, bv: 0, y: aside(d) + g.t * PI, h: aside(d) + g.t * PI, lift: 1 }); return; }
      spring(g, 't', 'tv', faces(g), .78, .92, dt); spring(g, 'a', 'av', lean, g.swing[0], g.swing[1], dt); spring(g, 'b', 'bv', g.a * 1.12 + lean * .4, g.swing[0] * 1.5, .25, dt);
      spring(g, 'y', 'yv', to, 4.4, .78, dt); spring(g, 'h', 'hv', g.y, 2.3, .38, dt); g.h = clamp(g.h, g.y - .75, g.y + .75);
      if (hangs(g)) g.lift += (1 - g.lift) * (1 - exp(-5 * dt));
    });
    speed = Math.max(speed * exp(-3 * dt), abs(want - shown) + abs(introV) + items.reduce((s, g) => s + (hangs(g) ? 1 - g.lift : 0) + abs(g.av) + abs(g.yv) * .4 + abs(g.hv) * .3 + abs(g.tv), 0) / 6);
    awake -= dt;
  }

  const wood = (g, back = 0) => { put(P.solid, { uAt: [g.x + (1 - g.lift) * .5, mix(g.y, g.h, .12), g.a, g.hood ? .21 : .062], uRun: g.seed, uBack: back }); draw(M.wood); };
  function solids(cast) {
    const p = shown + intro, run = -STEP * p, v = view(cast);
    put(P.solid, { ...v, uAt: [run, 0, 0, 0], uRun: 0, uBack: 0 }); draw(M.rail);
    items.forEach(g => {
      if (abs(g.x) > half + .6 || !hangs(g)) return; const s = ease(.06, .96, abs(g.i - p)), off = (1 - g.lift) * .5;
      put(P.solid, { uAt: [g.x + off, .88 + .4 * s, g.a, 0], uRun: g.seed, uBack: 0 }); draw(M.hook);
      if (cast) wood(g);
    });
  }
  const view = cast => ({ uView: [2 * unit / box.width, 2 * unit / box.height, 1 - 2 * (railY - EYE * unit) / box.height, 0], uL: L, uCast: cast ? 1 : 0, uHalf: half + .75 });
  const LL = Math.hypot(...LIGHT), L = LIGHT.map(x => x / LL);
  function cloths(cast) {
    const p = shown + intro; put(P.cloth, view(cast)); put(P.solid, view(cast));
    [...items].sort((a, b) => abs(a.i - p) - abs(b.i - p)).forEach((g, rank) => {
      if (abs(g.x) > half + .6 || !hangs(g)) return; if (!cast) { gl.depthRange(rank * .07, rank * .07 + .07); wood(g, .014); }
      const near = 1 - ease(.2, 1.2, abs(g.i - p)), stir = min(.015, abs(g.av) * .007 + abs(g.hv) * .002), lift = g.lift;
      put(P.cloth, { uPose: [g.x + (1 - lift) * .5, g.y, g.h, g.seed], uSway: [g.a, g.b, .0016 + stir + (1 - near) * .0035, g.hood ? .052 : .038], uTone: [near, 1 - .55 * near, 1, 0] });
      [0, 1].forEach(side => {
        const facing = cos(mix(g.y, g.h, .5) - Math.atan2(-g.x, FAR)) * (side ? -1 : 1); if (!cast && facing < -.78) return;
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.cut[(g.hood ? 2 : 0) + side]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g.art[side] || g.art[1 - side]);
        put(P.cloth, { uSide: side ? -1 : 1, uBare: g.art[side] ? 0 : 1 }); draw(cast ? M.shade : M.cloth);
      });
    });
  }
  function paint() {
    if (!ready || !box || gl.isContextLost()) return;
    // Finer than a plain screen, so its edges are smooth.
    const px = clamp(devicePixelRatio || 1, 1.5, 2) * fine; W = max(2, round(box.width * px)); H = max(2, round(box.height * px)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, shadow.none);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fb); gl.viewport(0, 0, ...shadow.size); gl.clear(gl.DEPTH_BUFFER_BIT); cloths(true); solids(true);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, shadow.tex); gl.activeTexture(gl.TEXTURE4); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, 512, 256);
    [[.0092 / (half + .75) / 2, 0, 1, 0], [0, .0092 / 1.02 / 2, 0, 0]].forEach((uStep, i) => { gl.bindTexture(gl.TEXTURE_2D, i ? soft[0].tex : soft[1].tex); gl.bindFramebuffer(gl.FRAMEBUFFER, soft[i].fb); put(P.blur, { uStep }); draw(M.wall); });
    gl.bindTexture(gl.TEXTURE_2D, soft[1].tex); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.grain); gl.clearColor(.098, .078, .07, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const k = 1 - WALL / FAR, eye = railY - EYE * unit; // The wall, as far as the eye sees it.
    put(P.wall, { uL: L, uHalf: half + .75, uPlane: [box.width / 2 / unit * k, EYE + eye / unit * k, box.height / unit * k, 0] }); draw(M.wall);
    // Keep the cut fabric opaque. On some WebGL backends coverage or blending
    // leaves only the hangers. The larger drawing buffer smooths the silhouette.
    cloths(false);
    gl.depthRange(.9, 1); solids(false); gl.depthRange(0, 1);
  }
  function frame(t) {
    raf = 0; if (dead || !seen_ || document.hidden || !ready) { last = 0; return; }
    const gap = last ? (t - last) / 1000 : 1 / 60; last = t;
    if (gap < .2) { was += gap; if (++count === 40) { const a = was / count; if (lower && a > lower * .9) { fine /= .84; slow = 9; } lower = 0; if (a > 1 / 45 && fine > .6 && slow < 3) { lower = a; fine *= .84; slow++; } count = was = 0; } }
    let rest = min(gap, .05); while (rest > 1e-4) { const dt = min(rest, 1 / 120); step(dt); rest -= dt; }
    paint();
    if (!still() && (speed > .004 || awake > 0)) raf = requestAnimationFrame(frame);
    else { last = 0; if (fine < 1) { const was_ = fine; fine = 1; paint(); fine = was_; } }
  }
  const wake = (time = 0) => { awake = max(awake, time); if (!raf && ready && seen_ && !dead) raf = requestAnimationFrame(frame); };
  const api = {
    size(rect, unit_, railY_) { box = rect; unit = unit_; railY = railY_; half = rect.width / 2 / unit; const old = STEP; STEP = mix(.155, .205, ease(.65, 1.3, half)); OPEN = mix(.38, .425, ease(.65, 1.3, half)); if (built && !dead && STEP !== old) { gl.deleteVertexArray(M.rail.vao); M.rail.bin.forEach(b => gl.deleteBuffer(b)); M.rail = bar(); }
      if (ready) { speed = max(speed, .01); wake(); } },
    at(p) { if (p === want) return; want = p; if (waits) shown = p; const g = items[round(p)]; if (g?.lost && performance.now() - g.lost > 4000) again(g); fetchNext(); wake(.4); },
    turn(i, front) { items[i].front = front; if (!items[i].asked[1]) fetchNext(); wake(.4); },
    over(x, y) { const i = x === null ? -1 : api.pick(x, y); if (i !== hover) { hover = i; wake(.4); } return i; },
    pick(x, y) { // Back through the eye onto each cloth, the front one first, and there onto its outline.
      if (!ready) return -1;
      const sx = (x - box.width / 2) / unit, sy = (y - railY + EYE * unit) / unit, p = shown + intro;
      return [...items].sort((a, b) => abs(a.i - p) - abs(b.i - p)).find(g => {
        const c = cos(g.y), z = sin(g.y), X = (sx - g.x) / (c - sx * z / FAR), side = c - z * g.x / FAR > 0 ? 0 : 1, Y = sy * (1 + X * z / FAR) - EYE - DROP, u = round(((side ? -X : X) + .5) * FINE), v = round(Y * FINE), shape = shapes[(g.hood ? 2 : 0) + side];
        return hangs(g) && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => u + i >= 0 && v + j >= 0 && u + i < FINE && v + j < FINE && shape[((v + j) * FINE + u + i) * 4] > 127);
      })?.i ?? -1;
    },
    enter() { if (waits && !still()) pose(); waits = false; wake(.4); },
    look(on) { seen_ = on; if (on) { speed = max(speed, .01); wake(1); } else { cancelAnimationFrame(raf); raf = last = 0; } },
    redraw() { speed = max(speed, .01); wake(); },
    destroy() { under.forEach(c => c.abort()); dead = true; cancelAnimationFrame(raf); gl?.getExtension('WEBGL_lose_context')?.loseContext(); },
    get state() { return { ready, fine, drawing: !!raf, shown, items: items.map(g => [g.x, g.y, g.a, !!hangs(g), g.t, g.lift]) }; }
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lose(); });
  build().then(() => {
    if (dead) return; built = true; fetchNext(); fetchNext(); fetchNext();
    setTimeout(() => { overdue = true; show(); }, 1500); setTimeout(function wait() { if (ready || dead) return; if (performance.now() - heard > 8000) lose(); else setTimeout(wait, 1500); }, 10000);
  }).catch(e => { if (!dead) { console.warn('rack', e.message); lose(); } });
  return api;
};
