/* The journey to the Moon and the light on the robe. See docs/angel-scene.md. */
(() => {
  const view = document.querySelector('.angel-view'), canvas = view?.querySelector('canvas'), first = view?.querySelector('img'), way = view?.way; if (!canvas || !way) return;
  const { min, max, round, sin, exp, abs } = Math, clamp = (v, a, b) => max(a, min(b, v)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const calm = window.scMotion?.('read') || matchMedia('(prefers-reduced-motion:reduce)'), plain = matchMedia('(forced-colors:active)'), net = navigator.connection, root = document.documentElement, rtl = root.dir === 'rtl', bare = () => net?.saveData || plain.matches;
  // Measured in the pictures: see there.
  const PLATES = { tall: {w: 941, h: 1672, top: 0.5658, low: 0.5371, horizon: 0.6196, sole: 0.7249, arch: 0.4222, foot: [0.0096, 0.7662], light: [0.3879, 0.5493], sides: [0.1828, 0.9989, 0.1785, 0.9989, 0.1743, 0.9989, 0.169, 0.9989, 0.1615, 0.9989, 0.152, 0.9989, 0.1403, 0.9989, 0.1296, 0.9989, 0.118, 0.9989, 0.1063, 0.9989, 0.0967, 0.9989, 0.0882, 0.9989, 0.0808, 0.9989, 0.0606, 0.9989, 0.0436, 0.9989, 0.0319, 0.9989, 0.0255, 0.9989, 0.0244, 0.9989, 0.0244, 0.9989, 0.0244, 0.9989, 0.0244, 0.9989, 0.0244, 0.9989, 0.0096, 0.9989, 0.0096, 0.9989]}, wide: {w: 1672, h: 941, top: 0.6121, low: 0.5611, horizon: 0.7481, sole: 0.9107, arch: 0.3486, foot: [0.3487, 0.9211], light: [0.6349, 0.5847], sides: [0.4414, 0.9994, 0.4384, 0.9994, 0.4348, 0.9994, 0.4312, 0.9994, 0.427, 0.9994, 0.4234, 0.9994, 0.4199, 0.9994, 0.4157, 0.9994, 0.4121, 0.9994, 0.4067, 0.9994, 0.4019, 0.9994, 0.3977, 0.9994, 0.3941, 0.9994, 0.3911, 0.9994, 0.3888, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.3882, 0.9994, 0.378, 0.9994, 0.378, 0.9994, 0.378, 0.9994]} };
  // The eye while the prayers go by (data-eye): aside, up or down, how near.
  const WAY = { tall: [[0, 0, 0, 1], [.3, .03, .01, 1.14], [.52, -.03, -.05, 1.1], [.75, 0, 0, 1], [1, 0, .02, .94]], wide: [[0, 0, 0, 1], [.3, .01, .01, 1.05], [.6, 0, -.02, 1.03], [1, 0, 0, 1]] };
  let gl = null, prog = null, at = {}, tex = [], sky = [], side = '', asked = '', turn = 0, built;

  const FRAG = `#version 300 es
precision highp float;in vec2 s;out vec4 o;
uniform sampler2D uBelow,uRobe,uKinds,uBeams,uEarth,uMoon;uniform vec4 uFit,uForm,uGoal,uWay,uBeam,uLight;uniform vec3 uFar,uShape;uniform float uT,uGlow,uFlip;uniform vec2 uHeart,uTurn,uSide[24];
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float rise(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
// The uniforms: see there. A fold keeps its number from the top to the hem.
float fold(vec2 p){float r=clamp(p.y/uForm.y,0.,1.)*23.;int i=int(min(r,22.));vec2 e=mix(uSide[i],uSide[i+1],r-float(i));return(p.x-e.x)/max(e.y-e.x,.05);}
// The robe swings as one, the hem late and widest. Nothing rolls across the cloth.
vec2 sway(vec2 p){
  float f=fold(p)*6.2832,y=clamp(p.y/uForm.y,0.,1.1),w=y*sqrt(y)*(.30+.70*y),wind=.74+.26*sin(uT*.27+.6)+.14*sin(uT*.71+2.);
  bool tall=uShape.x<1.;vec4 k=tall?vec4(.050,.011,.0045,.0016):vec4(.054,.010,.0036,.001);vec3 j=tall?vec3(.030,.008,.003):vec3(.0396,.0096,.0024);
  float x=k.x*sin(uT*1.12-y*2.1+.3)+.03*sin(f+.4)*sin(uT*1.43-y*2.6+1.3)+k.y*sin(f*2.+1.9)*sin(uT*1.95-y*3.2+2.6)+k.z*sin(f*3.+.7)*sin(uT*2.6-y*4.+.5)+k.w*sin(f*5.+2.2)*sin(uT*3.5-y*5.5);
  float v=j.x*sin(f*1.5+.9)*sin(uT*1.12+.9)+j.y*sin(f*2.5+2.4)*sin(uT*1.66+2.)+j.z*sin(f*4.+.3)*sin(uT*2.5);
  return vec2(x,v*w)*w*wind;
}
float glint(vec2 q,float n,float often,float ray){
  vec2 i=floor(q*n),d=fract(q*n)-vec2(.38+.24*h2(i),.38+.24*h2(i+17.3));float w=h2(i+5.1),on=max(0.,sin(uT*(.8+1.7*w)+6.2832*h2(i+9.7)));on*=on;on*=on;on*=on*step(1.-often,h2(i+3.9))*(1.-rise(.30,.49,length(fract(q*n)-.5)));
  d*=uShape.y/n/2.;float l=dot(d,d);vec2 b=abs(d);return on*(exp(-l*((ray>0.?.9:2.2)+4.*(1.-on)))+ray*(exp(-b.x*2.2-b.y*.42)+exp(-b.y*2.2-b.x*.42)));
}
float sparks(vec2 p){vec2 q=vec2(p.x*uShape.x,p.y);return glint(q,uShape.x<1.?21.:13.,.40,.75)*1.25+glint(q+3.7,uShape.x<1.?47.:29.,.36,.30)*.75+glint(q+8.1,uShape.x<1.?104.:62.,.22,0.)*.42;}
float motes(vec2 d,float n,float pace,float size){
  float r=length(d)+.001,cell=r*6.2832/n*uShape.y/2.;vec2 q=vec2(atan(d.y,d.x)/6.2832*n,log(r)*n/6.2832-uT*pace),i=floor(q);i.x=mod(i.x,n);float w=h2(i+2.7),on=max(0.,sin(uT*(.7+1.3*w)+6.2832*h2(i+6.1)));on*=on;
  vec2 f=(fract(q)-.5-.5*(vec2(h2(i),h2(i+31.7))-.5))*cell;float l=dot(f,f);return step(.62,h2(i+8.8))*on*on*(exp(-l*size)+.16*exp(-l*size*.12))*rise(5.,12.,cell);
}
float stream(vec2 d){vec2 u=d/(length(d)+.001);return .42+.75*soft(u*7.+vec2(uT*.055,-uT*.04))+.85*pow(soft(u*19.+vec2(-uT*.05,uT*.07)),2.);}
float dots(vec2 q,float n,float pass,float often,float size){ // Stars and dust pass with the finger, the nearer the faster.
  q.y+=(uWay.y+uT*.012)*pass;q*=n;vec2 i=floor(q),f=(fract(q)-.5-.66*(vec2(h2(i),h2(i+31.7))-.5))*uShape.y*uFit.w/n;float w=h2(i+5.1),on=max(0.,w-1.+often)/often;
  return on*on*(.62+.38*sin(uT*(.7+1.9*w)+6.2832*h2(i+9.7)))*exp(-dot(f,f)/size);
}
float dust(vec2 q,vec2 X,vec2 Y,float n){
  float k=exp2(n),r=0.,all=0.;q=q*k*10.+n*.37;
  for(int i=0;i<4;i++){vec2 c=floor(q)+vec2(i&1,i/2),f=q-c,w=1.-abs(f);w.x*=w.y;w.x*=w.x;w.x*=w.x;f=f*.1+vec2(.52,.62)+vec2(.1,.17)*vec2(h2(c+n*7.),h2(c+n*7.+31.7));all+=w.x;r+=w.x*textureGrad(uMoon,f,X*k*.5,Y*k*.5).g/max(.12,textureLod(uMoon,f,4.5).g);}
  return r*r/all/all;
}
vec3 way(vec2 t){
  vec2 m=vec2(uWay.x,1.),v=(t-uGoal.xy)*m,e=(t-uFar.xy)*m/uFar.z,side=vec2(1.-2.*uFlip,1.);float lod=log2(length(dFdx(e))*600.);
  vec3 c=vec3(.80,.88,1.)*(dots(t*m,29.,.12,.30,.6)+dots(t*m+7.3,13.,.26,.34,1.)*1.7+dots(t*m+3.1,47.,.05,.34,.4)*.5)*rise(.02,.10,uWay.y+.04*uT);
  if(max(abs(e.x),abs(e.y))<1.){ // a ball that turns; its evening stays where it is
    vec2 n=e*side/.86;float r=dot(n,n),z=sqrt(max(0.,1.-r));vec2 k=cos(uTurn),l=sin(uTurn);vec3 L=vec3(-.422,-.402,.814),b=vec3(0.,n.y*k.y-z*l.y,n.y*l.y+z*k.y);b.xz=vec2(n.x*k.x-b.z*l.x,n.x*l.x+b.z*k.x);
    float day=(.02+1.12*rise(-.1,.7,dot(vec3(n,z),L)))/(.02+1.12*rise(-.1,.7,dot(b,L)));vec3 g=textureLod(uEarth,.5+.43*(r<1.?b.xy:n),lod).rgb;c=c*step(1.,r)+g*g*(r<1.?clamp(day,.25,1.6):1.);
  }
  float S=uGoal.w,C=sqrt(1.-S*S),D=S+v.y*C,lies=0.;
  if(D>0.){ // from above the picture of the Moon, from below a plain up to the horizon
    vec2 w=vec2(v.x*S,v.y)/D,q=w*side/uGoal.z*.5,X=dFdx(q),Y=dFdy(q);float r=length(w),far=length(q+vec2(.045,.10)),near=max(0.,-log2(sqrt(length(X)*length(Y))*uShape.z*1000.)-.2),wide=rise(0.,.7,D/S),i=floor(near),own=1.-rise(2.,4.,near);
    vec3 b=textureGrad(uMoon,vec2(.545,.60)+q,X,Y).rgb;b=mix(.3,1.,wide)*mix(vec3(.23),b*b,own*mix(.45,1.,wide))*mix(i<1.?1.:dust(q,X,Y,i),dust(q,X,Y,i+1.),rise(0.,1.,near-i));
    float ring=fract(r*2.4-uT*.13)-.5;b*=(1.+uLight.y*(vec3(1.6,1.7,1.35)*exp(-r/(.10+min(.35,uGoal.z*.004)))+vec3(.8,.9,.7)*exp(-26.*ring*ring-r*2.6)))/(1.+(1.-own)*r*1.7);lies=mix(1.,1.-rise(.452,.462,far),own);c=mix(c*rise(.455,.47,far*own+1.-own),b,lies);
  }
  // One shaft of light, from Lebanon to his robe.
  float a=t.y-uBeam.y,b=uGoal.y-t.y,k=a/max(.01,a+b),x=(v.x-(uBeam.x-uGoal.x)*uWay.x*(1.-clamp(k,0.,1.))-(uShape.x<1.?.212:.115)*uWay.x/uFit.z)/max(.0028,mix(uBeam.z,uBeam.w,k));
  float go=uWay.y*1.6+uT*.2,n=soft(vec2(x*1.3+3.,t.y*2.2-go))*.6+soft(vec2(x*3.1+9.,t.y*4.6-go*1.7))*.4,f=textureLod(uRobe,vec2(.55+.25*x,.15+.12*sin(t.y*1.5-go*.9)),3.8).g,core=exp(-x*x*6.);
  c+=uLight.x*rise(-.004,.02,a)*mix(1.,rise(-.03,.05,b),rise(.08,.35,uGoal.z))*(1.-lies*mix(.85,.35,rise(.08,.6,uGoal.z)))*(vec3(1.,.90,.66)*core*(.25+.55*n*n)+vec3(.84,1.,.66)*exp(-x*x*1.5)*f*f*(.10+.95*n)+vec3(.02,.15,.068)*exp(-x*x)*(.35+1.3*n)*(1.-.4*core)
    +exp(-x*x*.9)*vec3(1.,.90,.62)*(dots(t*m+1.7,9.,.9,.75,4.)*1.5+dots(t*m+4.4,5.,1.7,.8,22.)*.8+dots(t*m+8.8,19.,.5,.8,1.6)*1.1));
  n=length(v*vec2(1.,1.4));return c+uLight.y*vec3(1.,.95,.80)*(exp(-n*n*900.)*.8+.22*exp(-n/(.012+.1*min(1.,uGoal.z*2.))));
}
void place(vec2 t){
  vec2 p=uFit.xy+t*uFit.zw,r=p,e=vec2(.0016,0.),X=vec2(dFdx(p.x),0.),Y=vec2(0.,dFdy(p.y)),d=vec2((p.x-uHeart.x)*uShape.x,p.y-uHeart.y),z=p-vec2(uHeart.x+.05,uForm.w);
  bool tall=uShape.x<1.;float born=rise(44.,14.,uFit.z),below=max(0.,p.y-1.),breath=.5+.5*sin(uT*.55),swell=(.78+.44*breath)*uGlow,beam=0.;
  vec3 k=textureGrad(uKinds,p,X,Y).rgb,w=vec3(0.),warm=vec3(1.,.965,.90),c=textureGrad(uBelow,p,X,Y).rgb;float foot=min(1.,(k.r+k.g)*1.6)*step(0.,p.x)*born;
  if(p.y>.97){vec2 g=vec2(1.-p.x,p.y-(tall?.235:.05));g.y=min(g.y,2.-g.y);c=mix(c,textureGrad(uBelow,g,X,Y).rgb,rise(.972,.996,p.y));}c*=c*max(step(0.,min(p.x,p.y)),k.b);
  if(uGlow>0.){ // a little light out of everything; from afar nobody could see it
    float glow=textureLod(uKinds,p-vec2(0.,.012),5.2).r*.55+textureLod(uKinds,p-vec2(0.,.03),6.4).r*.75,by=min(1.,glow*1.5+.12),plane=1./max(p.y-uForm.z,.012),wave=length(vec2((p.x-uHeart.x)*uShape.x*1.4,.0)*plane+vec2(0.,plane-1./(uForm.w-uForm.z))*.12),ring=fract(wave*.16-uT*.045)-.5;ring=exp(-25.*ring*ring);
    w=textureGrad(uBeams,p,X,Y).rgb;w*=w;beam=w.r*stream(d)*swell;
    c*=1.+textureLod(uKinds,p,4.5).r*(.03+.13*breath)*uGlow*(1.-rise(.45,.95,dot(c,vec3(.3,.59,.11)))); // the skin gives light and keeps its form
    c+=uGlow*(warm*glow*k.b*(.05+.05*breath)*(.35+2.*c));
    c+=warm*k.b*swell*(w.b*(.02+.36*c)+c*ring*.24*exp(-wave*.10));
    c+=uGlow*(c*k.b*(.05+.10*soft(p*vec2(9.,30.)+vec2(uT*.05,0.)))+warm*(k.r+k.g)*glow*.05*(.6+.4*breath));
    c+=uGlow*(vec3(.20,.52,.28)*foot*c*textureLod(uRobe,clamp(vec2(p.x,(p.y-.05)/uForm.x),0.,1.),5.).a*.24+vec3(1.,.985,.95)*sparks(p)*(k.r*.6+k.g*(1.-rise(uForm.w-.075,uForm.w-.045,p.y))+k.b*(.10+1.1*by*by+.9*ring)));
    c+=vec3(1.,.985,.93)*(beam*(k.b*(.035+.26*c)+(1.-k.b)*.42*beam)+w.g*(1.-k.b)*.08*swell)*(1.-foot); // beams
    c+=vec3(.36,.62,.44)*textureLod(uRobe,clamp(vec2(p.x,p.y/uForm.x),0.,1.),5.6).a*rise(uForm.x,uForm.x*.8,p.y)*.022*(.7+.3*breath)*uGlow;
  }
  float own=max(rise(.5,.95,k.r+k.g)*step(0.,p.x)*born,mix(uWay.z,exp(-dot(z*z,vec2(20.,70.))*(1.-uWay.z)),k.b)); // his foot, and his ground, which spreads from under it
  vec2 at=sway(r);float dx=(sway(r+e).x-sway(r-e).x)/(2.*e.x),turn=(sway(r+e.yx).x-at.x)/e.x;r-=at;
  float bend=.30*(1.-uWay.z)+.001,up=max(0.,bend-r.y),row=(r.y<bend?bend*exp(-up/bend):r.y)/uForm.x,far=uLight.w*min(1.,uFit.w*.2)*(1.-exp(-up*up*3.)),mid=tall?.60:.75;
  // Above the picture every fold goes its own way, and the robe grows wider: it comes from far above us.
  r.x=mid+(r.x-mid)/(1.+up*far*uGoal.w/sqrt(1.002-uGoal.w*uGoal.w)/uFit.w)-.10*far;up/=uShape.x;float f=fold(vec2(r.x,0.));r.x-=far*(.04*sin(up*.3+uT*.4)+max(0.,f-f*f)*(.96*soft(vec2(r.x*3.,up*.2+uT*.04))+.2*soft(vec2(r.x*8.+3.,up*.7-uT*.07))-.58));
  X*=1.+3.2*far;vec4 cloth=textureGrad(uRobe,clamp(vec2(r.x,row),0.,1.),X,Y/uForm.x);
  if(uLight.w>0.){float back=(tall?1.125:1.435)-r.x,seam=(r.x-(tall?.93:.96))/.022;cloth=mix(cloth,textureGrad(uRobe,clamp(vec2(back,row),0.,1.),X,Y/uForm.x)*step(0.,back),rise(-.7,.7,seam)*uLight.w);cloth.rgb=mix(cloth.rgb,vec3(0.,.157,.035)*cloth.a,.92*exp(-.3*seam*seam)*uLight.w);} // from afar it closes with its other side
  float a=mix(cloth.a,rise(.25,.75,cloth.a),far)*step(r.y,uForm.x-.002)*step(0.,r.x);
  vec3 m=cloth.rgb/max(cloth.a,.004)*min(1.,cloth.a*4.);m*=m;float bright=dot(m,vec3(.3,.59,.11)),ridge=rise(.03,.42,bright),fd=fold(r),low=r.y/uForm.y;
  m*=(1.+clamp(-dx*1.5+turn*1.2,-.45,.55))*mix(1.,(.5+2.4*(fd-fd*fd))*(.45+soft(vec2(fd*5.,up*.3+uT*.12))),far); // it catches the light when it turns to us
  if(uGlow>0.){
    float band=fract((low-uT*.085+.88*soft(vec2(fd*5.3,1.7))+.56*soft(vec2(fd*13.,8.1)))*.5)-.5;band=exp(-38.4*band*band);
    m+=uGlow*(vec3(.60,.95,.70)*ridge*band*(.03+.24*bright)+vec3(.42,.80,.50)*textureLod(uKinds,vec2(r.x,r.y+.035),5.4).r*rise(.55,1.,low)*(.03+.03*breath)*(.35+3.*bright)); // light goes down the ridges
    m+=uGlow*(m*(.04+.04*sin(uT*.33+fd*11.))+vec3(.86,1.,.90)*sparks(r)*(.10+1.1*ridge)*rise(-.1,.75,low));
    m+=vec3(.62,.95,.68)*(w.g*(.10+.45*m)+beam*.05*(.3+ridge))*swell;
  }
  m/=1.+.22*m;
  z=p-vec2(0.,.016);z-=sway(z);float shade=z.y<uForm.x?textureLod(uRobe,clamp(vec2(z.x,z.y/uForm.x),0.,1.),4.).a:0.;c*=(1.-.45*shade*(1.-a)*foot)*(1.-.8*rise(0.,tall?.32:.10,below));
  k=textureLod(uKinds,p-vec2(0.,.008),2.6).rgb+.5*textureLod(uKinds,p-vec2(0.,.03),4.6).rgb; // the shadow under his foot
  if(uWay.w>0.)c=mix(way(t)*(1.-born*rise(-.04,.01,p.x)*min(.9,.85*(k.r+k.g))),c*mix(vec3(.55,.48,.40),vec3(1.),uLight.z),own);
  c=mix(c,mix(m*1.6+vec3(.012,.07,.03)+vec3(.9,.95,.6)*bright*.45,m,uLight.z),a*born); // the light becomes silk
  if(uGlow>0.)c+=vec3(1.,.97,.86)*(motes(d,34.,.075,2.2)*1.25+motes(d.yx,62.,.095,3.4)*.9+motes(-d,118.,.12,5.)*.6)*rise(.04,.2,length(d))*exp(-length(d)*1.7)*(.3+.7*stream(d))*uGlow;
  o=vec4(c/(1.+c*.1),1.);
}
void main(){vec2 t=vec2(mix(s.x,1.-s.x,uFlip),s.y);if(uWay.w<1.)place(t);else o=vec4(way(t),1.);o.rgb=sqrt(max(o.rgb,0.))+(h2(gl_FragCoord.xy+fract(uT))-.5)/255.;}`;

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
  const settled = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (!over && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED) await rest(20); gl.deleteSync(f); }; // The card has done all its work: no question has to wait for it.
  async function build() {
    const fast = gl.getExtension('KHR_parallel_shader_compile'), p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, '#version 300 es\nout vec2 s;void main(){s=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(s*2.-1.,0,1);s.y=1.-s.y;}'], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); prog = p;
    if (fast) while (!over && !gl.getProgramParameter(p, fast.COMPLETION_STATUS_KHR)) await rest(24);
    else { await settled(); await rest(120); }
    if (over) return; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('program' + (window.__MARSHARBEL_QA__ ? gl.getShaderInfoLog(gl.getAttachedShaders(p)[1]) : ''));
    // Every question waits for the card's earlier work: ask before the pictures.
    for (const k of NAMES) at[k] = gl.getUniformLocation(p, k);
    // A card finishes a program only with its first picture, and Safari's page waits for that. So all are drawn aside, and the first is a single point.
    const points = [0, 1, 2, 3, 4, 5].map(i => paint(none(), i)); gl.useProgram(p); ['uBelow', 'uRobe', 'uKinds', 'uBeams', 'uEarth', 'uMoon'].forEach((k, i) => gl.uniform1i(at[k], i));
    sheet(1, 1); gl.viewport(0, 0, 1, 1); tex = points.slice(0, 4); sky = points.slice(4); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); await rest(240);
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
    await built; const fresh = []; for (const [i, img] of all.entries()) { fresh.push(paint(img, i)); await breath(); if (over || mine !== turn) return fresh.forEach(t => gl.deleteTexture(t)); }
    tex.forEach(t => gl.deleteTexture(t)); tex = fresh; side = want;
  }
  async function hang(i, name) { // The Earth (0) and the Moon (1). First the Earth that stands in the page: it is there already.
    const img = await (name ? load(name) : picture(first.currentSrc)); await built; if (over) return; const t = paint(img, 4 + i), tilted = i && gl.getExtension('EXT_texture_filter_anisotropic'); if (tilted) gl.texParameterf(gl.TEXTURE_2D, tilted.TEXTURE_MAX_ANISOTROPY_EXT, 4); gl.deleteTexture(sky[i]); sky[i] = t; await breath();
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
  let W = 0, H = 0, time = 0, place = 1, aim = 1, shown = 0, stand = 0, lie = null;
  // How the window lies over his picture once we have landed.
  function measure() { // Where the title stands under his foot, wherever it is now.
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
    // On the way he grows with the Moon under him.
    lie = fit(shown); const mid = (f.foot[0] + f.foot[1]) / 2, x = (mid - lie[0]) / lie[2], end = (f.sole - lie[1]) / lie[3];
    const [q, , , y, moon, tilt, top, foot, light, glow] = way.at(place, end), [ex, ey, k] = way.earth(place), s = exp(moon - 5.3), low = (f.sole - f.horizon) / lie[3] * s, sink = max(0, tilt) * Math.PI / 180 + Math.atan(low), R = .72 * min(1, a * (tall ? 1 : .62)) * k, yaw = .3 * sin(time * .1), nod = .1 * sin(time * .2), { cos } = Math, z = .0407 * sin(yaw) + .9744 * cos(yaw); // The eye floats around the Earth in a figure of eight: so it never stands still.
    if (place < 1) lie = [mid - x * lie[2] / s, f.sole - y * lie[3] / s, lie[2] / s, lie[3] / s]; if (q > .89) lie[1] = max(0, lie[1]); // near him nobody sees above the beginning of the robe
    gl.uniform2fv(at.uSide ??= gl.getUniformLocation(prog, 'uSide'), f.sides); u('uFit', ...lie); u('uForm', f.top, f.low, f.horizon, f.sole); u('uShape', f.w / f.h, H / w * view.clientWidth / lie[3], fine); u('uHeart', ...f.light);
    u('uFar', ex, ey, R); u('uTurn', yaw, nod); u('uGoal', x, y, exp(moon), sin(min(Math.PI / 2, sink))); u('uWay', a, place * 5.5, smooth((q - .78) / .11), q < .89 ? q < .58 ? 1 : .5 : 0);
    u('uBeam', ex + (.9744 * sin(yaw) - .0407 * cos(yaw)) * .86 * R / a * (rtl && !tall ? -1 : 1), ey + (z * sin(nod) - .2209 * cos(nod)) * .86 * R, top, foot); // Lebanon
    u('uLight', light, glow, smooth((q - .57) / .08), 1 - smooth((q - .86) / .03)); u('uGlow', smooth((q - .7) / .1)); u('uT', time); u('uFlip', rtl && !tall ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }

  let raf = 0, last = 0, seen = false, ready = false, building = false, printing = false, shownFirst = false, over = false, held = false, still = calm.matches;
  let fine = 1, lv = 0, old = 0, cap = 1 / 42, good = 0, nap = 7, sum = 0, n = 0, idle = 0;
  // Where fewer points win no time, the phone saves its battery: the fine picture returns.
  const points = (l, a) => { fine = [1, .71, .5][lv = l]; old = a; good = 0; idle = 1; };
  function judge(a) {
    if (idle) idle--;
    else if (old && a > old * .88 && a < .045) { cap = .045; points(lv - 1, 0); }
    else if (a > cap && lv < 2) points(lv + 1, a);
    else if (old = 0, a > .036 || !lv) good = 0;
    else if (++good > nap) { nap *= 4; points(lv - 1, 0); }
  }
  let moon = false; const has = p => p < .13 || !!side && (p > .89 || moon); // Is there everything that this place needs?
  const may = () => ready && seen && !held && !over && !printing && !still && !document.hidden && !root.classList.contains('sc-menu-open');
  // The picture follows the finger; after a jump it is there at once.
  function step(dt) { const to = way.place, leap = abs(to - aim) > .12, d = to - place; aim = to; place = !dt || leap || abs(d) < 2e-5 ? to : to - clamp(d * exp(-dt / (d > 0 ? .047 : .023)), -.12, .12); time += dt; shown += (where() - shown) * (1 - exp(-dt / .32)); draw(); }
  function frame(now) {
    raf = 0; if (!may()) { last = sum = n = 0; return; }
    const live = has(way.place), gap = last ? (now - last) / 1000 : 0; last = live && now;
    if (live) { sum += min(gap || 1 / 60, .2); if (++n === 45 || sum > .8) { judge(sum / n); n = sum = 0; } step(min(gap, .05)); }
    if (live !== view.classList.contains('is-live')) { view.classList.toggle('is-live', live); way.walk(); } // While a picture is still on its way, the one of the page follows the finger.
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!ready) start(); else if (!raf && may()) { last = 0; raf = requestAnimationFrame(frame); } };
  async function start() {
    if (building || over || still || printing || !seen || !shownFirst || document.hidden) return; building = true;
    try {
      if (getComputedStyle(view).position !== 'sticky' || !card()) return end();
      built = build(); built.catch(() => {}); const earth = /angel-earth/.test(first.currentSrc); if (way.place < .13 && earth) await hang(0); else await Promise.all([dress(), earth || hang(0, 'earth-720')]); if (over) return; // What is needed first comes first.
      const later = Promise.all([dress(), hang(1, 'moon').then(() => { moon = true; })]); if (!has(way.place)) await later; await settled(); if (over) return; measure(); place = aim = way.place; shown = where(); draw(); await settled(); ready = true; wake(); // The first picture is drawn unseen.
      await later; if (!/1200/.test(first.currentSrc)) await hang(0, 'earth-1200').catch(() => {}); // Without the finer Earth the first one stays.
    } catch (e) { if (!over) console.warn('angel', e.message); end(); }
  }
  const off = new AbortController(), hear = (who, what, does) => who?.addEventListener?.(what, does, { passive: true, signal: off.signal });
  const eyes = new IntersectionObserver(l => { seen = l.at(-1).isIntersecting; wake(); }, { rootMargin: '64px' }), ears = new MutationObserver(wake);
  const whole = () => { if (view.classList.contains('is-live')) first.style.opacity = 0; way.still(); }; // no Earth after a live scene
  // Stop: the way closes, and he stands still before the reader, drawn or as the picture of the page.
  const halt = () => { cancelAnimationFrame(raf); raf = 0; if (over) return; way.open(false); place = 1; if (!ready || !side) { view.classList.remove('is-live'); return whole(); } draw(); view.classList.add('is-live'); };
  function end(bye) {
    if (over) return; over = true; if (bye !== true) { way.open(false); whole(); } ready = false; cancelAnimationFrame(raf); raf = 0; off.abort(); eyes.disconnect(); ears.disconnect(); view.classList.remove('is-live');
    if (gl) { [...tex, ...sky, ...(leaf ? [leaf.t] : [])].forEach(t => gl.deleteTexture(t)); tex = []; if (leaf) gl.deleteFramebuffer(leaf.f); if (prog) gl.deleteProgram(prog); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.width = canvas.height = 1; }
  }
  hear(canvas, 'webglcontextlost', end); [net, plain].forEach(x => hear(x, 'change', () => { if (bare()) end(); }));
  hear(calm, 'change', () => { still = calm.matches; if (still) halt(); else { way.open(true); wake(); } });
  hear(document, 'visibilitychange', wake); hear(window, 'pageshow', wake); hear(window, 'pagehide', e => { if (!e.persisted) end(true); });
  hear(window, 'beforeprint', () => { printing = true; }); hear(window, 'afterprint', () => { printing = false; wake(); });
  const again = () => requestAnimationFrame(() => {
    if (!gl || over) return; if (view.clientHeight) measure(); if (sideOf() !== asked) dress().then(() => { if (still && ready) halt(); wake(); }, end); else if (still && ready) halt(); });
  hear(window, 'resize', again); const sizes = new ResizeObserver(again); sizes.observe(view); if (title) sizes.observe(title.firstElementChild);
  eyes.observe(view); ears.observe(root, { attributeFilter: ['class'] }); if (bare()) end(); else if (still) { window.scMotion?.(); way.open(false); whole(); }
  const foot = () => { // Where his foot stands in the window.
    const f = PLATES[side], [x, y, w, h] = lie, l = (f.foot[0] - x) / w, r = (f.foot[1] - x) / w, back = rtl && side === 'wide';
    return { left: (back ? 1 - r : l) * view.clientWidth, right: (back ? 1 - l : r) * view.clientWidth, top: (f.arch - y) / h * view.clientHeight, sole: (f.sole - y) / h * view.clientHeight };
  };
  canvas.scene = { hold(p, t, q = 1) { held = true; shown = p; time = t; place = aim = q; draw(); }, step(dt) { held = true; step(dt); }, free() { held = false; wake(); }, end, where, get state() { return { ready, drawing: !!raf, shown, time, place, fine, W, H, side, over, fit: lie, foot: side && lie ? foot() : null }; } };
  // The first picture is seen already; the page's letters may still be on their way.
  first.decode().catch(() => {}).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { shownFirst = true; wake(); })));
})();
