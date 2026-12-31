const { test, expect, chromium, firefox, webkit } = require('@playwright/test');
const arabicLetters = require('./helpers/arabic-letters');
const letters = require('./helpers/letters');
const { existsSync, readFileSync } = require('node:fs');
const { createServer, get } = require('node:http');
const { gzipSync } = require('node:zlib');

test.use({serviceWorkers:'block'});
test.beforeEach(async ({context,baseURL},info)=>{
  test.skip(!['phone','laptop'].includes(info.project.name),'The shelf is a swipe row or grid. Other sizes are explicit below.');
  await context.addInitScript(()=>{window.__MARSHARBEL_QA__={runner:'books'};});
  await context.route(u=>/^https?:/.test(u.protocol) && u.origin!==new URL(baseURL).origin,r=>r.abort());
  await arabicLetters(context);
});

const book='.shelf-section .promo-card';
const first=page=>page.locator(book).first();
async function open(page,route='/stories') {
  await page.goto(route);
  await expect(page.locator('.shelf-flight')).toHaveAttribute('aria-hidden','true',{timeout:9000});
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
// Where the three paper cranes are and how large: [x, y, size] in points of their canvas.
const flight=page=>page.locator('.shelf-flight').evaluate(e=>JSON.stringify(e.birds?.map(b=>b.at?.map(v=>+v.toFixed(2)))||null));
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
  // Down on the board: each keel (a quarter of its size under its middle) touches the lower edge of the sky.
  const landed=()=>page.locator('.shelf-flight').evaluate(e=>e.birds.every(({at:[,y,size]})=>Math.abs(y+size*.26-e.clientHeight)<2));
  await expect.poll(landed,{timeout:11000}).toBe(true);
  await page.waitForTimeout(400);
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
  // At rest nothing asks for another frame.
  expect(await page.evaluate(()=>new Promise(done=>{let n=0;const ask=window.requestAnimationFrame;window.requestAnimationFrame=f=>{n++;return ask(f);};setTimeout(()=>{window.requestAnimationFrame=ask;done(n);},400);}))).toBe(0);
  for (const file of ['shelf.js','shelf-birds.js','stories-shelf.css']) {
    expect(gzipSync(readFileSync(require.resolve('../'+file))).length,file).toBeLessThan(file==='shelf.js'?8192:4096);
  }
});

test('a crane that is touched flies a short round and sits down again, and no button loses its touch',async({page},info)=>{
  await open(page);
  await expect.poll(()=>page.locator('.shelf-flight').evaluate(e=>e.birds?.every(({at})=>at&&Math.abs(at[1]+at[2]*.26-e.clientHeight)<2)),{timeout:11000}).toBe(true);
  await page.waitForTimeout(400);
  const home=await flight(page), [,[x,y]]=JSON.parse(home), box=await page.locator('.shelf-flight').boundingBox();
  if(info.project.name==='phone') await page.touchscreen.tap(box.x+x,box.y+y);
  else await page.mouse.click(box.x+x,box.y+y);
  await expect.poll(async()=>y-JSON.parse(await flight(page))[1][1]).toBeGreaterThan(18);
  await expect.poll(()=>flight(page),{timeout:9000}).toBe(home);
  await expect(page).toHaveURL(/\/stories$/);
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
    const covers=[...document.querySelectorAll('.promo-card picture')];
    return {cover:top(covers[0]),tall:covers[0].offsetHeight,window:innerHeight,title:top(document.querySelector('h1')),
      short:says('Short answer:')?.textContent.trim(),shortAt:top(says('Short answer:')),last:top(covers.at(-1)),
      every:says('Every saint here')?.textContent.trim(),everyAt:top(says('Every saint here')),saints:top(document.querySelector('#shelf-lebanon'))};
  });
  expect(at.title).toBeLessThan(at.cover);
  // At least half of the first cover, with its painting.
  expect(at.window-at.cover).toBeGreaterThan(at.tall*.5);
  expect(at.shortAt).toBeGreaterThan(at.last);
  // "Choose a story below" still stands above the saints.
  expect(at.everyAt).toBeGreaterThan(at.cover);
  expect(at.everyAt).toBeLessThan(at.saints);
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
  const pass=async (from,to)=>{for(let i=0;i<=24;i++){await page.evaluate(part=>{const r=document.querySelector('.promo-card picture').getBoundingClientRect();scrollTo({top:scrollY+r.top+r.height/2-innerHeight*part,behavior:'instant'});},from+(to-from)*i/24);await page.waitForTimeout(90);}};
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
  // The page goes up under a finger that began on the book.
  await record();
  await touch('touchStart',[{x:200,y:520}]);
  for(let i=1;i<=14;i++){await touch('touchMove',[{x:200,y:520-i*16}]);await page.waitForTimeout(16);}
  await touch('touchEnd');
  await page.waitForTimeout(300);
  const scrolled=await line();
  expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(0);
  expect(scrolled.some(([,,held])=>held)).toBe(false);
  expect(Math.max(...scrolled.map(([,open])=>open))).toBeLessThan(33);
  // A finger rests: at least a tenth of a second passes before the cover follows, and no frame makes it jump.
  await shelf(page);
  await expect.poll(()=>angle(card)).toBeGreaterThan(28);
  const box=await card.locator('.promo-body').boundingBox();
  await record();
  await touch('touchStart',[{x:box.x+box.width/2,y:box.y-140}]);
  await expect.poll(()=>angle(card)).toBeGreaterThan(55);
  await touch('touchCancel');
  await expect.poll(()=>angle(card)).toBeLessThan(33);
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
      before.add(Object.values(document.querySelector('.is-real>picture').getBoundingClientRect().toJSON()).join());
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
  await expect(page.locator('.shelf-flight')).toHaveCount(1,{timeout:9000});
  await first(page).locator('a').focus();
  await expect.poll(()=>angle(first(page)),{timeout:9000}).toBeGreaterThan(15);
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
    await expect(page.locator('.shelf-flight')).toHaveAttribute('aria-hidden','true',{timeout:9000});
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
    }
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
  await page.waitForTimeout(300);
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
  await expect(page.locator('.shelf-words')).toBeHidden();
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
  // On paper no row is swiped, no book is cut by the end of a sheet, and the shadow of the case does not cover the first row.
  if(info.project.name==='laptop') expect(await page.locator('.promo-grid').first().evaluate(e=>[getComputedStyle(e).display,[...e.children].every(card=>card.getBoundingClientRect().right<=e.getBoundingClientRect().right+1),
    getComputedStyle(e.children[0]).breakInside,getComputedStyle(e.previousElementSibling,'::after').display])).toEqual(['grid',true,'avoid','none']);
});

test('the shelf is complete while its script is delayed or refused, and nothing moves when it comes',async({page})=>{
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await page.route('**/shelf.js',async r=>{await gate;await r.continue();});
  const requested=page.waitForRequest('**/shelf.js',{timeout:9000});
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

for (const [route,width,height] of [['/ar/stories',320,568],['/de/stories',320,568],['/de/stories',844,390],['/stories',820,1180],['/ru/stories',1366,768],['/stories',1920,1080]]) {
  test(`the case, its books and links stay in bounds at 100 and 200 percent on ${route}, ${width} px`,async({page},info)=>{
    test.skip(info.project.name!=='laptop','Explicit window');
    await page.setViewportSize({width,height});
    await named(page);
    await open(page,route);
    for(const size of [16,32]){
      await page.evaluate(px=>document.documentElement.style.fontSize=px+'px',size);
      await shelf(page);
      const card=first(page);
      await card.locator('a').focus();
      await shelf(page);
      await expect.poll(()=>angle(card)).toBeGreaterThan(43);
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
    }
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
      await expect(card.locator('img')).toHaveCSS('object-fit','contain');
      await expect(card.locator('a')).toBeVisible();
      if(mode!=='forced') expect(await card.locator('picture').evaluate(e=>[getComputedStyle(e).backgroundImage.includes('linen'),getComputedStyle(e,'::after').content.startsWith('"The Annunciation"')])).toEqual([true,true]);
    });
  });
}
