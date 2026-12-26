"""One final runtime/control pass for generated international outputs."""
import re
from i18n.catalog import read_json

_HUB = re.compile(r'''(href\s*=\s*)(?P<q>["'])((?:\./|\.\./|/)?(?:[a-z]{2,3}(?:-[A-Za-z]{2,8})/)?miracles)(?P=q)''')

def _locked_html(root):
    """Pages whose reviewed bytes cannot change. Href fixes there would fail a pin."""
    locked = set()
    travel = read_json(root / 'locales/travel-equivalence.json')
    for group in travel['groups'].values():
        for variant in group['variants'].values():
            locked.add(variant['file'])
    from i18n.seo_continuations import ALLOWED_PATHS
    locked.update(ALLOWED_PATHS)
    # These pages keep the unsuffixed hub href. The set is literal because a
    # synthetic build deletes scoped travel groups before render, and reading
    # travel-equivalence alone would then rewrite the pinned header.
    locked.update({
        'visit-annaya.html',
        'es/annaya.html',
        'fr/annaya.html',
        'it/annaya.html',
        'pl/annaya.html',
        'pt/annaya.html',
        'ru/annaya.html',
        'qadisha-valley.html',
        'ru/qadisha-valley.html',
        'fr/vallee-qadisha.html',
        'es/valle-qadisha.html',
        'fr/monastere-qannoubine.html',
        'es/monasterio-qannoubine.html',
        'fr/monastere-qozhaya.html',
        'es/monasterio-qozhaya.html',
        'saint-charbel-feast-day.html',
        'zh-Hans/qadisha-valley.html',
        'zh-Hans/visit-annaya.html',
    })
    return locked

def canonical_miracles_hub(text):
    """Point miracles-hub anchors at the directory URL that answers 200."""
    return _HUB.sub(lambda m: m.group(1) + m.group('q') + m.group(3) + '/' + m.group('q'), text)

FEAST_ARTICLE_PAGES = {'pt/festa.html': ('/pt/festa', 'Inglês'), 'es/fiesta.html': ('/es/fiesta', 'Inglés')}
FEAST_ARTICLE_IMAGE = 'https://marsharbel.com/media/annaya/charbel-statue-mexico-city.webp'
FEAST_ENGLISH_URL = 'https://marsharbel.com/saint-charbel-feast-day'


def feast_article_pages(root, result):
    """Article head + English link for the pt/es feast-day pages.

    These two pages are generic-template topics, unlike the DE/AR exact
    mirrors, so they shipped the generic website head and a self-linking
    English nav anchor (the same-page resolver has no English variant in
    their families and falls back to the current page). Scope the fix to
    exactly these two outputs: og:type article, the Mexico City statue
    image for og:image/twitter:image, twitter:title/description copied
    verbatim from the existing localized og strings, and the English
    anchor pointed at the English feast page with hreflang="en". The shipped anchor is the pipeline fixed point: static_nav in same_page_injection.py strips lang and localizes the label (Inglês/Inglés) for authored locale-nav controls, so emitting lang="en"/English here makes i18n-check report the pages stale after the build-pages/same-page fixed-point steps.
    """
    for rel, (self_href, english_label) in FEAST_ARTICLE_PAGES.items():
        path = root / rel
        if path not in result:
            continue
        text = result[path]
        title = re.search(r'<meta property="og:title" content="([^"]*)"', text)
        desc = re.search(r'<meta property="og:description" content="([^"]*)"', text)
        if not title or not desc:
            raise ValueError(f'{rel}: missing og:title/og:description for twitter tags')
        replacements = [
            ('<meta property="og:type" content="website"',
             '<meta property="og:type" content="article"'),
            ('<meta property="og:image" content="https://marsharbel.com/saint-charbel.jpg"',
             f'<meta property="og:image" content="{FEAST_ARTICLE_IMAGE}"'),
            ('<meta name="twitter:card" content="summary_large_image" />',
             '<meta name="twitter:card" content="summary_large_image" />'
             f'\n<meta name="twitter:title" content="{title.group(1)}" />'
             f'\n<meta name="twitter:description" content="{desc.group(1)}" />'
             f'\n<meta name="twitter:image" content="{FEAST_ARTICLE_IMAGE}" />'),
            (f'<a dir="ltr" href="{self_href}" lang="en">English</a>',
             f'<a dir="ltr" href="{FEAST_ENGLISH_URL}" hreflang="en">{english_label}</a>'),
        ]
        for old, new in replacements:
            if text.count(old) != 1:
                raise ValueError(f'{rel}: expected exactly one {old!r}, found {text.count(old)}')
            text = text.replace(old, new)
        result[path] = text
    return result

def postprocess_outputs(root, registry, catalogs, result):
    from i18n.same_page_injection import control_outputs
    manifest=read_json(root/'locales/same-page-manifest.pending.json')
    control_copy=read_json(root/'locales/same-page-copy.json')
    # Generated locale pages need the runtime dictionary translate.js reads
    # (install/footer labels); page_mirror families already embed it. This runs
    # before control_outputs so the same-page manifest sees the final bytes.
    from i18n.runtime_labels import ensure_runtime_labels
    locked = _locked_html(root)
    for path, text in list(result.items()):
        if path.suffix != '.html':
            continue
        if path.relative_to(root).as_posix() not in locked:
            text = canonical_miracles_hub(text)
        result[path] = text
        lang = re.search(r'<html[^>]*lang=["\']([^"\']+)', text)
        if lang and lang.group(1) in registry['locales'] and lang.group(1) != registry['defaultLocale']:
            code = lang.group(1)
            if 'runtime' not in catalogs.get(code, {}):
                # Explicit synthetic-locale path: only reachable when load_catalog
                # is replaced (the foundation gate's zh-Hans). Real loads always
                # carry 'runtime' - load_catalog raises otherwise.
                continue
            result[path] = ensure_runtime_labels(text, root, code, registry)
    from i18n import english_links, page_repairs, prayer_need
    for path in list(result):
        result[path] = prayer_need.apply(path.relative_to(root).as_posix(), result[path])
        if path.suffix == '.html':
            page = page_repairs.apply(root, registry, english_links.unsign(result[path]))
            result[path] = english_links.sign(root, registry, page)  # Every other link leads to its page by now.
    from i18n.seo_continuations import continue_outputs
    result=continue_outputs(root,result)
    result.update(control_outputs(root,{path:text for path,text in result.items() if path.suffix=='.html'},manifest,control_copy))
    from i18n.prayer_metadata import compose_arabic_prayer_heads
    result = feast_article_pages(root, result)
    result = compose_arabic_prayer_heads(root, registry, result, source_inputs=True)
    from i18n.last_change import settle
    return settle(root, registry, result)
