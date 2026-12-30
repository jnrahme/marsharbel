"""Verify separately produced components before checking the bound page text."""
from collections import Counter
from html import escape
import json
import re
import subprocess

from bs4 import BeautifulSoup, NavigableString


def verify_english_picture(root, page, served):
    """Validate the exact figure before the renderer removes it from the pinned master."""
    from check_i18n_policy import VisibleText
    from i18n.page_pictures import FIGURE
    path = root / 'locales/en/page-pictures-copy.json'
    catalog = json.loads(path.read_text()) if path.exists() else {}
    keys = catalog.get('pages', {}).get(page)
    text = served.decode('utf-8')
    if not keys and 'data-page-picture' not in text:
        return
    if not keys or text.count('data-page-picture') != 1:
        raise ValueError('unexpected or missing English page picture')
    source = (root / 'src/pages' / page).read_text()
    original = FIGURE.findall(source)
    figures = FIGURE.findall(text)
    if len(original) != 1 or len(figures) != 1 or source.count('data-page-picture') != 1:
        raise ValueError('expected one catalogued English figure in both template and page')
    template = original[0]
    parser = VisibleText()
    parser.feed(template)
    if parser.values != ['{{copy page-pictures ' + k + '}}' for k in keys]:
        raise ValueError('unkeyed text or attribute in the picture template')
    for key in keys:
        value = catalog['copy'][key]
        if not isinstance(value, str) or not value.strip():
            raise ValueError('empty English picture text')
        template = template.replace('{{copy page-pictures ' + key + '}}', escape(value).replace('&#x27;', "'"))
    # build-pages adds only the image shape class. Verify its dimensions too.
    image = BeautifulSoup(template, 'html.parser').find('img')
    if not image or int(image['height']) <= 0 or int(image['width']) <= 0:
        raise ValueError('invalid page picture dimensions')
    ratio = int(image['width']) / int(image['height'])
    shape = 'is-portrait' if ratio < .9 else 'is-square-ish' if ratio <= 1.3 else None
    if shape:
        template = re.sub(r'\s*/>', ' class="' + shape + '"/>', template, count=1)
    if figures != [template] or not BeautifulSoup(text, 'html.parser').select_one(
            'main section.hero > figure[data-page-picture]'):
        raise ValueError('English picture differs from its source or catalog')


def verify_shared_controls(root, served):
    """Only credit generated controls that can be reproduced on the served page."""
    from i18n.keyed_master import strip_static_fallback
    from i18n.store_nav import strip, wording
    if b'store"' in served:
        page = BeautifulSoup(served.decode('utf-8'), 'html.parser')
        shared = page.select('header nav.links > a[href$="/store"]')
        if shared or strip(served) != served:
            if strip(served) == served or len(shared) != 1 or not wording(root, page):
                raise ValueError('Store navigation link differs from the shared catalog')
    if strip_static_fallback(served) == served:
        return
    from i18n.manifest_policy import PREFIX
    from i18n.same_page_injection import inject_control
    source = (root / 'same-page-manifest.js').read_text()
    if not source.startswith(PREFIX) or not source.endswith(';\n'):
        raise ValueError('unexpected language manifest format')
    manifest = json.loads(source[len(PREFIX):-2])
    copy = json.loads((root / 'locales/same-page-copy.json').read_text())
    text = served.decode('utf-8')
    if inject_control(text, root, manifest, copy) != text:
        raise ValueError('generated language control differs from the resolver output')


def verify_film_body(copy):
    """The film schema uses the full paragraph. Its visible link splits that paragraph."""
    lead = copy['premiere.bodyLead']
    rest = copy['premiere.saintName'] + copy['premiere.bodyRest']
    if copy['premiere.body'] not in (lead + ' ' + rest, lead + rest):
        raise ValueError('film schema paragraph differs from its three bound fields')


def shared_form_labels(root, page, family, soup, required):
    """Five held form catalogs predate the four shared Media menu entries."""
    if page != family + '.html' or family not in {
            'feedback', 'feedback-review', 'daily-prayer', 'daily-prayer-admin', 'daily-prayer-result'}:
        return set()
    items = [('media', './music'), ('music', './music'), ('video', './videos'), ('gallery', './gallery')]
    links = soup.select('header nav.links > .nav-group:has(> a.nav-parent[href="./music"]) a')
    if [a.get('href') for a in links] != [url for _, url in items]:
        raise ValueError('expected the shared Media menu in the form header')
    for code in sorted({'en'} | required):
        common = json.loads((root / 'locales' / code / 'common.json').read_text())
        for link, (name, _) in zip(links, items):
            label = common['navigation.' + name]
            if not isinstance(label, str) or not label.strip() or re.search(r'[<>{}]', label):
                raise ValueError(f'{code}: invalid shared navigation label {name}')
            if code == 'en' and (not link.contents or not isinstance(link.contents[0], NavigableString)
                                 or str(link.contents[0]) != label):
                raise ValueError('form header differs from navigation.' + name)
    return {('text', id(link.contents[0])) for link in links}


def christmas_prayer_link(root, soup):
    """The Christmas page gained this cataloged link after the original bindings."""
    links = soup.select('main .cta-row > a.btn[href="saint-charbel-prayer-request"]')
    catalog = json.loads((root / 'locales/en/saint-pillars-copy.json').read_text())['copy']
    label = catalog['christmas.askForPrayers']
    if (len(links) != 1 or len(links[0].contents) != 1 or not isinstance(label, str)
            or not label.strip() or links[0].contents[0] != label):
        raise ValueError('Christmas prayer request link differs from its catalog')
    return 'text', id(links[0].contents[0])


def encyclopedia_mark(root, soup):
    """The encyclopedia records the header ornament in its occurrence catalog."""
    selector = 'header.topbar a.brand[href="./"] > span.brand-mark'
    fragment = (root / 'partials/fragments/header-open-1.html').read_text()
    expected = BeautifulSoup(fragment, 'html.parser').select(selector)
    marks = soup.select(selector)
    counts = json.loads((root / 'locales/en/encyclopedia-copy.json').read_text())['values']
    if (len(marks) != 1 or marks != expected or len(marks[0].contents) != 1
            or marks[0].string != '✦' or counts['saint-charbel-encyclopedia.html'].get('✦') != 1):
        raise ValueError('encyclopedia brand mark differs from the shared header or catalog')
    return 'text', id(marks[0].contents[0])


def store_labels_match(html, catalog=None):
    """Check the actual slots, including repeated keys used by the clothes rail."""
    def value(key):
        return '{{copy store ' + key + '}}' if catalog is None else catalog.get(key)

    rail = html.select('section#vespers')
    if len(rail) != 1 or any(rail[0].get('data-' + part) != value('vespers.' + part)
                             for part in ('front', 'back', 'sorry', 'tones')):
        return False
    fields = [('name', 'description', value('description')), ('property', 'og:image:alt', value('morning.picture'))]
    if catalog is not None:
        for key in ('title', 'description'):
            fields.extend([('property', 'og:' + key, value(key)), ('name', 'twitter:' + key, value(key))])
    actual = [(kind, tag[kind].strip().lower(), tag.get('content')) for tag in html.select('meta')
              for kind in ('name', 'property')
              if tag.get(kind, '').strip().lower().split(':')[-1] in ('title', 'description', 'alt')]
    return (len(html.select('title')) == 1 and html.title.string == value('title')
            and Counter(actual) == Counter(fields))


def verify_store_slots(source):
    title = '{{copy store title}}'
    description = '{{copy store description}}'
    url = 'https://marsharbel.com/store'
    image = url + '-social.jpg'
    crumb = '{{copy store crumb}}'
    calls = ['analytics',
             f'head-social "website" "{title}" "{description}" "{url}" "{image}" "{title}" "{description}" "{image}"',
             f'ld-webpage "{title}" "{description}" "{url}" "Home" "https://marsharbel.com/" "{crumb}" "{url}"',
             'head-font-preloads', 'skip-link', 'header-open-8', 'primary-nav', 'header-close-1',
             'candle-designs', 'store-dialogs', 'footer-credit-a "Built for marsharbel.com."']
    if re.findall(r'\{\{> ((?:\{\{copy store [\w.-]+\}\}|[^{}])*)\}\}', source) != calls:
        return False
    return store_labels_match(BeautifulSoup(source, 'html.parser'))


def store_errors(root, registry, soup):
    """The English-only storefront is built from named template keys, not a mirror."""
    from check_i18n_policy import VisibleText
    from test_hidden_store import CANONICAL, page_errors
    links = Counter((a['hreflang'], a.get('href')) for a in soup.select('link[hreflang]'))
    if (not soup.html or soup.html.get('lang') != 'en'
            or links != Counter({('en', CANONICAL): 1, ('x-default', CANONICAL): 1})
            or any(cfg.get('master') == 'store.html' for cfg in registry.get('pageMirrors', {}).values())
            or sorted(p.parent.name for p in root.glob('locales/*/store-copy.json')) != ['en']):
        return ['store.html: expected the English-only store catalog and page']
    errors = ['store.html: ' + error for error in page_errors((root / 'store.html').read_text())]
    catalog = json.loads((root / 'locales/en/store-copy.json').read_text())['copy']
    source = (root / 'src/pages/store.html').read_text()
    dialogs = (root / 'src/components/store-dialogs.html').read_text()
    if not verify_store_slots(source) or '{{>' in dialogs or not store_labels_match(soup, catalog):
        return errors + ['store.html: unexpected store fragment, metadata or product label']
    source = source.replace('{{> store-dialogs}}', dialogs)
    token = re.compile(r'\{\{copy store ([a-zA-Z0-9.-]+)\}\}')
    if (not catalog or set(token.findall(source)) != set(catalog)
            or any(not isinstance(v, str) or not v.strip() or '<' in v for v in catalog.values())):
        errors.append('store.html: template keys and nonempty plain-text catalog must match')
    # Leave only literal text, including accessible names and metadata.
    parser = VisibleText()
    parser.feed(re.sub(r'\{\{> [^{}]+\}\}', '', token.sub('', source)))
    if set(parser.values) - {'', '✓', '−', '+', '1', '←', '→'}:
        errors.append('store.html: unkeyed store text or attribute')
    if not errors:
        subprocess.run(['node', 'scripts/build-pages.mjs', '--check', '--pages=store.html'],
                       cwd=root, check=True)
    return errors
