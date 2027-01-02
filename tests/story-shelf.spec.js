const { test, expect: ask, chromium, firefox, webkit } = require('@playwright/test');
// The build server has no graphics card and shares its processor. What a shelf does stays the same there, only the patience is
// longer. SOFT_CARD=1 does the same on a Mac (see calm.spec.js).
const soft = process.platform !== 'darwin' || !!process.env.SOFT_CARD, wait = ms => soft ? ms * 5 : ms, expect = soft ? ask.configure({ timeout: 30000 }) : ask;
const arabicLetters = require('./helpers/arabic-letters');
const letters = require('./helpers/letters');
const { existsSync, readFileSync } = require('node:fs');
const { createServer, get } = require('node:http');
const { gzipSync } = require('node:zlib');

test.use({serviceWorkers:'block'});
test.beforeEach(async ({context,baseURL},info)=>{
  test.skip(!['phone','laptop'].includes(info.project.name),'The shelf is a swipe row or grid. Other sizes are explicit below.');
  test.setTimeout(soft?180000:60000);
  await context.addInitScript(()=>{
    window.__MARSHARBEL_QA__={runner:'books'};
    // The shelf only asks whether there is a graphics card and draws nothing with it. Where there is none this one stands in:
    // drawing the page with a card in software would take a second for each picture. What stands on the shelves asks for more than
    // the interface; it gets the true answer and stays still.
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...rest){return get.call(this,kind,...rest) || (kind==='webgl2' && !rest.length?{getExtension:()=>null}:null);};
  });
  await context.route(u=>/^https?:/.test(u.protocol) && u.origin!==new URL(baseURL).origin,r=>r.abort());
  await arabicLetters(context);
});

const book='.shelf-section .promo-card';
const first=page=>page.locator(book).first();
async function open(page,route='/stories') {
  await page.goto(route);
  await expect(page.locator('.shelf-flight')).toHaveAttribute('aria-hidden','true',{timeout:wait(9000)});
  await page.evaluate(()=>document.fonts.ready);
}
// The first case with its books in the middle of the window.
async function shelf(page,card=first(page)) {
  await card.evaluate(e=>{const r=e.querySelector('picture').getBoundingClientRect();scrollTo({top:scrollY+r.top+r.height/2-innerHeight/2,behavior:'instant'});});
}
// Arabic and German wait for a native reader's yes to the two words of the stop button. Until then their shelves stand still.
async function named(page) {
  await page.route('**/menu-words.js*',async r=>{
    const answer=await r.fetch();
    await r.fulfill({response:answer,body:await answer.text()+"\nfor (const l of ['ar','de']) Object.assign(window.SC_MENU_WORDS[l],{'motion.stop':'stop','motion.play':'play'});"});
  });
}
// How far a cover stands open, in degrees, as the script holds it and draws it.
const angle=card=>card.evaluate(e=>e.book?.open||0);
const drawn=card=>card.evaluate(e=>{const mount=e.shadowRoot?.querySelector('.mount');return mount?getComputedStyle(mount).transform:'none';});
// The words under a book, as they are seen: 1 whole, 0 gone.
const words=page=>page.locator(book+' .promo-body').evaluateAll(all=>all.map(e=>+getComputedStyle(e).opacity));
// One book further in the first row, as a finger does it. A row that is read from right to left goes the other way.
const swipe=page=>page.locator('.promo-grid').first().evaluate(e=>e.scrollBy({left:(document.dir==='rtl'?-1:1)*e.firstElementChild.offsetWidth,behavior:'instant'}));
// Where the three paper cranes are and how large: [x, y, size] in points of their canvas.
const flight=page=>page.locator('.shelf-flight').evaluate(e=>JSON.stringify(e.birds?.map(b=>b.at?.map(v=>+v.toFixed(2)))||null));
const landed=page=>page.locator('.shelf-flight').evaluate(e=>e.birds.every(({at:[,y,size]})=>Math.abs(y+size*.26+11-e.clientHeight)<2));
// At rest nothing asks for another frame. How many are asked for while two whole frames pass, however long these take, and a moment more?
const asked=page=>page.evaluate(()=>new Promise(done=>{
  const ask=window.requestAnimationFrame;
  let n=0;
  window.requestAnimationFrame=f=>{n++;return ask(f);};
  ask(()=>ask(()=>setTimeout(()=>{window.requestAnimationFrame=ask;done(n);},200)));
}));
const rested=page=>expect.poll(()=>asked(page),{timeout:wait(11000)}).toBe(0);
// After a scroll the books are drawn again in the next frame.
const next=page=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
// Every frame: which books stand open, and how far.
const watch=page=>page.evaluate(()=>{
  window.seen=[];
  requestAnimationFrame(function look(){
    seen.push([...document.querySelectorAll('.promo-card')].map((e,i)=>[i,e.book?.open||0]).filter(([,open])=>open>0));
    requestAnimationFrame(look);
  });
});

test('morning unfolds over the first case and settles with no work left running',async({page})=>{
  await open(page);
  await expect.poll(()=>flight(page)).toMatch(/^\[\[/);
  const a=await flight(page);
  expect(JSON.parse(a)).toHaveLength(3);
  await expect.poll(()=>flight(page)).not.toBe(a);
  // Down on the wood: each keel (a quarter of its size under its middle) stands eleven points behind the front edge of the case.
  await rested(page);
  expect(await landed(page)).toBe(true);
  const end=await flight(page);
  // The sky is painted, and no word of the page lies in it.
  expect(await page.locator('.shelf-flight').evaluate(e=>{const d=e.getContext('2d').getImageData(0,0,e.width,e.height).data;let n=0;for(let i=3;i<d.length;i+=4*97)if(d[i])n++;return n;})).toBeGreaterThan(50);
  await page.waitForTimeout(250);
  expect(await flight(page)).toEqual(end);
  // They sit on the board with the name of the shelf, and no word lies under them.
  const [land,board,above]=await page.evaluate(()=>[document.querySelector('.shelf-flight').getBoundingClientRect().bottom,document.querySelector('.shelf-head').getBoundingClientRect().top,
    Math.max(...[...document.querySelectorAll('h1,.shelf>h2,.shelf-tools,.shelf-jump a')].map(e=>e.getBoundingClientRect().bottom))]);
  expect(Math.abs(land-board)).toBeLessThan(1.5);
  // Where they sit is free of words: the strip above the board.
  expect(above).toBeLessThan(land-60);
  const ink=await letters(page,'.hero h1,.hero .kicker,.shelf>h2,.shelf-head h3');
  expect(ink.length).toBeGreaterThan(0);
  expect(letters.bad(ink)).toEqual([]);
  expect(await asked(page)).toBe(0);
  for (const file of ['shelf.js','shelf-birds.js','stories-shelf.css']) {
    expect(gzipSync(readFileSync(require.resolve('../'+file))).length,file).toBeLessThan(file==='shelf.js'?8192:4096);
  }
});

test('a crane that is touched flies a short round and sits down again, and no button loses its touch',async({page},info)=>{
  await open(page);
  await expect.poll(()=>flight(page)).toMatch(/^\[\[/);
  await rested(page);
  expect(await landed(page)).toBe(true);
  const home=await flight(page), [,[x,y]]=JSON.parse(home), box=await page.locator('.shelf-flight').boundingBox();
  if(info.project.name==='phone') await page.touchscreen.tap(box.x+x,box.y+y);
  else await page.mouse.click(box.x+x,box.y+y);
  await expect.poll(async()=>y-JSON.parse(await flight(page))[1][1]).toBeGreaterThan(18);
  await expect.poll(()=>flight(page),{timeout:wait(9000)}).toBe(home);
  await expect(page).toHaveURL(/\/stories$/);
  // Who stops the movement in the middle of a round finds every crane on the board, not hanging in the air.
  if(info.project.name==='phone') await page.touchscreen.tap(box.x+x,box.y+y);
  else await page.mouse.click(box.x+x,box.y+y);
  await expect.poll(async()=>y-JSON.parse(await flight(page))[1][1]).toBeGreaterThan(18);
  await page.locator('.sc-motion').evaluate(e=>e.click());
  await expect.poll(()=>landed(page)).toBe(true);
  await page.locator('.sc-motion').evaluate(e=>e.click());
  await expect.poll(()=>flight(page)).toBe(home);
  // The way to a shelf still works where the sky lies behind it.
  await page.locator('.shelf-jump a').first().click();
  await expect(page).toHaveURL(/#shelf-mysteries$/);
  expect(await flight(page)).toBe(home);
});

test('the first book looks in under the birds, and the words for grown-ups come later, unchanged',async({page},info)=>{
  // What a phone shows between the bars of its browser.
  if(info.project.name==='phone') await page.setViewportSize({width:390,height:664});
  await page.addInitScript(()=>{window.shifts=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>shifts.push([e.value,e.sources.map(s=>s.node?.className||s.node?.nodeName).join()]))).observe({type:'layout-shift',buffered:true});});
  // The script of the search comes late: the row it shows has had its room from the first paint.
  await page.route('**/stories-shelf.js*',async r=>{await new Promise(done=>setTimeout(done,700));await r.continue();});
  await page.goto('/stories');
  await expect(page.locator('.shelf-tools')).toBeVisible();
  await page.waitForTimeout(200);
  expect((await page.evaluate(()=>shifts)).filter(([value])=>value>.001)).toEqual([]);
  const at=await page.evaluate(()=>{
    const top=e=>e.getBoundingClientRect().top+scrollY, p=[...document.querySelectorAll('main p')], says=start=>p.find(e=>e.textContent.startsWith(start));
    const covers=[...document.querySelectorAll('.promo-card picture')], part=id=>top(document.querySelector('#shelf-'+id+' .shelf-head'));
    return {ages:says('Read-aloud storybooks')?.textContent,agesAt:top(says('Read-aloud storybooks')),
      between:top(document.querySelector('#shelf-lebanon .shelf-piece'))-Math.max(...[...document.querySelectorAll('#shelf-mysteries .promo-link')].map(e=>top(e)+e.offsetHeight)),jesus:part('jesus'),cover:top(covers[0]),tall:covers[0].offsetHeight,window:innerHeight,title:top(document.querySelector('h1')),
      short:says('Short answer:')?.textContent.trim(),shortAt:top(says('Short answer:')),last:top(covers.at(-1)),
      every:says('Every saint here')?.textContent.trim(),everyAt:top(says('Every saint here')),saints:part('lebanon')};
  });
  expect(at.title).toBeLessThan(at.cover);
  // At least half of the first cover, with its painting.
  expect(at.window-at.cover).toBeGreaterThan(at.tall*.5);
  expect(at.shortAt).toBeGreaterThan(at.last);
  // One sentence stands after the first case, the others after the second, and "Choose a story below" still has stories below.
  // All of them together filled half a phone: nobody saw that another shelf follows. What one sees next is the cedar on its top.
  expect(at.agesAt).toBeGreaterThan(at.cover);
  expect(at.agesAt).toBeLessThan(at.saints);
  expect(at.everyAt).toBeGreaterThan(at.saints);
  expect(at.everyAt).toBeLessThan(at.jesus);
  expect(at.between).toBeLessThan(at.window*.4);
  expect(at.ages).toBe('Read-aloud storybooks for ages 6-12, with gentle narration on every page.');
  expect(at.every).toBe('Every saint here has their own storybook - their own story, their own pictures, their own voice reading aloud. Choose a story below, gather the children, and press play. Each book opens with the first page and reads to the end, page by page.');
  expect(at.short).toBe('Short answer: Saint Storybooks are illustrated, read-aloud stories about the saints for children ages 6 to 12, to enjoy with a trusted adult. Choose from forty storybooks, including Saint Charbel, Saint Therese, Saint Francis, Padre Pio and Mother Teresa. Each has narration, so families can read together or listen together.');
});

test('the books stand on wood, each in a binding of its own, with its whole painting and its title',async({page})=>{
  const wood=[];
  page.on('response',r=>{ if(/media\/shelf\//.test(r.url())) wood.push([new URL(r.url()).pathname,r.status()]); });
  for (const route of ['/stories','/fr/stories']) {
    await open(page,route);
    const cards=await page.locator(book).evaluateAll(cards=>cards.map(card=>{
      const cover=card.querySelector('picture'), image=cover.querySelector('img'), s=getComputedStyle(image);
      // Sizes of the layout: a book that turns shows its painting in perspective.
      return {fit:s.objectFit,ratio:image.clientWidth/image.clientHeight/(image.getAttribute('width')/image.getAttribute('height')),
        inside:cover.offsetWidth-image.offsetWidth>8 && image.offsetHeight<cover.offsetHeight*.75,
        shape:cover.offsetHeight/cover.offsetWidth,cloth:getComputedStyle(card).getPropertyValue('--cloth'),
        title:getComputedStyle(cover,'::after').content.match(/^"[^"]*"/)[0],name:card.querySelector('h4').textContent,
        foot:cover.offsetTop+cover.offsetHeight-parseFloat(getComputedStyle(card,'::before').height)};
    }));
    expect(cards.length).toBe(route==='/stories'?40:21);
    for (const card of cards) {
      expect(card.fit,card.name).toBe('contain');
      expect(Math.abs(card.ratio-1),card.name).toBeLessThan(.02);
      expect(card.inside,card.name).toBe(true);
      expect(card.shape,card.name).toBeCloseTo(4/3,1);
      // The foot stands on the board: above its front edge, below the panel.
      expect(card.foot,card.name).toBeCloseTo(-52,0);
      expect(card.name.startsWith(JSON.parse(card.title)),card.name+' '+card.title).toBe(true);
    }
    cards.slice(1).forEach((card,i)=>expect(card.cloth,card.name+' beside '+cards[i].name).not.toBe(cards[i].cloth));
  }
  await expect.poll(()=>new Set(wood.filter(([,status])=>status===200).map(([name])=>name)).size).toBeGreaterThanOrEqual(4);
  expect(wood.filter(([,status])=>status>=400)).toEqual([]);
  expect(['board','wall','linen','leather'].reduce((sum,name)=>sum+readFileSync(require.resolve(`../media/shelf/${name}.webp`)).length,0)).toBeLessThan(100*1024);
});

// Every book brings the wood behind it, so that both are swiped together. From book to book it has to go on without a cut, and a
// row has to be full of it from one end to the other. This names each place where a board is cut or missing.
const cuts=page=>page.evaluate(()=>{
  const out=[];
  for(const grid of document.querySelectorAll('.shelf-section:not([hidden])>.promo-grid')) {
    const style=getComputedStyle(grid), box=grid.getBoundingClientRect(), swipe=style.display==='flex', rows=new Map();
    for(const card of grid.children) {
      if(!card.offsetWidth) continue;
      const r=card.getBoundingClientRect(), wood=getComputedStyle(card,'::before'), left=r.left+parseFloat(wood.left);
      // The second picture is the long board under the books. It repeats after five of them.
      const board=left+parseFloat(wood.backgroundPosition.split(', ')[1]), top=Math.round(r.top);
      if(!rows.has(top)) rows.set(top,[]);
      rows.get(top).push({left,right:r.right-parseFloat(wood.right),board,pitch:r.width});
    }
    for(const row of rows.values()) {
      const whole=row[0].pitch*5, name=grid.parentNode.id+' ';
      row.slice(1).forEach(({board},i)=>{const step=Math.abs(board-row[i].board)%whole, off=Math.min(step,whole-step);if(off>1) out.push(name+(i+2)+': '+off.toFixed(1));});
      const from=Math.min(...row.map(w=>w.left)), to=Math.max(...row.map(w=>w.right));
      const [first,last]=swipe?[row[0],row.at(-1)].map(w=>w.left).sort((a,b)=>a-b):[box.left,box.right];
      if(swipe ? to-from<row.length*row[0].pitch+2*parseFloat(style.paddingLeft)-1 || Math.abs(from-first)>1 || !last : from>first+1 || to<last-1) out.push(name+'is not full');
    }
  }
  return out;
});

test('the wood goes on from book to book, also when the search takes some away and where a book stands alone',async({page},info)=>{
  for (const route of ['/stories','/ar/stories','/ru/stories']) {
    await page.goto(route);
    await page.evaluate(()=>document.fonts.ready);
    expect(await cuts(page),route).toEqual([]);
    if(route!=='/stories') continue;
    for(const word of ['charbel','glorious','teresa']) {
      await page.locator('#shelf-q').fill(word);
      await expect(page.locator(book+':visible')).not.toHaveCount(40);
      expect(await cuts(page),word).toEqual([]);
    }
  }
  // Each case is made of other boards than its neighbour.
  await page.goto('/stories');
  const starts=await page.locator('.shelf-section>.promo-grid').evaluateAll(all=>all.map(e=>getComputedStyle(e).getPropertyValue('--start')));
  starts.slice(1).forEach((start,i)=>expect(start,'case '+(i+2)).not.toBe(starts[i]));
  // A graphics card draws the edge of a piece half clear, and what hides under the board shines through there as a dark line. The wall
  // ends above the board. (The browser of the tests draws without a card, at whole points: there the line cannot be seen.)
  expect(await page.locator(book).evaluateAll(all=>[...new Set(all.map(e=>getComputedStyle(e,'::before').backgroundRepeat.split(', ').slice(1,3).join()))])).toEqual(['repeat-x,repeat-x']);
  // The shadow of a book lies on the wood of its neighbour.
  expect(await first(page).evaluate(e=>+getComputedStyle(e,'::before').zIndex<+getComputedStyle(e,'::after').zIndex)).toBe(true);
  // The one book of a shelf stands in the middle of its case.
  await page.goto('/ru/stories');
  const [middle,center]=await first(page).evaluate(e=>[e,e.parentNode].map(q=>{const r=q.getBoundingClientRect();return r.left+r.width/2;}));
  expect(Math.abs(middle-center)).toBeLessThan(2);
});

test('a book opens with the scroll as it comes to the middle, and closes on the way back',async({page},info)=>{
  await open(page);
  const card=first(page);
  await expect.poll(()=>card.locator('img').evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
  if(info.project.name==='phone') {
    const to=async part=>{await page.evaluate(part=>{const r=document.querySelector('.promo-card picture').getBoundingClientRect();scrollTo({top:scrollY+r.top+r.height/2-innerHeight*part,behavior:'instant'});},part);};
    await to(.5);
    await expect.poll(()=>angle(card)).toBeGreaterThan(28);
    expect(await drawn(card)).toMatch(/^matrix3d/);
    // Nothing goes on by itself: it stays as it is.
    await expect.poll(()=>card.evaluate(e=>e.book.speed)).toBe(0);
    const still=await angle(card);
    await page.waitForTimeout(700);
    expect(await angle(card)).toBe(still);
    await to(-.1);
    await expect.poll(()=>angle(card)).toBeLessThan(6);
    await to(.5);
    await expect.poll(()=>angle(card)).toBeGreaterThan(28);
    return;
  }
  // On a laptop the five books of a row take turns in reading order while the row goes by, and back.
  await watch(page);
  const pass=async (from,to)=>{for(let i=0;i<=24;i++){await page.evaluate(part=>{const r=document.querySelector('.promo-card picture').getBoundingClientRect();scrollTo({top:scrollY+r.top+r.height/2-innerHeight*part,behavior:'instant'});},from+(to-from)*i/24);await page.waitForTimeout(wait(90));}};
  const most=()=>page.evaluate(()=>{const order=[];for(const frame of window.seen){const row=frame.filter(([i,open])=>i<5&&open>14).sort((a,b)=>b[1]-a[1])[0];if(row&&order.at(-1)!==row[0])order.push(row[0]);}const crowd=Math.max(...window.seen.map(f=>f.filter(([i,open])=>i<5&&open>14).length));window.seen=[];return [order,crowd];});
  await pass(.95,.05);
  const [down,crowd]=await most();
  expect(down).toEqual([0,1,2,3,4]);
  expect(crowd).toBeLessThan(3);
  await pass(.05,.95);
  expect((await most())[0]).toEqual([4,3,2,1,0]);
});

test('a finger that scrolls opens nothing by itself; a finger that rests opens the book softly and holds it open',async({page},info)=>{
  test.skip(info.project.name!=='phone','A finger');
  await open(page);
  const card=first(page);
  await expect.poll(()=>card.locator('img').evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
  await shelf(page);
  await expect.poll(()=>angle(card)).toBeGreaterThan(28);
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,points=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const record=()=>page.evaluate(()=>{window.line=[];window.on=true;requestAnimationFrame(function at(t){if(!window.on)return;const b=document.querySelector('.promo-card').book;window.line.push([t,b.open,b.held]);requestAnimationFrame(at);});});
  const line=()=>page.evaluate(()=>{window.on=false;return window.line;});
  // The page goes up under a finger that began on the book. How long did it lie still before its way was seen?
  await page.evaluate(()=>{
    addEventListener('pointerdown',()=>{window.came=performance.now();},{capture:true,once:true});
    for(const name of ['pointermove','pointercancel']) addEventListener(name,()=>{window.went??=performance.now();},{capture:true});
  });
  await record();
  const before=await page.evaluate(()=>scrollY);
  await touch('touchStart',[{x:200,y:520}]);
  for(let i=1;i<=14;i++){await touch('touchMove',[{x:200,y:520-i*16}]);await page.waitForTimeout(16);}
  await touch('touchEnd');
  await page.waitForTimeout(300);
  const scrolled=await line();
  expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(before+100);
  // On a slow computer that is sometimes longer than the rest that opens a book, and then the book may open.
  const quick=await page.evaluate(()=>window.went-window.came<90);
  expect(quick || soft).toBe(true);
  if(quick) {
    expect(scrolled.some(([,,held])=>held)).toBe(false);
    expect(Math.max(...scrolled.map(([,open])=>open))).toBeLessThan(33);
  }
  // A finger rests: at least a tenth of a second passes before the cover follows, and no frame makes it jump.
  await shelf(page);
  await expect.poll(()=>angle(card)).toBeGreaterThan(28);
  const box=await card.locator('.promo-body').boundingBox();
  await record();
  await touch('touchStart',[{x:box.x+box.width/2,y:box.y-140}]);
  await expect.poll(()=>angle(card)).toBeGreaterThan(55);
  // The menu that a browser opens for a long press would lie over the open book. Otherwise the menu of a link is as everywhere.
  const menu=()=>card.locator('.promo-link').evaluate(e=>e.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
  expect(await menu()).toBe(false);
  await touch('touchCancel');
  await expect.poll(()=>angle(card)).toBeLessThan(33);
  expect(await menu()).toBe(true);
  await expect(page).toHaveURL(/\/stories$/);
  const rested=await line();
  // Degrees for each millisecond, so that a slow machine is no jump.
  expect(Math.max(...rested.slice(1).map(([t,open],i)=>Math.abs(open-rested[i][1])/Math.max(16,t-rested[i][0])))).toBeLessThan(.45);
});

test('a frame of the movement changes no style attribute in the page, only what lies inside the books',async({page})=>{
  // One such change makes the browser look at the whole page again: 926 elements, 40 ms on a slow phone, in every frame.
  await open(page);
  await expect(page.locator('.is-real').first()).toBeAttached();
  const changes=await page.evaluate(async ()=>{
    const seen=new Set(), before=new Set();
    const watch=new MutationObserver(list=>list.forEach(m=>seen.add(m.target.tagName+'.'+m.target.className)));
    watch.observe(document.querySelector('.shelf'),{subtree:true,attributes:true,attributeFilter:['style']});
    const grid=document.querySelector('.promo-grid');
    for(let i=0;i<20;i++) {
      scrollTo({top:scrollY+12,behavior:'instant'});
      grid.scrollLeft+=9;
      await new Promise(done=>requestAnimationFrame(done));
      // What the script draws, not the place in the window: that one changes with every scroll by itself.
      before.add(getComputedStyle(document.querySelector('.is-real').shadowRoot.querySelector('.mount')).transform);
    }
    watch.disconnect();
    return {seen:[...seen],moved:before.size};
  });
  expect(changes.moved).toBeGreaterThan(5);
  expect(changes.seen).toEqual([]);
});

test('a book whose painting comes late waits for it before it opens',async({page})=>{
  let release;
  const gate=new Promise(done=>{release=done;});
  await page.route('**/media/mysteries/j1.webp',async r=>{await gate;await r.continue();});
  await page.goto('/stories',{waitUntil:'commit'});
  await expect(page.locator('.promo-body').first()).toBeVisible();
  release();
  await expect(page.locator('.shelf-flight')).toHaveCount(1,{timeout:wait(9000)});
  await first(page).locator('a').focus();
  await expect.poll(()=>angle(first(page)),{timeout:wait(9000)}).toBeGreaterThan(15);
  expect(await first(page).locator('img').evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
  // The link never waits.
  await first(page).locator('a').click();
  await expect(page.locator('#story-next')).toBeVisible();
});

// The whole site through a server that stops in the middle of the first painting. A painting already on its way holds the
// page's load event, and the shelf with it. This one is asked for when the shelf has started.
async function stuck(page,baseURL,run) {
  const painting=readFileSync(require.resolve('../media/mysteries/j1.webp'));
  let finish;
  const server=createServer((q,s)=>{
    if(!q.url.startsWith('/media/mysteries/j1.webp')) {
      get(new URL(q.url,baseURL),a=>{s.writeHead(a.statusCode,a.headers);a.pipe(s);});
      return;
    }
    s.writeHead(200,{'content-type':'image/webp','content-length':painting.length,'cache-control':'no-store'});
    s.write(painting.subarray(0,2048));
    finish=()=>s.end(painting.subarray(2048));
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const site='http://127.0.0.1:'+server.address().port;
  try {
    await page.route(u=>u.origin===site,r=>r.continue());
    await page.route(site+'/stories',async r=>{
      const answer=await r.fetch();
      await r.fulfill({response:answer,body:(await answer.text()).replace('</head>','<style id="later">.promo-card picture{display:none!important}</style></head>')});
    });
    await page.addInitScript(()=>{
      window.turns=[];
      requestAnimationFrame(function look(){
        document.querySelectorAll('.promo-card').forEach((e,i)=>{ if(e.book?.open>4 && window.turns.at(-1)!==i) window.turns.push(i); });
        requestAnimationFrame(look);
      });
    });
    await page.goto(site+'/stories',{waitUntil:'commit'});
    await expect(page.locator('.shelf-flight')).toHaveAttribute('aria-hidden','true',{timeout:wait(9000)});
    await page.evaluate(()=>document.getElementById('later').remove());
    await shelf(page);
    await expect.poll(()=>first(page).locator('img').evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
    expect(await first(page).locator('img').evaluate(i=>i.complete)).toBe(false);
    await run(()=>finish(),()=>page.evaluate(()=>window.turns));
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test('half a painting opens for no scroll, finger, mouse or key, and the way to the story never waits',async({page,baseURL},info)=>{
  await stuck(page,baseURL,async (finish,turns)=>{
    const card=first(page), link=card.locator('.promo-link'), phone=info.project.name==='phone';
    await page.waitForTimeout(900);
    expect(await turns(),'scroll').not.toContain(0);
    await link.focus();
    await page.waitForTimeout(400);
    expect(await angle(card),'focus').toBe(0);
    const box=await card.locator('picture').boundingBox();
    if(!phone) {
      await page.mouse.move(box.x+60,box.y+60);
      await page.waitForTimeout(400);
      expect(await angle(card),'mouse').toBe(0);
    }
    await link.dispatchEvent('pointerdown',{button:0,bubbles:true,pointerType:phone?'touch':'mouse'});
    await page.waitForTimeout(400);
    expect(await angle(card),'press').toBe(0);
    // The finger still rests there when the rest of the painting comes.
    finish();
    await expect.poll(()=>angle(card)).toBeGreaterThan(55);
    await link.dispatchEvent('pointerup',{bubbles:true});
  });
  await stuck(page,baseURL,async ()=>{
    await first(page).locator('.promo-link').click();
    await expect(page).toHaveURL(/\/joyful-annunciation$/);
  });
});

test('behind the open menu no book is prepared; when it closes, the rest is',async({page})=>{
  // Idle moments come one after the other, far enough apart to open the menu between two of them.
  await page.addInitScript(()=>{window.requestIdleCallback=work=>setTimeout(work,300);});
  await open(page);
  const ready=()=>page.locator(book).evaluateAll(all=>all.filter(e=>e.shadowRoot).length);
  await page.evaluate(()=>document.documentElement.classList.add('sc-menu-open'));
  const some=await ready();
  expect(some).toBeGreaterThan(0);
  expect(some).toBeLessThan(40);
  await page.waitForTimeout(wait(1200));
  expect(await ready()).toBe(some);
  await page.evaluate(()=>document.documentElement.classList.remove('sc-menu-open'));
  await expect.poll(ready,{timeout:wait(9000)}).toBe(40);
});

test('without the words of its stop button a shelf stands still, and moves as soon as they are there',async({page})=>{
  for (const route of ['/ar/stories','/de/stories']) {
    await open(page,route);
    await expect(page.locator('.sc-motion')).toBeHidden();
    await shelf(page);
    await first(page).locator('a').focus();
    const at=await flight(page);
    await page.waitForTimeout(500);
    expect(await angle(first(page)),route).toBe(0);
    expect(await drawn(first(page)),route).toBe('none');
    expect(await flight(page),route).toBe(at);
  }
  await named(page);
  await open(page,'/ar/stories');
  await expect(page.locator('.sc-motion')).toBeVisible();
  await shelf(page);
  await first(page).locator('a').focus();
  await expect.poll(()=>angle(first(page))).toBeGreaterThan(40);
});

test('a word that cannot be broken does not widen the card',async({page})=>{
  await page.goto('/th/stories');
  const [column,room]=await first(page).evaluate(card=>{
    const title=card.querySelector('h4'), body=title.parentNode, s=getComputedStyle(body);
    title.style.whiteSpace='nowrap';
    title.textContent='x'.repeat(90);
    return [parseFloat(s.gridTemplateColumns),body.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)];
  });
  expect(Math.abs(column-room)).toBeLessThan(1);
});

for (const type of [chromium,firefox,webkit]) test('with letters twice as large every Thai name stays whole inside its card in '+type.name(),async({baseURL},info)=>{
  test.skip(info.project.name!=='phone' || !existsSync(type.executablePath()),'Small screens are explicit, in the engines that are there');
  test.skip(type===firefox && process.platform==='linux','Firefox does not start as root in the container of the build server');
  const browser=await type.launch();
  try {
    const page=await browser.newPage({baseURL,serviceWorkers:'block'});
    await page.addInitScript(()=>{window.__MARSHARBEL_QA__={runner:'books'};});
    await page.route(u=>/^https?:/.test(u.protocol) && u.origin!==new URL(baseURL).origin,r=>r.abort());
    await page.goto('/th/stories',{waitUntil:'domcontentloaded'});
    await page.addStyleTag({content:'html{font-size:32px!important}'});
    const names=page.locator('.promo-body h4 thai-word');
    expect(await names.count()).toBeGreaterThan(2);
    for (const [width,height] of [[320,568],[390,844]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>document.fonts.ready);
      expect(await names.evaluateAll(words=>words.map(word=>{
        const a=word.getBoundingClientRect(), b=word.closest('h4').getBoundingClientRect();
        return [word.textContent,Math.round(Math.max(a.right-b.right,b.left-a.left))];
      }).filter(([,out])=>out>1)),`${width} px`).toEqual([]);
      // The gold title of a cover is drawn by the stylesheet. The same letters in an element show where its lines end.
      expect(await page.locator('.promo-card picture[data-title]').evaluateAll(covers=>covers.flatMap(cover=>{
        const look=getComputedStyle(cover,'::after'), copy=document.createElement('span'), text=document.createTextNode(cover.dataset.title), cut=[];
        for(const key of ['position','flex','display','place-content','padding','text-align','white-space','text-wrap','font-family','font-size','font-weight','line-height']) copy.style.setProperty(key,look.getPropertyValue(key));
        copy.append(text);
        cover.append(copy);
        for(const name of new Set([...cover.parentNode.querySelectorAll('h4 thai-word')].map(word=>word.textContent))) {
          const from=text.data.indexOf(name), r=document.createRange();
          if(from<0) { cut.push('not whole: '+name); continue; }
          r.setStart(text,from); r.setEnd(text,from+name.length);
          if(new Set([...r.getClientRects()].filter(b=>b.width>1).map(b=>Math.round(b.top))).size>1) cut.push('torn: '+name);
        }
        if(copy.scrollWidth>copy.clientWidth+1 || copy.offsetWidth>cover.offsetWidth) cut.push('too wide: '+text.data);
        copy.remove();
        return cut;
      })),`cover, ${width} px`).toEqual([]);
    }
  } finally { await browser.close(); }
});

test('the light of the sun leaves no coloured specks in the sky of Safari',async({baseURL},info)=>{
  test.skip(info.project.name!=='phone' || !existsSync(webkit.executablePath()),'One small screen is enough, where WebKit is there');
  const browser=await webkit.launch();
  try {
    const page=await browser.newPage({baseURL,serviceWorkers:'block',viewport:{width:390,height:844},deviceScaleFactor:2});
    await page.addInitScript(()=>{window.__MARSHARBEL_QA__={runner:'books'};});
    await page.route(u=>/^https?:/.test(u.protocol) && u.origin!==new URL(baseURL).origin,r=>r.abort());
    // The Thai title is short: there the sun stands highest in the light of the page.
    await page.goto('/th/stories');
    const sky=page.locator('.shelf-flight');
    await expect.poll(()=>sky.evaluate(e=>!!e.birds)).toBe(true);
    await rested(page);
    await sky.evaluate(e=>scrollTo({top:scrollY+e.getBoundingClientRect().bottom-400,behavior:'instant'}));
    const picture=(await page.screenshot({clip:{x:0,y:0,width:390,height:400}})).toString('base64');
    // Where red has gone beyond its end it begins again at nothing: a green of [0, 232, 176]. No crane has it.
    expect(await page.evaluate(async picture=>{
      const image=new Image(), canvas=document.createElement('canvas'), pen=canvas.getContext('2d');
      image.src='data:image/png;base64,'+picture;
      await image.decode();
      canvas.width=image.width; canvas.height=image.height; pen.drawImage(image,0,0);
      const {data}=pen.getImageData(0,0,canvas.width,canvas.height);
      let specks=0;
      for(let i=0;i<data.length;i+=4) if(data[i]<70 && data[i+1]>200) specks++;
      return specks;
    },picture)).toBe(0);
  } finally { await browser.close(); }
});

test('focus, a press and a real story page turn keep the same link and return route',async({page},info)=>{
  await open(page);
  await shelf(page);
  const card=first(page),link=card.locator('.promo-link');
  await link.focus();
  await expect(link).toBeFocused();
  await expect.poll(()=>angle(card)).toBeGreaterThan(43);
  await expect(card).toHaveCSS('outline-style','solid');
  await shelf(page);
  const box=await card.evaluate(e=>{const c=e.getBoundingClientRect(),p=e.querySelector('picture');return {x:c.left+p.offsetLeft,y:c.top+p.offsetTop,width:p.offsetWidth,height:p.offsetHeight};});
  // Everywhere on the open book, its loose edge and its pages lies the one link.
  for(const [x,y] of [[.1,.1],[.5,.5],[.9,.2],[.97,.9]]) {
    expect(await page.evaluate(([x,y])=>document.elementFromPoint(x,y).closest('a')?.pathname,[box.x+box.width*x,box.y+box.height*y])).toBe('/joyful-annunciation');
  }
  // If a future turn handler cancels the link to run a transition, the
  // native click will be marked as prevented by the time it reaches window.
  await page.evaluate(()=>window.addEventListener('click',e=>{
    sessionStorage.setItem('shelf-default',String(!e.defaultPrevented));
  },{once:true}));
  if(info.project.name==='phone') await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  else await page.mouse.click(box.x+40,box.y+50);
  await expect(page).toHaveURL(/\/joyful-annunciation$/);
  expect(await page.evaluate(()=>sessionStorage.getItem('shelf-default'))).toBe('true');
  await expect(page.locator('.is-real,.shelf-flight')).toHaveCount(0);
  await expect(page.locator('#story-step')).toContainText('Page 1');
  await page.locator('#story-next').click();
  await expect(page.locator('#story-step')).toContainText('Page 2');
  await page.locator('.story-shelf-link').first().click();
  await expect(page).toHaveURL(/\/stories$/);
  await expect(page.locator('.shelf-flight')).toBeVisible();
});

test('the edge of the cover goes with the mouse, closes on leave, and search keeps the keyboard route', async ({page},info)=>{
  test.skip(info.project.name!=='laptop','Mouse and keyboard');
  await open(page);
  await shelf(page);
  const card=first(page);
  await expect.poll(()=>card.locator('img').evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
  const box=await card.evaluate(e=>{const c=e.getBoundingClientRect(),p=e.querySelector('picture');return {x:c.left+p.offsetLeft,y:c.top+p.offsetTop,width:p.offsetWidth,height:p.offsetHeight};});
  const to=x=>page.mouse.move(box.x+box.width*x,box.y+box.height*.5,{steps:4});
  await to(.95);
  await expect.poll(()=>angle(card)).toBeGreaterThan(15.5);
  await expect.poll(()=>card.evaluate(e=>e.book.speed)).toBe(0);
  const near=await angle(card);
  await to(.4);
  await expect.poll(()=>angle(card)).toBeGreaterThan(near+25);
  await to(.95);
  await expect.poll(()=>angle(card)).toBeLessThan(near+4);
  await page.mouse.move(3,3);
  await expect.poll(()=>angle(card)).toBeLessThan(15);
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  await page.locator('#shelf-q').fill('charbel');
  await expect(page.locator('.shelf-count')).toBeInViewport();
  // The books that were found come next, not the words for grown-ups.
  await expect(page.locator('.shelf-words')).toHaveCount(2);
  await expect(page.locator('.shelf-words:visible')).toHaveCount(0);
  const chosen=page.locator(book+':visible').first();
  await chosen.locator('a').focus();
  await expect.poll(()=>angle(chosen)).toBeGreaterThan(43);
  const href=await chosen.locator('a').evaluate(e=>e.href);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(href);
  await page.goBack();
  await expect(page.locator('.shelf-flight')).toBeVisible();
  await page.locator('#shelf-q').fill('zzzzzzzzzzzz');
  await expect(page.locator('.shelf-empty')).toBeVisible();
  await page.locator('[data-shelf-clear]').click();
  await expect(page.locator(book+':visible')).toHaveCount(40);
});

test('the first books rise softly out of their still picture',async({page},info)=>{
  const one=info.project.name==='phone'?0:4;
  await page.addInitScript(one=>{
    window.turns=[];
    requestAnimationFrame(function look(t){
      const book=document.querySelectorAll('.promo-card')[one]?.book;
      if(book?.real) window.turns.push([t,book.yaw]);
      if(window.turns.length<80) requestAnimationFrame(look);
    });
  },one);
  await open(page);
  await expect.poll(()=>page.evaluate(()=>window.turns.length),{timeout:wait(9000)}).toBe(80);
  const turns=await page.evaluate(()=>window.turns);
  // It begins as flat as the picture that stood there, turns a good way, and no frame makes it jump.
  expect(Math.abs(turns[0][1])).toBeLessThan(2.5);
  expect(Math.abs(turns.at(-1)[1])).toBeGreaterThan(6);
  expect(Math.max(...turns.slice(1).map(([t,yaw],i)=>Math.abs(yaw-turns[i][1])/Math.max(16,t-turns[i][0])))).toBeLessThan(.3);
});

test('the first leaf bears the painting of the cover, the right way round in both directions',async({page})=>{
  await named(page);
  for (const route of ['/stories','/ar/stories']) {
    await open(page,route);
    await shelf(page);
    const card=first(page), shown=()=>card.evaluate(e=>+getComputedStyle(e.shadowRoot.querySelector('.page b')).opacity);
    // In a wide row the first book has its turn a little below the middle. The scroll opens a book half: there the painting would
    // be a dark strip beside the cover.
    await page.evaluate(()=>{if(innerWidth>1000) scrollBy({top:-.23*innerHeight,behavior:'instant'});});
    await expect.poll(()=>angle(card)).toBeGreaterThan(25);
    expect(await shown(),route).toBe(0);
    await card.locator('a').focus();
    await expect.poll(()=>angle(card)).toBeGreaterThan(40);
    await expect.poll(shown,route).toBe(1);
    expect(await card.evaluate(e=>{
      const print=e.shadowRoot.querySelector('.page b'), leaf=print.parentNode, over=q=>new DOMMatrix(getComputedStyle(q).transform).m11;
      return [getComputedStyle(print).backgroundImage.includes(e.querySelector('img').currentSrc),over(print)*over(leaf)>0,
        getComputedStyle(print).visibility,print.offsetWidth>e.querySelector('picture').offsetWidth*.6];
    }),route).toEqual([true,true,'visible',true]);
  }
});

test('a tap leaves no frame around the book, the keyboard draws one',async({page},info)=>{
  await open(page);
  await shelf(page);
  const card=first(page), link=card.locator('.promo-link');
  await page.evaluate(()=>addEventListener('click',e=>e.preventDefault(),true));
  const box=await card.locator('.promo-body').boundingBox();
  if(info.project.name==='phone') await page.touchscreen.tap(box.x+box.width/2,box.y-120);
  else await page.mouse.click(box.x+box.width/2,box.y-120);
  await expect(link).toBeFocused();
  await expect(card).toHaveCSS('outline-style','none');
  await expect(card).toHaveCSS('box-shadow','none');
  // The blue flash of the browser was as large as the whole card.
  expect(await link.evaluate(e=>getComputedStyle(e).getPropertyValue('-webkit-tap-highlight-color'))).toBe('rgba(0, 0, 0, 0)');
  await page.keyboard.press('Tab');
  await expect(page.locator(book).nth(1).locator('.promo-link')).toBeFocused();
  await expect(page.locator(book).nth(1)).toHaveCSS('outline-style','solid');
});

test('the search shows exactly the books that it counts',async({page})=>{
  await open(page);
  const field=page.locator('#shelf-q'), shown=page.locator(book+':visible');
  for (const word of ['charbel','joyful','padre pio','rafqa']) {
    await field.fill(word);
    const count=async()=>+(await page.locator('#shelf-count').textContent()).match(/\d+/)[0];
    await expect.poll(count).toBeLessThan(21);
    expect(await count(),word).toBeGreaterThan(0);
    await expect(shown,word).toHaveCount(await count());
    expect(await shown.evaluateAll((all,word)=>all.every(e=>(e.dataset.keywords+' '+e.textContent).toLowerCase().includes(word.split(' ').at(-1))),word),word).toBe(true);
    // The first of them stands where one begins to read.
    const [left,start]=await shown.first().evaluate(e=>[e.getBoundingClientRect().left,e.parentNode.getBoundingClientRect().left+parseFloat(getComputedStyle(e.parentNode).paddingLeft)]);
    expect(Math.abs(left-start),word).toBeLessThan(2);
  }
  await field.fill('');
  await expect(shown).toHaveCount(40);
});

test('who comes back from a story finds its book again',async({page},info)=>{
  for (const [route,card] of [['/stories','#shelf-centuries .promo-card:nth-child(4)'],['/fr/stories','#shelf-sorrowful .promo-card:nth-child(3)']]) {
    const chosen=page.locator(card), way=new RegExp(route+'$');
    const place=async label=>{
      await expect(page).toHaveURL(way);
      const at=()=>chosen.evaluate(e=>{const r=e.getBoundingClientRect();return [Math.abs(r.top+r.height/2-innerHeight/2)/innerHeight,Math.abs(r.left+r.width/2-innerWidth/2)];});
      await expect.poll(async()=>(await at())[0],label).toBeLessThan(.12);
      // On a phone also in the middle of the row that was swiped.
      if(info.project.name==='phone') expect((await at())[1],label).toBeLessThan(3);
    };
    await open(page,route);
    await chosen.evaluate(e=>e.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
    await chosen.locator('.promo-link').click();
    await expect(page.locator('#story-next')).toBeVisible();
    await page.locator('.story-shelf-link').first().click();
    await place('button of the story');
    await page.goBack();
    await expect(page.locator('#story-next')).toBeVisible();
    await page.goBack();
    await place('back in the browser');
  }
  // Who comes from elsewhere begins at the top, and a link to one case still leads there.
  await page.goto('/');
  await page.goto('/stories');
  expect(await page.evaluate(()=>scrollY)).toBe(0);
  await page.goto('/pio-story');
  await page.evaluate(()=>{location.href='/stories#shelf-jesus';});
  await expect(page).toHaveURL(/#shelf-jesus$/);
  await expect(page.locator('#shelf-jesus .shelf-head')).toBeInViewport();
});

test('a page that the browser translates stands still, every word still comes with its book, and it lives again',async({page},info)=>{
  test.skip(info.project.name!=='phone','Where the words of the neighbours wait');
  await open(page);
  await shelf(page);
  const two=async()=>(await words(page)).slice(0,2);
  await expect.poll(two).toEqual([1,0]);
  // The new language has no words for the stop button: without it nothing moves. No word may stay away for that.
  await page.evaluate(()=>{document.documentElement.lang='sv';});
  await expect(page.locator('.is-real')).toHaveCount(0);
  await swipe(page);
  await expect.poll(two).toEqual([0,1]);
  await page.evaluate(()=>{document.documentElement.lang='en';});
  await expect(page.locator('.is-real').first()).toBeAttached();
  await expect.poll(()=>angle(page.locator(book).nth(1))).toBeGreaterThan(20);
  // Nobody swipes a sheet of paper: there every book has its words, whether the shelf moves or not.
  for(const lang of ['en','sv']) {
    await page.emulateMedia({media:null});
    await page.evaluate(lang=>{document.documentElement.lang=lang;},lang);
    await shelf(page);
    await expect.poll(async()=>(await words(page)).every(v=>v===1)).toBe(false);
    await page.emulateMedia({media:'print'});
    await expect.poll(async()=>(await words(page)).every(v=>v===1),lang).toBe(true);
  }
});

test('words wait only beside the window: not after two fingers enlarge the page, not after the phone becomes a wide window',async({page},info)=>{
  if(info.project.name==='laptop') {
    await page.setViewportSize({width:900,height:1100});
    // Safari takes the zoom of two fingers off innerWidth and innerHeight. The page is laid out as before.
    await page.addInitScript(()=>{for(const side of ['innerWidth','innerHeight']) {
      const whole=Object.getOwnPropertyDescriptor(window,side).get;
      Object.defineProperty(window,side,{configurable:true,get:()=>whole.call(window)/3});
    }});
    await open(page);
    await page.locator('.promo-grid').first().evaluate(async e=>{e.scrollIntoView({block:'center',behavior:'instant'});for(let i=0;i<12;i++){e.scrollLeft+=30;await new Promise(done=>requestAnimationFrame(done));}});
    await expect(page.locator('.is-real').first()).toBeAttached();
    await page.waitForTimeout(400);
    expect((await words(page)).every(v=>v===1)).toBe(true);
    return;
  }
  await open(page);
  await shelf(page);
  await expect.poll(async()=>(await words(page)).slice(0,2)).toEqual([1,0]);
  // Two fingers enlarge the page twice and go to its right half: Safari then measures everything from there (seen in WebKit
  // with a real zoom). The book in the middle keeps its words and does not turn away.
  await page.evaluate(()=>{const box=Element.prototype.getBoundingClientRect;Element.prototype.getBoundingClientRect=function(){const r=box.call(this);r.x-=window.pan||0;return r;};window.pan=195;dispatchEvent(new Event('scroll'));});
  await page.waitForTimeout(400);
  expect((await words(page)).slice(0,2)).toEqual([1,0]);
  expect(await first(page).evaluate(e=>e.book.yaw)).toBeCloseTo(-8,0);
  await page.evaluate(()=>{window.pan=0;dispatchEvent(new Event('scroll'));});
  await page.setViewportSize({width:1440,height:900});
  await shelf(page);
  await expect.poll(async()=>(await words(page)).every(v=>v===1)).toBe(true);
});

test('on a phone the book in the middle has its words, a neighbour gets them when it comes there; until then a finger finds only its cover',async({page},info)=>{
  test.skip(info.project.name!=='phone','A row that is swiped');
  // A point at the edge of the window, as high as a part of the first book: on the side of the next book (1) or of the one before (-1).
  const point=(part,side)=>first(page).locator(part).evaluate((e,side)=>{const r=e.getBoundingClientRect();return [side*(document.dir==='rtl'?-1:1)>0?innerWidth-8:8,r.top+r.height/2];},side);
  // To which book does this point lead? -1: to none. A point outside the window would say so too.
  const found=async (part,side)=>page.locator(book).evaluateAll((cards,at)=>{const hit=document.elementFromPoint(...at);return hit?cards.findIndex(card=>card.contains(hit.closest('a'))):'outside';},await point(part,side));
  // Arabic and German stand still, and the window cuts the words of their neighbours just the same.
  for (const route of ['/stories','/ar/stories','/de/stories']) {
    await open(page,route);
    await shelf(page);
    const two=async()=>(await words(page)).slice(0,2);
    await expect.poll(two,route).toEqual([1,0]);
    // The words of the next book are there for nobody yet, so the blank place beside the words of this one leads nowhere.
    expect([await found('h4',1),await found('picture',1)],route).toEqual([-1,1]);
    // Who comes with the keyboard has the words, and the whole card.
    await page.locator(book).nth(1).locator('a').evaluate(e=>e.focus({preventScroll:true}));
    await expect.poll(two,route).toEqual([1,1]);
    expect(await found('h4',1),route).toBe(1);
    await page.evaluate(()=>document.activeElement.blur());
    await swipe(page);
    await expect.poll(two,route).toEqual([0,1]);
    expect([await found('h4',-1),await found('picture',-1),await found('picture',1)],route).toEqual([-1,0,2]);
    if(route!=='/stories') await expect(page.locator('.is-real')).toHaveCount(0);
  }
  await open(page);
  await shelf(page);
  await expect.poll(async()=>(await words(page)).slice(0,2)).toEqual([1,0]);
  await page.touchscreen.tap(...await point('h4',1));
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/stories$/);
  const second=await page.locator(book).nth(1).locator('a').evaluate(e=>e.href);
  await page.touchscreen.tap(...await point('picture',1));
  await expect(page).toHaveURL(second);
});

test('on a wide window the links under a row of books stand on one line',async({page},info)=>{
  test.skip(info.project.name!=='laptop','A row that is swiped shows one link');
  for (const route of ['/stories','/ar/stories','/de/stories']) {
    await open(page,route);
    const rows=await page.locator('.promo-grid').evaluateAll(grids=>grids.flatMap(grid=>{
      const rows=new Map();
      for(const card of grid.children) {
        const top=Math.round(card.getBoundingClientRect().top);
        rows.set(top,[...rows.get(top)||[],card.querySelector('.promo-link').getBoundingClientRect().bottom]);
      }
      return [...rows.values()];
    }));
    expect(rows.flat().length,route).toBe(route==='/stories'?40:21);
    for(const row of rows) expect(Math.max(...row)-Math.min(...row),route).toBeLessThan(1);
  }
});

test('a book stands on its board: the wood is dark along its whole foot, not only under its middle',async({page})=>{
  // A shelf that stands still: there the foot is a straight line.
  await open(page,'/de/stories');
  await shelf(page);
  const cover=first(page).locator('picture'), box=await cover.boundingBox();
  const picture=(await page.screenshot({clip:{x:box.x,y:Math.ceil(box.y+box.height),width:box.width,height:30}})).toString('base64');
  const light=await page.evaluate(async picture=>{
    const image=new Image(), canvas=document.createElement('canvas'), pen=canvas.getContext('2d');
    image.src='data:image/png;base64,'+picture;
    await image.decode();
    canvas.width=image.width; canvas.height=image.height; pen.drawImage(image,0,0);
    const mean=(x,y,w,h)=>{const {data}=pen.getImageData(...[x*image.width,y*image.height/30,w*image.width,h*image.height/30].map(Math.round));let sum=0;for(let i=0;i<data.length;i+=4) sum+=data[i]+data[i+1]+data[i+2];return sum/data.length;};
    // Under both ends and the middle: right at the foot, beside the open board in front of it.
    return [.01,.47,.93].map(x=>mean(x,0,.06,2)/mean(x,24,.06,4));
  },picture);
  for(const part of light) expect(part,JSON.stringify(light)).toBeLessThan(.45);
  // A book that lives carries this shadow with its cover.
  const near=e=>getComputedStyle(e).boxShadow.match(/rgba\(18, 5, 0, [\d.]+\) 0px 2px 3px/g)?.length;
  expect(await cover.evaluate(near)).toBe(1);
  await open(page);
  await shelf(page);
  await expect(page.locator('.is-real').first()).toBeAttached();
  await expect.poll(()=>first(page).locator('picture').evaluate(near)).toBe(1);
});

test('when the page of a story does not come, the book closes again and its cover gives its name back',async({page},info)=>{
  await page.route('**/joyful-annunciation',r=>r.abort('aborted'));
  await open(page);
  await shelf(page);
  await watch(page);
  const card=first(page), box=await card.locator('.promo-body').boundingBox(), name=()=>card.locator('picture').evaluate(e=>e.style.viewTransitionName);
  if(info.project.name==='phone') await page.touchscreen.tap(box.x+box.width/2,box.y-120);
  else await page.mouse.click(box.x+box.width/2,box.y-120);
  expect(await name()).toBe('sc-book');
  await page.mouse.move(3,3);
  // Two covers with one name: the browser would carry none of them over.
  await expect.poll(name,{timeout:wait(9000)}).toBe('');
  await expect.poll(()=>angle(card)).toBeLessThan(40);
  // Meanwhile it stood wide open.
  expect(await page.evaluate(()=>Math.max(...window.seen.flat().filter(([i])=>i===0).map(([,open])=>open)))).toBeGreaterThan(60);
  await expect(page).toHaveURL(/\/stories$/);
});

test('the last book of a row opens as wide as the first, and its light makes no row longer',async({page},info)=>{
  test.skip(info.project.name!=='phone','A row that is swiped');
  await open(page);
  const row=page.locator('#shelf-jesus .promo-grid'), last=row.locator('.promo-card').last();
  await row.evaluate(e=>{e.scrollIntoView({block:'center',behavior:'instant'});e.scrollTo({left:9999,behavior:'instant'});});
  await shelf(page,last);
  await expect.poll(()=>angle(last)).toBeGreaterThan(28);
  // Measured again while the light of the open book reaches beyond the end of the row.
  const far=()=>last.evaluate(e=>{const {grid,far}=e.book.row, s=getComputedStyle(grid);return Math.abs(far-(grid.children.length*e.offsetWidth+2*parseFloat(s.paddingLeft)-grid.clientWidth));});
  await page.evaluate(()=>{const e=document.querySelector('#shelf-modern .promo-card');e.hidden=true;});
  await page.waitForTimeout(300);
  expect(await far()).toBeLessThan(1);
  expect(await angle(last)).toBeGreaterThan(28);
  // On an upright tablet and a phone held sideways the light once made the row wider, the row snapped to its new end, the book
  // turned away, its light grew shorter, and so on without end, sixty times a second.
  for (const size of [{width:820,height:1180},{width:851,height:369}]) {
    // Also in the frame in which the window gets another size. One frame with the light of the old window was enough, and now and
    // then Chromium kept the longer row.
    await last.evaluate(e=>{
      window.beyond=-Infinity; window.on=true;
      const light=e.shadowRoot.querySelector('.spill'), pad=()=>parseFloat(getComputedStyle(e.parentNode).paddingRight);
      (function look(){
        if(!window.on) return;
        window.beyond=Math.max(window.beyond,light.getBoundingClientRect().right-e.getBoundingClientRect().right-pad());
        dispatchEvent(new Event('scroll'));
        requestAnimationFrame(look);
      })();
    });
    await page.setViewportSize(size);
    await page.waitForTimeout(wait(200));
    expect(await page.evaluate(()=>{window.on=false;return window.beyond;}),JSON.stringify(size)).toBeLessThan(1);
    await shelf(page,last);
    await row.evaluate(e=>e.scrollTo({left:9999,behavior:'instant'}));
    await rested(page);
    expect(await angle(last),JSON.stringify(size)).toBeGreaterThan(28);
    expect(await row.evaluate(e=>{const wide=e.scrollWidth, books=[...e.children].filter(b=>b.offsetWidth), pad=parseFloat(getComputedStyle(e).paddingLeft);return Math.abs(wide-Math.max(e.clientWidth,books.reduce((sum,b)=>sum+b.offsetWidth,2*pad)));}),JSON.stringify(size)).toBeLessThan(4);
  }
});

test('a mouse finds a bar under every row that goes on beside the window',async({page},info)=>{
  const phone=info.project.name==='phone';
  if(!phone) await page.setViewportSize({width:900,height:900});
  await page.goto('/stories');
  const row=page.locator('.promo-grid').first();
  await expect(row).toHaveCSS('display','flex');
  await expect(row).toHaveCSS('scrollbar-width',phone?'none':'thin');
});

test('every sentence under a book is whole, no name is torn, and the arrow follows the last word',async({page})=>{
  for (const route of ['/stories','/pl/stories','/de/stories','/pt/stories','/ar/stories','/th/stories']) {
    await page.goto(route);
    await page.evaluate(()=>document.fonts.ready);
    expect(await page.locator(book).evaluateAll(cards=>cards.flatMap(card=>{
      const out=[], name=card.querySelector('h4'), link=card.querySelector('.promo-link');
      for(const e of card.querySelectorAll('.promo-body p,.promo-body h4')) if(e.scrollHeight>e.clientHeight+3 || e.scrollWidth>e.clientWidth+1) out.push('cut: '+e.textContent);
      // Every line of the label, without the arrow and without what only the ear is told.
      const lines=[], walk=document.createTreeWalker(link,NodeFilter.SHOW_TEXT);
      while(walk.nextNode()) if(walk.currentNode.data.trim() && !walk.currentNode.parentNode.closest('[aria-hidden],.shelf-said')) { const r=document.createRange(); r.selectNodeContents(walk.currentNode); lines.push(...[...r.getClientRects()].filter(b=>b.width>2)); }
      const end=lines.sort((a,b)=>a.top-b.top).at(-1), arrow=link.querySelector('[aria-hidden]').getBoundingClientRect(), rtl=document.dir==='rtl';
      const gap=rtl?end.left-arrow.right:arrow.left-end.right;
      if(Math.abs((arrow.top+arrow.bottom)/2-(end.top+end.bottom)/2)>8 || gap<-1 || gap>16) out.push('arrow: '+link.textContent.trim()+' '+Math.round(gap));
      if(document.documentElement.lang!=='th') {
        const names=document.createTreeWalker(name,NodeFilter.SHOW_TEXT);
        while(names.nextNode()) for(const m of names.currentNode.data.matchAll(/[\p{L}\p{M}]{3,}/gu)) {
          const r=document.createRange(); r.setStart(names.currentNode,m.index); r.setEnd(names.currentNode,m.index+m[0].length);
          if(new Set([...r.getClientRects()].filter(b=>b.width>1).map(b=>Math.round(b.top))).size>1) out.push('torn: '+m[0]);
        }
      }
      return out;
    })),route).toEqual([]);
  }
});

test('only a shelf with a reader that begins with the closed book asks the browser to carry a cover over',async({page})=>{
  // Without such a reader the browser tried it at every press and reported an error.
  const rule=()=>page.evaluate(()=>[...document.styleSheets].some(sheet=>{try{return [...sheet.cssRules].some(r=>r.cssText.startsWith('@view-transition'));}catch{return false;}}));
  let living=false;
  await page.route('**/stories',async r=>{
    const answer=await r.fetch(), body=(await answer.text()).replaceAll(' data-living','');
    await r.fulfill({response:answer,body:living?body.replace('<article class="promo-card reveal"','<article data-living class="promo-card reveal"'):body});
  });
  await open(page);
  expect(await rule()).toBe(false);
  living=true;
  await open(page);
  expect(await rule()).toBe(true);
});

test('a browser that cannot say whether scripts run shows no empty strip of sky and no empty place for the search',async({browser,baseURL},info)=>{
  test.skip(info.project.name!=='phone','One size is enough');
  const context=await browser.newContext({baseURL,javaScriptEnabled:false,serviceWorkers:'block',viewport:{width:390,height:844}});
  try {
    const page=await context.newPage();
    await page.route(u=>/^https?:/.test(u.protocol) && u.origin!==new URL(baseURL).origin,r=>r.abort());
    await page.route('**/stories-shelf.css*',async r=>{const answer=await r.fetch();await r.fulfill({response:answer,body:(await answer.text()).replaceAll('(scripting: enabled)','(something-new: enabled)')});});
    await page.goto('/stories');
    expect(await page.evaluate(()=>{
      const top=document.querySelector('.shelf-head').getBoundingClientRect().top;
      const above=Math.max(...[...document.querySelectorAll('.shelf>h2,.shelf-jump a')].map(e=>e.getBoundingClientRect().bottom));
      return [top-above<48,document.querySelector('.shelf-tools').offsetHeight];
    })).toEqual([true,0]);
  } finally { await context.close(); }
});

test('stop while open, continue, print and reopen the stopped shelf',async({page},info)=>{
  await open(page);
  await shelf(page);
  const card=first(page), stop=page.locator('.sc-motion');
  await card.locator('a').focus();
  await expect.poll(()=>angle(card)).toBeGreaterThan(40);
  await stop.evaluate(e=>e.click());
  await expect.poll(()=>angle(card)).toBe(0);
  expect(await drawn(card)).toBe('none');
  await expect(page.locator('.is-real')).toHaveCount(0);
  const atRest=await flight(page);
  await page.waitForTimeout(200);
  expect(await flight(page)).toBe(atRest);
  await open(page);
  await expect(page.locator('html')).toHaveAttribute('data-sc-still','');
  await shelf(page);
  await first(page).locator('a').focus();
  await page.waitForTimeout(180);
  expect(await angle(first(page))).toBe(0);
  await stop.evaluate(e=>e.click());
  await expect.poll(()=>angle(first(page))).toBeGreaterThan(40);
  await page.emulateMedia({media:'print'});
  await expect.poll(()=>angle(first(page))).toBe(0);
  expect(await drawn(first(page))).toBe('none');
  // On paper no row is swiped, no book is cut by the end of a sheet, and the shadow of the case does not cover the first row. A sheet
  // may be as narrow as a phone.
  expect(await page.locator('.promo-grid').first().evaluate(e=>[getComputedStyle(e).display,[...e.children].every(card=>card.getBoundingClientRect().right<=e.getBoundingClientRect().right+1),
    getComputedStyle(e.children[0]).breakInside,getComputedStyle(e.previousElementSibling,'::after').display])).toEqual(['grid',true,'avoid','none']);
  // No wood under the black letters, no soft shadow, which a Mac prints as a grey box, and no row of doors that the sheet cuts.
  expect(await first(page).evaluate(e=>[getComputedStyle(e,'::before').display,getComputedStyle(e,'::after').display,getComputedStyle(document.querySelector('.shelf-jump')).display,
    getComputedStyle(e.querySelector('img')).boxShadow.match(/-?[\d.]+px/g).join(' ')])).toEqual(['none','none','none','0px 0px 0px 2px']);
});

// Chromium reports no change of a medium that a frame has just read, and a book that moves asks in every frame. So the medium
// is changed without page.emulateMedia: that records a picture, the browser looks at the medium earlier, and nothing is missed.
for (const [name,change] of [['paper',{media:'print'}],['a new wish for less motion',{features:[{name:'prefers-reduced-motion',value:'reduce'}]}]]) {
  test(`${name}: also a book that is just opening closes at once, and opens again afterwards`,async({page})=>{
    const chrome=await page.context().newCDPSession(page);
    await open(page);
    await shelf(page);
    await first(page).locator('a').focus();
    for (let round=1;round<4;round++) {
      await page.waitForFunction(()=>document.querySelector('.promo-card').book.open>40);
      await chrome.send('Emulation.setEmulatedMedia',change);
      await new Promise(done=>setTimeout(done,wait(400)));
      expect(await angle(first(page)),`round ${round}`).toBe(0);
      await expect(page.locator('.is-real')).toHaveCount(0);
      await chrome.send('Emulation.setEmulatedMedia',{media:'',features:[]});
    }
    await expect.poll(()=>angle(first(page))).toBeGreaterThan(40);
  });
}

test('the shelf is complete while its script is delayed or refused, and nothing moves when it comes',async({page})=>{
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await page.route('**/shelf.js',async r=>{await gate;await r.continue();});
  const requested=page.waitForRequest('**/shelf.js',{timeout:wait(9000)});
  await page.goto('/stories');
  await requested;
  await page.evaluate(()=>document.fonts.ready);
  const positions=()=>page.evaluate(()=>['h1','.shelf-tools','.shelf-head','.promo-grid','.promo-card h4','.promo-card:nth-child(2)','.footer'].map(q=>{
    const {x,y,width,height}=document.querySelector(q).getBoundingClientRect();
    return [x,y,width,height];
  }));
  const before=await positions();
  expect(await page.locator(book+' picture').evaluateAll(pictures=>pictures.every(p=>getComputedStyle(p).transform==='none' && getComputedStyle(p).boxShadow!=='none'))).toBe(true);
  release();
  await expect(page.locator('.shelf-flight')).toBeAttached();
  await expect(page.locator('.is-real').first()).toBeAttached();
  expect(await positions()).toEqual(before);
  await page.route('**/shelf.js',r=>r.abort());
  await page.reload();
  await expect(page.locator('.shelf-flight')).toHaveCount(0);
  await expect(first(page).locator('img')).toHaveCSS('object-fit','contain');
  await first(page).locator('a').click();
  await expect(page.locator('#story-next')).toBeVisible();
});

for (const [route,width,height] of [['/ar/stories',320,568],['/de/stories',320,568],['/de/stories',844,390],['/stories',820,1180],['/stories',1024,768],['/ru/stories',1366,768],['/stories',1920,1080]]) {
  test(`the case, its books and links stay in bounds at 100 and 200 percent on ${route}, ${width} px`,async({page},info)=>{
    test.skip(info.project.name!=='laptop','Explicit window');
    await page.setViewportSize({width,height});
    await named(page);
    await open(page,route);
    const titles=[];
    for(const size of [16,32]){
      await page.evaluate(px=>document.documentElement.style.fontSize=px+'px',size);
      await shelf(page);
      const card=first(page);
      await card.locator('a').focus();
      await shelf(page);
      await expect.poll(()=>angle(card)).toBeGreaterThan(43);
      await next(page);
      const shape=await card.evaluate(e=>{
        const cover=e.querySelector('picture'), r=cover.getBoundingClientRect(), grid=e.parentNode.getBoundingClientRect(), rtl=document.dir==='rtl';
        const hinge=e.getBoundingClientRect().left+cover.offsetLeft+(rtl?cover.offsetWidth:0);
        return {width:innerWidth,page:document.documentElement.scrollWidth<=innerWidth+1,
          // The cover turns about its spine and opens to the other side, over the board, under the name of the shelf.
          spine:Math.abs((rtl?r.right:r.left)-hinge)<cover.offsetWidth*.16,
          low:r.bottom<=grid.top+parseFloat(getComputedStyle(e,'::before').height)+6,
          links:[...document.querySelectorAll('.shelf-section .promo-link')].every(a=>a.offsetHeight>=44 && a.scrollWidth<=a.clientWidth+2)};
      });
      expect(shape).toEqual({width,page:true,spine:true,low:true,links:true});
      // No word of a name on the wood is cut in two, however large the letters are.
      expect(await page.locator('.shelf-head h3').evaluateAll(names=>names.flatMap(name=>{
        const cut=[], walk=document.createTreeWalker(name,NodeFilter.SHOW_TEXT);
        while(walk.nextNode()) for(const m of walk.currentNode.data.matchAll(/[\p{L}]{3,}/gu)) {
          const r=document.createRange(); r.setStart(walk.currentNode,m.index); r.setEnd(walk.currentNode,m.index+m[0].length);
          if(new Set([...r.getClientRects()].filter(b=>b.width>1).map(b=>Math.round(b.top))).size>1) cut.push(m[0]);
        }
        return cut;
      })),`${size} px`).toEqual([]);
      titles.push(await page.locator(book+' h4').evaluateAll(all=>all.map(e=>parseFloat(getComputedStyle(e).fontSize))));
    }
    // The titles grow with the letters, also in narrow columns, where a longer word would be torn.
    expect(Math.min(...titles[1].map((px,i)=>px/titles[0][i]))).toBeGreaterThan(1.1);
  });
}

for (const mode of ['forced','reduced','saveData','no WebGL2','no graphics card','no scripts']) {
  test.describe(mode,()=>{
    test.use({javaScriptEnabled:mode!=='no scripts'});
    test('the still books stay closed and readable',async({page},info)=>{
      test.skip(info.project.name!=='phone','Phone preferences');
      if(mode==='forced')await page.emulateMedia({forcedColors:'active'});
      if(mode==='reduced')await page.emulateMedia({reducedMotion:'reduce'});
      if(mode==='no WebGL2')await page.addInitScript(()=>{window.WebGL2RenderingContext=undefined;});
      if(mode==='no graphics card')await page.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null;});
      if(mode==='saveData')await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
      if(mode==='no scripts')await page.goto('/stories');
      else await open(page);
      await shelf(page);
      const card=first(page);
      await card.locator('a').focus();
      await page.waitForTimeout(250);
      expect(await drawn(card)).toBe('none');
      await expect(page.locator('.is-real')).toHaveCount(0);
      // Nothing can move: a button for it would only change the other pages.
      await expect(page.locator('.sc-motion').filter({visible:true})).toHaveCount(0);
      await expect(card.locator('img')).toHaveCSS('object-fit','contain');
      await expect(card.locator('a')).toBeVisible();
      if(mode!=='forced') expect(await card.locator('picture').evaluate(e=>[getComputedStyle(e).backgroundImage.includes('linen'),getComputedStyle(e,'::after').content.startsWith('"The Annunciation"')])).toEqual([true,true]);
    });
  });
}
