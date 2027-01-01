/* The Vigil of Annaya. The host owns time, placement, visibility and fallback. */
(function () {

  const tau = 2 * Math.PI, GREAT = 8;

  // The rosary as a real chain. Lengths are in loop radii, y points down and z toward the visitor.
  function chain(narrow, flare = 0) {
    const rest = [], spread = narrow ? .84 : 1;
    const add = (x,y,size,kind) => rest.push([x,y,size,kind]);
    add(0,2.07,narrow ? .242 : .222,3);
    [[.60,.013,5],[.532,.046,1],[.434,.035,0],[.346,.035,0],[.258,.035,0],[.166,.046,1]].forEach(([y,r,kind]) => {
      add(0,1.04+y,r,kind);
    });
    add(0,1.04,narrow ? .082 : .078,2);
    let arc = 0;
    for (let i = 1; i < 55; i++) {
      const big = i % 11 === 0;
      arc += big || i % 11 === 1 ? 1.7 : 1;
      const a = tau*arc/62;
      add(-Math.sin(a)*spread*(1+flare*Math.min(1,1-Math.cos(a))),Math.cos(a),big ? .052 : .0375,big ? 1 : 0);
    }
    const count = rest.length, ties = [];
    const now = new Float32Array(3*count), old = new Float32Array(3*count), aim = new Float32Array(3*count);
    for (let i = 1; i < count; i++) ties.push([i-1,i]);
    ties.push([count-1,7]);
    const weight = narrow ? 4.6 : 3.2;
    let fresh = true, before = 0, face = 0, turning = 0;

    function pose(yaw, drop, sway) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      rest.forEach(([x,y],i) => {
        const on = Math.min(y,1.04), z = .24*on;
        aim[3*i] = c*x-s*z+sway*(1+.12*on);
        aim[3*i+1] = y-.03*on-drop;
        aim[3*i+2] = s*x+c*z;
      });
    }
    pose(0,0,0);
    for (const tie of ties) {
      const [a,b] = tie.map(i => 3*i);
      tie.push(Math.hypot(aim[a]-aim[b],aim[a+1]-aim[b+1],aim[a+2]-aim[b+2]));
    }

    function move(state) {
      const { yaw, clock, energy } = state, settle = fresh || state.still;
      const u = state.still ? 1 : between(0,1,state.age/2.9);
      const k = (1-u)**3, dir = state.dir || 1, drop = (narrow ? 1.14 : .6)*k, sway = dir*(narrow ? .2 : .15)*k;
      const step = settle ? (state.still ? 3 : .02) : state.step || 0;
      pose(yaw,drop,sway);
      if (settle) {
        now.set(aim); old.set(aim);
        if (!state.still) for (let i = 0; i < count; i++) old[3*i+1] -= .003;
        face = yaw-.08*k; turning = 0; fresh = false;
      }
      const parts = Math.max(1,Math.ceil(step*110));
      for (let part = 0; part < parts; part++) {
        const h = step/parts, keep = before ? Math.min(1.5,h/before) : 1; // The last step before a rest can be almost nothing.
        before = h;
        for (let i = 0; i < count; i++) {
          const y = rest[i][1], free = i < 7;
          for (let j = 0; j < 3; j++) {
            const at = 3*i+j, p = now[at];
            const hold = free ? 0 : j === 1 ? 82-10*y : 185-56*y;
            const air = Math.sin(.83*clock+1.7*y+2.1*j)+Math.sin(1.31*clock-2.6*rest[i][0]+4*j);
            const pull = hold*(aim[at]-p) + (j === 1 ? (free ? weight : 0) : energy*(free ? .13 : .28)*air);
            now[at] = p+(p-old[at])*keep*(1-(free ? 1.3 : 1.65)*h)+pull*h*h;
            old[at] = p;
          }
        }
        for (let round = 0; round < 4; round++) for (const [i,j,length] of ties) {
          const a = 3*i, b = 3*j;
          const x = now[b]-now[a], y = now[b+1]-now[a+1], z = now[b+2]-now[a+2];
          const fix = .5*(1-length/Math.max(1e-6,Math.hypot(x,y,z)));
          [x,y,z].forEach((d,j) => { now[a+j] += d*fix; now[b+j] -= d*fix; });
          if (i > 0 && i < 7) for (let k = 0; k < 3; k++) now[a+k] += .003*(now[k]+(now[21+k]-now[k])*(2.07-rest[i][1])/1.03-now[a+k]);
        }
        turning += (8.5*Math.sin(yaw-face)-1.25*turning)*h;
        face += turning*h;
      }
      return { now, face, drop, u };
    }
    return { rest, ties, move, narrow, flare, side:0, tip:0 };
  }

  const blend = (a,b,f) => a.map((v,k) => v+(b[k]-v)*f);

  function compose(strand, state, layout, shade) {
    const { rest, ties, narrow } = strand, { now, face, drop, u } = strand.move(state);
    const { unit, cx, cy } = layout, baseCy = layout.chainCy, cards = [];
    const dy = (baseCy-cy)/unit;
    state.shift = dy-drop;
    const goal = (narrow ? .06 : .09)*state.py + .07*state.scroll;
    const ease = state.still ? 1 : Math.min(1,3*state.step || 0);
    const tip = state.tip = strand.tip += (goal-strand.tip)*ease;
    strand.side -= (.07*state.px+strand.side)*ease;
    const float = [strand.side,.014*Math.sin(.8*state.clock),0];
    const s = Math.sin(tip), c = Math.cos(tip);
    const pitch = ([x,y,z]) => [x,y*c+z*s,z*c-y*s];
    const cross = ([a,b,d],[u,v,w]) => [b*w-d*v,d*u-a*w,a*v-b*u];
    const unitary = v => { const l = Math.hypot(...v) || 1; return v.map(t => t/l); };
    const away = (a,b) => unitary(a.map((t,k) => b[k]-t));
    const facing = turn => pitch([-Math.sin(turn),0,Math.cos(turn)]);
    const points = rest.map((_,i) => pitch(now.subarray(3*i,3*i+3)).map((t,k) => t+float[k]));
    const still = facing(state.yaw), up = pitch([0,-1,0]);
    const rank = i => !i ? 1 : i < 7 ? .74+(6-i)*.042 : i === 7 ? .7 : Math.abs((i-7)/55-.5)*1.36;
    const openWave = (state.age-.15)/2.9;
    const openFade = state.still ? 0 : Math.min(1,state.age*2.4)*between(0,1,(4.3-state.age)*1.2);

    function card(at,size,axis,normal,roll,kind,life,gap,hot) {
      const near = unit/(1-.3*at[2]);
      let side = unitary(cross(axis,normal));
      const third = cross(side,axis);
      side = side.map((t,k) => t*Math.cos(roll)+third[k]*Math.sin(roll));
      cards.push([cx+at[0]*near,baseCy+at[1]*near,at[2],size*near,...axis,kind,...side,life,
        near*.021*Math.pow(Math.max(0,.12-at[2]),1.5),gap,hot,size]);
    }
    const star = (at,size,light,far) => light > 0 && card(at,size,[0,1,0],[0,0,1],0,6,light,0,far);
    ties.forEach(([i,j,length],n) => {
      if (!n) return;
      const a = points[i], b = points[j], axis = away(a,b);
      const from = i === 1 ? 0 : rest[i][2]*.96, room = length-from-rest[j][2]*.96;
      const many = Math.max(1,Math.round(room/.034));
      for (let k = 0; k < many; k++) {
        const at = (from+room*(k+.5)/many)/length;
        card(blend(a,b,at),room/many*.5+.004,axis,still,k%2*1.4+.6,4,1,0,0);
      }
    });
    // After the arrival a quiet light goes from bead to bead, and each one shines as it passes.
    const beat = Math.max(0,state.clock-5)%62, t = beat%1, place = beat-t+t*t*t*(t*(6*t-15)+10), power = state.age < 4.6 ? 0 : state.energy*between(0,1,state.clock-5);
    rest.forEach(([,,size,kind],i) => {
      if (kind === 5) return;
      const at = points[i], rk = rank(i);
      const a = (rk-openWave)*6.5, b = (rk-state.pulse)*5.2;
      const hot = Math.min(.72,openFade*.65*Math.exp(-a*a)+(state.pulsePower ? .72*state.pulsePower*Math.exp(-b*b) : 0)+.6*power*Math.exp(-(i-place)*(i-place)/3));
      if (kind === 3) {
        const top = points[1];
        return card(blend(at,top,.5),size,away(top,at),facing(face),0,3,1,0,hot);
      }
      const next = points[i < 7 ? i-1 : i === 7 ? 6 : i+1] || points[7], last = i > 7 ? points[i-1] : i === 7 ? at.map((t,k) => t-up[k]) : points[i+1];
      card(at,size,i === 7 ? away(at,next) : away(last,next),i === 7 ? facing((face+state.yaw)/2) : still,i === 7 ? 0 : i*2.4,kind,1,size/Math.hypot(...at.map((t,k) => t-next[k])),hot);
      const glint = kind ? .8*Math.pow(Math.max(0,Math.cos(5*state.yaw+.4*state.clock+2.4*i)),40)*state.energy : 0;
      if (glint > .02) star(at.map((t,k) => t+[-.4*size,-.6*size,size][k]),.13,glint,0);
    });
    const spot = f => blend(points[f|0] || points[7],points[(f|0)+1] || points[7],f%1);
    const glint = (w,power) => {
      if (power < .02 || w < 0 || w > 1.08) return;
      if (w < .69) for (const f of [34-w*39.7,35+w*39.7]) star(spot(f),.3,power,0);
      else star(spot(between(0,6.99,(1-w)*22.6)),.36,power*1.15,0);
    };
    glint(openWave,openFade*.92);
    glint(state.pulse,state.pulsePower*1.1);
    star(spot(place),.26,power,.9);
    const late = a => a[7] === 6 && !a[14];
    cards.sort((a,b) => late(a)-late(b) || a[2]-b[2]);

    shade.fill(0);
    for (let k = 0; k < 512; k++) shade[2*k+1] = 255;
    const embrace = soft(.14,.66,u)*soft(0,.3,points[7][1]+dy); // Only when the sun is within the loop.
    const full = 255*embrace*Math.min(1,2*Math.abs(Math.cos(state.yaw)));
    let old = null;
    for (let i = 7; i <= rest.length; i++) {
      const at = points[i] || points[7], near = 1/(1-.3*at[2]);
      const x = at[0]*near, y = at[1]*near+dy, r = Math.hypot(x,y), a = Math.atan2(y,x)/tau*512;
      const wide = (rest[i] || rest[7])[2]*near/Math.max(.12,r)/tau*512, far = Math.min(255,r*100);
      if (old && embrace > .05) {
        let span = a-old.a;
        span -= 512*Math.round(span/512);
        if (Math.abs(span) < 120) for (let k = 0; k <= Math.abs(span)+1; k++) {
          const idx = 2*(Math.round(old.a+k*Math.sign(span)) & 511)+1;
          shade[idx] = Math.min(shade[idx],old.far+(far-old.far)*Math.min(1,k/(Math.abs(span)+1)));
        }
      }
      old = { a, far };
      if (i < rest.length && embrace > .05) for (let k = Math.floor(a-wide); k <= a+wide+1; k++) {
        const idx = 2*(k & 511);
        shade[idx] = Math.max(shade[idx],full*Math.max(0,Math.min(1,wide+.5-Math.abs(k-a))));
        shade[idx+1] = Math.min(shade[idx+1],far);
      }
    }
    return new Float32Array(cards.flat());
  }

  // Body, feathers, arms.
  function dove() {
    const rows = [], spine = [[98,0,1],[92,2,3],[90,6,4],[84,11,5],[78,13,6],[69,13,6],[52,16,0],[40,21,-4],
      [24,24,-6],[-14,20,-3],[-34,14,0],[-54,8,3],[-72,0,4]];
    function sheet(n, m, at) {
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        for (const [a,b] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]) rows.push(...at(i+a,j+b));
      }
    }
    sheet(1, 1, (i,j) => [3,2*i-1,2*j-1,0,0,0]); // the light behind it
    sheet(12, 14, (i,j) => {
      const a = spine[Math.max(0,i-1)], b = spine[Math.min(12,i+1)], [z,r,y] = spine[i].map(n => n/200);
      return [0, j*tau/14, z, r, y, (b[1]-a[1])/(a[0]-b[0])];
    });
    for (const side of [1,-1]) {
      for (let n = 0; n < 66; n++) {
        const tail = n > 59;
        sheet(6, 2, (i,j) => [tail ? 2 : 1, tail ? side*(2*n-119)/11 : n%20/19, 1-(1-i/6)**2.4, j-1, side, tail ? 0 : n%3-1]);
      }
      sheet(12, 10, (i,j) => [1, 1-(1-i/12)**2, 0, j*tau/10, side, 3]);
    }
    return rows;
  }

  const wind = [.15,-.02,.1];
  const between = (a,b,x) => Math.max(a,Math.min(b,x));
  const soft = (a,b,x) => { x = between(0,1,(x-a)/(b-a)); return x*x*(3-2*x); };

  // From the screen to a direction, and back.
  function lens({ eye, gaze }, { w, h }) {
    const c = Math.cos(gaze[2]), s = Math.sin(gaze[2]), k = eye[3]/h;
    return {
      toward: (x,y) => { x = (x-w/2)*k; y = (h/2-y)*k; return [c*x-s*y+gaze[0],s*x+c*y+gaze[1]-.5]; },
      onto: (x,y) => { x -= gaze[0]; y -= gaze[1]-.5; return [w/2+(c*x+s*y)/k,h/2-(c*y-s*x)/k]; }
    };
  }

  // The flight: five units from gap to gap. The page says how many have passed, the part read and how much of the
  // opening shows; a spring takes the camera there, out of a cloud at dawn.
  function journey() {
    let at, look = [0,0], age = 0, seen, touched, turns = 0, drift = [0,0,0];
    const pull = [0,0,0];
    return ({ to,aim,clock,dt,x,y,tap,now:time }, { w,h }) => {
      const aspect = w/h, narrow = Math.min(1,aspect), port = 1-soft(.45,.95,aspect), mix = (a,b,k) => a+(b-a)*k;
      if (!at) at = [...to];
      if (seen && (seen.w !== w || seen.h !== h)) seen = 0;
      at[0] = between(to[0]-3,to[0]+3,at[0]); // A jump skips part of the way.
      to.forEach((goal,i) => {
        pull[i] += ((goal-at[i])*26-pull[i]*9)*dt;
        at[i] += pull[i]*dt;
      });
      look = look.map((v,i) => v+(aim[i]-v)*Math.min(1,dt*3));
      const dawn = Math.pow(1-Math.min(1,(age += dt)/(5.2-1.4*port)),3), [px,py] = look;
      const way = at[0]-(1.1-.35*port)*dawn, scroll = at[1]-(.3-.1*port)*dawn, hung = between(0,1,at[2]), speed = between(-1,1,pull[0]*.35);
      const z = 5*way+185+1.3*Math.sin(clock*.06);
      const slope = .253*Math.cos(z*.23)+.205*Math.cos(z*.41+1), bend = -.058*Math.sin(z*.23)-.084*Math.sin(z*.41+1);
      const pace = Math.abs(speed), side = x < .45 ? -1 : 1;
      const eye = [1.1*Math.sin(z*.23)+.5*Math.sin(z*.41+1)+.1*px*side, mix(1.08,1.75,soft(0,.5,scroll))+2.2*soft(.8,1,scroll)-(1.1-.38*port)*soft(0,-.3,scroll)-.06*py+.05*Math.sin(clock*.2), z, mix(1.32,1,soft(.45,1,aspect))+.14*pace];
      const roll = side*bend*.55*Math.min(1,pace*1.5), yaw = narrow*(side*.5*slope*(1-hung)+.02*px);
      const gaze = [yaw, mix(.74-.10*port,.5,soft(0,.3,scroll))-.05*speed-.01*py, roll, seen && Math.abs(z-seen.eye[2]) < 1.5 ? Math.min(.5,.1+1.4*Math.abs(z-seen.eye[2])) : 1];
      const { toward,onto } = lens({ eye,gaze },{ w,h });
      const free = [.14*narrow*Math.cos(scroll*6.5+.3), mix(.2,.3,soft(0,.5,scroll))-.17*soft(.6,1,scroll)], held = toward(x*w,y*h);
      const sun = free.map((v,i) => mix(v,held[i],hung)), [u,v] = onto(...sun);
      const last = seen || { eye,gaze,drift,clock };
      drift = drift.map((v,i) => v+wind[i]*(clock-last.clock)*(1.7-.7*soft(.45,1,aspect)+dawn+pace));
      seen = { w,h,eye,gaze,drift,clock };
      if (tap && tap !== touched) {
        touched = tap;
        tap.at = toward(tap.x,tap.y);
      }
      turns = (turns+.618)%1;
      return { eye,gaze,disc:[...sun,u/w,v/h],air:[...drift,0],dawn,hung,speed,scroll,side,eye0:last.eye.map((v,i) => i < 3 ? v+last.drift[i]-drift[i] : v), gaze0:[last.gaze[0],last.gaze[1],last.gaze[2],turns],
        wave:tap ? [...tap.at,0,(time-tap.time)/1000] : [0,0,0,9], port:[1,1,0,0] };
    };
  }

  // White doves. Each is given a clear way through free sky, flies it and leaves. A way is a curve by four points:
  // where on the page, in pixels, and how wide the wings look there. The last bird is the great one: now and then
  // it rises from the side of the words through the loop into the light. Only it may cross the beads, never medal or cross.
  function flock(count, random) {
    const birds = Array.from({ length:count },() => ({})), data = new Float32Array(12*count), great = birds[count-1];
    const mild = v => .5*(2*v-1)**3, swing = a => Math.atan2(Math.sin(a),Math.cos(a)), close = (x,y,[u,v],reach) => Math.max(0,1-Math.hypot(x-u,y-v)/reach);
    let clock = 0, next = 0, due = 3.7, flown = 0, lost = 0, grand = 1, job, was, calm = 9, dir = 1, been = [-9e3,0];
    // The flight never reads how far the rosary sways at this instant: one flight planned by a live value came out
    // differently for every moment it was read. It plans with .35, the widest resting turn on a phone. A wide screen
    // rests about .24 to one side and can turn further, as can a hand on the rosary.
    return (state, size) => {
      const { rooms,beside,words,pages,top,base,head,foot,hand,eye,energy,clock:now,rosary:ring,hung } = state, { w,h } = size, k = eye[3]/h, { toward } = lens(state,size);
      const dt = between(0,.05,now-clock), low = Math.min(w,h), slim = w < 700, sky = rooms[0];
      clock = now;
      calm += dt;
      if (was && Math.abs(top-was) > .5) { dir = Math.sign(was-top); calm = 0; }
      was = top;
      const shown = r => r === beside ? 50 : Math.min(foot,r.y+top+r.h/2)-Math.max(head,r.y+top-r.h/2);
      const here = rooms.concat(beside || []).reduce((a,b) => shown(b) > shown(a) ? b : a), open = here === sky && ring.r && hung > .3;
      const coming = rooms.filter(r => shown(r) < 9 && dir*(r.y+top-h/2) > 0);
      if (dir < 0) coming.reverse();
      const inside = (x,y,m,view) => x > -m && x < w+m && y+view > -m && y+view < foot+m;
      // How far a wing stays from the letters, the menu and the beads.
      const air = (x,y,s,list,view,loose) => {
        let d = 1e9;
        for (const f of list) d = Math.min(d,(x-between(f.l,f.r,x))**2+(y-between(f.t,f.b,y))**2);
        d = Math.min(Math.sqrt(d),y+view-head+(loose ? .21*s : 0));
        if (ring.r) {
          const { r } = ring, v = y-ring.cy-.08*r, wide = ring.spread*(1+ring.flare*between(0,1,1-v/r)), u = (x-ring.cx)/wide;
          d = Math.min(d,loose ? Math.hypot(x-ring.cx,v-between(r,2.2*r,v))+.57*s-Math.max(Math.min(61,.57*r),.45*s) : Math.min(Math.max(Math.hypot(u,v)-r,r-Math.hypot((1.2+.6*.35)*u,v))*wide-.06*r,Math.hypot(u,v-between(r,2.2*r,v))-.25*r));
        }
        return d/s-.55*Math.hypot(1,(x-w/2)*k,(h/2-y-view)*k)*(1+.52*k*s);
      };
      const at = (q,t,view) => {
        const { way } = q, r = 1-t, f = j => r*r*(r*way[0][j]+3*t*way[1][j])+t*t*(3*r*way[2][j]+t*way[3][j]), s = f(2);
        const x = f(0), y = f(1)+(view-q.from)*q.lag*s, z = .42/(k*s), [a,b] = toward(x,y+view);
        return [a*z,b*z,z,x,y,s];
      };
      // One that sets out where people already look comes out of the mist.
      const near = (q,view) => { const [,,,x,y] = at(q,Math.max(0,q.t),view); return +inside(x,y,0,view); };
      // Rising it shows its back. The great one never turns its side to the visitor: its open wings are what we came for.
      const turn = (p,q,big) => { const a = Math.atan2(q[0]-p[0],.45*(q[2]-p[2])+.8*(q[1]-p[1])); return big ? between(-.5,.5,a) : a; };
      const sight = (list,view) => list.filter(f => f.b+view > 0 && f.t+view < h);

      function plan(room,big) {
        const wait = !big && shown(room) < 9, view = !wait || room === beside ? top : Math.min(base,(head+foot)/2-room.y), light = room === sky && ring.r, any = flown > 1 && !alive, sun = light && !big && !great.way && !any && flown%3 > 1; // Into an empty sky from any side.
        const over = Math.max(head-top,...words.map(f => f.b).filter(b => w < 821 && b < ring.sun)); // what stands above the light
        const high = w < 821 ? (ring.cy+1.08*ring.r-61-over)/.46 : 999, tight = high < 150; // Little sky above the medal: the way leads past the pendant.
        const wide = big ? grand*(tight ? Math.min(.31*w,.95*room.h) : Math.min(slim ? between(120,148,.35*w) : between(140,188,.92*ring.r),high)) : Math.min(w < 821 ? between(84,175,.27*w) : between(150,195,.2*h),(light ? .9 : .8)*room.h);
        job = { room,big,wait,tight,over,view,light,any,sun,full:wide,lag:room === beside ? -1/wide : (light ? .25 : .06)/wide,start:big ? Math.max(due,clock+.3) : wait ? 0 : Math.max(next,clock+(flown ? .55 : .2)),tries:0,most:big ? 600 : wait ? 200 : 400,
          // In the opening: one beside the words, one on the other side, one out of the light within the loop.
          heart:big && tight ? [ring.cx-.27*ring.dir*w,room.y,.2*w,.5*room.h] : big ? [ring.cx-.15*ring.dir*ring.r,Math.max(ring.sun,over+.52*wide),.5*ring.r,.7*ring.r] : light ? [ring.cx,ring.sun,...sun ? [1.4*ring.r,1.4*ring.r] : [1.7*low,1.5*low]] : [room.x,room.y-(room === beside && view),room.w,room.h],
          // A page that only looks in at the lower edge is no wall: a dove may rise from behind it. Words always are one.
          list:sight(pages,view).filter(f => words.includes(f) || f.t+view < foot-48) };
      }
      // Fresh starts, then the best is polished. What counts are seconds of a large dove near the light. A way that
      // touches anything is never flown.
      function look() {
        const { big,view,full,heart,light,any,sun,wait,list,tight,over } = job, tiny = .1*full, n = job.tries < job.most-150 ? job.tries%100 : 99;
        if (!n) job.best = 0;
        if (job.tries++ === job.most-150) job.best = job.prize;
        const u = n < 30 ? Array.from({ length:10 },random) : job.best.map(v => random() < .5 ? v : between(0,.999,v+(n < 70 ? .3 : .09)*(random()-.5)));
        const s = big ? full*(.95+.05*u[0]) : full*(.64+.36*u[0])*(lost%2 ? .8 : 1), way = { from:view,lag:0 };
        const place = () => [heart[0]+ring.dir*(light && !any && !sun && !big ? ((flown+tight)%2*2-1)*u[1]*.5 : u[1]-.5)*heart[2],heart[1]+(u[2]-.5)*heart[3]];
        let middle = place(), worth = 0, wrong = 0, long = 0, stay = 0, seen = 0, cut = 0, enter, old, from;
        for (let i = 0; n < 30 && i < 9 && air(...middle,s,list,view,big) < 0; i++) { u[1] = random(); u[2] = random(); middle = place(); }
        // Over an edge, or far away in the light.
        const end = (v,far,wide) => {
          const e = v*3|0, o = mild(v*3-e);
          return sun ? [ring.cx,ring.sun,tiny] : far && !big && !wait ? [middle[0]+o*.6*w,middle[1]-(u[9]-.2)*.6*h,tiny] :
            e > 1 ? [middle[0]+o*.5*w,foot-view+.7*s,wide] : [e < 1 === ring.dir > 0 ? -.7*s : w+.7*s,middle[1]+o*h,wide];
        };
        const a = big ? [w < 821 ? w/2-ring.dir*(w/2+.7*s) : ring.cx-ring.dir*(1.3+.9*u[3])*ring.r,middle[1]+(.1+u[4])*.6*ring.r,w < 821 ? s : .45*s] : end(u[3],flown && u[5] > .8,s*(.9+.2*u[8]));
        const d = big ? u[5] < .5 ? [ring.cx+.2*ring.dir*ring.r,Math.max(ring.sun-.1*ring.r,over+.7*tiny),tiny] : [w/2+ring.dir*(w/2+.7*s),middle[1]-u[9]*.6*ring.r,s] : end(u[4],u[5] > .45 && u[5] < .8,s*(.6+.6*u[8]));
        const mid = a.map((n,j) => (8*[...middle,s][j]-n-d[j])/6), bend = a.map((n,j) => (n-d[j])/6+(j < 2 && mild(u[6+j])*(sun ? 2*ring.r : big ? ring.r : .5*[w,h][j])));
        way.way = [a,mid.map((n,j) => n+bend[j]),mid.map((n,j) => n-bend[j]),d];
        const steps = [];
        for (let i = 0, p, q = at(way,0,view); i < 25; i++) {
          p = q;
          q = at(way,(i+1)/24,view);
          const [,,,x,y,z] = p, yaw = turn(p,q,big);
          if (z < .9*tiny) wrong++;
          else if (inside(x,y,.6*z,view)) { wrong += Math.max(0,.06-air(x,y,z,list,view,big)); steps.push([i,x,y,z]); }
          if (inside(x,y,.42*z,view) && !inside(x,y,-.42*z,view) && z > .2*full) cut++;
          if (from) long += Math.hypot(x-from[0],y-from[1])/Math.max(z,.5*full)+1.4*Math.abs(z-from[2])/full;
          from = [x,y,z];
          if (inside(x,y,0,view) && z > .2*full) {
            enter ??= i;
            seen++;
            worth += (inside(x,y,-.42*z,view) ? 1 : -.6)*Math.min(1.1,z/full)**2*close(x,y,heart,(big ? .6 : 1.3)*low)**2-4*Math.max(0,Math.abs(swing(yaw-(old ?? yaw)))-.3);
            stay = i;
            old = yaw;
          } else if (seen && !inside(x,y,0,view)) break;
        }
        long = big ? between(6.5,8.5,long/.5) : Math.min(11,long/.8);
        wrong += Math.max(0,.5*(9-seen))+Math.max(0,4-long)+(big ? 0 : .3*Math.max(0,cut*long/24-2.4));
        const t = Math.max(0,(enter || 0)-1.3)/24+(flown || big ? 0 : .1);
        if (wrong < 1) for (const q of birds) if (q.way && (q.room === job.room || !job.wait && !q.wait)) for (const [i,x,y,z] of steps) {
          const then = q.t+(wait ? (i/24-t-.08)*long-.8 : job.start-clock+(i/24-t)*long)/q.long; // Those who wait set out together.
          if (then < 0 || then > 1) continue;
          const [,,,u,v,s] = at(q,then,view);
          wrong += Math.max(0,.2-.3*Math.hypot(x-u,y-v)/(z+s));
        }
        // Rising into the light, the great one by about 13 degrees, and well apart.
        worth = worth*long/6+3*(a[1]-d[1])/h*Math.sign(a[2]-d[2])-(big ? 20*Math.abs(Math.atan2(a[1]-middle[1],Math.abs(a[0]-middle[0]))-.23) : 4*close(...middle,been,.3*w));
        if (!wrong && (!job.found || worth > job.found.worth)) job.found = { worth,way:way.way,long,middle,t,stay:stay/24 };
        u.worth = worth-(wrong && 2+40*wrong);
        if (!job.best || u.worth > job.best.worth) job.best = u;
        if (!job.prize || u.worth > job.prize.worth) job.prize = u;
      }
      birds.forEach((q,i) => {
        // It waits unseen until its gap opens. When the visitor turns back, it is free again.
        if (q.way && q.wait && shown(q.room) >= 9) { q.wait = false; q.mist = near(q,top); }
        if (q.way && (q.wait ? !coming.slice(0,3).includes(q.room) : q.t < 0 && !open)) q.way = 0;
        if (!q.way) return void data.fill(0,12*i,12*i+4);
        if (!q.wait) { q.t += dt/q.long; q.mist = Math.max(0,q.mist-2*dt); }
        if (q.t < 0) return void (data[12*i+3] = 0);
        const ease = Math.min(1,2.6*dt), p = at(q,q.t,top), f = at(q,q.t+.03,top), s = p[5];
        // Out of the way of a hand, and back.
        const [a,b] = hand ? toward(hand.x,hand.y) : p, e = [p[0]+q.o[0]-a*p[2],p[1]+q.o[1]-b*p[2]], m = Math.hypot(...e)+.01;
        q.o.forEach((n,j) => { p[j] += q.o[j] += (q.u[j] += ((hand ? e[j]/m*Math.max(0,.2*p[2]-m)*20*hand.fear : 0)-3*n-2.6*q.u[j])*dt)*dt; });
        const rate = between(-1.5,1.5,2.4*swing(turn(p,f,q === great)-q.yaw));
        q.yaw += rate*dt;
        q.bank -= (.4*rate+(q === great ? .12 : .28)*Math.sin(q.yaw)+q.bank)*ease;
        // Three beats, then a long glide. The great one: two beats, then two seconds of gliding.
        const big = q === great, ph = big ? (q.t*q.long+2.3)%3.8 : (q.t*q.long+3.7*i+1.9)%5.4;
        q.power += (Math.max(soft(0,.24,ph)*(1-soft(1.4,1.8,ph)),soft(.05,.3,Math.hypot(...q.u)))-q.power)*ease;
        q.beat += dt*tau*(big ? 1.15 : .95+.45*q.power);
        const beat = q.beat+.3*Math.sin(q.beat), lively = q.power*Math.min(1,2*energy), lift = lively*Math.sin(beat);
        const x = p[3]+q.o[0]/p[2]/k, y = p[4]-q.o[1]/p[2]/k;
        q.gone = q.wait || inside(x,y,.7*s,top) ? 0 : q.gone+dt;
        if (q.t > 1 || q.gone > (calm < .5 ? .2 : .9)) q.way = 0;
        data.set([...p.slice(0,3),q.wait || !q.way ? 0 : (1-q.mist)*soft(.13,.24,s/q.full)*(big ? soft(0,.09,q.t) : 1)*soft(0,.06,air(x,y,s,sight(words,top),top,big)),Math.sin(q.yaw),.46+.28*Math.cos(q.yaw)+.16*lively+.3*(f[1]-p[1])/Math.hypot(f[0]-p[0],f[1]-p[1],f[2]-p[2]),Math.cos(q.yaw),q.bank,
          .5-.82*lively*Math.cos(beat),.04-.32*lift,.12+.78*Math.max(0,lift),.78+.18*lift],12*i);
      });
      // What is wanted next: the great one, enough of them here, and one behind the next pages.
      const small = birds.filter(q => q !== great), alive = birds.filter(q => q.way && !q.wait && q.t > 0 && (q.room === here || q === great) && (q.stay-q.t)*q.long > 1.6).length;
      if (job && (job.wait ? !coming.includes(job.room) : job.room !== here || Math.abs(top-job.view) > .1*h)) job = 0;
      if (!job && energy > .2) {
        const early = coming.slice(0,2).find((r,i) => small.filter(q => q.way && q.room === r).length < (slim || i ? 1 : 2));
        if (open && !great.way && calm > .5 && clock > due-3.8) plan(sky,true);
        else if (small.some(q => !q.way)) {
          if (calm > .5 && shown(here) > 40 && alive < (slim ? 2 : 3)-!open) plan(here);
          else if (early && (calm < .5 || clock > 4)) plan(early);
        }
      }
      if (job) {
        for (let n = calm < .5 || clock < 4 || alive < 2 ? 28 : 14; n-- && job.tries < job.most;) look();
        const { found,big,wait,start,room,view,lag,full } = job;
        if (job.tries >= job.most && (big || clock >= start)) {
          const idle = big ? great : small.find(q => !q.way);
          if (found && idle) {
            const { way,long,stay,middle } = found, t = found.t+(wait ? .08+.8/long : (clock-start)/long);
            Object.assign(idle,{ room,way,long,stay,wait,full,lag,from:view,t,gone:0,beat:6*random(),power:0,bank:0,o:[0,0],u:[0,0] });
            idle.mist = near(idle,view);
            idle.yaw = turn(at(idle,Math.max(0,t),view),at(idle,Math.max(0,t)+.03,view),big);
            if (!big) been = middle;
          }
          if (big) { due = found ? start+30 : clock+4.6; grand = found ? 1 : Math.max(.5,.88*grand); }
          else {
            if (!wait) next = clock+(found ? 1 : .1);
            lost = found || job.sun ? 0 : lost+1;
            if (lost%2 === 0) flown++;
          }
          job = 0;
        }
      }
      return data;
    };
  }

  const common = `#version 300 es
    precision highp float;
    precision highp int; // Phones may count in 16 bits.
    uniform vec4 scene;  // width, height, radius, tilt
    uniform vec4 pose;   // centre, lean, yaw
    uniform vec4 time;   // age, scene clock, energy, scroll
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
    mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
    float bloom() { return mix(.48,1.,smoothstep(0.,2.4,time.x)); }
  `;

  const screen = `
    layout(location=0) in vec2 corner;
    out vec2 uv;
    void main() {
      uv = .5+.5*corner;
      gl_Position = vec4(corner.x,-corner.y,0.,1.);
    }
  `;

  const aura = `
    in vec2 uv;
    uniform sampler2D grain, rays, veil;
    uniform float head; // how far the light fades at the upper edge
    uniform vec4 extent;
    out vec4 color;
    float wisp(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      return texture(grain,(i+f*f*(3.-2.*f)+.5)/256.).r;
    }
    void main() {
      vec2 p = (uv*scene.xy-pose.xy)/scene.z;
      float r = length(p), a = atan(p.y,p.x)/6.2831853;
      vec2 radial = p/max(r,.001);
      float ring = 2.55*textureLod(rays,vec2(a,.5),2.).g, gone = max(0.,r-ring);
      float held = textureLod(rays,vec2(a,.5),min(5.,1.+.25/max(.1,ring)+4.*gone)).r*smoothstep(0.,.05,gone);
      vec2 drift = vec2(.05*time.y,3.);
      float streak = .5*wisp(radial*9.+drift)+.32*wisp(radial*27.-drift)+.18*wisp(radial*80.);
      streak = mix(.5,streak,smoothstep(.1,1.1,r));
      float open = bloom()*(.94+.06*sin(.6*time.y));
      // No hard edge where the canvas ends or before the words.
      bool narrow = scene.w < -.01;
      vec2 span = scene.xy/scene.z, edge = min(uv,1.-uv)*span;
      open *= smoothstep(0.,narrow ? .28 : .95,edge.x)*smoothstep(0.,.95,span.y-uv.y*span.y);
      open *= smoothstep(head-.7,head,uv.y*span.y);
      vec2 cell = uv*extent.xy+extent.zw;
      open *= smoothstep(.9,.0,textureLod(veil,cell,1.4).a+textureLod(veil,cell,2.6).a);
      float boost = narrow ? 1.15 : 1.;
      float light = (.8*exp2(-150.*r*r)+.62*exp2(-3.2*r)+.76*exp2(-1.05*r)*streak*(.55+.75*smoothstep(0.,.2,gone)))*boost;
      light *= 1.-.9*held*exp2(-.4*gone);
      float alpha = sat(light*open);
      color = vec4(mix(gold,ivory,sat(.35+1.1*light)),1.)*alpha;
      float glow = (.5*exp2(-sq((r-ring)*10.))+.42*exp2(-8.*abs(r-ring)))*smoothstep(.1,.5,ring)*step(ring,2.45)*open*(1.-alpha);
      color += vec4(ivory,1.)*glow;
      alpha += glow;
      float shadow = .4*exp2(-5.*sq(r/max(ring,.05)-1.))*step(ring,2.45)+.22*held*exp2(-1.5*gone);
      color += vec4(mix(gold,umber,.45),1.)*shadow*open*(1.-alpha);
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
    uniform sampler2D plate;
    out vec4 color;
    float bar(vec2 c, float reach) {
      c = abs(c);
      vec2 e = vec2(c.x-.085-.075*pow(min(1.,c.y/reach),3.),c.y-reach-min(.03,c.x*c.x))+.02;
      return length(max(e,0.))+min(max(e.x,e.y),0.)-.02;
    }
    float shape(vec3 q) {
      if (axis.w > 3.5) {
        q.y = max(abs(q.y)-.30,0.);
        return length(vec2(length(q.xy)-.48,q.z))-.20;
      }
      q.z = abs(q.z);
      if (axis.w < 2.5) {
        q.xy *= vec2(1.22,1.04);
        float r = length(q.xy);
        float high = .12+(.13+.02*cos(30.*atan(q.y,q.x)))*exp2(-sq((r-.86)*9.))+.22*sqrt(max(0.,1.-sq(r/.74)));
        vec2 k = abs(q.xy+vec2(0.,.09));
        high += .07*smoothstep(.03,-.03,min(max(k.x-.07,k.y-.42),max(k.y-.07,k.x-.29)));
        return max((r-1.)*.85,(q.z-high)*.7);
      }
      vec2 c = q.xy+vec2(0.,.30);
      float d = min(bar(c,c.y < 0. ? .66 : 1.28),bar(c.yx,.62)), r = length(c);
      float high = .03+.085*smoothstep(0.,.05,-d)-.035*exp2(-sq((d+.066)*90.))+.35*max(0.,-d-.07);
      high = max(high+(.10+.012*cos(20.*atan(c.y,c.x)))*exp2(-sq((r-.17)*26.)),.06+.11*sqrt(max(0.,1.-sq(r/.13))));
      vec2 wall = vec2(min(d,r-.19),(q.z-high)*.75)+.02;
      float body = length(max(wall,0.))+min(max(wall.x,wall.y),0.)-.02;
      return min(body,length(vec2(length(c+vec2(0.,.71))-.055,q.z))-.026);
    }
    vec3 slope(vec3 q) {
      vec2 e = vec2(1.,-1.)*(axis.w > 3.5 ? .05 : .014);
      return normalize(e.xyy*shape(q+e.xyy)+e.yyx*shape(q+e.yyx)+e.yxy*shape(q+e.yxy)+e.xxx*shape(q+e.xxx));
    }
    float mirror(vec3 n, float soft) {
      vec3 c = textureLod(plate,vec2(.5-.46*n.x,.40+.40*n.y),soft).rgb;
      return dot(c,vec3(1./3.));
    }
    const vec2 lamp = vec2(-.42,-.62);
    float behind(vec3 n) { return dot(n.xy,normalize(sun+.001)); }
    vec3 metal(vec3 n, float shade) {
      float sharp = mirror(n,.5), soft = mirror(n,3.5);
      float line = exp2(-sq((n.y-.20)*3.6));
      float t = mix(smoothstep(.45,1.,sharp),smoothstep(.40,.95,soft),.4);
      t = .32+.52*t-.48*line+.34*smoothstep(.35,.95,n.y)-.14*sat(n.x);
      t += .9*pow(sat(dot(n.xy,lamp)+.66*n.z),16.);
      t += pow(1.-sat(n.z),3.)*(.35+.6*behind(n))*(axis.w > 1.5 ? .4 : 1.);
      if (axis.w > 3.5) t = mix(.05+.75*sq(sq(n.z))+.22*dot(n.xy,lamp),.45,sat(.4*focus.x));
      t = sat(t*shade);
      vec3 c = mix(wood,umber,smoothstep(.0,.16,t));
      c = mix(c,gold,smoothstep(.10,.52,t));
      return mix(c,ivory,smoothstep(.56,1.,t));
    }
    vec3 nacre(vec3 n, float h) {
      float key = dot(n.xy,lamp)+.66*n.z, edge = 1.-n.z, soft = mirror(n,3.5);
      vec3 c = mix(mix(bronze,sand,.4),bronze,smoothstep(-.8,-.4,key));
      c = mix(c,mix(ash,sand,.6),smoothstep(-.45,.12,key));
      c = mix(c,pearl,smoothstep(-.05,.85,key));
      float layer = 7.*edge+2.*n.x-1.4*h;
      float sss = smoothstep(-.25,.35,key)*(1.-smoothstep(.15,.75,key));
      c = mix(c,mix(ivory,sand,.35),sss*.22);
      c = mix(c,sand,.72*sat(sin(layer))*smoothstep(.02,.4,edge));
      c = mix(c,ash,.4*sat(sin(layer+2.3))*smoothstep(.05,.5,edge));
      c = mix(c,ivory,.5*soft*smoothstep(.45,.85,n.y)*smoothstep(.12,.45,edge)*smoothstep(.95,.55,edge));
      c = mix(c,ivory,sat(sq(edge)*(.05+behind(n))*1.1));
      float shine = sat(dot(n.xy,lamp*.85)+.80*n.z);
      c = mix(c,white,sat(.5*pow(shine,7.)*soft+pow(shine,60.)+.35*pow(shine,120.)));
      return c;
    }
    void main() {
      float kind = axis.w, alpha = 1., tall = 0.;
      vec3 up = axis.xyz, right = side.xyz, front = cross(right,up), n;
      if (front.z < 0. && kind > 1.5) front = -front;
      float point = fwidth(uv.x), soft = max(point,focus.x/at.w*(kind > 3.5 ? .4 : 1.));
      if (kind > 5.) {
        float r = dot(uv,uv);
        vec2 s = abs(uv);
        float star = exp2(-110.*min(s.x,s.y)-7.*max(s.x,s.y));
        float a = sat(1.2*exp2(-110.*r)+.45*exp2(-8.*r)+.6*star)*sq(sat(1.-r))*side.w;
        color = vec4(mix(gold,ivory,sat(a*1.3)),1.)*a;
        gl_FragDepth = focus.z;
        return;
      }
      float grow = min(1.,side.w*1.4);
      vec3 c;
      if (kind < 1.5) {
        float r = length(uv);
        alpha = sat(.5+(1.-r)/soft);
        n = normalize(vec3(uv,sqrt(max(0.,1.-r*r))));
        tall = n.z;
        float h = dot(n,up), pole = abs(h);
        float close = 1.-sat(3.2*sq(focus.y))*smoothstep(.35,1.,pole);
        if (kind > .5) {
          float turn = atan(dot(n,right),dot(n,front));
          vec3 around = normalize(cross(up,n)+.0001);
          vec3 m = normalize(n+smoothstep(.80,.66,pole)*.34*sin(12.*turn+3.*h)*around*sat(1.5*n.z));
          c = metal(m,close*(1.-.55*exp2(-sq((pole-.78)*22.))));
        } else {
          c = nacre(n,h)*mix(.55,1.,close);
          c = mix(c,umber,.5*smoothstep(.76,.83,pole));
          c = mix(c,metal(normalize(vec3(n.xy,n.z+.7)),1.1),smoothstep(.82,.85,pole));
        }
      } else {
        vec4 sum = at*0.;
        int samples = kind > 3.5 ? 2 : 4, steps = kind > 3.5 ? 18 : 34;
        for (int k=0; k<samples; k++) {
        vec2 jitter = vec2(float(k%2)-.5,float(k/2)-.5)*mat2(.8,.6,-.6,.8)*.55*point;
        vec3 base = vec3(uv+jitter,1.15);
        float miss = 9., t = 0., d = 1.;
        vec3 q;
        for (int i=0; i<steps; i++) {
          vec3 p = vec3(base.xy,base.z-t);
          q = vec3(dot(p,right),dot(p,up),dot(p,front));
          d = shape(q);
          miss = min(miss,d);
          if (d < .003 || t > 2.3) break;
          t += d*.85;
        }
        if (d >= .01) {
          alpha = sat(1.-miss/soft);
          if (alpha <= 0.) continue;
        } else alpha = 1.;
        vec3 m = slope(q);
        n = normalize(right*m.x+up*m.y+front*m.z);
        n.z = abs(n.z);
        tall = max(tall,1.15-t);
        float open = sat(shape(q+m*.09)/.09);
        c = metal(normalize(n+(kind < 3.5 ? .3 : 0.)*vec3(uv,0.)),.5+.5*open);
        vec2 v = kind < 2.5 ? q.xy*vec2(1.22,1.04)/.74 : (q.xy+vec2(0.,.30))/.13, b = abs(v+vec2(0.,.12));
        float r = length(v);
        if (kind < 3.5 && r < 1. && (kind > 2.5 || min(max(b.x-.10,b.y-.57),max(b.y-.10,b.x-.40)) > 0.)) {
          vec3 o = vec3(v,sqrt(1.-r*r));
          c = nacre(normalize(right*o.x+up*o.y+front*o.z),o.y)*mix(1.,.6,smoothstep(.8,1.,r));
        }
        sum += vec4(c,1.)*alpha;
        }
        alpha = sum.a/float(samples);
        c = sum.rgb/max(.001,sum.a);
      }
      c = mix(c,mix(gold,ivory,.4),.38*sat(-at.z));
      c = mix(c,mix(gold,ivory,.72),sat(focus.z*.78));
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
      float wide = sq(sq(drift.w)), spread = .055+.035*drift.x+.40*wide;
      float wind = 9.*a+.7*t+3.1416*step(.5,seed.y)+z*(.8+3.*wide);
      float r = 1.+cos(wind)*spread+.5*sq(1.-bloom());
      vec3 p = vec3(-sin(a)*r*(scene.w < -.01 ? .84+.13*min(1.,1.-cos(a)) : 1.),cos(a)*r,sin(wind)*spread);
      p.xz = turn(pose.w-.10*z)*p.xz;
      p.yz = turn(-pose.z)*p.yz;
      opacity *= (.45+.55*sin(31.*seed.x+12.*drift.w+1.3*t))*(.25+1.1*sq(sin(1.5*a-.35*t+2.*seed.y)));
      float blur = smoothstep(.30,1.3,abs(p.z-.1));
      float size = (.8+2.*sq(sq(seed.w))+2.5*blur*seed.w)*min(1.,.4+scene.z/300.);
      uv = corner;
      tint = vec3(opacity*(1.-.5*blur),smoothstep(.975,1.,seed.w),blur);
      vec2 origin = pose.xy+vec2(0.,scene.w < -.01 ? scene.w*scene.z : 0.);
      vec2 at = origin+p.xy*scene.z/(1.-.3*p.z)+corner*size*(1.+2.*tint.y);
      gl_Position = vec4(at*vec2(2.,-2.)/scene.xy+vec2(-1.,1.),0.,1.);
    }
  `;
  const glow = `
    in vec2 uv;
    flat in vec3 tint;
    out vec4 color;
    void main() {
      float r = dot(uv,uv);
      vec2 s = abs(uv);
      float star = exp2(-40.*min(s.x,s.y)-4.*max(s.x,s.y));
      float a = sat(exp2(-r*mix(9.,3.,tint.z))+star*tint.y)*sat(1.-r)*sat(tint.x);
      color = vec4(ivory,1.)*a;
    }
  `;

  const cut = `
    in vec2 uv;
    uniform sampler2D veil;
    uniform vec4 extent;
    out vec4 color;
    void main() { color = vec4(smoothstep(.45,.95,texture(veil,uv*extent.xy+extent.zw).a)); }
  `;

  // Directions are measured on a plane at distance one, in height units.
  const ascent = `
    in vec2 uv;
    out vec4 color;
    uniform mediump sampler3D puff; // billows, broad and fine
    uniform vec4 eye, gaze;         // place and zoom; yaw, horizon, roll, weight of this frame
    uniform vec4 disc;              // the sun: direction, and place in the window
    // Wider in narrow windows. The sign mirrors the world for Arabic.
    float wide() { return scene.w*mix(1.12,1.,smoothstep(.45,1.,scene.x/scene.y)); }
    vec2 sight(vec2 at) {
      vec2 q = vec2((at.x-.5)*scene.x/scene.y,.5-at.y)*eye.w;
      return mat2(cos(gaze.z),sin(gaze.z),-sin(gaze.z),cos(gaze.z))*q+vec2(gaze.x,gaze.y-.5);
    }
    vec2 sight() { return sight(uv); }
    vec2 sun() { return disc.xy; }
    float weave(vec2 p) { return fract(52.98*fract(dot(p,vec2(.0671,.00584)))); }
  `;

  // Billows that repeat in every direction, in slices.
  const vapour = `
    in vec2 uv;
    out vec4 color;
    vec3 seed(vec3 p, float n) {
      uvec3 v = uvec3(mod(p+.5,n))*1664525u+1013904223u;
      v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y;
      v ^= v>>16u;
      v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y;
      return vec3(v>>8u)/16777216.;
    }
    float cells(vec3 p, float n) {
      p *= n;
      vec3 i = floor(p), f = p-i;
      float d = 1.;
      for (int k=0; k<27; k++) {
        vec3 g = vec3(k%3,k/3%3,k/9)-1.;
        g += seed(i+g,n)-f;
        d = min(d,dot(g,g));
      }
      return 1.-d;
    }
    float smoke(vec3 p, float n) {
      p *= n;
      vec3 i = floor(p), f = p-i;
      f = f*f*(3.-2.*f);
      float d = 0.;
      for (int k=0; k<8; k++) {
        vec3 g = vec3(k&1,k>>1&1,k>>2);
        vec3 w = mix(1.-f,f,g);
        d += w.x*w.y*w.z*seed(i+g,n).x;
      }
      return d;
    }
    void main() {
      vec3 p = vec3(uv,time.y);
      float broad = .3*smoke(p,4.)+.45*cells(p,4.)+.25*cells(p,8.);
      float fine = .58*cells(p,6.)+.28*cells(p,12.)+.14*cells(p,24.);
      color = vec4(sat(1.8*broad-.6),sat(1.7*fine-.7),smoke(p,6.)*.5+smoke(p,12.)*.3+smoke(p,24.)*.2,1.);
    }
  `;

  const volume = ascent + `
    uniform sampler2D clouds; // the frame before
    uniform vec4 eye0, gaze0, air;
    float sway(float z) { return 1.1*sin(z*.23)+.5*sin(z*.41+1.); }
    float pass;
    float deck(vec3 p) {
      float a = abs(p.x-sway(p.z))*pass;
      float gate = .5+.5*cos(p.z*1.2566);
      float side = smoothstep(.3,2.8,a);
      return -.1+side*(1.12+(1.3+.45*max(0.,pass-1.))*gate*exp2(-sq(a-2.45)*.4))-p.y;
    }
    float cloud(vec3 p, float lod) {
      float h = deck(p);
      if (h < -2.6) return h*.6;
      p += air.xyz;
      h = h*.7+3.*(textureLod(puff,p*.05+.35,lod-2.).b-.5);
      if (h < -.8) return h;
      return h+1.25*(textureLod(puff,p*.17,lod).r-.5);
    }
    float heap(vec3 p, float lod) { return textureLod(puff,(p+air.xyz)*.42-.006*time.y,lod).r; }
    void main() {
      pass = mix(1.7,1.,smoothstep(.45,1.,scene.x/scene.y));
      vec2 d = sight(uv+(fract(gaze0.w*vec2(3.,7.))-.5)*fwidth(uv));
      vec3 ray = vec3(d.x*wide(),d.y,1.);
      vec3 lamp = normalize(vec3(sun().x*wide(),max(.6,sun().y+.5),.3));
      vec2 spot = gl_FragCoord.xy*vec2(1.,sign(fract(2.*gaze0.w)-.5));
      float dither = fract(weave(gaze0.w > .5 ? spot : spot.yx)+gaze0.w);
      float step1 = (scene.x < 700. ? .08 : .05)/sqrt(scene.z);
      float depth = .4+step1*dither;
      float opacity = 0., light = 0., far = 0., was = -1.;
      for (int i=0; i<88; i++) {
        if (opacity > .95 || depth > 34.) break;
        vec3 p = eye.xyz+ray*depth;
        float lod = log2(.55+depth*.16);
        float h = cloud(p,lod);
        float stride = step1*(1.+.19*depth);
        float curl = .5, fine = .5, bare = h;
        if (h > -.3) {
          curl = heap(p,lod);
          bare = h += .9*(curl-.5)*min(1.,1.+1.6*h);
          if (h > -.2) {
            fine = textureLod(puff,(p+air.xyz)*1.1-.02*time.y,lod+.3).g;
            h += .3*(fine-.5)*min(1.,1.1+2.*h);
            if (h > -.1 && depth < 9.) {
              float wisp = textureLod(puff,(p+air.xyz)*3.1,lod+.5).g-.5;
              h += .12*wisp;
              fine += .35*wisp;
            }
          }
        }
        if (h > 0.) {
          float a = (1.-opacity)*(1.-exp2(-stride*(was < 0. ? h/(h-was) : 1.)*min(60.,h*150.*min(depth*depth,3.))));
          vec3 up = p+lamp*.17;
          float s1 = cloud(up,lod)+.8*(heap(up,lod)-.5), s2 = cloud(p+lamp*.8,lod+1.);
          float diffuse = sat(.4+(bare-s1)*2.4);
          float shadow = exp2(-3.*max(0.,s2+.1));
          float lit = (.04+.6*diffuse+.36*shadow)*(.38+.4*curl+.56*fine)*(.6+.4*smoothstep(-.4,1.8,p.y));
          light += a*lit;
          far += a*depth;
          opacity += a;
          depth += stride;
        } else depth += max(stride,-(.45+.35*dither)*h);
        was = h;
      }
      float mean = opacity > .01 ? far/opacity : 34.;
      vec2 q = uv, hop = (disc.zw-uv)*.075;
      float rays = 0.;
      q += hop*dither;
      for (int i=0; i<11; i++) {
        rays += 1.-texture(clouds,vec2(q.x,1.-q.y)).b;
        q += hop;
      }
      vec4 now = vec4(light,far/34.,opacity,rays/11.);
      d = sight();
      vec3 p = eye.xyz+vec3(d.x*wide(),d.y,1.)*mean-eye0.xyz;
      q = vec2(p.x/wide(),p.y)/p.z-vec2(gaze0.x,gaze0.y-.5);
      q = mat2(cos(gaze0.z),-sin(gaze0.z),sin(gaze0.z),cos(gaze0.z))*q/eye0.w;
      q = vec2(q.x*scene.y/scene.x+.5,.5+q.y);
      vec2 edge = abs(q-.5);
      float w = max(gaze.w,smoothstep(.5,.53,max(edge.x,edge.y)));
      color = mix(texture(clouds,q),now,w)+(dither-.5)/255.;
    }
  `;

  const radiance = ascent + `
    uniform sampler2D clouds;
    uniform vec4 wave; // a touch: its direction, and how long ago
    float wisps(vec2 p) { return texture(puff,vec3(p*.12,.4)).b; }
    void main() {
      float s = time.w, t = time.y;
      float noon = smoothstep(.05,.4,s)*(1.-smoothstep(.6,.88,s)), dusk = smoothstep(.62,.95,s);
      vec2 d = sight(), v = d-sun();
      float r = length(v)*mix(1.,abs(wide()),.8);
      vec3 day = mix(ivory,white,noon);
      float port = 1.-smoothstep(.45,.95,scene.x/scene.y);
      vec3 low = mix(ivory,gold,.52+.12*smoothstep(0.,.08,s));
      vec3 top = mix(gold,umber,.26-.08*noon+.10*port);
      vec3 heaven = mix(low,top,smoothstep(-.05,.45,d.y));
      vec2 p = vec2(uv.x,1.-uv.y), e = .6/vec2(textureSize(clouds,0)), lamp = vec2(disc.z,1.-disc.w);
      float clear = 1.-.5*texture(clouds,lamp).b-.25*(texture(clouds,lamp+.02).b+texture(clouds,lamp-.02).b);
      float flare = .72+.28*clear+.05*sin(t*.4);
      float aureole = exp2(-(7.5-1.1*port)*r)*flare;
      heaven = mix(heaven,day,aureole*.9);
      vec2 roof = vec2(d.x*wide(),1.)/max(.04,d.y+.10);
      roof = roof*vec2(.8,.35)+vec2(eye.x*.1+t*.01,eye.z*.05);
      float veil = smoothstep(.42,.75,wisps(roof)*.7+wisps(roof*3.1+4.)*.3)*smoothstep(.0,.22,d.y);
      heaven = mix(heaven,mix(day,white,.4),veil*.55);
      heaven = mix(heaven,day,(.1+.3*veil)*flare*exp2(-sq((r-.40)*32.)));
      vec4 near = texture(clouds,p+e)+texture(clouds,p-e);
      float calm = (1.-smoothstep(.1,.18,gaze.w))*smoothstep(.02,.2,near.g/max(near.b,.004))*sat(2.*scene.z-.5);
      e.x = -e.x;
      near += texture(clouds,p+e)+texture(clouds,p-e);
      vec4 field = max(texture(clouds,p)*1.6*calm+near*(.25-.4*calm),0.);
      float opacity = min(1.,field.b);
      float lit = field.r/max(opacity,.004), depth = 34.*field.g/max(opacity,.004);
      vec3 dim = mix(mix(ash,mix(taupe,gold,.55),.7-.15*noon),mix(taupe,gold,.5),dusk);
      vec3 glow = mix(day,mix(ivory,gold,.12),dusk);
      vec3 body = mix(dim,glow,smoothstep(.1+.16*noon,.86+.16*noon,lit));
      body = mix(body,white,sat(.6*smoothstep(.78+.1*noon,1.1,lit)+aureole*(.9*(1.-opacity)+.6*lit*lit)));
      body = mix(body,heaven,1.-exp2(-.07*depth));
      float thin = opacity*smoothstep(.1,1.5,depth);
      body = mix(mix(heaven,ivory,.35),body,sat(1.-opacity+thin));
      vec3 c = mix(heaven,body,opacity);
      vec2 way = v/max(r,.001), turn = vec2(t*.02,s*9.);
      float fan = .6*smoothstep(.4,.62,wisps(way*3.6+turn))+.4*smoothstep(.38,.62,wisps(way*8.-turn));
      fan = mix(.4,fan,(.5+.3*port+2.*field.a*(1.-field.a))*smoothstep(0.,.4,abs(way.y))); // No level rays: they look like an edge.
      float shaft = field.a*exp2(-1.45*r)*(.14+fan*(1.+.28*port))*smoothstep(-.1,.45,r);
      c = mix(c,day,sat(shaft*(.45+.5*clear)*(1.-opacity*exp2(-.12*depth))));
      c = mix(c,mix(day,white,.45),sat(exp2(-1500.*r*r)*(1.-opacity)+(.75+.12*port)*exp2(-10.*r)*(1.-.8*thin)));
      c = mix(c,ivory,(.14+.06*port)*smoothstep(.42,.78,uv.y)*(1.-smoothstep(.0,.05,s)));
      // A touch: the relief of the clouds bends its ring.
      if (wave.w < 5.) {
        float edge = length(d-wave.xy)-1.1*(1.-exp2(-.8*wave.w))+.16*opacity*(.6-lit);
        float ring = exp2(-1.3*wave.w)*smoothstep(0.,.3,wave.w);
        c = mix(c,gold,ring*.6*exp2(-sq((edge-.03)*36.)));
        c = mix(c,white,sat(ring*(.85*exp2(-sq(edge*34.))+.35*exp2(-sq(edge*8.+.5)))));
      }
      // No bands.
      color = vec4(c+(weave(gl_FragCoord.xy)-.5)/255.,1.);
    }
  `;

  // Golden motes that follow the hand, see stir().
  const ember = `
    layout(location=0) in vec2 corner;
    layout(location=1) in vec4 mote; // place and radius in pixels, strength
    out vec2 uv;
    flat out float strength;
    void main() {
      uv = corner;
      strength = mote.w;
      vec2 p = 2.*(mote.xy+corner*mote.z)/scene.xy-1.;
      gl_Position = vec4(p.x,-p.y,0.,1.);
    }
  `;
  const gleam = `
    in vec2 uv;
    flat in float strength;
    out vec4 color;
    void main() {
      float r = dot(uv,uv), core = exp2(-48.*r);
      color = vec4(mix(mix(bronze,gold,.9),white,core),1.)*sat(core+.7*exp2(-13.*r)+.2*exp2(-4.*r))*sat(1.-r)*strength;
    }
  `;

  const plumage = `
    layout(location=0) in vec3 a;
    layout(location=1) in vec3 b;
    layout(location=2) in vec4 place;
    layout(location=3) in vec4 way;
    layout(location=4) in vec4 wing; // shoulder, wrist, fold, tail
    uniform vec4 eye, gaze, port; // the camera, and the part of the window this canvas shows
    out vec2 uv, mark;
    out vec3 point, skin;
    flat out float seen;
    invariant gl_Position;
    void main() {
      float k = a.y, u = a.z, v = b.x, layer = b.z;
      vec3 q = vec3(cos(k)*v,b.y+sin(k)*v,u);
      mark = q.zy;
      skin = vec3(cos(k),sin(k),layer);
      if (a.x > 0.) {
        mark = vec2(v,1.-.3*abs(layer)*(1.-u*u));
        skin *= 0.;
        float g = k*wing.w, len = .4, broad = .05, h = max(0.,2.*k-1.), m = min(1.,2.*k);
        vec2 root = vec2(0.,-.14), wrist = vec2(.37-.12*wing.z,.2+.05*wing.z);
        if (a.x == 1.) {
          root = mix(vec2(0.,.13),wrist,m)+h*vec2(.1,-.02-.07*u*u);
          g = .03+.2*m+h*(1.2-.68*wing.z);
          len = (.39+.2*h*(1.-.4*h))/(1.+layer*layer);
          broad -= .018*h*u;
        }
        vec2 f = root+turn(g)*vec2(v*broad*sqrt(1.-sq(max(0.,u*5.-4.))),-u*len);
        q = vec3(f.x,.022-.012*abs(k)+.005*v*k-.1*u*u,f.y);
        if (a.x == 1.) {
          float y = layer*(.004+.04*(1.-.65*k)*sqrt(u)*(1.-u))+.005*v;
          if (layer > 2.) {
            vec2 arm = (1.-k*k*k)*vec2(.08*cos(v)-.05,.03*sin(v));
            f = root+vec2(0.,arm.x);
            y = arm.y;
            mark = vec2(0.,.45);
            skin = vec3(turn(wing.x)*vec2(0.,.4*sin(v))*vec2(b.y,1.),.16*cos(v));
          }
          float inner = min(f.x,wrist.x), outer = f.x-inner;
          q.xy = turn(wing.x)*vec2(inner,(.42-.5*wing.y)*(f.y-wrist.y)*smoothstep(0.,.3,inner))
            +turn(wing.x+wing.y*sign(outer)*(1.+outer))*vec2(outer,y);
          q = vec3((q.x+.045)*b.y,q.y+.035,f.y);
        }
      }
      vec3 ahead = normalize(way.xyz), side = normalize(vec3(ahead.z,0.,-ahead.x));
      mat3 pose = mat3(side,cross(ahead,side),ahead);
      q.xy = turn(way.w)*q.xy;
      skin.xy = turn(way.w)*skin.xy;
      skin = pose*skin;
      bool light = a.x > 2.;
      point = place.xyz+(light ? vec3(a.yz,0.)*.36 : pose*q*.21);
      seen = place.w;
      float w = max(.05,point.z);
      vec2 at = (point.xy/w-vec2(gaze.x,gaze.y-.5))*turn(gaze.z)/eye.w;
      uv = vec2(.5+at.x*scene.y/scene.x,.5-at.y);
      gl_Position = vec4((2.*(uv*port.xy+port.zw)-1.)*vec2(w,-w),light ? w : w*.9-.3,w)*sign(seen);
      if (light) {
        mark = a.yz;
        skin = vec3(mark,9.);
      }
    }
  `;
  const down = ascent + `
    in vec2 mark;
    in vec3 point, skin;
    flat in float seen;
    uniform sampler2D clouds;
    void main() {
      float soft = length(skin);
      vec3 n = normalize(soft > 0. ? skin : cross(dFdx(point),dFdy(point)));
      vec3 eye = normalize(point), field = texture(clouds,vec2(uv.x,1.-uv.y)).rgb;
      float cover = seen*(1.-field.b*smoothstep(.2,.9,point.z-34.*field.g/max(.004,field.b))*mix(.3,1.,smoothstep(3.,8.,point.z)));
      if (soft > 5.) {
        float r = dot(mark,mark);
        color = vec4(mix(gold,umber,.2),1.)*.5*exp2(-3.5*r)*sat(1.-r)*cover;
        return;
      }
      if (soft == 0. && dot(n,eye) > 0.) n = -n;
      float d = dot(n,normalize(vec3(sun().x,max(.4,sun().y+.3),.7)));
      float facing = abs(dot(n,eye)), glow = exp2(-2.6*length(sight()-sun()));
      float tone = .62+.06*glow+.3*sat(d);
      bool body = soft > .8;
      if (body) tone += .12+.2*n.y+.1*sq(1.-facing);
      else tone += min(.17,facing)*n.y+sat(-d)*mark.y*(.16+.5*glow)
        -mix(.19*smoothstep(.45,1.,abs(mark.x)),.06,smoothstep(.15,.9,fwidth(mark.x)));
      vec3 c = mix(mix(sand,haze,.6),pearl,smoothstep(.3,.66,tone));
      c = mix(c,white,smoothstep(.6,.86,tone));
      if (body) {
        c = mix(c,bronze,smoothstep(.454,.464,mark.x));
        c = mix(c,dark,1.-smoothstep(.008,.011,length(mark-vec2(.408,.038))));
      }
      color = vec4(c,1.)*cover;
    }
  `;

  // The light of the rosary lets near doves through and drowns the far ones.
  const notch = `
    in vec3 point;
    flat in float seen;
    out vec4 color;
    void main() { color = vec4(seen*(1.-smoothstep(5.,12.,point.z))); }
  `;

  const lit = from => doves.birds.filter((n,i,b) => i >= from && b[i-i%12+3]);

  function rendererFor(canvas, background) {
    let gl, layout;
    let lowW, lowH, cloudPass, lightPass, emberPass, plates, birds, camera, flight, swarm, hand;
    const api = { resize, draw, destroy, ready, onLost: null }, born = performance.now();
    let parallel, asked, usable;

    function destroy() {
      if (background) doves = null;
      api.onLost = layout = null;
      gl?.getExtension('WEBGL_lose_context')?.loseContext(); // Everything goes back to the card at once.
    }

    // Once per frame: false while the driver compiles, true when usable. Throws if the scene cannot run.
    function ready() {
      if (gl.isContextLost()) throw new Error();
      if (usable) return true;
      // Firefox cannot say it: there a fence stands behind the last program.
      if (parallel ? programs.some(p => !gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR)) : gl.getSyncParameter(asked,gl.SYNC_STATUS) !== gl.SIGNALED) return false;
      if (background) window.scVigil3D.quick ??= performance.now() < born+400; // Then the cave opens its room early, and comes in Firefox too.
      if (passes.length) { passes.shift()(); return false; }
      if (gl.getError() !== gl.NO_ERROR) throw new Error();
      compiled.clear();
      programs.length = 0;
      return usable = true;
    }

    const sum = widths => widths.reduce((a,b) => a+b,0);
    function attributes(first, data, widths) {
      const handle = gl.createBuffer(), stride = sum(widths);
      gl.bindBuffer(gl.ARRAY_BUFFER,handle);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
      let offset = 0;
      widths.forEach((n,i) => {
        const index = first+i;
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index,n,gl.FLOAT,false,stride*4,offset*4);
        gl.vertexAttribDivisor(index,first ? 1 : 0);
        offset += n;
      });
      return handle;
    }

    const quad = [-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1];
    const passes = [], programs = [], compiled = new Map(), views = ['eye','gaze','disc','eye0','gaze0','air','wave','port'];
    // A flat card for each instance, or a solid shape when one is given.
    function pass(vertex,fragment,fields,solid=quad,widths=[2]) {
      const program = gl.createProgram();
      const shaders = [];
      function compile(type,source) {
        let shader = compiled.get(source);
        if (!shader) {
          shader = gl.createShader(type);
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
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      attributes(0,solid,widths);
      const live = fields && attributes(widths.length,[],fields), u = {};
      let count = 1;
      passes.push(() => {
        if (shaders.some(s => !gl.getShaderParameter(s,gl.COMPILE_STATUS)) ||
            !gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error();
        for (const name of ['scene','pose','time','veil','extent','clouds','head','plate','rays',...views]) {
          u[name] = gl.getUniformLocation(program,name);
        }
      });
      return (state,fill) => {
        gl.useProgram(program);
        gl.bindVertexArray(vao);
        if (fill) {
          gl.bindBuffer(gl.ARRAY_BUFFER,live);
          gl.bufferData(gl.ARRAY_BUFFER,fill,gl.DYNAMIC_DRAW);
          count = fill.length/sum(fields);
        }
        const L = state.layout || layout || {}, { w,h,unit,tilt,cx,cy,veil,head } = L;
        if (u.scene) gl.uniform4f(u.scene,w,h,unit || 0,background ? (tilt || 0) : (L.narrow ? Math.min(-.02,state.shift || 0) : 1));
        if (u.plate) gl.uniform1i(u.plate,2);
        if (u.rays) gl.uniform1i(u.rays,3);
        if (u.clouds) gl.uniform1i(u.clouds,1);
        if (u.pose) gl.uniform4f(u.pose,cx,cy,state.tip,state.yaw);
        if (u.time) gl.uniform4f(u.time,state.age || 0,state.clock,state.energy || 0,state.scroll || 0);
        if (u.head) gl.uniform1f(u.head,head);
        for (const name of views) if (u[name]) gl.uniform4fv(u[name],state[name]);
        if (u.veil) {
          gl.uniform1i(u.veil,1);
          // The host paints the mask in cells of 14 pixels, rounding up.
          gl.uniform4f(u.extent,w/(14*veil.width),h/(14*veil.height),layout.x/(14*veil.width),0);
        }
        const from = state.from || 0;
        gl.drawArraysInstanced(gl.TRIANGLES,from,solid.length/sum(widths)-from,count);
      };
    }

    function texture(unit,wrap) {
      gl.activeTexture(unit);
      const handle = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,handle);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
      return handle;
    }
    function resize(next) {
      layout = next;
      const w = Math.floor(next.w*next.scale), h = Math.floor(next.h*next.scale);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      gl.viewport(0,0,w,h);
      if (background) {
        fit();
        return;
      }
      if (!strand || strand.narrow !== next.narrow || Math.abs(strand.flare-(next.flare || 0)) > .02) strand = chain(next.narrow,next.flare);
      layout = { ...next, unit:next.R };
      gl.activeTexture(gl.TEXTURE1);
      if (next.veil) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,next.veil);
      gl.generateMipmap(gl.TEXTURE_2D);
    }

    // Frame times decide how many points of cloud are worked out.
    let fine = 1, mean = 17, held = 0, wait = 240, usual = 17, last;
    function fit() {
      const { width:w,height:h } = canvas, ratio = Math.min(1,Math.sqrt((layout.w < 700 ? 210000 : 780000)*fine/(w*h)));
      lowW = Math.max(1,Math.round(w*ratio));
      lowH = Math.max(1,Math.round(h*ratio));
      layout = {...layout,unit:fine};
    }
    function pace(gap) {
      if (!gap) return;
      mean += (Math.min(gap,50)-mean)*.08;
      if (++held < 24) return;
      const from = last;
      last = 0;
      if (from && mean > .85*from.mean) {
        // Fewer points were no help: this is the pace of the browser.
        usual = mean;
        fine = from.fine;
      } else if (mean > 1.3*usual && fine > .3) {
        last = { fine,mean };
        fine = Math.max(.3,fine*Math.max(.5,18/mean));
      } else if (mean > 40) api.slow = true;
      else if (mean < 1.03*usual && fine < 1 && held > wait) {
        fine = Math.min(1,fine*1.15);
        wait *= 1.5;
      } else return;
      held = 0;
      mean = 17;
      fit();
    }

    function stir({ hand:to,pages,top,clock,speed,dt }) {
      if (!to) return;
      let lit = 0;
      swarm.forEach((m,i) => {
        const a = clock*(.3+m.k*.12)*(i%2 ? 1 : -1)+i*2.4, o = 14+130*m.o*m.o;
        if (m.x === undefined) { m.x = to.x+Math.cos(a)*o*2.5; m.y = to.y+Math.sin(a)*o*2.5; m.u = m.v = m.a = 0; }
        m.u += ((to.x+Math.cos(a)*o-m.x)*m.k*3-m.u*(1.2+m.k*.7))*dt;
        m.v += ((to.y+Math.sin(a)*o*.8-m.y)*m.k*3-m.v*(1.2+m.k*.7)-speed*900*m.o)*dt;
        m.x += m.u*dt;
        m.y += m.v*dt;
        m.a += (to.on*(.35+.65*Math.abs(Math.sin(clock*m.k*.35+i)))-m.a)*Math.min(1,dt*2.5);
        lit = Math.max(lit,m.a);
        const out = Math.min(20,...pages.map(b => Math.max(b.l-m.x,m.x-b.r,b.t+top-m.y,m.y-b.b-top)));
        hand.set([m.x,m.y,8+22*m.s*m.s*m.s,m.a*Math.max(0,out/20)],i*4);
      });
      if (lit > .01) emberPass({},hand);
    }

    let halo, motes, grains, jewels, mask, hole, strand, glass, count = 0;
    const shade = new Uint8Array(1024);
    function reflect(pace) {
      if (!heaven || !heaven.isConnected || count++ % pace) return;
      const plate = glass || (glass = document.createElement('canvas').getContext('2d'));
      if (count === 1) plate.canvas.width = 256; else plate.globalAlpha = .4;
      plate.drawImage(heaven,0,0,256,150);
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,plate.canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    function draw(state) {
      if (!usable || !layout) return;
      if (background) {
        pace(state.gap);
        state = {...state,...camera(state,layout)};
        layout.tilt = state.side;
        const [past,next] = plates;
        gl.bindTexture(gl.TEXTURE_2D,next.handle);
        if (next.w !== lowW || next.h !== lowH) {
          next.w = lowW;
          next.h = lowH;
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,lowW,lowH,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        }
        gl.bindTexture(gl.TEXTURE_2D,past.handle);
        gl.bindFramebuffer(gl.FRAMEBUFFER,next.target);
        gl.viewport(0,0,lowW,lowH);
        cloudPass(state);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.bindTexture(gl.TEXTURE_2D,next.handle);
        gl.viewport(0,0,canvas.width,canvas.height);
        lightPass(state);
        plates.reverse();
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        doves = { ...state,layout,birds:flight(state,layout) };
        // Depth first: no bones show in thin cloud.
        const seen = lit(0);
        if (seen.length) {
          gl.colorMask(false,false,false,false);
          birds({ ...state,from:6 },seen);
          gl.colorMask(true,true,true,true);
          gl.depthMask(false);
          birds(state);
          gl.depthMask(true);
        }
        gl.disable(gl.DEPTH_TEST);
        stir(state);
        gl.disable(gl.BLEND);
        return;
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!layout.R) return;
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
      motes(state,grains);
      grains = null;
      // Not inside the first cloud.
      const all = doves && doves.dawn < .4 && doves.layout, box = canvas.getBoundingClientRect();
      const clear = from => {
        const near = all ? lit(from) : [];
        gl.blendFunc(gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);
        if (near.length) hole({ ...doves,from:6,port:[all.w/layout.w,all.h/layout.h,-box.left/layout.w,-box.top/layout.h] },near);
      };
      clear(0);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST);
      if (cards.length) jewels(state,cards);
      gl.disable(gl.DEPTH_TEST);
      // Only the great dove passes before the beads. Nothing lies behind the words.
      clear(12*GREAT);
      if (layout.veil) mask(state);
    }

    try {
      gl = canvas.getContext('webgl2',{
        alpha:!background, premultipliedAlpha:true, antialias:background, depth:true,
        failIfMajorPerformanceCaveat:true, preserveDrawingBuffer:true
      });
      if (!gl) return null;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
      if (/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(renderer)) return null;
      let seed = 1898;
      const random = () => (seed = seed*16807 % 2147483647) / 2147483647;
      parallel = gl.getExtension('KHR_parallel_shader_compile');
      if (background) {
        cloudPass = pass(screen,volume);
        lightPass = pass(screen,radiance);
        swarm = Array.from({ length:42 },() => ({ k:1.5+5*random(),o:random(),s:random() }));
        hand = new Float32Array(4*swarm.length);
        emberPass = pass(ember,gleam,[4]);
        camera = journey();
        flight = flock(GREAT+1,random);
        birds = pass(plumage,down,[4,4,4],bird || (bird = dove()),[3,3]);
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        gl.depthFunc(gl.LEQUAL);
        const billow = pass(screen,vapour), size = 96;
        gl.activeTexture(gl.TEXTURE0);
        const solid = gl.createTexture(), brush = gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_3D,solid);
        gl.texStorage3D(gl.TEXTURE_3D,7,gl.RGBA8,size,size,size);
        gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        // A few slices per frame: no long tasks.
        for (let from = 0; from < size; from += 4) passes.push(() => {
          gl.bindFramebuffer(gl.FRAMEBUFFER,brush);
          gl.viewport(0,0,size,size);
          for (let i = from; i < from+4; i++) {
            gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,solid,0,i);
            billow({ clock:(i+.5)/size });
          }
          gl.bindFramebuffer(gl.FRAMEBUFFER,null);
          if (from+4 === size) {
            gl.activeTexture(gl.TEXTURE0);
            gl.generateMipmap(gl.TEXTURE_3D);
            gl.activeTexture(gl.TEXTURE1);
          }
        });
        plates = [0,1].map(() => {
          const handle = texture(gl.TEXTURE1,gl.CLAMP_TO_EDGE), target = gl.createFramebuffer();
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
          gl.bindFramebuffer(gl.FRAMEBUFFER,target);
          gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,handle,0);
          return { handle,target };
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      } else {
        grains = Float32Array.from({ length:8*2800 },random);
        halo = pass(screen,aura);
        motes = pass(dust,glow,[4,4]);
        jewels = pass(setting,jewel,[4,4,4,4]);
        mask = pass(screen,cut);
        hole = pass(plumage,notch,[4,4,4],bird || (bird = dove()),[3,3]);
        texture(gl.TEXTURE0,gl.REPEAT);
        const noise = new Uint8Array(256*256);
        for (let i = 0; i < noise.length; i++) noise[i] = 256*random();
        gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise);
        for (const unit of [gl.TEXTURE1,gl.TEXTURE2,gl.TEXTURE3]) {
          texture(unit,unit === gl.TEXTURE3 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        }
        const plain = [211,178,110,255, 255,247,227,255, 243,237,227,255, 143,114,84,255];
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,4,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(plain));
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      // ready() asks for the shaders later, so the page never waits.
      asked = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      gl.flush();
      canvas.addEventListener('webglcontextlost',() => api.onLost?.());
      return api;
    } catch (_) {
      destroy();
      return null;
    }
  }
  let heaven, doves, bird;
  window.scVigil3D = { create: canvas => rendererFor(canvas,false), sky: canvas => rendererFor(heaven = canvas,true), journey, flock };
})();
