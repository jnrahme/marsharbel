/* The Vigil of Annaya. The host owns time, placement, visibility and fallback. */
(function () {
  'use strict';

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

  const common = `#version 300 es
    precision highp float;
    uniform vec4 scene;  // width, height, radius, tilt
    uniform vec4 pose;   // centre, drop, yaw
    uniform vec4 time;   // age, scene clock, energy, scroll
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
        c = mix(c,ivory,sat(.83*pow(caustic,7.)+.72*edge+glint));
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
          if (crown()) c = mix(c,ivory,.38);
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

  function create(canvas) {
    const release = [];
    let gl, layout, dead = false;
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
      if (usable) return true;
      if (dead || gl.isContextLost()) throw new Error();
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
        for (const name of ['scene','pose','time','look','veil','extent']) {
          u[name] = gl.getUniformLocation(program,name);
        }
      });
      return state => {
        gl.useProgram(program);
        gl.bindVertexArray(vao);
        const { w,h,R,tilt,cx,cy,drop,veil } = layout;
        if (u.scene) gl.uniform4f(u.scene,w,h,R,tilt);
        if (u.pose) gl.uniform4f(u.pose,cx,cy,drop,state.yaw);
        if (u.time) gl.uniform4f(u.time,state.age,state.clock,state.energy,state.scroll);
        if (u.look) gl.uniform2f(u.look,state.px,state.py);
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
      gl.bindTexture(gl.TEXTURE_2D,keep(gl.createTexture(),gl.deleteTexture));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
    }
    function resize(next) {
      if (dead) return;
      layout = next;
      const w = Math.floor(next.w*next.scale), h = Math.floor(next.h*next.scale);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      gl.viewport(0,0,w,h);
      if (next.veil) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,next.veil);
    }

    let atmosphere, motes, lights, wire, beads, pendant, mask;
    function draw(state) {
      if (dead || !usable || !layout) return;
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
        alpha:true, premultipliedAlpha:true, antialias:true, depth:true,
        failIfMajorPerformanceCaveat:true, preserveDrawingBuffer:true
      });
      if (!gl) return null;
      // Some Chromium builds accept the caveat flag even on SwiftShader.
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
      if (/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(renderer)) return null;
      let seed = 1898;
      const random = () => (seed = seed*16807 % 2147483647) / 2147483647;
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
      // All shaders are now submitted. ready() asks for them later, so the page never waits.
      parallel = gl.getExtension('KHR_parallel_shader_compile');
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
  window.scVigil3D = { create };
})();
