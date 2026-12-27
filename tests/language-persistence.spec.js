const {test,expect}=require('@playwright/test');
const registry=require('../locales/registry.json');
for(const code of Object.keys(registry.locales).filter(c=>registry.locales[c].home))test(`${code} explicit choice persists across reviewed navigation`,async({page})=>{
 await page.goto('/');await page.evaluate(c=>window.SC_LANGUAGE_SWITCH.request(c),code);
 await expect(page).toHaveURL(new RegExp(registry.locales[code].home+'$'));
 await expect(page.locator('#sc-language-select')).toHaveValue(code);
 await expect(page.locator('html')).toHaveAttribute('lang',code);
 expect(await page.evaluate(()=>localStorage.getItem('sc_last_explicit_language'))).toBe(code);
 const history=registry.pageMirrors['history-master'].routes[code]||(code==='en'?'/history':'');
 const followed=history||(registry.pageMirrors['saint-of-the-day-master'].routes[code]||'');
 if(!followed)throw new Error(code+' has a home but no reviewed page to follow');
 const link=history
  ? page.locator('main a[href="/history"], main a[href="./history"], main a[href="'+history+'"]').first()
  : page.locator('main a[href="'+followed+'"]').first();
 await link.scrollIntoViewIfNeeded();await link.click();
 await expect(page.locator('html')).toHaveAttribute('lang',code);
 expect(await page.evaluate(()=>localStorage.getItem('sc_last_explicit_language'))).toBe(code);
});
for(const code of ['hi','th'].filter(c=>registry.locales[c]))test(`${code} honest English fallback retains choice and later returns to localized history`,async({page})=>{
 await page.goto('/');await page.evaluate(c=>window.SC_LANGUAGE_SWITCH.request(c),code);
 await expect(page).toHaveURL(new RegExp(registry.locales[code].home+'$'));
 await expect(page.locator('#sc-language-select')).toHaveValue(code);
 await page.goto('/news');await expect(page.locator('html')).toHaveAttribute('lang','en');
 expect(await page.evaluate(()=>localStorage.getItem('sc_last_explicit_language'))).toBe(code);
 await page.evaluate(()=>{const a=document.createElement('a');a.href='/history';a.id='persistence-test-history';a.textContent='History';document.querySelector('main').prepend(a);});
 await page.locator('#persistence-test-history').click();await expect(page.locator('html')).toHaveAttribute('lang',code);
});
for(const code of ['ar','de','fr','es','pt','it','pl','ru'])test(`${code} saved explicit choice routes an English internal history link to its reviewed twin`,async({page})=>{
 await page.goto('/');await page.evaluate(c=>window.SC_LANGUAGE_SWITCH.request(c),code);
 await expect(page).toHaveURL(new RegExp(registry.locales[code].home+'$'));
 await page.goto('/news');await expect(page.locator('html')).toHaveAttribute('lang','en');
 await page.evaluate(()=>{const a=document.createElement('a');a.href='/history';a.id='persistent-history-link';a.textContent='History';document.querySelector('main').prepend(a);});
 await page.locator('#persistent-history-link').click();
 await expect(page).toHaveURL(new RegExp(registry.pageMirrors['history-master'].routes[code]+'$'));
 await expect(page.locator('html')).toHaveAttribute('lang',code);
});
test('footer choice persists but explicit English source remains English',async({page})=>{
 await page.goto('/');await page.locator('footer a[hreflang="de"]').click();await expect(page).toHaveURL(/\/de\/$/);
 expect(await page.evaluate(()=>localStorage.getItem('sc_last_explicit_language'))).toBe('de');
 await page.goto('/news');await page.evaluate(()=>{const a=document.createElement('a');a.href='/history';a.hreflang='en';a.id='explicit-english-link';a.textContent='English source';document.querySelector('main').prepend(a);});
 await page.locator('#explicit-english-link').click();await expect(page).toHaveURL(/\/history$/);await expect(page.locator('html')).toHaveAttribute('lang','en');
 expect(await page.evaluate(()=>localStorage.getItem('sc_last_explicit_language'))).toBe('en');
});

// hreflang="en" on a page in another language says that the page behind the link is English. Whoever opens it has not chosen English.
test('a page in English that was opened by a marked link is no choice of English',async({page})=>{
 const remembered=()=>page.evaluate(()=>[localStorage.getItem('sc_last_explicit_language'),localStorage.getItem('sc_lang_pref')]);
 const open=(selector,path)=>Promise.all([page.waitForURL(url=>url.pathname===path),page.evaluate(s=>document.querySelector(s).click(),selector)]);
 for(const [start,link,path] of [['/de/','header a[href="/testimonies"][hreflang="en"]','/testimonies'],['/de/','main a[href="/mystery-meditation"][hreflang="en"]','/mystery-meditation'],
  ['/de/gebete','main a[href="/saint-charbel-quotes"][hreflang="en"]','/saint-charbel-quotes']]){
  await page.goto(start);
  await open(link,path);
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  expect(await remembered(),path).toEqual([null,null]);
  // Back on his own page every other link stays in his own language.
  await page.goto('/de/');
  await open('main a[href="/de/gebete"]','/de/gebete');
  await expect(page.locator('html')).toHaveAttribute('lang','de');
 }
 // A language that was chosen stays chosen, and the English page leads back into it.
 await page.evaluate(()=>window.SC_LANGUAGE_SWITCH.request('de'));
 await page.goto('/de/');
 await open('header a[href="/testimonies"][hreflang="en"]','/testimonies');
 expect(await remembered()).toEqual(['de','de']);
 await page.evaluate(()=>{const a=document.createElement('a');a.href='/history';a.id='way-back';a.textContent='History';document.querySelector('main').prepend(a);});
 await open('#way-back','/de/biografie');
 // The link that offers English by its own name is a choice.
 await page.goto('/de/');
 await open('footer a[hreflang="en"][lang="en"]','/');
 expect(await remembered()).toEqual(['en','en']);
});

// Until December 2026 one marked link wrote "en" into the memory. Whoever still carries it stays in the language of the page he reads.
test('an English that was remembered by mistake leads nobody away from a page in his own language',async({page})=>{
 for(const [home,link,lang] of [['/de/','/de/gebete','de'],['/ar/','/ar/biography','ar'],['/fr/','/fr/biographie','fr']]){
  await page.goto(home);
  await page.evaluate(()=>{localStorage.setItem('sc_last_explicit_language','en');localStorage.setItem('sc_lang_pref','en');});
  await page.goto(home);
  await Promise.all([page.waitForURL(url=>url.pathname!==home),page.evaluate(href=>document.querySelector(`main a[href="${href}"]`).click(),link)]);
  expect(new URL(page.url()).pathname).toBe(link);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
 }
});

// Whoever looks at another language and goes back reads the first page again, and its links stay in its language.
test('after a look at another language and the way back the links keep the language of the page',async({page})=>{
 for(const [start,other,link,path] of [['/fr/','de','main a[href="/fr/biographie"]','/fr/biographie'],['/fr/stories','de','main a[href="/fr/joyful-visitation"]','/fr/joyful-visitation'],['/ar/stories','fr','main a[href="/ar/joyful-nativity"]','/ar/joyful-nativity']]){
  await page.goto(start);
  await Promise.all([page.waitForURL(url=>url.pathname.startsWith(`/${other}/`)),page.evaluate(code=>window.SC_LANGUAGE_SWITCH.request(code),other)]);
  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('lang',start.split('/')[1]);
  expect(await page.evaluate(()=>localStorage.getItem('sc_last_explicit_language'))).toBe(other);
  await Promise.all([page.waitForURL(url=>url.pathname!==start),page.evaluate(s=>document.querySelector(s).click(),link)]);
  expect(new URL(page.url()).pathname,start).toBe(path);
 }
 // From an English page the choice still leads on into the chosen language.
 await page.goto('/news');
 await page.evaluate(()=>{localStorage.setItem('sc_last_explicit_language','de');const a=document.createElement('a');a.href='/history';a.id='on';a.textContent='History';document.querySelector('main').prepend(a);});
 await Promise.all([page.waitForURL(url=>url.pathname==='/de/biografie'),page.evaluate(()=>document.querySelector('#on').click())]);
});

for(const code of Object.keys(registry.locales).filter(c=>!registry.locales[c].home))test(`${code} absent home refuses without changing URL or preference`,async({page})=>{
 await page.goto('/');await page.evaluate(()=>localStorage.setItem('sc_last_explicit_language','en'));
 await page.evaluate(c=>window.SC_LANGUAGE_SWITCH.request(c),code);
 await expect(page).toHaveURL(/\/$/);await expect(page.locator('html')).toHaveAttribute('lang','en');
 expect(await page.evaluate(()=>localStorage.getItem('sc_last_explicit_language'))).toBe('en');
});
