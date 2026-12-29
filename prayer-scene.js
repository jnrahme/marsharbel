/* Living mountainside of prayer: raw WebGL2, data-driven from valley-data.json. */
(() => {
  const stage = document.querySelector('.pv-stage');
  if (!stage) return;
  const root = document.documentElement, rtl = () => root.dir === 'rtl';
  const reducedMQ = matchMedia('(prefers-reduced-motion:reduce)'), forcedMQ = matchMedia('(forced-colors:active)');
  const isCalm = () => reducedMQ.matches || forcedMQ.matches;
  const saveData = () => Boolean(navigator.connection && navigator.connection.saveData);
  const SOFT = /swiftshader|llvmpipe|softpipe|software|basic render/i;
  const { PI, sin, cos, abs, min, max, pow, exp, atan2, floor, hypot } = Math;
  const clamp = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const easeOut = t => 1 - pow(1 - clamp(t), 3);

  const btn = stage.querySelector('.pv-bless-btn'), verse = stage.querySelector('.pv-verse');
  const verseText = verse && verse.querySelector('.pv-verse-text');
  const caveLinks = [...stage.querySelectorAll('a.pv-cave')];
  let triggerBless = null, focusCaveId = null, startEnter = null, resetEnter = null;

  if (btn && verse) {
    const saved = verseText ? verseText.textContent : verse.textContent;
    btn.addEventListener('click', () => {
      const wasHidden = verse.hidden;
      verse.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      if (!wasHidden && verseText) {
        verseText.textContent = '';
        requestAnimationFrame(() => { verseText.textContent = saved; });
      }
      if (triggerBless) triggerBless();
    });
  }

  const activeCaveId = a => (innerWidth <= 680 ? a.dataset.tall : a.dataset.wide) || a.dataset.wide;
  caveLinks.forEach(a => {
    const on = () => { focusCaveId = activeCaveId(a); };
    const off = () => { if (focusCaveId === activeCaveId(a)) focusCaveId = null; };
    a.addEventListener('pointerenter', on); a.addEventListener('pointerleave', off);
    a.addEventListener('focus', on); a.addEventListener('blur', off);
    a.addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
      if (!startEnter || isCalm()) return;
      e.preventDefault();
      startEnter(activeCaveId(a), a.href);
    });
  });

  addEventListener('pageshow', () => { stage.classList.remove('is-entering'); if (resetEnter) resetEnter(); });

  const state = { live: false, mode: '', resScale: 1, fps: 0, frameMs: 0, monkCount: 0, litCaves: 0, blessing: 0, entering: false, lost: false, hasGodRays: true, foliageCount: 0 };
  Object.defineProperty(window, '__VALLEY_STATE__', { get: () => ({ ...state }), configurable: true });
  if (isCalm() || saveData()) return;

  const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nfloat rise(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n'; // May also fall: the built-in smoothstep is undefined then.
  const COVER = `uniform vec4 uCover,uCam,uFocus;
vec2 s2p(vec2 sc){vec2 p=sc*uCover.xy+uCover.zw;p=mix(p,vec2(1.-p.x,p.y),uCam.w);vec2 c=mix(vec2(.5),uFocus.xy,uFocus.z);return(p-c)/uCam.z+c;}
vec2 p2s(vec2 p){vec2 c=mix(vec2(.5),uFocus.xy,uFocus.z);p=(p-c)*uCam.z+c;p=mix(p,vec2(1.-p.x,p.y),uCam.w);return(p-uCover.zw)/uCover.xy;}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;mat2 r=mat2(.8,.6,-.6,.8);for(int i=0;i<4;i++){s+=a*vn(p);p=r*p*2.03+17.3;a*=.5;}return s;}
`;
  const BG = [
    HEAD + `layout(location=0)in vec2 q;out vec2 vSc;void main(){vSc=q*.5+.5;gl_Position=vec4(q,0.,1.);}`,
    HEAD + COVER + `in vec2 vSc;uniform sampler2D uPlate,uDepth,uMask,uMouth;uniform vec4 uSun,uRing,uLamps[18];uniform int uLampCount;uniform float uHasMouth;out vec4 o;
void main(){
  float t=uFocus.w,eT=uFocus.z;vec2 sc=vec2(vSc.x,1.-vSc.y),bUV=s2p(sc);
  float d=texture(uDepth,clamp(bUV,.003,.997)).r;vec2 uv=bUV;
  for(int i=0;i<3;i++){uv=clamp(bUV-uCam.xy*(d-.36),.003,.997);d=mix(d,texture(uDepth,uv).r,.68);}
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
  for(int i=0;i<18;i++){
    if(i>=uLampCount)break;vec4 L=uLamps[i];if(L.w<.005)continue;
    vec2 dv=(uv-L.xy)/max(L.z,.005);float r2=dot(dv,dv);if(r2>6.5)continue;
    float fall=rise(6.5,.30,r2)/(1.+r2*2.2),core=exp(-r2*4.8),wick=exp(-dot(dv-vec2(0.,.18),dv-vec2(0.,.18))*26.);
    vec3 lc=mix(vec3(1.,.38,.07),vec3(1.,.55,.215),rise(.15,.7,fall));
    col+=(lc*fall*.68*(.18+.82*m.b)*rg+vec3(1.,.74,.36)*core*.82*m.b+vec3(1.,.90,.58)*wick*.95*m.b)*L.w*(.36+.64*col+.42*m.b);
  }
  vec2 rv=(uv-vec2(uRing.x,uRing.y-uRing.w*.14))/max(uRing.z*.70,.02);
  col+=vec3(1.,.55,.215)*exp(-dot(rv,rv)*2.3)*(.72+.28*sin(t*2.4)*sin(t*5.1))*(.07+.11*m.r)*(.5+.5*rg);
  vec2 toS=uSun.xy-uv,st=toS/14.,sp=uv+st*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float rays=0.,dec=1.;
  for(int i=0;i<14;i++){sp+=st;float tr=texture(uMask,clamp(sp,.002,.998)).g;float sh=rise(.18,.82,vn(sp*vec2(8.,15.)+vec2(-t*.11,t*.035)));rays+=tr*(.42+.58*sh)*dec;dec*=.89;}
  float dS=length(toS),sx=mix(sc.x,1.-sc.x,uCam.w),tCalm=1.-rise(.38,.06,sx)*rise(.36,.04,sc.y);
  float rf=exp(-dS*1.15)*rise(.03,.24,dS)*rise(0.,.22,uv.y)*(.36+.64*(1.-m.g))*(.34+.66*(1.-d*.68))*tCalm;
  col+=vec3(1.,.72,.40)*(rays/5.4)*rf*.46;
  col*=mix(.62,1.,rise(0.,.14,sc.y));
  if(eT>.30&&uHasMouth>.5){
    float mm=rise(.30,.68,eT),mz=mix(1.,2.4,rise(.30,1.,eT));
    vec2 mUV=(sc-vec2(.5,.52))/mz+vec2(.5,.52);
    vec3 mc=texture(uMouth,clamp(mUV,.002,.998)).rgb;
    mc*=1.-rise(.35,.95,length((mUV-vec2(.5,.52))*vec2(1.4,1.2)))*.45;
    col=mix(col,mc,mm);
  }
  col+=(h21(gl_FragCoord.xy+fract(t*13.7))-.5)*.014;
  o=vec4(clamp(col*(1.-rise(.56,.98,eT)*.96),0.,1.),1.);
}`
  ];
  const SHAD = [
    HEAD + COVER + `layout(location=0)in vec2 q;layout(location=1)in vec4 iP;layout(location=2)in vec4 iS;out vec2 vQ,vPl;out float vD,vA;
void main(){vQ=q;vD=iP.z;vA=iS.z;vec2 p=iP.xy+vec2(q.x*iP.w*.30/iS.w,q.y*iP.w*.095);vPl=p;vec2 s=p2s(p+uCam.xy*(iP.z-.36));gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);}`,
    HEAD + `in vec2 vQ,vPl;in float vD,vA;uniform sampler2D uDepth;out vec4 o;
void main(){float r=length(vQ);if(r>1.)discard;float occ=rise(vD+.085,vD+.025,texture(uDepth,clamp(vPl,.003,.997)).r);o=vec4(.03,.024,.02,exp(-r*r*3.2)*.56*vA*occ);}`
  ];
  const MONK = [
    HEAD + COVER + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in float aAo;layout(location=3)in vec4 iP;layout(location=4)in vec4 iS;layout(location=5)in vec4 iE;out vec3 vN,vOwn;out vec2 vPl;out float vAo,vD,vA,vL;
void main(){
  vec3 q=vOwn=aP;float t=iS.y,amp=iE.z,hW=rise(1.08,0.,q.y),hT=t-.54;
  q.z+=amp*hW*(.11*sin(hT)*clamp(q.x*7.,-1.,1.)-.052*hW+.028*sin(2.*hT-1.))+.012*q.y*q.y;
  q.x+=amp*hW*.026*sin(hT-1.)+amp*.024*sin(t)*q.y;
  q.y+=amp*.028*cos(2.*t)*(1.-hW*.65);
  q.z+=amp*exp(-pow((q.y-.96)*3.2,2.))*.030*sin(t-.44)*sign(q.x+.001);
  q.z+=amp*rise(1.28,1.78,q.y)*(.025*cos(2.*(t-.74))+.058*clamp(-iE.x,-.4,.8))+clamp(-iE.x,-.25,.6)*.14*q.y;
  float cy=cos(iS.x),sy=sin(iS.x);mat3 R=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy);
  vec3 rp=R*q;vN=normalize(R*aN);vAo=aAo;vD=iP.z;vA=iS.z;vL=iE.y;
  float hn=iP.w/1.83;vec2 pp=iP.xy+vec2(rp.x*hn/iS.w,-(rp.y-rp.z*.16)*hn);vPl=pp;
  vec2 s=p2s(pp+uCam.xy*(iP.z-.36));
  gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,clamp(1.-iP.z*1.6-rp.z*.08,-.95,.95),1.);
}`,
    HEAD + `in vec3 vN,vOwn;in vec2 vPl;in float vAo,vD,vA,vL;uniform sampler2D uDepth;uniform vec4 uSun,uFocus;out vec4 o;
float wh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  float a=vA*rise(vD+.080,vD+.022,texture(uDepth,clamp(vPl,.003,.997)).r)*(1.-rise(.28,.55,uFocus.z));if(a<.02)discard;
  vec3 N=normalize(vN),V=vec3(0.,.12,.99),L=normalize(vec3(uSun.z<=0.?-.84:.84,.34,.44));
  float w=.78+.22*sin(vOwn.x*160.+vOwn.z*120.)*cos(vOwn.y*190.)+.14*(wh(floor(vOwn.xy*95.))-.5);
  float wd=clamp((dot(N,L)+.26)/1.26,0.,1.),ao=mix(.30,1.,vAo*vAo),fz=pow(1.-clamp(dot(N,V),0.,1.),2.6)*(.45+.55*rise(-.2,.7,dot(N,L)));
  vec3 c=vec3(.215,.140,.092)*w*(vec3(1.22,.84,.54)*wd*1.18+vec3(.36,.38,.46)*(.5+.5*N.y)*.62)*ao+vec3(1.,.70,.42)*fz*.34*ao+vec3(1.,.55,.215)*vL*(.22+.42*fz);
  c=mix(c,vec3(.44,.40,.42),rise(.55,.08,vD)*.22)*rise(0.,.40,vA);
  o=vec4(c,a);
}`
  ];
  const CHARBEL = [
    HEAD + COVER + `layout(location=0)in vec2 q;uniform vec4 uRect,uAnim,uPivot,uSun;out vec2 vT,vPl;out float vY;
void main(){
  float t=uFocus.w,m=uAnim.y,rx=mix(uRect.x,1.-uRect.x,uCam.w);vec2 uc;
  if(m<.5){uc=q;vT=q;}else{
    vec2 l=(q-.5)*2.*uPivot.z;float ang=uAnim.z+rise(.35,.72,q.y)*sin(uAnim.z*2.)*.038,ca=cos(ang),sa=sin(ang);
    uc=uPivot.xy+vec2(l.x*ca-l.y*sa+uPivot.w,(l.x*sa+l.y*ca)*.66667+uAnim.w);
    vT=vec2(q.x*.5+(m>1.5?.5:0.),q.y);
  }
  vY=uc.y;
  float bl=uAnim.x*rise(.60,.05,uc.y)*.008,rs=sin(t*.65+uc.y*8.)*rise(.28,.62,uc.y)*.0018;
  vec2 dp=vec2(rx,uRect.y)+vec2((uc.x-.475+rs)*uRect.z,(uc.y-.555-bl)*uRect.w);
  vec2 sp=vec2(mix(dp.x,1.-dp.x,uCam.w),dp.y);vPl=sp;
  vec2 s=p2s(sp+uCam.xy*(uSun.w-.36));gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);
}`,
    HEAD + `in vec2 vT,vPl;in float vY;uniform sampler2D uTex,uMask;uniform vec4 uFocus;out vec4 o;
float ch(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec4 c=texture(uTex,vT);float a=c.a*(1.-texture(uMask,clamp(vPl,.003,.997)).r)*(1.-rise(.26,.54,uFocus.z));if(a<.02)discard;
  vec3 rgb=c.rgb/max(c.a,.003);float t=uFocus.w,l=dot(rgb,vec3(.299,.587,.114));
  vec3 col=mix(rgb*vec3(.91,.93,1.02),rgb*vec3(1.03,.98,.91),rise(.12,.55,l))*(.95+.05*sin(t*.42));
  col+=vec3(.14,.074,.026)*rise(.18,.62,vY)*(.65+.35*sin(t*2.1)*cos(t*3.7+.8))*(.28+.72*l)+(ch(gl_FragCoord.xy+fract(t*13.7))-.5)*.014;
  o=vec4(clamp(col,0.,1.),a);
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
    HEAD + `in vec2 vQ,vPl;in float vD,vSp,vSd,vFl,vG;uniform sampler2D uDepth,uPlants;uniform vec4 uSun,uFocus;out vec4 o;
void main(){
  float h=clamp(vQ.y,0.,1.),t=uFocus.w,flex=vSp>3.5?.15:(vSp<.5?.10:(vSp<1.5?.08:(vSp<2.5?.045:.065)));
  float bend=vG*pow(h,1.85)*flex+sin(t*2.9+vSd*23.+h*6.)*pow(h,2.2)*flex*.26;
  float lx=vQ.x-bend,ly=h+abs(bend)*.12;
  vec2 uv=vec2((vSp+clamp(.5+lx*vFl,.025,.975))*.2,.97-ly*.94);
  vec4 k=texture(uPlants,uv);if(k.a<.06||abs(lx)>.47||ly>.98||ly<.02)discard; // The picture first: asked after a discard, Firefox drew the edges.
  float occ=vD>.84?1.:rise(vD+.14,vD+.02,texture(uDepth,clamp(vPl,.003,.997)).r);
  float a=k.a*occ*(1.-rise(.26,.54,uFocus.z));if(a<.03)discard;
  vec3 rgb=k.rgb/max(k.a,.003);
  float se=rise(-.25,.85,(uSun.z<=0.?-lx:lx)*1.3+h*.55);
  vec3 c=rgb*(mix(vec3(.50,.54,.64),vec3(.92,.80,.66),.45+.55*h)+vec3(.52,.32,.14)*se*(.22+.12*vG));
  c=mix(c*vec3(1.06,.99,.84),vec3(.46,.42,.40),rise(.62,.08,vD)*.22);
  if(vD>.88)c*=.76+.24*h;
  o=vec4(clamp(c,0.,1.),a);
}`
  ];

  let gl, canvas, dead = false, raf = 0, visible = true, lastT = 0;
  let data = null, modeName = '', mode = null, P = {}, T = {}, VAO = {}, monkMesh = null, hasMouth = false;
  let resScale = 1, slowCount = 0, frameRing = [], elapsed = 0, ptrX = 0, ptrY = 0, ptrTX = 0, ptrTY = 0;
  let blessTimer = 6.2, blessProg = -1, enterCave = null, enterHref = '', enterStart = 0, caveStates = [];

  const fetchImg = async url => {
    const r = await fetch(url); if (!r.ok) throw Error(url);
    const b = await r.blob();
    return createImageBitmap(b, { premultiplyAlpha: 'none' }).catch(() => createImageBitmap(b));
  };
  const makeProg = ([vs, fs]) => {
    const p = gl.createProgram();
    [vs, fs].forEach((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    p.u = {}; return p;
  };
  const uni = (p, k) => (k in p.u ? p.u[k] : (p.u[k] = gl.getUniformLocation(p, k)));
  const makeTex = (unit, img, mips = false, premul = false) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  };
  function parseMonk(buf) {
    const dv = new DataView(buf), vc = dv.getUint16(0, true), ic = dv.getUint16(2, true), verts = new Float32Array(vc * 7), idx = new Uint16Array(ic);
    for (let i = 0; i < vc; i++) {
      const o = 4 + i * 10;
      verts[i * 7] = dv.getInt16(o, true) / 1e4; verts[i * 7 + 1] = dv.getInt16(o + 2, true) / 1e4; verts[i * 7 + 2] = dv.getInt16(o + 4, true) / 1e4;
      verts[i * 7 + 3] = dv.getInt8(o + 6) / 127; verts[i * 7 + 4] = dv.getInt8(o + 7) / 127; verts[i * 7 + 5] = dv.getInt8(o + 8) / 127; verts[i * 7 + 6] = dv.getUint8(o + 9) / 255;
    }
    for (let i = 0, ib = 4 + vc * 10; i < ic; i++) idx[i] = dv.getUint16(ib + i * 2, true);
    return { verts, idx, iCount: ic };
  }
  function samplePath(pts, t) {
    const n = pts.length; if (n < 2) return { x: pts[0][0], y: pts[0][1], dx: 0, dy: -.01 };
    const f = clamp(t, 0, .9999) * (n - 1), i = floor(f), u = f - i, u2 = u * u, u3 = u2 * u;
    const p0 = pts[max(0, i - 1)], p1 = pts[i], p2 = pts[min(n - 1, i + 1)], p3 = pts[min(n - 1, i + 2)];
    const cr = (a, b, c, d) => .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (3 * (b - c) + d - a) * u3);
    const cd = (a, b, c, d) => .5 * ((c - a) + 2 * (2 * a - 5 * b + 4 * c - d) * u + 3 * (3 * (b - c) + d - a) * u2);
    return { x: cr(p0[0], p1[0], p2[0], p3[0]), y: cr(p0[1], p1[1], p2[1], p3[1]), dx: cd(p0[0], p1[0], p2[0], p3[0]), dy: cd(p0[1], p1[1], p2[1], p3[1]) };
  }
  function initCaves(m) {
    let seed = 1898; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    caveStates = m.caves.map(c => {
      let len = 0; for (let k = 1; k < c.path.length; k++) len += hypot(c.path[k][0] - c.path[k - 1][0], c.path[k][1] - c.path[k - 1][1]);
      return { c, walkDur: clamp(len / max(.011, c.h * .28), 7.5, 22), phase: 'idle', timer: 1.5 + rnd() * 14, walkT: 0, lamp: 0, lampHold: 22 + rnd() * 14, seed: rnd() };
    });
    [0, 1, 3, 5, 6, 8, 11].filter(i => i < m.caves.length).forEach((idx, k) => { caveStates[idx].phase = 'walk'; caveStates[idx].walkT = .14 + (k * .11) % .64; });
    [2, 4, 7, 9].filter(i => i < m.caves.length).forEach(idx => { caveStates[idx].phase = 'lit'; caveStates[idx].lamp = .92; caveStates[idx].timer = 14 + idx * 3; });
  }
  async function loadMode(next) {
    if (modeName === next || dead) return;
    modeName = next; mode = data[modeName]; state.mode = modeName; hasMouth = false;
    const [plate, depth, mask] = await Promise.all([fetchImg(mode.plate), fetchImg(mode.depth), fetchImg(mode.mask)]);
    if (dead || modeName !== next) { plate.close(); depth.close(); mask.close(); return; }
    [T.plate, T.depth, T.mask, T.mouth].forEach(t => t && gl.deleteTexture(t));
    T.plate = makeTex(0, plate, true); T.depth = makeTex(1, depth); T.mask = makeTex(2, mask); T.mouth = null;
    plate.close(); depth.close(); mask.close();
    initCaves(mode);
    const fArr = mode.foliage || []; state.foliageCount = fArr.length;
    const fBuf = new Float32Array(fArr.length * 8);
    fArr.forEach((f, i) => fBuf.set([f[0], f[1], f[2], f[4], f[3], f[5], mode.ar, f[6] || 1], i * 8));
    gl.bindBuffer(gl.ARRAY_BUFFER, VAO.folInst); gl.bufferData(gl.ARRAY_BUFFER, fBuf, gl.STATIC_DRAW);
    if (mode.mouth) fetchImg(mode.mouth).then(mi => { if (dead || modeName !== next) return mi.close(); T.mouth = makeTex(6, mi, true); mi.close(); hasMouth = true; }).catch(() => {});
  }
  function setupGL() {
    const attr = (i, n, s, o, d = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, s, o); if (d) gl.vertexAttribDivisor(i, d); };
    const mkBuf = (d, t = gl.ARRAY_BUFFER, u = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, u); return b; };
    VAO.quad = gl.createVertexArray(); gl.bindVertexArray(VAO.quad);
    const qb = mkBuf(new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1])); attr(0, 2, 0, 0);
    VAO.unit = gl.createVertexArray(); gl.bindVertexArray(VAO.unit);
    mkBuf(new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1])); attr(0, 2, 0, 0);
    VAO.shad = gl.createVertexArray(); gl.bindVertexArray(VAO.shad);
    gl.bindBuffer(gl.ARRAY_BUFFER, qb); attr(0, 2, 0, 0);
    VAO.shadInst = mkBuf(10 * 32, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); attr(1, 4, 32, 0, 1); attr(2, 4, 32, 16, 1);
    VAO.monk = gl.createVertexArray(); gl.bindVertexArray(VAO.monk);
    mkBuf(monkMesh.verts); mkBuf(monkMesh.idx, gl.ELEMENT_ARRAY_BUFFER);
    attr(0, 3, 28, 0); attr(1, 3, 28, 12); attr(2, 1, 28, 24);
    VAO.monkInst = mkBuf(10 * 48, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); attr(3, 4, 48, 0, 1); attr(4, 4, 48, 16, 1); attr(5, 4, 48, 32, 1);
    VAO.fol = gl.createVertexArray(); gl.bindVertexArray(VAO.fol);
    mkBuf(new Float32Array([-.68, 0, .68, 0, -.68, 1, -.68, 1, .68, 0, .68, 1])); attr(0, 2, 0, 0);
    VAO.folInst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, VAO.folInst); attr(1, 4, 32, 0, 1); attr(2, 4, 32, 16, 1);
    gl.bindVertexArray(null);
    P = { bg: makeProg(BG), shad: makeProg(SHAD), monk: makeProg(MONK), charbel: makeProg(CHARBEL), fol: makeProg(FOL) };
  }
  function stepSim(dt) {
    elapsed += dt;
    ptrX += (ptrTX - ptrX) * (1 - exp(-5 * dt)); ptrY += (ptrTY - ptrY) * (1 - exp(-5 * dt));
    if (blessProg >= 0) { blessProg += dt / 2.15; if (blessProg >= 1) { blessProg = -1; blessTimer = 12.2; } }
    else if ((blessTimer -= dt) <= 0) blessProg = 0;
    state.blessing = blessProg >= 0 ? 1 : 0;
    let walkers = 0, lit = 0; for (const s of caveStates) if (s.phase === 'walk') walkers++;
    const wantMin = min(6, max(4, caveStates.length - 4));
    for (const s of caveStates) {
      if (s.phase === 'walk') {
        s.walkT += (dt / s.walkDur) * mix(1, .42, smooth(.80, .98, s.walkT));
        if (s.walkT >= 1) { s.phase = 'kindle'; s.timer = 1.6 + s.seed * 1.1; walkers--; }
      } else if (s.phase === 'kindle') { if ((s.timer -= dt) <= 0) { s.phase = 'lit'; s.timer = s.lampHold; } }
      else if (s.phase === 'lit') { s.lamp = min(1, s.lamp + dt * .72); if ((s.timer -= dt) <= 0) s.phase = 'fade'; }
      else if (s.phase === 'fade') { s.lamp = max(0, s.lamp - dt * .35); if (s.lamp <= .001) { s.phase = 'idle'; s.timer = 3 + s.seed * 9; } }
      else if (((s.timer -= dt) <= 0 && walkers < 8) || walkers < wantMin) { s.phase = 'walk'; s.walkT = 0; walkers++; }
      if (s.lamp > .08) lit++;
    }
    state.monkCount = walkers; state.litCaves = lit;
  }
  const setCommon = (p, cover, cam, focus, sun) => {
    gl.useProgram(p);
    gl.uniform4fv(uni(p, 'uCover'), cover); gl.uniform4fv(uni(p, 'uCam'), cam); gl.uniform4fv(uni(p, 'uFocus'), focus);
    if (sun) gl.uniform4fv(uni(p, 'uSun'), sun);
  };
  function render() {
    if (dead || !mode || gl.isContextLost()) return;
    const rect = stage.getBoundingClientRect(); if (rect.width < 2 || rect.height < 2) return;
    const want = innerWidth <= 680 ? 'tall' : 'wide';
    if (want !== modeName) { loadMode(want).catch(() => {}); return; }
    const dpr = min(devicePixelRatio || 1, rect.width <= 680 ? 1.35 : 1.75, Math.sqrt(2.6e6 / max(1, rect.width * rect.height))) * resScale;
    const cw = max(2, Math.round(rect.width * dpr)), ch = max(2, Math.round(rect.height * dpr));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    gl.viewport(0, 0, cw, ch);

    const W = max(1, rect.width), H = max(1, rect.height), ar = mode.ar, ay = modeName === 'tall' ? .86 : 1;
    const rw = max(W, H * ar), rh = max(H, W / ar), cover = [W / rw, H / rh, .5 * (1 - W / rw), ay * (1 - H / rh)];
    const flip = rtl() ? 1 : 0, scr = clamp(scrollY / H, -.5, 1);
    let enterT = 0, fx = .5, fy = .5;
    if (enterCave) {
      enterT = easeOut((performance.now() - enterStart) / 920);
      fx = enterCave.x; fy = enterCave.y - enterCave.h * .48;
      if (enterT > .62) stage.classList.add('is-entering');
      if (performance.now() - enterStart >= 920) { const h = enterHref; enterCave = null; location.assign(h); return; }
    }
    const cam = [(0.014 * sin(elapsed * .28 + .35) + ptrX * .013) * (1 - enterT), (0.012 * cos(elapsed * .22) - .004 + ptrY * .008 + scr * .014) * (1 - enterT), mix(1.045, 3.2, enterT), flip];
    const focus = [fx, fy, enterT, elapsed];
    const sun = [mode.sun[0], mode.sun[1], mode.skySide === 'left' ? -1 : (mode.skySide === 'right' ? 1 : 0), mode.ring.d];

    // Pass 1: Photoreal mountainside, sky, mist, 2100K cave oil lamps, moving god rays, cave mouth transition
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    setCommon(P.bg, cover, cam, focus, sun);
    gl.uniform4f(uni(P.bg, 'uRing'), mode.ring.cx, mode.ring.frontY, mode.ring.w, mode.ring.h);
    const lData = new Float32Array(72), lN = min(18, caveStates.length);
    for (let i = 0; i < lN; i++) {
      const s = caveStates[i], c = s.c, foc = (focusCaveId === c.id || (enterCave && enterCave.id === c.id)) ? .75 : 0;
      lData.set([c.x, c.y - c.h * .44, max(c.w, c.h) * .78, (s.lamp + foc) * (.86 + .10 * sin(elapsed * 13.2 + i * 2.1) + .06 * sin(elapsed * 35.8 + i * 5.7))], i * 4);
    }
    gl.uniform1i(uni(P.bg, 'uLampCount'), lN); gl.uniform4fv(uni(P.bg, 'uLamps'), lData);
    gl.uniform1f(uni(P.bg, 'uHasMouth'), hasMouth ? 1 : 0);
    [T.plate, T.depth, T.mask].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    if (hasMouth) { gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, T.mouth); }
    gl.uniform1i(uni(P.bg, 'uPlate'), 0); gl.uniform1i(uni(P.bg, 'uDepth'), 1); gl.uniform1i(uni(P.bg, 'uMask'), 2); gl.uniform1i(uni(P.bg, 'uMouth'), hasMouth ? 6 : 0);
    gl.bindVertexArray(VAO.quad); gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Pass 2: 3D Walking Monks + Contact Shadows
    const walkers = [];
    for (const s of caveStates) {
      if (s.phase !== 'walk') continue;
      const c = s.c, pt = samplePath(c.path, s.walkT), scH = clamp(c.h * .96 * (1 + (pt.y - c.y) * 1.45), .021, .165);
      const yaw = mix(atan2(pt.dx * ar, -pt.dy * .55 - .12), PI, smooth(.84, .98, s.walkT) * .85);
      const a = smooth(0, .08, s.walkT) * (1 - smooth(.86, .995, s.walkT));
      walkers.push([pt.x, pt.y, c.d + (pt.y - c.y) * .35, scH, yaw, s.walkT * s.walkDur * 4.2 + s.seed * 6.28, a, ar, clamp(pt.dy / max(.001, hypot(pt.dx, pt.dy)), -.8, .8), s.lamp, mix(1, .35, smooth(.80, .98, s.walkT)), s.seed]);
    }
    walkers.sort((a, b) => a[2] - b[2]);
    if (walkers.length) {
      const n = min(10, walkers.length), sD = new Float32Array(n * 8), mD = new Float32Array(n * 12);
      for (let i = 0; i < n; i++) { sD.set(walkers[i].slice(0, 8), i * 8); mD.set(walkers[i], i * 12); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      setCommon(P.shad, cover, cam, focus); gl.uniform1i(uni(P.shad, 'uDepth'), 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, VAO.shadInst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sD);
      gl.bindVertexArray(VAO.shad); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
      gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE);
      setCommon(P.monk, cover, cam, focus, sun); gl.uniform1i(uni(P.monk, 'uDepth'), 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, VAO.monkInst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mD);
      gl.bindVertexArray(VAO.monk); gl.drawElementsInstanced(gl.TRIANGLES, monkMesh.iCount, gl.UNSIGNED_SHORT, 0, n);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    }

    // Pass 3: Saint Charbel Seated in the Ring (Torso + Elbow-Pivoted Arm)
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    setCommon(P.charbel, cover, cam, focus, sun);
    const r = mode.ring, cH = r.charbelH, cW = cH * data.charbelAspect / ar, br = sin(elapsed * 1.35) * .5 + .5;
    gl.uniform4f(uni(P.charbel, 'uRect'), r.cx, r.frontY, cW, cH);
    gl.uniform1i(uni(P.charbel, 'uTex'), 3); gl.uniform1i(uni(P.charbel, 'uMask'), 2);
    gl.bindVertexArray(VAO.unit);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.torso);
    gl.uniform4f(uni(P.charbel, 'uAnim'), br, 0, 0, 0);
    gl.uniform4f(uni(P.charbel, 'uPivot'), data.pivot[0], data.pivot[1], data.armRadius, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    gl.bindTexture(gl.TEXTURE_2D, T.arms);
    let am = 1, aa = 0, ax = 0, ayOff = 0;
    if (blessProg >= 0) {
      const p = blessProg;
      if (p < .14) { const k = smooth(0, .14, p); aa = -.46 * k; ayOff = -.02 * k; }
      else if (p < .24) { const k = smooth(.14, .24, p); am = 2; aa = .42 * (1 - k); ayOff = .025 * (1 - k); }
      else if (p < .78) {
        am = 2; const c = (p - .24) / .54;
        if (c < .22) { const k = smooth(0, .22, c); aa = -.08 * k; ayOff = -.028 * k; ax = .012 * k; }
        else if (c < .50) { const k = smooth(.22, .50, c); aa = mix(-.08, .12, k); ayOff = mix(-.028, .042, k); ax = mix(.012, .028, k); }
        else if (c < .74) { const k = smooth(.50, .74, c); aa = mix(.12, .05, k); ayOff = mix(.042, .008, k); ax = mix(.028, -.026, k); }
        else { const k = smooth(.74, 1, c); aa = mix(.05, -.04, k); ayOff = mix(.008, .005, k); ax = mix(-.026, .036, k); }
      } else if (p < .88) { const k = smooth(.78, .88, p); am = 2; aa = mix(-.04, .42, k); ayOff = .025 * k; ax = .036 * (1 - k); }
      else { const k = smooth(.88, 1, p); aa = -.46 * (1 - k); ayOff = -.02 * (1 - k); }
    }
    gl.uniform4f(uni(P.charbel, 'uAnim'), br, am, aa, ayOff);
    gl.uniform4f(uni(P.charbel, 'uPivot'), data.pivot[0], data.pivot[1], data.armRadius, ax);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Pass 4: Real Photographic Mediterranean Foliage Scattering (Thyme, Oak, Cedar, Cypress, Grass)
    if (state.foliageCount > 0 && T.plants) {
      setCommon(P.fol, cover, cam, focus, sun);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, T.plants);
      gl.uniform1i(uni(P.fol, 'uDepth'), 1); gl.uniform1i(uni(P.fol, 'uPlants'), 5);
      gl.bindVertexArray(VAO.fol); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, state.foliageCount);
    }
    gl.bindVertexArray(null);
  }
  function loop(now) {
    raf = 0; if (dead || document.hidden || !visible || root.classList.contains('sc-menu-open')) { lastT = 0; return; }
    const ms = lastT ? now - lastT : 16.67; lastT = now;
    if (ms > 1 && ms < 1000) { // Very slow frames count too.
      frameRing.push(min(ms, 200)); if (frameRing.length > 12) frameRing.shift();
      const avg = frameRing.reduce((a, b) => a + b, 0) / frameRing.length;
      state.frameMs = Math.round(avg * 10) / 10; state.fps = Math.round(1000 / max(1, avg));
      if (frameRing.length === 12 && avg > 28 && resScale > .58) {
        if (++slowCount >= 2) { resScale = max(.55, Math.round(resScale * .82 * 100) / 100); state.resScale = resScale; slowCount = 0; frameRing.length = 0; }
      } else slowCount = 0;
    }
    stepSim(min(ms / 1000, .05)); render(); raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!dead && visible && !document.hidden && !root.classList.contains('sc-menu-open') && !raf && state.live) raf = requestAnimationFrame(loop); };
  function destroy(lost) {
    if (dead) return;
    dead = true; state.live = false; state.lost = Boolean(lost);
    cancelAnimationFrame(raf); raf = 0; stage.classList.remove('is-live', 'is-entering');
    if (canvas) { canvas.remove(); canvas = null; }
    triggerBless = startEnter = null;
  }
  async function boot() {
    if (dead || isCalm() || saveData()) return;
    canvas = document.createElement('canvas'); canvas.className = 'pv-canvas'; canvas.setAttribute('aria-hidden', 'true');
    stage.insertBefore(canvas, stage.querySelector('.pv-scrim') || stage.querySelector('.pv-head'));
    try {
      gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: true, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' });
      if (!gl || gl.isContextLost()) return destroy(false);
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (SOFT.test(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '')) return destroy(false);
    } catch { return destroy(false); }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); destroy(true); });
    try {
      const [jRes, mRes, tImg, aImg, pImg] = await Promise.all([
        fetch(stage.dataset.valleyData || '/media/prayer/valley-data.json').then(r => { if (!r.ok) throw Error(); return r.json(); }),
        fetch('/media/prayer/monk.bin').then(r => { if (!r.ok) throw Error(); return r.arrayBuffer(); }),
        fetchImg('/media/prayer/charbel-torso.webp'), fetchImg('/media/prayer/charbel-arms.webp'),
        fetchImg('/media/prayer/valley-plants.webp')
      ]);
      if (dead || isCalm()) { tImg.close(); aImg.close(); pImg.close(); return destroy(false); }
      data = jRes; monkMesh = parseMonk(mRes); setupGL();
      T.torso = makeTex(3, tImg, true, true); T.arms = makeTex(4, aImg, true, true); T.plants = makeTex(5, pImg, true, true);
      tImg.close(); aImg.close(); pImg.close();
      await loadMode(innerWidth <= 680 ? 'tall' : 'wide');
      if (dead || isCalm()) return destroy(false);
    } catch { return destroy(false); }

    triggerBless = () => { if (blessProg < 0) blessProg = 0; };
    startEnter = (cid, href) => { enterCave = mode.caves.find(c => c.id === cid) || mode.caves[0]; enterHref = href; enterStart = performance.now(); state.entering = true; kick(); };
    resetEnter = () => { enterCave = null; enterHref = ''; state.entering = false; kick(); };
    new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); if (visible) kick(); else { cancelAnimationFrame(raf); raf = lastT = 0; } }, { threshold: .01 }).observe(stage);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = lastT = 0; } else kick(); });
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = stage.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom) return;
      ptrTX = clamp((e.clientX - r.left) / max(1, r.width) * 2 - 1, -1, 1); ptrTY = clamp((e.clientY - r.top) / max(1, r.height) * 2 - 1, -1, 1);
    }, { passive: true });
    reducedMQ.addEventListener('change', () => { if (isCalm()) destroy(false); });
    forcedMQ.addEventListener('change', () => { if (isCalm()) destroy(false); });
    new MutationObserver(kick).observe(root, { attributes: true, attributeFilter: ['class'] }); // Nobody sees it under the open menu.
    state.live = true; render();
    requestAnimationFrame(() => { if (!dead) { stage.classList.add('is-live'); kick(); } });
  }
  requestAnimationFrame(() => requestAnimationFrame(boot));
})();
