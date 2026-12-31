"""Exact EN and ES Dec 14 availability continuation; all original film pins still apply."""
import json
from pathlib import Path

PATH = 'charbel-film-premiere.html'
MARKER = b'data-film-availability-dec14'
EDITS = (
    (b'  <meta name="description" content="Charbel premiered October 9 in Beirut. Checked November 11: VOX lists Now Showing and sessions at City Centre Beirut; Cinemacity lists an October 22 release but no scheduled sessions." />\n',
     b'  <meta name="description" content="Charbel premiered in Beirut on October 9. Checked December 14: see VOX Lebanon and VOX UAE for current film listings. US screenings and streaming remain unconfirmed." />\n'),
    (b'  <meta property="og:description" content="Charbel premiered October 9 in Beirut. Checked November 11: VOX lists Now Showing and sessions at City Centre Beirut; Cinemacity lists an October 22 release but no scheduled sessions." />\n',
     b'  <meta property="og:description" content="Charbel premiered in Beirut on October 9. Checked December 14: see VOX Lebanon and VOX UAE for current film listings. US screenings and streaming remain unconfirmed." />\n'),
    (b'  <meta name="twitter:description" content="Charbel premiered October 9 in Beirut. Checked November 11: VOX lists Now Showing and sessions at City Centre Beirut; Cinemacity lists an October 22 release but no scheduled sessions." />\n',
     b'  <meta name="twitter:description" content="Charbel premiered in Beirut on October 9. Checked December 14: see VOX Lebanon and VOX UAE for current film listings. US screenings and streaming remain unconfirmed." />\n'),
    (b'  "description": "Charbel premiered October 9 in Beirut. Checked November 11: VOX lists Now Showing and sessions at City Centre Beirut; Cinemacity lists an October 22 release but no scheduled sessions.",\n',
     b'  "description": "Charbel premiered in Beirut on October 9. Checked December 14: see VOX Lebanon and VOX UAE for current film listings. US screenings and streaming remain unconfirmed.",\n'),
    (b'  "dateModified": "2026-11-11",\n',
     b'  "dateModified": "2026-12-31",\n'),
    (b'<span class="tag ok">October 9 premiere \xc2\xb7 Availability checked November 11, 2026</span>\n',
     b'<span class="tag ok">October 9 premiere \xc2\xb7 Cinema listings checked December 31, 2026</span>\n'),
    (b'<p>Charbel, the new feature film about <a href="/">Saint Charbel</a>, held its special premiere on October 9 at BlackBox in Beirut Media Zone, according to Nidaa al-Watan\'s October 10 report. The film is a joint NMPRO and MTV production, directed by Nadim Mehanna and written by Claudia Marshalian, with Jerry Ghazal playing the young Charbel and Father Roukoz El Hajj portraying him later in life. Cinemacity lists a runtime of 130 minutes.</p><p>Lebtalks reported that the October 9 launch was under President Joseph Aoun\'s patronage and would be broadcast on MTV, with a nationwide Lebanese theatrical rollout planned from October 22. Availability checked November 11, 2026: VOX Cinemas Lebanon lists Charbel as Now Showing, with a release date of October 21 and sessions at City Centre Beirut. Cinemacity Beirut lists an October 22 release date but shows no scheduled sessions in the checked listing. The October 9 special premiere and the public cinema release are separate milestones. Check the cinema\'s current sessions before making plans; a listing is not a seat guarantee.</p><p>An October 8 announcement scheduled a separate charity screening for October 12 at ABC Achrafieh in support of Anta Akhi. We have not verified a post-event report. International release dates, streaming distribution and any English-dubbed version remain unconfirmed; VOX lists the film with Arabic audio and English subtitles. <a href="https://www.lorientlejour.com/article/1550058/la-projection-du-film-charbel-au-profit-de-anta-akhi.html" rel="noopener" target="_blank">L\'Orient-Le Jour: October 12 charity screening for Anta Akhi (October 8, French)</a></p>\n<p><a href="https://www.nidaalwatan.com/article/401403" rel="noopener" target="_blank">Nidaa al-Watan: premiere report and interview with Nadim Mehanna (October 10, Arabic)</a><br/><a href="https://lebtalks.com/%D8%A8-%D8%A7%D9%84%D9%85%D8%AD%D9%84%D9%8A%D8%A7%D8%AA/%D8%A5%D8%B7%D9%84%D8%A7%D9%82-%D8%B6%D8%AE%D9%85-%D9%84%D9%81%D9%8A%D9%84%D9%85-%D8%B4%D8%B1%D8%A8%D9%84/" rel="noopener" target="_blank">Lebtalks: launch, patronage, MTV broadcast and planned Lebanese release (October 9, Arabic)</a><br/><a href="https://lbn.voxcinemas.com/movies/mar-charbel-movie-arabic" rel="noopener" target="_blank">VOX City Centre Beirut: release date and current sessions</a><br/><a href="https://www.cinemacitybeirut.com/movie-details/37/1" rel="noopener" target="_blank">Cinemacity Beirut: October 22 opening listing</a></p>\n',
     b'<p>Charbel, the new feature film about <a href="/">Saint Charbel</a>, held its special premiere on October 9 at BlackBox in Beirut Media Zone, according to Nidaa al-Watan\'s October 10 report. The film is a joint NMPRO and MTV production, directed by Nadim Mehanna and written by Claudia Marshalian, with Jerry Ghazal playing the young Charbel and Father Roukoz El Hajj portraying him later in life. Cinemacity lists a runtime of 130 minutes.</p><p>Lebtalks reported the October 9 special premiere and a planned Lebanese rollout from October 22. VOX Lebanon lists October 21 as its release date; Cinemacity Beirut lists October 22. These are historical dates, not current showtimes.</p><p data-film-availability-dec14>Checked December 31, 2026: the VOX Lebanon film page displayed City Centre Beirut showtimes. UAE sessions could not be confirmed. Check the official pages for the latest times before making plans. <a href="https://lbn.voxcinemas.com/movies/mar-charbel-movie-arabic">Check VOX Lebanon showtimes</a> \xc2\xb7 <a href="https://uae.voxcinemas.com/movies/mar-charbel-movie-arabic">Check the VOX UAE film listing</a></p><p>An October 8 announcement scheduled a separate charity screening for October 12 at ABC Achrafieh in support of Anta Akhi. We have not verified a post-event report. US screenings, streaming distribution and an English-dubbed version remain unconfirmed. VOX lists Arabic audio with English subtitles. <a href="https://www.lorientlejour.com/article/1550058/la-projection-du-film-charbel-au-profit-de-anta-akhi.html" rel="noopener" target="_blank">L\'Orient-Le Jour: October 12 charity screening for Anta Akhi (October 8, French)</a></p>\n<p><a href="https://www.nidaalwatan.com/article/401403" rel="noopener" target="_blank">Nidaa al-Watan: premiere report and interview with Nadim Mehanna (October 10, Arabic)</a><br/><a href="https://lebtalks.com/%D8%A8-%D8%A7%D9%84%D9%85%D8%AD%D9%84%D9%8A%D8%A7%D8%AA/%D8%A5%D8%B7%D9%84%D8%A7%D9%82-%D8%B6%D8%AE%D9%85-%D9%84%D9%81%D9%8A%D9%84%D9%85-%D8%B4%D8%B1%D8%A8%D9%84/" rel="noopener" target="_blank">Lebtalks: launch, patronage, MTV broadcast and planned Lebanese release (October 9, Arabic)</a><br/><a href="https://lbn.voxcinemas.com/movies/mar-charbel-movie-arabic" rel="noopener" target="_blank">VOX Lebanon: film listing and October release date</a><br/><a href="https://www.cinemacitybeirut.com/movie-details/37/1" rel="noopener" target="_blank">Cinemacity Beirut: October 22 opening listing</a></p>\n'),
)


CHRISTMAS_MARKER = b'data-christmas-week-film-premiere'
CHRISTMAS_LINK = b'<p data-christmas-week-film-premiere>For December 16 to 24, follow <a href="/saint-charbel-christmas-week">Saint Charbel\xe2\x80\x99s Christmas Week guide</a> for a day-by-day prayer guide.</p>\n'
CHRISTMAS_LANDMARK = b'</article>\n  <!-- i18n-navigation:start -->'


# The exact Dec 15 English SEO projection has its own narrow inverse. It
# reconstructs the Dec 14 projection before the availability checks below.
FILM_META_EDITS = (
    (b'  <title>Charbel Premieres in Beirut; Cinema Dates Differ - VOX October 21, Cinemacity October 22</title>\n',
     b'  <title>Charbel Film Premiere in Beirut: Dates and Cinema Listings</title>\n'),
    (b'  <meta name="description" content="Charbel premiered in Beirut on October 9. Checked December 14: see VOX Lebanon and VOX UAE for current film listings. US screenings and streaming remain unconfirmed." />\n',
     b'  <meta name="description" content="The Charbel film held its special premiere in Beirut on October 9. VOX and Cinemacity list different release dates; here is what each lists." />\n'),
    (b'  <meta property="og:title" content="Charbel Premieres in Beirut; Cinema Dates Differ - VOX October 21, Cinemacity October 22" />\n',
     b'  <meta property="og:title" content="Charbel Film Premiere in Beirut: Dates and Cinema Listings" />\n'),
    (b'  <meta property="og:description" content="Charbel premiered in Beirut on October 9. Checked December 14: see VOX Lebanon and VOX UAE for current film listings. US screenings and streaming remain unconfirmed." />\n',
     b'  <meta property="og:description" content="The Charbel film held its special premiere in Beirut on October 9. VOX and Cinemacity list different release dates; here is what each lists." />\n'),
    (b'  <meta name="twitter:title" content="Charbel Premieres in Beirut; Cinema Dates Differ - VOX October 21, Cinemacity October 22" />\n',
     b'  <meta name="twitter:title" content="Charbel Film Premiere in Beirut: Dates and Cinema Listings" />\n'),
    (b'  <meta name="twitter:description" content="Charbel premiered in Beirut on October 9. Checked December 14: see VOX Lebanon and VOX UAE for current film listings. US screenings and streaming remain unconfirmed." />\n',
     b'  <meta name="twitter:description" content="The Charbel film held its special premiere in Beirut on October 9. VOX and Cinemacity list different release dates; here is what each lists." />\n'),
    (b'  "name": "Charbel Premieres in Beirut; Cinema Dates Differ - VOX October 21, Cinemacity October 22",\n',
     b'  "name": "Charbel Film Premiere in Beirut: Dates and Cinema Listings",\n'),
    (b'  "description": "Charbel premiered in Beirut on October 9. Checked December 14: see VOX Lebanon and VOX UAE for current film listings. US screenings and streaming remain unconfirmed.",\n',
     b'  "description": "The Charbel film held its special premiere in Beirut on October 9. VOX and Cinemacity list different release dates; here is what each lists.",\n'),
    (b'        "name": "Charbel Premieres in Beirut; Cinema Dates Differ - VOX October 21, Cinemacity October 22",\n',
     b'        "name": "Charbel Film Premiere in Beirut: Release Dates and Cinema Listings",\n'),
    (b'    "headline": "Charbel Premieres in Beirut; Cinema Dates Differ - VOX October 21, Cinemacity October 22",\n',
     b'    "headline": "Charbel Film Premiere in Beirut: Release Dates and Cinema Listings",\n'),
    (b'<h1>Charbel Premieres in Beirut; Cinema Dates Differ - VOX October 21, Cinemacity October 22</h1>\n',
     b'<h1>Charbel Film Premiere in Beirut: Release Dates and Cinema Listings</h1>\n'),
)
FILM_META_SENTINELS = (b'Charbel Film Premiere in Beirut: Dates and Cinema Listings',b'Charbel Film Premiere in Beirut: Release Dates and Cinema Listings',b'The Charbel film held its special premiere in Beirut on October 9. VOX and Cinemacity list different release dates; here is what each lists.')


# Spanish carries the same Dec 14 facts. The keyed Spanish article and its pins
# stay as they were: the builder applies these edits, strip() takes them off.
ES_PATH = 'es/' + PATH


def _es_edits():
    locales = Path(__file__).resolve().parents[2] / 'locales/es'
    old = json.loads((locales / 'film-premiere-master-copy.json').read_text())
    new = json.loads((locales / 'film-availability-dec14-copy.json').read_text())['copy']
    release, date = old['premiere.release'], old['premiere.date']
    link = '<a href="https://{}.voxcinemas.com/movies/mar-charbel-movie-arabic">{}</a>'
    paragraphs = (f"<p>{new['history']}</p><p {MARKER.decode()}>{new['current']} "
                  f"{link.format('lbn', new['lebanon'])} · {link.format('uae', new['uae'])}</p>")
    pairs = [(f'<meta {attr} content="{release}" />', f'<meta {attr} content="{new["description"]}" />')
             for attr in ('name="description"', 'property="og:description"')]
    pairs += [
        (f'<span class="tag ok">{date}</span>', f'<span class="tag ok">{new["badge"]}</span>'),
        (f'<p>{release}</p>', paragraphs),
        ('Las fechas de estreno internacional, la distribución en streaming y cualquier versión doblada al inglés siguen sin confirmarse', new['unconfirmed']),
        (f'>{old["premiere.voxSource"]}</a>', f'>{new["historicalVox"]}</a>'),
    ]
    return [(before.encode(), after.encode()) for before, after in pairs]


def apply_es(raw):
    for old, new in _es_edits():
        if raw.count(old) != 1:
            raise ValueError('Film Dec 14 es: source wording moved')
        raw = raw.replace(old, new, 1)
    return raw


# Listings checked again on December 31, 2026, with no change. English and Spanish carry the date in the
# entries above. The other languages keep their keyed, pinned text: the build puts the new date in its
# place and strip() puts the earlier one back.
RECHECK = {
    'ar': ('11 تشرين الثاني 2026', '31 كانون الأول 2026'),
    'de': ('11. November 2026', '31. Dezember 2026'),
    'fr': ('11 novembre 2026', '31 décembre 2026'),
    'hi': ('11 नवंबर 2026', '31 दिसंबर 2026'),
    'it': ('l&#x27;11 novembre 2026', 'il 31 dicembre 2026'),
    'pl': ('11 listopada 2026', '31 grudnia 2026'),
    'pt': ('11 de novembro de 2026', '31 de dezembro de 2026'),
    'ru': ('11 ноября 2026 года', '31 декабря 2026 года'),
    'th': ('11 พฤศจิกายน 2026', '31 ธันวาคม 2026'),
    'zh-Hans': ('11月11日', '12月31日'),
}
# The Italian badge is written with a plain apostrophe, the other three places with an entity.
IT_BADGE = ("verificata l'11 novembre 2026</span>", 'verificata il 31 dicembre 2026</span>')


def apply_recheck(lang, page):
    """One rendered page, with the date of the latest check."""
    if lang not in RECHECK:
        return page
    old, new = RECHECK[lang]
    if lang == 'it':
        if page.count(IT_BADGE[0]) != 1:
            raise ValueError('Film recheck it: the badge wording moved')
        page = page.replace(*IT_BADGE)
    if page.count(old) != (3 if lang == 'it' else 4):
        raise ValueError(f'Film recheck {lang}: the earlier date moved')
    return page.replace(old, new)


def strip_recheck(lang, raw):
    old, new = RECHECK[lang]
    if new.encode() not in raw:
        return raw
    if raw.count(new.encode()) != 4:
        raise ValueError(f'Film recheck {lang}: edited or missing date')
    if lang == 'it':
        badge_old, badge_new = (text.encode() for text in IT_BADGE)
        if raw.count(badge_new) != 1:
            raise ValueError('Film recheck it: the badge wording moved')
        raw = raw.replace(badge_new, badge_old)
    return raw.replace(new.encode(), old.encode())


def strip(path, raw):
    if path == ES_PATH:
        if MARKER not in raw:
            return raw
        if raw.count(MARKER) != 1:
            raise ValueError('Film Dec 14: duplicate availability block')
        for old, new in _es_edits():
            if raw.count(new) != 1:
                raise ValueError('Film Dec 14: edited or missing availability projection')
            raw = raw.replace(new, old, 1)
        return raw
    lang, _, name = path.partition('/')
    if name == PATH and lang in RECHECK:
        return strip_recheck(lang, raw)
    if path != PATH:
        return raw
    if any(marker in raw for marker in FILM_META_SENTINELS):
        lines = raw.splitlines(keepends=True)
        substitutions = {updated: original for original, updated in FILM_META_EDITS}
        if any(lines.count(updated) != 1 for updated in substitutions):
            raise ValueError('Film Dec 15 SEO: noncanonical metadata field or occurrence')
        raw = b''.join(substitutions.get(line, line) for line in lines)
    if CHRISTMAS_MARKER in raw:
        expected = CHRISTMAS_LINK + CHRISTMAS_LANDMARK
        if raw.count(CHRISTMAS_MARKER) != 1 or raw.count(expected) != 1:
            raise ValueError('Film Christmas Week: noncanonical link, occurrence or placement')
        raw = raw.replace(expected, CHRISTMAS_LANDMARK, 1)
    if MARKER not in raw:
        return raw
    if raw.count(MARKER) != 1:
        raise ValueError('Film Dec 14: duplicate availability block')
    for old, new in EDITS:
        if raw.count(new) != 1:
            raise ValueError('Film Dec 14: edited or missing availability projection')
        raw = raw.replace(new, old, 1)
    return raw
