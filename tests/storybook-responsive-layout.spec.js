const {test,expect}=require('@playwright/test');
const books=['augustine-story','marina-story','maroun-story','magdalene-story','story','pio-story','jpii-story','mother-teresa-story','rafqa-story','hardini-story','peter-story','massabki-story'];
const sizes=[[390,844],[768,1024],[1280,800],[1920,1080]];
async function geometry(page){return page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();return{overflow:document.documentElement.scrollWidth>innerWidth,header:r('.topbar'),controls:r('.storybook-controls'),panel:r('.storybook-panel'),text:r('.storybook-text'),art:r('.storybook-illustration'),vh:innerHeight};});}
for(const book of books)for(const[w,h]of sizes)test(`${book}: usable reader at ${w}`,async({page},info)=>{
 test.skip(info.project.name!=='laptop','Explicit four-breakpoint matrix runs once, not once per project');test.setTimeout(90000);
 await page.setViewportSize({width:w,height:h});await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{window.__MARSHARBEL_QA__={kind:'monitoring',runner:'ci-storybook-responsive'};});
 await page.route(/google-analytics\.com/,r=>r.fulfill({status:204}));const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const firstImageRequests=[];
 if(book==='pio-story')page.on('request',request=>{
  const pathname=new URL(request.url()).pathname;
  if(/\/storybook-pio\/images\/page-01(?:-640)?\.webp$/.test(pathname))firstImageRequests.push(pathname.split('/').pop());
 });
 await page.goto(`/${book}`);await expect(page.locator('#story-step')).toContainText('Page 1 of');
 if(book==='pio-story'){
  const expected=w<=700?'page-01-640.webp':'page-01.webp';
  const illustration=page.locator('.scene-photo');
  await expect(illustration).toHaveAttribute('srcset',/page-01-640\.webp/);
  await expect.poll(()=>illustration.evaluate(img=>img.complete&&img.naturalWidth>0&&new URL(img.currentSrc).pathname.split('/').pop())).toBe(expected);
  expect(firstImageRequests).toEqual([expected]);
  await expect.poll(async()=>{
   const claimed=await page.evaluate(()=>Boolean(navigator.serviceWorker&&navigator.serviceWorker.controller));
   return claimed?firstImageRequests:null;
  }).toEqual([expected]);
 }
 const first=await geometry(page);expect(first.overflow).toBe(false);expect(first.panel.top).toBeLessThan(h-100);
 expect(await page.evaluate(()=>{const b=document.querySelector('.storybook');const summaries=[...document.querySelectorAll('main section.section')].filter(s=>s!==b&&!s.classList.contains('story-hero'));return summaries.every(s=>Boolean(b.compareDocumentPosition(s)&Node.DOCUMENT_POSITION_FOLLOWING));})).toBe(true);
 const count=Number((await page.locator('#story-step').textContent()).match(/of (\d+)/)[1]);
 for(let n=1;n<=count;n++){
  if(n>1)await page.locator('#story-next').click();await expect(page.locator('#story-step')).toHaveText(`Page ${n} of ${count}`);
  await expect.poll(async()=>{const g=await geometry(page);return g.controls.top>=g.header.bottom-2;}).toBe(true);
  const g=await geometry(page);expect(g.overflow).toBe(false);expect(g.controls.bottom).toBeLessThanOrEqual(h);expect(g.art.width).toBeGreaterThan(100);expect(g.text.width).toBeGreaterThan(200);
  if(n>1&&w<=980)expect(g.text.top).toBeLessThan(h-120);
  if(await page.locator('.storybook-panel').evaluate(e=>e.classList.contains('is-reflection-page'))){expect(g.text.top).toBeGreaterThanOrEqual(g.art.bottom-1);expect(g.art.height).toBeLessThanOrEqual(281);}
 }
 // Wrapping at enlarged text must update the measured sticky inset.
 await page.evaluate(()=>document.documentElement.style.fontSize='125%');await page.locator('#story-prev').click();await page.waitForTimeout(100);const zoom=await geometry(page);expect(zoom.overflow).toBe(false);expect(zoom.controls.top).toBeGreaterThanOrEqual(zoom.header.bottom-2);
 await page.locator('details.story-settings summary').click();await page.locator('#story-reader-toggle').click();expect((await geometry(page)).overflow).toBe(false);expect(errors).toEqual([]);
});
for(const w of[390,768,1280,1920])test(`resume and AutoContinue keep controls visible at ${w}`,async({page},info)=>{
 test.skip(info.project.name!=='laptop');await page.setViewportSize({width:w,height:w===768?1024:w===1920?1080:844});await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{window.__MARSHARBEL_QA__={kind:'monitoring',runner:'ci-storybook-resume'};localStorage.setItem('storybook_last_page_peter','3');window._testClips=[];window.Audio=function(src){const a={src,paused:true,playbackRate:1,play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;}};window._testClips.push(a);return a;};});
 await page.route(/google-analytics\.com/,r=>r.fulfill({status:204}));await page.goto('/peter-story');await page.locator('#story-resume-btn').click();await expect(page.locator('#story-step')).toHaveText('Page 4 of 10');
 let g=await geometry(page);expect(g.controls.top).toBeGreaterThanOrEqual(g.header.bottom-2);expect(g.controls.bottom).toBeLessThanOrEqual(g.vh);
 await page.locator('#story-read').click();await page.waitForFunction(()=>window._testClips.some(a=>!a.paused));await page.evaluate(()=>{const a=window._testClips.find(a=>!a.paused);a.pause();a.onerror=null;const ended=a.onended;a.onended=null;ended();});
 await expect(page.locator('#story-step')).toHaveText('Page 5 of 10');await expect.poll(async()=>{const g=await geometry(page);return g.controls.top>=g.header.bottom-2&&g.controls.bottom<=g.vh;}).toBe(true);
});

for (const width of [390, 1920]) {
  test(`Pio page turn preserves the illustration without reloading it at ${width}`, async ({page}, info) => {
    test.skip(info.project.name !== 'laptop', 'Explicit phone and desktop dimensions');
    await page.setViewportSize({width, height: width === 390 ? 844 : 1080});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.addInitScript(() => {window.__MARSHARBEL_QA__ = {kind:'monitoring'};});
    const requests = [];
    page.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (/\/storybook-pio\/images\/page-01(?:-640)?\.webp$/.test(path)) requests.push(path.split('/').pop());
    });
    // The first visit may read the picture before the worker is there. On the second one every request goes through it.
    await page.goto('/pio-story');
    await page.waitForFunction(() => navigator.serviceWorker.controller && document.querySelector('.scene-photo')?.naturalWidth);
    requests.length = 0;
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller && document.querySelector('.scene-photo')?.naturalWidth);
    await page.evaluate(() => {window.before = document.querySelector('.scene-photo');});
    await page.locator('#story-next').click();
    // The leaf carries the very picture that was on the page: nothing to fetch, to decode or to paint, and just as sharp.
    expect(await page.evaluate(() => {
      const img = window.before;
      return [img.closest('.st-flip') !== null, img.complete && img.naturalWidth > 0, document.querySelectorAll('.st-flip canvas').length];
    })).toEqual([true, true, 0]);
    await expect(page.locator('.st-flip')).toHaveCount(0);
    await expect(page.locator('#story-step')).toContainText('Page 2 of');
    expect(requests).toEqual([width === 390 ? 'page-01-640.webp' : 'page-01.webp']);
  });
}

test('the turning page is as sharp as the resting one on a phone with a fine screen', async ({browser, baseURL}, info) => {
  test.skip(info.project.name !== 'laptop', 'Opens its own phone');
  const context = await browser.newContext({baseURL, viewport:{width:390, height:844}, deviceScaleFactor:3, isMobile:true, hasTouch:true, serviceWorkers:'block'});
  const page = await context.newPage();
  await page.addInitScript(() => {window.__MARSHARBEL_QA__ = {kind:'monitoring'};});
  for (const route of ['/pio-story', '/peter-story']) {
    await page.goto(route);
    await page.waitForFunction(() => document.querySelector('.scene-photo')?.naturalWidth && !document.querySelector('#story-next').disabled);
    await page.locator('#story-next').click();
    // naturalWidth of a picture with srcset is given in CSS pixels. A plain copy of the file that it shows has the real number.
    const leaf = await page.locator('.st-flip .scene-photo').first().evaluate(async img => {
      const file = new Image(); file.src = img.currentSrc; await file.decode();
      return {pixels: file.naturalWidth, shown: img.offsetWidth * devicePixelRatio, shape: file.naturalWidth / file.naturalHeight, box: img.offsetWidth / img.offsetHeight};
    });
    expect(leaf.pixels, route).toBeGreaterThanOrEqual(Math.floor(leaf.shown));
    expect(Math.abs(leaf.shape - leaf.box), route).toBeLessThan(0.03);
    await expect(page.locator('.st-flip')).toHaveCount(0);
  }
  await context.close();
});

for (const route of ['/peter-story', '/de/joyful-nativity']) {
  test(`${route}: after a long page the next one opens at its top on a phone`, async ({browser, baseURL}, info) => {
    test.skip(info.project.name !== 'laptop', 'Opens its own phone');
    const context = await browser.newContext({baseURL, viewport:{width:390, height:600}, isMobile:true, hasTouch:true, serviceWorkers:'block'});
    const page = await context.newPage();
    await page.addInitScript(() => {window.__MARSHARBEL_QA__ = {kind:'monitoring'};});
    await page.goto(route);
    await page.waitForFunction(() => document.querySelector('.scene-photo')?.naturalWidth && !document.querySelector('#story-next').disabled);
    // How much of the picture, the title and the turning leaf stands inside the book?
    const seen = selector => page.evaluate(selector => {
      const book = document.querySelector('.storybook-panel').getBoundingClientRect(), part = document.querySelector(selector)?.getBoundingClientRect();
      return part ? Math.round((Math.min(part.bottom, book.bottom) - Math.max(part.top, book.top)) / part.height * 100) : null;
    }, selector);
    const read = [];
    for (const way of ['#story-next', '#story-next', '#story-next', '#story-prev']) {
      if (await page.locator(way).isDisabled()) continue;
      read.push(await page.evaluate(() => {const book = document.querySelector('.storybook-panel'); book.scrollTop = book.scrollHeight; return book.scrollTop;}));
      await page.locator(way).tap();
      expect(await seen('.st-flip'), `${way}: the leaf`).toBeGreaterThan(95);
      const left = await page.evaluate(() => {const leaf = document.querySelector('.st-leaf-phone'); return leaf.scrollHeight - leaf.clientHeight - leaf.scrollTop;});
      expect(left, `${way}: the leaf shows the lines that were read last`).toBeLessThan(2);
      await expect(page.locator('.st-flip')).toHaveCount(0);
      expect(await seen('.storybook-panel > .storybook-illustration .scene-photo'), `${way}: the picture`).toBe(100);
      expect(await seen('#story-title'), `${way}: the title`).toBe(100);
    }
    expect(Math.max(...read), 'one page at least was longer than the book').toBeGreaterThan(100);
    await context.close();
  });
}

test('a turn by hand wins over the automatic turn, also at the end of the book', async ({page}, info) => {
  test.skip(info.project.name !== 'laptop', 'The order of two turns does not depend on the window');
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(() => {window.__MARSHARBEL_QA__={kind:'monitoring'};window._testClips=[];window.Audio=function(src){const a={src,paused:true,playbackRate:1,play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;}};window._testClips.push(a);return a;};});
  await page.route(/google-analytics\.com/, r => r.fulfill({status:204}));
  // The words of page n have been read, and in the same moment the visitor presses Next.
  const together = async () => {
    await page.locator('#story-read').click();
    await page.waitForFunction(() => window._testClips.some(a => !a.paused));
    await page.evaluate(() => {const a=window._testClips.find(a=>!a.paused);a.pause();a.onerror=null;const ended=a.onended;a.onended=null;ended();document.querySelector('#story-next').click();});
    await page.waitForTimeout(900);
  };
  await page.goto('/peter-story');
  await expect(page.locator('#story-step')).toHaveText('Page 1 of 10');
  await together();
  await expect(page.locator('#story-step'), 'one page, not two').toHaveText('Page 2 of 10');
  await page.reload();
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  for (let n = 1; n < 9; n++) await page.locator('#story-next').click();
  await expect(page.locator('#story-step')).toHaveText('Page 9 of 10');
  await together();
  await expect(page.locator('#story-step')).toHaveText('Page 10 of 10');
  expect(errors).toEqual([]);
});
