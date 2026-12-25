/* The Vigil of Annaya. The host owns time, placement, visibility and fallback. */
(function () {

  const tau = 2 * Math.PI;

  // Dimensions in loop radii. A fourth coordinate identifies the material.
  function strand() {
    const beads = [], links = [];
    let last = [0, 1.60, 0, 0];
    function connect(p) {
      links.push(...last, ...p);
      last = p;
    }
    function add(x, y, radius, type) {
      const p = [x, y, radius, type];
      connect(p);
      beads.push(...p);
      return p;
    }

    add(0, 1.525, .041, 1);
    for (let i = 0; i < 3; i++) add(0, 1.43 - i * .08, .029, 0);
    add(0, 1.17, .041, 1);
    const medal = add(0, 1.035, .069, 2);
    // One longer interval on each side of every gold bead and the medal.
    let arc = 0;
    for (let d = 0; d < 5; d++) {
      for (let i = 0; i < (d === 4 ? 10 : 11); i++) {
        const big = i === 10;
        arc += big || !i ? 1.7 : 1;
        const a = tau * arc / (45 + 10 * 1.7);
        add(-Math.sin(a), Math.cos(a), big ? .052 : .037, big ? 1 : 0);
      }
    }
    connect(medal);
    return { beads, links };
  }

  // Indexed unit sphere, also used as a flattened, embossed medal.
  function sphere() {
    const vertices = [], indices = [];
    for (let y = 0; y <= 14; y++) {
      const a = y * Math.PI / 14;
      for (let x = 0; x < 20; x++) {
        const b = x * tau / 20, i = y * 20 + x, j = y * 20 + (x + 1) % 20;
        vertices.push(Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a));
        if (y) indices.push(i - 20, i, j, j, j - 20, i - 20);
      }
    }
    return { vertices, indices };
  }

  // Flared ends, a polished bevel and a recessed step around the face.
  // Each profile is inset along the two adjoining edges, including inside corners.
  function cruciform() {
    const outline = [[-8,-34],[8,-34],[5,-5],[32,-8],[32,8],[5,5],
      [8,66],[-8,66],[-5,5],[-32,8],[-32,-8],[-5,-5]];
    const vertices = [];
    function inward(i) {
      const [x,y] = outline[i], [u,v] = outline[(i + 1) % 12];
      const len = Math.hypot(x-u, y-v);
      return [(y-v)/len, (u-x)/len];
    }
    function ring(inset, z) {
      return outline.map(([x,y], i) => {
        const [a,b] = inward((i+11)%12), [c,d] = inward(i);
        const k = inset / (1 + a*c + b*d);
        return [x + k*(a+c), y + k*(b+d), z];
      });
    }
    function face(a,b,c) {
      const [x,y,z] = b.map((v,i) => v-a[i]), [u,v,w] = c.map((p,i) => p-a[i]);
      const n = [y*w-z*v, z*u-x*w, x*v-y*u];
      const len = Math.hypot(...n);
      for (const p of [a,b,c]) vertices.push(...p, ...n.map(t => t/len));
    }
    let rim = ring(1.6,-5);
    for (let i = 0; i < 12; i++) face([0,0,-5], rim[(i+1)%12], rim[i]);
    for (const [inset,z] of [[0,-3.4],[0,3.4],[1.6,5],[2.4,5],[3,4.35],[3.7,5.2]]) {
      const next = ring(inset,z);
      for (let i = 0; i < 12; i++) {
        const j = (i+1)%12;
        face(rim[i],rim[j],next[i]);
        face(next[i],rim[j],next[j]);
      }
      rim = next;
    }
    for (let i = 0; i < 12; i++) face([0,0,5.2], rim[i], rim[(i+1)%12]);
    return vertices;
  }

  // A dove, one unit from beak to tail. Vertices are rings of the body or
  // single feathers: kind, place on the limb, along; across, side, layer.
  function dove() {
    const rows = [];
    function sheet(n, m, at) {
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        for (const [a,b] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]) rows.push(...at(i+a,j+b));
      }
    }
    // Place along the spine, radius and height of each ring.
    const spine = [[.5,0,.004],[.486,.009,.008],[.455,.018,.02],[.446,.035,.026],[.425,.053,.031],[.388,.064,.034],
      [.347,.063,.031],[.305,.063,.018],[.26,.08,-.002],[.2,.105,-.02],[.12,.121,-.028],[.03,.119,-.024],
      [-.07,.1,-.013],[-.17,.072,.002],[-.27,.042,.013],[-.36,0,.018]];
    sheet(15, 14, (i,j) => {
      const [z,r,y] = spine[i], a = spine[Math.max(0,i-1)], b = spine[Math.min(15,i+1)];
      return [0, j*tau/14, z, r, y, (b[1]-a[1])/(a[0]-b[0])];
    });
    function feather(kind, k, side, layer) {
      sheet(6, 2, (i,j) => [kind, k, [0,.12,.4,.74,.9,.975,1][i], j-1, side, layer]);
    }
    for (let i = 0; i < 12; i++) feather(2, i/5.5-1, 1, 0);
    for (const side of [-1,1]) {
      for (let i = 0; i < 20; i++) {
        for (let layer = -1; layer < 3; layer++) feather(1, (i+.5)/20, side, layer);
      }
    }
    return rows;
  }

  // A loose flock, circling in the free sky that the host has found. Places are
  // seen from the camera, in the units of the clouds. The host passes pixels.
  function flock(count, random) {
    const birds = [], data = new Float32Array(12*count);
    const between = (a,b,x) => Math.max(a,Math.min(b,x));
    const soft = (a,b,x) => { x = between(0,1,(x-a)/(b-a)); return x*x*(3-2*x); };
    let clock = 0, orbit = -1, rise, ahead;
    for (let i = 0; i < count; i++) {
      birds.push({ p:[2+random(),-.5*random(),.4-i*random()], v:[-.4,.3,1.4], a:[0,0,0], lag:.3*i+.8*random(),
        lane:.75+.35*random(), high:.4*random()-.2, beat:tau*random(), pace:.9+.25*random(), rest:tau*random(), power:1, bank:0 });
    }
    return (state, { w, h }) => {
      const s = state.scroll, dt = between(0,.05,state.clock-clock), focus = .98*h;
      const y = 3.38*soft(.18,1,s), z = 11*s, level = h*(.705-.34*soft(0,.72,s)+.016*state.py);
      const { l, t, r, b } = state.room || { l:0, t:0, r:w, b:h };
      const turn = l+r < w-9 ? -1 : 1, near = Math.max(2.5,focus/(b-t));
      const wide = Math.max(1,.4*(r-l)*(near+1.6)/focus), middle = level-state.top-(t+b)/2;
      clock = state.clock;
      orbit += dt*.95/(.55*wide+.75);
      birds.forEach((q,i) => {
        const { p, v, a } = q, angle = orbit-q.lag, lap = Math.floor(angle/tau-.25);
        if (rise === undefined) { p[0] *= turn; v[0] *= turn; }
        else { p[1] -= y-rise; p[2] -= z-ahead; }
        const goal = [0,0,near+1.6+1.6*q.lane*Math.sin(angle)];
        goal[0] = ((l+r-w)/2/focus)*goal[2]+turn*wide*q.lane*Math.cos(angle);
        goal[1] = (middle+(b-t)*(q.high+.13*Math.sin(2*angle+q.rest)))/focus*goal[2];
        // In most rounds one of them comes close and leaves past the edge.
        const close = lap*5%14 === i ? soft(.1,.8,-Math.sin(angle)) : 0;
        if (close) {
          const reach = Math.max(.95,focus*.46/(b-t));
          [turn*reach*w/focus*(.42+.3*Math.cos(angle)),middle/focus*reach,reach].forEach((n,j) => { goal[j] += (n-goal[j])*close; });
        }
        const deep = Math.max(.3,p[2]), size = focus*.24/deep;
        const x0 = w/2+focus*p[0]/deep, y0 = level-focus*p[1]/deep;
        // The hard rule: a bird is gone before its wing could reach a word.
        let seen = soft(.5,.9,p[2]);
        for (const f of state.words) {
          seen = Math.min(seen,soft(4,44,Math.hypot(x0-between(f.l,f.r,x0),y0-between(f.t+state.top,f.b+state.top,y0))-size));
        }
        // They make way for a hand and for each other.
        const dx = x0-state.fx, dy = y0-state.fy, d = Math.hypot(dx,dy)+1;
        const fear = state.fear*Math.max(0,1-d/(180+size)), push = [5*fear*dx/d,-5*fear*dy/d,2*fear];
        for (const o of birds) {
          const e = p.map((n,j) => n-o.p[j]), m = Math.hypot(...e)+.01;
          if (m < .7) e.forEach((n,j) => { push[j] += n/m*(.7-m)*4; });
        }
        for (let j = 0; j < 3; j++) {
          a[j] += ((between(-1.6,1.6,(goal[j]-p[j])*.9)-v[j])*1.5+push[j]-a[j])*Math.min(1,dt*5);
          v[j] += a[j]*dt;
          p[j] += v[j]*dt;
        }
        // Wings beat to climb and to hurry. In between the bird glides.
        const speed = Math.max(.25,Math.hypot(...v)), effort = soft(-.35,.3,Math.sin(clock*.55*q.pace+q.rest)+1.6*v[1]+4*fear);
        q.power += (effort-q.power)*Math.min(1,dt*2.4);
        q.beat += dt*tau*q.pace*(1.5+.7*q.power);
        q.bank += (Math.atan((v[0]*a[2]-v[2]*a[0])/speed*.85)-q.bank)*Math.min(1,dt*4);
        const beat = q.beat+.35*Math.sin(q.beat), up = Math.sin(beat), k = q.power*Math.min(1,2*state.energy);
        data.set([p[0],p[1]-.012*k*Math.cos(beat),p[2],seen,
          v[0]/speed,v[1]/speed*.7+.1+.16*k,v[2]/speed,q.bank,
          .17+k*(.33-.88*Math.cos(beat)),-.12-.5*k*up,.16+k*.55*Math.max(0,up),.42+.3*k*Math.max(0,-up)+.4*Math.abs(q.bank)],12*i);
      });
      rise = y;
      ahead = z;
      return data;
    };
  }

  const common = `#version 300 es
    precision highp float;
    uniform vec4 scene;  // width, height, radius, tilt
    uniform vec4 pose;   // centre, drop, yaw
    uniform vec4 time;   // age (sky uses speed), scene clock, energy, scroll
    uniform vec2 look;
    const vec3 ivory = vec3(255,247,227)/255.;
    const vec3 pearl = vec3(243,237,227)/255.;
    const vec3 sand = vec3(212,181,142)/255.;
    const vec3 gold = vec3(211,178,110)/255.;
    const vec3 bronze = vec3(143,114,84)/255.;
    const vec3 dark = vec3(29,26,23)/255.;
    float sat(float x) { return clamp(x,0.,1.); }
    float sq(float x) { return x*x; }
    bool crown() { return scene.w < 1.; }
    float bloom() { return smoothstep(.35,3.95,time.x); }
    float horizon() { return .705-.34*smoothstep(.0,.72,time.w)+.016*look.y; }
    float reach() {
      float p = min(1.,(time.x-.32)/3.5);
      return 62.*(p + .19*p*(1.-p));
    }
  `;

  const space = `
    // The loop turns about its vertical axis. On narrow screens tip it
    // into depth instead, keeping the pendant hanging toward the viewer.
    mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
    vec3 position3(vec3 p) {
      if (crown()) {
        float y = min(p.y,1.);
        p.z += y*sqrt(1.-sq(scene.w));
        // Leave room for the soft edge of the word mask below the cross.
        p.y = (.90*y*scene.w + max(p.y-1.,0.)*pose.z*.84 - .032)
              * (1.-.155*p.z);
        p.x += p.z*look.x*.025;
      } else {
        p.xz = turn(pose.w)*p.xz;
        p.y += p.z*(.055*look.y + .05*time.w);
      }
      return p;
    }
    vec4 clip(vec3 p) {
      float w = 1.-p.z*(crown() ? .155 : .18);
      vec2 pixel = (pose.xy-.5*scene.xy)*w + p.xy*scene.z;
      return vec4(pixel*vec2(2.,-2.)/scene.xy, -.19*p.z, w);
    }
    float sizeOf(vec4 b) {
      return b.z * (crown() ? (b.y > 1. ? .36 : .50+.14*sq(b.y)) : 1.);
    }
    float pendantYaw() { return pose.w*(crown() ? .26 : .70) + .075; }
  `;

  const screen = `
    layout(location=0) in vec2 corner;
    out vec2 uv;
    void main() {
      uv = .5+.5*corner;
      gl_Position = vec4(corner.x,-corner.y,0.,1.);
    }
  `;

  const sky = `
    in vec2 uv;
    uniform sampler2D grain;
    out vec4 color;

    float noiseAt(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      return texture(grain,(i+f*f*(3.-2.*f)+.5)/256.).r;
    }
    // Broad rolling banks, torn into smaller curls along their lit edge.
    float bank(vec2 p) {
      mat2 r = mat2(1.68,1.22,-1.22,1.68);
      float h = noiseAt(p);
      p = r*p;
      h += .5*noiseAt(p+17.);
      p = r*p;
      h += .26*noiseAt(p);
      p = r*p;
      return h + .13*noiseAt(p) + .065*noiseAt(r*p);
    }
    void main() {
      float age = time.x, t = time.y, open = bloom();
      vec2 p = (uv*scene.xy-pose.xy)/scene.z;
      vec2 sun = vec2(.30+.09*look.x,-pose.y/scene.z-.28);
      vec2 v = p-sun;
      float slope = v.x/(v.y+.48) - .019*look.x - .014*t;
      float streak = noiseAt(vec2(12.*slope,4.5))*.55 +
                     noiseAt(vec2(35.*slope,2.1))*.31 +
                     noiseAt(vec2(114.*slope,7.9))*.14;
      float beam = exp2(-sq(slope+.12)*5.6 - .38*v.y);
      float light = (.09+1.04*streak*streak)*beam;
      light += .24*exp2(-1.4*dot(v,v));
      light += .10*exp2(-.94*dot(p,p));
      float alpha = sat(light*open);
      if (crown()) alpha *= 1.-.88*smoothstep(.32,1.52,p.y);
      color = vec4(mix(gold,ivory,sat(streak*.92)),1.)*alpha;

      if (uv.y > .55) {
        vec2 q = vec2(p.x*.93,(uv.y-.8)*6.) + vec2(34.+t*.026,9.+time.w*.14);
        q += look*.041;
        float lightFalloff = exp2(-.29*sq(p.x));
        float volume = smoothstep(.55,.77,uv.y)*open;
        // Let the banks dissolve before they meet the text column.
        volume *= crown() ? 0. : 1.-.94*smoothstep(1.08,1.96,abs(p.x));
        // A distant shelf seen through gaps in a nearer, slower bank.
        for (int i=0; i<2; ++i) {
          float layer = float(i);
          vec2 cloud = q*vec2(1.42,1.84) + vec2(11.7,4.6);
          if (i == 1) cloud = q + vec2(.018*t,.075*time.w);
          float h = bank(cloud);
          float density = h-1. + (uv.y-.786-.103*layer)*6.6;
          float mist = smoothstep(-.31,.21,density);
          float rim = exp2(-8.*sq(density-.035));
          float sunward = sat(.47+(h-bank(cloud-vec2(.04,.17)))*2.2);
          float shine = (.38+.62*sunward)*(.30+.70*rim);
          vec3 lit = mix(bronze,ivory,sat(.12+.47*sunward+.55*rim));
          float a = mist*volume*(.055+lightFalloff*(.12+.41*shine));
          color = color*(1.-a)+vec4(lit,1.)*a;
        }
      }
      // The chapel arch, only where both walls fit.
      if (!crown() && min(pose.x,scene.x-pose.x) > scene.z*1.52) {
        float d = max(.0001,length(vec2(p.x,min(0.,p.y+.06))));
        float arc = p.y > -.06 ? 2.12-p.y : 2.18+1.42*acos(clamp(abs(p.x)/d,0.,1.));
        vec2 line = 1.-smoothstep(vec2(.0),vec2(1.1),abs(d-vec2(1.42,1.505))*scene.z);
        float ink = dot(line,vec2(.39,.15))*smoothstep(0.,.13,2.12-p.y)
          *smoothstep(arc,arc+.12,4.6*smoothstep(.28,2.95,age));
        color = color*(1.-ink)+vec4(gold,1.)*ink;
      }
    }
  `;

  const jewel = `
    layout(location=0) in vec3 unit;
    layout(location=1) in vec4 bead;
    out vec3 normal, local;
    flat out vec3 material;
    void main() {
      float age = reach()-float(gl_InstanceID);
      material = vec3(bead.w, smoothstep(0.,1.4,age),1.-smoothstep(0.,4.,age));
      vec3 p = position3(vec3(bead.xy,0.));
      local = normal = unit;
      vec3 offset = unit*sizeOf(bead);
      if (bead.w == 2.) {
        offset *= vec3(.86,1.12,.34);
        normal /= vec3(.86,1.12,.34);
        offset.xz = turn(pendantYaw())*offset.xz;
        normal.xz = turn(pendantYaw())*normal.xz;
      }
      gl_Position = clip(p+offset);
    }
  `;

  const cross = `
    layout(location=0) in vec3 vertex;
    layout(location=1) in vec3 face;
    out vec3 normal, local;
    flat out vec3 material;
    void main() {
      vec3 p = position3(vec3(0.,1.6,0.));
      local = vertex*.01;
      vec3 offset = (local+vec3(0.,.34,0.))*.45;
      if (crown()) offset *= .56;
      normal = face;
      offset.xz = turn(pendantYaw())*offset.xz;
      normal.xz = turn(pendantYaw())*normal.xz;
      material = vec3(3.,smoothstep(0.,.48,time.x),1.-smoothstep(.34,1.04,time.x));
      gl_Position = clip(p+offset);
    }
  `;

  const polish = `
    in vec3 normal, local;
    flat in vec3 material;
    out vec4 color;
    void main() {
      if (material.y <= 0.) discard;
      vec3 n = normalize(normal);
      float kind = material.x;
      float side = .11*look.x+.075*pose.w;
      float key = dot(n,normalize(vec3(-.46+side,-.73,.56)));
      float shine = sat(dot(n,normalize(vec3(-.31+side,-.49,.83))));
      float edge = sq(1.-sat(n.z));
      float glint = pow(shine,54.);
      vec3 c;
      if (kind < .5) {
        float caustic = sat(dot(n,vec3(.34,.69,.635)));
        c = mix(bronze,pearl,smoothstep(-.31,.92,key));
        c = mix(c,ivory,.31*sq(n.z));
        c = mix(c,sand,.45*edge);
        if (crown()) c = mix(dark,bronze,sat(.62+.5*key));
        c = mix(c,ivory,sat(.83*pow(caustic,7.)+(crown() ? .1 : .72)*edge+glint));
      } else {
        // Reflections of a high window and a slender strip of bright sky.
        float band = n.y+.22*n.x;
        if (kind == 3.) band += 3.8*local.y+1.9*local.x;
        float reflection = .5+.5*sin(7.*band+2.*side+1.);
        float line = pow(reflection,5.);
        if (kind == 1.) {
          float horizon = band-.58*(1.-n.z);
          reflection = smoothstep(-.32,.14,-horizon);
          line = exp2(-43.*sq(horizon+.22))*.8 + exp2(-23.*sq(horizon-.51))*.6;
        }
        float base = sat(.32+.29*key+.43*reflection+.32*sat(band));
        c = mix(dark,gold,base);
        c = mix(c,ivory,sat(.81*line+glint+.64*edge+.16*sat(key)));
        if (kind == 2.) {
          float r = length(local.xy);
          float petal = cos(8.*atan(local.y,local.x));
          float relief = abs(r-.38-.15*petal);
          c = mix(c,bronze,1.-smoothstep(.028,.10,abs(r-.69)));
          c = mix(c,ivory,1.-smoothstep(.024,.13,min(relief,abs(r-.82))));
        }
        if (kind == 3.) {
          if (crown()) c = mix(c,bronze,.5);
          float r = length(local.xy);
          c = mix(c,ivory,1.-smoothstep(.015,.053,r));
        }
      }
      c = mix(c,ivory,.65*material.z);
      color = vec4(c,1.)*material.y;
    }
  `;

  const cord = `
    layout(location=0) in vec2 corner;
    layout(location=1) in vec4 start;
    layout(location=2) in vec4 endPoint;
    out vec2 thread;
    void main() {
      vec3 a = position3(vec3(start.xy,0.)), b = position3(vec3(endPoint.xy,0.));
      vec2 d = normalize(b.xy-a.xy);
      float f = .5+.5*corner.x;
      vec3 p = mix(a,b,f);
      p.xy += vec2(-d.y,d.x)*corner.y*max(.0048,.91/scene.z);
      thread = vec2(corner.y,reach()-float(gl_InstanceID)+.72-f);
      gl_Position = clip(p);
    }
  `;
  const silk = `
    in vec2 thread;
    out vec4 color;
    void main() {
      float a = smoothstep(0.,.55,thread.y)*(1.-smoothstep(.26,1.,abs(thread.x)));
      color = vec4(mix(gold,ivory,.45-.4*thread.x),1.)*a;
    }
  `;

  const sprite = `
    layout(location=0) in vec2 corner;
    layout(location=1) in vec4 seed;
    layout(location=2) in vec4 drift;
    out vec2 uv;
    flat out vec3 tint;
    void shine(vec3 p, float radius, float opacity, float star, float blur) {
      uv = corner;
      tint = vec3(opacity,star,blur);
      p.xy += radius*corner;
      gl_Position = clip(p);
    }
  `;
  const dust = sprite + `
    void main() {
      float t = time.y, s = seed.w, z = 2.*seed.z-1.;
      float opacity = smoothstep(.12,2.8,time.x)*(.24+.68*drift.x);
      vec3 p;
      if (gl_InstanceID < 2000) {
        float a = seed.x*6.283185+t*(.024+.116*drift.z);
        float u = seed.y+drift.y-1.;
        float spread = .14 + .50*sq(drift.w);
        float r = 1.+u*spread+.48*sq(1.-bloom());
        p = vec3(cos(a),sin(a),0.)*r;
        p.z = z*spread;
        if (crown()) {
          p.y *= scene.w;
          p.z += sin(a)*.86;
          p.y += z*spread*.37;
        } else {
          p.xz = turn(pose.w)*p.xz;
        }
        opacity *= .5+.5*sin(31.*seed.x+12.*drift.w+1.15*t);
        if (crown()) opacity *= .57;
      } else {
        float f = fract(seed.y+t*(.015+.037*drift.x));
        p = vec3((vec2(seed.x,1.-f)*scene.xy-pose.xy)/scene.z,z*1.64);
        p.x += .056*sin(6.28*seed.x+t*.45+drift.w);
        opacity *= (crown() ? .23 : .56)*sin(3.14159*f);
      }
      p.xy += p.z*(look*vec2(.07,.045)+vec2(.0,.055*time.w));
      float blur = smoothstep(.48,1.64,abs(p.z));
      float size = (1.1+3.7*sq(s)+10.*sq(blur)*s)/max(scene.z,130.);
      shine(p,size,opacity*(1.-.68*blur),smoothstep(.963,1.,s),blur);
    }
  `;
  const halos = sprite + `
    void main() {
      float age = reach()-float(gl_InstanceID);
      float hot = (1.-smoothstep(0.,5.,age))*(1.-smoothstep(3.68,4.4,time.x));
      vec3 p = position3(vec3(seed.xy,0.));
      float a = smoothstep(-.4,1.,age);
      float radius = sizeOf(seed)*(5.35+4.*hot);
      float star = seed.w > .5 ? .72 : .0;
      if (seed.z == 0.) {
        p = position3(vec3(0.,1.6,0.));
        p.y += crown() ? pose.z*.11 : .153;
        hot = 1.-smoothstep(.2,1.5,time.x);
        a = smoothstep(0.,.46,time.x);
        radius = crown() ? .40 : .88;
        star = crown() ? .22 : .87;
      }
      shine(p,radius,a*(.44+.39*hot+.19*star),max(star,hot),.0);
    }
  `;
  const glow = `
    in vec2 uv;
    flat in vec3 tint;
    out vec4 color;
    void main() {
      float r = dot(uv,uv);
      float core = exp2(-r*mix(26.,4.,tint.z));
      float haze = exp2(-r*5.2);
      vec2 streak = abs(uv);
      float star = exp2(-64.*min(streak.x,streak.y)-5.*max(streak.x,streak.y));
      float a = sat(.42*haze+.66*core+1.24*star*tint.y)*sat(1.-r)*tint.x;
      color = vec4(mix(gold,ivory,core),1.)*a;
    }
  `;

  const cut = `
    in vec2 uv;
    uniform sampler2D veil;
    uniform vec2 extent;
    out vec4 color;
    void main() { color = vec4(texture(veil,uv*extent).a); }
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
      float stepSize = mobile ? .118 : .087;
      float jitter = textureLod(grain,gl_FragCoord.xy/256.,0.).r;
      float depth = near+stepSize*(.1+.8*jitter);
      float opacity = 0., light = 0., air = 0.;
      for (int i=0; i<52; i++) {
        if (opacity > .992 || depth > 22. || (mobile && i>=36)) break;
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
        stepSize *= mobile ? 1.079 : 1.054;
      }
      color = vec4(light,air,opacity,1.);
    }
  `;

  const radiance = ascent + `
    uniform sampler2D clouds;
    const vec3 night = vec3(23,20,17)/255.;
    const vec3 earth = vec3(52,46,41)/255.;
    const vec3 taupe = vec3(169,138,102)/255.;
    const vec3 haze = vec3(221,208,189)/255.;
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
      skyLight = mix(skyLight,gold,sat(.64*day+.22*horizonLight+.77*aureole));
      skyLight = mix(skyLight,sand,high*.58);
      skyLight = mix(skyLight,ivory,sat(.32*day*horizonLight+.37*high+.68*aureole+beams*.32));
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
      shade = mix(shade,haze,day*.46);
      shade = mix(shade,haze,high*.74);
      vec3 rim = mix(gold,ivory,.13+.87*day);
      float sculpt = mix(sat((lit-.05)*1.13),smoothstep(.075,.90,lit),.56);
      vec3 cloudLight = mix(shade,rim,sculpt*(.27+.73*dawn));
      cloudLight = mix(cloudLight,ivory,.52*smoothstep(.61,.96,lit)*(.23+.77*dawn));
      cloudLight = mix(cloudLight,skyLight,.89*mist);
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

  // Feathers hang on a wing with two joints, or fan out as a tail.
  const plumage = `
    layout(location=0) in vec3 a;
    layout(location=1) in vec3 b;
    layout(location=2) in vec4 place; // and how much is seen
    layout(location=3) in vec4 way;   // heading and bank
    layout(location=4) in vec4 wing;  // shoulder, wrist, fold, tail
    out vec2 uv;
    out vec3 point, skin, mark;
    flat out vec2 part;
    void main() {
      vec3 q;
      float k = a.y, u = a.z, v = b.x;
      skin = vec3(0.);
      part = vec2(a.x+.25*b.z,place.w);
      mark = vec3(u,v,k);
      if (a.x < .5) {
        q = vec3(cos(k)*v*.93,b.y+sin(k)*v,u);
        skin = vec3(cos(k),sin(k),b.z);
        part.x = 0.;
        mark = q;
      } else {
        float tip = sqrt(1.-sq(max(0.,u*4.-3.)));
        if (a.x > 1.5) {
          float g = k*wing.w;
          vec2 d = vec2(sin(g),-cos(g));
          vec2 f = d*u*(.41-.03*k*k)+vec2(-d.y,d.x)*v*.056*tip*(.3+.7*u);
          q = vec3(f.x,.022-.012*abs(k)+.005*v*sign(k)-(.06*k*k+.1*wing.w)*u*u,f.y-.14);
        } else {
          float h = max(0.,2.*k-1.), m = min(1.,2.*k), fold = wing.z, layer = b.z;
          vec2 wrist = vec2(.37-.12*fold,.20+.05*fold);
          vec2 root = mix(vec2(.0,.13),wrist,m)+h*vec2(.12,-.02);
          float g = .03+.2*m+h*(1.2-.68*fold);
          float len = .37+.31*h*(1.-.4*h);
          float broad = .032-.006*h*u;
          if (layer != 0.) {
            len *= layer < 0. ? .46 : .74-.22*layer;
            broad *= 1.35;
          }
          vec2 d = vec2(sin(g),-cos(g));
          vec2 f = root+d*u*len+vec2(-d.y,d.x)*v*broad*tip;
          f.y -= .07*h*u*u;
          float y = layer*(.004+.05*(1.-.65*k)*sqrt(u)*(1.-u))+.005*v;
          float inner = min(f.x,wrist.x), outer = f.x-inner;
          float e = wing.x+wing.y*(1.+outer);
          float c = f.x < wrist.x ? wing.x : e;
          q = vec3(inner*cos(wing.x)+outer*cos(e)-y*sin(c),
                   inner*sin(wing.x)+outer*sin(e)+y*cos(c),f.y);
          q.y += (wrist.y-f.y)*f.x*wing.y*.8;
          q = vec3((q.x+.045)*b.y,q.y+.035,q.z);
        }
      }
      vec3 ahead = normalize(way.xyz);
      vec3 side = normalize(vec3(ahead.z,0.,-ahead.x));
      vec3 top = cross(ahead,side);
      mat3 pose3 = mat3(side*cos(way.w)+top*sin(way.w),top*cos(way.w)-side*sin(way.w),ahead);
      point = place.xyz+pose3*q*.21;
      skin = pose3*skin;
      float w = max(.05,point.z);
      uv = vec2(.5,horizon())+vec2(scene.y/scene.x,-1.)*.98*point.xy/w;
      gl_Position = vec4((2.*uv-1.)*vec2(w,-w),w*.9-.3,w);
    }
  `;
  const down = ascent + `
    in vec3 point, skin, mark;
    flat in vec2 part;
    uniform sampler2D clouds;
    const vec3 taupe = vec3(169,138,102)/255.;
    const vec3 haze = vec3(221,208,189)/255.;
    void main() {
      bool body = part.x == 0.;
      if (body && gl_FrontFacing) discard;
      vec3 n = normalize(body ? skin : cross(dFdx(point),dFdy(point)));
      vec3 eye = normalize(point);
      if (!body && dot(n,eye) > 0.) n = -n;
      vec3 lamp = normalize(vec3(sun().x,max(.25,sun().y+.12),.98));
      float d = dot(n,lamp), facing = abs(dot(n,eye)), glow = pow(sat(dot(eye,lamp)),14.);
      float rim = pow(1.-facing,3.);
      float tone = .55+(body ? .3 : .17*smoothstep(.0,.35,facing))*n.y+.3*sat(d);
      if (body) {
        tone += rim*(.2+.5*glow);
      } else {
        float thin = abs(part.x-1.) < .1 || part.x > 1.8 ? 1. : .45;
        tone += sat(-d)*thin*(.16+.5*glow);
        // The edge and the shaft of each feather, while they are wide enough to see.
        float across = abs(mark.y);
        tone -= mix(.19*smoothstep(.45,1.,across)+.1*(1.-smoothstep(.0,.07,across)),.06,smoothstep(.15,.9,fwidth(mark.y)));
      }
      vec3 c = mix(bronze,taupe,smoothstep(.0,.25,tone));
      c = mix(c,haze,smoothstep(.2,.5,tone));
      c = mix(c,pearl,smoothstep(.45,.68,tone));
      c = mix(c,ivory,smoothstep(.65,.95,tone));
      if (body) {
        c = mix(c,bronze,smoothstep(.446,.462,mark.z));
        vec2 e = mark.zy-vec2(.418,.042);
        c = mix(c,dark,1.-smoothstep(.0085,.012,length(e)));
      }
      vec3 field = texture(clouds,vec2(uv.x,1.-uv.y)).rgb;
      float cover = field.b*smoothstep(-.015,.035,smoothstep(2.,19.,point.z)-field.g/max(.001,field.b));
      c = mix(c,sand,.35*smoothstep(4.,13.,point.z));
      color = vec4(c,1.)*part.y*(1.-cover);
    }
  `;

  function rendererFor(canvas, background) {
    const release = [];
    let gl, layout, dead = false;
    let target, lowW, lowH, cloudPass, lightPass, birds, flight;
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
      gl.bindBuffer(target,keep(gl.createBuffer(),gl.deleteBuffer));
      gl.bufferData(target,data,gl.STATIC_DRAW);
    }
    function attributes(first, data, widths) {
      buffer(gl.ARRAY_BUFFER, new Float32Array(data));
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
    function pass(vertex,fragment,vertices=quad,widths=[2],instances,fields=[4],indices) {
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
      compile(gl.VERTEX_SHADER,vertex === screen ? vertex : space+vertex);
      compile(gl.FRAGMENT_SHADER,fragment);
      gl.linkProgram(program);
      programs.push(program);
      const vao = keep(gl.createVertexArray(),gl.deleteVertexArray);
      gl.bindVertexArray(vao);
      const n = attributes(0,vertices,widths);
      const count = instances ? attributes(widths.length,instances,fields) : 1;
      if (indices) buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices));
      const u = {};
      passes.push(() => {
        if (shaders.some(s => !gl.getShaderParameter(s,gl.COMPILE_STATUS)) ||
            !gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error();
        for (const name of ['scene','pose','time','look','veil','extent','clouds','crest']) {
          u[name] = gl.getUniformLocation(program,name);
        }
      });
      return state => {
        gl.useProgram(program);
        gl.bindVertexArray(vao);
        const { w,h,R,tilt,cx,cy,drop,veil } = layout;
        if (u.scene) gl.uniform4f(u.scene,w,h,R || 0,tilt || 0);
        if (u.clouds) gl.uniform1i(u.clouds,1);
        if (u.pose) gl.uniform4f(u.pose,cx,cy,drop,state.yaw);
        if (u.time) gl.uniform4f(u.time,background ? state.speed : state.age,state.clock,state.energy,state.scroll);
        if (u.look) gl.uniform2f(u.look,state.px,state.py);
        if (u.crest) gl.uniform3f(u.crest,state.x,state.y,state.hung);
        if (u.veil) {
          gl.uniform1i(u.veil,1);
          // The host paints the mask in 14 CSS pixel cells, rounding up.
          const cells = Math.ceil(w/14) === veil.width && Math.ceil(h/14) === veil.height;
          gl.uniform2f(u.extent,cells ? w/(14*veil.width) : 1,cells ? h/(14*veil.height) : 1);
        }
        if (indices) gl.drawElementsInstanced(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0,count);
        else gl.drawArraysInstanced(gl.TRIANGLES,0,n,count);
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
        const ratio = Math.min(1,Math.sqrt((next.w < 700 ? 155000 : 540000)/(w*h)));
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
      if (next.veil) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,next.veil);
    }

    let atmosphere, motes, lights, wire, beads, pendant, mask;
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
        gl.bufferSubData(gl.ARRAY_BUFFER,0,flight(state,layout)); // The last buffer made is theirs.
        birds(state);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        return;
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!layout.R || state.age <= 0) return;
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      atmosphere(state);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      motes(state);
      lights(state);
      wire(state);
      gl.enable(gl.DEPTH_TEST);
      pendant(state);
      beads(state);
      if (layout.veil) {
        // Destination-out after all blending, including antialiased edges.
        gl.disable(gl.DEPTH_TEST);
        gl.blendFunc(gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);
        mask(state);
      }
    }

    try {
      gl = canvas.getContext('webgl2',{
        alpha:!background, premultipliedAlpha:true, antialias:true, depth:true,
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
        birds = pass(plumage,down,dove(),[3,3],new Array(96).fill(0),[4,4,4]);
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      } else {
        const points = new Float32Array(8*2800);
        for (let i = 0; i < points.length; i++) points[i] = random();
        const chain = strand(), ball = sphere();
        atmosphere = pass(screen,sky);
        motes = pass(dust,glow,quad,[2],points,[4,4]);
        lights = pass(halos,glow,quad,[2],chain.beads.concat([0,0,0,0]));
        wire = pass(cord,silk,quad,[2],chain.links,[4,4]);
        beads = pass(jewel,polish,ball.vertices,[3],chain.beads,[4],ball.indices);
        pendant = pass(cross,polish,cruciform(),[3,3]);
        mask = pass(screen,cut);
        texture(gl.TEXTURE0,gl.REPEAT);
        const noise = new Uint8Array(256*256);
        for (let i = 0; i < noise.length; i++) noise[i] = 256*random();
        gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise);
        texture(gl.TEXTURE1,gl.CLAMP_TO_EDGE);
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
  window.scVigil3D = { create: canvas => rendererFor(canvas,false), sky: canvas => rendererFor(canvas,true), flock };
})();
