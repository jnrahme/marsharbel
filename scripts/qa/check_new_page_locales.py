#!/usr/bin/env python3
"""PR-diff gate: new public EN pages require complete keyed locale catalogs.

Existing publication is not grandfathered into translation approval. This check
checks key coverage, not translation quality or permission to publish a twin.
"""
from collections import Counter
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path
from bs4 import BeautifulSoup, Comment, NavigableString, Doctype, Declaration
from english_first_saint_books import load as load_english_first, isolation_errors as english_first_errors
import new_page_promotion as promotion
from new_page_components import (
    christmas_prayer_link, encyclopedia_mark, shared_form_labels, store_errors,
    verify_english_picture, verify_film_body, verify_shared_controls,
)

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
    mirrors = sum(cfg.get('routes', {}).get('ru') == route and 'ru' in cfg.get('renderLocales', [])
                  for cfg in registry.get('pageMirrors', {}).values())
    if page == 'ru/sponsors.html':
        routes = registry.get('sponsorRoutes')
        return (mirrors == 0 and locale.get('home') == '/ru/'
                and 'ru' in registry.get('homePublicationLocales', [])
                and isinstance(routes, dict) and routes.get('ru') == route)
    return mirrors == 1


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


def written_later(root, registry, soup):
    """What the builders add after the bindings are made: the Store link of the shared menu and the list of languages without scripts.

    The seals of a master leave both out (keyed_master.py). Only their exact wording counts as covered here, so that nothing else
    can hide in them. sync-navigation and build-same-page-control check that they stand where they belong.
    """
    sys.path.insert(0, str(ROOT / 'scripts'))
    from i18n.store_nav import wording
    covered = set()
    store = wording(root, soup)
    for link in soup.select('header nav.links > a[href]'):
        if link.get_text(strip=True) in store and re.fullmatch(r'(?:\./|\.\./|\.\./\.\./)store', link['href']):
            covered.add(('text', id(link.string)))
    words = root / 'locales/same-page-copy.json'
    words = json.loads(words.read_text()).get(soup.html.get('lang', 'en'), {}) if words.exists() else {}
    for nav in soup.select('footer nav.locale-fallback[data-i18n-generated]') if words else ():
        if nav.get('aria-label') == words['choose']:
            covered.add(('attr', id(nav), 'aria-label'))
        for node in nav.find_all(string=True):
            link = node.parent
            name = registry['locales'].get(link.get('hreflang'), {}).get('nativeName')
            if name and link.get('aria-disabled') == 'true':
                name += f" ({words['suffix']})"
            if (link.name == 'a' and str(node) == name
                    or link.name == 'span' and link.get('aria-hidden') == 'true' and str(node) == '-'
                    or 'sc-language-helper' in link.get('class', []) and str(node) == words['helper']):
                covered.add(('text', id(node)))
    return covered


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
        covered |= written_later(root, registry, soup)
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


def sponsor_errors(root, registry, base_registry):
    # Every language, including English, is built from the same keyed template.
    # Validate the rendered content in place of the usual HTML master bindings.
    sys.path.insert(0, str(ROOT / 'scripts'))
    from i18n.sponsors import add_sponsors, sponsor_copy
    routes = registry['sponsorRoutes']
    required = required_locales(base_registry) | set(base_registry.get('homePublicationLocales', [])) | {'en'}
    if (not isinstance(routes, dict) or not required <= set(routes)
            or set(routes) != set(registry.get('homePublicationLocales', []))):
        return ['Missing sponsor language coverage']
    homes = {lang: root / registry['locales'][lang]['home'].lstrip('/') / 'index.html' for lang in routes}
    files = [root / 'sitemap.xml', root / 'locale-routes.js', *homes.values()]
    rendered = {path: path.read_text() for path in files}
    add_sponsors(root, registry, rendered)
    errors = []
    # Runtime labels and the same-page control are injected after page rendering.
    fields = ('title, meta[name=description], meta[property], link[rel=canonical], link[hreflang], '
              'script[type="application/ld+json"], main, footer')
    for lang, route in routes.items():
        path = root / (route.lstrip('/') + '.html')
        master = BeautifulSoup(rendered[path], 'html.parser')
        actual = BeautifulSoup(path.read_text(), 'html.parser')
        if (not actual.html or actual.html.get('lang') != lang or actual.html.get('dir') != master.html['dir']
                or actual.select(fields) != master.select(fields)):
            errors.append(f'{route}: rendered page or metadata differs from sponsor catalog')
        home = BeautifulSoup(rendered[homes[lang]], 'html.parser')
        copy = sponsor_copy(root, lang)
        for selector, key in [('#sponsor-role', 'role'), ('.sponsor-summary', 'aiswarm.summary'),
                              ('.sponsor-visit', 'aiswarm.visit')]:
            text = home.select(selector)
            if len(text) != 1 or text[0].get_text(strip=True) != copy[key]:
                errors.append(f'{route}: homepage banner differs for {key}')
        for selector, key in [('.sponsor-about', 'heading'), ('footer .sponsor-line a', 'footer')]:
            links = home.select(selector)
            if len(links) != 1 or links[0].get('href') != route or links[0].get_text(strip=True) != copy[key]:
                errors.append(f'{route}: missing or incorrect home link for {key}')
    return errors


def check(root, added, base_registry, *, base=None):
    registry = json.loads((root / 'locales/registry.json').read_text())
    existing = promotion.unchanged(root, base, added, registry)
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
    check_sponsors = False
    for page in added:
        if not public_page(page):
            continue
        soup = BeautifulSoup((root/page).read_text(), 'html.parser')
        first = page.split('/')[0]
        if first == 'ru':
            if not russian_route(page, soup, registry):
                errors.append(f'{page}: expected a published Russian route, language and canonical')
            elif page == 'ru/sponsors.html':
                check_sponsors = True
            continue
        known = set(base_registry.get('locales', {})) | REQUIRED | {'hi','th','zh-Hans'}
        if first in known - {'en'} and soup.html and soup.html.get('lang', '').lower() == first.lower():
            continue
        # Public utility/error pages are also pages. No implicit exemptions.
        checked.append(page)
        if base == promotion.MAIN and page in promotion.PAGES:
            if page not in existing:
                errors.extend(check_page(root, page, registry, required_locales(base_registry)))
            elif page == promotion.ENCYCLOPEDIA:
                errors.extend(check_page(root, page, registry, {'ar'}))
            continue
        if page == 'store.html':
            errors.extend(store_errors(root, registry, soup))
            continue
        if page == 'sponsors.html' and 'sponsorRoutes' in registry:
            check_sponsors = True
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
    if check_sponsors:
        errors.extend(sponsor_errors(root, registry, base_registry))
    return checked, errors


def added_paths(root, base):
    # Keep literal names even when Git would quote them, including UTF-8 slugs.
    # A renamed public URL is a new page too.
    raw = subprocess.check_output(['git', 'diff', '--no-renames', '--diff-filter=A',
                                   '--name-only', '-z', base, 'HEAD'], cwd=root)
    return [name.decode('utf-8') for name in raw.split(b'\0') if name]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', required=True, help='trusted PR base commit SHA')
    args = parser.parse_args()
    if not re.fullmatch(r'[a-f0-9]{40}', args.base):
        parser.error('--base must be a full commit SHA')
    try:
        base_registry = json.loads(subprocess.check_output(
            ['git', 'show', args.base+':locales/registry.json'], cwd=ROOT, text=True))
        added = added_paths(ROOT, args.base)
        checked, errors = check(ROOT, added, base_registry, base=args.base)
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
