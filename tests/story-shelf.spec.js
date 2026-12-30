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
async function shelf(page) {
  await first(page).evaluate(e=>scrollTo({top:scrollY+e.getBoundingClientRect().top-95,behavior:'instant'}));
}
// Arabic and German wait for a native reader's yes to the two words of the stop button. Until then their shelves stand still.
async function named(page) {
  await page.route('**/menu-words.js*',async r=>{
    const answer=await r.fetch();
    await r.fulfill({response:answer,body:await answer.text()+"\nfor (const l of ['ar','de']) Object.assign(window.SC_MENU_WORDS[l],{'motion.stop':'stop','motion.play':'play'});"});
  });
}
const angle=card=>card.locator('picture').evaluate(e=>parseFloat(e.style.getPropertyValue('--open'))||0);
const flight=page=>page.locator('.paper-bird').first().getAttribute('transform');

test('morning unfolds above the words and settles with no work left running',async({page})=>{
  await open(page);
  const birds=page.locator('.paper-bird');
  await expect(birds).toHaveCount(3);
  const a=await flight(page);
  await expect.poll(()=>flight(page)).not.toBe(a);
  await expect.poll(()=>birds.evaluateAll(nodes=>nodes.every(e=>Math.abs(e.getCTM().f-e.ownerSVGElement.clientHeight+1)<.2)),{timeout:11000}).toBe(true);
  const end=await flight(page);
  await page.waitForTimeout(250);
  expect(await flight(page)).toEqual(end);
  expect(await page.evaluate(()=>document.querySelector('.shelf-flight').getBoundingClientRect().bottom<document.querySelector('h1').getBoundingClientRect().top)).toBe(true);
  const ink=await letters(page,'.hero h1,.hero .kicker,.hero p');
  expect(ink.length).toBeGreaterThan(0);
  expect(letters.bad(ink)).toEqual([]);
  for (const file of ['shelf.js','stories-shelf.css']) {
    expect(gzipSync(readFileSync(require.resolve('../'+file))).length).toBeLessThan(file.endsWith('.js')?8192:4096);
  }
});

test('the books take turns in reading order and the whole paintings stay on their covers', async ({page},info)=>{
  await open(page);
  await expect(page.locator(book)).toHaveCount(40);
  await page.evaluate(()=>{
    window.wave=[];
    new MutationObserver(()=>{
      const active=[...document.querySelectorAll('.promo-card picture')].map((p,i)=>p.style.getPropertyValue('--open') ? i : -1).filter(i=>i>=0);
      if(active.length && window.wave.at(-1)?.join()!==active.join()) window.wave.push(active);
    }).observe(document.querySelector('.shelf'),{subtree:true,attributes:true,attributeFilter:['style']});
  });
  await shelf(page);
  await expect(first(page).locator('.book-light')).toHaveAttribute('aria-hidden','true');
  await expect(first(page).locator('.book-light > g')).toHaveCount(6); // Five sparks and the page.
  await expect.poll(()=>angle(first(page))).toBe(0);
  if(info.project.name==='phone') {
    const light=page.locator('.shelf-glint').first();
    await expect.poll(()=>light.evaluate(el=>el.style.getPropertyValue('--sun'))).not.toBe('');
    await page.locator('.promo-grid').first().evaluate(e=>e.scrollTo({left:e.clientWidth,behavior:'instant'}));
  }
  await expect.poll(()=>page.evaluate(()=>window.wave.slice(0,2))).toEqual([[0],[1]]);
  expect(await page.locator(book+' img').evaluateAll(images=>images.every(i=>{
    const s=getComputedStyle(i), p=i.closest('picture');
    return s.objectFit==='contain' && s.scale==='none' && getComputedStyle(p,'::before').backgroundImage.includes('repeating-linear-gradient');
  }))).toBe(true);
});

test('on a phone each book opens when a child has swiped to it, never beyond the edge',async({page},info)=>{
  test.skip(info.project.name!=='phone','The swipe row');
  for (const route of ['/stories','/fr/stories']) {
    await open(page,route);
    await page.evaluate(()=>{
      window.turns={};
      const books=[...document.querySelectorAll('.promo-grid')[0].children].map(c=>c.querySelector('picture'));
      requestAnimationFrame(function look(){
        books.forEach((b,i)=>{
          const open=parseFloat(b.style.getPropertyValue('--open'))||0, {left,right,width}=b.getBoundingClientRect();
          if(open>(window.turns[i]?.[0]||0)) window.turns[i]=[open,(Math.min(innerWidth,right)-Math.max(0,left))/width];
        });
        requestAnimationFrame(look);
      });
    });
    await shelf(page);
    const turns=()=>page.evaluate(()=>window.turns);
    await expect.poll(async()=>(await turns())[0]?.[0]||0,{timeout:9000}).toBeGreaterThan(30);
    // Long enough for the next one, if it did not wait for the child.
    await page.waitForTimeout(1900);
    expect(Object.keys(await turns())).toEqual(['0']);
    for (const n of [1,2]) {
      await page.locator('.promo-grid').first().evaluate((g,n)=>g.scrollTo({left:g.children[n].offsetLeft-g.children[0].offsetLeft,behavior:'smooth'}),n);
      await expect.poll(async()=>(await turns())[n]?.[0]||0,{timeout:9000}).toBeGreaterThan(30);
      expect((await turns())[n][1],'seen part of book '+(n+1)).toBeGreaterThan(.93);
    }
  }
});

test('a book whose painting comes late waits for it before it opens',async({page})=>{
  let release;
  const gate=new Promise(done=>{release=done;});
  await page.route('**/media/mysteries/j1.webp',async r=>{await gate;await r.continue();});
  await open(page);
  await shelf(page);
  await page.waitForTimeout(1500);
  expect(await angle(first(page))).toBe(0);
  await expect(first(page).locator('.book-light')).toHaveCount(0);
  release();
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
      document.addEventListener('DOMContentLoaded',()=>new MutationObserver(()=>{
        document.querySelectorAll('.promo-card picture').forEach((p,i)=>{
          if(parseFloat(p.style.getPropertyValue('--open'))>15 && window.turns.at(-1)!==i) window.turns.push(i);
        });
      }).observe(document.querySelector('main'),{subtree:true,attributes:true,attributeFilter:['style']}));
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

test('half a painting opens no book, and the row waits for the rest of it',async({page,baseURL})=>{
  await stuck(page,baseURL,async (finish,turns)=>{
    await page.waitForTimeout(1500);
    expect(await turns()).toEqual([]);
    await expect(first(page).locator('.book-light')).toHaveCount(0);
    finish();
    await expect.poll(async()=>(await turns())[0],{timeout:9000}).toBe(0);
    expect(await first(page).locator('img').evaluate(i=>i.complete)).toBe(true);
  });
});

test('half a painting opens for no finger, mouse or key, and the way to the story never waits',async({page,baseURL},info)=>{
  await stuck(page,baseURL,async finish=>{
    const card=first(page), link=card.locator('.promo-link'), phone=info.project.name==='phone';
    await link.focus();
    await page.waitForTimeout(400);
    expect(await angle(card),'focus').toBe(0);
    const box=await card.locator('picture').boundingBox();
    if(!phone) {
      await page.mouse.move(box.x+60,box.y+60);
      await page.waitForTimeout(400);
      expect(await angle(card),'mouse').toBe(0);
    }
    await card.locator('.promo-link').dispatchEvent('pointerdown',{button:0,bubbles:true,pointerType:phone?'touch':'mouse'});
    await page.waitForTimeout(300);
    expect(await angle(card),'press').toBe(0);
    await expect(card.locator('.book-light')).toHaveCount(0);
    // The finger still rests there when the rest of the painting comes.
    finish();
    await expect.poll(()=>angle(card)).toBe(78);
    await card.locator('.promo-link').dispatchEvent('pointerup',{bubbles:true});
  });
  await stuck(page,baseURL,async ()=>{
    await first(page).locator('.promo-link').click();
    await expect(page).toHaveURL(/\/joyful-annunciation$/);
  });
});

test('a row passes over a painting that stays away, and the eye never has to jump back',async({page,baseURL},info)=>{
  test.skip(info.project.name!=='laptop','A whole row in sight');
  await stuck(page,baseURL,async (finish,turns)=>{
    await expect.poll(async()=>(await turns()).length,{timeout:12000}).toBeGreaterThan(1);
    expect((await turns()).slice(0,2)).toEqual([1,2]);
    finish();
    await expect.poll(()=>first(page).locator('img').evaluate(i=>i.complete)).toBe(true);
    await page.waitForTimeout(3000);
    expect(await turns()).not.toContain(0);
    // Coming back to the row is a new beginning for the book that was late.
    await page.evaluate(()=>scrollTo({top:document.body.scrollHeight,behavior:'instant'}));
    await expect(first(page).locator('picture')).not.toBeInViewport();
    await page.waitForTimeout(100);
    await shelf(page);
    await expect.poll(async()=>(await turns()).includes(0),{timeout:9000}).toBe(true);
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

test('focus, a wide press and a real story page turn keep the same link and return route',async({page},info)=>{
  await open(page);
  await shelf(page);
  const card=first(page),link=card.locator('.promo-link');
  await link.focus();
  await expect(link).toBeFocused();
  await expect.poll(()=>angle(card)).toBeGreaterThan(50);
  await expect(card).toHaveCSS('outline-style','solid');
  const box=await card.locator('picture').boundingBox();
  expect(await page.evaluate(({x,y,width,height})=>document.elementFromPoint(x+width/2,y+height/2).closest('a')?.pathname,box)).toBe('/joyful-annunciation');
  // If a future turn handler cancels the link to run a transition, the
  // native click will be marked as prevented by the time it reaches window.
  await page.evaluate(()=>window.addEventListener('click',e=>{
    sessionStorage.setItem('shelf-default',String(!e.defaultPrevented));
  },{once:true}));
  if(info.project.name==='phone') {
    const cdp=await page.context().newCDPSession(page);
    const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
    const points=[{x:box.x+box.width/2,y:box.y+box.height/2}];
    await touch('touchStart',points);
    await expect.poll(()=>angle(card)).toBeGreaterThan(70);
    await touch('touchCancel',[]);
    await expect(page).toHaveURL(/\/stories$/);
    await touch('touchStart',points);
    await touch('touchEnd',[]);
  } else {
    await page.mouse.move(box.x+40,box.y+50);
    await page.mouse.down();
    expect(await angle(card)).toBeGreaterThan(70);
    await page.mouse.up();
  }
  await expect(page).toHaveURL(/\/joyful-annunciation$/);
  expect(await page.evaluate(()=>sessionStorage.getItem('shelf-default'))).toBe('true');
  await expect(page.locator('.book-light,.shelf-flight')).toHaveCount(0);
  await expect(page.locator('#story-step')).toContainText('Page 1');
  await page.locator('#story-next').click();
  await expect(page.locator('#story-step')).toContainText('Page 2');
  await page.locator('.story-shelf-link').first().click();
  await expect(page).toHaveURL(/\/stories$/);
  await expect(page.locator('.shelf-flight')).toBeVisible();
});

test('the paper light holds for a pointer, closes on leave, and search keeps the keyboard route', async ({page},info)=>{
  test.skip(info.project.name!=='laptop','Mouse and keyboard');
  await open(page);
  await shelf(page);
  const card=first(page);
  await card.hover();
  await expect.poll(()=>angle(card)).toBe(54);
  await page.mouse.move(3,3);
  await expect.poll(()=>angle(card)).toBe(0);
  await page.locator('#shelf-q').fill('charbel');
  const chosen=page.locator(book+':visible').first();
  await chosen.locator('a').focus();
  await expect.poll(()=>angle(chosen)).toBeGreaterThan(45);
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

test('stop while open, continue, print and reopen the stopped shelf',async({page})=>{
  await open(page);
  await shelf(page);
  const card=first(page), stop=page.locator('.sc-motion');
  await card.locator('a').focus();
  await expect.poll(()=>angle(card)).toBeGreaterThan(40);
  await stop.evaluate(e=>e.click());
  await expect.poll(()=>angle(card)).toBe(0);
  const atRest=await flight(page);
  await page.waitForTimeout(200);
  expect(await flight(page)).toBe(atRest);
  expect(await angle(card)).toBe(0);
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
});

test('the original shelf works while its new script is delayed or refused',async({page})=>{
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await page.route('**/shelf.js',async r=>{await gate;await r.continue();});
  const requested=page.waitForRequest('**/shelf.js',{timeout:9000});
  await page.goto('/stories');
  await requested;
  await page.evaluate(()=>document.fonts.ready);
  const positions=()=>page.evaluate(()=>['h1','.shelf-tools','.promo-grid','.promo-card h4','.footer'].map(q=>{
    const {x,y,width,height}=document.querySelector(q).getBoundingClientRect();
    return [x,y,width,height];
  }));
  const before=await positions();
  expect(await page.locator(book+' picture').evaluateAll(pictures=>pictures.every(p=>
    getComputedStyle(p).containerType==='normal' && getComputedStyle(p.querySelector('img')).transform==='none'
  ))).toBe(true);
  release();
  await expect(page.locator('.shelf-flight')).toBeAttached();
  expect(await positions()).toEqual(before);
  await page.route('**/shelf.js',r=>r.abort());
  await page.reload();
  await expect(page.locator('.shelf-flight')).toHaveCount(0);
  await expect(first(page).locator('img')).toHaveCSS('object-fit','contain');
  await first(page).locator('a').click();
  await expect(page.locator('#story-next')).toBeVisible();
});

for (const [route,width,height] of [['/ar/stories',320,568],['/de/stories',844,390],['/ru/stories',1366,768],['/stories',1920,1080]]) {
  test('the board, spine and links stay in bounds at 100 and 200 percent on '+route,async({page},info)=>{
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
      await expect.poll(()=>angle(card)).toBeGreaterThan(48);
      const shape=await card.evaluate(e=>{
        const cover=e.querySelector('img'),picture=e.querySelector('picture'),r=cover.getBoundingClientRect(),b=picture.getBoundingClientRect();
        return [innerWidth,document.documentElement.scrollWidth<=innerWidth+1,
          r.top>=b.top && r.bottom<=b.bottom && r.left>=b.left && r.right<=b.right,
          Math.abs((document.dir==='rtl'?b.right-r.right:r.left-b.left)-b.width*.06)<2,
          [...document.querySelectorAll('.shelf-section .promo-link')].every(a=>a.offsetHeight>=44 && a.scrollWidth<=a.clientWidth+2)];
      });
      expect(shape).toEqual([width,true,true,true,true]);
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
      expect(await angle(card)).toBe(0);
      await expect(card.locator('img')).toHaveCSS('object-fit','contain');
      await expect(card.locator('a')).toBeVisible();
    });
  });
}
