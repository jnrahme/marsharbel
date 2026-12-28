const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const index = require('../content/art/index.json');
const copy = require('../locales/en/art-copy.json').copy;
const load = id => JSON.parse(readFileSync(`content/art/${id}.json`));
const live = item => item.status === 'live';
const catalogue = index.catalogues.map(load).find(c => live(c) && c.styles.some(s => live(s) && s.pictures.some(live)));
const styles = catalogue.styles.filter(s => live(s) && s.pictures.some(live));
const pictures = styles.flatMap(s => s.pictures.filter(live));
const prints = pictures.filter(p => !p.archive);
const archive = pictures.filter(p => p.archive);
const firstPrint = '[data-picture]:not([data-archive])';
const url = '/art';
test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ page }) => {
  await page.route('https://**', route => route.abort());
});

test('each catalogue gets its own address and drafts stay out of the response', async ({}, info) => {
  test.skip(info.project.name !== 'laptop');
  const { artPages } = await import('../scripts/art-catalogue.mjs');
  const picture = { ...prints[0], id: 'extra-picture', title: 'extra.title' };
  const room = { ...styles[0], id: 'extra-style', pictures: [picture, { ...picture, status: 'draft', id: 'secret' }] };
  const extra = { ...catalogue, id: 'extra', styles: [room, { ...room, id: 'secret-room', status: 'draft', pictures: [] }] };
  const data = { ...index, catalogues: [...index.catalogues, extra.id] };
  const render = () => artPages(data, id => id === extra.id ? extra : load(id), { ...copy, 'extra.title': 'A & B' });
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
  const record = structuredClone(archive[0]);
  room.pictures[0] = record;
  record.handle = 'forbidden';
  expect(render).toThrow(/archive picture cannot be a product/);
  delete record.handle;
  record.archive.href = 'https://example.org';
  expect(render).toThrow(/missing archive source/);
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
  await expect(page.locator('[data-archive] small', { hasText: copy['archive.label'] })).toHaveCount(archive.length);
  await page.locator(firstPrint).first().press('Enter');
  await expect(page.locator('#store-piece')).toBeVisible();
  await expect(page.locator('.buy-add')).toBeHidden();
  await expect(page.locator('.piece-price')).toBeEmpty();
  expect(requests).toEqual([]);
});

test('the store strip links to art with one language selector', async ({ page }) => {
  await page.goto('/store');
  await expect(page.locator('.strip-rooms a[href="/art"]')).toHaveCount(1);
  await page.locator('.art-invitation').press('Enter');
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
    await expect(page.locator('[data-archive]').first()).toHaveAttribute('href', archive[0].archive.src);
    await expect(page.locator('.art-record .art-source')).toHaveCount(archive.length);
  });
});

test('Printful choices match the checked catalogue', async ({}, info) => {
  test.skip(info.project.name !== 'laptop');
  const { artPages } = await import('../scripts/art-catalogue.mjs');
  const data = load('printful');
  const render = () => artPages(index, load, copy, data);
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

test('Lebanese Saints is an archive with source links, separate from the print controls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url + '#room-lebanese-saints');
  const section = page.locator('[data-art-room]').first();
  await expect(section).toHaveAttribute('id', 'room-lebanese-saints');
  await expect(section.locator('[data-archive]')).toHaveCount(4);
  await expect(section.locator('[data-handle], [data-proofs]')).toHaveCount(0);
  const sheet = page.locator('#store-piece');
  await section.locator('[data-archive]').first().press('Enter');
  for (const record of archive) {
    await expect(sheet.locator('h2')).toHaveText(copy[record.title]);
    await expect(sheet.locator('.stage-still')).toHaveAttribute('src', new RegExp(record.archive.src + '$'));
    await expect.poll(() => sheet.locator('.stage-still').evaluate(img => img.naturalWidth)).toBe(record.archive.width);
    await expect(sheet.locator('.art-source')).toHaveAttribute('href', record.archive.href);
    await expect(sheet.locator('input[type=radio], .art-proof, .art-scale, .art-scene, .buy:visible, .piece-ships:visible')).toHaveCount(0);
    await expect(sheet.locator('.art-neighbour img:visible')).toHaveCount(2);
    await sheet.locator('.is-next').click();
  }
  await expect(sheet.locator('.art-proof')).toBeVisible();
  await expect(sheet.locator('.art-source')).toHaveCount(0);
  await expect(sheet.locator('.buy')).toBeHidden();
  await page.keyboard.press('ArrowLeft');
  await expect(sheet.locator('h2')).toHaveText(copy[archive.at(-1).title]);
  await expect(sheet.locator('.art-proof, .art-scale, .art-scene')).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(url + '#room-lebanese-saints');
  await expect(sheet).toBeHidden();
});

test('search combines spelling, style and subject and keeps neighbours inside the results', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  const query = page.locator('[data-art-search]');
  const filter = page.locator('[data-art-filter]');
  const result = page.locator('[data-picture]:visible');
  for (const term of ['St. Sharbel', 'Saint Chárbel', 'مار شربل']) {
    await query.fill(term);
    await expect(result).toHaveCount(2);
    await expect(result.first()).toHaveAttribute('data-picture', 'saint-charbel');
  }
  await query.fill('photo of St Charbel');
  await expect(result).toHaveCount(1);
  await expect(result).toHaveAttribute('data-picture', 'annaya-1950');
  await query.fill('Sharbel');
  await filter.selectOption('mary');
  await expect(result).toHaveCount(0);
  await expect(page.locator('[data-art-count]')).toHaveText(copy.empty);
  await query.focus();
  await page.goBack();
  await expect(query).toHaveValue('Sharbel');
  await expect(result).toHaveCount(2);
  await result.first().press('Enter');
  await page.keyboard.press('ArrowRight');
  const sheet = page.locator('#store-piece');
  await expect(sheet.locator('h2')).toHaveText(copy['archive.annaya-1950']);
  await page.keyboard.press('ArrowRight');
  await expect(sheet.locator('h2')).toHaveText(copy['archive.saint-charbel']);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(query).toHaveValue('Sharbel');
  await query.fill('Rafka');
  await expect(result).toHaveCount(1);
  await query.press('Enter');
  await expect(result).toBeFocused();
  await result.press('Enter');
  await expect(sheet.locator('.art-neighbour:visible')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await query.fill('michael Black and Gold');
  await expect(result).toHaveCount(1);
  await expect(result).toHaveAttribute('data-picture', '1a-michael');
  await query.press('Escape');
  await expect(result).toHaveCount(pictures.length);
  await expect(query).toBeFocused();
  await page.goto(url + '?q=Rafka&subject=mary#picture-saint-charbel');
  await expect(page).toHaveURL(url + '#picture-saint-charbel');
  await expect(sheet.locator('h2')).toHaveText(copy['archive.saint-charbel']);
});

test('a missing archive image keeps its description and working navigation', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**' + archive[1].archive.src, route => route.abort());
  await page.goto(url + '#picture-' + archive[0].id);
  const sheet = page.locator('#store-piece');
  const next = sheet.locator('.is-next');
  await expect(next).toBeVisible();
  await expect(next.locator('img')).toBeHidden();
  await next.click();
  await expect(sheet.locator('.art-missing')).toContainText(copy[archive[1].alt]);
  await expect(sheet.locator('.art-source')).toHaveAttribute('href', archive[1].archive.href);
  await expect(next.locator('img')).toBeVisible();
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
  await page.goto(url);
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
  await expect(header).toHaveText(copy[styles[0].title]);
  expect(Math.abs((await canvas.boundingBox()).y - initial.y)).toBeLessThan(2);
  await page.evaluate(() => scrollTo({ top: 900, behavior: 'instant' }));
  await expect(header).toHaveText(copy[styles[1].title]);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page.locator('.gallery-go')).toHaveText(copy['gallery.enter']);
  await page.locator('.gallery-find').click();
  const input = page.locator('[data-art-search]');
  await expect(input).toBeFocused();
  await expect(canvas).not.toBeInViewport();
  await input.fill('Annaya');
  const walk = page.locator('a[href="#walk"]');
  await expect(page.locator('.gallery-words small')).toHaveText(copy['gallery.placeOne'].replace('{n}', '1').replace('{total}', '1'));
  await input.fill('Rafqa');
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
  await page.goto(url);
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
  // Wait for the camera to face the wall, then send a real tap rather than a mouse click.
  await page.waitForTimeout(2200);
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
