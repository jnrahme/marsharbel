const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const arabicLetters = require('./helpers/arabic-letters');
const letters = require('./helpers/letters');

test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ context, baseURL }, info) => {
  test.skip(!['phone','laptop'].includes(info.project.name), 'Also resizes to the boundaries and to landscape.');
  await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'places' }; });
  await context.route(u => /^https?:/.test(u.protocol) && u.origin !== new URL(baseURL).origin, r => r.abort());
  await arabicLetters(context);
});

const scene = '.way-view';
async function open(page, route='/travel') {
  await page.goto(route);
  await expect(page.locator('.way-path')).toHaveAttribute('aria-hidden', 'true', { timeout: 9000 });
  await expect(page.locator(scene)).toHaveAttribute('aria-hidden','true');
  await page.evaluate(() => document.fonts.ready);
}
async function reach(page, selector, at=70) {
  await page.locator(selector).first().evaluate((el, y) => scrollTo({top: scrollY+el.getBoundingClientRect().top-y, behavior:'instant'}), at);
}
async function frames(page) {
  await page.addInitScript(() => {
    window.ridges = [];
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (image,...args) {
      if (this.canvas.matches('.way-view') && image.width === this.canvas.width && !args[1]) {
        window.ridges.push(performance.now());
      }
      return draw.call(this,image,...args);
    };
  });
}

test('the way waits for the picture and the saved choice, without moving a word', async ({page}) => {
  let release;
  const gate = new Promise(resolve => { release=resolve; });
  await page.addInitScript(() => localStorage.setItem('scStill','1'));
  await page.route('**/way.js', async r => { await gate; await r.continue(); });
  const asked=page.waitForRequest('**/way.js',{timeout:9000});
  await page.goto('/travel');
  await asked;
  const boxes = () => page.evaluate(() => [...document.querySelectorAll('main h1,main img,.travel-directory h2,.footer')].map(e=>{
    const {x,y,width,height}=e.getBoundingClientRect();
    return [x,y,width,height];
  }));
  await page.evaluate(() => document.fonts.ready);
  expect(await page.locator('.travel-hero-image img').evaluate(i=>i.complete && i.naturalWidth>0)).toBe(true);
  const before=await boxes();
  release();
  await expect(page.locator('.way-lamp > g[opacity="1"]')).toHaveCount(17);
  expect(await boxes()).toEqual(before);
  await expect(page.locator('.sc-motion')).toHaveCount(1);
  await expect(page.locator('.way-walker')).toHaveAttribute('opacity','0');
  expect(await page.evaluate(()=> {
    const times=performance.getEntriesByType('resource');
    return times.find(e=>e.name.endsWith('/way.js')).startTime >= times.find(e=>e.name.includes('winter-panorama')).responseEnd;
  })).toBe(true);
  for(const file of ['way.js','travel.css']) {
    expect(gzipSync(readFileSync(require.resolve('../'+file))).length).toBeLessThan(file.endsWith('.js') ? 8192 : 4096);
  }
});

for(const [route, width, height] of [
  ['/travel',320,568], ['/ar/travel',844,390], ['/qadisha-valley',390,844],
  ['/visit-annaya',820,1180], ['/saint-charbel-places-lebanon',1920,1080]
]) {
  test('the light has its own room even with double letters on '+route, async ({page},info) => {
    test.skip(info.project.name!=='laptop','Explicit windows');
    await page.setViewportSize({width,height});
    await open(page,route);
    for (const size of [16,32]) {
      await page.evaluate(async px=>{
        document.documentElement.style.fontSize=px+'px';
        await document.fonts.ready;
      },size);
      await expect.poll(() => page.evaluate(() => {
        const box = e=>e.getBoundingClientRect(), list=q=>Array.from(document.querySelectorAll(q));
        const rail=document.querySelector('.way-path'), area=box(rail);
        const path=rail.querySelector(':scope > path'), issues=[];
        const rtl=document.dir==='rtl';
        if (Math.abs(area.bottom-box(document.querySelector('.way-view')).top)>1) issues.push('gap');
        if (document.documentElement.scrollWidth>innerWidth+1) issues.push('overflow');
        if (getComputedStyle(rail).pointerEvents!=='none') issues.push('pointer');
        if ((getComputedStyle(rail).transform!=='none')!==rtl) issues.push('direction');
        const cards=list('.travel-place');
        const links=list('main a,main img,main h1,main h2,main h3,main p,main summary').map(box).filter(r=>r.width && r.bottom>area.top+1);
        const limit=path.getBBox().x+path.getBBox().width;
        if (links.some(r=>(rtl ? area.right-r.right : r.left-area.left)<limit+3)) issues.push('margin');
        const lamps=list('.way-lamp');
        if (lamps.length<cards.length+list('.travel-directory h2,main > .section > h2').length) issues.push('lamps');
        for(const r of lamps.map(box)) {
          if(links.some(b=>r.right>b.left+.5 && r.left<b.right-.5 && r.bottom>b.top+.5 && r.top<b.bottom-.5)) issues.push('overlap');
        }
        for(const photo of list('main img')) {
          const s=getComputedStyle(photo);
          if(s.transform!=='none'||s.filter!=='none') issues.push('photo');
        }
        return issues;
      })).toEqual([]);
    }
    expect(await page.evaluate(()=>innerWidth)).toBe(width);
  });
}

test('each stop keeps its light and the original photo card still takes a tap', async ({page},info)=>{
  await open(page);
  const count=()=>page.locator('.way-lamp > g[opacity="1"]').count();
  const before=await count();
  const card=page.locator('.travel-place[href="/qadisha-valley"]');
  await reach(page,'.travel-destination-list');
  await expect.poll(count).toBeGreaterThan(before+3);
  const lit=await count();
  await reach(page,'.travel-chapters');
  await expect.poll(()=>page.locator('.way-walker').getAttribute('opacity')).toBe('1');
  expect(await count()).toBeGreaterThanOrEqual(lit);
  await card.focus();
  await expect(card).toBeFocused();
  await expect(card).not.toHaveCSS('transform','none');
  await expect(card).not.toHaveCSS('box-shadow','none');
  if(info.project.name==='phone') await card.tap();
  else await card.click();
  await expect(page).toHaveURL(/\/qadisha-valley$/);
  await page.goBack();
  await expect(page.locator('.way-live')).toBeAttached();
});

test('at night the lamp climbs once, rests, and stops immediately on request',async ({page})=>{
  await frames(page);
  await page.clock.setFixedTime(new Date('2026-06-02T20:00:00Z'));
  await open(page);
  expect(await page.evaluate(()=>window.ridges.length)).toBe(0);
  await reach(page,scene);
  const view=page.locator(scene);
  await expect(view).toHaveAttribute('data-hour','night');
  await expect.poll(()=>page.evaluate(()=>window.ridges.length)).toBeGreaterThan(6);
  await expect(view).not.toHaveAttribute('data-arrived','');
  await page.locator('.sc-motion').evaluate(e=>e.click());
  await expect(view).toHaveAttribute('data-arrived','');
  const paused=await page.evaluate(()=>window.ridges.length);
  await page.waitForTimeout(220);
  expect(await page.evaluate(()=>window.ridges.length)).toBe(paused);
  await page.locator('.sc-motion').evaluate(e=>e.click());
  await expect(view).not.toHaveAttribute('data-arrived','');
  await expect(view).toHaveAttribute('data-arrived','',{timeout:12000});
  const end=await page.evaluate(()=>window.ridges.length);
  await page.waitForTimeout(280);
  expect(await page.evaluate(()=>window.ridges.length)).toBe(end);
  // Two cached planes per frame, and a little room for the stop and restart.
  expect(end/2).toBeLessThanOrEqual(150);
});

test('Beirut dawn, day, evening and night end with a lit window, independent of the visitor clock',async({page},info)=>{
  test.skip(info.project.name!=='laptop','One controlled clock');
  await page.emulateMedia({reducedMotion:'reduce'});
  const colors=new Set();
  for (const [time,phase] of [['03','dawn'],['11','day'],['15','evening'],['19','night']]){
    await page.clock.setFixedTime(new Date('2026-07-02T'+time+':00:00Z'));
    await open(page);
    await reach(page,scene);
    const view=page.locator(scene);
    await expect(view).toHaveAttribute('data-hour',phase);
    await expect(view).toHaveAttribute('data-arrived','');
    const [sky,light]=await view.evaluate(v=>{
      const g=v.getContext('2d'), w=v.width,h=v.height,s=Math.min(w*.145,h*.18);
      const pixel=(x,y)=>[...g.getImageData(x,y,1,1).data];
      return [pixel(11,11).join(','),pixel(.72*w-.22*s,.48*h-.1*s)];
    });
    colors.add(sky);
    expect(light[0]).toBeGreaterThan(245);
    expect(light[1]).toBeGreaterThan(230);
  }
  expect(colors.size).toBe(4);
});

test('the lamp and mists sleep outside the view, under the menu and in print',async({page})=>{
  await frames(page);
  await open(page);
  const errors=[];
  page.on('console',m=>{if(m.type()==='error' && /attribute height/i.test(m.text()))errors.push(m.text());});
  const count=()=>page.evaluate(()=>window.ridges.length);
  await reach(page,scene);
  await expect.poll(count).toBeGreaterThan(2);
  for (const action of ['menu','away','print']) {
    if(action==='menu')await page.locator('.sc-menu-btn').evaluate(e=>e.click());
    if(action==='away')await reach(page,'h1');
    if(action==='print') {
      await page.emulateMedia({media:'print'});
      await expect(page.locator(scene)).toBeHidden();
      await expect(page.locator('.travel-hero-image figcaption')).toHaveCSS('position','static');
      await expect(page.locator('.travel-hero-image')).toHaveCSS('position','static');
    }
    await page.waitForTimeout(240);
    const n=await count();
    await page.waitForTimeout(240);
    expect(await count()).toBe(n);
    if(action==='menu')await page.keyboard.press('Escape');
  }
  expect(errors).toEqual([]);
  expect(Number(await page.locator('.way-path').getAttribute('height'))).toBeGreaterThan(0);
  const printed=await count();
  await page.emulateMedia({media:'screen'});
  await reach(page,scene);
  await expect.poll(count).toBeGreaterThan(printed);
});

for(const mode of ['forced','saveData','no WebGL2','no scripts']) {
  test.describe(mode,()=>{
    test.use({javaScriptEnabled:mode!=='no scripts'});
    test('the still way keeps the page complete',async({page},info)=>{
      test.skip(info.project.name!=='phone','Phone with constrained preferences');
      if(mode==='no WebGL2')await page.addInitScript(()=>{window.WebGL2RenderingContext=undefined;});
      if(mode==='saveData') await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true}}));
      if(mode==='forced') await page.emulateMedia({forcedColors:'active'});
      if(mode==='no scripts') {
        await page.goto('/travel');
        const [height,picture,lights]=await page.evaluate(()=>[
          getComputedStyle(document.querySelector('main'),'::after').height,
          getComputedStyle(document.querySelector('main'),'::after').backgroundImage,
          getComputedStyle(document.querySelector('.travel-directory'),'::before').backgroundImage]);
        expect(parseFloat(height)).toBeGreaterThanOrEqual(320);
        expect(picture).toContain('way-still.svg');
        expect(lights).toContain('radial-gradient');
      } else {
        await open(page);
        await reach(page,scene);
        await expect(page.locator(scene)).toHaveAttribute('data-arrived','');
        await expect(page.locator('.way-moving')).toHaveCount(0);
      }
    });
  });
}

test('the margin leaves the ink of the directory legible', async ({page})=>{
  await open(page);
  await reach(page,'.travel-directory');
  const ink=await letters(page,'.travel-directory h2,.travel-place h3');
  expect(ink.length).toBeGreaterThan(0);
  expect(letters.bad(ink)).toEqual([]);
});

test('the finished view is still there if the drawing surface goes away',async({page},info)=>{
  test.skip(info.project.name!=='laptop','One drawing surface');
  await page.emulateMedia({reducedMotion:'reduce'});
  await open(page);
  await reach(page,scene);
  const view=page.locator(scene);
  await expect(view).toHaveAttribute('data-arrived','');
  await view.dispatchEvent('contextlost');
  await expect(page.locator('.way-path')).toBeHidden();
  expect(await page.locator('main').evaluate(e=>getComputedStyle(e,'::after').backgroundImage)).toContain('way-still.svg');
  await view.dispatchEvent('contextrestored');
  await expect(page.locator('.way-path')).toBeVisible();
  await expect(view).toHaveAttribute('data-arrived','');
});
