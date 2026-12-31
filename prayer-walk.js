/* The valley's moving pilgrims. The two draws use the same measured limits
   of the passage so neither a sleeve nor its shadow paints over a stone. */
window.scPrayerWalk = (HEAD, COVER, smooth, mix, clamp) => {
  const { PI, sin, cos, abs, max, min, atan2, hypot, floor } = Math;
  // Eight vec4s per doorway. First the rectangle, then thirteen left/right
  // pairs from sill to crown and the depth of the threshold. Zero is open air.
  const clip = `
in vec3 vGate;
uniform vec4 uArch[144],uCam;
bool behindStone(){
  if(vGate.z<.5)return false;
  int base=8*(int(round(vGate.z))-1);
  vec4 door=uArch[base];
  float d=uArch[base+7].z;
  vec2 q=(vGate.xy-uCam.xy*(d-.36)-door.xy)/vec2(door.z,-door.w);
  if(q.y>1.)return true;
  float row=max(0.,q.y)*12.;
  int i=min(11,int(row)),at=base+1+i/2;
  vec4 bounds=uArch[at];
  if(i%2==1)bounds=vec4(bounds.zw,uArch[at+1].xy);
  vec2 jamb=mix(bounds.xy,bounds.zw,row-float(i));
  return q.x<jamb.x||q.x>jamb.y;
}
`;
  const SHAD = [
    HEAD + COVER + `layout(location=0)in vec2 q;layout(location=1)in vec4 iP;layout(location=2)in vec4 iS;out vec2 vQ;out vec3 vGate;
void main(){
  vQ=vec2(.63*q.x+.36,.13*q.y);
  vec2 p=iP.xy+iP.w*vec2(vQ.x/iS.w,vQ.y+vQ.x*.15);
  vGate=vec3(p+uCam.xy*(iP.z-.36),iS.z);
  vec2 s=p2s(vGate.xy);gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);
}`,
    HEAD + clip + `in vec2 vQ;out vec4 o;
void main(){
  if(behindStone())discard;
  float contact=exp(-dot(vQ*vQ,vec2(42.,660.)));
  vec2 q=vQ-vec2(.33,0.);
  float trail=rise(-.12,.11,vQ.x)*exp(-dot(q*q,vec2(5.,235.)));
  o=vec4(.055,.034,.027,(.66*contact+.43*trail));
}`
  ];
  const MONK = [
    HEAD + COVER + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in float aAo;layout(location=3)in vec4 iP;layout(location=4)in vec4 iS;layout(location=5)in vec4 iE;out vec3 vN,vOwn;out float vAo,vD;out vec3 vGate;
void main(){
  vec3 q=vOwn=aP;
  float t=iS.y,amp=iE.z,hem=rise(.84,.02,q.y);
  float cloth=step(0.,aAo);
  float f=fract(t+.5*step(0.,q.x)-cloth*(.06+.05*rise(.03,.42,q.y)));
  float foot=.25-f+rise(.5,1.,f),wave=t*6.283;
  q.y+=.09*hem*cloth+amp*(hem*.091*sin(3.142*rise(.5,1.,f))-.026*cos(wave*2.)*(1.-hem));
  q.x+=amp*.036*sin(wave)*q.y;
  q.z+=rise(1.2,1.74,q.y)*(.19*iE.y+.036*amp*cos(wave*2.-.7));
  q.y-=rise(1.3,1.8,q.y)*.09*iE.y;
  float cy=cos(iS.x),sy=sin(iS.x);mat3 R=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy);
  vec3 rp=R*q;vN=R*aN;vAo=abs(aAo);vD=iP.z;
  vec2 p=iP.xy+iP.w*(vec2(rp.x,-rp.y+rp.z*.12)/1.83+iE.wx*foot*hem*amp*mix(.56,.285,cloth))/vec2(iS.w,1.);
  vGate=vec3(p+uCam.xy*(iP.z-.36),iS.z);
  vec2 s=p2s(vGate.xy);
  gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,clamp(1.-iP.z*1.6-rp.z*.08,-.95,.95),1.);
}`,
    HEAD + clip + `in vec3 vN,vOwn;in float vAo,vD;uniform vec4 uSun;out vec4 o;
void main(){
  if(behindStone())discard;
  vec3 N=normalize(vN),L=normalize(vec3(uSun.z<=0.?-.84:.84,.34,.44));
  float weave=.91+.09*sin(vOwn.x*158.+vOwn.z*120.)*cos(vOwn.y*190.);
  float light=clamp((dot(N,L)+.26)/1.26,0.,1.),ao=mix(.38,1.,vAo*vAo);
  float rim=pow(1.-clamp(N.z,0.,1.),2.6)*rise(-.24,.8,dot(N,L));
  vec3 c=vec3(.205,.148,.115)*weave*(.36+light)+vec3(.28,.156,.06)*rim;
  c=mix(c*ao,vec3(.44,.4,.42),rise(.55,.08,vD)*.22);
  o=vec4(c,1.);
}`
  ];

  function trace(gl, programs, caves) {
    const data = new Float32Array(18 * 32);
    for (const [i, c] of caves.entries()) {
      if (c.edge) continue;
      if (c.arch.length !== 26) throw Error();
      data.set([c.x, c.y, c.w, c.h, ...c.arch.map(n => n / 100), c.d], i * 32);
    }
    for (const p of [programs.monk, programs.shad]) {
      gl.useProgram(p);
      gl.uniform4fv(p.u.uArch, data);
    }
  }

  function walk(paths, mode, turn) {
    const { ar, ring, caves } = mode, people = [];
    for (const { c, left, duration, height } of paths) {
      const start = duration - left, source = caves.find(a => a.id === c.from);
      const emerge = max(2.36, 1.26 * source.w * ar / (height * c.start) + .51);
      if (start < (source.edge ? 0 : -emerge) || left < (c.edge ? 0 : -3.44)) continue;
      const t = clamp(1 - left / duration), last = c.path.length - 1;
      const f = t * last, i = min(floor(f), last - 1), a = c.path[i], b = c.path[i+1];
      let dx = (b[0] - a[0]) * ar, dy = b[1] - a[1];
      let x = mix(a[0], b[0], f-i), y = mix(a[1], b[1], f-i);
      let size = height * mix(c.start || 1, 1, min(t * 2.5, 1));
      let gait = smooth(0, .42, min(left, start)), phase = t * c.length / (height * .56);
      let bow = 0, gate = 0;
      let yaw = PI - atan2(dx, abs(dy) + hypot(dx,dy) * .38) * smooth(0, 1.28, left);
      if (start < 1) yaw = mix(atan2(dx, abs(dy) + .0001), yaw, smooth(0, 1, start));

      // Both feet stop at the sill. After the bow, four footfalls take him
      // diagonally behind the nearest jamb. Coming out reverses the crossing.
      if (left < 0 || start < 0) {
        const entering = left < 0, door = entering ? c : source, outward = yaw;
        const seconds = entering ? -left : -start, travel = seconds - (entering ? 1.08 : 0);
        const u = clamp(travel / (entering ? 2.36 : emerge)), inside = u - .065 * sin(2 * PI * u);
        const side = (dx < 0 ? -1 : 1) * (entering ? 1 : -1);
        const across = (.63 * door.w * ar + .28 * size) * side, up = -.22 * size;
        x += inside * across / ar;
        y += inside * up;
        size *= 1 - .115 * inside;
        bow = entering ? smooth(0, .49, seconds) - smooth(.52, 1.08, seconds) : 0;
        if (travel > 0) {
          gate = caves.indexOf(door) + 1;
          dx = entering ? across : -across;
          dy = entering ? up : -up;
          gait = smooth(0, .18, travel);
          phase += (entering ? 2 : -2) * inside;
          yaw = entering ? PI - side * .76 * smooth(0, .53, travel) :
            mix(outward, -side * .76, smooth(0, .65, travel));
        }
      }
      const len = gate ? 1.12 * size : hypot(dx, dy), face = atan2((ring.cx - x) * ar, max(.06, ring.cy - y));
      people.push([x,y,c.d,size,yaw+atan2(sin(face-yaw),cos(face-yaw))*turn,phase,gate,ar,
        dy/len,bow,gait*(1-turn),dx/len]);
    }
    return people;
  }
  // Grow the dark opening in window coordinates. Only a viewport-sized
  // surface is painted, even when the doorway is a few pixels across.
  function enter(c, rect, { cam, rw, rh, cover }) {
    const [dx, dy, zoom, flip] = cam;
    const project = (p, offset) => (p - .5 + offset * (c.d - .36)) * zoom + .5;
    const u = project(c.x, dx);
    const x = rect.left + ((flip ? 1 - u : u) - cover[2]) * rw;
    const y = rect.top + (project(c.y - .5 * c.h, dy) - cover[3]) * rh;
    const width = rw * c.w * zoom, height = rh * c.h * zoom;
    function frame(scale) {
      const sides = [[], []];
      c.arch.forEach((value, i) => {
        const px = 64 + x + (flip ? -1 : 1) * width * scale * value / 100;
        const py = 64 + y + height * scale * (.5 - floor(i / 2) / 12);
        sides[i % 2].push(px + 'px ' + py + 'px');
      });
      return { clipPath: 'polygon(' + sides[0].concat(sides[1].reverse()).join() + ')' };
    }
    // Once close to the rock the eye can no longer resolve its sharp edge.
    // Blur the clipped shape, leaving the page and the first frame untouched.
    const layer = document.createElement('div'), dark = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:fixed;inset:-64px;z-index:2147483647;pointer-events:none';
    dark.className = 'pv-passage';
    dark.style.cssText = 'position:absolute;inset:0;pointer-events:auto;background:#100c09';
    const end = max(5 * (innerWidth + abs(x)) / width, 3 * (innerHeight + abs(y)) / height);
    dark.animate([frame(1), frame(end)], { duration: 220, easing: 'cubic-bezier(.6,0,.84,.28)', fill: 'both' });
    layer.animate([
      { filter: 'blur(0)', background: '#100c0900' },
      { offset: .34, filter: 'blur(5px)', background: '#100c0920' },
      { offset: .72, filter: 'blur(36px)', background: '#100c09ad' },
      { filter: 'blur(0)', background: '#100c09' }
    ], 220);
    layer.append(dark);
    document.body.append(layer);
    return layer;
  }
  return { shad: SHAD, monk: MONK, walk, trace, enter };
};
