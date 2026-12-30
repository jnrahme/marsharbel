/* Loaded only after Amen. All distances below are in the coordinate system of
   the original photograph, before camera movement or right-to-left reflection. */
// The same cut edge used by the still image. The figure and the drawn
// lip use the depth of the ring even if a depth texel straddles the floor.
const rim = `
uniform vec4 uRimBox;
uniform sampler2D uRim;
float stoneInFront(vec2 uv){
  vec2 p=(uv-uRimBox.xy)/uRimBox.zw;
  if(min(p.x,p.y)<0.||max(p.x,p.y)>1.)return 0.;
  return smoothstep(.035,.86,textureLod(uRim,p,0.).a);
}
`;

const lip = `
  if(radius<2.2){
    vec2 p=bUV-uCam.xy*(uSun.w-.36);
    vec2 k=(p-uRimBox.xy)/uRimBox.zw;
    float front=stoneInFront(p)*rise(.498,.335,abs(k.x-.5))*rise(2.16,1.10,radius)*rise(2.95,4.08,age);
    // Keep the grain and joints. Light grazes the upper edges of the
    // nearer course, never shining through the faces of the stones.
    vec3 ochre=rock*vec3(.80,.69,.57)+vec3(.027,.025,.027);
    float graze=rise(2.12,.84,basin.y)*(.23+.49*beam+.12*lit);
    col=mix(col,mix(rock,ochre+rock*vec3(.80,.57,.26)*graze,night),front);
  }
`;
const light = `
  vec3 rock=col;
  float age=uRite.x,night=uRite.y,beam=uRite.z;
  vec2 scale=vec2(uRing.w,1.);
  float width=uBasin.z*uRing.w;
  vec2 local=(uv-uBasin.xy)*scale/width;
  float range=length(local);
  float lume=dot(col,vec3(.299,.587,.114));
  vec3 blue=mix(vec3(.028,.037,.075),vec3(.27,.37,.56),lume*lume);
  col=mix(col,mix(blue+col*vec3(.19,.148,.087),blue*.61+vec3(.02,.021,.049),m.g),night);
  if(m.g>.02){
    vec2 grid=uv*scale*95.;
    vec2 cell=floor(grid);
    float seed=h21(cell);
    vec2 sunspot=fract(grid)-vec2(.2+.6*fract(seed*13.),.2+.6*fract(seed*9.));
    float star=exp(-dot(sunspot,sunspot)*95.);
    col+=vec3(.94,.94,1.)*star*rise(.90,.994,seed)*m.g*night*(.7+.2*sin(t*.96+seed*61.));
  }
  // Measure the top of the two courses of stone, in perspective. The light
  // passes a single stone at a time, beginning at the break at the back.
  vec2 rim=local/vec2(.558,.82*uBasin.w/width);
  float ringDist=length(rim);
  float around=fract(atan(rim.x,-rim.y+.00001)/6.283185+1.);
  float spin=clamp((age-1.57)/1.62,0.,1.);
  float runner=6.283185*spin;
  vec2 tip=vec2(.55*sin(runner),-.82*uBasin.w/width*cos(runner));
  vec3 honey=vec3(1.,.616,.266),ivory=vec3(1.,.93,.764);
  float stone=(.36+1.38*lume)*(.9+.16*rg);
  float tile=around*30.;
  float lit=rise(-.007,.009,spin-(floor(tile)+.5)/30.);
  float close=exp(-290.*dot(local-tip,local-tip));
  float seated=exp(-3.9*abs(ringDist-1.))*(.7+.3*sin(fract(tile)*3.14159));
  float strike=rise(1.54,1.73,age)*rise(3.48,3.09,age);
  float crest=exp(-abs(spin-around)*26.)*strike;
  col+=honey*stone*seated*lit*(.25+.40*rise(5.5,3.2,age));
  col+=ivory*(1.32*close*strike+.66*crest*seated)*stone;
  // A short relief shadow is cast towards the dark side of each rock.
  vec2 source=uBasin.xy+tip/scale*width*.50+vec2(.047*cos(age*1.31),-.07*beam);
  vec2 ray=source-uv;
  float falloff=1./(1.+32.*dot(ray*scale,ray*scale));
  if(night>.0 && m.g<.97){
    vec2 px=vec2(.0025,.0025*uRing.w);
    float dx=textureLod(uDepth,uv+vec2(px.x,0.),0.).r-textureLod(uDepth,uv-vec2(px.x,0.),0.).r;
    float dy=textureLod(uDepth,uv+vec2(0.,px.y),0.).r-textureLod(uDepth,uv-vec2(0.,px.y),0.).r;
    vec3 N=normalize(vec3(-dx,-dy,.028));
    float face=clamp(dot(N,normalize(vec3(ray*scale,.09))),0.,1.);
    float eclipse=0.;
    for(int i=1;i<=5;i++){
      float f=float(i)*.066;
      float obstacle=textureLod(uDepth,uv+ray*f,0.).r;
      eclipse=max(eclipse,rise(.004,.064,obstacle-mix(d,uSun.w+.1,f)));
    }
    float shade=mix(.4,1.,face)*(1.-.72*eclipse);
    float stems=vn(vec2(18.*atan(local.y,local.x+.0001)+.9*sin(age*1.19),age*.38));
    float glow=night*(.16+.15*exp(-range*range*4.))+beam*(.31+.22*stems);
    col+=mix(honey,ivory,.5*beam)*glow*falloff*stone*shade*(1.-m.g);
    // Light pools in each terrace before climbing the next ledge. Distance
    // into the valley dominates distance across the screen.
    float front=length(local*width);
    float travelled=.52*front+.94*max(0.,uSun.w-d)+.16*abs(uBasin.y-uv.y);
    float band=travelled-uRite.w;
    float wave=exp(-band*band*(band>0.?248.:76.))*rise(7.16,7.77,age);
    float flecks=rise(.79,.95,vn(uv*scale*592.))*rise(.54,.95,rg);
    col+=honey*wave*(.11+.62*lume*lume+flecks*.48)*(.57+.62*face)*(1.-m.g);
  }
  // Pale, nearly vertical shafts separated by cool air. Fine variations
  // turn much more slowly than the dust. The light has no hard top.
  float altitude=-local.y;
  if(beam>0. && altitude>-.125 && abs(local.x)<2.6){
    float x=local.x/(.236+.112*max(0.,altitude));
    float lane=x+.031*sin(t*.47+x*3.)+.012*sin(x*7.-t*.37);
    float shafts=.77+.142*vn(vec2(5.2*lane,t*.1))+.105*vn(vec2(15.*lane,t*.16));
    float strength=beam*shaft(local,age)*shafts;
    vec3 pearl=vec3(1.,.954,.823);
    // Roll off the core of the beam so that the path still shows through.
    float veil=.80*(1.-exp(-1.45*strength));
    col=mix(col,pearl,veil)+ivory*.095*veil;
    // At the crest, the pool of light settles towards the foot of the stones.
    // It is behind the figure. No white layer passes over his clothes.
    float ebb=rise(5.18,6.58,age);
    float pool=exp(-84.*pow(abs(altitude-.32+.34*ebb),2.)-5.*local.x*local.x);
    col=mix(col,pearl,pool*rise(4.42,5.18,age)*(1.-ebb));
  }
`;

function night(fragment) {
  return fragment.replace('void main(){', rim + 'void main(){')
    .replace('/* evening */', light).replace('/* lip */', lip);
}

function blossoms(HEAD, COVER) {
  return [HEAD + COVER + `layout(location=0)in vec2 q;
uniform vec4 uBasin,uSun,uRing,uRite;
out vec2 vQ;out vec4 vSpark;
void main(){
  float k=float(gl_InstanceID),time=uRite.x;
  float a=h21(vec2(k,23.)),b=h21(vec2(38.,k)),c=h21(vec2(k,56.));
  float flower=1.-step(10.,k),needle=step(10.,k)-step(28.,k);
  float life=clamp((time-3.03-b*mix(2.48,.81,flower))/(3.41+c*.89),0.,1.);
  float climb=life*(2.14+.78*c);
  float angle=climb*4.78-time*1.32+mod(k,2.)*3.14159+1.48*(a-.5);
  float nearSide=.5+.5*cos(angle);
  float radius=.28+.19*a+.25*life;
  float w=uBasin.z,h=w*uRing.w;
  vec2 local=vec2(radius*sin(angle),.065*cos(angle)-climb);
  vec2 p=uBasin.xy+vec2(w,h)*local;
  float size=mix(.008+.016*a+needle*.011,.019+.028*a,flower)*(.61+.46*nearSide);
  float lit=exp(-.92*pow(abs(local.x)/(.236+.112*climb),2.));
  float alpha=rise(0.,.12,life)*rise(1.,.65,life)*(.70+.30*b)*rise(7.95,6.55,time);
  vSpark=vec4(alpha*mix(.18,1.,lit),flower,needle,nearSide);
  float lean=time*(.43+c)+k*1.71;
  vQ=q;
  vec2 f=mat2(cos(lean),sin(lean),-sin(lean),cos(lean))*(q*vec2(1.,mix(1.,.72+.24*sin(angle*.73+k),flower)));
  vec2 s=p2s(p+uCam.xy*(uSun.w+.08*cos(angle)-.36)+f*vec2(w,h)*size);
  gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);
}`,
  HEAD + `in vec2 vQ;in vec4 vSpark;out vec4 o;
void main(){
  vec2 q=vQ;float r=dot(q,q),nearSide=vSpark.w;
  float soft=.036+.118*nearSide;
  vec3 rgb=vec3(1.,.898,.656);
  float a=exp(-22.*r)*1.3+.20*exp(-3.1*r);
  if(vSpark.y>.5){
    float angle=atan(q.y,q.x+.0001);
    float edge=.48+.135*cos(5.*angle)+.067*sin(3.*angle);
    a=.81*rise(edge+soft+.094,edge-soft-.047,length(q))+.16*exp(-2.7*r);
    rgb=mix(vec3(.87,.57,.19),vec3(1.,.995,.96),rise(.008,.067,r));
  }else if(vSpark.z>.5){
    float x=abs(q.x-.155*q.y*q.y);
    a=rise(.14+soft,.023,x)*rise(.78,.33,abs(q.y));
    rgb=vec3(.83,.82,.54);
  }
  o=vec4(rgb,vSpark.x*a);
}`];
}

const figure = (HEAD, COVER) => [
    HEAD + COVER + `layout(location=0)in vec2 q;uniform vec4 uRect,uAnim,uPivot,uSun;out vec2 vT,vPl;out float vY;
void main(){
  float t=uFocus.w,rx=mix(uRect.x,1.-uRect.x,uCam.w);
  vT=q;vec2 uc=q;
  if(uAnim.y>.5)uc=uPivot.xy+(q-.5)*2.*uPivot.z*vec2(1.,.66667);
  vY=uc.y;
  float bl=uAnim.x*rise(.60,.05,uc.y)*.008,rs=sin(t*.65+uc.y*8.)*rise(.28,.62,uc.y)*.0018;
  vec2 dp=vec2(rx,uRect.y)+vec2((uc.x-.475+rs)*uRect.z,(uc.y-.555-bl)*uRect.w);
  vec2 sp=vec2(mix(dp.x,1.-dp.x,uCam.w),dp.y);vPl=sp;
  vec2 s=p2s(sp+uCam.xy*(uSun.w-.36));gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);
}`,
    HEAD + rim + `in vec2 vT,vPl;in float vY;uniform sampler2D uTex;uniform vec4 uFocus,uAnim,uCam,uRite;out vec4 o;
vec2 turn(vec2 q,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*q;}
vec2 arm(vec2 q,float side){return vec2(.25+.5*side,.5)+clamp(q,-156.,156.)/vec2(640.,320.);}
void main(){
  vec4 c;
  if(uAnim.y<.5)c=texture(uTex,vT);
  else{
    float k=uAnim.z;
    // Work in the moving forearm's frame. Distances are pixels in the
    // painter's two 320px studies, measured from the same elbow. Map the
    // knuckle and fingertips separately as the wrist turns out of the cuff.
    vec2 q=turn((vT-.5)*320.,1.56*k-.31);
    float wrist=mix(58.,73.,k);
    vec2 hand=q-vec2(wrist,0.);
    hand=turn(hand,(uAnim.w-.16*k)*rise(-18.,0.,hand.x));
    float u=hand.x/mix(56.,75.,k);
    float palm=rise(-.13,.35,u),tips=rise(.48,1.,u);
    float curl=11.*palm-22.*tips;
    float x=min(q.x/wrist,1.);
    vec2 lo=vec2(x*58.+max(u,0.)*56.,hand.y-k*curl);
    vec2 hi=vec2(x*73.+max(u,0.)*75.,hand.y+(1.-k)*curl);
    vec4 rest=texture(uTex,arm(turn(lo,.31),0.));
    vec4 raised=texture(uTex,arm(turn(hi,-1.25),1.));
    // The fold rolls from the elbow over the cuff and then the fingers.
    // Peel the dark lap backing away from the single moving contour first.
    float roll=rise(.04,.72,k-.16*clamp(x+u,0.,1.6));
    float backing=rise(.0,.56,k)*rise(-.33,.05,u);
    rest*=mix(1.,raised.a,backing);
    c=mix(rest,raised,roll);
  }
  float a=c.a*(1.-stoneInFront(vPl));
  // Let the hood lead. The resting sleeve lies wholly inside this
  // silhouette, so add it only once the robe is opaque beneath it.
  a*=uAnim.y<.5?rise(5.33,5.88,uRite.x-.09*vY):rise(5.99,6.16,uRite.x);
  if(a<.015)discard;
  vec3 rgb=c.rgb/max(c.a,.003);float t=uFocus.w,l=dot(rgb,vec3(.299,.587,.114));
  vec3 col=mix(rgb*vec3(.91,.93,1.02),rgb*vec3(1.03,.98,.91),rise(.12,.55,l))*(.95+.05*sin(t*.42));
  col+=vec3(.14,.074,.026)*rise(.18,.62,vY)*(.65+.35*sin(t*2.1)*cos(t*3.7+.8))*(.28+.72*l);
  if(uCam.w>.5&&uAnim.y<.5){
    col=mix(col,vec3(.12,.09,.07),.86*(1.-textureLod(uTex,vT-vec2(.035,0.),3.).a));
    col=mix(col,vec3(.88,.61,.32),.7*(1.-textureLod(uTex,vT+vec2(.012,0.),3.).a));
  }else if(uCam.w>.5)col*=1.-.6*rise(.32,.4,vY)*rise(.56,.4,vT.x);
  float age=uRite.x,reveal=rise(6.16,7.06,age);
  vec3 umber=vec3(.113,.076,.046)*(.87+.24*vY+.25*l);
  vec3 painted=col*vec3(1.23,1.19,1.16)+vec3(.044,.025,.012);
  col=mix(umber,painted,reveal);
  if(reveal<1. && uAnim.y<.5){
    // A filtered copy of the supplied alpha models light curling around
    // the outline. The interior remains opaque, including the bottom hem.
    float outside=1.-textureLod(uTex,vT,5.15).a;
    float edge=rise(.02,.57,outside);
    float wrap=.48*rise(5.33,5.73,age)*(1.-reveal)*uRite.z;
    col=mix(col,vec3(1.,.748,.369),wrap*edge);
  }
  col+=vec3(.18,.105,.036)*uRite.z*l*reveal;
  o=vec4(clamp(col,0.,1.),a);
}`
  ];

function draw({ gl, P, VAO, T, setCommon, cover, cam, focus, sun, mode, data, elapsed, well, smooth, clamp }) {
    const { PI, sin } = Math;
    setCommon(P.charbel, cover, cam, focus, sun);
    const r = mode.ring, cH = r.charbelH, cW = cH * data.charbelAspect / mode.ar, br = sin(elapsed * 1.35) * .5 + .5;
    gl.uniform4f(P.charbel.u.uRect, r.cx, r.frontY, cW, cH);
    gl.uniform1i(P.charbel.u.uTex, 3);
    gl.bindVertexArray(VAO.unit);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.torso);
    gl.uniform4f(P.charbel.u.uAnim, br, 0, 0, 0);
    gl.uniform4f(P.charbel.u.uPivot, data.pivot[0], data.pivot[1], data.armRadius, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    gl.bindTexture(gl.TEXTURE_2D, T.arms);
    const p = clamp((well.time - 7) / 2.75), lift = smooth(0, .37, p) - smooth(.63, 1, p);
    const wrist = .16 * lift + .14 * sin(2 * PI * smooth(.33, .67, p));
    gl.uniform4f(P.charbel.u.uAnim, br, 1, lift, wrist);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

}

// Connect the individual thresholds to the switchbacks in each plate. The
// knots are in source pixels, so the paths flip and crop with the photograph.
const trails = {
  tall: {
    size: [624, 1109],
    roads: {
      T01: [483,914, 398,906, 319,906],
      T03: [183,830, 207,855, 252,883, 282,902],
      T07: [162,681, 208,693,'T04'],
      T04: [288,697, 332,705, 290,738, 222,766, 184,805,'T03'],
      T05: [366,703, 334,707, 279,742, 230,762, 187,803,'T03'],
      T06: [470,663,'T05'],
      T08: [335,518, 337,554, 307,602,'T04'],
      T09: [481,497,'T10'],
      T10: [363,516, 345,545, 322,565, 289,636,'T04'],
      T11: [213,515,'T08'],
      T13: [301,323, 282,366, 309,419, 369,463,'T10'],
      T14: [427,241, 394,263,'T13']
    }
  },
  wide: {
    size: [1536, 864],
    roads: {
      W01: [1190,787, 1095,788, 978,771, 902,747, 803,714, 694,709],
      W02: [802,714, 760,704, 717,697, 676,704],
      W03: [1270,458, 1248,419, 1202,396,'W07'],
      W04: [848,557, 793,586, 755,632, 735,673, 703,704],
      W05: [665,524, 737,540, 802,548, 776,595, 751,635, 714,698],
      W06: [871,380, 953,374, 940,419, 890,473,'W04'],
      W07: [1033,362, 990,373, 937,425, 897,477,'W04'],
      W08: [635,367, 682,381,'W06'],
      W09: [1250,205, 1178,214, 1124,235, 1090,298,'W07'],
      W12: [882,230, 1003,235, 1112,226, 1090,292,'W07'],
      W13: [626,208, 716,226,'W12'],
      W10: [1124,235, 1090,298,'W07']
    }
  }
};
let pathFor, photo, cached;
function trail(mode, id) {
  if (pathFor === id && photo === mode) return cached;
  pathFor = id; photo = mode;
  const { size: [w,h], roads } = trails[mode.ar < 1 ? 'tall' : 'wide'];
  const find = name => mode.caves.find(c => c.id === name);
  const points = [];
  while (id && roads[id]) {
    const c = find(id), road = roads[id];
    points.push([c.x,c.y]);
    for (let i = 0; i + 1 < road.length; i += 2) points.push([road[i]/w,road[i+1]/h]);
    id = road.at(-1);
  }
  const r = mode.ring;
  points.push([r.cx,r.cy-r.h*.82]);
  const length = [0];
  for (let i = 1; i < points.length; i++) {
    const [x,y] = points[i-1];
    length.push(length[i-1] + Math.hypot((points[i][0]-x)*mode.ar,points[i][1]-y));
  }
  const knots = new Float32Array(96);
  for (let i = 0, j = 1; i < 48 && points.length > 1; i++) {
    const at = i * length.at(-1) / 47;
    while (j < length.length - 1 && length[j] < at) j++;
    const f = (at-length[j-1]) / (length[j]-length[j-1]);
    for (let k = 0; k < 2; k++) knots[i*2+k] = points[j-1][k]*(1-f)+points[j][k]*f;
  }
  cached = knots;
  return knots;
}

function stream(HEAD, COVER) {
  return [HEAD + COVER + `layout(location=0)in vec2 q;
uniform vec4 uRite,uRing; uniform vec2 uSteps[48]; uniform sampler2D uDepth;
out vec2 vQ;out float vFlow;
void main(){
  float pos=float(gl_InstanceID)/199.;
  float x=pos*46.999;
  int i=int(x);
  vec2 p=mix(uSteps[i],uSteps[i+1],fract(x));
  float d=textureLod(uDepth,p,0.).r;
  float tail=(uRite.x-.22)/1.38-pos;
  float stepLength=length((uSteps[i]-uSteps[i+1])*vec2(uRing.w,1.));
  float glint=.63+.37*sin(x*2.14);
  vFlow=rise(-.024,.015,tail)*exp(-max(0.,tail)*4.)*glint*clamp(stepLength*64.,.15,1.);
  vQ=q;
  vec2 s=p2s(p+uCam.xy*(d-.36)+q*vec2(1./uRing.w,1.)*(.012+.02*d));
  gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);
}`,
  HEAD + `in vec2 vQ;in float vFlow;out vec4 o;
void main(){
  float r=dot(vQ,vQ);
  o=vec4(vec3(.13,.07,.025)*exp(-5.*r)+vec3(.88,.71,.42)*exp(-63.*r),vFlow);
}`];
}

// The page's script scanner accepts classic syntax. Dynamic import still gives
// this file private scope and loads it just once, across stops and restarts.
window.scPrayerWell.painting = { night, blossoms, figure, draw, trail, stream };
