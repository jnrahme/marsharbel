const {test,expect}=require('@playwright/test');
const {default:AxeBuilder}=require('@axe-core/playwright');
for(const language of ['en','ar','fr','es','pt','it','de','pl']) {
  const route=language==='en'?'/travel':`/${language}/travel`;
  test(`${route} has usable photos, authored copy and one selector`,async({page})=>{
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(route);
    await page.evaluate(async()=>{for(const image of document.images){image.loading='eager';await image.decode();}});
    await expect(page.locator('html')).toHaveAttribute('lang',language);
    await expect(page.locator('#sc-language-select')).toHaveCount(1);
    await expect(page.locator('.travel-place')).toHaveCount(12);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
    expect(errors).toEqual([]);
    const axe=await new AxeBuilder({page}).analyze();
    expect(axe.violations).toEqual([]);
    await page.locator('.travel-hero .btn.primary').click();
    await expect(page).toHaveURL(/\/annaya-tour(?:\?lang=[a-z]+)?$/);
  });
}
test('Travel selector offers only the verified Arabic, German, Russian and Hindi twins',async({page})=>{
  await page.goto('/travel');
  const select=page.locator('#sc-language-select');
  for(const language of ['ar','de','ru','hi']) await expect(select.locator(`option[value="${language}"]`)).toBeEnabled();
  for(const language of ['fr','es','pt','it','pl','th','zh-Hans']) await expect(select.locator(`option[value="${language}"]`)).toBeDisabled();
  await expect(select).toHaveValue('en');
  await expect(page).toHaveURL(/\/travel$/);
  await select.selectOption('ar');
  await expect(page).toHaveURL(/\/ar\/travel$/);
  await expect(page.locator('html')).toHaveAttribute('lang','ar');
});
test('Photo destination opens the Qadisha guide',async({page})=>{
  await page.goto('/travel');await page.locator('.travel-place[href="/qadisha-valley"]').click();
  await expect(page).toHaveURL(/\/qadisha-valley$/);
  await page.locator('.travel-hero .btn.primary').click();
  await expect(page).toHaveURL(/#visiting$/);
  await expect(page.locator('#visiting')).toBeInViewport();
});

for (const route of ['/qadisha-valley','/ar/qadisha-valley']) {
  test(`${route} has whole-page accessible contrast including footer`, async({page})=>{
    await page.goto(route);
    await page.evaluate(async()=>{for(const image of document.images){image.loading='eager';await image.decode();}});
    const axe=await new AxeBuilder({page}).analyze();
    expect(axe.violations).toEqual([]);
    await expect(page.locator('#sc-language-select')).toHaveCount(1);
  });
}

test('Travel page navigation dropdown links stay readable on their panel',async({page})=>{
  await page.goto('/travel');
  await page.locator('.sc-menu-btn').click(); // The places are in the opened menu.
  if(page.viewportSize().width<=820)await page.locator('.nav-parent[href$="travel"]').click();
  else await page.locator('.nav-parent[href$="travel"]').hover();
  const links=page.locator('.nav-group:has(.nav-parent[href$="travel"]) .nav-sub a');
  await expect(links.first()).toBeVisible();
  // The panel may be dark or light. It may also be glass: then every color of the glass is measured over the darkest and the brightest ground.
  const pairs=await links.evaluateAll(es=>es.map(e=>{const s=getComputedStyle(e.closest('.sc-menu-sheet'));return[getComputedStyle(e).color,s.backgroundColor,s.backgroundImage]}));
  expect(pairs.length).toBeGreaterThan(0);
  const parts=color=>{const [r,g,b,a=1]=color.match(/[\d.]+/g).map(Number);return{rgb:[r,g,b],a}};
  const light=rgb=>{const [r,g,b]=rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
  for(const [ink,solid,glass] of pairs){
    expect(parts(ink).a,`${ink} must be opaque to be measured`).toBe(1);
    let panes=parts(solid).a===1?[solid]:glass.match(/rgba?\([^)]*\)/g);
    const whole=(glass.match(/linear-gradient\((?:[^()]|\([^()]*\))*\)/g)||[]).map(layer=>layer.match(/rgba?\([^)]*\)/g)).find(layer=>layer.every(color=>parts(color).a===1));
    if(whole)panes=whole; // The opened menu has a solid ground with a little white light on it.
    expect(panes?.length,`a panel without a ground: ${solid} ${glass}`).toBeGreaterThan(0);
    for(const pane of panes)for(const behind of [0,255]){
      const {rgb,a}=parts(pane),x=light(parts(ink).rgb),y=light(rgb.map(v=>v*a+behind*(1-a)));
      expect((Math.max(x,y)+.05)/(Math.min(x,y)+.05),`link ${ink} on ${pane} over ${behind}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});
