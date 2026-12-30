// Only the shelf decorates its pictures. A book is still the original
// stretched link. Even the last, wide turn never holds up navigation.
(() => {
  const shelf = document.querySelector('body.is-story-shelf>main');
  if (!shelf || !window.scMotion) return;
  const root = document.documentElement;
  const motion = window.scMotion(), print = matchMedia('print');
  const still = () => motion.matches || print.matches || !window.WebGL2RenderingContext;
  const hidden = () => document.hidden || root.classList.contains('sc-menu-open');
  const clamp = v => Math.max(0, Math.min(1,v));
  const smooth = v => v*v*(3-2*v);
  function svg(parent, name, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const key in attrs) el.setAttribute(key, attrs[key]);
    parent.append(el);
    return el;
  }
  function piece(parent,d,fill) { return svg(parent,'path',{d,fill}); }
  function halo(defs,id,center,rim) {
    const gradient = svg(defs,'radialGradient',{id});
    svg(gradient,'stop',{'stop-color':center});
    svg(gradient,'stop',{offset:1,'stop-color':rim,'stop-opacity':0});
    return 'url(#'+id+')';
  }
  const sky = svg(shelf.querySelector('.hero'),'svg',{'aria-hidden':true, class:'shelf-flight'});
  const defs = svg(sky,'defs',{});
  const dawn = svg(sky,'g',{});
  svg(dawn,'circle',{r:122, fill:halo(defs,'shelf-dawn','#fff','#ffbb38')});
  svg(dawn,'circle',{r:33, fill:'#fffbd6'});
  for (let i=0; i<15; i++) {
    piece(dawn,'M-1,40L0,61L1,40Z','#fff8c2').setAttribute('transform',`rotate(${24*i})`);
  }
  const clouds = [0,1,2,3].map(() => piece(sky,
    'M0,0Q8,-9,27,-9Q43,-30,70,-21Q93,-50,119,-18Q145,-23,151,-9Q177,-9,187,0Z','#fff9e7ac'));
  const birds = [['#bd5120','#ffac44'],['#227282','#78c4bb'],['#a64133','#f07747']].map(([ink,fold]) => {
    const bird = svg(sky,'g',{class:'paper-bird'});
    const back = svg(bird,'g',{});
    piece(back,'M-18,-9L16,-59L9,-14Z',fold);
    piece(back,'M-18,-9L7,-35L9,-14Z',ink);
    piece(bird,'M-17,-10L-55,-31L-25,-4L-5,0Z',fold);
    piece(bird,'M-55,-31L-22,-9L-14,-10Z','#fff7d6');
    piece(bird,'M-27,-16L-10,0L9,0L23,-13Z',ink);
    piece(bird,'M-25,-15L-7,-4L18,-13Z',fold);
    piece(bird,'M7,0L27,-35L35,-34L21,-11Z',fold);
    piece(bird,'M7,0L26,-34L19,-11Z','#fff1b4');
    piece(bird,'M27,-35L37,-35L46,-26L33,-30Z',ink);
    const wing = svg(bird,'g',{});
    piece(wing,'M-8,-3L-37,-61L12,-15Z','#fffef2');
    piece(wing,'M-8,-3L-37,-61L-6,-21Z','#ffe4a3');
    piece(wing,'M-8,-3L-6,-21L12,-15Z',fold);
    piece(wing,'M-6,-21L-37,-61L12,-15Z','#fff8df');
    return {bird,back,wing};
  });
  let w=0,h=0,age=0, skyVisible=false;
  function fly(time) {
    const unit = Math.min(w/465,h/115);
    const t = smooth(time);
    dawn.setAttribute('transform',`translate(${w*.57} ${h*(.95-t*.48)}) scale(${h/120})`);
    clouds.forEach((cloud,i) => {
      const x=w*([.005,.27,.53,.72][i]+t*.024);
      cloud.setAttribute('transform',`translate(${x} ${h*(.63+i%2*.22)}) scale(${Math.min(w/740,unit)*[.98,.67,.85,.98][i]})`);
    });
    birds.forEach(({bird,wing,back},i) => {
      const v=clamp((time-.048*i)/.90), u=smooth(v);
      const s = unit*[.72,1.04,.8][i], a=Math.sin(2*Math.PI*v);
      const x = w*(.105+i*.242+.236*u+.064*a);
      const lift=(1-u)*(.21+.25*Math.sin(Math.PI*v)**2+.035*a);
      const y=h*(1-lift)-1;
      const bank = Math.sin(v*5*Math.PI)*(1-u);
      bird.setAttribute('transform',`translate(${x} ${y}) rotate(${bank*11}) scale(${s})`);
      const beat = Math.sin(v*Math.PI*9+i)*Math.sin(Math.PI*v);
      back.setAttribute('transform',`translate(0,-12),scale(1,${.76-beat*.57}) translate(0 12)`);
      wing.setAttribute('transform',`translate(-7,-10),skewX(${beat*23}) scale(1 ${.74+beat*.66}) translate(7 10)`);
    });
  }

  // Mount only when the picture is in sight. The paper catches light at
  // the fore edge, where five bits of gold rise as the cover swings clear.
  function decorate(book) {
    const light = book.light = svg(book.picture,'svg',{class:'book-light','aria-hidden':true,viewBox:'0 0 200 150',preserveAspectRatio:'none'});
    const fill = halo(svg(light,'defs',{}),'book-sun-'+book.id,'#fffef3','#ffbe1d');
    svg(light,'ellipse',{cx:138,cy:80,rx:70,ry:87,fill});
    book.stars = [0,1,2,3,4].map(i=>{
      const star = svg(light,'g',{});
      piece(star,'M0,-10Q1,-1,7,0Q1,1,0,10Q-1,1,-7,0Q-1,-1,0,-10','#c27314');
      piece(star,'M0,-8Q1,-1,5,0Q1,1,0,8Q-1,1,-5,0Q-1,-1,0,-8','#fffde3');
      return star;
    });
  }
  function turn(book, angle) {
    if (book.angle===angle) return;
    if (!book.light && angle) decorate(book);
    if ((book.angle>0) !== (angle>0)) book.picture.classList.toggle('book-open', angle>0);
    book.angle=angle;
    if (!angle) book.picture.style.removeProperty('--open');
    else book.picture.style.setProperty('--open',angle.toFixed(2)+'deg');
    if (!book.light) return;
    book.light.style.opacity=clamp(angle/25);
    if (angle) book.stars.forEach((star,i)=>{
      const t = angle/80;
      const x = 191-(i%3)*5-clamp((t-.4)*3)*(i%2 ? 24 : 9);
      const y = 119-i*18-28*t;
      star.setAttribute('transform',`translate(${x} ${y}) scale(${(.45+i%3*.18)*clamp(t*3)})`);
    });
  }
  let frame=0, last=0, current=null, next=0;
  const visible = new Set(), boards=new Map(), books=new Map();
  function wake() {
    if (!frame && !hidden() && !still()) frame=requestAnimationFrame(step);
  }
  function cancel() { cancelAnimationFrame(frame);frame=last=0; }
  function step(now) {
    frame=0;
    if (hidden() || still()) return;
    if (last && now-last<33) { wake(); return; }
    const dt=last?Math.min(85,now-last):34;
    let more=false;
    if (skyVisible && age<4700) {
      age=Math.min(age+dt,4700);fly(age/4700);more=age<4700;
    }
    for (const [board,t] of boards) {
      const progress=clamp((t+dt)/4600);
      board.style.setProperty('--sun', (9+smooth(progress)*82)+'%');
      if (progress===1) boards.delete(board);
      else { boards.set(board,t+dt);more=true; }
    }
    const held=[...visible].some(b=>b.press||b.hover||b.focus);
    if (!current && !held && ![...visible].some(b=>b.angle)) {
      // DOM order follows the reading direction even on Arabic shelves.
      current=[...visible].filter(b=>!b.done).sort((a,b)=>a.id-b.id)[0];
      next=0;
    }
    for (const book of visible) {
      let target=book.press ? 78 : book.hover||book.focus ? 54 : 0;
      if (current===book && !held) {
        next+=dt;
        turn(book, next>=1100 ? 0 : 39*Math.sin(Math.PI*next/1100)**1.45);
        if (next>=1100) { book.done=true;current=null; }
        more=true;
      } else {
        if (current===book) { current=null;book.done=true; }
        if (target) book.done=true;
        if (book.angle!==target) {
          const delta=target-book.angle;
          turn(book, Math.abs(delta)<.4 ? target : book.angle+delta*(1-Math.exp(-dt/92)));
          more=true;
        }
      }
    }
    last=more?now:0;
    if (more) wake();
  }
  function close(book) {
    if (book===current) current=null;
    book.press=book.hover=book.focus=false;
    turn(book,0);
  }
  function observe(entries) {
    for (const {target,intersectionRatio,isIntersecting} of entries) {
      const book=books.get(target);
      if (target===sky) skyVisible=isIntersecting;
      else if (!book) {
        if (isIntersecting && !target.style.getPropertyValue('--sun')) boards.set(target,0);
        else if (!isIntersecting) { boards.delete(target);target.style.removeProperty('--sun'); }
      } else if (isIntersecting && intersectionRatio>=.16) {
        visible.add(book);
        book.focus=book.link.matches(':focus-visible');
      } else {
        visible.delete(book);
        close(book);
      }
    }
    wake();
  }
  const observer=new IntersectionObserver(observe,{threshold:[0,.16]});
  observer.observe(sky);
  shelf.querySelectorAll('.shelf-section').forEach(section=>{
    const board=document.createElement('span');
    board.setAttribute('aria-hidden','true');
    board.className='shelf-glint';
    section.append(board);
    observer.observe(board);
  });
  shelf.querySelectorAll('.promo-card>picture').forEach((picture,id)=>{
    const card=picture.closest('.promo-card'),link=card.querySelector('.promo-link');
    const book={id,picture,link,angle:0};
    books.set(picture,book);
    observer.observe(picture);
    function press() {
      if (hidden() || still() || !visible.has(book)) return;
      book.press=book.done=true;
      turn(book,78);
      wake();
    }
    function release() { book.press=false;wake(); }
    card.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch') { book.hover=true;wake(); }});
    card.addEventListener('pointerleave',()=>{book.hover=false;release();});
    card.addEventListener('pointerdown',e=>{if(e.button===0)press();});
    card.addEventListener('pointerup',release);
    card.addEventListener('pointercancel',release);
    link.addEventListener('focus',()=>{book.focus=link.matches(':focus-visible');wake();});
    link.addEventListener('blur',()=>{book.focus=false;release();});
    link.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='enter')press();});
    link.addEventListener('keyup',release);
  });
  function size() {
    w=sky.clientWidth; h=sky.clientHeight;
    fly(still()?1:age/4700);
  }
  function sync() {
    cancel();
    if (still()) {
      visible.forEach(close);
      shelf.querySelectorAll('.shelf-glint').forEach(b=>b.style.removeProperty('--sun'));
    } else {
      for (const book of visible) {
        book.focus=book.link.matches(':focus-visible');
        book.hover=matchMedia('(hover:hover)').matches && book.picture.closest('.promo-card').matches(':hover');
      }
    }
    size();
    wake();
  }
  new ResizeObserver(size).observe(sky);
  new MutationObserver(()=>hidden()?cancel():wake()).observe(root,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',()=>hidden()?cancel():wake());
  addEventListener('pagehide',()=>{cancel();visible.forEach(close);});
  addEventListener('pageshow',sync);
  motion.addEventListener('change',sync);
  print.addEventListener('change',sync);
  sync();
})();
