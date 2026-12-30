/* The way of light on the travel pages and its arrival in the valley of Qadisha.
   Source of /way.js: node scripts/build-way.mjs. That script also brings in the path (media/travel/way-points.json) and draws
   way-still.webp. Edit this file, never the result.

   The pictures in media/travel come out of one 3D scene, built from the measured heights of the valley:
     qadisha-<wide|tall>-<dawn|day|evening|night>.webp   the picture, all lanterns and the chapel dark
     qadisha-<wide|tall>-data.webp                       three grey fields under each other, half as large:
         distance (0 = 80 m, 1 = sky, log(d/80)/log(500)), light of the lanterns and of the chapel (square root), and when it is lit
   They are a true landscape and are never mirrored. */
(() => {
  // A pilgrim's lamp. Only the margin and the spaces reserved above the cards
  // belong to the way. All the distances are in the reader's direction.
  const main = document.querySelector('.travel-page>main');
  if (!main || !window.scMotion) return;
  const root = document.documentElement, rtl = root.dir === 'rtl';
  const rail = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const view = document.createElement('canvas');
  const motion = window.scMotion(), print = matchMedia('print'), colors = matchMedia('(forced-colors:active)');
  const blocked = () => document.hidden || print.matches || root.classList.contains('sc-menu-open');
  for (const el of [rail, view]) {
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('class', 'way-art ' + (el === rail ? 'way-path' : 'way-view'));
  }
  main.append(view);
  function svg(parent, tag, attrs) {
    const node = document.createElementNS(rail.namespaceURI, tag);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    parent.append(node);
    return node;
  }
  const { min, max, round, sin, exp, abs } = Math;
  const clamp = n => max(0, min(1, n));
  const ease = n => n * n * (3 - 2 * n);
  const rect = node => node.getBoundingClientRect();
  const elements = q => [...main.querySelectorAll(q)];
  const hero = main.querySelector('.travel-hero-image,.hero-figure');
  const stations = elements('.travel-directory h2,main > .section > h2,.travel-chapters,.travel-intro');
  const cards = elements('.travel-place');
  let width, height, start, length, gutter, line, walker, lamps, forks, glare;
  let head = 0, furthest = 0, lit = 0;
  function side(y) {
    return gutter * .5 + max(2, gutter - 14) * (.19 * sin(y / 79) + .12 * sin(y / 37));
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
    gutter = min(120, ...stations.map(e => edge(rect(e))), ...cards.map(e => edge(rect(e.parentNode))));
    gutter = max(14, gutter - 3);
    rail.style.top = (top - frame.top) + 'px';
    rail.setAttribute('height', length);
    rail.replaceChildren();
    // It joins the page where it belongs. An element that is moved later counts as a page that jumps.
    if (!rail.parentNode) view.before(rail);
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
    // The line ends in the cloud at the foot of the page.
    function trace(parent, id, color, thick, a = 1) {
      const paint = svg(defs, 'linearGradient', { id, gradientUnits:'userSpaceOnUse', x2:0, y1:length - 110, y2:length - 8 });
      svg(paint, 'stop', { 'stop-color':color, 'stop-opacity':a });
      svg(paint, 'stop', { offset:1, 'stop-color':color, 'stop-opacity':0 });
      svg(parent, 'path', { d, fill:'none', stroke:`url(#${id})`, 'stroke-width':thick });
    }
    trace(rail, 'way-dim', '#a98a55', 1, .32);
    const gold = svg(rail, 'g', { 'clip-path':'url(#way-cut)' });
    trace(gold, 'way-dark', '#aa6317', 2.4);
    trace(gold, 'way-gold', '#ffda63', 1.1);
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
      const box = rect(station), y = box.top - top + min(50, box.height / 2);
      const x = side(y);
      if (y > 8) lamp(x, y, min(1.25, x / 14, (gutter - x) / 14));
    }
    // A row has a dedicated 26px strip, including on a one-column shelf.
    const rows = new Map();
    for (const card of cards) {
      const r = rect(card.parentNode), y = round(r.top - top - 14);
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(edge(r) + min(38, r.width * .22));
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
    glare = min(16, gutter * .5 - .31 * max(2, gutter - 14));
    svg(walker, 'circle', { r:glare, fill:'url(#lamp-glow)' });
    svg(walker, 'circle', { r:4.6, fill:'#fffde9', stroke:'#c2760a', 'stroke-width':1.8 });
    lamps.sort((a,b) => a.y-b.y);
    lit = 0;
    main.classList.add('way-live');
    return true;
  }

  // THE ARRIVAL. Size of the pictures, their lens (half a width over the tangent), and where the horizon lies.
  const LENS = { wide:[1920, 860, 1.3737, .585], tall:[1000, 1180, 2.1657, .5] };
  // Mist in the gorge and how much of it; cloud beside the valley, and the light of the lanterns; cloud beside the page, and stars.
  // The colors stand here as one sees them. build-way.mjs turns them into light.
  const HOURS = {
    dawn:['#f0c79a', .6, '#dda983', .6, '#f3d9b6', 0],
    day:['#dfe6ea', .3, '#c6d1d9', .6, '#f1ebe0', 0],
    evening:['#a99bb4', .55, '#a68fa6', .9, '#ecc8b2', 0],
    night:['#5f7396', .6, '#56617f', 1, '#a5a9b4', 1]
  };
  // Seconds: down through the cloud, up the path, and until the chapel is bright.
  const FLY = 2.3, CLIMB = 4.2, GLOW = 1.1, END = FLY + CLIMB + GLOW;
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Beirut', hourCycle:'h23', hour:'2-digit' });
  function hour() {
    const h = Number(clock.format(new Date()));
    return h < 5 || h >= 20 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'evening';
  }

  const SCENE = `#version 300 es
precision highp float;precision highp sampler2D;
in vec2 s;out vec4 o;
uniform sampler2D uA,uB,uD,uN;
uniform vec4 uAll[9]; // Everything the script tells. build-way.mjs knows the names: uFit, uLens, uLamp, uGlow and so on.
float rise(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
// uN: two cloud fields without any direction, and white grain.
vec2 soft(vec2 p){return textureLod(uN,p,0.).rg-.5;}
vec2 white(vec2 p){return texelFetch(uN,ivec2(p)&255,0).ba;}
float cloud(vec2 p){return soft(p*.2).r+.42*soft(p*.67).g+.2*soft(p*1.9).r;}
vec3 photo(vec2 u,float lod){vec3 a=textureLod(uA,u,lod).rgb;if(uMix>0.)a=mix(a,textureLod(uB,u,lod).rgb,uMix);return pow(a,vec3(2.2));}
// What the lanterns add, measured on pictures that the 3D scene has lit itself (evening and night, 120,000 points): the square of
// the field, orange where it is weak, pale where it is strong.
vec3 fire(float l){return l*vec3(.72,.31+.13*l,.08+.17*l)/(1.+.25*l);}
// Light in the air. Its turn is the turn of the lanterns that shine there, by their strength.
float glow(vec4 h){float l=max(0.,h.g-.07);return l*l*rise(-.01,.03,uGo-h.b/max(h.g,.004));}
void main(){
  vec2 v=vec2(s.x,1.-s.y),p=v*uBox,u=uFit.xy+v*uFit.zw;
  // uD: distance, light, light by turn, turn (upper half; 0 = not the hill). Far things follow the page more slowly than the hill,
  // but nothing of the hill may be seen twice.
  vec4 D=textureLod(uD,u,0.);
  float near=rise(.33,.27,D.r),turn=2.*D.a/max(near,.3)-1.;
  vec2 q=u-vec2(0.,uFar*rise(.3,.9,D.r));
  if(textureLod(uD,q,1.6).a>.01)q=u;
  float e=textureLod(uD,q,0.).r;
  vec3 here=photo(u,uLod),c=mix(photo(q,uLod),here,near),blur=photo(u,6.5);
  float far=80.*pow(500.,mix(e,D.r,near));
  // Stars, each in its own cell of the sky.
  vec2 g=p/13.,i=floor(g);
  vec4 r=vec4(white(i),white(i+77.));
  vec2 z=g-i-.5-(r.xy-.5)*.7;
  c+=uStars*step(.985,e)*pow(r.z,16.)*4.*exp(-dot(z,z)*260.)*(.6+.6*sin(uT*(2.+5.*r.w)+r.x*40.))*vec3(.8,.9,1.);
  // Mist on three planes in the gorge, each in front of whatever is farther. In metres, so it lies as deep as it is far.
  vec2 ray=vec2(u.x-.5,(uLens.w-u.y)*uLens.y/uLens.x)/uLens.z;
  vec3 air=mix(blur,uAir,.62);
  if(near<1.)for(int n=0;n<3;n++){
    float b=pow(.47,float(n)),d=5200.*b,k=640.*b,top=245.*b-60.; // Farthest first: distance, size of a cloud, height of the bank.
    vec2 m=ray*d,w=vec2(m.x+uT*d*(.009+.002*float(n)),m.y*2.3)/k+float(n)*9.3;
    w+=soft(w*.16+uT*.012)*.8;
    w.y+=uT*.05;
    float f=soft(w*.2).r+.27*soft(w*.71).g;
    c=mix(c,air*(.9+.5*f),uMist*rise(-.14,.3,f+.32*rise(top,top-k*.55,m.y))*rise(top+k*.35,top-k*.35,m.y)*rise(d*.8,d*1.3,far));
  }
  // The light of a lantern lies on stones and grass when its turn has come, and glows in the air around it.
  // The field is half as fine as the picture. What is missing comes from the grain of the picture itself.
  float wide=mix(.16,.03,rise(0.,.45,D.g)),pane=rise(.86,1.,D.g),fine=dot(here,vec3(1.))/dot(photo(u,uLod+1.7)+.0004,vec3(1.));
  // The panes of the lanterns are dark glass in the dark picture and white in the light, also by day, when the sun is stronger than
  // all the rest. The windows of the chapel (turn 1) are paler then.
  float l=(D.g*D.g*uLight*clamp(fine,.55,1.8)+pane*rise(1.1,.6,fine)*2.*max(uLight,rise(1.,.97,turn)))*rise(turn-wide*.3,turn+wide,uGo)*(1.+.3*soft(vec2(turn*9.,uT*.3)).r);
  vec4 b=textureLod(uD,u,1.6),h=vec4(0.);
  for(int n=0;n<4;n++)h+=.25*textureLod(uD,u+(vec2(n&1,n>>1)-.5)*16./uLens.xy,3.);
  float halo=glow(h);
  l+=(glow(b)*.12+halo*.3)*uLight;
  c+=fire(l)*(1.-c);
  // The walking lamp and the ground under it. uGlow: strength, ring of the margin, ground.
  vec2 d=p-uLamp.xy,t=d*vec2(1.,2.7)/uLamp.z;
  float a=length(d),x=a/uLamp.z,y=a/uLamp.w;
  c+=fire(uGlow.x*(1.-uGlow.y)*(1.1*exp(-x*x/9.)+.2*exp(-y*y/1.6)+.8*near*uGlow.z*exp(-dot(t,t)/60.)))*(1.-c);
  // The page above ends as a bank of cloud, the page below begins as low mist. k: 0 = open air, 1 and more = paper.
  // In the middle of the picture there is neither, unless the cloud is still opening.
  float k=-2.,A=1.;
  if(v.y<.4||v.y>.8||uOpen>0.){
    float R=min(uBox.x*.62,uBox.y*.55),low=step(.5,v.y);
    t=mix(vec2(p.x+uT*10.,p.y*1.3),vec2(p.x*.5-uT*6.,p.y*1.5),low)/R*1.7;
    t+=soft(t*.12+uT*.004)*.6;
    float f=cloud(t),shade=1.+(f-cloud(t+vec2(.02,-.12)))*.9*rise(0.,.1,abs(v.y-.5));
    k=max(k,mix((.235-v.y)/.13+f*2.2*rise(0.,.17,v.y)*rise(.5,.3,v.y),(v.y-.9)/.052+f*2.4*rise(.99,.92,v.y)-halo*.4,low))
      +uOpen*(8.+9.*soft(p/R*.25).r); // While it opens, the cloud parts in many places.
    // What hangs low has the light of the valley, what is high the light of the page.
    float page=max(max(rise(.28,.09,v.y),rise(.9,.96,v.y)),rise(0.,.2,uOpen));
    c=mix(c,mix(mix(blur,uBank,.65),uPage,rise(.2,.9,k)*mix(.45,1.,page))*shade+halo*uLight*vec3(.5,.31,.15),rise(-.25,.6,k)); // Mist is white: it shows the light as it is, not as the ground does.
    A=1.-rise(.5,1.6,k)*page;
  }
  // One fine grain over everything, as in a photograph. It ties the computed cloud to the landscape, and the sky gets no bands.
  o=vec4((pow(clamp(c,0.,1.),vec3(1./2.2))+(white(gl_FragCoord.xy).x-.5)*.03)*A,A);
  // The lamp over everything. Over cloud and paper its halo is amber, as in the margin.
  vec4 L=vec4(mix(vec3(1.,.98,.74),vec3(.98,.69,.1),rise(0.,.4,y)),rise(1.15,0.,y)*max(uGlow.y,rise(.3,.8,k)));
  L=mix(L,vec4(.76,.46,.04,1.),rise(1.25,1.12,x)*uGlow.y);
  L=mix(L,vec4(1.,.985,.88,1.),rise(1.06,.72,x));
  L.a*=uGlow.x;
  o=vec4(L.rgb*L.a+o.rgb*(1.-L.a),L.a+o.a*(1.-L.a));
}`;
  // Before the first picture this makes the two lasting textures: the three grey fields become uD, and out of a small square of
  // grain come four hundred waves that add up to clouds.
  const KIT = `#version 300 es
precision highp float;precision highp sampler2D;
in vec2 s;out vec4 o;
uniform sampler2D uD;
float strip(float k){return textureLod(uD,vec2(s.x,(clamp(s.y,.003,.997)+k)/3.),0.).r;}
void main(){
  float deep=strip(0.),hill=step(deep,.31),light=strip(1.)*hill,turn=strip(2.); // Lanterns do not reach the valley.
  o=vec4(deep,light,light*turn,hill*(.5+turn*.5));
  if(textureSize(uD,0).x<65){
    vec2 m=vec2(0.);
    for(int n=0;n<400;n++){
      vec4 r=texelFetch(uD,ivec2(n&63,n>>6),0);
      float k=exp2(1.+5.6*r.x),a=6.2832*r.y;
      a=6.2832*(dot(round(k*vec2(cos(a),sin(a))),s)+r.z);
      m+=vec2(cos(a),sin(a))/k;
    }
    ivec2 a=ivec2(gl_FragCoord.xy);
    o=vec4(.5+m*.055,texelFetch(uD,(a+a.yx/64*23)&63,0).zw); // Every tile of the grain begins at another place.
  }
}`;

  let card, shape, phase, before, wanted, turn = 0, way = [], first = 0, fit;
  // The finished still picture of the style sheet: without a graphics card, with Save-Data, in the colors of the system.
  function plain() {
    const gl = card?.gl;
    card = shape = phase = wanted = null;
    view.removeAttribute('data-drawn');
    view.style.visibility = 'hidden';
    main.classList.remove('way-drawn');
    main.classList.add('way-still');
    if (gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    wake();
  }
  function texture(slot, wrap, ...image) {
    const { gl } = card, made = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texImage2D(gl.TEXTURE_2D, 0, ...image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (image.at(-1)) gl.generateMipmap(gl.TEXTURE_2D);
    return made;
  }
  // Draws one of the two lasting textures in place of the raw one.
  function into(slot, wrap, w, h, raw) {
    const { gl } = card, room = gl.createFramebuffer(), made = texture(4, wrap, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, room);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0);
    gl.viewport(0, 0, w, h);
    gl.useProgram(card.kit);
    gl.uniform1i(gl.getUniformLocation(card.kit, 'uD'), slot);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(card.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(room);
    gl.deleteTexture(raw);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, made);
    return made;
  }
  async function begin() {
    if (card) return;
    if (navigator.connection?.saveData || colors.matches) return plain();
    let gl;
    try {
      gl = view.getContext('webgl2', { antialias:false, depth:false, failIfMajorPerformanceCaveat:true, powerPreference:'low-power' });
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) return plain();
    } catch { return plain(); }
    // Ask for the extension before the first program, and never for an answer that is not ready.
    const mine = card = { gl }, ext = gl.getExtension('KHR_parallel_shader_compile'), make = picture => {
      const program = gl.createProgram();
      for (const [type, text] of [[gl.VERTEX_SHADER, `#version 300 es
out vec2 s;void main(){s=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(s*2.-1.,0,1);}`], [gl.FRAGMENT_SHADER, picture]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      return program;
    }, program = mine.program = make(SCENE), kit = mine.kit = make(KIT);
    gl.flush();
    dress();
    // Firefox cannot say whether a program is ready. It gets time for it. The others are asked for ten seconds at most.
    let asks = 500;
    do {
      await new Promise(go => setTimeout(go, ext ? 20 : 600));
      if (mine !== card || gl.isContextLost()) return;
    } while (ext && asks-- && ![program, kit].every(one => gl.getProgramParameter(one, ext.COMPLETION_STATUS_KHR)));
    if (![program, kit].every(one => gl.getProgramParameter(one, gl.LINK_STATUS))) return plain();
    gl.useProgram(program);
    ['uA','uB','uD','uN'].forEach((name, i) => gl.uniform1i(gl.getUniformLocation(program, name), i));
    mine.all = gl.getUniformLocation(program, 'uAll');
    let seed = 1830;
    const grain = texture(3, gl.REPEAT, gl.RGBA, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(16384).map(() => (seed = seed * 16807 % 2147483647) >> 9));
    into(3, gl.REPEAT, 256, 256, grain);
    mine.ready = true;
    wake();
  }
  const load = async name => {
    const image = new Image();
    image.src = `/media/travel/qadisha-${name}.webp`;
    await image.decode();
    return image;
  };
  // One picture and one file of fields, for this hour and this window. A new hour fades in, a turned window changes at once.
  async function dress() {
    if (!card || !width) return;
    const mine = card, k = width / height < 1.3 ? 'tall' : 'wide', h = hour(), want = k + '-' + h;
    if (want === wanted) return;
    wanted = want;
    const me = ++turn;
    try {
      const [picture, fields] = await Promise.all([load(want), k === shape ? null : load(k + '-data')]);
      if (me !== turn || mine !== card) return;
      const { gl } = mine, soft = !fields && !motion.matches, slot = soft ? 'b' : 'a';
      gl.deleteTexture(mine[slot] || null);
      mine[slot] = texture(soft ? 1 : 0, gl.CLAMP_TO_EDGE, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      if (fields) mine.strips = fields;
      if (!soft && mine.b) { gl.deleteTexture(mine.b); mine.b = null; }
      if (!phase) open = seen ? 0 : 1;
      fade = soft ? .001 : 0;
      before = phase; phase = view.dataset.hour = h; shape = view.dataset.shape = k;
      place();
      wake();
    } catch {
      // Without a network the picture of the last hour stays.
      if (me === turn && mine === card) phase ? wanted = shape + '-' + phase : plain();
    }
  }
  // The picture covers its place. The chapel, the path and the ridge stay inside.
  function place() {
    const [w, h] = LENS[shape], scale = max(width / w, height / h), a = width / scale / w, b = height / scale / h, [metre, grows, ...points] = WAY_POINTS[shape];
    fit = [max(0, min(1 - a, (shape === 'wide' ? .64 : .5) - a / 2)), (1 - b) * .4, a, b];
    way = [];
    // Each point: how far on the way, place, size of the lamp, in sight.
    for (let i = 0, far = 0; i < points.length; i += 2) {
      const x = abs(points[i]), y = points[i+1];
      if (i) far += Math.hypot((x - abs(points[i-2])) * w, (y - points[i-1]) * h);
      way.push([far, (x / 1000 - fit[0]) / a * width, (y / 1000 - fit[1]) / b * height, max(1.7, (metre + y * grows) * scale * .16), +(points[i] > 0)]);
    }
    const all = way.at(-1)[0];
    for (const point of way) point[0] /= all;
    // The lamp comes to the path where it leaves the low mist.
    for (first = 0; first < .8; first += .005) {
      const [, x, y] = walk(first);
      if (y < height * .91 && x > 0 && x < width) break;
    }
  }
  function walk(q) {
    const i = way.findIndex((point, n) => n && (point[0] >= q || n === way.length - 1)), [a, b] = [way[i-1], way[i]], k = (q - a[0]) / (b[0] - a[0]);
    return a.map((v, n) => v + (b[n] - v) * k);
  }
  // The lamp at a moment: place, core, halo; strength, ring, ground; how far the lanterns are lit.
  function spot(t) {
    if (t < FLY) {
      const from = rtl ? width - side(length) : side(length), [, x, y, core] = walk(first), a = ease(clamp(t / FLY)), b = 1 - a;
      const arc = (p, q, r, s) => b*b*b*p + 3*b*b*a*q + 3*b*a*a*r + a*a*a*s;
      return [arc(from, from, x + width * (x > from ? -.24 : .16), x), arc(0, height * .5, y - height * .16, y), 4.6 + (core - 4.6) * a, glare + (core * 5 - glare) * a + 14 * sin(a * 3.1416), 1, clamp(1 - a * 4), a ** 6, (first + .04) * a ** 8 - .04];
    }
    const u = clamp((t - FLY) / CLIMB), glow = clamp((t - FLY - CLIMB) / GLOW), q = first + (1 - first) * (u - .038 * sin(6.2832 * u)), [, x, y, core, sight] = walk(q);
    return [x, y, core, core * 5, sight * (1 - glow), 0, 1, q + glow * .09];
  }

  let frame = 0, last = 0, age = 0, time = 0, pace = 0, idle = 0, fade = 0, open = 1, far = 0, timer = 0;
  let changed = true, close = false, seen = false, fine = 1, gaps = [], old = 0, good = 0, nap = 3;
  function draw(sharp) {
    const { gl, strips } = card, lens = LENS[shape];
    // No more points than the picture has, and never more than two for a point of the page.
    const points = min(devicePixelRatio, 2, max(1, 1.1 * lens[0] * fit[2] / width)) * (sharp ? 1 : fine), w = round(width * points), h = round(height * points);
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
    const mix = ease(fade), was = HOURS[fade ? before : phase];
    const all = [...fit, ...lens, ...spot(age), time, mix, (far - .68) * .03, max(0, Math.log2(lens[0] * fit[2] / w) - .2), (1 - open) ** 2, 0, width, height,
      ...HOURS[phase].map((v, i) => was[i] + (v - was[i]) * mix)];
    if (head < length) all[12] = 0;
    if (strips) {
      gl.deleteTexture(card.fields || null);
      card.fields = into(2, gl.CLAMP_TO_EDGE, strips.width, strips.height / 3, texture(2, gl.CLAMP_TO_EDGE, gl.R8, gl.RED, gl.UNSIGNED_BYTE, strips));
      card.strips = null;
    }
    gl.viewport(0, 0, w, h);
    gl.uniform4fv(card.all, all);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    view.toggleAttribute('data-arrived', age === END);
    if (!view.hasAttribute('data-drawn')) {
      view.setAttribute('data-drawn', '');
      view.style.visibility = '';
      main.classList.remove('way-still');
      main.classList.add('way-drawn');
    }
  }
  // One moment of the scene. Says whether another one follows.
  function scene(dt, calm, top) {
    const was = age;
    if (calm) { age = END; time ||= 6; fade = 0; open = 1; idle = 9e9; }
    else if (seen && head >= length) {
      const next = min(END, age + dt / 1000);
      // The lamp waits at the edge of the window until the reader comes along.
      if (next >= FLY || spot(next)[1] < innerHeight - top - 36) age = next;
    }
    // What only drifts rests five seconds after the last thing that happened.
    idle = age === was ? idle + dt : 0;
    const speed = clamp((5000 - idle) / 1400);
    pace += (speed - pace) * (1 - exp(-dt / 300));
    if (!speed && pace < .02) pace = 0;
    time += dt / 1000 * pace;
    const goal = calm ? .68 : clamp(1 - (top + height * .5) / (innerHeight + height * .5));
    far = calm || !view.hasAttribute('data-drawn') ? goal : far + (goal - far) * (1 - exp(-dt / 90));
    if (abs(goal - far) < .002) far = goal;
    if (fade && (fade += dt / 2600) >= 1) {
      const { gl } = card;
      gl.deleteTexture(card.a);
      card.a = card.b; card.b = null; fade = 0;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, card.a);
    }
    open = min(1, open + dt / 1500);
    const more = !calm && (speed > 0 || pace > 0 || far !== goal || fade > 0 || open < 1);
    draw(!more);
    return more;
  }
  // A slow card gets fewer points. When that wins nothing, the browser keeps the pace and the points come back for good.
  // They are also tried again after a while: at the beginning everything is slow.
  function judge(gap) {
    if (old < 0 || gaps.push(gap) < 12) return;
    const mean = gaps.reduce((a, b) => a + b) / 12;
    gaps = [];
    if (old && mean > old * .88) { fine /= .7; old = -1; }
    else if (mean > 45 && fine > .5) { fine *= .7; old = mean; good = 0; }
    else {
      old = 0;
      if (fine < 1 && ++good > nap) { fine /= .7; good = 0; nap *= 4; }
    }
  }
  function cancel() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = last = timer = 0;
  }
  function wake() {
    if (!frame && !blocked()) frame = requestAnimationFrame(step);
  }
  function update() { changed = true; wake(); }
  function step(now) {
    frame = 0;
    if (blocked()) return;
    if (last && now - last < 31) return wake();
    const gap = last ? now - last : 0, dt = min(85, gap || 34), calm = motion.matches;
    if (changed) {
      if (!measure()) return;
      changed = false;
      if (shape) place();
      if (close) dress();
    }
    main.classList.toggle('way-moving', !calm);
    const distance = scrollY - start, top = length - distance;
    const target = clamp(max(distance + innerHeight * .76, (distance + innerHeight) * .78) / length) * length;
    const visible = distance < length && distance + innerHeight > 0;
    if (calm || (seen && top <= innerHeight * .76)) head = length;
    else if (visible) {
      head += (target - head) * (1 - exp(-dt / 155));
      if (abs(head - target) < .55) head = target;
    }
    let more = !calm && visible && head !== target && head !== length;
    if (card?.ready && shape && (seen || !view.hasAttribute('data-drawn'))) {
      if (gap) judge(gap);
      if (scene(dt, calm, top) && seen) more = true;
    }
    if (calm || visible || seen) {
      // Where the page ends, one half of the lamp still belongs to the margin. Before the picture is there, the lamp waits above it.
      const flies = head >= length && card?.ready && shape, [x, y] = flies ? spot(age) : [side(head), min(0, length - 24 - head)];
      line.setAttribute('height', head);
      walker.setAttribute('transform', `translate(${rtl && flies ? width - x : x} ${head + y})`);
      walker.setAttribute('opacity', head < 1 || y > 24 || (head >= length && (calm || !card)) ? 0 : 1);
      furthest = max(furthest, head);
      while (lit < lamps.length && lamps[lit].y <= furthest) lamps[lit++].light.setAttribute('opacity', 1);
      for (const { y, branch } of forks) branch.setAttribute('stroke-dashoffset', 1 - clamp((furthest - y + 32) / 32));
    }
    if (seen && !timer) {
      const date = new Date();
      timer = setTimeout(() => { timer = 0; dress(); wake(); }, 3600500 - date.getMinutes() * 60000 - date.getSeconds() * 1000);
    }
    last = more ? now : 0;
    if (more) wake();
  }
  function sync() {
    cancel();
    if (card && colors.matches) plain();
    if (!motion.matches) { furthest = head = lit = age = idle = 0; changed = true; }
    wake();
  }
  function heed() {
    if (blocked()) return cancel();
    dress();
    update();
  }
  // Nothing of the arrival is asked for before the reader is one and a half windows away from it.
  new IntersectionObserver((entries, me) => {
    if (!entries.at(-1).isIntersecting) return;
    me.disconnect();
    close = true;
    begin();
  }, { rootMargin:'150% 0px' }).observe(view);
  new IntersectionObserver(entries => {
    seen = entries.at(-1).isIntersecting;
    idle = 0;
    if (seen) dress();
    else { clearTimeout(timer); timer = 0; }
    wake();
  }).observe(view);
  const sizes = new ResizeObserver(update);
  for (const el of [main, view, hero, ...stations, ...cards]) sizes.observe(el);
  addEventListener('scroll', () => { if (!motion.matches) { idle = min(idle, 3400); wake(); } }, { passive:true });
  addEventListener('resize', update);
  addEventListener('pagehide', cancel);
  addEventListener('pageshow', update);
  document.addEventListener('visibilitychange', heed);
  new MutationObserver(heed).observe(root, { attributes:true, attributeFilter:['class'] });
  motion.addEventListener('change', sync);
  print.addEventListener('change', heed);
  view.addEventListener('webglcontextlost', event => { event.preventDefault(); plain(); });
  view.addEventListener('webglcontextrestored', begin);
  update();
})();
