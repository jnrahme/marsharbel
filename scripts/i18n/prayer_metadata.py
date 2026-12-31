"""Reciprocal prayer discovery heads, separate from reviewed content bindings."""
import re, json, hashlib

def compose_prayer_clusters(root, registry, texts, source_inputs=False):
    from i18n.seo_continuations import continue_outputs
    texts=continue_outputs(root,texts)
    for family in ('saint-charbel-prayers-master','saint-charbel-novena-master'):
        cfg=registry.get('pageMirrors',{}).get(family)
        if not cfg:continue
        links='\n'.join('<link rel="alternate" hreflang="'+lang+'" href="'+registry['site']+route+'" />' for lang,route in cfg['discoveryRoutes'].items())
        for route in set(cfg['discoveryRoutes'].values()):
            file=root/(route.lstrip('/')+'.html')
            if source_inputs and file not in texts: continue
            # English master and untouched locale outputs come from released
            # bytes, not older prayer-template writers.
            original=file.read_text()
            text=texts.get(file,original) if source_inputs or route in cfg['routes'].values() else original
            end=text.index('</head>');head=re.sub(r'<link\b[^>]*\bhreflang=["\'][^>]*>\s*','',text[:end])
            if family=='saint-charbel-prayers-master' and (route==cfg['english'] or route in cfg['routes'].values()):
                head=re.sub(r'<meta\b(?=[^>]*name=["\']robots["\'])(?=[^>]*content=["\']noindex["\'])[^>]*>\s*','',head)
            # Locale identity belongs to the registry, including preserved English heads.
            # Keep existing alternate membership, but refresh each locale's regional tag.
            for locale in registry['locales'].values():
                value=locale['ogLocale']
                prefix=value.split('_',1)[0]+'_'
                head=re.sub(r'(<meta\b(?=[^>]*property=[\"\']og:locale(?::alternate)?[\"\'])[^>]*content=[\"\'])'+re.escape(prefix)+r'[^\"\']+([\"\'])',lambda m:m.group(1)+value+m.group(2),head)
            from i18n.prayer_runtime import share_head
            text=head+links+'\n'+text[end:]
            if route==cfg['english'] or route in cfg['routes'].values():
                lang=next(c for c,r in cfg['discoveryRoutes'].items()if r==route and c!='x-default')
                text=share_head(text,root,lang,family=='saint-charbel-prayers-master')
            texts[file]=text
        if family=='saint-charbel-prayers-master' and (not source_inputs or root/'en/prayers.html' in texts):
            file=root/'en/prayers.html';text=texts.get(file,file.read_text());end=text.index('</head>');head=re.sub(r'<link\b[^>]*\bhreflang=["\'][^>]*>\s*','',text[:end]);texts[file]=head+'<link rel="alternate" hreflang="en" href="'+registry['site']+'/en/prayers" />\n<link rel="alternate" hreflang="x-default" href="'+registry['site']+'/en/prayers" />\n'+text[end:]
    contract=root/'locales/prayer-metadata-contract.json'
    if contract.exists():
        for file,proof in json.loads(contract.read_text())['files'].items():
            if source_inputs and root/file not in texts: continue
            text=texts.get(root/file,(root/file).read_text())
            from i18n.ways import strip as _without_ways  # The door and the way back are the last step of a page. They are on the disk already.
            body=re.search(r'<main\b[\s\S]*?</main>',_without_ways(text))[0]
            from i18n.seo_continuations import pinned_preimage
            raw=(root/file).read_bytes()
            original=pinned_preimage(root,file,raw)
            expected_body=re.search(rb'<main\b[\s\S]*?</main>',original)[0]
            # Generated text must still match the continued disk main exactly.
            current_body=re.search(rb'<main\b[\s\S]*?</main>',_without_ways(raw))[0]
            if body.encode()!=current_body or hashlib.sha256(expected_body).hexdigest()!=proof['mainSha256']:
                raise ValueError('Prayer metadata refresh changed frozen body: '+file)
    from i18n.prayer_discovery_copy import compose_outputs
    return compose_outputs(root, texts)


ARABIC_PRAYER_SLUGS = (
    'saint-charbel-prayer-for-healing',
    'saint-charbel-prayer-for-anxiety',
    'saint-charbel-prayer-for-depression',
    'saint-charbel-prayer-for-addiction',
    'saint-charbel-prayer-for-family',
    'saint-charbel-prayer-for-pregnancy',
    'saint-charbel-prayer-for-the-sick',
    'saint-charbel-prayer-for-students',
    'saint-charbel-prayer-for-a-miracle',
)


def compose_arabic_prayer_heads(root, registry, texts, source_inputs=False):
    """Compose only registered exact-nine EN/AR discovery heads after controls.

    This adds discovery metadata, never selector review or publication evidence.
    Absent families are untouched. The caller supplies final generated texts;
    source-input mode never pulls another file into that caller's output set.
    """
    from html import escape
    from bs4 import BeautifulSoup

    for slug in ARABIC_PRAYER_SLUGS:
        cfg = registry.get('pageMirrors', {}).get(slug + '-master')
        if cfg is None:
            continue
        english, arabic = '/' + slug, '/ar/' + slug
        expected = {'en': english, 'ar': arabic, 'x-default': english}
        if (cfg.get('master') != slug + '.html'
                or cfg.get('english') != english
                or cfg.get('routes') != {'ar': arabic}
                or cfg.get('renderLocales') != ['ar']
                or cfg.get('discoveryRoutes') != expected):
            raise ValueError('Unexpected Arabic prayer discovery family: ' + slug)
        links = '\n'.join(
            '<link rel="alternate" hreflang="' + code + '" href="'
            + escape(registry['site'] + route, quote=True) + '" />'
            for code, route in expected.items())
        for route in (english, arabic):
            path = root / (route.lstrip('/') + '.html')
            if path not in texts:
                if source_inputs:
                    continue
                if not path.is_file():
                    raise ValueError('Missing Arabic prayer discovery input: ' + route)
            text = texts[path] if path in texts else path.read_text()
            if text.count('</head>') != 1:
                raise ValueError('Expected unique prayer head: ' + route)
            end = text.index('</head>')
            head, tail = text[:end], text[end:]
            soup = BeautifulSoup(head, 'html.parser')
            canonical = soup.select('link[rel=canonical]')
            if len(canonical) != 1 or canonical[0].get('href', '') != registry['site'] + route:
                raise ValueError('Prayer canonical mismatch: ' + route)
            head = re.sub(r'<link\b[^>]*\bhreflang=["\'][^>]*>\s*', '', head)
            texts[path] = head.rstrip() + '\n' + links + '\n' + tail
    return texts
