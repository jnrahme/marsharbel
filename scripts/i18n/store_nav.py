"""Finite EN-only delta: the one /store link that ends the shared primary navigation.

The store is English-only, so locale mirrors never inherit the link and keyed
master pins stay on the bytes from before it. strip() removes exactly the line
that partials/primary-navigation.html renders, and only inside nav.links.

Every proof of an English master comes through here. So it first takes off the ways to the library and to
Praying with the Angels, which the translated pages get as their last step (ways.py).
"""
import re
from collections import Counter
from pathlib import Path

from i18n import ways
from i18n.catalog import read_json

CATALOG = 'locales/en/nav-store.json'
KEY = 'header.store'
LABEL = 'Store'
NAV = re.compile(r'<nav class="links"[^>]*>[\s\S]*?</nav>')
# Only the prefixes renderPrimaryNav emits; the active form exists on /store itself.
LINK = re.compile(r'\n        <a href="(?:\./|\.\./|\.\./\.\./)store">' + LABEL + r'</a>(?=\n        </nav>)')


def strip(raw):
    """Remove the exact shared-nav Store line and the ways of ways.py; every other byte passes through."""
    raw = ways.strip(raw)
    binary = isinstance(raw, (bytes, bytearray))
    text = raw.decode('utf-8') if binary else raw
    nav = NAV.search(text)
    if not nav:
        return raw
    block, count = LINK.subn('', nav[0])
    if not count:
        return raw
    text = text[:nav.start()] + block + text[nav.end():]
    return text.encode('utf-8') if binary else text


def wording(root, page):
    """i18n policy allowance: the catalogued label, once, for a real shared-nav link."""
    links = [a for a in page.select('header nav.links > a[href]')
             if re.fullmatch(r'(?:\./|\.\./|\.\./\.\./)store', a['href'])]
    if len(links) != 1 or not (Path(root) / CATALOG).exists():
        return Counter()
    label = read_json(Path(root) / CATALOG)[KEY]
    return Counter({label: 1}) if links[0].get_text(strip=True) == label else Counter()
