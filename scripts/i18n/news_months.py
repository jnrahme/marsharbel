"""Group dated news rows without reserializing the reviewed article markup."""
from datetime import date
from html import escape
from itertools import groupby
import re

from i18n.catalog import read_json


def label(month, copy):
    year, number = month.split('-')
    return f"{copy['home.date.month-' + str(int(number))]} {year}"


def group_cards(content, copy):
    rows, credits = content.split('        <details class="news-credits reveal">')
    cards = re.findall(r'          <li>.*?</li>', rows, re.S)
    if not cards or ''.join(rows.split()) != ''.join(''.join(cards).split()):
        raise ValueError('News: expected only list items before the credits')

    def month(card):
        stamp, = re.findall(r'<time datetime="([^"]+)">', card)
        return date.fromisoformat(stamp).isoformat()[:7]

    groups = []
    for key, items in groupby(sorted(cards, key=month, reverse=True), month):
        anchor = ' id="news-band-nov2026"' if key == '2026-11' else ''
        groups.extend([f'        <p class="news-band reveal"{anchor}>{escape(label(key, copy))}</p>',
                       '        <ul class="news-list">', *items, '        </ul>'])
    return '\n'.join([*groups, '        <details class="news-credits reveal">' + credits])


def before_split(root, raw):
    """Only the old Nov/Dec split is absent from the reviewed English fingerprint."""
    copy = read_json(root / 'locales/en/home-copy.json')
    start = f'        <p class="news-band reveal">{escape(label("2026-12", copy))}</p>\n'.encode()
    november = f'        <p class="news-band reveal" id="news-band-nov2026">{escape(label("2026-11", copy))}</p>\n'.encode()
    split = b'        </ul>\n' + november + b'        <ul class="news-list">\n'
    if raw.count(start) != 1 or raw.count(split) != 1:
        raise ValueError('News: expected one December and November group')
    return raw.replace(split, b'').replace(start, november)


def localize(root, lang, soup):
    copy = read_json(root / f'locales/{lang}/home-copy.json')
    for band in soup.select('.news-band'):
        rows = band.find_next_sibling('ul')
        month, = {node['datetime'][:7] for node in rows.select('time')}
        band.string = label(month, copy)
