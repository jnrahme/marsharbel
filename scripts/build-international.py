#!/usr/bin/env python3
"""Build localized HTML, discovery links, routes and sitemap from strict catalogs."""
import argparse
from html import escape
import json
from pathlib import Path
import re
from string import Template

from i18n.devotion_guidance import load_guidance, render_lead, render_links
from i18n.metadata import og_locales, published_locales, selector_aliases
from i18n.catalog import ROOT, load_catalog, locale_topics, page_url, topic_locales, read_json, published_home_locales, home_url, validate_partial_outputs
from i18n.mirror import render_mirrors
from i18n.qadisha_mirror import render_qadisha
from i18n.travel_mirror import render_travel
from i18n.monastery_mirror import render_monasteries
from i18n.feast_mirror import render_feast
from i18n.litany_mirror import render_litany
from i18n.eucharistic_mirror import render_eucharistic
from i18n.chaplet_mirror import render_chaplet
from i18n.exact_master import render_exact_set
from i18n.home_mirror import render_home_set
from i18n.page_mirror import render_page_set
from i18n.tour_nav import tour_nav
from i18n.travel_components import travel_frame


def alternate_links(registry, topic=None, master=False):
    languages = topic_locales(registry, topic) if topic else published_home_locales(registry)
    if topic=='novena' and not master and 'saint-charbel-novena-master' in registry.get('pageMirrors',{}):
        remaining=[c for c in ('en','es','pt','it','pl') if c not in registry['pageMirrors']['saint-charbel-novena-master'].get('renderLocales',[])];cluster={c:page_url(registry,c,topic)for c in remaining};cluster['x-default']=cluster['en']
        return '\n'.join(f'<link rel="alternate" hreflang="{c}" href="{registry["site"]}{path}" />'for c,path in cluster.items())
    if topic == 'biography' and 'history-master' in registry.get('pageMirrors', {}):
        return '\n'.join(f'<link rel="alternate" hreflang="{code}" href="{registry["site"]}/en/biography" />' for code in ('en', 'x-default'))
    if topic:
        english = registry['topics'][topic]['relatedEnglish']
        for cfg in registry.get('pageMirrors', {}).values():
            if cfg['english'] == english and 'renderLocales' in cfg and not master and 'en' in languages:
                return '\n'.join(f'<link rel="alternate" hreflang="{code}" href="{registry["site"]}{page_url(registry, "en", topic)}" />' for code in ('en', 'x-default'))
            if cfg['english'] == english and 'renderLocales' in cfg:
                cluster = {'en': english, **{c: cfg['routes'][c] for c in cfg['renderLocales']}, 'x-default': english}
                return '\n'.join(f'<link rel="alternate" hreflang="{code}" href="{registry["site"]}{path}" />' for code, path in cluster.items())
    if topic in registry.get('exactMirrors', {}):
        languages=[c for c in languages if c not in registry['exactMirrors'][topic].get('renderLocales',[])]
    links = {code: registry['site'] + page_url(registry, code, topic) for code in languages}
    default = registry['defaultLocale']
    if default not in links and topic not in registry.get('exactMirrors', {}):
        # A topic authored only in some languages pairs with its existing English page.
        links = {default: registry['site'] + registry['topics'][topic]['relatedEnglish'], **links}
    links['x-default'] = links.get(default, next(iter(links.values())))
    return '\n'.join(f'<link rel="alternate" hreflang="{code}" href="{url}" />' for code, url in links.items())



def footer_locale_bar(registry):
    links = []
    for language in published_home_locales(registry):
        config = registry['locales'][language]
        path = page_url(registry, language)
        links.append(f'<a href="{path}" hreflang="{language}" lang="{language}" dir="{config["direction"]}">{escape(config["nativeName"])}</a>')
    return '<nav class="footer-locales" aria-label="Languages">' + ' <span aria-hidden="true">-</span> '.join(links) + '</nav>'

def og_locale_tags(registry, code):
    OG_LOCALE = og_locales(registry)
    tags = [f'<meta property="og:locale" content="{OG_LOCALE[code]}" />']
    for other in registry['locales']:
        if other != code:
            tags.append(f'<meta property="og:locale:alternate" content="{OG_LOCALE[other]}" />')
    return '\n'.join(tags)

def navigation(registry, code, topic=None, mark_current=True):
    links = []
    available = topic_locales(registry, topic) if topic else published_home_locales(registry)
    for language in published_home_locales(registry):
        config = registry['locales'][language]
        if language in available:
            path = page_url(registry, language, topic)
        elif language == registry['defaultLocale']:
            path = registry['topics'][topic]['relatedEnglish']
        else:
            path = page_url(registry, language)
        current = ' aria-current="page"' if mark_current and language == code else ''
        links.append(f'<a href="{path}" hreflang="{language}" lang="{language}" dir="{config["direction"]}"{current}>{escape(config["nativeName"])}</a>')
    # Locale pages load no site JavaScript, but translate.js on an English
    # destination honors the stored sc_lang_pref and would bounce a visitor
    # back to their previous locale. A click on a language link is an explicit
    # choice, so persist it before navigation (the same key translate.js uses).
    links.append('<script defer src="/locale-pref.js"></script>')
    return '\n'.join(links)



def rosary_videos_block(registry, code, t):
    # Daily-rosary YouTube place: data-file-driven; each published day drops in
    # by editing locales/rosary-videos.json (no markup edits). Locale topic
    # pages link out; embeds live on the English visual guide.
    data = read_json(ROOT / 'locales/rosary-videos.json')
    channel = data['channelUrl']
    items = []
    for video in data.get('videos', []):
        href = 'https://www.youtube.com/watch?v=' + video['videoId']
        items.append(f'<li><a href="{escape(href)}" target="_blank" rel="noopener">{escape(video["title"])}</a> ({escape(video["date"])})</li>')
    body = ('<ul>' + ''.join(items) + '</ul>') if items else ''
    body += f'<p class="cta-row"><a class="btn subtle" href="{escape(channel)}" target="_blank" rel="noopener">{t("rosaryVideo.channelCta")}</a></p>'
    return f'<section class="section" id="pray-along"><h2>{t("rosaryVideo.heading")}</h2><p class="section-sub">{t("rosaryVideo.sub")}</p>{body}</section>'

def render(registry, catalog, code, template, topic=None):
    common, pages = catalog['common'], catalog['pages']
    t = lambda key: escape(common[key])
    if topic:
        page = pages[topic]
        guidance = load_guidance(ROOT, code, topic)
        section_ids = registry['topics'][topic]['sections']
        contents = ''.join(f'<li><a href="#section-{key}">{escape(page["sections"][key]["title"])}</a></li>' for key in section_ids)
        sections = ''.join(f'<section id="section-{key}" class="section"><h2>{escape(page["sections"][key]["title"])}</h2><p>{escape(page["sections"][key]["body"])}</p>{render_links(guidance["sectionLinks"][key]) if guidance and key in guidance["sectionLinks"] else ""}</section>' for key in section_ids)
        sources = ''.join(f'<li><a href="{escape(registry["sources"][key])}">{t("sources." + key)}</a></li>' for key in registry['topics'][topic]['sources'])
        full = page.get('fullGuide')
        full_href = registry['topics'][topic]['relatedEnglish'] + ('' if code == 'en' else '?lang=en')
        full_attrs = '' if code == 'en' else ' lang="en" dir="ltr"'
        full_stop = '' if code == 'ar' else '.'
        full_guide = (f'<p class="full-guide">{escape(full["lead"])} <a href="{full_href}"{full_attrs}>{escape(full["label"])}</a>{full_stop}</p>' if full else '')
        related_topics = [key for key in locale_topics(registry, code) if key != topic]
        # Readers of story leaves should get back to the hub before the broader
        # catalog; homepage cards still expose every topic for discovery.
        if topic.endswith('Story') and 'miracles' in related_topics:
            related_topics.remove('miracles')
            related_topics.insert(0, 'miracles')
        related = ''.join(f'<li><a href="{page_url(registry, code, key)}">{escape(pages[key]["title"])}</a></li>' for key in related_topics)
        lead = render_lead(guidance) + '\n' if guidance else ''
        content = f'''<article><h1>{escape(PAGE_HEAD_OVERRIDES.get((code, topic), {}).get('heading', page['title']))}</h1><p class="intro">{escape(page['intro'])}</p>{full_guide}
{lead}<nav class="contents" aria-label="{t('navigation.contents')}"><h2>{t('navigation.contents')}</h2><ol>{contents}</ol></nav>
{sections}{rosary_videos_block(registry, code, t) if topic == 'rosary' else ''}<section class="section"><h2>{t('navigation.sources')}</h2><ul>{sources}</ul></section></article>
<aside class="related"><h2>{t('navigation.related')}</h2><ul>{related}</ul><a href="{registry['topics'][topic]['relatedEnglish']}?lang=en">{t('navigation.englishResource')}</a></aside>'''
        title, description = PAGE_HEAD_OVERRIDES.get((code, topic), {}).get('title', page['title']), page['description']
    else:
        cards = ''.join(f'<section class="section"><h2><a href="{page_url(registry, code, key)}">{escape(pages[key]["title"])}</a></h2><p>{escape(pages[key]["intro"])}</p><a href="{page_url(registry, code, key)}">{t("navigation.openGuide")}</a>' + (f' <a href="{page_url(registry, code, key)}#pray-along">{t("rosaryVideo.homeLink")}</a>' if key == 'rosary' else '') + '</section>' for key in locale_topics(registry, code))
        content = f'<h1>{t("home.heading")}</h1><p class="intro">{t("home.intro")}</p>{cards}<aside class="related"><h2>{t("home.availabilityHeading")}</h2><p>{t("home.availability")}</p></aside>'
        title, description = common['home.title'], common['home.description']
    url = registry['site'] + page_url(registry, code, topic)
    schema = {'@context':'https://schema.org', '@type':'WebPage', 'name':title, 'description':description,
              'url':url, 'inLanguage':code, 'isPartOf':{'@id':registry['site']+'/#website'}}
    # Topic guides get a Home > Page trail from reviewed catalog strings (the
    # locale's own navigation.home label and the page title). Mirror renders
    # override these pages and localize their master's breadcrumb instead.
    if topic:
        schema['breadcrumb'] = {'@type':'BreadcrumbList', 'itemListElement':[
            {'@type':'ListItem', 'position':1, 'name':common['navigation.home'], 'item':registry['site']+page_url(registry, code)},
            {'@type':'ListItem', 'position':2, 'name':title, 'item':url}]}
    # Catalogs are plain text; escape JSON script delimiters separately from HTML.
    schema_text = json.dumps(schema, ensure_ascii=False).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')
    return template.substitute(language=code, direction=registry['locales'][code]['direction'], title=escape(title),
        description=escape(description), canonical=url, alternates=alternate_links(registry, topic),
        oglocale=og_locale_tags(registry, code),
        brand=t('site.brand'), site=registry['site'], schema=schema_text, skip=t('navigation.skip'),
        home=page_url(registry, code),
        chooseLanguage=t('navigation.chooseLanguage'), navigation=navigation(registry, code, topic),
        homeLabel=t('navigation.home'), content=content, footer=t('site.footer'),
        # These surviving English short guides do not load translate.js. Keep
        # their existing language control; load search directly at its owner.
        searchBootstrap=('''<link rel="stylesheet" href="/search.css?v=20261015-1" data-scs-css="" />
<script defer src="/search-core.js?v=20261015-1"></script>
<script defer src="/search.js?v=20261015-1"></script>
'''
                         if code == 'en' and topic in ('annaya', 'biography', 'novena', 'rosary') else ''))


# Title tag and H1 that differ from the catalog title, which stays as the
# link text on related lists and cards (Joey, A3 /en/annaya, option 2).
PAGE_HEAD_OVERRIDES = {
    ('en', 'annaya'): {
        'title': "Annaya, Lebanon: Preparing to Visit Saint Charbel's Tomb",
        'heading': "Annaya: Preparing to Visit Saint Charbel's Tomb",
    },
}


def replace_block(text, name, content, begin='start'):
    start, end = f'<!-- {name}:{begin} -->', f'<!-- {name}:end -->'
    pattern = re.escape(start) + r'.*?' + re.escape(end)
    if len(re.findall(pattern, text, flags=re.S)) != 1:
        raise ValueError(f'Expected one managed block: {name}')
    return re.sub(pattern, lambda _: start + '\n' + content + '\n' + end, text, flags=re.S)


def outputs(root=ROOT):
    registry, catalogs = load_catalog(root)
    template = Template((root / 'templates/international/page.html').read_text())
    result = {}
    for code in registry['locales']:
        if code != registry['defaultLocale'] and home_url(registry, code) is not None:
            result[root / code / 'index.html'] = render(registry, catalogs[code], code, template)
        for topic in locale_topics(registry, code):
            route = page_url(registry, code, topic)
            output_path = root / (route.lstrip('/') + 'index.html' if route.endswith('/') else route.lstrip('/') + '.html')
            keyed_routes={route for family in ('saint-charbel-prayers-master','saint-charbel-novena-master') for route in registry.get('pageMirrors',{}).get(family,{}).get('routes',{}).values()}
            if route not in keyed_routes:
                result[output_path] = render(registry, catalogs[code], code, template, topic)
        result[root / code / '.htaccess'] = '# Preserve language routes; never expose directory listings.\nOptions -Indexes\n'
        # A nested localized hub is a real directory with its own index; the
        # parent locale's Options -Indexes must not hide that index.
        for topic in locale_topics(registry, code):
            route = page_url(registry, code, topic)
            if route.endswith('/'):
                result[root / route.lstrip('/') / '.htaccess'] = (
                    '# Canonical localized directory hub.\nOptions -Indexes\nDirectoryIndex index.html\n')
    # The reviewed pair shares one skeleton; other guide locales remain unchanged.
    retired_routes={root/(route.lstrip('/')+'.html') for family in ('saint-charbel-prayers-master','saint-charbel-novena-master') for route in registry.get('pageMirrors',{}).get(family,{}).get('routes',{}).values()}
    mirrors = render_mirrors(root, registry, retired_routes=retired_routes)
    # The English master receives its existing managed hreflang from the loop
    # below; only the Arabic mirror is handed to the generated-page set here.
    english_mirror = mirrors.pop(root / 'saint-charbel-prayers.html')
    # New keyed prayer writers own these routes; retain all other mirror outputs.
    for family in ('saint-charbel-prayers-master','saint-charbel-novena-master'):
        for route in registry.get('pageMirrors',{}).get(family,{}).get('routes',{}).values():
            mirrors.pop(root/(route.lstrip('/')+'.html'),None)
    result.update(mirrors)
    qadisha = render_qadisha(root, registry)
    english_qadisha = qadisha.pop(root / 'qadisha-valley.html')
    result.update(qadisha)
    result.update(render_travel(root, registry))
    monasteries = render_monasteries(root, registry)
    english_monasteries = {path: monasteries.pop(path) for path in (root / 'qannoubine-monastery.html', root / 'qozhaya-monastery.html')}
    result.update(monasteries)
    result.update(render_litany(root))
    eucharistic = render_eucharistic(root, registry)
    result.update(eucharistic)
    result.update(render_chaplet(root))
    result.update(render_feast(root))
    # Master cluster composition happens below before exact-source rendering.
    # Nested localized directory indexes must be explicit; Options -Indexes
    # otherwise hides hubs on some hosts.
    for code in published_locales(registry, 'eucharistic'):
        if code != registry['defaultLocale']:
            result[root/code/'miracles/eucharistic/.htaccess'] = (
                '# Canonical localized Eucharistic directory hub.\nOptions -Indexes\nDirectoryIndex index.html\n')
    home = root / 'index.html'
    text = replace_block(home.read_text(), 'i18n-alternates', alternate_links(registry))
    # Crawlable cross-locale links for English pages live in the footer block; the
    # top selector stays JS-only.
    text = replace_block(text, 'i18n-navigation', footer_locale_bar(registry))
    result[home] = text
    for topic, config in registry['topics'].items():
        related = config['relatedEnglish'].lstrip('/')
        path = root / (related + 'index.html' if related.endswith('/') else related + '.html')
        text = (english_mirror if path == root / 'saint-charbel-prayers.html' else
                english_qadisha if path == root / 'qadisha-valley.html' else
                english_monasteries[path] if path in english_monasteries else
                result.get(path, path.read_text()))
        if related != 'saint-charbel-feast-day':
            text = replace_block(text, 'i18n-navigation', footer_locale_bar(registry))
        if registry['defaultLocale'] not in topic_locales(registry, topic):
            # The English page is this topic's English alternate, so it carries the same cluster.
            links = '\n'.join('  ' + line for line in alternate_links(registry, topic, master=True).split('\n'))
            text = replace_block(text, 'hreflang', links, begin='begin')
        result[path] = text
    # Declared discovery clusters are composed reciprocally; they do not enable
    # the same-page selector or certify independent content/native review.
    for name,cfg in registry.get('exactMirrors', {}).items():
        if name=='novena' and 'saint-charbel-novena-master' in registry.get('pageMirrors',{}):continue
        master=root/(cfg['english'].lstrip('/')+'index.html' if cfg['english'].endswith('/') else cfg['english'].lstrip('/')+'.html')
        master_text=master.read_text()
        block=re.search(r'<!-- hreflang:begin -->[\s\S]*?<!-- hreflang:end -->',master_text)
        for route in cfg['routes'].values():
            path=root/(route.lstrip('/')+'index.html' if route.endswith('/') else route.lstrip('/')+'.html')
            text=result.get(path,path.read_text())
            if route==cfg['english'] and block:
                text=re.sub(r'<!-- hreflang:begin -->[\s\S]*?<!-- hreflang:end -->',lambda _:block[0],text,count=1)
            elif route!=cfg['english'] and route not in [cfg['routes'].get(c) for c in cfg.get('renderLocales',[])]:
                if block and '<!-- hreflang:begin -->' in text:
                    from bs4 import BeautifulSoup
                    existing={(n.get('hreflang'),n.get('href')) for n in BeautifulSoup(text,'html.parser').select('head link[hreflang]')}
                    target={(code,registry['site']+url) for code,url in {**cfg['routes'],'x-default':cfg['english']}.items()}
                    if existing==target:continue
                    text=re.sub(r'<!-- hreflang:begin -->[\s\S]*?<!-- hreflang:end -->',lambda _:block[0],text,count=1)
                else:
                    head_end=text.index('</head>')
                    head=re.sub(r'<link\b[^>]*\bhreflang=["\'][^>]*>\s*','',text[:head_end])
                    links='\n'.join(f'<link rel="alternate" hreflang="{code}" href="{registry["site"]+url}" />' for code,url in {**cfg['routes'],'x-default':cfg['english']}.items())
                    text=head+links+'\n'+text[head_end:]
            result[path]=text
    result.update(render_exact_set(root, registry))
    result.update(render_home_set(root, registry))
    result.update(render_page_set(root, registry))
    # Full history is a separate reciprocal master cluster, not legacy biography.
    history_cfg=registry['pageMirrors']['history-master']
    history_path=root/'history.html'
    history_text=result.get(history_path,history_path.read_text())
    cluster={'en':'/history',**history_cfg['routes'],'x-default':'/history'}
    links='\n'.join(f'<link rel="alternate" hreflang="{c}" href="{registry["site"]+u}" />' for c,u in cluster.items())
    result[history_path]=replace_block(history_text,'hreflang',links,begin='begin')
    from i18n.prayer_metadata import compose_prayer_clusters
    result=compose_prayer_clusters(root,registry,result)
    # Keep the English homepage and legacy canonical URLs stable.
    sitemap = root / 'sitemap.xml'
    text = sitemap.read_text()
    pattern = '|'.join(re.escape(code) for code in registry['locales'])
    localized = re.compile(r'\s*<url>\s*<loc>(https://marsharbel.com/(?:' + pattern + r')(?:/[^<]*)?)</loc>(?:\s*<lastmod>([^<]*)</lastmod>)?\s*</url>')
    # lastmod is owned by scripts/sitemap_lastmod.py (git history); keep it stable here.
    lastmods = {match.group(1): match.group(2) for match in localized.finditer(text) if match.group(2)}
    text = localized.sub('', text)
    if 'saint-charbel-prayers-master' in registry.get('pageMirrors',{}):
        if '<loc>'+registry['site']+'/saint-charbel-prayers</loc>' not in text:
            text=text.replace('</urlset>','  <url><loc>'+registry['site']+'/saint-charbel-prayers</loc></url>\n</urlset>')
    from build_film_premiere_family import outputs as film_family_outputs
    result.update(film_family_outputs(root))
    generated = [registry['site'] + page_url(registry, code) for code in published_home_locales(registry) if code != registry['defaultLocale']]
    generated += [registry['site'] + page_url(registry, code, topic) for code in registry['locales'] for topic in locale_topics(registry, code)]
    generated += [registry['site'] + '/' + code + '/miracles/eucharistic/' + ('' if slug=='index' else slug)
                  for code in published_locales(registry, 'eucharistic') if code != registry['defaultLocale']
                  for slug in ('index','lanciano','bolsena-orvieto','siena','santarem','sokolka','legnica','ludbreg','amsterdam','ivorra','faverney')]
    # pageMirrors routes join the sitemap once released (registry sitemapHeld lists any still held).
    generated += [registry['site'] + route for mirror in registry.get('pageMirrors', {}).values()
                  for code, route in mirror['routes'].items() if code != 'en' and code in mirror.get('renderLocales', []) and code not in mirror.get('sitemapHeld', [])]
    generated += [registry['site'] + route for mirror in {**registry.get('authoredMirrors', {}), **registry.get('exactMirrors', {})}.values()
                  for route in mirror['routes'].values() if route != mirror['english']]
    # Strict film family: locale routes join via pageMirrors above; register the EN route here.
    if 'film-premiere-master' in registry.get('pageMirrors',{}):
        en_film=registry['site']+registry['pageMirrors']['film-premiere-master']['english']
        if '<loc>'+en_film+'</loc>' not in text:
            generated.append(en_film)
    def entry(url):
        from i18n.sitemap_dates import generated_lastmod
        changed=generated_lastmod(root,url,lastmods)
        lastmod = '<lastmod>'+changed+'</lastmod>' if changed else ''
        return f'  <url><loc>{url}</loc>{lastmod}</url>'
    text = text.replace('</urlset>', '\n' + '\n'.join(entry(url) for url in dict.fromkeys(generated)) + '\n</urlset>')
    text = re.sub(r'\n[ \t]*\n(?:[ \t]*\n)+', '\n\n', text)
    result[sitemap] = text
    routing = {'aliases':selector_aliases(registry), 'homes':{code: home_url(registry, code) for code in published_home_locales(registry)},
               'topics':{cfg['relatedEnglish']:{code:page_url(registry,code,topic) for code in topic_locales(registry,topic)} for topic,cfg in registry['topics'].items()}}
    for mirror in {**registry.get('pageMirrors', {}), **registry.get('authoredMirrors', {}), **registry.get('exactMirrors', {})}.values():
        routing['topics'][mirror['english']] = {**routing['topics'].get(mirror['english'], {}), **mirror['routes']}
    routing['topics']['/saint-charbel-feast-day']['en']='/saint-charbel-feast-day'
    for slug in ('', 'lanciano', 'bolsena-orvieto', 'siena', 'santarem', 'sokolka', 'legnica','ludbreg','amsterdam','ivorra','faverney'):
        english = '/miracles/eucharistic/' + slug
        routing['topics'][english] = {code:('/' + code if code != 'en' else '') + english
                                       for code in published_locales(registry, 'eucharistic')}
    # The English Chaplet remains the master; add only the authored Arabic alternate.
    chaplet = root / 'saint-charbel-chaplet.html'
    chaplet_text = chaplet.read_text()
    chaplet_alt = '  <link rel="alternate" hreflang="ar" href="https://marsharbel.com/ar/saint-charbel-chaplet" />'
    chaplet_text = re.sub(r'(<!-- hreflang:begin -->).*?(<!-- hreflang:end -->)',
                          lambda m: m[1] + '\n  <link rel="alternate" hreflang="x-default" href="https://marsharbel.com/saint-charbel-chaplet" />\n  <link rel="alternate" hreflang="en" href="https://marsharbel.com/saint-charbel-chaplet" />\n' + chaplet_alt + '\n  ' + m[2],
                          chaplet_text, count=1, flags=re.S)
    result[chaplet] = chaplet_text
    result[root / 'qadisha-valley.html'] = english_qadisha
    result.update(english_monasteries)
    result[root / 'locale-routes.js'] = '// Generated by npm run i18n:build. Edit locales/registry.json.\nwindow.SC_LOCALE_ROUTES = ' + json.dumps(routing, ensure_ascii=False, separators=(',', ':')) + ';\n'
    htaccess = root / '.htaccess'
    start, end = '# i18n-routes:start', '# i18n-routes:end'
    # Localized hubs use real directory indexes. This avoids file/directory name
    # collisions on LiteSpeed and gives every non-English homepage one canonical URL.
    nondefault = '|'.join(code for code in published_home_locales(registry) if code != registry['defaultLocale'])
    rules = (f'{start}\n'
             f'RewriteRule ^en/?$ / [R=301,L]\n'
             f'RewriteRule ^({nondefault})/index(?:\\.html)?$ /$1/ [R=301,L]\n'
             f'RewriteRule ^({nondefault})\\.html$ /$1/ [R=301,L]\n'
             f'RewriteRule ^({nondefault})$ /$1/ [R=301,L]\n'
             f'{end}')
    updated, count = re.subn(re.escape(start)+r'.*?'+re.escape(end), lambda _:rules, htaccess.read_text(), flags=re.S)
    if count != 1:
        raise ValueError('Expected exactly one managed i18n-routes block in .htaccess')
    result[htaccess] = updated
    for route in json.loads((root/'locales/travel-routes.json').read_text())['destinations']:
        path=root/(route.lstrip('/')+'.html')
        result.setdefault(path,path.read_text())
    for path,text in list(result.items()):
        if path.suffix == '.html' and '<header' in text:
            import re as _re
            match = _re.search(r'<html[^>]*lang=["\']([^"\']+)',text)
            if match:
                code=match[1]
                route='/' + str(path.relative_to(root)).removesuffix('.html')
                route=route.removesuffix('index') if route.endswith('/index') else route
                strict_page = any(route == cfg.get('routes', {}).get(code) and code in cfg.get('renderLocales', []) for cfg in registry.get('pageMirrors', {}).values())
                strict_home = code in registry.get('homepageMirrors', {}).get('renderLocales', []) and route == home_url(registry, code)
                if strict_home or strict_page:
                    result[path] = text
                else:
                    framed = travel_frame(tour_nav(text,root,code),root,code,route,registry)
                    from i18n.encyclopedia_nav import MARKING_LOCALES as _ML, route_nav_hrefs as _rnh, mark_english_nav_hrefs as _menh, strip_legacy_partial_nav_marks as _slp
                    if code in _ML:
                        framed = _menh(_rnh(_slp(framed, root, code), root, code), root, code)
                    result[path] = framed
    from i18n.travel_metadata import compose_travel_clusters
    result=compose_travel_clusters(root,registry,result)
    from i18n.generated_postprocess import postprocess_outputs
    result = postprocess_outputs(root, registry, catalogs, result)
    published_home_locales(registry, result, root)
    validate_partial_outputs(root, registry, result)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    generated = outputs()
    stale = []
    for path, expected in generated.items():
        if not path.exists() or path.read_text() != expected:
            if args.check:
                stale.append(str(path.relative_to(ROOT)))
            else:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(expected, encoding='utf-8')
    if stale:
        raise SystemExit('Stale generated files; run npm run i18n:build: ' + ', '.join(stale))
    registry, _ = load_catalog()
    languages = len(registry['locales'])
    guides = sum(len(locale_topics(registry, code)) for code in registry['locales'])
    print(f'Localization {"checked" if args.check else "built"}: {languages} languages, {guides} guides, {languages - 1} language homepages.')


if __name__ == '__main__':
    main()
