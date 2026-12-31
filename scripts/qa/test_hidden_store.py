"""Fail-closed release contract for the public Shopify Headless /store page.

The page launched hidden, and the file name is kept because the shop-link
workflow, the shard manifest and npm run test:hidden-store address it.
Missing implementation is a failure, never a skip. The public Storefront token is
allowed; Admin and private secrets are not.
"""
import json
import os
import re
import subprocess
import sys
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
CANONICAL = 'https://marsharbel.com/store'
sys.path.insert(0, str(ROOT / 'scripts/qa'))
try:
    from test_store_nav import StoreNav  # noqa: E402,F401 - runs in the shop-link workflow too
except ModuleNotFoundError as error:  # qa-gates runs verify_deployment before bs4 is installed
    if error.name != 'bs4':
        raise
PRIVATE_SECRET = re.compile(
    r'shpat_[\w-]+|shpca_[\w-]+|shpss_[\w-]+|sk_(?:live|test)_[\w-]+|'
    r'-----BEGIN .*PRIVATE KEY|/admin/api/|'
    r'(?:shopify[_-]?password|api[_-]?secret|access[_-]?token)\s*[=:]\s*[\"\'][^\"\']+',
    re.I,
)


class Document(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.tags = []
        self.text = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    handle_startendtag = handle_starttag

    def handle_data(self, data):
        self.text.append(data)


def store_url(value, source='index.html'):
    url = urlsplit(urljoin('https://marsharbel.com/' + source, value))
    if url.hostname not in ('marsharbel.com', 'www.marsharbel.com'):
        return False
    path = unquote(url.path).lower().rstrip('/')
    return path in ('/store', '/store.html', '/store/index.html')


def page_errors(text):
    doc = Document(text)
    directives = [set(re.split(r'[\s,]+', a.get('content', '').lower()))
                  for tag, a in doc.tags if tag == 'meta' and a.get('name', '').lower() == 'robots']
    errors = []
    if any({'noindex', 'nofollow', 'none'} & tokens for tokens in directives):
        errors.append('public page must not carry noindex or nofollow')
    if len(directives) != 1 or not {'index', 'follow'} <= directives[0]:
        errors.append('requires one robots index,follow directive')
    canonicals = [a.get('href') for tag, a in doc.tags if tag == 'link' and a.get('rel') == 'canonical']
    if canonicals != [CANONICAL]:
        errors.append('requires exactly one canonical ' + CANONICAL)
    for tag, attrs in doc.tags:
        if tag == 'form':
            errors.append('store must not contain forms')
        if tag == 'script' and not attrs.get('src') and attrs.get('type') != 'application/ld+json':
            errors.append('inline script')
        if tag == 'input' and attrs.get('type', '').lower() in ('password', 'credit-card'):
            errors.append('password/payment input')
    if PRIVATE_SECRET.search(text):
        errors.append('credential-shaped source')
    if re.search(r'buy-button|ShopifyBuy|Stripe\s*\(|paypal\.com/sdk|checkout\.stripe\.com', text, re.I):
        errors.append('payment integration')
    return errors


def script_errors(text):
    errors = []
    if PRIVATE_SECRET.search(text):
        errors.append('credential-shaped source')
    if re.search(r'buy-button|ShopifyBuy|Stripe\s*\(|paypal\.com/sdk|checkout\.stripe\.com', text, re.I):
        errors.append('payment integration')
    if 'STOREFRONT_PUBLIC_TOKEN' not in text:
        errors.append('missing STOREFRONT_PUBLIC_TOKEN')
    if re.search(r'\baccess_token\b', text):
        errors.append('access_token identifier')
    if 'aca2dx-ts.myshopify.com/api/2026-10/graphql.json' not in text:
        errors.append('missing Storefront GraphQL endpoint')
    for needle in ('cartCreate', 'checkoutUrl'):
        if needle not in text:
            errors.append('missing cart API: ' + needle)
    # The tote belongs to the visitor. Every checkout asks for a new cart of just its lines and compares it;
    # a cart that is kept and changed at the shop once bought what nobody had chosen (2026-12-29).
    for needle in ('cartLinesAdd', 'cartLinesUpdate', 'cartLinesRemove'):
        if needle in text:
            errors.append('a kept cart is changed at the shop: ' + needle)
    return errors


class PublicStore(unittest.TestCase):
    def test_clothing_destinations(self):
        """Adults and Kids work as real links before scripts load."""
        page = Document((ROOT / 'store.html').read_text())
        sections = [attrs for tag, attrs in page.tags if tag == 'section']
        anchors = [attrs.get('href') for tag, attrs in page.tags if tag == 'a']
        copy = json.loads((ROOT / 'locales/en/store-copy.json').read_text())['copy']
        self.assertNotEqual(copy['strip.adults'], copy['strip.kids'])
        for target in ('vespers', 'clothing', 'kids'):
            self.assertIn('#' + target, anchors)
            self.assertEqual(sum(section.get('id') == target for section in sections), 1)
        self.assertEqual(next(s for s in sections if s.get('id') == 'clothing')['data-tab'], 'vespers')
        self.assertEqual(next(s for s in sections if s.get('id') == 'kids')['aria-labelledby'], 'kids-title')

    def test_collection_images(self):
        """Check the public artwork contract even when WebGL and JavaScript are off."""
        page = Document((ROOT / 'store.html').read_text())
        copy = json.loads((ROOT / 'locales/en/store-copy.json').read_text())['copy']
        family = {'charbel', 'michael', 'found', 'iron', 'still'}
        adults, children = family | {'crown'}, family | {'always', 'love'}
        sides = {
            'denim': ('back',), 'caps': ('front',), 'crew': ('front',), 'pants': ('front', 'model', 'back'),
            'high-neck': ('front', 'back'), 'baby': ('front', 'back'), 'toddler': ('front', 'back'),
        }
        expected = {
            (garment, design, side)
            for garment, views in sides.items()
            for design in (children if garment in ('baby', 'toddler') else adults)
            for side in views
        }
        images = [a for tag, a in page.tags if tag == 'img' and 'data-piece' in a]
        self.assertEqual(len(images), len(expected))
        for attrs in images:
            key = attrs['data-piece'], attrs['data-pattern'], attrs['data-view']
            self.assertIn(key, expected)
            expected.remove(key)
            name = '-'.join(key) + '.webp'
            self.assertEqual(attrs['src'], './media/store/collection/' + name)
            self.assertTrue(attrs['alt'].strip())
            self.assertEqual(attrs['alt'], copy['preview.' + '.'.join(key) + '.alt'])
            self.assertEqual(attrs['width'], attrs['height'])
            if key[0] == 'pants':
                # Native resolution of the matched front, on-model and back mockups.
                self.assertEqual(int(attrs['width']), 800)
                self.assertTrue(copy['preview.model'])
            else:
                self.assertGreaterEqual(int(attrs['width']), 1080)
            image = ROOT / 'media/store/collection' / name
            self.assertTrue(image.is_file(), name)
            self.assertLess(image.stat().st_size, 200 * 1024, name)
        self.assertFalse(expected)

    def test_page_contract(self):
        page = ROOT / 'store.html'
        script = ROOT / 'store.js'
        self.assertTrue(page.is_file(), 'Missing /store implementation')
        self.assertTrue(script.is_file(), 'Missing /store.js')
        text = page.read_text()
        self.assertEqual(page_errors(text), [], 'store.html')
        srcs = [attrs['src'] for tag, attrs in Document(text).tags if tag == 'script' and attrs.get('src')]
        self.assertTrue(any(urlsplit(src).path.endswith('/store.js') or src.endswith('store.js') or src.endswith('./store.js')
                            for src in srcs), 'store.html must load local /store.js')
        for src in srcs:
            url = urlsplit(urljoin('https://marsharbel.com/store.html', src))
            self.assertIn(url.hostname, ('marsharbel.com', 'www.marsharbel.com'),
                          'Store scripts must be local and reviewable')
            asset = ROOT / unquote(url.path).lstrip('/')
            self.assertTrue(asset.is_file(), str(asset))
        self.assertEqual(script_errors(script.read_text()), [], 'store.js')
        # The tote stands on its own: it is there before the page asks for it, and it knows neither the page nor the shop.
        pages = [path for folder in ('.', 'art') for path in (ROOT / folder).glob('*.html') if re.search(r'src="[^"]*/store\.js', path.read_text())]
        self.assertGreaterEqual(len(pages), 3)
        for path in pages:
            loaded = [urlsplit(attrs['src']) for tag, attrs in Document(path.read_text()).tags if tag == 'script' and attrs.get('src')]
            names = [url.path.rsplit('/', 1)[-1] for url in loaded]
            self.assertLess(names.index('store-tote.js'), names.index('store.js'), path.name)
            self.assertEqual(len({url.query for url in loaded if url.path.endswith(('/store-tote.js', '/store.js'))}), 1, path.name + ': one version for both')
        for path in ('store-tote.js', 'scripts/store-tote.src.js'):
            self.assertNotRegex((ROOT / path).read_text(), r'\bfetch\s*\(|\bdocument\b|https?:|XMLHttpRequest|sendBeacon')

    def test_social_metadata_and_schema(self):
        text = (ROOT / 'store.html').read_text()
        meta = {a.get('property') or a.get('name'): a.get('content') for tag, a in Document(text).tags if tag == 'meta'}
        copy = json.loads((ROOT / 'locales/en/store-copy.json').read_text())['copy']
        self.assertEqual(meta['og:url'], CANONICAL)
        self.assertEqual(meta['twitter:card'], 'summary_large_image')
        for prefix in ('og', 'twitter'):
            self.assertEqual(meta[prefix + ':title'], copy['title'])
            self.assertEqual(meta[prefix + ':description'], copy['description'])
            self.assertTrue(meta[prefix + ':image'].startswith('https://marsharbel.com/'))
        blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S)
        self.assertEqual([json.loads(block)['url'] for block in blocks], [CANONICAL])

    def test_shared_navigation_links_the_store_once(self):
        """Every page on the shared navigation has one clean link, with no redirecting form."""
        partial = (ROOT / 'partials/primary-navigation.html').read_text()
        self.assertEqual(partial.count('<a href="./store">Store</a>'), 1)
        for name in ('index.html', 'shop.html', 'store.html', 'travel.html', 'visit-annaya.html',
                     'mysteries/joyful-1.html', 'miracles/index.html', 'miracles/eucharistic/lanciano.html'):
            nav = re.search(r'<nav class="links".*?</nav>', (ROOT / name).read_text(), re.S)[0]
            links = [a['href'] for tag, a in Document(nav).tags if tag == 'a' and store_url(a.get('href', ''), name)]
            self.assertEqual(len(links), 1, name)
            self.assertRegex(links[0], r'^(?:\./|\.\./|\.\./\.\./)store$', name)

    def test_translated_pages_do_not_link_the_english_store(self):
        locales = [code for code in json.loads((ROOT / 'locales/registry.json').read_text())['locales'] if code != 'en']
        files = subprocess.check_output(['git', 'ls-files', '-z', '--', *[code + '/*.html' for code in locales]],
                                        cwd=ROOT).decode().split('\0')
        self.assertGreater(len(files), 100)
        for file in filter(None, files):
            for tag, attrs in Document((ROOT / file).read_text()).tags:
                if tag == 'a':
                    self.assertFalse(store_url(attrs.get('href', ''), file), file)
        self.assertEqual(sorted(p.parent.name for p in ROOT.glob('locales/*/store-copy.json')), ['en'])

    def test_sitemap_lists_only_the_canonical_store_url(self):
        urls = [node.text or '' for node in ET.parse(ROOT / 'sitemap.xml').iter()
                if node.tag.rsplit('}', 1)[-1] == 'loc']
        self.assertEqual([url for url in urls if store_url(url)], [CANONICAL])

    def test_every_room_piece_has_one_page_and_nothing_else_does(self):
        source = (ROOT / 'src/pages/store.html').read_text()
        handles = re.findall(r'<li class="line" data-handle="([^"]+)"', source)
        pieces = sorted(set(handles) - {'saint-charbel-classic-t-shirt-coming-soon'})
        self.assertEqual(len(pieces), 13)
        self.assertEqual(sorted(p.stem for p in (ROOT / 'store').glob('*.html')), pieces)
        listed = [node.text for node in ET.parse(ROOT / 'sitemap.xml').iter()
                  if node.tag.rsplit('}', 1)[-1] == 'loc' and node.text.startswith(CANONICAL + '/')]
        self.assertEqual(sorted(listed), [CANONICAL + '/' + handle for handle in pieces])
        seen = {'title': set(), 'description': set()}
        for handle in pieces:
            with self.subTest(handle):
                text = (ROOT / 'store' / (handle + '.html')).read_text()
                doc, url = Document(text), CANONICAL + '/' + handle
                self.assertEqual([e for e in page_errors(text) if e != 'requires exactly one canonical ' + CANONICAL], [])
                self.assertEqual([a['href'] for tag, a in doc.tags if tag == 'link' and a.get('rel') == 'canonical'], [url])
                self.assertEqual({a['hreflang']: a['href'] for tag, a in doc.tags if tag == 'link' and a.get('hreflang')},
                                 {'en': url, 'x-default': url})
                self.assertIn('href="/store/' + handle + '"', source)
                # Prices, sizes and stock come live from Shopify and never stand in the page.
                self.assertNotRegex(text, r'\$\s?\d|"@type":\s*"(?:Product|ProductGroup|Offer)"|availability')
                title = re.search(r'<title>(.*?)</title>', text)[1]
                description = next(a['content'] for tag, a in doc.tags if a.get('name') == 'description')
                self.assertLessEqual(len(title), 60)
                self.assertLessEqual(len(description), 155)
                for kind, value in (('title', title), ('description', description)):
                    self.assertNotIn(value, seen[kind])
                    seen[kind].add(value)

    def test_product_script_asks_the_same_shop_and_keeps_no_cart(self):
        store, product = ((ROOT / name).read_text() for name in ('store.js', 'store-product.js'))
        shop = re.compile(r"const (STOREFRONT_\w+) = '([^']+)'")
        self.assertEqual(shop.findall(product), shop.findall(store), 'one shop, one version, one public token')
        self.assertFalse(PRIVATE_SECRET.search(product))
        self.assertNotRegex(product, r'innerHTML|insertAdjacentHTML|localStorage|cart(?:Create|Lines)|checkoutUrl')

    def test_flag_is_off(self):
        self.assertNotEqual(os.environ.get('SHOP_LINK_ENABLED'), '1', 'Do not enable SHOP_LINK_ENABLED')
        for directory in ('.github', 'scripts'):
            for path in (ROOT / directory).rglob('*'):
                if path.suffix in ('.yml', '.yaml', '.sh'):
                    self.assertNotRegex(path.read_text(), r'SHOP_LINK_ENABLED\s*[:=]\s*[\"\']?1\b', str(path))

    def test_hostile_controls(self):
        good = ('<meta content="FOLLOW, index" name="robots"><link rel="canonical" href="https://marsharbel.com/store">'
                '<script src="./store.js"></script><script type="application/ld+json">{}</script>')
        self.assertEqual(page_errors(good), [])
        for bad in (good.replace('index', 'noindex'), good.replace('FOLLOW', 'nofollow'), good.replace('FOLLOW, index', 'none'),
                    good.replace('name="robots"', 'name="other"'), good + '<meta name="robots" content="noindex">',
                    good.replace('com/store"', 'com/shop"'), good + '<script>alert(1)</script>',
                    good + '<form action="/checkout"></form>', good + '<input type="password">',
                    good + '<script>ShopifyBuy.buildClient({})</script>',
                    good + '<!-- access_token="synthetic-fixture" -->',
                    good + '<!-- shpat_synthetic -->', good + '<!-- /admin/api/ -->'):
            self.assertTrue(page_errors(bad), bad)
        token_js = 'const STOREFRONT_PUBLIC_TOKEN = "public";\n' + \
            'https://aca2dx-ts.myshopify.com/api/2026-10/graphql.json cartCreate checkoutUrl'
        self.assertEqual(script_errors(token_js), [])
        for bad in ('cartLinesAdd', 'cartLinesUpdate', 'cartLinesRemove'):
            self.assertTrue(script_errors(token_js + ' ' + bad), bad)
        self.assertTrue(script_errors(token_js.replace('cartCreate', '')))
        self.assertTrue(script_errors(token_js.replace('2026-10', '2025-01')))
        self.assertTrue(script_errors(token_js + '\nshpat_synthetic'))
        self.assertTrue(script_errors(token_js.replace('STOREFRONT_PUBLIC_TOKEN', 'access_token')))
        for url in ('/store', '/store/?draft=1', '//marsharbel.com/store.html', '/%73tore/index.html#x'):
            self.assertTrue(store_url(url), url)
        self.assertFalse(store_url('/stories'))
        self.assertFalse(store_url('https://example.invalid/store'))


if __name__ == '__main__':
    unittest.main()
