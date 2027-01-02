"""Generate keyed-master bindings + English copy for a page family from its English master HTML.

Usage: python3 scripts/i18n/make_bindings.py <master.html> <family> <prefix>
Writes locales/en/<family>-bindings.json and locales/en/<family>-copy.json.
Format matches scripts/i18n/keyed_master.py (selector, source, kind, nodeIndex | attribute).
"""
import hashlib, json, re, subprocess, sys
from pathlib import Path
from bs4 import BeautifulSoup, NavigableString, Comment

ROOT = Path(__file__).resolve().parents[2]
# Both invocation contexts resolve the i18n package (keyed_master imports
# i18n.catalog itself): package import and `python3 scripts/i18n/make_bindings.py`.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
ATTRS = ('alt', 'aria-label', 'title', 'placeholder')
META = ('description', 'og:title', 'og:description', 'og:image:alt', 'twitter:title', 'twitter:description')


def slug(text, n=60):
    s = re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')
    return s[:n].strip('-') or 'text'


def selector(node):
    parts = []
    while node is not None and node.name != '[document]':
        if node.get('id'):
            parts.append('#' + node['id'])
            break
        siblings = [s for s in node.parent.find_all(node.name, recursive=False)] if node.parent else [node]
        parts.append(f'{node.name}:nth-of-type({next(i for i, s in enumerate(siblings) if s is node) + 1})')
        node = node.parent
    return ' > '.join(reversed(parts))


def area(node, current):
    for p in node.parents:
        if p.name in ('header', 'footer'):
            return p.name
        if p.name == 'head':
            return 'metadata'
    return current


def build(master, family, prefix):
    raw = (ROOT / master).read_bytes()
    from i18n.home_order import restore as _home_order  # bindings describe the old order of the homepage
    raw = _home_order(master, raw)
    from i18n.daily_prayer_link import strip as _dpl_strip  # finite reviewed link delta, EN only
    raw = _dpl_strip(master, raw)
    from i18n.store_nav import strip as _store_strip  # finite EN-only shared-nav Store link; pins stay on pre-link bytes
    raw = _store_strip(raw)
    from i18n.annaya_mass_dated import strip as _am_strip  # finite reviewed Mass-times delta, EN only
    raw = _am_strip(master, raw)
    from i18n.how_we_source_home import strip as _hws_strip
    raw = _hws_strip(master, raw)
    from i18n.taratil_section import strip as _tar_strip  # EN-only taratil section is not a locale message
    raw = _tar_strip(master, raw)
    from i18n.angel_library_section import strip as _angel_strip  # EN-only card and link of the angel prayers
    raw = _angel_strip(master, raw)
    from i18n.prayer_valley_section import strip as library_before_valley
    raw = library_before_valley(ROOT, master, raw)
    # Scrum boundary ruling (2026-10-23): the marked generated locale-nav is
    # composition, not authored master. Pin STRIPPED bytes so this producer and
    # catalog.validate_mirror_capabilities share one narrow strip semantics.
    # Refuse malformed (unpaired) generator markers instead of pinning them.
    from i18n.keyed_master import strip_generated_locale_nav
    raw = strip_generated_locale_nav(raw)
    if b'i18n-locale-nav:start' in raw or b'i18n-locale-nav:end' in raw:
        raise ValueError(f'{master}: malformed generated locale-nav markers')
    soup = BeautifulSoup(raw, 'html.parser')
    bindings, messages, taken = [], {}, {}

    def key_for(source, kind_area, base):
        k = f'{prefix}.{kind_area}.{slug(base or source)}'
        if k in messages and messages[k] != source:
            i = 2
            while f'{k}-{i}' in messages and messages[f'{k}-{i}'] != source: i += 1
            k = f'{k}-{i}'
        messages[k] = source
        return k

    # head: title, meta
    if soup.title and soup.title.string:
        src = ' '.join(soup.title.string.split())
        bindings.append(dict(key=key_for(src, 'metadata', 'title ' + src), selector=selector(soup.title), source=src, kind='text', nodeIndex=0))
    for m in soup.select('meta[name],meta[property]'):
        name = m.get('name') or m.get('property')
        if name in META and m.get('content'):
            bindings.append(dict(key=key_for(m['content'], 'metadata', name + ' ' + m['content']), selector=selector(m), source=m['content'], kind='attribute', attribute='content'))
    current = 'body'
    for el in soup.body.descendants:
        if getattr(el, 'name', None) in ('h1', 'h2'):
            current = slug(el.get_text(' ', strip=True), 24)
        if getattr(el, 'attrs', None):
            for a in ATTRS:
                if el.get(a) and isinstance(el[a], str) and re.search(r'[A-Za-z]{2}', el[a]):
                    area_ = 'accessibility' if a in ('aria-label', 'alt') else area(el, current)
                    bindings.append(dict(key=key_for(' '.join(el[a].split()), area_, el[a]), selector=selector(el), source=' '.join(el[a].split()), kind='attribute', attribute=a))
        if isinstance(el, NavigableString) and not isinstance(el, Comment):
            if el.parent.name in ('script', 'style') or not el.strip():
                continue
            src = ' '.join(str(el).split())
            node = el.parent
            idx = next(i for i, c in enumerate(node.contents) if c is el)
            a_ = area(node, current)
            bindings.append(dict(key=key_for(src, a_, src), selector=selector(node), source=src, kind='text', nodeIndex=idx))
    # drop dupes of same key+selector
    out = {'version': 1, 'master': master, 'masterSha256': hashlib.sha256(raw).hexdigest(),
           'sourceRevision': subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip(),
           'bindings': bindings, 'messages': messages}
    return out, messages


if __name__ == '__main__':
    master, family, prefix = sys.argv[1:4]
    contract, messages = build(master, family, prefix)
    (ROOT / f'locales/en/{family}-bindings.json').write_text(json.dumps(contract, ensure_ascii=False, indent=2) + '\n')
    (ROOT / f'locales/en/{family}-copy.json').write_text(json.dumps(messages, ensure_ascii=False, indent=2) + '\n')
    print(family, len(contract['bindings']), 'bindings', len(messages), 'messages')
