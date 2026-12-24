"""Fail-closed release contract for the hidden Shopify Headless /store page.

Missing implementation is a failure, never a skip. The public Storefront token is
allowed; Admin and private secrets are not.
"""
import os
import re
import subprocess
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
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


def hidden_url(value, source='index.html'):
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
    if not any({'noindex', 'nofollow'} <= tokens for tokens in directives):
        errors.append('requires robots noindex,nofollow')
    if any({'index', 'follow'} & tokens for tokens in directives):
        errors.append('conflicting robots directive')
    for tag, attrs in doc.tags:
        if tag == 'form':
            errors.append('store must not contain forms')
        if tag == 'script' and not attrs.get('src'):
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
    if 'aca2dx-ts.myshopify.com/api/2025-01/graphql.json' not in text:
        errors.append('missing Storefront GraphQL endpoint')
    for needle in ('cartCreate', 'cartLinesAdd', 'cartLinesUpdate', 'cartLinesRemove', 'checkoutUrl'):
        if needle not in text:
            errors.append('missing cart API: ' + needle)
    return errors


class HiddenStore(unittest.TestCase):
    def test_page_contract(self):
        page = ROOT / 'store.html'
        script = ROOT / 'store.js'
        self.assertTrue(page.is_file(), 'Missing /store implementation')
        self.assertTrue(script.is_file(), 'Missing /store.js')
        text = page.read_text()
        self.assertEqual(page_errors(text), [], 'store.html')
        srcs = [attrs.get('src', '') for tag, attrs in Document(text).tags if tag == 'script']
        self.assertTrue(any(urlsplit(src).path.endswith('/store.js') or src.endswith('store.js') or src.endswith('./store.js')
                            for src in srcs), 'store.html must load local /store.js')
        for src in srcs:
            url = urlsplit(urljoin('https://marsharbel.com/store.html', src))
            self.assertIn(url.hostname, ('marsharbel.com', 'www.marsharbel.com'),
                          'Store scripts must be local and reviewable')
            asset = ROOT / unquote(url.path).lstrip('/')
            self.assertTrue(asset.is_file(), str(asset))
        self.assertEqual(script_errors(script.read_text()), [], 'store.js')
        self.assertIn('noindex, nofollow', text)

    def test_no_discovery_links(self):
        files = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode().split('\0')
        for file in files:
            if not file.endswith('.html') or file in ('store.html', 'store/index.html', 'src/pages/store.html', 'src/pages/store/index.html'):
                continue
            for tag, attrs in Document((ROOT / file).read_text()).tags:
                if tag in ('a', 'area', 'link'):
                    self.assertFalse(hidden_url(attrs.get('href', ''), file), f'{file}: discovers /store')
                if tag == 'meta' and attrs.get('http-equiv', '').lower() == 'refresh':
                    self.assertNotRegex(attrs.get('content', ''), r'(?i)store', file)

    def test_all_sitemaps_exclude_store(self):
        maps = list(ROOT.rglob('*sitemap*.xml'))
        maps = [p for p in maps if not {'node_modules', '.git'} & set(p.parts)]
        self.assertTrue(maps)
        for path in maps:
            for node in ET.parse(path).iter():
                if node.tag.rsplit('}', 1)[-1] == 'loc':
                    self.assertFalse(hidden_url(node.text or ''), str(path))

    def test_flag_is_off(self):
        self.assertNotEqual(os.environ.get('SHOP_LINK_ENABLED'), '1', 'Do not enable SHOP_LINK_ENABLED')
        for directory in ('.github', 'scripts'):
            for path in (ROOT / directory).rglob('*'):
                if path.suffix in ('.yml', '.yaml', '.sh'):
                    self.assertNotRegex(path.read_text(), r'SHOP_LINK_ENABLED\s*[:=]\s*[\"\']?1\b', str(path))

    def test_hostile_controls(self):
        good = '<meta content="nofollow, NOINDEX" name="robots"><script src="./store.js"></script>'
        self.assertEqual(page_errors(good), [])
        for bad in (good.replace('NOINDEX', 'index'), good.replace('nofollow', 'follow'),
                    good + '<form action="/checkout"></form>', good + '<input type="password">',
                    good + '<script>ShopifyBuy.buildClient({})</script>',
                    good + '<!-- access_token="synthetic-fixture" -->',
                    good + '<!-- shpat_synthetic -->', good + '<!-- /admin/api/ -->'):
            self.assertTrue(page_errors(bad), bad)
        token_js = 'const STOREFRONT_PUBLIC_TOKEN = "public";\n' + \
            'https://aca2dx-ts.myshopify.com/api/2025-01/graphql.json cartCreate cartLinesAdd cartLinesUpdate cartLinesRemove checkoutUrl'
        self.assertEqual(script_errors(token_js), [])
        self.assertTrue(script_errors(token_js + '\nshpat_synthetic'))
        self.assertTrue(script_errors(token_js.replace('STOREFRONT_PUBLIC_TOKEN', 'access_token')))
        for url in ('/store', '/store/?draft=1', '//marsharbel.com/store.html', '/%73tore/index.html#x'):
            self.assertTrue(hidden_url(url), url)
        self.assertFalse(hidden_url('/stories'))
        self.assertFalse(hidden_url('https://example.invalid/store'))


if __name__ == '__main__':
    unittest.main()
