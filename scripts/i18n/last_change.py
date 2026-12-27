"""The date at the foot of the twelve homepages: the day on which the page last changed.

The build sets it, nobody writes it by hand. A page whose other words, links and markup are those of the
last commit keeps the date of that commit. A page that differs gets the day of the build (UTC), or of
SOURCE_DATE_EPOCH when that is set. A second build of the same page keeps the day of the first one, so
--check stays quiet after midnight. A copy without git has no committed page to compare, so it keeps the
date it was copied with: the clock never changes a date that is already there.
"""
from datetime import datetime, timezone
from html import escape
import os
import re
import subprocess

from i18n.catalog import read_json

MESSAGE = 'home.footer.last-change'
STAMP = re.compile(r'(<time data-last-change(?:="")? datetime=")([^"]*)(">)([^<]*)(</time>)')


def sentence(copy):
    """The closing sentence of the footer, with an empty place for the date."""
    before, after = copy[MESSAGE].split('{date}')
    return f'{escape(before, quote=False)}<time data-last-change datetime=""></time>{escape(after, quote=False)}'


def words(copy, day):
    """A date as the language writes it, from the month names of its catalog."""
    number = copy['home.date.first-day'] if day.day == 1 else str(day.day)
    values = {'day': number, 'month': copy[f'home.date.month-{day.month}'], 'year': str(day.year)}
    return re.sub(r'\{(day|month|year)\}', lambda m: values[m[1]], copy['home.date.format'])


def read(page):
    """The date on a page ('' if it has none) and the page without it."""
    found = STAMP.findall(page or '')
    if len(found) != 1:
        return '', None
    return found[0][1], STAMP.sub(r'\1\3\5', page)


def write(page, day, copy):
    label = escape(words(copy, datetime.strptime(day, '%Y-%m-%d')), quote=False)
    return STAMP.sub(lambda m: m[1] + day + m[3] + label + m[5], page)


def committed(root, path):
    result = subprocess.run(['git', '-C', str(root), 'show', f'HEAD:{path}'], capture_output=True)
    return result.stdout.decode() if result.returncode == 0 else None


def day_of(new, old, disk, today):
    """The date for a new page, from the committed page and the page on disk."""
    _, page = read(new)
    old_day, old_page = read(old)
    if old_day and old_page == page:
        return old_day
    disk_day, disk_page = read(disk)
    if old is None and disk_day:
        return disk_day
    if disk_day and disk_day != old_day and disk_page == page:
        return disk_day
    return today


def build_day():
    """The day a changed page gets: SOURCE_DATE_EPOCH where a build pins it, else today. Both in UTC."""
    epoch = os.environ.get('SOURCE_DATE_EPOCH')
    moment = datetime.fromtimestamp(int(epoch), timezone.utc) if epoch else datetime.now(timezone.utc)
    return moment.strftime('%Y-%m-%d')


def settle(root, registry, result, today=None):
    """Date every homepage of a finished build. This has to be the last step: it compares whole pages."""
    today = today or build_day()
    for lang, config in registry['locales'].items():
        if 'home' not in config:  # A language can be registered before it has a homepage.
            continue
        name = config['home'].lstrip('/') + 'index.html'
        path = root / name
        page = result.get(path)
        if page is None or not STAMP.search(page):
            continue
        disk = path.read_text(encoding='utf-8') if path.exists() else None
        day = day_of(page, committed(root, name), disk, today)
        result[path] = write(page, day, read_json(root / f'locales/{lang}/home-copy.json'))
    return result
