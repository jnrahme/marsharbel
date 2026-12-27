"""French headlines: the space before : ; ! ? and » and the one after « do not break.

The catalogs have plain spaces there, so a line could begin with a lone colon ("La Nativité / : troisième mystère").
page_repairs.apply() sets the fixed space into the finished page, in headlines only; page_repairs.restore() takes it off
again before a seal is compared. No headline of a catalog has a fixed space of its own (test_page_repairs.py).
"""
import re

HEADING = re.compile(r'<(h[1-3])\b[^>]*>[\s\S]*?</\1>')
WORDS = re.compile(r'(?<=>)[^<]+(?=<)')
FIXED = '\u00a0'


def _within(text, change):
    return HEADING.sub(lambda heading: WORDS.sub(lambda words: change(words[0]), heading[0]), text)


def mark(text):
    return _within(text, lambda words: re.sub(r' (?=[;:!?»])|(?<=«) ', FIXED, words))


def plain(text):
    return _within(text, lambda words: re.sub(f'{FIXED}(?=[;:!?»])|(?<=«){FIXED}', ' ', words))
