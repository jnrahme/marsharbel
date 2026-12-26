"""Finite MB16 home title/H1 delta, same immutable base pins.

Literal reviewed replacements only: the home <title>/og/twitter/JSON-LD name
and the hero H1 lead with 'Mar Charbel' (Joey, 2026-12-03). No general HTML
stripping and no replacement of historical master hashes.
"""
import json
from pathlib import Path

MODULE = 'scripts/i18n/mb16_title_home.py'
RECORD = 'locales/mb16-title-home.json'
OLD_TITLE = 'Saint Charbel Makhlouf: Life, Miracles, Prayers & Novena'
NEW_TITLE = 'Mar Charbel (Saint Charbel): Prayers, Novena & Daily Rosary'
OLD_H1 = '<h1 class="reveal">Saint Charbel Makhlouf</h1>'
NEW_H1 = '<h1 class="reveal">Mar Charbel (Saint Charbel Makhlouf)</h1>'
# Joey, 2026-12-05 (approval D-HOME-META-20261205): EN home meta/og/twitter description
# and the "Died" key fact (CBCEW hemiplegia wording, D-HEMIPLEGIA-20261205). Literal
# replacements only. The JSON-LD description line is a different byte pattern and is untouched.
OLD_DESC = 'content="Saint Charbel Makhlouf (1828-1898): his life, the miracles reported, the prayers and novena, Annaya and the hermitage, and every guide on this independent site."'
NEW_DESC = 'content="Mar Charbel (Saint Charbel, St Charbel Makhlouf), hermit of Annaya: prayers, the 9-day novena, daily prayer, and guides to his life and tomb."'
OLD_DIED = 'December 24, 1898. He was struck ill while celebrating Mass on December 16 and died eight days later (Vatican). See'
NEW_DIED = "December 24, 1898. He was struck with hemiplegia while celebrating Mass on December 16 and died eight days later (Catholic Bishops' Conference of England and Wales). See"
# Joey 2026-12-06 14:34 yes #2 (homepage title/intro), CMO copy relayed by Main 19:41: Start Here
# heading and paragraph. Literal replacements, EN only.
OLD_H2 = '<h2 id="start-here-heading">Start Here: Who Was Saint Charbel?</h2>'
NEW_H2 = '<h2 id="start-here-heading">Start Here: Who Was Mar Charbel (Saint Charbel)?</h2>'
OLD_P = '<p>Saint Charbel Makhlouf (1828-1898) was a Lebanese Maronite monk and hermit. He lived the last 23 years of his life in a hermitage near Annaya and died on December 24, 1898. Pope Paul VI canonized him on October 9, 1977. His feast is July 24, and people pray to him for healing.</p>'
NEW_P = '<p>Mar Charbel, also written Saint Charbel or St Charbel (Charbel Makhlouf, 1828-1898), was a Lebanese Maronite monk and hermit. He was born on May 8, 1828 in Bkaakafra, lived his last 23 years in a hermitage near Annaya, and died on December 24, 1898. Pope Paul VI canonized him on October 9, 1977. His feast is July 24, and people pray to him for healing.</p>'
EDITS = ((OLD_TITLE, NEW_TITLE, 4), (OLD_H1, NEW_H1, 1), (OLD_DESC, NEW_DESC, 3), (OLD_DIED, NEW_DIED, 1), (OLD_H2, NEW_H2, 1), (OLD_P, NEW_P, 1))


def derive(original):
    """Apply the exact reviewed title/H1 replacements to base bytes."""
    for before, after, count in EDITS:
        if original.count(before.encode()) != count:
            raise ValueError('MB16 title: old occurrence drift')
        original = original.replace(before.encode(), after.encode())
    return original


def has_old(raw):
    return all(raw.count(before.encode()) == count for before, _, count in EDITS)


def strip_edits(candidate):
    """Undo the reviewed replacements; pass through bytes that never took them."""
    saw_new = any(candidate.count(after.encode()) for _, after, _ in EDITS)
    if not saw_new:
        return candidate
    for before, after, count in EDITS:
        if candidate.count(after.encode()) != count:
            raise ValueError('MB16 title: new occurrence drift')
        candidate = candidate.replace(after.encode(), before.encode())
    return candidate


def took(raw):
    """True only when the tree carries the complete reviewed replacement set."""
    saw = [raw.count(after.encode()) for _, after, _ in EDITS]
    if saw == [0] * len(EDITS):
        return False
    if saw == [count for _, _, count in EDITS]:
        return True
    raise ValueError('MB16 title: new occurrence drift')


def verify_delta(original, candidate):
    if candidate != original and candidate != derive(original):
        raise ValueError('MB16 title: bytes outside fixed title/H1 delta')
    return original


def preimage(root, path, current):
    if path != 'index.html':
        return current
    root = Path(root)
    record = root / RECORD
    if not record.exists() and not record.is_symlink():
        return current
    from i18n import mb16_home_continuation as home
    from i18n.seo_continuations import require_regular_inputs
    inputs = [MODULE, RECORD, home.MODULE, home.RECORD, path]
    require_regular_inputs(root, inputs)
    data = json.loads(record.read_bytes())
    if set(data) != {'base', 'paths'} or data['base'] != home.BASE or set(data['paths']) != {'index.html'}:
        raise ValueError('MB16 title: record scope drift')
    original = home.git(root, 'show', home.BASE + ':' + path)
    if home.sha(original) != data['paths'][path]:
        raise ValueError('MB16 title: original fixed-base pin differs')
    return verify_delta(original, strip_edits(current))
