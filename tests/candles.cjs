// node tests/candles.cjs — one Chromium instance, no server or public requests.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { chromium } = require('playwright');
const registry = require('../locales/registry.json');
const { candles: originals, pages } = require('../content/candles/candles.json');
const candles = [
  ...originals.map(row => ({ ...row, legacy:true, languages:Object.keys(registry.locales) })),
  ...pages
];
const pinned = {charbel:'/light/charbel', michael:'/light/michael', mary:'/light/mary', joseph:'/light/joseph', heart:'/light/heart',
  maroun:'/light/maroun', hardini:'/light/hardini', rafqa:'/light/rafqa', nehme:'/light/nehme',
  massabki:'/light/massabki', marina:'/light/marina', yaacoub:'/light/yaacoub', douaihy:'/light/douaihy',
  melki:'/light/melki', saleh:'/light/saleh', hoayek:'/light/hoayek', johnmaroun:'/light/john-maroun'};

// The editorial source table is independent of the runtime catalogs.
const sources = new Map([...fs.readFileSync('docs/candle-readings.md', 'utf8')
  .matchAll(/^\| ([\w-]+) \| \[([^\]]+)\]\((https:\/\/[^)]+)\)/gm)]
  .map(([,code,title,url]) => [code, {title,url}]));

function checkLitany(code, caption, href) {
  const source = sources.get(code);
  assert(source, code + ' missing from litany sources');
  assert.equal(href, source.url, code + ' litany address');
  assert(caption.includes(source.title), code + ' missing edition ' + source.title);
}

function luminance(rgb) {
  return rgb.match(/\d+/g).reduce((total, n, i) => {
    const x = n / 255;
    return total + [0.2126,0.7152,0.0722][i] * (x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
  },0);
}

async function main() {
  const { validate } = await import('../scripts/lib/candles.mjs');
  const en = require('../locales/en/candles.json');
  const catalogs = Object.fromEntries(Object.keys(registry.locales).map(code => [code, require('../locales/'+code+'/candles.json')]));
  validate(candles,catalogs);
  assert.equal(candles.length, Object.keys(pinned).length);
  assert.throws(() => checkLitany('fr',catalogs.fr.litany,sources.get('en').url), /fr litany address/);
  assert.throws(() => checkLitany('fr',en.litany,sources.get('fr').url), /fr missing edition/);
  const maroun = candles.find(c => c.id === 'maroun');
  for (const litanyUrl of ['', 'javascript:alert(1)', '/local'])
    assert.throws(() => validate([maroun], {...catalogs, en:{...en,litanyUrl}}),/invalid litany address/);
  for (const languages of [[], ['en','en'], ['en','unknown'], ['en','ar'], ['fr']])
    assert.throws(() => validate([{...maroun,languages}], catalogs));
  assert.throws(() => validate([maroun], {...catalogs,en:{...en,maroun:{...en.maroun,invocation:''}}}));
  assert.throws(() => validate([maroun], {...catalogs,en:{...en,readings:{}}}));
  assert.throws(() => validate([maroun], {...catalogs,en:{...en,feast:''}}));
  for (const [id,address] of Object.entries(pinned)) assert.equal(candles.find(c => c.id === id)?.address,address);
  assert.throws(() => validate([...candles,candles[0]], catalogs));
  for (const bad of [{address:'/../x'}, {status:'public'}, {picture:'../a.png'}])
    assert.throws(() => validate([{...candles[0], ...bad}], catalogs));
  assert.throws(() => validate(candles,{...catalogs,en:{...en, charbel:{}}}));
  execFileSync('node',['scripts/build-pages.mjs','--check','--pages=candle.tpl']);
  for (const item of candles) {
    if (item.status === 'draft') {
      for (const suffix of ['.html','.webp']) assert(!fs.existsSync('.'+item.address+suffix));
      assert(!fs.readFileSync('store.html','utf8').includes('id="design-'+item.id+'"'));
    }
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
  const html = fs.readFileSync('store.html','utf8');
  for (const {id, status, legacy} of candles) {
    const listed = !!legacy && status === 'live';
    for (const suffix of ['portrait', 'preview']) {
      const picture = '/media/store/candles/' + id + '-' + suffix + '.webp';
      assert.equal(images.includes(picture), listed, picture + ' sitemap');
      assert.equal(html.includes(picture), listed, picture + ' unscripted store');
    }
    if (!listed) {
      assert(!html.includes('design-' + id + '"'));
      assert(!html.includes(en[id].name), id + ' name in unscripted store');
    }
  }
  const linked = require('node:child_process').spawnSync('git',
    ['grep','-l','-F','/light/','--','*.html',':!light/*.html'], {encoding:'utf8'});
  assert.equal(linked.status,1,linked.stdout + linked.stderr);
  const root = execFileSync('node',['scripts/build-pages.mjs','--candle-preview'],{encoding:'utf8'}).trim();
  console.log(root);
  const browser = await chromium.launch(process.env.CHROME ? {channel:'chrome'} : {});
  try {
    for (const width of [320,390,820,1280]) {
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
        return route.fulfill({path:(new URL(route.request().url()).search === '?live' ? '.' : root)+pathname+(pathname.endsWith('.webp')?'':'.html')});
      });
      await page.clock.install();
      for (const {id,address,languages,reading,calendarPage,commonMartyrs} of candles) {
        const expected = reading ? en.readings[reading].verse : en[id].prayer;
        assert.deepEqual(languages,Object.keys(catalogs).filter(code=>!reading || !['ar','de'].includes(code)));
        const codes = languages;
        await page.goto('https://candle.invalid'+address);
        assert.equal(await page.evaluate(()=>innerWidth),width);
        assert.equal(await page.locator('.prayer').textContent(),expected);
        assert.deepEqual(await page.locator('option').evaluateAll(opts=>opts.map(o=>o.value)),codes);
        assert.equal(await page.locator('select').isVisible(),width!==320 && codes.length>1);
        if (reading) {
          assert.equal(await page.locator('[data-message=line]').textContent(),en.readings[reading].reference);
          assert.equal(await page.locator('[data-message=source]').textContent(),commonMartyrs ? en.commonMartyrs : en.feast);
          const url = await page.locator('[data-message=source]').getAttribute('href');
          assert(url.endsWith(commonMartyrs ? '2002USL-Masses-Commons.htm' : '#page='+calendarPage));
          assert.equal(await page.locator('.amen').textContent(),en[id].invocation);
          assert.equal(await page.locator('.amen + [data-message=litany]').textContent(),en.litany);
          checkLitany('en', en.litany, await page.locator('[data-message=litany]').getAttribute('href'));
          assert.match(en[id].invocation,/pray for us\.$/);
          assert(!(await page.content()).includes(en.source));
        }
        assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex,nofollow');
        assert(await page.evaluate(()=>document.images[0].naturalWidth===480 && document.images[0].naturalHeight===600 && document.body.scrollWidth<=innerWidth));
        assert.equal(await page.locator('#choices').isVisible(),width!==320);
        const animation = await page.locator('.flame').evaluate(el=>getComputedStyle(el).animationName);
        assert.equal(animation,width===390?'none':'flicker');
        const colors = await page.locator('[data-message],select').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).color));
        for (const color of colors) assert((luminance(color)+.05)/(luminance('73 48 31')+.05)>=4.5,color);
        await page.screenshot({path:root+'/'+id+'-'+width+'.png',fullPage:true});
        if (width!==320) {
          for (const code of codes.filter(code=>width===390 || ['en','de','ar'].includes(code))) {
            const locale = registry.locales[code];
            if (codes.length === 1) continue;
            await page.selectOption('select',code);
            const copy = catalogs[code];
            const text = copy[id];
            assert.equal(await page.locator('figure img').getAttribute('alt'), text.alt);
            const passage = reading && copy.readings[reading];
            assert.equal(await page.locator('.prayer').textContent(),passage ? passage.verse : text.prayer);
            assert.equal(await page.locator('.amen').textContent(),passage ? text.invocation : copy.amen);
            if (passage) {
              assert.equal(await page.locator('[data-message=line]').textContent(),passage.reference);
              assert.equal(await page.locator('[data-message=edition]').textContent(),copy.edition);
              const credit = page.locator('.amen + [data-message=litany]');
              assert.equal(await credit.textContent(),copy.litany);
              checkLitany(code, await credit.textContent(), await credit.getAttribute('href'));
            }
            assert.equal(await page.locator('[data-message=source]').textContent(),
              passage ? (commonMartyrs ? copy.commonMartyrs : copy.feast) : copy.source);
            assert.equal(await page.locator('html').getAttribute('dir'),locale.direction);
            assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
            const novena = page.locator('[data-message=novena]');
            const route = registry.pageMirrors['saint-charbel-novena-master'].discoveryRoutes[code];
            assert.equal(await novena.isVisible(),!reading || !!route);
            if (await novena.isVisible()) assert(fs.existsSync('.'+await novena.getAttribute('href')+'.html'));
            if (width===390 && code==='ar') await page.screenshot({path:root+'/'+id+'-ar.png',fullPage:true});
          }
        }
      }
      if (width===390) {
        await page.selectOption('select','en');
        await page.setViewportSize({width:320,height:480});
        const large = await page.addStyleTag({content:'html { font-size:200% !important }'});
        const visibleFocus = () => page.evaluate(() => {
          const r = document.activeElement.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight;
        });
        const start = page.locator('[data-min="1"]');
        await start.evaluate(el => { el.focus(); el.scrollIntoView({block:'end'}); });
        await page.keyboard.press('Enter');
        assert(await page.locator('#running button').evaluate(el => el === document.activeElement));
        assert(await visibleFocus(), 'stop button below viewport');
        await page.keyboard.press('Enter');
        assert(await visibleFocus(), 'duration button below viewport');
        await large.evaluate(el => el.remove());
        await page.setViewportSize({width,height:850});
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
        await page.goto('https://candle.invalid' + pinned.charbel);
        await page.click('[data-min="1"]');
        await page.locator('select').focus();
        await page.selectOption('select','ar');
        assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
        await page.clock.fastForward(61000);
        assert.equal(await page.evaluate(() => document.activeElement.id), 'sc-language-select');
        assert.equal(await page.locator('[data-message=done]').innerText(),require('../locales/ar/candles.json').done);

        await page.setViewportSize({width:320,height:720});
        await page.route('**/charbel.webp', route => route.abort());
        await page.goto('https://candle.invalid' + pinned.charbel + '?live');
        assert.equal(await page.locator('.prayer').textContent(),en.charbel.prayer);
        assert.equal(await page.locator('option').count(),candles[0].languages.length);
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
