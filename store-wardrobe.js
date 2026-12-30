/* WebGL2 clothes cut from the page's photographs. The page owns selection and fallback. */
(() => {
  const { PI, sin, cos, exp, abs, min, max, round, floor, sqrt, sign, hypot, atan2 } = Math;
  const calm = window.scMotion?.() || matchMedia('(prefers-reduced-motion: reduce)'), paper = matchMedia('print,(forced-colors:active)'), SOFT = /swiftshader|llvmpipe|softpipe|software|basic render/i;
  const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const unit = v => { const l = hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // All lengths in photograph widths. Thin is translucency, zoom is magnification and aim.
  const KINDS = {
    denim: { top: .202, low: .797, wide: .2, slope: .30, drop: .085, size: 1, shoulder: [.245, .295, .30], thick: 0.024, thin: .02, heavy: .8, zoom: [2.3, .42] },
    crew: { top: .166, low: .834, wide: .2, slope: .34, drop: .085, size: 1, shoulder: [.26, .235, .22], thick: 0.022, thin: .03, heavy: .7, zoom: [2.3, .45] },
    'high-neck': { top: .170, low: .832, wide: .24, slope: .24, drop: .085, size: .94, shoulder: [.302, .245, .50], thick: 0.016, thin: .08, heavy: .5, zoom: [2.4, .39], front: [2.9, .33] },
    pants: { top: .036, low: .965, clips: .115, drop: .1, size: .93, thick: 0.021, thin: .03, heavy: .55, zoom: [1.75, .34] },
    caps: { top: .160, low: .851, hat: true, drop: 0, size: .40, thick: 0, thin: 0, zoom: [1.4, .42] },
    baby: { top: .067, low: .932, wide: .17, slope: .30, drop: .07, size: .80, shoulder: [.214, .137, .36], thick: 0.012, thin: .3, heavy: .32, zoom: [2.5, .34], back: [3.35, .218], medal: [2.32, .256] },
    toddler: { top: .129, low: .869, wide: .21, slope: .27, drop: .075, size: .80, shoulder: [.288, .215, .51], thick: 0.014, thin: .3, heavy: .34, zoom: [2.15, .36], front: [2.85, .31], back: [2.15, .35], medal: [2.15, .37] }
  };

  // ---- The net of one kind of garment, cut from the outline of its photograph.
  const FINE = 128;
  function pixels(img, n) {
    const c = document.createElement('canvas'), pen = c.getContext('2d', { willReadFrequently: true });
    c.width = c.height = n;
    pen.drawImage(img, 0, 0, n, n);
    return pen.getImageData(0, 0, n, n).data;
  }
  function outline(img) {
    const px = pixels(img, FINE), d = new Float32Array(FINE * FINE), F = FINE;
    for (let i = 0; i < F * F; i++) d[i] = px[i * 4 + 3] > 120 ? 99 : 0;
    const via = (i, j, w) => { if (d[j] + w < d[i]) d[i] = d[j] + w; };
    for (let y = 1; y < F - 1; y++) for (let x = 1; x < F - 1; x++) { const i = y * F + x; via(i, i - 1, 1); via(i, i - F, 1); via(i, i - F - 1, 1.414); via(i, i - F + 1, 1.414); }
    for (let y = F - 2; y > 0; y--) for (let x = F - 2; x > 0; x--) { const i = y * F + x; via(i, i + 1, 1); via(i, i + F, 1); via(i, i + F + 1, 1.414); via(i, i + F - 1, 1.414); }
    return d;
  }
  const smooth = d => d.map((v, i) => v ? (v * 4 + (d[i - 1] + d[i + 1] + d[i - FINE] + d[i + FINE]) * 2 + d[i - FINE - 1] + d[i - FINE + 1] + d[i + FINE - 1] + d[i + FINE + 1]) / 16 : 0);
  // Cut in photograph coordinates. Rotate about each shoulder, with a rounded seam
  // between the torso and the free sleeve. The two plies meet at the edge, not at the fold.
  const bell = x => exp(-x * x);
  function drape(k, u, v) {
    const x = abs(u), side = sign(u), t = clamp((v - k.top) / (k.low - k.top), 0, 1);
    let w = x, y = v - k.top, z = 0, loose = 0;
    if (k.clips) {
      const leg = ease(.43, .94, v);
      w -= leg * (.107 + side * .005) * ease(0, .06, x);
      y += .009 * leg - .009 * bell((x - k.clips) / .042) * ease(.24, 0, v);
      z = .022 * bell((x - k.clips - y * .14) / .045) * ease(.42, .04, v)
        + leg * (.018 * side + .023 * bell((w - .094) / .050)) - .009 * bell((v - .89 - u * .08) / .03);
      loose = leg;
    } else {
      const [seam, pivot, bend] = k.shoulder, dy = v - pivot, dx = x - seam;
      loose = ease(-.015, .053, dx) * ease(-.084, .11, dy);
      if (k.thin > .04) loose *= ease(.53, .35, v);
      const a = bend * (1 + side * .055) * loose;
      w = seam + dx * cos(a) - dy * sin(a);
      y += dx * sin(a) + dy * (cos(a) - 1);
      // The sleeve rolls forward as it drops. A shallow valley runs down from the armhole.
      const tuck = dx + .055 + .042 * dy + .011 * sin(7 * v + side);
      z = loose * (.056 + .014 * side + .046 * ease(0, .45, dy))
        + ease(-.08, .14, dy) * (.021 * bell(tuck / .041) - .012 * bell((tuck + .049) / .034))
        + .018 * bell((dx + .08 + .06 * dy) / .045) * bell((dy - .025) / .11);
      w -= (.043 - .026 * k.heavy) * ease(.127, seam, x) * (1 - loose) * ease(.05, .50, t);
      y += .008 * ease(.08, .25, x) * (1 - loose);
    }
    const hem = ease(k.clips ? .58 : .52, .99, t);
    z += hem * (.010 + .015 * (1 - k.heavy)) * (sin(29 * u + 4 * v) + .5 * sin(51 * u - 7 * v));
    y += hem * (.004 * sin(29 * u + 2 * v) + .003 * sin(7 * u));
    return [side * w * k.size, -y * k.size - k.drop, z * k.size, loose];
  }
  function pattern(kind, d, coarse) {
    const k = KINDS[kind], F = FINE; let x0 = F, x1 = 0, y0 = F, y1 = 0;
    for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) if (d[y * F + x]) { x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
    if (x0 >= x1 || y0 >= y1) return null;
    const cell = coarse ? .037 : .031, wide = (x1 - x0 + 1) / F, high = (y1 - y0 + 1) / F, cx = max(6, round(wide / cell)), cy = max(6, round(high / cell)), dx = wide / cx, dy = high / cy;
    const nx = cx + 5, ny = cy + 5, n = nx * ny, u0 = x0 / F - 2 * dx, v0 = y0 / F - 2 * dy; // Two empty rows around it, for the soft curve between the points.
    const at = (i, j) => j * nx + i, open = new Uint8Array(n), live = new Uint8Array(n);
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let hit = 0; const a = max(0, floor((u0 + i * dx) * F)), b = min(F - 1, floor((u0 + (i + 1) * dx) * F)), c = max(0, floor((v0 + j * dy) * F)), e = min(F - 1, floor((v0 + (j + 1) * dy) * F));
      for (let y = c; y <= e; y++) for (let x = a; x <= b; x++) if (d[y * F + x] > .9) hit++;
      if (hit > 1) { open[at(i, j)] = 1; for (const q of [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)]) live[q] = 1; }
    }
    const rest = new Float32Array(n * 2), depth = new Float32Array(n), free = new Float32Array(n), ties = [], seen = new Set(), tie = (a, b, soft) => { const id = min(a, b) * n + max(a, b); if (seen.has(id)) return; seen.add(id); ties.push([a, b, soft]); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const p = at(i, j), [x, y, z, loose] = drape(k, u0 + i * dx - .5, v0 + j * dy);
      rest[2 * p] = x; rest[2 * p + 1] = y; depth[p] = z; free[p] = loose;
    }
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) if (open[at(i, j)]) { const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), e = at(i + 1, j + 1); tie(a, b, 0); tie(a, c, 0); tie(b, e, 0); tie(c, e, 0); tie(a, e, 0); tie(b, c, 0); }

    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (const [p, q] of [[1, 0], [0, 1]]) { const a = at(i, j), m = at(i + p, j + q), b = at(i + 2 * p, j + 2 * q); if (i + 2 * p < nx && j + 2 * q < ny && seen.has(min(a, m) * n + max(a, m)) && seen.has(min(m, b) * n + max(m, b))) ties.push([a, b, 1]); }
    // Where it is held: along the hanger, or by two clips.
    const held = new Float32Array(n);
    for (let i = 0; i < nx; i++) {
      const X = abs(u0 + i * dx - .5), on = k.clips ? abs(X - k.clips) < dx * .8 : X <= k.wide + dx * .3; if (!on) continue;
      for (let j = 0; j < ny; j++) if (live[at(i, j)]) { held[at(i, j)] = 1; held[at(i, j + 1)] = 1; break; }
    }
    const T = ties.length, A = new Uint16Array(T), B = new Uint16Array(T), L = new Float32Array(T), WA = new Float32Array(T), WB = new Float32Array(T);
    ties.forEach(([a, b, soft], t) => {
      const l = hypot(rest[a * 2] - rest[b * 2], rest[a * 2 + 1] - rest[b * 2 + 1], depth[a] - depth[b]), s = soft ? .32 : 1, x = held[a], y = held[b];
      A[t] = a; B[t] = b; L[t] = l * l; WA[t] = x && y ? 0 : x ? 0 : y ? 2 * s : s; WB[t] = x && y ? 0 : y ? 0 : x ? 2 * s : s;
    });
    // Points outside the cloth continue its line, so the edge of a garment stays whole when it swings.
    const ghosts = [], known = Uint8Array.from(live), WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    for (let ring = 0; ring < 2; ring++) {
      const found = [];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!known[at(i, j)]) {
        const pairs = WAYS.map(([p, q]) => [i + p, j + q, i + 2 * p, j + 2 * q]).filter(([a, b, c, e]) => c >= 0 && e >= 0 && c < nx && e < ny && known[at(a, b)] && known[at(c, e)]).slice(0, 3);
        if (pairs.length) { found.push(at(i, j)); for (let k = 0; k < 3; k++) { const [a, b, c, e] = pairs[k % pairs.length]; ghosts.push(at(a, b), at(c, e)); } ghosts.push(at(i, j)); }
      }
      found.forEach(i => { known[i] = 1; });
    }
    const low = new Float32Array(n); for (let i = 0; i < n; i++) low[i] = clamp((-rest[i * 2 + 1] - k.drop) / ((k.low - k.top) * k.size), 0, 1);
    return { nx, ny, n, area: [u0, v0, (nx - 1) * dx, (ny - 1) * dy], rest, depth, free, held, live, low, A, B, L, WA, WB, T, ghosts: Uint16Array.from(ghosts) };
  }

  const MAX = min(innerWidth, innerHeight) < 600 ? 720 : 1080;
  async function picture(src) {
    // Direct visits compile immediately. Slow scenery must not hold the page's load event.
    if (document.readyState !== 'complete') await new Promise(go => addEventListener('load', go, { once: true }));
    const img = new Image(); img.src = src; await img.decode(); return img;
  }
  async function small(img) {
    const n = min(MAX, img.naturalWidth);
    try { return await createImageBitmap(img, { resizeWidth: n, resizeHeight: n, resizeQuality: 'high', premultiplyAlpha: 'premultiply' }); }
    catch { const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').drawImage(img, 0, 0, n, n); return c; }
  }

  window.scWardrobe = (canvas, { garden = false, count, still, covered, onLost, onReady, onPaint }) => {
    let gl;
    try {
      if (navigator.connection?.saveData) return null;
      gl = canvas.getContext('webgl2', { alpha: false, antialias: true, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' });
      const d = /WebKit/.test(navigator.userAgent) && gl.getExtension('WEBGL_debug_renderer_info');
      if (SOFT.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) || gl.isContextLost()) return null;
    } catch { return null; }
    const phone = min(innerWidth, innerHeight) < 600, coarse = phone;

    // ---- The place, in widths of one photograph. The hook of the chosen piece is at 0, 0, 0; the eye stands at EYE before it.
    const PEG = .136, N = count, RING = garden ? .80 : .66, STEP = 2 * PI / N, FLOOR = garden ? -1.12 : -1.024, WALL = -1.62, EYE = 3.6;
    const L = unit(garden ? [.42, .56, .34] : [-.62, .60, .60]), SUN = garden ? [1.16, 1.06, .88] : [1.06, .84, .60], SKY = garden ? [.70, .74, .80] : [.46, .49, .56], GROUND = garden ? [.50, .50, .38] : [.42, .34, .27];

    // Keep neutral lighting on the prints.
    const PURE = garden ? { uSun: [1.10, 1.07, 1.02], uSky: [.56, .58, .62], uGround: [.42, .435, .45] } : { uSun: [.88, .855, .82], uSky: [.51, .53, .57], uGround: [.41, .42, .425] };

    // ---- Shaders
    const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\nfloat rise(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n';
    const COMMON = `
uniform vec4 uCam,uLens;uniform vec4 uLx,uLy,uLz;uniform vec3 uL;uniform float uCast,uTime,uMirror;
vec4 lit(vec3 p){return vec4(dot(uLx,vec4(p,1.)),dot(uLy,vec4(p,1.)),dot(uLz,vec4(p,1.)),1.);}
vec4 seen(vec3 p){if(uCast>.5)return lit(p);if(uMirror>.5)p.y=${(2 * FLOOR).toFixed(3)}-p.y;vec3 q=p-uCam.xyz;float w=-q.z;return vec4(q.x*uLens.x+uLens.z*w,q.y*uLens.y+uLens.w*w,w*1.016807-.201681,w);}
`;
    const LIGHT = COMMON + `
uniform sampler2DShadow uShade;uniform sampler2D uSoft;uniform vec3 uSun,uSky,uGround;uniform vec4 uKeep;uniform float uTitle;
float spin(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))*6.2831853;}
float shade(vec3 p,float soft){
  vec3 c=lit(p).xyz*.5+.5;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.)return 1.;
  float a=spin(gl_FragCoord.xy),s=0.;
  for(int i=0;i<10;i++){float r=sqrt((float(i)+.5)/10.),t=float(i)*2.3999632+a;s+=texture(uShade,vec3(c.xy+vec2(cos(t),sin(t))*r*soft,c.z-.004));}
  return s/10.;
}
vec3 film(vec3 c){c=max(c,0.);c=mix(c,.8+.2*(1.-exp((.8-c)*5.)),step(.8,c));return pow(c,vec3(1./2.2));}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 around(vec3 d,float r){vec3 w=mix(uGround*1.15,uSky*1.9,rise(-.7,.8,d.y));float a=max(0.,dot(d,uL));return w*(.8+.25*sin(d.x*3.+1.)*(1.-r))+uSun*(pow(a,mix(260.,7.,sqrt(r)))*mix(7.,1.1,sqrt(r))+rise(.75,.95,a)*.5);}
float ggx(float h,float r){float a=r*r;a*=a;float q=h*h*(a-1.)+1.;return a/(3.14159*q*q);}
float kept(){
  vec2 g=gl_FragCoord.xy;
  float side=min(g.x-uKeep.x,uKeep.y-g.x);
  return uMirror>.5?1.:rise(0.,uKeep.w,min(max(side,uTitle-g.y),uKeep.z-g.y));
} // Nothing of it lies over the words.
`;
    const CLOTH = [COMMON + `
in vec2 q;uniform sampler2D uPos,uEdge;uniform vec4 uArea;uniform vec4 uForm;out vec2 uv;out vec3 vp,vn;out float ve,vl;
void curve(float t,out vec4 w,out vec4 d){float s=1.-t;w=vec4(s*s*s,3.*t*t*t-6.*t*t+4.,3.*s*s*s-6.*s*s+4.,t*t*t)/6.;d=vec4(-s*s,3.*t*t-4.*t,-3.*s*s+4.*s,t*t)*.5;}
float deep(vec2 u){float g=clamp((texture(uEdge,u).r-.12)/.88,0.,1.);return g*(2.-g);}
void main(){
  ivec2 n=textureSize(uPos,0);vec2 g=vec2(1.5)+q*(vec2(n)-4.);ivec2 i=ivec2(floor(g));vec2 f=g-vec2(i);vec4 wx,dx,wy,dy;curve(f.x,wx,dx);curve(f.y,wy,dy);
  vec3 p=vec3(0),u=p,v=p;
  for(int b=0;b<4;b++)for(int a=0;a<4;a++){vec3 s=texelFetch(uPos,clamp(i+ivec2(a-1,b-1),ivec2(0),n-1),0).xyz;p+=wx[a]*wy[b]*s;u+=dx[a]*wy[b]*s;v+=wx[a]*dy[b]*s;}
  vec2 at=uArea.xy+uArea.zw*g/(vec2(n)-1.),e=vec2(.012,0.);
  float side=uForm.x,T=deep(at);vec3 m=normalize(cross(v,u));
  u=normalize(u);v=normalize(v);
  vec3 nn=normalize(m*side-(u*(deep(at+e.xy)-deep(at-e.xy))+v*(deep(at+e.yx)-deep(at-e.yx)))*uForm.y/.065);
  float roll=rise(.55,.08,abs(dot(m,normalize(uCam.xyz-p))));
  p+=m*side*(uForm.y*T*(1.+.24*roll)+.0006);
  uv=vec2(side>0.?at.x:1.-at.x,at.y);vp=p;vn=nn;ve=T;vl=1.-rise(.11,.24,abs(at.x-.5));
  if(uForm.z==.03&&uForm.w<.6)vl=1.;
  vl*=rise(.09,.22,at.y)*(1.-rise(.53,.73,at.y));gl_Position=seen(p);
}`, LIGHT + `
in vec2 uv;in vec3 vp,vn;in float ve,vl;uniform sampler2D uPhoto,uGrain;uniform vec4 uForm,uTone;uniform vec2 uGrip;uniform vec3 uBare;uniform float uFringe;out vec4 o;
void main(){
  vec4 t=texture(uPhoto,uv,-.7);
  float a=texture(uPhoto,uv).a;
  if(uTone.w>=2.)a=1.;
  float b=clamp((a-.5)/max(fwidth(a)*1.3,.02)+.5,0.,1.);
  vec2 w=uv*uTone.y;float near=rise(.42,.14,max(fwidth(w.x),fwidth(w.y))/6.2832);
  if(uCast>.5){if(a<.5)discard;o=vec4(1);}else{
    float stay=kept()*(1.-uTone.z);if(stay<.004)discard;
    if(uFringe>.5){if(b<=0.||b>=.55)discard;}else if(b<.55)discard;
    vec3 c=uTone.w==1.?uBare:t.rgb/max(t.a,.02);
    if(uTone.w==3.)c=mix(uBare,c,t.a)*(.57+.43*ve);
    if(uTone.w==2.){
      vec2 hole=fract(vec2(vl*112.,uv.y*42.))-.5;
      float vent=.84+.16*rise(.10,.33,length(hole));
      float seam=.81+.19*rise(.001,.012,abs(fract(vl*6.+.5)-.5));
      c=mix(uBare*vent*seam,c,t.a*(1.-rise(.18,.247,abs(vl-.5))));
    }
    vec3 n=normalize(vn),e=normalize(uCam.xyz-vp);float inside=step(dot(n,e),-.02);n*=1.-2.*inside;
    n=normalize(n+vec3(sin(w.x),sin(w.y),0.)*.018*near);
    float nl=dot(n,uL),sh=shade(vp+n*.012,.008),turn=clamp(1.-abs(dot(n,e)),0.,1.);
    vec3 key=uSun*vec3(1.08,1.,.88)*(.25+.75*sh)*max(0.,nl*.78+.2);
    vec3 amb=mix(uGround,uSky,n.y*.5+.5);
    vec3 light=amb+key+uSun*sh*max(0.,-nl)*uForm.z;
    light=mix(light,vec3(.98,.94,.89),.23+.20*rise(.15,1.3,-vp.z));
    float hem=uTone.w==3.?0.:1.-rise(.04,.55,ve);
    vec3 r=c*sqrt(max(light,vec3(.32)))*(1.-.05*hem-.11*inside);
    r+=vec3(1.,.87,.64)*(.023*hem+.045*turn*turn);
    r=mix(r,c,(uTone.w==2.?1.-rise(.10,.19,abs(vl-.5)):vl)*.96*(1.-inside)*rise(.54,.94,abs(dot(n,e)))*rise(-.5,-.04,vp.z));
    if(uTone.w<2.){
      float d=abs(uv.x-.5),h=uv.y-uGrip.x-.022-(d-.09)*uGrip.y;
      r*=1.-.14*rise(.027,.003,abs(h))*rise(.075,.104,d)*rise(.205,.14,d);
    }
    o=vec4(r*uTone.x,(uFringe>.5?b/.55:1.)*stay);
  }
}`];
    // The cap has no cloth to swing: a dome with its brim, made from the front view.
    const HAT = [COMMON + `
in vec2 q;uniform vec4 uAt,uTurn;out vec2 uv;out vec3 vp,vn;out float ve,vl;
// Both panels share the elliptical sweatband. Turn the last rows down over the bound edge.
vec3 hat(vec2 p){
  float x=p.x*2.-1.,b=x*x;
  if(uTurn.w>0.){
    float a=x*3.14159265,h=max(cos(a),0.),y=mix(.178,.647-.086*h*h,p.y*p.y*(1.5-.5*p.y));
    float r=sqrt(max(.000001,1.-pow(clamp((.65-y)/.472,0.,1.),2.78)));
    return vec3(.443*r*sin(a),.5-y+.019*rise(.117,.085,r),.39*r*cos(a)-.20);
  }
  float t=min(1.,(1.-abs(p.y*2.-1.))/.9375),edge=rise(.47,.53,p.y)*rise(1.,.96,abs(x));
  float z=mix(.39*sqrt(1.-.84*b)-.21,.548-.112*b-.147*pow(b,6.),t);
  return vec3(x*(.406+.028*t-.014*t*t),-.056-.074*b-.084*t-.016*edge,z);
}
void main(){
  vec3 a=hat(q),u=hat(q+vec2(.001,0))-a,v=hat(q+vec2(0,.001))-a,n=normalize(cross(v,u)+vec3(0.,1e-12,0.));
  float c=cos(uTurn.x),s=sin(uTurn.x),d=cos(uTurn.y),e=sin(uTurn.y),f=cos(uTurn.z),g=sin(uTurn.z);
  mat3 m=mat3(c,0,-s,0,1,0,s,0,c)*mat3(1,0,0,0,d,e,0,-e,d)*mat3(f,g,0,-g,f,0,0,0,1);
  uv=vec2(a.x+.5,uTurn.w>0.?.5-a.y:.557+.27*a.x*a.x+.247*min(1.,(1.-abs(q.y*2.-1.))/.9375));
  vp=uAt.xyz+m*a*uAt.w;vn=m*n;ve=1.-rise(.47,.53,q.y);vl=uTurn.w>0.?q.x:0.;gl_Position=seen(vp);
}`, CLOTH[1]];
    // uAt place, yaw | uBend lean, size | m: 0 brass, 1 cedar, 2 stone
    const SOLID = [COMMON + `
in vec3 p;in vec3 n;in float m;uniform vec4 uAt;uniform vec3 uBend;out vec3 vp,vn,vg;out float vm;
vec3 bent(vec3 p){float a=uBend.x;p=vec3(p.x*cos(a)-p.y*sin(a),p.x*sin(a)+p.y*cos(a),p.z);a=uAt.w;return vec3(p.x*cos(a)+p.z*sin(a),p.y,p.z*cos(a)-p.x*sin(a));}
void main(){
  vg=p;vm=m;vn=bent(n);vec3 q=p*uBend.y;if(m>2.5){float gust=.006*sin(uTime*1.8+atan(p.x,p.z)*5.)*rise(.13,.02,p.y);q.xz*=1.+gust;q.y+=gust*.65;}vp=uAt.xyz+bent(q);gl_Position=seen(vp);gl_Position.z+=uBend.z*gl_Position.w*rise(-.070,-.084,p.y);}`, LIGHT + `
in vec3 vp,vn,vg;in float vm;uniform sampler2D uGrain;out vec4 o;
void main(){
  float along=length(vg.xz),az=atan(vg.x,vg.z);
  vec2 board=vm>1.5?vec2(vg.y*.4,az*.43):vec2(along*.41,vg.y*4.+az*.3);
  float wood=texture(uGrain,board).r,pore=texture(uGrain,board*vec2(2.,5.)+wood*.22).r;
  float linen=texture(uGrain,vg.xz*6.+vg.y).r;
  vec2 yarn=vec2(az*470.,(along-vg.y)*1170.);
  vec2 weave=sin(yarn+linen*3.)*clamp(1.5-fwidth(yarn)*.45,0.,1.);
  float fibre=texture(uGrain,board*vec2(1.8,11.)+wood*.38).r;
  if(uCast>.5)o=vec4(1);else{
    float stay=kept()*(1.-rise(.2,.93,uCam.w));if(stay<.004)discard;
    vec3 n=normalize(vn),e=normalize(uCam.xyz-vp),h=normalize(e+uL),c;float sh=shade(vp+n*.014,.007),nl=max(0.,dot(n,uL));
    if(vm>2.5){
      n*=1.-2.*step(dot(n,e),0.);
      n=normalize(n+.045*vec3(weave,.55-fibre));
      float g=dot(n,uL),panel=fract(az*2.2281692),edge=min(panel,1.-panel);
      float seam=(.72+.28*rise(.001,.017,edge))*(.88+.12*rise(.0,.23,edge));
      float rim=.112-.026-.044*pow(max(0.,sin(panel*3.14159)),.7);
      seam*=.8+.2*rise(.001,.006,abs(vg.y-rim-.006));
      c=lin(vm>3.5?vec3(.795,.48,.395):vec3(.968,.893,.733))*(.81+.24*linen+.14*fibre+.018*(weave.x+weave.y))*seam;
      c*=uSun*(sh*max(0.,g)*.63+max(0.,-g)*.34+.07)+mix(uGround,uSky,n.y*.5+.5)*.73;
      c*=.76+.24*rise(.045,.19,vg.y);
    }else if(vm>.5){
      c=lin(mix(vec3(.39,.225,.136),vec3(.69,.44,.256),.28+.58*wood+.14*pore)*(.79+.16*pore+.22*fibre));
      c*=uSun*sh*nl*.82+mix(uGround,uSky,n.y*.5+.5)*.81;
      if(vm<1.5)c*=vec3(vm,.94+.06*vm,1.06-.06*vm);
      c+=uSun*sh*nl*ggx(max(0.,dot(n,h)),.71)*.019;
    }else{
      vec3 f0=lin(vec3(.82,.633,.35));
      c=around(reflect(-e,n),.48)*f0*(.38+.26*sh)+uSun*sh*nl*f0*ggx(max(0.,dot(n,h)),.53)*.24;
    }
    o=vec4(film(c),stay);
  }
}`];
    const BEAM = ['in vec2 q;out vec2 s;void main(){s=q;gl_Position=vec4(q*2.-1.,0,1);}', `
in vec2 s;uniform sampler2D uLeaf;uniform float uTime;out vec4 o;
float arch(vec2 p,float w,float h,float b){float d=abs(p.x)-w,y=p.y-h;if(y>0.){float r=w*1.9;d=length(vec2(abs(p.x)+r-w,y))-r;}return rise(b,-b,d)*rise(-b,b,p.y);}
void main(){
  vec2 q=vec2(s.x*7.2-3.6,s.y*2.6-.3);float b=.075,win=arch(q-vec2(-.78,0.),.33,1.35,b)+arch(q,.33,1.75,b)+arch(q-vec2(.78,0.),.33,1.35,b)+arch(q-vec2(-2.7,0.),.34,1.5,b)+arch(q-vec2(2.7,0.),.34,1.5,b);
  vec2 p=q*.8,w=vec2(sin(uTime*.61+p.y*1.7),sin(uTime*.47+p.x*1.3))*.018+vec2(sin(uTime*1.9+p.x*5.),cos(uTime*1.6+p.y*6.))*.004;
  float l=textureLod(uLeaf,p*.36+w+.13,2.2).r,m=textureLod(uLeaf,p*vec2(-.29,.29)+w*1.6+vec2(.46,.31),3.1).r;o=vec4(win*(1.-.86*l)*(1.-.6*m));
}`], SHAFT = ['in vec2 q;out vec2 s;void main(){s=q;gl_Position=vec4(q*2.-1.,0,1);}', LIGHT + `
in vec2 s;uniform sampler2D uBeam,uGrain;out vec4 o;
void main(){ // r: before the stand, g: between stand and wall
  vec2 k=s*2.-1.;vec3 d=vec3((k.x-uLens.z)/uLens.x,(k.y-uLens.w)/uLens.y,-1.),c=uCam.xyz;float end=min((${WALL.toFixed(3)}-c.z)/d.z,d.y<-.0001?(${FLOOR.toFixed(3)}-c.y)/d.y:1e9),mid=min(end,c.z+${RING.toFixed(3)}*.5),j=spin(gl_FragCoord.xy)/6.2831853,from=max(.2,c.z-1.25);vec2 sum=vec2(0.);
  for(int i=0;i<16;i++){float t=mix(from,end,(float(i)+j)/16.);vec3 p=c+d*t,w=p+uL*((1.9-p.z)/uL.z);vec2 q=w.xy-vec2(-3.50,1.98),m=lit(p).xy*.5+.5;
    float a=texture(uBeam,vec2((q.x+3.6)/7.2,(q.y+.3)/2.6)).r,air=.45+1.1*texture(uGrain,p.xy*.35+vec2(uTime*.011,-uTime*.017)+p.z*.2).r;float dark=texture(uShade,vec3(m,lit(p).z*.5+.5-.004));sum+=vec2(t<mid?1.:0.,t<mid?0.:1.)*a*air*dark;}
  o=vec4(sum*(end-from)/16.,0.,1.);
}`];
    const ROOM = ['in vec2 q;out vec2 s;void main(){s=q;gl_Position=vec4(q*2.-1.,.9999,1);}', garden ? LIGHT + `
in vec2 s;uniform sampler2D uStone,uGrain;uniform vec4 uBox;out vec4 o;
vec3 plate(vec2 u){return texture(uStone,vec2(u.x,1.-u.y)).rgb;}
void main(){
  float A=uBox.z,B=uBox.w;vec2 k=(A>B?vec2(1.,B/A):vec2(A/B,1.))*.955,u=clamp(vec2(.5,.42),k*.5+.014,1.-k*.5-.014)+(s-.5)*k;
  // Place the grass line behind the foot, including when the panel extends the canvas.
  u.y=(B>1.?.034:.117)+(s.y-uBox.y)*max(.71,.94*B/A);
  float turf=rise(.063,.014,u.y);
  u+=vec2(.011*sin(uTime*.16)-uCam.x*.02,.004*sin(uTime*.21));
  float low=rise(.30,.02,s.y),high=rise(.60,.80,u.y);
  u.x+=low*(.0032*sin(uTime*1.6+u.x*34.+u.y*21.)+.0016*sin(uTime*3.1+u.x*88.));
  vec3 c=plate(u);
  float leaf=rise(.05,-.04,c.b-c.g)*rise(.55,.72,u.y);u+=leaf*vec2(.0030*sin(uTime*1.1+u.y*17.),.0022*sin(uTime*1.4+u.x*19.));
  float f=fract(uTime*.015),g=fract(uTime*.015+.5);vec2 v=vec2(.052,0.);
  vec3 sky=mix(plate(u+v*(f-.5)),plate(u+v*(g-.5)),abs(1.-2.*f));c=mix(plate(u),sky,high*(1.-leaf)*rise(-.02,.05,c.b-c.r+.05));
  vec2 grass=vec2(.53+.42*u.x,.042+.028*sin(18.*u.y+u.x*2.));
  c=mix(c,textureLod(uStone,vec2(grass.x,1.-grass.y),2.5).rgb,turf);
  float haze=rise(.09,.35,u.y)*(1.-rise(.49,.72,u.y));
  c=mix(c,vec3(.93,.89,.82),haze*.25);
  // Sun from the upper right, and the shade of the merry-go-round on the grass.
  vec2 q=(s-vec2(.93,1.08))*vec2(A,1.);float ray=texture(uGrain,vec2(atan(q.x,-q.y)*.55+uTime*.004,.3)).r*texture(uGrain,vec2(atan(q.x,-q.y)*1.3-uTime*.006,.7)).r;
  c+=vec3(1.,.90,.66)*rise(.18,.55,ray)*rise(1.9,.1,length(q))*.065;
  c-=max(c-.84,0.)*.42;
  vec2 e=s*2.-1.;vec3 d=vec3((e.x-uLens.z)/uLens.x,(e.y-uLens.w)/uLens.y,-1.);
  if(d.y<-.01){float t=(${FLOOR.toFixed(3)}-uCam.y)/d.y;vec3 p=uCam.xyz+d*t;float h=textureLod(uSoft,lit(p).xy*.5+.5,4.6).r;float foot=length(p.xz-vec2(0.,-.8));
    c*=1.-(.36*h*rise(-1.75,-1.1,p.z)+.34*rise(.24,.06,foot))*vec3(1.,.96,.86);}
  o=vec4(c+(spin(gl_FragCoord.xy)/6.2831853-.5)/255.,1);
}` : LIGHT + `
in vec2 s;uniform sampler2D uStone,uFloor,uBeam,uGrain,uHaze,uGlass;uniform vec4 uBox;uniform float uFeet;out vec4 o;
bool low;vec4 rock(vec2 t,float lod){vec3 c=low?textureLod(uFloor,t,lod).rgb:textureLod(uStone,t,lod).rgb;return vec4(c,dot(c,vec3(.34,.5,.16)));}
void main(){
  vec2 k=s*2.-1.;vec3 d=vec3((k.x-uLens.z)/uLens.x,(k.y-uLens.w)/uLens.y,-1.),c=uCam.xyz;
  float tw=(${WALL.toFixed(3)}-c.z)/d.z,tf=d.y<-.0001?(${FLOOR.toFixed(3)}-c.y)/d.y:1e9;low=tf<tw;vec3 p=c+d*min(tw,tf);
  vec2 g=low?vec2(p.x*.9+.3,p.z*.9):p.xy;float sc=low?.23:.215;vec2 t=g*sc+.5;
  t.y=-t.y;float lod=max(0.,log2(1024.*sc*(low?length(p-c)/max(.05,-d.y/length(d))*.55:length(p-c))*uBox.w*2./uLens.y)),e=.0012;vec4 a=rock(t,lod);vec2 r=vec2(rock(t+vec2(e,0),lod).a-rock(t-vec2(e,0),lod).a,rock(t-vec2(0,e),lod).a-rock(t+vec2(0,e),lod).a); // A wall and a floor of limestone.
  vec3 n=low?normalize(vec3(-r.x*1.6,1.,-r.y*1.6)):normalize(vec3(-r.x*2.6,-r.y*2.6,1.)),alb=lin(a.rgb)*(low?vec3(1.02,1.,.99):vec3(1.04,1.03,1.02));
  // The window: seen from the wall along the light.
  vec3 w=p+uL*((1.9-p.z)/uL.z);vec2 q=w.xy-vec2(-3.50,1.98);float sun=texture(uBeam,vec2((q.x+3.6)/7.2,(q.y+.3)/2.6)).r;
  vec2 m=lit(p).xy*.5+.5;float far=low?mix(1.,3.2,clamp((-p.z-.2)*.6,0.,1.)):3.4;
  float hid=0.;for(int i=0;i<8;i++){float t=float(i)*2.3999632+spin(gl_FragCoord.xy);hid+=textureLod(uSoft,m+vec2(cos(t),sin(t))*sqrt((float(i)+.5)/8.)*far*.0055,far*.7).r;}hid/=8.;
  float nl=max(0.,dot(n,uL)),room=low?.88:mix(.80,1.,rise(-1.2,.9,p.y));
  float corner=low?rise(${WALL.toFixed(3)}-.02,${WALL.toFixed(3)}+.55,p.z):rise(${FLOOR.toFixed(3)}-.02,${FLOOR.toFixed(3)}+.42,p.y);room*=mix(.80,1.,corner);
  // What stands near keeps a little of the sky from the stone.
  room*=1.-.34*hid*(low?1.:.55);
  vec3 lightOn=vec3(1.10,.80,.50)*.86*sun*(1.-hid)*nl;
  vec3 col=alb*(lightOn+vec3(.87,.83,.81)*room*(low?1.:.95+.05*n.y));
  if(low){ // Grazing reflection on polished stone.
    vec3 e=normalize(c-p);float fr=.05+.95*pow(1.-max(0.,e.y),4.),rub=rise(.45,.72,a.a),away=clamp(length(p.xz-vec2(0.,-.66))*.5,0.,1.);vec2 g0=gl_FragCoord.xy*uBox.yw+r*vec2(.05,.10);vec4 z=vec4(0.);
    for(int i=0;i<10;i++){float t=float(i)*2.3999632+spin(gl_FragCoord.xy);z+=texture(uGlass,g0+vec2(cos(t)*.35,sin(t))*sqrt((float(i)+.5)/10.)*(.006+.020*away));}z/=10.;
    col=mix(col,z.rgb/max(z.a,.01),z.a*clamp(fr*1.9,0.,.62)*rub*(1.-.5*sun));
    vec2 hub=p.xz+vec2(0.,.66);
    float x=cos(uFeet),y=sin(uFeet);
    float foot=length(abs(mat2(x,y,-y,x)*hub)-.22627);
    col*=1.-.55*rise(.045,.009,foot)-.24*rise(.105,.02,foot)-.52*rise(.12,.043,length(hub));
  }
  col+=vec3(1.,.80,.52)*texture(uHaze,s).g*.115;
  float v=length((s-vec2(uBox.x,.55))*vec2(uBox.z,1.));col*=1.-.12*rise(.55,1.25,v);
  o=vec4(film(col)+(spin(gl_FragCoord.xy)/6.2831853-.5)/255.,1);
}`];
    const ADD = ['in vec2 q;out vec2 s;void main(){s=q;gl_Position=vec4(q*2.-1.,0,1);}', 'in vec2 s;uniform sampler2D uHaze;out vec4 o;void main(){o=vec4(vec3(1.,.78,.48)*texture(uHaze,s).r*.12,0.);}'];
    // Seed packs position, depth, height and plant. Kind 4 isolates one real poppy and its bud.
    const FLORA = [COMMON + `
in vec2 q;in vec4 seed;uniform vec4 uSpan;uniform float uGust,uDark,uCard;out vec2 uv;out float lod,root,pale,single;out vec3 at;
void main(){
  single=step(4.,seed.w);
  float kind=mod(floor(seed.w),4.),side=fract(seed.w)>.5?-1.:1.,t=q.y,deep=uSpan.z-seed.y,X=mix(uSpan.x,uSpan.y,seed.x)*deep,h=seed.z*mix(1.,.62,step(uCard,seed.x))*mix(1.,mix(.42,1.,rise(.30,.72,abs(X))),rise(-.7,.1,seed.y)); // Low before the piece in front and behind the words.
  float wave=(uGust-(X+2.4)/2.1)/.62,wind=.42*(.65+.35*sin(uTime*.9+X*1.3))+2.1*exp(-wave*wave),bend=t*t*(.085*wind+.03*sin(uTime*1.7+X*5.+seed.y*9.)),shake=t*(.4+.5*wind)*.010*sin(uTime*6.1+q.x*9.+X*31.);
  float turn=.78*sin(seed.x*72.);
  vec3 foot=vec3(X,${FLOOR.toFixed(3)}-.012,seed.y);
  vec3 across=vec3(cos(turn),0.,sin(turn))*(q.x-(kind>2.5?.32:.49))*side;
  vec3 p=foot+(across+vec3(bend+shake,t*(1.-1.6*bend*bend),0.))*h;
  if(uDark>.5)p=vec3(p.x,foot.y+.006,p.z)-vec3(uL.x,0.,uL.z)/uL.y*t*h*.8;
  uv=(vec2(mod(kind,2.),floor(kind*.5))+vec2(q.x,1.-t))*.5;gl_Position=seen(p);at=p;root=t;
  lod=max(0.,log2(352./(h*uLens.y*.5*uSpan.w/gl_Position.w)))+clamp((seed.y-.25)*2.6,0.,2.4)+(uDark>.5?1.6:1.1)+rise(-.5,.85,seed.y)*1.35;pale=rise(-.6,-2.6,seed.y)*.34+.04*(1.+turn);
}`, LIGHT + `
in vec2 uv;in float lod,root,pale,single;in vec3 at;uniform sampler2D uFlora;uniform float uDark,uFresh;out vec4 o;
void main(){
  vec4 k=textureLod(uFlora,uv,lod);
  float edge=.49-.10*rise(.07,.48,root)+.10*rise(.67,.8,root);
  k*=1.-single*rise(edge-.04,edge+.01,uv.x*2.);
  vec2 g=gl_FragCoord.xy;float stay=clamp((uKeep.z-g.y)/uKeep.w,0.,1.)*uFresh*rise(0.,.15,root);if(k.a*stay<.01)discard;
  if(uDark>.5){o=vec4(0.,0.,0.,k.a*stay*.26);}else{
  float sh=shade(at+vec3(0.,.02,0.),.012);vec3 c=lin(k.rgb/k.a)*mix(vec3(.42,.46,.50),vec3(1.12,1.05,.92),sh)*mix(.46,1.,rise(0.,.42,root));c=mix(c,vec3(.62,.66,.68),pale);
  c=mix(c,vec3(dot(c,vec3(.38,.46,.16))),.10+.09*sin(at.x*17.));
  o=vec4(pow(max(c,0.),vec3(1./2.2))*k.a,k.a)*stay;}
}`];
    // Butterflies
    const FLY = [COMMON + `
in vec2 q;in vec4 seed;uniform vec4 uSpan;out vec2 w;out float tone,near_;
void main(){float n=floor(seed.w*7.),T=uTime*(.55+.12*n)+n*17.,rest=rise(.55,.95,sin(T*.31+n*2.));vec3 c=vec3(mix(uSpan.x,uSpan.y,.16+.30*n+.10*sin(T*.37+n))*3.2+.16*sin(T*.9)+.07*sin(T*2.3),-.74+.13*n+.17*sin(T*.63)+.05*sin(T*1.9)-.10*rest,.42-.22*n+.26*sin(T*.29));
  float fold=mix(.25+1.05*abs(sin(uTime*(15.+n)+n)),1.25+.12*sin(uTime*2.),rest),head=T*.5+1.4*sin(T*.45),r=.043;vec2 e=q*2.-1.;w=vec2(abs(e.x),e.y);
  vec3 p=vec3(e.x*cos(fold),abs(e.x)*sin(fold)+.10*e.y,-e.y)*r;p=vec3(p.x*cos(head)+p.z*sin(head),p.y+p.z*.35,p.z*cos(head)-p.x*sin(head));tone=n;near_=sin(fold);gl_Position=seen(c+p);}`, `
in vec2 w;in float tone,near_;uniform vec4 uKeep;uniform float uFresh;out vec4 o;
void main(){vec2 a=(w-vec2(.50,.34))*vec2(1.,1.25),b=(w-vec2(.36,-.36))*vec2(1.2,1.15);float up=rise(.50,.44,length(a)*(1.+.35*(a.y-a.x))),low=rise(.40,.35,length(b)),body=rise(.075,.045,w.x)*rise(.62,.50,abs(w.y+.04)),wing=max(up,low);
  float edge=rise(.36,.47,length(a)*(1.+.35*(a.y-a.x))),spot=rise(.075,.05,length(w-vec2(.55,.30)));vec3 c=tone<.5?vec3(.99,.96,.88):tone<1.5?vec3(.98,.86,.47):vec3(.80,.87,.98);c=mix(c,c*vec3(.45,.40,.38),max(edge*up*.55,spot*.7))*(.72+.28*near_);c=mix(c,vec3(.17,.13,.10),body);
  float k=max(wing*.96,body)*uFresh*clamp((uKeep.z-gl_FragCoord.y)/uKeep.w,0.,1.);o=vec4(c*k,k);}`];
    const MOTE = [COMMON + `
in vec2 q;in vec4 seed;uniform vec4 uBox;out float a;out vec2 c;
void main(){vec3 p=vec3(seed.x*3.4-1.7,seed.y*2.1-1.5,seed.z*1.9-1.1);float t=uTime*(.035+.05*seed.w);p.y=mod(p.y+t+1.5,2.1)-1.5;p.x+=.12*sin(t*5.+seed.w*40.);p.z+=.10*cos(t*4.+seed.x*30.);
vec4 g=seen(p);a=(.5+.5*sin(uTime*(.7+seed.z)+seed.w*50.))*rise(-1.5,-1.1,p.y)*rise(.6,.2,p.y);c=q*2.-1.;float r=(.0035+.006*seed.w*seed.w);g.xy+=c*r*vec2(uLens.x,uLens.y);gl_Position=g;}`, `
in float a;in vec2 c;uniform vec3 uSun;out vec4 o;void main(){float r=max(0.,1.-dot(c,c));o=vec4(uSun*r*r*a*.55,0.);}`];

    let dead = false, raf = 0, last = 0, seen_ = false, ready = false, P = {}, M = {}, T = {}, cast, box = null, frame_ = { x: 0, y: 0, w: 300, h: 300 }, keep = [0, 1e5, 1e5, 1], words = { left: 0, right: 1e5, top: 0 }, fine = 1, busy = false, tick = 0, was = 0, time = 0, awake = 0, gust = -9, blow = .6;
    const cam = { x: 0, y: -.42, z: EYE, vx: 0, vy: 0, vz: 0 }, go = { x: 0, y: -.42, z: EYE }; let detail, near = 0, F = 1000, fresh = 0, far_ = EYE, turnAt = 0, turnV = 0, want = 0, waits = true, apart = 0;
    const items = Array.from({ length: N }, (_, i) => ({ i, kind: null, key: '', art: [null, null], net: null, yaw: 0, spin: 0, spinV: 0, lean: 0, leanV: 0, face: 0, swap: 0, lift: 0, hx: 0, hy: 0, hz: 0, dip: 0, dipV: 0, fade: 0, seed: i * 2.399 }));

    const ahead = () => ((round(want) % N) + N) % N;

    // ---- Small helpers for the card
    function program([vs, fs]) {
      const p = gl.createProgram();
      [vs, fs].forEach((x, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, HEAD + x); gl.compileShader(s); gl.attachShader(p, s); });
      ['q', 'p', 'n', 'm', 'seed'].forEach((n, i) => gl.bindAttribLocation(p, i ? i : 0, n)); gl.linkProgram(p); return p;
    }
    const good = p => { if (gl.getProgramParameter(p, gl.LINK_STATUS)) return p; throw Error(gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(p)); };
    const UNIT = { uPhoto: 0, uEdge: 1, uShade: 2, uGrain: 3, uSoft: 4, uPos: 5, uStone: 6, uLeaf: 7, uBeam: 9, uHaze: 10, uGlass: 11, uFlora: 12, uFloor: 13 };
    function put(p, o) {
      gl.useProgram(p); const at = p.at ||= {};
      for (const k in o) { const v = o[k], l = at[k] === undefined ? at[k] = gl.getUniformLocation(p, k) : at[k]; if (!l) continue; if (v.length) gl[`uniform${v.length}fv`](l, v); else if (k in UNIT) gl.uniform1i(l, v); else gl.uniform1f(l, v); }
    }
    function mesh(data, index, sizes) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      const all = sizes.reduce((a, b) => a + b); let at = 0;
      sizes.forEach((n, i) => { const slot = sizes.length === 1 ? 0 : i + 1; gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, n, gl.FLOAT, false, all * 4, at * 4); at += n; });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW); gl.bindVertexArray(null);
      return { vao, n: index.length };
    }
    const draw = (m, times) => { gl.bindVertexArray(m.vao); if (times) gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, times); else gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
    function grid(nx, ny) {
      const v = [], t = [];
      for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { v.push(x / nx, y / ny); if (x < nx && y < ny) { const a = y * (nx + 1) + x; t.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } }
      return mesh(v, t, [2]);
    }
    // Tubes along points [x, y, z, radius, flatness]; several in one mesh.
    function tubes(all) {
      const v = [], t = [];
      all.forEach(({ path, m, sides = 12 }) => {
        const from = v.length / 7;
        path.forEach((p, i) => {
          const a = path[max(0, i - 1)], b = path[min(path.length - 1, i + 1)], d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
          const U = unit(cross(d, abs(d[1]) > .85 ? [0, 0, 1] : [0, 1, 0])), V = cross(d, U), f = p[4] || 1;
          for (let k = 0; k <= sides; k++) { const w = k / sides * 2 * PI, c = cos(w), z = sin(w), n = unit(U.map((x, j) => x * c / f + V[j] * z)); v.push(...U.map((x, j) => p[j] + p[3] * (x * c * f + V[j] * z)), ...n, m); }
          if (i) for (let k = 0; k < sides; k++) { const a0 = from + (i - 1) * (sides + 1) + k, b0 = a0 + sides + 1; t.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
        });
      });
      return mesh(v, t, [3, 3, 1]);
    }
    const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
    function texture(slot, img, { inner = gl.RGBA8, form = gl.RGBA, w, h, mips = true, wrap = gl.CLAMP_TO_EDGE, type = gl.UNSIGNED_BYTE, near = false } = {}) {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (img === null || img.byteLength !== undefined) gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, form, type, img); else gl.texImage2D(gl.TEXTURE_2D, 0, inner, form, type, img);
      const set = (k, v) => gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v); set('WRAP_S', wrap); set('WRAP_T', wrap); set('MAG_FILTER', near ? gl.NEAREST : gl.LINEAR); set('MIN_FILTER', near ? gl.NEAREST : mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (mips) { gl.generateMipmap(gl.TEXTURE_2D); const any = gl.getExtension('EXT_texture_filter_anisotropic'); if (any) gl.texParameterf(gl.TEXTURE_2D, any.TEXTURE_MAX_ANISOTROPY_EXT, 6); }
      return t;
    }
    function cloud(n) { // Soft noise that repeats, for stone, wood and thread.
      const d = new Uint8Array(n * n), dots = {}; let id = 7; const rnd = () => (id = (id * 16807) % 2147483647) / 2147483647;
      [4, 8, 16, 32, 64].forEach(s => { dots[s] = Float32Array.from({ length: s * s }, rnd); });
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        let v = 0, w = .5; for (const s of [4, 8, 16, 32, 64]) { const X = x / n * s, Y = y / n * s, i = X | 0, j = Y | 0, a = ease(0, 1, X - i), b = ease(0, 1, Y - j), at = (p, q) => dots[s][(q % s) * s + p % s]; v += w * mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b); w *= .52; }
        d[y * n + x] = clamp((v / .98 - .5) * 1.7 + .5, 0, 1) * 255;
      }
      return d;
    }
    function leaves() { // Boughs of a cedar: flat fans of needles. Only their shadow is ever seen.
      const n = 512, c = document.createElement('canvas'), pen = c.getContext('2d'); c.width = c.height = n; pen.fillStyle = '#000'; pen.fillRect(0, 0, n, n); pen.lineCap = 'round';
      let id = 11; const rnd = () => (id = (id * 16807) % 2147483647) / 2147483647;
      const bough = (x, y, a, long, w) => {
        for (let k = 0; k < long; k++) {
          const nx = x + cos(a) * 9, ny = y + sin(a) * 9; for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) { pen.strokeStyle = '#fff'; pen.lineWidth = max(1, w * (1 - k / long)); pen.beginPath(); pen.moveTo(x + ox, y + oy); pen.lineTo(nx + ox, ny + oy); pen.stroke(); pen.lineWidth = 1.7;
            for (let j = 0; j < 9; j++) { const b = a + (rnd() - .5) * 3.4, l = 8 + 13 * rnd(); pen.beginPath(); pen.moveTo(x + ox, y + oy); pen.lineTo(x + ox + cos(b) * l, y + oy + sin(b) * l * .7); pen.stroke(); } }
          x = nx; y = ny; a += (rnd() - .5) * .22; if (w > 3 && rnd() < .3) bough(x, y, a + (rnd() < .5 ? -1 : 1) * (.5 + .5 * rnd()), long * .42 | 0, w * .5);
        }
      };
      for (let i = 0; i < 6; i++) bough(n * rnd(), n * (i + .5) / 6, .16 + (rnd() - .5) * .5, 24, 7);
      return c;
    }

    const over = () => { if (dead) throw Error('over'); };
    async function build() {
      over(); const ext = gl.getExtension('KHR_parallel_shader_compile'); // Before the first program: only then does the card compile beside the page.
      const plates = Promise.all((garden ? [`garden/garden-${box.width > box.height ? 'wide' : 'tall'}`] : ['room/wall', 'room/floor']).map(n => picture(`/media/store/${n}.webp`))); plates.catch(() => {});
      P = { cloth: program(CLOTH), hat: program(HAT), solid: program(SOLID), room: program(ROOM), mote: program(MOTE), ...(garden ? { flora: program(FLORA), fly: program(FLY) } : { beam: program(BEAM), shaft: program(SHAFT), add: program(ADD) }) };
      if (!ext) {
        const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        await new Promise(go => setTimeout(go, 190));
        while (fence && !dead && !gl.isContextLost() && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise(go => setTimeout(go, 16));
        if (fence) gl.deleteSync(fence);
      }
      while (ext && Object.values(P).some(p => !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) && !gl.isContextLost()) await new Promise(go => setTimeout(go, 12)); over();
      Object.values(P).forEach(p => put(good(p), UNIT));
      M.cloth = phone ? grid(44, 46) : grid(72, 74); M.shade = grid(26, 28); M.hat = grid(92, 64); M.page = grid(1, 1);
      M.hook = [-1, 0, 1].map(bend => {
        const R = .028 + .003 * bend, wire = .0037;
        return tubes([{ m: 0, sides: 10, path: [
          ...curve(26, k => { const a = PI * mix(1.12 + bend * .075, -.3, k); return [R * cos(a), -R + .003 + R * sin(a), 0, wire * (k < .04 ? .7 : 1)]; }),
          ...curve(9, k => { const a = -PI * .30; return [mix(R * cos(a), 0, ease(0, 1, k)), mix(-R + .003 + R * sin(a), -.105, k), 0, wire]; }).slice(1)
        ] }]);
      });
      const arm = (wide, slope) => ({ m: 1, sides: 14, path: curve(34, k => { const x = (k - .5) * 2 * wide, e = abs(x) / wide; return [x, -.106 - wide * slope * 2 * .52 * Math.pow(e, 1.25) * (e < .1 ? e / .1 : 1), 0, .0140 - .0045 * e, .62]; }) });
      for (const k in KINDS) { const g = KINDS[k]; if (g.wide) M[k] = tubes([arm(g.wide + .012, g.slope), { m: 0, sides: 12, path: [[0, -.076, 0, .011], [0, -.092, 0, .0125]] }]); }
      const c = KINDS.pants.clips;
      M.pants = tubes([{ m: 1, sides: 14, path: curve(16, k => [(k - .5) * .37, -.092, 0, .0105 * (abs(k - .5) > .47 ? .86 : 1)]) }, ...[-c, c].flatMap(x => [{ m: 0, sides: 10, path: [[x - .0135, -.092, 0, .0128], [x + .0135, -.092, 0, .0128]] }, { m: 0, sides: 8, path: [[x, -.100, .012, .010, .5], [x, -.122, .046, .0135, .42], [x, -.145, .048, .0125, .42]] }, { m: 0, sides: 8, path: [[x, -.100, -.012, .010, .5], [x, -.122, -.031, .0135, .42], [x, -.145, -.034, .0125, .42]] }]), { m: 0, sides: 12, path: [[0, -.070, 0, .009], [0, -.092, 0, .0115]] }]);
      if (!garden) {
        const top = -.048, base = FLOOR, turned = [[0, base, .062], [0, base + .05, .052], [0, base + .085, .033], [0, base + .13, .036], [0, base + .16, .0275], [0, -.62, .0245], [0, -.40, .0285], [0, -.37, .036], [0, -.34, .0285], [0, -.22, .031], [0, -.15, .044], [0, -.081, .044], [0, -.066, .04], [0, -.053, .028], [0, top, .002]];
        M.post = tubes([{ m: 2, sides: 22, path: turned.map(([x, y, r]) => [x, y, 0, r]) }, ...Array.from({ length: 4 }, (_, i) => { const a = i * PI / 2 + PI / 4; return { m: 1, sides: 12, path: curve(16, k => { const r = .02 + .30 * k; return [r * cos(a), base + .15 - .136 * ease(0, 1, k) + .02 * sin(k * PI) - .004, r * sin(a), mix(.022, .013, k) * (k > .97 ? .8 : 1)]; }) }; })]);
        M.arms = tubes(Array.from({ length: N }, (_, i) => {
          const a = i * STEP, cap = i === N - 1;
          return { m: 1 + .11 * sin(i * 4), sides: 14, path: curve(40, t => {
            if (cap) {
              const r = .018 + .563 * sin(1.57 * t);
              const y = -.102 - (.17 + PEG) * ease(.06, .59, t) + .20 * ease(.64, 1, t);
              return [r * sin(a), y, r * cos(a), .014 + .007 * ease(.87, 1, t), .84];
            }
            const k = min(1, t * 1.06), r = .018 + (RING + .026 + .014 * cos(i * 3)) * t;
            const y = mix(-.102, -.009, ease(0, .92, k)) + (.032 + .010 * sin(i * 4)) * sin(PI * k);
            const f = .019 - .009 * t + .0015 * sin(5 * t + i);
            return [r * sin(a), y, r * cos(a), f * (1 - .96 * ease(.975, 1, t)), .78];
          }) };
        }));
      }
      if (garden) {
        const top = .40, rim = .112, base = FLOOR, wide = RING + .065, turned = [[base, .13], [base + .045, .13], [base + .055, .05], [base + .10, .036], [base + .14, .046], [base + .18, .031], [-.50, .027], [-.47, .037], [-.44, .027], [-.10, .029], [-.05, .046], [.03, .046], [.06, .03], [top, .022]];
        M.post = tubes([{ m: 2, sides: 22, path: turned.map(([y, r]) => [0, y, 0, r]) }, { m: 0, sides: 16, path: curve(10, k => [0, top + .004 + .062 * k, 0, .032 * sqrt(max(.01, 1 - (2 * k - 1) ** 2))]) }]);
        const v = [], t = [], panels = N * 2, cut = 14, rows = 16;
        // Continuous tangent along each rib. The bias-cut linen sags between the stitched seams.
        function linen(i, s, u, hem) {
          const a = (i + s) / panels * 2 * PI, pleat = sin(PI * s);
          const radius = hem ? wide + .006 * sin(PI * u) + .009 * sin(PI * s * 3) * u : .015 + (wide - .015) * u;
          const height = hem ? rim - u * (.026 + .044 * max(0, pleat) ** .7)
            : rim + (top - rim) * (1 - u ** 1.8) ** .69 - .021 * sin(PI * u) * pleat;
          return [radius * sin(a), height, radius * cos(a)];
        }
        for (let i = 0; i < panels; i++) for (const hem of [false, true]) {
          const last = hem ? 4 : rows;
          for (let y = 0; y <= last; y++) for (let x = 0; x <= cut; x++) {
            const s = x / cut, u = y / last, a = v.length / 7;
            const at = (x, y) => linen(i, clamp(s + x, 0, 1), clamp(u + y, 0, 1), hem);
            const sub = (l, r) => l.map((n, j) => n - r[j]);
            const n = unit(cross(sub(at(0,.01), at(0,-.01)), sub(at(.01,0), at(-.01,0))));
            v.push(...at(0,0), ...n, 3 + i % 2);
            if (x < cut && y < last) t.push(a, a + cut + 1, a + 1, a + 1, a + cut + 1, a + cut + 2);
          }
        }
        M.roof = mesh(v, t, [3, 3, 1]);
        M.arms = tubes(Array.from({ length: N }, (_, i) => ({ m: 1 + .10 * sin(i * 4), sides: 12, path: curve(16, k => {
          const a = i * STEP, r = .02 + (RING + .014 + .012 * sin(i * 4)) * k;
          return [r * sin(a), mix(.039, -.007, k) + .009 * sin(k * PI) * sin(i * 2), r * cos(a), mix(.0145, .0085, k) * (k === 1 ? .45 : 1)];
        }) })));
      }
      await new Promise(go => setTimeout(go, 0)); over();
      T.grain = texture(3, cloud(192), { inner: gl.R8, form: gl.RED, w: 192, h: 192, wrap: gl.REPEAT });
      if (!garden) {
        await new Promise(go => setTimeout(go, 0)); over();
        T.leaf = texture(7, leaves(), { wrap: gl.REPEAT });
        const [wall, ground] = await plates; over(); T.stone = texture(6, wall, { wrap: gl.REPEAT }); T.floor = texture(13, ground, { wrap: gl.REPEAT });
      }
      if (garden) { const [img] = await plates; over(); T.stone = texture(6, img); T.wide = img.width / img.height;
        const seeds = (m, list) => { gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list.flat()), gl.STATIC_DRAW); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(4, 1); gl.bindVertexArray(null); m.times = list.length; return m; };
        let id = 23, poppies = 0; const rnd = () => (id = (id * 16807) % 2147483647) / 2147483647, n = phone ? 30 : 64;
        M.flora = seeds(grid(2, 7), Array.from({ length: n }, (_, i) => {
          const kind = [3, 2, 3, 0, 3, 1, 3, 2, 3, 0, 3][floor(rnd() * 11)] || 4 * (poppies++ % 2);
          const x = (i + .5 + (rnd() - .5) * .9) / n * 1.1 - (phone && kind === 4 ? .19 : .05);
          const far = box.width < box.height ? -1.9 : x < .4 ? -1.5 : -.75;
          return [x, mix(far, .95, (i * .618) % 1), [.36, .43, .33, .36, phone ? .56 : .36][kind] * (.63 + .72 * rnd()), kind + (rnd() < .5 ? .25 : .75)];
        }).sort((a, b) => a[1] - b[1]));
        M.fly = seeds(grid(2, 1), [0, 2].map(i => [0, 0, 0, (i + .5) / 7]));
        picture('/media/store/garden/flowers.webp').then(img => { if (!dead) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); T.flora = texture(12, img); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); wake(); } }, () => {}); // They grow in when they have come; nobody waits for them.
      }
      { // Dust in the light.
        const n = phone ? 70 : 150, s = new Float32Array(n * 4).map(() => Math.random()); gl.bindVertexArray(M.page.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, s, gl.STATIC_DRAW); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(4, 1); gl.bindVertexArray(null); M.motes = n;
      }
      const S = phone ? 1024 : 1536; cast = { S, depth: gl.createTexture(), none: gl.createTexture(), fb: gl.createFramebuffer() };
      for (const [t, n] of [[cast.none, 1], [cast.depth, S]]) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); for (const [k, v] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE], ['COMPARE_MODE', gl.COMPARE_REF_TO_TEXTURE], ['COMPARE_FUNC', gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v); }
      if (!garden) { // Small canvases for the window light, the shafts and the mirror.
        const easel = (slot, w, h, deep) => { const t = texture(slot, null, { w, h, mips: false }), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (deep) { const z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, fb, w, h, slot }; };
        T.beam = easel(9, 320, 160); T.haze = easel(10, 240, 160); T.glass = easel(11, phone ? 256 : 512, phone ? 384 : 320, true);
      }
      T.soft = texture(4, null, { w: S, h: S, mips: false }); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cast.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.soft, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, cast.depth, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // ---- The clothes: photographs, nets
    const nets = {};
    function cut(kind, img) {
      const d = outline(img), n = pattern(kind, d, coarse);
      if (!n?.T || !n.held.some(Boolean)) return null;
      n.edge = texture(1, Uint8Array.from(smooth(smooth(d)), v => clamp(v / (.043 * FINE), 0, 1) * 255), { inner: gl.R8, form: gl.RED, w: FINE, h: FINE, mips: false });
      n.hit = d;
      return n;
    }
    function wear(g, kind, photos, { key, twirl, single, source }) { // Front and back arrive separately.
      const old = g.kind && !g.gone && (g.kind === kind || kind !== 'caps' && g.kind !== 'caps') && g.art.some(Boolean), main = photos.find(Boolean);
      const bare = tone(main, kind === 'caps');
      if (!bare) return false;
      if (kind !== 'caps' && !nets[kind]) {
        const net = cut(kind, source || main);
        if (!net) return false;
        nets[kind] = net;
      }
      const slot = g.next || g;
      if (slot.key === key && !g.gone) {
        photos.forEach((img, j) => { if (img) { slot.art[j] ||= texture(0, img); img.close?.(); } });
        return wake(1.5);
      }
      g.gone = false;
      if (g.next) { scrap(g.next); g.next = null; } // Chosen again before the last one came round.
      const next = { kind, key, single, art: photos.map(img => img && texture(0, img)), bare };
      if (!old || !twirl || still()) { scrap(g); Object.assign(g, next); fit(g); g.lift = still() ? 1 : 0; }
      else { g.next = next; g.swap = .001; }
      photos.forEach(img => img?.close?.()); wake(1.5);
    }
    const scrap = o => o.art.forEach(t => t && gl.deleteTexture(t));
    function tone(img, cap) {
      const d = pixels(img, 32);
      if (!d.some((v, i) => i % 4 === 3 && v > 120)) return null;
      let s = [0, 0, 0], n = 0;
      for (let y = cap ? 14 : 21; y < (cap ? 19 : 25); y++) for (let x = cap ? 29 : 13; x < (cap ? 30 : 19); x++) {
        const i = (y * 32 + x) * 4;
        if (d[i + 3] > 250) { s = s.map((v, k) => v + d[i + k]); n++; }
      }
      return s.map(v => v / 255 / max(1, n));
    }
    function fit(g) {
      const n = g.net = g.kind === 'caps' ? null : nets[g.kind]; if (!n) return;
      g.p = new Float32Array(n.n * 4); g.o = new Float32Array(n.n * 3); if (g.tex) gl.deleteTexture(g.tex); g.tex = texture(5, g.p, { inner: gl.RGBA32F, form: gl.RGBA, type: gl.FLOAT, w: n.nx, h: n.ny, mips: false, near: true });
      hang(g); settle(g);
    }
    const spring = (o, x, v, to, hz, damp, dt) => { const w = 2 * PI * hz; o[v] += (w * w * (to - o[x]) - 2 * damp * w * o[v]) * dt; o[x] += o[v] * dt; };
    const bent = d => ((d % N) + N * 1.5) % N - N / 2; // The shorter way round.
    const sway = () => still() ? 0 : (garden ? .045 * sin(time * .68) : .035 * sin(time * .93)) * (1 - apart); // From near the print stays where it is.
    function hang(g) {
      const a = g.around = (g.i - turnAt) * STEP + sway();
      g.hx = RING * sin(a); g.hz = RING * cos(a) - RING; g.hy = garden ? g.dip : g.kind === 'caps' ? -PEG : 0;
      // A one-sided photograph always faces the aisle, even behind the pole.
      const bend = sin(PI * g.swap) ** 2;
      g.yaw = g.spin + (g.single ? .96 * sin(a) + .58 * bend * cos(a) : a + .58 * bend);
    }
    function settle(g) {
      const n = g.net; if (!n) return; const c = cos(g.yaw), s = sin(g.yaw), la = cos(g.lean), lb = sin(g.lean);
      for (let i = 0; i < n.n; i++) { const X = n.rest[i * 2], Y = n.rest[i * 2 + 1], x = X * la - Y * lb, y = X * lb + Y * la; g.p[i * 4] = g.o[i * 3] = g.hx + x * c + n.depth[i] * s; g.p[i * 4 + 1] = g.o[i * 3 + 1] = g.hy + y; g.p[i * 4 + 2] = g.o[i * 3 + 2] = g.hz - x * s + n.depth[i] * c; }
      g.fresh = true;
    }
    function swing(g, dt, times, dx, dz) {
      // Carry most of the turn with the hook. Only the residual motion loads the hem.
      const n = g.net, k = KINDS[g.kind], p = g.p, o = g.o, c = cos(g.yaw), s = sin(g.yaw), la = cos(g.lean), lb = sin(g.lean), keep = exp(-dt * (6.7 + sin(g.seed))), carry = .79 + .12 * k.heavy, hem = 40 + 47 * k.heavy + 8 * cos(g.seed), d2 = dt * dt, G = 8.6;
      const air = 3.1 * (1.15 - k.heavy), wind = g.wind, wx = wind * (.7 + .4 * sin(time * 1.7 + g.seed)), wz = wind * (garden ? -(1.5 + 1.1 * sin(time * 2.3 + g.seed)) : .9 * sin(time * 1.1 + g.seed * 2) + .5);
      for (let i = 0; i < n.n; i++) {
        if (!n.live[i]) continue; const a = i * 4, b = i * 3, X = n.rest[i * 2], Y = n.rest[i * 2 + 1], x = X * la - Y * lb, y = X * lb + Y * la, tx = g.hx + x * c + n.depth[i] * s, ty = g.hy + y, tz = g.hz - x * s + n.depth[i] * c;
        if (n.held[i]) { o[b] = p[a]; o[b + 1] = p[a + 1]; o[b + 2] = p[a + 2]; p[a] = tx; p[a + 1] = ty; p[a + 2] = tz; continue; }
        const vx = (p[a] - o[b]) * keep, vy = (p[a + 1] - o[b + 1]) * keep, vz = (p[a + 2] - o[b + 2]) * keep, l = n.low[i], pull = mix(530, hem, max(n.free[i] * .82, ease(.22, .90, l)));
        const ripple = sin(X * 9 + Y * 7 + time * 4.3 + g.seed) * wind * (garden ? 2.6 : 1.1) * l, fx = wx * l * .8 + (ripple * s), fz = wz * l + ripple * c, vn = (vx * s + vz * c) / dt; // Air holds what moves broadside.
        p[a] += dx * carry; p[a + 2] += dz * carry;
        o[b] = p[a]; o[b + 1] = p[a + 1]; o[b + 2] = p[a + 2];
        const h = g.hand;
        if (h) {
          const dx = p[a] - h.x, dy = p[a + 1] - h.y, push = exp(-(dx * dx + dy * dy) / .018) * l * d2;
          p[a] += h.fx * push; p[a + 1] -= h.fy * push; p[a + 2] -= h.fz * push;
        }
        p[a] += vx + ((tx - p[a]) * pull + fx - air * vn * s * .35) * d2; p[a + 1] += vy + ((ty - p[a + 1]) * pull * .8 - G * .12) * d2; p[a + 2] += vz + ((tz - p[a + 2]) * pull + fz - air * vn * c * .35) * d2;
      }
      const { A, B, L: len, WA, WB, T: all } = n;
      for (let r = 0; r < times; r++) for (let t = 0; t < all; t++) {
        const a = A[t] * 4, b = B[t] * 4, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], q = len[t], f = q / (x * x + y * y + z * z + q) - .5, u = f * WA[t], v = f * WB[t];
        p[a] -= x * u; p[a + 1] -= y * u; p[a + 2] -= z * u; p[b] += x * v; p[b + 1] += y * v; p[b + 2] += z * v;
      }
      g.fresh = true;
    }
    function ghosts(g) {
      const h = g.net.ghosts, p = g.p;
      for (let i = 0; i < h.length; i += 7) { const me = h[i + 6] * 4; for (let c = 0; c < 3; c++) { let v = 0; for (let k = 0; k < 6; k += 2) v += 2 * p[h[i + k] * 4 + c] - p[h[i + k + 1] * 4 + c]; p[me + c] = v / 3; } }
    }
    function step(dt) {
      time += dt;
      const quiet = still();
      if (quiet) { turnAt = want; turnV = 0; apart = near ? 1 : 0; Object.assign(cam, go, { vx: 0, vy: 0, vz: 0 }); items.forEach(g => { if (g.next) change(g); Object.assign(g, { spin: g.goal ?? g.face * PI, spinV: 0, lean: 0, leanV: 0, lift: 1, swap: 0, fade: g.gone || near && g.i !== ahead() ? 1 : 0 }); hang(g); settle(g); }); return; }
      { const w = 2 * PI * (garden ? .65 : .55), d = .92; turnV += (w * w * (want - turnAt) - 2 * d * w * turnV) * dt; turnAt += turnV * dt; }
      for (const a of ['x', 'y', 'z']) spring(cam, a, 'v' + a, go[a], .85, 1, dt);
      blow -= dt; if (blow < 0) { gust = time; blow = 3 + 2 * Math.random(); }
      apart += ((near ? 1 : 0) - apart) * (1 - exp(-dt * 7));
      const accel = clamp(turnV, -6, 6);
      items.forEach(g => {
        if (!g.kind) return;
        const goal = g.goal ?? g.face * PI; spring(g, 'spin', 'spinV', goal, .56, .86, dt);
        // Change the whole garment once, at the peak of a small turn.
        if (g.swap) {
          g.swap += dt / .74;
          if (g.next && g.swap >= .5) change(g);
          if (g.swap >= 1) g.swap = 0;
        }
        if (g.goal !== undefined && abs(g.spin - g.goal) < .01 && abs(g.spinV) < .05) { g.goal = undefined; g.spin = g.face * PI; }
        {
          const t = (time - gust - .72 - .47 * g.hx - .13 * sin(g.seed)) / .66;
          g.wind = ((garden ? .42 : .34) * (.73 + .42 * sin(time * 1.1 + g.seed)) + (garden ? 2.1 : 1.25) * exp(-t * t)) * (1 - .92 * apart);
        }
        if (garden) spring(g, 'dip', 'dipV', -.004 - .012 * abs(g.leanV), 2.1, .16, dt);
        g.fade += ((g.gone || g.i === ahead() && covered?.() ? 1 : apart > .02 && g.i !== ahead() ? apart : 0) - g.fade) * (1 - exp(-dt * 12));
        const x = g.hx, z = g.hz;
        hang(g);
        spring(g, 'lean', 'leanV', clamp(accel * STEP * RING * .021 * cos(g.around) + (g.wind - .3) * (garden ? .045 : .024), -.13, .13), 1.25 + .12 * sin(g.seed), .34, dt);
        g.lift += (1 - g.lift) * (1 - exp(-5 * dt));
        if (g.net && !g.gone && g.fade < .97) {
          const front = g.i === ahead();
          if (!front && (busy || cos(g.around) < .1)) settle(g);
          else swing(g, dt, front ? (busy ? 2 : 5) : 1, g.hx - x, g.hz - z);
        }
      });
      awake -= dt;
    }
    function change(g) { const n = g.next, other = n && n.kind !== g.kind; g.next = null; if (!n) return; scrap(g); Object.assign(g, n); if (other) fit(g); }

    // ---- The picture
    const X_ = unit(cross([0, 1, 0], L)), Y_ = cross(L, X_), HALF = garden ? [1.45, 1.15, 2.6] : [1.35, 1.05, 2.4], MID = garden ? [0, -.30, -.70] : [0, -.42, -.55];
    const lightRows = { uLx: [...X_.map(v => v / HALF[0]), -dot(X_, MID) / HALF[0]], uLy: [...Y_.map(v => v / HALF[1]), -dot(Y_, MID) / HALF[1]], uLz: [...L.map(v => -v / HALF[2]), dot(L, MID) / HALF[2]] };
    const eye = cast_ => ({ ...lightRows, uCam: [cam.x, cam.y, cam.z, apart], uLens: [2 * F / box.width, 2 * F / box.height, 2 * (frame_.x + frame_.w / 2) / box.width - 1, 1 - 2 * (frame_.y + frame_.h / 2) / box.height], uL: L, uCast: cast_ ? 1 : 0, uTime: time, uSun: SUN, uSky: SKY, uGround: GROUND, uKeep: keep, uTitle: canvas.height * (1 - words.bottom / box.height), uMirror: 0 });
    const shown = g => g.kind && g.art[g.face] && (g.single || g.i === ahead() || g.art.every(Boolean)) && g.lift > .02 && g.fade < .97;
    function solids() {
      put(P.solid, { uAt: [0, 0, -RING, -turnAt * STEP + sway()], uBend: [0, 1, 0] }); draw(M.arms); draw(M.post); if (garden) draw(M.roof);
      items.forEach(g => {
        if (!shown(g) || g.kind === 'caps' || g.fade > .5) return;
        const size = 1 + .035 * cos(g.seed);
        put(P.solid, { uAt: [g.hx, g.hy, g.hz, g.yaw + .28 * sin(g.seed + .4)], uBend: [g.lean, size, 0] });
        draw(M.hook[g.i % 3]);
        put(P.solid, { uAt: [g.hx, g.hy, g.hz, g.yaw], uBend: [g.lean, size, g.kind === 'pants' ? 0 : .012] });
        draw(M[g.kind]);
      });
    }
    function cloths(cast_, fringe) {
      gl.activeTexture(gl.TEXTURE1);
      items.forEach(g => {
        if (!shown(g)) return; const k = KINDS[g.kind], far = abs(sin(g.around / 2)), dim = garden ? 1 : mix(1, .80, far);
        if (!g.net) {
          const turn = [g.yaw + g.leanV * .05, .035 + .34 * sin(PI * g.swap) ** 2, g.lean * .8, 0];
          put(P.hat, { uAt: [g.hx, g.hy - .175, g.hz, k.size], uTurn: turn, uForm: [1, 0, 0, .5], uTone: [dim, 1500, g.fade, 3], uBare: g.bare, uFringe: fringe ? 1 : 0 });
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, detail?.key === g.key ? detail.tex : g.art[0]);
          draw(M.hat);
          turn[3] = 1;
          put(P.hat, { uTurn: turn, uTone: [dim, 1500, g.fade, 2] }); draw(M.hat); return;
        }
        gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, g.tex); if (g.fresh) { ghosts(g); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, g.net.nx, g.net.ny, gl.RGBA, gl.FLOAT, g.p); g.fresh = false; }
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g.net.edge);
        for (const side of [1, -1]) {
          const j = side > 0 ? 0 : 1, art = detail?.key === g.key && detail.side === j ? detail.tex : g.art[j] || g.art[1 - j]; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, art);
          put(P.cloth, { uArea: g.net.area, uGrip: [k.top, k.slope || 0], uForm: [side, k.thick * k.size, k.thin, k.heavy], uTone: [dim, 1150, g.fade, g.art[j] ? 0 : 1], uBare: g.bare, uFringe: fringe ? 1 : 0 }); draw(cast_ ? M.shade : M.cloth);
        }
      });
    }
    function paint() {
      if (!ready || dead || !seen_ || document.hidden || !box || gl.isContextLost()) return;
      const px = min(4096 / box.height, clamp(devicePixelRatio || 1, 1.5, 2) * fine), W = max(2, round(box.width * px)), H = max(2, round(box.height * px)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      { const q = W / box.width; keep = [words.left * q - 1, words.right * q + 1, H - max(words.top, mix(-200, frame_.y - 8, apart)) * q + 1, (phone ? mix(48, 8, apart) : 48) * q]; }
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
      const bind = (slot, t) => { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, t); };
      bind(2, cast.none); bind(4, null); bind(3, T.grain);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cast.fb); gl.viewport(0, 0, cast.S, cast.S); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      let e = eye(true); put(P.cloth, e); put(P.hat, e); put(P.solid, e); cloths(true); solids();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(4, T.soft); gl.generateMipmap(gl.TEXTURE_2D); bind(2, cast.depth); if (T.stone) { bind(6, T.stone); if (T.leaf) { bind(7, T.leaf); bind(13, T.floor); } }
      if (!garden) {
        const on = (x, then) => { gl.bindFramebuffer(gl.FRAMEBUFFER, x.fb); gl.viewport(0, 0, x.w, x.h); then(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(x.slot, x.t); };
        gl.disable(gl.DEPTH_TEST); bind(9, null); bind(10, null); bind(11, null); on(T.beam, () => { put(P.beam, { uTime: time }); draw(M.page); }); on(T.haze, () => { put(P.shaft, eye(false)); draw(M.page); }); gl.enable(gl.DEPTH_TEST);
        on(T.glass, () => { gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const m = { ...eye(false), uMirror: 1 }; put(P.solid, m); solids(); Object.assign(m, PURE); put(P.cloth, m); put(P.hat, m); cloths(false); });
      }
      gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); e = eye(false);
      gl.disable(gl.DEPTH_TEST); put(P.room, { ...e, uFeet: -turnAt * STEP + sway(), uBox: [(frame_.x + frame_.w / 2) / box.width, garden ? 1 - (frame_.y + frame_.h * 1.026) / box.height : 1 / W, box.width / box.height, garden ? T.wide || 1 : 1 / H] }); draw(M.page); gl.enable(gl.DEPTH_TEST);
      if (T.flora) { // Petal shadows first.
        bind(12, T.flora); fresh = still() ? 1 : min(1, fresh + 1 / 50); const f = { uSpan: [-(frame_.x + frame_.w / 2) / F, (box.width - frame_.x - frame_.w / 2) / F, far_, H], uGust: time - gust, uFresh: fresh, uCard: min(1.1, words.right / box.width) };
        put(P.flora, { ...e, ...f, uDark: 1 }); put(P.fly, { ...e, ...f }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); draw(M.flora, M.flora.times); if (!still()) { put(P.fly, {}); draw(M.fly, M.fly.times); } gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); // Butterflies pass behind the clothes, never over a print.
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); // Only where a piece fades before the words.
      put(P.solid, e); solids(); Object.assign(e, PURE); put(P.cloth, e); put(P.hat, e); cloths(false);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); cloths(false, true);
      if (T.flora) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); put(P.flora, { uDark: 0 }); draw(M.flora, M.flora.times); }
      gl.blendFunc(gl.ONE, gl.ONE); if (!garden) { gl.disable(gl.DEPTH_TEST); put(P.add, {}); draw(M.page); gl.enable(gl.DEPTH_TEST); }
      if (!still() && apart < .6) { put(P.mote, { ...e, uSun: SUN, uBox: [0, 0, 0, 0] }); draw(M.page, M.motes); }
      gl.disable(gl.BLEND); gl.depthMask(true); onPaint?.();
    }
    // Positive trial = time before a cut. Negative = testing a recovery.
    let level = 0, limit = 0, trial = 0, fast = 0, skip = false, gain = false, threshold = .024;
    function quality(next, before = 0) {
      level = next; fine = [1, .71, .5][level];
      busy = level > 0;
      trial = before; fast = 0; skip = true;
    }
    function pace(avg) {
      if (skip) {
        // Remember an immediate gain at half the pixels, then measure a clean
        // interval without the allocation before making another change.
        skip = false; gain = level === 1 && trial > 0 && avg < trial * .88;
        return;
      }
      const before = trial; trial = 0;
      if (before < 0 && avg < .042 && avg < -before * 1.12) threshold = .042;
      if (before > 0 && avg > before * .88 && avg < .042) {
        // A 30 Hz display cap persists even with half the pixels.
        threshold = .042; limit = 0; quality(level - 1);
      } else if (avg > (level ? .042 : threshold) && level < 2) {
        if (before < 0) limit = level + 1;
        quality(level + 1, avg);
      } else if (avg < .036 && level > limit && (!gain || avg < .021)) {
        if (++fast >= (avg < .021 ? 4 : 8)) quality(level - 1, -avg);
      } else fast = 0;
    }
    function frame(t) {
      raf = 0; if (dead || !seen_ || document.hidden || !ready) { last = 0; return; }
      const gap = last ? (t - last) / 1000 : 1 / 60; last = t;
      if (gap > 0) {
        was += min(gap, .2);
        if (++tick >= 32 || was > 1.1) { pace(was / tick); tick = was = 0; }
      }
      // A repeated timestamp would divide the velocity estimate by zero.
      const elapsed = min(gap, .046), steps = gap <= 0 ? 0 : busy && gap < .023 ? 1 : 2;
      for (let i = 0; i < steps; i++) step(min(.023, elapsed / steps));
      if (steps) for (const g of items) g.hand = null;
      paint(); if (!still() && (awake > 0 || canvas.closest('.is-live'))) wake(); else last = 0; // Not while the photograph of the page is shown instead.
    }
    const wake = (t = 0) => { awake = max(awake, t); if (!raf && ready && seen_ && !dead) raf = requestAnimationFrame(frame); };
    function aim() {
      const g = items[ahead()], k = KINDS[g.kind || 'denim'], high = (k.low - k.top) * k.size, wide = g.kind === 'pants' ? .62 : g.kind === 'baby' ? .80 : garden ? .84 : .96;
      let mid = -(k.drop + high / 2) + (garden ? .20 : .045), span = max((high + (garden ? .62 : .235)) / frame_.h, wide / frame_.w);
      if (g.kind === 'caps') { mid = -.216 - PEG; span = max(.91 / frame_.h, 1 / frame_.w); }
      if (near) {
        let [s, y] = near;
        // Leave the collar or waistband inside the close-up on a narrow screen.
        if (phone && !k.hat) {
          y = min(y, k.top + (g.kind === 'pants' ? .265 : .235));
          s = min(s, .428 / (y - k.top));
        }
        mid = k.hat ? -.175 - PEG - (y - .5) * k.size : -((y - k.top) * k.size + k.drop);
        span = k.size / s / (phone ? 1 : .78) / min(frame_.w, frame_.h);
      }
      F = 1.02 / max(.0001, max(1.23 / frame_.h, 1 / frame_.w)) * EYE * (phone ? 1.02 : 1); // The lens stays; the eye walks.
      Object.assign(go, { x: 0, y: mid, z: max(.80, F * span) }); if (!near) far_ = go.z; // The meadow is laid out for the whole view.
    }
    const api = {
      size(b, f, w) { const first = !box; box = b; frame_ = f; words = w; aim(); if (first || still()) Object.assign(cam, go); wake(.5); if (ready) paint(); },
      wear: (i, ...a) => { if (wear(items[i], ...a) === false) return false; aim(); if (waits) Object.assign(cam, go); },
      choose(i) { near = 0; want += bent(i - want); aim(); wake(2); },
      face(i, back) { const g = items[i]; const to = back ? 1 : 0; if (g.face === to) return; g.face = to; if (!g.art.every(Boolean)) { g.spin = to * PI; g.spinV = 0; g.goal = undefined; hang(g); settle(g); } else if (g.goal !== undefined) g.goal += PI; else { g.goal = round(g.spin / PI) * PI + PI; } wake(2); },
      near(z, img, side) {
        if (detail && (!z || detail.img !== img)) { gl.deleteTexture(detail.tex); detail = null; }
        if (z && !detail && img.complete && img.naturalWidth > MAX) {
          // WebKit may fire load before the photo can be uploaded. Keep the
          // ordinary texture until this exact close-up is ready to replace it.
          const request = detail = { img, tex: null };
          img.decode().then(() => {
            if (dead || request !== detail) return;
            const { piece, pattern } = img.dataset;
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            detail = { img, key: `${piece}/${pattern}`, side, tex: texture(0, img) };
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            wake();
          }, () => { if (request === detail) detail = null; });
        }
        near = z; aim(); wake(1.5);
      },
      enter() { if (!waits) return; waits = false; if (!still()) { turnAt = want - (garden ? 1.7 : 1.15); items.forEach(g => { if (g.kind) { hang(g); settle(g); g.lift = 1; } }); } wake(2); },
      where(u, v) { // Where a place of the cloth in front is seen now.
        const { p, net: { nx, ny, area: [a, b, w, h] } } = items[ahead()], x = (u - a) / w * (nx - 1), y = (v - b) / h * (ny - 1), i = floor(x), j = floor(y), q = (k, l, c) => p[((j + l) * nx + i + k) * 4 + c], at = c => mix(mix(q(0, 0, c), q(1, 0, c), x - i), mix(q(0, 1, c), q(1, 1, c), x - i), y - j), z = (cam.z - at(2)) / F;
        return [frame_.x + frame_.w / 2 + (at(0) - cam.x) / z, frame_.y + frame_.h / 2 - (at(1) - cam.y) / z];
      },
      look(on) { seen_ = on; if (on) wake(1); else { cancelAnimationFrame(raf); raf = last = 0; } },
      push(dx) { items.forEach(g => { g.leanV = clamp(g.leanV + dx * .012, -2, 2); }); wake(1); },
      touch(x, y, vx, vy) { // A hand that brushes over the piece in front.
        const g = items[ahead()]; if (!g.net || waits || still()) return;
        // One bounded force per frame, independent of pointer sampling frequency.
        const k = (cam.z - g.hz) / F, h = g.hand ||= { fx: 0, fy: 0, fz: 0 };
        h.x = cam.x + (x - frame_.x - frame_.w / 2) * k;
        h.y = cam.y - (y - frame_.y - frame_.h / 2) * k;
        h.fx = clamp(h.fx + vx * k * 150, -4, 4);
        h.fy = clamp(h.fy + vy * k * 100, -2, 2);
        h.fz = min(5, h.fz + hypot(vx, vy) * k * 170);
        wake(1);
      },
      redraw() { wake(); }, paint, ready: null,
      destroy() { if (dead) return; dead = true; cancelAnimationFrame(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); onLost?.(); },
      missing(keys) { items.forEach((g, i) => { g.gone = !!g.kind && (g.next ?? g).key !== keys[i]; }); wake(1); }, // What was not chosen does not stay on the stand when its picture is late.
      get front() { const g = items[ahead()]; return { key: g.art[g.face] ? g.key : '', sides: g.art.map(Boolean), stands: !g.next && !!shown(g), aligned: abs(turnAt - want) < .1 && cos(g.spin - g.face * PI) > .98 && g.fade < .1 && !g.swap }; },
      get state() { return { ready, fine, busy, turnAt, want, cam: { ...cam }, items: items.map(g => [g.kind, g.key, g.spin, g.lift, !!g.net, g.fade, g.art.map(Boolean), !!shown(g), g.yaw]) }; }
    };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead) { dead = true; cancelAnimationFrame(raf); onLost?.(); } });
    api.ready = Promise.resolve().then(build).then(() => { if (dead) return false; ready = true; onReady?.(); return true; }).catch(e => { if (!dead) { console.warn('wardrobe', e.message); api.destroy(); } return false; });
    return api;
  };

  // ---- Follow the page selection
  function live(section) {
    const stage = section.querySelector('.collection-stage'), garden = section.id === 'kids', select = section.querySelector('select'), flip = section.querySelector('.collection-flip'), buttons = [...section.querySelectorAll('.collection-pieces button')];
    const all = section.collectionViews.map(i => ({ ...i.dataset, src: i.getAttribute('src') })); // The page keeps the whole list; the picture in the stage changes.
    const views = (piece, pattern) => all.filter(v => v.piece === piece && v.pattern === pattern && v.view !== 'model');
    const kinds = buttons.map(b => b.dataset.piece), designs = [...select.options].map(o => o.value), now = () => stage.querySelector('img').dataset;
    const canvas = document.createElement('canvas'); canvas.className = 'collection-live'; canvas.setAttribute('aria-hidden', 'true');
    const end = new AbortController(), on = (el, type, then) => el.addEventListener(type, then, { signal: end.signal, passive: true }), watchers = [], pause = ms => new Promise(go => { setTimeout(go, ms); });
    let was = {}, shown = false, met = false, inside = false, asked = 0, late = 0, gaps = 0;
    section.prepend(canvas); if (getComputedStyle(canvas).position !== 'absolute') { canvas.remove(); return; } // Without its styles it would push the page apart.
    const api = window.scWardrobe(canvas, { garden, count: garden ? designs.length : kinds.length, still: () => calm.matches, covered: () => section.classList.contains('is-photo'), onLost: plain, onPaint: check, onReady() { shown = true; follow(); } });
    if (!api) { canvas.remove(); return; }
    function plain() {
      if (end.signal.aborted) return;
      end.abort(); cancelAnimationFrame(resize); shown = false; asked++; clearTimeout(late); clearTimeout(gaps); watchers.forEach(w => w.disconnect()); section.classList.remove('is-live', 'is-photo'); canvas.remove(); delete section.wardrobe; api?.destroy();
    }
    const side = (piece, pattern, view) => Number(views(piece, pattern)[1]?.view === view);
    // Only the entrance fades. A photo stays opaque until its garment is facing us.
    let returning = false;
    function photo() {
      returning = true;
      canvas.style.transition = 'none';
      section.classList.remove('is-live');
    }
    function right() { const { piece, pattern, view } = now(), g = api.front; return view === 'model' || g.key === `${piece}/${pattern}` && g.stands && g.sides[side(piece, pattern, view)] && (g.aligned || !returning && !stage.classList.contains('is-enlarged')); }
    function check() {
      if (!shown) return;
      // A frame can observe the new preference before the media change is delivered.
      if (paper.matches || calm.matches || navigator.connection?.saveData) return watch();
      if (right()) { clearTimeout(late); late = 0; returning = false; section.classList.add('is-live'); }
      else if (section.classList.contains('is-live')) late ||= setTimeout(() => { late = 0; if (shown && !right()) photo(); }, 700);
    }
    const greet = () => { if (shown && inside && !met && was.piece) { met = true; api.enter(); } };
    // Each side arrives independently. Retry a failed side on the next choice.
    let jobs = [];
    function dress(i, piece, pattern, round) {
      const pair = views(piece, pattern), slot = jobs[i] ||= [];
      async function load(src, j) {
        // WebKit may return transparent pixels for a whole task. Rebuild from
        // the decoded original once on the next frame, even for a cached cut.
        let source;
        for (let retry = 0; retry < 2; retry++) {
          if (retry) await new Promise(requestAnimationFrame);
          if (round !== asked) return;
          let img;
          try { source ||= await picture(src); img = await small(source); } catch { slot[j] = null; return; }
          if (round !== asked) { img.close?.(); return; }
          if (api.wear(i, piece, j ? [null, img] : [img, null], { key: piece + '/' + pattern, twirl: true, single: pair.length === 1, source: retry && source }) !== false) {
            if (now().piece === piece && now().pattern === pattern) { greet(); close(); }
            return;
          }
          img.close?.();
        }
        plain();
      }
      return Promise.all(pair.map(({ src }, j) => slot[j] ||= load(src, j)));
    }
    async function follow() {
      const { piece, pattern, view } = now(), here = garden ? designs.indexOf(pattern) : kinds.indexOf(piece), fresh = garden ? piece !== was.piece : pattern !== was.pattern, first = !was.piece;
      if (was.view === 'model' && view !== 'model') photo();
      was = { piece, pattern, view }; api.choose(here); section.classList.toggle('is-photo', view === 'model' && !calm.matches && !paper.matches);
      api.face(here, view !== 'model' && !!side(piece, pattern, view)); close(); check();
      if (fresh) {
        asked++; jobs = []; clearTimeout(gaps);
        if (!first) gaps = setTimeout(() => api.missing((garden ? designs : kinds).map(x => garden ? piece + '/' + x : x + '/' + pattern)), 900);
      }
      const round = asked, n = garden ? designs.length : kinds.length;
      for (let j = 0; j < n; j++) {
        const i = (here + (j % 2 ? 1 : -1) * Math.ceil(j / 2) + n) % n;
        const job = dress(i, garden ? piece : kinds[i], garden ? designs[i] : pattern, round);
        if (!fresh) return;
        await Promise.race([job, pause(first ? 60 : 90)]); if (round !== asked) return;
      }
    }
    function close() {
      const { piece, pattern, view } = now(), k = KINDS[piece]; if (view === 'model' || !stage.classList.contains('is-enlarged')) return api.near(0);
      if (!right()) photo();
      api.near((/always|love/.test(pattern) && (view === 'back' || piece === 'toddler') && k.medal) || k[view] || k.zoom, stage.querySelector('img'), side(piece, pattern, view));
    }
    stage.addEventListener('load', close, { capture: true, signal: end.signal });
    const seen = new MutationObserver(l => { if (l.some(m => m.type === 'childList' && [...m.addedNodes].some(n => n.tagName === 'IMG'))) follow(); else close(); }); seen.observe(stage, { childList: true, attributes: true, attributeFilter: ['class'] });
    function fit() {
      const r = section.getBoundingClientRect(), s = stage.getBoundingClientRect();
      const head = section.querySelector('.collection-heading').getBoundingClientRect(), side = head.right <= s.left || head.left >= s.right;
      const high = r.height;
      canvas.style.height = high + 'px';
      api.size({ width: r.width, height: high }, { x: s.left - r.left + (side && !garden ? r.width * .028 : 0), y: s.top - r.top, w: s.width, h: s.height }, {
        left: side && !garden ? head.right - r.left - 8 : -200, right: side && garden ? head.left - r.left + 8 : r.width + 200,
        top: side ? -200 : head.bottom - r.top - 16, bottom: head.bottom - r.top - 8
      });
    }
    let resize = 0, visible = false;
    function watch() {
      if (navigator.connection?.saveData) return plain();
      const photo = calm.matches || paper.matches;
      if (photo) section.classList.remove('is-live', 'is-photo');
      else section.classList.toggle('is-photo', now().view === 'model');
      api.look(!photo && visible && !document.hidden && !document.documentElement.classList.contains('sc-menu-open'));
    }
    const wide = new ResizeObserver(() => { cancelAnimationFrame(resize); resize = requestAnimationFrame(fit); });
    wide.observe(section); wide.observe(stage); wide.observe(section.querySelector('.collection-info')); fit();
    const eye = new IntersectionObserver(l => {
      const e = l.at(-1); visible = e.isIntersecting;
      inside = e.intersectionRatio > .3 || e.intersectionRect.height > innerHeight * .45;
      watch(); greet();
    }, { rootMargin: '-60px', threshold: [0, .1, .2, .3, .4, .5] });
    const menu = new MutationObserver(watch);
    menu.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    eye.observe(canvas); watchers.push(seen, wide, eye, menu);
    on(document, 'visibilitychange', watch); on(calm, 'change', watch); on(paper, 'change', watch);
    if (navigator.connection?.addEventListener) on(navigator.connection, 'change', watch);
    watch();
    // A hand turns the stand or draws the line; a tap turns the garment; a mouse that passes brushes the cloth.
    let held = null, over = null;
    on(stage, 'click', () => {
      if (!section.classList.contains('is-live') || !stage.classList.contains('is-enlarged')) return;
      // A close-up can start halfway down the page. Leave space for the returning strip too.
      const rect = stage.getBoundingClientRect(), bar = document.getElementById('sc-bar');
      const safe = max(128, (bar?.offsetHeight || 0) + 56);
      if (rect.top < safe) scrollBy({ top: rect.top - safe, behavior: 'instant' });
    });
    on(stage, 'pointermove', e => { if (e.pointerType !== 'mouse' || !shown) return; const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (over) api.touch(x, y, x - over[0], y - over[1]); over = [x, y]; }); on(stage, 'pointerleave', () => { over = null; });
    const step = by => { if (garden) { select.selectedIndex = (select.selectedIndex + by + designs.length) % designs.length; select.dispatchEvent(new Event('change')); } else buttons[(kinds.indexOf(now().piece) + by + kinds.length) % kinds.length].click(); };
    on(stage, 'pointerdown', e => { if (shown && section.classList.contains('is-live') && e.button === 0 && !e.target.closest('button')) held = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX }; });
    on(window, 'pointermove', e => { if (!held || e.pointerId !== held.id) return; api.push(clamp(e.clientX - held.last, -30, 30)); held.last = e.clientX; });
    on(window, 'pointerup', e => {
      if (!held || e.pointerId !== held.id) return; const dx = e.clientX - held.x, dy = e.clientY - held.y; held = null;
      if (abs(dx) > 34 && abs(dx) > abs(dy) * 1.2) step(dx < 0 ? 1 : -1); else if (hypot(dx, dy) < 9) { if (!flip.hidden) flip.click(); else api.push(26); }
    });
    on(window, 'pointercancel', () => { held = null; });
    section.wardrobe = api;
  }
  if (navigator.connection?.saveData) return;
  const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/store-live.css?v=3' });
  sheet.onload = () => document.querySelectorAll('.store-page .collection').forEach(section => {
    const pending = new AbortController();
    let close = section.contains(document.querySelector(':target'));
    const start = () => {
      if (!close || calm.matches || paper.matches || navigator.connection?.saveData) return;
      near.disconnect(); pending.abort();
      live(section);
    };
    const near = new IntersectionObserver(l => { close = l.at(-1).isIntersecting; start(); }, { rootMargin: round(innerHeight / 3) + 'px' });
    for (const q of [calm, paper]) q.addEventListener('change', start, { signal: pending.signal });
    near.observe(section); start();
  });
  document.head.append(sheet);
})();
