/* The gallery: an entrance and a row of rooms seen through their arches. No library. Units are metres, the visitor walks toward -z.
   The page below it stays complete; this view only appears once it can draw. */
const H = 5.4, STEP = 2.75, ARCH = 1.75, SPRING = 2.7, EYE = 1.72, T = .55;
const ENTRY = 7.5, SIGN_TOP = 5.2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const M = { mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[i * 4 + j] += b[i * 4 + k] * a[k * 4 + j]; return o; },
  eye(p, yaw, pitch) { const c = Math.cos(yaw), s = Math.sin(yaw), d = Math.cos(pitch), e = Math.sin(pitch), X = [c, 0, -s], Y = [s * e, d, c * e], Z = [s * d, -e, c * d]; return new Float32Array([X[0], Y[0], Z[0], 0, X[1], Y[1], Z[1], 0, X[2], Y[2], Z[2], 0, -(X[0] * p[0] + X[1] * p[1] + X[2] * p[2]), -(Y[0] * p[0] + Y[1] * p[1] + Y[2] * p[2]), -(Z[0] * p[0] + Z[1] * p[1] + Z[2] * p[2]), 1]); },
  lens(f, a, n, z, shift) { return new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, 0, shift, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]); } };
const VS = `#version 300 es
in vec3 p; in vec3 n; in vec2 u; uniform mat4 cam; uniform float flip; out vec3 P; out vec3 N; out vec2 U;
void main(){ P=p; N=n; U=u; vec3 q=p; q.y*=flip; gl_Position=cam*vec4(q,1.); }`;
const FS = `#version 300 es
precision highp float; in vec3 P; in vec3 N; in vec2 U; out vec4 o;
uniform vec3 eye, tint, glow, haze, wall; uniform float flip, kind, open, time, lit, wide; uniform vec2 span, screen; uniform int count; uniform vec4 lamp[14], aim[14]; uniform vec2 half_[14]; uniform sampler2D art, mirror;
const float TOP=${H.toFixed(1)};
float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)+vec2(.11,.37)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return .5*noise(p)+.3*noise(p*2.1+7.)+.2*noise(p*4.3+3.); }
// Lamps hang from the rail and look at their picture: a cone, falling off with distance and angle.
vec3 spots(vec3 n, out float shade){ float e=0.; shade=1.;
  for(int i=0;i<count;i++){ vec3 L=lamp[i].xyz, A=aim[i].xyz, D=P-L; float r2=dot(D,D); if(r2>60.) continue; vec3 d=D/sqrt(r2); float c=dot(d,normalize(A-L)); e+=lamp[i].w*(smoothstep(.80,.97,c)+.10*smoothstep(.45,.85,c))*max(0.,dot(-d,n))*13.5/r2;
    bool front=aim[i].w>.5, same=front?(n.z>.5&&abs(P.z-A.z)<.3):n.x*A.x<-.5; if(kind<.5&&same){ vec2 q=vec2(front?P.x-A.x:P.z-A.z,P.y-A.y); vec2 b=max(abs(q+vec2(0.,.10))-half_[i],0.), k=max(abs(q+vec2(0.,.02))-half_[i],0.); float under=smoothstep(half_[i].y+.02,half_[i].y-.45,q.y); shade*=1.-.46*lamp[i].w*under*exp(-dot(b,b)*20.)-.26*under*exp(-dot(k,k)*420.); } }
  return (e/(1.+e*.95))*1.22*vec3(1.05,.98,.88); }
void main(){
  vec3 V=eye-P; if(flip<0.) V.y=eye.y+P.y; float d=length(V), a=1., S; vec3 n=normalize(N), c; bool inside=P.z<.0;
  // Daylight: the slit in the ceiling is a long lamp. Every corner keeps a little of the light for itself.
  float dy=max(TOP-P.y,.05), dx=abs(P.x), rr=dx*dx+dy*dy+(abs(n.z)>.5?1.1:0.), day=inside?2.3*dy*(abs(n.y)>.5?(n.y>0.?dy:0.):abs(n.x)>.5?dx:.55*sqrt(rr))/(rr*sqrt(rr)):0.;
  float ends=inside?(1.-.26*exp(-(span.x-P.z)*1.7))*(1.-.26*exp(-(P.z-span.y)*1.7)):1.;
  float foot=1.-.24*exp(-P.y*3.4)-.07*exp(-P.y*.9), head=1.-.14*exp(-(TOP-P.y)*1.8), side=inside?1.-.34*exp(-(wide-dx)*1.9):1.;
  if(kind<.5){ // plaster
    float rim=9.; if(abs(N.z)>.5){ rim=(P.y>${SPRING.toFixed(2)}?length(vec2(P.x,P.y-${SPRING.toFixed(2)})):dx)-${ARCH.toFixed(2)}; a=clamp(rim/max(fwidth(rim),.0001)+.5,0.,1.); if(a<.02) discard; }
    vec2 g=abs(N.x)>.5?P.zy:P.xy; float e=.012, h0=fbm(g*34.), bx=fbm((g+vec2(e,0.))*34.)-h0, by=fbm((g+vec2(0.,e))*34.)-h0; vec3 m=normalize(n+(abs(N.x)>.5?vec3(0.,by,bx):vec3(bx,by,0.))*.10);
    vec3 E=spots(m,S); float ao=foot*(inside?head*(abs(N.z)>.5?side*.97+.03:ends):1.);
    vec3 light=(inside?.64:.84)*vec3(1.045,1.,.935)*ao*mix(vec3(1.),tint/max(max(tint.r,tint.g),tint.b),.35)+day*vec3(.97,.99,1.03)*ao+E;
    c=tint*light*S*(1.+.030*(fbm(g*1.3)-.5)); float skirt=smoothstep(.165,.160,P.y); c=mix(c,mix(tint,vec3(.95,.92,.87),.55)*light*(1.08+.14*smoothstep(.150,.158,P.y)),skirt); c*=1.-.35*smoothstep(.02,.0,abs(P.y-.163));
    if(P.z>-.1&&abs(N.z)>.5&&P.z<.1){ float t=rim/.07; c=mix(vec3(.72,.50,.25)*(.45+.75*pow(max(0.,sin(clamp(t,0.,1.)*3.14)),2.)+E*.4),c,smoothstep(1.,1.12,t)); }
  } else if(kind<1.5){ // oak boards under satin lacquer
    float row=floor(P.x/.19); vec2 b=vec2(P.x/.19,(P.z+hash(vec2(row,3.))*2.4)/2.4); vec2 id=vec2(row,floor(b.y)); float one=hash(id+.5), two=hash(id*1.7+9.); vec2 q=vec2(P.x*1.+two*40.,P.z*.055+one*9.); float ring=fbm(vec2(q.x*22.+fbm(q*vec2(3.,9.))*3.,q.y*16.)), fine=noise(vec2(P.x*420.,P.z*7.+one*30.)), near=smoothstep(14.,3.,d); vec3 wood=mix(vec3(.60,.415,.255),vec3(.78,.585,.385),clamp(one*.55+ring*.62,0.,1.)); wood*=1.-.10*near*(fine-.5)-.16*smoothstep(.62,.80,ring);
    vec2 f=abs(fract(b)-.5); vec2 px=vec2(fwidth(P.x)/.19,fwidth(P.z)/2.4)*1.3+1e-5, thin=vec2(.013,.0011), seam=max(thin,px); vec2 cut=(1.-smoothstep(vec2(0.),seam,.5-f))*min(vec2(1.),thin/seam*1.25); float gap=max(cut.x,cut.y); wood*=1.-.55*gap;
    vec3 E=spots(vec3(0.,1.,0.),S); float ao=inside?(1.-.42*exp(-(wide-dx)*2.2)):1.-.45*exp(-P.z*2.4); c=wood*(vec3(inside?.50:.62)*ao+day*vec3(.95,.98,1.04)*ao+E*.9);
    if(!inside) c+=wood*glow*open*1.05*exp(-P.x*P.x*(1.7/(1.+P.z*.55))-P.z*.40);
    float cosv=clamp(V.y/max(d,.01),0.,1.), F=.045+.62*pow(1.-cosv,3.6); vec2 uv=gl_FragCoord.xy/screen; uv+=vec2((one-.5)*.010+(ring-.5)*.004,(two-.5)*.006)*(1.-gap); float rough=1.6+1.5*ring+1.3*cosv;
    vec3 R=vec3(0.); for(int k=0;k<5;k++){ float t=float(k)-2.; R+=textureLod(mirror,uv+vec2(t*.0011,t*.0052),rough).rgb*(k==2?.32:.17); } c=mix(c,R,F*(1.-.8*gap));
  } else if(kind<2.5){ // ceiling: a recessed skylight with slender bars
    float in_=dx-.56; vec3 E=vec3(.10*exp(-dx*.5)); c=tint*(vec3(.72,.71,.69)*side*ends+E); c*=1.-.30*smoothstep(.09,.0,in_)*step(0.,in_);
    float bar=smoothstep(.030,.022,abs(fract(P.z/1.6)-.5)*1.6); vec3 sky=mix(vec3(1.,.97,.90),glow,.35)*(2.1-.35*noise(vec2(P.z*.35,time*.02))); sky=mix(sky,vec3(.62,.60,.56),bar); c=mix(sky,c,smoothstep(-.012,.012,in_));
  } else if(kind<3.5){ // the picture under its lamp
    vec3 t=texture(art,U).rgb; vec3 E=spots(n,S); float l=(.93+.10*(1.-U.y))*lit; c=mix(vec3(.40,.38,.35),t,open)*l; vec3 R=reflect(-V/d,n); float sheen=smoothstep(.10,.0,abs(P.x+R.x*(TOP-P.y)/max(R.y,.02))-.5)*step(.05,R.y); c+=vec3(.030)*sheen; c*=1.-.28*smoothstep(.022,.0,U.y)-.12*smoothstep(.016,.0,min(U.x,1.-U.x));
  } else if(kind<4.5){ // wood and metal: frames, doors, rail
    vec3 E=spots(n,S), v=V/d; float g=1.+.16*(fbm(vec2(dot(P,vec3(.3,1.,.7))*3.,(P.z+P.x)*46.))-.5); vec3 light=vec3(inside?.40:.52)*(.78+.22*n.y)+day*.5+E; float sp=pow(max(0.,dot(normalize(v+vec3(0.,1.,0.)),n)),28.); c=tint*light*g+vec3(.16)*sp+vec3(.05)*pow(1.-max(0.,dot(v,n)),4.);
    if(open>.5){ float w=U.x*22.,k=abs(fract(w)-.5)*2.; float grain=fbm(vec2(U.x*70.+floor(w)*3.,P.y*1.1)); vec3 rib=normalize(n+vec3((fract(w)-.5)*1.5,0.,0.)); float face=.46+.44*max(0.,dot(normalize(vec3(.35,.7,.8)),rib)); c=tint*(face+E*.8)*(.62+.42*sqrt(max(0.,1.-k*k)))*(.80+.42*grain)+vec3(.10)*pow(max(0.,dot(normalize(v+vec3(0.,.6,.2)),rib)),24.); c*=1.-.35*exp(-P.y*3.);
      float e=(U.x-.90)/.018, bar=smoothstep(1.,.82,abs(e))*step(.75,P.y)*step(P.y,2.35); c*=1.-.45*smoothstep(3.2,1.,abs(e-.8))*step(.72,P.y)*step(P.y,2.36)*(1.-bar); c=mix(c,vec3(.80,.56,.27)*(.35+1.1*pow(max(0.,1.-abs(e+.25)),1.5))+vec3(.35)*pow(max(0.,1.-abs(e+.35)*2.4),4.),bar); }
  } else if(kind<5.5){ vec4 t=texture(art,U); if(t.a<.02) discard; c=tint; a=t.a; }
  else { c=glow*(1.+2.4*lit); } // the glass of a lamp
  float fog=1.-exp(-max(0.,d-10.)*.011); c=mix(c,haze*.86,fog*(kind<4.6?1.:.4)); o=vec4(max(c,0.),a);
}`;
// The last touch of the lens: light spills from what is truly bright, whites roll off softly, corners fall away.
const END = `#version 300 es
precision highp float; uniform sampler2D view; uniform vec2 size; uniform float time; out vec4 o; vec3 far(vec2 u,float l){ vec2 e=exp2(l)/size*.75; return (textureLod(view,u+e*vec2(1,1),l).rgb+textureLod(view,u+e*vec2(-1,1),l).rgb+textureLod(view,u+e*vec2(1,-1),l).rgb+textureLod(view,u+e*vec2(-1,-1),l).rgb)*.25; }
void main(){ vec2 u=gl_FragCoord.xy/size; vec3 c=texture(view,u).rgb, b=max(far(u,3.)-1.,0.)*.30+max(far(u,4.)-.98,0.)*.34+max(far(u,5.)-.94,0.)*.36+max(far(u,6.)-.90,0.)*.30; c+=b*vec3(1.,.95,.86); vec2 q=(u-.5)*vec2(min(1.,size.x/size.y),1.); c*=1.-.22*smoothstep(.18,.62,dot(q,q)*1.6);
  c=mix(c,.80+.20*(1.-exp(-(c-.80)/.20)),step(.80,c)); float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+time)*43758.5453); o=vec4(pow(c,vec3(.95))+(g-.5)*.012,1.); }`;
const serif = px => `500 ${px}px ${getComputedStyle(box).getPropertyValue('--serif')}`;
// Frames as Printful makes them.
const FRAMES = { black: '#26221f', oak: '#b58a5e', white: '#f4f1ea' };
function gallery(canvas, rooms, opts = {}) {
  const W = canvas.clientWidth < canvas.clientHeight * .8 ? 2.75 : 4.6;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  // Software WebGL can queue several full-screen frames before the timing
  // feedback arrives. Bound the very first frame, including after a filter change.
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(
    gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
  );
  const samples = software ? 0 : Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); ['p', 'n', 'u'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
  const U = {}; for (const n of ['cam', 'flip', 'eye', 'tint', 'glow', 'haze', 'kind', 'open', 'time', 'lit', 'count', 'lamp', 'half_', 'art', 'aim', 'wall', 'wide', 'span', 'screen', 'mirror']) U[n] = gl.getUniformLocation(pr, n);
  gl.uniform1i(U.mirror, 1); gl.uniform1f(U.wide, W);
  // Three canvases behind the canvas: the mirrored rooms for the floor, the smooth picture, and the picture the lens reads.
  const deep = !software && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const FORM = deep ? gl.RGBA16F : gl.RGBA8, stage = {};
  const lens = gl.createProgram(); gl.attachShader(lens, sh(gl.VERTEX_SHADER, `#version 300 es
void main(){ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.); }`)); gl.attachShader(lens, sh(gl.FRAGMENT_SHADER, END)); gl.linkProgram(lens); if (!gl.getProgramParameter(lens, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(lens)); const LU = { size: gl.getUniformLocation(lens, 'size'), time: gl.getUniformLocation(lens, 'time') };
  const sheet = (w, h) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(w, h))), FORM, w, h); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.activeTexture(gl.TEXTURE0); return { t, f, w, h }; };
  const store = (form, w, h, at, n) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); n ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, form, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, form, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, b); return b; };
  const setStage = (w, h) => { for (const x of [stage.back, stage.front]) if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } (stage.kept || []).forEach(b => gl.deleteRenderbuffer(b)); if (stage.soft) gl.deleteFramebuffer(stage.soft);
    stage.back = sheet(Math.max(2, w >> 1), Math.max(2, h >> 1)); stage.kept = [store(gl.DEPTH_COMPONENT24, stage.back.w, stage.back.h, gl.DEPTH_ATTACHMENT, 0)]; stage.front = sheet(w, h); stage.soft = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, stage.soft); stage.kept.push(store(FORM, w, h, gl.COLOR_ATTACHMENT0, samples), store(gl.DEPTH_COMPONENT24, w, h, gl.DEPTH_ATTACHMENT, samples)); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('stage'); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
  const rgb = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 1.15)), ease = t => t * t * (3 - 2 * t);
  const buf = gl.createBuffer(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); });
  // ---- Everything that stands still goes into one buffer; a part remembers where it is.
  const data = []; const quad = (a, b, c, d, n) => { const s = data.length / 8, v = (p, u) => data.push(...p, ...n, ...u); v(a, [0, 1]); v(b, [1, 1]); v(c, [1, 0]); v(a, [0, 1]); v(c, [1, 0]); v(d, [0, 0]); return [s, 6]; };
  // The walk ends at a picture: the last room gives its first one to the end wall.
  const last = rooms.at(-1).pictures[0], hung = rooms.map((room, i) => i === rooms.length - 1 ? { ...room, pictures: room.pictures.slice(1) } : room);
  const RAIL = w => w - 1.35, can = q => { const [x, y, z] = q.lamp, A = q.aim, l = Math.hypot(A[0] - x, A[1] - y, A[2] - z), D = [(A[0] - x) / l, (A[1] - y) / l, (A[2] - z) / l], E = q.aim[3] ? [1, 0, 0] : [0, 0, 1], F = [D[1] * E[2] - D[2] * E[1], D[2] * E[0] - D[0] * E[2], D[0] * E[1] - D[1] * E[0]], at = (t, a, r) => [0, 1, 2].map(i => q.lamp[i] + D[i] * t + (E[i] * Math.cos(a) + F[i] * Math.sin(a)) * r), out = a => [0, 1, 2].map(i => E[i] * Math.cos(a) + F[i] * Math.sin(a)); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, b = a + Math.PI / 6; quad(at(-.12, a, .052), at(-.12, b, .052), at(.10, b, .052), at(.10, a, .052), out(a + .26)); quad(at(-.12, a, .052), at(-.12, b, .052), at(-.12, b, 0), at(-.12, a, 0), D.map(v => -v)); } for (const [u, w] of [[-.008, .008]]) quad([x + u, y, z], [x + w, y, z], [x + w, H, z], [x + u, H, z], [0, 0, 1]); q.glass = [data.length / 8, 0]; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, b = a + Math.PI / 6; quad(at(.085, a, .044), at(.085, b, .044), at(.085, b, 0), at(.085, a, 0), D); } q.glass[1] = 72; };
  let far = 0; const parts = hung.map((room, i) => { const L = Math.max(room.id === 'lebanese-saints' && hung.length > 1 ? 16 : 8, Math.ceil(room.pictures.length / 2) * STEP + 2.6), z0 = far, z1 = far = z0 - L, R = { room, z0, z1, wall: [], floor: 0, ceil: 0, pics: [] };
    R.wall.push(quad([-W, 0, z0], [-W, 0, z1], [-W, H, z1], [-W, H, z0], [1, 0, 0]), quad([W, 0, z1], [W, 0, z0], [W, H, z0], [W, H, z1], [-1, 0, 0]), quad([-W, 0, z0 - T], [W, 0, z0 - T], [W, H, z0 - T], [-W, H, z0 - T], [0, 0, -1]), quad([-W - 6, 0, z0], [W + 6, 0, z0], [W + 6, H + (i ? 0 : 3), z0], [-W - 6, H + (i ? 0 : 3), z0], [0, 0, 1]));
    const jamb = data.length / 8, S = 64, pt = k => { const t = k / S; if (t < .25) return [-ARCH, SPRING * t * 4]; if (t > .75) return [ARCH, SPRING * (1 - t) * 4]; const a = Math.PI * (1 - (t - .25) * 2); return [ARCH * Math.cos(a), SPRING + ARCH * Math.sin(a)]; }; for (let k = 0; k < S; k++) { const [x, y] = pt(k), [X, Y] = pt(k + 1), l = Math.hypot(X - x, Y - y) || 1; quad([x, y, z0], [X, Y, z0], [X, Y, z0 - T], [x, y, z0 - T], [(Y - y) / l, -(X - x) / l, .01]); } R.jamb = [jamb, S * 6];
    const fw = i ? W : W + 6; R.floor = quad([-W, 0, i ? z0 : 0], [W, 0, i ? z0 : 0], [W, 0, z1], [-W, 0, z1], [0, 1, 0]); if (!i) R.porch = quad([-fw, 0, 12], [fw, 0, 12], [fw, 0, 0], [-fw, 0, 0], [0, 1, 0]); R.ceil = quad([-W, H, z0], [W, H, z0], [W, H, z1], [-W, H, z1], [0, -1, 0]);
    // Follow the visitor around the walls. The painting visible to the right is the next one.
    const turn = Math.ceil(room.pictures.length / 2);
    const side = [room.pictures.slice(0, turn), room.pictures.slice(turn).reverse()]; side.forEach((list, s) => { const X = s ? W : -W, n = [s ? -1 : 1, 0, 0], in_ = s ? -1 : 1, gap = (L - 2.4) / Math.max(list.length, 1); list.forEach((pic, k) => { const h = ((pic.width > pic.height) ? 1.75 : 2.45) * (pic.size || 1), w = h * (pic.width / pic.height), z = z0 - 1.55 - gap * (k + .5), y = 1.95, q = { pic, x: X, y, z, w, h, n: in_, side: s, tex: null, on: 0, at: i, frame: [] };
      const f = .075, D = .085, box = (za, zb, ya, yb) => { const x = X + in_ * D, P = (yy, zz, xx = x) => [xx, yy, zz], flip = s ? 1 : 0; const A = flip ? [zb, za] : [za, zb]; q.frame.push(quad(P(ya, A[0]), P(ya, A[1]), P(yb, A[1]), P(yb, A[0]), n), quad(P(yb, za), P(yb, zb), P(yb, zb, X), P(yb, za, X), [0, 1, 0]), quad(P(ya, za), P(ya, zb), P(ya, zb, X), P(ya, za, X), [0, -1, 0]), quad(P(ya, za), P(yb, za), P(yb, za, X), P(ya, za, X), [0, 0, 1]), quad(P(ya, zb), P(yb, zb), P(yb, zb, X), P(ya, zb, X), [0, 0, -1])); };
      const hw = w / 2, hh = h / 2; box(z + hw + f, z - hw - f, y + hh, y + hh + f); box(z + hw + f, z - hw - f, y - hh - f, y - hh); box(z + hw + f, z + hw, y - hh, y + hh); box(z - hw, z - hw - f, y - hh, y + hh);
      const x = X + in_ * .03, a = s ? z - hw : z + hw, b = s ? z + hw : z - hw; q.face = quad([x, y - hh, a], [x, y - hh, b], [x, y + hh, b], [x, y + hh, a], n); R.pics.push(q); }); });
    const sw = 2.9; R.sign = quad([-sw / 2, 4.62, z0 + .02], [sw / 2, 4.62, z0 + .02], [sw / 2, SIGN_TOP, z0 + .02], [-sw / 2, SIGN_TOP, z0 + .02], [0, 0, 1]);
    // The rail under the ceiling and a small lamp for every picture.
    R.rail = [data.length / 8, 0]; for (const s of [-1, 1]) { const x = s * RAIL(W), y = H - .16, a = z0 - T, b = z1, k = .022; quad([x - k, y, a], [x + k, y, a], [x + k, y, b], [x - k, y, b], [0, -1, 0]); quad([x - s * k, y, a], [x - s * k, y, b], [x - s * k, y + .04, b], [x - s * k, y + .04, a], [-s, 0, 0]); }
    for (const q of R.pics) { q.lamp = [q.side ? RAIL(W) : -RAIL(W), H - .34, q.z]; q.aim = [q.x, q.y + .12, q.z, 0]; can(q); } R.rail[1] = data.length / 8 - R.rail[0]; return R; });
  const end = far; const back = quad([-W, 0, end], [W, 0, end], [W, H, end], [-W, H, end], [0, 0, .4]);
  // A picture on a wall that faces the visitor.
  const facing = (pic, x, y, z, h) => { const w = h * pic.width / pic.height, f = .08, D = .09, frame = []; for (const [a, b, c, d] of [[x - w / 2 - f, x + w / 2 + f, y + h / 2, y + h / 2 + f], [x - w / 2 - f, x + w / 2 + f, y - h / 2 - f, y - h / 2], [x - w / 2 - f, x - w / 2, y - h / 2, y + h / 2], [x + w / 2, x + w / 2 + f, y - h / 2, y + h / 2]]) frame.push(quad([a, c, z + D], [b, c, z + D], [b, d, z + D], [a, d, z + D], [0, 0, 1]), quad([a, d, z + D], [b, d, z + D], [b, d, z], [a, d, z], [0, 1, 0]), quad([a, c, z + D], [a, d, z + D], [a, d, z], [a, c, z], [-1, 0, 0]), quad([b, c, z + D], [b, d, z + D], [b, d, z], [b, c, z], [1, 0, 0])); return { pic, x, y, z, w, h, front: true, tex: null, on: 0, frame, face: quad([x - w / 2, y - h / 2, z + .035], [x + w / 2, y - h / 2, z + .035], [x + w / 2, y + h / 2, z + .035], [x - w / 2, y + h / 2, z + .035], [0, 0, 1]) }; };
  const portraits = rooms.flatMap(room => room.pictures).filter(p => p.width < p.height);
  const heroes = [...new Set([portraits[0], portraits.at(-1)])].filter(Boolean).map((pic, k) => Object.assign(facing(pic, k ? 4.7 : -4.7, 2.25, 0, 2.6), { on: 1 })); for (const q of heroes) { q.lamp = [q.x, H + .1, 1.75]; q.aim = [q.x, q.y + .12, 0, 1]; }
  if (last) parts.at(-1).pics.push(Object.assign(facing(last, 0, 2.6, far, last.width > last.height ? 2.6 : 3.5), { at: parts.length - 1 })); const final = last && parts.at(-1).pics.at(-1); if (final) { final.lamp = [0, H - .34, far + 1.7]; final.aim = [0, final.y + .1, far, 1]; }
  const doors = data.length / 8, DV = 12; for (let i = 0; i < DV * 8; i++) data.push(0);
  const base = new Float32Array(data); gl.bufferData(gl.ARRAY_BUFFER, base, gl.DYNAMIC_DRAW);
  // Dust in the daylight: points without a buffer, moved by the shader.
  const dust = gl.createProgram(); gl.attachShader(dust, sh(gl.VERTEX_SHADER, `#version 300 es
uniform mat4 cam; uniform vec4 at; out float A; float h(float n){ return fract(sin(n*91.7)*47453.5); }
void main(){ float i=float(gl_VertexID); vec3 q=vec3((h(i)-.5)*3.2+.25*sin(at.x*.21+i),mod(h(i+.3)*5.-at.x*(.02+.03*h(i+.7)),5.)+.2,0.); q.z=at.y-1.2-mod(h(i+.5)*11.+at.y,11.); gl_Position=cam*vec4(q,1.); float d=at.y-q.z; A=smoothstep(1.2,2.6,d)*smoothstep(12.2,8.,d)*(.35+.65*abs(sin(at.x*.35+i*2.1))); gl_PointSize=clamp(at.z*(.010+.012*h(i+.9))/d,1.,9.); }`)); gl.attachShader(dust, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision mediump float; in float A; out vec4 o; void main(){ float r=length(gl_PointCoord-.5)*2.; o=vec4(1.,.93,.78,A*.55*max(0.,1.-r*r)); }`)); gl.linkProgram(dust); if (!gl.getProgramParameter(dust, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(dust)); const air = gl.createVertexArray(), DU = { cam: gl.getUniformLocation(dust, 'cam'), at: gl.getUniformLocation(dust, 'at') };
  const texture = src => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8 && gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
  const words = text => { const c = document.createElement('canvas'); c.width = 1160; c.height = 232; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = serif(128); g.fillText(text, 580, 122); return texture(c); };
  // Four pictures travel at a time, always the ones nearest to the visitor. Before the doors that is only what can be seen there.
  const requests = new AbortController();
  const ready = [];
  let busy = 0;
  function fetchArt(list) {
    for (const q of list) {
      if (busy > 3) return;
      if (q.asked) continue;
      q.asked = true;
      busy++;
      fetch(q.pic.url, { signal: requests.signal })
        .then(response => {
          if (!response.ok) throw Error(response.status);
          return response.blob();
        })
        .then(blob => createImageBitmap(blob))
        .then(bitmap => requests.signal.aborted ? bitmap.close() : ready.push([q, bitmap]))
        .catch(() => { q.dead = true; rest = ''; })
        .finally(() => { busy--; wake(); });
    }
  }
  // ---- The visitor. Keep the catalogue order even where two facing walls share a row.
  const v = { s: opts.start ?? ENTRY, vs: 0, to: opts.start ?? ENTRY, yaw: 0, pitch: 0, shift: 0, x: 0, y: EYE, z: ENTRY, focus: null, near: 0, open: .30, px: 0, py: 0 }; const byId = new Map(parts.flatMap(p => p.pics).map(q => [q.pic.id, q]));
  const all = rooms.flatMap(room => room.pictures.map(pic => byId.get(pic.id))), min = end + 2.6;
  const api = { rooms: parts, all, v, min, walk(d) { v.focus = null; v.to = clamp(v.to - d, min, ENTRY); }, room(i) { v.focus = null; v.to = i < 0 ? ENTRY : parts[i].z0 - (i === parts.length - 1 ? .5 : 2.2); }, look(q) { v.focus = q; v.to = q ? q.z : clamp(v.to, min, ENTRY); }, pick(cx, cy) { if (!api.cam) return null; const r = canvas.getBoundingClientRect(), nx = (cx - r.left) / r.width * 2 - 1, ny = 1 - (cy - r.top) / r.height * 2; let best = null, bd = 1e9; const m = api.cam; for (const q of v.z > 1 ? heroes : all) { const P = [[-1, -1], [1, 1]].map(([a, b]) => { const p = [q.front ? q.x + a * q.w / 2 : q.x, q.y + b * q.h / 2, q.front ? q.z : q.z + a * q.w / 2, 1], o = [0, 1, 2, 3].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]); return o[3] > .1 ? [o[0] / o[3], o[1] / o[3], o[3]] : null; }); if (!P[0] || !P[1]) continue; const inx = nx > Math.min(P[0][0], P[1][0]) && nx < Math.max(P[0][0], P[1][0]), iny = ny > Math.min(P[0][1], P[1][1]) && ny < Math.max(P[0][1], P[1][1]); if (inx && iny && P[0][2] < bd) { bd = P[0][2]; best = q; } } return best && byId.get(best.pic.id); } };
  let frozen = null;
  let was = 0, run = false, hover = null, pace = .016, beat = 0, slow = 0, fine = 1; api.hover = q => { if (!motion.matches) hover = q; };
  const spring = (o, k, dk, to, w, dt) => {
    if (frozen !== null) { o[k] = to; o[dk] = 0; return; }
    const q = o[dk] || 0;
    o[dk] = q + (w * w * (to - o[k]) - 2 * w * q) * dt;
    o[k] += o[dk] * dt;
  };
  api.frame = t => {
    // Moving rooms spread uploads across frames. A still room paints the
    // pictures already decoded together, without a queue of spare frames.
    while (ready.length) {
      const [picture, bitmap] = ready.shift();
      picture.tex = texture(bitmap);
      bitmap.close();
      picture.born = t;
      if (frozen === null) break;
    }
    const dt = Math.min(.12, (t - (was || t - 16)) / 1000); was = t; const w = canvas.width, h = canvas.height, asp = w / h, tall = asp < .8;
    const half = Math.tan((tall ? 62 : 52) * Math.PI / 360);
    const q = v.focus;
    let X = 0, Y = EYE, Z = v.to, yaw = -v.px * .16, pit = v.py * .05, field = half;
    if (q) {
      // Fit the whole frame in the space left by the caption and arrows.
      const span = Math.max((q.h + .24) / v.frameHeight, (q.w + .24) / (asp * v.frameWidth)) / 2;
      const dist = Math.min(span / half, q.front ? 6.5 : 2 * W - .45);
      field = span / dist;
      if (q.front) Z = q.z + dist;
      X = q.front ? q.x : q.x + q.n * dist;
      // Keep the eye level with the painting. Shift the projection to fit it
      // above the caption, even when the phone has very little height left.
      Y = q.y;
      yaw = q.front ? 0 : (q.side ? -1 : 1) * Math.PI / 2;
      pit = 0;
    } else if (v.to > 0) {
      // Widen the view at the doors when the toolbar crosses the sign.
      field += Math.max(0, v.entryLens - half) * (v.to / ENTRY);
    } else if (v.z < -1) {
      yaw -= Math.sin(v.z * .21) * (tall ? .16 : .12) * clamp((v.z - parts.at(-1).z0) / 4, 0, 1);
    }
    v.lens ??= half;
    // On a slow GPU, let the camera keep pace with elapsed time without taking large spring steps.
    const steps = frozen === null ? Math.max(4, Math.ceil(dt / .01)) : 1;
    for (let k = 0; k < steps; k++) {
      const e = dt / steps;
      const wait = frozen === null && v.z > 2.5 && v.to < 2.5 && v.open < .82;
      spring(v, 'z', 'vz', wait ? Math.max(Z, 5.2) : Z, v.scrolling ? 14 : q ? 6 : 3.8, e);
      spring(v, 'x', 'vx', X, 6, e);
      spring(v, 'y', 'vy', Y, 6, e);
      spring(v, 'yaw', 'vyaw', yaw, 6, e);
      spring(v, 'pitch', 'vp', pit, 4, e);
      spring(v, 'lens', 'vlens', field, 7, e);
      spring(v, 'shift', 'vshift', q ? v.frameOffset : 0, 7, e);
      spring(v, 'open', 'vo', v.z < 5.6 || v.to < 6.5 ? 1 : .30, v.scrolling ? 10 : 4, e);
    }
    const eye = [v.x, v.y + Math.sin(v.z * 2.3) * .012 * Math.min(1, Math.abs(v.vz || 0)), v.z], fov = 1 / v.lens, cam = M.mul(M.lens(fov, asp, .08, 160, v.shift), M.eye(eye, v.yaw, v.pitch)); api.cam = cam;
    if (q && canvas.ariaBusy === 'true' &&
        Math.hypot(v.x - X, v.y - Y, v.z - Z) < .025 &&
        Math.abs(v.yaw - yaw) + Math.abs(v.pitch) + Math.abs(v.shift - v.frameOffset) + Math.abs(v.lens - field) < .01) {
      canvas.ariaBusy = 'false';
    }
    const here = Math.max(0, parts.findLastIndex(p => v.z <= p.z0)); api.here = here;
    const entrance = v.z > 5 && v.to > 5;
    const seen = software && entrance ? parts.slice(0, 1) : parts.slice(Math.max(0, here - 1), here + 4);
    const near = p => p.pics.filter(q => !q.asked).sort((m, n) => Math.abs(m.z - v.z) - Math.abs(n.z - v.z)); if (entrance) { if (!tall) fetchArt(heroes); if (tall || heroes.every(q => q.tex || q.dead)) fetchArt(near(parts[0]).slice(0, Math.max(0, 4 - parts[0].pics.filter(q => q.asked).length))); } else { const next = Math.max(0, parts.findLastIndex(p => v.to <= p.z0)); for (const i of new Set([next, here, next + 1])) if (parts[i]) fetchArt(near(parts[i])); if (next > parts.length - 5) fetchArt(parts.at(-1).pics.filter(q => q.front)); } parts.forEach(p => p.signTex ||= seen.includes(p) ? words(p === parts[0] && opts.sign || p.room.title) : null);
    for (const q of all) { const to = v.z < 3 && (q.front || q.z > v.z - 15) ? 1 : .12; q.on = frozen !== null ? to : q.on + (to - q.on) * Math.min(1, dt * (q === hover ? 6 : 1.9)); }
    // Door leaves swing inward.
    const a = ease(clamp(v.open, 0, 1)) * 1.75, dv = []; for (const s of [-1, 1]) { const hx = s * ARCH, c = Math.cos(a), n = Math.sin(a), ex = hx - s * ARCH * c, ez = -.12 - ARCH * n, top = SPRING + ARCH, N = [n * s * -1, 0, c]; const V = (x, y, z, u, vv) => dv.push(x, y, z, ...N, u, vv); V(hx, 0, -.12, 0, 1); V(ex, 0, ez, 1, 1); V(ex, top, ez, 1, 0); V(hx, 0, -.12, 0, 1); V(ex, top, ez, 1, 0); V(hx, top, -.12, 0, 0); } gl.bufferSubData(gl.ARRAY_BUFFER, doors * 32, new Float32Array(dv));
    const haze = rgb(parts[here].room.haze || '#15120f');
    const draw = (r, kind) => { gl.uniform1f(U.kind, kind); gl.drawArrays(gl.TRIANGLES, r[0], r[1]); }, tint = c => gl.uniform3fv(U.tint, c);
    const light = list => { const near = [...list].sort((m, n) => Math.abs(m.z - v.z) - Math.abs(n.z - v.z)).slice(0, 14), L = new Float32Array(56), A = new Float32Array(56), Q = new Float32Array(28); near.forEach((q, i) => { L.set([...q.lamp, q.on], i * 4); A.set(q.aim, i * 4); Q.set([q.w / 2 + .07, q.h / 2 + .07], i * 2); }); gl.uniform4fv(U.lamp, L); gl.uniform4fv(U.aim, A); gl.uniform2fv(U.half_, Q); gl.uniform1i(U.count, near.length); };
    const hang = (q, wood) => { tint(rgb(wood)); gl.uniform1f(U.kind, 4); gl.drawArrays(gl.TRIANGLES, q.frame[0][0], q.frame.length * 6); gl.uniform1f(U.lit, .50 + .50 * q.on + (q === hover ? .07 : 0)); if (q.tex) { gl.uniform1f(U.open, frozen !== null ? 1 : ease(clamp((t - q.born) / 700, 0, 1))); gl.bindTexture(gl.TEXTURE_2D, q.tex); draw(q.face, 3); gl.uniform1f(U.open, 0); } else { tint([.5, .47, .43]); draw(q.face, 4); } };
    const world = f => { gl.uniform1f(U.flip, f); for (const p of [...seen].reverse()) { const own = rgb(p.room.wall), prev = parts[parts.indexOf(p) - 1]; gl.uniform3fv(U.glow, rgb(p.room.light || '#ffe2b8')); gl.uniform2f(U.span, p.z0 - T, p.z1); light(p.pics); tint(own); draw(p.wall[0], 0); draw(p.wall[1], 0); draw(p.wall[2], 0); if (p === parts.at(-1)) draw(back, 0); draw(p.ceil, 2);
        for (const q of p.pics) hang(q, FRAMES[p.room.frame] || p.room.wall);
        tint([.09, .082, .075]); draw(p.rail, 4); for (const q of p.pics) if (!q.front) { gl.uniform1f(U.lit, q.on); draw(q.glass, 6); }
        tint(prev ? own : rgb('#c69a68')); draw(p.jamb, prev ? 0 : 4); if (prev) { gl.uniform2f(U.span, prev.z0 - T, prev.z1); light(prev.pics); } else light(heroes); tint(rgb(prev ? prev.room.wall : opts.facade || '#cdbfa9')); draw(p.wall[3], 0);
        if (p.signTex && f > 0) { gl.bindTexture(gl.TEXTURE_2D, p.signTex); const dark = prev ? rgb(prev.room.wall).reduce((x, y) => x + y) / 3 < .35 : false; tint(dark ? [.93, .85, .7] : [.17, .13, .095]); draw(p.sign, 5); } }
      if (seen.includes(parts[0])) { light(heroes); for (const q of heroes) hang(q, FRAMES.oak); gl.uniform1f(U.open, 1); tint(rgb('#7a4c2c')); draw([doors, DV], 4); gl.uniform1f(U.open, 0); } };
    const begin = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.clearColor(...haze.map(x => x * .86), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };
    const { back: glass, front, soft } = stage; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.useProgram(pr); gl.bindVertexArray(vao); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniformMatrix4fv(U.cam, false, cam); gl.uniform3fv(U.eye, eye); gl.uniform3fv(U.haze, haze); gl.uniform1f(U.time, t / 1000);
    begin(glass.f, glass.w, glass.h); world(-1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, glass.t); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE0);
    begin(soft, w, h); gl.uniform1f(U.flip, 1); gl.uniform2f(U.screen, w, h); for (const p of seen) { gl.uniform3fv(U.glow, rgb(p.room.light || '#ffe2b8')); gl.uniform2f(U.span, p.z0, p.z1); light(p.pics); draw(p.floor, 1); if (p.porch) { light(heroes); gl.uniform1f(U.open, .25 + .75 * clamp(v.open, 0, 1)); draw(p.porch, 1); gl.uniform1f(U.open, 0); } } world(1);
    if (v.z < 1) { gl.useProgram(dust); gl.bindVertexArray(air); gl.depthMask(false); gl.uniformMatrix4fv(DU.cam, false, cam); gl.uniform4f(DU.at, t / 1000, v.z, h, 0); gl.drawArrays(gl.POINTS, 0, 110); gl.depthMask(true); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, soft); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, front.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(lens); gl.bindVertexArray(air); gl.bindTexture(gl.TEXTURE_2D, front.t); gl.generateMipmap(gl.TEXTURE_2D); gl.uniform2f(LU.size, w, h); gl.uniform1f(LU.time, t / 1000 % 10); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // The software path already has a small budget. Do not compound it
    // with the progressive resolution reduction for slower GPUs.
    if (software) return;
    if (dt >= .04) { if (++slow > 5 && fine > .3) { fine = Math.max(.3, fine * .6); slow = 0; api.size(); } } else { pace += (dt - pace) * .04; if (++beat > 90 && pace > .0215 && fine > .55) { fine *= .84; beat = 0; api.size(); } } };
  // Nothing moves: nothing is drawn. Under an open menu or sheet the rooms wait, and a quiet room breathes at half speed.
  const now = () => [motion.matches, v.to, v.focus?.pic.id, v.px, v.py, v.frameWidth, v.frameHeight, v.frameOffset, v.entryLens, hover?.pic.id, ready.length, canvas.width, canvas.height].join(); let rest = '', odd = 0;
  const quiet = t => !busy && !ready.length && Math.abs(v.vz || 0) + Math.abs(v.vx || 0) + Math.abs(v.vy || 0) + Math.abs(v.vyaw || 0) + Math.abs(v.vp || 0) + Math.abs(v.vo || 0) + Math.abs(v.vlens || 0) + Math.abs(v.vshift || 0) < .004 && ![...heroes, ...all].some(q => q.tex && t - q.born < 800);
  let raf = 0;
  function wake() {
    if (run && !raf) raf = requestAnimationFrame(loop);
  }
  function loop(t) {
    raf = 0;
    if (!run || opts.hidden?.()) { was = 0; return; }
    const still = motion.matches;
    // A stopped room wakes only for new input, a decoded picture or Play.
    if (!still) wake();
    if (rest === now() && (still || v.z > 1 || (odd ^= 1))) { was = 0; return; }
    frozen = still ? (frozen ?? t) : null;
    api.frame(frozen ?? t);
    rest = (still ? !ready.length : quiet(t)) ? now() : '';
  }
  api.wake = wake;
  api.start = () => { if (!run) was = 0; run = true; wake(); };
  api.stop = () => { run = false; cancelAnimationFrame(raf); raf = 0; };
  api.end = () => {
    api.stop();
    requests.abort();
    for (const [, bitmap] of ready) bitmap.close();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
  api.size = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    const scale = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.75 : 1.6) * fine;
    const d = software ? Math.min(scale, Math.sqrt(192000 / Math.max(1, width * height))) : scale;
    const w = Math.max(2, Math.round(width * d)), h = Math.max(2, Math.round(height * d));
    if (stage.front?.w === w && stage.front?.h === h) return;
    canvas.width = w;
    canvas.height = h;
    setStage(w, h);
  };
  api.size();
  return api;
}

/* The browser owns vertical scrolling. A sticky viewport travels the same distance
   whether the visitor uses the wheel, touch, the scroll bar or the room buttons. */
const box = document.querySelector('[data-gallery]'), art = window.artGallery;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
// Keep the chosen room and its controls when the reader stops movement.
// The system setting still selects the plain catalogue, as before.
const motion = window.scMotion?.() || calm;
const scene = box.querySelector('.gallery-scene'), viewport = box.querySelector('.gallery-viewport');
const catalogue = document.getElementById('everything');
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
const fit = picture => (picture.webp.split(',').map(x => x.trim().split(' ')).find(x => parseInt(x[1]) >= 800)?.[0] || picture.src);
const blocked = () => !!document.querySelector('dialog[open], .sc-menu-open');
const porch = 120, pace = 38;
const distance = z => z > 0 ? (ENTRY - z) * porch / ENTRY : porch - z * pace;
const depth = px => px < porch ? ENTRY * (1 - px / porch) : (porch - px) / pace;
let tour, shown, pending, unavailable = false;

function mount(rooms, resume) {
  const canvas = document.createElement('canvas'), labels = box.dataset;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', labels.name);
  scene.append(canvas);
  art.showWalk(true);
  const view = gallery(canvas, rooms, { hidden: blocked, facade: '#f4e6cf', sign: labels.sign });
  if (!view) return;
  const { v, all } = view;
  const walls = [0, 1].map(s => all.filter(q => !q.front && q.side === s).sort((a, b) => b.z - a.z));
  // Vertical scroll always walks deeper. On the right wall that is screen left.
  const across = [walls[0], [...walls[1]].reverse()];
  const ids = across.map(row => row.map(q => q.pic.id));
  // Keep the same short scroll between frames on a phone and a large monitor.
  const stride = 224;
  let wall, length, settle;
  function setWall(side) {
    clearTimeout(settle);
    wall = side;
    length = wall == null ? Math.round(distance(view.min)) : porch + stride * walls[wall].length;
    box.style.setProperty('--walk', length + 'px');
  }
  setWall(resume?.wall);
  const events = new AbortController();
  const { signal } = events;
  const words = document.createElement('div'), row = document.createElement('div');
  const place = document.createElement('small'), title = document.createElement('p'), hint = document.createElement('span');
  words.className = 'gallery-words';
  title.setAttribute('aria-live', 'polite');
  hint.className = 'gallery-hint';
  hint.textContent = labels.scroll;
  words.append(place, title, row, hint);
  scene.append(words);
  const button = (name, text, onClick) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'gallery-' + name;
    el.textContent = text;
    el.addEventListener('click', onClick);
    row.append(el);
    return el;
  };
  // Store the picture, not a scroll offset. A cold Back can run before the
  // walk has its height, or after a change of orientation or room contents.
  function saveWalk() {
    const artWalk = { wall, id: v.focus?.pic.id, depth: v.to };
    history.replaceState({ ...history.state, artWalk }, '');
  }
  const open = () => {
    art.openPicture(v.focus.pic.id, ids[wall]);
    if (history.state?.store) saveWalk();
  };
  const next = button('go', labels.enter, () => {
    if (v.focus) return open();
    const n = roomIndex() + 1;
    view.room(n === rooms.length ? -1 : n);
    align();
  });
  const browse = button('browse', labels.browse, () => look(firstInRoom()));
  const directions = document.createElement('div');
  directions.className = 'gallery-direction';
  directions.setAttribute('role', 'group');
  directions.setAttribute('aria-label', labels.direction);
  const left = button('left', labels.left, () => turn(0));
  const back = button('back', labels.ahead, () => look(null));
  const right = button('right', labels.right, () => turn(1));
  directions.append(left, back, right);
  words.append(directions);
  const sides = art.neighbours(scene, step, signal);
  const progress = document.createElement('div');
  progress.className = 'gallery-progress';
  scene.append(progress);

  function roomIndex() {
    return v.focus?.at ?? view.rooms.findLastIndex(r => v.to <= r.z0);
  }
  function firstInRoom() {
    return all.find(q => q.at === Math.max(0, roomIndex()));
  }
  let announced;
  function say() {
    view.wake();
    const n = roomIndex(), q = v.focus, inside = n >= 0;
    progress.style.transform = 'scaleX(' + Math.min(1, position() / length) + ')';
    const key = q ? q.pic.id + ':' + wall : n;
    if (announced === key) return;
    announced = key;
    canvas.ariaBusy = String(!!q);
    const count = inside ? rooms[n].pictures.length : all.length;
    const label = inside ? count === 1 ? labels.placeOne : labels.place
      : rooms.length > 1 ? labels.total : count === 1 ? labels.totalOne : labels.totalRoom;
    title.textContent = q ? q.pic.title : inside ? rooms[n].title : '';
    place.textContent = q ? fill(labels.position, { room: rooms[n].title, n: all.indexOf(q) + 1, total: all.length })
      : fill(label, { n: n + 1, total: rooms.length, count });
    next.textContent = q ? labels.open : !inside ? labels.enter : n === rooms.length - 1 ? labels.again
      : labels.next;
    if (!q && inside && n < rooms.length - 1) next.setAttribute('aria-label', fill(labels.nextName, { room: rooms[n + 1].title }));
    else next.removeAttribute('aria-label');
    if (wall != null) place.textContent = fill(labels.wallPosition, {
      room: rooms[n].title, wall: wall ? labels.right : labels.left,
      n: walls[wall].indexOf(q) + 1, total: walls[wall].length
    });
    directions.hidden = !inside || (!q && !walls[0].length);
    left.hidden = !walls[0].length;
    right.hidden = !walls[1].length;
    back.textContent = left.hidden ? labels.back : labels.ahead;
    for (const [button, selected] of [[left, wall === 0], [right, wall === 1], [back, !q]]) {
      button.setAttribute('aria-pressed', String(selected));
    }
    browse.hidden = !inside || !!q;
    hint.hidden = inside;
    box.classList.toggle('is-inside', inside);
    box.classList.toggle('is-looking', !!q);
    sides(q?.pic.id, ids[wall]);
    if (q) framePicture();
  }
  function framePicture() {
    const rect = canvas.getBoundingClientRect();
    const label = words.getBoundingClientRect();
    const tools = box.querySelector('.gallery-tools').getBoundingClientRect();
    const side = scene.querySelector('.art-neighbour:not([hidden])')?.getBoundingClientRect();
    const beside = label.left >= rect.right - 1;
    const top = beside || rect.width > 740 ? 12 : Math.max(0, tools.bottom - rect.top) + 12;
    const bottom = beside ? 12 : Math.max(0, rect.bottom - label.top) + 12;
    const pad = side ? side.right - rect.left + 12 : 12;
    v.frameHeight = Math.max(.1, 1 - (top + bottom) / rect.height);
    v.frameWidth = Math.max(.25, 1 - 2 * pad / rect.width);
    v.frameOffset = (top - bottom) / rect.height;
    const middle = (rect.height + top - bottom) / 2;
    const buttonTop = !beside && side ? tools.bottom - rect.top + side.height / 2 + 8 : 0;
    scene.style.setProperty('--middle', Math.max(middle, buttonTop) + 'px');
  }

  let origin = 0, lastY, sheetPicture = false;
  let width = innerWidth, pinned;
  function measure() {
    // With enlarged text the placard may need more than a screen. Leave it in the page flow.
    pinned = getComputedStyle(words).position !== 'static';
    box.classList.toggle('is-unpinned', !pinned);
    const rect = canvas.getBoundingClientRect();
    const tools = box.querySelector('.gallery-tools').getBoundingClientRect();
    const cover = rect.width <= 740 && tools.left < rect.right ? clamp((tools.bottom + 8 - rect.top) / rect.height, 0, .28) : 0;
    v.entryLens = cover ? (SIGN_TOP - EYE) / ((ENTRY - .02) * (1 - 2 * cover)) : 0;
    origin = box.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(viewport).top);
  }
  function position() {
    if (wall == null) return distance(v.to);
    return porch + (walls[wall].indexOf(v.focus) + .5) * stride;
  }
  function turn(side) {
    const closest = walls[side].reduce((a, b) => Math.abs(b.z - v.to) < Math.abs(a.z - v.to) ? b : a);
    look(closest, side);
  }
  function followWall(y) {
    // Interpolate while moving, then centre the painting without moving the scroll bar.
    // The half-step on either end lets a visitor pause at the first or last frame.
    const line = walls[wall];
    const i = Math.max(0, Math.min(line.length - 1, (y - porch) / stride - .5));
    const q = line[Math.round(i)], a = line[Math.floor(i)], b = line[Math.ceil(i)];
    const t = i % 1;
    view.look(q);
    if (a.at === b.at) v.to = a.z + (b.z - a.z) * t * t * (3 - 2 * t);
    clearTimeout(settle);
    settle = setTimeout(() => {
      v.scrolling = false;
      view.look(q);
    }, 135);
  }
  function onScroll() {
    if (!pinned || lastY === scrollY || blocked() || innerWidth !== width || sheetPicture) return;
    const delta = scrollY - lastY;
    lastY = scrollY;
    let y = Math.min(length, Math.max(0, scrollY - origin));
    if (wall == null && v.focus && !v.focus.front && y > porch && y < length) {
      // Browsing or selecting an individual picture can lead straight into a wall walk.
      setWall(v.focus.side);
      y = position() + delta;
      window.scrollTo({ top: origin + y, behavior: 'instant' });
      lastY = scrollY;
    }
    v.scrolling = true;
    if (wall != null && y >= porch) followWall(y);
    else {
      if (wall != null) setWall(undefined);
      view.walk(v.to - depth(y));
    }
    say();
  }
  function align() {
    v.scrolling = false;
    const y = origin + Math.min(length, position());
    if (pinned) window.scrollTo({ top: y, behavior: 'instant' });
    else if (!blocked()) {
      // When enlarged controls flow below the canvas, choosing a direction
      // can leave the new picture entirely above the screen.
      const rect = canvas.getBoundingClientRect();
      if (rect.top < parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || rect.bottom > innerHeight) {
        canvas.scrollIntoView({ block: 'start', behavior: 'instant' });
        if (words.contains(document.activeElement)) canvas.focus({ preventScroll: true });
      }
    }
    lastY = scrollY;
    say();
  }
  function look(q, side) {
    setWall(side);
    view.look(q);
    // Jumping across the end of the collection should not fly through the entire gallery.
    if (Math.abs(v.z - v.to) > 26) Object.assign(v, { z: Math.max(view.min, v.to), vz: 0, open: 1, vo: 0 });
    align();
  }
  function step(by) {
    const order = across[wall] || all;
    const at = v.focus ? order.indexOf(v.focus) : order.indexOf(firstInRoom()) - (by > 0 ? 1 : 0);
    look(order[(at + by + order.length) % order.length], wall);
  }
  measure();
  if (resume) {
    Object.assign(v, resume.camera);
    view.look(all.find(q => q.pic.id === resume.id) ?? null);
    if (resume.active) {
      align();
      if (resume.focused) canvas.focus({ preventScroll: true });
    } else {
      lastY = scrollY;
      say();
    }
  } else if (!pinned || blocked()) {
    lastY = scrollY;
    say();
  } else onScroll();
  addEventListener('scroll', onScroll, { passive: true, signal });
  box.querySelector('.gallery-tools').addEventListener('click', e => {
    if (!e.target.closest('a') || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    saveWalk();
  }, { capture: true, signal });
  addEventListener('keydown', e => {
    if (blocked() || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    if (scrollY > origin + length + 1 || !near || !box.contains(e.target) && (e.target !== document.body || !pinned)) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') step(e.key === 'ArrowRight' ? 1 : -1);
    else if (e.key === 'Escape' && v.focus) look(null);
    else if (e.key === 'Enter' && e.target === canvas) {
      if (v.focus) open();
      else if (roomIndex() < 0) next.click();
      else browse.click();
    } else return;
    e.preventDefault();
  }, { signal });

  let held, tapped = false;
  canvas.addEventListener('pointerdown', e => {
    tapped = false;
    if (!e.isPrimary || e.button !== 0) { held = null; return; }
    held = { x: e.clientX, y: e.clientY, z: v.to, scroll: scrollY, id: e.pointerId, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = canvas.getBoundingClientRect();
    if (!motion.matches) {
      v.px = (e.clientX - r.left) / r.width * 2 - 1;
      v.py = (e.clientY - r.top) / r.height * 2 - 1;
    }
    if (!held) {
      const q = view.pick(e.clientX, e.clientY);
      view.hover(q);
      canvas.style.cursor = q || v.to > 0 ? 'pointer' : v.focus?.front ? 'default' : '';
      return;
    }
    const dx = e.clientX - held.x, dy = e.clientY - held.y;
    held.moved ||= Math.hypot(dx, dy) > 8;
    if (!held.moved) return;
    if (v.focus || held.vertical) {
      if (!pinned || v.focus?.front || (!held.vertical && Math.abs(dy) <= Math.abs(dx))) return;
      if (!held.vertical && wall == null) {
        look(v.focus, v.focus.side);
        held.scroll = scrollY;
      }
      held.vertical = true;
      window.scrollTo({ top: held.scroll - dy, behavior: 'instant' });
      return;
    }
    const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    view.walk(v.to - held.z - delta / pace);
    align();
  });
  canvas.addEventListener('pointerup', e => {
    const down = held;
    held = null;
    if (!down || down.id !== e.pointerId || down.vertical) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if ((v.focus || e.pointerType !== 'mouse') && Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.5)) return step(dx < 0 ? 1 : -1);
    tapped = !down.moved && Math.hypot(dx, dy) <= 8;
  });
  // Let the pointer's click finish on the canvas before opening the modal. On touch,
  // a modal opened by pointerup can receive that same click on its backdrop.
  canvas.addEventListener('click', e => {
    if (!tapped) return;
    tapped = false;
    const q = view.pick(e.clientX, e.clientY);
    if (q && q === v.focus) open();
    else if (q) look(q, q.front ? undefined : q.side);
    else if (v.focus) look(null);
    else if (roomIndex() < 0) next.click();
  });
  canvas.addEventListener('pointercancel', () => { held = null; });
  canvas.addEventListener('webglcontextlost', () => {
    unavailable = true;
    render(art.state());
  }, { signal });

  let near = false;
  function play() {
    if (near && !document.hidden && !blocked()) view.start();
    else view.stop();
  }
  const visibility = new IntersectionObserver(entries => {
    near = entries.at(-1).isIntersecting;
    play();
  });
  visibility.observe(viewport);
  motion.addEventListener('change', play, { signal });
  const overlays = new MutationObserver(play);
  overlays.observe(document.documentElement, { attributeFilter: ['class'] });
  overlays.observe(document.body, { subtree: true, attributeFilter: ['open'] });
  document.addEventListener('visibilitychange', play, { signal });
  const upright = () => canvas.clientWidth < canvas.clientHeight * .8, was = upright();
  const resize = new ResizeObserver(() => {
    if (signal.aborted || !canvas.clientWidth) return;
    if (upright() !== was) {
      const { z, to, open } = v;
      render(art.state(), {
        camera: { z, to, open }, wall, id: v.focus?.pic.id, active: lastY <= origin + length,
        focused: scene.contains(document.activeElement)
      });
    } else {
      width = innerWidth;
      measure();
      if (v.focus) framePicture();
      view.size();
      view.wake();
    }
  });
  resize.observe(canvas);
  return {
    restore(saved) {
      if (sheetPicture) return;
      requestAnimationFrame(() => {
        if (signal.aborted || blocked() || !history.state?.artWalk) return;
        const q = all.find(item => item.pic.id === saved.id);
        if (q) look(q, saved.wall === q.side ? saved.wall : undefined);
        else {
          setWall(undefined);
          view.walk(v.to - saved.depth);
          align();
        }
        canvas.focus({ preventScroll: true });
      });
    },
    focus(id) {
      const q = id && all.find(item => item.pic.id === id);
      if (q && (history.state?.artWalk || scrollY <= origin + length)) {
        sheetPicture = true;
        const side = history.state?.artOrder && !q.front ? q.side : wall;
        if (q !== v.focus || side !== wall) look(q, q.side === side ? side : undefined);
      } else if (!id && sheetPicture) {
        // Back restores the entry scroll position after popstate. Keep the picture chosen in the sheet.
        requestAnimationFrame(() => {
          if (signal.aborted) return;
          sheetPicture = false;
          align();
        });
        return true;
      }
    },
    end() {
      clearTimeout(settle);
      events.abort();
      visibility.disconnect();
      overlays.disconnect();
      resize.disconnect();
      view.end();
    }
  };
}

// Keep the search field and anchored rooms still while the walk above them changes length.
function render(state, resume) {
  const top = catalogue.getBoundingClientRect().top;
  const below = (scrollY > 0 && top < innerHeight) || catalogue.contains(document.activeElement);
  const walking = tour && !below;
  const first = shown === undefined;
  shown = signature(state);
  tour?.end();
  scene.replaceChildren();
  box.classList.remove('is-inside', 'is-looking', 'is-unpinned');
  box.style.removeProperty('--walk');
  tour = null;
  if (!unavailable && !calm.matches && state.rooms.length) {
    const rooms = state.rooms.map(r => ({ ...r, haze: r.wall, pictures: r.pictures.map(p => ({ ...p, url: fit(p) })) }));
    try { tour = mount(rooms, resume); } catch { tour = null; }
    if (!tour) unavailable = true;
  }
  if (!tour) {
    scene.replaceChildren();
    art.showWalk(false);
  }
  if ((walking && !tour) || (first && !location.hash && (state.search || state.subject))) {
    catalogue.scrollIntoView({ behavior: 'instant' });
  } else if (below && !resume?.active) {
    // An active walk already realigned to its picture on rotation. A taller
    // viewport can expose the catalogue beneath it for a single frame.
    window.scrollBy({ top: catalogue.getBoundingClientRect().top - top, behavior: 'instant' });
  }
  tour?.focus(state.picture);
}
function signature(state) {
  return state.rooms.flatMap(room => room.pictures.map(p => p.id)).join('|');
}
function follow(event) {
  clearTimeout(pending);
  const state = event.detail;
  if (signature(state) === shown) {
    if (tour?.focus(state.picture)) event.preventDefault();
  } else if (state.typing && state.rooms.length)
    pending = setTimeout(() => render(art.state()), 220);
  else render(state);
}
calm.addEventListener('change', () => {
  clearTimeout(pending);
  render(art.state());
});
document.fonts.load(serif(40)).finally(() => {
  render(art.state());
  if (history.state?.artWalk) tour?.restore(history.state.artWalk);
  addEventListener('art:change', follow);
  addEventListener('popstate', e => {
    if (e.state?.artWalk) tour?.restore(e.state.artWalk);
  });
});
