// node tests/candles.cjs — one Chromium instance, no server or public requests.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { candles } = require('../content/candles/candles.json');
const registry = require('../locales/registry.json');
const pinned = {charbel:'/light/charbel', michael:'/light/michael', mary:'/light/mary', joseph:'/light/joseph', heart:'/light/heart'};

function luminance(rgb) {
  return rgb.match(/\d+/g).reduce((total, n, i) => {
    const x = n / 255;
    return total + [0.2126,0.7152,0.0722][i] * (x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
  },0);
}

async function main() {
  const { validate } = await import('../scripts/lib/candles.mjs');
  const en = require('../locales/en/candles.json');
  for (const [id,address] of Object.entries(pinned)) assert.equal(candles.find(c => c.id === id)?.address,address);
  assert.throws(() => validate([...candles,candles[0]], {en}));
  for (const bad of [{address:'/../x'}, {status:'public'}, {picture:'../a.png'}])
    assert.throws(() => validate([{...candles[0], ...bad}], {en}));
  assert.throws(() => validate(candles,{en:{...en, charbel:{}}}));
  execFileSync('node',['scripts/build-pages.mjs','--check','--pages=candle.tpl']);
  for (const item of candles) {
    if (item.status === 'draft') assert(!fs.existsSync('.'+item.address+'.html'));
  }
  const discovery = ['sitemap.xml','sitemap-images.xml','sitemap-video.xml','llms.txt','feed.xml',
    'partials/primary-navigation.html',...fs.readdirSync('search-index').map(s=>'search-index/'+s)];
  for (const file of discovery) assert(!fs.readFileSync(file,'utf8').includes('/light/'),file);
  const directory = fs.readFileSync('llms.txt', 'utf8');
  const index = require('../search-index/en.json');
  const images = fs.readFileSync('sitemap-images.xml', 'utf8');
  for (const path of ['/store', '/art']) {
    const url = 'https://marsharbel.com' + path;
    const copy = require('../locales/en' + path + '-copy.json').copy;
    assert.equal(directory.split('](' + url + ')').length, 2, path + ' directory entry');
    assert(directory.includes(copy.description), path + ' directory summary');
    const rows = index.filter(row => row[0] === path);
    assert.deepEqual(rows.map(row => row[2]), [copy.description]);
    if (path === '/store') assert(rows[0][3].includes(copy['candles.title']), 'Candle heading missing from search');
    for (const file of ['sitemap.xml', 'sitemap-images.xml'])
      assert.equal(fs.readFileSync(file, 'utf8').split('<loc>' + url + '</loc>').length, 2, file + ' ' + path);
  }
  for (const slug of ['prayer-library', 'ar/prayer-library', 'saint-charbel-prayer-for-healing', 'saint-charbel-novena']) {
    const url = 'https://marsharbel.com/' + slug;
    assert(directory.includes('](' + url + ')'), slug + ' directory entry');
    assert(fs.readFileSync('sitemap.xml', 'utf8').includes('<loc>' + url + '</loc>'), slug + ' sitemap');
    const html = fs.readFileSync(slug + '.html', 'utf8');
    const links = html.match(/<link\b[^>]*>/gi) || [];
    const canonicals = links.filter(tag => tag.includes('rel="canonical"'));
    assert.equal(canonicals.length, 1);
    assert(canonicals[0].includes('href="' + url + '"'), slug + ' canonical URL');
    assert(html.includes('application/ld+json'), slug + ' structured data');
  }
  for (const {id, status} of candles) {
    const url = 'https://marsharbel.com/media/store/candles/' + id + '-preview.webp';
    assert.equal(images.includes('<image:loc>' + url + '</image:loc>'), status === 'live', id + ' preview sitemap');
  }
  const linked = require('node:child_process').spawnSync('git',
    ['grep','-l','-F','/light/','--','*.html',':!light/*.html'], {encoding:'utf8'});
  assert.equal(linked.status,1,linked.stdout + linked.stderr);
  const root = execFileSync('node',['scripts/build-pages.mjs','--candle-preview'],{encoding:'utf8'}).trim();
  console.log(root);
  const browser = await chromium.launch(process.env.CHROME ? {channel:'chrome'} : {});
  try {
    for (const width of [320,390,1280]) {
      const page = await browser.newPage({viewport:{width,height:850},javaScriptEnabled:width!==320,
        reducedMotion:width===390?'reduce':'no-preference'});
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*', route => {
        const {pathname,origin} = new URL(route.request().url());
        if (origin !== 'https://candle.invalid' || !/^\/light\/[a-z-]+(\.webp)?$/.test(pathname)) {
          errors.push(pathname);
          return route.abort();
        }
        return route.fulfill({path:root+pathname+(pathname.endsWith('.webp')?'':'.html')});
      });
      await page.clock.install();
      for (const {id,address} of candles) {
        await page.goto('https://candle.invalid'+address);
        assert.equal(await page.evaluate(()=>innerWidth),width);
        assert.equal(await page.locator('.prayer').textContent(),en[id].prayer);
        assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex,nofollow');
        assert(await page.evaluate(()=>document.images[0].naturalWidth===480 && document.body.scrollWidth<=innerWidth));
        assert.equal(await page.locator('#choices').isVisible(),width!==320);
        const animation = await page.locator('.flame').evaluate(el=>getComputedStyle(el).animationName);
        assert.equal(animation,width===390?'none':'flicker');
        const colors = await page.locator('[data-message],select').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).color));
        for (const color of colors) assert((luminance(color)+.05)/(luminance('73 48 31')+.05)>=4.5,color);
        await page.screenshot({path:root+'/'+id+'-'+width+'.png',fullPage:true});
        if (width===390) {
          for (const [code,locale] of Object.entries(registry.locales)) {
            await page.selectOption('select',code);
            assert.equal(await page.locator('.prayer').textContent(),require('../locales/'+code+'/candles.json')[id].prayer);
            assert.equal(await page.locator('html').getAttribute('dir'),locale.direction);
            assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
            assert(fs.existsSync('.'+await page.locator('a').getAttribute('href')+'.html'));
            if (code==='ar') await page.screenshot({path:root+'/'+id+'-ar.png',fullPage:true});
          }
        }
      }
      if (width===390) {
        await page.selectOption('select','en');
        for (const minutes of [1,3,5]) {
          await page.click('[data-min="'+minutes+'"]');
          assert.equal(await page.locator('time').textContent(),minutes+':00');
          await page.clock.fastForward(minutes*60000+500);
          assert(await page.locator('[data-message=done]').isVisible());
          assert.equal(await page.evaluate(() => document.activeElement.dataset.min), String(minutes));
        }
        await page.click('[data-min="1"]');
        await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(() => document.activeElement.dataset.min), '1');
        await page.clock.fastForward(61000);
        assert(!(await page.locator('[data-message=done]').isVisible()));
        await page.click('[data-min="1"]');
        await page.locator('select').focus();
        await page.selectOption('select','ar');
        assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
        await page.clock.fastForward(61000);
        assert.equal(await page.evaluate(() => document.activeElement.id), 'sc-language-select');
        assert.equal(await page.locator('[data-message=done]').innerText(),require('../locales/ar/candles.json').done);

        await page.setViewportSize({width:320,height:720});
        await page.route('**/charbel.webp', route => route.abort());
        await page.goto('https://candle.invalid' + pinned.charbel);
        const description = page.locator('figure [data-message=alt]');
        assert(await description.isVisible());
        assert.equal(await description.innerText(), en.charbel.alt);
        await page.selectOption('select','ar');
        assert.equal(await description.innerText(), require('../locales/ar/candles.json').charbel.alt);
        assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
      }
      assert.deepEqual(errors,[]);
      console.log(width,'passed');
      await page.close();
    }
  } finally { await browser.close(); }
}
main().catch(e=>{ console.error(e); process.exitCode=1; });
