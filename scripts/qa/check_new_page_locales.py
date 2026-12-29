#!/usr/bin/env python3
"""PR-diff gate: new public EN pages require complete keyed locale catalogs.

Existing publication is not grandfathered into translation approval. This check
checks key coverage, not translation quality or permission to publish a twin.
"""
from collections import Counter
import argparse
from html import escape
import json
import re
import subprocess
import sys
from pathlib import Path
from bs4 import BeautifulSoup, Comment, NavigableString, Doctype, Declaration
from english_first_saint_books import load as load_english_first, isolation_errors as english_first_errors

ROOT = Path(__file__).resolve().parents[2]
REQUIRED = {'ar', 'fr', 'es', 'pt', 'it', 'de', 'pl'}


def public_page(path):
    return path.endswith('.html') and path.split('/')[0] not in {
        'src', 'templates', 'partials', 'tests', 'scripts', 'docs', '.github',
        'node_modules', 'output', 'tmp', 'test-results', 'playwright-report'}


def required_locales(base_registry):
    # Newly landing language expansions activate the requirement on later PRs.
    return REQUIRED | ({'hi', 'th', 'zh-Hans'} & set(base_registry.get('locales', {})))


def russian_route(page, soup, registry):
    """The first Russian slice may land before the base knows the language."""
    locale = registry.get('locales', {}).get('ru')
    if not locale or not soup.html or soup.html.get('lang', '').lower() != 'ru':
        return False
    route = '/ru/' if page == 'ru/index.html' else '/' + page.removesuffix('.html')
    links = soup.select('link[rel~=canonical]')
    if len(links) != 1 or links[0].get('href') != 'https://marsharbel.com' + route:
        return False
    if page == 'ru/index.html':
        return locale.get('home') == route and 'ru' in registry.get('homePublicationLocales', [])
    return sum(cfg.get('routes', {}).get('ru') == route and 'ru' in cfg.get('renderLocales', [])
               for cfg in registry.get('pageMirrors', {}).values()) == 1


def film_shell_coverage(root,page,family,contract,soup,uncovered):
    """Exact film-only alignment of separate catalog ownership models."""
    if page!='charbel-film-premiere.html' or family!='film-premiere-master':return False
    sys.path.insert(0,str(root/'scripts'))
    from i18n.film_master_family import registered
    if not registered(root):return False
    shell=json.loads((root/'locales/en/film-premiere-shell-copy.json').read_text())
    if set(shell)!={page}:raise ValueError('film new-page shell catalog scope mismatch')
    nav=json.loads((root/'locales/en/nav-legacy-copy.json').read_text())['values'][page]
    if any(type(v) is not int or v<1 for v in [*shell[page].values(),*nav.values()]):raise ValueError('film new-page catalog counts must be positive integers')
    caption=[b for b in contract['bindings'] if b['key']=='premiere.videoCaption']
    expected={('text','article#charbel-premiere-release-2026-10 p:nth-of-type(5)',0),('attribute','article#charbel-premiere-release-2026-10 .film-news-video iframe','title')}
    actual={(b['kind'],b['selector'],b.get('nodeIndex') if b['kind']=='text' else b.get('attribute')) for b in caption}
    if len(caption)!=2 or actual!=expected or len({b['source'] for b in caption})!=1:raise ValueError('film new-page exact caption pair required')
    value=caption[0]['source']
    for b in caption:
        nodes=soup.select(b['selector'])
        if len(nodes)!=1:raise ValueError('film new-page caption node ambiguous')
        actual_value=str(nodes[0].contents[b['nodeIndex']]).strip() if b['kind']=='text' else nodes[0].get(b['attribute'])
        if actual_value!=value:raise ValueError('film new-page caption value drift')
    counts=Counter(shell[page])
    if counts[value]!=1:raise ValueError('film new-page caption mapping must be exactly one occurrence')
    counts.subtract({value:1});counts+=Counter(nav)
    if '<nav class="links"' in (root/page).read_text():
        counts.update({json.loads((root/'locales/en/travel.json').read_text())['hubLabel']:1})
    from i18n.store_nav import wording as store_nav_wording
    counts.update(store_nav_wording(root,soup))
    if Counter(uncovered)!=counts:raise ValueError('film new-page exact uncovered/catalog counter mismatch')
    return True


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


def check_page(root, page, registry, required, family_override=None):
    families = [(name, cfg) for name, cfg in registry.get('pageMirrors', {}).items()
                if cfg.get('master') == page]
    if family_override is not None:
        families=[(family_override,{'master':page})]
    if page == 'feedback.html':
        owners = dict(families)
        if (set(owners) != {'feedback', 'feedback-master'}
                or owners['feedback'].get('renderLocales') != []
                or owners['feedback-master'].get('renderLocales') != ['ar']
                or owners['feedback-master'].get('routes') != {'ar': '/ar/feedback'}
                or any(cfg.get('english') != '/feedback' for cfg in owners.values())):
            return [f'{page}: expected held feedback catalogs and the rendered Arabic family']
        return (check_family(root, page, 'feedback', required)
                + check_family(root, page, 'feedback-master', {'ar'}))
    if len(families) != 1:
        return [f'{page}: register exactly one keyed pageMirrors family with master={page}']
    return check_family(root, page, families[0][0], required)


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


def check_family(root, page, family, required):
    errors = []
    try:
        contract = json.loads((root / f'locales/en/{family}-bindings.json').read_text())
        english = json.loads((root / f'locales/en/{family}-copy.json').read_text())
        if contract['master'] != page:
            raise ValueError('bindings master must be the newly added served page, not unrelated text')
        master = root / contract['master']
        if master.is_absolute() and not master.resolve().is_relative_to(root.resolve()):
            raise ValueError('master outside checkout')
        bindings = contract['bindings']
        keys = {b['key'] for b in bindings}
        film = page == 'charbel-film-premiere.html' and family == 'film-premiere-master'
        if film:
            keys.add('premiere.body')
            verify_film_body(english)
        if not english or set(english) != keys:
            raise ValueError('English catalog keys must match nonempty full binding set')
        # Resolve the binding selectors against the same digest-checked source
        # as the builder. Later approved additions can move nth-of-type targets.
        sys.path.insert(0, str(root / 'scripts'))
        from i18n.keyed_master import apply_keyed_master
        served = master.read_bytes()
        verify_english_picture(root, page, served)
        verify_shared_controls(root, served)
        raw, _, _ = apply_keyed_master(root, family, 'en')
        soup = BeautifulSoup(raw.decode('utf-8'), 'html.parser')
        covered = shared_form_labels(root, page, family, soup, required)
        if page == 'saint-charbel-christmas-week.html' and family == 'saint-charbel-christmas-week-master':
            covered.add(christmas_prayer_link(root, soup))
        if page == 'saint-charbel-encyclopedia.html' and family == 'saint-charbel-encyclopedia-master':
            covered.add(encyclopedia_mark(root, soup))
        for binding in bindings:
            nodes = soup.select(binding['selector'])
            if len(nodes) != 1:
                raise ValueError('ambiguous binding: '+binding['key'])
            node = nodes[0]
            if binding['kind'] == 'text':
                covered.add(('text', id(node.contents[binding['nodeIndex']])))
            else:
                covered.add(('attr', id(node), binding['attribute']))
        uncovered=Counter()
        coverage_start=len(errors)
        # Prevent satisfying page coverage with selector/header labels alone.
        for node in soup.descendants:
            if isinstance(node, NavigableString) and not isinstance(node, (Comment, Doctype, Declaration)):
                if node.parent.name in ('script', 'style') or not str(node).strip():
                    continue
                if ('text', id(node)) not in covered:
                    uncovered[' '.join(str(node).split())]+=1
                    errors.append(f'{page}: unkeyed master text: {str(node).strip()[:70]}')
            if getattr(node, 'attrs', None):
                attrs = ['alt', 'title', 'aria-label', 'placeholder']
                if node.name == 'meta' and (node.get('name') == 'description' or
                        node.get('property') in ('og:title','og:description','twitter:title','twitter:description')):
                    attrs.append('content')
                for attr in attrs:
                    if node.get(attr) and ('attr', id(node), attr) not in covered:
                        uncovered[node[attr]]+=1
                        errors.append(f'{page}: unkeyed {attr} attribute')
        if film_shell_coverage(root,page,family,contract,soup,uncovered):
            del errors[coverage_start:]
        # Reuse production validation for SHA pin, source bindings, placeholders,
        # exact key parity, unsafe/empty values and real keyed application.
        for code in sorted(required):
            try:
                _, _, copy = apply_keyed_master(root, family, code)
                if film:
                    verify_film_body(copy)
            except (ValueError, KeyError, IndexError, OSError) as exc:
                errors.append(f'{page}: {code}: {exc}')
    except (ValueError, KeyError, IndexError, OSError) as exc:
        errors.append(f'{page}: {exc}')
    return errors


ALLOWLIST = 'locales/private-preview-pages.json'


def load_private_previews(root):
    """Explicit private-preview allowlist. Each entry: page, owner, reason, handoff."""
    path = root / ALLOWLIST
    if not path.exists():
        return {}
    data = json.loads(path.read_text())
    entries = data['pages'] if isinstance(data, dict) else data
    out = {}
    for entry in entries:
        page = entry.get('page', '')
        if not public_page(page):
            raise ValueError('private preview entry is not a served page path: ' + page)
        if page in out:
            raise ValueError('duplicate private preview entry: ' + page)
        for field in ('owner', 'reason', 'handoff'):
            if not str(entry.get(field, '')).strip():
                raise ValueError('private preview entry missing ' + field + ': ' + page)
        if not (root / page).is_file():
            raise ValueError('private preview entry names a missing page: ' + page)
        out[page] = entry
    return out


def private_preview_errors(root, page):
    """Isolation contract for an allowlisted private preview page."""
    errors = []
    soup = BeautifulSoup((root / page).read_text(), 'html.parser')
    robots = soup.find('meta', attrs={'name': 'robots'})
    if not robots or 'noindex' not in robots.get('content', '').lower():
        errors.append(page + ': private preview requires meta robots noindex')
    stem = page[:-len('.html')] if page.endswith('.html') else page
    sitemap = (root / 'sitemap.xml')
    if sitemap.exists():
        for loc in re.findall(r'<loc>([^<]+)</loc>', sitemap.read_text()):
            u = loc.split('marsharbel.com/', 1)[-1].rstrip('/')
            if u in {stem, page}:
                errors.append(page + ': private preview must stay out of sitemap.xml')
    href_pat = re.compile(r'href=["\'](?:https://marsharbel\.com)?/?\.?/?'
                          + re.escape(stem) + r'(?:\.html)?/?["\'#?]')
    sources = [p for p in root.glob('*.html')]
    sources += [p for p in (root / 'partials').glob('**/*.html')] if (root / 'partials').is_dir() else []
    sources += [p for p in (root / 'src/pages').glob('*.html')] if (root / 'src/pages').is_dir() else []
    for other in sources:
        rel = other.relative_to(root).as_posix()
        if rel == page:
            continue
        if href_pat.search(other.read_text()):
            errors.append(page + ': inbound link from ' + rel)
    feed = root / 'feed.xml'
    if feed.exists() and href_pat.search(feed.read_text()):
        errors.append(page + ': referenced in feed.xml')
    return errors


def candle_pages(root):
    """Only the permanent, released QR paths use a single multilingual page."""
    path = root / 'content/candles/candles.json'
    if not path.exists():
        return {}
    pages = {}
    for row in json.loads(path.read_text())['candles']:
        if row['status'] != 'live':
            continue
        address = row['address']
        if not re.fullmatch(r'/light/[a-z-]{1,14}', address):
            raise ValueError('Invalid candle address: ' + address)
        page = address[1:] + '.html'
        if page in pages or not (root / page).is_file():
            raise ValueError('Missing or duplicate candle page: ' + page)
        pages[page] = row['id']
    return pages


def candle_errors(root, page, candle, registry, base_registry):
    """Every language lives at the same address printed on the label."""
    errors = private_preview_errors(root, page)
    soup = BeautifulSoup((root / page).read_text(), 'html.parser')
    node = soup.select_one('script#translations[type="application/json"]')
    messages = json.loads(node.string) if node and node.string else {}
    locales = registry['locales']
    options = [(el.get('value'), el.get_text()) for el in soup.select('#sc-language-select option')]
    if (not isinstance(messages, dict) or set(messages) != set(locales)
            or not required_locales(base_registry) <= set(messages)
            or options != [(code, cfg['nativeName']) for code, cfg in locales.items()]):
        return errors + [page + ': candle languages differ from registry']
    keys = ('language', 'silence', 'minute', 'three', 'five', 'stop', 'done', 'source', 'amen', 'novena', 'instruction')
    fields = ('name', 'prayer', 'reflection', 'alt', 'line')
    for code, cfg in locales.items():
        copy = json.loads((root / 'locales' / code / 'candles.json').read_text())
        expected = {key: copy.get(key) for key in keys}
        expected.update({key: copy.get(candle, {}).get(key) for key in fields})
        record = messages[code]
        if (not isinstance(record, dict) or record.get('dir') != cfg['direction']
                or any(not isinstance(value, str) or not value.strip() or record.get(key) != value
                       for key, value in expected.items())):
            errors.append(f'{page}: {code} candle text or direction differs from catalog')
    return errors


def verify_store_slots(source):
    title = '{{copy store title}}'
    description = '{{copy store description}}'
    url = 'https://marsharbel.com/store'
    image = url + '-social.jpg'
    calls = ['analytics',
             f'head-social "website" "{title}" "{description}" "{url}" "{image}" "{title}" "{description}" "{image}"',
             f'ld-webpage "{title}" "{description}" "{url}" "Home" "https://marsharbel.com/" "{{{{copy store crumb}}}}" "{url}"',
             'head-font-preloads', 'skip-link', 'header-open-8', 'primary-nav', 'header-close-1',
             'candle-designs', 'store-dialogs', 'footer-credit-a "Built for marsharbel.com."']
    if re.findall(r'\{\{> ((?:\{\{copy store [\w.-]+\}\}|[^{}])*)\}\}', source) != calls:
        return False
    html = BeautifulSoup(source, 'html.parser')
    alt = html.select('meta[property$=":alt"], meta[name$=":alt"]')
    return (len(alt) == 1 and alt[0].get('property') == 'og:image:alt'
            and alt[0].get('content') == '{{copy store morning.picture}}')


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
    if not verify_store_slots(source) or '{{>' in dialogs:
        return errors + ['store.html: unexpected store fragment, argument or social image description']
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


def check(root, added, base_registry):
    registry = json.loads((root / 'locales/registry.json').read_text())
    errors = []
    from secret_prayers_en_policy import load as load_secret_policy, errors as secret_policy_errors
    secret=load_secret_policy(root)
    errors.extend(secret_policy_errors(root))
    checked = []
    previews = load_private_previews(root)
    english_first = load_english_first(root)
    for held_page in english_first:
        errors.extend(english_first_errors(root, held_page, registry))
    # Isolation is asserted for every allowlisted page on every run, so a later
    # unrelated PR cannot quietly link or index a preview.
    for preview_page in previews:
        errors.extend(private_preview_errors(root, preview_page))
    candles = candle_pages(root)
    for page, candle in candles.items():
        errors.extend(candle_errors(root, page, candle, registry, base_registry))
    for page in added:
        if not public_page(page):
            continue
        soup = BeautifulSoup((root/page).read_text(), 'html.parser')
        first = page.split('/')[0]
        if first == 'ru':
            if not russian_route(page, soup, registry):
                errors.append(f'{page}: expected a published Russian route, language and canonical')
            continue
        known = set(base_registry.get('locales', {})) | REQUIRED | {'hi','th','zh-Hans'}
        if first in known - {'en'} and soup.html and soup.html.get('lang', '').lower() == first.lower():
            continue
        # Public utility/error pages are also pages. No implicit exemptions.
        checked.append(page)
        if page == 'store.html':
            errors.extend(store_errors(root, registry, soup))
            continue
        if page in candles:
            continue  # Every embedded locale and isolation checked above, including on later PRs.
        if page in previews:
            # Explicitly allowlisted private preview: exempt from the keyed-mirror
            # requirement only while the full isolation contract holds.
            errors.extend(private_preview_errors(root, page))
            continue
        if page in english_first:
            # English-first hold: a page with no keyed family is exempt
            # from the family requirement while the isolation contract
            # holds. A page with a keyed family still gets binding
            # coverage checked, with no locale requirement.
            families = [name for name, cfg in registry.get('pageMirrors', {}).items()
                        if cfg.get('master') == page]
            if families:
                errors.extend(check_page(root, page, registry, set()))
            continue
        if secret and page in secret['pages']:
            errors.extend(check_page(root,page,registry,set(secret['releaseLocales'])-{'en'},family_override=secret['pages'][page]))
        else:
            errors.extend(check_page(root, page, registry, required_locales(base_registry)))
    return checked, errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', required=True, help='trusted PR base commit SHA')
    args = parser.parse_args()
    if not re.fullmatch(r'[a-f0-9]{40}', args.base):
        parser.error('--base must be a full commit SHA')
    try:
        base_registry = json.loads(subprocess.check_output(
            ['git', 'show', args.base+':locales/registry.json'], cwd=ROOT, text=True))
        # No rename detection: a renamed public URL is a newly added page too.
        added = subprocess.check_output(['git', 'diff', '--no-renames', '--diff-filter=A',
            '--name-only', args.base, 'HEAD'], cwd=ROOT, text=True).splitlines()
        checked, errors = check(ROOT, added, base_registry)
    except (subprocess.CalledProcessError, ValueError, OSError) as exc:
        print('New-page locale gate could not verify base: '+str(exc), file=sys.stderr)
        return 1
    for error in errors:
        print(error, file=sys.stderr)
    print('Note: Russian is first-slice scoped and is not required for new pages.')
    if errors:
        return 1
    print(f'New-page locale gate passed: {len(checked)} new EN pages; required '+
          ','.join(sorted(required_locales(base_registry))))
    return 0


if __name__ == '__main__':
    sys.exit(main())
