const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const index = require('../content/art/index.json');
const copy = require('../locales/en/art-copy.json').copy;
const load = id => JSON.parse(readFileSync(`content/art/${id}.json`));
const live = item => item.status === 'live';
const catalogue = index.catalogues.map(load).find(c => live(c) && c.styles.some(s => live(s) && s.pictures.some(live)));
const styles = catalogue.styles.filter(s => live(s) && s.pictures.some(live));
const pictures = styles.flatMap(s => s.pictures.filter(live));
const prints = pictures.filter(p => p.image);
const studies = pictures.filter(p => p.study);
const archiveRooms = load('lebanese-saints').styles.filter(live);
const archive = archiveRooms.flatMap(s => s.pictures.filter(live));
const archiveURL = '/art/lebanese-saints';
const firstPrint = '[data-picture][data-image]';
const url = '/art';
test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ page }) => {
  await page.route('https://**', route => route.abort());
});

test('each catalogue gets its own address and drafts stay out of the response', async ({}, info) => {
  test.skip(info.project.name !== 'laptop');
  const { artCatalogues, artPages } = await import('../scripts/art-catalogue.mjs');
  // A builder using a single shared head must never apply it to the archive.
  expect([...artPages().keys()]).toEqual(['art.html']);
  for (const [route, record] of artCatalogues()) {
    const prefix = route.replace(/\.html$/, '').replaceAll('/', '-');
    const fragment = name => readFileSync(`partials/fragments/${prefix}-${name}.html`, 'utf8').trimEnd();
    expect(fragment('body')).toEqual(record.body);
    expect(fragment('collection')).toEqual(record.collection);
    const served = readFileSync(route, 'utf8');
    expect(served).toContain(record.collection);
    expect(served).toContain(`href="https://marsharbel.com/${route.replace(/\.html$/, '')}"`);
  }
  const picture = { ...prints[0], id: 'extra-picture', title: 'extra.title' };
  const room = { ...styles[0], id: 'extra-style', pictures: [picture, { ...picture, status: 'draft', id: 'secret' }] };
  const extra = { ...catalogue, id: 'extra', styles: [room, { ...room, id: 'secret-room', status: 'draft', pictures: [] }] };
  const data = { ...index, catalogues: [...index.catalogues, extra.id] };
  const render = () => artCatalogues(data, id => id === extra.id ? extra : load(id), { ...copy, 'extra.title': 'A & B' });
  const pages = render();
  expect(pages.get('art.html').body).toContain('href="/art/extra"');
  expect(pages.get('art/extra.html').body).toContain('A &amp; B');
  expect(pages.get('art/extra.html').body).toContain('data-art-room="extra-style"');
  expect(pages.get('art/extra.html').body).not.toContain('secret');
  expect(pages.get(url.slice(1) + '.html').body).not.toContain('extra-picture');
  extra.status = 'draft';
  expect(render().has('art/extra.html')).toBe(false);
  extra.status = 'live';
  room.pictures.push(picture);
  expect(render).toThrow(/duplicate id/);
  room.pictures.pop();
  picture.subjects = ['invalid-subject'];
  expect(render).toThrow(/subject/);
  picture.subjects = prints[0].subjects;
  picture.image = 'missing-file';
  expect(render).toThrow(/missing media/);
  const original = load('lebanese-saints');
  const show = () => artCatalogues(index, id => id === original.id ? original : load(id));
  const record = original.styles[0].pictures[0];
  record.handle = 'forbidden';
  expect(show).toThrow(/display-only pictures cannot be products/);
  delete record.handle;
  for (const href of ['https://example.org', 'https://olm.org.lb.example.org/en/saints', '/missing-source', '//example.org']) {
    record.archive.href = href;
    expect(show).toThrow(/missing archive source/);
  }
  const art = load('sacred-art');
  const study = art.styles.flatMap(s => s.pictures).find(p => p.study);
  const build = () => artCatalogues(index, id => id === art.id ? art : load(id));
  study.handle = 'forbidden';
  expect(build).toThrow(/display-only pictures cannot be products/);
  delete study.handle;
  study.study.related = 'missing-record';
  expect(build).toThrow(/missing archive record/);
});

test('keyboard filtering, URL history and the room interface stay in sync', async ({ page }) => {
  await page.goto(url);
  const filter = page.locator('[data-art-filter]');
  await filter.focus();
  await filter.press(copy[index.subjects[0].title][0].toLowerCase());
  const subject = index.subjects[0].id;
  await expect(page).toHaveURL(url + '?subject=' + subject);
  const filtered = pictures.filter(p => p.subjects.includes(subject));
  const shown = page.locator('[data-picture]:visible');
  await expect(shown).toHaveCount(filtered.length);
  await page.reload();
  await expect(filter).toHaveValue(subject);
  await page.goBack();
  await expect(shown).toHaveCount(pictures.length);
  await page.evaluate(id => {
    window.addEventListener('art:change', e => window.lastArt = e.detail);
    window.artGallery.goToRoom(id);
  }, styles[0].id);
  await page.waitForFunction(id => window.lastArt?.room === id, styles[0].id);
  await page.evaluate(id => window.artGallery.openPicture(id), pictures[0].id);
  await expect(page.locator('#store-piece')).toBeVisible();
  expect(await page.evaluate(() => window.lastArt.picture)).toBe(pictures[0].id);
  await page.keyboard.press('Escape');
  await expect(page.locator('#store-piece')).toBeHidden({ timeout: 30000 });
  await expect(page).toHaveURL(url + '#room-' + styles[0].id);
});

test('turning a phone keeps the gallery visible in the same room and picture', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  test.slow();
  // Exercise the software path even on a machine with a hardware GPU. Track
  // the initial allocation too, before a slow frame can trigger adaptation.
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const get = gl.getParameter, allocate = gl.texStorage2D;
    window.galleryBuffers = [];
    gl.getParameter = function (param) {
      if (param === this.RENDERER || param === 0x9246) return 'SwiftShader';
      return get.call(this, param);
    };
    gl.texStorage2D = function (target, levels, format, width, height) {
      if (this.canvas.closest('[data-gallery]')) window.galleryBuffers.push(width * height);
      return allocate.call(this, target, levels, format, width, height);
    };
  });
  await page.goto(url);
  const canvas = page.locator('[data-gallery] canvas');
  const title = page.locator('.gallery-words p');
  await page.locator('.gallery-go').click({ timeout: 45000 });
  const room = copy[styles[0].title];
  await expect(title).toHaveText(room);
  const turn = async (width, height) => {
    const previous = await canvas.elementHandle();
    await page.setViewportSize({ width, height });
    await previous.waitForElementState('hidden', { timeout: 15000 });
    await expect(canvas).toBeVisible();
  };
  await turn(844, 390);
  await expect(title).toHaveText(room);
  await canvas.press('ArrowRight');
  await expect(page.locator('.gallery-back')).toBeVisible();
  const picture = await title.textContent();
  await turn(390, 844);
  await expect(page.locator('.gallery-words small')).toContainText(room);
  await expect(canvas).toBeFocused();
  await expect(title).toHaveText(picture);
  await expect(canvas).toBeVisible();
  const buffers = await page.evaluate(() => window.galleryBuffers);
  expect(buffers.length).toBeGreaterThanOrEqual(6);
  expect(Math.max(...buffers)).toBeLessThan(194000);
});

test('public plain grid has reserved space and no overflow', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/art');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /^index,follow/);
  if (!await page.locator('[data-catalogue]').count()) await page.locator(`a[href="${url}"]`).click();
  const width = await page.evaluate(() => innerWidth);
  expect(width).toBe(info.project.use.viewport.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  const cards = page.locator('[data-picture]');
  await expect(cards).toHaveCount(pictures.length);
  await expect(cards.locator('img[loading="lazy"]')).toHaveCount(pictures.length);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://marsharbel.com/art');
  const metadata = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(metadata.join('')).toContain('WebPage');
  expect(metadata.join('')).not.toMatch(/"Offer"|"price"|"availability"/);
  expect(await cards.evaluateAll(elements => elements.every(card => {
    const img = card.querySelector('img'), box = img.getBoundingClientRect();
    return box.left >= 0 && box.right <= innerWidth && box.width > 0 &&
      Math.abs(box.height - box.width * Number(img.getAttribute('height')) / Number(img.getAttribute('width'))) < 1;
  }))).toBeTruthy();
  await expect(page.locator('[data-art-credit]')).toHaveText(copy.credit);
});

test('unavailable works open a preview without purchasing controls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const requested = [];
  page.on('request', req => requested.push(req.url()));
  await page.goto(url);
  const card = page.locator(firstPrint).first();
  await expect(card.locator('small')).toHaveText(copy.soon);
  await card.press('Enter');
  const sheet = page.locator('#store-piece');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('.stage-still')).toHaveJSProperty('complete', true);
  await expect(sheet.locator('.piece-about')).toContainText(copy.credit);
  await expect(sheet.locator('.piece-about')).toContainText(copy.soon);
  await expect(sheet.locator('.buy-add')).toBeHidden();
  await expect(sheet.locator('.piece-many')).toBeHidden();
  await expect(sheet.locator('.piece-ships')).toBeHidden();
  expect(requested.some(u => new URL(u).pathname.endsWith('/art-gallery.js'))).toBe(false);
});

test('missing gallery or store code leaves working picture links', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const modulePath = '**/art-gallery.js*';
  await page.route(modulePath, route => route.abort());
  const unavailable = page.waitForEvent('requestfailed', r => new URL(r.url()).pathname.endsWith('/art-gallery.js'));
  await page.goto(url);
  await unavailable;
  await expect(page.locator('[data-gallery]')).toBeHidden();
  await page.locator('[data-picture]').first().press('Enter');
  await expect(page.locator('#store-piece')).toBeVisible();
  await page.unroute(modulePath);
  await page.route('**/store.js*', route => route.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(archiveURL);
  await page.setViewportSize({ width: 390, height: 844 });
  const search = page.locator('[data-art-search]');
  await search.fill('Sharbel');
  const firstRecord = page.locator('[data-archive]').first();
  await expect(firstRecord.locator('span')).toBeVisible();
  await expect(page.locator('.art-source').first()).toBeVisible();
  await expect(firstRecord).toHaveAttribute('href', archive[0].archive.src);
  await search.fill('');
  await page.goto(url);
  const original = await page.locator(firstPrint).first().evaluate(card => card.href);
  expect(original).toMatch(/-1600\.webp$/);
  await page.evaluate(id => window.artGallery.openPicture(id), prints[0].id);
  await expect(page).toHaveURL(original);
  expect(errors).toEqual([]);
});

test('a Shopify handle cannot enable a sale or open a bag on art', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const requests = [];
  page.on('request', request => { if (request.url().includes('myshopify.com')) requests.push(request.url()); });
  const html = readFileSync('art.html', 'utf8').replace(/data-handle="[^"]*"/g, 'data-handle="available-print"');
  await page.route('**/art', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto(url + '#bag');
  await expect(page.locator('#store-bag')).toBeHidden();
  await expect(page.locator('.sc-menu-tote')).toBeHidden();
  await expect(page.locator('[data-picture] small', { hasText: copy.soon })).toHaveCount(prints.length);
  await expect(page.locator('[data-archive]')).toHaveCount(0);
  await expect(page.locator('[data-study] small', { hasText: copy['artwork.label'] })).toHaveCount(studies.length);
  await page.locator(firstPrint).first().press('Enter');
  await expect(page.locator('#store-piece')).toBeVisible();
  await expect(page.locator('.buy-add')).toBeHidden();
  await expect(page.locator('.piece-price')).toBeEmpty();
  expect(requests).toEqual([]);
});

test('the store strip links to art with one language selector', async ({ page }) => {
  await page.goto('/store');
  await expect(page.locator('.strip-rooms a[href="/art"]')).toHaveCount(1);
  await expect(page.locator('.art-invitation .art-originals')).toHaveAttribute('href', archiveURL);
  await page.locator('.art-invitation .art-enter').press('Enter');
  await expect(page).toHaveURL(/\/art$/);
  await expect(page.locator('#sc-language-select')).toHaveCount(1);
  await expect(page.locator('#sc-language-select')).toHaveValue('en');
  await expect(page.locator('link[hreflang]')).toHaveCount(2);
});

test.describe('plain links', () => {
  test.use({ javaScriptEnabled: false });
  test('all live pictures remain available without scripts', async ({ page }) => {
    await page.goto(url + '?subject=jesus');
    await expect(page.locator('[data-picture]:visible')).toHaveCount(pictures.length);
    await expect(page.locator('[data-art-filter]')).toBeHidden();
    await expect(page.locator('[data-art-search]')).toBeHidden();
    await expect(page.locator(firstPrint).first()).toHaveAttribute('href', /-1600.webp$/);
    await expect(page.locator('[data-study]').first()).toHaveAttribute('href', /-full.webp$/);
    await page.locator('[data-related]').press('Enter');
    await expect(page).toHaveURL(archiveURL);
    await expect(page.locator('[data-archive]').first()).toHaveAttribute('href', archive[0].archive.src);
    await expect(page.locator('.art-record .art-source')).toHaveCount(archive.length);
    await expect(page.locator('[data-print], [data-proofs], [data-handle]')).toHaveCount(0);
  });
});

test('Printful choices match the checked catalogue', async ({}, info) => {
  test.skip(info.project.name !== 'laptop');
  const { artCatalogues } = await import('../scripts/art-catalogue.mjs');
  const data = load('printful');
  const render = () => artCatalogues(index, load, copy, data);
  data.sizes['11x14'].white = 4651;
  expect(render).toThrow(/invalid variant/);
  data.sizes['12x18'] = data.sizes['11x14'];
  delete data.sizes['11x14'];
  expect(render).toThrow(/invalid size/);
  data.frames.push('gold');
  expect(render).toThrow(/invalid frame/);
});

test('preview choices update the same sheet by keyboard without enabling a sale', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  await page.locator('[data-picture="ic-01-christ"]').press('Enter');
  const sheet = page.locator('#store-piece');
  const radio = key => sheet.getByRole('radio', { name: copy['print.' + key], exact: true });
  const still = sheet.locator('.stage-still');
  const measure = sheet.locator('.piece-measure');
  await expect(still).toHaveAttribute('src', /\/3877.webp$/);
  await expect(radio('black')).toBeHidden();
  await radio('print').press('ArrowRight');
  await expect(radio('framed')).toBeChecked();
  for (const [color, id] of [['black',4399], ['oak',15029], ['white',10753]]) {
    await radio(color).press('Space');
    await expect(still).toHaveAttribute('src', new RegExp('/' + id + '\\.webp$'));
    await expect.poll(() => still.evaluate(img => img.naturalWidth)).toBe(1000);
  }
  await expect(measure).toContainText('40.64 × 50.8');
  await expect(measure).toContainText(copy['print.frameInfo']);
  await radio('canvas').press('Space');
  await expect(still).toHaveAttribute('src', /\/6.webp$/);
  await expect(radio('white')).toBeHidden();
  await sheet.getByRole('radio', { name: '11 × 14' }).press('Space');
  await expect(measure).toContainText('27.94 × 35.56');
  await expect(measure).toContainText(copy['print.canvasInfo']);
  await expect(measure).toContainText(copy['print.crop']);
  const boxes = await sheet.locator('.art-scale img').evaluateAll(imgs => imgs.map(img => img.getBoundingClientRect()));
  expect(Math.abs(boxes[0].width * 2 - boxes[2].width)).toBeLessThan(1);
  expect(Math.abs(boxes[0].height * 2 - boxes[2].height)).toBeLessThan(1);
  expect(await sheet.locator('.sheet-words').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(sheet.locator('.buy-add')).toBeHidden();
  await sheet.locator('.sheet-words').evaluate(el => { el.scrollTop = el.scrollHeight; });
  await page.keyboard.press('Escape');
  await page.locator('[data-picture$="last-supper"]').first().press('Enter');
  await expect(measure).toContainText('20 × 16');
  await expect(sheet.locator('.sheet-words')).toHaveJSProperty('scrollTop', 0);
  await expect(sheet.locator('.art-scale')).toHaveCount(1);
});

test('a missing size labels the displayed size and a missing preview restores the artwork', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const html = readFileSync(url.slice(1) + '.html', 'utf8').replace(/(data-image="sacred-ic-01-christ" )data-proofs="[^"]*"/, '$1data-proofs="3877 4399"');
  await page.route('**' + url, route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.route('**/4399.webp', route => route.abort());
  await page.goto(url);
  await page.locator('[data-picture="ic-01-christ"]').press('Enter');
  const sheet = page.locator('#store-piece');
  await sheet.getByRole('radio', { name: '11 × 14' }).check();
  await expect(sheet.locator('.art-proof')).toContainText('16 × 20');
  await expect(sheet.locator('.art-scene')).toContainText('16 × 20');
  await expect(sheet.locator('.piece-measure')).toContainText('11 × 14');
  await sheet.getByRole('radio', { name: copy['print.framed'] }).check();
  await sheet.getByRole('radio', { name: copy['print.black'] }).check();
  await expect(sheet.locator('.art-proof')).toHaveText(copy['print.pending']);
  await expect(sheet.locator('.stage-still')).toHaveAttribute('src', /-1600.webp$/);
  await expect(sheet.locator('.art-scene')).toHaveCount(0);
});

test('print keeps room headings and captions but removes interactive controls', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await page.goto(url);
  await page.emulateMedia({ media: 'print' });
  for (const selector of ['header.topbar', '[data-gallery]', '#everything', '[data-art-filter]']) {
    await expect(page.locator(selector)).toBeHidden();
  }
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('[data-art-room] h2:visible')).toHaveCount(styles.length);
  await expect(page.locator('[data-picture]:visible')).toHaveCount(pictures.length);
  await expect(page.locator('[data-art-credit]')).toHaveText(copy.credit);
  await expect(page.locator('[data-art-credit]')).toBeVisible();
  expect(await page.locator('.art-grid').evaluateAll(grids => grids.every(grid =>
    getComputedStyle(grid).gridTemplateColumns.split(' ').length === 4 &&
    [...grid.querySelectorAll('[data-picture]')].every(card =>
      getComputedStyle(card).breakInside === 'avoid' && card.querySelector('strong').offsetHeight &&
      card.querySelector('small').offsetHeight && card.querySelector('img').offsetHeight)
  ))).toBeTruthy();
});

test('Lebanese Saints is an archive with source links, separate from the print controls', async ({ page }, info) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(archiveURL + '#room-lebanese-saints');
  const section = page.locator('[data-art-room]').first();
  await expect(section).toHaveAttribute('id', 'room-lebanese-saints');
  await expect(section.locator('[data-archive]')).toHaveCount(archiveRooms[0].pictures.length);
  await expect(page.locator('[data-archive]')).toHaveCount(archive.length);
  await expect(section.locator('[data-handle], [data-proofs]')).toHaveCount(0);
  const sheet = page.locator('#store-piece');
  await section.locator('[data-archive]').first().press('Enter');
  const run = info.project.name === 'laptop' ? archive : archive.slice(0, 4);
  for (const record of run) {
    await expect(sheet.locator('h2')).toHaveText(copy[record.title]);
    await expect(sheet.locator('.stage-still')).toHaveAttribute('src', new RegExp(record.archive.src + '$'));
    await expect.poll(() => sheet.locator('.stage-still').evaluate(img => img.naturalWidth)).toBe(record.archive.width);
    await expect(sheet.locator('.art-source')).toHaveAttribute('href', record.archive.href);
    await expect(sheet.locator('input[type=radio], .art-proof, .art-scale, .art-scene, .buy:visible, .piece-ships:visible')).toHaveCount(0);
    await expect(sheet.locator('.art-neighbour:visible')).toHaveCount(2);
    await expect(sheet.locator('.art-neighbour img')).toHaveCount(0);
    await sheet.locator('.is-next').click();
  }
  await expect(sheet.locator('h2')).toHaveText(copy[archive[run.length % archive.length].title]);
  await expect(sheet.locator('.art-source')).toHaveCount(1);
  await expect(sheet.locator('.buy')).toBeHidden();
  await page.keyboard.press('ArrowLeft');
  await expect(sheet.locator('h2')).toHaveText(copy[run.at(-1).title]);
  await expect(sheet.locator('.art-proof, .art-scale, .art-scene')).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(archiveURL + '#room-lebanese-saints');
  await expect(sheet).toBeHidden();
});

test('search combines spelling, style and subject and links to matching originals', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  const query = page.locator('[data-art-search]');
  const filter = page.locator('[data-art-filter]');
  const result = page.locator('[data-picture]:visible');
  const charbel = studies.filter(p => p.subjects.includes('saint-charbel'));
  for (const term of ['St. Sharbel', 'Saint Chárbel', 'مار شربل']) {
    await query.fill(term);
    await expect(result).toHaveCount(charbel.length);
    await expect(result.first()).toHaveAttribute('data-picture', charbel[0].id);
  }
  await query.fill('Sharbel');
  await filter.selectOption('mary');
  await expect(result).toHaveCount(0);
  await expect(page.locator('[data-art-count]')).toHaveText(copy.empty);
  await query.focus();
  await page.goBack();
  await expect(query).toHaveValue('Sharbel');
  await expect(result).toHaveCount(charbel.length);
  await result.first().press('Enter');
  const sheet = page.locator('#store-piece');
  await expect(sheet.locator('.piece-about')).toContainText(copy.credit);
  await expect(sheet.locator('.art-source')).toHaveAttribute('href', archiveURL + '#picture-' + charbel[0].study.related);
  await expect(sheet.locator('.buy:visible, .piece-picks:visible, .piece-measure:visible, .art-proof')).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(sheet.locator('h2')).toHaveText(copy[charbel[1].title]);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(query).toHaveValue('Sharbel');
  await query.fill('michael Black and Gold');
  await expect(result).toHaveCount(1);
  await expect(result).toHaveAttribute('data-picture', '1a-michael');
  await query.press('Escape');
  await expect(result).toHaveCount(pictures.length);
  await expect(query).toBeFocused();
  await query.fill('photo of St Charbel');
  await expect(result).toHaveCount(0);
  const cross = page.locator('[data-related]');
  await expect(page.locator('[data-art-count]')).toHaveText(copy['search.one']);
  await expect(cross.locator('strong')).toHaveText(copy['archive.annaya-1950']);
  await expect(cross.locator('img')).toHaveAttribute('src', archive.find(p => p.id === 'annaya-1950').archive.src);
  await query.press('Enter');
  await expect(cross).toBeFocused();
  await cross.press('Enter');
  await expect(page).toHaveURL(archiveURL + '?q=photo+of+St+Charbel');
  await expect(result).toHaveCount(1);
  await expect(result).toHaveAttribute('data-picture', 'annaya-1950');
  await query.fill('Rafka photograph');
  await expect(result).toHaveCount(1);
  await query.press('Enter');
  await expect(result).toBeFocused();
  await result.press('Enter');
  await expect(sheet.locator('.art-neighbour:visible')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await query.fill('مار شربل');
  await expect(result).toHaveCount(archive.filter(p => p.subjects.includes('saint-charbel')).length);
  await expect(page.locator('.art-related')).toHaveText(copy['artwork.result']);
  await page.goto(archiveURL + '?q=Rafka&subject=photos#picture-saint-charbel');
  await expect(page).toHaveURL(archiveURL + '#picture-saint-charbel');
  await expect(sheet.locator('h2')).toHaveText(copy['archive.saint-charbel']);
});

test('both galleries describe only their own public images and keep their original addresses', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [path, works, message] of [[url, pictures, 'description'], [archiveURL, archive, 'originals.description']]) {
    await page.goto(path);
    const absolute = 'https://marsharbel.com' + path;
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', copy[message]);
    for (const node of ['link[rel=canonical]', 'link[hreflang=en]', 'link[hreflang="x-default"]'])
      await expect(page.locator(node)).toHaveAttribute('href', absolute);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', absolute);
    const data = (await page.locator('script[type="application/ld+json"]').allTextContents()).map(text => JSON.parse(text));
    const gallery = data.find(item => item['@type'] === 'ItemList');
    const breadcrumbs = data.find(item => item['@type'] === 'WebPage').breadcrumb.itemListElement;
    expect(breadcrumbs.at(-1).item).toBe(absolute);
    if (path === archiveURL) expect(breadcrumbs.at(-2).item).toBe('https://marsharbel.com/art');
    expect(gallery.mainEntityOfPage).toBe(absolute);
    expect(gallery.numberOfItems).toBe(works.length);
    expect(gallery.itemListElement.map(i => i.item.url)).toEqual(works.map(w => absolute + '#picture-' + w.id));
    expect(JSON.stringify(data)).not.toMatch(/"Offer"|"price"|"availability"/);
    await expect(page.locator('#sc-language-select')).toHaveCount(1);
  }
});

test('a missing archive image keeps its description and working navigation', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**' + archive[1].archive.src, route => route.abort());
  await page.goto(archiveURL + '#picture-' + archive[0].id);
  const sheet = page.locator('#store-piece');
  const next = sheet.locator('.is-next');
  await expect(next).toBeVisible();
  await expect(next.locator('img')).toHaveCount(0);
  await expect(next).toHaveAccessibleName(new RegExp(copy[archive[1].title]));
  await next.click();
  await expect(sheet.locator('.art-missing')).toContainText(copy[archive[1].alt]);
  await expect(sheet.locator('.art-source')).toHaveAttribute('href', archive[1].archive.href);
  await expect(next.locator('img')).toHaveCount(0);
  await expect(next).toHaveAccessibleName(new RegExp(copy[archive[2].title]));
  await next.click();
  await expect(sheet.locator('.art-missing')).toHaveCount(0);
  await expect(sheet.locator('.stage-still')).toHaveAttribute('alt', copy[archive[2].alt]);
});

test('reducing motion during a walk lands at the searchable catalogue', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  const canvas = page.locator('[data-gallery] canvas');
  await expect(canvas).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(canvas).toBeVisible({ timeout: 45000 });
  await page.evaluate(() => scrollTo({ top: 1900, behavior: 'instant' }));
  await expect(page.locator('.gallery-words p')).not.toBeEmpty();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(canvas).toHaveCount(0);
  await expect(page.locator('[data-art-search]')).toBeInViewport();
  await expect(page.locator('[data-picture]:visible')).toHaveCount(pictures.length);
});

test('normal scroll opens the gallery, runs both ways and releases to the search field', async ({ page }, info) => {
  test.skip(!['laptop', 'phone'].includes(info.project.name));
  test.slow();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(archiveURL);
  const canvas = page.locator('[data-gallery] canvas');
  const header = page.locator('.gallery-words p');
  await expect(canvas).toBeVisible({ timeout: 45000 });
  const initial = await canvas.boundingBox();
  if (info.project.name === 'phone') {
    const hand = await page.context().newCDPSession(page);
    const move = (type, y) => hand.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 190, y }] : [] });
    await move('touchStart', 530);
    await move('touchMove', 450);
    await move('touchMove', 330);
    await move('touchEnd');
    await hand.detach();
  } else {
    await page.mouse.move(500, 360);
    await page.mouse.wheel(0, 210);
  }
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(120);
  await page.evaluate(() => scrollTo({ top: 210, behavior: 'instant' }));
  await expect(header).toHaveText(copy[archiveRooms[0].title]);
  expect(Math.abs((await canvas.boundingBox()).y - initial.y)).toBeLessThan(2);
  await page.evaluate(() => scrollTo({ top: 900, behavior: 'instant' }));
  await expect(header).toHaveText(copy[archiveRooms[1].title]);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page.locator('.gallery-go')).toHaveText(copy['originals.enter']);
  await page.locator('.gallery-find').click();
  const input = page.locator('[data-art-search]');
  await expect(input).toBeFocused();
  await expect(canvas).not.toBeInViewport();
  await input.fill('Annaya photograph');
  const walk = page.locator('a[href="#walk"]');
  await expect(page.locator('.gallery-words small')).toHaveText(copy['gallery.placeOne'].replace('{n}', '1').replace('{total}', '1'));
  await input.fill('Rafqa photograph');
  await walk.click();
  await expect(canvas).toBeInViewport();
  await canvas.press('ArrowRight');
  await expect(header).toHaveText(copy['archive.saint-rafqa']);
  await page.goBack();
  await expect(input).toBeInViewport();
  await page.keyboard.press('ArrowRight');
  await expect(canvas).not.toBeInViewport();
  expect(errors).toEqual([]);
});

test('touch browsing and tapping the focused picture opens one stable sheet', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  test.slow();
  await page.goto(archiveURL);
  const canvas = page.locator('[data-gallery] canvas');
  await expect(canvas).toBeVisible({ timeout: 45000 });
  const hand = await page.context().newCDPSession(page);
  async function swipe(y) {
    const touch = (type, x) => hand.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y }] : [] });
    await touch('touchStart', 270);
    await touch('touchMove', 180);
    await touch('touchMove', 105);
    await touch('touchEnd');
  }
  await swipe(375);
  await expect(page.locator('.gallery-words p')).toHaveText(copy[archive[0].title]);
  const sheet = page.locator('#store-piece');
  // The title changes before the camera reaches the wall. Tap only when the frame is in place.
  await expect(canvas).toHaveAttribute('aria-busy', 'false', { timeout: 15000 });
  await page.touchscreen.tap(195, 375);
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('.stage-still')).toHaveAttribute('alt', require('../locales/en/portrait-copy.json').copy['portrait.alt']);
  await sheet.locator('.sheet-panel').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  const stage = await sheet.locator('.stage').boundingBox();
  await swipe(Math.round(stage.y + stage.height / 2));
  await expect(sheet.locator('h2')).toHaveText(copy[archive[1].title]);
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect(page.locator('.gallery-words p')).toHaveText(copy[archive[1].title]);
  await hand.detach();
});

test('following one wall keeps the same neighbours across rooms, history and search', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name));
  test.slow();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(archiveURL);
  const canvas = page.locator('[data-gallery] canvas');
  const title = page.locator('.gallery-words p');
  const left = page.locator('.gallery-left');
  const right = page.locator('.gallery-right');
  const ahead = page.locator('.gallery-back');
  const sheet = page.locator('#store-piece');
  const search = page.locator('[data-art-search]');
  await page.locator('.gallery-go').click({ timeout: 45000 });
  await left.click();
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await expect(title).toHaveText(copy[archive[0].title]);
  const y = await page.evaluate(() => scrollY);
  if (info.project.name === 'phone') {
    const session = await page.context().newCDPSession(page);
    const touch = (type, y) => session.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 178, y }] : [] });
    await touch('touchStart', 472);
    for (const y of [413, 351, 278, 189, 152]) await touch('touchMove', y);
    // Lift at rest so this assertion exercises scrolling without a fling.
    await page.waitForTimeout(180);
    await touch('touchEnd');
    await session.detach();
  } else {
    await page.mouse.move(620, 445);
    await page.mouse.wheel(0, 325);
  }
  await expect(title).toHaveText(copy[archive[1].title]);
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y);
  await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), y);
  await expect(title).toHaveText(copy[archive[0].title]);
  const turn = Math.ceil(archiveRooms[0].pictures.length / 2);
  for (let i = 1; i < turn; i++) await canvas.press('ArrowRight');
  const near = copy[archive[turn - 1].title];
  const far = copy[archiveRooms[1].pictures[0].title];
  await expect(title).toHaveText(near);
  await page.locator('.gallery-go').click();
  await expect(sheet.locator('h2')).toHaveText(near);
  await page.goBack();
  await expect(sheet).toBeHidden();
  await page.goForward();
  await expect(sheet.locator('h2')).toHaveText(near);
  await expect(sheet.locator('.is-next')).toHaveAttribute('aria-label', new RegExp(far));
  await page.keyboard.press('ArrowRight');
  await expect(sheet.locator('h2')).toHaveText(far);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(title).toHaveText(far);
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.gallery-find').click();
  await expect(search).toBeFocused();
  await search.fill('Sharbel');
  await expect(page.locator('[data-picture]:visible')).toHaveCount(archive.filter(p => p.subjects.includes('saint-charbel')).length);
  await page.goBack();
  await expect(search).toHaveValue('');
  await expect(search).toBeInViewport();
  await page.goBack();
  await expect(canvas).toBeFocused();
  await expect(title).toHaveText(far);
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await page.goForward();
  await expect(search).toBeFocused();
  await expect(search).toBeInViewport();
  await page.goBack();
  await expect(canvas).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(title).toHaveText(near);
  await right.click();
  await expect(right).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.gallery-words small')).toContainText(copy[archiveRooms[0].title]);
  await page.keyboard.press('Escape');
  await expect(ahead).toHaveAttribute('aria-pressed', 'true');
  await expect(title).toHaveText(copy[archiveRooms[0].title]);
  await expect(canvas).toBeInViewport();
  expect(errors).toEqual([]);
});

test('short scrolls follow the wall and a trackpad gesture moves just one picture', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  test.slow();
  await page.goto(archiveURL);
  await page.locator('.gallery-go').click({ timeout: 45000 });
  const walk = page.locator('.gallery-scene');
  const title = walk.locator('.gallery-words p');
  const sheet = page.locator('#store-piece');
  const stage = sheet.locator('.stage');
  await walk.locator('.gallery-left').click();
  await expect(walk.locator('.art-neighbour:visible')).toHaveCount(2);
  await expect(walk.locator('.art-neighbour img')).toHaveCount(0);
  await expect(walk.locator('.is-next')).toHaveAccessibleName(new RegExp(copy[archive[1].title]));
  await walk.locator('canvas').hover();
  await page.mouse.wheel(0, 120);
  await expect(title).toHaveText(copy[archive[1].title]);
  await page.mouse.wheel(0, -120);
  await expect(title).toHaveText(copy[archive[0].title]);
  await page.mouse.wheel(80, 2);
  await expect(title).toHaveText(copy[archive[1].title]);
  await page.mouse.wheel(-80, 0);
  await expect(title).toHaveText(copy[archive[0].title]);
  await walk.locator('.gallery-go').click();
  await stage.hover();
  const burst = await stage.evaluate(el => {
    const scroll = opts => el.dispatchEvent(new WheelEvent('wheel', { cancelable: true, bubbles: true, ...opts }));
    return [scroll({ deltaY: 90, ctrlKey: true }), ...[10, 12, 18, 65, 42, 12].map(deltaY => scroll({ deltaY }))];
  });
  expect(burst).toEqual([true, false, false, false, false, false, false]);
  await expect(sheet.locator('h2')).toHaveText(copy[archive[1].title]);
  await page.mouse.wheel(0, -120);
  await expect(sheet.locator('h2')).toHaveText(copy[archive[0].title]);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await walk.locator('.gallery-right').click();
  const right = archiveRooms[0].pictures.slice(Math.ceil(archiveRooms[0].pictures.length / 2)).reverse();
  await expect(title).toHaveText(copy[right[0].title]);
  await walk.locator('.gallery-go').click();
  await stage.hover();
  await page.mouse.wheel(0, 120);
  await expect(sheet.locator('h2')).toHaveText(copy[right[1].title]);
  await page.mouse.wheel(120, 0);
  await expect(sheet.locator('h2')).toHaveText(copy[right[0].title]);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(title).toHaveText(copy[right[0].title]);
  await expect(walk.locator('.gallery-right')).toHaveAttribute('aria-pressed', 'true');
});

test('after walking in the viewer the wall keeps the last picture, also through the first small scroll', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name));
  test.slow();
  await page.goto(url);
  await page.locator('.gallery-go').click({ timeout: 45000 });
  const walk = page.locator('.gallery-scene'), title = walk.locator('.gallery-words p'), sheet = page.locator('#store-piece');
  await walk.locator('.gallery-left').click();
  await expect(walk.locator('.art-neighbour:visible')).toHaveCount(2);
  const first = await title.textContent();
  await walk.locator('.gallery-go').click();
  await expect(sheet).toBeVisible();
  for (let n = 0; n < 3; n++) {
    const before = await sheet.locator('h2').textContent();
    if (info.project.name === 'phone') await sheet.locator('.is-next').tap(); else await page.keyboard.press('ArrowRight');
    await expect(sheet.locator('h2')).not.toHaveText(before);
  }
  const last = await sheet.locator('h2').textContent();
  expect(last).not.toBe(first);
  if (info.project.name === 'phone') await sheet.locator('.sheet-close').tap(); else await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await page.waitForTimeout(700);
  await expect(title).toHaveText(last);
  await walk.locator('canvas').hover();
  await page.waitForTimeout(300);
  await expect(title).toHaveText(last);
  const y = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 8);
  await page.waitForTimeout(500);
  await expect(title).toHaveText(last);
  expect(Math.abs(await page.evaluate(() => scrollY) - y - 8)).toBeLessThan(3);
});

test('long captions on a short phone keep the actual portraits in view on both walls', async ({ page }, info) => {
  test.skip(info.project.name !== 'small-phone');
  test.slow();
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto(archiveURL);
  await page.locator('.gallery-go').click({ timeout: 45000 });

  // A correct title and a visible WebGL canvas can still show only the floor.
  // Compare a small sample of the framed portrait with the actual archive image.
  async function seePortrait(id) {
    const record = archive.find(p => p.id === id);
    await expect(page.locator('.gallery-words p')).toHaveText(copy[record.title]);
    await expect.poll(async () => {
      const screen = await page.screenshot({ scale: 'css' });
      return page.evaluate(async ({ png, src }) => {
        const image = new Image(), capture = new Image();
        image.src = src;
        capture.src = 'data:image/png;base64,' + png;
        await Promise.all([image.decode(), capture.decode()]);
        const top = document.querySelector('.gallery-tools').getBoundingClientRect().bottom;
        const bottom = document.querySelector('.gallery-words').getBoundingClientRect().top;
        const h = (bottom - top - 24) * .91, w = h * image.naturalWidth / image.naturalHeight;
        const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, 16, 20);
        context.drawImage(capture, (innerWidth - w) / 2, (bottom + top - h) / 2, w, h, 16, 0, 16, 20);
        const a = context.getImageData(0, 0, 16, 20).data;
        const b = context.getImageData(16, 0, 16, 20).data;
        return a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / (16 * 20 * 3);
      }, { png: screen.toString('base64'), src: record.archive.src });
    }, { timeout: 15000, intervals: [500] }).toBeLessThan(35);
  }

  await page.locator('.gallery-right').click();
  await seePortrait('charbel-portrait');
  await page.locator('.gallery-left').click();
  for (let i = 0; i < 3; i++) await page.locator('.gallery-scene .is-next').click();
  await seePortrait('saint-nimatullah');
});

test('at double text size, turning to a wall reveals the art and leaves print controls clear', async ({ page }, info) => {
  test.skip(info.project.name !== 'small-phone');
  test.slow();
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto(url);
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const canvas = page.locator('[data-gallery] canvas');
  await page.locator('.gallery-go').click({ timeout: 45000 });
  await page.locator('.gallery-left').click();
  await expect(canvas).toBeInViewport({ ratio: .95 });
  await expect(page.locator('.gallery-words p')).toHaveText(copy[studies[0].title]);
  await page.locator('.gallery-scene .is-next').click();
  await expect(page.locator('.gallery-words p')).toHaveText(copy[prints[0].title]);
  await page.locator('.gallery-go').click();
  const sheet = page.locator('#store-piece');
  await sheet.getByRole('radio', { name: copy['print.framed'], exact: true }).check();
  await expect(sheet.locator('.art-proof')).toBeVisible();
  for (const [width, height] of [[320, 480], [320, 568], [390, 844], [568, 320]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => sheet.evaluate(dialog => {
      const box = selector => dialog.querySelector(selector).getBoundingClientRect();
      const close = box('.sheet-close'), next = box('.is-next'), proof = box('.art-proof');
      const clear = close.left >= next.right || close.bottom <= next.top;
      const fit = [...dialog.querySelectorAll('.sheet-words,.piece-name,.pick span')].every(el => el.scrollWidth <= el.clientWidth + 1);
      return fit && clear && next.bottom <= proof.top + 1 && box('.stage-still').bottom <= proof.top + 1;
    })).toBe(true);
  }
});

test('Back from the other gallery restores the wall, including after a cold load of a detail', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name));
  test.slow();
  const canvas = page.locator('[data-gallery] canvas');
  const left = page.locator('.gallery-left');
  const title = page.locator('.gallery-words p');
  const sheet = page.locator('#store-piece');
  const enter = async path => {
    await page.goto(path);
    await page.locator('.gallery-go').click({ timeout: 45000 });
    await left.click();
  };
  await enter(archiveURL);
  // Walk into the next room so restoring only the entrance can't pass.
  for (let i = 0; i < Math.ceil(archiveRooms[0].pictures.length / 2); i++) await canvas.press('ArrowRight');
  const target = copy[archiveRooms[1].pictures[0].title];
  await expect(title).toHaveText(target);
  await page.locator('.gallery-saints').click();
  await expect(page).toHaveURL(url);
  await page.goBack();
  await expect(page).toHaveURL(archiveURL);
  await expect(title).toHaveText(target, { timeout: 30000 });
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).toBeInViewport({ ratio: .9 });

  await enter(url);
  await page.locator('.gallery-go').click();
  await sheet.locator('.art-source').click();
  await expect(page).toHaveURL(archiveURL + '#picture-' + studies[0].study.related);
  await page.goBack();
  // Also cover browsers which recycle documents on Back.
  await page.reload();
  await expect(sheet.locator('h2')).toHaveText(copy[studies[0].title]);
  await expect(left).toHaveAttribute('aria-pressed', 'true', { timeout: 30000 });
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(title).toHaveText(copy[studies[0].title]);
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).toBeInViewport({ ratio: .9 });
});

test('the last right-wall picture stays framed through rotation and the walk releases below it', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  test.slow();
  await page.goto(archiveURL);
  await page.locator('.gallery-go').click({ timeout: 45000 });
  await page.locator('.gallery-right').click();
  const canvas = page.locator('[data-gallery] canvas');
  // On this wall the next physical picture to the right is behind us.
  await canvas.press('ArrowRight');
  const lastRoom = archiveRooms.at(-1).pictures.slice(1);
  const last = lastRoom[Math.ceil(lastRoom.length / 2)];
  const title = page.locator('.gallery-words p');
  await expect(title).toHaveText(copy[last.title]);
  for (const [width, height] of [[844, 390], [390, 844]]) {
    const previous = await canvas.elementHandle();
    await page.setViewportSize({ width, height });
    await previous.waitForElementState('hidden', { timeout: 15000 });
    await expect(canvas).toBeInViewport({ ratio: .9 });
    await expect(title).toHaveText(copy[last.title]);
    await expect(page.locator('.gallery-right')).toHaveAttribute('aria-pressed', 'true');
  }
  await page.evaluate(() => scrollBy({ top: innerHeight * 1.4, behavior: 'instant' }));
  await expect(canvas).not.toBeInViewport();
  await expect(page.locator('[data-art-search]')).toBeInViewport();
});

test('a filtered walk never leaks another wall or another saint into its viewer', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await page.goto(archiveURL + '?subject=saint-charbel');
  await page.locator('a[href="#walk"]').click({ timeout: 45000 });
  await page.locator('.gallery-go').click();
  await page.locator('.gallery-left').click();
  const title = page.locator('.gallery-words p');
  await expect(title).toHaveText(copy['archive.annaya-1950']);
  await page.locator('.gallery-go').click();
  const sheet = page.locator('#store-piece');
  await expect(sheet.locator('.art-neighbour:visible')).toHaveCount(2);
  await page.keyboard.press('ArrowRight');
  await expect(sheet.locator('h2')).toHaveText(copy['archive.charbel-july']);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await page.locator('.gallery-right').click();
  await expect(title).toHaveText(copy['archive.charbel-portrait']);
  await expect(page.locator('.gallery-scene .art-neighbour:visible')).toHaveCount(0);
  await page.locator('.gallery-go').click();
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('.art-neighbour:visible')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await page.locator('.gallery-find').click();
  await page.locator('[data-picture]:visible').first().press('Enter');
  await expect(sheet.locator('.art-neighbour:visible')).toHaveCount(2);
});

test('a late gallery has space from the first catalogue paint', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name));
  const request = page.waitForRequest('**/art-gallery.js*');
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('**/art-gallery.js*', async route => { await pending; await route.continue(); });
  await page.goto(url);
  await request;
  const before = await page.locator('main h1').boundingBox();
  release();
  await expect(page.locator('[data-gallery] canvas')).toBeVisible();
  expect(before.y).toBeGreaterThanOrEqual(page.viewportSize().height);
});

test('Stop leaves no gallery frames pending and Play wakes it', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name));
  test.slow();
  await page.addInitScript(() => {
    const schedule = window.requestAnimationFrame.bind(window);
    window.galleryFrames = 0;
    window.requestAnimationFrame = callback => {
      if (new Error().stack.includes('/art-gallery.js')) window.galleryFrames++;
      return schedule(callback);
    };
  });
  await page.goto(url);
  const frames = () => page.evaluate(() => window.galleryFrames);
  await expect.poll(frames).toBeGreaterThan(3);
  const toggle = page.locator('.sc-motion');
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-sc-still', '');
  // Decoded images can request a final paint. Once settled, no polling.
  await expect.poll(async () => {
    const atRest = await frames();
    await page.waitForTimeout(350);
    return await frames() - atRest;
  }, { timeout: 10000 }).toBe(0);
  const stopped = await frames();
  await toggle.click();
  await expect.poll(frames).toBeGreaterThan(stopped + 3);
});
