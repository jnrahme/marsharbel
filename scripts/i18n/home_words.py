#!/usr/bin/env python3
"""The words of the homepage that are still English in another language.

python3 scripts/i18n/home_words.py list [language]      show them, with the English text and the place on the page
python3 scripts/i18n/home_words.py put <language> <file.json>   write {"message id": "translation"} into the catalog

A name in braces is a link: "See {place}Bekaa Kafra{/place}." Translate the words between the braces, keep the braces,
and move them to where the sentence of the language needs them. After put, build as docs/home-order.md says.
"""
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.home_order import SENTENCES, sentence  # noqa: E402

PLACES = {
    'home.start-here-who-was-saint.face': 'Meet him: the best-known portrait',
    'home.start-here-who-was-saint.': 'Meet him',
    'home.why-people-pray-to-saint.': 'Why people pray to him',
    'home.monthly-prayer.prepare-text': 'The candle, opened: how to prepare for the 22nd',
    'home.everything-on-this-site.': 'Library: Everything on This Site (picture cards and their links)',
    'home.key-facts.': 'Library: fold Key Facts',
    'home.his-life-in-brief.': 'Library: fold His Life in Brief',
    'home.frequently-asked-questio.': 'Library: fold Questions',
    'home.sources.marsharbel-com': 'Library: the open sentence that the site is independent',
    'home.sources.': 'Library: fold Sources',
    'home.accessibility.the-traditional-hooded-portrait': 'Library: medal card, picture description',
}
# The Chinese words of these messages were made from an older English text. This is how the older words begin.
OLDER = {'zh-Hans': {
    'home.start-here-who-was-saint.start-here-who-was-saint-charbel': '从这里开始：圣夏尔贝勒是谁？',
    'home.start-here-who-was-saint.saint-charbel-makhlouf-1828-1898-was-a-lebanese-maronite-mon': '他生命的最后23年住在安纳亚附近的隐修院，于1898年',
    'home.key-facts.died-text': '举行弥撒时病倒'}}


def catalog(lang):
    return ROOT / f'locales/{lang}/home-copy.json'


def read(lang):
    return json.loads(catalog(lang).read_text(encoding='utf-8'))


def place(key):
    return next((words for start, words in PLACES.items() if key.startswith(start)), None)


def needed(lang):
    english, local = read('en'), read(lang)
    old = OLDER.get(lang, {})
    return [key for key, text in english.items() if place(key) and re.search('[A-Za-z]', text)
            and (local[key] == text or key in old and old[key] in local[key])]


def put(lang, words):
    english, local = read('en'), read(lang)
    links = {key: names for key, names in SENTENCES.values()}
    for key, text in words.items():
        if key not in english or not place(key):
            raise SystemExit(f'Unknown message: {key}')
        if not text.strip() or '<' in text or set(re.findall(r'\{/?[A-Za-z]+\}', text)) != set(re.findall(r'\{/?[A-Za-z]+\}', english[key])):
            raise SystemExit(f'{key}: the names in braces have to be those of the English text')
        if key in links:
            sentence(text, links[key])
        local[key] = text
    catalog(lang).write_text(json.dumps(local, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'{lang}: {len(words)} messages written, {len(needed(lang))} still to do.')


def main():
    if len(sys.argv) == 4 and sys.argv[1] == 'put':
        return put(sys.argv[2], json.loads(Path(sys.argv[3]).read_text(encoding='utf-8')))
    if len(sys.argv) in (2, 3) and sys.argv[1] == 'list':
        english = read('en')
        langs = sys.argv[2:] or [p.parent.name for p in sorted((ROOT / 'locales').glob('*/home-copy.json')) if p.parent.name != 'en']
        open_in = {}
        for lang in langs:
            for key in needed(lang):
                open_in.setdefault(key, []).append(lang)
        return print(json.dumps([{'id': key, 'english': english[key], 'where': place(key), 'languages': open_in[key]}
                                 for key in english if key in open_in], ensure_ascii=False, indent=1))
    raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
