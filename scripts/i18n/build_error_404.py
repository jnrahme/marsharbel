#!/usr/bin/env python3
"""Build the English error page from keyed copy; no runtime JS required.

Its ways on have the words of the menu (locales/en/home-copy.json), its languages those of the registry. Every address
starts at the root: the server shows this page under any address, however deep.
"""
import argparse
import html
import json
import sys
from pathlib import Path
from string import Template

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.catalog import published_home_locales

WAYS = (('prayer-library', '/prayer-library'), ('saint-charbel-novena', '/saint-charbel-novena'), ('saints', '/saints'),
        ('full-history', '/history'), ('children-s-books', '/stories'), ('visiting-annaya', '/visit-annaya'))


def render(root=ROOT):
    read = lambda name: json.loads((root / name).read_text(encoding='utf-8'))
    copy, menu, registry = read('locales/en/error-404.json'), read('locales/en/home-copy.json'), read('locales/registry.json')
    assert set(copy) == {'title', 'brand', 'heading', 'explanation', 'homeLink', 'imageAlt', 'ways', 'languages'}
    ways = [f'      <a href="{path}">{html.escape(menu["home.header." + key], quote=False)}</a>' for key, path in WAYS]
    languages = [f'      <a href="{language["home"]}" hreflang="{code}" lang="{code}" dir="{language["direction"]}">{html.escape(language["nativeName"])}</a>'
                 for code, language in registry['locales'].items() if code in published_home_locales(registry)]
    return Template((root / 'templates/errors/404.html').read_text(encoding='utf-8')).substitute(
        {key: html.escape(value, quote=True) for key, value in copy.items()}, wayLinks='\n'.join(ways), languageLinks='\n'.join(languages))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    rendered = render()
    output = ROOT / '404.html'
    if args.check:
        if not output.exists() or output.read_text(encoding='utf-8') != rendered:
            raise SystemExit('404.html differs from keyed English error catalog/template')
        print('404 catalog freshness passed')
    else:
        output.write_text(rendered, encoding='utf-8')
