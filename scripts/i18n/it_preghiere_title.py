"""Exact inverse of the approved Italian prayers title for the pinned MB16 bytes."""
PATH = 'it/preghiere.html'
OLD = 'Preghiere a san Charbel | Raccolta cattolica'
NEW = 'Preghiera a san Charbel per la guarigione | Novena'
FRAMES = (
    '<title>{}</title>',
    '<meta content="{}" property="og:title"/>',
    '<meta content="{}" name="twitter:title"/>',
    '"@type": "WebPage", "name": "{}",',
)
EDITS = tuple((f.format(OLD).encode(), f.format(NEW).encode()) for f in FRAMES)


def strip(path, raw):
    if path != PATH:
        return raw
    counts = [raw.count(after) for _, after in EDITS]
    if not any(counts) and NEW.encode() not in raw:
        return raw
    if counts != [1] * len(EDITS) or raw.count(NEW.encode()) != len(EDITS):
        raise ValueError('Italian prayers title: missing, changed or duplicate reviewed title')
    for before, after in EDITS:
        raw = raw.replace(after, before)
    return raw
