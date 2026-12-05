"""Finite English-first registry additions, not a publication waiver.

Removes a pageMirrors family from the registry pre-image only when its master is on an
exact approved list (locales/english-first-saint-books.json, validated by
qa.english_first_saint_books.load, or locales/english-first-en-ar.json, validated by
qa.english_first_en_ar.load) and the family is exactly master + english route,
with no routes and no render locales. An EN+AR family may also carry discoveryRoutes
for en and x-default only, both pointing at the english route. Any other family is
left alone, so the callers pin check still rejects it.
"""
from pathlib import Path


def expected_family(master):
    return {'master': master, 'english': '/' + master[:-5], 'routes': {}, 'renderLocales': []}


def expected_en_ar_family(master):
    route = "/" + master[:-5]
    return {"master": master, "english": route, "routes": {}, "renderLocales": [],
            "discoveryRoutes": {"en": route, "x-default": route}}


def remove_english_first_families(root, mirrors):
    from qa.english_first_saint_books import load
    from qa.english_first_en_ar import load as load_en_ar
    approved = load(Path(root))
    approved_en_ar = load_en_ar(Path(root))
    for family in list(mirrors):
        value = mirrors[family]
        master = value.get('master') if isinstance(value, dict) else None
        if master in approved and family == master[:-5] + '-master' and value == expected_family(master):
            del mirrors[family]
        elif master in approved_en_ar and family == master[:-5] + "-master" and value == expected_en_ar_family(master):
            del mirrors[family]
