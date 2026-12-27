"""A picture for a finished page that has none: the last part of its head, put in after the seals.

Every page has a picture (rule of the owner). Most translated pages are sealed by hashes together with their catalogs, so a
picture cannot simply be written into them. page_repairs.apply() puts it into the finished page, and page_repairs.restore()
takes exactly this figure off again before a seal is compared.

The English pages have theirs in src/pages, with the same mark; page_repairs.sealed_english() takes it off for their seals.
The mark also tells scripts/apply_seo_tags.py that this picture does not make the page an article.

Which picture stands on which page: "pages" in locales/guide-pictures.json. Its words are messages that are published in the
language of the page already, so nothing here is a new translation.
"""
from html import escape
from pathlib import Path
import re

from i18n.catalog import read_json

RECORD = 'locales/guide-pictures.json'
FIGURE = re.compile(r'<figure class="hero-figure" data-page-picture>(?:(?!</figure>)[\s\S])*</figure>\n?')
HEAD = re.compile(r'<main\b[\s\S]*?<section\b[^>]*\bclass="hero(?: [^"]*)?"[^>]*>(?:(?!</section>)[\s\S])*?(?=[ \t]*</section>)')


def say(root, lang, message):
    catalog = read_json(Path(root) / f'locales/{lang}/{message[0]}')
    return escape(catalog.get('copy', catalog)[message[1]], quote=True)


def take(text):
    """The page without the picture that add() gave it."""
    if isinstance(text, bytes):
        return FIGURE.sub('', text.decode('utf-8')).encode('utf-8') if b'data-page-picture' in text else text
    return FIGURE.sub('', text) if 'data-page-picture' in text else text


def add(root, lang, name, text):
    record = read_json(Path(root) / RECORD)
    text, key = take(text), record['pages'].get(name)
    if key is None:
        return text
    head = HEAD.search(text)
    if not head or 'hero-figure' in head[0]:
        raise ValueError(f'{name}: its head has no place for the picture of {RECORD}, or a picture already')
    picture = record['pictures'][key]
    shape = picture['width'] / picture['height']  # The classes of scripts/build-pages.mjs.
    shape = ' class="is-portrait"' if shape < .9 else ' class="is-square-ish"' if shape <= 1.3 else ''
    figure = (f'<figure class="hero-figure" data-page-picture><img src="{picture["src"]}" alt="{say(root, lang, picture["alt"])}" '
              f'width="{picture["width"]}" height="{picture["height"]}" loading="eager" decoding="async"{shape} />'
              f'<figcaption>{say(root, lang, picture["caption"])}</figcaption></figure>\n')
    return text[:head.end()] + figure + text[head.end():]
