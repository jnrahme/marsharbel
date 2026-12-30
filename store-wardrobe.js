/* WebGL2 clothes cut from the page's photographs. The page owns selection and fallback. */
(() => {
  const { PI, sin, cos, exp, abs, min, max, round, floor, sqrt, sign, hypot } = Math;
  const calm = window.scMotion?.() || matchMedia('(prefers-reduced-motion: reduce)'), paper = matchMedia('print,(forced-colors:active)'), SOFT = /swiftshader|llvmpipe|softpipe|software|basic render/i;
  const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const unit = v => { const l = hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // Measurements in photograph widths. Ink is the half-span and bottom of the printed
  // field. Shoulder records the top point, outer slope, armpit, hanging half-width
  // and, for long sleeves, the slope of the inside seam of the flat cut.
  const KINDS = {
    denim: { top: .202, low: .797, wide: .2, drop: .085, size: 1, ink: [.158, .606], shoulder: [.233, .29, .49, .252, .603, .216, .539], thick: .0065, loft: .023, heavy: .8, zoom: [2.3, .42] },
    crew: { top: .166, low: .834, wide: .2, drop: .085, size: 1, ink: [.151, .612], shoulder: [.269, .226, .34, .260, .527, .226, .26], thick: .006, loft: .025, heavy: .7, zoom: [2.3, .45] },
    'high-neck': { top: .170, low: .832, wide: .24, drop: .085, size: .94, ink: [.162, .59], shoulder: [.315, .23, .78, .307, .451, .253], thick: .004, loft: .029, heavy: .5, zoom: [2.4, .39], front: [2.9, .33] },
    pants: { top: .036, low: .965, clips: .115, ink: [.23, .53], drop: .1, size: .93, thick: .007, loft: .016, heavy: .55, zoom: [1.75, .34] },
    caps: { top: .160, low: .851, hat: true, ink: [.52, 1], drop: .127, wide: .13, size: .43, thick: .012, loft: 0, heavy: 1, zoom: [1.4, .42] },
    baby: { top: .067, low: .932, peg: .16, drop: 0, size: .80, ink: [.135, .565], shoulder: [.24, .113, .57, .219, .30, .196], thick: .003, loft: .024, heavy: .32, zoom: [2.5, .34], back: [3.35, .218], medal: [2.32, .256] },
    toddler: { top: .129, low: .869, peg: .18, drop: 0, size: .80, ink: [.157, .64], shoulder: [.30, .184, .744, .288, .404, .24], thick: .004, loft: .024, heavy: .34, zoom: [2.15, .36], front: [2.85, .31], back: [2.15, .35], medal: [2.15, .37] }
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
    // The semi-rigid crown and projecting peak turn as one piece on the hook.
    if (k.hat) {
      const shell = sqrt(max(0, 1 - (x / .46) ** 2 - ((v - .54) / .40) ** 2));
      return [u * k.size, -(v - k.top) * k.size - k.drop, (.19 * shell + .21 * ease(.57, .85, v)) * k.size, 0];
    }
    let w = x, y = v - k.top, z = 0, loose = 0;
    if (k.clips) {
      const leg = ease(.496, .972, v);
      w -= leg * (.059 + side * .004) * ease(0, .06, x);
      y += .009 * leg - .009 * bell((x - k.clips) / .042) * ease(.24, 0, v);
      z = .022 * bell((x - k.clips - y * .14) / .045) * ease(.42, .04, v)
        + leg * (.018 * side + .023 * bell((w - .094) / .050)) - .009 * bell((v - .89 - u * .08) / .03);
      loose = leg;
    } else {
      // Lay out each sleeve from its shoulder seam to the cuff. Gather the surplus
      // on the roll of the arm instead of rotating the inner edge through the chest.
      const [tip, pivot, slope, pit, under, chest, inner = .7] = k.shoulder;
      const dy = max(0, v - pivot), fall = (under > .57 ? .165 : .128) + side * .006;
      const reach = ease(pivot, under, v), below = max(0, v - under);
      const split = pit + below * inner;
      const seam = mix(tip - .023, split, reach);
      const width = max(.032, tip + slope * dy - seam);
      const arm = clamp((x - seam) / width, 0, 1);
      const gather = ease(pivot - .028, under, v) * ease(k.ink[0] - .018, pit, x);
      const release = ease(under, k.low, v);
      const edge = chest + (k.peg ? .005 : .013) * release;
      const body = min(x, pit) - (pit - edge) * gather;
      const open = ease(.001, .074, below);
      const inside = mix(tip - .023, edge, reach) + open * .009;
      const outside = tip + fall * dy + .009 * reach;
      loose = ease(-.018, .022, x - seam) * ease(-.035, .08, v - pivot);
      w = mix(body, inside + (outside - inside) * max(0, x - seam) / width, loose);
      // A short, loose sleeve falls over the side seam, closing the deep notch
      // in the flat cut. Keep the tucked edge clear of the printed chest.
      if (under < .5) {
        const tuck = bell((v - under - .035) / .063) * ease(pit - .064, pit, x);
        w += tuck * (.026 - .071 * loose * (1 - arm));
      }
      const a = Math.atan(slope) - Math.atan(fall);
      const sleeve = ease(pit - .046, pit + .02, x) * ease(pivot - .04, pivot + .09, v);
      const end = 1 - ease(under + .033, under + .145, v) * (1 - ease(pit + .006, pit + .040, x));
      y += sleeve * end * ((x - tip) * sin(a) + dy * (cos(a) - 1));
      // A broad ridge, an armhole valley, then a softer fold falling into the waist.
      const crease = x - min(pit, seam) + .037 + .012 * sin(8 * v + side);
      z = ease(-.036, .158, v - pivot) * (
        .021 * bell(crease / .027) - .016 * bell((crease - .038) / .026)
        + loose * (.022 * sin(PI * arm) + .005 * side + .008 * sin(18 * v + side)));
      // Keep the end of the sleeve a continuous band, including the denim button.
      if (under > .5) z *= 1 - .76 * loose * ease(k.low - .18, k.low - .06, v);
      z += (.015 * bell((crease + .051) / .036) - .009 * bell((crease + .105) / .025)) * gather;
      if (k.peg) {
        // Tiny gathers immediately below the jaws leave the leg openings free.
        const grip = x - k.peg;
        y -= .009 * bell(grip / .031) * ease(.17, 0, y);
        z += .018 * bell((grip + y * .16) / .023) * ease(.23, .02, y);
      }
    }
    // The band of snaps is stiffer than the cotton above it.
    const tab = k.peg && k.low > .9 ? ease(.72, .94, t) : 0;
    const hem = ease(k.clips ? .58 : .52, .99, t) * (1 - .94 * tab);
    z += hem * (1 - .85 * loose) * (.008 + .014 * (1 - k.heavy)) * (sin(29 * u + 4 * v) + .5 * sin(51 * u - 7 * v));
    y += hem * (.0021 * sin(21 * u + 1.37 + v) + .003 * sin(7 * u) + .004 * cos(6 * u)) * (1 - .7 * loose);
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
      const X = abs(u0 + i * dx - .5), clip = k.peg || k.clips, on = clip ? abs(X - clip) < dx * .8 : X <= k.wide + dx * .3; if (!on) continue;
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
    const N = count, EYE = 3.6;
    const L = unit(garden ? [-.5, .69, 1] : [-.75, .33, 1]);
    const SUN = garden ? [1.1, .963, .8] : [1.5, .78, .34], SKY = garden ? [.58, .62, .67] : [.28, .36, .52], GROUND = garden ? [.48, .41, .31] : [.23, .19, .158];

    // ---- Shaders
    const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\nfloat rise(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n';
    const COMMON = `
uniform vec4 uCam,uLens;uniform vec4 uLx,uLy,uLz;uniform vec3 uL;uniform float uCast,uDay,uWave;
vec4 lit(vec3 p){return vec4(dot(uLx,vec4(p,1.)),dot(uLy,vec4(p,1.)),dot(uLz,vec4(p,1.)),1.);}
vec4 seen(vec3 p){if(uCast>.5)return lit(p);vec3 q=p-uCam.xyz;float w=-q.z;return vec4(q.x*uLens.x+uLens.z*w,q.y*uLens.y+uLens.w*w,w*1.016807-.201681,w);}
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
float kept(){
  vec2 g=gl_FragCoord.xy;
  float side=min(g.x-uKeep.x,uKeep.y-g.x);
  return rise(0.,uKeep.w,min(uDay>.5?side:max(side,uTitle-g.y),uKeep.z-g.y));
} // Nothing of it lies over the words.
`;
    const CLOTH = [COMMON + `
in vec2 q;uniform sampler2D uPos,uEdge;uniform vec4 uArea;uniform vec3 uForm;uniform vec4 uLay,uPeg;uniform vec2 uPrint;uniform float uYaw;out vec2 uv;out vec3 vp,vn;out float ve,vl;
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
  // The design lies flat inside the drape. Only magnifying restores the whole cut.
  float field=rise(uPrint.x+.058,uPrint.x,abs(at.x-.5))*rise(uPrint.y+.103,uPrint.y,at.y);
  field*=rise(uLay.y+.015,uLay.y+.085,at.y);
  float x=(at.x-.5)*uLay.x;
  vec3 exact=vec3(x*cos(uYaw),-uLay.z-(at.y-uLay.y)*uLay.x,-x*sin(uYaw));
  exact+=vec3(sin(uYaw),0.,cos(uYaw))*side*.0002;
  // Two plies with a little air inside. Keep the side seams, the clip line and
  // the fastened tab thin. They must still meet when the piece is edge on.
  float air=uForm.z*T*rise(.042,.16,at.y-uLay.y)*rise(.926,.646,at.y);
  p+=vec3(sin(uYaw),0.,cos(uYaw))*side*air;
  float matchPhoto=uLay.w*mix(field,1.,uCam.w);
  p=uPeg.xyz+mix(p-uPeg.xyz,exact,matchPhoto)*uPeg.w;
  uv=vec2(side>0.?at.x:1.-at.x,at.y);vp=p;vn=nn;ve=T;vl=field;
  gl_Position=seen(p);
}`, LIGHT + `
in vec2 uv;in vec3 vp,vn;in float ve,vl;uniform sampler2D uPhoto;uniform vec4 uTone;uniform vec2 uGrip;uniform vec3 uBare;uniform float uFringe;out vec4 o;
void main(){
  vec4 t=texture(uPhoto,uv,-.7);
  float a=texture(uPhoto,uv).a;
  float b=clamp((a-.5)/max(fwidth(a)*1.3,.02)+.5,0.,1.);
  vec2 w=uv*uTone.y;float near=rise(.42,.14,max(fwidth(w.x),fwidth(w.y))/6.2832);
  if(uCast>.5){if(a<.5)discard;o=vec4(1);}else{
    float stay=kept()*(1.-uTone.z);if(stay<.004)discard;
    if(uFringe>.5){if(b<=0.||b>=.55)discard;}else if(b<.55)discard;
    vec3 c=uTone.w==1.?uBare:t.rgb/max(t.a,.02);
    vec3 n=normalize(vn),e=normalize(uCam.xyz-vp);
    // At a grazing angle both plies scatter the light. Blend through the
    // tangent instead of switching normals along a hard line on the fold.
    float face=dot(n,e),inside=rise(.16,-.16,face),diffuse=rise(.02,.56,abs(face));
    n=normalize(n+vec3(sin(w.x),sin(w.y),0.)*.018*near);
    n*=1.-2.*inside;
    float nl=mix(.53,dot(n,uL),diffuse),sh=mix(.88,shade(vp+n*.012,.008),diffuse);
    float turn=clamp(1.-abs(face),0.,1.);
    // One white balance in every pose. The lamp, folds, self-shadow and cotton
    // edge change the exposure only. Protect the print and avoid channel clipping.
    float hem=1.-rise(.035,.48,ve);
    float relief=.31*(nl-uL.z)-.132*(1.-sh)-.065*turn-.082*inside;
    float rim=hem*rise(.5,.10,c.r)*mix(.135,.08,uDay)*rise(.84,.34,uv.y);
    float luma=uTone.x*(.998+relief*(1.-.92*vl)*(1.-uCam.w)+rim);
    vec3 colour=c*vec3(1.,.992,.978);
    vec3 cloth=colour*min(max(luma,.55),1./max(.01,max(colour.r,max(colour.g,colour.b))));
    float h=abs(abs(uv.x-.5)-uGrip.y);
    float contact=rise(.029,.008,h)*rise(.068,.032,uv.y-uGrip.x);
    o=vec4(cloth*(1.-.34*contact),(uFringe>.5?b/.55:1.)*stay);
  }
}`];
    // The moving cord and its pegs share the same catenary and travelling pulse.
    const SOLID = [COMMON + `
in vec3 p,n;in float m;uniform vec4 uAt;uniform vec3 uBend;uniform vec2 uCord;uniform float uInset;
out vec3 vp,vn,local;flat out float kind;
vec3 turn(vec3 a){
  float c=cos(uBend.x),s=sin(uBend.x);
  a.xy=mat2(c,s,-s,c)*a.xy;
  c=cos(uAt.w);s=sin(uAt.w);a.xz=mat2(c,-s,s,c)*a.xz;return a;
}
void main(){
  kind=m;local=p;vp=turn(p+vec3(0.,0.,uInset))*uBend.y+uAt.xyz;vn=turn(n);
  if(m==6.){
    vec3 end=uAt.xyz+turn(vec3(0.,-.073,-.021+uInset))*uBend.y;
    vp=mix(vec3(uAt.x,-.05,-.087),end,p.y)+vec3(p.x,0.,p.z);
    kind=1.;
  }
  if(m==3.){
    vp.x=p.x*uCord.x;local.x=vp.x+uCord.y;
    vp.y+=.056*p.x*p.x+uWave*(1.-p.x*p.x)*cos(3.*p.x);
  }
  gl_Position=seen(vp);
}`, LIGHT + `
in vec3 vp,vn,local;flat in float kind;uniform vec3 uBend;uniform sampler2D uGrain;out vec4 o;
void main(){
  // Write every channel on both paths. Early return can lose alpha in the colour pass on Mac.
  if(uCast>.5){o=vec4(1);}else{
    float a=kept()*uBend.z;if(a<.002)discard;
    vec3 n=normalize(vn),eye=normalize(uCam.xyz-vp);
    float nl=max(0.,dot(n,uL)),sh=shade(vp+n*.006,.003);
    float grain=texture(uGrain,local.xy*vec2(2.,52.)+local.z*12.).r;
    float rough=.76;
    vec3 c=vec3(.38,.216,.114)*(.68+.62*grain);
    if(kind==1.){c=vec3(.81,.64,.4);rough=.31;}
    if(kind==2.){c=vec3(.224,.189,.153);rough=.46;}
    if(kind==3.){
      float twist=sin(local.x*496.+atan(n.y,n.z)*2.);
      c=vec3(.83,.70,.52)*(.89+.13*twist);
    }
    if(kind==4.)c=vec3(.802,.572,.335)*(.75+.46*texture(uGrain,local.xy*vec2(65.,2.)).r);
    if(kind==5.)c=vec3(.657,.431,.223)*(.8+.42*grain);
    float lamp=mix(rise(.95,-.28,vp.x),1.,uDay);
    vec3 light=mix(uGround,uSky,rise(-1.,1.,n.y))*.62+sh*nl*uSun*(.26+lamp*.74);
    float spec=pow(max(0.,dot(n,normalize(uL+eye))),mix(140.,12.,rough));
    vec3 finish=film(lin(c)*light+uSun*spec*sh*pow(1.-rough,3.));
    if(kind==5.)finish=mix(finish,vec3(1.,.748,.492),.31*rise(.131,.037,abs(local.x)));
    if(kind==4.)finish*=1.-.35*rise(.016,.002,abs(local.y+.006));
    if(kind==1.)finish*=1.-.5*rise(.014,.003,abs(vp.y+.023));
    o=vec4(finish,a);
  }
}`];
    const ROOM = ['in vec2 q;out vec2 s;void main(){s=q;gl_Position=vec4(q*2.-1.,0,1);}', LIGHT + `
in vec2 s;uniform sampler2D uStone,uLeaf;uniform vec4 uBox;out vec4 o;
void main(){
  vec2 centre=.5+.5*uLens.zw,at=(s-centre)/uBox.xy;
  vec2 uv=vec2(s.x,1.-s.y);
  vec3 c;float pool=0.;
  if(uDay>.5){
    vec2 rock=(uv-.5)*vec2(min(1.,uBox.z/1.5),min(1.,1.5/uBox.z))+.5;
    c=texture(uStone,rock).rgb;
    vec2 branch=vec2(at.x*.69+.442,.42-at.y*.69);
    branch+=uWave*vec2(1.5+sin(at.y*7.),cos(at.x*6.));
    float olive=textureLod(uLeaf,branch,2.35).a*rise(0.,.046,branch.x)*rise(0.,.057,branch.y);
    c*=1.-olive*vec3(.44,.396,.33)*rise(.52,.38,at.x);
    c=mix(c,vec3(1.,.944,.85),.09+.4*rise(.46,.85,at.x));
  }else{
    // The arch rises behind the title. Light grazes the stone just left of the hanger.
    vec2 stone=vec2(uv.x,mix(uv.y,.535-at.y*.447,uBox.w));
    if(uBox.w<.5)stone.x=uv.x-.22*rise(.0,.55,uv.x)*rise(1.42,.64,uv.x);
    c=texture(uStone,stone).rgb;
    c=mix(vec3(.145,.09,.055),c,rise(-.012,.04,stone.y)*rise(1.19,.93,stone.y));
    vec2 cone=(at+vec2(.026,-.018))*vec2(1.93,1.53);
    pool=1.-rise(.86,1.19,length(cone));
    float stoneLight=dot(c,vec3(.33,.51,.16));
    vec3 amber=vec3(.646,.465,.244)+vec3(.534,.523,.413)*stoneLight;
    amber+=vec3(.077,.051,.019)*rise(.53,-.12,at.x);
    c=mix(c,amber,pool);
  }
  vec2 ray=(s*2.-1.-uLens.zw)/uLens.xy;
  vec3 wall=uCam.xyz+vec3(ray,-1.)*(uCam.z+mix(.49,.185,uDay));
  vec2 st=lit(wall).xy*.5+.5;
  float d=rise(.5,.46,max(abs(st.x-.5),abs(st.y-.5)));
  float l=mix(5.,3.95,uDay);
  float sh=textureLod(uSoft,st,l).r*.63+textureLod(uSoft,st,l+1.).r*.37;
  c*=1.-sh*d*vec3(.43,.405,.338)*(1.-pool*.604);
  vec2 pixel=gl_FragCoord.xy;
  float line=rise(uKeep.y-120.,uKeep.y+14.,pixel.x);
  float header=rise(uKeep.z-99.,uKeep.z-18.,pixel.y);
  if(uDay>.5)c=mix(c,vec3(.997,.944,.847),.65*max(line,header));
  else{
    float copy=max(1.-rise(uKeep.x,uKeep.x+109.,pixel.x),rise(uKeep.z-166.,uKeep.z-26.,pixel.y));
    float y=dot(c,vec3(.25,.68,.07));
    c=mix(c,c*(.342/(.35+.66*y)),copy);
  }
  o=vec4(c,1.);
}`];

    let dead = false, raf = 0, last = 0, seen_ = false, ready = false, P = {}, M = {}, T = {}, cast, box = null, frame_ = { x: 0, y: 0, w: 300, h: 300 }, keep = [0, 1e5, 1e5, 1], words = { left: 0, right: 1e5, top: 0 }, fine = 1, busy = false, tick = 0, was = 0, time = 0, awake = 0, gust = -9, wave = 0, span = 1;
    const cam = { x: 0, y: -.42, z: EYE, vx: 0, vy: 0, vz: 0 }, go = { x: 0, y: -.42, z: EYE }; let detail, near = 0, F = 1000, spacing = .527, turnAt = 0, turnV = 0, want = 0, pull = 0, waits = true, apart = 0;
    const items = Array.from({ length: N }, (_, i) => ({ i, kind: null, key: '', art: [null, null], net: null, yaw: 0, spin: 0, spinV: 0, lean: 0, tail: 0, twist: 0, tug: 0, leanV: 0, face: 0, swap: 0, lift: 0, hx: 0, hy: 0, hz: 0, flat: 1, scale: 1, fade: 0, seed: i * 2.399 }));

    let offered;
    const ahead = () => ((round(want) % N) + N) % N;

    // ---- Small helpers for the card
    function program([vs, fs]) {
      const p = gl.createProgram();
      [vs, fs].forEach((x, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, HEAD + x); gl.compileShader(s); gl.attachShader(p, s); });
      ['q', 'p', 'n', 'm', 'seed'].forEach((n, i) => gl.bindAttribLocation(p, i ? i : 0, n)); gl.linkProgram(p); return p;
    }
    const good = p => { if (gl.getProgramParameter(p, gl.LINK_STATUS)) return p; throw Error(gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(p)); };
    const UNIT = { uPhoto: 0, uEdge: 1, uShade: 2, uGrain: 3, uSoft: 4, uPos: 5, uStone: 6, uLeaf: 7 };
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
    const draw = m => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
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
    // A shadow mask only. The branch is outside the frame, between sun and wall.
    function leaves() {
      const c = document.createElement('canvas'); c.width = c.height = 1024;
      const pen = c.getContext('2d');
      let seed = 211;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const branch = (x, y, angle, length, width) => {
        let a = angle;
        for (let i = 0; i < 12; i++) {
          a += (rnd() - .49) * .27;
          pen.beginPath(); pen.moveTo(x, y);
          x += cos(a) * length / 12; y += sin(a) * length / 12;
          pen.lineTo(x, y); pen.lineWidth = width * (1 - i / 14); pen.lineCap = 'round'; pen.stroke();
          if (width > 6) {
            if (i % 2 === 0) branch(x, y, a + (rnd() + .52) * (i % 4 ? -1 : 1), length * (.5 - i * .02), width * .31);
          } else {
            const u = a + (.3 + rnd() * .93) * (i % 2 ? 1 : -1), r = 21 + rnd() * 25;
            pen.beginPath(); pen.ellipse(x + r * cos(u), y + r * sin(u), r, 4 + rnd() * 7, u, 0, 2 * PI); pen.fill();
          }
        }
      };
      branch(-75, 56, .34, 675, 15); branch(475, -110, .67, 453, 11); branch(-126, 596, -.38, 245, 8);
      return c;
    }

    const over = () => { if (dead) throw Error('over'); };
    async function build() {
      over(); const ext = gl.getExtension('KHR_parallel_shader_compile'); // Before the first program: only then does the card compile beside the page.
      const plate = picture(garden ? '/media/store/garden/stone.webp' : '/media/store/room/alcove.webp');
      plate.catch(() => {});
      P = { cloth: program(CLOTH), solid: program(SOLID), room: program(ROOM) };
      if (!ext) {
        const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        await new Promise(go => setTimeout(go, 190));
        while (fence && !dead && !gl.isContextLost() && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise(go => setTimeout(go, 16));
        if (fence) gl.deleteSync(fence);
      }
      while (ext && Object.values(P).some(p => !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) && !gl.isContextLost()) await new Promise(go => setTimeout(go, 12)); over();
      Object.values(P).forEach(p => put(good(p), UNIT));
      M.cloth = phone ? grid(44, 46) : grid(72, 74); M.shade = grid(26, 28); M.page = grid(1, 1);
      const arc = (x, y, z, r, a, b, wire) => curve(32, t => [x + r * cos(mix(a, b, t)), y + r * sin(mix(a, b, t)), z, wire]);
      if (garden) {
        M.rail = tubes([{ m: 3, path: curve(72, t => [2 * t - 1, 0, -.012, .0058]) }]);
        M.ring = tubes([
          { m: 2, path: arc(0, .056, -.025, .028, 0, PI * 2, .005) },
          { m: 2, path: [[0, .056, -.15, .02], [0, .056, -.049, .013], [0, .056, -.026, .009], [0, .056, -.017, 0]] },
          { m: 4, path: curve(52, t => [.042 * t - .021, .056 + .008 * cos(31 * t), -.015 + .008 * sin(31 * t), .0042]) }
        ]);
        for (const name of ['baby', 'toddler']) {
          const k = KINDS[name];
          M[name] = tubes([-1, 1].flatMap(dir => {
            const x = dir * k.peg * k.size;
            const jaw = side => ({ m: 4, sides: 8, path: [[-.043, .016, 0], [-.042, .016, .008], [-.025, .018, .009], [-.016, .019, .007], [.006, .016, .008], [.046, .026, .007], [.047, .026, 0]].map(([y, z, r]) => [x + y * .085 * dir, y, side * z, r, 1.6]) });
            return [jaw(-1), jaw(1),
              { m: 2, path: arc(x, .008, .017, .009, 0, PI * 2, .0026) },
              { m: 2, path: [[x - .013, -.005, .024, .0021], [x + .013, -.005, .024, .0021]] }];
          }));
        }
      } else {
        M.rail = tubes([{ m: 0, sides: 32, path: [[.016, 0, -.087, .024], [6, 0, -.087, .024]] }]);
        // The hook stays on the rail. The swivel below it turns with the hanger.
        M.socket = tubes([{ m: 2, sides: 32, path: [[0, 0, -.09, 0], [.006, 0, -.09, .043], [.021, 0, -.09, .042], [.026, 0, -.09, .034], [.032, 0, -.09, .031], [.039, 0, -.09, .024]] },
          { m: 1, sides: 24, path: [[.02, 0, -.09, .043], [.024, 0, -.09, .043]] }]);
        M.stem = tubes([{ m: 6, path: [[0, 0, 0, .005], [0, 1, 0, .005]] }]);
        M.hook = tubes([{ m: 1, path: [...arc(0, 0, -.087, .034, -.16, PI * 1.5, .0046), [0, -.066, -.087, .0046]] }]);
        M.hanger = tubes([
          { m: 5, sides: 18, path: curve(48, t => {
            const x = .428 * t - .214, d = abs(x);
            return [x, -.086 - .296 * d + .009 * exp(-d * 34), -.026, (.012 + .012 * exp(-d * 16)) * ease(.214, .184, d)];
          }) },
          { m: 1, path: [[0, -.058, -.026, .008], [0, -.084, -.026, .008]] }
        ]);
        M.pants = tubes([
          { m: 1, path: [[0, -.059, -.014, .004], [0, -.086, -.014, .004]] },
          { m: 5, path: [[-.17, -.08, -.016, .011], [.17, -.08, -.016, .011]] },
          ...[-1, 1].flatMap(dir => {
            const x = dir * KINDS.pants.clips * KINDS.pants.size;
            return [{ m: 1, path: [[x, -.074, -.02, .008], [x, -.083, .017, .009], [x, -.092, .023, .011, 1.6], [x, -.117, .023, .011, 1.6], [x, -.12, .024, .002]] },
              { m: 2, path: [[x, -.112, .031, .004, 4], [x, -.12, .031, .004, 4]] }];
          })
        ]);
        M.caps = tubes([{ m: 1, path: [[0, -.058, -.015, .006], [0, -.138, -.019, .007], [0, -.151, -.008, .008], [0, -.135, -.004, .008], [0, -.129, -.005, .009], [0, -.126, -.005, 0]] }]);
      }
      T.grain = texture(3, cloud(192), { inner: gl.R8, form: gl.RED, w: 192, h: 192, wrap: gl.REPEAT });
      T.leaf = texture(7, garden ? leaves() : new Uint8Array(4), { w: 1, h: 1 });
      const stone = await plate; over(); T.stone = texture(6, stone);

      const S = phone ? 1024 : 1536; cast = { S, depth: gl.createTexture(), none: gl.createTexture(), fb: gl.createFramebuffer() };
      for (const [t, n] of [[cast.none, 1], [cast.depth, S]]) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); for (const [k, v] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE], ['COMPARE_MODE', gl.COMPARE_REF_TO_TEXTURE], ['COMPARE_FUNC', gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v); }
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
      if (!nets[kind]) {
        const net = cut(kind, source || main);
        if (!net) return false;
        nets[kind] = net;
      }
      const slot = g.next || g;
      if (slot.key === key && !g.gone) {
        photos.forEach((img, j) => { if (img) { slot.art[j] ||= texture(0, img); img.close?.(); } });
        return wake();
      }
      g.gone = false;
      if (g.next) { scrap(g.next); g.next = null; } // Chosen again before the last one came round.
      const next = { kind, key, single, art: photos.map(img => img && texture(0, img)), bare };
      if (!old || !twirl || still() || g.i !== ahead() || offered) {
        scrap(g); Object.assign(g, next); fit(g); g.lift = old || still() ? 1 : 0;
        if (old && offered === key && !still()) { g.swap = .001; wake(1.2); }
      }
      else { g.next = next; g.swap = .001; }
      photos.forEach(img => img?.close?.()); wake(g.next ? 2.65 : .5);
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
      const n = g.net = nets[g.kind]; if (!n) return;
      g.body = new Float32Array(n.n * 4); g.p = new Float32Array(n.n * 4); g.o = new Float32Array(n.n * 3); if (g.tex) gl.deleteTexture(g.tex); g.tex = texture(5, g.p, { inner: gl.RGBA32F, form: gl.RGBA, type: gl.FLOAT, w: n.nx, h: n.ny, mips: false, near: true });
      hang(g); settle(g);
    }
    const spring = (o, x, v, to, hz, damp, dt) => { const w = 2 * PI * hz; o[v] += (w * w * (to - o[x]) - 2 * damp * w * o[v]) * dt; o[x] += o[v] * dt; };
    const bent = d => ((d % N) + N * 1.5) % N - N / 2; // The shorter way round.
    const lineY = x => .056 * x * x + wave * (1 - x * x) * cos(3 * x);
    function hang(g) {
      const d = bent(g.i - turnAt), far = abs(d), edge = ease(0, 1, far);
      const change = .51 * sin(PI * g.swap) ** 2 * (1 - edge);
      g.edge = edge;
      // The next hanger enters from beyond the frame, never through another garment.
      g.visible = ease(1.49, 1.04, far);
      if (garden) {
        g.hx = min(spacing, span - .074) * d;
        g.scale = 1 - .355 * edge;
        g.yaw = g.spin + change;
        // Use the chord between the actual two bites of the pegs, even on the reverse.
        const x = clamp(g.hx / span, -1, 1), k = KINDS[g.kind];
        const r = k.peg * k.size * g.scale, step = r * cos(g.yaw) / span;
        const a = lineY(x - step), b = lineY(x + step);
        g.hy = lineY(x);
        g.rise = (a + b) / 2 - g.hy;
        g.tilt = Math.atan((b - a) / (2 * r));
      } else {
        g.hx = spacing * d;
        g.hz = -.165 * edge;
        // As the eye closes in on the cap, keep the two longer pieces
        // inside the rail. Neither waist nor sleeve should meet the heading.
        g.scale = 1 - (.307 + .205 * ease(.52, .365, spacing)) * edge;
        g.yaw = g.spin + change - sign(d) * .59 * edge;
      }
    }

    // The solver works in the moving frame of the fastening. Transport the two
    // plies together before projecting them so a fast turn cannot twist the snaps
    // into a point. Bending and torsion travel from the shoulders down each row.
    function pose(g) {
      const n = g.net, p = g.p, body = g.body;
      for (let j = 0; j < n.ny; j++) {
        const row = j * n.nx, t = n.low[row + (n.nx >> 1)];
        const free = ease(.22, .923, t);
        const roll = mix(g.lean, g.tail, free), yaw = g.yaw - g.twist * free;
        const a = garden ? mix(g.tilt, roll, ease(.065, .295, t)) : roll;
        const c = cos(yaw), s = sin(yaw), ca = cos(a), sa = sin(a);
        const lift = garden ? g.rise / g.scale * (1 - ease(.052, .22, t)) : 0;
        for (let i = row; i < row + n.nx; i++) {
          const b = i * 4, X = body[b], Y = body[b + 1], Z = body[b + 2];
          const x = X * ca - Y * sa;
          p[b] = g.hx + x * c + Z * s;
          p[b + 1] = g.hy + lift + X * sa + Y * ca;
          p[b + 2] = g.hz - x * s + Z * c;
        }
      }
      g.fresh = true;
    }
    function settle(g) {
      const n = g.net;
      if (!n) return;
      for (let i = 0; i < n.n; i++) {
        g.body[i * 4] = g.o[i * 3] = n.rest[i * 2];
        g.body[i * 4 + 1] = g.o[i * 3 + 1] = n.rest[i * 2 + 1];
        g.body[i * 4 + 2] = g.o[i * 3 + 2] = n.depth[i];
      }
      pose(g);
    }
    function swing(g, dt, times) {
      const n = g.net, k = KINDS[g.kind], p = g.body, o = g.o;
      const keep = exp(-dt * (13.2 + k.heavy)), d2 = dt * dt;
      const c = cos(g.yaw), s = sin(g.yaw);
      for (let i = 0; i < n.n; i++) {
        if (!n.live[i] || n.held[i]) continue;
        const a = i * 4, b = i * 3, X = n.rest[i * 2], Y = n.rest[i * 2 + 1];
        const vx = (p[a] - o[b]) * keep, vy = (p[a + 1] - o[b + 1]) * keep, vz = (p[a + 2] - o[b + 2]) * keep;
        const l = n.low[i], pull = mix(490, 96 + 63 * k.heavy, max(n.free[i], ease(.22, .91, l)));
        const wind = g.wind * l * (1.28 - k.heavy);
        const ripple = sin(X * 12 + Y * 6 + time * 3.8 + g.seed) * wind;
        o[b] = p[a]; o[b + 1] = p[a + 1]; o[b + 2] = p[a + 2];
        const h = g.hand;
        if (h) {
          const dx = g.p[a] - h.x, dy = g.p[a + 1] - h.y, push = exp(-(dx * dx + dy * dy) / .018) * l * d2;
          p[a] += (h.fx * c + h.fz * s) * push; p[a + 1] -= h.fy * push; p[a + 2] += (h.fx * s - h.fz * c) * push;
        }
        p[a] += vx + ((X - p[a]) * pull + .6 * wind) * d2;
        p[a + 1] += vy + ((Y - p[a + 1]) * pull - abs(wind) * .24) * d2;
        p[a + 2] += vz + ((n.depth[i] - p[a + 2]) * pull + 2.4 * ripple - wind) * d2;
      }
      const { A, B, L: len, WA, WB, T: all } = n;
      for (let r = 0; r < times; r++) for (let t = 0; t < all; t++) {
        const a = A[t] * 4, b = B[t] * 4, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], q = len[t], f = q / (x * x + y * y + z * z + q) - .5, u = f * WA[t], v = f * WB[t];
        p[a] -= x * u; p[a + 1] -= y * u; p[a + 2] -= z * u; p[b] += x * v; p[b + 1] += y * v; p[b + 2] += z * v;
      }
      pose(g);
    }
    function ghosts(g) {
      const h = g.net.ghosts, p = g.p;
      for (let i = 0; i < h.length; i += 7) { const me = h[i + 6] * 4; for (let c = 0; c < 3; c++) { let v = 0; for (let k = 0; k < 6; k += 2) v += 2 * p[h[i + k] * 4 + c] - p[h[i + k + 1] * 4 + c]; p[me + c] = v / 3; } }
    }
    // One loading and release. A 180 ms delay at the hem gives roughly four
    // degrees of lag at peak velocity and a quiet end after 1.4 seconds.
    const pulse = t => ease(0, .38, t) * (1 - ease(.315, 1.215, t));
    function step(dt) {
      time += dt;
      const quiet = still() || !awake;
      if (quiet) {
        turnAt = want; turnV = wave = 0; apart = near ? 1 : 0;
        Object.assign(cam, go, { vx: 0, vy: 0, vz: 0 });
      } else {
        const w = 2 * PI * (garden ? 1.07 : 1.26), d = .986;
        turnV += (w * w * (want - turnAt) - 2 * d * w * turnV) * dt; turnAt += turnV * dt;
        for (const a of ['x', 'y', 'z']) spring(cam, a, 'v' + a, go[a], .95, 1, dt);
        apart += ((near ? 1 : 0) - apart) * (1 - exp(-dt * 7));
        const t = time - gust;
        wave = garden ? .015 * pulse(t - (pull ? .04 : .47)) + .002 * clamp(turnV, -2, 2) : 0;
      }
      const piece = items[ahead()].kind;
      const gap = garden ? (piece === 'toddler' ? .615 : .528) : piece === 'caps' ? .365 : piece === 'pants' ? .525 : .594;
      spacing = quiet ? gap : mix(spacing, gap, 1 - exp(-6 * dt));
      const middle = frame_.x + frame_.w / 2;
      span = max(.38, (min(middle, box.width - middle, words.right - middle) - (phone ? 17 : 28)) * cam.z / F);
      items.forEach(g => {
        if (!g.kind) return;
        if (quiet) {
          if (g.next) change(g);
          Object.assign(g, { spin: g.face * PI, spinV: 0, goal: undefined, lean: 0, tail: 0, twist: 0, tug: 0, leanV: 0, lift: 1, swap: 0, flat: g.i === ahead() ? 1 : 0, fade: g.gone || (g.i === ahead() ? covered?.() : near) ? 1 : 0 });
          hang(g); settle(g); return;
        }
        if (g.goal !== undefined) {
          // A brief push into the turn, followed by a longer, soft release.
          const t = clamp((time - g.start) / 1.08, 0, 1);
          const phase = 1 - (1 - t) ** 3 * (1 + 3 * t), next = mix(g.from, g.goal, phase);
          g.spinV = (next - g.spin) / dt;
          g.spin = next;
          if (phase === 1) { g.goal = undefined; g.spin = g.face * PI; g.spinV = 0; }
        }
        if (g.swap) {
          g.swap += dt / .74;
          if (g.next && g.swap >= .5) change(g);
          if (g.swap >= 1) g.swap = 0;
        }
        const front = g.i === ahead();
        hang(g);
        const delay = garden && !pull ? .67 + .64 * g.hx : .035;
        const t = time - gust - delay;
        const drive = (pull || 1) * (1 - apart) * (1 - (garden ? .2 : .26) * g.edge);
        const angle = drive * .113 * cos(g.spin);
        spring(g, 'tug', 'leanV', 0, 1.18, 1, dt);
        g.wind = drive * pulse(t) * (garden ? 1.42 : .86);
        g.lean = g.tug + angle * pulse(t);
        g.tail = g.kind === 'caps' ? g.lean : g.tug + angle * pulse(t - .18);
        g.twist = clamp(.016 * g.spinV, -.07, .07);
        const moving = max(abs(turnV), abs(g.spinV), abs(g.leanV), abs(g.tail) * 4, g.wind, g.swap, g.hand ? 1 : 0);
        const flat = front ? ease(.096, .003, moving) * (1 - g.edge) : 0;
        g.flat += (flat - g.flat) * (1 - exp(-dt * (g.flat > flat ? 13 : 5)));
        g.fade += ((g.gone || front && covered?.() ? 1 : !front ? apart : 0) - g.fade) * (1 - exp(-dt * 12));
        g.lift += (1 - g.lift) * (1 - exp(-5 * dt));
        if (g.net && !g.gone && g.fade < .97) {
          if (g.kind === 'caps' || !front && (busy || g.visible < .1)) settle(g);
          else swing(g, dt, front ? (busy ? 2 : 5) : 1);
        }
      });
    }

    function change(g) { const n = g.next, other = n && n.kind !== g.kind; g.next = null; if (!n) return; scrap(g); Object.assign(g, n); if (other) fit(g); }

    // ---- The picture
    const X_ = unit(cross([0, 1, 0], L)), Y_ = cross(L, X_), HALF = garden ? [1.45, 1.15, 2.6] : [1.35, 1.05, 2.4], MID = [0, -.35, -.12];
    const lightRows = { uLx: [...X_.map(v => v / HALF[0]), -dot(X_, MID) / HALF[0]], uLy: [...Y_.map(v => v / HALF[1]), -dot(Y_, MID) / HALF[1]], uLz: [...L.map(v => -v / HALF[2]), dot(L, MID) / HALF[2]] };
    const eye = cast_ => ({ ...lightRows, uCam: [cam.x, cam.y, cam.z, apart], uLens: [2 * F / box.width, 2 * F / box.height, 2 * (frame_.x + frame_.w / 2) / box.width - 1, 1 - 2 * (frame_.y + frame_.h / 2) / box.height], uL: L, uCast: cast_ ? 1 : 0, uDay: garden ? 1 : 0, uWave: wave, uSun: SUN, uSky: SKY, uGround: GROUND, uKeep: keep, uTitle: canvas.height * (1 - words.bottom / box.height) });
    const current = g => !offered || g.i !== ahead() || g.key === offered;
    const shown = g => current(g) && g.kind && g.art[g.face] && (g.single || g.i === ahead() || g.art.every(Boolean)) && g.lift > .02 && g.fade < .97;
    function solids() {
      const place = (mesh, x, y, z, yaw = 0, lean = 0, scale = 1, opacity = 1, inset = 0) => {
        put(P.solid, { uAt: [x, y, z, yaw], uBend: [lean, scale, opacity], uInset: inset }); draw(mesh);
      };
      put(P.solid, { uCord: [span, turnAt * min(spacing, span - .074)] });
      if (garden) {
        place(M.rail, 0, 0, 0);
        for (const dir of [-1, 1]) place(M.ring, dir * span, 0, 0);
      } else {
        const left = (words.left + 18 - frame_.x - frame_.w / 2) * (cam.z + .09) / F;
        place(M.rail, left, 0, 0);
        place(M.socket, left, 0, 0);
      }
      for (const g of items) {
        if (!shown(g) || !g.visible) continue;
        const alpha = (1 - g.fade) * g.visible;
        // Recess the wood along the hanger normal, including at oblique angles.
        const hanger = !M[g.kind], inset = hanger ? .026 - .038 * cos(g.yaw) : 0;
        if (!garden) {
          place(M.hook, g.hx, 0, 0, 0, 0, 1, alpha);
          place(M.stem, g.hx, 0, g.hz, g.yaw, g.lean, g.scale, alpha, inset);
        }
        place(hanger ? M.hanger : M[g.kind], g.hx, g.hy + (g.rise || 0), g.hz, g.yaw, garden ? g.tilt : g.lean, g.scale, alpha, inset);
      }
    }
    function cloths(cast_, fringe) {
      items.forEach(g => {
        if (!shown(g) || !g.visible) return;
        const k = KINDS[g.kind], dim = 1 - (garden ? .063 : .084) * g.edge;

        gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, g.tex); if (g.fresh) { ghosts(g); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, g.net.nx, g.net.ny, gl.RGBA, gl.FLOAT, g.p); g.fresh = false; }
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g.net.edge);
        for (const side of [1, -1]) {
          if (side < 0 && g.single) continue;
          const j = side > 0 ? 0 : 1, art = detail?.key === g.key && detail.side === j ? detail.tex : g.art[j] || g.art[1 - j]; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, art);
          put(P.cloth, { uArea: g.net.area, uPrint: k.ink, uGrip: [k.top, k.peg || k.clips || 2], uLay: [k.size, k.top, k.drop, g.flat], uPeg: [g.hx, g.hy, g.hz, g.scale], uYaw: g.yaw, uForm: [side, k.thick * k.size, k.loft * k.size], uTone: [dim, 1150, 1 - (1 - g.fade) * g.visible, g.art[j] ? 0 : 1], uBare: g.bare, uFringe: fringe ? 1 : 0 }); draw(cast_ ? M.shade : M.cloth);
        }
      });
    }
    function paint() {
      if (!ready || dead || !seen_ || document.hidden || !box || gl.isContextLost()) return;
      const px = min(4096 / box.height, clamp(devicePixelRatio || 1, 1.5, 2) * (awake > 0 ? fine : 1)), W = max(2, round(box.width * px)), H = max(2, round(box.height * px)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      { const q = W / box.width; keep = [words.left * q - 1, words.right * q + 1, H - max(words.top, mix(-200, frame_.y - 8, apart)) * q + 1, 10 * q]; }
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
      const bind = (slot, t) => { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, t); };
      bind(2, cast.none); bind(4, null); bind(3, T.grain);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cast.fb); gl.viewport(0, 0, cast.S, cast.S); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      let e = eye(true); put(P.cloth, e); put(P.solid, e); cloths(true); solids();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(4, T.soft); gl.generateMipmap(gl.TEXTURE_2D); bind(2, cast.depth); bind(6, T.stone); bind(7, T.leaf);
      gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); e = eye(false);
      gl.disable(gl.DEPTH_TEST);
      put(P.room, { ...e, uBox: [frame_.w / box.width, frame_.h / box.height, box.width / box.height, phone ? 1 : 0] }); draw(M.page);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); // Only where a piece fades before the words.
      put(P.solid, e); solids(); put(P.cloth, e); cloths(false);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); cloths(false, true);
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
      awake = max(0, awake - max(0, gap));
      const elapsed = min(gap, .046), steps = gap <= 0 ? 0 : busy && gap < .023 ? 1 : 2;
      for (let i = 0; i < steps; i++) step(min(.023, elapsed / steps));
      if (steps) for (const g of items) g.hand = null;
      paint(); if (!still() && awake > 0) wake(); else last = 0;
    }
    const wake = (t = 0) => { awake = max(awake, t); if (!raf && ready && seen_ && !dead) raf = requestAnimationFrame(frame); };
    function aim() {
      const g = items[ahead()], k = KINDS[g.kind || 'denim'], high = (k.low - k.top) * k.size;
      const wide = k.hat ? .74 : k.clips ? .87 : garden ? (g.kind === 'baby' ? .78 : .88) : g.kind === 'high-neck' ? 1.24 : 1.19;
      let mid = -(k.drop + high / 2) + (garden ? .028 : .034);
      let span = max((high + (garden ? .145 : .258)) / frame_.h, wide / frame_.w);
      // Keep the hem above the existing controls, including the wide model button.
      if (phone && (k.clips || g.kind === 'toddler' || g.kind === 'high-neck' || g.kind === 'crew')) {
        const top = garden ? .118 : .082;
        span = max((high + k.drop + top) / max(1, frame_.h - 56), wide / frame_.w);
        mid = (top - high - k.drop - 56 * span) / 2;
      }
      if (near) {
        let [s, y] = near;
        // Leave the collar or waistband inside the close-up on a narrow screen.
        if (phone && !k.hat) {
          y = min(y, k.top + (g.kind === 'pants' ? .265 : .235));
          s = min(s, .428 / (y - k.top));
        }
        mid = -((y - k.top) * k.size + k.drop);
        span = k.size / s / (phone ? 1 : .78) / min(frame_.w, frame_.h);
      }
      F = 1.02 / max(.0001, max(1.23 / frame_.h, 1 / frame_.w)) * EYE * (phone ? 1.02 : 1); // The lens stays; the eye walks.
      Object.assign(go, { x: 0, y: mid, z: max(.80, F * span) });
    }
    const api = {
      size(b, f, w) { const first = !box; box = b; frame_ = f; words = w; aim(); if (first || still()) Object.assign(cam, go); wake(.5); if (ready) paint(); },
      wear: (i, ...a) => { if (wear(items[i], ...a) === false) return false; aim(); if (waits) Object.assign(cam, go); },
      choose(i, key) {
        const zoomed = near;
        offered = key;
        near = 0;
        const by = bent(i - want);
        want += by; aim();
        if (by) { pull = sign(by); gust = time; wake(3.35); }
        // The purchase action changes in the same task. Keep its hanger nearest
        // the center even on a long skip, then let the spring finish the slide.
        if (!offered) return;
        const g = items[i];
        if (g.next?.key === offered) change(g);
        // From the small cap to a larger piece the eye steps back first, a little too far, and comes near again.
        const far = by && go.z > cam.z * 1.08;
        if (zoomed || far) { Object.assign(cam, go, { z: go.z * (far ? 1.05 : 1), vx: 0, vy: 0, vz: 0 }); apart = 0; }
        if (by || abs(turnAt - want) > .29) {
          turnAt = want - sign(by || want - turnAt) * .29; turnV = 0;
          for (const item of items) if (item.net) { hang(item); pose(item); }
        }
        g.fade = 0;
      },
      face(i, back, unseen) { // Behind the photo of the model a piece turns at once.
        const g = items[i], to = back ? 1 : 0;
        if (g.face === to && !unseen) return;
        g.face = to;
        if (unseen || !g.art.every(Boolean)) {
          g.spin = to * PI; g.spinV = 0; g.goal = undefined;
          if (g.kind) { hang(g); settle(g); }
          if (unseen) { gust = time; pull = 0; }
        } else {
          g.from = g.spin; g.start = time;
          g.goal = (g.goal ?? round(g.spin / PI) * PI) + PI;
        }
        wake(3.35);
      },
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
        const changed = !!near !== !!z; near = z; aim(); wake(changed ? 2.35 : 0);
      },
      enter() { if (!waits) return; waits = false; if (!still()) { turnAt = want - (garden ? 0 : offered ? .29 : .73); gust = time; pull = 0; items.forEach(g => { if (g.kind) { hang(g); settle(g); g.lift = 1; } }); } wake(3.35); },
      where(u, v) { // Where a place of the cloth in front is seen now.
        const g = items[ahead()], k = KINDS[g.kind], { p, net: { nx, ny, area: [a, b, w, h] } } = items[ahead()], x = (u - a) / w * (nx - 1), y = (v - b) / h * (ny - 1), i = floor(x), j = floor(y), q = (k, l, c) => p[((j + l) * nx + i + k) * 4 + c], real = c => mix(mix(q(0, 0, c), q(1, 0, c), x - i), mix(q(0, 1, c), q(1, 1, c), x - i), y - j);
        const X = (u - .5) * k.size, flat = [g.hx + X * cos(g.yaw), g.hy - k.drop - (v - k.top) * k.size, g.hz - X * sin(g.yaw)];
        const [width, bottom] = k.ink;
        const field = ease(width + .058, width, abs(u - .5)) * ease(bottom + .103, bottom, v) * ease(k.top + .015, k.top + .085, v);
        const at = c => mix(real(c), flat[c], g.flat * mix(field, 1, apart)), z = (cam.z - at(2)) / F;
        return [frame_.x + frame_.w / 2 + (at(0) - cam.x) / z, frame_.y + frame_.h / 2 - (at(1) - cam.y) / z];
      },
      look(on) { if (seen_ === on) return; seen_ = on; if (on) wake(); else { cancelAnimationFrame(raf); raf = last = 0; } },
      push(dx) { const g = items[ahead()]; g.leanV = clamp(g.leanV + dx * .012, -2, 2); wake(2); },
      touch(x, y, vx, vy) { // A hand that brushes over the piece in front.
        const g = items[ahead()]; if (!g.net || waits || still()) return;
        // One bounded force per frame, independent of pointer sampling frequency.
        const k = (cam.z - g.hz) / F, h = g.hand ||= { fx: 0, fy: 0, fz: 0 };
        h.x = cam.x + (x - frame_.x - frame_.w / 2) * k;
        h.y = cam.y - (y - frame_.y - frame_.h / 2) * k;
        h.fx = clamp(h.fx + vx * k * 150, -4, 4);
        h.fy = clamp(h.fy + vy * k * 100, -2, 2);
        h.fz = min(5, h.fz + hypot(vx, vy) * k * 170);
        if (vx || vy) wake(2);
      },
      redraw() { wake(); }, paint, ready: null,
      destroy() { if (dead) return; dead = true; cancelAnimationFrame(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); onLost?.(); },
      missing(keys) { items.forEach((g, i) => { g.gone = !!g.kind && (g.next ?? g).key !== keys[i]; }); wake(1); }, // What was not chosen does not stay on the rail when its picture is late.
      get front() { const g = items[ahead()]; return { key: current(g) && g.art[g.face] ? g.key : '', sides: g.art.map(Boolean), stands: !g.next && !!shown(g), aligned: abs(turnAt - want) < .1 && cos(g.spin - g.face * PI) > .98 && g.fade < .1 && !g.swap }; },
      get state() { return { ready, awake, flat: items[ahead()].flat, fine, busy, turnAt, want, cam: { ...cam }, items: items.map(g => [g.kind, g.key, g.spin, g.lift, !!g.net, g.fade, g.art.map(Boolean), !!shown(g), g.yaw]) }; }
    };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead) { dead = true; cancelAnimationFrame(raf); onLost?.(); } });
    api.ready = Promise.resolve().then(build).then(() => { if (dead) return false; ready = true; onReady?.(); return true; }).catch(e => { if (!dead) { console.warn('wardrobe', e.message); api.destroy(); } return false; });
    return api;
  };

  // ---- Follow the page selection
  const catalog = document.getElementById('store-grid');
  const waiting = () => catalog?.hidden || catalog?.hasAttribute('aria-busy');
  const observeCatalog = observer => {
    if (catalog) observer.observe(catalog, { attributes: true, attributeFilter: ['hidden', 'aria-busy'] });
  };
  function live(section) {
    const stage = section.querySelector('.collection-stage'), garden = section.id === 'kids', select = section.querySelector('select'), flip = section.querySelector('.collection-flip'), buttons = [...section.querySelectorAll('.collection-pieces button')];
    const offer = section.querySelector('.collection-offer');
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
      end.abort(); cancelAnimationFrame(resize); shown = false; asked++; clearTimeout(late); clearTimeout(gaps); watchers.forEach(w => w.disconnect()); section.classList.remove('is-live', 'is-photo', 'is-changing'); canvas.remove(); delete section.wardrobe; api?.destroy();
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
      if (paper.matches || calm.matches || waiting() || navigator.connection?.saveData) return watch();
      const ready = right();
      section.classList.toggle('is-changing', !ready && !!offer && !offer.hidden);
      if (ready) { clearTimeout(late); late = 0; returning = false; section.classList.add('is-live'); }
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
      const unseen = was.view === 'model' && view !== 'model';
      const key = offer && !offer.hidden ? piece + '/' + pattern : null;
      const changed = piece !== was.piece || pattern !== was.pattern || key !== was.key;
      was = { piece, pattern, view, key };
      api.choose(here, key);
      section.classList.toggle('is-photo', view === 'model' && !calm.matches && !paper.matches);
      api.face(here, view !== 'model' && !!side(piece, pattern, view), unseen); close();
      // Never present the old canvas beside a new price. Until its texture is
      // decoded the selected source photo covers the empty central position.
      if (key && changed && !first) api.paint();
      check();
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
    const seen = new MutationObserver(list => {
      if (list.some(m => m.target === offer || [...m.addedNodes].some(n => n.tagName === 'IMG'))) follow();
      else close();
    });
    seen.observe(stage, { childList: true, attributes: true, attributeFilter: ['class'] });
    if (offer) seen.observe(offer, { attributes: true, attributeFilter: ['hidden'] });
    function fit() {
      const r = section.getBoundingClientRect(), s = stage.getBoundingClientRect();
      const head = section.querySelector('.collection-heading').getBoundingClientRect(), side = head.right <= s.left || head.left >= s.right;
      const high = r.height;
      canvas.style.height = high + 'px';
      api.size({ width: r.width, height: high }, { x: s.left - r.left + (side && !garden ? r.width * .028 : 0), y: s.top - r.top, w: s.width, h: s.height }, {
        left: side && !garden ? head.right - r.left + 4 : -200, right: side && garden ? head.left - r.left - 5 : r.width + 200,
        top: side ? -200 : head.bottom - r.top - 16, bottom: head.bottom - r.top - 8
      });
    }
    let resize = 0, visible = false;
    function watch() {
      if (navigator.connection?.saveData) return plain();
      const photo = calm.matches || paper.matches || waiting();
      if (photo) section.classList.remove('is-live', 'is-photo', 'is-changing');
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
    observeCatalog(menu);
    menu.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    eye.observe(canvas); watchers.push(seen, wide, eye, menu);
    on(document, 'visibilitychange', watch); on(calm, 'change', watch); on(paper, 'change', watch);
    if (navigator.connection?.addEventListener) on(navigator.connection, 'change', watch);
    watch();
    // A hand slides the hangers or draws the line; a tap turns the garment; a mouse that passes brushes the cloth.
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
  const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/store-live.css?v=5' });
  if (catalog) new IntersectionObserver(l => catalog.classList.toggle('is-near', l.at(-1).isIntersecting), { rootMargin: '1500px' }).observe(catalog);
  sheet.onload = () => document.querySelectorAll('.store-page .collection').forEach(section => {
    const pending = new AbortController();
    let close = section.contains(document.querySelector(':target'));
    const start = () => {
      if (!close || calm.matches || paper.matches || waiting() || navigator.connection?.saveData) return;
      near.disconnect(); availability.disconnect(); pending.abort();
      live(section);
    };
    const availability = new MutationObserver(start);
    observeCatalog(availability);
    const near = new IntersectionObserver(l => { close = l.at(-1).isIntersecting; start(); }, { rootMargin: round(innerHeight / 3) + 'px' });
    for (const q of [calm, paper]) q.addEventListener('change', start, { signal: pending.signal });
    near.observe(section); start();
  });
  document.head.append(sheet);
})();
