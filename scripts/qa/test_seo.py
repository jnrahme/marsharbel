import importlib.util
import json
import os
import re
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest import mock

from check_seo import check, public_html_files

ROOT = Path(__file__).resolve().parents[2]


def _row_for(text, loc):
    match = re.search(r"  <url><loc>" + re.escape(loc) + r"</loc>.*?</url>\n", text)
    assert match, loc
    return match.group(0)
spec = importlib.util.spec_from_file_location("seo_generator", ROOT / "scripts/apply_seo_tags.py")
generator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(generator)


class PublicDirectoryRouteTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def routes(self, files, rules='', advertised=(), known_gaps=frozenset()):
        from check_seo import _directory_routes

        (self.root / '.htaccess').write_text('DirectoryIndex index.html\n' + rules)
        for name in files:
            file = self.root / name
            file.parent.mkdir(parents=True, exist_ok=True)
            if not file.exists():
                file.write_text('fixture')
        return _directory_routes(self.root, files, advertised, known_gaps)

    def test_indexless_public_parent_fails_even_with_working_child(self):
        outcomes, errors = self.routes({'reader/chapter/index.html'})
        self.assertEqual(outcomes['reader/chapter'], 'index / index')
        self.assertEqual(len(errors), 1)
        self.assertIn('/reader: public parent needs index.html', errors[0])

    def test_books_exact_alias_passes_without_capturing_nested_media(self):
        from check_seo import _apply_rewrites, _parse_rewrites

        rule = next(line for line in (ROOT / '.htaccess').read_text().splitlines()
                    if line.startswith('RewriteRule ^books/'))
        self.assertEqual(rule, 'RewriteRule ^books/?$ /stories [R=301,L]')
        files = {'stories.html', 'books/joyful/art/p02.webp', 'books/joyful/audio/page-01.mp3'}
        clean = 'RewriteCond %{REQUEST_FILENAME}.html -f\nRewriteRule ^(.+?)$ $1.html [L]\n'
        outcomes, errors = self.routes(files, rule + '\n' + clean)
        self.assertEqual(errors, [])
        self.assertEqual(outcomes['books'], '301 / 301')
        rules, _ = _parse_rewrites((self.root / '.htaccess').read_text())
        for name in files - {'stories.html'}:
            self.assertEqual(_apply_rewrites(self.root, rules, name), f'serve:{name}')
            self.assertEqual(outcomes[name.rsplit('/', 1)[0]], 'static-assets/data')

    def test_missing_temporary_or_looping_redirects_fail(self):
        for target, flags, reason in (('/missing', 'R=301,L', 'miss:missing'),
                                      ('/reader', 'R=301,L', 'redirect loop'),
                                      ('/stories', 'R=302,L', 'nonpermanent redirect'),
                                      ('https://example.invalid/', 'R=301,L', 'not a verifiable site path')):
            with self.subTest(target=target, flags=flags):
                _, errors = self.routes({'reader/entry.html'}, f'RewriteRule ^reader/?$ {target} [{flags}]\n')
                self.assertEqual(len(errors), 1)
                self.assertIn(reason, errors[0])

    def test_one_slash_variant_alone_does_not_satisfy_public_parent(self):
        _, errors = self.routes({'stories/index.html', 'reader/entry.html'},
                                'RewriteRule ^reader/$ /stories/ [R=301,L]\n')
        self.assertEqual(len(errors), 1)
        self.assertIn('bare: directory:reader, slash: 301', errors[0])

    def test_calibrated_source_denials_and_asset_routes(self):
        files = {'docs/example/index.html', 'source-pages/photo.jpg', 'media/tour/photo.webp', 'src/example.html'}
        rules = 'RewriteRule ^(?:docs|src)(?:/|$) - [F,L]\nRewriteRule ^source-pages(?:/|$) - [G,L]\n'
        outcomes, errors = self.routes(files, rules)
        self.assertEqual(errors, [])
        self.assertEqual(outcomes['docs/example'], 'intentional-403')
        self.assertEqual(outcomes['source-pages'], 'intentional-410')
        self.assertEqual(outcomes['media/tour'], 'static-assets/data')
        self.assertEqual(outcomes['src'], 'intentional-403')
        _, errors = self.routes(files, rules, {'media/tour'})
        self.assertEqual(len(errors), 1)
        self.assertIn('/media/tour: public parent', errors[0])
        _, errors = self.routes(files)
        self.assertTrue(any('intentional 403 no longer applies' in error for error in errors))
        self.assertTrue(any('intentional 410 no longer applies' in error for error in errors))

    def test_new_html_or_unknown_asset_directory_is_not_exempt(self):
        _, errors = self.routes({'books/joyful/entry.html', 'new-downloads/file.txt'})
        for name in ('books/joyful', 'new-downloads'):
            self.assertTrue(any(error.startswith(f'/{name}: public parent') for error in errors), errors)

    def test_untracked_index_or_unsupported_nested_rule_cannot_satisfy_gate(self):
        (self.root / 'reader').mkdir()
        (self.root / 'reader/index.html').write_text('untracked')
        (self.root / 'reader/.htaccess').write_text('DirectoryIndex default.html\n')
        _, errors = self.routes({'reader/.htaccess', 'reader/entry.html'})
        self.assertEqual(len(errors), 2)
        self.assertIn('unsupported nested .htaccess', errors[0])
        self.assertIn('untracked or missing target', errors[1])

    def test_known_gap_list_is_exact_and_shrink_only(self):
        from check_seo import _DIRECTORY_KNOWN_GAPS

        # Deleting entries is allowed; adding one is not.
        self.assertLessEqual(_DIRECTORY_KNOWN_GAPS, {
            'mysteries', 'es/miracles', 'fr/miracles', 'it/miracles', 'pl/miracles', 'pt/miracles'})
        outcomes, errors = self.routes({'mysteries/entry.html'}, known_gaps={'mysteries'})
        self.assertEqual(errors, [])
        self.assertEqual(outcomes['mysteries'], 'known-gap')
        _, errors = self.routes({'mysteries/entry.html', 'other/entry.html'}, known_gaps={'mysteries'})
        self.assertEqual(len(errors), 1)
        self.assertIn('/other: public parent', errors[0])

    def test_repaired_gap_cannot_return_to_the_list(self):
        from check_seo import _directory_gap_ratchet

        env = {k: v for k, v in os.environ.items() if not k.startswith('GIT_')}

        def commit(gaps):
            path = self.root / 'scripts/qa/check_seo.py'
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text('# pre-gate\n' if gaps is None else f'_DIRECTORY_KNOWN_GAPS = frozenset({gaps})\n')
            for args in (['add', '-A'], ['commit', '-qm', 'x', '--allow-empty']):
                subprocess.run(['git', '-c', 'user.name=t', '-c', 'user.email=t@example.invalid',
                                '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', *args],
                               cwd=self.root, env=env, check=True)

        subprocess.run(['git', 'init', '-q'], cwd=self.root, env=env, check=True)
        with mock.patch.dict(os.environ, env, clear=True):
            commit(None)  # bootstrap: only the reviewed six
            self.assertEqual(_directory_gap_ratchet(self.root, {'mysteries', 'es/miracles'}, 'HEAD'), [])
            self.assertEqual(len(_directory_gap_ratchet(self.root, {'other'}, 'HEAD')), 1)
            commit("{'es/miracles'}")  # /mysteries repaired and removed
            self.assertEqual(_directory_gap_ratchet(self.root, {'es/miracles'}, 'HEAD'), [])
            errors = _directory_gap_ratchet(self.root, {'es/miracles', 'mysteries'}, 'HEAD')
            self.assertEqual(errors, ['/mysteries: not in the base known-gap list; the list only shrinks'])
            commit('')  # every gap repaired
            self.assertEqual(len(_directory_gap_ratchet(self.root, {'mysteries'}, 'HEAD')), 1)
            self.assertIn('cannot read', _directory_gap_ratchet(self.root, set(), 'no-such-ref')[0])

    def test_gap_base_follows_the_ci_event(self):
        from check_seo import _directory_gap_base_ref

        self.assertEqual(_directory_gap_base_ref({'GITHUB_BASE_REF': 'stage', 'GITHUB_EVENT_NAME': 'pull_request'}),
                         'origin/stage')
        self.assertEqual(_directory_gap_base_ref({'GITHUB_EVENT_NAME': 'merge_group', 'SITEMAP_BASELINE': 'abc'}), 'abc')
        self.assertEqual(_directory_gap_base_ref({'GITHUB_EVENT_NAME': 'push'}), 'HEAD^')
        self.assertEqual(_directory_gap_base_ref({}), 'origin/stage')

    def test_fixed_or_removed_known_gap_must_leave_the_list(self):
        for files, rules in (({'mysteries/entry.html', 'mysteries/index.html'}, ''),
                             ({'mysteries/entry.html', 'stories/index.html'},
                              'RewriteRule ^mysteries/?$ /stories/ [R=301,L]\n'),
                             ({'stories/index.html'}, '')):
            with self.subTest(files=files):
                shutil.rmtree(self.root)
                self.root.mkdir()
                _, errors = self.routes(files, rules, known_gaps={'mysteries'})
                self.assertEqual(len(errors), 1)
                self.assertIn('remove it from _DIRECTORY_KNOWN_GAPS', errors[0])

    def test_real_rules_deny_source_fragments(self):
        from check_seo import _apply_rewrites, _parse_rewrites

        rules, errors = _parse_rewrites((ROOT / '.htaccess').read_text())
        self.assertEqual(errors, [])
        for path in ('partials', 'partials/', 'partials/primary-navigation.html',
                     'src', 'src/', 'src/pages/index.html', '.githooks/pre-push', 'config/x.json',
                     'drafts/x.md', 'generated/x.json', 'manual-narration/x.md', 'rosary-factory/x.md',
                     'tasks/x.md', 'tests-ui/x.mjs', '.playwright-cli/x.yml'):
            self.assertEqual(_apply_rewrites(ROOT, rules, path), 'status:403', path)
        kept = 'transcripts/charbel-testimony-ar-fullcapture-v3.txt'
        self.assertEqual(_apply_rewrites(ROOT, rules, kept), f'serve:{kept}')

    def test_former_gaps_redirect_without_capturing_child_pages(self):
        from check_seo import _apply_rewrites, _parse_rewrites

        rules, _ = _parse_rewrites((ROOT / '.htaccess').read_text())
        targets = {'mysteries': '/rosary-visual-guide'}
        targets.update({f'{lang}/miracles': f'/{lang}/miracles/eucharistic/'
                        for lang in ('es', 'fr', 'it', 'pl', 'pt')})
        for parent, target in targets.items():
            for path in (parent, parent + '/'):
                self.assertEqual(_apply_rewrites(ROOT, rules, path), f'redirect:{target}', path)
        for child in ('mysteries/glorious-1', 'es/miracles/eucharistic/', 'es/miracles/eucharistic/amsterdam'):
            self.assertNotIn('redirect:', _apply_rewrites(ROOT, rules, child), child)


class SeoRegressionTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for path in [*public_html_files(ROOT), ROOT / "sitemap.xml", ROOT / "robots.txt"]:
            target = self.root / path.relative_to(ROOT)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, target)
        # Keep immutable assets available without copying the media library.
        for path in ROOT.iterdir():
            target = self.root / path.name
            # The screenshot test writes under test-results. Never link it to a real Playwright run.
            if not target.exists() and path.name not in {".git", "test-results"}:
                target.symlink_to(path, target_is_directory=path.is_dir())

    def test_secret_prayer_sitemap_registration_is_scoped_and_idempotent(self):
        from unittest.mock import patch
        spec = importlib.util.spec_from_file_location('secret_sitemap', ROOT / 'scripts/register-secret-prayer-sitemap.py')
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        original = (self.root / 'sitemap.xml').read_text()
        for slug in ('powerful-secret-prayers', 'mary-who-goes-ahead-prayer', 'lebanese-mountain-prayers', 'terco-da-batalha'):
            original = re.sub(r'\s*<url>\s*<loc>https://marsharbel.com/' + slug + r'</loc>.*?</url>', '', original, flags=re.S)
        (self.root / 'sitemap.xml').write_text(original)
        with patch.object(module, 'last_changed', return_value='2026-11-27'):
            first = module.outputs(self.root)
            self.assertEqual(first.count('<url>'), original.count('<url>') + 4)
            for slug in ('powerful-secret-prayers', 'mary-who-goes-ahead-prayer', 'lebanese-mountain-prayers', 'terco-da-batalha'):
                self.assertEqual(first.count('<loc>https://marsharbel.com/' + slug + '</loc>'), 1)
            self.assertNotIn('<loc>https://marsharbel.com/feedback-review</loc>', first)
            (self.root / 'sitemap.xml').write_text(first)
            self.assertEqual(module.outputs(self.root), first)

    def test_current_vatican_charbel_citation_links(self):
        old_slug = '2303-july-24-saint-charbel-makhlouf.html'
        current = ('https://vaticanstate.va/en/component/content/article/'
                   'july-24-saint-charbel-makhlouf.html?Itemid=216&catid=51')
        from bs4 import BeautifulSoup
        changed = []
        for path in public_html_files(ROOT):
            soup = BeautifulSoup(path.read_text(), 'html.parser')
            hrefs = [a.get('href', '') for a in soup.select('a[href]')]
            self.assertFalse(any(old_slug in href for href in hrefs), str(path))
            if current in hrefs:
                changed.append(path)
        self.assertGreaterEqual(len(changed), 14)

    def test_misplaced_rosary_aliases_redirect_before_html_cleanup(self):
        config = (ROOT / '.htaccess').read_text()
        rule = next(line for line in config.splitlines()
                    if line.startswith('RewriteRule ^(?:mysteries|miracles'))
        _, pattern, target, flags = rule.split()
        self.assertEqual(target, '/rosary-visual-guide')
        self.assertEqual(flags, '[R=301,L]')
        self.assertLess(config.index(rule), config.index('# Redirect direct ".html"'))
        for folder in ('mysteries', 'miracles', 'miracles/eucharistic'):
            for suffix in ('', '/', '.html', '.html/'):
                with self.subTest(folder=folder, suffix=suffix):
                    self.assertIsNotNone(re.fullmatch(pattern, folder + '/rosary-visual-guide' + suffix))
        for path in ('rosary-visual-guide', 'miracles/other', 'miracles/eucharistic/lanciano',
                     'unknown/rosary-visual-guide', 'miracles/rosary-visual-guide-extra'):
            self.assertIsNone(re.fullmatch(pattern, path), path)
        # No query replacement: Apache preserves the incoming lang parameter.
        self.assertNotIn('?', target)
        self.assertNotIn('QSD', flags)
        self.assertTrue((ROOT / 'rosary-visual-guide.html').is_file())

    def test_bare_prayers_alias_redirects_to_full_prayer_collection(self):
        config = (ROOT / '.htaccess').read_text()
        rule = next(line for line in config.splitlines()
                    if line.startswith('RewriteRule ^prayers(?:'))
        _, pattern, target, flags = rule.split()
        self.assertEqual(target, '/saint-charbel-prayers')
        self.assertEqual(flags, '[R=301,L]')
        self.assertLess(config.index(rule), config.index('# Redirect direct ".html"'))
        for path in ('prayers', 'prayers/', 'prayers.html', 'prayers.html/'):
            self.assertIsNotNone(re.fullmatch(pattern, path), path)
        for path in ('en/prayers', 'prayers-extra', 'ar/prayers', 'saint-charbel-prayers'):
            self.assertIsNone(re.fullmatch(pattern, path), path)
        self.assertTrue((ROOT / 'saint-charbel-prayers.html').is_file())
        self.assertTrue((ROOT / 'en/prayers.html').is_file())
        self.assertNotIn('?', target)
        self.assertNotIn('QSD', flags)
        self.assertFalse((ROOT / 'prayers.html').exists())

    def test_bare_books_and_novena_aliases_redirect_once(self):
        from check_seo import _apply_rewrites, _parse_rewrites
        rules, errors = _parse_rewrites((ROOT / '.htaccess').read_text())
        self.assertEqual(errors, [])
        resolve = lambda path: _apply_rewrites(ROOT, rules, path)
        aliases = {
            '/stories': ('books', 'books/'),
            '/saint-charbel-novena': ('novena', 'novena/', 'novena.html', 'novena.html/'),
        }
        for target, paths in aliases.items():
            for path in paths:
                with self.subTest(path=path):
                    self.assertEqual(resolve(path), f'redirect:{target}')
            # The destination serves its page directly: one hop, no loop.
            self.assertEqual(resolve(target[1:]), f'serve:{target[1:]}.html')
            rule = next(rule for rule in rules if rule['target'] == target)
            self.assertEqual(rule['flags'], {'R=301', 'L'})
        # A real file at an alias would be unreachable behind its redirect.
        self.assertFalse((ROOT / 'novena.html').exists())
        self.assertFalse((ROOT / 'books/index.html').exists())
        for path in ('novena-extra', 'saint-charbel-novena-day-1', 'ar/novena', 'books-extra'):
            with self.subTest(path=path):
                self.assertFalse(resolve(path).startswith('redirect:'), resolve(path))

    def test_books_assets_are_not_redirected(self):
        from check_seo import _apply_rewrites, _parse_rewrites
        rules, errors = _parse_rewrites((ROOT / '.htaccess').read_text())
        self.assertEqual(errors, [])
        assets = [path.relative_to(ROOT).as_posix()
                  for path in (ROOT / 'books').rglob('*') if path.is_file()]
        for folder in ('books/joyful/art/', 'books/joyful/audio/'):
            self.assertTrue(any(path.startswith(folder) for path in assets), folder)
        for path in assets:
            with self.subTest(path=path):
                self.assertEqual(_apply_rewrites(ROOT, rules, path), f'serve:{path}')

    def test_generated_faq_survives_a_second_generator_pass(self):
        path = self.root / "story.html"
        original_root = generator.ROOT
        generator.ROOT = self.root
        try:
            generator.update_file(path)
            first = path.read_text()
            generator.update_file(path)
            second = path.read_text()
            self.assertEqual(first, second)
            self.assertEqual(len(re.findall(r'"@type"\s*:\s*"FAQPage"', second)), 0)
            generated = [json.loads(block) for block in re.findall(
                r'<script type="application/ld\+json">([\s\S]*?)</script>', second)]
            entities = [block for graph in generated for block in graph.get("@graph", [graph])]
            self.assertFalse([block for block in entities if block.get("@type") == "FAQPage"])
            self.assertEqual(len(generator.faq_pairs(second)), 4)
        finally:
            generator.ROOT = original_root

    def test_aeo_catalog_matches_visible_copy_and_faq_schema(self):
        from collections import Counter
        from check_i18n_policy import extract_html
        catalog = json.loads((ROOT / "locales/en/aeo-p2-copy.json").read_text())["values"]
        self.assertEqual(len(catalog), 12)
        for filename, values in catalog.items():
            html = (self.root / filename).read_text()
            self.assertFalse(Counter(values) - extract_html(html), filename)
            blocks = [json.loads(raw) for raw in re.findall(
                r'<script type="application/ld\+json">([\s\S]*?)</script>', html)]
            entities = [entity for block in blocks for entity in block.get("@graph", [block])]
            faqs = [entity for entity in entities if entity.get("@type") == "FAQPage"]
            self.assertEqual(len(faqs), 1, filename)
            actual = [(q["name"], q["acceptedAnswer"]["text"]) for q in faqs[0]["mainEntity"]]
            self.assertEqual(actual, generator.faq_pairs(html), filename)

    def test_repository_metadata(self):
        self.assertEqual(check(self.root)[0], [])

    def test_miracles_directory_hub_is_canonical(self):
        hub = self.root / "miracles/index.html"
        self.assertTrue(hub.is_file())
        self.assertFalse((self.root / "miracles.html").exists())
        text = hub.read_text()
        self.assertIn('<link rel="canonical" href="https://marsharbel.com/miracles/"', text)
        self.assertIn('<loc>https://marsharbel.com/miracles/</loc>', (self.root / "sitemap.xml").read_text())
        self.assertEqual(check(self.root)[0], [])

    def test_eucharistic_collection_has_eleven_distinct_canonicals(self):
        pages = sorted((self.root / "miracles/eucharistic").glob("*.html"))
        self.assertEqual(len(pages), 11)
        for path in pages:
            text = path.read_text()
            url = "https://marsharbel.com/miracles/eucharistic/" + ("" if path.name == "index.html" else path.stem)
            self.assertIn(f'<link rel="canonical" href="{url}"', text)
            self.assertIn(url, (self.root / "sitemap.xml").read_text())
            self.assertIn('media/eucharistic-miracles/', text)
        self.assertEqual(check(self.root)[0], [])

    def test_missing_sitemap_entry_fails(self):
        path = self.root / "sitemap.xml"
        path.write_text(re.sub(r"  <url><loc>https://marsharbel.com/saint-charbel-novena</loc>.*?</url>\n",
                               "", path.read_text()))
        self.assertTrue(any("missing indexable page https://marsharbel.com/saint-charbel-novena" in error for error in check(self.root)[0]))

    def test_accidentally_indexable_shop_fails(self):
        path = self.root / "shop.html"
        path.write_text(path.read_text().replace("noindex,follow", "index,follow"))
        self.assertIn("shop.html: has moved to /store and must keep noindex", check(self.root)[0])

    def test_missing_og_image_fails(self):
        import re as _re
        path = self.root / "history.html"
        path.write_text(_re.sub(r'\n\s*<meta property="og:image"[^>]*>', '', path.read_text(), count=1))
        self.assertTrue(any("history.html: missing Open Graph image" in error for error in check(self.root)[0]))

    def test_uppercase_slug_fails(self):
        target = self.root / "Bad-Slug.html"
        target.write_text((self.root / "history.html").read_text())
        self.assertTrue(any("slug segment" in error for error in check(self.root)[0]))

    def test_orphan_page_fails(self):
        # A new indexable page no other page links to must fail the orphan check.
        target = self.root / "orphan-test.html"
        target.write_text((self.root / "history.html").read_text().replace("/history", "/orphan-test"))
        sitemap = self.root / "sitemap.xml"
        text = sitemap.read_text()
        row = _row_for(text, "https://marsharbel.com/history")
        sitemap.write_text(text.replace(row, row + row.replace("/history", "/orphan-test")))
        self.assertTrue(any("orphan page" in error and "orphan-test" in error for error in check(self.root)[0]))

    def test_mixed_content_fails(self):
        path = self.root / "history.html"
        path.write_text(path.read_text().replace("</body>", '<img src="http://evil.example/x.png" alt="x"></body>'))
        self.assertTrue(any("mixed content" in error for error in check(self.root)[0]))

    def test_new_oversize_image_fails_and_ratchet_tightens(self):
        from unittest.mock import patch
        import check_seo as _cs
        box = self.root / "zz-weight-test"
        box.mkdir()
        blob = box / "big.png"
        blob.write_bytes(b"0" * 300000)
        baseline = box / "baseline.json"
        baseline.write_text(json.dumps({"capBytes": 256000, "files": {}}))
        with patch.object(_cs, "IMAGE_WEIGHT_BASELINE", baseline):
            errors = check(self.root)[0]
            self.assertTrue(any("zz-test" in error or "big.png" in error for error in errors))
            baseline.write_text(json.dumps({"capBytes": 256000, "files": {"zz-weight-test/big.png": 300000}}))
            self.assertFalse(any("big.png" in error for error in check(self.root)[0]))
            blob.write_bytes(b"0" * 1000)
            self.assertTrue(any("ratchets down" in error for error in check(self.root)[0]))

    def test_generated_test_output_images_are_not_weighed(self):
        from unittest.mock import patch
        import check_seo as _cs
        self.assertFalse((self.root / "test-results").is_symlink())
        out = self.root / "test-results" / "run"
        out.mkdir(parents=True)
        (out / "shot.png").write_bytes(b"0" * 700000)
        baseline = self.root / "zz-baseline.json"
        baseline.write_text(json.dumps({"capBytes": 204800, "files": {}}))
        with patch.object(_cs, "IMAGE_WEIGHT_BASELINE", baseline):
            self.assertFalse(any("shot.png" in error for error in check(self.root)[0]))

    def test_orphan_allowance_cannot_grow_quietly(self):
        path = self.root / "history.html"
        path.write_text(path.read_text().replace("</body>", '<a href="/accessibility">accessibility</a></body>'))
        self.assertTrue(any("no longer an orphan" in error for error in check(self.root)[0]))

    def test_nonreciprocal_language_link_fails(self):
        path = self.root / "fr/prieres.html"
        path.write_text(path.read_text().replace('hreflang="ar"', 'hreflang="de"'))
        self.assertTrue(any("non-reciprocal" in error for error in check(self.root)[0]))

    def test_localized_metadata_is_not_replaced_by_english_generator(self):
        path = self.root / "ar/prayers.html"
        before = path.read_text()
        self.assertFalse(generator.update_file(path))
        self.assertEqual(path.read_text(), before)

    def test_generator_preserves_authored_metadata_and_is_repeatable(self):
        original_root = generator.ROOT
        generator.ROOT = self.root
        self.addCleanup(setattr, generator, "ROOT", original_root)
        for name in ["index.html", "saint-charbel-novena.html", "shop.html"]:
            path = self.root / name
            generator.update_file(path)
            self.assertFalse(generator.update_file(path), name)
        homepage = (self.root / "index.html").read_text()
        self.assertIn('"@graph"', homepage)
        self.assertEqual(homepage.count('"@type": "WebPage"'), 1)
        self.assertIn("noindex", (self.root / "shop.html").read_text())
        self.assertIn("Pray the complete nine-day novena", (self.root / "saint-charbel-novena.html").read_text())

    def test_authored_head_social_image_wins_over_the_hero(self):
        # Christmas Week's source names a 1200x630 social image and a 1600x900
        # hero. The SEO pass used to overwrite the social image with the hero,
        # so build-pages --check and this generator could not both be clean.
        original_root = generator.ROOT
        folder = self.root / "social-image-root"
        folder.mkdir()
        generator.ROOT = folder
        self.addCleanup(setattr, generator, "ROOT", original_root)
        src = folder / "src/pages/sample.html"
        src.parent.mkdir(parents=True)
        src.write_text(
            '{{> head-social "article" "T" "D" "https://marsharbel.com/sample" '
            '"https://marsharbel.com/media/og-1200x630.webp" "T" "D" '
            '"https://marsharbel.com/media/og-1200x630.webp"}}\n'
            '<figure class="hero-figure"><img src="./media/hero-1600x900.webp" '
            'width="1600" height="900"></figure>\n'
        )
        page = folder / "sample.html"
        page.write_text(
            '<html><head><title>T</title>'
            '<meta property="og:image" content="https://marsharbel.com/media/hero-1600x900.webp" />'
            '</head><body><figure class="hero-figure">'
            '<img src="./media/hero-1600x900.webp" width="1600" height="900">'
            '</figure></body></html>'
        )
        self.assertEqual(
            generator.og_image_for(page, page.read_text()),
            "https://marsharbel.com/media/og-1200x630.webp",
        )

    def test_sitemap_lastmod_is_required_and_well_formed(self):
        path = self.root / "sitemap.xml"
        original = path.read_text()
        url = "https://marsharbel.com/saint-charbel-novena"
        entry = next(line for line in original.splitlines() if f"<loc>{url}</loc>" in line)
        cases = {
            "missing lastmod": re.sub(r"<lastmod>[^<]*</lastmod>", "", entry),
            "must be YYYY-MM-DD": re.sub(r"<lastmod>[^<]*</lastmod>", "<lastmod>09/20/2026</lastmod>", entry),
            "in the future": re.sub(r"<lastmod>[^<]*</lastmod>", "<lastmod>2999-01-01</lastmod>", entry),
        }
        for message, replacement in cases.items():
            path.write_text(original.replace(entry, replacement))
            self.assertTrue(any(message in error and url in error for error in check(self.root)[0]), message)
    def test_generator_is_repeatable_across_every_managed_page(self):
        original_root = generator.ROOT
        generator.ROOT = self.root
        self.addCleanup(setattr, generator, "ROOT", original_root)
        for path in [*self.root.glob("*.html"), *self.root.glob("art/*.html"), *self.root.glob("store/*.html"), *self.root.glob("mysteries/*.html"), self.root / "miracles/index.html"]:
            if path.is_symlink():
                continue
            before = path.read_text()
            if generator.update_file(path):
                # The generator now drops standalone FAQPage blocks; until the
                # managed pages are regenerated that is the only allowed drift.
                import json as _json
                def without_faq(text):
                    def drop(match):
                        try:
                            data = _json.loads(match.group(1))
                        except ValueError:
                            return match.group(0)
                        return "" if isinstance(data, dict) and data.get("@type") == "FAQPage" else match.group(0)
                    return re.sub(r'\n\s*<script type="application/ld\+json">([\s\S]*?)</script>', drop, text, flags=re.I)
                self.assertEqual(path.read_text(), without_faq(before),
                                 f"{path.name} drifts from generator output beyond FAQPage removal")

    def test_breadcrumbs_follow_navigation_and_point_at_sitemap_urls(self):
        sitemap = (self.root / "sitemap.xml").read_text()
        pages = [*generator.BREADCRUMBS, *(p.relative_to(ROOT).as_posix() for p in ROOT.glob("mysteries/*.html"))]
        for name in pages:
            html = (self.root / name).read_text()
            # Retired pages (noindex, 301'd) leave the sitemap; their stale
            # breadcrumb is unreachable and need not resolve to sitemap URLs.
            if re.search(r'<meta name="robots" content="[^"]*noindex', html):
                continue
            blocks = [json.loads(b) for b in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', html)]
            crumbs = [b["breadcrumb"] for b in blocks if isinstance(b, dict) and "breadcrumb" in b]
            self.assertEqual(len(crumbs), 1, name)
            items = crumbs[0]["itemListElement"]
            self.assertEqual([i["position"] for i in items], list(range(1, len(items) + 1)), name)
            self.assertEqual(items[0]["item"], "https://marsharbel.com/", name)
            self.assertEqual(items[-1]["item"], generator.path_to_url(ROOT / name), name)
            for item in items:
                self.assertIn(f"<loc>{item['item']}</loc>", sitemap, name)

    def test_new_editorial_pages_get_generated_breadcrumbs_without_duplication(self):
        original_root = generator.ROOT
        generator.ROOT = self.root
        self.addCleanup(setattr, generator, "ROOT", original_root)
        examples = {
            "saint-charbel-prayer-for-anxiety.html": ["Home", "Prayer", "A Prayer to Saint Charbel for Anxiety"],
            "videos.html": ["Home", "Saint Charbel on Film"],
        }
        for name, expected_labels in examples.items():
            path = self.root / name
            generator.update_file(path)
            self.assertFalse(generator.update_file(path), name)
            blocks = [json.loads(b) for b in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', path.read_text())]
            crumbs = [b["breadcrumb"] for b in blocks if isinstance(b, dict) and "breadcrumb" in b]
            self.assertEqual(len(crumbs), 1, name)
            items = crumbs[0]["itemListElement"]
            self.assertEqual([i["name"] for i in items], expected_labels, name)
            self.assertEqual(items[-1]["item"], generator.path_to_url(path), name)
            for item in items:
                self.assertIn(f"<loc>{item['item']}</loc>", (self.root / "sitemap.xml").read_text())
        # Hand-authored Article trails are retained; a generated WebPage must
        # not add a second, conflicting BreadcrumbList on the same page.
        authored = self.root / "miracles/nohad-el-shami.html"
        generator.update_file(authored)
        self.assertFalse(generator.update_file(authored))
        blocks = [json.loads(b) for b in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', authored.read_text())]
        self.assertEqual(sum("breadcrumb" in b for b in blocks if isinstance(b, dict)), 1)
        self.assertIsNone(generator.breadcrumb_for(self.root / "index.html", "Home"))
        self.assertNotIn('"breadcrumb"', (self.root / "shop.html").read_text())

    def test_generator_leaves_unmanaged_and_authored_heads_alone(self):
        original_root = generator.ROOT
        generator.ROOT = self.root
        self.addCleanup(setattr, generator, "ROOT", original_root)
        account = self.root / "account.html"
        before = account.read_text()
        self.assertFalse(generator.update_file(account))
        self.assertEqual(account.read_text(), before)
        voice = self.root / "voice-testimony.html"
        title = re.search(r"<title>(.*?)</title>", voice.read_text())[1]
        generator.update_file(voice)
        self.assertIn(f"<title>{title}</title>", voice.read_text())

    def test_indexable_generated_pages_name_the_site_as_publisher(self):
        for name in ["history.html", "saint-charbel-novena.html", "mysteries/joyful-1.html"]:
            html = (self.root / name).read_text()
            blocks = [json.loads(b) for b in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', html)]
            pages = [b for b in blocks if isinstance(b, dict) and b.get("@type") == "WebPage"]
            self.assertEqual(pages[0]["isPartOf"]["publisher"], generator.PUBLISHER, name)

    def test_homepage_web_site_aliases(self):
        html = (self.root / "index.html").read_text()
        blocks = [json.loads(b) for b in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', html)]
        sites = [node for b in blocks if isinstance(b, dict) for node in b.get("@graph", []) if node.get("@type") == "WebSite"]
        self.assertEqual(len(sites), 1)
        self.assertEqual(sites[0]["alternateName"], generator.CHARBEL_ALIASES)

    def test_charbel_aliases_in_generated_site_and_biography_schema(self):
        for name in ["history.html", "st-padre-pio.html", "mysteries/joyful-1.html", "miracles/index.html"]:
            html = (self.root / name).read_text()
            blocks = [json.loads(b) for b in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', html)]
            pages = [b for b in blocks if isinstance(b, dict) and b.get("@type") == "WebPage"]
            self.assertEqual(pages[0]["isPartOf"]["alternateName"], generator.CHARBEL_ALIASES, name)
            if name == "history.html":
                people = [b for b in blocks if isinstance(b, dict) and b.get("@type") == "Person"]
                self.assertEqual(people[0]["alternateName"], generator.CHARBEL_ALIASES)
        # New pages inherit the same list rather than a shorter hard-coded variant.
        rendered = generator.build_meta_block("https://marsharbel.com/new", "New", "Example", "index,follow", generator.DEFAULT_IMAGE)
        self.assertIn('"Saint Sharbel"', rendered)

    def test_every_published_website_entity_has_charbel_aliases(self):
        for path in public_html_files(self.root):
            html = path.read_text()
            for raw in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', html):
                data = json.loads(raw)
                def walk(value):
                    if isinstance(value, dict):
                        if value.get("@type") == "WebSite":
                            self.assertEqual(value.get("alternateName"), generator.CHARBEL_ALIASES, path.name)
                        for child in value.values(): walk(child)
                    elif isinstance(value, list):
                        for child in value: walk(child)
                walk(data)

    def test_internal_link_to_redirecting_url_fails(self):
        page = self.root / "history.html"
        page.write_text(page.read_text().replace("</main>", '<a href="./story.html">x</a><a href="index">y</a></main>', 1))
        errors, _ = check(self.root)
        self.assertTrue(any("redirecting URL" in e and "story.html" in e for e in errors))
        self.assertTrue(any("redirecting URL" in e and e.endswith(" index") for e in errors))

    def test_featured_image_pages_carry_article_schema_and_share_image(self):
        html = (self.root / "saint-charbel-trail.html").read_text()
        blocks = [json.loads(b) for b in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', html)]
        article = [b for b in blocks if b.get("@type") == "WebPage"][0]["mainEntity"]
        self.assertEqual(article["@type"], "Article")
        self.assertEqual(article["headline"], "Darb Mar Charbel: The Saint Charbel Trail")
        self.assertRegex(article["datePublished"], r"^\d{4}-\d{2}-\d{2}$")
        self.assertIn('og:image" content="https://marsharbel.com/media/news/trail-pilgrimage-hero.webp"', html)
        history_blocks = [json.loads(b) for b in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', (self.root / "history.html").read_text())]
        history_webpages = [b for b in history_blocks if isinstance(b, dict) and b.get("@type") == "WebPage"]
        self.assertTrue(history_webpages)
        self.assertNotIn("mainEntity", history_webpages[0])
        self.assertFalse([b for b in history_blocks if isinstance(b, dict) and b.get("@type") == "Article"])

    def _baseline(self, mutate=None):
        import check_seo as seo
        data = json.loads(seo.SEO_STRUCTURE_BASELINE.read_text())
        if mutate:
            mutate(data)
        return seo, data

    def _patched_baseline(self, mutate):
        from unittest.mock import patch
        seo, data = self._baseline(mutate)
        path = self.root / "seo-structure-baseline.json"
        path.write_text(json.dumps(data))
        return patch.object(seo, "SEO_STRUCTURE_BASELINE", path)

    def _htaccess(self):
        path = self.root / ".htaccess"
        text = path.read_text()
        if path.is_symlink():
            path.unlink()
        return path, text

    def _redirect_errors(self, baseline=None):
        import check_seo as seo
        if baseline is None:
            baseline, problems = seo._load_structure_baseline()
            self.assertEqual(problems, [])
        headless = set()
        for path in public_html_files(self.root):
            if not path.name.startswith("google"):
                continue
            if not seo.Page(path.read_text(encoding="utf-8")).has_head:
                headless.add(path.relative_to(self.root).as_posix())
        return seo._redirect_hygiene_errors(self.root, baseline, headless)

    def test_new_heading_skip_fails(self):
        path = self.root / "miracles/eucharistic/lanciano.html"
        path.write_text(path.read_text().replace("</h1>", "</h1><h3>Skip</h3>", 1))
        errors = check(self.root)[0]
        self.assertIn("miracles/eucharistic/lanciano.html: heading level skips h1->h3", errors)

    def test_heading_baseline_allows_the_seeded_skip_and_ratchets(self):
        path = self.root / "history.html"
        original = path.read_text()
        path.write_text(original.replace("</h1>", "</h1><h3>Skip</h3>", 1))
        self.assertTrue(any("history.html: heading level skips h1->h3" in error for error in check(self.root)[0]))
        with self._patched_baseline(lambda data: data["headingSkips"].__setitem__("history.html", ["h1->h3"])):
            self.assertEqual(check(self.root)[0], [])
            path.write_text(original)
            self.assertEqual(
                check(self.root)[0],
                ["history.html: heading hierarchy is clean; remove it from the heading baseline"],
            )

    def test_second_h1_still_fails(self):
        path = self.root / "history.html"
        path.write_text(path.read_text().replace("</h1>", "</h1><h1>Second</h1>", 1))
        self.assertTrue(any("history.html: expected one main heading, found 2" in error for error in check(self.root)[0]))

    def test_missing_viewport_fails_for_indexable_and_noindex_pages(self):
        for name in ("history.html", "shop.html"):
            path = self.root / name
            text, count = re.subn(r'\s*<meta name="viewport" content="[^"]*"\s*/>', "", path.read_text(), count=1)
            self.assertEqual(count, 1, name)
            path.write_text(text)
        errors = check(self.root)[0]
        self.assertIn("history.html: missing viewport meta", errors)
        self.assertIn("shop.html: missing viewport meta", errors)

    def test_zoom_lock_viewport_fails(self):
        path = self.root / "history.html"
        path.write_text(path.read_text().replace(
            'content="width=device-width, initial-scale=1.0"',
            'content="width=device-width, initial-scale=1, user-scalable=no"',
            1,
        ))
        self.assertTrue(any("history.html: invalid viewport meta" in error and "user-scalable=no" in error for error in check(self.root)[0]))

    def test_viewport_baseline_allows_the_seeded_gap_and_ratchets(self):
        path = self.root / "history.html"
        original = path.read_text()
        path.write_text(re.sub(r'\s*<meta name="viewport" content="[^"]*"\s*/>', "", original, count=1))
        self.assertTrue(any("history.html: missing viewport meta" in error for error in check(self.root)[0]))
        with self._patched_baseline(lambda data: data["viewportDefects"].__setitem__("history.html", "missing")):
            self.assertEqual(check(self.root)[0], [])
            path.write_text(original)
            self.assertEqual(
                check(self.root)[0],
                ["history.html: viewport is valid; remove it from the viewport baseline"],
            )

    def test_redirect_hygiene_passes_on_the_seeded_stage_copy(self):
        self.assertEqual(self._redirect_errors(), [])

    def test_direct_html_redirect_rule_is_required(self):
        path, text = self._htaccess()
        block = "RewriteCond %{THE_REQUEST} \\s/+(.+?)\\.html(?:[\\s?]|$) [NC]\nRewriteRule ^ /%1 [R=301,L]\n"
        self.assertIn(block, text)
        path.write_text(text.replace(block, "", 1))
        self.assertEqual(self._redirect_errors(), [".htaccess: missing the direct .html to extensionless 301"])

    def test_extensionless_rewrite_is_required(self):
        path, text = self._htaccess()
        block = "RewriteCond %{REQUEST_FILENAME} !-d\nRewriteCond %{REQUEST_FILENAME}.html -f\nRewriteRule ^(.+?)/?$ $1.html [L]\n"
        self.assertIn(block, text)
        path.write_text(text.replace(block, "", 1))
        self.assertEqual(
            self._redirect_errors(),
            [".htaccess: missing the internal rewrite from extensionless URLs to .html files"],
        )

    def test_trailing_slash_redirect_is_required_and_must_run_first(self):
        path, text = self._htaccess()
        block = (
            "RewriteCond %{REQUEST_URI} !^/$\n"
            "RewriteCond %{REQUEST_URI} .+/$" + "\n"
            "RewriteCond %{REQUEST_FILENAME} !-d\n"
            "RewriteRule ^(.+)/$ /$1 [R=301,L]\n"
        )
        self.assertIn(block, text)
        path.write_text(text.replace(block, "", 1))
        self.assertEqual(
            self._redirect_errors(),
            [".htaccess: missing the trailing-slash redirect that keeps extensionless URLs canonical"],
        )
        moved = text.replace(block, "", 1).replace(
            "RewriteRule ^(.+?)/?$ $1.html [L]\n",
            "RewriteRule ^(.+?)/?$ $1.html [L]\n" + block,
            1,
        )
        path.write_text(moved)
        self.assertIn(
            ".htaccess: trailing-slash redirect must run before the extensionless rewrite",
            self._redirect_errors(),
        )

    def test_external_redirect_to_html_fails(self):
        path, text = self._htaccess()
        path.write_text(text.replace("RewriteEngine On\n", "RewriteEngine On\nRewriteRule ^legacy-html$ /history.html [R=301,L]\n", 1))
        self.assertIn(".htaccess: external redirect points at a .html URL: /history.html", self._redirect_errors())

    def test_html_passthrough_fails_closed(self):
        path, text = self._htaccess()
        needle = '# Redirect direct ".html" requests to clean URLs.\n'
        path.write_text(text.replace(needle, "RewriteRule ^history\\.html$ - [L]\n" + needle, 1))
        self.assertEqual(
            check(self.root)[0],
            ["history.html: .html request is passthrough:history.html, expected redirect:/history"],
        )

    def test_directory_index_redirect_regression_fails(self):
        path, text = self._htaccess()
        line = "RewriteRule ^miracles/index(?:\\.html)?$ /miracles/ [R=301,L]\n"
        self.assertIn(line, text)
        path.write_text(text.replace(line, "", 1))
        self.assertIn(
            "miracles/index.html: .html request is redirect:/miracles/index, expected redirect:/miracles/",
            self._redirect_errors(),
        )

    def test_lowercase_chinese_home_alias_redirects_once(self):
        from check_seo import _apply_rewrites, _parse_rewrites
        rules, errors = _parse_rewrites((self.root / ".htaccess").read_text())
        self.assertEqual(errors, [])
        resolve = lambda path: _apply_rewrites(self.root, rules, path)
        for alias in ("zh-hans", "zh-hans/", "zh-hans.html", "zh-hans/index", "zh-hans/index.html"):
            with self.subTest(alias=alias):
                self.assertEqual(resolve(alias), "redirect:/zh-Hans/")
        self.assertEqual(resolve("zh-Hans/"), "serve:zh-Hans/index.html")
        self.assertEqual(resolve("zh-Hans/index.html"), "redirect:/zh-Hans/")
        self.assertEqual(resolve("ar/"), "serve:ar/index.html")
        self.assertEqual(resolve("zh-hans/not-a-real-page"), "miss:zh-hans/not-a-real-page")

    def test_seeded_index_redirect_ratchets_when_fixed(self):
        path, text = self._htaccess()
        needle = '# Redirect direct ".html" requests to clean URLs.\n'
        rule = "RewriteRule ^miracles/eucharistic/index(?:\\.html)?$ /miracles/eucharistic/ [R=301,L]\n"
        path.write_text(text.replace(needle, rule + needle, 1))
        fixed = "miracles/eucharistic/index.html: .html request now matches its extensionless canonical; remove it from the redirect baseline"
        self.assertEqual(self._redirect_errors(), [fixed])
        _, data = self._baseline(lambda baseline: baseline["htmlRedirects"].pop("miracles/eucharistic/index.html"))
        self.assertEqual(self._redirect_errors(data), [])

    def test_store_shadow_ratchets_when_the_clean_url_serves_the_page(self):
        path, text = self._htaccess()
        self.assertIn("RewriteRule ^store/$ /store [R=301,L]\n", text)
        self.assertIn("RewriteRule ^store$ store.html [L]\n", text)
        path.write_text(text)
        self.assertEqual(self._redirect_errors(), [])
        path.write_text(text.replace("RewriteRule ^store$ store.html [L]\n", "", 1))
        self.assertIn(
            "store.html: extensionless URL is directory:store, expected serve:store.html",
            self._redirect_errors(),
        )

    def test_gallery_extensionless_rewrite_regression_fails(self):
        path, text = self._htaccess()
        self.assertIn("RewriteRule ^gallery$ gallery.html [L]\n", text)
        path.write_text(text.replace("RewriteRule ^gallery$ gallery.html [L]\n", "", 1))
        self.assertIn(
            "gallery.html: extensionless URL is directory:gallery, expected serve:gallery.html",
            self._redirect_errors(),
        )

    def test_gallery_with_a_slash_goes_to_the_page_that_has_its_styles(self):
        # /gallery/ once answered with the page itself. Its relative addresses then pointed into /gallery/.
        from check_seo import _apply_rewrites, _parse_rewrites
        rules, _ = _parse_rewrites((ROOT / ".htaccess").read_text())
        self.assertEqual(_apply_rewrites(ROOT, rules, "gallery/"), "redirect:/gallery")
        self.assertEqual(_apply_rewrites(ROOT, rules, "gallery"), "serve:gallery.html")
        picture = next((ROOT / "gallery").glob("*.jpg")).relative_to(ROOT).as_posix()
        self.assertEqual(_apply_rewrites(ROOT, rules, picture), f"serve:{picture}")

    def test_retired_pages_lead_to_their_successor_in_one_step(self):
        from check_seo import RETIRED_PAGES
        self.assertEqual({name: RETIRED_PAGES.get(name) for name in ("shop.html", "shop-mockup.html", "souvenirs.html")},
                         dict.fromkeys(("shop.html", "shop-mockup.html", "souvenirs.html"), "/store"))
        path, text = self._htaccess()
        path.write_text(text)
        self.assertEqual(self._redirect_errors(), [])
        rule = "RewriteRule ^souvenirs(?:\\.html)?/?$ /store [R=301,L]\n"
        self.assertIn(rule, text)
        for replacement, answers in (("", "serve:souvenirs.html"),
                                     (rule.replace("301", "302"), "nonpermanent redirect:/store"),
                                     (rule.replace("/store", "/"), "redirect:/")):
            path.write_text(text.replace(rule, replacement, 1))
            self.assertIn(f"souvenirs.html: /souvenirs is {answers}, expected one 301 to /store (RETIRED_PAGES)", self._redirect_errors())
        # A successor that leads on itself would cost a second step, or never end.
        path.write_text(text.replace(rule, "RewriteRule ^store$ /souvenirs [R=301,L]\n" + rule, 1))
        self.assertIn("souvenirs.html: its successor /store does not answer itself, it is redirect:/souvenirs", self._redirect_errors())

    def test_no_page_links_to_a_retired_page_and_no_sitemap_lists_it(self):
        page = self.root / "history.html"
        page.write_text(page.read_text().replace("</main>", '<a href="./souvenirs">Souvenirs</a></main>', 1))
        sitemap = self.root / "sitemap.xml"
        sitemap.write_text(sitemap.read_text().replace("</urlset>", "<url><loc>https://marsharbel.com/souvenirs</loc></url></urlset>"))
        errors = check(self.root)[0]
        self.assertIn("history.html: links to ./souvenirs, which has moved to /store", errors)
        self.assertIn("sitemap.xml: URL is not an indexable canonical page: https://marsharbel.com/souvenirs", errors)

    def test_required_alias_redirects_cannot_disappear(self):
        path, text = self._htaccess()
        prayers = "RewriteRule ^prayers(?:\\.html)?/?$ /saint-charbel-prayers [R=301,L]\n"
        locale = "RewriteRule ^(ar|fr|es|pt|it|de|pl|ru|hi|th|zh-Hans)$ /$1/ [R=301,L]\n"
        self.assertIn(prayers, text)
        self.assertIn(locale, text)
        path.write_text(text.replace(prayers, "", 1))
        self.assertEqual(self._redirect_errors(), [".htaccess: required redirect missing (bare prayers alias)"])
        path.write_text(text.replace(locale, "", 1))
        self.assertEqual(self._redirect_errors(), [".htaccess: required redirect missing (locale bare hub)"])

    def test_english_prefix_alias_keeps_real_locale_pages(self):
        # A real /en/ page whose root twin also exists must stay on /en/. The
        # !-f condition is what keeps the alias from stealing it.
        page = self.root / "en/history.html"
        page.write_text("<html><head></head></html>")
        self.assertEqual(self._redirect_errors(), [])
        path, text = self._htaccess()
        path.write_text(text.replace("RewriteCond %{DOCUMENT_ROOT}/en/$1.html !-f\n", "", 1))
        errors = self._redirect_errors()
        self.assertIn(".htaccess: required redirect missing (english prefix alias)", errors)
        self.assertIn("en/history.html: .html request is redirect:/history, expected redirect:/en/history", errors)
        self.assertIn("en/history.html: extensionless URL is redirect:/history, expected serve:en/history.html", errors)

    def test_redirect_baseline_rejects_a_changed_gap_and_a_stale_page(self):
        _, data = self._baseline()
        data["htmlRedirects"]["miracles/eucharistic/index.html"] = "redirect:/nope"
        self.assertTrue(any("baseline allows redirect:/nope" in error for error in self._redirect_errors(data)))
        data["htmlRedirects"]["miracles/eucharistic/index.html"] = "redirect:/miracles/eucharistic/index"
        data["htmlRedirects"]["gone.html"] = "redirect:/gone"
        self.assertTrue(any("gone.html" in error and "htmlRedirects" in error for error in self._redirect_errors(data)))

    def test_google_verification_passthrough_stays_ahead_of_the_html_redirect(self):
        path, text = self._htaccess()
        google = "RewriteRule ^google[^/]*\\.html$ - [L]\n"
        generic = "RewriteRule ^ /%1 [R=301,L]\n"
        self.assertIn(google, text)
        path.write_text(text.replace(google, "", 1).replace(generic, generic + google, 1))
        self.assertIn(
            ".htaccess: google verification HTML must pass through before the .html redirect",
            self._redirect_errors(),
        )

    def test_missing_htaccess_fails_closed(self):
        path = self.root / ".htaccess"
        path.unlink()
        self.assertEqual(
            self._redirect_errors(),
            [".htaccess: missing; extensionless URLs and .html redirects are undefined"],
        )

    def test_stale_heading_baseline_entry_fails(self):
        with self._patched_baseline(lambda data: data["headingSkips"].__setitem__("gone.html", ["h1->h3"])):
            self.assertIn(
                "heading baseline: gone.html is not an indexable page; remove its entry",
                check(self.root)[0],
            )


class SeoStructureUnitTests(unittest.TestCase):
    def test_heading_order_flags_skips_and_allows_a_drop(self):
        from check_seo import _heading_entry_errors, _heading_skips
        self.assertEqual(_heading_skips([1, 2, 3, 2, 2]), [])
        self.assertEqual(_heading_skips([1, 3]), ["h1->h3"])
        self.assertEqual(_heading_skips([1, 2, 4, 6]), ["h2->h4", "h4->h6"])
        self.assertEqual(_heading_skips([2, 3]), ["start->h2"])
        self.assertEqual(_heading_skips([]), [])
        changed = _heading_entry_errors("history.html", [1, 4], {"history.html": ["h1->h3"]}, set())
        self.assertEqual(changed, ["history.html: heading skips changed from h1->h3 to h1->h4"])
        clean = _heading_entry_errors("history.html", [1, 2], {"history.html": ["h1->h3"]}, set())
        self.assertEqual(clean, ["history.html: heading hierarchy is clean; remove it from the heading baseline"])

    def test_viewport_accepts_published_forms_and_rejects_regressions(self):
        from check_seo import _stale_structure_errors, _viewport_entry_errors, _viewport_problem
        for content in (
            "width=device-width, initial-scale=1",
            "width=device-width, initial-scale=1.0",
            "width=device-width, initial-scale=1.0, viewport-fit=cover",
            "width=device-width,initial-scale=1",
            "width=device-width, initial-scale=1, viewport-fit=cover",
            "width=device-width, initial-scale=1, maximum-scale=5",
        ):
            self.assertIsNone(_viewport_problem([content]), content)
        self.assertEqual(_viewport_problem([]), "missing")
        self.assertEqual(_viewport_problem(["width=device-width, initial-scale=1", "width=device-width, initial-scale=1"]), "multiple")
        self.assertEqual(_viewport_problem([""]), "empty")
        self.assertEqual(_viewport_problem(["width=device-width"]), "width=device-width")
        self.assertEqual(
            _viewport_problem(["width=device-width, initial-scale=1, user-scalable=no"]),
            "width=device-width,initial-scale=1,user-scalable=no",
        )
        self.assertEqual(
            _viewport_problem(["width=device-width, initial-scale=1, maximum-scale=1"]),
            "width=device-width,initial-scale=1,maximum-scale=1",
        )
        seen = set()
        self.assertEqual(
            _viewport_entry_errors("history.html", ["width=device-width"], {"history.html": "width=device-width"}, seen),
            [],
        )
        self.assertEqual(
            _viewport_entry_errors("history.html", ["width=device-width, initial-scale=1"], {"history.html": "missing"}, set()),
            ["history.html: viewport is valid; remove it from the viewport baseline"],
        )
        stale = _stale_structure_errors(
            {"viewportDefects": {"gone.html": "missing"}, "headingSkips": {"gone.html": ["h1->h3"]}},
            seen, set())
        self.assertIn("viewport baseline: gone.html is not an HTML page; remove its entry", stale)
        self.assertIn("heading baseline: gone.html is not an indexable page; remove its entry", stale)





class FaqSchemaPolicyTests(unittest.TestCase):
    def test_normalize_removes_faq_keeps_visible_and_other_blocks(self):
        import sys
        from pathlib import Path
        root = Path(__file__).resolve().parents[2]
        sys.path.insert(0, str(root / 'scripts'))
        from i18n.structured_data import normalize
        before = '<html lang="en"><head><link rel="canonical" href="https://marsharbel.com/history"><meta property="og:title" content="History"><meta name="description" content="Existing description"></head><body><p>Question? Answer.</p><script type="application/ld+json">{"@type":"FAQPage","mainEntity":[]}</script><script type="application/ld+json">{"@type":"BreadcrumbList","itemListElement":[]}</script></body></html>'
        result = normalize('history.html', before)
        self.assertIn('<p>Question? Answer.</p>', result)
        self.assertNotIn('FAQPage', result)
        self.assertIn('"@type": "Article"', result)
        self.assertIn('"@type":"BreadcrumbList"', result)
        self.assertEqual(normalize('history.html', result), result)
        self.assertNotIn('datePublished', result)
        self.assertNotIn('author', result)
        with self.assertRaisesRegex(ValueError, 'mixed FAQ graph'):
            normalize('history.html', before.replace('{"@type":"FAQPage","mainEntity":[]}', '{"@graph":[{"@type":"FAQPage"},{"@type":"Article"}]}'))

if __name__ == "__main__":
    unittest.main()
