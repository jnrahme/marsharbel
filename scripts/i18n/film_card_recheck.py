"""Exact inverse of the re-checked date on the English homepage film card.

VOX Lebanon's listing was checked again on December 29, 2026. The homepage pins
keep the earlier words, so every proof reads the page with the earlier date.
"""
OLD = b'Availability checked November 11.</span>'
NEW = b'Availability checked December 29.</span>'


def strip(path, raw):
    if isinstance(raw, str):
        return strip(path, raw.encode()).decode()
    if path != 'index.html' or NEW not in raw:
        return raw
    if raw.count(NEW) != 1 or OLD in raw:
        raise ValueError('Film card recheck: changed or duplicated date')
    return raw.replace(NEW, OLD)
