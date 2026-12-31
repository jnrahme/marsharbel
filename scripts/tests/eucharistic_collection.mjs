import { markQa } from '../qa/qa_marker.cjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
const browser = markQa(await chromium.launch());
try {
  for (const width of [390, 1440]) {
    let page = await browser.newPage({viewport:{width,height:850}});
    await page.goto(base+'/miracles/eucharistic/');
    assert.equal(await page.locator('.euch-card').count(),10);
    assert.equal(await page.locator('h1').count(),1);
    await page.locator('[data-filter="Portugal"]').click();
    assert.equal(await page.locator('.euch-card:visible').count(),1);
    assert.match(await page.locator('.euch-card:visible').innerText(),/Santarém/);
    await page.locator('[data-filter="all"]').click();
    assert.equal(await page.locator('.euch-card:visible').count(),10);
    for (const slug of ['lanciano','bolsena-orvieto','siena','santarem','sokolka','legnica','ludbreg','amsterdam','ivorra','faverney']) {
      await page.close(); page=await browser.newPage({viewport:{width,height:850}});
      const response=await page.goto(base+'/miracles/eucharistic/'+slug);
      assert.equal(response.status(),200);
      assert.equal(await page.locator('h1').count(),1);
      assert.equal(await page.locator('.euch-chapter').count(),3);
      await page.locator('.euch-feature-photo img').evaluate(i=>i.decode());
      assert.equal(await page.locator('.euch-feature-photo img').evaluate(i=>i.naturalWidth>0),true);
      assert.equal(await page.locator('.euch-feature-photo figcaption a').count(),2);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    }
    await page.close();
  }
  console.log('Eucharistic collection: eleven routes, ten images, country filter, source links, responsive widths passed.');
} finally {await browser.close()}
