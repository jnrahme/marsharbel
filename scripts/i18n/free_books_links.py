"""Finite EN-only free-books link admission (Telegram 144579100, plan 3.1 @11bcfda).

Exact-match only: the five approved href+anchor+placement tuples, each once, at one
fixed landmark. The strip restores original bytes for keyed-master pins; the wording
allowance subtracts exactly these five anchors and nothing else. No wildcards, no
catalog, hash or registry edits.
"""
import json
from collections import Counter
from pathlib import Path

MODULE = 'scripts/i18n/free_books_links.py'
RECORD = 'locales/en/free-books-links.json'
MARKER = 'data-free-books-link'

# Exact landmark (must occur exactly once) and the exact inserted line per page.
EDITS = {
    'saint-charbel-christmas-week.html': {
        'landmark': 'not a traditional novena.</p>\n</div>\n',
        'insert': '<p data-free-books-link><a style="text-decoration: underline" href="/charbel-story-v2">Read the Saint Charbel storybook with your children</a></p>\n',
    },
    'saint-charbel-novena.html': {
        'mode': 'before',
        'landmark': '<footer class="footer">',
        'insert': '<nav class="site-shell" aria-labelledby="free-books-novena-link" data-free-books-link><p><a id="free-books-novena-link" style="text-decoration: underline" href="/charbel-story-v2">Praying with children? Read the Saint Charbel storybook together</a></p></nav>\n',
    },
    'saint-charbel-oil.html': {
        'landmark': '22nd of the month</a> page.</p>\n      </div>\n',
        'insert': '      <p data-free-books-link><a style="text-decoration: underline" href="/charbel-story-v2">New to Saint Charbel? Read his story for children</a></p>\n',
    },
    'saint-charbel.html': {
        'landmark': '          <li><a href="./story">Story</a></li>\n',
        'insert': '          <li data-free-books-link><a href="./charbel-story-v2">Saint Charbel storybook, new illustrated edition</a></li>\n',
    },
    'charbel-story-v2.html': {
        'landmark': 'to talk about together.</p>\n</section>\n',
        'insert': '<p data-free-books-link><a style="text-decoration: underline" href="/story">Prefer the longer classic? Read the 27-page Classic Edition</a></p>\n',
    },
}


def record(root):
    return json.loads((Path(root) / RECORD).read_text(encoding='utf-8'))


def check_record_matches_module(root):
    rec = record(root)
    if set(rec['links']) != set(EDITS):
        raise ValueError('free-books links: record pages differ from module scope')
    for page, cfg in EDITS.items():
        entry = rec['links'][page]
        anchor = entry['anchor']
        if 'href="' + entry['href'] + '"' not in cfg['insert'] or '>' + anchor + '</a>' not in cfg['insert']:
            raise ValueError('free-books links: record anchor/href drift for ' + page)
    return True


def strip(path, raw):
    """Remove the exact admitted link bytes; pass through anything else unchanged."""
    from i18n.christmas_nine_days_calendar import restore
    raw = restore(path, raw)
    cfg = EDITS.get(path)
    if cfg is None:
        return raw
    text = raw.decode('utf-8') if isinstance(raw, bytes) else raw
    if MARKER not in text:
        return raw
    if text.count(MARKER) != 1 or text.count(cfg['insert']) != 1 or text.count(cfg['landmark']) != 1:
        raise ValueError('free-books links: noncanonical marker, occurrence or landmark on ' + path)
    joined = cfg['insert'] + cfg['landmark'] if cfg.get('mode') == 'before' else cfg['landmark'] + cfg['insert']
    restored = text.replace(joined, cfg['landmark'], 1)
    if MARKER in restored:
        raise ValueError('free-books links: strip incomplete on ' + path)
    return restored.encode('utf-8') if isinstance(raw, bytes) else restored


def apply(root):
    """Insert the five admitted links into the served EN pages, exactly once each."""
    check_record_matches_module(root)
    for page, cfg in EDITS.items():
        file = Path(root) / page
        text = file.read_text(encoding='utf-8')
        if MARKER in text:
            if text.count(cfg['insert']) != 1:
                raise ValueError('free-books links: duplicate or wrong insert on ' + page)
            continue
        if text.count(cfg['landmark']) != 1:
            raise ValueError('free-books links: landmark missing or ambiguous on ' + page)
        joined = cfg['insert'] + cfg['landmark'] if cfg.get('mode') == 'before' else cfg['landmark'] + cfg['insert']
        file.write_text(text.replace(cfg['landmark'], joined, 1), encoding='utf-8')


def wording(root, file):
    """Exact-match subtraction allowance: only the five admitted anchors, one occurrence each.

    Fails closed: the admitted page must carry the exact canonical insert, once, at
    its exact landmark, and the record must match the module tuples. A wrong href,
    moved or duplicated block, a drifted record or a marker outside scope is an
    error, never an allowance.
    """
    path = Path(root) / file
    cfg = EDITS.get(file)
    if cfg is None:
        if path.exists() and MARKER in path.read_text(encoding='utf-8'):
            raise ValueError('free-books links: marker outside admitted scope on ' + file)
        return Counter()
    if not path.exists():
        return Counter()
    text = path.read_text(encoding='utf-8')
    if MARKER not in text:
        return Counter()
    check_record_matches_module(root)
    strip(file, text)
    rec = record(root)['links'][file]
    return Counter({rec['anchor']: 1})
