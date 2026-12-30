"""Visible, locale-side disclosures for dated Saint of the Day entries."""
from datetime import date

from bs4 import NavigableString

from i18n.catalog import read_json

FAMILY = 'saint-of-the-day-master'
MARKER = 'data-saint-review'
MODEL_REVIEW = {
    'model-translated-independent-model-review-passed-not-native-reviewed',
    'agent-translated-independent-model-review-passed-not-native-certified',
}
ENGLISH_DATES = frozenset(date(2026, 12, day).isoformat() for day in range(15, 32)) | frozenset(
    date(2027, 1, day).isoformat() for day in range(1, 32)) | frozenset(
    date(2027, 2, day).isoformat() for day in range(1, 29)) | frozenset(
    date(2027, 3, day).isoformat() for day in range(1, 32)) | frozenset(
    date(2027, 4, day).isoformat() for day in range(1, 31)) | frozenset(
    date(2027, 5, day).isoformat() for day in range(1, 32))  # January to May 2027: AR and DE stay labeled English (Dec 26 rule)


def _prose(value):
    # A plate monogram is presentation, not evidence of translated prose.
    if isinstance(value, dict):
        return {key: item for key, item in value.items() if key != 'monogram'}
    return value


def label_key(day, entry, english, localized, lang):
    if lang == 'en' or entry.get('translationStatus') not in MODEL_REVIEW:
        return None
    if _prose(localized) != _prose(english):
        return 'translationUnderReview'
    # Joey's Dec 9 ruling is specific to these packs. Identical text alone
    # does not authorize English on an arbitrary locale or publication date.
    if lang in {'ar', 'de'} and day in ENGLISH_DATES:
        return 'shownInEnglish'
    return None


def _labels(root, lang):
    """The two labels in the language of the page."""
    labels = read_json(root / f'locales/{lang}/saint-review-labels.json')
    if set(labels) != {'translationUnderReview', 'shownInEnglish'} or any(
        not isinstance(value, str) or not value or value != value.strip() or '<' in value
        for value in labels.values()
    ):
        raise ValueError(f'Invalid Saint of the Day review-label catalog: {lang}')
    return labels


# Languages whose two labels wait for a native reviewer: their catalog holds the English words.
ENGLISH_LABELS = {'ar', 'de'}


def _attrs(key, lang):
    attrs = {MARKER: key, 'class': ['news-meta']}
    if lang in ENGLISH_LABELS:
        attrs.update(lang='en', dir='ltr')
    return attrs


def _append(soup, container, key, lang, labels):
    node = soup.new_tag('p', attrs=_attrs(key, lang))
    node.string = labels[key]
    container.append(node)
    return node


# Editorial prose keys whose text is English when an entry falls back to English.
ENGLISH_PROSE_KEYS = frozenset(
    ('heading', 'calendar', 'name', 'story', 'provenance', 'infoCta', 'sourceLabel')
)

# Archive rows carry no data-saint-key attributes; these selectors name the same
# prose elements in archive markup. The review label is excluded explicitly.
ARCHIVE_PROSE_SELECTORS = (
    'p.news-lead-kicker span.news-meta',
    'h3.news-lead-title',
    'p.news-lead-summary',
    'p.news-meta',
    'a.news-lead-cta',
)


def _stamp(container, selectors, prose_keys):
    stamped = []
    for el in container.select(','.join(selectors)):
        key = el.get('data-saint-key')
        if prose_keys is not None and key not in prose_keys:
            continue
        if el.has_attr(MARKER):
            continue
        el['lang'] = 'en'
        el['dir'] = 'ltr'
        stamped.append(el)
    return stamped


def stamp_english_fallback(container):
    return _stamp(container, ('[data-saint-key]',), ENGLISH_PROSE_KEYS)


def stamp_english_fallback_archive(article):
    return _stamp(article, ARCHIVE_PROSE_SELECTORS, None)


def _unstamp(container, selectors, prose_keys):
    for el in container.select(','.join(selectors)):
        key = el.get('data-saint-key')
        if prose_keys is not None and key not in prose_keys:
            continue
        if el.has_attr(MARKER):
            continue
        if el.get('lang') == 'en' and el.get('dir') == 'ltr':
            del el['lang']
            del el['dir']


HEADING = 'home.footer.saint-of-the-day'  # The name of this part, translated in every catalog.


def add_home_labels(root, soup, lang, copy):
    if lang == 'en':
        return
    entries = read_json(root / 'locales/saint-of-day.json')['entries']
    labels = _labels(root, lang)
    english_catalog = read_json(root / 'locales/en/home-copy.json')
    for card in soup.select('template[data-saint-date] > [data-saint-id][data-saint-date]'):
        day = card['data-saint-date']
        prefix = f'home.saintDay.{day}.'
        editorial_fields = ('heading', 'calendar', 'name', 'story', 'provenance', 'infoCta', 'sourceLabel')
        english = tuple(english_catalog[prefix + field] for field in editorial_fields)
        localized = tuple(copy[prefix + field] for field in editorial_fields)
        if key := label_key(day, entries[day], english, localized, lang):
            _append(soup, card, key, lang, labels)
            if key == 'shownInEnglish':
                stamp_english_fallback(card)
                # The texts of the day are English, the name of the part is not.
                heading = card.select_one('[data-saint-key="heading"]')
                if heading.name == 'h2':
                    heading.string = copy[HEADING]
                    del heading['lang'], heading['dir']


def _archive_slots(root, soup, lang):
    if lang == 'en':
        return []
    rows = read_json(root / 'locales/saint-day-archive.json')['entries']
    result = []
    for row in rows:
        if 'copy' not in row:
            continue  # older locked archive entries carry no review metadata
        day = row['date']
        # A plate monogram is presentation, not evidence of translated prose.
        english = {field: row['copy']['en'][field] for field in ENGLISH_PROSE_KEYS}
        localized = {field: row['copy'][lang][field] for field in ENGLISH_PROSE_KEYS}
        key = label_key(day, row['entry'], english, localized, lang)
        if key:
            slots = soup.select(f'main article[id="saint-day-{day}"]')
            if len(slots) != 1:
                raise ValueError(f'Saint review archive row missing or duplicated: {lang} {day}')
            result.append((day, slots[0], key))
    return result


def add_archive_labels(root, soup, lang):
    labels = _labels(root, lang)
    for _, article, key in _archive_slots(root, soup, lang):
        _append(soup, article, key, lang, labels)
        if key == 'shownInEnglish':
            stamp_english_fallback_archive(article)


def normalize_archive_labels(soup, context):
    if context['family'] != FAMILY or context['lang'] == 'en' or 'root' not in context:
        raise ValueError('Saint review normalizer is restricted to locale archive pages')
    root, lang = context['root'], context['lang']
    labels = _labels(root, lang)
    slots = _archive_slots(root, soup, lang)
    original = soup.select(f'[{MARKER}]')
    if len(original) != len(slots):
        raise ValueError(f'Saint review archive label count differs: {lang}')
    for day, article, key in slots:
        nodes = article.find_all(attrs={MARKER: True}, recursive=False)
        last = article.find_all(recursive=False)[-1]
        if len(nodes) != 1 or nodes[0] is not last:
            raise ValueError(f'Saint review archive label location differs: {lang} {day}')
        node = nodes[0]
        if node.name != 'p' or node.attrs != _attrs(key, lang) or len(node.contents) != 1 or (
            type(node.contents[0]) is not NavigableString or node.string != labels[key]
        ):
            raise ValueError(f'Saint review archive label differs: {lang} {day}')
        node.decompose()
    for day, article, key in slots:
        if key == 'shownInEnglish':
            _unstamp(article, ARCHIVE_PROSE_SELECTORS, None)
    return soup
