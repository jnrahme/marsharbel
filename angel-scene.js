/* The living picture behind the angel prayers: docs/angel-scene.md. We are drawn away from the Earth, a beam carries us to the Moon, and we land before one foot.
   He is so large that nothing about him is quick: the folds open and close where they hang, light goes down the silk, his foot sends light out over the ground, and everything sparkles a little. */
(() => {
  const view = document.querySelector('.angel-view'), canvas = view?.querySelector('canvas'), first = view?.querySelector('img'); if (!canvas) return;
  const { min, max, round, sin, exp, abs } = Math, clamp = (v, a, b) => max(a, min(b, v)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const calm = window.scMotion?.() || matchMedia('(prefers-reduced-motion:reduce)'), plain = matchMedia('(forced-colors:active)'), net = navigator.connection, root = document.documentElement, rtl = root.dir === 'rtl', bare = () => net?.saveData || plain.matches;
  // Made with the pictures: size of the plate, last row of the cloth, its lowest point, horizon, contact of the sole, highest point of the hem over the foot, both edges of the foot, its heart of light, both edges of the cloth at 24 heights.
  const PLATES = { tall: {w: 941, h: 1672, top: 0.5658, low: 0.5371, horizon: 0.6196, sole: 0.7249, arch: 0.4222, foot: [0.0096, 0.7662], light: [0.3879, 0.5493], sides: [0.1828, 0.9989, 0.1785, 0.9989, 0.1743, 0.9989, 0.169, 0.9989, 0.1615, 0.9989, 0.152, 0.9989, 0.1403, 0.9989, 0.1296, 0.9989, 0.118, 0.9989, 0.1063, 0.9989, 0.0967, 0.9989, 0.0882, 0.9989, 0.0808, 0.9989, 0.0606, 0.9989, 0.0436, 0.9989, 0.0319, 0.9989, 0.0255, 0.9989, 0.0244, 0.9989, 0.0244, 0.9989, 0.0244, 0.9989, 0.0244, 0.9989, 0.0244, 0.9989, 0.0096, 0.9989, 0.0096, 0.9989]}, wide: {w: 1672, h: 941, top: 0.6121, low: 0.5611, horizon: 0.7481, sole: 0.9107, arch: 0.3486, foot: [0.3487, 0.9211], light: [0.6349, 0.5847], sides: [0.4414, 0.9994, 0.4384, 0.9994, 0.4348, 0.9994, 0.4312, 0.9994, 0.427, 0.9994, 0.4234, 0.9994, 0.4199, 0.9994, 0.4157, 0.9994, 0.4121, 0.9994, 0.4067, 0.9994, 0.4019, 0.9994, 0.3977, 0.9994, 0.3941, 0.9994, 0.3911, 0.9994, 0.3888, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.378, 0.9994, 0.378, 0.9994, 0.378, 0.9994]} };
  // The way of the eye while the prayers go by (data-eye): how far to the side, how far up or down, how near. It never looks higher than he could.
  const WAY = { tall: [[0, 0, 0, 1], [.3, .03, .01, 1.14], [.52, -.03, -.05, 1.1], [.75, 0, 0, 1], [1, 0, .02, .94]], wide: [[0, 0, 0, 1], [.3, .01, .01, 1.05], [.6, 0, -.02, 1.03], [1, 0, 0, 1]] };
  let gl = null, prog = null, at = {}, tex = [], sky = [], side = '', asked = '', turn = 0, built;

  const FRAG = `#version 300 es
precision highp float;in vec2 s;out vec4 o;
uniform sampler2D uBelow,uRobe,uKinds,uBeams,uEarth,uMoon;uniform vec4 uFit,uForm,uFar,uGoal,uWay,uBurst;uniform float uT,uLive,uGlow,uFlip;uniform vec2 uShape,uHeart,uSide[24];
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float rise(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
// uForm: last row of the cloth, its lowest point, the horizon, the contact of the front sole.
// Where a point lies between the two edges of the robe: a fold keeps its number from the top to the hem.
float fold(vec2 p){float r=clamp(p.y/uForm.y,0.,1.)*23.;int i=int(min(r,22.));vec2 e=mix(uSide[i],uSide[i+1],r-float(i));return(p.x-e.x)/max(e.y-e.x,.05);}
// The robe lives: it swings as one, and every fold opens and closes in its own place. The movement begins above and runs down to the hem, which follows late and widest. Nothing rolls across the cloth, and in neither picture it turns over itself.
vec2 sway(vec2 p){
  float f=fold(p)*6.2832,y=clamp(p.y/uForm.y,0.,1.1),w=y*sqrt(y)*(.30+.70*y),wind=.74+.26*sin(uT*.27+.6)+.14*sin(uT*.71+2.);
  bool tall=uShape.x<1.;vec4 k=tall?vec4(.050,.011,.0045,.0016):vec4(.054,.010,.0036,.001);vec3 j=tall?vec3(.030,.008,.003):vec3(.0396,.0096,.0024);
  float x=k.x*sin(uT*1.12-y*2.1+.3)+.03*sin(f+.4)*sin(uT*1.43-y*2.6+1.3)+k.y*sin(f*2.+1.9)*sin(uT*1.95-y*3.2+2.6)+k.z*sin(f*3.+.7)*sin(uT*2.6-y*4.+.5)+k.w*sin(f*5.+2.2)*sin(uT*3.5-y*5.5);
  float v=j.x*sin(f*1.5+.9)*sin(uT*1.12+.9)+j.y*sin(f*2.5+2.4)*sin(uT*1.66+2.)+j.z*sin(f*4.+.3)*sin(uT*2.5);
  return vec2(x,v*w)*w*wind*uLive;
}
// Light sparkles out of everything: each glint has its own place on silk, skin, leather or dust, its own moment and its own pace. uShape: width of the plate for its height, points on the screen for its height.
float glint(vec2 q,float n,float often,float ray){
  vec2 i=floor(q*n),d=fract(q*n)-vec2(.38+.24*h2(i),.38+.24*h2(i+17.3));float w=h2(i+5.1),on=max(0.,sin(uT*(.8+1.7*w)+6.2832*h2(i+9.7)));on*=on;on*=on;on*=on*step(1.-often,h2(i+3.9))*(1.-rise(.30,.49,length(fract(q*n)-.5)));
  d*=uShape.y/n/2.;float l=dot(d,d);vec2 b=abs(d);return on*(exp(-l*((ray>0.?.9:2.2)+4.*(1.-on)))+ray*(exp(-b.x*2.2-b.y*.42)+exp(-b.y*2.2-b.x*.42)));
}
float sparks(vec2 p){vec2 q=vec2(p.x*uShape.x,p.y);return glint(q,uShape.x<1.?21.:13.,.40,.75)*1.25+glint(q+3.7,uShape.x<1.?47.:29.,.36,.30)*.75+glint(q+8.1,uShape.x<1.?104.:62.,.22,0.)*.42;}
// Motes of light leave him on straight lines and grow fewer on the way. n of them stand around him in a ring; d: from his heart of light, in heights of the plate.
float motes(vec2 d,float n,float pace,float size){
  float r=length(d)+.001,cell=r*6.2832/n*uShape.y/2.;vec2 q=vec2(atan(d.y,d.x)/6.2832*n,log(r)*n/6.2832-uT*pace),i=floor(q);i.x=mod(i.x,n);float w=h2(i+2.7),on=max(0.,sin(uT*(.7+1.3*w)+6.2832*h2(i+6.1)));on*=on;
  vec2 f=(fract(q)-.5-.5*(vec2(h2(i),h2(i+31.7))-.5))*cell;float l=dot(f,f);return step(.62,h2(i+8.8))*on*on*(exp(-l*size)+.16*exp(-l*size*.12))*rise(5.,12.,cell);
}
// Beams: where the picture sends light (uBeams.r), it streams, slowly and never everywhere at once.
float stream(vec2 d){vec2 u=d/(length(d)+.001);return .42+.75*soft(u*7.+vec2(uT*.055,-uT*.04))+.85*pow(soft(u*19.+vec2(-uT*.05,uT*.07)),2.);}
// The way here. uFar and uGoal: where the Earth and where our goal on the Moon stand on the screen, half their pictures in heights of the screen, which size of them to read.
// uWay: width of the screen for its height, how far we have come, how fast (backwards below 0), how much of the way is still to be seen. uBurst: size and strength of the light we fly into, light of the place we land in.
float stars(vec2 d){ // Each has its own direction, distance and length. The faster we are, the longer they draw.
  float r=length(d)+1e-4,v=0.,run=min(abs(uWay.z),6.);
  for(int i=0;i<3;i++){
    float n=i==0?37.:i==1?83.:149.,k=.11,x=atan(d.y,d.x)/6.2832*n,j=mod(floor(x),n),y=(log(r)-uWay.y*(i==0?1.:i==1?.7:.45))*n/6.2832*k+h2(vec2(j,n))*9.,l=clamp(.012+run*(i==0?.075:.055),0.,.42),w;
    vec2 c=vec2(j,floor(y));w=h2(c+3.7);float g=.46+(h2(c+7.1)-.5)*(.9-2.*l),dx=(fract(x)-.25-.5*h2(c+1.3))*r*6.2832/n*uShape.y*uFit.w/2.,dy=abs(fract(y)-g)/l,thick=.34+.55*r;
    v+=step(.74,w)*(.25+2.9*(w-.74))*exp(-dx*dx/(thick*thick))*max(0.,1.-dy*dy);
  }
  return v*rise(.02,.30,r)*min(1.,run*.9+abs(uWay.y)*.3);
}
vec3 way(vec2 t){
  vec2 v=(t-uGoal.xy)*vec2(uWay.x,1.),e=(t-uFar.xy)*vec2(uWay.x,1.),side=vec2(1.-2.*uFlip,1.),q=e*side/uFar.z*.5+.5;float r=length(v);vec3 c=vec3(.80,.88,1.)*stars(uWay.z<0.?e:v);
  if(max(abs(q.x-.5),abs(q.y-.5))<.5){vec3 b=textureLod(uEarth,q,uFar.w).rgb;c=c*step(.43,length(q-.5))+b*b;}
  // The Moon grows around the place where the light stands. Close by, its own craters return smaller: its ground looks alike at every size.
  q=vec2(.545,.60)+v*side/uGoal.z*.5;if(uGoal.z>0.&&length(q-.5)<.47){
    float near=rise(1.5,3.8,uGoal.z);vec3 b=textureLod(uMoon,q,uGoal.w).rgb;vec2 z=.5+.27*(abs(fract((q-vec2(.464,.514))*vec2(3.1,2.9))*2.-1.)*2.-1.);float fine=textureLod(uMoon,z,max(0.,uGoal.w-2.6)).g;
    b*=b;b*=mix(1.,.16+fine*fine*2.3,near);c=c*rise(.455,.47,length(q-.5))*(1.-step(length(q-.5),.455))+b*1.25;
    c+=b*vec3(.9,1.2,.9)*uBurst.y*exp(-r*r/(uBurst.x*uBurst.x*8.));                     // its light on the craters around
  }
  vec2 u=v/(r+1e-4);float ray=.35+.9*pow(soft(u*5.+uT*.1+3.),2.)+.8*pow(soft(u*17.),3.);
  c+=vec3(.55,.72,.80)*.055*exp(-r*2.6)*rise(1.,5.,uWay.z);                              // the beam that carries us
  return c+uBurst.y*(vec3(1.,.98,.92)*.92*exp(-r*r/(uBurst.x*uBurst.x))+vec3(.40,.72,.46)*ray*.55*exp(-r/(uBurst.x*1.7)));
}
void place(vec2 t){
  vec2 p=uFit.xy+t*uFit.zw,r=p,e=vec2(.0016,0.),X=vec2(dFdx(p.x),0.),Y=vec2(0.,dFdy(p.y));
  float below=max(0.,p.y-1.);bool tall=uShape.x<1.;
  vec3 k=textureGrad(uKinds,p,X,Y).rgb;float foot=min(1.,(k.r+k.g)*1.6);
  vec3 c=textureGrad(uBelow,p,X,Y).rgb;if(p.y>.97){vec2 g=vec2(1.-p.x,p.y-(tall?.235:.05));g.y=min(g.y,2.-g.y);c=mix(c,textureGrad(uBelow,g,X,Y).rgb,rise(.972,.996,p.y));}c*=c; // where the picture ends, its ground goes on
  float breath=.5+.5*sin(uT*.55),glow=textureLod(uKinds,p-vec2(0.,.012),5.2).r*.55+textureLod(uKinds,p-vec2(0.,.03),6.4).r*.75;
  vec3 warm=vec3(1.,.965,.90);
  vec2 d=vec2((p.x-uHeart.x)*uShape.x,p.y-uHeart.y);vec3 w=textureGrad(uBeams,p,X,Y).rgb;w*=w;float swell=.78+.44*breath,beam=w.r*stream(d)*swell*uGlow;
  c*=1.+textureLod(uKinds,p,4.5).r*(.03+.13*breath)*uGlow*(1.-rise(.45,.95,dot(c,vec3(.3,.59,.11))));          // the skin gives light and keeps its form
  c+=warm*glow*k.b*(.05+.05*breath)*uGlow*(.35+2.*c);                                   // that light on the ground
  float plane=1./max(p.y-uForm.z,.012),away=length(vec2((p.x-uHeart.x)*uShape.x*1.4,.0)*plane+vec2(0.,plane-1./(uForm.w-uForm.z))*.12),ring=fract(away*.16-uT*.045)-.5;ring=exp(-25.*ring*ring);
  c+=warm*k.b*uGlow*swell*(w.b*(.02+.36*c)+c*ring*.24*exp(-away*.10));                  // it lies around the soles and goes out over the ground in slow waves
  c+=c*k.b*(.05+.10*soft(p*vec2(9.,30.)+vec2(uT*.05,0.)))*uGlow;                         // a little light out of dust and rims
  c+=warm*(k.r+k.g)*glow*.05*(.6+.4*breath)*uGlow;                                       // and on the leather
  c+=vec3(.20,.52,.28)*foot*c*textureLod(uRobe,clamp(vec2(p.x,(p.y-.05)/uForm.x),0.,1.),5.).a*.24*uGlow;   // the silk lays a little of its green on the skin under it
  float by=min(1.,glow*1.5+.12);c+=vec3(1.,.985,.95)*sparks(p)*(k.r*.6+k.g*(1.-rise(uForm.w-.075,uForm.w-.045,p.y))+k.b*(.10+1.1*by*by+.9*ring))*uGlow;
  c+=vec3(1.,.985,.93)*(beam*(k.b*(.035+.26*c)+(1.-k.b)*.42*beam)+w.g*(1.-k.b)*.08*swell*uGlow)*(1.-foot);                 // the beams, in the dark and over the ground
  c+=vec3(.36,.62,.44)*textureLod(uRobe,clamp(vec2(p.x,p.y/uForm.x),0.,1.),5.6).a*rise(uForm.x,uForm.x*.8,p.y)*.022*(.7+.3*breath)*uGlow;   // and around the silk the dark is not quite dark
  vec2 at=sway(r);float dx=(sway(r+e).x-sway(r-e).x)/(2.*e.x),turn=(sway(r+e.yx).x-at.x)/e.x;r-=at;
  vec4 cloth=textureGrad(uRobe,clamp(vec2(r.x,r.y/uForm.x),0.,1.),X,Y/uForm.x);
  float a=cloth.a*step(r.y,uForm.x-.002)*step(0.,r.x);
  vec3 m=cloth.rgb/max(cloth.a,.004)*min(1.,cloth.a*4.);m*=m;float bright=dot(m,vec3(.3,.59,.11)),ridge=rise(.03,.42,bright),fd=fold(r);
  m*=1.+clamp(-dx*1.5+turn*1.2,-.45,.55);                                                // closer folds are deeper, wider ones flatter; a fold that turns to us catches the light
  float down=r.y/uForm.y-uT*.085+.88*soft(vec2(fd*5.3,1.7))+.56*soft(vec2(fd*13.,8.1)),band=fract(down*.5)-.5;band=exp(-38.4*band*band);
  m+=vec3(.60,.95,.70)*ridge*band*(.03+.24*bright)*uGlow;                                // light goes slowly down the ridges
  m+=vec3(.42,.80,.50)*textureLod(uKinds,vec2(r.x,r.y+.035),5.4).r*rise(.55,1.,r.y/uForm.y)*(.03+.03*breath)*uGlow*(.35+3.*bright);  // the light of the feet in the hem
  m+=m*(.04+.04*sin(uT*.33+fd*11.))*uGlow;m+=vec3(.86,1.,.90)*sparks(r)*(.10+1.1*ridge)*rise(-.1,.75,r.y/uForm.y)*uGlow;
  m+=vec3(.62,.95,.68)*(w.g*(.10+.45*m)+beam*.05*(.3+ridge))*uGlow*swell;                // the silk takes the light from inside
  m/=1.+.22*m;
  vec2 z=p-vec2(0.,.016);z-=sway(z);float shade=z.y<uForm.x?textureLod(uRobe,clamp(vec2(z.x,z.y/uForm.x),0.,1.),4.).a:0.;c*=1.-.45*shade*(1.-a)*foot*uLive;
  c=mix(c,m,a);
  c*=uBurst.z*(1.-.8*rise(0.,tall?.32:.10,below));if(uWay.w>0.)c=c*(1.-uWay.w)+way(t)*min(1.,uWay.w*1.6);
  c+=vec3(1.,.97,.86)*(motes(d,34.,.075,2.2)*1.25+motes(d.yx,62.,.095,3.4)*.9+motes(-d,118.,.12,5.)*.6)*rise(.04,.2,length(d))*exp(-length(d)*1.7)*(.3+.7*stream(d))*uGlow;c/=1.+c*.10*uLive;o=vec4(sqrt(max(c,0.))+(h2(gl_FragCoord.xy+fract(uT))-.5)/255.*uLive,1.);
}
void main(){vec2 t=vec2(mix(s.x,1.-s.x,uFlip),s.y);if(uWay.w<1.)place(t);else o=vec4(sqrt(way(t)),1.);}`; // As long as his place is out of sight, nothing of it is worked out.

  function card() {
    const g = !bare() && canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true }), d = g && g.getExtension('WEBGL_debug_renderer_info');
    if (!g || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER))) return false;
    gl = g; return true;
  }
  // Pictures are laid on the card one by one, with a breath between them.
  const picture = src => fetch(src).then(r => (r.ok ? r.blob() : Promise.reject(Error(src)))).then(b => createImageBitmap(b, { premultiplyAlpha: 'premultiply' }));
  const load = name => picture(`/media/prayer/angel-${name}.avif`).catch(() => picture(`/media/prayer/angel-${name}.webp`)), breath = () => new Promise(go => requestAnimationFrame(() => setTimeout(go, 0)));
  const shape = matchMedia('(min-aspect-ratio:5/4)'), sideOf = () => (shape.matches ? 'wide' : 'tall'), rest = ms => new Promise(go => setTimeout(go, ms));
  const NAMES = FRAG.match(/\bu[A-Z]\w*(?=[,;[])/g).filter((k, i, all) => all.indexOf(k) === i);
  async function build() {
    const fast = gl.getExtension('KHR_parallel_shader_compile'), p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, '#version 300 es\nout vec2 s;void main(){s=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(s*2.-1.,0,1);s.y=1.-s.y;}'], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); prog = p;
    if (fast) while (!over && !gl.getProgramParameter(p, fast.COMPLETION_STATUS_KHR)) await rest(24);
    else { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (!over && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED) await rest(24); gl.deleteSync(f); await rest(120); }
    if (over || !gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('program');
    // Every question to the card waits for its earlier work. So all are asked now, before the pictures.
    for (const k of NAMES) at[k] = gl.getUniformLocation(p, k);
    // A card finishes a program only with its first picture, and Safari's page waits for that at the canvas. So all are drawn aside and laid on it whole, and the first is a single point.
    const points = [0, 1, 2, 3, 4, 5].map(i => paint(none(), i)); gl.useProgram(p); ['uBelow', 'uRobe', 'uKinds', 'uBeams', 'uEarth', 'uMoon'].forEach((k, i) => gl.uniform1i(at[k], i));
    sheet(1, 1); gl.viewport(0, 0, 1, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); await rest(240); if (over) return; points.forEach(t => gl.deleteTexture(t));
  }
  function paint(img, unit) {
    const t = gl.createTexture(), set = (k, v) => gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); img.close?.(); set('MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'); set('WRAP_S', 'CLAMP_TO_EDGE'); set('WRAP_T', 'CLAMP_TO_EDGE'); return t;
  }
  async function dress() { // The picture for the shape of this window.
    const want = sideOf(); if (over || want === asked) return; asked = want; const mine = ++turn; if (want === side) return;
    let all; try { all = await Promise.all([load(want + '-below'), ...['robe', 'kinds', 'glow'].map(k => picture(`/media/prayer/angel-${want}-${k}.webp`))]); }
    catch (e) { if (mine !== turn || over) return; asked = side; if (sideOf() !== want) return dress(); if (side) return; throw e; } // No network: the picture stays.
    if (over || mine !== turn) return;
    await built; const fresh = []; for (const [i, img] of all.entries()) { fresh.push(paint(img, i)); await breath(); if (over) return; if (mine !== turn) return fresh.forEach(t => gl.deleteTexture(t)); }
    tex.forEach(t => gl.deleteTexture(t)); tex = fresh; side = want;
  }
  async function heaven() { // Earth and Moon for the way here. The Earth is already on the page. Without them we begin at his foot.
    if (time >= WAY_IN) return; const all = await Promise.all([load('earth-1200'), load('moon')]).catch(() => null); if (over) return;
    if (all && /angel-earth/.test(first.currentSrc)) { await built; const wide = all.map(i => i.width), fresh = []; for (const [i, img] of all.entries()) { fresh.push(paint(img, 4 + i)); await breath(); if (over) return; } sky.forEach(t => gl.deleteTexture(t)); sky = fresh; size = wide; } else time = WAY_IN;
  }
  let leaf = null;
  function sheet(w, h) { // Where the picture is drawn before it is laid on the canvas.
    leaf ??= { f: gl.createFramebuffer(), t: gl.createTexture() }; gl.bindFramebuffer(gl.FRAMEBUFFER, leaf.f); if (leaf.w === w && leaf.h === h) return;
    gl.activeTexture(gl.TEXTURE0 + 7); gl.bindTexture(gl.TEXTURE_2D, leaf.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const k of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, leaf.t, 0); Object.assign(leaf, { w, h });
  }
  const none = () => { const c = document.createElement('canvas'); c.width = c.height = 1; return c; };

  const words = [...document.querySelectorAll('[data-eye]')], title = document.querySelector('.angel-open>.angel-glass');
  function where() { // Between which two texts does the middle of the window stand?
    const mid = innerHeight / 2; let a = null;
    for (const el of words) { const r = el.getBoundingClientRect(), y = r.top + r.height / 2 - mid, p = +el.dataset.eye; if (y > 0) return a ? a.p + (p - a.p) * -a.y / (y - a.y) : p; a = { y, p }; }
    return a ? a.p : 0;
  }
  function eye(p) { const w = WAY[side]; let i = 0; while (i < w.length - 2 && w[i + 1][0] <= p) i++; const a = w[i], b = w[i + 1], t = smooth((p - a[0]) / (b[0] - a[0])); return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t); }
  /* The way here, in seconds: the Earth falls away behind us, the stars draw out into light, the Moon comes, we fly into the light on it and land at his foot. */
  const WAY_IN = 7, pull = t => Math.log(1 + 24 * max(0, (t - .45) / 1.9) ** 3), rush = t => 4.2 * (max(0, t - 1.75) ** 1.35) / 1.35;
  function flight(t, a) {
    const tall = sideOf() === 'tall', turn = smooth((t - .9) / 1.7), x = t - 1.75, at = (p, q) => p.map((v, i) => v + (q[i] - v) * turn), come = u => rush(u) - .8 * pull(u), big = .72 * min(1, a * (tall ? 1 : .62));
    const earth = max(big / exp(pull(t)), .0016), moon = x > 0 ? .0105 * exp(2.1 * x + .42 * x * x) : 0, lod = (n, z) => max(0, Math.log2(n / (z * 2 * H)));
    const burst = [.006 + .010 * moon + .50 * smooth((t - 3.45) / 1.1) ** 2, smooth((t - 1.9) / .5) * .85 * (1 - .52 * smooth((t - 3.4) / .7)) * (1 - smooth((t - 4.4) / 1.6)), smooth((t - 4) / .6) * (1 + .22 * (1 - smooth((t - 4.3) / 1.7)))];
    return { far: [...at(tall ? [.5, .43] : [.62, .5], tall ? [.10, .70] : [.22, .74]), earth, lod(size[0], earth)], goal: [...at(tall ? [.92, .14] : [.96, .2], tall ? [.5, .47] : [.6, .5]), moon, moon ? lod(size[1], moon) : 0], way: [a, come(t), (come(t + .02) - come(t - .02)) / .04, 1 - smooth((t - 4) / .75)], burst };
  }
  let W = 0, H = 0, time = 0, shown = 0, size = [1, 1], stand = 0, lie = null;
  /* How the window lies over the picture. Upright: his foot takes the whole width and stands above the first words. Wide: it stands beside them. */
  function measure() { const r = title?.getBoundingClientRect(), h = view.clientHeight; stand = r && h ? clamp((r.top + scrollY - 20) / h, .5, .74) : .7; }
  function fit(p, land = 1) {
    const f = PLATES[side], a = W / H, A = f.w / f.h, [dx, dy, near] = eye(p), z = near * (1 + .01 * sin(max(0, time - WAY_IN) * .16)), tall = side === 'tall', wide = f.foot[1] - f.foot[0], first = smooth(1 - p / .09);
    const most = tall ? 1.26 * a / A : min(.985, 1.12 * a / A), there = min(most, (tall ? max(wide / .955, min(.985, .96 * a)) : min(.934, 1.05 * a / A)) / z), w = there + (min(most, there / .84) - there) * (1 - land), h = w * A / a, x = tall ? (f.foot[0] + f.foot[1] - w) / 2 : min(.985, f.foot[1] + .03 * w) - w, y = tall ? f.sole - (stand * first + .7 * (1 - first)) * h : max((1 - h) * .62, f.sole + .02 - h);
    return [clamp(x + dx, 0, .985 - w), clamp(y + dy - .09 * (1 - land), 0, max(0, (tall ? 1.26 : 1.05) - h)), w, h];
  }
  function draw() {
    const px = min(clamp(devicePixelRatio || 1, 1, innerWidth < 700 ? 2 : 1.5), Math.sqrt(2.4e6 / max(1, view.clientWidth * view.clientHeight))) * fine, w = max(2, round(view.clientWidth * px)), h = max(2, round(view.clientHeight * px));
    if (w !== W || h !== H) { canvas.width = W = w; canvas.height = H = h; }
    const f = PLATES[side], u = (k, ...v) => { const l = at[k] ??= gl.getUniformLocation(prog, k); if (l) gl[`uniform${v.length}f`](l, ...v); }, coming = time < WAY_IN && size[0] > 1, here = time - 4.3;
    if (time >= WAY_IN && size[0] > 1) { sky.forEach(t => gl.deleteTexture(t)); sky = [0, 1].map(i => paint(none(), 4 + i)); size = [1, 1]; }
    sheet(W, H); gl.viewport(0, 0, W, H); gl.useProgram(prog); [0, 1, 2, 3, 4, 5].forEach(i => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, [...tex, ...sky][i]); });
    gl.uniform2fv(at.uSide ??= gl.getUniformLocation(prog, 'uSide'), f.sides); lie = fit(shown, coming ? smooth((time - 4) / 3) : 1); const way = coming ? flight(time, W / H) : { far: [0, 0, 1, 0], goal: [0, 0, 0, 0], way: [W / H, 0, 0, 0], burst: [1, 0, 1] };
    u('uFit', ...lie); u('uForm', f.top, f.low, f.horizon, f.sole); u('uShape', f.w / f.h, H / w * view.clientWidth / lie[3]); u('uHeart', ...f.light); u('uFar', ...way.far); u('uGoal', ...way.goal); u('uWay', ...way.way); u('uBurst', ...way.burst, 0);
    const live = smooth(here / 2.4), young = max(0, 1 - here / 6);
    u('uLive', live * (1 + .6 * young * young)); u('uGlow', smooth((here + .2) / 1.6) * (1 + .35 * exp(-(((here - 1.8) / .9) ** 2)))); u('uT', max(0, here)); u('uFlip', rtl && side === 'wide' ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }

  let raf = 0, last = 0, seen = false, ready = false, building = false, printing = false, shownFirst = false, over = false, held = false, still = calm.matches;
  let fine = 1, lv = 0, old = 0, cap = 1 / 42, good = 0, nap = 7, sum = 0, n = 0, idle = 0;
  // Where fewer points win no time the phone only saves its battery: the fine picture returns.
  const points = (l, a) => { fine = [1, .71, .5][lv = l]; old = a; good = 0; idle = 1; };
  function judge(a) {
    if (idle) idle--;
    else if (old && a > old * .88 && a < .045) { cap = .045; points(lv - 1, 0); }
    else if (a > cap && lv < 2) points(lv + 1, a);
    else if (old = 0, a > .036 || !lv) good = 0;
    else if (++good > nap) { nap *= 4; points(lv - 1, 0); }
  }
  const may = () => ready && seen && !held && !over && !printing && !still && side && !document.hidden && !root.classList.contains('sc-menu-open');
  function step(dt) { time += dt; shown += (where() - shown) * (1 - exp(-dt / .32)); draw(); }
  function frame(now) {
    raf = 0; if (!may()) { last = sum = n = 0; return; }
    const gap = last ? (now - last) / 1000 : 1 / 60; last = now; sum += min(gap, .2); if (++n === 45 || sum > 1.6) { judge(sum / n); n = sum = 0; }
    step(min(gap, .05)); view.classList.add('is-live'); raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!ready) start(); else if (!raf && may()) { last = 0; raf = requestAnimationFrame(frame); } };
  async function start() {
    if (building || over || still || printing || !seen || !shownFirst || document.hidden) return; building = true;
    try {
      if (getComputedStyle(view).position !== 'sticky' || !card()) return end(); if (scrollY > innerHeight * .4) time = WAY_IN; // Who comes back into the middle of the prayers is already there.
      built = build(); await Promise.all([built.then(() => { sky = [0, 1].map(i => paint(none(), 4 + i)); }), dress(), heaven()]); gl.flush(); await rest(160); if (over) return; measure(); // The card has time to put the pictures away before it draws.
       shown = where(); ready = true; wake();
    } catch (e) { if (!over) console.warn('angel', e.message); end(); }
  }
  const off = new AbortController(), hear = (who, what, does) => who?.addEventListener?.(what, does, { passive: true, signal: off.signal });
  const eyes = new IntersectionObserver(l => { seen = l.at(-1).isIntersecting; wake(); }, { rootMargin: '64px' }), ears = new MutationObserver(wake);
  // Where nothing moves, his foot is the picture, not the Earth.
  const whole = () => { view.classList.add('is-whole'); view.querySelectorAll('source[data-whole]').forEach(s => { s.media = s.dataset.whole; }); };
  // Stop: the journey is over at once, and his foot stands still where it is.
  const halt = () => { cancelAnimationFrame(raf); raf = 0; if (over) return; time = max(time, WAY_IN + 2); if (!ready || !side) return whole(); draw(); view.classList.add('is-live'); };
  function end() { // Once and for all.
    if (over) return; over = true; whole(); ready = false; cancelAnimationFrame(raf); raf = 0; off.abort(); eyes.disconnect(); ears.disconnect(); view.classList.remove('is-live');
    if (gl) { [...tex, ...sky, ...(leaf ? [leaf.t] : [])].forEach(t => gl.deleteTexture(t)); tex = []; if (leaf) gl.deleteFramebuffer(leaf.f); if (prog) gl.deleteProgram(prog); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.width = canvas.height = 1; }
  }
  hear(canvas, 'webglcontextlost', end); [net, plain].forEach(x => hear(x, 'change', () => { if (bare()) end(); }));
  hear(calm, 'change', () => { still = calm.matches; if (still) halt(); else wake(); });
  hear(document, 'visibilitychange', wake); hear(window, 'pageshow', wake); hear(window, 'pagehide', e => { if (!e.persisted) end(); });
  hear(window, 'beforeprint', () => { printing = true; }); hear(window, 'afterprint', () => { printing = false; wake(); });
  hear(window, 'resize', () => requestAnimationFrame(() => {
    if (!gl || over) return; if (view.clientHeight) measure(); if (sideOf() !== asked) dress().then(() => { if (still && ready) halt(); wake(); }, end); else if (still && ready) halt(); }));
  eyes.observe(view); ears.observe(root, { attributeFilter: ['class'] }); if (still) whole();
  const foot = () => { // Where his foot stands in the window.
    const f = PLATES[side], [x, y, w, h] = fit(shown), l = (f.foot[0] - x) / w, r = (f.foot[1] - x) / w, back = rtl && side === 'wide';
    return { left: (back ? 1 - r : l) * view.clientWidth, right: (back ? 1 - l : r) * view.clientWidth, top: (f.arch - y) / h * view.clientHeight, sole: (f.sole - y) / h * view.clientHeight };
  };
  canvas.scene = { hold(p, t) { held = true; shown = p; time = t; draw(); }, step(dt) { held = true; step(dt); }, free() { held = false; wake(); }, end, where, get state() { return { ready, drawing: !!raf, shown, time, fine, W, H, side, over, way: WAY_IN, fit: lie, foot: side && W ? foot() : null }; } };
  const begin = () => first.decode().catch(() => {}).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { shownFirst = true; wake(); })));
  const loaded = go => { if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true }); }; loaded(begin);

  // The same prayer stays before the reader when the phone is turned and when a page left behind is opened again.
  let place = null, wide = innerWidth, quiet = 0, own = false;
  const spot = () => { const mid = innerHeight / 2, i = words.findIndex(el => el.getBoundingClientRect().bottom > mid); if (i < 0 || scrollY < 40) return [0, 0]; const r = words[i].getBoundingClientRect(); return [i, clamp((mid - r.top) / r.height, -.5, 1)]; };
  const back = () => { if (own || !place || !(place[0] || place[1])) return; const now = spot(); if (now[0] === place[0] && abs(now[1] - place[1]) < .1) return; const r = words[place[0]].getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height * place[1] - innerHeight / 2, behavior: 'instant' }); };
  addEventListener('scroll', () => { if (innerWidth === wide && performance.now() > quiet) place = spot(); }, { passive: true });
  addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; own = false; quiet = performance.now() + 700; setTimeout(back, 120); setTimeout(back, 600); }, { passive: true });
  for (const t of ['wheel', 'touchmove', 'keydown']) addEventListener(t, () => { own = true; quiet = 0; }, { passive: true }); // Whoever moves on is not taken back.
  let paper = 0; addEventListener('beforeprint', () => { paper = scrollY; }); addEventListener('afterprint', () => { setTimeout(() => scrollTo({ top: paper, behavior: 'instant' }), 120); }); // The sheet is shorter than the page.
  addEventListener('pagehide', () => { try { history.replaceState({ ...history.state, angel: [...spot(), innerWidth] }, ''); } catch { /* the browser's own memory is enough */ } });
  if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward' && history.state?.angel) loaded(() => document.fonts.ready.then(() => setTimeout(() => { if (scrollY < 40 || history.state.angel[2] !== innerWidth) { place = history.state.angel; back(); } }, 120)));
})();
