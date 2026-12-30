/* Mountain of prayer · WebGL2 */
(() => {
  const stage = document.querySelector('.pv-stage');
  if (!stage) return;
  const root = document.documentElement, rtl = () => root.dir === 'rtl';
  const reducedMQ = matchMedia('(prefers-reduced-motion:reduce)'), forcedMQ = matchMedia('(forced-colors:active)');
  const shared = window.scMotion?.();
  const isCalm = () => reducedMQ.matches || forcedMQ.matches || shared?.matches;
  const saveData = () => navigator.connection?.saveData;
  const SOFT = /swiftshader|llvmpipe|softpipe|software|basic render/i;
  const { PI, sin, cos, abs, min, max, exp, atan2, floor, hypot } = Math;
  const clamp = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

  const art = stage.querySelector('.pv-art');
  let scene, enterCave;
  const well = window.scPrayerWell(stage, () => scene?.wake());
  let plate = art.querySelector('.pv-plate'), rim = art.querySelector('.pv-still-rim>img');
  if (!plate || !rim) return;
  const media = matchMedia(plate.previousElementSibling.media);
  const shape = () => media.matches ? 'tall' : 'wide';
  const sources = [plate, rim].map(img => {
    const source = img.previousElementSibling;
    if (media.matches) source.media = 'all';
    else source.remove();
    return { tall: source.srcset, wide: img.src };
  });
  let shown, pair, requested, frozen, thaw, pressed;
  // A touch can predate this script.
  let keepLayout = performance.getEntriesByType('paint').length > 0;
  function releaseLayout() {
    clearTimeout(thaw);
    pressed?.classList.remove('lit');
    frozen?.forEach(([el, style]) => el.style.cssText = style);
    frozen = null;
  }
  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return;
    releaseLayout();
    pressed = e.target.closest('.pv-cave');
    pressed?.classList.add('lit');
    keepLayout = true;
    const props = ['display', 'position', 'order', 'top', 'right', 'bottom', 'left', 'width', 'height',
      'margin', 'padding', 'transform', 'font-size', 'grid-template-columns', 'grid-area', 'gap', 'align-items', 'justify-self'];
    frozen = [stage, ...stage.querySelectorAll(':scope > *, .pv-head *, .pv-cave, i, .pv-blessing *')].map(el => {
      const css = getComputedStyle(el);
      return [el, el.style.cssText, props.map(k => k + ':' + css.getPropertyValue(k)).join(';')];
    });
    frozen.forEach(([el, style, box]) => el.style.cssText = style + ';' + box);
    stage.style.marginRight = 'auto';
  });
  for (const type of ['click', 'pointercancel', 'pagehide', 'blur']) window.addEventListener(type, releaseLayout);
  window.addEventListener('pointerup', () => { if (frozen) thaw = setTimeout(releaseLayout, 500); });
  const fits = (img, next, edge) => {
    const ratio = next === 'tall' ? (edge ? 475 / 124 : 9 / 16) : (edge ? 497 / 109 : 16 / 9);
    return abs((img.naturalWidth || img.width) / (img.naturalHeight || img.height) - ratio) < .005;
  };
  function display(next, images) {
    if (next !== shape() || !images) return;
    if (images[0] !== plate) {
      plate.parentNode.replaceChildren(images[0]); rim.parentNode.replaceChildren(images[1]);
      [plate, rim] = images;
    }
    stage.dataset.frame = shown = next;
    stage.classList.remove('is-waiting');
  }
  function selectPair() {
    const next = requested = shape();
    if (shown) stage.classList.toggle('is-waiting', next !== shown);
    stage.classList.remove('is-entering');
    enterCave = null;
    const images = [plate, rim].map((img, i) => {
      if (shown === next || !pair) return img;
      const candidate = img.cloneNode();
      candidate.src = sources[i][next];
      return candidate;
    });
    const request = pair = Promise.all(images.map(i => i.decode())).then(() =>
      images.every((img, i) => fits(img, next, i)) ? images : null, () => null);
    request.then(photos => {
      if (pair !== request) return;
      if (!photos && !shown) scene?.stop();
      if (!photos && !keepLayout) stage.classList.add('is-waiting');
      else if (!scene?.ready) display(next, photos);
      scene?.wake();
    });
    if (shown) scene?.wake();
  }
  const state = { live: false, mode: '', resScale: 1, fps: 0, frameMs: 0, monkCount: 0, litCaves: 0, blessing: 0, entering: false, lost: false, hasGodRays: true, foliageCount: 0 };
  Object.defineProperty(window, '__VALLEY_STATE__', { get: () => ({ ...state }), configurable: true });

  const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nfloat rise(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n';
  const COVER = `uniform vec4 uCover,uCam,uFocus;
vec2 s2p(vec2 sc){vec2 p=sc*uCover.xy+uCover.zw;p=mix(p,vec2(1.-p.x,p.y),uCam.w);vec2 c=mix(vec2(.5),uFocus.xy,uFocus.z);return(p-c)/uCam.z+c;}
vec2 p2s(vec2 p){vec2 c=mix(vec2(.5),uFocus.xy,uFocus.z);p=(p-c)*uCam.z+c;p=mix(p,vec2(1.-p.x,p.y),uCam.w);return(p-uCover.zw)/uCover.xy;}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;mat2 r=mat2(.8,.6,-.6,.8);for(int i=0;i<4;i++){s+=a*vn(p);p=r*p*2.03+17.3;a*=.5;}return s;}
`;
  const BG = [
    HEAD + `layout(location=0)in vec2 q;out vec2 vSc;void main(){vSc=q*.5+.5;gl_Position=vec4(q,0.,1.);}`,
    HEAD + COVER + window.scWellLight + `in vec2 vSc;uniform sampler2D uPlate,uDepth,uMask;uniform vec4 uSun,uRing,uBasin,uRite,uLamps[18];uniform int uLampCount;out vec4 o;
void main(){
  float t=uFocus.w;vec2 sc=vec2(vSc.x,1.-vSc.y),bUV=s2p(sc);
  float d=textureLod(uDepth,clamp(bUV,.003,.997),0.).r;vec2 uv=bUV;
  for(int i=0;i<3;i++){uv=clamp(bUV-uCam.xy*(d-.36),.003,.997);d=mix(d,textureLod(uDepth,uv,0.).r,.68);}
  vec3 col=texture(uPlate,uv).rgb,m=texture(uMask,uv).rgb;
  if(m.g>.02){
    vec2 cu=vec2(uv.x*3.4-t*.018,uv.y*5.2+t*.004);
    float cl=rise(.42,.78,fbm(cu)*.65+fbm(cu*1.9+vec2(-t*.012,3.1))*.35);
    vec3 cc=mix(vec3(.50,.46,.62),vec3(1.,.70,.44),exp(-length((uv-uSun.xy)*vec2(1.3,1.))*2.));
    col=mix(col,col*.86+cc*.26,cl*m.g*.62);
    vec2 sg=floor(uv*vec2(190.,120.));float sh=h21(sg);
    if(sh>.990&&uv.y<.34){float tw=.45+.55*sin(t*(1.2+fract(sh*97.)*1.8)+sh*62.8);col+=vec3(1.,.96,.88)*rise(.24,.02,length(fract(uv*vec2(190.,120.))-.5))*tw*rise(.34,.04,uv.y)*m.g*.55;}
  }
  float farB=rise(.66,.06,d)*(1.-m.g*.85);
  float mist=rise(.30,.82,fbm(vec2(uv.x*3.6+t*.024,uv.y*5.8-t*.008))*.6+fbm(vec2(uv.x*6.2-t*.016,uv.y*8.8+t*.006))*.4);
  vec3 hz=mix(vec3(.38,.43,.56),vec3(.88,.64,.46),exp(-length(uv-uSun.xy)*2.1)*.72);
  col=mix(col,hz,farB*(.04+.15*mist*(.45+.55*rise(.64,.06,uv.x))));
  float rg=.72+.56*vn(uv*vec2(260.,180.));
  vec2 toS=uSun.xy-uv,st=toS/14.,sp=uv+st*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float rays=0.,dec=1.;
  for(int i=0;i<14;i++){sp+=st;float tr=texture(uMask,clamp(sp,.002,.998)).g;float sh=rise(.18,.82,vn(sp*vec2(8.,15.)+vec2(-t*.11,t*.035)));rays+=tr*(.42+.58*sh)*dec;dec*=.89;}
  float dS=length(toS),sx=mix(sc.x,1.-sc.x,uCam.w),tCalm=1.-rise(.38,.06,sx)*rise(.36,.04,sc.y);
  float rf=exp(-dS*1.15)*rise(.03,.24,dS)*rise(0.,.22,uv.y)*(.36+.64*(1.-m.g))*(.34+.66*(1.-d*.68))*tCalm;
  col+=vec3(1.,.72,.40)*(rays/5.4)*rf*.46;
  col*=mix(.62,1.,rise(0.,.14,sc.y))*mix(vec3(1.),vec3(.72,.77,.91),rise(2.,46.,t));
  /* evening */
  ` + window.scWellWater + `
  /* lip */
  for(int i=0;i<18;i++){
    if(i>=uLampCount)break;vec4 L=uLamps[i];if(L.w<.005)continue;
    vec2 q=(uv-L.xy)*vec2(uRing.w,1.)/L.z;
    float d2=dot(q,q);if(d2>11.)continue;
    float stone=rise(.08,.7,m.b);
    float flame=exp(-dot(q*q,vec2(175.,61.)));
    col+=L.w*uRite.y*vec3(.081,.039,.012)*rg*exp(-.32*d2)*(.38+col.r*3.);
    col+=L.w*(vec3(1.,.43,.12)*rg*exp(-1.55*d2)*(.105+.38*stone)+vec3(1.,.86,.5)*stone*flame);
  }
  col+=(h21(gl_FragCoord.xy+fract(t*13.7))-.5)*.014;
  o=vec4(clamp(col,0.,1.),1.);
}`
  ];
  const SHAD = [
    HEAD + COVER + `layout(location=0)in vec2 q;layout(location=1)in vec4 iP;layout(location=2)in vec4 iS;out vec2 vQ;out float vA;
void main(){
  vA=iS.z;vQ=vec2(.63*q.x+.36,.13*q.y);
  vec2 p=iP.xy+iP.w*vec2(vQ.x/iS.w,vQ.y+vQ.x*.15);
  vec2 s=p2s(p+uCam.xy*(iP.z-.36));gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);
}`,
    HEAD + `in vec2 vQ;in float vA;out vec4 o;
void main(){
  float contact=exp(-dot(vQ*vQ,vec2(42.,660.)));
  vec2 q=vQ-vec2(.33,0.);
  float trail=rise(-.12,.11,vQ.x)*exp(-dot(q*q,vec2(5.,235.)));
  o=vec4(.055,.034,.027,(.66*contact+.43*trail)*vA);
}`
  ];
  const MONK = [
    HEAD + COVER + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in float aAo;layout(location=3)in vec4 iP;layout(location=4)in vec4 iS;layout(location=5)in vec4 iE;out vec3 vN,vOwn;out float vAo,vD,vA;
void main(){
  vec3 q=vOwn=aP;
  float t=iS.y,amp=iE.z,hem=rise(.84,.02,q.y);
  float cloth=step(0.,aAo);
  float f=fract(t+.5*step(0.,q.x)-cloth*(.06+.05*rise(.03,.42,q.y)));
  float foot=.25-f+rise(.5,1.,f),wave=t*6.283;
  q.y+=.09*hem*cloth+amp*(hem*.091*sin(3.142*rise(.5,1.,f))-.026*cos(wave*2.)*(1.-hem));
  q.x+=amp*.036*sin(wave)*q.y;
  q.z+=rise(1.2,1.74,q.y)*(.19*iE.y+.036*amp*cos(wave*2.-.7));
  q.y-=rise(1.3,1.8,q.y)*.09*iE.y;
  float cy=cos(iS.x),sy=sin(iS.x);mat3 R=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy);
  vec3 rp=R*q;vN=R*aN;vAo=abs(aAo);vD=iP.z;vA=iS.z;
  vec2 p=iP.xy+iP.w*(vec2(rp.x,-rp.y+rp.z*.12)/1.83+iE.wx*foot*hem*amp*mix(.56,.285,cloth))/vec2(iS.w,1.);
  vec2 s=p2s(p+uCam.xy*(iP.z-.36));
  gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,clamp(1.-iP.z*1.6-rp.z*.08,-.95,.95),1.);
}`,
    HEAD + `in vec3 vN,vOwn;in float vAo,vD,vA;uniform vec4 uSun;out vec4 o;
void main(){
  float edge=vOwn.y/1.82+vA-1.;if(edge<0.)discard;
  vec3 N=normalize(vN),L=normalize(vec3(uSun.z<=0.?-.84:.84,.34,.44));
  float weave=.91+.09*sin(vOwn.x*158.+vOwn.z*120.)*cos(vOwn.y*190.);
  float light=clamp((dot(N,L)+.26)/1.26,0.,1.),ao=mix(.38,1.,vAo*vAo);
  float rim=pow(1.-clamp(N.z,0.,1.),2.6)*rise(-.24,.8,dot(N,L));
  vec3 c=vec3(.205,.148,.115)*weave*(.36+light)+vec3(.28,.156,.06)*rim;
  c=mix(c*ao,vec3(.44,.4,.42),rise(.55,.08,vD)*.22);
  o=vec4(c*mix(1.,.14+.4*rise(0.,.38,edge),rise(1.,.65,vA)),1.);
}`
  ];
  const FOL = [
    HEAD + COVER + `layout(location=0)in vec2 q;layout(location=1)in vec4 iD;layout(location=2)in vec4 iM;out vec2 vQ,vPl;out float vD,vSp,vSd,vFl,vG;
void main(){
  float t=uFocus.w,sp=iM.x,sd=iM.y,sc=iD.w;
  float g=sin(t*(.72+.28*fract(sd*7.3))-iD.x*3.4+sd*6.28)+.36*sin(t*1.85-iD.x*5.2+sd*11.3-.5);
  vec2 pp=iD.xy+vec2(q.x*sc/iM.z,-q.y*sc);
  vQ=q;vPl=pp;vD=iD.z;vSp=sp;vSd=sd;vFl=iM.w;vG=g;
  vec2 s=p2s(pp+uCam.xy*(iD.z-.36));gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);
}`,
    HEAD + window.scWellLight + `in vec2 vQ,vPl;in float vD,vSp,vSd,vFl,vG;uniform sampler2D uDepth,uPlants;uniform vec4 uSun,uFocus,uRite,uBasin,uRing;out vec4 o;
void main(){
  float h=clamp(vQ.y,0.,1.),t=uFocus.w,flex=vSp>3.5?.15:(vSp<.5?.10:(vSp<1.5?.08:(vSp<2.5?.045:.065)));
  float bend=vG*pow(h,1.85)*flex+sin(t*2.9+vSd*23.+h*6.)*pow(h,2.2)*flex*.26;
  float lx=vQ.x-bend,ly=h+abs(bend)*.12;
  vec2 uv=vec2((vSp+clamp(.5+lx*vFl,.025,.975))*.2,.97-ly*.94);
  vec4 k=texture(uPlants,uv);if(k.a<.06||abs(lx)>.47||ly>.98||ly<.02)discard;
  float occ=vD>.84?1.:rise(vD+.14,vD+.02,textureLod(uDepth,clamp(vPl,.003,.997),0.).r);
  float a=k.a*occ;if(a<.03)discard;
  vec3 rgb=k.rgb/max(k.a,.003);
  float se=rise(-.25,.85,(uSun.z<=0.?-lx:lx)*1.3+h*.55);
  vec3 c=rgb*(mix(vec3(.50,.54,.64),vec3(.92,.80,.66),.45+.55*h)+vec3(.52,.32,.14)*se*(.22+.12*vG));
  c=mix(c*vec3(1.06,.99,.84),vec3(.46,.42,.40),rise(.62,.08,vD)*.22);
  if(vD>.88)c*=.76+.24*h;
  vec2 ray=(vPl-uBasin.xy)*vec2(uRing.w,1.);
  float dist=.52*length(ray)+.94*max(0.,uSun.w-vD)+.16*abs(ray.y)-uRite.w;
  float glint=exp(-dist*dist*92.);
  c*=mix(vec3(1.),vec3(.4,.45,.61),uRite.y);
  c+=vec3(.72,.39,.112)*(glint+(.4*uRite.y+uRite.z)/(1.+35.*dot(ray,ray)))*se*h;
  float spill=uRite.z*shaft(ray/(uBasin.z*uRing.w),uRite.x);
  c=mix(c,vec3(1.,.942,.773),min(.94,spill*(.81+.16*h)));
  o=vec4(clamp(c,0.,1.),a);
}`
  ];

  // A stop disposes one renderer completely. Photo selection and the
  // prayer receipt outlive it, including when the visitor chooses Play.
  function sync() {
    if (isCalm() || saveData()) {
      scene?.stop();
      scene = null;
      well.stop();
    } else if (!scene) {
      well.start();
      scene = renderer();
    }
  }
  media.onchange = selectPair;
  selectPair();
  for (const m of [forcedMQ, reducedMQ, shared, navigator.connection]) m?.addEventListener?.('change', sync);
  sync();

  function renderer() {
    const end = new AbortController(), { signal } = end;
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal });
    let trip, native = false;
    function reset() {
      clearTimeout(trip);
      enterCave = null; enterHref = ''; state.entering = false;
      stage.classList.remove('is-entering');
    }
    function travel() {
      const href = enterHref;
      enterHref = '';
      if (href) {
        trip = setTimeout(reset, 2500);
        location.assign(href);
      }
    }
    on(document, 'click', e => {
      const a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey ||
          a.hasAttribute('download') || a.target && a.target !== '_self') return;
      // Keep subsequent visits native.
      const first = !native;
      native = true;
      reset();
      if (!first || !state.live || !showing() || !a.matches('.pv-cave')) return;
      const cave = mode.caves.find(c => c.id === a.dataset[modeName]);
      if (!cave) return;
      e.preventDefault();
      enterCave = cave; enterHref = a.href; enterStart = performance.now();
      stage.classList.add('is-entering');
      state.entering = true; trip = setTimeout(travel, 600);
    });

    let gl, canvas, raf = 0, visible = false, lastT = 0, started = false, ready = false, away = false;
    let generation = 0, asked;
    const objects = [], pictures = new Set();
    function track(obj, dispose) {
      if (!obj) throw Error();
      objects.push(() => dispose.call(gl, obj));
      return obj;
    }
    let data = null, modeName = '', mode = null, P = {}, T = {}, VAO = {}, monkMesh = null;
    let quality = 0, frames = 0, total = 0, before = 0, steady = 0, quiet = 0, delay = 15000, raised = -5000;
    let elapsed = 0, ptrX = 0, ptrY = 0, ptrTX = 0, ptrTY = 0;
    let pathTime = 0, moment, loading, enterHref = '', enterStart = 0, caveStates = [];

    async function get(url, kind) {
      const r = await fetch(url, { signal });
      if (!r.ok) throw Error(url);
      return r[kind]();
    }
    async function picture(url, transparent = false) {
      const img = new Image(), cancel = () => img.removeAttribute('src');
      signal.addEventListener('abort', cancel);
      img.src = url;
      try { await img.decode(); }
      finally { signal.removeEventListener('abort', cancel); }
      signal.throwIfAborted();
      const b = await createImageBitmap(img, { premultiplyAlpha: transparent ? 'premultiply' : 'none' });
      if (signal.aborted) b.close(); else pictures.add(b);
      return b;
    }
    function release(b) { if (pictures.delete(b)) b.close(); }
    const yieldTask = ms => new Promise(go => setTimeout(go, ms));
    async function programs(sources) {
      const ext = gl.getExtension('KHR_parallel_shader_compile');
      const all = [];
      for (const [name, src] of Object.entries(sources)) {
        const p = P[name] = track(gl.createProgram(), gl.deleteProgram);
        src.forEach((text, i) => {
          const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
          gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(p, shader); gl.deleteShader(shader);
        });
        gl.linkProgram(p); all.push(p);
      }
      const fence = ext ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      try {
        for (let i = 0; ; i++) {
          await yieldTask(16);
          if (signal.aborted) return;
          if (i > 600 || gl.isContextLost()) throw Error();
          if (ext ? all.every(p => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) :
            gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) break;
        }
      } finally { if (fence) gl.deleteSync(fence); }
      for (const p of all) {
        await yieldTask(0);
        if (signal.aborted) return;
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
        p.u = {};
        for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
          const key = gl.getActiveUniform(p, i).name.replace('[0]', '');
          p.u[key] = gl.getUniformLocation(p, key);
        }
      }
    }
    const makeTex = (unit, img, mips = false) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      if (!t) throw Error();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      release(img); return t;
    };
    function parseMonk(buf) {
      const dv = new DataView(buf), vc = dv.getUint16(0, true), ic = dv.getUint16(2, true), { v, i } = data.feet;
      const verts = new Float32Array(vc * 7 + v.length), idx = new Uint16Array(ic + i.length);
      verts.set(v, vc * 7); idx.set(i.map(n => n + vc), ic);
      for (let i = 0; i < vc; i++) {
        const o = 4 + i * 10;
        verts[i * 7] = dv.getInt16(o, true) / 1e4; verts[i * 7 + 1] = dv.getInt16(o + 2, true) / 1e4; verts[i * 7 + 2] = dv.getInt16(o + 4, true) / 1e4;
        verts[i * 7 + 3] = dv.getInt8(o + 6) / 127; verts[i * 7 + 4] = dv.getInt8(o + 7) / 127; verts[i * 7 + 5] = dv.getInt8(o + 8) / 127; verts[i * 7 + 6] = dv.getUint8(o + 9) / 255;
      }
      for (let i = 0, ib = 4 + vc * 10; i < ic; i++) idx[i] = dv.getUint16(ib + i * 2, true);
      return { verts, idx, iCount: idx.length };
    }
    async function loadMode(next) {
      const mine = ++generation, m = data[next], images = [];
      asked = next;
      if (next === modeName) {
        stage.classList.remove('is-waiting');
        state.live = true; wake(); return;
      }
      state.live = false; pause();
      if (stage.classList.contains('is-live')) {
        stage.style.setProperty('--ratio', canvas.width / canvas.height);
        stage.classList.add('is-held');
      }
      stage.classList.remove('is-live', 'is-entering');
      const stale = () => signal.aborted || mine !== generation || next !== shape();
      try {
        const [photos, depth, mask] = await Promise.all([pair, ...[m.depth, m.mask].map(async url => {
          const b = await picture(url);
          if (stale()) release(b); else images.push(b);
          return b;
        })]);
        if (stale() || !photos) return;
        if (!fits(depth, next) || !fits(mask, next)) return stop();
        display(next, photos);
        for (const k of ['plate', 'depth', 'mask']) if (T[k]) gl.deleteTexture(T[k]);
        if (T.rim) { gl.deleteTexture(T.rim); T.rim = null; }
        T.plate = makeTex(0, plate, true); T.depth = makeTex(1, depth); T.mask = makeTex(2, mask);
        caveStates = m.caves.map((c, i) => {
          const seed = i * .618 % 1, height = .87 * c.h;
          const door = stage.querySelector('[data-' + next + '="' + c.id + '"] i');
          return { c, seed, height, door, duration: c.length / (height * (.39 + .1 * seed)) };
        });
        [...caveStates].sort((a, b) => b.c.y - a.c.y).forEach((s, i) => s.order = i / (caveStates.length - 1));
        const foliage = m.foliage || [], buf = new Float32Array(foliage.length * 8);
        foliage.forEach((f, i) => buf.set([f[0], f[1], f[2], f[4], f[3], f[5], m.ar, f[6] || 1], i * 8));
        gl.bindBuffer(gl.ARRAY_BUFFER, VAO.folInst); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
        state.foliageCount = foliage.length; mode = m; modeName = state.mode = next;
        state.live = true; wake();
      } catch { if (!stale()) stop(); }
      finally { images.forEach(release); }
    }
    function setupGL() {
      const attr = (i, n, s, o, d = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, s, o); if (d) gl.vertexAttribDivisor(i, d); };
      const mkBuf = (d, t = gl.ARRAY_BUFFER, u = gl.STATIC_DRAW) => { const b = track(gl.createBuffer(), gl.deleteBuffer); gl.bindBuffer(t, b); gl.bufferData(t, d, u); return b; };
      VAO.quad = track(gl.createVertexArray(), gl.deleteVertexArray); gl.bindVertexArray(VAO.quad);
      const qb = mkBuf(new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1])); attr(0, 2, 0, 0);
      VAO.unit = track(gl.createVertexArray(), gl.deleteVertexArray); gl.bindVertexArray(VAO.unit);
      mkBuf(new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1])); attr(0, 2, 0, 0);
      VAO.shad = track(gl.createVertexArray(), gl.deleteVertexArray); gl.bindVertexArray(VAO.shad);
      gl.bindBuffer(gl.ARRAY_BUFFER, qb); attr(0, 2, 0, 0);
      VAO.shadInst = mkBuf(18 * 32, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); attr(1, 4, 32, 0, 1); attr(2, 4, 32, 16, 1);
      VAO.monk = track(gl.createVertexArray(), gl.deleteVertexArray); gl.bindVertexArray(VAO.monk);
      mkBuf(monkMesh.verts); mkBuf(monkMesh.idx, gl.ELEMENT_ARRAY_BUFFER);
      attr(0, 3, 28, 0); attr(1, 3, 28, 12); attr(2, 1, 28, 24);
      VAO.monkInst = mkBuf(18 * 48, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); attr(3, 4, 48, 0, 1); attr(4, 4, 48, 16, 1); attr(5, 4, 48, 32, 1);
      VAO.fol = track(gl.createVertexArray(), gl.deleteVertexArray); gl.bindVertexArray(VAO.fol);
      mkBuf(new Float32Array([-.68, 0, .68, 0, -.68, 1, -.68, 1, .68, 0, .68, 1])); attr(0, 2, 0, 0);
      VAO.folInst = track(gl.createBuffer(), gl.deleteBuffer); gl.bindBuffer(gl.ARRAY_BUFFER, VAO.folInst); attr(1, 4, 32, 0, 1); attr(2, 4, 32, 16, 1);
      gl.bindVertexArray(null);
    }
    function stepSim(dt) {
      elapsed += dt;
      ptrX += (ptrTX - ptrX) * (1 - exp(-5 * dt)); ptrY += (ptrTY - ptrY) * (1 - exp(-5 * dt));
      const age = state.well = well.time;
      const turn = state.turn = smooth(1.28, 2.94, age) - smooth(9, 11, age);
      state.blessing = age >= 7 && age <= 9.75 ? 1 : 0;
      pathTime += dt * (1 - turn);
      state.litCaves = 0;
      const period = caveStates.length * 3.6;
      for (const s of caveStates) {
        const at = .9 + s.c.slot * 3.6, age = (pathTime - at + period) % period;
        const end = min(period - s.duration - 5, 29 + 7 * s.seed);
        s.lamp = at - pathTime > 0 && at < period - 13 ? 0 : smooth(0, 2.1, age) * (1 - smooth(end - 3, end, age));
        if (well.active) {
          const wave = well.time - (2.84 + 2.51 * s.order);
          const first = s.c.id === well.source && well.time < 2;
          s.lamp = mix(first ? 3.35 * smooth(0, .33, well.time) * smooth(1.93, .46, well.time) : 0,
            1.32 + 1.71 * exp(-7 * (wave - .44) ** 2), smooth(0, .46, wave));
        }
        if (s.lamp > .08) state.litCaves++;
        s.left = period - age - 3.7;
      }
    }
    const setCommon = (p, cover, cam, focus, sun) => {
      gl.useProgram(p);
      gl.uniform4fv(p.u.uCover, cover); gl.uniform4fv(p.u.uCam, cam); gl.uniform4fv(p.u.uFocus, focus);
      if (sun) gl.uniform4fv(p.u.uSun, sun);
      const r = mode.ring, a = well.time;
      if (p.u.uRim) {
        if (!T.rim) T.rim = makeTex(6, rim);
        gl.uniform1i(p.u.uRim, 6); gl.uniform4fv(p.u.uRimBox, mode.rimBox);
      }
      if (p.u.uBasin) gl.uniform4f(p.u.uBasin, r.cx, r.cy, r.w, r.h);
      if (p.u.uRing) gl.uniform4f(p.u.uRing, r.cx, r.frontY - r.h * .14, r.w, mode.ar);
      if (p.u.uRite) gl.uniform4f(p.u.uRite, a, smooth(0, 1.92, a), smooth(2.88, 4.97, a) - smooth(5.61, 7.72, a), a < 7.28 ? -1 : (a - 7.28) * .515);
    };
    function render() {
      const rect = art.getBoundingClientRect();
      const dpr = min(devicePixelRatio || 1, modeName === 'tall' ? 1.35 : 1.75, Math.sqrt(2.6e6 / max(1, rect.width * rect.height))) * state.resScale;
      const cw = max(2, Math.round(rect.width * dpr)), ch = max(2, Math.round(rect.height * dpr));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      gl.viewport(0, 0, cw, ch);

      const W = max(1, rect.width), H = max(1, rect.height), ar = mode.ar, ay = modeName === 'tall' ? .86 : 1;
      const rw = max(W, H * ar), rh = max(H, W / ar), cover = [W / rw, H / rh, .5 * (1 - W / rw), ay * (1 - H / rh)];
      const flip = rtl() ? 1 : 0, scr = clamp(scrollY / H, -.5, 1);
      let enterT = 0, fx = .5, fy = .5;
      if (enterCave) {
        enterT = smooth(70, 600, performance.now() - enterStart);
        fx = enterCave.x; fy = enterCave.y - enterCave.h * .48;
      }
      const breath = smooth(.5, 3, elapsed), drift = breath * (1 - enterT);
      const cam = [(.014 * sin(elapsed * .28 + .35) + ptrX * .013) * drift,
        (.012 * cos(elapsed * .22) - .004 + ptrY * .008 + scr * .014) * drift,
        mix(1 + .045 * breath, 1.23, enterT), flip];
      const focus = [fx, fy, enterT, elapsed];
      const sun = [mode.sun[0], mode.sun[1], mode.skySide === 'left' ? -1 : (mode.skySide === 'right' ? 1 : 0), mode.ring.d];

      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      const bg = well.time > 0 && T.torso ? P.night : P.bg;
      setCommon(bg, cover, cam, focus, sun);
      const lData = new Float32Array(72), lN = min(18, caveStates.length);
      for (let i = 0; i < lN; i++) {
        const { c, seed, lamp, door } = caveStates[i];
        if (door && !frozen) {
          const z = cam[2], delta = (p, i) => (p - mix(.5, focus[i], enterT)) * (z - 1) + cam[i] * (c.d - .36) * z;
          door.style.setProperty('--drift', `matrix(${z},0,0,${z},${delta(c.x, 0) * rw * (flip ? -1 : 1)},${delta(c.y - .8 * c.h, 1) * rh})`);
        }
        const fuel = lamp * (.86 + seed * .49 + .04 * sin(elapsed * 4 + i));
        lData.set([c.x + c.w * (.15 - seed * .34), c.y - c.h * (.25 + .17 * seed),
          c.h * (.37 + seed * .21), fuel + (c === enterCave ? 1.15 + enterT * 1.65 : 0)], i * 4);
      }
      gl.uniform1i(bg.u.uLampCount, lN); gl.uniform4fv(bg.u.uLamps, lData);
      [T.plate, T.depth, T.mask].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      gl.uniform1i(bg.u.uPlate, 0); gl.uniform1i(bg.u.uDepth, 1); gl.uniform1i(bg.u.uMask, 2);
      gl.bindVertexArray(VAO.quad); gl.drawArrays(gl.TRIANGLES, 0, 6);

      const walkers = [];
      for (const s of caveStates) {
        const { c, left, duration, height } = s;
        const start = duration - left;
        if (start < -1.57 || left < -2.75) continue;
        const t = clamp(1 - left / duration), last = c.path.length - 1;
        const f = t * last, i = min(floor(f), last - 1), a = c.path[i], b = c.path[i + 1];
        const dx = (b[0] - a[0]) * ar, dy = b[1] - a[1], len = hypot(dx, dy);
        const walk = smooth(0, .48, min(left, start)), bow = smooth(0, .85, -min(left, start));
        const door = smooth(0, 1.57, max(-start, -left - 1.18)), size = height * mix(c.start || 1, 1, min(t * 2.5, 1));
        const yaw = PI - atan2(dx, abs(dy) + len * .38) * smooth(0, 1.4, left);
        const x = mix(a[0], b[0], f-i), face = atan2((mode.ring.cx - x) * ar, max(.06, mode.ring.cy - a[1]));
        walkers.push([x, mix(a[1], b[1], f-i) - door * size * .19,
          c.d, size, yaw + atan2(sin(face - yaw), cos(face - yaw)) * state.turn, t * c.length / (height * .56), 1 - door, ar, dy / len, bow, walk * (1 - state.turn), dx / len]);
      }
      state.monkCount = walkers.length;
      walkers.sort((a, b) => a[2] - b[2]);
      if (walkers.length) {
        const n = walkers.length, sD = new Float32Array(n * 8), mD = new Float32Array(n * 12);
        for (let i = 0; i < n; i++) { sD.set(walkers[i].slice(0, 8), i * 8); mD.set(walkers[i], i * 12); }
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        setCommon(P.shad, cover, cam, focus);
        gl.bindBuffer(gl.ARRAY_BUFFER, VAO.shadInst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sD);
        gl.bindVertexArray(VAO.shad); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
        gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.frontFace(flip ? gl.CW : gl.CCW); gl.enable(gl.CULL_FACE);
        setCommon(P.monk, cover, cam, focus, sun);
        gl.bindBuffer(gl.ARRAY_BUFFER, VAO.monkInst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mD);
        gl.bindVertexArray(VAO.monk); gl.drawElementsInstanced(gl.TRIANGLES, monkMesh.iCount, gl.UNSIGNED_SHORT, 0, n);
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      }

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.bindVertexArray(VAO.quad);
      setCommon(P.motes, cover, cam, focus, sun);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 32);
      if (T.torso && well.time >= 0 && well.time < 3) {
        setCommon(P.stream, cover, cam, focus, sun);
        gl.uniform1i(P.stream.u.uDepth, 1);
        gl.uniform2fv(P.stream.u.uSteps, moment.trail(mode, well.source));
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 200);
      }
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      if (T.torso && well.time > 2.72 && well.time < 7.95) {
        setCommon(P.flowers, cover, cam, focus, sun);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 132);
      }
      if (well.time > 5.33 && T.torso) {
        moment.draw({ gl, P, VAO, T, setCommon, cover, cam, focus, sun, mode, data, elapsed, well, smooth, clamp });
      }

      if (state.foliageCount > 0 && T.plants) {
        setCommon(P.fol, cover, cam, focus, sun);
        gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, T.plants);
        gl.uniform1i(P.fol.u.uDepth, 1); gl.uniform1i(P.fol.u.uPlants, 5);
        gl.bindVertexArray(VAO.fol); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, state.foliageCount);
      }
      gl.bindVertexArray(null);
    }
    function loop(now) {
      raf = 0;
      if (!showing() || !state.live) return pause();
      if (gl.isContextLost()) return stop(true);
      if (well.time >= 10 && (!well.visible || !T.torso)) return pause();
      if (shape() !== asked) return wake();
      const ms = lastT ? now - lastT : 16.67; lastT = now;
      total += min(ms, 200);
      if (++frames === 12) {
        const avg = total / frames;
        state.frameMs = Math.round(avg * 10) / 10; state.fps = Math.round(1000 / avg);
        steady = avg < 22 ? steady + total : 0;
        frames = total = 0;
        // A system frame cap is unchanged by a smaller canvas.
        if (before) {
          if (avg >= before * .9) { quality--; quiet = now + (delay *= 2); }
          before = 0;
        } else if (now >= quiet && quality < 2 && avg > (quality ? 35 : 28)) {
          if (now - raised < 3000) raised = now + 30000;
          quality++; before = avg;
        } else if (quality && steady >= 5000 && now >= raised) {
          quality--; steady = 0; raised = now;
        }
        state.resScale = [1, .7, .5][quality];
      }
      well.tick(now); stepSim(min(ms / 1000, .05)); render();
      if (!stage.classList.contains('is-live')) {
        stage.classList.add('is-live'); stage.classList.remove('is-held');
      }
      raf = requestAnimationFrame(loop);
    }

    const print = matchMedia('print');
    const showing = () => !signal.aborted && visible && !away && !document.hidden && !print.matches && !root.classList.contains('sc-menu-open');
    function pause() { cancelAnimationFrame(raf); raf = lastT = steady = frames = total = 0; }
    function wake() {
      if (signal.aborted) return;
      if (isCalm() || saveData()) return stop();
      if (!shown || !showing() || document.readyState !== 'complete') { well.leave(); return pause(); }
      if (!started) { started = true; boot().catch(() => stop()); }
      if (!ready) return;
      const want = shape();
      if (want !== asked && want === requested) return loadMode(want);
      if (well.active && !loading) loading = prepare().catch(() => stop());
      if (well.time >= 10 && (!T.torso || !well.visible)) return pause();
      if (state.live && !raf) raf = requestAnimationFrame(loop);
    }
    function stop(lost = false) {
      if (signal.aborted) return;
      end.abort(); pause(); if (!away) well.stop();
      eyes.disconnect(); size.disconnect(); menu.disconnect();
      state.live = false; state.lost = lost; state.mode = '';
      stage.classList.remove('is-live', 'is-held');
      travel(); reset();
      const next = shape();
      pair?.then(photos => display(next, photos));
      stage.style.removeProperty('--ratio');
      canvas?.remove(); pictures.forEach(release);
      if (gl) {
        for (const t of Object.values(T)) if (t) gl.deleteTexture(t);
        for (const dispose of objects) dispose();
        if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    }
    async function boot() {
      canvas = document.createElement('canvas'); canvas.className = 'pv-canvas'; canvas.setAttribute('aria-hidden', 'true');
      art.insertBefore(canvas, art.querySelector('.pv-veil'));
      gl = canvas.getContext('webgl2', { alpha: false, antialias: true, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' });
      if (!gl || gl.isContextLost()) return stop();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (SOFT.test(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) return stop();
      on(canvas, 'webglcontextlost', () => stop(true));
      const [json, monk, plants] = await Promise.all([
        get(stage.dataset.valleyData + '?v=6', 'json'), get('/media/prayer/monk.bin', 'arrayBuffer'),
        picture('/media/prayer/valley-plants.webp', true),
        programs({ bg: BG, shad: SHAD, monk: MONK, fol: FOL, motes: window.scWellMotes(HEAD, COVER) })
      ]);
      if (signal.aborted) return;
      data = json; monkMesh = parseMonk(monk); setupGL();
      T.plants = makeTex(5, plants, true);
      ready = true; wake();
    }
    async function prepare() {
      await import('/prayer-blessing.js?v=20261230-8');
      moment = window.scPrayerWell.painting;
      if (signal.aborted) return;
      const [torso, arms] = await Promise.all([
        picture('/media/prayer/charbel-torso.webp', true),
        picture('/media/prayer/charbel-arms.webp', true),
        programs({ night: [BG[0], moment.night(BG[1])],
          charbel: moment.figure(HEAD, COVER), stream: moment.stream(HEAD, COVER), flowers: moment.blossoms(HEAD, COVER) })
      ]);
      if (signal.aborted) return;
      T.torso = makeTex(3, torso, true); T.arms = makeTex(4, arms, true);
      well.ready(); wake();
    }

    const eyes = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; wake(); });
    const size = new ResizeObserver(wake), menu = new MutationObserver(wake);
    eyes.observe(art); size.observe(art); menu.observe(root, { attributes: true, attributeFilter: ['class'] });
    on(print, 'change', wake);
    on(window, 'load', wake);
    on(document, 'visibilitychange', wake);
    on(window, 'pagehide', e => { away = true; reset(); if (e.persisted) pause(); else stop(); });
    on(window, 'pageshow', e => { if (e.persisted) { away = native = false; reset(); wake(); } });
    on(art, 'pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = art.getBoundingClientRect();
      ptrTX = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1);
      ptrTY = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1);
    });
    return { wake, stop, get ready() { return ready && !signal.aborted; } };
  }
})();
