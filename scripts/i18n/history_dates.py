"""The day of the ordination on the history page, in its eleven languages.

The reviewed history pages gave only the year, and 47 as his age at the hermitage. Every pin and every record of
them stays on those words. The words of today stand in locales/<language>/history-dates-copy.json:

  apply()  puts them on a page that was rendered from the pinned English page
  strip()  puts the reviewed words back, exactly, before a pin or a proof reads the page

Nothing is guessed: a page with one of the new sentences missing, changed or doubled is refused.
"""
from functools import lru_cache
from html import escape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
MODULE = 'scripts/i18n/history_dates.py'
LANGS = ('en', 'ar', 'fr', 'es', 'pt', 'it', 'de', 'pl', 'ru', 'hi', 'th')
FILES = (MODULE, *(f'locales/{lang}/history-dates-copy.json' for lang in LANGS))
# The message of today, the reviewed message in history-master-copy.json, and the markup around both.
MESSAGES = (
    ('history.ordination.day', 'history.section.1859-at-bkerke', '<td>{}</td>'),
    ('history.ordination.text', 'history.section.he-was-ordained-at-bkerke-the-seat-of-the', '<p>{}</p>'),
    ('history.ordination.who-gives-the-day', 'history.dates.1859-some-sources-give-july-23-but-the-vatican', '</strong> {}</li>'),
    ('history.hermitage.age', 'history.hermit.in-1875-at-47-he-received-permission-to-live', '<p>{}<a '),
)
# More corrected sentences of one language. Thai Catholics call the Patriarch "พระอัยกา", as our saints of the day do; the
# reviewed page called him a bishop. In Polish one hermit had a verb in the plural, and a walk stood in the wrong case.
MORE = {
    'pl': (
        ('history.hermitage.earlier-hermit', 'history.hermit.the-hermitage-had-been-built-as-a-monastery-in', '</a>{}</p>'),
        ('history.visit.walk', 'history.visit.annaya-is-in-the-jbeil-district-the-drive-from', '<p>{}')),
    'th': (
        ('history.death.patriarchate', 'history.death.according-to-mari-the-only-authenticated-document-in-the', '<p>{}</p>'),
        ('history.canonization.patriarch', 'history.cause.october-9-1977-paul-vi-st-peter-s-with', '<td>{}</td>')),
}
# One new line in the list of sources: the page of the Lebanese Maronite Order that gives the day. It follows the Dicastery.
SOURCE = 'history.sources.lebanese-maronite-order'
BEFORE_IT = 'history.section.dicastery-for-the-causes-of-saints-entry-for-the'
DICASTERY = 'https://www.causesanti.va/it/celebrazioni/canonizzazioni/1977/10/09.html'
ORDER = 'https://olm.org.lb/{}/saints/1/%D8%A7%D9%84%D9%82%D8%AF%D9%8A%D8%B3-%D8%B4%D8%B1%D8%A8%D9%84'
LATIN = re.compile(r'[A-Za-z][A-Za-z0-9]*(?:[ .:/\-][A-Za-z0-9]+)*')  # As page_mirror.py sets Latin names apart in Arabic.


def messages(lang):
    return MESSAGES + MORE.get(lang, ())


@lru_cache
def words(lang):
    """(today, reviewed): the messages of one language."""
    read = lambda name: json.loads((ROOT / f'locales/{lang}/{name}-copy.json').read_text(encoding='utf-8'))
    today, reviewed = read('history-dates')['copy'], read('history-master')
    if set(today) != {SOURCE, *(new for new, _, _ in messages(lang))} or not all(isinstance(t, str) and t.strip() for t in today.values()):
        raise ValueError(f'History dates: the messages of {lang} are not the expected ones')
    return today, reviewed


def edits(lang, source=False):
    """[(reviewed markup, markup of today)] for the page of one language, or for the source of the English page."""
    today, reviewed = words(lang)
    text = lambda message: escape(message, quote=False)
    if lang == 'ar':
        text = lambda message: LATIN.sub(lambda m: f'\u2068{m[0]}\u2069', escape(message, quote=False))
    new = (lambda key: '{{copy history-dates ' + key + '}}') if source else (lambda key: text(today[key]))
    pairs = [(markup.format(text(reviewed[old])), markup.format(new(key))) for key, old, markup in messages(lang)]
    row = '          <li><a href="{}" target="_blank" rel="noopener">{}</a></li>\n' if lang == 'en' else '<li><a href="{}" rel="noopener" target="_blank">{}</a></li>\n'
    line = row.format(DICASTERY, text(reviewed[BEFORE_IT]))
    return [*pairs, (line, line + row.format(ORDER.format('ar' if lang == 'ar' else 'en'), new(SOURCE)))]


@lru_cache
def every_edit():
    return [edits('en', source=True), *(edits(lang) for lang in LANGS)]


def swap(text, pairs):
    """Replace every first member by its second. Each has to stand on the page exactly once."""
    for old, new in pairs:
        if text.count(old) != 1:
            raise ValueError(f'History dates: expected exactly one "{old.strip()[:80]}"')
        text = text.replace(old, new)
    return text


def apply(lang, text):
    """A finished history page of one language, with the words of today."""
    # Partial locale builds can render pages outside the reviewed history family.
    if lang not in LANGS:
        return text
    return swap(text, edits(lang))


def verify_native(root, head, *pages):
    """Where a page has the words of today, this module and its messages have to be the committed ones."""
    if all(strip(page) == page for page in pages):
        return
    from i18n.mb16_home_continuation import git
    from i18n.seo_continuations import require_regular_inputs
    require_regular_inputs(root, FILES)
    for name in FILES:
        if (Path(root) / name).read_bytes() != git(root, 'show', f'{head}:{name}'):
            raise ValueError('History dates: proof input differs from native HEAD ' + name)


def strip(raw):
    """The same page with the reviewed words. Every other page, and a page that still has them, passes unchanged."""
    binary = isinstance(raw, (bytes, bytearray))
    text = raw.decode('utf-8') if binary else raw
    for pairs in every_edit():
        if any(new in text for _, new in pairs):
            text = swap(text, [(new, old) for old, new in pairs])
            return text.encode('utf-8') if binary else text
    return raw
