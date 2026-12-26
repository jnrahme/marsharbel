/* The cave of prayer. Contract: docs/specs/vigil-visual-revamp.md */
(function () {
const { min, max, abs, sin, cos, floor, atan2, sqrt, asinh, sinh, exp } = Math, source = self.document && document.currentScript.src;
const clip = (x,a = 0,b = 1) => max(a,min(b,x)), mix = (a,b,t) => a+(b-a)*t;
const soft = (a,b,x) => { x = clip((x-a)/(b-a)); return x*x*(3-2*x); };
const hypot = (x,y,z = 0) => sqrt(x*x+y*y+z*z);
let seed = 1898;
const random = () => (seed = seed*16807 % 2147483647)/2147483647;
const dice = Float32Array.from({ length:256 },random), order = Uint8Array.from([...dice.keys()].sort((a,b) => dice[a*7+3&255]-dice[b*7+3&255]));

function noise(x,y,z) {
  const X = floor(x), Y = floor(y), Z = floor(z), W = Z+1;
  x -= X; y -= Y; z -= Z;
  x *= x*(3-2*x); y *= y*(3-2*y); z *= z*(3-2*z);
  const a = order[X&255]+Y, b = order[X+1&255]+Y, c = order[a&255], d = order[a+1&255], e = order[b&255], f = order[b+1&255];
  const p = mix(dice[c+Z&255],dice[e+Z&255],x), q = mix(dice[c+W&255],dice[e+W&255],x);
  return 2*mix(mix(p,mix(dice[d+Z&255],dice[f+Z&255],x),y),mix(q,mix(dice[d+W&255],dice[f+W&255],x),y),z)-1;
}

const ball = (x,y,z,a,b,c) => (hypot(x/a,y/b,z/c)-1)*min(a,b,c);
const box = (x,y,z,a,b,c) => { x = abs(x)-a+.02; y = abs(y)-b+.02; z = abs(z)-c+.02; return hypot(max(x,0),max(y,0),max(z,0))+min(0,max(x,y,z))-.02; };
const arch = (x,y,wide,high) => hypot(x,max(0,y-high))-wide;
const blend = (a,b,k) => min(a,b)-max(0,k-abs(a-b))**2/k/4;
function bone(x,y,z,[a,b,c],[u,v,w],r,s) {
  x -= a; y -= b; z -= c; u -= a; v -= b; w -= c;
  const t = clip((x*u+y*v+z*w)/(u*u+v*v+w*w));
  return hypot(x-u*t,y-v*t,z-w*t)-mix(r,s,t);
}

const way = [[-24,-12.5,14],[-17,-9.6,15.5],[-10.5,-6.6,14.6],[-5.8,-3.9,11.6],[-2.6,-1.6,7.8],[-.9,-.2,4],[-.6,0,1],[-.6,0,-2.2],[-1.6,0,-3.7],[-3.4,0,-4],[-5,0,-4]], walk = [];
function curve(list,t) {
  const l = list.length-1, i = min(l-1,floor(t)), [p,a,b,q] = [-1,0,1,2].map(k => list[clip(i+k,0,l)]);
  t -= i;
  return a.map((n,j) => n+.5*t*(b[j]-p[j]+t*(2*p[j]-5*n+4*b[j]-q[j]+t*(3*(n-b[j])+q[j]-p[j]))));
}
let long = 0;
for (let i = 0; i < 80; i++) {
  const at = curve(way,i/8);
  if (i) long += hypot(...at.map((n,j) => n-walk[i-1][j]));
  walk.push([...at,long]);
}

const SUN = [-.82,.36,.44], UP = [-.19,.95,-.24], niches = [[-3.6,1.5,-9],[3.5,1.35,-8.6],[-2.6,1.7,-12.7]], candles = [];
const beds = y => { const i = floor(y); y -= i; return mix(dice[i&255],dice[i+1&255],soft(.72,1,y))-.35*soft(.25,0,y); };
function hollow(x,y,z) {
  let d = blend(ball(x,y-1.9,z+10.1,4.3,4.8,3.8),ball(x+.4,y-4.2,z+6.5,1.9,2,1.7),.5);
  d = blend(d,max(hypot(x-.19+.2*y,z+7.76+.253*y)-.84-.25*noise(x*.9,y/2,z*.9)-.8*min(4,max(0,y-6.6)**1.5),4.2-y)*.8,.6);
  d = blend(d,bone(x,y,z,[0,1.1,-3.4],[-6,1.1,-4],1.2,1.1),.3);
  d = blend(d,max(arch(x,y,1.62-.12*soft(-4,-6,z),2.3),z-3,-6.8-z),.2);
  for (const [a,b,c] of niches) d = -blend(-d,ball(x-a,y-b+.15,z-c,.34,.16,.3),.12);
  return d;
}
function rock(x,y,z) {
  const swell = noise(x/20,y/22,z/20), rough = noise(x/3,y*.3,z/3), high = y+1.8*swell+.3*rough;
  const level = high/1.45, bed = beds(level), thin = beds(high/.41+90), inside = soft(-6,-7.2,z);
  let d = y-8.6+.4*rough;
  if (z > -4) {
    const lane = floor(level), block = dice[floor(x*.38+9*dice[lane&255]+.3*rough)*13+lane*29&255]-.5, left = max(0,-9-x), right = max(0,x-14);
    d = max((z-4.2-4.4*abs(noise(x*.085+3+.3*rough,y/45,5))-1.6*swell+.05*y-min(9,.035*left*left)+.05*right*right-1.7*bed-.45*thin-.9*block-.5*rough)*.62,
      (y-21-.26*left+.6*right-2.6*noise(x*.13,4,z*.13)-1.4*bed)*.8);
    d = -blend(-d,ball(x-.4,y-2.8,z-6.7,12.5,8.8,6.6+.8*bed+.3*thin+.35*block),1.2);
    if (x > -27 && x < 7 && y < 4) {
      let near = 1e9, at;
      for (let i = 0; i < 56; i += 2) {
        const p = walk[i], e = hypot(x-p[0],z-p[2]);
        if (e < near) { near = e; at = p; }
      }
      const drop = at[1]-y;
      d = blend(d,max((near-1.2-1.5*soft(7,2,at[2])-.45*rough-(.42+.25*bed)*max(0,drop)-(bed+block)/2*soft(.2,1.2,drop))*.75,.05*rough-drop),.5);
      d = max(d,-max(near-1.05-.3*rough,-3.4-drop,drop+.04));
    }
    const front = max(abs(x)-3.1-.1*rough,y-5.5+.2*rough);
    d = max(min(d,max(front,z-.12,-1-y)),-max(front,.12-z,z-4,.05*rough-y));
    d = max(min(d,max(arch(x,y,2.16,2.34),z-.38,-y)),-max(arch(x,y,1.66,2.3),z-4,-3-z,-y));
  }
  if (z < 3 && y > -2) {
    d = max(d,-max(hollow(x,y,z)+(.55*rough+.1*bed+.07*thin-.2)*mix(.06,1,inside)*soft(.1,1,y),.035*rough-y));
  }
  return d;
}
const altar = (x,y,z) => min(-blend(-max(hypot(x,z+8)-1.56-.07*dice[floor(atan2(x,z+8)*2.6+9)],-.04-y),.125-y,.05),box(x,y-.46,z+8,.62+.05*(1-y),.36,.34),box(x,y-.86,z+8,.8,.075,.45),box(x,y-1.7,z+8.02,.052,.8,.045),box(x,y-2.03,z+8.02,.44,.052,.045))+(.014*noise(x*5,y*5,z*5)+.008*noise(x*19+y*9,y*19,z*19))*soft(1,.94,y);

// Below one metre he kneels
const robed = (tall,wide,deep,back,bow) => (x,y,z) => {
  const u = clip(1-y/tall)**1.7, s = abs(x), v = y-tall, wild = noise(x*3.4+tall,y*1.1,z*3.4), q = z+back*u, c = cos(bow), e = sin(bow), h = v*c+(z-.02)*e-.2, f = (z-.02)*c-v*e;
  const fold = (.012+.05*u)*(abs(sin(4.5*atan2(x,q)+2.6*wild))-.5);
  let d;
  if (tall > 1) {
    d = (hypot(x/(.225+wide*u),q/(.16+deep*u))-1)*(.16+.6*deep*u)-fold;
    d = blend(max(d*.8,v,.012-y),bone(s,v,z,[0,.03,-.03],[.16,-.05,-.01],.12,.095),.12);
    d = blend(d,bone(s,v,z,[.2,-.1,0],[.215,-.36,.1],.085,.1),.07);
    d = blend(d,bone(s,v,z,[.2,-.36,.12],[.05,-.26,.35],.085,.075),.05);
  } else {
    d = bone(s,y,z,[.06,.3,-.17],[.07,tall-.14,-.03],.2,.15);
    d = blend(d,bone(s,v,z,[0,-.04,0],[.21,-.11,.02],.12,.12),.1);
    d = blend(d,bone(s,v,z,[.21,-.1,.03],[.27,-.37,.1],.09,.11),.06);
    d = blend(d,bone(s,v,z,[.27,-.37,.13],[.05,-.24,.35],.1,.075),.05);
    d = blend(d,ball(s-.13,y-.13,z+.02,.21,.23,.48),.14);
    d = max(blend(d,ball(x,y-.03,z+.1,.42,.1,.56),.18)-fold*.5,.012-y)*.85;
  }
  d = blend(d,ball(s-.13,v+.42,z-.22,.06,.15,.1),.08);
  d = tall > 1 ? min(d,ball(x,v-.035,z+.03,.235,.09,.2)+.012*sin(9*x+30*v)) : blend(d,ball(x,v+.07,z+.04,.33,.13,.25),.1);
  d = blend(d,blend(bone(x,h,f,[0,.02,.02],[0,.15,-.1],.155,.05),bone(x,h,f,[0,.02,-.04],[0,-.2,-.13],.14,tall > 1 ? .13 : .09),.08)+.006*sin(30*h+16*f),tall > 1 ? .07 : .12);
  return max(d,-ball(x,h+.02,f-.16,.105,.155,.15));
};
function cedar(x,y,z) {
  let d = bone(x,y,z,[0,-.6,0],[.25,5.6,.1],.34,.07);
  for (let i = 0; i < 9; i++) {
    const a = cos(i*2.4)*(1.25-.09*i), b = sin(i*2.4)*(1.25-.09*i), h = 2+i*.46;
    d = min(d,ball(x-a,y-h-.1*hypot(x-a,z-b),z-b,2-.17*i,.2,1.7-.15*i),bone(x,y,z,[.1,h-.7,0],[a*1.3,h-.05,b*1.3],.09,.05));
  }
  return d-.16*noise(x*2.6,y*3.4,z*2.6)-.07*noise(x*7,y*8,z*7);
}

function* carve(field,[X,Y,Z],slack,reach,spent,glow,soft = reach === .7 ? 1 : 9) {
  const nx = X.length, ny = Y.length, nz = Z.length, page = nx*ny, B = 4, step = [1,nx,page];
  const d = new Float32Array(page*nz), corner = new Int32Array(page*nz), live = [], work = [], raw = [], index = [], v = [];
  for (let k = 0; k < nz; k += 16) for (let j = 0; j < ny; j += 16) for (let i = 0; i < nx; i += 16) work.push([i,j,k,16]);
  while (work.length) {
    const [i,j,k,s] = work.pop(), l = min(nx-1,i+s), m = min(ny-1,j+s), n = min(nz-1,k+s);
    if (i >= nx || j >= ny || k >= nz) continue;
    const g = field((X[i]+X[l])/2,(Y[j]+Y[m])/2,(Z[k]+Z[n])/2), far = abs(g) > hypot(X[l]-X[i],Y[m]-Y[j],Z[n]-Z[k])/2+slack;
    if (!far && s > B) { for (let c = 0; c < 8; c++) work.push([i+(c&1)*s/2,j+(c>>1&1)*s/2,k+(c>>2)*s/2,s/2]); continue; }
    if (!far) live.push([i,j,k]);
    for (let c = k; c < min(nz,k+s); c++) for (let b = j; b < min(ny,j+s); b++) for (let a = i; a < min(nx,i+s); a++) d[c*page+b*nx+a] = far ? g : field(X[a],Y[b],Z[c]);
    if (spent()) yield;
  }
  function* cells(low,visit) {
    for (const [a,b,c] of live) {
      for (let k = max(low,c); k < min(nz-1,c+B); k++) for (let j = max(low,b); j < min(ny-1,b+B); j++) for (let i = max(low,a); i < min(nx-1,a+B); i++) visit(k*page+j*nx+i,i,j,k);
      if (spent()) yield;
    }
  }
  yield* cells(0,(at,...cell) => {
    let inside = 0, n = 0;
    for (let c = 0; c < 8; c++) if ((v[c] = d[at+(c&1)+(c>>1&1)*nx+(c>>2)*page]) < 0) inside++;
    if (!(inside&7)) return;
    const wide = [X,Y,Z].map((a,i) => a[cell[i]+1]-a[cell[i]]), sum = [0,0,0], lean = [0,0,0];
    for (let e = 0; e < 3; e++) for (let a = 0; a < 8; a++) if (!(a>>e&1)) {
      const g = v[a+(1<<e)]-v[a];
      lean[e] += g/wide[e];
      if (v[a] < 0 === v[a+(1<<e)] < 0) continue;
      for (let i = 0; i < 3; i++) sum[i] += i === e ? -v[a]/g : a>>i&1;
      n++;
    }
    const l = hypot(...lean) || 1, up = lean.map(q => q/l), lie = sum.map(q => q/n), p = lie.map((q,i) => [X,Y,Z][i][cell[i]]+wide[i]*q);
    let open = 1;
    for (const h of [.35,1,2.6]) {
      let sum = 0;
      for (let k = soft; k--;) {
        const [a,b,c] = up.map((q,i) => clip(floor(cell[i]+random()+(soft > 1 && lie[i])+q*h*reach/wide[i]),0,[nx,ny,nz][i]-1));
        sum += clip(d[c*page+b*nx+a]/(h*reach*.75))/soft;
      }
      open *= mix(1,sum,.62);
    }
    raw.push(...p,...up,open,glow ? pool(p,up) : 0);
    corner[at] = raw.length/8;
  });
  yield* cells(1,at => {
    if (corner[at]) for (let q = 0; q < 3; q++) if (d[at] < 0 !== d[at+step[q]] < 0) {
      const s = step[(q+1)%3], t = step[(q+2)%3], [a,b,c,f] = [0,s,s+t,t].map(o => corner[at-o]-1);
      if (min(a,b,c,f) >= 0) index.push(...(d[at] < 0 ? [a,b,c,a,c,f] : [a,c,b,a,f,c]));
    }
  });
  return [raw,new Uint32Array(index)];
}
function pool([x,y,z],[u,v,w]) {
  let sum = 0;
  if (z > 3) return 0;
  candles.forEach(([a,b,c,tall]) => {
    a -= x; b += tall+.05-y; c -= z;
    const r = a*a+b*b+c*c;
    if (r < 4) sum += max(0,(a*u+b*v+c*w)/sqrt(r)+.1)*(1-r/4)**2*.03/(r+.015);
  });
  return sqrt(min(1,sum));
}

function* model(phone,spent,give) {
  const n = 256, tile = [], grain = new Uint8Array(4*n*n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      let x = i/32, y = j/32, h = .06, wide = .5;
      for (let k = 0; k < 5; k++) {
        const q = noise(x,y,20+k*9.5);
        h += .5*.74**k*abs(q);
        wide += .75*.52**k*noise(x/2,y/2,70+k*9.5);
        [x,y] = [1.6*x-1.2*y,1.2*x+1.6*y];
      }
      tile.push(h);
      grain[4*tile.length-1] = 255*clip(wide);
    }
    if (spent()) yield;
  }
  tile.forEach((h,at) => {
    const next = k => tile[at+k] ?? h;
    grain[4*at] = 255*clip(h);
    grain[4*at+1] = 255*clip(.5+4*(next(1)-next(-1)));
    grain[4*at+2] = 255*clip(.5+4*(next(n)-next(-n)));
  });
  give([0,grain]);

  for (const n of niches.splice(0)) {
    let k = .6;
    while (k < 2 && rock(n[0]*k,n[1]+.2,(n[2]+10)*k-10) > .02) k += .01;
    const [x,y,z] = [n[0]*k*.95,n[1],(n[2]+10)*k*.95-10];
    niches.push([x,y,z]);
    candles.push([x,y,z,.17,.03,random()]);
  }
  for (let i = 0; i < 26; i++) {
    const s = i%2 ? 1 : -1, k = i>>1, tall = .07+.2*random()**2;
    candles.push(k < 2 ? [[-.4,.36,-.66,.58][i],.935,[-8.06,-7.86,-7.9,-8.02][i],[.13,.24,.27,.17][i],[.03,.022,.024,.027][i],random()] : k < 6 ? [s*(.72+.12*(k-2)+.04*random()),.13,-7.55+.1*random()-.1*k%.3,tall,.028,random()] : [s*(1.3+.3*(k-6)+.2*random()),.02,-7.75-.3*(k-6)+.3*random(),tall,.03,random()]);
  }
  const grove = [], kneelers = [];
  (phone ? [[.74,-7.4],[2.3,-7.95],[2.7,-8],[3.1,-8.7]] : [[1.1,-7.25],[1.75,-7.5],[2.35,-7.95],[2.75,-8.6]]).forEach(([x,z]) => [-1,1].forEach(s => {
    const a = s*x+.1*random();
    kneelers.push(a,.02,z+.12*random(),atan2(-a,-8.6-z),3,random()*6,.96+.07*random(),.16*random()-.04);
  }));
  seed = 751181748;
  for (let i = 0; i < 12; i++) {
    const x = i ? 4.6*i-36+random() : 12, z = i ? x < -9 ? 9 : 3.4 : 7;
    let y = i ? 36 : 4;
    while (y > -20 && rock(x,y,z) > 0) y -= .15;
    grove.push(x,y-.1,z,i*2.4,4,i,i ? .9+.6*random() : .62,0);
  }
  const lines = (n,a,b,c,e) => {
    n = phone ? floor(n*.82) : n;
    return Float32Array.from({ length:n },(_,i) => c+e*sinh(mix(asinh((a-c)/e),asinh((b-c)/e),i/(n-1))));
  }, small = (n,a,b) => lines(n,a,b,0,99);
  const stone = [0,0,0,0,0,0,1,0]
  for (const [name,field,axes,slack,reach,places,glow] of [
    ['chapel',rock,[lines(110,-5.4,5.4,0,3),lines(100,-.4,9.4,1,3),lines(110,-14.3,-1.1,-8,4)],.6,.5,stone,1],
    ['cliff',rock,[lines(200,-44,40,0,7),lines(176,-26,34,1,7.5),lines(90,-2.2,24,2,8)],1.6,.7,stone,1],
    ['altar',altar,[lines(170,-1.75,1.75,0,.9),lines(180,-.09,2.56,.1,1),lines(130,-9.75,-6.25,-8,.8)],.02,.2,[0,0,0,0,1,0,1,0],1],
    ['monks',robed(1.42,.1,.17,.1,.18),[small(48,-.46,.46),small(84,-.03,1.86),small(52,-.52,.5)],.05,.14],
    ['choir',robed(.8,.24,.4,.2,.5),[small(60,-.56,.56),small(66,-.03,1.28),small(70,-.86,.68)],.05,.14,kneelers],
    ['trees',cedar,[small(60,-3.8,3.8),small(60,-.6,6.6),small(60,-3.8,3.8)],.15,.4,grove],
    ['wax',(x,y,z) => max(hypot(x,z)-1,abs(y-.5)-.5),[small(14,-1.5,1.5),small(12,-.3,1.3),small(14,-1.5,1.5)],.1,.1]
  ]) {
    const [raw,index] = yield* carve(field,axes,slack,reach,spent,glow);
    give([name,new Float32Array(raw),index,places]);
  }
  give([1,candles,kneelers]);
}

const header = `#version 300 es
precision highp float;
precision highp sampler2D;
precision highp sampler2DShadow;
layout(std140) uniform scene {
mat4 cam, sunView, beamView, view;
vec4 eye, lens, sun, beam, edge;
vec4 lamp[48];
};
#define frame transpose(view)
uniform sampler2D grain, paint, depth, air, bright;
uniform sampler2DShadow sunDepth, beamDepth;
const vec3 ivory = vec3(255,247,227)/255.;
const vec3 sand = vec3(212,181,142)/255.;
const vec3 bronze = vec3(143,114,84)/255.;
const vec3 umber = vec3(112,84,39)/255.;
const vec3 wool = vec3(87,70,58)/255.;
const vec3 wood = vec3(71,51,37)/255.;
const vec3 haze = vec3(221,208,189)/255.;
const vec3 pale = vec3(255,255,255)/255.;
float sat(float x) { return clamp(x,0.,1.); }
vec3 lin(vec3 c) { return c*c; }
#define amber (lin(umber)*2.+lin(wood)*5.)
#define dusk (lin(sand)*2.+amber)
#define day (lin(sand)*mix(ivory,sand,.35)*1.6)
vec3 unpack(vec3 c) { c *= c; return c/max(1.004-c,.004); }
#define chance fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))
float clear(sampler2DShadow map, mat4 to, vec3 p, float open) {
vec3 q = (to*vec4(p,1.)).xyz*.5+.5;
return max(abs(q.x-.5),abs(q.y-.5)) > .498 ? open : texture(map,q);
}
vec2 beside(vec3 p) { return p.xz-vec2(.19,-7.76)-beam.xz/beam.y*p.y; }
float smoke(vec3 p) {
p *= 5.;
vec3 i = floor(p), f = fract(p);
f *= f*(3.-2.*f);
vec2 q = (i.xy+f.xy+vec2(37.,17.)*i.z)/32.;
return mix(textureLod(grain,q,0.).a,textureLod(grain,q+vec2(37.,17.)/32.,0.).a,f.z);
}
`;

const solid = `
layout(location=0) in vec3 spot;
layout(location=1) in vec4 skin;
layout(location=2) in vec4 place;
layout(location=3) in vec4 more;
layout(location=4) in float near;
uniform mat4 to;
centroid out vec3 p, n, own;
out float room, glow;
flat out vec4 what;
void main() {
vec3 q = own = spot;
room = skin.w;
what = more;
float t = more.y, s = eye.w, c;
glow = near*near*(1.+.13*sin(s*7.1+spot.x)*sin(s*2.3+spot.z));
if (more.x == 2.) {
c = smoothstep(1.05,0.,q.y);
q.z += c*(.085*sin(t)*clamp(q.x*7.,-1.,1.)-.05*c+.02*sin(2.*t-1.))+.01*q.y*q.y;
q.x += c*.022*sin(t-1.1)+.02*sin(t)*q.y;
q.y += .02*cos(2.*t)*(1.-c);
} else if (more.x == 3.) {
c = sin(s*1.1+t)*smoothstep(.2,.8,q.y);
q.xz *= 1.+.022*c;
q.y += .011*c;
q.z += (more.w+.01*sin(s*.45+2.*t))*q.y*q.y;
}
if (more.x == 1. && q.y > .97) q.xy += .003*sin(q.yx*9.+q.xy*70.)+.002*sin(q.yx*31.);
q *= more.x == 5. ? vec3(more.w,more.z,more.w) : more.zzz;
c = cos(place.w); s = sin(place.w);
mat3 turn = mat3(c,0.,-s,0.,1.,0.,s,0.,c);
n = turn*skin.xyz;
p = turn*q+place.xyz;
gl_Position = to*vec4(p,1.);
}
`;
const matter = `
centroid in vec3 p, n, own;
in float room, glow;
flat in vec4 what;
out vec4 color;
float shade(sampler2DShadow map, mat4 to, vec3 q, float wide, float open) {
vec3 u = normalize(cross(q-eye.xyz,frame[1].xyz));
float s = 0.;
for (float i=.5; i<2.*fine; i++) {
float b = 6.28*chance+2.4*i;
s += clear(map,to,q+(u*cos(b)+frame[1].xyz*sin(b))*wide*sqrt(i/fine/2.),open);
}
return s/fine/2.;
}
vec4 see(mat2 turn, vec2 at) {
vec4 a = texture(grain,turn*at);
a.gb = (a.gb-.5)*turn+.5;
return a;
}
float pass(vec3 q, vec3 l, vec4 b) {
float t = sat(dot(b.xz-q.xz,l.xz)/dot(l.xz,l.xz));
return smoothstep(.6,1.4,(length(q.xz+l.xz*t-b.xz)+max(0.,q.y+l.y*t-b.y))/b.w);
}
void main() {
vec3 f = normalize(n), m = f, v = normalize(eye.xyz-p), base, l;
float kind = what.x, wrap = 0., sheen = 0., ao = sat(room), r, inside = smoothstep(-1.5,-5.,p.z);
if (kind < 2.) {
if (inside > .5) m = normalize(m+normalize(cross(dFdx(p),dFdy(p))));
vec3 w = m*m, q = p, lean = p*0.;
w *= w;
w /= w.x+w.y+w.z;
mat2 turn = mat2(1.);
float rough = 0., scale = kind > .5 ? .8 : mix(.22,.42,inside), strong = .36;
q.y = q.y*(p.z < -6.7 ? 2.6 : 1.)+.9*texture(grain,p.xz*.013+p.y*.004).a;
for (float i=0.; i<fine; i++) {
vec2 s = scale*(i == 1. ? vec2(.35,1.1) : vec2(i > 1. ? 1.2 : .5));
if (inside > .5 && i > 1.) turn *= mat2(.8,.6,-.6,.8);
vec4 a = see(turn,q.zy*s+.13*i), b = see(turn,q.xy*s+.31*i+.5), c = see(turn,q.xz*.6*scale+.7*i);
rough += strong*dot(w,vec3(a.r,c.r,b.r));
lean += strong*(vec3(0.,a.b,a.g)*w.x+vec3(b.g,b.b,0.)*w.z+vec3(c.g,0.,c.b)*w.y+.5*w-.5);
scale *= 2.7;
strong *= .85;
}
m = normalize(f-(lean-f*dot(lean,f))*(2.7-1.6*inside)*(kind > .5 ? .8 : 1.));
base = mix(lin(bronze),lin(haze),smoothstep(.2,.9,rough))*(.35+.5*smoothstep(.1,.7,rough));
ao *= .5+.6*smoothstep(.1,.6,rough);
if (kind > .5) {
base = mix(base,lin(sand)*.5,.55)*(p.y < .79 ? 1.-.85*smoothstep(.5,.76,p.y) : .2+.45*smoothstep(.03,.2,length(p.xz-vec2(0.,-8.02))));
if (p.y > .962) {
r = texture(grain,abs(p.x) > .055 ? p.xy*vec2(.5,7.)+.2 : p.yx*vec2(.5,7.)).r;
base = lin(wood)*(.2+1.1*r*r)*(.5+2.*sat(f.y));
m = normalize(f+(r-.4)*.3);
}
} else if (inside > .5) {
base *= 1.-.55*smoothstep(-9.5,-12.5,p.z);
l = abs(vec3(p.x,p.y-.13,p.z+8.))-vec2(.6,.33).xyy;
ao *= smoothstep(-.05,.4,length(max(l,0.)));
if (p.y < .4) for (int i=37; i<45; i++) ao *= smoothstep(-.1,.6,length(p.xz-lamp[i].xz));
}
} else if (kind < 4.) {
base = lin(wool)*(kind > 2.5 ? .16+.12*texture(grain,own.xy*vec2(5.,2.)+own.z).r : .25+.55*texture(grain,own.xy*vec2(3.8,5.)).r);
sheen = 1.;
wrap = .22;
ao *= ao;
} else if (kind < 5.) {
r = texture(grain,p.xz*.9+p.y*.3).r;
if (r < .4 && own.y > 1.6) discard;
base = lin(wool)*(.2+.9*r);
wrap = .3;
} else {
base = sand*.3;
m = f = normalize(vec3(own.xz,.1).xzy);
wrap = .5;
}
float rim = pow(1.-sat(dot(m,v)),3.)*(kind == 3. ? 1.6*smoothstep(.72,.95,own.y) : 1.);
vec3 sum = dusk*.68*sat((dot(m,sun.xyz)+wrap)/(1.+wrap));
if (inside < 1.) {
if (sum.r > 0.) sum *= shade(sunDepth,sunView,p+f*.09,.07,1.);
sum += lin(haze)*ao*.16*smoothstep(-2.5,8.,p.z)*(.6+.35*m.y+.25*m.z);
}
sum *= 1.-inside;
l.xz = -beside(p);
if (length(l.xz) < 1.6) sum += day*(p.y < .3 ? .5 : 1.)*smoothstep(1.5,.2,length(l.xz))*(kind > 2.5 ? .4 : 1.2)*sat((dot(m,beam.xyz)+wrap)/(1.+wrap))*shade(beamDepth,beamView,p+f*.05,.06,0.);
l.y = .9;
sum += inside*ao*day*.16*(sat(.1+.9*dot(m,normalize(l)))+sheen*5.*rim*sat(m.y+.2))/(.5+dot(l,l));
l = vec3(-1.-p.x,7.-p.y,-9.3-p.z);
sum += inside*ao*dusk*.6*sat(.1+.9*dot(m,normalize(l)))/(1.+dot(l,l));
float fire = 0.;
for (int i=0; i<24; i++) {
l = lamp[i].xyz-p;
r = dot(l,l);
if (r > 81. || lamp[i].w < .01) continue;
float reach = 1.-r/81., d = dot(m,normalize(l));
if (i > 12 && i < 22) reach *= sat(1.-r/12.);
if (kind < 2.) {
if (i < 13) reach *= pass(p,l,lamp[i+24]);
if (i > 12 && i < 15) {
for (int j=37; j<45; j++) reach *= pass(p,l,lamp[j]);
if (kind == 1.) for (float j=-3.; j<4.; j+=2.) reach *= pass(p,l,vec4(j*.208,9.,-7.98,.03))*(j > 0. ? 1. : pass(p,l,vec4(0.,9.,vec2(-8.02,.06))));
}
if (i == 22 && p.z > .3) reach *= smoothstep(.3,-.5,length(vec2(1.,step(2.3,p.y))*(mix(p.xy,lamp[i].xy,(p.z-.3)/(p.z-lamp[i].z))-vec2(0.,2.3)))-1.66);
}
fire += lamp[i].w*reach*reach/(r+(i > 21 ? 4. : .12))*(sat((d+wrap)/(1.+wrap))*(.4+.6*ao)+sheen*2.*rim*sat(d+.5));
}
sum += amber*(fire*1.4+glow*(kind == 1. ? .6 : 1.9)*(.45+.55*ao));
vec3 c = base*sum*(1.+3.*sheen*rim);
if (kind > 4.5) c += amber*(.05+2.6*exp2(26.*what.z*(own.y-1.)));
color = vec4(sqrt(c/(1.+c)),1.);
}
`;

const fire = `
layout(location=0) in vec2 corner;
layout(location=2) in vec4 place;
layout(location=3) in vec4 more;
out vec2 uv;
flat out vec3 own;
out vec3 spot;
void main() {
uv = corner;
own = vec3(place.w,more.yx);
vec3 q = place.xyz, up = frame[1].xyz;
float t = eye.w*.05, size = more.x*2.3;
spot = q;
if (more.x > 8.) {
size = 0.;
spot = q += corner.x*.3*frame[0].xyz+corner.y*vec2(0.,1.3).xyx;
} else if (size > 0.) {
up *= .4;
up.y += .6;
q.y += .55*more.x;
size = max(size,length(q-eye.xyz)*.011);
} else {
q.y = mod(q.y-t*(.6+more.z)+.12*sin(t*6.+more.w*9.),9.);
q.x += .5*sin(t*3.+more.w*30.);
q.xz += beam.xz/beam.y*q.y;
t = length(q-eye.xyz);
own.y *= clear(beamDepth,beamView,q,0.)*smoothstep(0.,.6,q.y)*smoothstep(9.,7.,q.y)*smoothstep(.5,1.6,t)*(.6+.4*sin(eye.w*(.6+more.z)+more.w*40.));
size = .003+.007*more.z*more.z+.0008*t;
}
gl_Position = cam*vec4(q+size*(corner.x*frame[0].xyz+corner.y*up),1.);
}
`;
const flame = `
in vec2 uv;
flat in vec3 own;
in vec3 spot;
out vec4 color;
void main() {
float fy = gl_FragCoord.y/edge.w-edge.y-lamp[46].x;
if (texture(depth,gl_FragCoord.xy/edge.zw).r < gl_FragCoord.z-.00001 || fy < .02) discard;
float t = eye.w*1.9+own.x*40., y = uv.y*1.9+.62, r = sat(1.-dot(uv,uv));
float dance = texture(grain,vec2(t*.021,own.x+y*.035)).a-.5, tall = 1.+.35*dance+.32*lamp[47].w, k = sat(y/tall);
float x = uv.x*1.9+(.6*dance+.24*texture(grain,vec2(t*.09,own.x*3.+y*.05)).a-.12)*k*k*sat(own.z*12.);
float wide = .33*pow(k+.03,.5)*pow(1.-k,.8), body = smoothstep(1.,.3,abs(x)/(wide+.001))*step(0.,y)*step(k,.99), core = body*smoothstep(.0,.3,k)*smoothstep(1.,.35,k);
color = vec4(own.y*(own.z > 0. ? mix(lin(sand),ivory,core)*body*(.5+.5*smoothstep(0.,.3,k))+umber*r*r*r*(own.z > .09 ? .8 : .35) : sand*r*r*.6),0.);
if (own.z > 8.) {
y = .5+.5*uv.y;
r = lamp[47].x;
x = uv.x+(texture(grain,vec2(y*.3-eye.w*.012,.3)).a-.5)*y*(.12+2.6*r)+.1*r*y*sin(y*14.-eye.w*1.7);
wide = .02+.1*y*y*(1.+r);
x /= wide;
color.rgb = lin(ivory)*.3*own.y*(exp(-x*x)*.5+.5*exp(-9.*pow(abs(x)-.7*sin(y*7.-eye.w*.5),2.)))*(.5+texture(grain,vec2(x*.05,y*.5-eye.w*.05)).a)
*smoothstep(0.,.1,y)*smoothstep(1.,.5,y)*smoothstep(1.1,.7,length(beside(spot)))*clear(beamDepth,beamView,spot,0.);
}
color *= smoothstep(.02,.09,fy);
}
`;

const page = `
layout(location=0) in vec2 corner;
out vec2 uv;
void main() {
uv = .5+.5*corner;
gl_Position = vec4(corner,0.,1.);
}
`;
const sight = `
in vec2 uv;
out vec4 color;
#define covered texture(depth,uv).r == 0.
float reach(vec2 at) {
float z = texture(depth,at+.25/edge.zw).r;
return z > .99999 ? 400. : 160./(400.2-(2.*z-1.)*399.8);
}
`;
const veil = sight + `
void main() {
if (covered || uv.y < edge.y+lamp[46].x-.04) { color = uv.xyxy*0.; return; }
vec2 k = 2.*uv-1.;
vec3 d = frame[0].xyz*(k.x-lamp[47].z)*lens.x+frame[1].xyz*(k.y-lens.z)*lens.y-frame[2].xyz, light = d*0., o = eye.xyz;
float end = reach(uv)*length(d), left = 1., r = chance, t = 0., gap;
d = normalize(d);
if (o.z > -3.) {
float before = 0., facing = .5+.5*dot(d,sun.xyz), shine = .3+1.5*pow(facing,4.)+.25*facing;
for (float i=0.; i<26. && left > .01; i++) {
t = (i+r)/26.;
t *= min(end,130.)*(.35+.65*t);
gap = t-before;
before = t;
vec3 q = o+d*t, wind = q*.13;
wind.y *= 1.5;
wind.xz += eye.w*vec2(.03,.012);
if (q.z < -1.) break;
float low = q.y+12.+.06*q.x-.08*q.z, body = smoke(wind), relief = sat(.45+10.*(body-smoke(wind+sun.xyz*.35)));
float thick = .0004+.2*exp2(-max(0.,low)*.5)*smoothstep(.38,.6,body-.02*low);
float a = left*(1.-exp(-mix(.1,1.,smoothstep(3.,12.,q.z))*thick*gap));
light += a*(mix(lin(umber)*.1,lin(haze)*.8,smoothstep(2.,18.,q.z-.3*q.y))*(.45+.8*relief)+dusk*.42*shine*(q.z > 34. ? 1. : clear(sunDepth,sunView,q,1.))*(.5+1.7*relief));
left -= a;
}
}
vec3 a = beam.xyz;
o.xz -= vec2(.19,-7.76);
vec3 u = d-a*dot(d,a), w = o-a*dot(o,a);
float q2 = dot(u,u), b = dot(u,w), h = b*b-q2*(dot(w,w)-2.2);
if (h > 0. && eye.z < 12.) {
t = max(0.,(-b-sqrt(h))/q2);
gap = max(0.,min(end,(-b+sqrt(h))/q2)-t)/40.;
for (float i=0.; i<40.; i++) {
vec3 q = eye.xyz+d*(t+gap*(i+r)), g = q*.42;
g.y = q.y*.2-.12*eye.w;
vec2 e = beside(q);
float curl = smoke(g+.25*smoke(q*.23+.05*eye.w)), s = q.y > 9. ? 0. : clear(beamDepth,beamView,q+(8.-q.y)*.02*vec3(cos(6.28*r+2.4*i),0.,sin(6.28*r+2.4*i)),0.);
light += s*gap*(q.z > -8. ? .3 : 1.)*(.05+.13*smoothstep(.38,.64,curl))*(.35+1.5*smoothstep(.35,.68,smoke(vec3(e*1.8,.03*eye.w))))*(day+amber*.45*lamp[47].w)*smoothstep(-.2,2.,q.y)*smoothstep(1.3,.8,length(e));
}
}
for (int i=0; i<23; i++) if (i < 13 || i > 21) {
vec3 q = eye.xyz-lamp[i].xyz;
b = dot(q,d);
h = 1./sqrt(dot(q,q)-b*b+(i > 21 ? .7 : .01));
light += amber*min(lamp[i].w,8.)*.0045*h*(atan((end+b)*h)-atan(b*h));
}
color = vec4(light,left);
}
`;
const gleam = sight + `
void main() {
vec4 a = texture(air,uv);
vec4 c = texture(paint,uv);
a.rgb += (unpack(c.rgb)+(1.-c.a)*sun.w*4.*lin(sand))*a.a;
color = a*max(0.,1.-.8/max(.8,a.r))*min(1.,5./max(a.r,.1));
}
`;
const develop = sight + `
vec4 mist(float here) {
vec2 cell = uv*vec2(textureSize(air,0))-.5, k = floor(cell+.5);
vec4 a = uv.xyxy*0.;
float sum = 0.;
for (int i=0; i<9; i++) {
vec2 o = k+vec2(i%3,i/3)-1., m = 1.9-abs(cell-o), at = (o+.5)/vec2(textureSize(air,0));
float g = m.x*m.y/(.03+abs(reach(at)-here)/here);
a += g*texture(air,at);
sum += g;
}
return a/sum;
}
void main() {
float asp = edge.z/edge.w, tk = lamp[46].x, y0 = uv.y-edge.y;
vec2 px = 1./vec2(textureSize(air,0)), k, q = (uv-.5)*vec2(asp,1.);
if (covered || y0 < tk-.02) {
color = uv.xyxy*0.;
} else {
vec4 c = texture(paint,uv), a;
float close = 999., far = 0., sum = 0., g;
for (int i=0; i<9; i++) {
g = reach(uv+(vec2(i%3,i/3)-1.)*.7/edge.zw);
close = min(close,g);
far = max(far,g);
sum += g/9.;
}
a = mist(close);
if (far > close*1.04) a = mix(a,mist(far),(sum-close)/(far-close));
vec3 x = unpack(c.rgb)*a.a*c.a+a.rgb+lin(mix(sand,ivory,.5))*3.*(1.-c.a)*sun.w;
for (int i=0; i<36; i++) {
g = float(i/6);
sum = 1.047*float(i%6)+g;
x += textureLod(bright,uv+vec2(cos(sum),sin(sum))*exp2(g)*px,g).rgb*(g < 3. ? .024 : .015);
}
k = q-vec2(.5*lamp[47].z*asp,.5*lens.z);
float solid = max(1.-a.a*(1.-c.a),sun.w);
x = (x+lin(wood)*.05*sun.w+lin(sand)*.055*lamp[47].w)*lens.w;
x = sqrt(min(x*(2.2*x+.12)/(x*(2.1*x+.55)+.14),1.+x*0.));
x *= 1.-c.a*.25*smoothstep(.3,1.,length(k));
g = eye.w*.001;
g = 1.16*(texture(grain,q*.055+1.6*g).a+.5*texture(grain,q*.13-2.*g).a+.22*texture(grain,q*.33+1.7*g).a)-1.;
k.x = .3-.18*sun.w;
k.x = (edge.x-uv.y)/k.x+g*4.3*k.x;
sum = .9-.9*smoothstep(.2,1.7,k.x);
x = mix(x,mix(mix(haze,ivory,sat(.55+.6*g)),sand*.8,.8*sun.w),sum)+(chance-.5)/255.;
color = vec4(x,1.)*max(solid,sum)*smoothstep(0.,1.,k.x);
g = (1.-c.a)*(1.-sum)*sun.w;
color = mix(color,vec4(ivory,1.),g);
color.rgb += g*.12*sand;
}
float ve = smoothstep(1.1,.9,edge.y);
if (y0 > -.1 && y0 < tk+.1) {
float sp = min(asp,1.5), sf = tk*(.25+.1*edge.y), x = q.x/(1.-.08*sat(1.-y0/sf)), d1 = x+.25*sp, d2 = x-.27*sp, bl = step(0.,d1)+step(0.,d2), dj = abs(d1) < abs(d2) ? d1 : d2, s = bl == 1. ? 1. : -1., q2 = q.x*q.x, yb = y0+.004*q2, o = .3*bl;
vec2 ru = mat2(.8,-.6,.6,.8)*vec2(x,y0*(1.5-.5*step(sf,y0)));
vec4 g = texture(grain,ru*2.+o), a = texture(grain,ru*5.+o+.3), c = texture(grain,vec2(ru.x*s,ru.y)*vec2(2.,16.)+o);
dj += .004*(g.r-.5);
float ga = g.r+a.r-1., jg = smoothstep(.004,.001,abs(dj)), b = yb-.005*ga-.006*smoothstep(.7,.9,g.a)*a.r;
float cg = smoothstep(.002,.0005,abs(x+.05*sp-.01*(g.a-.5)-.004*(a.r-.5)))*smoothstep(tk,tk*.5,b);
float ar = b-sf-.004*ga, fc = smoothstep(-.004,.004,ar), th = b-tk-.004*(g.r-.5), ib = smoothstep(0.,.002,b);
float cn = (c.g-.5)*fc, gx = g.g+a.g-1.+cn+sign(dj)*smoothstep(.012,.003,abs(dj))*(1.-jg), gy = g.b+a.b-1.-cn*.5;
float ao = .4+.3*(g.r+a.r+(c.r-.5)*fc), cf = (.5+.5*exp2(-2.*q2))*(1.+.2*lamp[47].w), nw = sat(.7+.4*gy-.35*gx*q.x), dp = sat(1.-b/sf);
vec3 fr = (mix(wood,umber,.6*ao)*(1.+.05*s)*(.2+.5*nw)+sand*.25*nw*nw*nw)*cf*ao;
vec3 sl = wood*.15*ao+pale*(.6*sat(.8-.5*gy+.25*gx)+.3*dp)*dp*dp*a.r;
vec3 rk = (mix(sl,fr,fc)+sand*.1*smoothstep(.008,0.,abs(ar))*a.r)*(1.-.8*max(jg,cg));
float sh = (smoothstep(-.02,0.,b)+smoothstep(-.08,0.,yb))*.5*(1.-ib)*ve;
color.rgb *= .5+.5*smoothstep(0.,.08,th);
color = mix(mix(vec4(wood*.05*sh,sh),vec4(rk,1.),ib),color,smoothstep(-.004,.004,th));
}
if (y0 < tk && y0 > -.5) {
float s = 0.;
for (int i=1; i<21; i++) {
float f = float(i), c = fract(f*.38), e = 1.+c*c, y = tk-fract(f*.57+eye.w*.03*e)*.6, r = .003*e;
if (abs(y0-y) < r) s += smoothstep(r,0.,length(vec2(q.x-(fract(f*.75)-.5)*asp-.02*(sin(eye.w+f*2.)+tk-y),y0-y)))*(.5+.5*c)*max(step(.7,c)*.4,smoothstep(0.,-.04,y))*smoothstep(tk,tk-.04,y)*smoothstep(-.5,-.3,y);
}
color = mix(color,vec4(pale,1.),min(s*smoothstep(0.,.15,edge.y)*ve,.9));
}
}
`;

const times = (a,b) => Float32Array.from({ length:16 },(_,i) => [0,1,2,3].reduce((n,k) => n+a[i%4+4*k]*b[(i&12)+k],0));
const unit = v => v.map(n => n/hypot(...v));
const cross = ([a,b,c],[d,e,f]) => [b*f-c*e,c*d-a*f,a*e-b*d];
function look(eye,back,up) {
  const z = unit(back), x = unit(cross(up,z)), y = cross(z,x), far = a => -a[0]*eye[0]-a[1]*eye[1]-a[2]*eye[2];
  return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,far(x),far(y),far(z),1];
}
const sees = (at,way,up,wide,deep) => times([1/wide,0,0,0,0,1/wide,0,0,0,0,-1/deep,0,0,0,0,1],look(at,way,up));

// Camera, aim, focal length, exposure. He kneels
const FLIGHT = [[13,1.5,78,-2,4.5,0,1.3,1.05],[10.3,.8,61.5,-2,3.8,0,1.27,1.05],[6.7,.6,41.5,-1.9,2.9,0,1.23,1.07],[3,1.1,24,-1.2,2.3,.2,1.15,1.15],[.9,1.65,8,-.25,2.05,-6.9,1,1.3],[0,1.15,-4,0,1.15,-8,1,1.5]];

function create(canvas,phone) {
  const gl = canvas.getContext('webgl2',{ antialias:false, depth:false, failIfMajorPerformanceCaveat:true });
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info'), parallel = gl.getExtension('KHR_parallel_shader_compile');
  const floats = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  if (!parallel && !window.scVigil3D.quick || !floats || /swift|llvm|softp|software|basic r/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) return null;
  const api = { ready, resize, draw, destroy, rest:() => resize({ w:1, h:1, scale:1 }) };
  const tall = innerWidth < innerHeight, programs = [], meshes = {}, tiles = [], easels = [], sheets = [0,0].map(() => gl.createRenderbuffer()), wide = phone ? 1024 : 2048, parts = [];
  let usable, first, warm = 0, step, due, kneelers, work, hand, turn;
  const here = () => work = model(tall,() => performance.now() > due,part => parts.push(part));
  try {
    hand = new Worker(source);
    hand.onmessage = e => parts.push(e.data);
    hand.onerror = here;
    hand.postMessage(tall);
  } catch (_) { here(); }
  function destroy() {
    if (hand) hand.terminate();
    const end = gl.getExtension('WEBGL_lose_context');
    if (end) end.loseContext();
  }

  function fence() {
    first = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    gl.flush();
  }
  function program(vertex,fragment) {
    const handle = gl.createProgram();
    [vertex,fragment].forEach((source,i) => {
      const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
      gl.shaderSource(shader,`${header}#define fine ${phone ? 3 : 4}.\n${source}`);
      gl.compileShader(shader);
      gl.attachShader(handle,shader);
    });
    gl.linkProgram(handle);
    programs.push(handle);
    return handle;
  }
  function buffer(data,target) {
    gl.bindBuffer(target,gl.createBuffer());
    gl.bufferData(target,data,gl.STATIC_DRAW);
  }
  function put(name,places) {
    gl.bindBuffer(gl.ARRAY_BUFFER,meshes[name].feed);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(places),gl.DYNAMIC_DRAW);
    meshes[name].count = places.length/8;
  }
  function shape(name,raw,index,places = []) {
    const field = (i,n,wide,from,each) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,wide,from);
      gl.vertexAttribDivisor(i,each);
    };
    const { vao } = meshes[name] = { vao:gl.createVertexArray(), feed:gl.createBuffer(), index };
    gl.bindVertexArray(vao);
    buffer(raw,gl.ARRAY_BUFFER);
    if (index) {
      buffer(index,gl.ELEMENT_ARRAY_BUFFER);
      field(0,3,32,0,0);
      field(1,4,32,12,0);
      field(4,1,32,28,0);
    } else field(0,2,8,0,0);
    put(name,places);
    field(2,4,32,0,1);
    field(3,4,32,16,1);
  }
  function show(name) {
    const { vao, index, count } = meshes[name];
    gl.bindVertexArray(vao);
    gl[name === 'trees' ? 'disable' : 'enable'](gl.CULL_FACE); // Light falls through their leaves
    if (index) gl.drawElementsInstanced(gl.TRIANGLES,index.length,gl.UNSIGNED_INT,0,count);
    else gl.drawArraysInstanced(gl.TRIANGLES,0,6,count);
  }
  function plate(unit,format,w,h,data = null) {
    const deep = format === gl.DEPTH_COMPONENT24, exact = unit === 4 ? gl.NEAREST : gl.LINEAR, set = (key,value) => gl.texParameteri(gl.TEXTURE_2D,key,value);
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,tiles[unit] = tiles[unit] || gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,format,w,h,0,deep ? gl.DEPTH_COMPONENT : gl.RGBA,deep ? gl.UNSIGNED_INT : format === gl.RGBA8 ? gl.UNSIGNED_BYTE : gl.HALF_FLOAT,data);
    set(gl.TEXTURE_MIN_FILTER,unit%6 ? exact : gl.LINEAR_MIPMAP_LINEAR);
    set(gl.TEXTURE_MAG_FILTER,exact);
    set(gl.TEXTURE_WRAP_S,unit ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT);
    set(gl.TEXTURE_WRAP_T,unit ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT);
    if (unit === 1 || unit === 2) set(gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
    if (!(unit%6)) gl.generateMipmap(gl.TEXTURE_2D);
  }
  function easel([paint,depth]) {
    const handle = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,handle);
    if (paint) gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tiles[paint],0);
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tiles[depth],0);
    return handle;
  }

  function take([name,...part]) {
    if (name) return name === 1 ? lay(...part) : shape(name,...part);
    plate(0,gl.RGBA8,256,256,part[0]);
    const slant = gl.getExtension('EXT_texture_filter_anisotropic');
    if (slant) gl.texParameterf(gl.TEXTURE_2D,slant.TEXTURE_MAX_ANISOTROPY_EXT,phone ? 2 : 8);
  }
  function lay(places,round) {
    const motes = [];
    kneelers = round;
    candles.splice(0,99,...places);
    const quad = new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]);
    for (let i = 0; i < (phone ? 200 : 450); i++) {
      const a = random()*7, r = 1.05*sqrt(random());
      motes.push(r*cos(a)+.19,9*random(),r*sin(a)-7.76,0,0,.35+.65*random(),random(),random());
    }
    shape('page',quad,null,[0,0,0,0,0,0,1,0]);
    shape('fires',quad);
    shape('dust',quad,null,motes);
    for (const unit of [1,2]) plate(unit,gl.DEPTH_COMPONENT24,wide,wide);
    api.rest();
    easels.push(...[[0,1],[0,2],[3,4],[5],[6],[]].map(easel));
    sheets.forEach((sheet,i) => gl.framebufferRenderbuffer(gl.FRAMEBUFFER,i ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,sheet));
  }
  function ready(may) {
    if (gl.isContextLost()) throw new Error();
    if (usable) return true;
    // Firefox cannot say when a program is ready, and its whole page waits when another canvas is painted meanwhile. 0: nobody else may paint now.
    const busy = first && gl.getSyncParameter(first,gl.SYNC_STATUS) !== gl.SIGNALED;
    if (busy && !parallel) return 0;
    due = performance.now()+11;
    if (work) work.next();
    if (parts.length) take(parts.shift());
    if (!kneelers || parts.length) return false;
    if (parallel && programs.some(p => !gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR))) return false;
    for (const p of programs) {
      if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error();
      gl.useProgram(p);
      gl.uniformBlockBinding(p,gl.getUniformBlockIndex(p,'scene'),0);
      ['grain','sunDepth','beamDepth','paint','depth','air','bright'].forEach((name,i) => gl.uniform1i(gl.getUniformLocation(p,name),i));
    }
    if (!may || busy || !parallel && (turn = !turn)) return false; // There every second picture belongs to the others.
    if (warm < 7) {
      step = 0;
      draw({ at:.4, clock:0, px:0, py:0, top:2, bottom:-1, middle:.5 });
      warm++;
      fence();
      return parallel ? false : 0;
    }
    if (gl.getError()) throw new Error();
    return usable = true;
  }
  function resize({ w, h, scale }) {
    canvas.width = w = max(4,floor(w*scale));
    canvas.height = h = max(4,floor(h*scale));
    plate(3,gl.RGBA8,w,h);
    plate(4,gl.DEPTH_COMPONENT24,w,h);
    plate(5,gl.RGBA16F,w>>2,h>>2);
    plate(6,gl.RGBA16F,w>>2,h>>2);
    sheets.forEach((sheet,i) => {
      gl.bindRenderbuffer(gl.RENDERBUFFER,sheet);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER,4,i ? gl.DEPTH_COMPONENT24 : gl.RGBA8,w,h);
    });
  }

  const [solids,shadows,fires,veils,gleams,prints] = [[solid,matter],[solid,'void main() {}'],[fire,flame],[page,veil],[page,gleam],[page,develop]].map(pair => program(...pair));
  if (!parallel) fence();
  const uniforms = gl.createBuffer(), line = Array.from({ length:floor(long/2.5) },(_,i) => i*2.5), gate = walk.find(p => p[2] < 5.8)[3];
  let then = 0, was = 0, stir = 0, round = 0;
  // card: the page before the rock, nothing is painted behind it. Says 1: hides the sky, 2: night
  function draw({ at, card, clock, px, py, top, bottom, middle, pan = 0, near = 0, flare = 0, lintel = .16 }) {
    const w = canvas.width, h = canvas.height, s = at*2.6, t = min(5,3.636*blend(s,.9,.2)+1.73*soft(.8,1.16,s));
    const [x,y,z,tx,ty,tz,focal,light] = curve(FLIGHT,t), f = focal*(1+.06*near)*mix(w < h*.8 ? .8 : 1,min(1,1.333*w/h),soft(3.4,5,t)), shift = 2*middle-1;
    const eye = [x+.25*px*(z > 0 ? 2 : 1)+.05*sin(clock*.31),y+.02*near-.12*py+.04*sin(clock*.43),z-.42*near];
    const view = look(eye,[eye[0]-tx,eye[1]-ty,eye[2]-tz],[0,1,0]), cam = times([2*f*h/w,0,0,0,0,2*f,0,0,-pan,-shift,-1.001,-1,0,0,-.4002,0],view);
    const sunView = sees([-3,2,8],SUN,[0,1,0],33,70), beamView = sees([-.2,3,-8.4],UP,[0,0,-1],3.6,9);
    const all = [], wax = [], burning = [], lamps = [], bodies = [];
    const flicker = k => 1+.15*sin(clock*7.3+k*5)*sin(clock*3.1+k*9);
    let lead = z < 9 ? (walk.find(p => p[2] < z-3.2) || [0,0,0,long])[3] : 0, step = min(.1,max(0,clock-then))*.55;
    stir = max(stir*exp(-step*2),min(1,abs(at-was)*90));
    was = at;
    then = clock;
    line.map((s,i) => i).sort((a,b) => line[a]-line[b]).forEach(i => {
      let s = line[i], j = 0;
      if (s > gate) lead = (s = max(s+step,lead))+1.8; else if (z > 9) s += step;
      line[i] = s = s > long ? min(0,...line)-2.5 : s;
      if (s < 0 || z < -3) return;
      const k = dice[i+20], beat = s*5.46+k*3, on = soft(0,3,s)*soft(long,long-2,s);
      while (j < 78 && walk[j+1][3] < s) j++;
      const a = walk[j], b = walk[j+1], [x,y,w] = a.map((n,c) => mix(n,b[c],(s-a[3])/(b[3]-a[3]))), yaw = atan2(b[0]-a[0],b[2]-a[2]);
      const u = x+.4*sin(yaw), v = y+1.13, q = w+.4*cos(yaw);
      all.push(x,y,w,yaw,2,beat,.95+.1*k,0);
      wax.push(u,v-.16,q,0,5,0,.17,.024);
      burning.push(u,v+.02,q,k,.1,on,0,0);
      if (lamps.length < 52) { lamps.push(u,v+.1,q,1.05*on*flicker(k+i)); bodies.push(x,y+1.6,w,.3); }
    });
    while (lamps.length < 52) { lamps.push(0,0,0,0); bodies.push(0,0,0,1); }
    candles.forEach(([x,y,z,tall,r,k], idx) => {
      const lift = flare*(idx > 2 && idx < 7 ? 1 : .3);
      wax.push(x,y,z,0,5,0,tall,r);
      burning.push(x,y+tall-.004,z,k,.055*(1+.4*lift),1+.55*lift,0,0);
    });
    burning.push(-.24,2.1,-8.56,0,9,.8+.38*flare,0,0);
    for (const [x,y,z,w] of [[-.5,1.28,-7.9,.35],[.5,1.28,-7.9,.35],[-.95,.35,-7.65,.3],[.95,.35,-7.65,.3],[-1.9,.3,-8.2,.25],[1.9,.3,-8.2,.25],...niches.map(([x,y,z]) => [x,y+.3,z,.12])])
      lamps.push(x+.02*sin(clock*5+z*9),y+.02*sin(clock*7.3+x),z,w*(1+(w > .3 ? 1 : .4)*(.85*flare+.18*near))*flicker(x*3+z));
    lamps.push(.1,1.9,-1.8,mix(26,1.1,soft(17,2,z))*flicker(9),0,0,0,0);
    for (let i = 0; i < 8; i++) bodies.push(kneelers[8*i],.9,kneelers[8*i+2],.4);
    put('monks',all);
    put('wax',wax);
    put('fires',burning);

    gl.bindBufferBase(gl.UNIFORM_BUFFER,0,uniforms);
    gl.bufferData(gl.UNIFORM_BUFFER,new Float32Array([...cam,...sunView,...beamView,...view,
      ...eye,clock,w/h/2/f,.5/f,shift,light*(1+.15*flare+.05*near)*mix(1,.8,soft(.35,.95,bottom)),...unit(SUN),soft(2,-5,z),...unit(UP),0,top,bottom,w,h,...lamps,...bodies,0,0,0,0,lintel,0,0,0,stir,0,pan,flare]),gl.DYNAMIC_DRAW);
    const paint = (program,target,w,h,list,to) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER,easels[target]);
      if (!usable && step++ > warm) return;
      gl.viewport(0,0,w,h);
      gl.useProgram(program);
      if (to) {
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (target > 2 && card?.[3] > 0) {
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(...card.map((n,i) => n*(i%2 ? h : w)));
          gl.clearDepth(0);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.clearDepth(1);
          gl.disable(gl.SCISSOR_TEST);
        }
        gl.uniformMatrix4fv(gl.getUniformLocation(program,'to'),false,to);
      }
      list.forEach(show);
    };
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5,3);
    // The shadows follow every second or fourth picture
    const still = usable && round++%(z > 30 || z < 0 ? 4 : 2);
    if (z > -3 && !still) paint(shadows,0,wide,wide,['cliff','monks','trees'],sunView);
    if ((z < 12 || !usable) && !still) paint(shadows,1,wide,wide,['chapel','altar','choir'],beamView);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    paint(solids,5,w,h,[...(z > -4 ? ['monks','trees','cliff'] : []),...(z < 12 || !usable ? ['choir','wax','altar'] : []),'chapel'],cam);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,easels[2]);
    gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT,gl.NEAREST);
    paint(veils,3,w>>2,h>>2,['page']);
    paint(gleams,4,w>>2,h>>2,['page']);
    gl.activeTexture(gl.TEXTURE6);
    gl.generateMipmap(gl.TEXTURE_2D);
    paint(prints,6,w,h,['page']);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.DST_ALPHA,gl.ONE);
    paint(fires,6,w,h,z < 12 ? ['fires','dust'] : ['fires']);
    gl.disable(gl.BLEND);
    return (at > .3 && top > 1.15 && bottom < -.04)+2*(t > 4 && top > 1.35 && bottom < .86);
  }
  return api;
}
if (source) window.scVigilCave = { create };
else onmessage = ({ data }) => {
  for (const _ of model(data,() => false,part => postMessage(part,part.flatMap(a => a?.buffer || [])))) ;
  close();
};
})();
