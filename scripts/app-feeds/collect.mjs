// English app feeds, taken from the pages the site already publishes.
// Storybooks for George, Catherine, Nicholas and Lucy are files only.
// They are not added to stories.html or the public shelf.
import fs from 'node:fs';
import path from 'node:path';

const ORIGIN = 'https://marsharbel.com';

const NAMED_ENTITIES = {
  nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>',
  rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…'
};

function decodeEntities(value) {
  let current = value;
  for (let pass = 0; pass < 4; pass += 1) {
    const next = current
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
      .replace(/&([a-z]+);/gi, (entity, name) => NAMED_ENTITIES[name.toLowerCase()] ?? entity);
    if (next === current) return current;
    current = next;
  }
  return current;
}

// A title is one line. In the page it may be broken into two.
const lineContent = html => textContent(html).replace(/\s+/g, ' ');

function textContent(html) {
  return decodeEntities(html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ')
    .replace(/ ([,.;:!?])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function assertPlainText(value, label) {
  if (typeof value === 'string') {
    if (/&(?:#x?[0-9a-f]+|[a-z]+);/i.test(value)) throw new Error(`app feeds: ${label} still contains an HTML entity`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertPlainText(item, `${label}[${index}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) assertPlainText(item, `${label}.${key}`);
  }
}

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', '.git', 'src', 'templates', 'docs', 'api', 'content', 'locales', 'scripts'].includes(entry.name)) continue;
      walkHtml(full, out);
    } else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

// An id never changes (docs/BOOKS-API.md): an app may have saved it. These three prayers got words from Catholic sources
// and with them a new title on 31 December 2026. They keep the id of their first title.
const KEPT_IDS = new Map([
  ['prayer-library-maronite-prayer-of-offering-3', 'prayer-library-maronite-morning-offering-traditional-3'],
  ['st-augustine-of-hippo-prayer-late-have-i-loved-you-1', 'st-augustine-of-hippo-prayer-too-late-loved-i-thee-1'],
  ['st-john-chrysostom-prayer-you-have-given-us-the-grace-to-pray-together-0', 'st-john-chrysostom-prayer-almighty-god-who-hast-given-us-grace-0']
]);

function prayers(root) {
  const cardRe = /<article[^>]*class="[^"]*prayer-card[^"]*"[^>]*>([\s\S]*?)<\/article>/gi;
  const categories = [];
  const files = walkHtml(root).filter(file => {
    const rel = path.relative(root, file);
    if (rel.split(path.sep)[0].length <= 7 && /^[a-z]{2}(-[A-Za-z]+)?$/.test(rel.split(path.sep)[0])) return false;
    return fs.readFileSync(file, 'utf8').includes('prayer-card');
  }).sort();
  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    const rel = path.relative(root, file).split(path.sep).join('/');
    const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1]
      || `${ORIGIN}/${rel.replace(/\.html$/, '')}`;
    const title = lineContent((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '') || rel;
    const prayers = [];
    let match;
    let index = 0;
    while ((match = cardRe.exec(html))) {
      const block = match[1];
      const heading = lineContent((block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i) || [])[1] || '') || title;
      const bodies = [...block.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)].map(m => textContent(m[1])).filter(Boolean);
      if (!bodies.length) continue;
      const slug = `${rel.replace(/\.html$/, '').replace(/[^\w]+/g, '-')}-${heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${index}`;
      prayers.push({
        id: KEPT_IDS.get(slug) || slug,
        title: heading,
        summary: index === 0 ? title : null,
        sourceUrl: canonical,
        sections: [{ heading, body: bodies.join('\n\n') }]
      });
      index += 1;
    }
    if (prayers.length) {
      categories.push({
        id: rel.replace(/\.html$/, '').replace(/[^\w]+/g, '-'),
        title,
        prayers
      });
    }
  }
  if (!categories.length) throw new Error('app feeds: no prayer cards found');
  const ids = new Set(categories.flatMap(category => category.prayers.map(prayer => prayer.id)));
  for (const id of KEPT_IDS.values()) if (!ids.has(id)) throw new Error(`app feeds: no prayer has the id ${id} any more`);
  return { schema: 1, locale: 'en', categories };
}

function saintDays(root) {
  const html = fs.readFileSync(path.join(root, 'saint-of-the-day.html'), 'utf8');
  const re = /<article[^>]*id="saint-day-(\d{4}-\d{2}-\d{2})"[^>]*>([\s\S]*?)<\/article>/gi;
  const days = [];
  let match;
  while ((match = re.exec(html))) {
    const block = match[2];
    const title = lineContent((block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i) || [])[1] || '');
    const summary = textContent((block.match(/<p class="news-lead-summary">([\s\S]*?)<\/p>/i) || [])[1] || '');
    // The link of the title leads to the life of the saint. The name of the calendar, which stands above it, is a link too.
    const href = (block.match(/<h3\b[^>]*>\s*<a\b[^>]*\bhref="(https?:\/\/[^"]+)"/i) || [])[1] || `${ORIGIN}/saint-of-the-day#saint-day-${match[1]}`;
    if (!title) throw new Error(`app feeds: saint day ${match[1]} has no title`);
    days.push({ date: match[1], title, summary, sourceUrl: href });
  }
  days.sort((a, b) => a.date < b.date ? -1 : 1);
  if (!days.some(day => day.date === '2026-12-01')) throw new Error('app feeds: Saint of the Day feed is missing 2026-12-01');
  return { schema: 1, locale: 'en', days };
}

function book(spec) {
  return {
    schema: 1,
    id: spec.id,
    slug: spec.slug,
    locale: 'en',
    access: 'public',
    status: spec.status,
    shelf: 'saints',
    ageRange: null,
    webUrl: spec.sourceUrl,
    title: spec.title,
    summary: spec.summary,
    kicker: spec.status === 'withheld' ? 'Not published' : 'From the Saint of the Day page',
    keywords: [],
    review: spec.status === 'withheld' ? 'withheld-no-approved-script' : 'quoted-from-published-page',
    cover: null,
    coverAlt: null,
    voices: [],
    pages: [{
      id: `${spec.id}-p01`,
      index: 1,
      kind: 'note',
      scene: null,
      access: 'public',
      title: spec.pageTitle,
      body: spec.pageBody,
      prayer: '',
      heart: '',
      image: null,
      imageAlt: null,
      audio: null,
      evidence: []
    }],
    sources: {},
    assets: {}
  };
}

function quotedBook(days, slug, id, titleIncludes, title) {
  const day = days.find(item => item.title.includes(titleIncludes) || item.summary.includes(titleIncludes));
  if (!day) throw new Error(`app feeds: no published Saint of the Day text for ${slug}`);
  return book({
    id, slug, status: 'quoted-page',
    title: title || day.title,
    summary: day.summary,
    pageTitle: day.title,
    pageBody: day.summary,
    sourceUrl: day.sourceUrl
  });
}

function rosaryGuide(root) {
  const guide = fs.readFileSync(path.join(root, 'rosary-visual-guide.html'), 'utf8');
  const stepsBlock = (guide.match(/How To Pray The Rosary \(Step by Step\)[\s\S]*?<ol class="step-list">([\s\S]*?)<\/ol>/i) || [])[1];
  if (!stepsBlock) throw new Error('app feeds: rosary guide steps are missing from rosary-visual-guide.html');
  const steps = [...stepsBlock.matchAll(/<li>([\s\S]*?)<\/li>/gi)].map(match => textContent(match[1])).filter(Boolean);
  if (steps.length < 5) throw new Error('app feeds: rosary guide has too few steps');

  const coach = fs.readFileSync(path.join(root, 'rosary-prayer-coach.html'), 'utf8');
  const mapping = "time >= 20 ? 5 : (time >= 10 ? 2 : 1)";
  const planLine = "time + ' minutes, ' + decades + (decades === 1 ? ' decade' : ' decades') + ', gentle guided mode.</p>'";
  if (!coach.includes(mapping) || !coach.includes(planLine)) {
    throw new Error('app feeds: rosary coach plan text changed');
  }
  const plans = [
    { minutes: 5, decades: 1 },
    { minutes: 10, decades: 2 },
    { minutes: 20, decades: 5 }
  ].map(plan => ({
    ...plan,
    summary: `${plan.minutes} minutes, ${plan.decades} ${plan.decades === 1 ? 'decade' : 'decades'}, gentle guided mode.`
  }));
  return { schema: 1, locale: 'en', steps, plans };
}

function withheldBook(slug, id, title) {
  const notice = 'This storybook is not published on marsharbel.com. No script has been approved for it, so this file does not tell the saint\'s life.';
  return book({
    id, slug, status: 'withheld',
    title,
    summary: notice,
    pageTitle: 'Not published',
    pageBody: notice,
    sourceUrl: `${ORIGIN}/saint-of-the-day`
  });
}

export function appFeeds(root) {
  const prayersDoc = prayers(root);
  const saintDoc = saintDays(root);
  const books = {
    'catherine-story': quotedBook(saintDoc.days, 'catherine-story', 'bk-catherine', 'Saint Catherine of Alexandria'),
    'nicholas-story': quotedBook(saintDoc.days, 'nicholas-story', 'bk-nicholas', 'Saint Nicholas', 'Saint Nicholas, remembered on December 6'),
    'george-story': withheldBook('george-story', 'bk-george', 'The Story of Saint George'),
    'lucy-story': withheldBook('lucy-story', 'bk-lucy', 'The Story of Saint Lucy')
  };
  const rosary = rosaryGuide(root);
  const feeds = { prayers: prayersDoc, saint: saintDoc, rosary, books };
  assertPlainText(feeds, 'feed');
  return feeds;
}
