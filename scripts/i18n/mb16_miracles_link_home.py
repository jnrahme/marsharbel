"""Finite MB16 home /miracles trailing-slash delta, same immutable base pins.

Literal reviewed replacement only: the EN home "Explore Miracles" button links
to ./miracles/ (QA baseline 2026-12-05, D8: /miracles 301s to /miracles/).
No general HTML stripping and no replacement of historical master hashes.
"""

MODULE = 'scripts/i18n/mb16_miracles_link_home.py'
# QA sweep D8 (2026-12-05 baseline): internal /miracles links 301 to /miracles/.
# Literal replacement, EN home only, link target only (no visible text change).
OLD_LINK = '<a class="btn subtle" href="./miracles">Explore Miracles</a>'
NEW_LINK = '<a class="btn subtle" href="./miracles/">Explore Miracles</a>'
EDITS = ((OLD_LINK, NEW_LINK, 1),)


def derive(original):
    """Apply the exact reviewed link replacement to base bytes."""
    for before, after, count in EDITS:
        if original.count(before.encode()) != count:
            raise ValueError('MB16 miracles-link: old occurrence drift')
        original = original.replace(before.encode(), after.encode())
    return original


def strip_edits(candidate):
    """Undo the reviewed replacement; pass through bytes that never took it."""
    saw_new = any(candidate.count(after.encode()) for _, after, _ in EDITS)
    if not saw_new:
        return candidate
    for before, after, count in EDITS:
        if candidate.count(after.encode()) != count:
            raise ValueError('MB16 miracles-link: new occurrence drift')
        candidate = candidate.replace(after.encode(), before.encode())
    return candidate


def took(raw):
    """True only when the tree carries the complete reviewed replacement set."""
    saw = [raw.count(after.encode()) for _, after, _ in EDITS]
    if saw == [0] * len(EDITS):
        return False
    return saw == [count for _, _, count in EDITS]
