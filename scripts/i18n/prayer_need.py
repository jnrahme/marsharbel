"""One address on the prayers pages: the first prayer for someone in need, #prayer-in-need.

"Find a prayer for what you're carrying" on the homepage opens it. The reviewed pages are pinned without the
address, so it is added after the pins are checked, and strip() takes exactly this address off again.
"""
ID = 'prayer-in-need'
PAGES = {'ar': 'ar/prayers.html', 'de': 'de/gebete.html', 'es': 'es/oraciones.html', 'fr': 'fr/prieres.html',
         'it': 'it/preghiere.html', 'pl': 'pl/modlitwy.html', 'pt': 'pt/oracoes.html', 'ru': 'ru/molitvy.html'}
CARD = '<article class="card prayer-card">'
NAMED = f'<article class="card prayer-card" id="{ID}">'
SECOND = 2  # The first card is the general prayer. The second is the prayer for healing.


def apply(path, text):
    if path not in PAGES.values() or NAMED in text:
        return text
    parts = text.split(CARD, SECOND)
    if len(parts) != SECOND + 1 or ID in text:
        raise ValueError(f'Prayer in need: the prayer cards of {path} changed')
    return CARD.join(parts[:SECOND]) + NAMED + parts[SECOND]


def strip(raw):
    """The page without the address. An address on any other card stays, and fails the pin."""
    binary = isinstance(raw, (bytes, bytearray))
    text = raw.decode('utf-8') if binary else raw
    if text.count(NAMED) != 1 or text.count(CARD, 0, text.index(NAMED)) != SECOND - 1:
        return raw
    text = text.replace(NAMED, CARD)
    return text.encode('utf-8') if binary else text


def link(lang):
    """Where the homepage of a language sends someone who looks for a prayer, or None for the English finder."""
    page = PAGES.get(lang)
    return f'/{page.removesuffix(".html")}#{ID}' if page and lang != 'ar' else None  # Arabic has its own finder.
