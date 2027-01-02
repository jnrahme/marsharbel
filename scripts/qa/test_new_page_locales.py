"""Negative controls for the PR new-page full-catalog gate."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from check_new_page_locales import added_paths, check, required_locales, public_page

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'scripts'))


class NewPageLocales(unittest.TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.registry = {'locales': {c: {} for c in ['en','ar','fr','es','pt','it','de','pl']},
                         'pageMirrors': {'fixture': {'master': 'new-page.html'}}}
        self.write('locales/registry.json', self.registry)
        master = '<html><head><title>Title</title></head><body><main><h1>Hello</h1></main></body></html>'
        (self.root/'new-page.html').write_text(master)
        self.contract = {'master': 'new-page.html', 'masterSha256': hashlib.sha256(master.encode()).hexdigest(),
                         'bindings': [
                             {'key':'page.title','selector':'title','kind':'text','nodeIndex':0,'source':'Title'},
                             {'key':'page.heading','selector':'h1','kind':'text','nodeIndex':0,'source':'Hello'}]}
        self.write('locales/en/fixture-bindings.json', self.contract)
        for code in self.registry['locales']:
            self.write(f'locales/{code}/fixture-copy.json', {'page.title':'Title','page.heading':'Hello'})

    def write(self, path, data):
        file = self.root/path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(json.dumps(data))

    def errors(self, added=None, base=None):
        return check(self.root, added or ['new-page.html'], base or self.registry)[1]

    def test_published_sponsor_pages_and_home_links_match_their_catalogs(self):
        from check_new_page_locales import sponsor_errors
        registry = json.loads((ROOT / 'locales/registry.json').read_text())
        self.assertEqual(sponsor_errors(ROOT, registry, registry), [])

    def test_russian_sponsors_require_one_owner_and_the_full_sponsor_check(self):
        from unittest.mock import patch
        page = 'ru/sponsors.html'
        route = '/ru/sponsors'
        old = {'locales': dict(self.registry['locales'])}
        self.registry['locales']['ru'] = {'home': '/ru/'}
        self.registry.update(homePublicationLocales=['en', 'ru'],
                             sponsorRoutes={'en': '/sponsors', 'ru': route})
        self.write('locales/registry.json', self.registry)
        (self.root / 'ru').mkdir()
        html = '<html lang="ru"><link rel="canonical" href="https://marsharbel.com/ru/sponsors"></html>'
        (self.root / page).write_text(html)
        (self.root / 'sponsors.html').write_text('<html lang="en"></html>')
        for paths in ([page], [page, 'sponsors.html'], ['sponsors.html', page]):
            with self.subTest(paths=paths), patch('check_new_page_locales.sponsor_errors',
                                                   return_value=['catalog drift']) as validate:
                self.assertEqual(self.errors(paths, old), ['catalog drift'])
                validate.assert_called_once_with(self.root, self.registry, old)
        for bad in (html.replace('lang="ru"', 'lang="en"'), html.replace(route, '/ru/other'),
                    html.replace('</html>', '<link rel="canonical" href="https://marsharbel.com/ru/sponsors"></html>')):
            (self.root / page).write_text(bad)
            self.assertIn('expected a published Russian route', self.errors([page], old)[0])
        (self.root / page).write_text(html)
        for fields in ({'sponsorRoutes': None}, {'sponsorRoutes': {'en': '/sponsors', 'ru': '/ru/other'}},
                       {'homePublicationLocales': ['en']},
                       {'pageMirrors': {'other': {'routes': {'ru': route}, 'renderLocales': ['ru']}}}):
            self.write('locales/registry.json', dict(self.registry, **fields))
            self.assertIn('expected a published Russian route', self.errors([page], old)[0])

    def test_sponsor_pages_require_complete_routes_and_keyed_copy(self):
        from i18n.sponsors import sponsor_copy
        (self.root / 'sponsors.html').write_text('<html lang="en"></html>')
        for routes in [None, {'en': '/sponsors'}]:
            self.write('locales/registry.json', dict(self.registry, sponsorRoutes=routes))
            self.assertIn('Missing sponsor language coverage', self.errors(['sponsors.html']))
        path = 'locales/ar/sponsors-copy.json'
        copy = json.loads((ROOT / path).read_text())['copy']
        self.write(path, {'copy': copy})
        self.assertEqual(sponsor_copy(self.root, 'ar'), copy)
        for key in ('missing', 'markup', 'placeholder'):
            with self.subTest(key=key):
                altered = dict(copy)
                if key == 'missing':
                    del altered['aiswarm.visit']
                else:
                    altered['aiswarm.visit'] = '<b>Visit</b>' if key == 'markup' else '{url}'
                self.write(path, {'copy': altered})
                with self.assertRaises(ValueError):
                    sponsor_copy(self.root, 'ar')

    def test_candle_requires_registered_address_all_languages_and_isolation(self):
        page = 'light/charbel.html'
        row = {'id': 'charbel', 'address': '/light/charbel', 'status': 'live'}
        self.write('content/candles/candles.json', {'candles': [row]})
        self.registry['locales'] = json.loads((ROOT / 'locales/registry.json').read_text())['locales']
        self.write('locales/registry.json', self.registry)
        for code in self.registry['locales']:
            path = f'locales/{code}/candles.json'
            self.write(path, json.loads((ROOT / path).read_text()))
        html = (ROOT / page).read_text()
        (self.root / 'light').mkdir()
        (self.root / page).write_text(html)
        self.assertEqual(self.errors([page]), [])
        for before, after, reason in [('noindex,nofollow', 'index,follow', 'noindex'),
                                      ('"ar":{', '"unknown":{', 'languages'),
                                      ('"dir":"rtl"', '"dir":"ltr"', 'ar candle')]:
            with self.subTest(reason=reason):
                (self.root / page).write_text(html.replace(before, after, 1))
                self.assertTrue(any(reason in e for e in self.errors([page])))
        (self.root / page).write_text(html)
        (self.root / 'sitemap.xml').write_text('<loc>https://marsharbel.com/light/charbel</loc>')
        self.assertTrue(any('sitemap' in e for e in self.errors(['new-page.html'])))
        self.write('content/candles/candles.json', {'candles': [dict(row, status='draft')]})
        self.assertTrue(any('pageMirrors' in e for e in self.errors([page])))

    def test_reading_candle_requires_the_declared_languages_and_their_exact_verses(self):
        page = 'light/maroun.html'
        config = 'content/candles/candles.json'
        row = next(r for r in json.loads((ROOT / config).read_text())['pages'] if r['id'] == 'maroun')
        self.write(config, {'candles': [], 'pages': [row]})
        self.registry['locales'] = json.loads((ROOT / 'locales/registry.json').read_text())['locales']
        self.write('locales/registry.json', self.registry)
        for code in row['languages']:
            path = f'locales/{code}/candles.json'
            self.write(path, json.loads((ROOT / path).read_text()))
        html = (ROOT / page).read_text()
        (self.root / 'light').mkdir()
        (self.root / page).write_text(html)
        self.assertEqual(self.errors([page]), [])
        (self.root / page).write_text(html.replace('"prayer":"', '"prayer":"x', 1))
        self.assertTrue(any('en candle text' in error for error in self.errors([page])))
        (self.root / page).write_text(html)
        self.write(config, {'candles': [], 'pages': [dict(row, languages=['en'])]})
        self.assertTrue(any('languages' in error for error in self.errors([page])))

    def test_candle_template_rejects_literal_text_and_labels(self):
        from check_i18n_policy import candle_template_errors
        path = self.root / 'src/pages/candle.tpl'
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text('<img alt="{{alt}}"><p>{{prayer}}</p>')
        self.assertEqual(candle_template_errors(self.root), [])
        path.write_text('<img alt="Unkeyed image"><p>Unkeyed prayer</p>')
        self.assertEqual(len(candle_template_errors(self.root)), 2)

    def enable_english_first(self):
        from english_first_saint_books import PAGES, APPROVAL
        self.write('locales/english-first-saint-books.json', {'schema': 1, 'approvalMessageId': APPROVAL, 'until': 'native-review', 'pages': PAGES})
        original = (self.root/'new-page.html').read_text()
        (self.root/'lucy-story.html').write_text(original.replace('<html>', '<html lang="en">'))
        self.registry['pageMirrors']['fixture']['master'] = 'lucy-story.html'
        self.write('locales/registry.json', self.registry)
        self.contract['master'] = 'lucy-story.html'
        self.contract['masterSha256'] = hashlib.sha256((self.root/'lucy-story.html').read_bytes()).hexdigest()
        self.write('locales/en/fixture-bindings.json', self.contract)
        self.write('content/books/lucy-story/book.json', {'id': 'bk-lucy', 'pageUrl': '/lucy-story', 'locales': ['en']})
        for code in self.registry['locales']:
            if code != 'en': (self.root/f'locales/{code}/fixture-copy.json').unlink()

    def test_exact_english_first_passes_with_full_english_keys(self):
        self.enable_english_first()
        self.assertEqual(self.errors(['lucy-story.html']), [])

    def test_english_first_does_not_exempt_other_routes(self):
        self.enable_english_first()
        self.assertTrue(self.errors(['new-page.html']))

    def test_english_first_cannot_expand_routes(self):
        self.enable_english_first()
        path = self.root/'locales/english-first-saint-books.json'
        data = json.loads(path.read_text()); data['pages']['michael-story.html'] = 'bk-michael'
        self.write(str(path.relative_to(self.root)), data)
        with self.assertRaisesRegex(ValueError, 'four approved routes'): self.errors(['lucy-story.html'])

    def test_english_first_expansion_needs_exact_list_and_approval(self):
        from english_first_saint_books import ALL_PAGES, APPROVAL, EXPANSION_APPROVAL, PAGE_EXT_APPROVAL
        self.enable_english_first()
        path = self.root/'locales/english-first-saint-books.json'
        full = {'schema': 1, 'approvalMessageId': APPROVAL, 'until': 'native-review',
                'expansionApprovalMessageId': EXPANSION_APPROVAL,
                'pageExtensionApprovalMessageId': PAGE_EXT_APPROVAL,
                'pageExtensionApprovalId': 'D-EN-FIRST-EXT-20261205', 'pages': dict(ALL_PAGES)}
        self.write(str(path.relative_to(self.root)), full)
        self.assertEqual(self.errors(['lucy-story.html']), [])
        for mutate in (lambda d: d['pages'].update({'st-unlisted.html': None}),
                       lambda d: d['pages'].pop('st-lucy.html'),
                       lambda d: d['pages'].pop('saint-charbel-christmas-week.html'),
                       lambda d: d.update({'expansionApprovalMessageId': 'wamid.other'}),
                       lambda d: d.pop('expansionApprovalMessageId'),
                       lambda d: d.update({'pageExtensionApprovalMessageId': 'wamid.other'}),
                       lambda d: d.pop('pageExtensionApprovalMessageId'),
                       lambda d: d.update({'pageExtensionApprovalId': 'D-OTHER'})):
            data = json.loads(json.dumps(full)); mutate(data)
            self.write(str(path.relative_to(self.root)), data)
            with self.assertRaisesRegex(ValueError, 'four approved routes'): self.errors(['lucy-story.html'])

    def enable_english_first_novena(self):
        from english_first_saint_books import ALL_PAGES, APPROVAL, EXPANSION_APPROVAL, PAGE_EXT_APPROVAL
        self.write('locales/english-first-saint-books.json', {'schema': 1, 'approvalMessageId': APPROVAL, 'until': 'native-review',
            'expansionApprovalMessageId': EXPANSION_APPROVAL,
            'pageExtensionApprovalMessageId': PAGE_EXT_APPROVAL,
            'pageExtensionApprovalId': 'D-EN-FIRST-EXT-20261205', 'pages': dict(ALL_PAGES)})
        original = (self.root/'new-page.html').read_text()
        (self.root/'saint-charbel-novena-day-1.html').write_text(original.replace('<html>', '<html lang="en">'))
        self.registry['pageMirrors']['fixture']['master'] = 'saint-charbel-novena-day-1.html'
        self.write('locales/registry.json', self.registry)
        self.contract['master'] = 'saint-charbel-novena-day-1.html'
        self.contract['masterSha256'] = hashlib.sha256((self.root/'saint-charbel-novena-day-1.html').read_bytes()).hexdigest()
        self.write('locales/en/fixture-bindings.json', self.contract)
        for code in self.registry['locales']:
            if code != 'en': (self.root/f'locales/{code}/fixture-copy.json').unlink()

    def test_store_product_hold_is_exact_and_needs_its_approval(self):
        from english_first_saint_books import STORE_APPROVAL, STORE_PAGES
        self.enable_english_first_novena()
        path = 'locales/english-first-saint-books.json'
        data = json.loads((self.root / path).read_text())
        data['pages'] = {k: v for k, v in data['pages'].items() if not k.startswith('store/')}
        data.pop('storeProductsApproval', None)
        self.write(path, data)
        (self.root / 'store').mkdir(exist_ok=True)
        page = next(iter(STORE_PAGES))
        for name in (page, 'store/another-piece.html'):
            (self.root / name).write_text('<html lang="en"></html>')
        self.assertTrue(self.errors([page]))
        data['pages'].update(STORE_PAGES)
        self.write(path, data)
        with self.assertRaises(ValueError):
            self.errors([page])
        data['storeProductsApproval'] = STORE_APPROVAL
        self.write(path, data)
        self.assertEqual(self.errors([page]), [])
        self.assertTrue(self.errors(['store/another-piece.html']))
        data['pages']['store/another-piece.html'] = None
        self.write(path, data)
        with self.assertRaises(ValueError):
            self.errors([page])

    def test_art_hold_requires_approval_and_never_covers_another_page(self):
        from unittest.mock import patch
        from english_first_saint_books import ART_REASON
        self.enable_english_first_novena()
        path = 'locales/english-first-saint-books.json'
        data = json.loads((self.root / path).read_text())
        data['pages']['art.html'] = None
        data.update(artApproval='PENDING', artReason=ART_REASON)
        self.write(path, data)
        (self.root / 'art.html').write_text('<html lang="en"></html>')
        with patch('english_first_saint_books.ART_APPROVAL', 'PENDING'):
            self.assertTrue(self.errors(['art.html']))
        with patch('english_first_saint_books.ART_APPROVAL', 'fixture'):
            data['artApproval'] = 'fixture'
            self.write(path, data)
            self.assertEqual(self.errors(['art.html']), [])
            archive = 'art/lebanese-saints.html'
            (self.root / 'art').mkdir()
            (self.root / archive).write_text('<html lang="en"></html>')
            self.assertTrue(self.errors([archive]))
            data['pages'][archive] = None
            self.write(path, data)
            self.assertEqual(self.errors(['art.html', archive]), [])
            (self.root / 'art/other.html').write_text('<html lang="en"></html>')
            self.assertTrue(self.errors(['art/other.html']))
            self.assertTrue(self.errors(['new-page.html']))
            data['pages']['new-page.html'] = None
            self.write(path, data)
            with self.assertRaises(ValueError):
                self.errors(['new-page.html'])

    def test_english_first_novena_day_page_passes(self):
        self.enable_english_first_novena()
        self.assertEqual(self.errors(['saint-charbel-novena-day-1.html']), [])


    def test_english_first_novena_config_does_not_exempt_other_routes(self):
        self.enable_english_first_novena()
        self.assertTrue(self.errors(['new-page.html']))

    def test_english_first_saint_page_rejects_non_english_stub(self):
        from english_first_saint_books import ALL_PAGES, APPROVAL, EXPANSION_APPROVAL, isolation_errors
        self.enable_english_first()
        (self.root/'st-lucy.html').write_text('<html lang="en"><head></head><body></body></html>')
        (self.root/'ar').mkdir(exist_ok=True); (self.root/'ar/st-lucy.html').write_text('<html lang="ar"></html>')
        errs = isolation_errors(self.root, 'st-lucy.html', self.registry)
        self.assertTrue(any('non-English stub' in e for e in errs))

    def test_english_first_keeps_binding_coverage(self):
        self.enable_english_first()
        self.contract['bindings'].pop()
        self.write('locales/en/fixture-bindings.json', self.contract)
        self.write('locales/en/fixture-copy.json', {'page.title':'Title'})
        self.assertTrue(any('unkeyed master text' in e for e in self.errors(['lucy-story.html'])))

    def test_english_first_rejects_hreflang(self):
        self.enable_english_first()
        path = self.root/'lucy-story.html'; path.write_text(path.read_text().replace('</head>', '<link hreflang="ar" href="/ar/lucy-story"/></head>'))
        self.assertTrue(any('hreflang' in e for e in self.errors(['lucy-story.html'])))

    def test_english_first_rejects_stub_and_sitemap(self):
        self.enable_english_first()
        path=self.root/'ar/lucy-story.html'; path.parent.mkdir(); path.write_text('<html lang="ar"></html>')
        (self.root/'sitemap.xml').write_text('<url><loc>https://marsharbel.com/ar/lucy-story</loc></url>')
        errors=self.errors(['lucy-story.html'])
        self.assertTrue(any('stub/page' in e for e in errors))
        self.assertTrue(any('sitemap entry' in e for e in errors))

    def test_english_first_rejects_render_registration(self):
        self.enable_english_first()
        self.registry['pageMirrors']['fixture'].update(routes={'ar':'/ar/lucy-story'},renderLocales=['ar'])
        self.write('locales/registry.json',self.registry)
        self.assertTrue(any('route/render' in e for e in self.errors(['lucy-story.html'])))

    def test_english_first_rejects_unregistered_language_stub(self):
        self.enable_english_first()
        path=self.root/'zz/lucy-story.html'; path.parent.mkdir(); path.write_text('<html lang="zz"></html>')
        self.assertTrue(any('stub/page' in e for e in self.errors(['lucy-story.html'])))

    def test_english_first_rejects_stub_without_english_master_on_unrelated_update(self):
        self.enable_english_first()
        (self.root/'lucy-story.html').unlink()
        path=self.root/'ar/lucy-story.html'; path.parent.mkdir(); path.write_text('<html lang="ar"></html>')
        self.assertTrue(any('stub/page' in e for e in self.errors(['src/pages/unrelated.html'])))

    def test_english_first_allows_unbuilt_book_without_locale_outputs(self):
        self.enable_english_first()
        (self.root/'lucy-story.html').unlink()
        self.assertEqual(self.errors(['src/pages/unrelated.html']), [])

    def test_complete_catalogs_pass(self):
        self.assertEqual(self.errors(), [])

    def test_english_only_new_page_fails(self):
        for code in self.registry['locales']:
            if code != 'en': (self.root/f'locales/{code}/fixture-copy.json').unlink()
        self.assertEqual(len(self.errors()), 7)

    def test_unregistered_page_fails(self):
        self.registry['pageMirrors'] = {}
        self.write('locales/registry.json', self.registry)
        self.assertIn('register exactly one', self.errors()[0])

    def test_missing_key_fails(self):
        self.write('locales/fr/fixture-copy.json', {'page.title':'Titre'})
        self.assertIn('missing/extra message keys', self.errors()[0])

    def test_empty_key_fails(self):
        self.write('locales/de/fixture-copy.json', {'page.title':'Titel','page.heading':''})
        self.assertIn('unsafe or empty', self.errors()[0])

    def test_placeholders_must_match(self):
        self.write('locales/es/fixture-copy.json', {'page.title':'Título {name}','page.heading':'Hola'})
        self.assertIn('placeholders differ', self.errors()[0])

    def test_ui_only_keys_cannot_hide_unkeyed_body(self):
        self.contract['bindings'].pop()
        self.write('locales/en/fixture-bindings.json', self.contract)
        self.write('locales/en/fixture-copy.json', {'page.title':'Title'})
        self.assertTrue(any('unkeyed master text: Hello' in e for e in self.errors()))

    def test_unrelated_bindings_master_fails(self):
        self.contract['master'] = 'unrelated.html'
        self.write('locales/en/fixture-bindings.json', self.contract)
        self.assertIn('not unrelated text', self.errors()[0])

    def test_fake_locale_registry_cannot_hide_english_page(self):
        self.registry['locales']['fake'] = {}
        self.write('locales/registry.json',self.registry)
        (self.root/'fake').mkdir()
        (self.root/'fake/new.html').write_text('<html lang=en></html>')
        self.assertIn('register exactly one', self.errors(['fake/new.html'])[0])

    def test_unkeyed_metadata_attribute_fails(self):
        file=self.root/'new-page.html'
        file.write_text(file.read_text().replace('</head>','<meta name="description" content="Unkeyed"></head>'))
        self.contract['masterSha256']=hashlib.sha256(file.read_bytes()).hexdigest()
        self.write('locales/en/fixture-bindings.json', self.contract)
        self.assertTrue(any('unkeyed content attribute' in e for e in self.errors()))

    def test_root_page_mislabeled_as_locale_does_not_bypass(self):
        (self.root/'unregistered.html').write_text('<html lang=fr></html>')
        self.assertIn('register exactly one', self.errors(['unregistered.html'])[0])

    def test_stale_master_pin_fails(self):
        self.contract['masterSha256'] = '0'*64
        self.write('locales/en/fixture-bindings.json', self.contract)
        self.assertIn('master changed', self.errors()[0])

    def test_prepush_master_digest_rejects_drift_without_rewriting_pin(self):
        from check_master_digests import check as check_master_digests
        master = self.root / 'new-page.html'
        bindings = self.root / 'locales/en/fixture-bindings.json'
        before = bindings.read_bytes()
        self.assertEqual(check_master_digests(self.root, {'new-page.html'}), (1, []))
        master.write_text(master.read_text().replace('Hello', 'Changed'))
        count, errors = check_master_digests(self.root, {'new-page.html'})
        self.assertEqual(count, 1)
        self.assertIn('master changed', errors[0])
        self.assertEqual(bindings.read_bytes(), before)
        self.assertEqual(check_master_digests(self.root, {'unrelated.html'}), (0, []))
        self.assertEqual(check_master_digests(self.root, {'locales/en/fixture-bindings.json'}), (count, errors))
        self.assertEqual(check_master_digests(self.root, {'locales/en/fixture-copy.json'}), (count, errors))
        bindings.unlink()
        self.assertIn('changed binding file is missing',
                      check_master_digests(self.root, {'locales/en/fixture-bindings.json'})[1][0])

    def test_prepush_rejects_committed_or_staged_drift_masked_by_unstaged_restore(self):
        from check_master_digests import changed_paths, check as guard

        def git(*args):
            return subprocess.check_output(['git', '-C', str(self.root), *args], text=True).strip()

        git('init', '-q')
        git('config', 'user.name', 'Fixture')
        git('config', 'user.email', 'fixture@example.invalid')
        git('add', '.')
        git('commit', '-qm', 'base')
        base = git('rev-parse', 'HEAD')
        master = self.root / 'new-page.html'
        original = master.read_text()
        changed = original.replace('Hello', 'Changed')
        master.write_text(changed)
        git('add', 'new-page.html')
        master.write_text(original)
        self.assertEqual(git('diff', '--name-only', base, '--'), '')  # former selector misses it
        count, errors = guard(self.root, *changed_paths(self.root, base))
        self.assertEqual(count, 1)
        self.assertIn('commit or revert local changes', errors[0])
        git('commit', '-qm', 'stale master')  # stages still differ from disk
        self.assertEqual(git('diff', '--name-only', base, '--'), '')
        count, errors = guard(self.root, *changed_paths(self.root, base))
        self.assertEqual(count, 1)
        self.assertIn('commit or revert local changes', errors[0])
        master.write_text(changed)
        self.assertIn('master changed', guard(self.root, *changed_paths(self.root, base))[1][0])

    def test_prepush_malformed_binding_blocks_only_relevant_changes(self):
        from check_master_digests import check as guard
        path = self.root / 'locales/en/fixture-bindings.json'
        path.write_text('{broken')
        self.assertEqual(guard(self.root, {'unrelated.html'}), (0, []))
        for relative in ('new-page.html', 'locales/en/fixture-bindings.json',
                         'locales/en/fixture-copy.json'):
            with self.subTest(relative=relative):
                self.assertIn('cannot read master binding', guard(self.root, {relative})[1][0])

    def test_prepush_malformed_home_binding_is_scoped_to_home_inputs(self):
        from check_master_digests import check as guard
        self.registry['homepageMirrors'] = {'master': 'index.html', 'renderLocales': ['ar']}
        self.write('locales/registry.json', self.registry)
        path = self.root / 'locales/en/home-bindings.json'
        path.write_text('{broken')
        self.assertEqual(guard(self.root, {'unrelated.html'}), (0, []))
        for relative in ('index.html', 'locales/en/home-bindings.json', 'locales/en/home-copy.json'):
            with self.subTest(relative=relative):
                self.assertIn('cannot read master binding', guard(self.root, {relative})[1][0])

    def test_hi_th_activate_when_in_base_not_candidate_only(self):
        self.assertNotIn('hi', required_locales(self.registry))
        base = {'locales': {'hi':{},'th':{},'zh-Hans':{}}}
        self.assertEqual(len(self.errors(base=base)), 3)
        for code in ['hi','th','zh-Hans']:
            self.write(f'locales/{code}/fixture-copy.json', {'page.title':'Title','page.heading':'Hello'})
        self.assertEqual(self.errors(base=base), [])

    def test_adding_source_without_public_output_is_not_a_new_url(self):
        self.assertEqual(self.errors(['src/pages/new-page.html']), [])
        self.assertFalse(public_page('templates/fixture.html'))

    def test_added_locale_page_does_not_create_new_english_requirement(self):
        (self.root/'ar').mkdir()
        (self.root/'ar/new-page.html').write_text('<html lang=ar></html>')
        self.assertEqual(self.errors(['ar/new-page.html']), [])

    def test_russian_slice_when_base_predates_the_language(self):
        base = {'locales': self.registry['locales'].copy()}
        self.registry['site'] = 'https://marsharbel.com'
        self.registry['locales']['ru'] = {'home': '/ru/'}
        self.registry['homePublicationLocales'] = ['en', 'ru']
        family = self.registry['pageMirrors']['fixture']
        family.update(routes={'ru': '/ru/biography'}, renderLocales=['ru'])
        self.write('locales/registry.json', self.registry)
        (self.root / 'ru').mkdir()
        def russian(file, route, lang='ru'):
            html = f'<html lang="{lang}"><link rel="canonical" href="https://marsharbel.com{route}"></html>'
            (self.root / file).write_text(html)
            return self.errors([file], base)
        self.assertEqual(russian('ru/index.html', '/ru/'), [])
        self.assertEqual(russian('ru/biography.html', '/ru/biography'), [])
        self.assertTrue(russian('ru/other.html', '/ru/other'))
        self.assertTrue(russian('ru/biography.html', '/ru/other'))
        self.assertTrue(russian('ru/biography.html', '/ru/biography', 'en'))
        family['renderLocales'] = []
        self.registry['homePublicationLocales'].remove('ru')
        self.write('locales/registry.json', self.registry)
        self.assertTrue(russian('ru/biography.html', '/ru/biography'))
        self.assertTrue(russian('ru/index.html', '/ru/'))
        self.assertNotIn('ru', required_locales(self.registry))

    def test_unregistered_utility_page_is_not_exempt(self):
        (self.root/'utility.html').write_text('<html lang=en></html>')
        self.assertIn('register exactly one', self.errors(['utility.html'])[0])

    def test_git_diff_rename_is_seen_as_added_public_page(self):
        subprocess.run(['git','init','-q',str(self.root)],check=True)
        def git(*args):
            return subprocess.check_output(['git','-C',str(self.root),*args],text=True).strip()
        git('add','.')
        git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','base')
        base=git('rev-parse','HEAD')
        git('mv','new-page.html','renamed.html')
        git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','rename')
        added = added_paths(self.root, base)
        self.assertEqual(added,['renamed.html'])
        self.assertIn('register exactly one', self.errors(added)[0])


class PromotionCoverage(unittest.TestCase):
    """Small independent history, including the base and the rule's parent."""

    def setUp(self):
        import os
        from unittest.mock import patch
        import new_page_promotion as promo

        self.promo = promo
        safe = {k: v for k, v in os.environ.items() if not k.startswith('GIT_')}
        self.enterContext(patch.dict(os.environ, safe, clear=True))
        self.root = Path(self.enterContext(TemporaryDirectory()))
        self.git('init', '-q')
        self.git('config', 'user.name', 'Fixture')
        self.git('config', 'user.email', 'fixture@example.invalid')
        self.git('config', 'commit.gpgsign', 'false')
        self.registry = {'locales': {'en': {}, 'ar': {}}, 'pageMirrors': {}}
        self.write('locales/registry.json', json.dumps(self.registry))
        self.main = self.commit('old main')
        self.scope = set(promo.PAGES)
        self.assertEqual(len(self.scope), 16)
        self.assertEqual(len([p for p in self.scope if p.endswith('-story.html')]), 4)
        self.story = 'marina-story.html'
        self.page = 'bekaa-tour.html'
        for page in self.scope:
            for path in promo.inputs(page):
                self.write(path, '<html lang="en"><title>Published</title><p>Original</p></html>')
        self.registry['pageMirrors'][promo.FAMILY] = dict(promo.ARABIC)
        self.write('locales/registry.json', json.dumps(self.registry))
        self.published = self.commit('public before the rule')
        self.rule = self.commit('new pages need catalogs')
        self.write(self.page, '<html lang="en"><title>Current</title><p>Current</p></html>')
        self.verified = self.commit('verified public version')
        for name, revision in [('MAIN', self.main), ('RULE', self.rule), ('REVIEWED', self.verified)]:
            self.enterContext(patch.object(promo, name, revision))

    def git(self, *args):
        return subprocess.check_output(['git', *args], cwd=self.root, text=True).strip()

    def write(self, path, text):
        dest = self.root / path
        dest.parent.mkdir(exist_ok=True, parents=True)
        dest.write_text(text)

    def commit(self, message):
        self.git('add', '--', '.')
        self.git('commit', '-qm', message, '--allow-empty')
        return self.git('rev-parse', 'HEAD')

    def approved(self):
        return self.promo.unchanged(self.root, self.main, self.scope, self.registry)

    def test_only_the_approved_promotion_runs_the_history_check(self):
        self.assertEqual(self.approved(), self.scope)
        for base in (None, self.rule, self.published, self.verified):
            self.assertEqual(self.promo.unchanged(self.root, base, self.scope, self.registry), set())

    def test_a_new_url_and_a_changed_page_still_need_full_keys(self):
        from unittest.mock import patch
        self.write('different.html', (self.root / self.page).read_text())
        self.write(self.page, '<html lang="en"><title>Changed</title><p>Current</p></html>')
        self.commit('change metadata and add a page')
        with patch('check_new_page_locales.check_family', return_value=[]) as family:
            _, errors = check(self.root, sorted(self.scope | {'different.html'}),
                              self.registry, base=self.main)
            family.assert_called_once_with(self.root, self.promo.ENCYCLOPEDIA, self.promo.FAMILY, {'ar'})
        self.assertEqual({e.split(':')[0] for e in errors}, {self.page, 'different.html'})
        self.assertTrue(all('register exactly one' in e for e in errors))

    def test_git_quoted_names_still_get_checked(self):
        self.git('config', 'core.quotePath', 'true')
        added = {'prière.html', 'a "quoted" page.html'}
        for path in added:
            self.write(path, '<html lang="en"><p>New page</p></html>')
        self.commit('new pages')
        names = added_paths(self.root, self.verified)
        self.assertEqual(set(names), added)
        checked, errors = check(self.root, names, self.registry, base=self.verified)
        self.assertEqual(set(checked), added)
        self.assertEqual({e.split(':')[0] for e in errors}, added)

    def test_reader_text_and_story_data_must_match_in_both_sources(self):
        for path in (self.story, 'src/pages/' + self.story, 'marina-story-data.js'):
            with self.subTest(path=path):
                original = (self.root / path).read_text()
                self.write(path, original.replace('Original', 'Changed'))
                self.assertEqual(self.approved(), self.scope - {self.story})
                self.write(path, original)
        self.write('marina-story-data.js', 'different words')
        self.commit('different story')
        self.write('marina-story-data.js', original)
        self.assertNotIn(self.story, self.approved())

    def test_changed_arabic_contract_or_missing_family_loses_special_treatment(self):
        name = self.promo.ENCYCLOPEDIA
        self.write('ar/encyclopedia.html', 'different words')
        self.assertNotIn(name, self.approved())
        self.git('restore', '--', 'ar/encyclopedia.html')
        self.registry['pageMirrors'][self.promo.FAMILY]['renderLocales'] = []
        self.assertNotIn(name, self.approved())
        self.registry['pageMirrors'].clear()
        self.assertNotIn(name, self.approved())

    def test_deleting_then_reusing_the_url_does_not_restore_approval(self):
        body = (self.root / self.page).read_text()
        (self.root / self.page).unlink()
        self.commit('remove url')
        self.write(self.page, body)
        self.commit('restore same bytes')
        self.assertEqual(self.approved(), self.scope - {self.page})

    def test_false_history_or_a_larger_scope_fails_closed(self):
        from unittest.mock import patch
        with patch.object(self.promo, 'RULE', self.published):
            with self.assertRaises(ValueError):
                self.approved()
        with patch.object(self.promo, 'PAGES', self.scope | {'one-more.html'}):
            with self.assertRaises(ValueError):
                self.approved()
        with self.assertRaises(ValueError):
            self.promo.unchanged(self.root, self.main, self.scope - {self.page}, self.registry)


class SharedMasterCoverage(unittest.TestCase):
    def test_picture_cannot_hide_words_or_an_extra_figure(self):
        from check_new_page_locales import check_page
        from unittest.mock import patch
        from i18n.page_pictures import FIGURE
        registry = json.loads((ROOT / 'locales/registry.json').read_text())
        page = 'daily-prayer.html'
        file = ROOT / page
        source = ROOT / 'src/pages' / page
        text = file.read_text()
        figure = FIGURE.search(text)[0]
        extra = '<p aria-label="Unkeyed">More words</p>'
        read = Path.read_bytes
        original = Path.read_text
        def errors(changed, template=None):
            def html(p, *args, **kwargs):
                if p == file:
                    return changed
                if p == source and template is not None:
                    return template
                return original(p, *args, **kwargs)
            with patch.object(Path, 'read_bytes', lambda p: changed.encode() if p == file else read(p)), \
                    patch.object(Path, 'read_text', html):
                return check_page(ROOT, page, registry, set())
        self.assertEqual(errors(text), [])
        changed = text.replace('</figcaption>', extra + '</figcaption>', 1)
        self.assertTrue(errors(changed))
        self.assertTrue(errors(changed, source.read_text().replace('</figcaption>', extra + '</figcaption>', 1)))
        self.assertTrue(errors(text.replace('</main>', figure + '</main>')))
        self.assertTrue(errors(text.replace(figure, '')))
        self.assertTrue(errors(text.replace('annaya-in-winter-2012.webp', 'other.webp')))

    def test_encyclopedia_brand_mark_is_an_exact_header_occurrence(self):
        from bs4 import BeautifulSoup
        from new_page_components import encyclopedia_mark
        text = (ROOT / 'saint-charbel-encyclopedia.html').read_text()
        soup = BeautifulSoup(text, 'html.parser')
        mark = soup.select_one('header .brand-mark')
        self.assertEqual(encyclopedia_mark(ROOT, soup), ('text', id(mark.string)))
        for changed in ('', str(mark) * 2, 'Other'):
            with self.assertRaisesRegex(ValueError, 'encyclopedia brand mark'):
                encyclopedia_mark(ROOT, BeautifulSoup(text.replace(str(mark), changed), 'html.parser'))

    def test_english_store_requires_exact_source_catalog_and_rendered_page(self):
        from bs4 import BeautifulSoup
        from new_page_components import store_errors
        from unittest.mock import patch
        from shutil import copyfile
        with TemporaryDirectory() as folder:
            root = Path(folder)
            for name in ['store.html', 'src/pages/store.html', 'src/components/store-dialogs.html',
                         'locales/en/store-copy.json']:
                (root / name).parent.mkdir(parents=True, exist_ok=True)
                copyfile(ROOT / name, root / name)
            def errors():
                return store_errors(root, {}, BeautifulSoup((root / 'store.html').read_text(), 'html.parser'))
            with patch('subprocess.run') as render:
                self.assertEqual(errors(), [])
                render.assert_called_once_with(['node', 'scripts/build-pages.mjs', '--check', '--pages=store.html'],
                                               cwd=root, check=True)
            template = root / 'src/pages/store.html'
            source = template.read_text()
            self.assertIn('{{copy store tote.none}}', source)
            for changed in ['{{copy store not-a-key}}', 'Hardcoded']:
                template.write_text(source.replace('{{copy store tote.none}}', changed, 1))
                self.assertTrue(errors())
            cases = [('{{copy store morning.picture}}', 'New alt'),
                     ('"website" "{{copy store title}}"', '"website" "Changed"'),
                     ('Built for marsharbel.com.', 'Changed'),
                     ('{{> skip-link}}', '{{> unknown}}'),
                     ('<head>', '<head><meta name="twitter:title" content="Extra title" />'),
                     ('<head>', '<head><meta property="og:description" content="Extra description" />')]
            for key in ('front', 'back', 'sorry', 'tones'):
                cases.append(('data-' + key + '="{{copy store vespers.' + key + '}}"',
                              'data-' + key + '="Outside the catalog"'))
            for before, after in cases:
                with self.subTest(before=before, after=after), patch('subprocess.run'):
                    self.assertIn(before, source)
                    template.write_text(source.replace(before, after, 1))
                    self.assertTrue(errors())
            template.write_text(source)
            catalog = root / 'locales/en/store-copy.json'
            data = json.loads(catalog.read_text())
            data['copy']['title'] = ' '
            catalog.write_text(json.dumps(data))
            self.assertTrue(errors())
            copyfile(ROOT / 'locales/en/store-copy.json', catalog)
            page = root / 'store.html'
            with patch('subprocess.run'):
                original = page.read_text()
                page.write_text(original.replace('<head>', '<head><meta name="twitter:description" content="Extra" />'))
                self.assertTrue(errors())
                page.write_text(original)
            page.write_text(page.read_text().replace('hreflang="en"', 'hreflang="de"'))
            self.assertTrue(errors())
            copyfile(ROOT / 'store.html', page)
            (root / 'locales/de').mkdir()
            copyfile(catalog, root / 'locales/de/store-copy.json')
            self.assertTrue(errors())

    def test_christmas_prayer_link_needs_one_matching_target_and_label(self):
        from bs4 import BeautifulSoup
        from new_page_components import christmas_prayer_link
        name = 'saint-charbel-christmas-week.html'
        html = (ROOT / name).read_text()
        self.assertIn('{{copy saint-pillars christmas.askForPrayers}}', (ROOT / 'src/pages' / name).read_text())
        soup = BeautifulSoup(html, 'html.parser')
        link = soup.select_one('main .cta-row > a[href="saint-charbel-prayer-request"]')
        self.assertEqual(christmas_prayer_link(ROOT, soup), ('text', id(link.string)))
        for replacement in ('', str(link) * 2, str(link).replace(str(link.string), 'Changed')):
            with self.assertRaisesRegex(ValueError, 'Christmas prayer request'):
                christmas_prayer_link(ROOT, BeautifulSoup(html.replace(str(link), replacement), 'html.parser'))

    def test_only_form_media_links_match_the_shared_labels(self):
        from bs4 import BeautifulSoup
        from new_page_components import shared_form_labels
        soup = BeautifulSoup((ROOT / 'daily-prayer.html').read_text(), 'html.parser')
        link = soup.select_one('header nav.links a[href="./videos"]')
        outside = soup.new_tag('p')
        outside.string = link.string
        soup.main.append(outside)
        def covered(page='daily-prayer.html', root=ROOT):
            return shared_form_labels(root, page, 'daily-prayer', soup, {'ar', 'de'})
        self.assertEqual(covered('other.html'), set())
        self.assertEqual(len(covered()), 4)
        self.assertNotIn(('text', id(outside.string)), covered())
        with TemporaryDirectory() as folder:
            with self.assertRaises(FileNotFoundError):
                covered(root=Path(folder))
        link.string = 'Other text'
        with self.assertRaisesRegex(ValueError, 'navigation.video'):
            covered()
        link['href'] = './other'
        with self.assertRaisesRegex(ValueError, 'shared Media menu'):
            covered()

    def test_feedback_checks_both_owners_and_rejects_a_third(self):
        from check_new_page_locales import check_page, REQUIRED
        from unittest.mock import patch
        from i18n.keyed_master import apply_keyed_master
        registry = json.loads((ROOT / 'locales/registry.json').read_text())
        families = registry['pageMirrors']
        def errors():
            return check_page(ROOT, 'feedback.html', registry, REQUIRED)
        with patch('i18n.keyed_master.apply_keyed_master', wraps=apply_keyed_master) as render:
            self.assertEqual(errors(), [])
            self.assertEqual({call.args[1:] for call in render.call_args_list},
                             {('feedback', code) for code in REQUIRED | {'en'}}
                             | {('feedback-master', 'en'), ('feedback-master', 'ar')})
        families['extra'] = families['feedback']
        self.assertTrue(errors())
        del families['extra']
        families['feedback-master']['renderLocales'] = []
        self.assertTrue(errors())
        del families['feedback-master']
        self.assertTrue(errors())

    def test_generated_block_must_rebuild_exactly(self):
        from new_page_components import verify_shared_controls
        served = (ROOT / 'glorious-ascension.html').read_bytes()
        marker = b'<!-- i18n-locale-nav:start -->'
        self.assertEqual(served.count(marker), 1)
        verify_shared_controls(ROOT, served)
        for extra in (b'<span>Outside the catalog</span>', b'<i aria-label="Unbound"></i>'):
            with self.assertRaisesRegex(ValueError, 'generated language control'):
                verify_shared_controls(ROOT, served.replace(marker, marker + extra))

    def test_store_link_requires_its_exact_owner(self):
        from new_page_components import verify_shared_controls
        served = (ROOT / 'catherine-story.html').read_bytes()
        link = b'<a href="./store">Store</a>'
        self.assertEqual(served.count(link), 1)
        verify_shared_controls(ROOT, served)
        for changed in (link + link, link + b'\n        ' + link, link.replace(b'Store', b'Other')):
            with self.assertRaisesRegex(ValueError, 'Store navigation link'):
                verify_shared_controls(ROOT, served.replace(link, changed))
        with TemporaryDirectory() as folder:
            with self.assertRaisesRegex(ValueError, 'Store navigation link'):
                verify_shared_controls(Path(folder), served)

    def test_film_schema_body_must_match_the_visible_parts(self):
        from new_page_components import verify_film_body
        catalogs = list((ROOT / 'locales').glob('*/film-premiere-master-copy.json'))
        self.assertEqual(len(catalogs), 12)
        for path in catalogs:
            copy = json.loads(path.read_text())
            verify_film_body(copy)
            for key in ('body', 'bodyLead', 'saintName', 'bodyRest'):
                with self.subTest(code=path.parent.name, field=key):
                    with self.assertRaisesRegex(ValueError, 'film schema paragraph'):
                        verify_film_body({**copy, 'premiere.' + key: 'Other text'})


class FilmExactShellCoverage(unittest.TestCase):
    def setUp(self):
        import copy
        from collections import Counter
        from bs4 import BeautifulSoup
        from check_new_page_locales import film_shell_coverage
        self.temp=TemporaryDirectory();self.addCleanup(self.temp.cleanup);self.root=Path(self.temp.name)
        self.page='charbel-film-premiere.html';self.family='film-premiere-master'
        self.contract=json.loads((ROOT/'locales/en/film-premiere-master-bindings.json').read_text())
        from i18n.film_availability_dec14 import strip
        # This suite tests the immutable shell catalog, not the new EN projection.
        # Normalize using the production exact inverse so moved/edited blocks fail.
        original = strip(self.page, (ROOT/self.page).read_bytes())
        (self.root/self.page).write_bytes(original)
        self.soup=BeautifulSoup(original,'html.parser')
        for file in ('locales/registry.json','locales/en/film-premiere-shell-copy.json','locales/en/nav-legacy-copy.json','locales/en/nav-store.json','locales/en/travel.json'):
            path=self.root/file;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes((ROOT/file).read_bytes())
        # Independent fixture counter is collected from real uncovered DOM nodes.
        from bs4 import Comment,NavigableString,Doctype,Declaration
        covered=set()
        for b in self.contract['bindings']:
            node=self.soup.select(b['selector'])[0]
            covered.add(('text',id(node.contents[b['nodeIndex']]))) if b['kind']=='text' else covered.add(('attr',id(node),b['attribute']))
        self.uncovered=Counter()
        for node in self.soup.descendants:
            if isinstance(node,NavigableString) and not isinstance(node,(Comment,Doctype,Declaration)) and node.parent.name not in ('script','style') and str(node).strip() and ('text',id(node)) not in covered:self.uncovered[' '.join(str(node).split())]+=1
            if getattr(node,'attrs',None):
                attrs=['alt','title','aria-label','placeholder']
                if node.name=='meta' and (node.get('name')=='description' or node.get('property') in ('og:title','og:description','twitter:title','twitter:description')):attrs.append('content')
                for attr in attrs:
                    if node.get(attr) and ('attr',id(node),attr) not in covered:self.uncovered[node[attr]]+=1
        self.validate=film_shell_coverage
    def call(self):return self.validate(self.root,self.page,self.family,self.contract,self.soup,self.uncovered)
    def test_exact_real_counter_passes(self):self.assertTrue(self.call())
    def test_extra_uncovered_and_each_catalog_occurrence_refuse(self):
        original=self.uncovered.copy()
        for value in ['Uncataloged injected text',*json.loads((self.root/'locales/en/film-premiere-shell-copy.json').read_text())[self.page]]:
            self.uncovered=original.copy();self.uncovered[value]+=1
            with self.assertRaisesRegex(ValueError,'exact uncovered/catalog counter mismatch'):self.call()
    def test_missing_nav_legacy_phrase_refuse(self):
        nav=json.loads((self.root/'locales/en/nav-legacy-copy.json').read_text())['values'][self.page]
        for value in nav:
            original=self.uncovered.copy();self.uncovered[value]-=1
            with self.assertRaisesRegex(ValueError,'exact uncovered/catalog counter mismatch'):self.call()
            self.uncovered=original
    def test_non_film_page_same_strings_not_covered(self):
        self.page='other.html';self.assertFalse(self.call())
    def test_unregistered_family_not_covered(self):
        file=self.root/'locales/registry.json';r=json.loads(file.read_text());r['pageMirrors'].pop(self.family);file.write_text(json.dumps(r));self.assertFalse(self.call())
    def test_hub_allowance_absent_without_nav_condition(self):
        file=self.root/self.page;file.write_text(file.read_text().replace('<nav class="links"','<nav class="other"'))
        with self.assertRaisesRegex(ValueError,'exact uncovered/catalog counter mismatch'):self.call()
        value=json.loads((self.root/'locales/en/travel.json').read_text())['hubLabel'];self.uncovered[value]-=1
        self.assertTrue(self.call())
    def test_extra_travel_occurrence_refuse(self):
        value=json.loads((self.root/'locales/en/travel.json').read_text())['hubLabel'];self.uncovered[value]+=1
        with self.assertRaisesRegex(ValueError,'exact uncovered/catalog counter mismatch'):self.call()
    def test_caption_pair_mapping_exactly_once(self):
        caption=next(b['source'] for b in self.contract['bindings'] if b['key']=='premiere.videoCaption')
        file=self.root/'locales/en/film-premiere-shell-copy.json';d=json.loads(file.read_text());d[self.page][caption]=2;file.write_text(json.dumps(d))
        with self.assertRaisesRegex(ValueError,'exactly one occurrence'):self.call()
        d[self.page][caption]=1;file.write_text(json.dumps(d));self.contract['bindings']=[b for b in self.contract['bindings'] if not(b['key']=='premiere.videoCaption' and b['kind']=='attribute')]
        with self.assertRaisesRegex(ValueError,'exact caption pair'):self.call()

if __name__ == '__main__':
    unittest.main()
