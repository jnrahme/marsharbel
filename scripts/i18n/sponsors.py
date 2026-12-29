"""Sponsor acknowledgments share the guide shell and its language control."""
from html import escape
import json
import re
from string import Template
from urllib.parse import urlsplit

from apply_seo_tags import CHARBEL_ALIASES
from i18n.catalog import leaves, read_json
from i18n.guide_nav import MASTHEAD, NAV_JS, STYLES, TRANSLATE_JS, shared_header

PHOTO = '/media/sponsors/ai-os.webp'
SPONSOR_KEYS = {'heading', 'role', 'footer', 'photoAlt', 'logoAlt', 'contact',
                'aiswarm.thanks', 'aiswarm.description', 'aiswarm.visit', 'aiswarm.summary'}


def sponsor_copy(root, lang):
    """The sponsor notice, homepage banner and footer share the same keyed text."""
    copy = leaves(read_json(root / 'locales' / lang / 'sponsors-copy.json')['copy'])
    if set(copy) != SPONSOR_KEYS or any('{' in v or '}' in v for v in copy.values()):
        raise ValueError(f'{lang}: incomplete sponsor copy or unexpected placeholders')
    return copy


def acknowledgment(key, item, copy):
    target = urlsplit(item['url'])
    if (target.scheme != 'https' or not target.hostname or target.username or target.password
            or not item['logo'].startswith('/media/sponsors/')):
        raise ValueError(f'{key}: expected HTTPS and a local sponsor image')
    symbol = ''
    if 'symbol' in item:
        if not item['symbol'].startswith('/media/sponsors/'):
            raise ValueError(f'{key}: expected a local sponsor symbol')
        symbol = f'<img class="sponsor-symbol" src="{escape(item["symbol"])}" width="512" height="512" alt="">'
    return (f'<section class="sponsor-note"><div class="sponsor-mark"><span class="sponsor-logo" dir="ltr">{symbol}'
            f'<img src="{escape(item["logo"])}" width="{int(item["width"])}" height="{int(item["height"])}" alt=""></span></div>'
            f'<h2>{copy[key + ".thanks"]}</h2><p>{copy[key + ".description"]}</p>'
            f'<a href="{escape(item["url"])}" rel="sponsored noopener">{copy[key + ".visit"]}</a></section>')


def add_sponsors(root, registry, result):
    routes = registry['sponsorRoutes']
    if routes != {code: registry['locales'][code]['home'] + 'sponsors' for code in registry['homePublicationLocales']}:
        raise ValueError('Sponsor routes must follow the published homepages')
    site = registry['site']
    data = read_json(root / 'locales/sponsors.json')
    if (not re.fullmatch(r'mailto:[^\s@?]+@[^\s@?]+', data['contact'])
            or set(data['sponsors']) != {'aiswarm'}):
        raise ValueError('Unexpected sponsor or contact address')
    template = Template((root / 'templates/international/page.html').read_text())
    alternates = '\n'.join(f'<link rel="alternate" hreflang="{lang}" href="{site}{route}" />'
                           for lang, route in {**routes, 'x-default': routes['en']}.items())
    navigation = ' '.join(f'<a hreflang="{lang}" href="{route}">{escape(registry["locales"][lang]["nativeName"])}</a>'
                          for lang, route in routes.items())
    labels = {}
    for lang, route in routes.items():
        directory = root / 'locales' / lang
        messages = read_json(directory / 'common.json')
        common = {k: escape(v) for k, v in messages.items()}
        raw = sponsor_copy(root, lang)
        copy = {k: escape(v) for k, v in raw.items()}
        labels[lang] = raw['footer']
        info = registry['locales'][lang]
        url = site + route
        path = root / (route.lstrip('/') + '.html')
        notes = ''.join(acknowledgment(k, v, copy) for k, v in data['sponsors'].items())
        content = (f'<article class="sponsors"><h1>{copy["heading"]}</h1><div class="sponsor-feature">'
                   f'<img class="sponsor-photo" src="{PHOTO}" width="960" height="640" fetchpriority="high" alt="{copy["photoAlt"]}">'
                   f'<div>{notes}</div></div><p><a href="{escape(data["contact"])}">{copy["contact"]}</a></p></article>')
        sponsor = data['sponsors']['aiswarm']
        organization = {'@type': 'Organization', 'name': raw['logoAlt'], 'url': sponsor['url'], 'logo': site + sponsor['logo']}
        schema = {'@context': 'https://schema.org', '@type': 'WebPage', 'name': raw['heading'],
                  'description': raw['aiswarm.thanks'], 'about': organization,
                  'isPartOf': {'@type': 'WebSite', 'url': site + '/', 'name': messages['site.brand'],
                               'alternateName': CHARBEL_ALIASES, 'sponsor': organization},
                  'url': url, 'inLanguage': lang, 'image': site + PHOTO,
                  'breadcrumb': {'@type': 'BreadcrumbList', 'itemListElement': [
                      {'@type': 'ListItem', 'position': 1, 'name': messages['navigation.home'], 'item': site + info['home']},
                      {'@type': 'ListItem', 'position': 2, 'name': raw['heading'], 'item': url}]}}
        text = template.substitute(
            language=lang, direction=info['direction'], title=copy['heading'] + ' | ' + common['site.brand'],
            description=copy['aiswarm.thanks'], canonical=url, alternates=alternates,
            oglocale=f'<meta property="og:locale" content="{info["ogLocale"]}" />',
            brand=common['site.brand'], site=site, schema=json.dumps(schema, ensure_ascii=False).replace('<', '\\u003c'),
            skip=common['navigation.skip'], home=info['home'], chooseLanguage=common['navigation.chooseLanguage'],
            navigation=navigation, homeLabel=common['navigation.home'], content=content, footer=common['site.footer'],
            searchBootstrap=f'<script defer src="/locale-routes.js"></script>\n{TRANSLATE_JS}\n{NAV_JS}\n')
        text = text.replace(site + '/saint-charbel.jpg', site + PHOTO)
        # The full set of languages has homepage navigation, including the
        # English link disclosures for languages without translated guides.
        home = result[root / (info['home'].lstrip('/') + 'index.html')]
        # Preserve the shared navigation bytes, including the EN-only Store
        # line recognized by the strict mirror checker.
        links = re.search(r'<nav\b[^>]*class="links"[^>]*>.*?</nav>', home, re.S)
        if not links:
            raise ValueError(f'{path}: missing homepage navigation')
        nav = links.group().replace(' aria-current="page"', '').replace(' class="active"', '')
        # This template already has its own product image, directly beside the
        # disclosure. Reuse the guide header without adding a second picture.
        text, count = MASTHEAD.subn(lambda m: shared_header(root, registry, lang, route, m[3], localized_nav=nav), text)
        if count != 1:
            raise ValueError(f'{path}: expected the shared guide header')
        result[path] = text.replace('<link rel="stylesheet" href="/international.css',
                                    STYLES + '\n<link rel="stylesheet" href="/international.css', 1)

    routing = root / 'locale-routes.js'
    prefix, payload = result[routing].split(' = ', 1)
    config = json.loads(payload.rstrip(';\n'))
    config['topics'][routes['en']] = routes
    config['sponsorLabels'] = labels
    result[routing] = prefix + ' = ' + json.dumps(config, ensure_ascii=False, separators=(',', ':')) + ';\n'
    sitemap = root / 'sitemap.xml'
    previous = dict(re.findall(r'<url><loc>([^<]+)</loc>(<lastmod>[^<]+</lastmod>)</url>', sitemap.read_text()))
    # The main sitemap builder removes locale entries but retains English.
    # Keep the entire sponsor family together at the end on every rebuild.
    result[sitemap] = re.sub(r'  <url><loc>https://marsharbel\.com/sponsors</loc>(?:<lastmod>[^<]*</lastmod>)?</url>\n', '', result[sitemap])
    entries = ''.join(f'  <url><loc>{site}{route}</loc>{previous.get(site + route, "")}</url>\n'
                      for route in routes.values() if f'<loc>{site}{route}</loc>' not in result[sitemap])
    result[sitemap] = result[sitemap].replace('</urlset>', entries + '</urlset>')
