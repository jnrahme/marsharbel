/* What lives behind the doors of the homepage: the mountain of prayer and the foot of the angel. The finger opens them. Dusk falls, the lamps of
   the caves light one after the other, the well fills with gold and a monk goes to pray; the light wakes on the foot, and the heavy silk swings
   after the page. Nothing here plays like a film. home-ways.js asks for this file when a door is near. docs/home-doors.md */
(() => {
  const doors = [...document.querySelectorAll('[data-way]')], root = document.documentElement; if (!doors.length || window.scWays) return;
  const { min, max, abs, sin, exp, hypot, round } = Math, part = x => min(1, max(0, x)), soft = x => (x = part(x)) * x * (3 - 2 * x), rest = ms => new Promise(go => setTimeout(go, ms));
  const calm = window.scMotion?.('read') || matchMedia('(prefers-reduced-motion:reduce)'), plain = matchMedia('(forced-colors:active)'), net = navigator.connection;
  const bare = () => plain.matches || !!net && (net.saveData || /(^|-)2g$/.test(net.effectiveType || ''));

  const VERT = '#version 300 es\nout vec2 s;void main(){s=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(s*2.-1.,0,1);s.y=1.-s.y;}';
  const HEAD = `#version 300 es
precision highp float;precision highp int;in vec2 s;out vec4 o;uniform vec4 uFit;uniform float uT;
float rise(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
`;

  /* The mountain. Each lamp: its place in the picture and how far its light reaches; then where its dark mouth lies on the small sheet: x, y, size, and left, top in the picture. */
  const W = 752, H = 1368, SHEET = [384, 432], LAMPS = [[.886, .7139, .0588, 0, 0, 163, 585, 895], [.5065, .6925, .0523, 163, 0, 145, 308, 875], [.2527, .6433, .026, 231, 282, 73, 154, 844], [.396, .5168, .0426, 0, 163, 119, 238, 647],
    [.6352, .5278, .0273, 80, 282, 77, 439, 684], [.8565, .4874, .0256, 304, 282, 72, 608, 631], [.1648, .5058, .0261, 157, 282, 74, 87, 655], [.4467, .3714, .0348, 226, 163, 97, 287, 460], [.827, .3405, .0386, 119, 163, 107, 568, 412],
    [.645, .368, .0284, 0, 282, 80, 445, 463], [.256, .3555, .019, 120, 362, 54, 165, 459], [.8772, .1826, .0229, 0, 362, 65, 627, 217], [.556, .1683, .0195, 65, 362, 55, 391, 203], [.7799, .1215, .0175, 174, 362, 50, 561, 141]];
  /* Three monks: how tall, then the points of the way to the cave of each. */
  const MEN = [[.0417, [1.045, .7412], [1.019, .7408], [.983, .7403], [.957, .7385], [.931, .7368], [.9, .7345], [.88, .7262]], [.0203, [.635, .5336], [.603, .5395], [.566, .5458], [.526, .5393], [.484, .5352], [.442, .5317], [.403, .5265]],
    [.0208, [.646, .374], [.623, .3753], [.582, .3769], [.551, .377], [.521, .3777], [.476, .3793], [.447, .379]]].map(([tall, ...way]) => ({ tall, way, long: way.reduce((sum, p, i) => i ? sum + hypot((p[0] - way[i - 1][0]) * W / H, p[1] - way[i - 1][1]) : 0, 0) }));
  const MOUNTAIN = HEAD + `uniform sampler2D uLit,uDark,uMonk;uniform vec4 uLamp[14],uFrom[14],uMan[3],uStep[3];uniform float uGold,uDusk;
void main(){
  vec2 p=uFit.xy+s*uFit.zw,X=dFdx(p),Y=dFdy(p),A=vec2(.5497,1.);
  // The water of the well moves, and its gold lies on the stones around it.
  vec2 w=(p-vec2(.4463,.7598))/vec2(.187,.0212);float pool=1.-rise(.80,.97,length(w));
  vec2 r=vec2(sin(p.y*760.+uT*1.7+sin(p.x*70.+uT*.9)*1.6)*.0050+sin(p.y*310.-uT*1.1)*.0040,cos(p.x*95.+uT*1.3)*.0007)*pool;
  vec3 c=textureGrad(uLit,p+r,X,Y).rgb;
  c=mix(c,mix(c*vec3(.34,.25,.17),c*(1.+.08*sin(uT*1.5+p.x*40.)),uGold),pool);
  c+=c*vec3(1.,.66,.28)*exp(-dot(w*vec2(.62,.40),w*vec2(.62,.40)))*(1.-pool)*(uGold*.45-.10);
  // The light of a lamp grows out of the dark mouth of its cave.
  for(int i=0;i<14;i++){
    vec2 q=(p-uLamp[i].xy)*A/uLamp[i].z;
    if(abs(q.x)<1.&&abs(q.y)<1.){vec3 d=textureGrad(uDark,uFrom[i].xy+(p-uFrom[i].zw)*vec2(${(W / SHEET[0]).toFixed(5)},${(H / SHEET[1]).toFixed(5)}),X*2.,Y*3.2).rgb;c=d+(c-d)*uLamp[i].w;}
  }
  // The last sun leaves the rock from below, and the shadows of evening clouds go over it.
  c*=mix(vec3(1.),vec3(1.34,1.13,.90)*(.86+.30*rise(.9,.1,p.y)),1.-uDusk);
  c*=1.+(.34*soft(vec2(p.x*2.1-uT*.085,p.y*3.4+uT*.03))+.16*soft(vec2(p.x*4.6-uT*.13,p.y*7.+3.7))-.25)*(1.-pool);
  // The monks: one sheet of steps, a shadow at their feet, and the dark that takes them in.
  for(int i=0;i<3;i++){
    vec4 m=uMan[i];vec2 q=(p-m.xy)*A/m.z;
    if(m.w>0.&&abs(q.x)<1.2&&q.y<.4&&q.y>-1.2){
      vec2 g=q-vec2(.10,0.),u=vec2(.5+q.x*1.68,.93+q.y*.84);c*=1.-.55*m.w*exp(-dot(g*g,vec2(7.,190.)));
      if(u.x>.03&&u.x<.97&&u.y>.02&&u.y<.99){vec4 k=textureGrad(uMonk,(uStep[i].xy+u)/vec2(12.,3.),X*vec2(.5497*1.68/m.z/12.,0.),Y*vec2(0.,.28/m.z))*m.w;c=c*(1.-k.a)+k.rgb*1.5*uStep[i].z;}
    }
  }
  // Small lights rise from the well.
  for(int i=0;i<9;i++){
    float n=float(i),a=h2(vec2(n,3.1)),b=h2(vec2(n,8.7)),up=fract(uT*(.045+.035*b)+a);vec2 q=(p-vec2(.4463+(a-.5)*.46+.02*sin(uT*(.5+b)+n*2.),.765-.17*up))*A;
    c+=vec3(1.,.74,.34)*uGold*exp(-dot(q,q)*9e4)*rise(0.,.12,up)*rise(1.,.5,up)*(.75+.25*sin(uT*3.+n*1.9));
  }
  c/=mix(1.,max(1.,c.r),pool);c.g=min(c.g,c.r*mix(9.,.92,pool)); // The brightest lines of the water stay gold: no lemon, no green.
  o=vec4(c+(h2(gl_FragCoord.xy)-.5)/255.,1.);
}`;

  /* The foot and the robe, with the light and the folds of their own page (angel-scene.js), without its journey. */
  const SIDES = [.1828, .1785, .1743, .169, .1615, .152, .1403, .1296, .118, .1063, .0967, .0882, .0808, .0606, .0436, .0319, .0255, .0244, .0244, .0244, .0244, .0244, .0096, .0096].flatMap(x => [x, .9989]);
  const ROBE = HEAD + `uniform sampler2D uBelow,uRobe,uKinds,uBeams;uniform float uGlow,uSwing,uFine;uniform vec2 uSide[24];
const vec4 F=vec4(.5658,.5371,.6196,.7249);const float R=.5628;const vec2 HEART=vec2(.3879,.5493);
float fold(vec2 p){float r=clamp(p.y/F.y,0.,1.)*23.;int i=int(min(r,22.));vec2 e=mix(uSide[i],uSide[i+1],r-float(i));return(p.x-e.x)/max(e.y-e.x,.05);}
// It swings as one and its folds open and close in their own places, as on its page. uSwing: what the page has pulled along.
vec2 sway(vec2 p){
  float f=fold(p)*6.2832,y=clamp(p.y/F.y,0.,1.1),w=y*sqrt(y)*(.30+.70*y),wind=.74+.26*sin(uT*.27+.6)+.14*sin(uT*.71+2.);
  float x=.050*sin(uT*1.12-y*2.1+.3)+.03*sin(f+.4)*sin(uT*1.43-y*2.6+1.3)+.011*sin(f*2.+1.9)*sin(uT*1.95-y*3.2+2.6)+.0045*sin(f*3.+.7)*sin(uT*2.6-y*4.+.5)+.0016*sin(f*5.+2.2)*sin(uT*3.5-y*5.5);
  float v=.030*sin(f*1.5+.9)*sin(uT*1.12+.9)+.008*sin(f*2.5+2.4)*sin(uT*1.66+2.)+.003*sin(f*4.+.3)*sin(uT*2.5);
  return vec2(x*wind+uSwing*.020*sin(f*.5+.6),v*w*wind+uSwing*(.030+.012*sin(f+1.)))*w;
}
float glint(vec2 q,float n,float often,float ray){
  vec2 i=floor(q*n),d=fract(q*n)-vec2(.38+.24*h2(i),.38+.24*h2(i+17.3));float w=h2(i+5.1),on=max(0.,sin(uT*(.8+1.7*w)+6.2832*h2(i+9.7)));on*=on;on*=on;on*=on*step(1.-often,h2(i+3.9))*(1.-rise(.30,.49,length(fract(q*n)-.5)));
  d*=uFine/n/2.;float l=dot(d,d);vec2 b=abs(d);return on*(exp(-l*((ray>0.?.9:2.2)+4.*(1.-on)))+ray*(exp(-b.x*2.2-b.y*.42)+exp(-b.y*2.2-b.x*.42)));
}
float sparks(vec2 p){vec2 q=vec2(p.x*R,p.y);return glint(q,21.,.40,.75)*1.25+glint(q+3.7,47.,.36,.30)*.75;}
float stream(vec2 d){vec2 u=d/(length(d)+.001);return .42+.75*soft(u*7.+vec2(uT*.055,-uT*.04))+.85*pow(soft(u*19.+vec2(-uT*.05,uT*.07)),2.);}
void main(){
  vec2 p=uFit.xy+s*uFit.zw,r=p,e=vec2(.0016,0.),X=vec2(dFdx(p.x),0.),Y=vec2(0.,dFdy(p.y));
  vec3 k=textureGrad(uKinds,p,X,Y).rgb,c=textureGrad(uBelow,p,X,Y).rgb,warm=vec3(1.,.965,.90);float foot=min(1.,(k.r+k.g)*1.6),dim=mix(.40,1.,min(1.,uGlow));c*=c*dim;
  float breath=.5+.5*sin(uT*.55),glow=textureLod(uKinds,p-vec2(0.,.012),5.2).r*.55+textureLod(uKinds,p-vec2(0.,.03),6.4).r*.75;
  vec2 d=vec2((p.x-HEART.x)*R,p.y-HEART.y);vec3 w=textureGrad(uBeams,p,X,Y).rgb;w*=w;float swell=.78+.44*breath,beam=w.r*stream(d)*swell*uGlow;
  c*=1.+textureLod(uKinds,p,4.5).r*(.03+.13*breath)*uGlow*(1.-rise(.45,.95,dot(c,vec3(.3,.59,.11))));
  c+=warm*glow*k.b*(.05+.05*breath)*uGlow*(.35+2.*c);
  float plane=1./max(p.y-F.z,.012),away=length(vec2((p.x-HEART.x)*R*1.4,0.)*plane+vec2(0.,plane-1./(F.w-F.z))*.12),ring=fract(away*.16-uT*.045)-.5;ring=exp(-25.*ring*ring);
  c+=warm*k.b*uGlow*swell*(w.b*(.02+.36*c)+c*ring*.24*exp(-away*.10));
  c+=warm*(k.r+k.g)*glow*.05*(.6+.4*breath)*uGlow;
  c+=vec3(.20,.52,.28)*foot*c*textureLod(uRobe,clamp(vec2(p.x,(p.y-.05)/F.x),0.,1.),5.).a*.24*uGlow;
  float by=min(1.,glow*1.5+.12);c+=vec3(1.,.985,.95)*sparks(p)*(k.r*.6+k.g*(1.-rise(F.w-.075,F.w-.045,p.y))+k.b*(.10+1.1*by*by+.9*ring))*uGlow;
  c+=vec3(1.,.985,.93)*(beam*(k.b*(.035+.26*c)+(1.-k.b)*.42*beam)+w.g*(1.-k.b)*.08*swell*uGlow)*(1.-foot);
  vec2 at=sway(r);float dx=(sway(r+e).x-sway(r-e).x)/(2.*e.x),turn=(sway(r+e.yx).x-at.x)/e.x;r-=at;
  vec4 cloth=textureGrad(uRobe,clamp(vec2(r.x,r.y/F.x),0.,1.),X,Y/F.x);float a=cloth.a*step(r.y,F.x-.002)*step(0.,r.x);
  vec3 m=cloth.rgb/max(cloth.a,.004)*min(1.,cloth.a*4.);m*=m*dim;float bright=dot(m,vec3(.3,.59,.11)),ridge=rise(.03,.42,bright),fd=fold(r);
  m*=1.+clamp(-dx*1.5+turn*1.2,-.45,.55);
  float down=r.y/F.y-uT*.085+.88*soft(vec2(fd*5.3,1.7))+.56*soft(vec2(fd*13.,8.1)),band=fract(down*.5)-.5;band=exp(-38.4*band*band);
  m+=vec3(.60,.95,.70)*ridge*band*(.03+.24*bright)*uGlow;
  m+=vec3(.42,.80,.50)*textureLod(uKinds,vec2(r.x,r.y+.035),5.4).r*rise(.55,1.,r.y/F.y)*(.03+.03*breath)*uGlow*(.35+3.*bright);
  m+=m*(.04+.04*sin(uT*.33+fd*11.))*uGlow;m+=vec3(.86,1.,.90)*sparks(r)*(.10+1.1*ridge)*rise(-.1,.75,r.y/F.y)*uGlow;
  m+=vec3(.62,.95,.68)*(w.g*(.10+.45*m)+beam*.05*(.3+ridge))*uGlow*swell;m/=1.+.22*m;
  vec2 z=p-vec2(0.,.016);z-=sway(z);float shade=z.y<F.x?textureLod(uRobe,clamp(vec2(z.x,z.y/F.x),0.,1.),4.).a:0.;c*=1.-.45*shade*(1.-a)*foot;
  c=mix(c,m,a);c/=1.+c*.10;o=vec4(sqrt(max(c,0.))+(h2(gl_FragCoord.xy+fract(uT))-.5)/255.,1.);
}`;

  const clear = { premultiplyAlpha: 'premultiply' }, picture = (src, how) => fetch(src).then(r => (r.ok ? r.blob() : Promise.reject(Error(src)))).then(b => createImageBitmap(b, how)), either = name => picture(name + '.avif').catch(() => picture(name + '.webp'));
  const ANGEL = '/media/prayer/angel-tall-';
  /* Each kind of door: its program and pictures, which part of the picture stands in a door of this shape, and what the finger does. */
  const KINDS = {
    mountain: {
      text: MOUNTAIN, names: ['uLit', 'uDark', 'uMonk'], load: d => [d.img.decode().then(() => createImageBitmap(d.img)), either('/media/ways/caves'), picture('/media/ways/monk.webp', clear)],
      fit: a => { const w = min(1, a * H / W), h = min(1, W / H / a); return [(1 - w) / 2, (1 - h) * .82, w, h]; }, // The rim of the well keeps its place above the name.
      set(d, u, box, dt) {
        const at = v => (v - d.fit[1]) / d.fit[3], y = v => box.top + at(v) * box.height, light = v => max(d.full, soft((d.wave - .06 - at(v) * .92) / .18)), t = d.time, men = [], steps = [];
        u('uLamp', '4fv', LAMPS.flatMap(([x, v, far], i) => [x, v, far, light(v) * (.87 + .13 * sin(t * 1.25 + i * 2.4) + .07 * sin(t * 3.3 + i * 1.7) + .22 * d.press)]));
        u('uFrom', '4fv', LAMPS.flatMap(l => [l[3] / SHEET[0], l[4] / SHEET[1], l[6] / W, l[7] / H]));
        u('uGold', '1f', light(.76) * (.97 + .05 * sin(t * .9) + .25 * d.press)); u('uDusk', '1f', max(d.full, soft((d.wave - .12) / .72)));
        MEN.forEach(({ tall, way, long }, i) => { // He goes as far as the finger has led him, at the pace of a man, and then into the dark.
          const goal = part((innerHeight * .98 - y(way[6][1])) / (innerHeight * (i ? .3 : .42))), was = d.men[i]; // Below 0: the next one is still on his way to the path.
          const go = d.men[i] = box.top > innerHeight ? 0 : was < 0 ? min(0, was + dt * .1) : was >= 1 ? -.25 - .1 * i : max(was, min(goal, was + dt * (i ? .13 : .2)));
          const f = max(0, min(.9999, go / .84)) * 6, n = f | 0, [a, b] = [way[n], way[n + 1]], gone = part((go - .84) / .16);
          men.push(a[0] + (b[0] - a[0]) * (f - n), a[1] + (b[1] - a[1]) * (f - n) - gone * tall * .20, tall * (1 - .12 * gone), go > .002 ? 1 - soft((gone - .45) / .55) : 0);
          steps.push((max(0, min(1, go / .84)) * long / (tall * .56) + gone * 1.2) % 1 * 12 | 0, gone > .12 ? 2 : go > .70 ? 1 : 0, 1 - .75 * gone, 0);
        });
        u('uMan', '4fv', men); u('uStep', '4fv', steps);
      } },
    angel: {
      text: ROBE, names: ['uBelow', 'uRobe', 'uKinds', 'uBeams'], load: () => [either(ANGEL + 'below'), ...['robe', 'kinds', 'glow'].map(n => picture(ANGEL + n + '.webp', clear))],
      fit: a => { const w = .8077, h = w * .5628 / a; return [0, min(1 - h, max(0, .7249 - .775 * h)), w, h]; }, // The sole keeps its place above the name.
      set(d, u) { u('uGlow', '1f', max(d.full, soft((d.wave - .18) / .8)) * (1.2 + .5 * d.press)); u('uSwing', '1f', d.swing); u('uFine', '1f', d.canvas.height / d.fit[3]); u('uSide', '2fv', SIDES); }
    }
  };

  const SOFT = /swiftshader|llvmpipe|softpipe|software|basic render/i;
  let turn = 0, last = 0, until = 0, moved = 0, from = scrollY, speed = 0, line = Promise.resolve();
  let level = 0, count = 0, sum = 0, slow = 0, sure = false, good = 0, nap = 20, back = false; // Slow pictures: fewer points; where that wins no time the phone only saves its battery, and the fine picture returns.

  async function build(d) {
    if (d.over || still()) return void (d.asked = false);
    const { kind } = d, canvas = d.canvas = document.createElement('canvas'), gl = d.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true }), info = gl?.getExtension('WEBGL_debug_renderer_info');
    canvas.className = 'way-live'; canvas.setAttribute('aria-hidden', 'true'); canvas.width = canvas.height = 1;
    if (!gl || SOFT.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) throw Error('webgl2');
    canvas.addEventListener('webglcontextlost', () => end(d)); window.scMotion?.();
    const pictures = Promise.all(kind.load(d)), quick = gl.getExtension('KHR_parallel_shader_compile'), prog = d.prog = gl.createProgram(); pictures.catch(() => {});
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, kind.text]].forEach(([type, text]) => { const one = gl.createShader(type); gl.shaderSource(one, text); gl.compileShader(one); gl.attachShader(prog, one); });
    gl.linkProgram(prog);
    if (quick) while (!d.over && !gl.getProgramParameter(prog, quick.COMPLETION_STATUS_KHR)) await rest(20);
    else { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (!d.over && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED) await rest(20); gl.deleteSync(f); }
    if (d.over) return; if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error('program');
    gl.useProgram(prog); kind.names.forEach((name, i) => gl.uniform1i(gl.getUniformLocation(prog, name), i)); // Every question before the pictures: it waits for the card's earlier work.
    ['uFit', 'uT', 'uLamp', 'uFrom', 'uMan', 'uStep', 'uGold', 'uDusk', 'uGlow', 'uSwing', 'uFine', 'uSide'].forEach(name => { d.at[name] = gl.getUniformLocation(prog, name); });
    for (const [i, img] of (await pictures).entries()) { // One after the other, with a breath between them.
      if (d.over) return void img.close(); const t = gl.createTexture(); d.tex.push(t); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); img.close();
      for (const [k, v] of [['MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]); await rest(16);
    }
    if (d.over) return; gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); await rest(120); // A card finishes a program with its first picture: a single point, seen by nobody.
    if (d.over) return; d.ready = true; if (still()) return; const { top, bottom } = d.view.getBoundingClientRect(); if (top < innerHeight * .85 && bottom > 0) d.full = 1; wake(); // Who already looks at the door sees no lamp go out.
  }
  function draw(d, dt) {
    const { gl, view, canvas } = d, box = view.getBoundingClientRect(), w = view.clientWidth, h = view.clientHeight, px = min(devicePixelRatio || 1, 2) * [1, .72, .5][level], W = max(2, round(w * px)), H = max(2, round(h * px));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } d.fit = d.kind.fit(w / h);
    const come = max(0, min(1.1, (innerHeight - box.top) / box.height)); d.wave += max(-3.2 * dt, min(1.15 * dt, come - d.wave)); // The light follows the finger, but never faster than one can see it go from lamp to lamp.
    d.press += ((d.held ? 1 : 0) - d.press) * (1 - exp(-dt / .11));
    const u = (name, type, v) => { if (d.at[name]) gl['uniform' + type](d.at[name], v); };
    gl.viewport(0, 0, W, H); u('uFit', '4fv', d.fit); u('uT', '1f', d.time); d.kind.set(d, u, box, dt); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!canvas.isConnected) { view.append(canvas); void canvas.offsetWidth; canvas.classList.add('is-live'); }
  }
  const still = () => calm.matches || bare(), may = () => !document.hidden && !still() && !root.classList.contains('sc-menu-open'), here = () => all.filter(d => d.ready && d.seen);
  function judge(gap) { // The time of fourteen pictures. A page that stands still for a moment counts as 60 ms: that says nothing about the phone.
    if (sure && !level) return; sum += min(gap, 60); if (++count < 14) return; const mean = sum / count; sum = count = 0;
    if (slow) { if (mean > .86 * slow && mean < 42) { level--; sure = true; } slow = 0; if (sure) return; }
    if (mean < 25) { if (level && ++good > nap) { good = 0; level--; back = true; sure = false; } return; } // One that was only busy gets its fine picture back after some seconds; where that was too early it asks more rarely.
    good = 0; if (sure) return; if (level < 2) { if (back) nap *= 4; back = false; slow = mean; level++; } else if (mean > 42) all.forEach(end); else sure = true;
  }
  function frame(now) {
    turn = 0; const mine = may() ? here() : []; if (!mine.length || now > until) { last = 0; speed = 0; return; }
    turn = requestAnimationFrame(frame); const idle = now - moved > 1500; if (idle && last && now - last < 30) return; // While nobody moves, half the pictures are enough.
    const gap = last ? now - last : 16.7, dt = min(.05, gap / 1000), v = (scrollY - from) / max(dt, .004); if (last && (!idle || level)) judge(idle ? gap / 2 : gap); last = now; from = scrollY; if (abs(v) > 20) moved = now; speed += (v - speed) * (1 - exp(-dt / .09));
    const pull = max(-1, min(1, speed / 1700));
    for (const d of mine) { // The silk is heavy: it stays behind when the page starts and swings through when it stops.
      d.push += (46 * (pull - d.swing) - 6.2 * d.push) * dt; d.swing += d.push * dt; d.time += dt * (1 + .9 * min(1, abs(speed) / 1500)); draw(d, dt);
    }
  }
  function wake() { until = performance.now() + 45000; if (!turn && may() && here().length) { from = scrollY; turn = requestAnimationFrame(frame); } }
  /* Stop: the finished picture, and nothing more until somebody wants it to live again. */
  function halt() { cancelAnimationFrame(turn); turn = last = 0; all.forEach(d => { if (bare()) return end(d); d.full = 1; d.wave = 1.1; d.swing = d.push = 0; }); keep(); }
  function keep() { all.forEach(d => { if (d.ready && d.canvas.isConnected) draw(d, 0); }); }
  function end(d) {
    if (d.over) return; d.over = true; d.ready = false; d.canvas?.remove(); const { gl } = d; if (!gl || gl.isContextLost()) return;
    d.tex.forEach(t => gl.deleteTexture(t)); if (d.prog) gl.deleteProgram(d.prog); gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  function ask(d) { if (d.asked || d.over || !d.near || still()) return; d.asked = true; line = line.then(() => build(d)).catch(() => end(d)); }

  const all = doors.map(el => ({ el, view: el.querySelector('.way-view'), img: el.querySelector('img'), kind: KINDS[el.dataset.way], at: {}, tex: [], men: [0, 0, 0], time: 17, swing: 0, push: 0, wave: 0, full: 0, press: 0 })).filter(d => d.kind);
  const of = x => all.find(d => d.el === x.target), sees = (margin, does) => { const eye = new IntersectionObserver(list => list.forEach(x => { const d = of(x); if (d) does(d, x.isIntersecting); }), { rootMargin: margin }); all.forEach(d => eye.observe(d.el)); };
  sees('100% 0px', (d, on) => { d.near = on; ask(d); });
  sees('-2% 0px', (d, on) => { d.seen = on; if (!on) d.full = 0; wake(); });
  const shape = new ResizeObserver(keep); all.forEach(d => shape.observe(d.view)); // A phone is turned while the pictures rest or are stopped: they are drawn again in the new shape, and rest on.
  ['scroll', 'resize', 'pointermove', 'touchstart'].forEach(n => addEventListener(n, wake, { passive: true })); document.addEventListener('visibilitychange', wake);
  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['class'] });
  const change = () => { if (still()) halt(); else { all.forEach(ask); wake(); } }; [calm, plain, net].forEach(x => x?.addEventListener?.('change', change));
  addEventListener('pageshow', e => { if (e.persisted) { all.forEach(d => { d.held = false; }); wake(); } });
  /* A hand on the door: its light answers at once. The link does what every link does. */
  all.forEach(d => { const hold = on => () => { d.held = on; wake(); }; d.el.addEventListener('pointerdown', hold(true)); ['pointercancel', 'pointerleave'].forEach(n => d.el.addEventListener(n, hold(false))); d.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hold(true)(); }); });
  window.scWays = { get state() { return all.map(d => ({ way: d.el.dataset.way, ready: !!d.ready, over: !!d.over, asked: !!d.asked, seen: !!d.seen, drawing: !!turn, wave: d.wave, full: d.full, men: d.men, swing: d.swing, time: d.time, level, w: d.canvas?.width || 0, h: d.canvas?.height || 0 })); }, draw(i, set, dt = 0) { const d = all[i]; Object.assign(d, set); draw(d, dt); return d.canvas; }, judge };
})();
