/* The Vigil of Annaya. The host owns time, placement, visibility and fallback. */
(function () {

  const tau = 2 * Math.PI;

  // The rosary as a real chain: small weights, held together by their links.
  // Lengths are in loop radii, y points down and z toward the visitor.
  function chain(crown) {
    const rest = [], drop = crown ? .34 : 1;
    const add = (x,y,size,kind) => rest.push([x,y,size,kind]);
    // The order of prayer, from the foot of the cross to the last bead.
    add(0,1.04+(crown ? .422 : 1.03),crown ? .11 : .222,3);
    [[.60,.013,5],[.532,.046,1],[.434,.035,0],[.346,.035,0],[.258,.035,0],[.166,.046,1]].forEach(([y,r,kind]) => {
      add(0,1.04+y*drop,r*(crown ? .5 : 1),kind);
    });
    add(0,1.04,crown ? .05 : .078,2);
    let arc = 0;
    // One longer interval on each side of every gold bead and the medal.
    for (let i = 1; i < 55; i++) {
      const big = i % 11 === 0;
      arc += big || i % 11 === 1 ? 1.7 : 1;
      const a = tau*arc/62;
      add(-Math.sin(a),Math.cos(a),big ? .052 : .0375,big ? 1 : 0);
    }
    const count = rest.length, ties = [];
    const now = new Float32Array(3*count), old = new Float32Array(3*count), aim = new Float32Array(3*count);
    for (let i = 1; i < count; i++) ties.push([i-1,i]);
    ties.push([count-1,7]);
    const weight = crown ? 13 : 5;
    let fresh = true, before = 0, face = 0, turning = 0;

    // The still pose for a turn of the loop. The pendant hangs from the medal.
    function pose(yaw) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      rest.forEach(([x,y],i) => {
        const z = crown ? Math.min(y,1.04) : 0;
        aim[3*i] = c*x-s*z;
        aim[3*i+1] = crown ? y-z : y;
        aim[3*i+2] = s*x+c*z;
      });
    }
    pose(0);
    for (const tie of ties) {
      const [a,b] = tie.map(i => 3*i);
      tie.push(Math.hypot(aim[a]-aim[b],aim[a+1]-aim[b+1],aim[a+2]-aim[b+2]));
    }

    function move(state) {
      const { yaw, clock, energy, step } = state;
      pose(yaw);
      if (fresh || state.still) {
        now.set(aim);
        old.set(aim);
        face = yaw;
        turning = 0;
        fresh = false;
      }
      const parts = Math.ceil((step || 0)*110);
      for (let part = 0; part < parts; part++) {
        const h = step/parts, keep = (before ? h/before : 1)*Math.exp(-1.7*h);
        before = h;
        for (let i = 0; i < count; i++) {
          const y = rest[i][1], free = i < 7;
          // The top follows the hand at once, the lower beads a moment later.
          const hold = free ? 0 : crown ? 500 : 80-34*y;
          for (let k = 0; k < 3; k++) {
            const at = 3*i+k, p = now[at];
            const air = Math.sin(.83*clock+1.7*y+2.1*k)+Math.sin(1.31*clock-2.6*rest[i][0]+4*k);
            const pull = hold*(aim[at]-p) + (k === 1 ? (free ? weight : 0) : energy*(free ? .16 : .32)*air);
            now[at] = p+(p-old[at])*keep+pull*h*h;
            old[at] = p;
          }
        }
        for (let round = 0; round < 4; round++) for (const [i,j,length] of ties) {
          const a = 3*i, b = 3*j;
          const x = now[b]-now[a], y = now[b+1]-now[a+1], z = now[b+2]-now[a+2];
          const fix = .5*(1-length/Math.max(1e-6,Math.hypot(x,y,z)));
          [x,y,z].forEach((d,k) => { now[a+k] += d*fix; now[b+k] -= d*fix; });
        }
        // The cross turns about its own chain, late and a little too far.
        turning += (9*Math.sin(yaw-face)-1.3*turning)*h;
        face += turning*h;
      }
      return { now, face };
    }
    return { rest, ties, move, crown, tip:crown ? .165 : 0 };
  }

  // Every piece as a card that faces the visitor, the farthest first: where it is, how it is turned,
  // how much light has reached it and how far it lies out of focus.
  function compose(strand, state, layout, shade) {
    const { rest, ties, crown } = strand, { now, face } = strand.move(state);
    const { unit, cx, cy, lean } = layout, cards = [];
    const goal = lean + (crown ? .05 : .09)*state.py + .07*state.scroll;
    const tip = state.tip = strand.tip += (goal-strand.tip)*(state.still ? 1 : Math.min(1,3*state.step || 0));
    const s = Math.sin(tip), c = Math.cos(tip);
    const p = Math.min(1,(state.age-.32)/3.5), reach = 64*(p+.19*p*(1-p));
    const pitch = ([x,y,z]) => [x,y*c+z*s,z*c-y*s];
    const cross = ([a,b,d],[u,v,w]) => [b*w-d*v,d*u-a*w,a*v-b*u];
    const unitary = v => { const l = Math.hypot(...v) || 1; return v.map(t => t/l); };
    const away = (a,b) => unitary(a.map((t,k) => b[k]-t));
    const facing = turn => pitch([-Math.sin(turn),0,Math.cos(turn)]);
    const points = rest.map((_,i) => pitch(now.subarray(3*i,3*i+3)));
    const still = facing(state.yaw), up = pitch([0,-1,0]);

    function card(at,size,axis,normal,roll,kind,life,gap,hot) {
      const near = unit/(1-.22*at[2]);
      let side = unitary(cross(axis,normal));
      const third = cross(side,axis);
      side = side.map((t,k) => t*Math.cos(roll)+third[k]*Math.sin(roll));
      cards.push([cx+at[0]*near,cy+at[1]*near,at[2],size*near,...axis,kind,...side,life,
        near*.021*Math.pow(Math.max(0,.12-at[2]),1.5),gap,hot,size]);
    }
    ties.forEach(([i,j,length],n) => {
      if (!n) return;
      const a = points[i], b = points[j], axis = away(a,b), life = Math.min(1,reach-Math.max(i,j)+.6);
      if (life <= 0) return;
      const from = i === 1 ? 0 : rest[i][2]*.92, room = length-from-rest[j][2]*.92;
      const many = Math.max(1,Math.round(room/.034));
      for (let k = 0; k < many; k++) {
        const at = (from+room*(k+.5)/many)/length;
        card(a.map((t,m) => t+(b[m]-t)*at),room/many*.5+.006,axis,crown ? [0,0,1] : still,k%2*1.45+.12,4,life,0,0);
      }
    });
    rest.forEach(([,,size,kind],i) => {
      const life = kind === 3 ? state.age*2 : reach-i;
      if (life <= 0 || kind === 5) return;
      const at = points[i], hot = Math.exp(-.35*life)*Math.max(0,Math.min(1,4.5-state.age));
      if (kind === 3) {
        const top = points[1];
        return card(at.map((t,k) => (t+top[k])/2),size,away(top,at),facing(face),0,3,life,0,hot);
      }
      const next = points[i < 7 ? i-1 : i === 7 ? 6 : i+1] || points[7], last = i > 7 ? points[i-1] : i === 7 ? at.map((t,k) => t-up[k]) : points[i+1];
      card(at,size,i === 7 ? away(at,next) : away(last,next),i === 7 ? facing((face+state.yaw)/2) : crown && i > 7 ? up : still,i === 7 ? 0 : i*2.4,kind,life,size/Math.hypot(...at.map((t,k) => t-next[k])),hot);
      // The flame that lights the beads, and later a glint where the gold meets the sun.
      const flame = state.age < 4.6 ? 1-Math.abs(life-.6)/.6 : 0;
      const glint = kind ? .8*Math.pow(Math.max(0,Math.cos(5*state.yaw+.4*state.clock+2.4*i)),40)*state.energy : 0;
      if (flame > 0 || glint > .02) {
        card(at.map((t,k) => t+(flame > 0 ? 0 : [-.4*size,-.6*size,size][k])),flame > 0 ? .30 : .13,[0,1,0],[0,0,1],0,6,Math.max(flame,glint),0,1);
      }
    });
    cards.sort((a,b) => (a[7] === 6)-(b[7] === 6) || a[2]-b[2]);

    // What the beads leave of the light behind them, for every direction seen from the sun.
    shade.fill(0);
    let old = null;
    for (let i = 7; i <= rest.length; i++) {
      const at = points[i] || points[7], near = 1/(1-.22*at[2]);
      const x = at[0]*near, y = at[1]*near, r = Math.hypot(x,y), a = Math.atan2(y,x)/tau*512;
      const wide = (rest[i] || rest[7])[2]*near/Math.max(.05,r)/tau*512, far = Math.min(255,r*100);
      if (old) {
        let span = a-old.a;
        span -= 512*Math.round(span/512);
        for (let k = 0; k <= Math.abs(span)+1; k++) {
          shade[2*(Math.round(old.a+k*Math.sign(span)) & 511)+1] = old.far+(far-old.far)*Math.min(1,k/(Math.abs(span)+1));
        }
      }
      old = { a, far };
      if (i < rest.length && reach > i) for (let k = Math.floor(a-wide); k <= a+wide+1; k++) {
        const at = 2*(k & 511);
        shade[at] = Math.max(shade[at],255*Math.max(0,Math.min(1,wide+.5-Math.abs(k-a))));
      }
    }
    return new Float32Array(cards.flat());
  }

  // A dove: rings of a body, then every feather.
  function dove() {
    const rows = [];
    function sheet(n, m, at) {
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        for (const [a,b] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]) rows.push(...at(i+a,j+b));
      }
    }
    function feather(kind, k, side, layer) {
      sheet(6, 2, (i,j) => [kind, k, 1-(1-i/6)**2, j-1, side, layer]);
    }
    const spine = [[100,0,1],[91,4,4],[89,7,5],[85,11,6],[78,13,7],[69,13,6],[61,13,4],[52,16,0],[40,21,-4],
      [24,24,-6],[-14,20,-3],[-34,14,0],[-54,8,3],[-72,0,4]];
    sheet(13, 14, (i,j) => {
      const a = spine[Math.max(0,i-1)], b = spine[Math.min(13,i+1)], [z,r,y] = spine[i].map(n => n/200);
      return [0, j*tau/14, z, r, y, (b[1]-a[1])/(a[0]-b[0])];
    });
    for (let i = 0; i < 12; i++) feather(2, i/5.5-1, 1, 0);
    for (let i = 0; i < 160; i++) feather(1, i%20/19, i < 80 ? 1 : -1, (i/20|0)%4-1);
    return rows;
  }

  // A flock circles in the free sky. Places are seen from the camera, in units of the clouds.
  // The host counts in focal lengths from the middle of the upper edge.
  function flock(count, random) {
    const birds = [], data = new Float32Array(12*count);
    const between = (a,b,x) => Math.max(a,Math.min(b,x));
    const soft = (a,b,x) => { x = between(0,1,(x-a)/(b-a)); return x*x*(3-2*x); };
    let clock = 0, orbit = -1, was = .3;
    return ({ scroll, room, words, top, hand, py, energy, clock:now }, { w, h }) => {
      const dt = between(0,.05,now-clock), move = scroll-was, turn = room.x < -.02 ? -1 : 1;
      const near = Math.max(2.5,.76/room.h)+1.4, wide = Math.max(1/near,.4*room.w);
      const level = (.705-.34*soft(0,.72,scroll)+.016*py)/.98, middle = level-top-room.y;
      for (let i = birds.length; i < count; i++) {
        const n = random();
        birds.push({ p:[turn*(2+n),i%3/3,near-3-i/2], v:[0,0,1.4], lag:.36*i+(i > 4)*1.6+n/2, lane:.75+n/3, beat:i, power:1, bank:0 });
      }
      clock = now;
      was = scroll;
      orbit += dt*.82/(.55*wide*near+.75);
      birds.forEach((q,i) => {
        const { p, v, lag, lane } = q, angle = orbit-lag, side = turn*Math.cos(angle), front = Math.sin(angle);
        p[1] -= 2.5*move;
        p[2] = Math.max(-.3,p[2]-6.6*move);
        // Now and then one comes close.
        const close = Math.floor(angle/tau-.25)*5%14 === i ? soft(.1,.8,-front) : 0;
        const [x,y,z] = [[room.x+wide*lane*side,w/h*(.42*turn+.3*side)],[middle+room.h*(lane-.92+.13*Math.sin(2*angle+lag)),middle],
          [near+1.4*lane*front,Math.max(.95,.46/room.h)]].map(([n,m]) => n+(m-n)*close);
        let far = Math.max(.3,p[2]);
        // They make way for a hand and for each other.
        const push = [0,0,0];
        for (const [o,reach,force] of [[[hand.x*far,(level-hand.y)*far,far],.28*far,20*hand.fear],...birds.map(o => [o.p,1.2,5])]) {
          const e = p.map((n,j) => n-o[j]), m = Math.hypot(...e)+.01;
          e.forEach((n,j) => { push[j] += n/m*Math.max(0,reach-m)*force; });
        }
        const a = [x*z,y*z,z].map((n,j) => (between(-1.4,1.4,(n-p[j])*.9)-v[j])*1.5+push[j]);
        a.forEach((n,j) => { p[j] += (v[j] += n*dt)*dt; });
        // A bird is gone before its wing could touch a word.
        far = Math.max(.3,p[2]);
        let seen = soft(.5,.9,far);
        const x0 = p[0]/far, y0 = p[1]/far;
        for (const f of words) {
          seen = Math.min(seen,soft(0,.05,Math.hypot(x0-between(f.l,f.r,x0),level-y0-between(f.t+top,f.b+top,level-y0))-.23*Math.hypot(1,x0,y0)/(far-.22)));
        }
        // Beat to climb, then glide.
        const speed = Math.hypot(...v)+.1, ease = Math.min(1,dt*3);
        q.power += (soft(-.7,-.1,Math.sin(clock*.55*lane+lag)+1.6*v[1]+Math.hypot(...push)/3)-q.power)*ease;
        q.beat += dt*tau*lane*(1.5+.7*q.power);
        q.bank += (Math.atan((v[0]*a[2]-v[2]*a[0])/speed*.85)-q.bank)*ease;
        const beat = q.beat+.35*Math.sin(q.beat), k = q.power*Math.min(1,2*energy), lift = k*Math.sin(beat), down = k*Math.cos(beat);
        data.set([p[0],p[1]-.012*down,p[2],seen,v[0],v[1]*.7+speed*(.1+.16*k),v[2],q.bank,
          .55+.05*Math.sin(1.7*clock+lag)-.88*down,.04-.5*lift,.14+.55*Math.max(0,lift),.6+.2*Math.max(0,-lift)+.3*Math.abs(q.bank)],12*i);
      });
      return data;
    };
  }

  const common = `#version 300 es
    precision highp float;
    uniform vec4 scene;  // width, height, radius, tilt
    uniform vec4 pose;   // centre, lean, yaw
    uniform vec4 time;   // age (sky uses speed), scene clock, energy, scroll
    uniform vec2 look;
    const vec3 ivory = vec3(255,247,227)/255.;
    const vec3 pearl = vec3(243,237,227)/255.;
    const vec3 sand = vec3(212,181,142)/255.;
    const vec3 gold = vec3(211,178,110)/255.;
    const vec3 bronze = vec3(143,114,84)/255.;
    const vec3 dark = vec3(29,26,23)/255.;
    const vec3 umber = vec3(112,84,39)/255.;
    const vec3 wood = vec3(71,51,37)/255.;
    const vec3 ash = vec3(199,189,176)/255.;
    const vec3 white = vec3(255,255,255)/255.;
    const vec3 taupe = vec3(169,138,102)/255.;
    const vec3 haze = vec3(221,208,189)/255.;
    float sat(float x) { return clamp(x,0.,1.); }
    float sq(float x) { return x*x; }
    bool crown() { return scene.w < 1.; }
    mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
    float bloom() { return smoothstep(.35,3.95,time.x); }
    float horizon() { return .705-.34*smoothstep(.0,.72,time.w)+.016*look.y; }
  `;

  const screen = `
    layout(location=0) in vec2 corner;
    out vec2 uv;
    void main() {
      uv = .5+.5*corner;
      gl_Position = vec4(corner.x,-corner.y,0.,1.);
    }
  `;

  // The sun stands behind the loop. Its light passes between the beads and is held back by them.
  const aura = `
    in vec2 uv;
    uniform sampler2D grain, rays;
    uniform vec3 crest;
    out vec4 color;
    float wisp(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      return texture(grain,(i+f*f*(3.-2.*f)+.5)/256.).r;
    }
    void main() {
      vec2 p = (uv*scene.xy-pose.xy)/scene.z;
      float r = length(p), a = atan(p.y,p.x)/6.2831853;
      vec2 radial = p/max(r,.001);
      float gone = max(0.,r-2.55*textureLod(rays,vec2(a,.5),2.).g);
      float held = textureLod(rays,vec2(a,.5),min(5.,.6+3.4*gone)).r*smoothstep(0.,.05,gone);
      vec2 drift = vec2(.05*time.y,3.);
      float streak = .5*wisp(radial*9.+drift)+.32*wisp(radial*27.-drift)+.18*wisp(radial*80.);
      streak = mix(.5,streak,smoothstep(.1,1.1,r));
      float open = bloom()*(.94+.06*sin(.6*time.y));
      // No hard edge where the canvas ends. Above, the light goes on behind the menu, if that is what follows.
      vec2 span = scene.xy/scene.z, edge = min(uv,1.-uv)*span;
      open *= smoothstep(0.,.7,edge.x)*smoothstep(0.,.8,span.y-uv.y*span.y);
      open *= smoothstep(0.,crest.z,uv.y*span.y);
      float light = .42*exp2(-3.*r*r)+.50*exp2(-.95*r)*(.30+1.3*streak);
      light *= 1.-.93*held*exp2(-.35*gone);
      float shadow = .25*held*exp2(-1.5*gone);
      float alpha = sat(light*open);
      color = vec4(mix(gold,ivory,sat(.55+.6*light)),1.)*alpha;
      color += vec4(bronze,1.)*shadow*open*(1.-alpha);
      // The chapel arch, only where both walls fit.
      if (!crown() && min(pose.x,scene.x-pose.x) > scene.z*1.52) {
        float d = max(.0001,length(vec2(p.x,min(0.,p.y))));
        float arc = p.y > 0. ? 2.12-p.y : 2.18+1.42*acos(clamp(abs(p.x)/d,0.,1.));
        vec2 line = 1.-smoothstep(vec2(.0),vec2(1.1),abs(d-vec2(1.42,1.505))*scene.z);
        float ink = dot(line,vec2(.39,.15))*smoothstep(0.,.13,2.12-p.y)
          *smoothstep(arc,arc+.12,4.6*smoothstep(.28,2.95,time.x));
        color = color*(1.-ink)+vec4(gold,1.)*ink;
      }
    }
  `;

  const setting = `
    layout(location=0) in vec2 corner;
    layout(location=1) in vec4 place;  // centre and depth, size in pixels
    layout(location=2) in vec4 along;  // axis, kind
    layout(location=3) in vec4 across; // side, age
    layout(location=4) in vec4 more;   // blur, closeness of the neighbours, heat, size
    out vec2 uv;
    flat out vec4 at, axis, side, focus;
    flat out vec2 sun;
    void main() {
      at = place;
      axis = along;
      side = across;
      focus = more;
      sun = (pose.xy-place.xy)/scene.z;
      uv = corner*(1.06+(more.x+1.)/place.w);
      gl_Position = vec4((place.xy+uv*place.w)*vec2(2.,-2.)/scene.xy+vec2(-1.,1.),0.,1.);
    }
  `;

  const jewel = `
    in vec2 uv;
    flat in vec4 at, axis, side, focus;
    flat in vec2 sun;
    uniform sampler2D air, grain;
    out vec4 color;
    float bar(vec2 c, float reach) {
      c = abs(c);
      vec2 e = vec2(c.x-.10-.085*sq(c.y/reach),c.y-reach)+.03;
      return length(max(e,0.))+min(max(e.x,e.y),0.)-.03;
    }
    // Distance to the pieces that are not round: a link, the medal and the cross.
    float shape(vec3 q) {
      if (axis.w > 3.5) {
        q.y = max(abs(q.y)-.38,0.);
        return length(vec2(length(q.xy)-.43,q.z))-.19;
      }
      q.z = abs(q.z);
      if (axis.w < 2.5) {
        float r = length(q.xy*vec2(1.28,1.04));
        // A small sun: a dome and its rays inside a polished rim.
        float beam = cos(16.*atan(q.y*1.04,q.x*1.28));
        float high = .12+.11*exp2(-sq((r-.88)*11.))+.05*beam*smoothstep(.40,.52,r)*smoothstep(.78,.68,r)
          +.24*sqrt(max(0.,1.-sq(r/.38)));
        return max((r-1.)*.85,(q.z-high)*.75);
      }
      vec2 c = q.xy+vec2(0.,.30);
      float d = min(bar(c,c.y < 0. ? .66 : 1.28),bar(c.yx,.62));
      // Four short rays behind the crossing.
      vec2 k = abs(vec2(c.x+c.y,c.x-c.y))*.7071;
      if (k.x < k.y) k = k.yx;
      float ray = max(k.y-.062*(1.-k.x/.40),k.x-.38);
      float r = length(c);
      float high = .05+.07*smoothstep(0.,.045,-d)-.05*smoothstep(.055,.075,-d)+.62*max(0.,-d-.075);
      high += .07*exp2(-sq((r-.165)*28.));
      vec2 wall = vec2(d,(q.z-high)*.75)+.025;
      float body = length(max(wall,0.))+min(max(wall.x,wall.y),0.)-.025;
      body = min(body,max(ray,q.z-.035));
      // The ring at the head.
      vec2 ring = vec2(length(c+vec2(0.,.70))-.055,q.z);
      return min(body,length(ring)-.026);
    }
    vec3 slope(vec3 q) {
      vec2 e = vec2(1.,-1.)*(axis.w > 3.5 ? .05 : .016);
      return normalize(e.xyy*shape(q+e.xyy)+e.yyx*shape(q+e.yyx)+e.yxy*shape(q+e.yxy)+e.xxx*shape(q+e.xxx));
    }
    // The living sky as this surface would mirror it.
    float mirror(vec3 n, float soft) {
      vec3 c = textureLod(air,vec2(.5-.46*n.x,.40+.40*n.y),soft).rgb;
      return dot(c,vec3(1./3.));
    }
    const vec2 lamp = vec2(-.42,-.62);
    vec3 metal(vec3 n, float shade) {
      float sharp = mirror(n,3.), soft = mirror(n,6.);
      // The bank of cloud below, and the darker line where it meets the sky.
      float line = exp2(-sq((n.y-.16)*4.2));
      float t = mix(smoothstep(.45,1.,sharp),smoothstep(.40,.95,soft),.4);
      t = (crown() ? .08 : .20)+.70*t-.48*line+.30*smoothstep(.35,.95,n.y);
      t += .8*pow(sat(dot(n.xy,lamp)+.66*n.z),18.);
      float rim = pow(1.-sat(n.z),3.);
      t += rim*(.55+.6*dot(n.xy,normalize(sun+.001)))*(axis.w > 1.5 ? .3 : 1.);
      // A wire is too fine for a whole sky: a lit ridge and two dark sides.
      if (axis.w > 3.5) t = mix(.12+.62*sq(sq(n.z))+.22*dot(n.xy,lamp),.5,sat(.5*focus.x));
      t = sat(t*shade);
      vec3 c = mix(wood,umber,smoothstep(.0,.22,t));
      c = mix(c,mix(gold,sand,.3),smoothstep(.16,.50,t));
      return mix(c,ivory,smoothstep(.56,1.,t));
    }
    void main() {
      float kind = axis.w, alpha = 1., tall = 0.;
      vec3 up = axis.xyz, right = side.xyz, front = cross(right,up), n;
      if (front.z < 0. && kind > 1.5) front = -front;
      // One point of the screen, or the blur of what lies far behind.
      float point = fwidth(uv.x), soft = max(point,focus.x/at.w*(kind > 3.5 ? .4 : 1.));
      if (kind > 5.) {
        float r = dot(uv,uv);
        vec2 s = abs(uv);
        float star = exp2(-90.*min(s.x,s.y)-6.*max(s.x,s.y));
        float a = sat(exp2(-90.*r)+.45*exp2(-9.*r)+.8*star)*sq(sat(1.-r))*side.w;
        color = vec4(mix(gold,ivory,sat(a*1.6)),1.)*a;
        gl_FragDepth = 0.;
        return;
      }
      float grow = min(1.,side.w*1.4);
      vec3 c;
      if (kind < 1.5) {
        float r = length(uv);
        alpha = sat(.5+(1.-r)/soft);
        n = vec3(uv,sqrt(max(0.,1.-r*r)));
        n = normalize(n);
        tall = n.z;
        float h = dot(n,up), pole = abs(h);
        // Where the neighbours stand close, less light arrives.
        float close = 1.-sat(3.2*sq(focus.y))*smoothstep(.35,1.,pole);
        if (kind > .5) {
          // A turned gold bead: flutes between two polished bands.
          float turn = atan(dot(n,right),dot(n,front));
          float field = smoothstep(.88,.76,pole)*smoothstep(.10,.22,pole);
          vec3 around = normalize(cross(up,n)+.0001);
          vec3 m = normalize(n+field*.40*sin(10.*turn)*around);
          float groove = exp2(-sq((pole-.84)*20.))+exp2(-sq((pole-.14)*24.));
          c = metal(m,close*(1.-.5*groove));
        } else {
          float key = dot(n.xy,lamp)+.66*n.z;
          float soft = mirror(n,6.), sharp = mirror(n,3.);
          float edge = 1.-n.z;
          // Nacre: thin layers that lean from cream to rose sand, gold and back.
          float layer = .5+.5*sin(5.5*key+2.2*n.x-1.6*h);
          vec3 body = mix(mix(ash,ivory,smoothstep(.05,.85,key)),sand,.62*layer*smoothstep(1.,.2,key));
          c = mix(bronze,body,smoothstep(-.70,.40,key));
          // The bright cloud below, seen softly in the shaded side.
          c = mix(c,sand,.7*smoothstep(.40,.95,n.y)*smoothstep(.25,.8,edge));
          c = mix(c,ivory,.8*smoothstep(.45,.95,soft)*smoothstep(.35,1.05,key));
          // The sky itself lies on the pearl like a thin glaze.
          c = mix(c,ivory,.30*smoothstep(.70,.95,sharp)*smoothstep(-.2,.4,key));
          // Light from behind enters the bead on the side of the sun.
          float back = sat(.1+dot(n.xy,normalize(sun+.001)));
          c = mix(c,ivory,sat(sq(edge)*back*1.3));
          float shine = sat(dot(n.xy,lamp*.85)+.80*n.z);
          c = mix(c,ivory,.75*pow(shine,14.));
          c = mix(c,white,pow(shine,110.));
          c *= mix(.62,1.,close);
          // A small gold cap where the chain enters.
          float cap = smoothstep(.875,.90,pole);
          c = mix(c,metal(n,.9),cap);
        }
      } else {
        // Through the card into the piece itself, four times for every point, so that fine edges stay calm.
        vec4 sum = at*0.;
        for (int k=0; k<4; k++) {
        vec2 jitter = vec2(float(k%2)-.5,float(k/2)-.5)*mat2(.8,.6,-.6,.8)*.55*point;
        vec3 base = vec3(uv+jitter,1.15);
        float miss = 9., t = 0., d = 1.;
        vec3 q;
        for (int i=0; i<44; i++) {
          vec3 p = vec3(base.xy,base.z-t);
          q = vec3(dot(p,right),dot(p,up),dot(p,front));
          d = shape(q);
          miss = min(miss,d);
          if (d < .003 || t > 2.3) break;
          t += d*.8;
        }
        if (d >= .01) {
          alpha = sat(1.-miss/soft);
          if (alpha <= 0.) continue;
        } else alpha = 1.;
        vec3 m = slope(q);
        n = normalize(right*m.x+up*m.y+front*m.z);
        n.z = abs(n.z);
        tall = max(tall,1.15-t);
        // Less light in the grooves.
        float open = sat(shape(q+m*.09)/.09);
        c = metal(n,.55+.45*open);
        if (kind > 2.5 && kind < 3.5) {
          vec2 v = q.xy+vec2(0.,.30);
          float r = length(v);
          if (r < .125) {
            vec3 o = normalize(vec3(v/.125,sqrt(max(0.,1.-sq(r/.125)))));
            o = normalize(right*o.x+up*o.y+front*o.z);
            float key = dot(o.xy,lamp)+.66*o.z;
            c = mix(mix(bronze,mix(ash,ivory,sat(key)),smoothstep(-.5,.7,key)),white,pow(sat(key),14.));
            c = mix(c,umber,.6*smoothstep(.09,.125,r));
          }
        }
        sum += vec4(c,1.)*alpha;
        }
        alpha = sum.a*.25;
        c = sum.rgb/max(.001,sum.a);
      }
      c = mix(c,ivory,sat(focus.z*1.3));
      gl_FragDepth = .5-.2*(at.z+tall*focus.w);
      color = vec4(c,1.)*alpha*grow;
      if (color.a < .004) discard;
    }
  `;

  const dust = `
    layout(location=0) in vec2 corner;
    layout(location=1) in vec4 seed;
    layout(location=2) in vec4 drift;
    out vec2 uv;
    flat out vec3 tint;
    void main() {
      float t = time.y, z = 2.*seed.z-1.;
      float opacity = smoothstep(.12,2.8,time.x)*(.35+.65*drift.x);
      float a = 6.283185*seed.x+t*(.03+.09*drift.z);
      // Two loose threads of dust wind around the beads, inside a thinner cloud.
      float wide = sq(sq(drift.w)), spread = .055+.035*drift.x+.40*wide;
      float wind = 9.*a+.7*t+3.1416*step(.5,seed.y)+z*(.8+3.*wide);
      float r = 1.+cos(wind)*spread+.5*sq(1.-bloom());
      vec3 p = vec3(-sin(a)*r,cos(a)*r,sin(wind)*spread);
      if (crown()) p = p.xzy;
      p.xz = turn(pose.w-.10*z)*p.xz;
      p.yz = turn(-pose.z)*p.yz;
      opacity *= .45+.55*sin(31.*seed.x+12.*drift.w+1.3*t);
      // Some grains are gold leaf, the others are light.
      float leaf = step(.7,drift.y)*step(drift.w,.5);
      float blur = smoothstep(.30,1.3,abs(p.z-.1));
      float size = (.9+2.6*sq(sq(seed.w))+5.*blur*seed.w);
      uv = corner;
      tint = vec3(opacity*(1.-.62*blur),leaf > 0. ? -1. : smoothstep(.955,1.,seed.w),blur);
      if (leaf > 0.) size = min(size,1.7);
      vec2 at = pose.xy+p.xy*scene.z/(1.-.22*p.z)+corner*size*(1.+2.*max(0.,tint.y));
      gl_Position = vec4(at*vec2(2.,-2.)/scene.xy+vec2(-1.,1.),0.,1.);
    }
  `;
  const glow = `
    in vec2 uv;
    flat in vec3 tint;
    out vec4 color;
    void main() {
      float r = dot(uv,uv);
      float core = exp2(-r*mix(9.,3.,tint.z));
      vec2 s = abs(uv);
      float star = exp2(-40.*min(s.x,s.y)-4.*max(s.x,s.y));
      float a = sat(core+star*max(0.,tint.y))*sat(1.-r)*sat(tint.x);
      color = vec4(tint.y < 0. ? mix(gold,ivory,.2) : ivory,1.)*a;
    }
  `;

  const cut = `
    in vec2 uv;
    uniform sampler2D veil;
    uniform vec4 extent;
    out vec4 color;
    void main() { color = vec4(smoothstep(.45,.95,texture(veil,uv*extent.xy+extent.zw).a)); }
  `;

  // The ascent has its own camera. Both passes use height units so the
  // horizon and sun stay aligned as the viewport changes shape.
  const ascent = `
    in vec2 uv;
    out vec4 color;
    uniform sampler2D grain;
    uniform vec3 crest; // where the rosary hangs, and how much of the opening is in view
    vec2 sight() { return vec2((uv.x-.5)*scene.x/scene.y,horizon()-uv.y); }
    vec2 sun() {
      float s = time.w;
      float x = .13*cos(s*6.5+.3)*min(1.,scene.x/scene.y);
      vec2 free = vec2(x+.014*look.x,horizon()-.762+.51*smoothstep(.0,.51,s)+.113*smoothstep(.6,1.,s));
      vec2 hung = vec2((crest.x-.5)*scene.x/scene.y,horizon()-crest.y-.16*(1.-smoothstep(.3,.47,s)));
      return mix(free,hung,crest.z);
    }
  `;

  const volume = ascent + `
    // The channels hold adjacent slices. Each trilinear lookup needs
    // just one filtered fetch, even on devices with slow 3D textures.
    float noise3(vec3 p) {
      vec3 i = floor(p), f = fract(p);
      f = f*f*(3.-2.*f);
      vec2 q = i.xy + f.xy + vec2(37.,17.)*i.z;
      vec2 n = textureLod(grain,(q+.5)/256.,0.).rg;
      return mix(n.x,n.y,f.z)-.5;
    }
    float hill(vec2 d) { return exp2(-dot(d,d)); }
    // A pass between two high banks, with smaller towers in the distance.
    float deck(vec3 p) {
      vec2 v = p.xz;
      float a = hill((v-vec2(-2.2,4.7))*vec2(.63,.58));
      float b = hill((v-vec2(2.5,6.2))*vec2(.64,.59));
      float c = hill((v-vec2(-3.7,12.))*.47);
      float d = hill((v-vec2(4.8,13.5))*.39);
      float lift = smoothstep(.0,.22,time.w);
      return (.26+.74*lift)*(2.7*a+3.7*b+3.45*c+3.72*d)-p.y;
    }
    float cloud(vec3 p, bool detail) {
      float h = deck(p);
      if (h < -1.65) return h;
      vec3 q = p*1.18+vec3(.052*time.y,-.012*time.y,.034*time.y);
      h += 1.68*noise3(q);
      q = q.zxy*2.11+14.;
      h += .82*noise3(q);
      q = q.yzx*2.13+37.;
      h += .39*noise3(q);
      if (detail) {
        q = q.yxz*2.14+9.;
        h += .19*noise3(q)+.085*noise3(q*2.13);
      }
      return h;
    }
    void main() {
      float s = time.w;
      bool mobile = scene.x < 700.;
      float lift = 1.17+3.38*smoothstep(.18,1.,s);
      vec3 eye = vec3(.19*look.x+.09*sin(.18*time.y),lift+.085*look.y,11.*s-.65+.12*time.x);
      vec3 ray = vec3(sight(),.98);
      ray.x *= mix(1.46,1.,smoothstep(.45,1.,scene.x/scene.y));
      vec3 lamp = normalize(vec3(sun().x,max(.25,sun().y+.12),.98));
      float near = .48;
      float stepSize = mobile ? .102 : .087;
      float jitter = textureLod(grain,gl_FragCoord.xy/256.,0.).r;
      float depth = near+stepSize*(.1+.8*jitter);
      float opacity = 0., light = 0., air = 0.;
      for (int i=0; i<52; i++) {
        if (opacity > .992 || depth > 22. || (mobile && i>=42)) break;
        vec3 p = eye+ray*depth;
        float h = cloud(p,true);
        if (h > -.14) {
          // Extinction and two shadow samples along the path to the sun.
          float d = max(0.,h+.14);
          float a = (1.-opacity)*(1.-exp2(-stepSize*min(5.,d*10.)));
          float shade = cloud(p+lamp*.24,false);
          float occlusion = cloud(p+lamp*.79,false);
          float diffuse = sat(.45+(h-shade)*1.26);
          float transmission = exp2(-2.8*max(0.,shade+.13)-1.55*max(0.,occlusion));
          float rim = exp2(-3.1*d);
          // High skylight still reaches the shaded sides of the banks.
          float ambient = sat(.53+.40*(h-occlusion)+.28*rim);
          float lit = .04+.28*diffuse+.2*ambient+transmission*(.27+.31*rim);
          light += a*lit;
          air += a*smoothstep(2.,19.,depth);
          opacity += a;
        }
        depth += stepSize;
        stepSize *= mobile ? 1.069 : 1.054;
      }
      color = vec4(light,air,opacity,1.);
    }
  `;

  const radiance = ascent + `
    uniform sampler2D clouds;
    const vec3 night = vec3(23,20,17)/255.;
    const vec3 earth = vec3(52,46,41)/255.;
    // Sampling on circles keeps the rays continuous across the horizon.
    float wisps(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      return texture(grain,(i+f*f*(3.-2.*f)+.5)/256.).r;
    }
    vec3 filtered(vec2 p) {
      vec2 d = .78/vec2(textureSize(clouds,0));
      vec3 c = texture(clouds,p).rgb;
      c += texture(clouds,p+d).rgb+texture(clouds,p-d).rgb;
      d.x = -d.x;
      c += texture(clouds,p+d).rgb+texture(clouds,p-d).rgb;
      return c*.2;
    }
    // Sparse, soft lights at two distances. Their size is in CSS pixels.
    float sparks(vec2 p, float stride, float seed) {
      vec2 q = p/stride;
      vec2 cell = floor(q);
      vec2 n = texture(grain,(cell+seed+.5)/256.).rg;
      vec2 d = (fract(q)-.23-.54*n)*stride;
      float r = 2.9+2.6*n.y;
      float f = dot(d,d)/(r*r);
      float fade = 1.-smoothstep(.14*stride,.23*stride,length(d));
      return fade*smoothstep(.63,1.,n.x)*(.64*exp2(-f)+.16*exp2(-.16*f));
    }
    void main() {
      float s = time.w, t = time.y;
      float day = smoothstep(.03,.58,s), high = smoothstep(.55,1.,s);
      vec2 p = sight(), v = p-sun();
      float r = length(v);
      float dawn = smoothstep(.0,.38,s);
      float horizonLight = exp2(-8.*abs(p.y));
      float aureole = exp2(-7.2*r);
      vec2 radial = v/max(r,.0001);
      vec2 drift = vec2(.029*t,7.);
      float fan = .41*wisps(radial*5.+drift)+.28*wisps(radial*16.-drift)
                +.21*wisps(radial*47.)+.10*wisps(radial*129.);
      vec2 curl = vec2(p.x*2.3,p.y*7.8)+vec2(.012*t,2.1*s);
      curl.y += .48*wisps(curl*.8)+.52*sq(p.x);
      float veil = .59*wisps(curl)+.28*wisps(curl*2.4)+.13*wisps(curl*5.4);
      float beams = sq(fan)*exp2(-2.38*r)*(.04+.96*dawn)*(1.-.73*high)
                  *smoothstep(.018,.09,r)*(.72+.56*veil);
      vec3 skyLight = mix(night,earth,sat(.08+horizonLight));
      skyLight = mix(skyLight,bronze,sat(.23*horizonLight+day*.7));
      // A deeper gold than the clouds, so that their white crowns stand out.
      skyLight = mix(skyLight,gold,sat(.9*day+.22*horizonLight+.5*aureole));
      skyLight = mix(skyLight,bronze,.5*day*(1.-high)*(1.-aureole));
      skyLight = mix(skyLight,sand,high*.58);
      skyLight = mix(skyLight,ivory,sat(.05*day*horizonLight+.37*high+.6*aureole+beams*.42));
      skyLight = mix(skyLight,haze,smoothstep(.42,.85,veil)*(.045+.225*dawn)*(1.-aureole));
      // A thin, distant deck continues beyond the end of the march.
      float slope = max(.0,-p.y);
      float distanceToSea = 2.7/(slope+.105);
      vec2 far = vec2(p.x*distanceToSea+look.x*.03,distanceToSea+5.*s);
      float ripples = .65*wisps(far*2.7)+.35*wisps(far*6.3);
      float shelf = day*smoothstep(.0,.15,slope)*(.16+.68*ripples);
      skyLight = mix(skyLight,mix(sand,ivory,.22+.78*ripples),shelf);
      vec3 field = filtered(vec2(uv.x,1.-uv.y));
      float opacity = field.b;
      float lit = field.r/max(opacity,.001);
      float mist = field.g/max(opacity,.001);
      vec3 shade = mix(night,earth,.42+.45*dawn);
      shade = mix(shade,taupe,day*.69);
      shade = mix(shade,haze,day*.7);
      shade = mix(shade,haze,high*.74);
      vec3 rim = mix(gold,ivory,.13+.87*day);
      float sculpt = mix(sat((lit-.05)*1.13),smoothstep(.075,.90,lit),.56);
      vec3 cloudLight = mix(shade,rim,sculpt*(.27+.73*dawn));
      cloudLight = mix(cloudLight,ivory,.8*smoothstep(.5,.9,lit)*(.23+.77*dawn));
      cloudLight = mix(cloudLight,mix(skyLight,ivory,.55*day),.7*mist);
      vec3 c = mix(skyLight,cloudLight,opacity);
      float disk = 1.-smoothstep(.023,.051,r);
      float halo = .74*exp2(-24.*r)+.35*aureole;
      float shine = (halo+beams*.67+disk)*(.045+.955*smoothstep(.04,.36,s));
      c = mix(c,ivory,sat(shine)*(1.-.78*opacity));
      vec2 pos = uv*scene.xy;
      float stars = sparks(pos+look*7.-vec2(0.,s*210.),96.,9.);
      float motes = sparks(pos+look*21.+vec2(4.*sin(t*.22),t*4.-s*580.),106.,63.);
      motes += high*.67*sparks(pos+look*10.+vec2(-3.*sin(t*.33),t*7.-s*380.),83.,24.);
      c = mix(c,ivory,sat(.54*stars*(1.-dawn)*(1.-opacity)+motes*(.12+.78*high)));
      color = vec4(c,1.);
    }
  `;

  const plumage = `
    layout(location=0) in vec3 a;
    layout(location=1) in vec3 b;
    layout(location=2) in vec4 place;
    layout(location=3) in vec4 way; // and bank
    layout(location=4) in vec4 wing; // shoulder, wrist, fold, tail
    out vec2 uv, mark;
    out vec3 point, skin;
    flat out float seen;
    void main() {
      float k = a.y, u = a.z, v = b.x, layer = b.z, fold = wing.z;
      vec3 q = vec3(.93*cos(k)*v,b.y+sin(k)*v,u);
      skin = 0.*q;
      seen = place.w;
      mark = q.zy;
      if (a.x == 0.) {
        skin = vec3(cos(k),sin(k),layer);
      } else {
        mark = vec2(v,1.-.1*layer*layer);
        float g = k*wing.w, len = .41-.03*k*k, broad = .056*(.3+.7*u);
        vec2 root = vec2(0.,-.14), wrist = vec2(.37-.12*fold,.2+.05*fold);
        if (a.x == 1.) {
          float h = max(0.,2.*k-1.), m = min(1.,2.*k);
          root = mix(vec2(0.,.13),wrist,m)+h*vec2(.12,-.02-.07*u*u);
          g = .03+.2*m+h*(1.2-.68*fold);
          len = (.37+.31*h*(1.-.4*h))/(1.+layer*layer);
          broad = .036-.006*h*u;
        }
        vec2 f = root+turn(g)*vec2(v*broad*sqrt(1.-sq(max(0.,u*4.-3.))),-u*len);
        q = vec3(f.x,.022-.012*abs(k)+.005*v*k-(.06*k*k+.1*wing.w)*u*u,f.y);
        if (a.x == 1.) {
          float y = layer*(.004+.05*(1.-.65*k)*sqrt(u)*(1.-u))+.005*v;
          float inner = min(f.x,wrist.x), outer = f.x-inner;
          q.xy = turn(wing.x)*vec2(inner,0.)+turn(wing.x+(outer > 0. ? wing.y*(1.+outer) : 0.))*vec2(outer,y);
          q.y += .035+(wrist.y-f.y)*f.x*wing.y*.8;
          q.x = (q.x+.045)*b.y;
        }
      }
      vec3 ahead = normalize(way.xyz), side = normalize(vec3(ahead.z,0.,-ahead.x));
      mat3 pose = mat3(side,cross(ahead,side),ahead);
      q.xy = turn(way.w)*q.xy;
      skin.xy = turn(way.w)*skin.xy;
      point = place.xyz+pose*q*.21;
      skin = pose*skin;
      float w = max(.05,point.z);
      uv = vec2(.5,horizon())+vec2(scene.y/scene.x,-1.)*.98*point.xy/w;
      gl_Position = vec4((2.*uv-1.)*vec2(w,-w),w*.9-.3,w)*sign(seen);
    }
  `;
  const down = ascent + `
    in vec2 mark;
    in vec3 point, skin;
    flat in float seen;
    uniform sampler2D clouds;
    void main() {
      bool body = dot(skin,skin) > 0.;
      if (body && gl_FrontFacing) discard;
      vec3 n = normalize(body ? skin : cross(dFdx(point),dFdy(point)));
      vec3 eye = normalize(point), field = texture(clouds,vec2(uv.x,1.-uv.y)).rgb;
      if (!body && dot(n,eye) > 0.) n = -n;
      float d = dot(n,normalize(vec3(sun().x,max(.25,sun().y+.12),.98)));
      float facing = abs(dot(n,eye)), glow = exp2(-4.2*length(sight()-sun()));
      float tone = .55-.17*max(glow,field.r)+.3*sat(d);
      if (body) {
        tone += .3*n.y+pow(1.-facing,3.)*(.2+.6*glow);
      } else {
        float across = abs(mark.x);
        tone += min(.17,facing)*n.y+sat(-d)*mark.y*(.16+.5*glow)
          -mix(.19*smoothstep(.45,1.,across)+.1*(1.-smoothstep(0.,.07,across)),.06,smoothstep(.15,.9,fwidth(mark.x)));
      }
      vec3 c = mix(taupe,haze,smoothstep(.15,.5,tone));
      c = mix(c,pearl,smoothstep(.45,.68,tone));
      c = mix(c,ivory,smoothstep(.65,.95,tone));
      if (body) {
        c = mix(c,bronze,smoothstep(.446,.462,mark.x));
        c = mix(c,dark,1.-smoothstep(.0085,.012,length(mark-vec2(.418,.042))));
      }
      float cover = field.b*smoothstep(-.015,.035,smoothstep(2.,19.,point.z)-field.g/max(.001,field.b));
      color = vec4(c,1.)*seen*(1.-cover);
    }
  `;

  function rendererFor(canvas, background) {
    const release = [];
    let gl, layout, dead = false;
    let target, lowW, lowH, cloudPass, lightPass, birds, wings, flight;
    const api = { resize, draw, destroy, ready, onLost: null };
    let parallel, usable = false;

    function lost(event) {
      event.preventDefault();
      if (!dead && api.onLost) api.onLost();
    }
    function destroy() {
      dead = true;
      while (release.length) {
        try { release.pop()(); } catch (_) { /* Context may already be gone. */ }
      }
      api.onLost = layout = null;
    }

    // Call once per frame. False while the driver is still compiling, true when usable; throws if the scene cannot run.
    function ready() {
      if (dead || gl.isContextLost()) throw new Error();
      if (usable) return true;
      if (parallel && programs.some(p => !gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR))) return false;
      if (passes.length) { passes.shift()(); return false; }
      if (gl.getError() !== gl.NO_ERROR) throw new Error();
      compiled.clear();
      programs.length = 0;
      return usable = true;
    }

    function keep(object, remove) {
      if (!object) throw new Error();
      release.push(() => remove.call(gl,object));
      return object;
    }
    function buffer(target,data) {
      const handle = keep(gl.createBuffer(),gl.deleteBuffer);
      gl.bindBuffer(target,handle);
      gl.bufferData(target,data,gl.STATIC_DRAW);
      return handle;
    }
    let feed;
    function attributes(first, data, widths) {
      feed = buffer(gl.ARRAY_BUFFER, new Float32Array(data));
      const stride = widths.reduce((a,b) => a+b,0);
      let offset = 0;
      widths.forEach((n,i) => {
        const index = first+i;
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index,n,gl.FLOAT,false,stride*4,offset*4);
        gl.vertexAttribDivisor(index,first ? 1 : 0);
        offset += n;
      });
      return data.length/stride;
    }

    const quad = [-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1];
    const passes = [], programs = [], compiled = new Map();
    // A flat card for each instance, or a solid shape when one is given.
    function pass(vertex,fragment,instances,fields,solid,widths) {
      const program = keep(gl.createProgram(),gl.deleteProgram);
      const shaders = [];
      function compile(type,source) {
        let shader = compiled.get(source);
        if (!shader) {
          shader = keep(gl.createShader(type),gl.deleteShader);
          gl.shaderSource(shader,common+source);
          gl.compileShader(shader);
          compiled.set(source,shader);
        }
        gl.attachShader(program,shader);
        shaders.push(shader);
      }
      compile(gl.VERTEX_SHADER,vertex);
      compile(gl.FRAGMENT_SHADER,fragment);
      gl.linkProgram(program);
      programs.push(program);
      const vao = keep(gl.createVertexArray(),gl.deleteVertexArray);
      gl.bindVertexArray(vao);
      const n = attributes(0,solid || quad,widths || [2]);
      const count = instances ? attributes(widths ? widths.length : 1,instances,fields) : 1, live = feed;
      const u = {};
      passes.push(() => {
        if (shaders.some(s => !gl.getShaderParameter(s,gl.COMPILE_STATUS)) ||
            !gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error();
        for (const name of ['scene','pose','time','look','veil','extent','clouds','crest','air','rays']) {
          u[name] = gl.getUniformLocation(program,name);
        }
      });
      return (state,fill) => {
        gl.useProgram(program);
        gl.bindVertexArray(vao);
        if (fill) {
          gl.bindBuffer(gl.ARRAY_BUFFER,live);
          gl.bufferData(gl.ARRAY_BUFFER,fill,gl.DYNAMIC_DRAW);
        }
        const { w,h,unit,tilt,cx,cy,veil } = layout;
        if (u.scene) gl.uniform4f(u.scene,w,h,unit || 0,tilt || 0);
        if (u.air) gl.uniform1i(u.air,2);
        if (u.rays) gl.uniform1i(u.rays,3);
        if (u.clouds) gl.uniform1i(u.clouds,1);
        if (u.pose) gl.uniform4f(u.pose,cx,cy,state.tip,state.yaw);
        if (u.time) gl.uniform4f(u.time,background ? state.speed : state.age,state.clock,state.energy,state.scroll);
        if (u.look) gl.uniform2f(u.look,state.px,state.py);
        if (u.crest) gl.uniform3f(u.crest,state.x || 0,state.y || 0,background ? state.hung : layout.head);
        if (u.veil) {
          gl.uniform1i(u.veil,1);
          // The host paints the mask in 14 CSS pixel cells, rounding up.
          gl.uniform4f(u.extent,w/(14*veil.width),h/(14*veil.height),layout.x/(14*veil.width),0);
        }
        gl.drawArraysInstanced(gl.TRIANGLES,0,n,fill ? fill.length/16 : count);
      };
    }

    function texture(unit,wrap) {
      gl.activeTexture(unit);
      const handle = keep(gl.createTexture(),gl.deleteTexture);
      gl.bindTexture(gl.TEXTURE_2D,handle);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
      return handle;
    }
    function resize(next) {
      if (dead) return;
      layout = next;
      const w = Math.floor(next.w*next.scale), h = Math.floor(next.h*next.scale);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      gl.viewport(0,0,w,h);
      if (background) {
        const ratio = Math.min(1,Math.sqrt((next.w < 700 ? 270000 : 540000)/(w*h)));
        const x = Math.max(1,Math.round(w*ratio)), y = Math.max(1,Math.round(h*ratio));
        if (x === lowW && y === lowH) return;
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,x,y,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.bindFramebuffer(gl.FRAMEBUFFER,target);
        const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        if (!complete) throw new Error();
        lowW = x;
        lowH = y;
        return;
      }
      const crown = next.tilt < 1;
      if (!strand || strand.crown !== crown) strand = chain(crown);
      layout = { ...next, unit:next.R*(crown ? 1.22 : 1), cy:next.cy-next.R*(crown ? .18 : .07), lean:crown ? .165 : 0 };
      gl.activeTexture(gl.TEXTURE1);
      if (next.veil) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,next.veil);
    }

    let halo, motes, jewels, mask, strand, count = 0;
    const shade = new Uint8Array(1024);
    // The gold mirrors the sky that is really there, copied now and then.
    function reflect(pace) {
      if (!heaven || !heaven.isConnected || count++ % pace) return;
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,heaven);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    function draw(state) {
      if (dead || !usable || !layout) return;
      if (background) {
        gl.bindFramebuffer(gl.FRAMEBUFFER,target);
        gl.viewport(0,0,lowW,lowH);
        cloudPass(state);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.viewport(0,0,canvas.width,canvas.height);
        lightPass(state);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.bindBuffer(gl.ARRAY_BUFFER,wings);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,flight(state,layout));
        birds(state);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        return;
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!layout.R || state.age <= 0) return;
      const cards = compose(strand,state,layout,shade);
      reflect(state.age < 4.6 ? 10 : 30);
      gl.activeTexture(gl.TEXTURE3);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,512,1,0,gl.RG,gl.UNSIGNED_BYTE,shade);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      halo(state);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      motes(state);
      gl.enable(gl.DEPTH_TEST);
      if (cards.length) jewels(state,cards);
      if (layout.veil) {
        // Destination-out after all blending, including antialiased edges.
        gl.disable(gl.DEPTH_TEST);
        gl.blendFunc(gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);
        mask(state);
      }
    }

    try {
      gl = canvas.getContext('webgl2',{
        alpha:!background, premultipliedAlpha:true, antialias:background, depth:true,
        failIfMajorPerformanceCaveat:true, preserveDrawingBuffer:true
      });
      if (!gl) return null;
      // Some Chromium builds accept the caveat flag even on SwiftShader.
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
      if (/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(renderer)) return null;
      let seed = 1898;
      const random = () => (seed = seed*16807 % 2147483647) / 2147483647;
      parallel = gl.getExtension('KHR_parallel_shader_compile');
      if (background) {
        // Keep a still background if the driver cannot compile asynchronously.
        if (!parallel) return null;
        cloudPass = pass(screen,volume);
        lightPass = pass(screen,radiance);
        texture(gl.TEXTURE0,gl.REPEAT);
        const slices = new Uint8Array(2*256*256);
        for (let i = 0; i < slices.length; i+=2) slices[i] = 256*random();
        for (let i = 0; i < 65536; i++) {
          const next = ((i+37)&255) + ((i+17*256)&65280);
          slices[i*2+1] = slices[next*2];
        }
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,256,256,0,gl.RG,gl.UNSIGNED_BYTE,slices);
        const plate = texture(gl.TEXTURE1,gl.CLAMP_TO_EDGE);
        target = keep(gl.createFramebuffer(),gl.deleteFramebuffer);
        gl.bindFramebuffer(gl.FRAMEBUFFER,target);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,plate,0);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        flight = flock(8,random);
        birds = pass(plumage,down,new Array(96).fill(0),[4,4,4],dove(),[3,3]);
        wings = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      } else {
        const points = new Float32Array(8*2800);
        for (let i = 0; i < points.length; i++) points[i] = random();
        halo = pass(screen,aura);
        motes = pass(dust,glow,points,[4,4]);
        jewels = pass(setting,jewel,[],[4,4,4,4]);
        mask = pass(screen,cut);
        texture(gl.TEXTURE0,gl.REPEAT);
        const noise = new Uint8Array(256*256);
        for (let i = 0; i < noise.length; i++) noise[i] = 256*random();
        gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise);
        texture(gl.TEXTURE1,gl.CLAMP_TO_EDGE);
        for (const unit of [gl.TEXTURE2,gl.TEXTURE3]) {
          texture(unit,unit === gl.TEXTURE3 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        }
        // Until the living sky is there, a plain one from gold to cloud.
        const plain = [211,178,110,255, 255,247,227,255, 243,237,227,255, 143,114,84,255];
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,4,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(plain));
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      // All shaders are now submitted. ready() asks for them later, so the page never waits.
      if (gl.isContextLost()) throw new Error();
      release.push(() => gl.useProgram(null));
      release.push(() => canvas.removeEventListener('webglcontextlost',lost));
      canvas.addEventListener('webglcontextlost',lost);
      return api;
    } catch (_) {
      destroy();
      return null;
    }
  }
  let heaven;
  window.scVigil3D = { create: canvas => rendererFor(canvas,false), sky: canvas => rendererFor(heaven = canvas,true), flock };
})();
