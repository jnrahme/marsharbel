/* WebGL2 clothes cut from the page's photographs. The page owns selection and fallback. */
(() => {
  // This file is its own worker too: there the photographs are unpacked and made small, so that no swipe waits for them.
  const FINER = { resizeQuality: 'high', premultiplyAlpha: 'premultiply' };
  if (!self.document) {
    onmessage = ({ data: [id, photo, size] }) => createImageBitmap(photo, { ...FINER, ...size }).then(img => postMessage([id, img], [img]), () => postMessage([id]));
    return;
  }
  const own = document.currentScript?.src; if (!window.storeSway) return; // The photographs stay.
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

  // The cloth moves as it does on the shirt rack. Heavy pieces keep the time of a hoodie.
  const { spring, lean, cloth, TEE, HOODIE } = storeSway, gives = g => ({ denim: .6, caps: .3 })[g.kind] || 1, sway = k => (k.heavy > .5 ? HOODIE : TEE).slice();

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
    const at = (i, j) => j * nx + i, known = new Uint8Array(n), body = new Float32Array(n * 3), free = new Float32Array(n);
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let hit = 0; const a = max(0, floor((u0 + i * dx) * F)), b = min(F - 1, floor((u0 + (i + 1) * dx) * F)), c = max(0, floor((v0 + j * dy) * F)), e = min(F - 1, floor((v0 + (j + 1) * dy) * F));
      for (let y = c; y <= e; y++) for (let x = a; x <= b; x++) if (d[y * F + x] > .9) hit++;
      if (hit > 1) for (const q of [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)]) known[q] = 1;
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = at(i, j), r = drape(k, u0 + i * dx - .5, v0 + j * dy); body.set(r.slice(0, 3), p * 3); free[p] = r[3]; }
    // Points outside the cloth continue its line, so the edge of a garment stays whole.
    const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    for (let ring = 0; ring < 2; ring++) {
      const found = [];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!known[at(i, j)]) {
        const pairs = WAYS.map(([p, q]) => [i + p, j + q, i + 2 * p, j + 2 * q]).filter(([a, b, c, e]) => c >= 0 && e >= 0 && c < nx && e < ny && known[at(a, b)] && known[at(c, e)]).slice(0, 3);
        if (!pairs.length) continue;
        found.push(at(i, j));
        for (let c = 0; c < 3; c++) body[at(i, j) * 3 + c] = pairs.reduce((sum, [a, b, p, q]) => sum + 2 * body[at(a, b) * 3 + c] - body[at(p, q) * 3 + c], 0) / pairs.length;
      }
      found.forEach(i => { known[i] = 1; });
    }
    return { nx, ny, n, area: [u0, v0, (nx - 1) * dx, (ny - 1) * dy], body, free, low: Float32Array.from({ length: ny }, (_, j) => clamp((v0 + j * dy - k.top) / (k.low - k.top), 0, 1)) };
  }

  const MAX = min(innerWidth, innerHeight) < 600 ? 720 : 1080;
  async function picture(src) { const img = new Image(); img.src = src; await img.decode(); return img; }
  let hand, sent = 0; const orders = new Map(), kept = new Map();
  async function unpack(src, size) {
    // Direct visits compile immediately. Slow scenery must not hold the page's load event.
    if (document.readyState !== 'complete') await new Promise(go => addEventListener('load', go, { once: true }));
    const answer = await fetch(src); if (!answer.ok) throw Error(src);
    const photo = await answer.blob();
    if (!hand) {
      hand = new Worker(own);
      hand.onmessage = ({ data: [id, img] }) => { orders.get(id)(img); orders.delete(id); };
      hand.onerror = () => { orders.forEach(done => done()); orders.clear(); };
    }
    const img = await new Promise(done => { orders.set(++sent, done); hand.postMessage([sent, photo, size]); });
    if (!img) throw Error(src);
    return img;
  }
  const square = wide => { const n = min(MAX, wide); return { resizeWidth: n, resizeHeight: n }; };
  async function small(img) {
    const n = min(MAX, img.naturalWidth);
    try { return await createImageBitmap(img, { ...FINER, ...square(n) }); }
    catch { const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').drawImage(img, 0, 0, n, n); return c; }
  }

  window.scWardrobe = (canvas, { garden = false, count, line, still, covered, onLost, onReady, onPaint }) => {
    let gl;
    try {
      if (navigator.connection?.saveData) return null;
      gl = canvas.getContext('webgl2', { alpha: false, antialias: true, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' });
      const d = /WebKit/.test(navigator.userAgent) && gl.getExtension('WEBGL_debug_renderer_info');
      if (SOFT.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) || gl.isContextLost()) return null;
    } catch { return null; }
    const phone = min(innerWidth, innerHeight) < 600, coarse = phone, SAG = phone ? .115 : .056; // On a phone the line goes on beyond the window.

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
    vp=mix(vec3(uCord.x,-.05,-.087),end,p.y)+vec3(p.x,0.,p.z);
    kind=1.;
  }
  if(m==3.){
    vp.x=p.x*uCord.x;local.x=vp.x+uCord.y;
    vp.y+=${SAG}*p.x*p.x+uWave*(1.-p.x*p.x)*cos(3.*p.x);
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
in vec2 s;uniform sampler2D uStone,uLeaf;uniform vec4 uBox,uGlass;out vec4 o;
void main(){
  // While the line moves, the wall behind the card is already soft, so the card needs no filter over every picture.
  float frost=step(uGlass.x,gl_FragCoord.x)*step(gl_FragCoord.x,uGlass.y)*step(uGlass.z,gl_FragCoord.y)*step(gl_FragCoord.y,uGlass.w)*5.;
  vec2 centre=.5+.5*uLens.zw,at=(s-centre)/uBox.xy;
  vec2 uv=vec2(s.x,1.-s.y);
  vec3 c;float pool=0.;
  if(uDay>.5){
    vec2 rock=(uv-.5)*vec2(min(1.,uBox.z/1.5),min(1.,1.5/uBox.z))+.5;
    c=texture(uStone,rock,frost).rgb;
    vec2 branch=vec2(at.x*.69+.442,.42-at.y*.69);
    branch+=uWave*vec2(1.5+sin(at.y*7.),cos(at.x*6.));
    float olive=textureLod(uLeaf,branch,2.35).a*rise(0.,.046,branch.x)*rise(0.,.057,branch.y);
    c*=1.-olive*vec3(.44,.396,.33)*rise(.52,.38,at.x);
    c=mix(c,vec3(1.,.944,.85),.09+.4*rise(.46,.85,at.x));
  }else{
    // The arch rises behind the title. Light grazes the stone just left of the hanger.
    vec2 stone=vec2(uv.x,mix(uv.y,.535-at.y*.447,uBox.w));
    if(uBox.w<.5)stone.x=uv.x-.22*rise(.0,.55,uv.x)*rise(1.42,.64,uv.x);
    c=texture(uStone,stone,frost).rgb;
    c=mix(vec3(.145,.09,.055),c,rise(-.012,.04,stone.y)*rise(1.19,.93,stone.y));
    vec2 cone=(at+vec2(.026,-.07))*vec2(1.93,1.53);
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
  c*=1.-sh*d*vec3(.43,.405,.338)*(1.-pool*.68);
  vec2 pixel=gl_FragCoord.xy;
  float line=rise(uKeep.y-120.,uKeep.y+14.,pixel.x);
  float header=rise(uKeep.z-99.,uKeep.z-18.,pixel.y);
  if(uDay>.5)c=mix(c,vec3(.997,.944,.847),.65*max(line,header));
  else{
    float copy=max(1.-rise(uKeep.x,uKeep.x+109.,pixel.x),rise(uKeep.z-166.,uKeep.z-26.,pixel.y));
    float y=dot(c,vec3(.25,.68,.07));
    c=mix(c,c*(.342/(.35+.66*y)),copy);
  }
  c=mix(c,mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.25),min(1.,frost));
  o=vec4(c,1.);
}`];

    let dead = false, raf = 0, last = 0, seen_ = false, ready = false, P = {}, M = {}, T = {}, cast, box = null, frame_ = { x: 0, y: 0, w: 300, h: 300 }, keep = [0, 1e5, 1e5, 1], rod = [0, 0], words = { left: 0, right: 1e5, top: 0, glass: [0, 0, 0, 0] }, fine = 1, busy = false, tick = 0, was = 0, time = 0, awake = 0, span = 1;
    // The line stands at turnAt, a fraction between two pieces. One place is as wide at every depth, so the hanger stays under the finger.
    const cam = { x: 0, y: -.42, z: EYE, vx: 0, vy: 0, vz: 0 }, go = { x: 0, y: -.42, z: EYE }, rope = { y: 0, v: 0 }; let detail, near = 0, F = 1000, pace = 150, far = EYE, room = [[400, 0], [400, 0]], turnAt = 0, turnV = 0, front = 0, apart = 0, offered, doubt = 0;
    const make = i => ({ i, kind: null, key: '', art: [null, null], net: null, fit: 1, yaw: 0, spin: 0, spinV: 0, av: 0, a: 0, b: 0, bv: 0, h: 0, hv: 0, stir: 0, face: 0, swap: 0, lift: 0, hx: 0, hy: 0, hz: 0, flat: 1, scale: 1, fade: 0, seed: i * 2.399, sway: sway({ heavy: .2 }) }), PLACE = .6; // Lengths of a shirt from one piece to the next, as on the rack.
    const items = Array.from({ length: N }, (_, i) => make(i)), spare = garden ? [] : [make(-1), make(N)]; // The rail ends with an empty hanger on each side.
    const bent = d => garden ? ((d % N) + N * 1.5) % N - N / 2 : d; // The line goes round, the rail has two ends.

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
      const wall = garden ? '/media/store/garden/stone.webp' : '/media/store/room/alcove.webp', plate = unpack(wall).catch(() => picture(wall));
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
        M.rail = tubes([{ m: 3, path: curve(90, t => [(2 * t - 1) * (phone ? 1.4 : 1), 0, -.012, .0058]) }]);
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
        [M.socket, M.end] = [1, -1].map(q => tubes([{ m: 2, sides: 32, path: [[0, 0, -.09, 0], [.006, 0, -.09, .043], [.021, 0, -.09, .042], [.026, 0, -.09, .034], [.032, 0, -.09, .031], [.039, 0, -.09, .024]].map(([x, ...p]) => [x * q, ...p]) },
          { m: 1, sides: 24, path: [[.02 * q, 0, -.09, .043], [.024 * q, 0, -.09, .043]] }]));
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
      const stone = await plate; over(); T.stone = texture(6, stone); stone.close?.();

      const S = phone ? 1024 : 1536; cast = { S, depth: gl.createTexture(), none: gl.createTexture(), fb: gl.createFramebuffer() };
      for (const [t, n] of [[cast.none, 1], [cast.depth, S]]) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); for (const [k, v] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE], ['COMPARE_MODE', gl.COMPARE_REF_TO_TEXTURE], ['COMPARE_FUNC', gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v); }
      T.soft = texture(4, null, { w: S, h: S, mips: false }); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cast.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.soft, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, cast.depth, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // ---- The clothes: photographs, nets
    const nets = {};
    function cut(kind, img) {
      const d = outline(img), n = pattern(kind, d, coarse);
      if (!n) return null;
      n.edge = texture(1, Uint8Array.from(smooth(smooth(d)), v => clamp(v / (.043 * FINE), 0, 1) * 255), { inner: gl.R8, form: gl.RED, w: FINE, h: FINE, mips: false });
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
      if (!old || !twirl || still() || g.i !== front || offered) {
        scrap(g); Object.assign(g, next); fit(g); if (!awake) g.fade = 0; g.lift = old || still() || !awake ? 1 : 0;
        if (old && offered === key && !still()) g.swap = .001;
      }
      else { g.next = next; g.swap = .001; }
      photos.forEach(img => img?.close?.()); wake(.3);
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
      g.sway = sway(KINDS[g.kind]); g.sway[0] *= 1 + .07 * sin(g.seed); // No two pieces keep the same time.
      g.p = new Float32Array(n.n * 4); if (g.tex) gl.deleteTexture(g.tex); g.tex = texture(5, g.p, { inner: gl.RGBA32F, form: gl.RGBA, type: gl.FLOAT, w: n.nx, h: n.ny, mips: false, near: true });
      hang(g); g.h = g.yaw; pose(g);
    }
    const lineY = x => SAG * x * x + rope.y * (1 - x * x) * cos(3 * x);
    // On its way to the middle a piece grows, turns to us and gets its light.
    function hang(g) {
      const d = g.d = bent(g.i - turnAt), X = d * pace, edge = g.edge = ease(0, 1, abs(d)), [end, soft] = room[X < 0 ? 0 : 1];
      g.visible = soft ? ease(end, end - soft, abs(X)) : abs(X) < end ? 1 : 0;
      g.hz = garden ? 0 : -.165 * edge;
      g.hx = X * (cam.z - g.hz) / F;
      g.scale = g.fit * (1 - .25 * edge);
      g.yaw = g.spin + .51 * sin(PI * g.swap) ** 2 * (1 - edge) - (garden ? .12 : .3) * sign(d) * edge;
      if (!garden) return;
      // Use the chord between the actual two bites of the pegs, even on the reverse.
      const k = KINDS[g.kind], x = clamp(g.hx / span, -1.4, 1.4), r = k.peg * k.size * g.scale, step = r * cos(g.yaw) / span, a = lineY(x - step), b = lineY(x + step);
      g.hy = lineY(x);
      g.rise = (a + b) / 2 - g.hy;
      g.tilt = Math.atan((b - a) / (2 * r));
    }

    // Lean and turn travel from the shoulders down each row; loose sleeves swing on a little further.
    function pose(g) {
      const { nx, ny, body, free, low } = g.net, p = g.p, slack = (g.b - g.a) * .3;
      for (let j = 0; j < ny; j++) {
        const t = low[j], f = ease(.18, .95, t), yaw = g.yaw + (g.h - g.yaw) * f, roll = mix(g.a, g.b, f), a = garden ? mix(g.tilt, roll, ease(.065, .295, t)) : roll;
        const c = cos(yaw), s = sin(yaw), ca = cos(a), sa = sin(a), lift = garden ? g.rise / g.scale * (1 - ease(.052, .22, t)) : 0, stir = g.stir * t * t;
        for (let i = 0; i < nx; i++) {
          const n = j * nx + i, b = n * 4, X = body[n * 3], Y = body[n * 3 + 1], Z = body[n * 3 + 2] + stir * sin(X * 23 + Y * 6 + g.seed), x = X * ca - Y * sa + free[n] * t * slack;
          p[b] = g.hx + x * c + Z * s;
          p[b + 1] = g.hy + lift + X * sa + Y * ca;
          p[b + 2] = g.hz - x * s + Z * c;
        }
      }
      g.fresh = true;
    }
    // ---- Weight. The way of the hanger alone drives the cloth. Denim is stiffer than cotton, and a cap hardly gives.
    const calmDown = g => Object.assign(g, { av: 0, a: 0, b: 0, bv: 0, hv: 0, stir: 0 });
    function swing(g, v, dt) { cloth(g, lean(v * PLACE) * gives(g), g.yaw, g.sway, garden ? .03 : .1, dt); }
    // One picture. The line says where it stands; its way is gone in small even steps, so the weight is the same on every screen.
    function step(gap) {
      const serene = still(), quiet = serene || !awake, from = turnAt, to = line(gap, serene), times = quiet ? 1 : max(1, Math.ceil(gap / .0085)), dt = gap / times, speed = quiet ? 0 : (to - from) / gap;
      for (let n = 1; n <= times; n++) {
        turnAt = mix(from, to, n / times);
        if (quiet) { apart = near ? 1 : 0; rope.y = rope.v = 0; Object.assign(cam, go, { vx: 0, vy: 0, vz: 0 }); }
        else {
          time += dt;
          for (const a of ['x', 'y', 'z']) spring(cam, a, 'v' + a, go[a], .95, 1, dt);
          apart += ((near ? 1 : 0) - apart) * (1 - exp(-dt * 7));
          spring(rope, 'y', 'v', .0016 * min(6, abs(speed)), 2.3, .9, dt); // The line tightens while it is pulled and gives again when it stops.
        }
        for (const g of items) if (g.kind) turn(g, quiet, speed, dt, n === times && gap);
        for (const g of spare) { hang(g); if (quiet) calmDown(g); else swing(g, speed, dt); }
      }
      turnV = speed;
      return quiet ? 0 : items.reduce((m, g) => max(m, g.kind ? g.moving : 0), abs(cam.vz) + abs(cam.vy) + abs(rope.v) * 2);
    }
    function turn(g, quiet, speed, dt, gap) {
      const named = g.i === front, wrong = named && offered && g.key !== offered && performance.now() > doubt, fade = g.gone || wrong || (named ? covered?.() : near) ? 1 : 0;
      if (quiet) {
        if (g.next) change(g);
        Object.assign(calmDown(g), { spin: g.face * PI, spinV: 0, goal: undefined, lift: 1, swap: 0, flat: named ? 1 : 0, moving: 0, fade });
        hang(g); g.h = g.yaw; if (g.net) pose(g); return;
      }
      if (g.goal !== undefined) {
        // A brief push into the turn, followed by a longer, soft release.
        const t = clamp((time - g.start) / 1.08, 0, 1), phase = 1 - (1 - t) ** 3 * (1 + 3 * t), next = mix(g.from, g.goal, phase);
        g.spinV = (next - g.spin) / dt;
        g.spin = next;
        if (phase === 1) { g.h += g.face * PI - next; g.goal = undefined; g.spin = g.face * PI; g.spinV = 0; }
      }
      if (g.swap) {
        g.swap += dt / .74;
        if (g.next && g.swap >= .5) change(g);
        if (g.swap >= 1) g.swap = 0;
      }
      hang(g); swing(g, speed, dt);
      if (!gap) return;
      const moving = max(abs(speed) * .4, abs(g.av), abs(g.a) * 4, abs(g.bv), abs(g.b) * 4, abs(g.hv) * .5, abs(g.h - g.yaw) * 3, abs(g.spinV), g.swap), flat = named ? ease(.16, .01, moving) * (1 - g.edge) : 0;
      g.stir += (min(.02, .006 * abs(g.bv) + .004 * abs(g.hv)) - g.stir) * (1 - exp(-gap * 12));
      g.flat += (flat - g.flat) * (1 - exp(-gap * (g.flat > flat ? 13 : 5)));
      g.fade += (fade - g.fade) * (1 - exp(-gap * 12));
      g.lift += (1 - g.lift) * (1 - exp(-5 * gap));
      g.moving = max(moving, abs(flat - g.flat) * .2, abs(fade - g.fade) * .4, (1 - g.lift) * .2);
      if (g.net && !g.gone && g.visible && g.fade < .97) pose(g);
    }

    function change(g) { const n = g.next, other = n && n.kind !== g.kind; g.next = null; if (!n) return; scrap(g); Object.assign(g, n); if (other) { fit(g); aim(); } }

    // ---- The picture
    const X_ = unit(cross([0, 1, 0], L)), Y_ = cross(L, X_), HALF = garden ? [1.45, 1.15, 2.6] : [1.35, 1.05, 2.4], MID = [0, -.35, -.12];
    const lightRows = { uLx: [...X_.map(v => v / HALF[0]), -dot(X_, MID) / HALF[0]], uLy: [...Y_.map(v => v / HALF[1]), -dot(Y_, MID) / HALF[1]], uLz: [...L.map(v => -v / HALF[2]), dot(L, MID) / HALF[2]] };
    const eye = cast_ => ({ ...lightRows, uCam: [cam.x, cam.y, cam.z, apart], uLens: [2 * F / box.width, 2 * F / box.height, 2 * (frame_.x + frame_.w / 2) / box.width - 1, 1 - 2 * (frame_.y + frame_.h / 2) / box.height], uL: L, uCast: cast_ ? 1 : 0, uDay: garden ? 1 : 0, uWave: rope.y, uSun: SUN, uSky: SKY, uGround: GROUND, uKeep: keep, uTitle: canvas.height * (1 - words.bottom / box.height) });
    const shown = g => g.kind && g.art[g.face] && (g.single || g.i === front || g.art.every(Boolean)) && g.lift > .02 && g.fade < .97;
    function solids() {
      const place = (mesh, x, y, z, yaw = 0, lean = 0, scale = 1, opacity = 1, inset = 0) => {
        put(P.solid, { uAt: [x, y, z, yaw], uBend: [lean, scale, opacity], uInset: inset }); draw(mesh);
      };
      put(P.solid, { uCord: [span, turnAt * pace * far / F] });
      if (garden) {
        place(M.rail, 0, 0, 0);
        if (!phone) for (const dir of [-1, 1]) place(M.ring, dir * span, 0, 0);
      } else {
        const [left, right] = rod.map(x => x * (far + .09) / F);
        place(M.rail, left, 0, 0);
        place(M.socket, left, 0, 0);
        if (right) place(M.end, right, 0, 0);
      }
      for (const g of [...spare, ...items]) {
        if (!g.visible || (g.kind ? !shown(g) : items.includes(g))) continue;
        const alpha = (1 - (g.kind ? g.fade : apart)) * g.visible * (g.kind ? g.lift : 1);
        // Recess the wood along the hanger normal, including at oblique angles.
        const hanger = !M[g.kind], inset = hanger ? .026 - .038 * cos(g.yaw) : 0;
        if (!garden) {
          const hook = g.d * pace * (cam.z + .087) / F;
          put(P.solid, { uCord: [hook, 0] });
          place(M.hook, hook, 0, 0, 0, 0, 1, alpha);
          place(M.stem, g.hx, 0, g.hz, g.yaw, g.a, g.scale, alpha, inset);
        }
        place(hanger ? M.hanger : M[g.kind], g.hx, g.hy + (g.rise || 0), g.hz, g.yaw, garden ? g.tilt : g.a, g.scale, alpha, inset);
      }
    }
    function cloths(cast_, fringe) {
      items.forEach(g => {
        if (!shown(g) || !g.visible) return;
        const k = KINDS[g.kind], dim = 1 - (garden ? .08 : .12) * g.edge;

        gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, g.tex); if (g.fresh) { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, g.net.nx, g.net.ny, gl.RGBA, gl.FLOAT, g.p); g.fresh = false; }
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g.net.edge);
        for (const side of [1, -1]) {
          if (side < 0 && g.single) continue;
          const j = side > 0 ? 0 : 1, art = detail?.key === g.key && detail.side === j ? detail.tex : g.art[j] || g.art[1 - j]; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, art);
          put(P.cloth, { uArea: g.net.area, uPrint: k.ink, uGrip: [k.top, k.peg || k.clips || 2], uLay: [k.size, k.top, k.drop, g.flat], uPeg: [g.hx, g.hy, g.hz, g.scale], uYaw: g.yaw, uForm: [side, k.thick * k.size, k.loft * k.size], uTone: [dim, 1150, 1 - (1 - g.fade) * g.visible * g.lift, g.art[j] ? 0 : 1], uBare: g.bare, uFringe: fringe ? 1 : 0 }); draw(cast_ ? M.shade : M.cloth);
        }
      });
    }
    function paint() {
      if (!ready || dead || !seen_ || document.hidden || !box || gl.isContextLost()) return;
      const going = awake > 0 && !still(), px = min(4096 / box.height, clamp(devicePixelRatio || 1, 1.5, 2) * (going ? fine : 1)), W = max(2, round(box.width * px)), H = max(2, round(box.height * px)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      { const q = W / box.width; keep = [words.left * q - 1, words.right * q + 1, H - max(words.top, mix(-200, frame_.y - 8, apart)) * q + 1, 10 * q]; }
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
      const bind = (slot, t) => { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, t); };
      bind(2, cast.none); bind(4, null); bind(3, T.grain);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cast.fb); gl.viewport(0, 0, cast.S, cast.S); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      let e = eye(true); put(P.cloth, e); put(P.solid, e); cloths(true); solids();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(4, T.soft); gl.generateMipmap(gl.TEXTURE_2D); bind(2, cast.depth); bind(6, T.stone); bind(7, T.leaf);
      gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); e = eye(false);
      gl.disable(gl.DEPTH_TEST);
      const { glass } = words, q = W / box.width;
      put(P.room, { ...e, uGlass: going ? [glass[0] * q, glass[1] * q, H - glass[3] * q, H - glass[2] * q] : [1, 0, 1, 0], uBox: [frame_.w / box.width, frame_.h / box.height, box.width / box.height, phone ? 1 : 0] }); draw(M.page);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); // Only where a piece fades before the words.
      put(P.solid, e); solids(); put(P.cloth, e); cloths(false);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); cloths(false, true);
      gl.disable(gl.BLEND); gl.depthMask(true); onPaint?.(going);
    }
    // Positive trial = time before a cut. Negative = testing a recovery.
    let level = 0, limit = 0, trial = 0, fast = 0, skip = false, gain = false, threshold = .024;
    function quality(next, before = 0) {
      level = next; fine = [1, .71, .5][level];
      busy = level > 0;
      trial = before; fast = 0; skip = true;
    }
    function tempo(avg) {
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
        if (++tick >= 32 || was > 1.1) { tempo(was / tick); tick = was = 0; }
      }
      awake = max(0, awake - max(0, gap));
      if (gap > 0 && step(min(gap, .05)) > .012) awake = max(awake, .16); // A repeated timestamp has no way and no speed.
      paint(); if (!still() && awake > 0) wake(); else last = 0;
    }
    const wake = (t = 0) => { awake = max(awake, t); if (!raf && ready && seen_ && !dead) raf = requestAnimationFrame(frame); };
    // From where one piece fills its frame: the height of the eye and the width of a pixel.
    function view(kind) {
      const k = KINDS[kind], high = (k.low - k.top) * k.size, wide = k.hat ? .74 : k.clips ? .87 : garden ? (k === KINDS.baby ? .78 : .88) : k === KINDS['high-neck'] ? 1.24 : 1.19;
      const top = garden ? .118 : .082;
      // On a phone keep the hem above the existing controls, including the wide model button.
      if (phone && (k.clips || /^(toddler|high-neck|crew)$/.test(kind))) {
        const span = max((high + k.drop + top) / max(1, frame_.h - 56), wide / frame_.w);
        return [(top - high - k.drop - 56 * span) / 2, span];
      }
      return [-(k.drop + high / 2) + (garden ? .028 : .034), max((high + (garden ? .145 : .258)) / frame_.h, wide / frame_.w)];
    }
    // The eye stands still while the pieces go by, each with its own size. The longest one says how high the rail is.
    function aim() {
      const g = items[front], kind = g.kind || (garden ? 'baby' : 'denim'), base = view(garden ? 'baby' : 'high-neck')[1], [mid, unit] = view(garden ? kind : 'pants');
      F = 1.02 / max(.0001, max(1.23 / frame_.h, 1 / frame_.w)) * EYE * (phone ? 1.02 : 1); // The lens stays; the eye walks.
      far = F * base;
      for (const g of items) if (g.kind) g.fit = base / view(g.kind)[1];
      Object.assign(go, { x: 0, y: mid / unit * base, z: far });
      if (!near) return;
      const k = KINDS[kind]; let [s, y] = near;
      // Leave the collar or waistband inside the close-up on a narrow screen.
      if (phone && !k.hat) {
        y = min(y, k.top + (kind === 'pants' ? .265 : .235));
        s = min(s, .428 / (y - k.top));
      }
      go.y = -((y - k.top) * k.size + k.drop) * g.fit;
      go.z = max(.80, F * k.size / s / (phone ? 1 : .78) / min(frame_.w, frame_.h)) * g.fit;
    }
    const api = {
      size(b, f, w, step_) {
        const first = !box, middle = f.x + f.w / 2, right = b.width - middle; box = b; frame_ = f; words = w; pace = step_;
        // Where the line ends for the eye, in pixels from the middle.
        const half = min(middle, right, w.right - middle) - 28, out = x => [min(x + pace * .65, pace * 1.95), 0], ring = [half, pace * .3];
        room = garden ? phone ? [out(middle), out(right)] : [ring, ring] : [w.left > 0 ? [middle - w.left - 26, pace * .32] : out(middle), out(right)];
        rod = [max(6, w.left + 18) - middle, w.left > 0 ? 0 : right - 6];
        aim(); span = (phone ? middle + 60 : half) * far / F;
        if (first || still()) Object.assign(cam, go); wake(.5); if (ready) paint();
      },
      wear: (i, ...a) => { if (wear(items[i], ...a) === false) return false; aim(); if (!time) Object.assign(cam, go); },
      choose(i, key, until) { // The piece that is named beside the stage, what it is offered as, and how long its last design may still hang there.
        if (front !== i) { const old = front; front = i; if (items[old].face) api.face(old, false); } // One that was turned shows its first side again when it is left.
        offered = key; doubt = until; near = 0; aim(); wake(.45);
      },
      face(i, back, unseen) { // Behind the photo of the model a piece turns at once.
        const g = items[i], to = back ? 1 : 0;
        if (g.face === to && !unseen) return;
        g.face = to;
        if (unseen || !g.art.every(Boolean)) {
          g.spin = to * PI; g.spinV = 0; g.goal = undefined;
          if (g.kind) { hang(g); g.h = g.yaw; if (g.net) pose(g); }
        } else {
          g.from = g.spin; g.start = time;
          g.goal = (g.goal ?? round(g.spin / PI) * PI) + PI;
        }
        wake(.3);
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
        const changed = near !== z; near = z; aim(); wake(changed ? .3 : 0);
      },
      where(u, v, i = front) { // Where a place of the cloth is seen now.
        const g = items[i], k = KINDS[g.kind], { p, net: { nx, ny, area: [a, b, w, h] } } = g, x = (u - a) / w * (nx - 1), y = (v - b) / h * (ny - 1), m = floor(x), n = floor(y), q = (k, l, c) => p[((n + l) * nx + m + k) * 4 + c], real = c => mix(mix(q(0, 0, c), q(1, 0, c), x - m), mix(q(0, 1, c), q(1, 1, c), x - m), y - n);
        const X = (u - .5) * k.size, peg = [g.hx, g.hy, g.hz], flat = [X * cos(g.yaw), -k.drop - (v - k.top) * k.size, -X * sin(g.yaw)];
        const [width, bottom] = k.ink;
        const field = ease(width + .058, width, abs(u - .5)) * ease(bottom + .103, bottom, v) * ease(k.top + .015, k.top + .085, v);
        const at = c => peg[c] + mix(real(c) - peg[c], flat[c], g.flat * mix(field, 1, apart)) * g.scale, z = (cam.z - at(2)) / F;
        return [frame_.x + frame_.w / 2 + (at(0) - cam.x) / z, frame_.y + frame_.h / 2 - (at(1) - cam.y) / z];
      },
      look(on) { if (seen_ === on) return; seen_ = on; if (on) wake(); else { cancelAnimationFrame(raf); raf = last = 0; } },
      push(dx) { const g = items[front]; g.av += dx * .02 * gives(g); wake(.4); },
      touch(x, y, vx, vy) { // A hand that brushes over the piece in front.
        const g = items[front], k = (cam.z - g.hz) / F; if (!g.net || still()) return;
        const X = (cam.x + (x - frame_.x - frame_.w / 2) * k - g.hx) / g.scale, low = clamp((g.hy - cam.y + (y - frame_.y - frame_.h / 2) * k) / g.scale - KINDS[g.kind].drop, 0, .7), by = exp(-X * X * 9) * low * clamp(vx, -30, 30);
        g.av = clamp(g.av + by * .03 * gives(g), -.6, .6); g.hv = clamp(g.hv - by * X * .3, -1, 1);
        if (vx || vy) wake(.4);
      },
      wake, paint, ready: null,
      destroy() { if (dead) return; dead = true; cancelAnimationFrame(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); onLost?.(); },
      missing(keys) { items.forEach((g, i) => { g.gone = !!g.kind && (g.next ?? g).key !== keys[i]; }); wake(1); }, // What was not chosen does not stay on the rail when its picture is late.
      get front() { const g = items[front], wrong = offered && g.key !== offered; return { key: !wrong && g.art[g.face] ? g.key : '', old: !!wrong && !!shown(g), sides: g.art.map(Boolean), stands: !g.next && !wrong && !!shown(g), aligned: abs(bent(g.i - turnAt)) < .1 && cos(g.spin - g.face * PI) > .98 && g.fade < .1 && !g.swap }; },
      get state() { const k = items[front].fit; return { ready, awake, flat: items[front].flat, fine, busy, pace, turnAt, turnV, want: round(turnAt + bent(front - turnAt)), cam: { x: cam.x, y: cam.y / k, z: cam.z / k, vx: cam.vx, vy: cam.vy / k, vz: cam.vz / k }, items: items.map(g => [g.kind, g.key, g.spin, g.lift, !!g.net, g.fade, g.art.map(Boolean), !!shown(g) && (!offered || g.i !== front || g.key === offered), g.yaw, g.d * pace, g.a, g.b]) }; }
    };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead) { dead = true; cancelAnimationFrame(raf); onLost?.(); } });
    api.ready = Promise.resolve().then(build).then(() => { if (dead) return false; ready = true; onReady?.(); return true; }).catch(e => { if (!dead) { if (!gl.isContextLost()) console.warn('wardrobe', e.message); api.destroy(); } return false; });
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
    const offer = section.querySelector('.collection-offer'), inner = section.querySelector('.collection-inner');
    const all = section.collectionViews.map(i => ({ ...i.dataset, src: i.getAttribute('src'), wide: i.getAttribute('width') })); // The page keeps the whole list; the picture in the stage changes.
    const views = (piece, pattern) => all.filter(v => v.piece === piece && v.pattern === pattern && v.view !== 'model');
    const kinds = buttons.map(b => b.dataset.piece), designs = [...select.options].map(o => o.value), now = () => stage.querySelector('img').dataset;
    const canvas = document.createElement('canvas'); canvas.className = 'collection-live'; canvas.setAttribute('aria-hidden', 'true');
    const end = new AbortController(), on = (el, type, then) => el.addEventListener(type, then, { signal: end.signal, passive: true }), watchers = [], pause = ms => new Promise(go => { setTimeout(go, ms); });
    let was = {}, shown = false, met = false, inside = false, asked = 0, late = 0, gaps = 0;
    section.prepend(canvas);

    // ---- The line. A hand holds it one to one. Let go, it glides on to the next piece, a hard flick to the one after it.
    // The rail has two ends; the washing line goes round and round.
    const n = garden ? designs.length : kinds.length, track = document.createElement('div');
    let at = 0, shownAt = 0, speed = 0, lifted = 0, goal = 0, soft = 0, idle = 0, hand = null, run = 0, pace = 150, named = 0, leads = false, moved = false, refit = false, busy = false, drawn = false, patience = 0;
    track.className = 'collection-track'; track.style.webkitTapHighlightColor = '#0000'; track.tabIndex = -1; track.setAttribute('aria-hidden', 'true');
    const wrap = i => (i % n + n) % n, held = i => garden ? i : clamp(i, 0, n - 1), moving = () => hand || at !== goal;
    const off = i => garden ? ((i - at) % n + n * 1.5) % n - n / 2 : i - at;
    const glide = to => { goal = held(to); run = soft = 0; begin(); };
    const begin = () => { busy = true; api.wake(.3); };
    function rest() { busy = false; if (refit) { refit = false; resize = requestAnimationFrame(fit); } }
    // A spring without a bounce, exact for any length of a picture: [place, speed] after dt.
    const settle = (x, v, to, w, dt) => { const a = x - to, b = v + w * a, e = exp(-w * dt); return [to + (a + b * dt) * e, (b - w * (a + b * dt)) * e]; };
    function move(gap, quiet) {
      let dt = gap;
      const before = shownAt;
      if (!met) { leads = !quiet; return shownAt = at = quiet ? goal : goal - .9; } // It waits beside its place until it is seen.
      if (hand) at = hand.to;
      else if (quiet) { at = goal; speed = run = 0; }
      else {
        // The picture in which the finger was lifted already has its last way in it.
        const most = max(.195, abs(at - before));
        if (lifted) { dt = clamp((performance.now() - lifted) / 1000, .001, dt); lifted = 0; }
        [at, speed] = settle(at, speed, goal, soft || 8.6 + .9 * abs(goal - at), dt);
        if (abs(at - before) > most) at = before + sign(at - before) * most; // Never more than the eye can follow from one picture to the next.
        if (abs(goal - at) < .0015 && abs(speed) < .03) { at = goal; speed = soft = run = 0; }
      }
      if (!moving()) { if (busy) rest(); } else if (!hand) api.wake(.1);
      // The name follows the piece that is nearest to the middle. Chosen by its name, the piece comes to the name.
      const near = held(round(at));
      if (leads) leads = near !== goal && !(hand && (hand.side || performance.now() - hand.t > 350)); // Whoever catches it on the way chooses with the hand.
      if (!leads && wrap(near) !== named) pick(wrap(near));
      return shownAt = at;
    }
    const choose = i => { if (garden) { select.selectedIndex = i; select.dispatchEvent(new Event('change')); } else buttons[i].click(); };
    function pick(i) { choose(i); seen.takeRecords(); follow(true); }

    const api = window.scWardrobe(canvas, { garden, count: n, line: move, still: () => calm.matches, covered: () => section.classList.contains('is-photo'), onLost: plain, onPaint: check, onReady() { shown = true; follow(); watch(); greet(); } });
    if (!api) { canvas.remove(); return; }
    stage.prepend(track);
    // Every word that changes here makes the browser lay out the whole product grid. Out of sight it may rest.
    setTimeout(() => { if (catalog?.offsetHeight) Object.assign(catalog.style, { contentVisibility: 'auto', containIntrinsicSize: `auto ${catalog.offsetHeight}px` }); }, 400);
    const parts = ['.collection-info', '.collection-choices', 'figcaption'].map(name => section.querySelector(name));
    function plain() {
      if (end.signal.aborted) return;
      end.abort(); cancelAnimationFrame(resize); shown = false; asked++; clearTimeout(late); clearTimeout(gaps); clearTimeout(idle); hand = null; watchers.forEach(w => w.disconnect()); section.classList.remove('is-live', 'is-photo', 'is-changing', 'is-late'); canvas.remove(); track.remove(); delete section.wardrobe; api?.destroy(); parts.forEach(part => { part.style.minHeight = ''; });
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
    let clear = false;
    function check(going) {
      if (!shown) return;
      if (going !== undefined && going !== clear) inner.style.setProperty('--glass', (clear = going) ? 'none' : ''); // See the wall in the shader.
      // A frame can observe the new preference before the media change is delivered.
      if (paper.matches || calm.matches || waiting() || navigator.connection?.saveData) return watch();
      // When a picture is late, the photograph of the page stands in for it.
      const ready = right(), wait = !ready && !moving(), sold = !!offer && !offer.hidden, tardy = wait && performance.now() > patience && !api.front.old; // Never while the print of the design before is still there.
      section.classList.toggle('is-changing', leads || sold && !ready && !tardy);
      section.classList.toggle('is-late', tardy);
      if (ready) { clearTimeout(late); late = 0; returning = false; section.classList.add('is-live'); }
      else if (wait && section.classList.contains('is-live')) late ||= setTimeout(() => { late = 0; if (shown && !right()) photo(); }, 700);
      if (section.classList.contains('is-photo')) stage.querySelector('img').style.translate = at === goal ? '' : (named - at) * pace + 'px';
    }
    const greet = () => { if (drawn && inside && !met && was.piece) { met = true; at = goal - .9; soft = 2.7; speed = 2.43; leads = true; begin(); } };
    // Each side arrives independently. Retry a failed side on the next choice.
    let jobs = [];
    function dress(i, piece, pattern, round) {
      const pair = views(piece, pattern), slot = jobs[i] ||= [];
      async function load({ src, wide }, j) {
        // WebKit may return transparent pixels for a whole task. Rebuild from
        // the decoded original once on the next frame, even for a cached cut.
        let source;
        for (let retry = 0; retry < 2; retry++) {
          if (retry) await new Promise(requestAnimationFrame);
          if (round !== asked) return;
          let img;
          try { img = retry ? await small(source = await picture(src)) : await unpack(src, square(wide)); if (!kept.has(src)) kept.set(src, Object.assign(new Image(), { src })); } catch { if (retry) { slot[j] = null; return; } continue; }
          // While somebody swipes only what is near or comes to the middle is hung.
          while ((hand?.side || run) && drawn && abs(off(i)) > 1.5 && i !== wrap(goal) && round === asked) await pause(30);
          if (round !== asked) { img.close?.(); return; }
          if (api.wear(i, piece, j ? [null, img] : [img, null], { key: piece + '/' + pattern, twirl: true, single: pair.length === 1, source: retry && source }) !== false) {
            if (now().piece === piece && now().pattern === pattern) { greet(); close(); }
            return;
          }
          img.close?.();
        }
        plain();
      }
      return Promise.all(pair.map((photo, j) => slot[j] ||= load(photo, j)));
    }
    const told = new WeakMap();
    async function follow(brought) {
      const { piece, pattern, view } = now(), here = garden ? designs.indexOf(pattern) : kinds.indexOf(piece), fresh = garden ? piece !== was.piece : pattern !== was.pattern, first = !was.piece;
      const unseen = was.view === 'model' && view !== 'model';
      const key = offer && !offer.hidden ? piece + '/' + pattern : null;
      const changed = piece !== was.piece || pattern !== was.pattern || key !== was.key;
      was = { piece, pattern, view, key }; named = here;
      if (!brought && (first || here !== wrap(goal) || moving())) {
        hand = null; glide(round(at + off(here)));
        leads = met && drawn && round(at) !== goal;
      }
      if (changed) patience = brought ? 0 : performance.now() + 300;
      api.choose(here, key, patience);
      for (const el of [...section.querySelector('.collection-info').children, flip]) { const words = el.hidden + el.textContent; if (words !== told.get(el) && !first && !calm.matches) el.animate?.({ opacity: [.5, 1] }, 160); told.set(el, words); } // Words that stay the same do not blink.
      section.classList.toggle('is-photo', view === 'model' && !calm.matches && !paper.matches);
      api.face(here, view !== 'model' && !!side(piece, pattern, view), unseen); close();
      check();
      if (fresh) {
        asked++; jobs = []; clearTimeout(gaps);
        if (!first) gaps = setTimeout(() => api.missing((garden ? designs : kinds).map(x => garden ? piece + '/' + x : x + '/' + pattern)), 900);
      }
      const mine = asked;
      for (let j = 0; j < n; j++) {
        const i = wrap(here + (j % 2 ? 1 : -1) * Math.ceil(j / 2));
        const job = dress(i, garden ? piece : kinds[i], garden ? designs[i] : pattern, mine);
        if (!fresh) return;
        await Promise.race([job, pause(first ? 60 : 90)]); if (mine !== asked) return;
      }
    }
    function close() {
      const { piece, pattern, view } = now(), k = KINDS[piece]; if (view === 'model' || !stage.classList.contains('is-enlarged')) return api.near(0);
      if (!right()) photo();
      api.near((/always|love/.test(pattern) && (view === 'back' || piece === 'toddler') && k.medal) || k[view] || k.zoom, stage.querySelector('img'), side(piece, pattern, view));
    }
    stage.addEventListener('load', close, { capture: true, signal: end.signal });
    const seen = new MutationObserver(list => {
      const photo = list.some(m => [...m.addedNodes].some(n => n.tagName === 'IMG'));
      if (photo || list.some(m => m.target === offer)) follow(!photo);
      else close();
    });
    seen.observe(stage, { childList: true, attributes: true, attributeFilter: ['class'] });
    if (offer) seen.observe(offer, { attributes: true, attributeFilter: ['hidden'] });
    // The card is as high as its longest words, so the page below stays where it is.
    function reserve() {
      const options = [...select.options], sets = [
        [buttons.flatMap(b => options.map(option => [b.dataset.piece, option])), (copy, [piece, option]) => section.collectionPanel?.(copy, piece, option)],
        [options, (copy, option) => { copy.querySelector('.collection-select>span').textContent = option.textContent; }],
        [[...flip.querySelectorAll('[data-show]')], (copy, shown) => copy.querySelectorAll('button, [data-show]').forEach(el => { el.hidden = el.dataset.show && el.dataset.show !== shown.dataset.show; })]
      ].map(([list, write], i) => list.map(words => {
        const copy = parts[i].cloneNode(true);
        copy.style.cssText = `position:absolute;width:${parts[i].getBoundingClientRect().width}px;visibility:hidden`;
        write(copy, words);
        return copy;
      }));
      parts.forEach((part, i) => part.after(...sets[i]));
      parts.forEach((part, i) => {
        part.style.minHeight = max(...sets[i].map(copy => copy.getBoundingClientRect().height)) + 'px';
        sets[i].forEach(copy => copy.remove());
      });
    }
    function fit() {
      if (busy && drawn) { refit = true; return; } // Not while somebody swipes.
      reserve();
      const r = section.getBoundingClientRect(), s = stage.getBoundingClientRect();
      const head = section.querySelector('.collection-heading').getBoundingClientRect(), side = head.right <= s.left || head.left >= s.right;
      const card = section.querySelector('.collection-choices').getBoundingClientRect(), info = section.querySelector('.collection-info').getBoundingClientRect();
      const high = r.height, x = s.left - r.left + (side && !garden ? r.width * .028 : 0), middle = x + s.width / 2, right = side && garden ? head.left - r.left - 5 : r.width + 200;
      canvas.style.height = high + 'px';
      pace = round(garden && min(innerWidth, innerHeight) >= 600 ? min(middle - 103, r.width - middle - 103, right - middle - 103, .62 * s.width) : (side ? .435 : .43) * s.width);
      api.size({ width: r.width, height: high }, { x, y: s.top - r.top, w: s.width, h: s.height }, {
        left: side && !garden ? head.right - r.left + 4 : -200, right,
        top: side ? -200 : head.bottom - r.top - 16, bottom: head.bottom - r.top - 8,
        glass: side ? [card.left - r.left - 24, card.right - r.left + 24, card.top - r.top + 16, info.bottom - r.top + 24] : [card.left - r.left - 8, card.right - r.left + 8, card.top - r.top, high]
      }, pace);
    }
    let resize = 0, visible = false;
    function watch() {
      if (navigator.connection?.saveData) return plain();
      const photo = calm.matches || paper.matches || waiting();
      if (photo) section.classList.remove('is-live', 'is-photo', 'is-changing', 'is-late');
      else section.classList.toggle('is-photo', now().view === 'model');
      drawn = shown && !photo && visible && !document.hidden && !document.documentElement.classList.contains('sc-menu-open'); api.look(drawn);
      if (drawn || !met) return;
      // Out of sight the line is where it was going, and the button is there.
      hand = null; at = goal; speed = run = 0; leads = false; if (busy) rest();
    }
    const again = () => { cancelAnimationFrame(resize); resize = requestAnimationFrame(fit); }, wide = new ResizeObserver(again);
    for (const el of [section, stage, parts[0], section.querySelector('.collection-heading')]) wide.observe(el);
    fit(); document.fonts.ready.then(() => { if (!end.signal.aborted) again(); });
    const eye = new IntersectionObserver(l => {
      const e = l.at(-1); visible = e.isIntersecting;
      inside = e.intersectionRatio > .3 || e.intersectionRect.height > innerHeight * .45;
      watch(); greet();
    }, { rootMargin: '-60px', threshold: [0, .1, .2, .3, .4, .5] });
    const menu = new MutationObserver(list => { watch(); if (list.some(m => m.target === catalog)) again(); }); // The shop has other words.
    observeCatalog(menu);
    menu.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    eye.observe(canvas); watchers.push(seen, wide, eye, menu);
    on(document, 'visibilitychange', watch); on(calm, 'change', watch); on(paper, 'change', watch);
    if (navigator.connection?.addEventListener) on(navigator.connection, 'change', watch);
    watch();
    // The hand on the line. A finger that goes up or down scrolls the page, and the line goes on.
    let over = null, trail = [];
    on(stage, 'click', () => {
      if (!section.classList.contains('is-live') || !stage.classList.contains('is-enlarged')) return;
      // A close-up can start halfway down the page. Leave space for the returning strip too.
      const rect = stage.getBoundingClientRect(), bar = document.getElementById('sc-bar');
      const safe = max(128, (bar?.offsetHeight || 0) + 56);
      if (rect.top < safe) scrollBy({ top: rect.top - safe, behavior: 'instant' });
    });
    on(stage, 'pointermove', e => { if (e.pointerType !== 'mouse' || !shown || hand) return; const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (over) api.touch(x, y, x - over[0], y - over[1]); over = [x, y]; }); on(stage, 'pointerleave', () => { over = null; });
    on(track, 'pointerdown', e => {
      if (!shown || !met || !e.isPrimary || e.button) return;
      const mouse = e.pointerType === 'mouse';
      if (moving()) begin();
      hand = { id: e.pointerId, mouse, x: e.clientX, y: e.clientY, at, to: at, goal, t: e.timeStamp };
      moved = abs(speed) > .8; trail = [[e.timeStamp, e.clientX]]; run = speed = 0;
      if (mouse) track.style.cursor = 'grabbing';
    });
    function pull(to) { const past = to - held(to); hand.to = past ? held(to) + sign(past) * 2.3 * (1 - 1 / (abs(past) * .24 + 1)) : to; } // The ends give way like rubber.
    // Let go slowly the piece it was pulled towards comes; who pulls back gets the nearest.
    function release(v, from, tail) {
      const way = sign(v), pulled = at - from; let to = round(at);
      if (abs(v) * pace > 280 || tail && v) { to = way * Math.ceil(at * way + abs(v) * .02 - .12); if ((to - at) * way <= 0) to += way; }
      else if (abs(pulled) > .2 && v * sign(pulled) > -.3) to = round(at + sign(pulled) * .3);
      glide(to + 0); // Never minus zero.
      const far = abs(goal - at); run = 1; soft = clamp(abs(v) / max(far, .01), 10, 15);
      speed = v * (goal - at) > 0 ? way * min(abs(v), soft * far) : held(at) === at ? 0 : v;
    }
    function drag(x, y, t) {
      if (!hand) return;
      const dx = x - hand.x, dy = y - hand.y;
      if (!hand.side && max(abs(dx), abs(dy)) > (hand.mouse ? 4 : 9)) hand.side = abs(dx) > abs(dy) ? 'x' : 'y';
      if (hand.side === 'y' && !hand.mouse) return drop(t);
      if (!hand.side && abs(dx) < abs(dy)) return;
      pull(hand.at - dx / pace);
      if (hand.side) moved = true;
      trail.push([t, x]); while (t - trail[0][0] > 90) trail.shift();
      begin();
    }
    function drop(t) {
      if (!hand) return;
      const h = hand, [t0, x0] = trail[0], [t1, x1] = trail.at(-1); hand = null; at = h.to; lifted = t1; track.style.cursor = '';
      if (h.side !== 'x' && at === goal && !busy) return;
      speed = t - t1 < 60 && t1 > t0 ? clamp((x0 - x1) / max(t1 - t0, 8) * 1000 / pace, -12, 12) * (held(at) === at ? 1 : .3) : 0;
      if (h.side !== 'x') return glide(t - h.t < 350 ? h.goal : round(at)); // A tap lets it go on, a longer hold stops it.
      release(speed, h.at);
    }
    on(window, 'pointermove', e => { if (hand && e.pointerId === hand.id) { if (hand.mouse && !(e.buttons & 1)) drop(e.timeStamp); else drag(e.clientX, e.clientY, e.timeStamp); } });
    on(window, 'pointerup', e => { if (hand && e.pointerId === hand.id) drop(e.timeStamp); });
    on(window, 'pointercancel', e => { if (hand && e.pointerId === hand.id) drop(e.timeStamp); }); // The browser scrolls or enlarges the page now.
    on(window, 'blur', () => { if (hand && !hand.wheel) drop(performance.now()); });
    track.addEventListener('mousedown', e => { if (!e.button) e.preventDefault(); }, { signal: end.signal }); // It takes no focus and selects no words.
    // A trackpad sends a long tail after its push; it is not waited for. A wheel goes piece by piece.
    let peak = 0, felt = 0, turned = 0, way = 0, time = 0;
    track.addEventListener('wheel', e => {
      if (!shown || !met || e.ctrlKey || abs(e.deltaX) <= abs(e.deltaY)) return;
      e.preventDefault(); // Or the browser goes back a page.
      if (hand && !hand.wheel) return;
      const by = e.deltaX * (e.deltaMode ? 40 : 1) / pace, gap = e.timeStamp - felt; felt = e.timeStamp;
      turned = by * peak < 0 ? turned + abs(by) : 0;
      if (gap > 140 || turned > .02) peak = way = time = 0; // It turned.
      if (gap < 140) { way = way / 2 + by; time = time / 2 + max(gap, 8); } // Single steps come unevenly.
      const rate = way / (time || 1);
      if (!hand) {
        if (!peak && gap > 30 && abs(by) * pace > 80) return glide(goal + sign(by));
        if (peak && rate / peak < .7) { peak *= exp(-gap / 550); return; } // What does not fade is a hand.
        hand = { wheel: true, side: 'x', at, to: at, way: at, goal, t: felt }; peak = 0; trail = []; run = speed = 0;
      }
      const mine = hand; mine.way += by; pull(mine.way); if (abs(rate) > abs(peak)) peak = rate; trail.push([felt, by]); while (felt - trail[0][0] > 90) trail.shift(); begin();
      const go = tail => { if (hand !== mine) return; const span = felt - trail[0][0], v = span > 20 ? trail.slice(1).reduce((sum, p) => sum + p[1], 0) / span * 1000 : 0; hand = null; at = mine.to; release(clamp(v, -11, 11) * (held(at) === at ? 1 : 0), mine.at, tail); };
      clearTimeout(idle);
      const faded = turned ? 1 : rate / peak, ahead = mine.to * sign(by); // A push that fades near a piece ends there.
      if (faded < .3 || faded < .6 && Math.ceil(ahead) - ahead < .15 + abs(rate) * 30) go(true); else idle = setTimeout(go, 90);
    }, { passive: false, signal: end.signal });
    on(track, 'click', e => { // A tap turns the piece in the middle, or brings the one beside it.
      if (moved) { moved = false; return; }
      const r = track.getBoundingClientRect(), near = held(round(at)), i = stage.classList.contains('is-enlarged') ? near : held(near + round((e.clientX - r.left - r.width / 2) / pace));
      if (i !== near) choose(wrap(i)); else if (!flip.hidden) flip.click(); else api.push(22);
    });
    // Nobody buys what he does not see: until the named piece is the nearest, the button does nothing.
    offer?.addEventListener('click', e => { if (section.classList.contains('is-changing')) { e.preventDefault(); e.stopPropagation(); } }, { capture: true, signal: end.signal });
    section.wardrobe = api;
  }
  if (navigator.connection?.saveData) return;
  const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/store-live.css?v=8' });
  if (catalog) new IntersectionObserver(l => catalog.classList.toggle('is-near', l.at(-1).isIntersecting), { rootMargin: '1500px' }).observe(catalog);
  sheet.onload = () => sheet.sheet.cssRules.length && document.querySelectorAll('.store-page .collection').forEach((section, i) => setTimeout(() => { // Without its styles a canvas would push the page apart.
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
  }, i * 60));
  document.head.append(sheet);
})();
