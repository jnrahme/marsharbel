"""Render keyed English-master page families with strict structural parity."""
import json
import multiprocessing
import os
import re
from concurrent.futures import ProcessPoolExecutor
from bs4 import BeautifulSoup, NavigableString, Comment
from urllib.parse import urljoin,urlsplit
from i18n.catalog import read_json,page_url,topic_locales,home_url
from i18n.keyed_master import apply_keyed_master, resolve_binding_value
from i18n.metadata import og_locales
from i18n.mirror_structure import check_pair


def twin_routes(registry,lang,page_families=True):
    routes={'/':home_url(registry, lang) or '/'}
    for topic,cfg in registry['topics'].items():
        if lang in topic_locales(registry,topic):routes[cfg['relatedEnglish'].rstrip('/')]=page_url(registry,lang,topic)
    for name in ('authoredMirrors','exactMirrors','domMirrors','pageMirrors'):
        if name=='pageMirrors' and not page_families:continue
        for cfg in registry.get(name,{}).values():
            if lang not in cfg['routes']:continue
            # Dormant page families (routes listed but not in renderLocales) keep
            # their EN links until the twin actually renders.
            if name=='pageMirrors' and lang not in cfg.get('renderLocales',[]):continue
            routes[cfg['english'].rstrip('/')]=cfg['routes'][lang]
    if '/saint-charbel-prayers' in routes:routes['/en/prayers']=routes['/saint-charbel-prayers']
    if lang in registry.get('publicationSets',{}).get('eucharistic',[]):routes['/miracles/eucharistic']=f'/{lang}/miracles/eucharistic/'
    return routes


def render_page(root,registry,lang,family,route,catalog=None):
    raw,soup,copy=apply_keyed_master(root,family,lang,catalog)
    source=read_json(root/f'locales/en/{family}-bindings.json')['master']
    master_file=source
    master_route=registry['pageMirrors'][family].get('english','/' + source.removesuffix('.html'))
    prefix=next(iter(copy)).split('.')[0]
    # The reviewed history bytes are pinned, so history keeps its reviewed links.
    twins=twin_routes(registry,lang)
    from i18n.arabic_prayer_registry_continuation import frozen_twin_paths
    for frozen in frozen_twin_paths(family, lang):
        twins.pop(frozen, None)
    if not family.endswith('-travel-master'):
        # Existing reviewed families keep their established publication links.
        # Adding exact Travel twins is not permission to re-pin unrelated bodies.
        for name,cfg in registry.get('pageMirrors',{}).items():
            if name.endswith('-travel-master') and lang in cfg.get('renderLocales',[]):
                twins.pop(cfg['english'].rstrip('/'),None)
        for topic,cfg in registry['topics'].items():
            if lang in topic_locales(registry,topic):
                twins[cfg['relatedEnglish'].rstrip('/')]=page_url(registry,lang,topic)
        legacy=registry.get('travelPreviousRoutes',{}).get(lang,{})
        twins.update(legacy)
    # Bounded DE Annaya href-only correction, no translated text change.
    if family == 'annaya-master' and lang == 'de':
        all_twins=twin_routes(registry,lang)
        for destination in ('/saint-charbel-hermitage','/saint-charbel-places-lebanon','/qadisha-valley','/qannoubine-monastery','/qozhaya-monastery','/saint-charbel-trail'):
            if destination in all_twins:twins[destination]=all_twins[destination]
    twins[master_route]=route
    for node in soup.select('[href],[src],[srcset],[action]'):
        for attr in ('href','src','action'):
            if node.has_attr(attr) and not node[attr].startswith(('#','mailto:','tel:','data:','javascript:')):
                node[attr]=urljoin('/',node[attr])
        if node.has_attr('srcset'):
            node['srcset']=', '.join(urljoin('/',p.strip().split()[0])+(' '+' '.join(p.strip().split()[1:]) if len(p.strip().split())>1 else '') for p in node['srcset'].split(','))
    for a in soup.select('a[href]'):
        if a.has_attr('hreflang') or a['href'].startswith('#'):continue
        parts=urlsplit(a['href']);key=parts.path.rstrip('/') or '/'
        if not parts.scheme and key in twins:a['href']=twins[key]+('?' +parts.query if parts.query else '')+('#'+parts.fragment if parts.fragment else '')
    canonical=registry['site']+route
    soup.html['lang']=lang;soup.html['dir']=registry['locales'][lang]['direction'];soup.html['data-authored-mirror']=family
    soup.select_one('link[rel=canonical]')['href']=canonical
    soup.select_one('meta[property="og:url"]')['content']=canonical
    soup.select_one('meta[property="og:locale"]')['content']=og_locales(registry)[lang]
    for node in soup.select('meta[property="og:locale:alternate"]'):node.decompose()
    secret_families={s+'-master' for s in ('powerful-secret-prayers','mary-who-goes-ahead-prayer','lebanese-mountain-prayers','terco-da-batalha')}
    discovery_codes=registry['pageMirrors'][family].get('discoveryRoutes') if family in secret_families else None
    if family=='angel-prayers-master':discovery_codes={'en',*registry['pageMirrors'][family]['routes']}  # only the languages that have this page
    for code,value in og_locales(registry).items():
        if code!=lang and (discovery_codes is None or code in discovery_codes):soup.head.append(soup.new_tag('meta',property='og:locale:alternate',content=value))
    clusters=registry['pageMirrors'][family].get('discoveryRoutes',{'en':master_route,**registry['pageMirrors'][family]['routes'],'x-default':master_route})
    source_links=soup.select('link[hreflang]')
    from i18n.travel_variant_evidence import SLUGS
    # C-0073 admits only the twelve already-rendered Chinese Travel families.
    # Thai and every other keyed family retain their original whitespace.
    zh_ru_newline_families = {
        'annaya-tour-zh-travel-master',
        'bekaa-kafra-zh-travel-master',
        'bkerke-maronite-patriarchate-zh-travel-master',
        'cedars-of-god-lebanon-zh-travel-master',
        'our-lady-of-lebanon-harissa-zh-travel-master',
        'qadisha-valley-zh-travel-master',
        'qannoubine-monastery-zh-travel-master',
        'qozhaya-monastery-zh-travel-master',
        'saint-charbel-hermitage-zh-travel-master',
        'saint-charbel-places-lebanon-zh-travel-master',
        'saint-charbel-trail-zh-travel-master',
        'travel-zh-travel-master',
    }
    scoped_ru=((lang in ('de','ru') and family in {slug+'-travel-master' for slug in SLUGS})
               or (lang == 'zh-Hans' and family in zh_ru_newline_families))
    if scoped_ru:
        ru=[node for node in source_links if node.get('hreflang')=='ru']
        if len(ru)!=1 or 'ru' not in clusters or ru[0].get('rel')!=['alternate'] or ru[0].get('href')!=registry['site']+clusters['ru']:
            raise ValueError('Unexpected source RU discovery for scoped Travel renderer')
        following=ru[0].next_sibling
        if not isinstance(following,NavigableString) or isinstance(following,Comment) or str(following)!='\n':
            raise ValueError('Source RU discovery must have exactly one trailing newline')
        following.extract()
    for node in source_links:node.decompose()
    for code,path in clusters.items():soup.head.append(soup.new_tag('link',rel='alternate',hreflang=code,href=registry['site']+path))
    if home_url(registry, lang) is None:
        qualifier=read_json(root/f'locales/{lang}/encyclopedia-trail.json')['englishQualifier']
        for a in soup.select('a[href="/"]'):
            a['hreflang']='en'
            a['aria-label']=a.get_text(' ',strip=True)+' '+qualifier
            if not a.find('span',class_='partial-home-language'):
                hint=soup.new_tag('span',attrs={'class':'partial-home-language'})
                hint.string=' '+qualifier;a.append(hint)
    title=soup.title.get_text();description=soup.select_one('meta[name=description]')['content']
    contract=read_json(root/f'locales/en/{family}-bindings.json')
    schema_copy={}
    for binding in contract['bindings']:
        source=binding['source'];value=resolve_binding_value(root,family,lang,binding,copy)
        if source in schema_copy and schema_copy[source] != value:
            schema_copy[source]=None
        elif source not in schema_copy:
            schema_copy[source]=value
    def translate_schema(node):
        if isinstance(node,dict):
            for key,value in list(node.items()):
                if key in ('name','headline','description','text') and isinstance(value,str) and schema_copy.get(value) is not None:
                    node[key]=schema_copy[value]
                else:translate_schema(value)
        elif isinstance(node,list):
            for value in node:translate_schema(value)
    schema_path=root/f'locales/{lang}/{family}-schema-bindings.json'
    schema_contract=read_json(schema_path) if schema_path.exists() else None
    for ordinal,script in enumerate(soup.select('script[type="application/ld+json"]')):
        data=json.loads(script.string)
        if schema_contract is not None:
            for binding in schema_contract['bindings']:
                if binding['scriptOrdinal'] != ordinal:continue
                tokens=[x.replace('~1','/').replace('~0','~') for x in binding['jsonPointer'].lstrip('/').split('/')]
                target=data
                for token in tokens[:-1]:target=target[int(token)] if isinstance(target,list) else target[token]
                token=int(tokens[-1]) if isinstance(target,list) else tokens[-1]
                if target[token] != binding['source']:raise ValueError(f'{family}: changed schema pointer')
                target[token]=binding['translation']
        if data.get('@type')=='FAQPage' and not (schema_contract and any(b['scriptOrdinal']==ordinal for b in schema_contract['bindings'])):
            # Source questions/answers have exact text nodes bound to the same
            # catalog. Resolve by source text, not another authored schema copy.
            lookup={b['source']:resolve_binding_value(root,family,lang,b,copy) for b in contract['bindings'] if b['kind']=='text'}
            for entry in data['mainEntity']:
                if entry['name'] not in lookup:raise ValueError(f'{family}: FAQ schema text has no keyed visible equivalent')
                entry['name']=lookup[entry['name']]
                answer=entry['acceptedAnswer']
                if answer['text'] in lookup:answer['text']=lookup[answer['text']];continue
                # Authored short answers can differ from the visible answer. The
                # structured answer then mirrors the localized visible paragraph
                # that follows the matching question heading, never other text.
                heading=next((h for h in soup.select('main h3, main p > strong:first-child') if ' '.join(h.get_text().split())==entry['name']),None)
                paragraph=None
                if heading is not None:paragraph=heading.parent if heading.name=='strong' else heading.find_next_sibling('p')
                if paragraph is None:raise ValueError(f'{family}: FAQ schema answer has no keyed visible equivalent')
                text=' '.join(paragraph.get_text().split())
                if heading.name=='strong':text=text[len(entry['name']):].lstrip()
                answer['text']=text
            data['inLanguage']=lang
        else:
            data.update(url=canonical,inLanguage=lang,description=description)
            if data.get('@type')=='WebPage':data['name']=title
            if contract['master']=='visit-annaya.html' and data.get('@type')=='TouristAttraction':
                name, separator, _ = soup.select_one('main .kicker').get_text(strip=True).partition(' · ')
                if not separator or not name:
                    raise ValueError(f'{family}: missing monastery name in visible heading')
                data['name']=name
            if data.get('@type')=='Person':data['name']=copy[prefix+'.header.saint-charbel']
            if 'breadcrumb' in data:
                items=data['breadcrumb']['itemListElement']
                home_label=copy.get(prefix+'.header.home')
                if family=='terco-da-batalha-master':
                    home_anchor=soup.select_one('header nav a[href="'+(home_url(registry,lang) or '/')+'"]')
                    if home_anchor is None:raise ValueError('Terco localized home label missing')
                    home_label=home_anchor.get_text(' ',strip=True)
                if home_label is None:raise ValueError('Localized breadcrumb Home missing')
                items[0].update(name=home_label,item=registry['site']+(home_url(registry, lang) or '/'))
                items[-1].update(name=soup.h1.get_text(' ',strip=True),item=canonical)
                # Intermediate navigation label is translated in the same header.
                for item in items[1:-1]:
                    path=urlsplit(item['item']).path
                    a=soup.select_one('header a[href="'+path+'"]') or soup.select_one('header a[href="'+twins.get(path.rstrip('/') or '/', path)+'"]')
                    if a:item['name']=a.get_text(' ',strip=True)
        # The Article of a page is named like its visible heading. Every byte of the prayers pages is sealed; they keep the English name.
        article = data.get('mainEntity')
        if family != 'saint-charbel-prayers-master' and isinstance(article, dict) and article.get('@type') == 'Article':
            article['headline'] = soup.h1.get_text(' ', strip=True)
        if family.endswith('-travel-master'):
            translate_schema(data)
        if family.endswith('-travel-master'):
            def localize_schema_routes(node):
                if isinstance(node,dict):
                    for key,value in list(node.items()):
                        if key == 'item' and isinstance(value,str) and value.startswith(registry['site']):
                            path=value.removeprefix(registry['site']).rstrip('/') or '/'
                            if path in twins:node[key]=registry['site']+twins[path]
                        else:localize_schema_routes(value)
                elif isinstance(node,list):
                    for value in node:localize_schema_routes(value)
            localize_schema_routes(data)
        script.string=json.dumps(data,ensure_ascii=False).replace('<','\\u003c')
    runtime=read_json(root/f'locales/{lang}/runtime.json');runtime['language.choose']=read_json(root/f'locales/{lang}/common.json')['navigation.chooseLanguage'];runtime['nativeNames']={c:cfg['nativeName'] for c,cfg in registry['locales'].items()}
    node=soup.new_tag('script',type='application/json',id='sc-runtime-labels');node.string=json.dumps(runtime,ensure_ascii=False).replace('<','\\u003c');soup.head.append(node)
    if registry['locales'][lang]['direction'] == 'rtl':
        # Unicode isolates preserve the exact element tree while containing
        # embedded Latin names, mottoes and license codes within Arabic prose.
        for text in list(soup.main.find_all(string=True)):
            if isinstance(text, Comment) or text.parent.name in ('script','style'): continue
            # Finite creator credits include accented Latin letters, punctuation
            # and handles. Keep each complete credit in one LTR isolate rather
            # than letting the legacy ASCII word matcher split it apart.
            credits = {
                'terco-da-batalha-master': ('Adrines Kölln, Católica (@adrineskolln)',),
                'mary-who-goes-ahead-prayer-master': ('Catholic Prayer (@catholicprayerofc)',),
                'lebanese-mountain-prayers-master': ('Anthony El Hachem',),
            }.get(family, ())
            credit = next((c for c in credits if c in str(text)), None)
            if credit:
                before, after = str(text).split(credit, 1)
                isolated = before + '\u2066' + credit + '\u2069' + after
            else:
                isolated = re.sub(r'[A-Za-z][A-Za-z0-9]*(?:[ .:/\-][A-Za-z0-9]+)*', lambda m: '\u2068' + m[0] + '\u2069', str(text))
            if isolated != str(text): text.replace_with(isolated)
    from i18n.saint_review_labels import FAMILY as SAINT_ARCHIVE, add_archive_labels
    if family == SAINT_ARCHIVE:
        add_archive_labels(root, soup, lang)
    rendered=str(soup);master_text=raw.decode('utf-8')
    if family in ('saint-charbel-prayers-master','saint-charbel-novena-master'):
        from i18n.prayer_runtime import share_head
        hub=family=='saint-charbel-prayers-master'
        rendered=share_head(rendered,root,lang,hub)
        master_text=share_head(master_text,root,'en',hub)
    normalizers = ('partial-home-disclosure',) if home_url(registry, lang) is None else ()
    context = None
    if family == 'stories-master':
        from i18n.stories_shelf_copy import MASTER_SHA256
        normalizers += ('stories-keyed-data-copy',)
        context = {'family': family, 'lang': lang, 'masterSha256': MASTER_SHA256}
    if family == SAINT_ARCHIVE:
        normalizers += ('saint-archive-review-labels',)
        context = {'family': family, 'lang': lang, 'root': root}
    diff=check_pair(master_text,rendered,master_route,route, normalizers=normalizers, context=context)
    if diff:raise ValueError(f'{family} {lang}: mirror structure diverged: {diff}')
    from i18n.portrait import apply as portrait_words  # The portrait is no photograph. Every pin stays on the reviewed words.
    rendered=portrait_words(family,lang,rendered)
    if family == 'prayer-library-master':
        # The pinned mirror predates the English hidden search terms. Keep the
        # translated suggestions in the cards so filtering also works offline.
        for topic in ('intercession', 'miracle'):
            card, = soup.select(f'.prayer-finder-card[data-keywords^="{topic} "]')
            card['data-keywords'] += ' ' + copy[f'prayer-library.finder.{topic}']
        rendered = str(soup)
    from i18n.arabic_library_sources import take_out  # Prayers and verses without a Catholic source in Arabic wait for a native reader.
    rendered=take_out(family,lang,rendered)
    from i18n.english_passages import mark as mark_english  # News that waits for its translation stands there in English.
    rendered=mark_english(family,rendered)
    if lang in registry.get('limitedLaunchLocales', []) or family == 'angel-prayers-master':  # Its button finds its words in the head.
        from i18n.prayer_runtime import share_head
        rendered=share_head(rendered,root,lang)
    from i18n.launch_availability import apply_launch_availability
    if family == 'submit-testimony-master':
        # Set this before any browser script can run. The original form used
        # an explicit nickname override which defeats a form-wide opt-out.
        private = BeautifulSoup(rendered, 'html.parser')
        private.select_one('#testimony-form')['autocomplete'] = 'off'
        private.select_one('#testimony-form')['inert'] = ''
        home = read_json(root / f'locales/{lang}/home-copy.json')
        editor_script = private.new_tag('script', src='/letter-draft.js')
        editor_script['data-storage-error'] = home['home.runtime.letter.storageError']
        private.select_one('#testimony-form [name=display_name]')['autocomplete'] = 'off'
        private.select_one('#testimony-form [name=story]')['readonly'] = ''
        private.select_one('#testimony-form [name=language]')['disabled'] = ''
        private.select_one('#submit-status').insert_after(editor_script)
        for script in ('testimony-client', 'submit-testimony'):
            private.select_one(f'script[src*="{script}.js?"]')['src'] = f'/{script}.js?v=20261228-1'
        rendered = str(private)
    if family == 'music-master':
        labels = read_json(root / f'locales/{lang}/music-playlist.json')
        expected = {'playlist.upNext', 'playlist.lastTrack', 'playlist.nowPlaying', 'playlist.selected'}
        if set(labels) != expected or any(not isinstance(value, str) or not value.strip() for value in labels.values()):
            raise ValueError(f'{family} {lang}: incomplete playlist runtime labels')
        config = '<script type="application/json" id="sc-playlist-labels">' + json.dumps(labels, ensure_ascii=False).replace('<', '\\u003c') + '</script>\n'
        rendered = rendered.replace('</head>', config + '</head>', 1)
    from i18n.ru_travel_chrome import localize_travel_chrome
    from i18n.encyclopedia_nav import MARKING_LOCALES, route_nav_hrefs, mark_english_nav_hrefs, PINNED_MARKING_LOCALES
    from i18n.travel_variant_evidence import review_pinned_locales
    # Review-pinned variants (scoped/annaya-hero evidence in the travel-equivalence
    # registry) byte-freeze the rendered page: nav marking skips exactly those
    # (family, locale) pairs until scrum amends their review evidence.
    gate = (lang in MARKING_LOCALES and (family, lang) not in review_pinned_locales(root)
            or lang in PINNED_MARKING_LOCALES) and re.search(r'<header\b', rendered) is not None
    # Twin routing precedes launch annotations so a link that lands on a locale twin
    # is never annotated as English-bound (hi/th limited launch).
    marked = route_nav_hrefs(rendered, root, lang, exclude=frozen_twin_paths(family, lang)) if gate else rendered
    marked = apply_launch_availability(marked, root, registry, lang)
    source_links = (registry.get('pageMirrors', {}).get(family, {}).get('sourceLinks') or {}).get(lang)
    if source_links:
        from i18n.localized_source_links import apply_localized_source_links
        marked = apply_localized_source_links(marked, source_links)
    if gate:
        marked = mark_english_nav_hrefs(marked, root, lang)
    if family == 'stories-master' and lang == 'zh-Hans':
        from i18n.stories_zh_header import finish_stories_zh_header
        marked = finish_stories_zh_header(marked, root, family, lang)
    marked = localize_travel_chrome(marked, registry, lang, family)
    from i18n.mb16_home_continuation import PATHS, continue_published_footer
    if master_file in PATHS:
        marked = continue_published_footer(master_file, marked.encode()).decode()
    if family == 'history-master':
        from i18n.history_dates import apply as apply_history_dates  # the day of the ordination; every pin stays on the reviewed words
        marked = apply_history_dates(lang, marked)
    from i18n.travel_facts import apply as apply_travel_facts  # he died in the hermitage; every pin stays on the reviewed words
    marked = apply_travel_facts(route.lstrip('/') + '.html', marked)
    return marked


_PAGE_ROOT=None
_PAGE_REGISTRY=None

def _init_page_worker(root,registry):
    global _PAGE_ROOT,_PAGE_REGISTRY
    _PAGE_ROOT=root
    _PAGE_REGISTRY=registry

def _render_page_job(job):
    family,lang,route=job
    return render_page(_PAGE_ROOT,_PAGE_REGISTRY,lang,family,route)

def render_page_set(root,registry):
    jobs=[]
    for family,cfg in registry.get('pageMirrors',{}).items():
        # The strict film family renders via scripts/build_film_premiere_family.py.
        # stories-master is a filtered shelf, not a keyed 40-card mirror.
        if family in ('film-premiere-master','stories-master'):continue
        for lang in cfg.get('renderLocales',[]):
            jobs.append((family,lang,cfg['routes'][lang]))
    workers=min(4, os.cpu_count() or 1)
    if len(jobs)<8 or workers<2:
        htmls=[render_page(root,registry,lang,family,route) for family,lang,route in jobs]
    else:
        # Same inputs, same strings. Order is preserved so later byte checks stay stable.
        with ProcessPoolExecutor(max_workers=workers,mp_context=multiprocessing.get_context('fork'),initializer=_init_page_worker,initargs=(root,registry)) as pool:
            htmls=list(pool.map(_render_page_job,jobs,chunksize=8))
    result={}
    for (family,lang,route),html in zip(jobs,htmls):
        result[root/(route.lstrip('/')+'.html')]=html
    if 'stories-master' in registry.get('pageMirrors', {}):
        from i18n.stories_shelf import outputs as stories_shelf_outputs
        result.update(stories_shelf_outputs(root, registry, result))
    return result
