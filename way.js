// A pilgrim's lamp. Only the margin and the spaces reserved above the cards
// belong to the way. All the distances are in the reader's direction.
(() => {
  const main = document.querySelector('.travel-page>main');
  if (!main || !window.scMotion) return;
  const root = document.documentElement, rtl = root.dir === 'rtl';
  const rail = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const view = document.createElement('canvas'), ctx = view.getContext('2d');
  if (!ctx) return;
  const motion = window.scMotion(), print = matchMedia('print');
  const blocked = () => document.hidden || print.matches || root.classList.contains('sc-menu-open');
  const still = () => motion.matches || !window.WebGL2RenderingContext;
  for (const el of [rail, view]) {
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('class', 'way-art ' + (el === rail ? 'way-path' : 'way-view'));
    main.append(el);
  }
  function svg(parent, tag, attrs) {
    const node = document.createElementNS(rail.namespaceURI, tag);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    parent.append(node);
    return node;
  }
  const clamp = n => Math.max(0, Math.min(1, n));
  const ease = n => n * n * (3 - 2 * n);
  const rect = node => node.getBoundingClientRect();
  const elements = q => Array.from(main.querySelectorAll(q));
  const hero = main.querySelector('.travel-hero-image,.hero-figure');
  const stations = elements('.travel-directory h2,main > .section > h2,.travel-chapters,.travel-intro');
  const cards = elements('.travel-place');
  let width, height, start, length, gutter, line, walker, lamps, forks;
  let head = 0, furthest = 0, lit = 0;
  function side(y) {
    return gutter * .5 + Math.max(2, gutter - 14) * (.19 * Math.sin(y / 79) + .12 * Math.sin(y / 37));
  }
  function measure() {
    const frame = rect(main), end = rect(view);
    // Print hides the drawing surfaces and uses the complete CSS still.
    if (!end.width || !end.height) return false;
    width = end.width;
    height = end.height;
    const opening = rect(hero);
    // Split heroes can pin the photograph. Use its unscrolled position.
    const base = hero.closest('section');
    const top = getComputedStyle(hero).position === 'sticky'
      ? rect(base).top + parseFloat(getComputedStyle(base).paddingTop) + opening.height
      : opening.bottom;
    start = top + scrollY;
    length = end.top - top;
    const edge = r => rtl ? frame.right - r.right : r.left - frame.left;
    gutter = Math.min(120, ...stations.map(e => edge(rect(e))), ...cards.map(e => edge(rect(e.parentNode))));
    gutter = Math.max(14, gutter - 3);
    rail.style.top = (top - frame.top) + 'px';
    rail.setAttribute('height', length);
    rail.replaceChildren();
    lamps = [];
    forks = [];
    const defs = svg(rail, 'defs', {});
    const glow = svg(defs, 'radialGradient', { id: 'lamp-glow' });
    for (const [offset, color, a] of [[0,'#fffcca',1],[.23,'#ffbf26',.9],[1,'#f39a0e',0]]) {
      svg(glow, 'stop', { offset, 'stop-color': color, 'stop-opacity': a });
    }
    const cut = svg(defs, 'clipPath', { id:'way-cut' });
    line = svg(cut, 'rect', { width:gutter, height:0 });
    let d = 'M' + side(0) + ' 0';
    for (let y = 6; y < length; y += 6) d += 'L' + side(y).toFixed(1) + ' ' + y;
    d += 'L' + side(length) + ' ' + length;
    svg(rail, 'path', { d, fill:'none', stroke:'#a98a55', 'stroke-opacity':.32 });
    const gold = svg(rail, 'g', { 'clip-path':'url(#way-cut)' });
    svg(gold, 'path', { d, fill:'none', stroke:'#aa6317', 'stroke-width':2.4 });
    svg(gold, 'path', { d, fill:'none', stroke:'#ffda63', 'stroke-width':1.1 });
    function lamp(x, y, size) {
      const node = svg(rail, 'g', { transform:`translate(${x} ${y}) scale(${size})`, class:'way-lamp' });
      svg(node, 'path', { d:'M0,-12Q1,-8,6,-5L4,5L0,9L-4,5L-6,-5Q-1,-8,0,-12Z', fill:'#f6efdf', stroke:'#a47535' });
      const light = svg(node, 'g', { opacity:0 });
      svg(light, 'circle', { r:14, fill:'url(#lamp-glow)' });
      svg(light, 'path', { d:'M-6,-5L0,-10L6,-5ZM-5,5H5L0,9Z', fill:'#995310' });
      svg(light, 'path', { d:'M0,-5Q6,4,0,5Q-5,4,0,-5', fill:'#fffde0' });
      lamps.push({ y, light });
    }
    for (const station of stations) {
      const box = rect(station), y = box.top - top + Math.min(50, box.height / 2);
      const x = side(y);
      if (y > 8) lamp(x, y, Math.min(1.25, x / 14, (gutter - x) / 14));
    }
    // A row has a dedicated 26px strip, including on a one-column shelf.
    const rows = new Map();
    for (const card of cards) {
      const r = rect(card.parentNode), y = Math.round(r.top - top - 14);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(edge(r) + Math.min(38, r.width * .22));
    }
    for (const [y, points] of rows) {
      const x = side(y);
      const track = 'M' + x + ' ' + y + points.map((v, i) => {
        const prev = points[i-1] || x;
        return ` Q${(v+prev)/2} ${y + (i % 2 ? 8 : -7)} ${v} ${y}`;
      }).join('');
      svg(rail, 'path', { d:track, fill:'none', stroke:'#d7c3a0' });
      const branch = svg(rail, 'path', { d:track, fill:'none', stroke:'#be791d', 'stroke-width':1.6, pathLength:1, 'stroke-dasharray':1 });
      forks.push({ y, branch });
      for (const point of points) lamp(point, y, .8);
    }
    walker = svg(rail, 'g', { class:'way-walker' });
    svg(walker, 'circle', { r:Math.min(16, gutter * .5 - .31 * Math.max(2, gutter - 14)), fill:'url(#lamp-glow)' });
    svg(walker, 'circle', { r:4.6, fill:'#fffde9', stroke:'#c2760a', 'stroke-width':1.8 });
    lamps.sort((a,b) => a.y-b.y);
    lit = 0;
    main.classList.add('way-live');
    return true;
  }

  // A skyline in six planes. Cache the distant valley and the near slope
  // separately so that the drifting layers need only two blits per frame.
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Beirut', hourCycle:'h23', hour:'2-digit' });
  function hour() {
    const h = Number(clock.format(new Date()));
    return h < 5 || h >= 20 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'evening';
  }
  const palettes = {
    dawn: '#6272a1 #e5adb0 #ffe4a8 #d19688 #b48087 #86667b #514c69 #323853 #20273f',
    day: '#367ba6 #a7d5de #ffeac1 #a5b5b3 #87a1a7 #617e8b #3f636f #294653 #172f38',
    evening: '#353965 #ac647e #ffba68 #bd7261 #96586a #654766 #46395c #2b2b4d #171a32',
    night: '#071129 #193963 #6687af #39537d #243e68 #1b3056 #122543 #0e1c35 #070f23'
  };
  const peaks = [
    [28,36,31,39,35,28,24,29,21,31,34,28,25,30,23,29,27],
    [30,37,43,46,44,48,41,38,34,41,39,31,33,26,30,27,23],
    [41,34,39,43,50,53,49,43,47,50,46,42,37,43,38,34,29],
    [33,41,48,52,55,62,58,56,51,54,59,54,50,46,41,49,45],
    [61,64,69,73,72,71,65,69,64,59,54,48,48,54,57,61,63],
    [49,57,67,68,76,81,82,80,76,73,74,70,64,61,56,52,45]
  ];
  let far, hill, path, chapel, scale, night, colors, phase, mist, quality;
  function paint(g, stops, x, y, radius) {
    const gradient = radius ? g.createRadialGradient(x,y,0,x,y,radius) : g.createLinearGradient(0,x,0,y);
    stops.forEach((c,i) => gradient.addColorStop(i/(stops.length-1),c));
    g.fillStyle = gradient;
    if (radius) g.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  function disc(g,x,y,r,color) {
    g.beginPath(); g.arc(x,y,r,0,Math.PI*2); g.fillStyle=color; g.fill();
  }
  function layer(w,h) {
    const el = document.createElement('canvas');
    el.width = w; el.height = h;
    return el.getContext('2d');
  }
  function landscape(ratio) {
    phase = hour();
    night = phase === 'night';
    colors = palettes[phase].split(' ');
    quality = ratio;
    view.width = width*ratio; view.height = height*ratio;
    let seed = 1830;
    function rand() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
    far = layer(view.width, view.height);
    hill = layer(view.width, view.height);
    far.scale(ratio,ratio); hill.scale(ratio,ratio);
    const w = width, h = height;
    paint(far,colors.slice(0,3),0,h*.43);
    far.fillRect(0,0,w,h);
    const sun = w*.26, horizon = h*(night ? .185 : phase === 'day' ? .21 : .34);
    if (night) {
      for (let i=0;i<w*.24;i++) disc(far,w*rand(),h*.38*rand(),.35+rand()**5*1.2,'#dbeaffba');
    }
    paint(far,night ? ['#d8edffb0','#85beff30','#8abfff00'] : ['#fffde3','#ffc66c77','#ffc66c00'],sun,horizon,h*.48);
    if (night) {
      const r = h*.036;
      far.beginPath();
      far.arc(sun,horizon,r,.25,4.48);
      far.bezierCurveTo(sun-r*.52,horizon-r*.31,sun+r*.09,horizon+r*.54,sun+Math.cos(.25)*r,horizon+Math.sin(.25)*r);
      far.fillStyle='#fffde5'; far.fill();
    } else disc(far,sun,horizon,h*.048,'#fffde5');
    for (let i=0;i<90;i++) {
      const x = rand()*w, y = (.12 + rand()*.29)*h;
      far.fillStyle = night ? '#abd4ff09' : '#ffefc62b';
      far.beginPath(); far.ellipse(x,y,rand()*w*.12,rand()*h*.008,-.035,0,7); far.fill();
    }
    function cedar(g,x,y,s,c) {
      g.save(); g.translate(x,y); g.scale(s,s);
      g.fillStyle=c;
      g.fillRect(-.025,-.75,.05,.81);
      for (let v=0;v<7;v++) {
        const a = .11+v*.052, b = -.94+v*.11;
        g.beginPath(); g.moveTo(-a,b); g.lineTo(-a*.46,b-.025);g.lineTo(0,b-.13);
        g.lineTo(a*.83,b-.04);g.lineTo(a*1.22,b-.06);g.lineTo(a*.72,b+.013);g.lineTo(0,b+.06);g.fill();
      }
      g.restore();
    }
    scale = Math.min(h*.18,w*.145);
    const cx = w*.72, cy = h*.48;
    chapel = [cx,cy];
    let shoulder;
    peaks.forEach((ridge,i) => {
      const g = i<4 ? far : hill, ink = colors[i+3];
      g.beginPath(); g.moveTo(0,h);
      const heights = [];
      for (let x=0;x<=Math.ceil(w);x++) {
        const t = x*16/w, j=Math.min(15,Math.floor(t));
        const z=x/h+i;
        const rough = Math.sin(51*z)*.57 + Math.sin(134*z)*.36 + Math.sin(221*z)*.23 + rand()*.68;
        let y=h*.01*(ridge[j]+(t-j)*(ridge[j+1]-ridge[j])+rough*1.4);
        if (i===4 && Math.abs(x-cx)<scale*.6) y=cy;
        heights.push(y);g.lineTo(x,y);
      }
      if (i===4) shoulder=heights;
      g.lineTo(w,h); g.closePath();
      paint(g,[ink,colors[Math.max(2,i+1)]],h*(.29+i*.064),h*(.58+i*.103));g.fill();
      g.save(); g.clip();
      for (let k=0;k<w/2;k++) {
        const x = Math.floor(rand()*w), y = heights[x], n = rand()*.115*h;
        g.beginPath();g.moveTo(x,y);g.lineTo(x+n*(x>sun ? -.64 : .58)*rand(),y+n);g.lineTo(x+rand()*15,y);
        g.fillStyle = x>sun && heights[x+4]<y ? (night ? '#c5daff09' : '#fff1b212') : '#0813260d'; g.fill();
      }
      g.restore();
      if (i>=3) for (let x=0;x<w;x+=3) {
        if (i===4 && Math.abs(x-cx)<scale*.66) continue;
        const s=rand()**3*scale*(i===5 ? .45 : .16)+2;
        if (s>scale*.17) cedar(g,x,heights[x]+1,s,ink);
        else disc(g,x,heights[x]+1,s*.33,ink);
      }
      if (i>=2 && i<5 && phase!=='day') for(let k=0;k<6;k++) {
        const base=Math.floor(rand()*w*.94);
        for(let a=0;a<9;a++) {
          const x=Math.floor(base+rand()*w*.055);
          disc(g,x,heights[x]+h*(.04+rand()*.024),.3+rand()*.85,'#ffd982bb');
        }
      }
    });
    // A stone chapel, its bell and a cedar on the shoulder of the ridge.
    const g=hill;
    for (const [offset,size] of [[.81,.93],[-.74,.55]]) {
      const x = Math.round(cx+scale*offset);
      cedar(g,x,shoulder[x]+2,scale*size,colors[8]);
    }
    g.save();g.translate(cx,cy);g.scale(scale/100,scale/100);
    const wall = night ? '#334362' : '#e5b784', shade=night?'#17243c':'#81565a', roof=night?'#111c33':'#873e35';
    g.fillStyle=shade;g.fillRect(-40,-30,91,34);
    g.fillStyle=wall;g.fillRect(-43,-33,43,35);
    g.fill(new Path2D('M-43,-31L-22,-51L0,-31Z'));
    g.fillStyle=roof;g.fill(new Path2D('M-49,-30L-22,-54H31L56,-31H0L-22,-48Z'));
    g.fillStyle=wall;g.fillRect(15,-69,15,70);
    g.fillStyle=shade;g.fillRect(30,-69,12,70);
    g.fillStyle=roof;g.fill(new Path2D('M11,-67L27,-84L46,-67Z'));
    g.fillStyle=colors[8];g.fillRect(26,-96,2,16);g.fillRect(21,-92,12,2);
    g.fillRect(20,-62,6,12);g.fillRect(5,-22,5,11);g.fillRect(38,-22,5,11);
    g.fill(new Path2D('M-30,1V-14A8,8,0,0,1,-14,-14V1Z'));g.restore();
    mist=layer(420,80);
    mist.scale(1,.19);
    paint(mist,['#fff9e9bb','#fff6e058','#fffcf000'],210,210,210);
    // Sample each switchback by distance, so the light walks at an even pace.
    path=[];
    let last=0;
    function curve(a,b,c,d) {
      const [x,y]=path.at(-1);
      for(let j=1;j<=80;j++){
        const t=j/80,u=1-t;
        const X=u*u*x+2*t*u*a+t*t*c,Y=u*u*y+2*t*u*b+t*t*d;
        const prev=path.at(-1);
        last+=Math.hypot(X-prev[0],Y-prev[1]);path.push([X,Y,last]);
      }
    }
    path.push([side(length),0,0]);
    curve(side(length),h*.93,w*.29,h*.93);
    curve(w*.85,h*.9,w*.52,h*.805);
    curve(w*.29,h*.735,w*.59,h*.69);
    curve(w*.84,h*.654,w*.635,h*.604);
    curve(w*.51,h*.575,cx-scale*.22,cy);
    view.dataset.hour=phase;
    view.removeAttribute('data-drawn');
  }

  function draw(t) {
    const w = width, h = height, g = ctx;
    g.save();
    g.scale(view.width/w, view.height/h);
    g.drawImage(far.canvas,0,0,w,h);
    for(let i=0;i<6;i++) {
      g.globalAlpha=night ? .37 : .68;
      const distance=i%2 ? .19 : -.14;
      g.drawImage(mist.canvas,w*(-.45+i*.27+distance*ease(t)),h*(.443+(i%3)*.05),w*.88,h*.15);
    }
    g.globalAlpha=1;
    g.drawImage(hill.canvas,0,0,w,h);
    const walk=1-(1-clamp(t/.8))**1.42;
    const end=walk*path.at(-1)[2];
    let x,y;
    g.beginPath();
    for(const pt of path) {
      if(pt[2]>end) break;
      [x,y]=pt; g.lineTo(x,y);
    }
    g.lineCap='round';g.lineJoin='round';
    for(const [size,c] of [[10,'#ffb33818'],[5,'#f8911380'],[2.4,'#ffbf35'],[1.2,'#fffad0']]) {
      g.lineWidth=size; g.strokeStyle=c; g.stroke();
    }
    const lit=ease(clamp((t-.77)*5));
    if (lit<1) {
      paint(g,['#ffffd9','#ffab235d','#ffad2200'],x,y,24);
      disc(g,x,y,3.8,'#fffee7');
    }
    if(lit) {
      const [a,b]=chapel;
      g.globalAlpha=lit;
      paint(g,['#fff29b','#ffab235d','#ffad2200'],a-.22*scale,b-.11*scale,.65*scale);
      g.translate(a,b);g.scale(scale/100,scale/100);
      g.fillStyle='#fffbce'; g.fill(new Path2D('M-30,0V-14A8,8,0,0,1,-14,-14V0Z'));
      g.fillRect(5,-22,5,11);g.fillRect(38,-22,5,11);
    }
    g.restore();
    view.toggleAttribute('data-arrived',t===1);
    view.setAttribute('data-drawn','');
  }

  let frame = 0, last = 0, age = 0, changed = true, seen = false, finished = false;
  let pace = [], trial = 0, timer = 0, lost = false;
  const detail = () => Math.min(devicePixelRatio, width < 760 ? 1.6 : 1.25);
  function cancel() {
    cancelAnimationFrame(frame); frame=last=0;
    clearTimeout(timer);timer=0;
  }
  function wake() {
    if (!frame && !blocked() && !lost) frame=requestAnimationFrame(step);
  }
  function update() { changed=true; wake(); }
  function step(now) {
    frame=0;
    if (blocked() || lost) return;
    if (last && now-last<33) { wake(); return; }
    const dt = last ? Math.min(85,now-last) : 34;
    const calm = still();
    if (changed) {
      if (!measure()) return;
      changed=false;
      phase=null;
    }
    main.classList.toggle('way-moving',!calm);
    const distance=scrollY-start;
    const target=clamp(Math.max(distance+innerHeight*.76,(distance+innerHeight)*.78)/length)*length;
    const visible=distance<length && distance+innerHeight>0;
    if (calm || (seen && rect(view).top<=innerHeight*.76)) head=length;
    else if (visible) {
      head += (target-head)*(1-Math.exp(-dt/155));
      if (Math.abs(head-target)<.55) head=target;
    }
    if (calm || visible || seen) {
      line.setAttribute('height',head);
      walker.setAttribute('transform',`translate(${side(head)} ${head})`);
      walker.setAttribute('opacity',head<1 || head>=length ? 0 : 1);
      furthest=Math.max(furthest,head);
      while (lit<lamps.length && lamps[lit].y<=furthest) lamps[lit++].light.setAttribute('opacity',1);
      for (const { y,branch } of forks) branch.setAttribute('stroke-dashoffset',1-clamp((furthest-y+32)/32));
    }
    let more=!calm && visible && head!==target && head!==length;
    if (seen) {
      if (!phase || phase!==hour() || (calm && quality<detail())) {
        landscape(detail()); finished=false;
      }
      if (!finished && (calm || head>=length || !view.hasAttribute('data-drawn'))) {
        if (!calm && head>=length) age=Math.min(4800,age+dt);
        const t=calm ? 1 : age/4800;
        if (!calm && t<1 && dt>0 && last) {
          // A slow frame gets one trial at fewer pixels. A capped display
          // that gains nothing gets the sharp image back.
          pace.push(dt);
          if (pace.length===10) {
            const avg=pace.reduce((a,b)=>a+b)/10;
            if (!trial && avg>48) { trial=avg; landscape(detail()*.68); }
            else if (trial>0) {
              if (avg>trial*.86) landscape(detail());
              trial=-1;
            }
            pace=[];
          }
        }
        if (t===1 && quality<detail()) landscape(detail());
        draw(t);
        finished=t===1;
        if (head>=length && !finished) more=true;
      }
      if (!timer) {
        const date=new Date();
        timer=setTimeout(() => { timer=0; wake(); },3600000-date.getMinutes()*60000-date.getSeconds()*1000);
      }
    }
    last=more ? now : 0;
    if (more) wake();
  }
  function sync() {
    cancel();
    finished=false;
    if (print.matches) return;
    if (!still()) { furthest=head=lit=0;changed=true; }
    wake();
  }
  const observer=new IntersectionObserver(entries => {
    seen=entries.at(-1).isIntersecting;
    if (!seen) { clearTimeout(timer);timer=0; }
    wake();
  });
  observer.observe(view);
  const sizes=new ResizeObserver(update);
  for(const el of [main,view,hero,...stations,...cards]) sizes.observe(el);
  addEventListener('scroll',()=>{if(!still()) wake();},{passive:true});
  addEventListener('resize',update);
  addEventListener('pagehide',cancel);
  addEventListener('pageshow',update);
  document.addEventListener('visibilitychange',()=>blocked()?cancel():wake());
  new MutationObserver(()=>blocked()?cancel():wake()).observe(root,{attributes:true,attributeFilter:['class']});
  motion.addEventListener('change',sync);
  print.addEventListener('change',sync);
  view.addEventListener('contextlost',()=>{lost=true;cancel();main.classList.remove('way-live','way-moving');rail.style.display='none';});
  view.addEventListener('contextrestored',()=>{lost=false;rail.style.display='';update();});
  update();
})();
