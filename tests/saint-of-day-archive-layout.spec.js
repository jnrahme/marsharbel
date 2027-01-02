const {test,expect}=require('./helpers/signup-turnstile');
// Saint of the Day archive card grid: dated text cards reuse the .news-row shell without its
// thumb/text/arrow structure, so their four children must stack in a single column with no
// in-grid overlap and an unclipped Read button at every breakpoint (regression: 768px/1440px EN
// overlapped titles over summaries and squeezed the CTA into the 96px thumb lane, 2026-11-20).
// The share bar is injected at runtime, so the check waits for it before measuring.
for(const path of ['/saint-of-the-day','/ar/saint-of-the-day'])for(const width of [390,768,1440]){
 test(`archive rows no in-grid overlap ${path} ${width}px`,async({page},info)=>{
  test.skip(info.project.name!=='laptop');
  await page.route(url=>!['127.0.0.1','localhost'].includes(new URL(url).hostname),r=>r.abort());
  await page.setViewportSize({width,height:900});
  await page.goto(path,{waitUntil:'load'});
  await page.evaluate(()=>document.querySelectorAll('.reveal').forEach(e=>e.classList.add('is-visible')));
  await page.waitForTimeout(500);
  const bad=await page.evaluate(()=>{
   const out=[];
   const rows=[...document.querySelectorAll('.news-list .news-row')];
   if(!rows.length)out.push('no archive rows found');
   for(const row of rows){
    const rr=row.getBoundingClientRect();
    const kids=[...row.children].filter(e=>e.getClientRects().length);
    const rects=kids.map(e=>({cls:e.className.split(' ')[0],r:e.getBoundingClientRect()}));
    for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
     const a=rects[i].r,b=rects[j].r;
     if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)
      out.push(`overlap ${rects[i].cls} x ${rects[j].cls} in ${row.id||'row'}`);
    }
    const cta=row.querySelector('.news-lead-cta');
    if(cta&&cta.getClientRects().length){
     const cr=cta.getBoundingClientRect();
     if(cr.left<rr.left-1||cr.right>rr.right+1)out.push(`cta outside row in ${row.id||'row'}`);
     if(cta.scrollWidth>cta.clientWidth+1)out.push(`cta label clipped in ${row.id||'row'}`);
    }
    // RTL collapse: a squeezed grid track can drop to zero width while its text keeps painting
    // over neighbours (box intersection misses it); horizontal text overflow catches it.
    for(const e of kids){
     if(e.classList.contains('share-bar'))continue;
     if(e.scrollWidth>e.clientWidth+1)out.push(`${e.className.split(' ')[0]} text overflows its track in ${row.id||'row'} (scroll ${e.scrollWidth} > client ${e.clientWidth})`);
    }
   }
   if(document.documentElement.scrollWidth>window.innerWidth+1)out.push('page sideways scroll');
   return out;
  });
  expect(bad).toEqual([]);
 });
}
// Who opens the page wants the saint of today, not the oldest one of the archive (Dec 27, 2026: it opened at November 17).
const days=page=>page.locator('.news-list > li > [id^="saint-day-"]').evaluateAll(all=>all.map(e=>e.id.slice(-10)));
for(const [path,word] of [['/saint-of-the-day','Today'],['/ar/saint-of-the-day','اليوم'],['/de/saint-of-the-day','Heute'],['/zh-Hans/saint-of-the-day','今天']]){
 test(`today stands first, then the days to come, then the past ${path}`,async({page})=>{
  await page.route(url=>!['127.0.0.1','localhost'].includes(new URL(url).hostname),r=>r.abort());
  await page.clock.setFixedTime(new Date('2026-12-28T03:30:00Z')); // Still December 27 in New York.
  await page.goto(path);
  const order=await days(page),all=[...order].sort(),now=all.indexOf('2026-12-27');
  expect(order).toEqual([...all.slice(now),...all.slice(0,now).reverse()]);
  await expect(page.locator('.saint-day-now')).toHaveCount(1);
  await expect(page.locator('#saint-day-2026-12-27 .saint-day-now')).toHaveText(word);
 });
}
test('after its last day the archive opens at the newest entry, and a link to one day keeps it',async({page})=>{
 await page.route(url=>!['127.0.0.1','localhost'].includes(new URL(url).hostname),r=>r.abort());
 await page.clock.setFixedTime(new Date('2030-05-05T12:00:00Z'));
 await page.goto('/saint-of-the-day');
 const order=await days(page);
 expect(order).toEqual([...order].sort().reverse());
 await expect(page.locator('.saint-day-now')).toHaveCount(0);
 await page.goto('about:blank');
 await page.clock.setFixedTime(new Date('2026-12-27T17:00:00Z'));
 await page.goto('/saint-of-the-day#saint-day-2026-12-03');
 await expect(page.locator('#saint-day-2026-12-03')).toBeInViewport();
});

test('the archive and its skip link fit at double text on a small phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sets its own viewport');
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), route => route.abort());
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of ['/th/saint-of-the-day', '/ru/saint-of-the-day']) {
    await page.goto(path);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await page.evaluate(() => document.fonts.ready);
    const skip = page.locator('.skip-link').first();
    await skip.focus();
    await expect(skip).toBeInViewport();
    const result = await page.evaluate(() => {
      const names = [...document.querySelectorAll('.news-list .news-lead-title')];
      return {
        width: document.documentElement.scrollWidth,
        skip: document.querySelector('.skip-link').getBoundingClientRect().right,
        count: names.length,
        overflow: names.filter(e => e.scrollWidth > e.clientWidth + 1).length
      };
    });
    expect(result.count).toBeGreaterThan(0);
    expect(result.overflow, path).toBe(0);
    expect(result.skip, path).toBeLessThanOrEqual(320);
    expect(result.width, path).toBe(320);
  }
});
