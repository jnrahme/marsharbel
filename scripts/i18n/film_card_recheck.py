"""Use the film article's check date on each home card, keeping the old English pin."""
from datetime import date
from pathlib import Path
import re

from i18n.catalog import read_json

ROOT = Path(__file__).resolve().parents[2]
KEY = 'home.latest-news.premiere.homeDek'


def checked_on(root):
    """Read the dated English badge without depending on the machine's locale."""
    article = read_json(root / 'locales/en/film-availability-dec14-copy.json')['copy']
    months = read_json(root / 'locales/en/home-copy.json')
    match = re.search(r'(\w+) (\d{1,2}), (\d{4})$', article['badge'])
    if not match or match[0] not in article['current']:
        raise ValueError('Film: the badge and availability paragraph need the same check date')
    month, = [m for m in range(1, 13) if months[f'home.date.month-{m}'] == match[1]]
    return date(int(match[3]), month, int(match[2]))


def render(root, copy):
    if '{' not in copy[KEY]:  # an older English copy, as the old pins know it, has its date in the words
        return copy[KEY]
    checked = checked_on(root)
    return copy[KEY].format(day=checked.day, month=copy[f'home.date.month-{checked.month}'])


OLD = b'Availability checked November 11.</span>'


def strip(path, raw):
    if isinstance(raw, str):
        return strip(path, raw.encode()).decode()
    if path != 'index.html':
        return raw
    checked = checked_on(ROOT)
    month = read_json(ROOT / 'locales/en/home-copy.json')[f'home.date.month-{checked.month}']
    new = f'Availability checked {month} {checked.day}.</span>'.encode()
    if new not in raw:
        return raw
    if raw.count(new) != 1 or OLD in raw:
        raise ValueError('Film card recheck: changed or duplicated date')
    return raw.replace(new, OLD)
