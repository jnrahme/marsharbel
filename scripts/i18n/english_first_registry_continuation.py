"""Finite English-first registry additions, not a publication waiver.

Removes a pageMirrors family from the registry pre-image only when its master is on the
exact approved list (locales/english-first-saint-books.json, validated by
qa.english_first_saint_books.load) and the family is exactly master + english route,
with no routes and no render locales. Any other family is left alone, so the caller's
pin check still rejects it.
"""
from pathlib import Path


def expected_family(master):
    return {'master': master, 'english': '/' + master[:-5], 'routes': {}, 'renderLocales': []}


def remove_english_first_families(root, mirrors):
    from qa.english_first_saint_books import load
    approved = load(Path(root))
    for family in list(mirrors):
        value = mirrors[family]
        master = value.get('master') if isinstance(value, dict) else None
        if master in approved and family == master[:-5] + '-master' and value == expected_family(master):
            del mirrors[family]
