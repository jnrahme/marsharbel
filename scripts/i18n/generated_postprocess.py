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
    from i18n.seo_continuations import continue_outputs
    result=continue_outputs(root,result)
    result.update(control_outputs(root,{path:text for path,text in result.items() if path.suffix=='.html'},manifest,control_copy))
    from i18n.prayer_metadata import compose_arabic_prayer_heads
    result = compose_arabic_prayer_heads(root, registry, result, source_inputs=True)
    return result
