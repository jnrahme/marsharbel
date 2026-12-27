"""English-master home rendering rejects stale or incomplete translations."""
import copy
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
from bs4 import BeautifulSoup
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n import saint_review_labels as labels
from i18n.home_mirror import render_home, mark_home_prayer_disclosures, PRAYER_DISCLOSURE_CONTROLS
from i18n.catalog import published_home_locales
sys.path.insert(0, str(ROOT / 'scripts/qa'))
from test_home_order import BothDirections, EnglishPages, LastChange, PrayerInNeed, Translations  # noqa: F401  The order is checked in the same QA step.

class HomeMirrorTests(unittest.TestCase):
    def setUp(self):
        self.registry = json.loads((ROOT/'locales/registry.json').read_text())
        self.copy = json.loads((ROOT/'locales/en/home-copy.json').read_text())
        # Use real daily cards so the fixture meets the same translation rule as production.
        german = json.loads((ROOT/'locales/de/home-copy.json').read_text())
        self.copy.update({key: value for key, value in german.items() if key.startswith('home.saintDay.')})
        # Explicit English-copy test fixture retains the reviewed DE handoff notice.
        qualifier = json.loads((ROOT/'locales/de/encyclopedia-trail.json').read_text())['englishQualifier']
        for _, _, key in PRAYER_DISCLOSURE_CONTROLS:
            self.copy[key] += ' ' + qualifier

    def test_chinese_home_routes_published_travel_and_discloses_english_once(self):
        from i18n.page_mirror import twin_routes
        rendered = BeautifulSoup(render_home(ROOT, self.registry, 'zh-Hans'), 'html.parser')
        qualifier = json.loads((ROOT/'locales/zh-Hans/encyclopedia-trail.json').read_text())['englishQualifier']
        twins = twin_routes(self.registry, 'zh-Hans')
        for anchor in rendered.select('header a[href]'):
            href = anchor['href']
            self.assertNotIn(href.rstrip('/') or '/', {key for key,value in twins.items() if key != value})
            if href.startswith('/') and not href.startswith('/zh-Hans/'):
                self.assertEqual(anchor.get('hreflang'), 'en')
                self.assertEqual(anchor.get_text().count(qualifier), 1)
                self.assertEqual(len(anchor.select('span.enc-language')), 1)
        for slug in ('visit-annaya','annaya-tour','bekaa-kafra','our-lady-of-lebanon-harissa','cedars-of-god-lebanon','bkerke-maronite-patriarchate','qadisha-valley','qannoubine-monastery','qozhaya-monastery','saint-charbel-places-lebanon','saint-charbel-hermitage','saint-charbel-trail'):
            self.assertIsNotNone(rendered.select_one(f'header a[href="/zh-Hans/{slug}"]'))

    def test_review_labels_follow_the_pack_and_not_the_page_language(self):
        from i18n.saint_review_labels import MARKER, MODEL_REVIEW, label_key
        from i18n.catalog import read_json
        manifest = read_json(ROOT / 'locales/saint-of-day.json')['entries']
        english = read_json(ROOT / 'locales/en/saint-of-day.json')
        for lang in ('ar', 'de', 'fr'):
            labels = read_json(ROOT / f'locales/{lang}/saint-review-labels.json')
            soup = BeautifulSoup(render_home(ROOT, self.registry, lang), 'html.parser')
            locale = read_json(ROOT / f'locales/{lang}/saint-of-day.json')
            for day, entry in manifest.items():
                nodes = soup.select(f'template[data-saint-date="{day}"] [{MARKER}]')
                expected = label_key(day, entry, english[day], locale[day], lang)
                self.assertEqual(len(nodes), int(expected is not None), (lang, day))
                if expected:
                    self.assertEqual(nodes[0][MARKER], expected)
                    self.assertEqual(nodes[0].string, labels[expected])
                    self.assertFalse(nodes[0].has_attr('lang') or nodes[0].has_attr('dir'), 'the label is in the language of the page')
        known = {'translationStatus': next(iter(MODEL_REVIEW))}
        self.assertEqual(label_key('2026-12-15', known, 'Original', 'Translated', 'ar'), 'translationUnderReview')
        with self.assertRaisesRegex(ValueError, 'Missing Saint of the Day translation'):
            label_key('2026-12-15', known, 'Original', 'Original', 'ar')
        self.assertIsNone(label_key('2026-12-15', known, 'Original', 'Original', 'en'))
        self.assertIsNone(label_key('2026-12-15', {'translationStatus': 'native-reviewed'}, 'Original', 'Translated', 'ar'))
        with self.assertRaisesRegex(ValueError, 'Missing Saint of the Day translation'):
            label_key('2026-12-22', known, 'Original', 'Original', 'ar')
        english_pack = {field: 'English' for field in FIELDS}
        with self.assertRaisesRegex(ValueError, 'Missing Saint of the Day translation'):
            label_key('2026-12-22', known, english_pack, {**english_pack, 'monogram': 'A'}, 'ar')
        self.assertEqual(label_key('2026-12-22', known, english_pack, {**english_pack, 'story': 'Translated'}, 'ar'), 'translationUnderReview')
        self.assertNotIn(MARKER, (ROOT / 'index.html').read_text())

    def test_main_structure_and_asset_paths_preserved(self):
        # English copy is an explicit test fixture, never a published locale.
        rendered = BeautifulSoup(render_home(ROOT, self.registry, 'de', self.copy), 'html.parser')
        from i18n.home_order import shared  # The film and the sourcing note are English only.
        source = BeautifulSoup(shared((ROOT/'index.html').read_bytes()), 'html.parser')
        line = rendered.select_one('#home-letter-form button > span')  # The words with "(Englisch)". English has the words alone.
        line.select_one('.enc-language').decompose()
        line.unwrap()
        from i18n.english_links import strip
        strip(rendered)  # The signs behind links into English. English has none.
        def structure(node):
            return [(n.name, n.get('class'), n.get('id')) for n in node.find_all()]
        self.assertEqual(structure(source.main), structure(rendered.main))
        self.assertEqual(rendered.html['lang'], 'de')
        self.assertEqual(rendered.select_one('link[rel=canonical]')['href'], 'https://marsharbel.com/de/')
        self.assertEqual(rendered.select_one('video')['data-src-mp4'], '/media/hero/home-hero-full.mp4?v=1')
        self.assertIn('/home.css', rendered.select_one('link[rel=stylesheet]')['href'])

    def test_localized_metadata_schema_and_reciprocal_home_cluster(self):
        title_key = next(key for key in self.copy if key.startswith('home.metadata.saint-charbel-mar-charbel-life-miracles'))
        self.copy[title_key] = 'Lokaler Seitentitel'
        rendered = BeautifulSoup(render_home(ROOT,self.registry,'de',self.copy),'html.parser')
        self.assertEqual(rendered.title.get_text(),'Lokaler Seitentitel')
        self.assertEqual(rendered.select_one('meta[property="og:title"]')['content'],'Lokaler Seitentitel')
        self.assertEqual(rendered.select_one('meta[property="og:locale"]')['content'],'de_DE')
        self.assertEqual({n['hreflang']:n['href'] for n in rendered.select('link[hreflang]')},
            {**{code:self.registry['site']+self.registry['locales'][code]['home'] for code in published_home_locales(self.registry)},'x-default':self.registry['site']+'/'})
        self.assertEqual(rendered.select_one('link[hreflang="zh-Hans"]')['href'],'https://marsharbel.com/zh-Hans/')
        graph=json.loads(rendered.select_one('script[type="application/ld+json"]').string)['@graph']
        page=next(item for item in graph if item['@type']=='WebPage')
        self.assertEqual((page['name'],page['url'],page['inLanguage']),('Lokaler Seitentitel','https://marsharbel.com/de/','de'))

    def test_locale_home_links_use_published_twins(self):
        from i18n.catalog import page_url,topic_locales
        for lang in self.registry['homepageMirrors']['renderLocales']:
            rendered=BeautifulSoup(render_home(ROOT,self.registry,lang),'html.parser')
            links={a['href'] for a in rendered.select('a[href]') if not a.has_attr('hreflang')}
            for topic,cfg in self.registry['topics'].items():
                if lang not in topic_locales(self.registry,topic): continue
                master=cfg['relatedEnglish']
                source=BeautifulSoup((ROOT/'index.html').read_text(),'html.parser')
                from urllib.parse import urljoin,urlsplit
                master_links={urlsplit(urljoin('/',a['href'])).path.rstrip('/') for a in source.select('a[href]') if not a.has_attr('hreflang')}
                if master.rstrip('/') not in master_links:continue
                expected=page_url(self.registry,lang,topic)
                for config in self.registry.get('exactMirrors',{}).values():
                    if config['english']==master and lang in config['routes']:expected=config['routes'][lang]
                self.assertIn(expected,links,f'{lang}: missing {topic} twin')
                self.assertNotIn(master,links,f'{lang}: English {topic} leaked instead of its twin')
            routes=json.loads((ROOT/'locale-routes.js').read_text().split('=',1)[1].strip().rstrip(';'))['topics']
            gallery=routes.get('/gallery',{}).get(lang,'/gallery')
            destinations={a['href'] for a in rendered.select('a[href]')}
            self.assertIn(gallery,destinations,'Gallery link must be the published twin, else the English destination')

    def test_reviewed_prayer_controls_disclosed_on_every_home(self):
        for lang in self.registry['homepageMirrors']['renderLocales']:
            rendered = BeautifulSoup(render_home(ROOT, self.registry, lang), 'html.parser')
            catalog = json.loads((ROOT/f'locales/{lang}/home-copy.json').read_text())
            qualifier = json.loads((ROOT/f'locales/{lang}/encyclopedia-trail.json').read_text())['englishQualifier']
            for selector, href, key in PRAYER_DISCLOSURE_CONTROLS:
                anchor = rendered.select_one(selector)
                self.assertEqual(anchor['href'], href)
                self.assertEqual(catalog[key].count(qualifier), 1)
                self.assertEqual(anchor['hreflang'], 'en')
                self.assertEqual(anchor['aria-label'], catalog[key])
            youtube = rendered.select('a.promo-link[href*="#pray-along"]')
            self.assertEqual(len(youtube), 1)

    def test_prayer_disclosure_negative_controls(self):
        catalog = json.loads((ROOT/'locales/de/home-copy.json').read_text())
        qualifier = json.loads((ROOT/'locales/de/encyclopedia-trail.json').read_text())['englishQualifier']
        rendered = render_home(ROOT, self.registry, 'de')
        for mutation in ('target', 'missing', 'duplicate', 'label', 'qualifier', 'double'):
            with self.subTest(mutation=mutation):
                soup = BeautifulSoup(rendered, 'html.parser')
                changed = dict(catalog)
                anchor = soup.select_one('a.home-hero-cta2')
                if mutation == 'target': anchor['href'] = '/rosary-intro'
                elif mutation == 'missing': anchor.decompose()
                elif mutation == 'duplicate': anchor.insert_after(copy.deepcopy(anchor))
                elif mutation == 'label': anchor.string = 'Wrong label'
                elif mutation == 'qualifier': changed[PRAYER_DISCLOSURE_CONTROLS[0][2]] = 'No notice'
                elif mutation == 'double': changed[PRAYER_DISCLOSURE_CONTROLS[0][2]] += ' ' + qualifier
                with self.assertRaises(ValueError):
                    mark_home_prayer_disclosures(soup, 'de', changed, qualifier)

    def test_new_meditation_twin_requires_review(self):
        registry = copy.deepcopy(self.registry)
        registry['pageMirrors']['test-meditation'] = {
            'english': '/mystery-meditation', 'routes': {'de': '/de/meditation'},
            'renderLocales': ['de']}
        with self.assertRaisesRegex(ValueError, 'twin now exists'):
            render_home(ROOT, registry, 'de')

    def test_missing_key_fails(self):
        self.copy.pop(next(iter(self.copy)))
        with self.assertRaisesRegex(ValueError, 'missing/extra'): render_home(ROOT, self.registry, 'de', self.copy)

    def test_html_and_placeholder_drift_fail(self):
        key='home.runtime.monthly.next'
        self.copy[key]='Bad markup <b>text</b>'
        with self.assertRaisesRegex(ValueError, 'unsafe'):render_home(ROOT,self.registry,'de',self.copy)
        self.copy[key]='No month parameter'
        with self.assertRaisesRegex(ValueError, 'placeholders'):render_home(ROOT,self.registry,'de',self.copy)

FIELDS = ('heading', 'calendar', 'name', 'story', 'provenance', 'infoCta', 'sourceLabel')
MODEL = 'model-translated-independent-model-review-passed-not-native-reviewed'
COPY = {'shownInEnglish': 'Shown in English', 'translationUnderReview': 'Translation under review'}


class DecemberFallback(unittest.TestCase):
    def check_surfaces(self, day, lang, status, value, expected):
        entry = {'translationStatus': status}
        prefix = f'home.saintDay.{day}.'
        english = {prefix + key: 'English' for key in FIELDS}
        localized = {prefix + key: value for key in FIELDS}
        archive = {'entries': [{'date': day, 'entry': entry,
                                'copy': {'en': {key: 'English' for key in FIELDS},
                                         lang: {key: value for key in FIELDS}}}]}
        input_data = {'saint-of-day.json': {'entries': {day: entry}},
                      'home-copy.json': english, 'saint-day-archive.json': archive}
        home_body = ''.join(f'<span data-saint-key="{key}">{value}</span>' for key in FIELDS)
        home = BeautifulSoup(f'<template data-saint-date="{day}"><div data-saint-id="test" '
                             f'data-saint-date="{day}">{home_body}</div></template>', 'html.parser')
        archive_prose = ('<p class="news-lead-kicker"><span class="news-meta">Day</span></p>'
                         '<h3 class="news-lead-title">Name</h3><p class="news-lead-summary">Story</p>'
                         '<p class="news-meta">Calendar</p><p class="news-meta">Source</p>'
                         '<a class="news-lead-cta" href="/">Info</a>')
        archive_soup = BeautifulSoup(f'<main><article id="saint-day-{day}">{archive_prose}'
                                    '</article></main>', 'html.parser')
        with patch.object(labels, 'read_json', side_effect=lambda p: input_data[p.name]), \
             patch.object(labels, '_labels', return_value=COPY):
            labels.add_home_labels(Path('/fixture'), home, lang, localized)
            labels.add_archive_labels(Path('/fixture'), archive_soup, lang)
            for soup, n in [(home, 7), (archive_soup, 6)]:
                found = soup.select(f'[{labels.MARKER}]')
                self.assertEqual([node[labels.MARKER] for node in found], [expected] if expected else [])
                stamped = soup.select(f'[lang="en"][dir="ltr"]:not([{labels.MARKER}])')
                self.assertEqual(len(stamped), n if expected == 'shownInEnglish' else 0)
            labels.normalize_archive_labels(archive_soup, {'family': labels.FAMILY, 'lang': lang,
                                                           'root': Path('/fixture')})
            self.assertEqual(str(archive_soup.article), f'<article id="saint-day-{day}">{archive_prose}</article>')

    def test_scope_and_boundary_on_both_surfaces(self):
        cases = [('2026-12-22', 'ar', MODEL, 'English', 'rejected'),
                 ('2026-12-31', 'de', MODEL, 'English', 'rejected'),
                 ('2027-01-31', 'ar', MODEL, 'English', 'rejected'),
                 ('2027-02-01', 'ar', MODEL, 'English', None),
                 ('2026-12-22', 'fr', MODEL, 'English', None),
                 ('2026-12-22', 'ar', 'native-reviewed', 'English', None),
                 ('2026-12-22', 'ar', MODEL, 'Translated', 'translationUnderReview'),
                 ('2026-12-31', 'de', MODEL, 'Translated', 'translationUnderReview'),
                 ('2026-12-31', 'fr', MODEL, 'Translated', 'translationUnderReview')]
        for case in cases:
            with self.subTest(case=case):
                if case[-1] == 'rejected':
                    with self.assertRaisesRegex(ValueError, 'Missing Saint of the Day translation'):
                        self.check_surfaces(*case)
                else:
                    self.check_surfaces(*case)


if __name__ == '__main__': unittest.main()
