const {test,expect}=require('./helpers/signup-turnstile');
const routes={home:{en:'/',ar:'/ar/',fr:'/fr/',es:'/es/'},saint:{en:'/saint-of-the-day',ar:'/ar/saint-of-the-day',fr:'/fr/saint-of-the-day',es:'/es/saint-of-the-day'},prayer:{en:'/saint-charbel-prayers',ar:'/ar/prayers',fr:'/fr/prieres',es:'/es/oraciones'}};
for(const [name,paths] of Object.entries(routes))for(const code of ['ar','fr','es'])test(`selector ${name} EN to ${code} and back`,async({page})=>{
 await page.goto(paths.en);await expect(page.locator('#sc-language-select')).toHaveCount(1);
 await expect(page.locator(`#sc-language-select option[value="${code}"]`)).toBeEnabled();
 await page.selectOption('#sc-language-select',code);await expect(page).toHaveURL(new RegExp(paths[code].replaceAll('/','\\/')+'$'));
 await expect(page.locator('html')).toHaveAttribute('lang',code);await expect(page.locator('h1')).toBeVisible();
 await expect(page.locator('#sc-language-select')).toHaveValue(code);
 if(name==='saint'){await expect(page.locator('#saint-day-2026-11-28')).toBeAttached();await page.goto(paths[code]+'#saint-day-2026-11-28');}
 await page.selectOption('#sc-language-select','en');await expect(page).toHaveURL(new RegExp(paths.en.replaceAll('/','\\/')+(name==='saint'?'#saint-day-2026-11-28':'')+'$'));
 await expect(page.locator('html')).toHaveAttribute('lang','en');
});
test('unavailable Secret Prayer locale does not enable a route or substitute a home',async({page})=>{
 await page.goto('/powerful-secret-prayers');await expect(page.locator('#sc-language-select option[value="es"]')).toBeDisabled();
 const before=page.url();const r=await page.evaluate(()=>window.SC_SAME_PAGE.resolve(window.SC_SAME_PAGE_MANIFEST,location.href,'es','en'));
 expect(r.available).toBe(false);expect(r.href).toBe(before);
});
