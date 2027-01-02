import copy
import functools
import importlib.util
import json
import re
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from string import Template
import check_i18n_policy
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'scripts'))
from i18n.catalog import load_catalog, locale_topics, read_json, page_url
from i18n.encyclopedia_nav import MARKING_LOCALES,route_nav_hrefs,mark_english_nav_hrefs,strip_legacy_partial_nav_marks
def mark_nav(t,lang):
    return mark_english_nav_hrefs(route_nav_hrefs(strip_legacy_partial_nav_marks(t,ROOT,lang),ROOT,lang),ROOT,lang) if lang in MARKING_LOCALES else t
from i18n.tour_nav import tour_nav
from i18n.travel_components import travel_frame
from i18n.runtime_labels import ensure_runtime_labels
from i18n.same_page_injection import inject_control
from i18n import page_repairs
from i18n.travel_metadata import compose_travel_clusters
from bs4 import BeautifulSoup
from i18n.catalog import read_json as _read_json_fc
def fc(t):
    canonical=BeautifulSoup(t,'html.parser').select_one('link[rel=canonical]')['href'].removeprefix('https://marsharbel.com')
    path=ROOT/(canonical.lstrip('/')+'.html')
    t=compose_travel_clusters(ROOT,_read_json_fc(ROOT/'locales/registry.json'),{path:t})[path]
    return inject_control(page_repairs.apply(ROOT,_read_json_fc(ROOT/'locales/registry.json'),t),ROOT,_read_json_fc(ROOT/'locales/same-page-manifest.pending.json'),_read_json_fc(ROOT/'locales/same-page-copy.json'))
from check_i18n_policy import check, extract_html, rosary_generated_names

spec = importlib.util.spec_from_file_location('international_builder', ROOT/'scripts/build-international.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


@functools.lru_cache(maxsize=None)
def _render_site_once():
    """Real render of the untouched repository. A failed render is not kept."""
    return builder.outputs(ROOT)


def rendered_site():
    """Give each test its own copy, so no test can change what another one sees.

    Only for tests that read the site as it is. A test that patches the builder
    or changes an input must call builder.outputs itself.
    """
    return copy.deepcopy(_render_site_once())


def external_page_hrefs(text):
    """External source links a page offers its readers (site-internal excluded)."""
    return {u for u in re.findall(r'<a [^>]*href="(https?://[^"]+)"', text)
            if 'marsharbel.com' not in u}


def assert_hreflang_reciprocity(case, en_path, ar_path, en_url, ar_url):
    """Authored AR-2 twins carry their own alternate links: exactly one ar
    alternate per side, and the EN master and AR twin point at each other."""
    en = (ROOT/en_path).read_text(encoding='utf8')
    ar = (ROOT/ar_path).read_text(encoding='utf8')
    case.assertEqual(en.count('<link rel="alternate" hreflang="ar"'), 1)
    case.assertEqual(ar.count('<link rel="alternate" hreflang="ar"'), 1)
    case.assertIn(f'<link rel="alternate" hreflang="ar" href="{ar_url}"', en)
    case.assertIn(f'<link rel="alternate" hreflang="en" href="{en_url}"', ar)


def assert_external_sources_mirrored(case, en_path, ar_path, count, required=()):
    """The AR twin must offer the same external sources as the EN master."""
    en = external_page_hrefs((ROOT/en_path).read_text(encoding='utf8'))
    ar = external_page_hrefs((ROOT/ar_path).read_text(encoding='utf8'))
    case.assertEqual(en, ar)
    case.assertEqual(len(ar), count)
    for url in required:
        case.assertIn(url, en)
        case.assertIn(url, ar)


class RosaryGeneratedExemptionTests(unittest.TestCase):
    def test_exemption_is_exactly_the_generator_slugs(self):
        import tempfile, pathlib
        with tempfile.TemporaryDirectory() as d:
            root = pathlib.Path(d)
            (root/'scripts/books').mkdir(parents=True)
            (root/'scripts/books/build-rosary-i18n-data.mjs').write_text("export const ROSARY_SLUGS = ['joyful-annunciation', 'glorious-coronation'];\n")
            for name in ('joyful-annunciation-story-i18n-data.js', 'unrelated-story-i18n-data.js', 'joyful-other-story-i18n-data.js'):
                (root/name).write_text('window.X = [];')
            self.assertEqual(rosary_generated_names(root), ('joyful-annunciation-story-i18n-data.js',))

    def test_no_generator_means_no_exemption(self):
        import tempfile, pathlib
        with tempfile.TemporaryDirectory() as d:
            root = pathlib.Path(d)
            (root/'any-story-i18n-data.js').write_text('window.X = [];')
            self.assertEqual(rosary_generated_names(root), ())


def copy_library_template(root):
    # The English-only wording check reads the bindings alongside the generated master.
    source = Path('src/pages/prayer-library.html')
    (root / source).parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / source, root / source)


class CountedNumberTests(unittest.TestCase):
    def test_only_a_number_equal_to_its_own_count_is_no_wording(self):
        count = check_i18n_policy.counted_numbers
        self.assertEqual(dict(count('<div data-count="1965">1965</div><div data-count="29680" data-suffix="+">29,680+</div>')),
                         {'1965': 1, '29,680+': 1})
        for wrong in ('<div data-count="3">4</div>', '<div data-count="3">3 miracles</div>', '<div data-count="1965">1,965</div>',
                      '<div data-count="29680" data-suffix="+">29,680</div>', '<div>3</div>'):
            self.assertFalse(count(wrong), wrong)


class CatalogTests(unittest.TestCase):
    def test_english_monasteries_share_navigation_renderer(self):
        import re
        import subprocess
        from i18n.monastery_mirror import render_monasteries
        registry = json.loads((ROOT / 'locales/registry.json').read_text())
        outputs = render_monasteries(ROOT, registry)
        driver = "import fs from 'node:fs';import {renderPrimaryNav} from './scripts/lib/primary-nav.mjs';process.stdout.write(renderPrimaryNav(fs.readFileSync('partials/primary-navigation.html','utf8').trim(),process.argv[1]));"
        for name in ('qannoubine', 'qozhaya'):
            file = name + '-monastery.html'
            nav = re.search(r'<nav\b[^>]*class=["\']links["\'][^>]*>[\s\S]*?</nav>', outputs[ROOT / file])[0]
            expected = subprocess.check_output(['node', '--input-type=module', '-e', driver, file], cwd=ROOT, text=True)
            self.assertEqual(nav, expected)

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        shutil.copytree(ROOT/'locales', self.root/'locales')
        copy_library_template(self.root)
        # Minimal policy fixture tests unrelated hardcoded strings, not full mirror rendering.
        registry=json.loads((self.root/'locales/registry.json').read_text())
        registry['exactMirrors']={}
        # The film family has its own strict gate (test_film_master_family); keep it out of this string-policy fixture.
        registry.get('pageMirrors',{}).pop('film-premiere-master',None)
        (self.root/'locales/registry.json').write_text(json.dumps(registry))
        shutil.copyfile(ROOT/'same-page-copy.js', self.root/'same-page-copy.js')
        # Mirror capability validation needs real source masters in this fixture.
        for cfg in registry.get('pageMirrors',{}).values():
            master=cfg['master']
            if not (self.root/master).exists():
                (self.root/master).parent.mkdir(parents=True,exist_ok=True)
                shutil.copyfile(ROOT/master,self.root/master)

    def edit(self, file, update):
        path = self.root/'locales'/file
        data = read_json(path)
        update(data)
        path.write_text(json.dumps(data))

    def test_arabic_22nd_attribution_and_home_devotion_limits(self):
        registry, _ = load_catalog(ROOT)
        self.assertEqual(registry['topics']['twentySecond']['sources'], ['cnewaMonthly', 'monastery'])
        html = rendered_site()[ROOT/'ar/22nd-of-the-month.html']
        self.assertIn('href="https://cnewa.org/magazine/lebanons-beloved-saint/"', html)
        self.assertIn('وردت في مقابلة، وليست عددًا ثابتًا', html)
        self.assertIn('إن سمح الطقس', html)
        self.assertIn('كلا. الأعياد الليتورجية هي 24 تموز في التقويم اللاتيني', html)
        self.assertIn('والزيت المبارك والحج والصلاة لا تحلّ محلّ الرعاية الطبية', html)
        self.assertIn('لا موعد ولا صيغة تضمن نتيجة', html)
        self.assertNotIn('تضمن الشفاء', html)

    def test_arabic_raymond_story_distinguishes_reporter_from_medical_record(self):
        # Authored AR-2 twin (PR #769): read the real page, not generator output.
        ar = (ROOT/'ar/miracles/raymond-nader.html').read_text(encoding='utf8')
        self.assertIn('ولم تعلنه الكنيسة عجيبة', ar)
        assert_hreflang_reciprocity(self, 'miracles/raymond-nader.html', 'ar/miracles/raymond-nader.html',
                                    'https://marsharbel.com/miracles/raymond-nader', 'https://marsharbel.com/ar/miracles/raymond-nader')
        assert_external_sources_mirrored(self, 'miracles/raymond-nader.html', 'ar/miracles/raymond-nader.html', 3,
                                         required=('https://www.familyofsaintsharbel.org/experiences.html',))

    def test_nader_missing_experiences_source_fails_even_with_three_equal_links(self):
        # Equal cardinality and EN/AR parity cannot substitute another source.
        from unittest.mock import patch
        required = 'https://www.familyofsaintsharbel.org/experiences.html'
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            links = ''.join(f'<a href="https://example.invalid/{n}">source</a>' for n in range(3))
            for name in ('en.html', 'ar.html'):
                (root/name).write_text(links, encoding='utf8')
            with patch.dict(assert_external_sources_mirrored.__globals__, {'ROOT': root}):
                with self.assertRaises(AssertionError):
                    assert_external_sources_mirrored(self, 'en.html', 'ar.html', 3, required=(required,))

    def test_arabic_dafne_story_anchors_eparchy_statement_without_roman_approval(self):
        ar = (ROOT/'ar/miracles/dafne-gutierrez.html').read_text(encoding='utf8')
        self.assertIn('لا إعلان صادر عن الفاتيكان؛ فلم تُرفع الحالة إلى روما', ar)
        assert_hreflang_reciprocity(self, 'miracles/dafne-gutierrez.html', 'ar/miracles/dafne-gutierrez.html',
                                    'https://marsharbel.com/miracles/dafne-gutierrez', 'https://marsharbel.com/ar/miracles/dafne-gutierrez')
        assert_external_sources_mirrored(self, 'miracles/dafne-gutierrez.html', 'ar/miracles/dafne-gutierrez.html', 3)

    def test_qadisha_correction_tracks_visible_copy_and_faq_schema(self):
        from i18n.qadisha_copy import validate as validate_qadisha
        page = validate_qadisha(ROOT)
        self.assertIn('Annaya monastery, not in the Qadisha Valley', page)
        self.assertNotIn('hermitage above Bsharri', page)
        self.assertNotIn('monastery of Annaya on the ridge above', page)

    def test_qadisha_mirror_parity_and_unesco_distinction(self):
        from html.parser import HTMLParser
        from i18n.qadisha_mirror import render_qadisha
        class Shape(HTMLParser):
            def __init__(self, source):
                super().__init__(); self.sections = []; self.images = []; self.headings = []
                self.feed(source)
            def handle_starttag(self, tag, attrs):
                attrs = dict(attrs)
                if tag == 'section': self.sections.append(attrs.get('class'))
                if tag == 'img': self.images.append(attrs.get('src'))
                if tag in ('h1', 'h2', 'h3'): self.headings.append(tag)
        pages = render_qadisha(ROOT)
        en, ar = (pages[ROOT / path] for path in ('qadisha-valley.html', 'ar/qadisha-valley.html'))
        self.assertEqual(Shape(en).sections, Shape(ar).sections)
        self.assertEqual(Shape(en).images, Shape(ar).images)
        self.assertEqual(Shape(en).headings, Shape(ar).headings)
        self.assertIn('not a third property in the UNESCO inscription', en)
        self.assertNotIn('three World Heritage neighbors', en)
        self.assertIn('ليس موقعًا ثالثًا', ar)
        self.assertIn('hreflang="ar" href="https://marsharbel.com/ar/qadisha-valley"', en)
        self.assertIn('href="/ar/biography"', ar)
        self.assertIn('href="/ar/annaya"', ar)
        self.assertNotIn('href="/ar/saint-charbel-trail"', ar)
        self.assertEqual(fc(mark_nav(travel_frame(tour_nav(pages[ROOT / 'qadisha-valley.html'], ROOT, 'en'),ROOT,'en','/qadisha-valley',read_json(ROOT/'locales/registry.json')),'en')), (ROOT / 'qadisha-valley.html').read_text())
        fr = pages[ROOT / 'fr/vallee-qadisha.html']
        self.assertEqual(Shape(fr).sections, Shape(en).sections)
        self.assertEqual(Shape(fr).images, Shape(en).images)
        self.assertEqual(Shape(fr).headings, Shape(en).headings)
        self.assertIn('lang="fr" dir="ltr"', fr)
        self.assertIn('hreflang="fr" href="https://marsharbel.com/fr/vallee-qadisha"', fr)
        self.assertIn('ne constitue pas un troisième bien inscrit', fr)
        self.assertIn('href="/fr/biographie"', fr)
        self.assertIn('href="/fr/annaya"', fr)
        self.assertIn('href="/fr/vallee-qadisha"', fr)
        self.assertNotIn('href="/fr/saint-charbel-trail"', fr)
        self.assertIn('"@type": "TouristAttraction"', fr)
        # fc composes after its input, but the generator composes BEFORE runtime labels;
        # the two orders are byte-visible, so this chain is written explicitly.
        expected_fr = ensure_runtime_labels(compose_travel_clusters(ROOT,read_json(ROOT/'locales/registry.json'),{ROOT / 'fr/vallee-qadisha.html':mark_nav(travel_frame(tour_nav(fr,ROOT,'fr'),ROOT,'fr','/fr/vallee-qadisha',read_json(ROOT/'locales/registry.json')),'fr')})[ROOT / 'fr/vallee-qadisha.html'],ROOT,'fr',read_json(ROOT/'locales/registry.json'))
        self.assertEqual(inject_control(page_repairs.apply(ROOT,read_json(ROOT/'locales/registry.json'),expected_fr),ROOT,read_json(ROOT/'locales/same-page-manifest.pending.json'),read_json(ROOT/'locales/same-page-copy.json')), (ROOT / 'fr/vallee-qadisha.html').read_text())
        es = pages[ROOT / 'es/valle-qadisha.html']
        self.assertEqual(Shape(es).sections, Shape(en).sections)
        self.assertEqual(Shape(es).images, Shape(en).images)
        self.assertEqual(Shape(es).headings, Shape(en).headings)
        self.assertIn('lang="es" dir="ltr"', es)
        self.assertIn('hreflang="es" href="https://marsharbel.com/es/valle-qadisha"', es)
        self.assertIn('no es un tercer bien incluido', es)
        self.assertIn('href="/es/biografia"', es)
        self.assertIn('href="/es/annaya"', es)
        self.assertIn('href="/es/valle-qadisha"', es)
        self.assertNotIn('href="/es/saint-charbel-trail"', es)
        # fc composes after its input, but the generator composes BEFORE runtime labels;
        # the two orders are byte-visible, so this chain is written explicitly.
        expected_es = ensure_runtime_labels(compose_travel_clusters(ROOT,read_json(ROOT/'locales/registry.json'),{ROOT / 'es/valle-qadisha.html':mark_nav(travel_frame(tour_nav(es,ROOT,'es'),ROOT,'es','/es/valle-qadisha',read_json(ROOT/'locales/registry.json')),'es')})[ROOT / 'es/valle-qadisha.html'],ROOT,'es',read_json(ROOT/'locales/registry.json'))
        self.assertEqual(inject_control(page_repairs.apply(ROOT,read_json(ROOT/'locales/registry.json'),expected_es),ROOT,read_json(ROOT/'locales/same-page-manifest.pending.json'),read_json(ROOT/'locales/same-page-copy.json')), (ROOT / 'es/valle-qadisha.html').read_text())


    def test_qadisha_mirror_rejects_missing_keys_and_escapes_text(self):
        from i18n.qadisha_mirror import render_qadisha
        import tempfile
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            shutil.copytree(ROOT / 'locales', root / 'locales')
            (root / 'templates/mirrors').mkdir(parents=True)
            shutil.copyfile(ROOT / 'templates/mirrors/qadisha.html', root / 'templates/mirrors/qadisha.html')
            ar = root / 'locales/ar/mirrors/qadisha.json'
            data = read_json(ar)
            data['meta.title'] = 'عنوان خطير &'
            ar.write_text(json.dumps(data, ensure_ascii=False))
            text = render_qadisha(root)[root / 'ar/qadisha-valley.html']
            self.assertIn('عنوان خطير &amp;', text)
            data['meta.title'] = 'عنوان <script>'
            ar.write_text(json.dumps(data, ensure_ascii=False))
            with self.assertRaisesRegex(ValueError, 'HTML belongs'):
                render_qadisha(root)
            data['meta.title'] = 'عنوان'
            ar.write_text(json.dumps(data, ensure_ascii=False))
            del data['faq.question6']
            ar.write_text(json.dumps(data, ensure_ascii=False))
            with self.assertRaisesRegex(ValueError, 'catalog mismatch'):
                render_qadisha(root)

    def test_monastery_mirrors_have_matched_shape_and_faq_schema(self):
        from html.parser import HTMLParser
        from i18n.monastery_mirror import render_monasteries

        class Probe(HTMLParser):
            def __init__(self):
                super().__init__(convert_charrefs=True)
                self.main_depth = 0
                self.main_tags = []
                self.ldjson = []
                self._in_ld = False
                self._buf = []
                self.raw = []

            def handle_starttag(self, tag, attrs):
                a = dict(attrs)
                self.raw.append((tag, a))
                if tag == 'main':
                    self.main_depth += 1
                elif self.main_depth:
                    self.main_tags.append((tag, a))
                if tag == 'script' and a.get('type') == 'application/ld+json':
                    self._in_ld = True
                    self._buf = []

            def handle_startendtag(self, tag, attrs):
                a = dict(attrs)
                self.raw.append((tag, a))
                if self.main_depth and tag != 'main':
                    self.main_tags.append((tag, a))

            def handle_endtag(self, tag):
                if tag == 'main' and self.main_depth:
                    self.main_depth -= 1
                if tag == 'script' and self._in_ld:
                    self._in_ld = False
                    self.ldjson.append(''.join(self._buf))

            def handle_data(self, data):
                if self._in_ld:
                    self._buf.append(data)

        registry = read_json(ROOT/'locales/registry.json')
        pages = render_monasteries(ROOT)
        for name in ('qannoubine', 'qozhaya'):
            routes = registry['authoredMirrors'][name]['routes']
            other = 'qozhaya' if name == 'qannoubine' else 'qannoubine'
            other_routes = registry['authoredMirrors'][other]['routes']
            en = Probe(); en.feed(pages[ROOT/f'{name}-monastery.html'])
            # Navigation-only English places must never enter article prose.
            for slug in ('our-lady-of-lebanon-harissa', 'cedars-of-god-lebanon', 'bkerke-maronite-patriarchate'):
                self.assertEqual(pages[ROOT/f'{name}-monastery.html'].count(f'href="./{slug}"'), 1)
                self.assertFalse(any(a.get('href') == f'./{slug}' for t, a in en.main_tags))
            for code, route in routes.items():
                if code == 'en':
                    continue
                page = pages[ROOT/(route.lstrip('/') + '.html')]
                probe = Probe(); probe.feed(page)
                for tag in ('section', 'h1', 'h2', 'h3', 'img', 'figure'):
                    self.assertEqual(len([t for t, a in en.main_tags if t == tag]),
                                     len([t for t, a in probe.main_tags if t == tag]),
                                     f'{name}/{code} {tag} count')
                self.assertEqual([a['src'].lstrip('.') for t, a in en.main_tags if t == 'img'],
                                 [a['src'] for t, a in probe.main_tags if t == 'img'])
                self.assertEqual([s['@type'] for s in [json.loads(body) for body in probe.ldjson]],
                                 ['WebPage', 'FAQPage', 'TouristAttraction'])
                faq = json.loads(probe.ldjson[1])['mainEntity']
                catalog = read_json(ROOT/f'locales/{code}/mirrors/{name}-monastery.json')
                self.assertEqual([(q['name'], q['acceptedAnswer']['text']) for q in faq],
                                 [(catalog[f'faq.question{i}'], catalog[f'faq.text{i}']) for i in range(1,7)])
                self.assertIn(f'href="{other_routes[code]}"', page)
            self.assertEqual(fc(mark_nav(travel_frame(tour_nav(pages[ROOT/f'{name}-monastery.html'], ROOT, 'en'),ROOT,'en',f'/{name}-monastery',read_json(ROOT/'locales/registry.json')),'en')), (ROOT/f'{name}-monastery.html').read_text())

    def test_letters_catalog_does_not_hide_new_copy(self):
        catalog=read_json(ROOT/'locales/en/letters-display.json')['values']
        self.assertEqual(catalog['index.html']['Write a Letter to Saint Charbel'],1)
        self.assertEqual(catalog['home-letter.js']['This browser could not carry your letter to the next page. Keep a copy before continuing.'],1)
        self.assertEqual(catalog['submit-testimony.html']['Send letter for review'],1)
        self.assertNotIn('testimony-admin.js',catalog)

    def test_all_registered_languages_have_all_topics(self):
        registry, catalogs = load_catalog(self.root)
        self.assertEqual(set(catalogs), set(registry['locales']))
        for code,catalog in catalogs.items():
            self.assertEqual(set(catalog['pages']),set(locale_topics(registry,code)))
        self.assertTrue({'biography','prayers','novena','rosary','annaya'} <= set(catalogs['pl']['pages']))

    def test_directory_english_related_page_is_generated_in_index(self):
        # The eucharistic hub is the surviving directory-routed fixture: a
        # directory route maps to a real index.html, never a hidden ".html"
        # file inside the directory.
        generated = rendered_site()
        self.assertIn(ROOT/'ar/miracles/eucharistic/index.html', generated)
        self.assertNotIn(ROOT/'ar/miracles/eucharistic/.html', generated)
        # The English related page is served as the directory index too.
        self.assertTrue((ROOT/'miracles/eucharistic/index.html').exists())

    def test_missing_key_is_rejected(self):
        self.edit('pl/common.json', lambda d:d.pop('navigation.skip'))
        with self.assertRaisesRegex(ValueError,'missing keys'):
            load_catalog(self.root)

    def test_motion_review_holds_only_the_two_new_words(self):
        from i18n.menu_words import render
        registry, catalogs = load_catalog(self.root)
        menu = json.loads(render(self.root).split(' = ', 1)[1].rstrip(';\n'))
        for code in registry['locales']:
            for key in ('motion.stop', 'motion.play'):
                self.assertEqual(key in catalogs[code]['common'], code not in ('ar', 'de'), (code, key))
                self.assertEqual(key in menu[code], code not in ('ar', 'de'), (code, key))
        for code, key in [('ar', 'navigation.menu'), ('de', 'navigation.toteCount'), ('fr', 'motion.play'), ('it', 'motion.stop')]:
            with self.subTest(code=code, key=key):
                name = code + '/common.json'
                self.edit(name, lambda data: data.pop(key))
                with self.assertRaisesRegex(ValueError, 'missing keys'):
                    load_catalog(self.root)
                with self.assertRaises(KeyError):
                    render(self.root)
                shutil.copyfile(ROOT/'locales'/name, self.root/'locales'/name)
        self.edit('ar/common.json', lambda data: data.update({'motion.stop': 'test'}))
        with self.assertRaisesRegex(ValueError, 'extra keys'):
            load_catalog(self.root)
        with self.assertRaisesRegex(ValueError, 'unreviewed'):
            render(self.root)

    def test_empty_translation_is_rejected(self):
        self.edit('de/common.json',lambda d:d.update({'navigation.home':' '}))
        with self.assertRaisesRegex(ValueError,'nonempty'):
            load_catalog(self.root)

    def test_duplicate_keys_are_rejected(self):
        path=self.root/'locales/es/common.json'
        path.write_text('{"label":"uno","label":"dos"}')
        with self.assertRaisesRegex(ValueError,'Duplicate'):
            read_json(path)

    def test_placeholder_mismatch_is_rejected(self):
        self.edit('it/common.json',lambda d:d.update({'navigation.home':'Casa {name}'}))
        with self.assertRaisesRegex(ValueError,'placeholders differ'):
            load_catalog(self.root)

    def test_missing_section_is_rejected(self):
        self.edit('pt/pages.json',lambda d:d['novena']['sections'].pop('day9'))
        with self.assertRaisesRegex(ValueError,'section IDs'):
            load_catalog(self.root)

    def test_nested_locale_route_and_directory_hub(self):
        registry, _ = load_catalog(ROOT)
        hub = ROOT/'ar/miracles/eucharistic'
        generated = rendered_site()
        self.assertIn(hub/'index.html', generated)
        self.assertIn(hub/'.htaccess', generated)
        self.assertIn('DirectoryIndex index.html', generated[hub/'.htaccess'])
        self.assertNotIn(ROOT/'ar/miracles/eucharistic.html', generated)
        # Nested story routes live under the hub directory.
        self.assertIn(ROOT/'ar/miracles/eucharistic/lanciano.html', generated)
        # Unsafe slugs stay rejected.
        self.edit('registry.json', lambda d: d['locales']['ar']['slugs'].update({'annaya': 'miracles/../private'}))
        with self.assertRaisesRegex(ValueError, 'unsafe'):
            load_catalog(self.root)

    def test_miracle_story_related_links_start_with_hub(self):
        for slug in ('raymond-nader', 'dafne-gutierrez', 'nohad-el-shami'):
            html = (ROOT/f'ar/miracles/{slug}.html').read_text(encoding='utf8')
            related = html.split('<div class="cta-row">', 1)[1]
            self.assertIn('href="/ar/miracles/"', related)
        nohad = (ROOT/'ar/miracles/nohad-el-shami.html').read_text(encoding='utf8')
        self.assertIn('ولم تفحصها محكمة طبية', nohad)
        self.assertIn('وليس عجيبة أعلنتها الكنيسة', nohad)
        assert_hreflang_reciprocity(self, 'miracles/nohad-el-shami.html', 'ar/miracles/nohad-el-shami.html',
                                    'https://marsharbel.com/miracles/nohad-el-shami', 'https://marsharbel.com/ar/miracles/nohad-el-shami')
        assert_external_sources_mirrored(self, 'miracles/nohad-el-shami.html', 'ar/miracles/nohad-el-shami.html', 5)

    def test_arabic_miracle_hub_anchors_approval_and_separates_testimony(self):
        ar = (ROOT/'ar/miracles/index.html').read_text(encoding='utf8')
        self.assertIn('والتسجيل في الدير ليس هو الاعتراف الرسمي من الكنيسة', ar)
        self.assertIn('٥ كانون الأول ١٩٦٥', ar)
        self.assertIn('٩ تشرين الأول ١٩٧٧', ar)
        assert_hreflang_reciprocity(self, 'miracles/index.html', 'ar/miracles/index.html',
                                    'https://marsharbel.com/miracles/', 'https://marsharbel.com/ar/miracles/')

    def test_unsafe_route_is_rejected(self):
        self.edit('registry.json',lambda d:d['locales']['es']['slugs'].update({'prayers':'../../account'}))
        with self.assertRaisesRegex(ValueError,'unsafe'):
            load_catalog(self.root)

    def test_duplicate_route_is_rejected(self):
        self.edit('registry.json',lambda d:d['locales']['es']['slugs'].update({'prayers':'biografia'}))
        with self.assertRaisesRegex(ValueError,'Duplicate route'):
            load_catalog(self.root)

    def test_executable_source_link_is_rejected(self):
        self.edit('registry.json',lambda d:d['sources'].update({'biography':'javascript:alert(1)'}))
        with self.assertRaisesRegex(ValueError,'safe HTTPS'):
            load_catalog(self.root)

    def test_unsafe_section_id_is_rejected(self):
        self.edit('registry.json',lambda d:d['topics']['biography']['sections'].append('bad"id'))
        with self.assertRaisesRegex(ValueError,'unsafe topic or section'):
            load_catalog(self.root)

    def test_unknown_source_reference_is_rejected(self):
        self.edit('registry.json',lambda d:d['topics']['prayers']['sources'].append('missing'))
        with self.assertRaisesRegex(ValueError,'unknown or missing source'):
            load_catalog(self.root)

    def test_html_in_catalog_is_rejected(self):
        self.edit('fr/common.json',lambda d:d.update({'navigation.home':'<script>alert(1)</script>'}))
        with self.assertRaisesRegex(ValueError,'HTML belongs'):
            load_catalog(self.root)

    def test_render_escapes_html_and_script_boundaries(self):
        registry,catalogs=load_catalog(self.root)
        catalog=copy.deepcopy(catalogs['en'])
        catalog['pages']['prayers']['title']='Prayer <script> & "text"'
        template=Template((ROOT/'templates/international/page.html').read_text())
        html=builder.render(registry,catalog,'en',template,'prayers')
        self.assertIn('Prayer &lt;script&gt; &amp; &quot;text&quot;',html)
        self.assertIn('\\u003cscript\\u003e',html)
        self.assertNotIn('Prayer <script>',html)

    def add_partial_topic(self, locales=('ar',)):
        def registry(d):
            d['topics']['sampleTopic']={'sections':['date'],'relatedEnglish':'/sample-topic','sources':['monastery'],'locales':list(locales)}
            for code in locales:
                d['locales'][code]['slugs']['sampleTopic']='sample-topic'
                d['locales'][code]['capabilities']['topicGuides'].append('sampleTopic')
        self.edit('registry.json',registry)
        for code in locales:
            self.edit(f'{code}/pages.json',lambda d:d.update({'sampleTopic':{'title':'Feast','description':'Feast day guide','intro':'Intro text','sections':{'date':{'title':'Date','body':'Body text'}}}}))

    def test_partial_topic_is_published_only_in_its_languages(self):
        self.add_partial_topic()
        registry,catalogs=load_catalog(self.root)
        self.assertIn('sampleTopic',catalogs['ar']['pages'])
        self.assertNotIn('sampleTopic',catalogs['fr']['pages'])
        links=builder.alternate_links(registry,'sampleTopic')
        self.assertIn('hreflang="ar" href="https://marsharbel.com/ar/sample-topic"',links)
        self.assertIn('hreflang="en" href="https://marsharbel.com/sample-topic"',links)
        self.assertIn('hreflang="x-default" href="https://marsharbel.com/sample-topic"',links)
        self.assertNotIn('hreflang="fr"',links)
        navigation=builder.navigation(registry,'ar','sampleTopic')
        self.assertIn('href="/fr/"',navigation)
        # Canonical English URL carries no language parameter (P0: parameter URLs
        # are crawlable duplicates).
        self.assertIn('href="/sample-topic"',navigation)
        self.assertNotIn('?lang=',navigation)
        template=Template((ROOT/'templates/international/page.html').read_text())
        self.assertNotIn('/ar/sample-topic',builder.render(registry,catalogs['fr'],'fr',template))
        self.assertIn('/ar/sample-topic',builder.render(registry,catalogs['ar'],'ar',template))

    def test_partial_topic_rejects_missing_page(self):
        self.add_partial_topic()
        self.edit('ar/pages.json',lambda d:d.pop('sampleTopic'))
        with self.assertRaisesRegex(ValueError,'missing or extra page topics'):
            load_catalog(self.root)

    def test_partial_topic_rejects_page_in_other_language(self):
        self.add_partial_topic()
        self.edit('fr/pages.json',lambda d:d.update({'sampleTopic':{'title':'F','description':'D','intro':'I','sections':{'date':{'title':'T','body':'B'}}}}))
        with self.assertRaisesRegex(ValueError,'missing or extra page topics'):
            load_catalog(self.root)

    def test_partial_topic_rejects_unknown_language(self):
        self.edit('registry.json',lambda d:d['topics']['prayers'].update({'locales':['xx']}))
        with self.assertRaisesRegex(ValueError,'locales must be|topic capability differs from publication'):
            load_catalog(self.root)

    def test_legacy_guard_detects_new_visible_text(self):
        old=extract_html('<button>Old button</button>')
        new=extract_html('<button>Old button</button><p>New hardcoded wording</p>')
        self.assertEqual(list(new-old),['New hardcoded wording'])

    def test_policy_rejects_hardcoded_new_page(self):
        (self.root/'new-page.html').write_text('<button>New hardcoded button</button>')
        errors=check(self.root)
        self.assertTrue(any('new-page.html: new hardcoded wording' in error for error in errors), errors)

    def test_policy_rejects_literal_template_label(self):
        template=self.root/'templates/international/page.html'
        template.parent.mkdir(parents=True)
        template.write_text('<nav aria-label="Hardcoded language menu">$navigation</nav>')
        errors=check(self.root)
        self.assertTrue(any('literal display text' in error for error in errors), errors)

    def test_no_generated_file_is_stale(self):
        for path,expected in rendered_site().items():
            self.assertEqual(path.read_text(),expected,str(path.relative_to(ROOT)))


class SharedLinkCreditTests(unittest.TestCase):
    """The policy check credits one shared catalog label and nothing wider."""
    def credit(self, html, label='Daily prayer'):
        from bs4 import BeautifulSoup
        from check_i18n_policy import shared_link_credit
        return shared_link_credit(BeautifulSoup(html, 'html.parser'), label, 'daily-prayer')

    def test_one_exact_link_gets_credit(self):
        for href in ('daily-prayer', './daily-prayer', '/daily-prayer', '../daily-prayer'):
            self.assertEqual(self.credit(f'<a href="{href}"> Daily prayer </a>'), 1, href)

    def test_other_text_target_or_count_gets_none(self):
        self.assertEqual(self.credit('<a href="daily-prayer">Get daily prayers</a>'), 0)
        self.assertEqual(self.credit('<a href="daily-prayer-result">Daily prayer</a>'), 0)
        self.assertEqual(self.credit('<a href="https://example.com/daily-prayer">Daily prayer</a>'), 0)
        self.assertEqual(self.credit('<a href="daily-prayer">Daily prayer</a><a href="/daily-prayer">Daily prayer</a>'), 0)
        self.assertEqual(self.credit('<p>Daily prayer</p>'), 0)

    def test_catalog_holds_only_the_one_label(self):
        self.assertEqual(_read_json_fc(ROOT/'locales/en/shared-links.json'), {'dailyPrayer': 'Daily prayer'})


class JavaScriptWordingTests(unittest.TestCase):
    def test_classic_and_module_wording(self):
        extractor = ROOT / 'scripts/i18n/extract-js-text.mjs'
        with tempfile.TemporaryDirectory() as folder:
            script = Path(folder) / 'scene.js'
            for prefix in ('', 'export '):
                script.write_text(prefix + 'const label = "Stop the movement";')
                words = subprocess.check_output(['node', extractor, script], text=True)
                self.assertEqual(json.loads(words), ['Stop the movement'])
            script.write_text('export const label = ;')
            result = subprocess.run(['node', extractor, script], capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('SyntaxError', result.stderr)


class EnglishFirstI18nPolicy(unittest.TestCase):
    '''The English-first exemption clears listed pages only.'''
    PAGE = '<html><head><title>Zebra Novena Test 7Q3</title></head><body><main><h1>Zebra Novena Test 7Q3</h1><p>Zebra novena test paragraph 7Q3.</p></main></body></html>'
    def setUp(self):
        self._td = tempfile.TemporaryDirectory(); self.addCleanup(self._td.cleanup); self.root = Path(self._td.name)
        (self.root / 'locales').symlink_to(ROOT / 'locales')
        (self.root / "same-page-copy.js").symlink_to(ROOT / "same-page-copy.js")
        self._f = mock.patch.object(check_i18n_policy, 'check_registered_feature', return_value=[]); self._f.start(); self.addCleanup(self._f.stop)
        self._e = mock.patch('i18n.exact_master.render_exact_set', return_value={}); self._e.start(); self.addCleanup(self._e.stop)
    def test_non_listed_page_still_fails(self):
        (self.root / 'zebra-test-page.html').write_text(self.PAGE)
        e = check_i18n_policy.check(self.root)
        self.assertTrue(any('zebra-test-page.html' in x and 'new hardcoded wording' in x for x in e), e)
    def test_listed_novena_page_passes(self):
        from i18n.christmas_nine_days_calendar import BLOCK
        # This synthetic page inherits the real locale catalogs. Include the
        # exact counted calendar block required on this listed route.
        page = self.PAGE.replace('</main>', BLOCK.decode('utf-8') + '</main>')
        (self.root / 'saint-charbel-novena-day-1.html').write_text(page)
        self.assertEqual(check_i18n_policy.check(self.root), [])


class ChristmasNovenaI18nPolicy(unittest.TestCase):
    """Use real visible-text extraction and the policy's counted EN route."""
    def setUp(self):
        from i18n.christmas_novena_continuation import CATALOG, INSERT, PATH
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.root.joinpath('locales').mkdir()
        for item in (ROOT / 'locales').iterdir():
            if item.name != 'en':
                self.root.joinpath('locales', item.name).symlink_to(item)
        self.root.joinpath('locales/en').mkdir()
        for item in (ROOT / 'locales/en').iterdir():
            if item.name != Path(CATALOG).name:
                self.root.joinpath('locales/en', item.name).symlink_to(item)
        self.catalog = self.root / CATALOG
        self.catalog.write_bytes((ROOT / CATALOG).read_bytes())
        self.page = self.root / PATH
        self.insert = INSERT
        self.raw = (ROOT / PATH).read_bytes()
        self.assertEqual(self.raw.count(self.insert), 1)
        self.page.write_bytes(self.raw)
        self.root.joinpath('same-page-copy.js').symlink_to(ROOT / 'same-page-copy.js')
        for target in ('check_i18n_policy.check_registered_feature', 'i18n.exact_master.render_exact_set'):
            stub = mock.patch(target, return_value={})
            stub.start()
            self.addCleanup(stub.stop)

    def errors(self):
        return check_i18n_policy.check(self.root)

    def test_exact_or_unrelated_literal(self):
        self.assertEqual(self.errors(), [])
        self.page.write_bytes(self.raw.replace(b'</body>', b'<p>Unlisted seasonal copy probe</p></body>'))
        self.assertTrue(any('new hardcoded wording' in e for e in self.errors()))

    def test_duplicate_wrong_and_absent_rendered_copy(self):
        for replacement, message in (
            (self.insert * 2, 'new hardcoded wording'),
            (self.insert.replace(b'December 16 to 24', b'December 15 to 23'), 'new hardcoded wording'),
            (b'', 'catalog entries missing from the page'),
        ):
            self.page.write_bytes(self.raw.replace(self.insert, replacement, 1))
            errors = self.errors()
            self.assertTrue(any(message in e for e in errors), errors)

    def test_missing_catalog_or_wrong_key_value(self):
        raw = self.catalog.read_bytes()
        for altered in (raw.replace(b'December 16 to 24', b'December 15 to 23'),
                        raw.replace(b'"link"', b'"other"'),
                        raw.replace(b'"link"', b'"temp"').replace(b'"context"', b'"link"').replace(b'"temp"', b'"context"')):
            self.catalog.write_bytes(altered)
            with self.assertRaisesRegex(ValueError, 'Christmas Novena catalog'):
                self.errors()
        self.catalog.unlink()
        self.assertTrue(any('new hardcoded wording' in e for e in self.errors()))

    def test_other_route_receives_no_credit(self):
        self.root.joinpath('seasonal-policy-probe.html').write_bytes(self.insert)
        errors = self.errors()
        self.assertTrue(any('seasonal-policy-probe.html: new hardcoded wording' in e for e in errors), errors)


class ChristmasHomeI18nPolicy(unittest.TestCase):
    def setUp(self):
        from i18n.christmas_home_continuation import CATALOG, INSERT, PATH
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.catalog = self.root / CATALOG
        self.catalog.parent.mkdir(parents=True)
        self.catalog.write_bytes((ROOT / CATALOG).read_bytes())
        self.path, self.insert = PATH, INSERT

    def test_exact_count_and_route(self):
        credit = check_i18n_policy.christmas_home_wording(self.root, self.path)
        self.assertEqual(credit, extract_html(self.insert.decode()))
        self.assertEqual(sorted(credit.values()), [1, 1])
        for path in ('ar/index.html', 'de/index.html', 'saint-charbel-novena.html'):
            self.assertFalse(check_i18n_policy.christmas_home_wording(self.root, path))

    def test_policy_accepts_exact_and_rejects_duplicate_changed_or_missing_copy(self):
        from i18n.christmas_home_continuation import AFTER

        for item in (ROOT / 'locales').iterdir():
            if item.name != 'en':
                self.root.joinpath('locales', item.name).symlink_to(item)
        from i18n.charbel_files_latest_home import CATALOG as LATEST_CATALOG
        for item in (ROOT / 'locales/en').iterdir():
            if item.name != self.catalog.name and item.name != Path(LATEST_CATALOG).name:
                self.catalog.with_name(item.name).symlink_to(item)
        self.root.joinpath("same-page-copy.js").symlink_to(ROOT / "same-page-copy.js")
        page = self.root / self.path
        from i18n.home_order import restore
        raw = restore(self.path, (ROOT / self.path).read_bytes())  # The card has a place only in the old order.
        from i18n.charbel_files_latest_home import MARKER as LATEST_MARKER, PATH as LATEST_PATH, preimage as latest_preimage
        if LATEST_MARKER in raw:
            raw = latest_preimage(LATEST_PATH, raw, ROOT)
        self.assertEqual(raw.count(self.insert + AFTER), 1)
        with mock.patch.object(check_i18n_policy, 'check_registered_feature', return_value=[]), \
                mock.patch('i18n.exact_master.render_exact_set', return_value={}):
            for replacement, expected in ((self.insert, None),
                                          (self.insert * 2, 'new hardcoded wording'),
                                          (self.insert.replace(b'December 16 to 24', b'December 15 to 23'), 'new hardcoded wording'),
                                          (b'', 'catalog entries missing from the page')):
                page.write_bytes(raw.replace(self.insert + AFTER, replacement + AFTER, 1))
                errors = check_i18n_policy.check(self.root)
                if expected is None:
                    self.assertEqual(errors, [])
                else:
                    self.assertTrue(any(expected in error for error in errors), errors)

    def test_wrong_or_swapped_values_and_absent_catalog(self):
        raw = self.catalog.read_bytes()
        for bad in (raw.replace(b'December 16 to 24', b'December 15 to 23'),
                    raw.replace(b'"heading"', b'"other"'),
                    raw.replace(b'"heading"', b'"temp"').replace(b'"summary"', b'"heading"').replace(b'"temp"', b'"summary"')):
            self.catalog.write_bytes(bad)
            with self.assertRaisesRegex(ValueError, 'Christmas Home catalog'):
                check_i18n_policy.christmas_home_wording(self.root, self.path)
        self.catalog.unlink()
        self.assertFalse(check_i18n_policy.christmas_home_wording(self.root, self.path))


class StorybookRosaryStatusCatalogTests(unittest.TestCase):
    ROSARY = 'storybook-rosary.js'
    CLASSIC = 'storybook.js'

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        shutil.copytree(ROOT / 'locales', self.root / 'locales')
        copy_library_template(self.root)
        # Match the existing joyful catalog fixture: test the real copy policy
        # without rebuilding every exact mirror or invoking the separate film gate.
        registry_file = self.root / 'locales/registry.json'
        registry = json.loads(registry_file.read_text())
        registry['exactMirrors'] = {}
        registry.get('pageMirrors', {}).pop('film-premiere-master', None)
        registry_file.write_text(json.dumps(registry))
        shutil.copyfile(ROOT / 'same-page-copy.js', self.root / 'same-page-copy.js')
        for cfg in registry.get('pageMirrors', {}).values():
            master = self.root / cfg['master']
            if not master.exists():
                master.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ROOT / cfg['master'], master)
        extractor = self.root / 'scripts/i18n/extract-js-text.mjs'
        extractor.parent.mkdir(parents=True)
        shutil.copyfile(ROOT / 'scripts/i18n/extract-js-text.mjs', extractor)
        if (ROOT / 'node_modules').exists() and not (self.root / 'node_modules').exists():
            (self.root / 'node_modules').symlink_to(ROOT / 'node_modules', target_is_directory=True)
        for runtime in (self.ROSARY, self.CLASSIC):
            shutil.copyfile(ROOT / runtime, self.root / runtime)

    def append_string(self, path, value):
        with (self.root / path).open('a', encoding='utf-8') as f:
            f.write('\nconst unlistedStatusProbe = ' + json.dumps(value, ensure_ascii=False) + ';\n')

    def runtime_errors(self):
        return [e for e in check_i18n_policy.check(self.root) if self.ROSARY in e or self.CLASSIC in e]

    def assert_rejected(self, path, value):
        self.append_string(path, value)
        errors = self.runtime_errors()
        self.assertTrue(any(path in e and value in e and 'new hardcoded wording' in e for e in errors), errors)

    def test_real_runtimes_pass(self):
        self.assertEqual(self.runtime_errors(), [])

    def test_fourth_status_string_on_rosary_fails(self):
        self.assert_rejected(self.ROSARY, 'Playback interrupted by the system')

    def test_unrelated_literal_on_rosary_fails(self):
        self.assert_rejected(self.ROSARY, 'unlisted probe literal')

    def test_approved_copy_cannot_be_duplicated_outside_its_fallback(self):
        self.assert_rejected(self.ROSARY, 'Voice unavailable on this device')

    def test_wrong_or_missing_catalog_key_revokes_fallback_credit(self):
        p = self.root / 'locales/en/storybook.json'
        original = json.loads(p.read_text())
        for wrong in ({k: v for k, v in original.items() if k != 'loadingAudio'},
                      {**original, 'loadingAudio': 'Unapproved loading copy'}):
            with self.subTest(keys=wrong.keys()):
                p.write_text(json.dumps(wrong, ensure_ascii=False))
                self.assertTrue(any('fallback keys must match' in e for e in self.runtime_errors()))

    def test_a_renamed_fallback_key_is_not_admitted(self):
        p = self.root / self.ROSARY
        p.write_text(p.read_text().replace('    loadingAudio:', '    unexpectedLoadingAudio:', 1))
        self.assertTrue(any('fallback keys must match' in e for e in self.runtime_errors()))

    def test_only_english_catalog_contains_the_exact_three_notices(self):
        expected = {'voiceUnavailable': 'Voice unavailable on this device',
                    'playbackError': 'Audio could not be played. Tap to try again.',
                    'loadingAudio': 'Loading audio…'}
        for path in sorted((ROOT / 'locales').glob('*/storybook.json')):
            catalog = json.loads(path.read_text())
            actual = {key: catalog[key] for key in expected if key in catalog}
            self.assertEqual(actual, expected if path.parent.name == 'en' else {}, path)

    def test_classic_never_earns_the_credit(self):
        self.assert_rejected(self.CLASSIC, 'Voice unavailable on this device')


class StorybookResumePromptCatalogTests(unittest.TestCase):
    def test_every_storybook_catalog_has_a_named_page_resume_prompt(self):
        english = json.loads((ROOT / 'locales/en/storybook.json').read_text())['resumePrompt']
        self.assertEqual(english, 'Continue from Page {page}?')
        self.assertEqual(english.count('{page}'), 1)
        for path in sorted((ROOT / 'locales').glob('*/storybook.json')):
            catalog = json.loads(path.read_text())
            prompt = catalog.get('resumePrompt')
            self.assertIsInstance(prompt, str, path)
            self.assertEqual(prompt.count('{page}'), 1, path)
            self.assertNotIn('{pagePrefix}', prompt, path)
            if path.parent.name != 'en':
                self.assertNotEqual(prompt, english, path)
                self.assertNotIn('Continue from', prompt, path)

    def test_story_runtimes_fill_resume_prompts_from_the_catalog(self):
        for name in ('storybook.js', 'storybook-rosary.js'):
            source = (ROOT / name).read_text()
            self.assertIn("messages.resumePrompt", source, name)
            self.assertIn("'{page}'", source, name)
            self.assertNotIn('Continue from', source, name)


class TravelShelfHistoricalViewTests(unittest.TestCase):
    FILES = ('ar/travel.html', 'fr/travel.html', 'es/travel.html', 'pt/travel.html', 'it/travel.html', 'pl/travel.html')

    def pin_view(self, file, data):
        from i18n.keyed_master import strip_generated_locale_nav
        from i18n.qadisha_kadisha_meta import preimage_text as kadisha_preimage
        from i18n.annaya_mass_dated import strip as am_strip
        from i18n.store_nav import strip as store_strip
        restored = page_repairs.restore(data).decode('utf-8')
        return strip_generated_locale_nav(am_strip(file, store_strip(kadisha_preimage(ROOT, file, restored).encode('utf-8'))))

    def test_local_shelf_links_stay_and_restore_recovers_frozen_travel_hashes(self):
        import hashlib
        files = json.loads((ROOT / 'scripts/qa/fixtures/travel-authored-heads-f6e0d947.json').read_text())['files']
        for file in self.FILES:
            lang = file.split('/')[0]
            raw = (ROOT / file).read_bytes()
            header = page_repairs.HEADER.search(raw.decode())[0]
            self.assertIn(f'href="/{lang}/stories"', header, file)
            self.assertEqual(hashlib.sha256(self.pin_view(file, raw)).hexdigest(), files[file]['fileSha256'], file)

    def test_travel_shelf_restore_does_not_mask_unrelated_or_unrecorded_drift(self):
        import hashlib
        files = json.loads((ROOT / 'scripts/qa/fixtures/travel-authored-heads-f6e0d947.json').read_text())['files']
        file = 'fr/travel.html'
        original = (ROOT / file).read_bytes()
        title_start = original.index(b'<title>') + 7
        drift = original[:title_start] + bytes([original[title_start] ^ 1]) + original[title_start + 1:]
        self.assertNotEqual(hashlib.sha256(self.pin_view(file, drift)).hexdigest(), files[file]['fileSha256'])
        wrong = original.replace(b'href="/fr/stories"', b'href="/fr/story"', 1)
        self.assertNotEqual(hashlib.sha256(self.pin_view(file, wrong)).hexdigest(), files[file]['fileSha256'])
        page_repairs.record.cache_clear()
        data = json.loads((ROOT / 'scripts/i18n/page_repairs.json').read_text())
        data['pages']['fr/travel']['menuLinks'].pop('/fr/stories')
        original_record = page_repairs.record
        try:
            page_repairs.record = lambda root: data
            self.assertNotEqual(hashlib.sha256(self.pin_view(file, original)).hexdigest(), files[file]['fileSha256'])
        finally:
            page_repairs.record = original_record
            page_repairs.record.cache_clear()

    def test_apply_rebuilds_live_travel_from_historical_header_and_keeps_body_drift_visible(self):
        import hashlib
        registry = json.loads((ROOT / 'locales/registry.json').read_text())
        page = (ROOT / 'fr/travel.html').read_text()
        sealed = page_repairs.restore(page)
        self.assertEqual(page_repairs.apply(ROOT, registry, sealed), page)
        drifted = sealed.replace('<main', '<main data-unreviewed="true"', 1)
        rebuilt = page_repairs.apply(ROOT, registry, drifted)
        files = json.loads((ROOT / 'scripts/qa/fixtures/travel-authored-heads-f6e0d947.json').read_text())['files']
        self.assertNotEqual(hashlib.sha256(self.pin_view('fr/travel.html', rebuilt.encode())).hexdigest(), files['fr/travel.html']['fileSha256'])


if __name__=='__main__':unittest.main()
