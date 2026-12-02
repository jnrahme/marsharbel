// English app feeds, taken from the pages the site already publishes.
// Storybooks for George, Catherine, Nicholas and Lucy are files only.
// They are not added to stories.html or the public shelf.
import fs from 'node:fs';
import path from 'node:path';

const ORIGIN = 'https://marsharbel.com';

function textContent(html) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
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
    const title = textContent((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '') || rel;
    const prayers = [];
    let match;
    let index = 0;
    while ((match = cardRe.exec(html))) {
      const block = match[1];
      const heading = textContent((block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i) || [])[1] || '') || title;
      const bodies = [...block.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)].map(m => textContent(m[1])).filter(Boolean);
      if (!bodies.length) continue;
      const slug = `${rel.replace(/\.html$/, '').replace(/[^\w]+/g, '-')}-${heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${index}`;
      prayers.push({
        id: slug,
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
  return { schema: 1, locale: 'en', categories };
}

function saintDays(root) {
  const html = fs.readFileSync(path.join(root, 'saint-of-the-day.html'), 'utf8');
  const re = /<article[^>]*id="saint-day-(\d{4}-\d{2}-\d{2})"[^>]*>([\s\S]*?)<\/article>/gi;
  const days = [];
  let match;
  while ((match = re.exec(html))) {
    const block = match[2];
    const title = textContent((block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i) || [])[1] || '');
    const summary = textContent((block.match(/<p class="news-lead-summary">([\s\S]*?)<\/p>/i) || [])[1] || '');
    const href = (block.match(/href="(https?:\/\/[^"]+)"/i) || [])[1] || `${ORIGIN}/saint-of-the-day#saint-day-${match[1]}`;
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
  return { prayers: prayersDoc, saint: saintDoc, books };
}
