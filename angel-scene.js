/* The journey to the Moon and the light on the robe. See docs/angel-scene.md. */
(() => {
  const view = document.querySelector('.angel-view'), canvas = view?.querySelector('canvas'), first = view?.querySelector('img'), way = view?.way; if (!canvas || !way) return;
  const { min, max, round, sin, exp, abs } = Math, clamp = (v, a, b) => max(a, min(b, v)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const calm = window.scMotion?.('read') || matchMedia('(prefers-reduced-motion:reduce)'), plain = matchMedia('(forced-colors:active)'), net = navigator.connection, root = document.documentElement, rtl = root.dir === 'rtl', bare = () => net?.saveData || plain.matches;
  // Made with the pictures: size of the plate, last row of the cloth, its lowest point, horizon, contact of the sole, highest point of the hem over the foot, both edges of the foot, its heart of light, both edges of the cloth at 24 heights.
  const PLATES = { tall: {w: 941, h: 1672, top: 0.5658, low: 0.5371, horizon: 0.6196, sole: 0.7249, arch: 0.4222, foot: [0.0096, 0.7662], light: [0.3879, 0.5493], sides: [0.1828, 0.9989, 0.1785, 0.9989, 0.1743, 0.9989, 0.169, 0.9989, 0.1615, 0.9989, 0.152, 0.9989, 0.1403, 0.9989, 0.1296, 0.9989, 0.118, 0.9989, 0.1063, 0.9989, 0.0967, 0.9989, 0.0882, 0.9989, 0.0808, 0.9989, 0.0606, 0.9989, 0.0436, 0.9989, 0.0319, 0.9989, 0.0255, 0.9989, 0.0244, 0.9989, 0.0244, 0.9989, 0.0244, 0.9989, 0.0244, 0.9989, 0.0244, 0.9989, 0.0096, 0.9989, 0.0096, 0.9989]}, wide: {w: 1672, h: 941, top: 0.6121, low: 0.5611, horizon: 0.7481, sole: 0.9107, arch: 0.3486, foot: [0.3487, 0.9211], light: [0.6349, 0.5847], sides: [0.4414, 0.9994, 0.4384, 0.9994, 0.4348, 0.9994, 0.4312, 0.9994, 0.427, 0.9994, 0.4234, 0.9994, 0.4199, 0.9994, 0.4157, 0.9994, 0.4121, 0.9994, 0.4067, 0.9994, 0.4019, 0.9994, 0.3977, 0.9994, 0.3941, 0.9994, 0.3911, 0.9994, 0.3888, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.378, 0.9994, 0.378, 0.9994, 0.378, 0.9994]} };
  // The way of the eye while the prayers go by (data-eye): how far to the side, how far up or down, how near. It never looks higher than he could.
  const WAY = { tall: [[0, 0, 0, 1], [.3, .03, .01, 1.14], [.52, -.03, -.05, 1.1], [.75, 0, 0, 1], [1, 0, .02, .94]], wide: [[0, 0, 0, 1], [.3, .01, .01, 1.05], [.6, 0, -.02, 1.03], [1, 0, 0, 1]] };
  let gl = null, prog = null, at = {}, tex = [], sky = [], side = '', asked = '', turn = 0, built;

  const FRAG = `#version 300 es
precision highp float;in vec2 s;out vec4 o;
uniform sampler2D uBelow,uRobe,uKinds,uBeams,uEarth,uMoon;uniform vec4 uFit,uForm,uFar,uGoal,uWay,uBeam,uLight;uniform float uT,uLive,uGlow,uFlip;uniform vec2 uShape,uHeart,uSide[24];
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float rise(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
// uForm: last row of the cloth, its lowest point, horizon, sole.
// Where a point lies between the two edges of the robe: a fold keeps its number from the top to the hem.
float fold(vec2 p){float r=clamp(p.y/uForm.y,0.,1.)*23.;int i=int(min(r,22.));vec2 e=mix(uSide[i],uSide[i+1],r-float(i));return(p.x-e.x)/max(e.y-e.x,.05);}
// The robe swings as one, and every fold opens and closes in its own place, from above down to the hem, which follows late and widest. Nothing rolls across the cloth.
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
// The way here. uFar: where the Earth stands on the screen, half its picture in heights of the screen, how far it has turned.
// uGoal: where our goal on the Moon stands, half the Moon's picture there, the sine of the angle under which we look at the ground.
// uWay: width of the screen for its height, screens that lie behind us, how much of his own place is there, how much of the way is still to be seen.
// uBeam: where the light leaves the Earth, how wide it is there and at our goal. uLight: its strength, that of its foot on the ground, how much of it has become silk, how far off he still is.
float dots(vec2 q,float n,float pass,float often,float size){ // round points of light. They pass with the finger, the nearer the faster
  q.y+=(uWay.y+uT*.012)*pass;q*=n;vec2 i=floor(q),f=(fract(q)-.5-.66*(vec2(h2(i),h2(i+31.7))-.5))*uShape.y*uFit.w/n;float w=h2(i+5.1);
  float on=max(0.,w-1.+often)/often;return on*on*(.62+.38*sin(uT*(.7+1.9*w)+6.2832*h2(i+9.7)))*exp(-dot(f,f)/size);
}
float dust(vec2 q,vec2 X,vec2 Y,float n){ // the ground of the Moon looks alike at every size: its own craters return smaller, turned a little, without the large shadows. Around 1.
  float k=exp2(n),r=n*2.4;mat2 turn=mat2(cos(r),sin(r),-sin(r),cos(r));vec2 u=vec2(.57,.66)+.13*(abs(fract(turn*q*k*1.92+n*.37)*2.-1.)*2.-1.);
  return textureGrad(uMoon,u,X*k*.5,Y*k*.5).g/max(.12,textureLod(uMoon,u,5.5).g);
}
vec3 way(vec2 t){
  vec2 m=vec2(uWay.x,1.),v=(t-uGoal.xy)*m,e=(t-uFar.xy)*m/uFar.z,side=vec2(1.-2.*uFlip,1.);
  vec3 c=vec3(.80,.88,1.)*(dots(t*m,31.,.05,.40,.6)+dots(t*m+7.3,14.,.10,.45,1.)*1.6+dots(t*m+3.1,53.,.025,.5,.4)*.5)*rise(.02,.10,uWay.y+.04*uT);
  float lod=log2(length(dFdx(e))*600.);
  if(max(abs(e.x),abs(e.y))<1.){
    vec2 n=e*side/.86;float r=dot(n,n),z=sqrt(max(0.,1.-r)),k=cos(uFar.w),turn=sin(uFar.w);vec3 L=vec3(-.422,-.402,.814),a=vec3(n,z),b=vec3(n.x*k-z*turn,n.y,n.x*turn+z*k);
    float day=(.02+1.12*rise(-.1,.7,dot(a,L)))/(.02+1.12*rise(-.1,.7,dot(b,L)));vec3 g=textureLod(uEarth,.5+.43*(r<1.?b.xy:n),lod).rgb;g*=g*(r<1.?clamp(day,.25,3.):1.);
    c=c*step(1.,r)+g;
  }
  float S=uGoal.w,C=sqrt(1.-S*S),D=S+v.y*C,lies=0.;
  if(D>0.){
    vec2 w=vec2(v.x*S,v.y)/D,q=w*side/uGoal.z*.5,X=dFdx(q),Y=dFdy(q);float r=length(w),far=length(q+vec2(.045,.10)),near=max(0.,-log2(sqrt(length(X)*length(Y))*1000.)-.2),i=floor(near),f=rise(0.,1.,near-i),own=1.-rise(2.,4.,near);
    vec3 b=textureGrad(uMoon,vec2(.545,.60)+q,X,Y).rgb;q+=.03*vec2(soft(q*9.),soft(q*9.+7.));
    b=mix(vec3(.27),b*b*1.25,own)*mix(i<1.?1.:pow(dust(q,X,Y,i),2.),pow(dust(q,X,Y,i+1.),2.),f);
    b*=(1.+uLight.y*vec3(1.6,1.7,1.35)*exp(-r/(.10+min(.35,uGoal.z*.004))))/(1.+(1.-own)*r*.22);                         // its light on the craters around
    lies=mix(1.,1.-rise(.452,.462,far),own);c=mix(c*rise(.455,.47,far*own+(1.-own)),b,lies);
  }
  // One shaft of light, warm ivory within and green around. First a thread that begins over Lebanon, then a ray in which both worlds hang, then a pillar that stands on the Moon; from near it is his robe.
  float a=t.y-uBeam.y,b=uGoal.y-t.y,k=a/max(.01,a+b),wide=max(.0028,mix(uBeam.z,uBeam.w,k)),x=(v.x-(uBeam.x-uGoal.x)*uWay.x*(1.-clamp(k,0.,1.))-(uShape.x<1.?.212:.115)*uWay.x/uFit.z)/wide;
  float n=soft(vec2(x*1.6+3.,t.y*1.7+uWay.y*1.1-uT*.13)),f=textureLod(uRobe,vec2(.56+.24*x,.13+.05*sin(t.y*1.1+uWay.y*.6+uT*.11)),4.).g,on=uLight.x*rise(-.004,.02,a)*mix(1.,rise(-.03,.05,b),rise(.08,.35,uGoal.z))*(1.-lies*mix(.85,.35,rise(.08,.6,uGoal.z))),body=exp(-x*x*1.5);
  c+=on*(vec3(1.,.90,.66)*exp(-x*x*7.)*(.30+.30*n)+vec3(.80,1.,.66)*body*f*f*(.35+.5*n)+vec3(.022,.15,.070)*exp(-x*x)*(.5+.9*n));
  c+=on*body*vec3(1.,.95,.78)*(dots(t*m+1.7,11.,.75,.8,3.)*1.2+dots(t*m+4.4,6.,1.3,.8,9.)*.7+dots(t*m+8.8,21.,.45,.8,1.4));
  float r=length(v*vec2(1.,1.4));c+=uLight.y*vec3(1.,.95,.80)*(exp(-r*r*900.)*.8+.22*exp(-r/(.012+.10*min(1.,uGoal.z*2.))));
  return c;
}
void place(vec2 t){
  vec2 p=uFit.xy+t*uFit.zw,r=p,e=vec2(.0016,0.),X=vec2(dFdx(p.x),0.),Y=vec2(0.,dFdy(p.y));
  float below=max(0.,p.y-1.);bool tall=uShape.x<1.;
  vec3 k=textureGrad(uKinds,p,X,Y).rgb;float born=rise(44.,14.,uFit.z),foot=min(1.,(k.r+k.g)*1.6)*step(0.,p.x)*born;
  vec3 c=textureGrad(uBelow,p,X,Y).rgb;if(p.y>.97){vec2 g=vec2(1.-p.x,p.y-(tall?.235:.05));g.y=min(g.y,2.-g.y);c=mix(c,textureGrad(uBelow,g,X,Y).rgb,rise(.972,.996,p.y));}c*=c; // where the picture ends, its ground goes on
  float breath=.5+.5*sin(uT*.55),glow=textureLod(uKinds,p-vec2(0.,.012),5.2).r*.55+textureLod(uKinds,p-vec2(0.,.03),6.4).r*.75;
  vec3 warm=vec3(1.,.965,.90);
  vec2 d=vec2((p.x-uHeart.x)*uShape.x,p.y-uHeart.y);vec3 w=textureGrad(uBeams,p,X,Y).rgb;w*=w;float swell=.78+.44*breath,beam=w.r*stream(d)*swell*uGlow;
  c*=1.+textureLod(uKinds,p,4.5).r*(.03+.13*breath)*uGlow*(1.-rise(.45,.95,dot(c,vec3(.3,.59,.11))));          // the skin gives light and keeps its form
  c+=warm*glow*k.b*(.05+.05*breath)*uGlow*(.35+2.*c);                                   // that light on the ground
  float plane=1./max(p.y-uForm.z,.012),wave=length(vec2((p.x-uHeart.x)*uShape.x*1.4,.0)*plane+vec2(0.,plane-1./(uForm.w-uForm.z))*.12),ring=fract(wave*.16-uT*.045)-.5;ring=exp(-25.*ring*ring);
  c+=warm*k.b*uGlow*swell*(w.b*(.02+.36*c)+c*ring*.24*exp(-wave*.10));                  // it lies around the soles and goes out over the ground in slow waves
  c+=c*k.b*(.05+.10*soft(p*vec2(9.,30.)+vec2(uT*.05,0.)))*uGlow;                         // a little light out of dust and rims
  c+=warm*(k.r+k.g)*glow*.05*(.6+.4*breath)*uGlow;                                       // and on the leather
  c+=vec3(.20,.52,.28)*foot*c*textureLod(uRobe,clamp(vec2(p.x,(p.y-.05)/uForm.x),0.,1.),5.).a*.24*uGlow;   // the silk lays a little of its green on the skin under it
  float by=min(1.,glow*1.5+.12);c+=vec3(1.,.985,.95)*sparks(p)*(k.r*.6+k.g*(1.-rise(uForm.w-.075,uForm.w-.045,p.y))+k.b*(.10+1.1*by*by+.9*ring))*uGlow;
  c+=vec3(1.,.985,.93)*(beam*(k.b*(.035+.26*c)+(1.-k.b)*.42*beam)+w.g*(1.-k.b)*.08*swell*uGlow)*(1.-foot);                 // the beams, in the dark and over the ground
  c+=vec3(.36,.62,.44)*textureLod(uRobe,clamp(vec2(p.x,p.y/uForm.x),0.,1.),5.6).a*rise(uForm.x,uForm.x*.8,p.y)*.022*(.7+.3*breath)*uGlow;   // and around the silk the dark is not quite dark
  vec2 at=sway(r);float dx=(sway(r+e).x-sway(r-e).x)/(2.*e.x),turn=(sway(r+e.yx).x-at.x)/e.x;r-=at;
  float away=uLight.w,back=(tall?rise(.90,.96,r.x):rise(.94,.98,r.x))*away,turned=(tall?1.2:1.5)-r.x;if(r.y<0.)r.x+=.10*away*(exp(r.y*2.)-1.);
  vec4 cloth=textureGrad(uRobe,clamp(vec2(r.x,r.y/uForm.x),0.,1.),X,Y/uForm.x);cloth=mix(cloth,textureGrad(uRobe,clamp(vec2(turned,r.y/uForm.x),0.,1.),X,Y/uForm.x)*step(0.,turned),back);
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
  c*=1.-.8*rise(0.,tall?.32:.10,below);if(uWay.w>0.)c=mix(way(t),c*mix(vec3(.55,.48,.40),vec3(1.),uLight.z),max(mix(foot,1.,uWay.z),k.b*exp(-60.*pow(p.y-uForm.w,2.)-9.*pow(p.x-uHeart.x-.05,2.))));
  c=mix(c,mix(m*2.+vec3(.05,.17,.08)+vec3(.9,.95,.6)*bright*.5,m,uLight.z),a*born*(.8+.2*uLight.z));
  c+=vec3(1.,.97,.86)*(motes(d,34.,.075,2.2)*1.25+motes(d.yx,62.,.095,3.4)*.9+motes(-d,118.,.12,5.)*.6)*rise(.04,.2,length(d))*exp(-length(d)*1.7)*(.3+.7*stream(d))*uGlow*uWay.z;c/=1.+c*.10*uLive;o=vec4(sqrt(max(c,0.))+(h2(gl_FragCoord.xy+fract(uT))-.5)/255.*uLive,1.);
}
void main(){vec2 t=vec2(mix(s.x,1.-s.x,uFlip),s.y);if(uWay.w<1.)place(t);else o=vec4(sqrt(way(t))+(h2(gl_FragCoord.xy+fract(uT))-.5)/255.*uLive,1.);}`; // As long as he is out of sight, nothing of him is worked out.

  function card() {
    const g = !bare() && canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true }), d = g && g.getExtension('WEBGL_debug_renderer_info');
    if (!g || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER))) return false;
    gl = g; window.scMotion?.(); return true;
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
    if (over || !gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('program' + (window.__MARSHARBEL_QA__ ? gl.getShaderInfoLog(gl.getAttachedShaders(p)[1]) : ''));
    // Every question waits for the card's earlier work: ask before the pictures.
    for (const k of NAMES) at[k] = gl.getUniformLocation(p, k);
    // A card finishes a program only with its first picture, and Safari's page waits for that. So all are drawn aside, and the first is a single point.
    const points = [0, 1, 2, 3, 4, 5].map(i => paint(none(), i)); gl.useProgram(p); ['uBelow', 'uRobe', 'uKinds', 'uBeams', 'uEarth', 'uMoon'].forEach((k, i) => gl.uniform1i(at[k], i));
    sheet(1, 1); gl.viewport(0, 0, 1, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); await rest(240); tex = points.slice(0, 4); sky = points.slice(4);
  }
  function paint(img, unit) {
    const t = gl.createTexture(), set = (k, v) => gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); img.close?.(); set('MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'); set('WRAP_S', 'CLAMP_TO_EDGE'); set('WRAP_T', 'CLAMP_TO_EDGE'); return t;
  }
  async function dress() {
    const want = sideOf(); if (over || want === asked) return; asked = want; const mine = ++turn; if (want === side) return;
    let all; try { all = await Promise.all([load(want + '-below'), ...['robe', 'kinds', 'glow'].map(k => picture(`/media/prayer/angel-${want}-${k}.webp`))]); }
    catch (e) { if (mine !== turn || over) return; asked = side; if (sideOf() !== want) return dress(); if (side) return; throw e; } // No network: the picture stays.
    if (over || mine !== turn) return;
    await built; const fresh = []; for (const [i, img] of all.entries()) { fresh.push(paint(img, i)); await breath(); if (over) return; if (mine !== turn) return fresh.forEach(t => gl.deleteTexture(t)); }
    tex.forEach(t => gl.deleteTexture(t)); tex = fresh; side = want;
  }
  async function hang(i, name) { // The Earth (0) and the Moon (1). First the Earth that stands in the page: it is there already.
    const img = await (name ? load(name) : picture(first.currentSrc)); if (over) return; await built; const t = paint(img, 4 + i), tilted = i && gl.getExtension('EXT_texture_filter_anisotropic'); if (tilted) gl.texParameterf(gl.TEXTURE_2D, tilted.TEXTURE_MAX_ANISOTROPY_EXT, 4); gl.deleteTexture(sky[i]); sky[i] = t; await breath();
  }
  let leaf = null;
  function sheet(w, h) { // Where the picture is drawn before it is laid on the canvas.
    leaf ??= { f: gl.createFramebuffer(), t: gl.createTexture() }; gl.bindFramebuffer(gl.FRAMEBUFFER, leaf.f); if (leaf.w === w && leaf.h === h) return;
    gl.activeTexture(gl.TEXTURE0 + 7); gl.bindTexture(gl.TEXTURE_2D, leaf.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const k of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, leaf.t, 0); Object.assign(leaf, { w, h });
  }
  const none = () => { const c = document.createElement('canvas'); c.width = c.height = 1; return c; };

  const words = [...document.querySelectorAll('[data-eye]')], open = document.querySelector('.angel-open'), title = open?.firstElementChild;
  function where() { // Between which two texts does the middle of the window stand?
    if (place < 1) return 0; const mid = innerHeight / 2; let a = null;
    for (const el of words) { const r = el.getBoundingClientRect(), y = r.top + r.height / 2 - mid, p = +el.dataset.eye; if (y > 0) return a ? a.p + (p - a.p) * -a.y / (y - a.y) : p; a = { y, p }; }
    return a ? a.p : 0;
  }
  function eye(p) { const w = WAY[side || sideOf()]; let i = 0; while (i < w.length - 2 && w[i + 1][0] <= p) i++; const a = w[i], b = w[i + 1], t = smooth((p - a[0]) / (b[0] - a[0])); return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t); }
  let W = 0, H = 0, time = 0, place = 1, shown = 0, stand = 0, lie = null;
  /* How the window lies over the picture. Upright: his foot takes the whole width and stands above the first words. Wide: it stands beside them. */
  function measure() { // Where the title stands under his foot, wherever it is at this moment. A plain header stands above the picture.
    const r = title?.getBoundingClientRect(), h = view.clientHeight; stand = r && h ? clamp((r.top - open.getBoundingClientRect().top + open.offsetTop - view.parentElement.offsetTop - 20) / h, .33, .74) : .7;
  }
  function fit(p) {
    const now = side || sideOf(), f = PLATES[now], a = W / H, A = f.w / f.h, [dx, dy, near] = eye(p), z = near * (1 + .01 * sin(time * .16)), tall = now === 'tall', wide = f.foot[1] - f.foot[0], first = smooth(1 - p / .09);
    const most = tall ? 1.26 * a / A : min(.985, 1.12 * a / A), w = min(most, (tall ? max(wide / .955, min(.985, .96 * a)) : min(.934, 1.05 * a / A)) / z), h = w * A / a, x = tall ? (f.foot[0] + f.foot[1] - w) / 2 : min(.985, f.foot[1] + .03 * w) - w, y = tall ? f.sole - (stand * first + .7 * (1 - first)) * h : max((1 - h) * .62, f.sole + .02 - h);
    return [clamp(x + dx, 0, .985 - w), clamp(y + dy, 0, max(0, (tall ? 1.26 : 1.05) - h)), w, h];
  }
  function draw() {
    const px = min(clamp(devicePixelRatio || 1, 1, innerWidth < 700 ? 2 : 1.5), Math.sqrt(2.4e6 / max(1, view.clientWidth * view.clientHeight))) * fine, w = max(2, round(view.clientWidth * px)), h = max(2, round(view.clientHeight * px));
    if (w !== W || h !== H) { canvas.width = W = w; canvas.height = H = h; }
    const now = side || sideOf(), f = PLATES[now], u = (k, ...v) => { const l = at[k] ??= gl.getUniformLocation(prog, k); if (l) gl[`uniform${v.length}f`](l, ...v); }, tall = now === 'tall', a = W / H;
    sheet(W, H); gl.viewport(0, 0, W, H); gl.useProgram(prog); [0, 1, 2, 3, 4, 5].forEach(i => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, [...tex, ...sky][i]); });
    // Where his sole stands on the screen once we have landed. On the way there he is as large as the Moon under him.
    lie = fit(shown); const mid = (f.foot[0] + f.foot[1]) / 2, x = (mid - lie[0]) / lie[2], end = (f.sole - lie[1]) / lie[3];
    const [q, , , y, moon, tilt, top, foot, light, glow] = way.at(place, end), [ex, ey, k] = way.earth(place), s = exp(moon - 5.3), low = (f.sole - f.horizon) / lie[3] * s, sink = max(0, tilt) * Math.PI / 180 + Math.atan(low), R = .72 * min(1, a * (tall ? 1 : .62)) * k, turn = .3 * sin(time * .1);
    if (place < 1) lie = [mid - x * lie[2] / s, f.sole - y * lie[3] / s, lie[2] / s, lie[3] / s];
    gl.uniform2fv(at.uSide ??= gl.getUniformLocation(prog, 'uSide'), f.sides); u('uFit', ...lie); u('uForm', f.top, f.low, f.horizon, f.sole); u('uShape', f.w / f.h, H / w * view.clientWidth / lie[3]); u('uHeart', ...f.light);
    u('uFar', ex, ey, R, turn); u('uGoal', x, y, exp(moon), sin(min(Math.PI / 2, sink))); u('uWay', a, place * 5.5, smooth((q - .86) / .08), q < .94 ? q < .68 ? 1 : 1 - 1e-3 : 0);
    u('uBeam', ex + (.9744 * sin(turn) - .0407 * Math.cos(turn)) * .86 * R / a * (rtl && !tall ? -1 : 1), ey - .19 * R, top, foot); // from Lebanon, as far as the Earth has turned
    u('uLight', light, glow, smooth((q - .77) / .11), 1 - smooth((q - .925) / .02)); u('uLive', 1); u('uGlow', 1); u('uT', time); u('uFlip', rtl && !tall ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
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
  let moon = false; const has = p => (p < .28 || p > .94 || moon) && (p < .62 || side); // Is there everything that this place needs?
  const may = () => ready && seen && !held && !over && !printing && !still && !document.hidden && (raf || has(way.place) || view.classList.contains('is-live')) && !root.classList.contains('sc-menu-open');
  // The picture follows the finger: 95 % of the way in 140 ms, back to the Earth in 70. After a jump it is there at once.
  function step(dt) { const to = has(way.place) ? way.place : place, d = to - place; place = !dt || abs(d) > .12 || abs(d) < 2e-5 ? to : place + d * (1 - exp(-dt / (d > 0 ? .047 : .023))); time += dt; shown += (where() - shown) * (1 - exp(-dt / .32)); draw(); }
  function frame(now) {
    raf = 0; if (!may()) { last = sum = n = 0; return; }
    const gap = last ? (now - last) / 1000 : 0; last = now; sum += min(gap || 1 / 60, .2); if (++n === 45 || sum > 1.6) { judge(sum / n); n = sum = 0; }
    step(min(gap, .05)); view.classList.add('is-live'); raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!ready) start(); else if (!raf && may()) { last = 0; raf = requestAnimationFrame(frame); } };
  async function start() {
    if (building || over || still || printing || !seen || !shownFirst || document.hidden) return; building = true;
    try {
      if (getComputedStyle(view).position !== 'sticky' || !card()) return end();
      built = build(); const earth = /angel-earth/.test(first.currentSrc); if (way.place < .28 && earth) await hang(0); else await Promise.all([dress(), earth || hang(0, 'earth-720')]); if (over) return; // What is needed first comes first.
      const later = Promise.all([dress(), hang(1, 'moon').then(() => { moon = true; wake(); })]); if (!has(way.place)) await later; gl.flush(); await rest(60); if (over) return; measure(); place = way.place; shown = where(); ready = true; wake();
      await later; if (!/1200/.test(first.currentSrc)) await hang(0, 'earth-1200');
    } catch (e) { if (!over) console.warn('angel', e.message); end(); }
  }
  const off = new AbortController(), hear = (who, what, does) => who?.addEventListener?.(what, does, { passive: true, signal: off.signal });
  const eyes = new IntersectionObserver(l => { seen = l.at(-1).isIntersecting; wake(); }, { rootMargin: '64px' }), ears = new MutationObserver(wake);
  // Leave the Earth in its own frame until the still arrives. After a live scene, do not show it a second time.
  const show = () => {
    if (!first.naturalWidth || !/angel-whole-/.test(first.currentSrc)) return;
    view.classList.add('is-whole'); first.style.opacity = first.style.transform = '';
  };
  first.addEventListener('load', show);
  const whole = () => { if (view.classList.contains('is-live')) first.style.opacity = 0; way.still(); show(); };
  // Stop: the way closes, and he stands still before the reader.
  const halt = () => { cancelAnimationFrame(raf); raf = 0; if (over) return; way.open(false); place = 1; if (!ready || !side) return whole(); draw(); view.classList.add('is-live'); };
  function end() {
    if (over) return; over = true; way.open(false); whole(); ready = false; cancelAnimationFrame(raf); raf = 0; off.abort(); eyes.disconnect(); ears.disconnect(); view.classList.remove('is-live');
    if (gl) { [...tex, ...sky, ...(leaf ? [leaf.t] : [])].forEach(t => gl.deleteTexture(t)); tex = []; if (leaf) gl.deleteFramebuffer(leaf.f); if (prog) gl.deleteProgram(prog); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.width = canvas.height = 1; }
  }
  hear(canvas, 'webglcontextlost', end); [net, plain].forEach(x => hear(x, 'change', () => { if (bare()) end(); }));
  hear(calm, 'change', () => { still = calm.matches; if (still) halt(); else { way.open(true); wake(); } });
  hear(document, 'visibilitychange', wake); hear(window, 'pageshow', wake); hear(window, 'pagehide', e => { if (!e.persisted) end(); });
  hear(window, 'beforeprint', () => { printing = true; }); hear(window, 'afterprint', () => { printing = false; wake(); });
  const again = () => requestAnimationFrame(() => {
    if (!gl || over) return; if (view.clientHeight) measure(); if (sideOf() !== asked) dress().then(() => { if (still && ready) halt(); wake(); }, end); else if (still && ready) halt(); });
  hear(window, 'resize', again); const sizes = new ResizeObserver(again); sizes.observe(view); if (title) sizes.observe(title.firstElementChild);
  eyes.observe(view); ears.observe(root, { attributeFilter: ['class'] }); if (bare()) end(); else if (still) { window.scMotion?.(); way.open(false); whole(); }
  const foot = () => { // Where his foot stands in the window.
    const f = PLATES[side], [x, y, w, h] = lie, l = (f.foot[0] - x) / w, r = (f.foot[1] - x) / w, back = rtl && side === 'wide';
    return { left: (back ? 1 - r : l) * view.clientWidth, right: (back ? 1 - l : r) * view.clientWidth, top: (f.arch - y) / h * view.clientHeight, sole: (f.sole - y) / h * view.clientHeight };
  };
  canvas.scene = { hold(p, t, q = 1) { held = true; shown = p; time = t; place = q; draw(); }, step(dt) { held = true; step(dt); }, free() { held = false; wake(); }, end, where, get state() { return { ready, drawing: !!raf, shown, time, place, fine, W, H, side, over, fit: lie, foot: side && lie ? foot() : null }; } };
  // angel-start.js asks for this file when the first picture is on the screen. What else the page loads still goes first.
  const begin = () => first.decode().catch(() => {}).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { shownFirst = true; wake(); })));
  if (document.readyState === 'complete') begin(); else addEventListener('load', begin, { once: true });
})();
