"""Corrected facts on the reviewed travel pages, in all their languages.

He died in the hermitage, not in the monastery. The reviewed pages said that he "lived, died, and lies entombed" in the
Monastery of Saint Maron. Paul VI names the place: "l'ermitage des Saints Pierre et Paul ... C'est là qu'il remet son âme
à Dieu la veille de Noël 1898" (homily of October 9, 1977, vatican.va). And the page of the Canadian eparchy that the
hermitage pages named as a source no longer opens; the page of his own Order tells the same. The hermitage stands in the
district of Jbeil, which belongs to Mount Lebanon, not to North Lebanon, as the monastery itself and our visit pages say.

Every pin and every record of these pages stays on the reviewed words. The words of today stand in
locales/<language>/travel-facts-copy.json:

  apply()  puts them on a page that was rendered from the pinned English page
  strip()  puts the reviewed words back, exactly, before a pin or a proof reads the page

annaya_mass_dated.strip calls strip(): each proof that takes the Mass times off takes this off as well.
"""
from functools import lru_cache
from html import escape
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
# Page family: its corrected messages. Each has the message of today, the reviewed message in <family>-copy.json, and the
# markup around both, once for every place where the message stands.
PLAIN = ('{}',)
ANSWER = ('<p>{}</p>', '"text": "{}"')  # on the page, and in the answers for search engines
FAMILIES = {
    'pilgrimage-master': (('pilgrimage.monastery', 'pilgrimage.the-heart-of-it-annaya.where-he-took-his-monastic-vows-in-1853-died-on-christmas-ev', PLAIN),),
    'annaya-master': (('visit.monastery', 'annaya.visiting-annaya.a-practical-pilgrim-s-guide-to-the-monastery-where-saint-cha', PLAIN),),
    'visit-annaya-zh-travel-master': (('visit.monastery', 'visit-annaya.visiting-annaya.a-practical-pilgrim-s-guide-to-the-monastery-where-saint-cha', PLAIN),),
    'saint-charbel-trail-travel-master': (('trail.monastery', 'travel.section2.text1c', PLAIN),),
    'saint-charbel-trail-zh-travel-master': (('trail.monastery', 'saint-charbel-trail.the-launch-july-20-2025.where-the-saint-lived-died-and-lies-entombed-the-ceremony-wa', PLAIN),),
    'saint-charbel-hermitage-travel-master': (
        ('hermitage.source', 'travel.sources.link2', PLAIN),
        ('hermitage.where', 'travel.faq.text1', ANSWER)),
    'saint-charbel-hermitage-zh-travel-master': (
        ('hermitage.source', 'saint-charbel-hermitage.sources.eparchy-of-st-maron-canada-saint-charbel-the-lamp-account-an', PLAIN),
        ('hermitage.where', 'saint-charbel-hermitage.frequently-asked-questio.above-the-monastery-of-saint-maron-at-annaya-in-the-jbeil-by', ANSWER)),
}
# A message that is a link changes its address with its words.
LINKS = {'hermitage.source': ('https://www.maronites.ca/maronites/maronite-saints/saint-charbel/',
                              'https://olm.org.lb/en/saints/1/%D8%A7%D9%84%D9%82%D8%AF%D9%8A%D8%B3-%D8%B4%D8%B1%D8%A8%D9%84')}
# On the reviewed English trail page this message runs over five lines.
LINES = {'saint-charbel-trail.html': (
    ', where the saint lived, died, and lies entombed. The ceremony was presided over by the',
    'President of the Lebanese Republic, General Joseph Aoun, and a "Kilometer Zero" monument was blessed by',
    'the Maronite Patriarch, Cardinal Mar Bechara Boutros al-Rai, alongside the Superior General of the Lebanese',
    'Maronite Order and the Superior of the monastery. The launch fell inside the Jubilee Year 2025,',
    '"Pilgrims of Hope."')}


def read(path):
    return json.loads((ROOT / path).read_text(encoding='utf-8'))


@lru_cache
def pages():
    """{file: ((reviewed markup, markup of today), ...)} as both stand in the HTML of each page."""
    registry, out, used = read('locales/registry.json')['pageMirrors'], {}, {}
    for family, messages in FAMILIES.items():
        files = {'en': registry[family]['master'], **{lang: route.lstrip('/') + '.html' for lang, route in registry[family]['routes'].items()}}
        for lang, file in files.items():
            today = read(f'locales/{lang}/travel-facts-copy.json')['copy']
            reviewed, pairs = read(f'locales/{lang}/{family}-copy.json'), []
            for key, old, markups in messages:
                used.setdefault(lang, (today, set()))[1].add(key)
                then = reviewed[old]
                if file in LINES:
                    if ' '.join(LINES[file]) != then:
                        raise ValueError('Travel facts: the reviewed lines differ from their catalog ' + file)
                    then = '\n          '.join(LINES[file])
                else:
                    then = escape(then, quote=False)
                now = escape(today[key], quote=False).replace('"', '&quot;' if lang == 'en' else '"')
                if key in LINKS:
                    link = '<a href="{}" ' + ('target="_blank" rel="noopener"' if lang == 'en' else 'rel="noopener" target="_blank"') + '>{}</a>'
                    then, now = link.format(LINKS[key][0], then), link.format(LINKS[key][1], now)
                if now.endswith("'"):  # l'ermitage, all'eremo: the reviewed page has a space before the linked word
                    then += ' '
                pairs += [(markup.format(then), markup.format(now)) for markup in markups]
            out[file] = tuple(pairs)
    for lang, (today, keys) in used.items():
        if set(today) != keys or not all(isinstance(value, str) and value.strip() for value in today.values()):
            raise ValueError('Travel facts: missing, empty or unused messages in ' + lang)
    return out


def swap(file, text, pairs):
    """Replace every first member by its second. Each has to stand on the page exactly once."""
    for old, new in pairs:
        if text.count(old) != 1 or new in text:
            raise ValueError(f'Travel facts: expected exactly one "{old[:80]}" in {file}')
        text = text.replace(old, new)
    return text


def apply(file, text):
    """A finished page with the words of today. Every other page passes unchanged."""
    return swap(file, text, pages().get(file, ()))


def strip(file, raw):
    """The same page with the reviewed words. Every other page, and a page that still has them, passes unchanged."""
    pairs = pages().get(file, ())
    text = raw.decode('utf-8') if isinstance(raw, (bytes, bytearray)) else raw
    if not any(today in text for _, today in pairs):
        return raw
    text = swap(file, text, [(today, then) for then, today in pairs])
    return text.encode('utf-8') if isinstance(raw, (bytes, bytearray)) else text
