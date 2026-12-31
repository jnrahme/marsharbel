/* Candles in the rock beside the pages of the homepage. Stone and wax are worked out once; the flames live.
   Source of /vigil-candles.js: node scripts/build-vigil-candles.mjs. Contract: docs/specs/vigil-visual-revamp.md */
(() => {
  // The niches in the rock beside and between the pages wait for the new order of the homepage; one of them will stand close beside the prayer. 1 brings them all back.
  // With 0 the build leaves out what only they need.
  const NICHES = 0;
  const root = document.documentElement, { min, max, abs, sin, cos, exp, sqrt, round } = Math, TILT = .17, FAR = 9, clip = (x,most) => max(-most,min(most,x));

  // x runs inward from the window's edge, y up from the ledge, z to the visitor. Candles: x, z, height, radius.
  // Kinds: 0 a ledge with a niche, 1 a narrow niche, 2 the grotto with the stand; there seed is the number in a row.
  function model(kind, seed, span) {
    let s = 1898+7919*seed;
    const any = (a,b) => a+b*(s = s*16807%2147483647)/2147483647, wide = .22*(seed-1);
    // Three rows on iron, highest in the middle, and in front of them a row on the floor, highest at the sides.
    if (!NICHES || kind > 1) return { box:[-span/2,-.8,span,5.7], rock:[1.9,span,2.6,1.8], nook:[0,wide+.7,.9,-1.7], seed:3, row:seed, wax:Array.from({ length:4*seed },(_,i) => {
      const n = i/seed|0, x = .44*(i%seed)-wide+any(-.06,.12), far = x*x/wide/wide;
      return n > 2 ? [x,any(1.15,.25),any(.12,.2)+.4*far,any(.09,.03)] : [x,.42-.46*n+.02*x*x,(.6+.1*n-.4*far)*any(.6,.6)+(n > 1 && .45*exp(-9*x*x)),any(.05,.03)];
    }) };
    const put = (x,z,h,r) => [x+any(-.03,.06),z,h*any(.75,.4),r*any(.9,.2)];
    return kind ? { box:[0,-.95,1.36,3.2], rock:[.45,1.42,1.42,.82], nook:[.55,.45,1,-.55], seed, row:0, wax:[put(.36,-.1,1,.12),put(.75,.1,.6,.12),put(.52,.33,.3,.12)] }
      : { box:[0,-.95,2.9,3.2], rock:[.45,2.6,1.42,.82], nook:[1.12,any(.9,.1),any(.5,.3),-.7], seed, row:0, wax:[0,1,2,3,4].map(i => put(.42+.33*i,(i+seed)%2 ? -.18 : .16,(i+seed)%2 ? .92 : .46,.135)) };
  }
  // On the stand the rails rise toward the back, and eight lights stand for all of its flames.
  const base = (m,z) => m.row && max(0,.88-.91*z), share = (row,i) => row ? i%row/row*8|0 : i;

  // The camera of the stone, for the flames that stand on it: x, y, size, nearness.
  function project(m,x,y,z) {
    const [l,b,w,h] = m.box, n = y-b-h/2, d = z*cos(TILT)+n*sin(TILT), k = FAR/(FAR-d);
    return [(x-l-w/2)*k+w/2,h/2-(n*cos(TILT)-z*sin(TILT))*k,k,d];
  }

  // All values reach the shaders in one list, u, four at a time.
  // carve: 0 left, bottom, sharpness, candles in a row; 1 middle, count, seed; 2 rock; 3 nook; 4 to 11 lights; from 12 candles.
  // show: 0 canvas, how far it has appeared, dusk; 1 and 2 the pages beside it; 3 place; 4 side, tilt; 5 and 6 lights; from 7 flames.
  // flame: 0 canvas, clock, kind; 1 and 2 pages; from 3 two for each flame.
  const common = `#version 300 es
precision highp float;
uniform vec4 u[150];
uniform sampler2D s[5];
const vec3 ivory=vec3(255,247,227)/255.;
const vec3 gold=vec3(211,178,110)/255.;
const vec3 haze=vec3(221,208,189)/255.;
const vec3 taupe=vec3(169,138,102)/255.;
const vec3 amber=vec3(112,84,39)/255.;
const vec3 wood=vec3(71,51,37)/255.;
const vec3 night=vec3(18,14,11)/255.;
const vec3 dusk=vec3(28,21,14)/255.;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float hill(float x){return exp2(-x*x);}
float N(vec3 p){
  p+=p.yzx*.4; // A slant, so that its grid never shows.
  vec3 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 n=textureLod(s[0],(i.xy+f.xy+vec2(37.,17.)*i.z+.5)/256.,0.).rg;
  return mix(n.x,n.y,f.z)-.5;
}
float box(vec3 p,vec3 b,float r){p=abs(p)-b+r;return length(max(p,0.))+min(max(p.x,max(p.y,p.z)),0.)-r;}
float card(vec2 p,vec4 a){p=abs(p-(a.xy+a.zw)*.5)-(a.zw-a.xy)*.5+28.;return length(max(p,0.))+min(max(p.x,p.y),0.)-28.;}
// How far from the two pages beside it a point lies. Below zero it is on a page.
float page(vec2 p){
  return min(card(p,u[1]),card(p,u[2]));
}
`;
  const corner = `out vec2 uv,at;
flat out vec4 mind,foot;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
`, set = `gl_Position=vec4((at/u[0].xy*2.-1.)*vec2(1.,-1.),0.,1.);}`;

  // Stone, wax and iron. The light of every flame is kept apart from the light of day.
  const carve = `
layout(location=0) out vec4 day;
layout(location=1) out vec4 own;
layout(location=2) out vec4 near;
layout(location=3) out vec4 far;
int who;
bool rows; // The grotto with its rows of candles.
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
float foot(vec4 c){return rows?max(0.,.88-.91*c.y):0.;}
vec4 candle(int i,float x){
  who=i;
  if(rows){int n=int(u[0].w);who=i*n+clamp(int(x/.44+u[0].w*.5),0,n-1);}
  return u[12+who];
}
float wax(vec3 p,out float wick){
  float best=9.;
  int me=0;
  wick=9.;
  for(int i=0;i<int(u[1].z);i++){
    vec4 c=candle(i,p.x);
    vec3 q=p-vec3(c.x,foot(c),c.y);
    float r=c.w,h=c.z,l=length(q.xz),d=max(l-r-.1,max(q.y-h-.12,-q.y-.05));
    if(d<.15){
      vec3 way=vec3(q.xz/max(l,.001)*1.5,float(who)*7.31);
      float wave=N(way+3.),stop=q.y-h*(.3-.9*N(way+8.));
      // Wax ran over the rim and stopped halfway down.
      d=l-r*(1.+.07*N(vec3(q.y*2.6,way.xy)))-.05*exp2(-q.y*17.)*(1.+wave)-.035*ss(.04,.24,N(way*1.6))*(ss(-.05,.05,stop)+.8*hill(stop*15.));
      d=smax(d,q.y-h-.07*wave,.05);
      d=max(smax(d,r*.84-length(vec3(q.x,(q.y-h-.02)*1.25,q.z)),.03),-q.y-.02);
      d=min(d,max(l-r*.8,abs(q.y-h+.09)-.03));
      // Thin, slightly curved charred wick rising out of the wax cup.
      float wt=clamp(q.y-h+.06,0.,.135);
      q.xz-=vec2(sin(float(who)*4.7),cos(float(who)*3.1))*wt*wt*3.2;
      q.y-=clamp(q.y,h-.08,h+.072);
      wick=min(wick,length(q)-.0068);
    }
    if(d<best){best=d;me=who;}
  }
  who=me;
  return best*.8;
}
float rock(vec3 p){
  // Beds of limestone, split and worn by the weather. They narrow below the ledge.
  float k=rows?.6:1.,y=k*(p.y*3.1+2.6*N(p*k*.9+3.)),f=abs(fract(y)-.5);
  float rough=.5*N(p*1.15+u[1].w*31.+4.)+.22*N(vec3(p.xz*.9,floor(y)*5.3))+k*(.4*abs(N(p*2.3))+.2*abs(N(p*5.+5.))+.05*N(p*13.)+.025*N(p*31.))-.1*hill((.5-f)*9.)*sat(.35+2.*N(p*1.9+8.))-.08;
  vec3 q=p-vec3(-.2,u[2].x,.4-u[2].w);
  if(!rows)q.x+=4.4*sq(max(0.,-.25-p.y))+.45*sq(max(0.,p.y-1.1));
  float d=box(q,u[2].yzw,.4)-rough;
  vec2 a=p.xy-u[3].xz+.2*vec2(N(p*1.9+7.),N(p*1.9+17.));
  if(a.y>0.)a.x=length(a*vec2(1.,rows?u[3].y/2.4:.95));
  d=smax(d,-max(max(abs(a.x)-u[3].y,-p.y-.01),u[3].w-p.z)+.12*N(p*5.)+.05*N(p*13.),.1);
  // The ledge, or the floor of the grotto.
  return .6*min(d,(rows?p.y+.03:box(p-vec3(u[3].x,-.19,.1),vec3(u[3].y+.18,.19,.62),.05))-.12*N(p*1.9+8.)-.06*N(p*5.)-.03*N(p*13.)-.02*N(p*31.));
}
// Three bent rails of wrought iron on posts, with a pan for every candle.
float iron(vec3 p){
  float d=9.;
  if(rows)for(int i=0;i<3;i++){
    vec4 c=candle(i,p.x);
    float e=abs(p.x)-u[3].y+.5;
    d=min(d,max(length(p.xz-c.xy)-.12,abs(p.y-foot(c)+.02)-.01));
    c.y+=.02*(p.x*p.x-c.x*c.x);
    vec2 q=vec2(p.y-foot(c)+.06,p.z-c.y);
    d=min(d,min(length(q)-.018+max(0.,e),max(length(vec2(e,q.y))-.018,q.x)));
  }
  return d;
}
float whole(vec3 p){float w,d=wax(p,w);return min(min(d,w),min(rock(p),iron(p)));}
void main(){
  float C=cos(${TILT}),S=sin(${TILT}),R=${FAR}.;
  day=own=near=far=u[0]*0.;
  own.r=.5;
  rows=u[0].w>0.;
  for(int k=0;k<4;k++){
    vec2 e=(gl_FragCoord.xy+(vec2(k&1,k>>1)-.5)*mat2(.5,.35,-.35,.5))/u[0].z+u[0].xy-u[1].xy;
    vec3 eye=vec3(u[1].x,u[1].y+S*R,C*R),ray=normalize(vec3(e.x,e.y*C-R*S,-e.y*S-R*C)),p,n=p*0.;
    float t=R-2.,d=1.,wick,a,stone,open=1.,high,ahead,glow=0.;
    for(int i=0;i<110&&d>.0016&&p.z>-2.6;i++){
      p=eye+ray*t;
      t+=d=whole(p);
    }
    if(d>.012)continue;
    for(int i=0;i<4;i++){
      vec3 e=vec3(i&1,i>>1,i%3<1)*2.-1.;
      n+=e*whole(p+e*.006);
    }
    n=normalize(n);
    a=wax(p,wick);
    int me=who;
    stone=rock(p);
    bool metal=iron(p)<min(stone,a),waxen=!metal&&a<min(stone,wick),burnt=wick<min(stone,a);
    for(int i=1;i<5;i++){
      float h=.033*float(i*i);
      open-=.9*exp2(-float(i))*max(0.,1.-whole(p+n*h)/h);
    }
    open=sat(open);
    float dirt=.5+.8*N(p*3.+3.*N(p*2.3))+.5*N(p*13.)+.5*N(p*31.);
    vec4 lit[2]=vec4[](p.xxxx*0.,p.xxxx*0.);
    // The sky from above, the sky in front, and then the flames.
    for(int i=0;i<10;i++){
      vec4 l=i<2?vec4(p+(i<1?vec3(.6,1.8,1.32):vec3(.24,.6,2.4)),1.):u[2+i];
      if(waxen&&!rows&&me==i-2)continue;
      l.xyz-=p;
      float m=length(l.xyz),c=dot(n,l.xyz)/m,t=.03,clear=1.,light=sat(mix(c,1.,waxen?.35:.06))*l.w/(.035+.4*l.w+m*m*1.6);
      if(i>1&&light<.01)continue;
      for(int j=0;j<22&&clear>0.&&t<m-.1;j++){
        float d=whole(p+n*.01+l.xyz*t/m);
        clear=min(clear,.5+.5*d*(i<2?2.2:7.)/t);
        t+=clamp(d,.025,.3);
      }
      clear=ss(0.,1.,clear);
      if(i<1)high=clear;
      else if(i<2)ahead=clear*clear*(.1+.9*high);
      else{
        light*=waxen?.06+.18*clear:clear*(metal?.3:(.5+.5*dirt)*(.4+.6*open));
        light/=1.+light;
        lit[(i-2)/4][(i-2)&3]=light;
      }
    }
    // The honey limestone of the cave, in the light of the sky and of the clouds around it; warm brown where the sky does not reach.
    float bright=open*(.03+.6*sat(.5+.5*n.y)*high*high+.35*sat(n.z)*ahead+.35*sat(.35-n.y)*ahead*ahead+.4*sat(.4-n.y)*sat(-p.y*2.-.6))*(rows?.45+.5*N(p*.8):1.);
    if(!rows)bright=bright*1.15+(.03+.2*sat(1.-n.z))*open*ss(-.6,.3,p.z);
    vec3 tone=mix(mix(rows?night:wood*.8,wood,sat(bright*4.)),mix(wood,gold,.5),ss(.1,.3,bright));
    bright*=.55+.85*dirt;
    tone=mix(tone,mix(taupe,gold,.6),ss(.16,.45,bright));
    tone=mix(tone,mix(gold,ivory,.55),ss(.4,.9,bright));
    if(rows)tone=mix(tone,wood*.55,ss(.75,1.6,p.z));
    if(metal||burnt)tone=night;
    if(waxen){
      vec4 c=u[12+me];
      float down=max(0.,c.z+foot(c)-p.y);
      // Warm unbleached beeswax even when unlit; honey light sinks into the rim when burning.
      tone=mix(mix(wood,mix(taupe,gold,.42),sat(bright*3.5)),mix(gold,ivory,.64),ss(.06,.72,bright));
      // Light sinks into the wax and fades on its way down.
      glow=((.4*exp2(-down*3./(.3+.6*c.z))+.8*exp2(-down*9.))*(.25+.75*sat(n.z))+sat(n.y)*ss(1.05,.3,length(p.xz-c.xy)/c.w))*(.4+.6*open);
      own.b=float(me+1)/255.;
    }
    day+=vec4(tone,1.)*.25;
    own.rg+=vec2(.25*((p.y-u[1].y)*S+p.z*C),glow/(1.+glow))*.25;
    near+=lit[0];
    far+=lit[1];
  }
  near=sqrt(near*.25);
  far=sqrt(far*.25);
}`;

  const spot = `uv=.5+.5*c;
  at=u[3].xy+vec2(.5+.5*c.x*u[4].x,.5-.5*c.y)*u[3].zw;`;
  const show = `
in vec2 uv,at;
out vec4 color;
void main(){
  // Near things move more than far ones: on a ledge the first layer of depth that the eye meets is drawn.
  vec2 q=uv;
  for(float i=1.;i>0.&&u[4].y!=0.;i-=.04){
    float d=texture(s[2],q).r;
    q.y=uv.y-u[4].y*(max(i,d)-.5);
    if(d>i)break;
  }
  vec4 a=texture(s[1],q),b=texture(s[2],q),l=texture(s[3],q),m=texture(s[4],q);
  int id=int(texelFetch(s[2],ivec2(q*vec2(textureSize(s[2],0))),0).b*255.+.5)-1;
  float glow=id<0?0.:b.g/(1.001-b.g)*u[7+id/4][id&3];
  l*=l;m*=m;
  float light=dot(l/(1.001-l),u[5])+dot(m/(1.001-m),u[6]);
  // One warm light: amber where it is weak, then gold, and ivory where it is strong. The day grows dim beside it.
  float x=1.-exp(-glow*1.7-light*1.9);
  vec3 w=mix(gold*gold*gold*1.2*ss(0.,.4,x),gold*(.4+.7*gold)*1.1,ss(.2,.7,x)),c=a.rgb*mix(ivory/ivory,wood*(.5+gold),u[0].w);
  w=mix(w,ivory,ss(.7,1.,x));
  color=vec4(c+w*(a.a-c),a.a);
  // Clouds drift around the foot of a ledge. The rock of the grotto comes out of the dusk, and its floor runs cleanly to the wet edge of the pool.
  float t=u[4].z,fog=ss(-.1,.6,N(vec3(at*.008,t*.05))+.5*N(vec3(at*.02,t*.08))+.25*N(vec3(at*.05,t*.12))+.4-sq(uv.y*6.-.8))*ss(1.,.7,uv.x);
  if(u[4].w!=0.)color.rgb=mix(color.rgb,dusk*a.a,ss(.66,.98,uv.y));
  else color=mix(color,vec4(mix(haze,ivory,.4+fog*.6),1.),fog*.9)*ss(0.,.1,uv.y);
  color*=u[0].z*sat(.5+page(at));
}`;

  // Kinds: 0 the glow in the air, 1 the flame, 2 the smoke, 3 a mote of light that rises. mind: lean, light, spark, height or age of the smoke.
  const burn = `int kind=int(u[0].w);
  foot=u[3+2*gl_InstanceID];
  mind=u[4+2*gl_InstanceID];
  uv=kind<1?c*3.4:kind<2?vec2(c.x*.95,.62-.92*c.y):vec2(c.x,2.28-2.52*c.y);
  at=foot.xy+(kind<1?uv-vec2(0.,.45):vec2(uv.x,-uv.y))*foot.z;
  if(kind>2){
    mind.w=fract(u[0].z*.06+foot.w*.37);
    uv=c;
    at=foot.xy+(vec2(.6*sin(foot.w+7.*mind.w),-.5-3.5*mind.w)+c*.07)*foot.z;
  }`;
  const flame = `
in vec2 uv,at;
flat in vec4 mind,foot;
out vec4 color;
void main(){
  float light=mind.y,x=uv.x,y=uv.y,t=u[0].z,d=page(at),a=mind.w;
  if(u[0].w<.5){
    float r=length(uv);
    a=(.3*exp2(-2.*r)+.4*hill(3.*r))*light*sq(sat(1.-r/3.4));
    // A flame is born with a round flash that is gone at once.
    a+=mind.z*exp2(-9.*length(uv-vec2(0.,.4)));
    a+=(textureLod(s[0],gl_FragCoord.xy/256.,0.).r-.5)*.01*step(.01,a);
    // On a page only a thin edge is warmed. No word stands there.
    if(d<0.)a=.3*light*exp2(-r)*sat(1.-r/3.4)*sq(sat(1.+d/19.));
    color=vec4(mix(gold*gold,gold,exp2(-2.*r)),.2)*a;
    return;
  }
  if(u[0].w<1.5){
    x-=mind.x*y*y*.8+(N(vec3(foot.w,y*1.5-t*2.3,t*.4))+.4*N(vec3(foot.w,y*4.-t*5.,t)))*.17*sat(y)*(1.+abs(mind.x));
    y/=(.55+.45*light)*a;
    // A drop: narrow at the wick, widest at a quarter, drawn out to a soft tip.
    float r=abs(x)/max(.001,.24*pow(sat((y+.1)*2.6),.5)*pow(sat(1.-y),.8)*(.7+.3*light)/sqrt(a));
    // Around the wick lies vapour that does not burn yet. Low stubs burn lower and deeper amber-red.
    float stub=ss(1.02,.72,a);
    float heat=ss(1.1,.5-.5*sat(y),r)*ss(-.12,.34,y)*ss(1.06,.4,y)*(1.-.8*hill(x*13.)*hill((y-.08)*5.))*min(1.,light*1.4);
    vec3 c=mix(gold*gold*gold*(1.6+.55*stub),mix(gold*1.1,amber*1.55,stub*.52),ss(.1,.42,heat));
    c=mix(c,mix(ivory,gold*1.15,stub*.48),ss(.3,.65,heat));
    color=vec4(mix(c,c/c,ss(.6+.16*stub,.86+.08*stub,heat)),ss(0.,.5,heat))*sq(ss(0.,.45,heat))*sat(d*.2);
    return;
  }
  if(u[0].w>2.5){
    color=vec4(gold,.5)*hill(2.*length(uv))*light*4.*a*(1.-a)*sat(d*.2);
    return;
  }
  // A glowing copper-amber ember cools at the wick tip while a thin thread of warm smoke rises and dissolves.
  vec2 ep=vec2(x,(y-.04)*1.3);
  float ed=dot(ep,ep),em=(exp(-ed*46.)+.28*exp(-ed*11.))*exp(-a*1.35)*(.78+.22*sin(t*13.+foot.w))*step(.001,a)*ss(2.2,1.1,a);
  vec3 emCol=mix(amber*2.15,gold*1.85,exp(-a*1.9))*em;
  y/=4.8;
  x-=N(vec3(foot.w,y*6.-t*.9,t*.2))*ss(0.,.5,y)+mind.x*y*.5;
  t=1.-exp2(-a);
  float sm=hill(x/(.01+.08*y*y+.02*a*y))*ss(t,t*.6,y)*ss(0.,.05,y-.4*max(0.,a-1.))*sat(2.-a*.62)*sat(1.-y)*.52*step(.001,a);
  color=vec4(haze*sm+emCol,sm+min(1.,em*.85))*sat(d*.2);
}`;

  // Still dark pool in front of the grotto: uneven wet limestone shoreline, wave physics, live mirror & broken flame columns.
  // u[0]: canvasW, canvasH, clock, seen; u[1]: gx, gy, unit, span; u[2]: h, poolUnits, row, adapt;
  // u[3]: swell, sPhase, swellDir, litFrac; u[4]: topPx, botPx, midY, dusk;
  // u[5..12]: 8 ripple rings (rx, rz, birth, signedStrength); u[13..80]: 4*row live candles (cx, cy, cz, radiance).
  const waterVert = `uv=.5+.5*c;
  at=vec2(u[1].x+uv.x*u[1].w*u[1].z,mix(u[4].y,u[4].x,uv.y));`;
  const waterFrag = `
in vec2 uv,at;
out vec4 color;
float shoreZ(float x){
  // Jagged natural limestone shoreline staying inside the real raymarched floor: coves curl near candles, wet stone lobes jut forward.
  float edge=abs(x)/max(1.5,u[1].w*.5);
  float cove=.14*sin(x*.68+.65)+.095*cos(x*1.38-1.05)+.05*sin(x*2.4+.3);
  float rock=.11*N(vec3(x*.75,2.3,1.1))+.07*N(vec3(x*2.4,5.7,3.4))+.04*N(vec3(x*6.2,1.4,8.2))+.018*N(vec3(x*16.,4.1,2.7));
  float bank=.14*ss(.58,1.,edge);
  return clamp(1.64+cove+rock+bank,1.42,1.91);
}
void addW(vec2 p,vec2 d,float k,float ph,float e,inout vec2 g,inout float h,inout float c){
  float q=dot(p,d)*k+ph,sq0=sin(q);
  h+=e*sq0;
  c+=max(0.,e*k*k*sq0);
  g+=d*(e*k*cos(q));
}
void waveSum(vec2 p,float t,out vec2 grad,out float h,out float splash,out float curv){
  grad=vec2(0.);h=0.;splash=0.;curv=0.;
  // Subtle subterranean breathing when still: quiet near-mirror with living tremor.
  float z0=0.;
  addW(p,vec2(.14,.99),3.9,-t*.95,.0016,grad,h,z0);
  addW(p,vec2(-.31,.951),6.5,t*1.28,.00095,grad,h,z0);
  addW(p,vec2(.52,.854),10.2,-t*1.65,.00048,grad,h,z0);
  // Scroll-driven slow swells across the pool, settling cleanly in ~2 seconds.
  float sw=u[3].x;
  if(sw>.002){
    float sp=u[3].y*u[3].z;
    addW(p,vec2(.11,.994),3.4,-sp,.0098*sw,grad,h,curv);
    addW(p,vec2(-.27,.963),5.2,-sp*1.26+1.7,.0072*sw,grad,h,curv);
    addW(p,vec2(.42,.908),7.9,-sp*1.59+3.1,.0040*sw,grad,h,curv);
    addW(p,vec2(-.54,.842),12.2,-sp*2.02+.9,.0019*sw,grad,h,curv);
  }
  // Finger, mouse and cave-drop rings: dispersive wave packets settling within ~2 seconds.
  int rN=int(u[4].w+.5);
  for(int i=0;i<8;i++){
    if(i>=rN)break;
    vec4 rg=u[5+i];
    float str=abs(rg.w),age=t-rg.z;
    if(str<.001||age<=0.||age>2.55)continue;
    vec2 dp=p-rg.xy;
    float r2=dot(dp,dp);
    if(r2>14.)continue;
    bool drop=rg.w<0.;
    if(drop&&age<.20)splash+=exp(-r2*480.)*(1.-age/.20)*str;
    float r=sqrt(r2+.0005),cg=drop?.88:1.05,cp=drop?1.34:1.52,k=drop?22.5:16.5;
    float w=(drop?.11:.16)+.15*age,z=(r-cg*age)/w;
    if(abs(z)<3.1){
      float env=exp(-z*z),damp=str*ss(0.,.06,age)*exp(-age*1.52)*inversesqrt(1.+r*3.4);
      float ph=k*(r-cp*age),cph=cos(ph),sph=sin(ph),amp=(drop?.0072:.0088)*damp*env;
      h+=amp*cph;
      curv+=max(0.,amp*k*k*cph);
      grad+=(dp/r)*(amp*(-2.*z/w*cph-k*sph));
    }
  }
  // Coherent fine capillary ripples on active wave crests (single glints, never noisy film grain).
  float en=.22+.78*sat(length(grad)*7.5);
  addW(p,vec2(.28,.96),23.,-t*2.5,.00042*en,grad,h,curv);
  addW(p,vec2(-.44,.898),31.,t*3.1,.00028*en,grad,h,curv);
  grad/=1.+length(grad)*3.4;
}
void main(){
  float C=cos(${TILT}),S=sin(${TILT}),Rfar=${FAR}.;
  vec2 exy=vec2((at.x-u[1].x)/u[1].z-u[1].w*.5,(u[1].y+u[2].x*.5*u[1].z-at.y)/u[1].z);
  vec3 eye=vec3(0.,u[4].z+S*Rfar,C*Rfar);
  vec3 ray=normalize(vec3(exy.x,exy.y*C-Rfar*S,-exy.y*S-Rfar*C));
  vec3 wp=eye+ray*(-eye.y/min(-.05,ray.y));
  // Only evaluate multi-octave jagged shoreline noise near the bank (saves 4 texture fetches across 70% of pool!).
  float shore=wp.z<2.2?shoreZ(wp.x):1.64,t=u[0].z;
  vec2 grad;float wh,splash,curv;
  waveSum(wp.xz,t,grad,wh,splash,curv);
  float dist=wp.z-(shore-wh*2.6);
  float inW=ss(-.009,.024,dist);
  float poolPx=max(1.,u[2].y*u[1].z);
  float footFade=ss(0.,.30,(u[4].y-at.y)/poolPx);
  grad*=ss(0.,.22,footFade);
  vec3 V=-ray,wn=normalize(vec3(-grad.x,1.,-grad.y));
  // Real raymarched floor darkens organically near the uneven waterline and catches a crisp damp stone sheen.
  vec2 guv=vec2(exy.x/u[1].w+.5,exy.y/u[2].x+.5);
  float wetAlpha=0.;vec3 wetCol=night*0.;
  if(inW<.999&&guv.y>.002&&guv.y<.998){
    int id=int(texelFetch(s[2],ivec2(guv*vec2(textureSize(s[2],0))),0).b*255.+.5)-1;
    if(id<0){
      float n1=N(vec3(wp.x*2.4,1.3,wp.z*2.7)),n2=N(vec3(wp.x*9.,4.1,wp.z*9.)),n3=N(vec3(wp.x*22.,2.9,wp.z*22.));
      float wick=.36+.26*n1+.12*n2;
      float wet=ss(-wick,-.002,dist);
      if(wet>.001){
        vec3 rockGlow=textureLod(s[1],clamp(guv+vec2(0.,.05),vec2(.01),vec2(.99)),2.0).rgb;
        vec3 rn=normalize(vec3((n2+.5*n3)*.6,1.,(N(vec3(wp.x*9.+3.,4.1,wp.z*9.))+.5*N(vec3(wp.x*22.+5.,2.9,wp.z*22.)))*.6));
        float rSpec=pow(sat(dot(rn,normalize(V+vec3(0.,.5,-.86+t*0.)))),22.);
        wetAlpha=.72*wet;
        wetCol=rockGlow*wet*wet*(.12+.72*rSpec)*mix(amber,ivory,.48);
      }
    }
  }
  if(inW<.001){
    color=vec4(wetCol,wetAlpha)*u[0].w;
    return;
  }
  // True 3D reflection of the live grotto (glowing arch, luminous wax, live flickering flames).
  vec3 R=reflect(ray,wn);
  float trough=ss(-.04,.07,R.y);
  R.y=max(.015,R.y);
  float denom=min(-.18,R.z+.44*R.y);
  float tHit=max(.02,(1.48-wp.z)/denom);
  vec3 hit=wp+R*tHit;
  float hy=hit.y-u[4].z,hd=hit.z*C+hy*S,hk=Rfar/max(1.,Rfar-hd);
  vec2 ruv=vec2(hit.x*hk/u[1].w+.5,((hy*C-hit.z*S)*hk+u[2].x*.5)/u[2].x);
  float inB=ss(0.,.035,ruv.x)*ss(1.,.965,ruv.x)*ss(0.,.02,ruv.y)*ss(1.,.96,ruv.y);
  float far=sat(dist/2.6),rough=length(grad);
  // Sharp mirror near the shore when still; wider and softer toward the eye and on waves (3 fast hardware-mipmapped taps).
  float lod=.08+far*1.32+min(1.6,rough*11.);
  float spread=.003+.024*far+min(.055,rough*.38);
  vec2 dxy=vec2(.002*far+rough*.028,spread);
  vec3 r0=textureLod(s[1],clamp(ruv,vec2(.005),vec2(.995)),lod).rgb;
  vec3 r1=textureLod(s[1],clamp(ruv+dxy,vec2(.005),vec2(.995)),lod+.6).rgb;
  vec3 rSoft=textureLod(s[1],clamp(ruv-dxy*.5,vec2(.005),vec2(.995)),lod+2.2).rgb;
  vec3 refl=r0*.64+r1*.24+rSoft*.16;
  // Subdue flat unlit daylight wax on black water so lit flames & warm glow own the mirror (especially candle #1 alone!).
  float rLum=max(refl.r,max(refl.g,refl.b));
  float warmness=sat((refl.r-refl.b)*2.9);
  refl*=mix(.34,1.65,pow(rLum,1.35))*mix(.07+.93*warmness,1.,ss(.03,.42,u[3].w))*inB*trough;
  // Physical Fresnel fading smoothly with steeper viewing angle toward the eye.
  float fres=pow(.032+.968*pow(sat(1.-sat(dot(V,wn))),3.8),.45)*mix(1.,.5,far*far);
  vec3 tint=mix(amber*1.38,gold*1.15,.56);
  // Crisp dark stone-shadow rim right along the water meniscus.
  float meniscus=ss(0.,.09,dist);
  vec3 hdr=refl*tint*fres*(.72+.35*meniscus);
  // Live 3D broken amber reflection columns & single fine-crest glints from the 8 straddling candles (2 X-cols x 4 rows).
  int rowI=int(u[2].z+.5);
  float rowF=float(rowI),adapt=u[2].w,solo=ss(.10,.015,u[3].w);
  vec3 colSum=night*0.;
  if(u[3].w>.001)for(int n=0;n<4;n++){
    float zRow=n>2?1.27:.42-.46*float(n);
    float cxA=wp.x*(eye.z-zRow)/max(.5,eye.z-wp.z);
    int c0=clamp(int(floor(cxA/.44+rowF*.5-.5)),0,rowI-1);
    for(int dc=0;dc<2;dc++){
      int ci=c0+dc;
      if(ci>=rowI)break;
      vec4 fc=u[13+n*rowI+ci];
      if(fc.w<.004||abs(fc.x-cxA)>.68)continue;
      vec3 toL=fc.xyz-wp;
      float d2=dot(toL,toL),invD=inversesqrt(d2);
      vec3 L=toL*invD,H=normalize(V+L);
      vec2 need=-H.xz/max(.08,H.y);
      float ex=grad.x*1.15-need.x;
      float calmFactor=ss(.006,.07,rough);
      float ez=grad.y*2.65-need.y*mix(.66,.46,calmFactor);
      float sigX=(.032+.034*far)*invD+.0065+rough*.045;
      float sigZ=(.078+.062*far)*invD+.016+rough*.055;
      // Rich broken horizontal fire ribbons along wave slopes + long trembling vertical amber pillar.
      float ribbon=exp(-sq(ex/sigX)-sq(ez/sigZ));
      float pillar=exp(-sq(ex/(sigX*1.65))-sq(ez/(sigZ*(3.7+2.6*solo))))*(.44+.56*ss(-.025,.035,grad.y));
      // Fine moving wave crests catch single pinpoint ivory-gold glints.
      float sigG=.011+.006*far;
      float glint=exp(-sq(ex/sigG)-sq((grad.y*2.2-need.y*.54)/(sigG*1.4)))*ss(.011,.06,rough)*ss(.025,.24,curv)*ss(.03,.25,far);
      // Front-row flames near the water give longer, brighter columns; lone center flame blazes dramatically on black water.
      float prox=1./(.52+.065*d2)*mix(1.,.66,sat((fc.y-.45)/2.1));
      float p=fc.w*prox*fres*adapt*(1.+1.15*solo);
      colSum+=(amber*gold*(pillar*1.45)+gold*(ribbon*1.12)+ivory*(ribbon*ribbon*.56+glint*2.55))*p;
    }
  }
  hdr+=colSum*meniscus;
  // Ephemeral droplet splash crown glint at the exact impact point of a falling cave drop.
  hdr+=mix(gold,ivory,.7)*splash*.85*meniscus;
  vec3 waterCol=night+(ivory/ivory-exp(-hdr*footFade))*(ivory/ivory-night);
  vec3 outRgb=mix(wetCol,waterCol,inW);
  float outA=mix(wetAlpha,1.,inW);
  color=vec4(outRgb,outA)*u[0].w;
}`;

  function engine(canvas) {
    // vigil.js asks for candles only where the living sky runs, so the graphics card is a real one.
    const gl = canvas.getContext('webgl2',{ antialias:false, depth:false }), knows = gl && gl.getExtension('KHR_parallel_shader_compile');
    if (!gl || !knows && !window.scVigil3D.quick) return null;
    const baked = {}, four = [1,2,3,4], room = gl.createFramebuffer(), reflFbo = gl.createFramebuffer(), buf = new Float32Array(600);
    let size = [], reflTex = null, rw = 0, rh = 0, asked;
    const programs = [
      [corner+`gl_Position=vec4(c,0.,1.);}`,carve],
      [corner+spot+set,show],
      [corner+burn+set,flame],
      [corner+waterVert+set,waterFrag]
    ].map(sources => {
      const program = gl.createProgram();
      sources.forEach((source,i) => {
        const shader = gl.createShader(35633-i);
        gl.shaderSource(shader,common+source);
        gl.compileShader(shader);
        gl.attachShader(program,shader);
      });
      gl.linkProgram(program);
      return program;
    });
    // Firefox cannot say when a program is ready. There a fence stands behind what is new for the card.
    const fence = () => { asked = gl.fenceSync(37143,0); gl.flush(); }, busy = () => gl.getSyncParameter(asked,37140) === 37144;
    if (!knows) fence();
    function hang(sheet,i) { gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,sheet); }
    function sheet(i,w,h,data) {
      const made = gl.createTexture(), wrap = data ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      hang(made,i);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
      return made;
    }
    // Neighbouring slices of the noise lie in two channels, so that one look is enough.
    const grain = new Uint8Array(262144);
    let s = 1898;
    for (let i = 0; i < 65536; i++) grain[4*i] = 256*(s = s*16807%2147483647)/2147483647;
    for (let i = 0; i < 65536; i++) grain[4*i+1] = grain[4*((i+37&255)+(i+4352&65280))];
    sheet(0,256,256,grain);

    function run(program,values,count) {
      buf.fill(0);
      buf.set(values);
      gl.useProgram(program);
      gl.uniform4fv(program.at,buf);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
    }
    function ensureRefl(W,H) {
      if (reflTex && W === rw && H === rh) return;
      if (reflTex) gl.deleteTexture(reflTex);
      rw = W; rh = H;
      reflTex = gl.createTexture();
      hang(reflTex,1);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,reflFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,36064,gl.TEXTURE_2D,reflTex,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    return {
      baked, fence, busy:!knows && busy,
      // False while the driver is still compiling; throws if the scene cannot run.
      ready() {
        if (knows && programs.some(p => !gl.getProgramParameter(p,37297))) return;
        programs.forEach((p,n) => {
          gl.useProgram(p);
          p.at = gl.getUniformLocation(p,'u');
          gl.uniform1iv(gl.getUniformLocation(p,'s'),[0,1,2,3,4].map(i => n && i)); // The first one draws into the others.
        });
        if (gl.getError()) throw 0;
        return true;
      },
      // The bar of a phone comes and goes. A canvas that is given the same size again would flash.
      resize(...now) { if (now.join() !== size.join()) { size = now; canvas.width = now[0]*now[2]; canvas.height = now[1]*now[2]; } },
      // Works out a strip of one group, so that nothing stutters. A small soft picture comes first, so that nobody waits before an empty place; then the fine one.
      bake({ key, shape, sharp },piece) {
        const { wax, row } = shape, [l,b,w,h] = shape.box;
        let made = baked[key];
        if (!made) {
          // On the stand, neighbours share one light.
          const lamps = new Array(32).fill(0), some = [];
          wax.forEach((c,i) => (some[share(row,i)] = some[share(row,i)] || []).push(c));
          some.forEach((list,i) => list.forEach(([x,z,h]) => [x,base(shape,z)+h+.17,z+(row && .6-i%2*1.6),row ? row/21 : .17].forEach((v,k) => { lamps[4*i+k] += v/list.length; })));
          made = baked[key] = { at:0, done:0, values:[l,b,0,row, l+w/2,b+h/2,row ? 4 : wax.length,shape.seed, ...shape.rock, ...shape.nook, ...lamps, ...wax.flat()] };
        }
        const fine = made.values[2] = made.done ? sharp : sharp*.3, W = round(w*fine), H = round(h*fine), high = max(4,round(piece/W));
        made.next = made.next || four.map(i => sheet(i,W,H,null));
        gl.bindFramebuffer(gl.FRAMEBUFFER,room);
        gl.drawBuffers(four.map(i => { gl.framebufferTexture2D(gl.FRAMEBUFFER,36063+i,gl.TEXTURE_2D,made.next[i-1],0); return 36063+i; }));
        gl.viewport(0,made.at,W,high);
        gl.disable(gl.BLEND);
        run(programs[0],made.values,1);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        if ((made.at += high) < H) return;
        made.old = made.sheets;
        made.sheets = made.next;
        made.next = null;
        made.at = 0;
        made.fresh = made.done++ ? 0 : 1; // The fine picture comes over the small one little by little.
      },
      drop(key) {
        const { old, sheets, next } = baked[key];
        [old,sheets,next].flat().forEach(t => gl.deleteTexture(t));
        delete baked[key];
      },
      draw(groups,clock) {
        const none = [-9999,-9999,-9998,-9998,-9999,-9999,-9998,-9998];
        const lamps = groups.map(({ shape, flames }) => {
          let near = new Array(8).fill(0);
          flames.forEach((f,i) => { near[share(shape.row,i)] += f.light/(shape.row/2 || 1); });
          // The first candle on the stand is already seen on the rock. The light is never quite still.
          near = near.map((v,i) => v**(shape.row ? .3 : 1)*(1+.1*sin(clock*7+i*2)*sin(clock*3+i)));
          return { near, dusk:near.reduce((a,b) => a+min(1,b),0)/8*(shape.row ? .27 : .4)+(shape.row && .68) };
        });
        // Pass A: render the live grotto (lit rock, wax, flames, sparks, motes) into a mipmapped mirror target first,
        // before touching the main framebuffer, so Metal stays in one unbroken screen render pass.
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        groups.forEach((g,idx) => {
          if (!g.shape.row || !g.pool) return;
          const { key, shape, unit, flames } = g, [,,w,h] = shape.box, { near, dusk } = lamps[idx];
          const W = min(480,max(220,round(w*unit*size[2]*.32))), H = max(128,round(W*h/w));
          ensureRefl(W,H);
          gl.bindFramebuffer(gl.FRAMEBUFFER,reflFbo);
          gl.viewport(0,0,W,H);
          gl.clear(gl.COLOR_BUFFER_BIT);
          baked[key].sheets.forEach((t,i) => hang(t,i+1));
          run(programs[1],[w,h,1,dusk, ...none, 0,0,w,h, 1,0,clock,-shape.row, ...near, ...flames.map(f => f.warm ?? f.light)],1);
          for (const kind of [0,1]) run(programs[2],[w,h,clock,kind, ...none, ...flames.flatMap((f,i) => {
            const [cx,cz,ch] = shape.wax[i], [px,py,k] = project(shape,cx,base(shape,cz)+ch+.03,cz);
            return [px,py,.35*k,i*3.3+1, f.lean,f.light,f.spark,f.tall];
          })],flames.length);
          gl.bindFramebuffer(gl.FRAMEBUFFER,null);
          hang(reflTex,1);
          gl.generateMipmap(gl.TEXTURE_2D);
        });
        // Single unbroken screen render pass: all ledges, grotto, and unified wet shore + mirror + live flame columns.
        gl.viewport(0,0,canvas.width,canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        groups.forEach((g,idx) => {
          const { key, shape, unit, x, y, side, look, seen, pages, flames, pool, water } = g, [,b0,w,h] = shape.box, { near, dusk } = lamps[idx];
          const stone = baked[key], paint = (sheets,seen) => {
            sheets.forEach((t,i) => hang(t,i+1));
            run(programs[1],[size[0],size[1],seen,dusk, ...pages, x,y,w*unit,h*unit, side,4*look/h,clock,shape.row, ...near, ...flames.map(f => f.warm ?? f.light)],1);
          };
          if (stone.old) paint(stone.old,seen);
          paint(stone.sheets,seen*stone.fresh);
          if ((stone.fresh = min(1,stone.fresh+.04)) === 1 && stone.old) { stone.old.forEach(t => gl.deleteTexture(t)); stone.old = null; }
          for (const kind of shape.row ? [0,3,1,2] : [0,1,2]) run(programs[2],[size[0],size[1],clock,kind, ...pages, ...flames.flatMap((f,i) => {
            const [cx,cz,ch] = shape.wax[i], [px,py,k,d] = project(shape,cx,base(shape,cz)+ch+.03,cz);
            return [x+(side < 0 ? w-px : px)*unit,y+(py-look*d)*unit,(shape.row ? .35 : .47)*k*unit,i*3.3+1, f.lean,f.light,f.spark,kind > 1 ? f.smoke : f.tall];
          })],flames.length);
          if (shape.row && pool && water && reflTex) {
            const litFrac = flames.reduce((a,f) => a+min(1,f.light),0)/flames.length;
            // Human-eye dark adaptation: a single lone candle blazes on black water; 68 together balance richly without clipping.
            const adapt = 2.15-1.22*litFrac**.35, rings = water.rings;
            const head = [
              size[0],size[1],clock,seen,
              x,y,unit,w,
              h,pool/unit,shape.row,adapt,
              water.swell,water.sPhase,water.sDir,litFrac,
              y+4.82*unit,y+h*unit+pool+1.5,b0+h/2,rings.length
            ];
            for (let i = 0; i < 8; i++) {
              const r = rings[i];
              if (r) head.push(r.x,r.z,r.t,r.s); else head.push(0,0,0,0);
            }
            const cols = flames.flatMap((f,i) => {
              const [cx,cz,ch] = shape.wax[i];
              return [cx+f.lean*.055,base(shape,cz)+ch+.15*f.tall,cz,f.light+.9*f.spark];
            });
            hang(reflTex,1);
            run(programs[3],[...head,...cols],1);
          }
        });
      },
      destroy() {
        if (reflTex) gl.deleteTexture(reflTex);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    };
  }

  // Places and flames. The page lends its life: one heartbeat, clock, hand and sleep for all scenes, one list of pages, and rooms that open unseen.
  function start({ who, life, land, add, enter, next, rest, breath, spare, room, strain }) {
    const dusk = add(document.body,'vg-dusk'), canvas = add(document.body,'vg-candles'), bar = document.querySelector('.topbar');
    let made = window.scVigilCandles.engine(canvas), groups = [], mark, going = false, last = 0, piece = 5000, begun, night;
    let W, H, tall, end, from, scale, was = scrollY-life.kept, wind = 0, judge = strain(), fine = 0, dropSeed = 1898;
    const water = { swell:0, sPhase:0, sDir:1, rings:[], nextDrop:5.2, lastTouch:-99, lastX:0, lastZ:0, lastT:-99 };

    // While dusk and grotto reach from the menu to the foot of the window, nothing has to be drawn behind them, and the page says that it is night.
    // It is said before anything is drawn and written only when it changes, and only our own word is taken back: the cave says the same for itself.
    function dim() {
      const now = !!groups && groups.some(g => g.shape.row && g.y < scrollY+bar.offsetHeight);
      life.hides[who] = now;
      root.classList.toggle('vg-late',!!groups && groups.some(g => g.shape.row && g.y < scrollY+.8*innerHeight));
      if (now && root.dataset.act !== 'night') root.dataset.act = 'night'; else if (!now && night) delete root.dataset.act;
      night = now;
    }
    function pause() { rest(who); going = false; last = 0; }
    function leave() {
      const old = made;
      dusk.remove();
      if (!old) return canvas.remove();
      made = groups = life.wax = life.dusk = life.find = null;
      pause();
      dim();
      room(land.pages.slice(NICHES ? 3 : -1).map(q => q.e),'',true); // Also a room that was open again after a reload.
      canvas.remove();
      root.classList.remove('vg-wax');
      old.destroy();
    }
    if (!made) return leave();
    let firsts = made.busy ? 2 : 0;
    if (firsts) life.solo = who;

    // Finds the free places beside and between the pages, and asks for a little more room between them.
    function arrange() {
      if (!made || !mark) return;
      const all = land.pages.slice(land.pages.findIndex(q => q.e.matches('.home-intro-band'))), foot = all.pop(), q = all[all.length-1], now = [root.clientWidth,...(NICHES ? all : [q]).map(q => [q.t,q.b]),foot.t,foot.b].join();
      H = innerHeight;
      if (now !== mark) {
        mark = now;
        W = root.clientWidth;
        scale = min(devicePixelRatio,1.5,sqrt(6e6/W/canvas.offsetHeight));
        // At the end of the page all flames, a strip of water and the words of the footer stand in one window: free is what the footer leaves. The stand is measured by it
        // and gets smaller. Where next to nothing is left, only water stands beside the footer, and the whole stand is seen on the way there.
        const found = [], row = W < 700 ? 7 : W < 1100 ? 13 : 17, free = H-foot.b+foot.t+parseFloat(getComputedStyle(foot.e).paddingTop)-20, beside = free > 99, altar = min(128,W*.93/(.44*row+.4),beside ? free/5.3 : H*.11), pool = round(min(H*.30,altar*2.25,max(altar*1.15,free-beside*4.15*altar))), rock = round(5.7*altar)+pool, evening = round(H*.45);
        let n = 0;
        const put = (free,kind,seed,unit,y,a,b,span,extra = 0) => {
          const id = n++, side = kind < 2 && id%2 === +(root.dir === 'rtl') ? -1 : 1, shape = model(kind,seed,span), [,b0,w,h] = shape.box, sharp = round(min(unit*scale,sqrt((kind > 1 && W < 700 ? 6e5 : 1e6)/w/h))), old = groups.find(g => g.id === id);
          // A place that is still too narrow gets its candles when the room is there.
          if (free) found.push({ id, seen:0, flames:shape.wax.map((c,k) => ({ k, wait:Infinity, age:9, light:0, warm:0, spark:0, smoke:0, lean:0, go:0, tall:1, lend:0, lendDir:0 })), ...(old && old.shape.wax.length === shape.wax.length && old),
            key:[kind,seed,sharp].join(), shape, sharp, unit, side, x:kind > 1 ? (W-w*unit)/2 : side < 0 ? W-w*unit : 0, y, high:h*unit+extra, foot:y+(h+b0)*unit, pool:extra, water:extra ? water : null, pages:[a,b].flatMap(q => [q.l,q.t,q.r,q.b]) });
        };
        if (NICHES) {
          const unit = max(min(104,W/4.2),min(130,all[0].l/2.95)), tight = all[0].l < 2.9*unit;
          room(all.slice(2).map(q => q.e),tight ? round(2.8*unit)+'px' : '');
          all.forEach((q,i) => {
            const thin = min(1.1*unit,(q.l-10)/1.36), before = all[i-1];
            if (i > 1) put(!tight || q.t-before.b > 2.7*unit,0,n%5,unit,q.t-3.35*unit,before,q);
            if (i && thin > 80) for (let y = q.t+330; y < q.b-420; y += 660) put(1,1,1+n%2,thin,y,q,q);
          });
        }
        // The grotto at the end, and above it a sky that sinks from daylight into dusk.
        room([foot.e],rock+round(evening*.8)+'px');
        const open = foot.t-q.b > rock+evening*.7;
        put(open,2,row,altar,foot.t-rock,q,q,W/altar+.1,pool);
        dusk.style = open ? 'top:'+(foot.t-rock-evening)+'px;height:'+(rock+evening)+'px;--vg-dusk:'+evening+'px' : '';
        dusk.classList.add('vg-set');
        life.dusk = open && foot.t-rock-.75*evening;
        life.wax = open && foot.t-pool-.8*altar-.93*H;
        groups = found;
        for (const k in made.baked) if (!found.some(g => g.key === k)) made.drop(k);
        end = foot.b;
      }
      tall = canvas.offsetHeight;
      from = -1;
      made.resize(W,tall,scale);
      wake();
    }

    const turn = (f,on,again,g) => {
      f.on = on; f.age = 0; f.wait = again || Infinity;
      // When a candle is lit again, the nearest burning neighbour leans over to pass its fire.
      if (on && g) {
        const [fx,fz] = g.shape.wax[f.k]; let best, least = Infinity;
        for (const o of g.flames) if (o !== f && o.on) {
          const [ox,oz] = g.shape.wax[o.k], d = Math.hypot(ox-fx,oz-fz);
          if (d < least) { least = d; best = o; }
        }
        if (best && least < 1.35) { best.lend = .45; best.lendDir = fx < g.shape.wax[best.k][0] ? -1 : 1; }
      }
    };
    // Where a flame is on the page, and the foot of its candle.
    function spot(g,f) {
      const [x,z,h] = g.shape.wax[f.k], y = base(g.shape,z), a = project(g.shape,x,y+h+.2,z);
      return [g.x+(g.side < 0 ? g.shape.box[2]-a[0] : a[0])*g.unit,g.y+a[1]*g.unit,g.y+project(g.shape,x,y,z)[1]*g.unit];
    }

    function hitPool(g,px,py) {
      if (!g || !g.pool || py < g.y+4.9*g.unit || py > g.y+g.high) return null;
      const [,b0,w,h] = g.shape.box, midY = b0+h/2, C = cos(TILT), S = sin(TILT);
      const ex = (px-g.x)/g.unit-w/2, ey = (g.y+h*g.unit/2-py)/g.unit;
      const eyeY = midY+S*FAR, eyeZ = C*FAR, ry = ey*C-FAR*S, rz = -ey*S-FAR*C;
      if (ry >= -.05) return null;
      const t = -eyeY/ry, wz = eyeZ+rz*t;
      return wz >= 1.52 && wz <= 4.7 ? [ex*t,wz] : null;
    }
    function addRing(x,z,s) {
      water.rings.push({ x, z, t:life.clock, s });
      if (water.rings.length > 8) water.rings.shift();
    }
    function ripple(e) {
      const g = groups.find(q => q.pool && q.close && q.done);
      if (!g) return;
      const p = e.touches ? e.touches[0] : e;
      if (!p) return;
      const hit = hitPool(g,p.clientX,p.clientY+scrollY);
      if (!hit) return;
      const [wx,wz] = hit, tap = e.type === 'pointerdown' || e.type === 'touchstart';
      if (tap || Math.hypot(wx-water.lastX,wz-water.lastZ) > .24 && life.clock-water.lastT > .085) {
        addRing(wx,wz,tap ? .95 : .68);
        water.lastX = wx; water.lastZ = wz; water.lastT = water.lastTouch = life.clock;
      }
    }

    function step(now,dt,top) {
      const here = top-life.kept, speed = (here-was)/dt, fear = max(0,1-(now-life.at)/500);
      was = here;
      wind += (clip(speed/2200,1)-wind)*min(1,dt*9);
      // Scroll sends slow waves across the pool; two seconds after stopping, stillness returns.
      if (abs(speed) > 12) {
        water.swell = min(1,water.swell+min(.6,abs(speed)/2400)*dt*8);
        water.sDir += ((speed > 0 ? 1 : -1)-water.sDir)*min(1,dt*5);
      }
      water.swell *= exp(-dt*1.45);
      water.sPhase += dt*(1.15+1.85*water.swell);
      water.rings = water.rings.filter(r => life.clock-r.t < 2.65);
      for (const g of groups) if (g.close && g.done) {
        const row = g.shape.row;
        // Occasional single drop falling from the rock into quiet water.
        if (row && g.seen > .9 && life.clock > water.nextDrop && life.clock-water.lastTouch > 3.2 && water.swell < .12 && g.flames.some(f => f.on)) {
          const rnd = () => (dropSeed = dropSeed*16807%2147483647)/2147483647;
          const wide = .22*(row-1);
          addRing((rnd()*2-1)*wide*.68,1.88+rnd()*1.15,-.68);
          water.nextDrop = life.clock+5.2+rnd()*3.6;
        }
        // They light up from the edge inward, sooner for a visitor in a hurry; on the stand from the middle, as soon as the arch comes into view.
        if (!g.met && (row ? g.y+g.high : g.foot) > top+H*.12 && (row ? g.y+2.2*g.unit-H : g.foot-H*1.05) < top) {
          g.met = now;
          g.flames.forEach((f,i) => { const far = row ? Math.hypot(g.shape.wax[i][0],((i/row|0)-2)*.9) : g.shape.wax[i][0]; f.wait = now+(row ? 300+min(1,far*4)*900+2000*far/Math.hypot(.22*row,1.8) : (150+far*620)*(1-.7*abs(wind))); });
        }
        // One of them does not survive a hurried passer-by, and is lit again.
        if (abs(speed) > 2600 && now > g.met+2500) { g.met = now; turn(g.flames[(now|0)%g.flames.length],0,now+1900,g); }
        const litFrac = row ? g.flames.reduce((a,q) => a+min(1,q.light),0)/g.flames.length : 0, wide = row ? max(.5,.22*(row-1)) : 1;
        for (const f of g.flames) {
          // The wave keeps pace with the visitor, and each candle waits until it is seen.
          if (row) f.wait -= dt*3000*min(1,abs(wind)*2200/H);
          if (now > f.wait && (!row || spot(g,f)[1] < top+H)) turn(f,1,Infinity,now > g.met+5000 ? g : null);
          f.age += dt;
          if (f.lend > 0) f.lend = max(0,f.lend-dt);
          const ch = g.shape.wax[f.k][2], stub = max(0,min(1,(ch-.14)/.78));
          const t = life.clock*(1+.13*sin(f.k*5))*(.84+.18*stub), flutter = max(0,sin(t*.53+f.k*2.1))**6;
          f.light = f.on ? (1-exp(-7*f.age))*(1+.8*exp(-2.6*f.age))*(1+.05*sin(t*9+f.k*3)*sin(t*4+f.k)+flutter*.1*sin(t*21))*(1-.3*abs(wind)) : f.light*exp(-13*dt);
          // Subsurface wax rim warms smoothly on ignition and cools more slowly after extinguish.
          f.warm = f.on ? f.warm+(f.light-f.warm)*min(1,dt*3.2) : f.warm*exp(-1.5*dt);
          f.spark = f.on ? max(0,1-f.age/.38) : 0;
          f.smoke = f.on || f.age > 3.2 ? 0 : f.age;
          // Outer grotto flames lean gently inward toward the rising warm thermal plume in the center; neighbours lean over to share fire.
          const conv = row ? -g.shape.wax[f.k][0]/wide*(.30+.16*(1-(f.k/row|0)/3))*litFrac : 0;
          let push = conv+(f.lend > 0 ? f.lendDir*1.15*min(1,f.lend*4) : 0)+(f.k%2 ? 1 : -.75)*wind*1.5+.1*sin(t*1.7+f.k*1.9)+.3*flutter*sin(t*6);
          if (fear) {
            const [x,y] = spot(g,f), d = Math.hypot(x-life.x,(y-top-life.y)*.8)/(g.unit*1.15);
            if (d < 1) push += fear*(1-d)*(x < life.x ? -2.4 : 2.4);
          }
          f.go += ((push-f.lean)*95-8*f.go)*dt;
          f.lean = clip(f.lean+f.go*dt,1.7);
          const baseTall = .74+.34*stub;
          f.tall += (baseTall*(1-.4*wind-.16*abs(f.lean))-f.tall)*min(1,dt*9);
        }
      }
    }

    function tick(now) {
      going = false;
      try {
        // In Firefox the whole page waits when another scene is painted while the card builds a program. So the first use of one is ours alone:
        // the first stroke, and a first drawing that nobody sees.
        if (made.busy && made.busy()) return void (going = next(who,tick));
        const alone = life.solo === who, ours = () => { life.solo = who; firsts -= alone; return alone; };
        if (alone) life.solo = false; // Not 0: that is the turn of the rooms.
        if (!mark) {
          if (!made.ready()) return void (going = next(who,tick));
          root.classList.add('vg-wax');
          mark = 1;
          arrange();
        }
        const top = scrollY, gap = last ? now-last : 16, dt = max(.001,min(.05,gap/1000)), empty = spare(now);
        const moving = top-life.kept !== was || abs(wind) > .02 || now-life.at < 1500 || water.swell > .015 || water.rings.length > 0 || groups.some(g => g.close && g.flames.some(f => f.age < 3 || f.wait < Infinity));
        // The nearest stone is worked out first, and the others while there is time.
        let work, least = Infinity;
        for (const g of groups) {
          const away = max(g.y-top-H,top-g.y-g.high);
          g.close = away < 60;
          g.done = (made.baked[g.key] || 0).done || 0;
          g.look = g.shape.row ? 0 : clip((g.y+g.high/2-top-H/2)/H,1)*-.13;
          if (g.done < (top ? 2 : 1) && away < least) { least = away; work = g; }
        }
        const trial = firsts === 1 && groups.find(g => g.done);
        if (trial && ours()) made.draw([trial],life.clock);
        // The very first strokes hold up the picture for a moment, so they wait until nobody scrolls. While the other scenes draw, the strokes are smaller,
        // and while the cave draws, only a place nearby is worth them. Before a place that is still empty they are large.
        if (work && (begun || least < H/2 || abs(wind) < .05) && (empty || !life.cave || least < 1.5*H)) {
          if (firsts < 2 || ours()) {
            begun = 1;
            made.bake(work,piece*(least < 0 && !work.done ? 4 : empty ? 1 : life.cave ? .4 : .6));
          }
          piece = max(1500,min(5000,piece*(gap > 26 ? .7 : 1.03)));
        }
        // A calm flame needs half the pictures.
        if (!empty || moving || !last) {
          last = now;
          for (const g of groups) if (g.done) g.seen = min(1,g.seen+dt*3);
          step(now,dt,top);
          // The canvas moves with the page. It is set down again only when the window is about to leave it.
          const ahead = top+wind*H*.35;
          if (from < 0 || ahead < from || ahead+H > from+tall) {
            from = max(0,min(end-tall,round(top-(tall-H)*(wind < 0 ? .8 : .2))));
            canvas.style.transform = `translateY(${from}px)`;
          }
          const drawn = groups.filter(g => g.done && g.seen && g.y < from+tall && g.y+g.high > from);
          canvas.style.visibility = drawn.length ? '' : 'hidden';
          made.draw(drawn.map(g => ({ ...g, y:g.y-from, pages:g.pages.map((v,i) => i%2 ? v-from : v) })),life.clock);
          // Too slow for this device: fewer pixels. If that was no help, it is the pace of the browser, and the fine picture comes back.
          const late = moving && scale > .8 || fine ? judge(moving ? gap : 0) : 0;
          if (late < 0 || late && scale > .8) { const now = scale; scale = late < 0 ? fine : scale*.75; fine = late < 0 ? 0 : now; made.resize(W,tall,scale); }
        }
        if (alone) made.fence();
        if (work || trial || breath(now) && groups.some(g => g.close)) going = next(who,tick); else last = 0;
      } catch (_) { leave(); }
    }
    function wake() { if (!made) return; dim(); if (!going) going = next(who,tick); }

    enter(who,{ wake(e) { if (made && e && /down|move|start/.test(e.type)) ripple(e); wake(); }, rest:pause, calm:leave, slow:leave, leave, survey:arrange });
    canvas.addEventListener('webglcontextlost',leave);
    // A hand on free sky lights a candle or puts it out.
    life.find = (x,y) => {
      for (const g of groups) if (g.close && g.done) for (const f of g.flames) {
        const [a,b,low] = spot(g,f);
        if (abs(x-a) < max(12,.17*g.unit) && y > b-.45*g.unit && y < low+6) return [g,f];
      }
    };
    life.use = ([g,f]) => turn(f,!f.on,Infinity,g);
    wake();
  }

  window.scVigilCandles = { engine, model, start };
})();
/* names all:T,x,Q,K,F,o,m,t,B,i,q,l,r,a,A,I,X,O,W,z,v,f,k,N,e,y,M,E,b,c,U,g,n,V,G,Y,H,h 0.1:a 0.2:a 0.3:a,x,b 0.4:a 0.5:a,o,x,z 0.6:a,b,o 0.7:a,x 0.8:a 3.1:b,a,x,t 3.3:e,y,b 3.4:a,c,r,Z,b,W,t,i,e,f,g,d,h,D 3.5:a,z,i,c,o,x,w,d 3.6:a,c,e,o,h 3.7:a,I,H 3.8:e,a,z,t,h,J,d,j,o,b,n,w,r,y,U,S,R,H,c,D,P,c0,I,X,p,q,a0,b0,d0,L,Z,M,C,Y 5.1:f,h,m,g,a,y,c,J,d,b,e,z,Z,E 7.1:y,i,l,p,D,h,b,d,c,f,Z,e,g,J 9.1:b,t,d,Y 9.2:r,j,e,b,z,a,t,o,i 9.3:o,i,a,d,x,t,q,D,F,e,m,X,r,b,l,p,f,Z,z,j,h,k,g,c,y,Y,E,v,w,S 9.4:a,n,n0,d,I,w,x,U,S,o,R,m,M,C,j,p,f,D,a0,y,v,l,F0,l0,m0,O,L,g,P,J0,Q0,k0,A,E0,N0,D0,c,P0,V,H0,r0,y0,g0,c0,N,G0,e,E,z0,h0,e0,k,j0,X,d0,b,v0,w0,Y,W0,b0,o0,X0,i0,B0,S0,f0,p0,x0,q0,I0,K0,L0,J,G,Z,t0,R0,O0,Y0,T0,U0,A0,V0,C0,M0,Z0 */
