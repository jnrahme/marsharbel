// What stands on the shelves: a cedar with an oil lamp, a fishing boat, an inkwell with its quill, a rose in a glass.
// Models from Blender, drawn here in real light, without a library. They turn with the scroll, both ways, and under a finger
// that goes sideways. Touched, each does its one small thing, and once by itself when it first comes to the middle.
// shelf.js asks for this file. The still picture stays until the model is ready, and wherever nothing may move.
// One hidden canvas has the graphics card; every piece shows its picture on a plain canvas of its own.
window.scShelfPieces = ({ still, hidden }) => {
  const root = document.documentElement, BASE = '/media/shelf/pieces/';
  // Without shelf-pieces.css a box would grow with the canvas in it, and the canvas with its box.
  if (!getComputedStyle(document.body).getPropertyValue('--piece')) return null;
  const canvas = document.createElement('canvas');
  // Without a real graphics card, drawing would hold up the scroll: there the still pictures stay. Not every browser says so when asked: its name tells.
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER))) return null;
  const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v)), smooth = v => (v = clamp(v)) * v * (3 - 2 * v), mix = (a, b, t) => a + (b - a) * t;

  /* ---------- matter and light ---------- */
  // wet: water, ink, wax: smooth. leaf: cards with holes. board: only shadow and light on the wood of the page. glass: seen through.
  // thin: paper, cloth, petals: two sides, light through them. ink: a line that grows. Everything else is solid.
  const KINDS = { wet: 1, leaf: 2, board: 3, glass: 4, thin: 5, ink: 6 };
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\nfloat fall(float a,float b,float x){return 1.-smoothstep(a,b,x);}\n';
  const PLACE = `
layout(location=0) in vec3 aPos;layout(location=1) in vec2 aN;layout(location=2) in vec2 aUv;layout(location=3) in vec4 aC;
uniform vec3 mMin,mSize;uniform mat4 mPart;uniform vec3 uSway;
vec3 place(){vec3 p=(mPart*vec4(mMin+aPos*mSize,1.)).xyz;float k=max(0.,p.y-uSway.z);p.xz+=uSway.xy*k*k;return p;}`;
  const MAIN = [PLACE + `
uniform mat4 uView;out vec3 vP;out vec3 vN;out vec2 vUv;out vec4 vC;
void main(){vec3 n=vec3(aN,1.-abs(aN.x)-abs(aN.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
vN=mat3(mPart)*n;vP=place();vUv=aUv;vC=aC;gl_Position=uView*vec4(vP,1.);}`, `
uniform sampler2D uMap,uBump;uniform sampler2DShadow uDark;uniform mat4 uSunView,mPart;uniform vec3 uSun,uEye,uFlame;uniform vec4 uMat;uniform float uFire,uEdge,uInk;uniform int uKind;
in vec3 vP;in vec3 vN;in vec2 vUv;in vec4 vC;out vec4 o;
const vec3 SKY=vec3(1.,.93,.80),WOOD=vec3(.40,.235,.11),DAY=vec3(1.,.88,.70)*2.9,FIRE=vec3(1.,.52,.16);
// How much of the sun comes here: n looks, up to so many centimetres round about.
float open(vec3 p,float soft,float n){vec3 q=(uSunView*vec4(p,1.)).xyz*.5+.5;float sum=0.;soft*=.5*length(vec3(uSunView[0].x,uSunView[1].x,uSunView[2].x));
for(float i=.5;i<n;i++){float a=i*2.4,r=sqrt(i/n)*soft;sum+=texture(uDark,vec3(q.xy+vec2(cos(a),sin(a))*r,q.z-.0005));}return sum/n;}
// The room the pieces stand in: a morning sky, the wood below, and a window at the upper left.
vec3 room(vec3 d,float r){float k=mix(.06,.5,r);vec3 c=mix(WOOD*.75,SKY*.85,smoothstep(-k,k,d.y+.02));
vec3 w=normalize(vec3(-.62,.55,.56)),a=normalize(cross(vec3(0,1,0),w)),b=cross(w,a);vec2 q=vec2(dot(d,a),dot(d,b))/max(.12,dot(d,w));
float e=mix(.02,.55,r);vec2 s=1.-smoothstep(vec2(.34,.44)-e,vec2(.34,.44)+e,abs(q));float bar=mix(smoothstep(.0,.035,min(abs(q.x),abs(q.y-.05))),1.,smoothstep(.02,.25,r));
return c+vec3(1.,.95,.84)*6.*s.x*s.y*bar*step(0.,dot(d,w))*mix(1.,.16,sqrt(r));}
void main(){
vec4 t=texture(uMap,vUv);vec3 V=normalize(uEye-vP),L=uSun;
if(uKind==3){float k=vC.r*step(gl_FragCoord.y,uEdge)*fall(11.5,13.8,abs(vP.x));if(k<.004)discard;float d=(1.-open(vP,.5,40.))*uMat.x,near=1.-t.g;
 vec3 f=uFlame-vP;float s=clamp(1.-(1.-d)*(1.-near*.8),0.,.86),l=1.-exp(-uFire*uFlame.y/pow(dot(f,f),1.5)*27.*t.r);
 o=vec4(mix(vec3(.1,.03,0.)*s,vec3(1.,.52,.2),l),mix(s,1.,l))*k;return;}
float whole=1.; // needles and petals take as much of a point as they cover
if(uKind==2){t=texture(uMap,vUv,-1.);whole=clamp((t.a-.30)/max(fwidth(t.a),.2)+.5,0.,1.);if(whole<.06)discard;}
if(uKind==5){whole=clamp((t.a-.5)/max(fwidth(t.a),.02)+.5,0.,1.);if(whole<.06)discard;}
if(uKind==6&&vUv.x>uInk)discard;
vec3 g=normalize(vN),n=normalize(mat3(mPart)*(texture(uBump,vUv).xyz*2.-1.));if(uKind==1||uKind==2||uKind==4||uKind==6)n=g;
if((uKind==5||uKind==4)&&dot(g,V)<0.){g=-g;n=-n;}
vec3 paint=pow(t.rgb,vec3(2.2)),sky=vC.rgb*2.;float rough=uMat.x,metal=uMat.y,through=uMat.z,quiet=uKind==1?.55:uKind==2?.1:uKind==6?.15:1.;
if(uKind==6)paint=uMat.yzw,metal=through=0.;
float nl=dot(n,L),see=open(vP+g*.07,.08,16.),lit=max(nl,0.)*see,nv=max(dot(n,V),.02);
vec3 H=normalize(L+V);float a=rough*rough,nh=max(dot(n,H),0.),D=a*a/(3.1416*pow(nh*nh*(a*a-1.)+1.,2.)),vh=max(dot(V,H),0.);
vec3 F0=mix(vec3(.04),paint,metal),F=F0+(1.-F0)*pow(1.-vh,5.);float G=.25/(mix(max(nl,.02),1.,a*.5)*mix(nv,1.,a*.5)+.02)*max(nl,0.);
vec3 mirror=room(reflect(-V,n),rough)*quiet,Fe=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);float free=clamp(dot(sky,vec3(.6)),0.,1.)*(1.-.9*clamp(-n.y*1.6,0.,1.)); // what faces the wood mirrors nothing bright
vec3 shine=DAY*min(D*G,8.)*F*see*(uKind==2?.3:.9)+mirror*Fe*free*mix(1.,.55,rough);
vec3 f=normalize(uFlame-vP);float fl=uFire*vC.a*vC.a*4.*mix(1.,clamp(dot(n,f)/max(dot(g,f),.3),.3,1.8),.7);
shine+=FIRE*fl*F0*pow(max(dot(reflect(-V,n),f),0.),mix(90.,4.,rough))*9.;
if(uKind==4){ // glass keeps a little light at its edges and shows the room
 float edge=pow(1.-nv,2.6),veil=clamp(edge*uMat.z+.05,0.,.85);vec3 c=paint*(sky*.62+lit*.45);c=pow(c/(1.+c*.25),vec3(1./2.2))*veil;vec3 s=shine*1.15;s=min(pow(s/(1.+s*.35),vec3(1./2.2)),1.);s*=smoothstep(.12,.75,max(s.r,s.b));
 o=vec4(c+s*(1.-veil),mix(veil,1.,max(s.r,s.b)));return;}
vec3 c=paint*(1.-metal)*(sky*.80+DAY*lit*.3183*2.1)+shine;
if(through>0.)c+=paint*DAY*through*max(-nl,0.)*see*.5;
c+=FIRE*fl*paint*(1.-metal)*2.2;
c=c*(1.02+c*.125)/(1.+c*.43); // bright, with a soft shoulder
o=vec4(pow(max(c,0.),vec3(1./2.2)),1.)*whole;}`];
  const DARK = [PLACE + `uniform mat4 uSunView;out vec2 vUv;void main(){vUv=aUv;gl_Position=uSunView*vec4(place(),1.);}`,
    `uniform sampler2D uMap;uniform int uKind;in vec2 vUv;out vec4 o;void main(){if((uKind==2||uKind==5)&&texture(uMap,vUv).a<.5)discard;o=vec4(1.);}`];
  // The flame stands upright and looks at the eye. Its body, its blue foot, the light round it and the smoke after it are drawn by numbers.
  // Light, too, is written as a colour that covers a little: Safari cuts off whatever is brighter than it is dense.
  const FLAME = [`uniform mat4 uView;uniform vec3 uFlame,uRight;out vec2 q;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c*5.+vec2(0,1.6);gl_Position=uView*vec4(uFlame+uRight*q.x+vec3(0,1,0)*q.y,1.);}`, `
uniform float uFire,uTime,uSmoke;in vec2 q;out vec4 o;
void main(){float t=uTime,y=(q.y+.95)/2.5,lean=(sin(t*1.7)*.10+sin(t*4.3+1.)*.05)*y*y;
float x=q.x-lean-(sin(q.y*3.2-t*9.)*.035+sin(q.y*5.1-t*13.)*.02)*smoothstep(.2,1.,y);
float w=.62*pow(max(y,0.),.42)*pow(max(1.-y,0.),.78)*1.55*(.96+.04*sin(t*11.))+.001;
float body=fall(w*.42,w,abs(x))*step(0.,y)*step(y,1.);
float core=fall(0.,w*.75,abs(x))*smoothstep(.02,.2,y)*fall(.35,.95,y);
vec3 c=mix(mix(vec3(1.,.62,.22),vec3(1.,.42,.05),body),vec3(1.,.78,.30),core)+vec3(1.,.93,.72)*core*core;
float blue=fall(w*.3,w*1.1,abs(x))*smoothstep(-.02,.05,y)*fall(.06,.26,y);c=mix(c,vec3(.16,.30,.95),blue*.55);
float a=clamp(body*mix(.35,1.,smoothstep(.03,.3,y))+core*.4,0.,1.);
float r=length(q-vec2(0.,.15)),glow=(.34*exp(-r*r*.55)+.13*exp(-r*.75)+(fract(sin(dot(q,vec2(12.99,78.23)))*43758.5)-.5)*.006)*fall(2.6,4.6,r)*(1.-a); // a grain, against rings
o=vec4(min(c,1.)*a+vec3(1.,.86,.5)*glow,a+glow)*uFire;
if(uSmoke>0.){float h=q.y+.7,up=(1.-uSmoke)*8.5,s=q.x-sin(h*1.5-t*2.6)*.16*h*.5-sin(h*3.4-t*3.7)*.05*h,wide=.05+h*.085;
 float v=exp(-s*s/(wide*wide))*smoothstep(0.,.5,h)*fall(up-3.,up,h)*fall(3.,6.6,h)*smoothstep(0.,.35,uSmoke)*.42;o+=vec4(vec3(.52,.48,.44)*v,v)*(1.-o.a);}}`];
  // Does the card compare depths? In the iPhone of the simulator everything would lie in the dark: there the pictures stay.
  const PROOF = ['void main(){gl_PointSize=1.;gl_Position=vec4(0,0,0,1);}', 'uniform sampler2DShadow uDark;out vec4 o;void main(){o=vec4(texture(uDark,vec3(.5)));}'];

  /* ---------- numbers ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x], blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const look = (eye, at) => { const z = unit(eye.map((v, i) => v - at[i])), x = unit(cross([0, 1, 0], z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]); };
  // Turned by a quaternion about a point, and this point brought to its new place.
  const turned = ([x, y, z, w], at, to = at) => { const m = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1]; for (let r = 0; r < 3; r++) m[12 + r] = to[r] - (m[r] * at[0] + m[4 + r] * at[1] + m[8 + r] * at[2]); return new Float32Array(m); };
  const spin = (axis, angle) => { const s = Math.sin(angle / 2); return [...unit(axis).map(v => v * s), Math.cos(angle / 2)]; };
  const both = ([a, b, c, d], [x, y, z, w]) => [d * x + a * w + b * z - c * y, d * y - a * z + b * w + c * x, d * z + a * y - b * x + c * w, d * w - a * x - b * y - c * z];
  const toward = (q, t) => { const s = q[3] < 0 ? -1 : 1, a = [q[0] * s * t, q[1] * s * t, q[2] * s * t, mix(1, q[3] * s, t)], l = Math.hypot(...a); return a.map(v => v / l); };
  const SUN = unit([-.50, .60, .62]);
  // A swing that dies away: { at, speed }, `fast` turns in a second, `calm` how soon it rests, `push` what shakes it.
  const sway = (s, dt, fast, calm, push = 0) => { const w = fast * 6.283, pull = -w * w * s.at - 2 * calm * w * s.speed + push; s.speed += pull * dt; s.at += s.speed * dt; if (!push && Math.abs(s.at) < .0012 && Math.abs(s.speed) < .008) s.at = s.speed = 0; return pull; };
  const moves = (...all) => all.some(s => s.at || s.speed);

  /* ---------- what each of them can do ---------- */
  // touch(x): a finger, in centimetres from the middle. first(): the first time in the middle of the window.
  // rest(): as its still picture shows it, when somebody looks at that already. pose(view, time): how it is drawn.
  // step(seconds): 0 at rest, 1 while something moves, 2 while only the flame flickers. tall: room above for the feather.
  const LIVES = {
    lebanon: () => {
      let lit = false, fire = 0, smoke = 0;
      const tree = { at: 0, speed: 0 };
      return {
        touch(x) { if (x < -2.6) return void (tree.speed = clamp(tree.speed + (x < -7 ? .8 : -.8), -1.2, 1.2)); lit = !lit; if (!lit) smoke = 1; },
        first() { lit = true; },
        rest() { lit = true; fire = 1; },
        step(dt) {
          fire += ((lit ? 1 : 0) - fire) * (1 - Math.exp(-dt / (lit ? .18 : .05)));
          if (!lit && fire < .01) fire = 0;
          smoke = Math.max(0, smoke - dt / 2.8);
          sway(tree, dt, 1.5, .12);
          return moves(tree) || (fire && !lit) || smoke ? 1 : lit ? 2 : 0;
        },
        pose(view, t) {
          view.fire = fire * (1 + .06 * Math.sin(t * 9.1) + .045 * Math.sin(t * 23.3 + 1) + .035 * Math.sin(t * 5.7));
          view.smoke = lit ? 0 : smoke;
          view.sway = { green: 1, wood: 1, at: [tree.at * .1, tree.at * .03, 4.4] };
        },
      };
    },
    boat: ({ roll, pitch, swing }) => {
      const side = { at: 0, speed: 0 }, long = { at: 0, speed: 0 }, net = { at: 0, speed: 0 };
      let way = 1;
      const wave = (much, x) => { side.speed += way * much; long.speed += clamp(x / 9, -1, 1) * -.16 * much; way = -way; };
      return {
        touch(x) { wave(.62, x); },
        first() { wave(.5, 3); },
        step(dt) {
          for (let k = 0; k < 4; k++) { const pull = sway(side, dt / 4, .62, .13); sway(long, dt / 4, .8, .16); sway(net, dt / 4, 1.1, .1, -pull * .8); }
          side.at = clamp(side.at, -.157, .157); long.at = clamp(long.at, -.026, .026); net.at = clamp(net.at, -.05, .2);
          return moves(side, long, net) ? 1 : 0;
        },
        pose(view) {
          // On its ends it stands a little higher, so that it never sinks into the blocks.
          const [x, y, z] = roll.at, hull = turned(both(spin(roll.axis, side.at), spin(pitch.axis, long.at)), roll.at, [x, y + Math.abs(Math.sin(long.at)) * pitch.lift, z]);
          view.move = { boat: hull, cloth: hull, heap: hull, net: mul(hull, turned(spin(swing.axis, net.at), swing.at)) };
        },
      };
    },
    ink: ({ path, nib, lean, write, off }) => {
      // Out of the ink, over to the sheet, along the line, back and down into the well: t from 0 to 1, in five seconds.
      const axis = cross(lean, write), far = Math.asin(Math.hypot(...axis));
      let t = 0, line = 0;
      const begin = () => { t ||= .001; };
      return {
        tall: 7 / 6,
        touch: begin, first: begin,
        rest() { line = 1; },
        step(dt) { if (!t) return 0; t += dt / 5.2; line = t < .24 ? Math.min(line, clamp(1 - t / .1)) : clamp((t - .24) / .56); if (t >= 1) t = 0; return 1; },
        pose(view) {
          const part = (a, b) => smooth((t - a) / (b - a)), add = (p, way, much) => p.map((v, i) => v + way[i] * much), u = clamp((t - .24) / .56), k = u * (path.length - 1), i = Math.min(k | 0, path.length - 2);
          const away = part(.09, .22) - part(.83, .95), up = add(nib, lean, 4.3 * (part(0, .11) - part(.93, 1))), hand = add(blend(path[i], path[i + 1], k - i), off, 1.4 * (1 - part(.2, .24) + part(.8, .85)));
          const at = blend(up, hand, away); at[1] += Math.sin(away * Math.PI) * .9;
          const quill = turned(spin(axis, far * away + .035 * Math.sin(u * 70) * smooth(u * 20) * smooth((1 - u) * 20)), nib, at);
          view.move = { shaft: quill, feather: quill };
          view.ink = line;
        },
      };
    },
    rose: ({ fall }) => {
      const nod = { at: 0, speed: 0 }, down = fall.map(() => 0);
      let gone = 0;
      const pluck = side => { nod.speed += side * .45; if (gone < fall.length && (!gone || down[gone - 1] > .25)) down[gone++] = .001; };
      return {
        touch(x) { pluck(x < 0 ? 1 : -1); },
        first() { pluck(1); },
        step(dt) {
          sway(nod, dt, 1.25, .13);
          let busy = moves(nod);
          down.forEach((u, k) => { if (u && u < 1) { down[k] = Math.min(1, u + dt / 2.3); busy = true; } });
          return busy ? 1 : 0;
        },
        pose(view) {
          const bow = turned(spin([.25, 0, 1], nod.at), [1.2, 6.6, 0]);
          view.move = { stem: bow, leaves: bow, bloom: bow };
          fall.forEach(({ at, to, turn, shade }, k) => {
            const u = down[k];
            if (!u) return void (view.move['petal' + (k + 1)] = bow);
            // Slow at first, then it sails from side to side and lies down as it will stay.
            const free = Math.min(1, u * 4) * (1 - u), wind = Math.sin(u * 10.5 + k), deep = u * (.5 + u * .5);
            const out = Math.sin(u * Math.PI) * 1.5 / Math.hypot(to[0], to[2]); // a bow round the glass
            const p = [mix(at[0], to[0], smooth(u * 1.4)) + wind * .8 * free + to[0] * out, mix(at[1], to[1], deep) + Math.abs(Math.cos(u * 10.5 + k)) * .5 * free, mix(at[2], to[2], smooth(u * 1.5)) + Math.cos(u * 7) * .5 * free + to[2] * out];
            view.move['petal' + (k + 1)] = turned(both(spin([.3, .2, 1], -Math.cos(u * 10.5 + k) * .9 * free), toward(turn, smooth(u * 1.1))), at, p);
            // The dark under it grows as it comes near the wood.
            const near = Math.max(0, 1 - (p[1] - to[1]) / 3) ** 2 * shade.size;
            view.move['shade' + (k + 1)] = new Float32Array([near, 0, 0, 0, 0, 1, 0, 0, 0, 0, near, 0, shade.to[0], 0, shade.to[1], 1]);
          });
        },
      };
    },
  };

  /* ---------- the graphics card ---------- */
  let tools = null, lost = false, beside = null;
  function build() {
    beside = gl.getExtension('KHR_parallel_shader_compile');
    const program = ([v, f]) => {
      const p = gl.createProgram();
      for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, HEAD + text); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p);
      return { p, u: null };
    };
    const SIZE = 1024, depth = gl.createTexture(), under = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SIZE, SIZE);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, under);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    tools = { main: program(MAIN), dark: program(DARK), flame: program(FLAME), proof: program(PROOF), depth, under, SIZE, none: gl.createVertexArray(), ready: false };
  }
  // The shaders are made beside the page where the browser can. No frame waits for them.
  async function made() {
    if (!tools) build();
    const mine = tools, all = [mine.main, mine.dark, mine.flame, mine.proof], light = new Uint8Array(4);
    while (beside && !lost && tools === mine && !all.every(({ p }) => gl.getProgramParameter(p, beside.COMPLETION_STATUS_KHR))) await new Promise(done => setTimeout(done, 30));
    if (mine.ready || lost || tools !== mine) return;
    for (const one of all) {
      if (!gl.getProgramParameter(one.p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(one.p));
      one.u = {};
      for (let i = gl.getProgramParameter(one.p, gl.ACTIVE_UNIFORMS); i--;) { const { name } = gl.getActiveUniform(one.p, i); one.u[name] = gl.getUniformLocation(one.p, name); }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, mine.under); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mine.depth); gl.useProgram(mine.proof.p); gl.viewport(0, 0, 1, 1); gl.drawArrays(gl.POINTS, 0, 1);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, light);
    if (lost = !light[0]) throw new Error();
    mine.ready = true;
  }
  // Pictures are unpacked beside the page; Safari would lose the colour under the holes of a leaf.
  const get = async src => { const r = await fetch(BASE + src, { priority: 'low' }); if (!r.ok) throw 0; return r; };
  const picture = async src => {
    if (!window.GestureEvent) return createImageBitmap(await (await get(src)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const image = new Image(); image.src = BASE + src; await image.decode(); return image;
  };
  function texture(image) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D); image.close?.();
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  }
  async function load(name) {
    const [bytes, map, bump] = await Promise.all([get(name + '.bin').then(r => r.arrayBuffer()), picture(name + '.webp'), picture(name + '-n.webp'), made()]);
    const long = new DataView(bytes).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, long))), at = 8 + long, { verts, tris } = head;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(bytes, at, verts * 16), gl.STATIC_DRAW);
    for (const [i, n, type, off] of [[0, 3, gl.UNSIGNED_SHORT, 0], [1, 2, gl.BYTE, 6], [2, 2, gl.UNSIGNED_SHORT, 8], [3, 4, gl.UNSIGNED_BYTE, 12]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, true, 16, off); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(bytes.slice(at + verts * 16, at + verts * 16 + tris * 6)), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { ...head, vao, map: texture(map), bump: texture(bump) };
  }
  // view: { w, h, dense, wide (cm across), foot (points under the feet), strip (points of wood), turn, fire, smoke, time, ink, move, sway }
  function draw(model, pen, view) {
    const W = pen.canvas.width, H = pen.canvas.height, far = 74, pitch = .1, my = (view.h / 2 - view.foot) * view.wide / view.w;
    if (canvas.width < W || canvas.height < H) { canvas.width = Math.max(canvas.width, W); canvas.height = Math.max(canvas.height, H); }
    const whole = turned(spin([0, 1, 0], view.turn), [0, 0, 0]), [lo, hi] = model.box, { reach } = model, heart = [0, hi[1] / 2, 0];
    const sunView = mul(new Float32Array([1 / reach, 0, 0, 0, 0, 1 / reach, 0, 0, 0, 0, -1 / 40, 0, 0, 0, -1, 1]), look(heart.map((v, i) => v + SUN[i] * 40), heart));
    const eye = [0, my + far * Math.sin(pitch), far * Math.cos(pitch)], seen = look(eye, [0, my, 0]), k = view.wide / 2 / far, n = 20, f = 160;
    const toView = mul(new Float32Array([1 / k, 0, 0, 0, 0, W / H / k, 0, 0, 0, 1 - view.h * view.dense / H, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]), seen);
    const { flame } = model, flameAt = flame && [0, 1, 2].map(i => whole[i] * flame[0] + whole[4 + i] * flame[1] + whole[8 + i] * flame[2]);
    const { main, dark, depth, under, SIZE } = tools;
    // Round glass is painted as it is seen from one side (`face`): however the piece turns, it goes on looking at the eye.
    const own = ({ name, at: [x, y, z] = [0, 0, 0] }) => { const side = model.face?.[name], c = Math.cos(view.turn), s = Math.sin(view.turn); return side === undefined ? whole : mul(whole, turned(spin([0, 1, 0], Math.atan2(-c * x - s * z, eye[2] + s * x - c * z) - side - view.turn), [x, y, z])); };
    const parts = (prog, wanted) => {
      gl.uniform3fv(prog.u.mMin, lo); gl.uniform3f(prog.u.mSize, hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
      gl.bindVertexArray(model.vao);
      for (const part of model.parts) {
        const kind = KINDS[part.kind] || 0;
        if (!wanted(kind)) continue;
        gl.uniformMatrix4fv(prog.u.mPart, false, view.move?.[part.name] ? mul(own(part), view.move[part.name]) : own(part));
        gl.uniform3f(prog.u.uSway, ...(view.sway?.[part.name] ? view.sway.at : [0, 0, 0]));
        gl.uniform1i(prog.u.uKind, kind);
        if (prog.u.uMat) gl.uniform4f(prog.u.uMat, part.rough || .6, ...(part.ink || [part.metal || 0, part.through || 0, 0]));
        gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_SHORT, part.first * 2);
      }
    };
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, model.map);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, model.bump);
    // What the sun sees.
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, under); gl.viewport(0, 0, SIZE, SIZE); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(dark.p); gl.uniform1i(dark.u.uMap, 0); gl.uniformMatrix4fv(dark.u.uSunView, false, sunView);
    parts(dark, kind => kind === 0 || kind === 2 || kind === 5);
    // What we see.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, canvas.height - H, W, H); gl.scissor(0, canvas.height - H, W, H); gl.enable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.useProgram(main.p);
    const { u } = main;
    gl.uniform1i(u.uMap, 0); gl.uniform1i(u.uBump, 1); gl.uniform1i(u.uDark, 2);
    gl.uniformMatrix4fv(u.uView, false, toView); gl.uniformMatrix4fv(u.uSunView, false, sunView);
    gl.uniform3fv(u.uSun, SUN); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uFlame, flameAt || [0, 99, 0]); gl.uniform1f(u.uFire, flameAt ? view.fire || 0 : 0);
    gl.uniform1f(u.uEdge, canvas.height - H + view.strip * view.dense); gl.uniform1f(u.uInk, view.ink || 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    parts(main, kind => kind === 3);
    gl.disable(gl.BLEND); gl.depthMask(true);
    parts(main, kind => kind < 2 || kind === 6);
    // Needles and petals over what stands behind them, with soft edges.
    gl.enable(gl.BLEND); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    parts(main, kind => kind === 2 || kind === 5);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    // Glass last: first its far side, then its near one.
    gl.depthMask(false); gl.enable(gl.CULL_FACE);
    for (const side of [gl.FRONT, gl.BACK]) { gl.cullFace(side); parts(main, kind => kind === 4); }
    gl.disable(gl.CULL_FACE);
    if (flameAt && (view.fire > .01 || view.smoke)) {
      const { p, u } = tools.flame;
      gl.useProgram(p); gl.bindVertexArray(tools.none);
      gl.uniformMatrix4fv(u.uView, false, toView); gl.uniform3fv(u.uFlame, flameAt); gl.uniform3f(u.uRight, seen[0], seen[4], seen[8]);
      gl.uniform1f(u.uFire, Math.min(1, view.fire)); gl.uniform1f(u.uSmoke, view.smoke || 0); gl.uniform1f(u.uTime, view.time);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    pen.clearRect(0, 0, W, H);
    pen.drawImage(canvas, 0, 0, W, H, 0, 0, W, H);
  }

  /* ---------- on the shelf ---------- */
  const style = document.createElement('style');
  style.textContent = '.shelf-piece.is-live{cursor:pointer;touch-action:pan-y pinch-zoom;-webkit-tap-highlight-color:#0000}.is-live>canvas{pointer-events:none}.is-live>img{visibility:hidden}';
  document.head.append(style);
  // A piece is 30 cm wide. It stands in the middle of the wooden top, which is as deep as in shelf-pieces.css; both grow with it.
  const WIDE = 30, FOOT = 13 / 360, STRIP = 26 / 360;
  // A new model gets a new name, boat2: browsers keep the old files for long.
  const stands = [...document.querySelectorAll('.shelf-piece')].map(box => box.piece = { box, name: box.dataset.piece, begin: LIVES[box.dataset.piece.replace(/\d+$/, '')], push: 0, speed: 0, over: 0, turn: 0 }).filter(s => s.begin);
  let frame = 0, last = 0, tall = root.clientHeight, finest = 3, slow = 0;
  function wake() { if (!frame && !hidden() && !still() && !lost) frame = requestAnimationFrame(step); }
  function cancel() { cancelAnimationFrame(frame); frame = last = 0; }
  // The covers in the window come first. To ask for the models with less haste does not help where all files share one line.
  const covers = () => [...document.querySelectorAll('.promo-card>picture>img')].some(i => { const r = i.getBoundingClientRect(); return !i.complete && seen(r) && r.right > 0 && r.left < root.clientWidth; });
  // The model takes the place of its still picture: at first as that shows it, then it turns softly to where the scroll wants it.
  async function bring(s) {
    if (s.coming || s.model || still() || lost) return;
    const mine = s.coming = {};
    try {
      while (covers() || !seen(s.box.getBoundingClientRect(), tall)) { await new Promise(done => setTimeout(done, 150)); if (still() || lost || !s.near || s.coming !== mine) throw 0; }
      const model = await load(s.name);
      if (s.coming !== mine) return; // The card went and came back meanwhile, and so another one was asked for.
      if (!tools?.ready) throw 0;
      s.model = model; sync();
    } catch { if (s.coming === mine) s.model = null; /* Its picture stays. */ }
    if (s.coming === mine) s.coming = null;
  }
  const seen = (box, round = 0) => box.width && box.bottom > -round && box.top < tall + round; // Hidden by a search it has no width.
  const place = box => clamp((box.top + box.height / 2 - tall / 2) / tall * 2, -1.3, 1.3);
  // Each model says how far it may be turned: what nobody sees up to there was left out of it. Toward the end it turns heavier.
  const aim = ({ model: { most }, push }, box) => { const x = place(box) * .4 + push, free = most * .7, rest = most - free, over = Math.abs(x) - free; return over > 0 ? Math.sign(x) * (free + rest * Math.tanh(over / rest)) : x; };
  // A step of the finger. What it pulls beyond the end is forgotten: when it comes back, the piece comes with it.
  function pull(s, step) {
    const { most } = s.model, by = place(s.box.getBoundingClientRect()) * .4;
    s.push = clamp(by + s.push + step, -most, most) - by; s.speed = 0;
  }
  function size(s) {
    s.w = s.box.clientWidth; s.h = s.box.clientHeight; s.dense = Math.min(clamp(window.devicePixelRatio || 1, 2, 3), finest); s.shown = '';
    s.canvas.width = Math.round(s.w * s.dense); s.canvas.height = Math.round(s.h * s.dense * (s.life.tall || 1));
  }
  function show(s, turn, now) {
    s.turn = turn;
    const view = { w: s.w, h: s.h, dense: s.dense, wide: WIDE, foot: s.w * FOOT, strip: s.w * STRIP, turn, time: now / 1000 };
    s.life.pose(view, view.time);
    draw(s.model, s.pen, view);
  }
  function step(now) {
    frame = 0;
    if (hidden() || still() || lost) return;
    const past = last ? Math.min(100, now - last) : 16;
    // A slow card gets fewer points to draw; single late pictures are forgiven.
    slow = last && past > 45 ? slow + 1 : Math.max(0, slow - .05);
    if (slow > 19 && finest > 1.5) { finest = 1.5; for (const s of stands) if (s.live) size(s); }
    last = now;
    let more = false;
    for (const s of stands) {
      if (!s.live) continue;
      const box = s.box.getBoundingClientRect();
      if (!seen(box)) continue;
      if (!s.met && s.front < .05 && Math.abs(place(box)) < .45) { s.met = true; s.life.first(); }
      // Under the finger it follows at once; let go, it comes back softly.
      if (!s.finger) for (let rest = past; rest > 0; rest -= 8) { const dt = Math.min(8, rest) / 1000; s.speed += ((s.over - s.push) * 70 - s.speed * 15) * dt; s.push += s.speed * dt; }
      s.front *= Math.exp(-past / 170);
      const turn = aim(s, box) * (1 - s.front), busy = s.life.step(past / 1000), pose = turn.toFixed(3);
      // Only the flame flickers: thirty pictures a second are enough.
      if (busy === 1 || pose !== s.shown || (busy && now - s.drawn > 30)) { show(s, turn, now); s.shown = pose; s.drawn = now; }
      if (busy || s.front > .004 || !s.finger && (Math.abs(s.over - s.push) > .001 || Math.abs(s.speed) > .01)) more = true;
    }
    if (more) wake();
    else last = 0;
  }
  // Stopped, everything goes back to the card; on paper it only waits.
  const loss = gl.getExtension('WEBGL_lose_context'), paper = matchMedia('print');
  let given = false;
  function sync() {
    cancel();
    if (loss && !lost && still() && !paper.matches) { given = lost = true; loss.loseContext(); }
    else if (given && !still()) { given = false; setTimeout(() => loss.restoreContext()); }
    const calm = still() || lost;
    for (const s of stands) {
      const live = !!s.model && !calm;
      if (live && !s.live) {
        const box = s.box.getBoundingClientRect(), here = seen(box);
        // It begins as its still picture shows it, every time.
        s.life = s.begin(s.model); s.met = false;
        if (here) s.life.rest?.();
        if (!s.canvas) { s.canvas = document.createElement('canvas'); s.pen = s.canvas.getContext('2d'); s.canvas.style.cssText = `top:auto;height:${(s.life.tall || 1) * 100}%`; }
        s.front = here ? 1 : 0; s.push = s.speed = 0;
        size(s); show(s, aim(s, box) * (1 - s.front), performance.now()); s.box.append(s.canvas);
      }
      if (!live && s.live) s.canvas.remove();
      s.live = live;
      s.box.classList.toggle('is-live', live);
      if (!calm && s.near) bring(s);
    }
    wake();
  }
  const near = new IntersectionObserver(all => {
    for (const { target, isIntersecting } of all) { const s = stands.find(({ box }) => box === target); s.near = isIntersecting; if (isIntersecting) bring(s); }
    wake();
  }, { rootMargin: '90% 0px' });
  for (const s of stands) {
    const { box } = s, along = e => (e.clientX - box.getBoundingClientRect().left) / s.w - .5;
    near.observe(box);
    box.addEventListener('pointerdown', e => { if (!s.live || e.button || !e.isPrimary && !s.finger) return; if (s.finger) { s.finger = null; s.moved = true; return wake(); } s.finger = { x: e.clientX, id: e.pointerId }; s.moved = false; });
    box.addEventListener('pointermove', e => {
      if (!s.live) return;
      if (s.finger?.id === e.pointerId) {
        const way = e.clientX - s.finger.x;
        // Where it is known to turn the piece, it begins from there: nothing jumps after it.
        if (s.moved) pull(s, way / s.w * 3.4);
        else if (Math.abs(way) > 6) { s.moved = true; box.setPointerCapture(s.finger.id); }
        if (s.moved) s.finger.x = e.clientX;
      } else if (e.pointerType === 'mouse') s.over = along(e) * .3;
      wake();
    });
    const free = () => { s.finger = null; wake(); };
    box.addEventListener('mousedown', e => e.preventDefault()); // Safari would mark the words below.
    box.addEventListener('pointerup', free);
    box.addEventListener('pointercancel', free);
    box.addEventListener('pointerleave', () => { s.over = 0; free(); });
  }
  // The window listens, as for the cranes: some screen readers would call the thing itself clickable.
  addEventListener('click', e => {
    const s = stands.find(({ box }) => box.contains(e.target));
    if (!s?.live || s.moved) return;
    s.met = true;
    s.life.touch((e.clientX - s.box.getBoundingClientRect().left - s.w / 2) * WIDE / s.w);
    wake();
  });
  addEventListener('scroll', wake, { passive: true });
  new ResizeObserver(() => { tall = root.clientHeight; for (const s of stands) if (s.live && (s.box.clientWidth !== s.w || s.box.clientHeight !== s.h)) { size(s); if (s.w) show(s, s.turn, performance.now()); } wake(); }).observe(root);
  addEventListener('resize', () => { tall = root.clientHeight; wake(); });
  const rouse = () => hidden() ? cancel() : wake();
  new MutationObserver(rouse).observe(root, { attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', rouse);
  // A lost card: the still pictures stand there again, and the models come back with the card. Its sheet must be made anew.
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; sync(); });
  canvas.addEventListener('webglcontextrestored', () => { canvas.width = canvas.width; lost = false; tools = null; for (const s of stands) s.model = s.coming = null; sync(); });
  sync();
  return { sync, stands, show };
};
