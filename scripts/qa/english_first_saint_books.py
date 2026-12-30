"""Exact, user-approved English-first holds: four saint books, plus the expansion approved Dec 5 2026."""
import json
import re
from urllib.parse import urlsplit
from bs4 import BeautifulSoup

CONFIG = 'locales/english-first-saint-books.json'
APPROVAL = 'wamid.HBgLMTQwNDQzNzUzNzMVAgASGBYzRUIwODBBQzQ2MzM3MjBERkMxOTEwAA=='
PAGES = {f'{name}-story.html': f'bk-{name}' for name in ('lucy', 'george', 'catherine', 'nicholas')}
# Joey, WhatsApp, Dec 5 2026 7:33 AM: exact slugs only, English pages/readers, no machine translation.
# Each slug leaves this list when its native review lands.
EXPANSION_APPROVAL = 'wamid.HBgLMTQwNDQzNzUzNzMVAgASGBYzRUIwNEQ3MDYxMTYxQzMwRjQ2NEZBAA=='
EXPANSION_BOOKS = {'michael-story.html': 'bk-michael', 'estephan-nehme-story.html': 'bk-estephan-nehme'}
EXPANSION_SAINTS = ('st-francis-of-paola', 'st-miltiades-pope', 'st-daniel-the-stylite', 'st-spyridon',
                    'revelation-to-joseph', 'st-lucy', 'st-eleutherius-and-his-mother', 'haggai-the-prophet',
                    'three-young-men', 'daniel-the-prophet', 'st-athenodorus', 'genealogy-sunday', 'st-julian-of-tarsus')
EXPANSION_PAGES = {**EXPANSION_BOOKS, **{slug + '.html': None for slug in EXPANSION_SAINTS}}
# Joey, WhatsApp, Dec 5 2026 8:29 PM (D-EN-FIRST-EXT-20261205): exactly these three
# Joey, Dec 9 2026 10:39 AM, direct confirmation (JOEY-20261209-NOVENA-DAYS): he picked design B himself; the nine novena day pages below join the exception, English until native review.
# non-book pages join the exception, English until native review. A fourth name he
# gave, how-we-source, is a reusable block on existing pages, not a new URL.
PAGE_EXT_APPROVAL = 'wamid.HBgLMTQwNDQzNzUzNzMVAgASGBYzRUIwMTdDQkNEN0YyNzdENTc3RDk3AA=='
PAGE_EXT_PAGES = {slug + '.html': None for slug in (
    'saint-charbel-prayer-request', 'saint-charbel-prayer-card', 'saint-charbel-christmas-week',
    'saint-charbel-novena-day-1', 'saint-charbel-novena-day-2', 'saint-charbel-novena-day-3',
    'saint-charbel-novena-day-4', 'saint-charbel-novena-day-5', 'saint-charbel-novena-day-6',
    'saint-charbel-novena-day-7', 'saint-charbel-novena-day-8', 'saint-charbel-novena-day-9')}
ALL_PAGES = {**PAGES, **EXPANSION_PAGES, **PAGE_EXT_PAGES}


ART_APPROVAL = "Joey, 2026-12-27, /art — It's okay you to do it for English for now."
ART_REASON = 'store section, English only like /store, translations to follow'
# One page for each piece of the store. The words are Joey's; the list is exact, a new piece needs a new approval.
STORE_APPROVAL = "Joey, 2026-12-30, the 13 product pages under /store — For English-only for the 13 product pages for now: yes, but we also want everything done internationally."
STORE_PAGES = {f'store/{handle}.html': None for handle in (
    'ave-maria-mug', 'ave-maria-tote-bag', 'iron-sharpens-iron-gift-bag',
    'iron-sharpens-iron-mug-black', 'iron-sharpens-iron-mug-white', 'iron-sharpens-iron-poster',
    'iron-sharpens-iron-sticker', 'jesus-saves-mug', 'jesus-saves-tote-bag',
    'pray-for-us-tumbler', 'saint-charbel-organic-tote-bag', 'saint-charbel-prayer-mug',
    'saint-charbel-winter-chapel-mug')}


def load(root):
    path = root / CONFIG
    if not path.exists():
        return {}
    data = json.loads(path.read_text())
    base_ok = (data.get('schema') == 1 and data.get('approvalMessageId') == APPROVAL
               and data.get('until') == 'native-review')
    original = base_ok and data.get('pages') == PAGES and 'expansionApprovalMessageId' not in data
    expanded = (base_ok and data.get('pages') == {**PAGES, **EXPANSION_PAGES}
                and data.get('expansionApprovalMessageId') == EXPANSION_APPROVAL
                and 'pageExtensionApprovalMessageId' not in data)
    art = 'art.html' in data.get('pages', {})
    if art and (data.get('artApproval') != ART_APPROVAL
                or data.get('artReason') != ART_REASON):
        raise ValueError('art.html: English-only release approval pending or mismatched')
    expected = {**ALL_PAGES, 'art.html': None} if art else ALL_PAGES
    if art and 'art/lebanese-saints.html' in data['pages']:
        expected['art/lebanese-saints.html'] = None
    if any(page.startswith('store/') for page in data.get('pages', {})):
        if data.get('storeProductsApproval') != STORE_APPROVAL:
            raise ValueError('store/: English-only release approval missing or mismatched')
        expected = {**expected, **STORE_PAGES}
    page_extended = (base_ok and data.get('pages') == expected
                and data.get('expansionApprovalMessageId') == EXPANSION_APPROVAL
                and data.get('pageExtensionApprovalMessageId') == PAGE_EXT_APPROVAL
                and data.get('pageExtensionApprovalId') == 'D-EN-FIRST-EXT-20261205')
    if not (original or expanded or page_extended):
        raise ValueError('English-first saint-book exception must match the four approved routes exactly')
    # A pending request grants no hold. The new-page gate still requires all
    # mirrors for art, while unrelated generators can read the approved holds.
    if art and ART_APPROVAL == 'PENDING':
        return dict(ALL_PAGES)
    return data['pages']


def isolation_errors(root, page, registry):
    errors = []
    stem = page[:-5]
    master_exists = (root / page).is_file()
    soup = BeautifulSoup((root / page).read_text() if master_exists else '', 'html.parser')
    if master_exists and (not soup.html or soup.html.get('lang') != 'en'):
        errors.append(page + ': English-first master must be English')
    for link in soup.select('link[hreflang]'):
        if link.get('hreflang') not in ('en', 'x-default'):
            errors.append(page + ': non-English hreflang is held until native review')
    for family in registry.get('pageMirrors', {}).values():
        if family.get('master') == page and (family.get('routes') or family.get('renderLocales')):
            errors.append(page + ': non-English route/render registration is held')
    # Discover direct language directories, including unregistered language codes.
    for directory in root.iterdir():
        if not directory.is_dir() or directory.name == 'en' or not re.fullmatch(r'[a-z]{2,3}(?:-[A-Za-z]{2,4})?', directory.name):
            continue
        if any((directory / rel).is_file() for rel in (page, stem + '/index.html')):
            errors.append(page + ': non-English stub/page is forbidden: ' + directory.name)
    for sitemap in root.glob('sitemap*.xml'):
        for value in re.findall(r'(?:<loc>|href=[\"\x27])([^<\"\x27]+)', sitemap.read_text()):
            path = urlsplit(value).path.strip('/')
            if path.endswith('/' + stem) or path.endswith('/' + page) or path.endswith('/' + stem + '/index.html'):
                errors.append(page + ': non-English sitemap entry is forbidden')
    book_path = root / 'content/books' / stem / 'book.json'
    if ALL_PAGES.get(page) is None:
        pass  # approved saint pages carry no book registration
    elif master_exists and not book_path.exists():
        errors.append(page + ': canonical book registration required')
    elif master_exists:
        book = json.loads(book_path.read_text())
        if book.get('id') != ALL_PAGES[page] or book.get('pageUrl') != '/' + stem or book.get('locales') != ['en']:
            errors.append(page + ': canonical book identity/English-only locales mismatch')
    return errors
