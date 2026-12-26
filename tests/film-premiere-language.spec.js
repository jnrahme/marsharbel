const {test,expect}=require('@playwright/test');

const routes=['/charbel-film-premiere','/ar/charbel-film-premiere'];

async function visibleLanguageControls(page){
  return page.evaluate(()=>{
    const visible=el=>{
      if(!el)return false;
      const style=getComputedStyle(el);
      const box=el.getBoundingClientRect();
      return style.display!=='none'&&style.visibility!=='hidden'&&box.width>0&&box.height>0;
    };
    const select=document.getElementById('sc-language-select');
    const film=document.querySelector('nav.film-locale-switcher');
    const extra=[...document.querySelectorAll('nav.locale-nav, nav.film-locale-switcher, [data-locale-fallback]')].filter(visible);
    return {
      innerWidth:window.innerWidth,
      selectVisible:visible(select),
      filmVisible:visible(film),
      filmLinks:film?film.querySelectorAll('a[href][hreflang]').length:0,
      extraVisible:extra.length,
      hreflang:[...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(l=>l.getAttribute('hreflang')).sort()
    };
  });
}

for(const route of routes){
  test(`${route} keeps one language selector after scripts run`,async({page})=>{
    await page.goto(route);
    await expect(page.locator('#sc-language-select')).toHaveCount(1);
    await expect(page.locator('#sc-language-select')).toBeVisible();
    await expect(page.locator('nav.film-locale-switcher')).toBeHidden();
    const state=await visibleLanguageControls(page);
    expect(state.selectVisible).toBe(true);
    expect(state.filmVisible).toBe(false);
    expect(state.extraVisible).toBe(0);
    expect(state.filmLinks).toBe(12);
    expect(state.hreflang).toEqual(['ar','de','en','es','fr','hi','it','pl','pt','ru','th','x-default','zh-Hans']);
  });
}

test('film premiere selector switches to the Arabic twin and back',async({page})=>{
  await page.goto('/charbel-film-premiere');
  await expect(page.locator('#sc-language-select')).toBeVisible();
  await page.selectOption('#sc-language-select','ar');
  await expect(page).toHaveURL(/\/ar\/charbel-film-premiere$/);
  await expect(page.locator('html')).toHaveAttribute('lang','ar');
  await expect(page.locator('#sc-language-select')).toHaveValue('ar');
  await expect(page.locator('nav.film-locale-switcher')).toBeHidden();
  await page.selectOption('#sc-language-select','en');
  await expect(page).toHaveURL(/\/charbel-film-premiere$/);
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await expect(page.locator('nav.film-locale-switcher')).toBeHidden();
});

for(const route of routes){
  test(`${route} keeps the twelve-language list when JavaScript is off`,async({browser,baseURL},testInfo)=>{
    const context=await browser.newContext({...testInfo.project.use,baseURL,javaScriptEnabled:false});
    try{
      const page=await context.newPage();
      await page.goto(route);
      const film=page.locator('nav.film-locale-switcher');
      await expect(film).toBeVisible();
      await expect(film.locator('a[href][hreflang]')).toHaveCount(12);
      await expect(page.locator('#sc-language-select')).toHaveCount(0);
      await expect(film.locator('a[hreflang="ar"]')).toHaveAttribute('href',/\/ar\/charbel-film-premiere$/);
    }finally{
      await context.close();
    }
  });
}

test('film premiere keeps the twelve-language list when the switcher script fails',async({browser,baseURL},testInfo)=>{
  const context=await browser.newContext({...testInfo.project.use,baseURL});
  try{
    await context.route('**/same-page-switcher.js',route=>route.abort());
    const page=await context.newPage();
    await page.goto('/charbel-film-premiere');
    await expect(page.locator('#sc-language-select')).toHaveCount(0);
    await expect(page.locator('nav.film-locale-switcher')).toBeVisible();
    await expect(page.locator('nav.film-locale-switcher a[href][hreflang]')).toHaveCount(12);
  }finally{
    await context.close();
  }
});
