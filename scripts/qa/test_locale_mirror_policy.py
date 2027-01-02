"""Every locale page is accounted for; rebuilt routes must pass strict mirror QA."""
import hashlib,json
from pathlib import Path
import sys,unittest
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'scripts'))
from i18n.mirror_structure import check_pair, NORMALIZERS, CONTEXT_NORMALIZERS
from i18n.christmas_daily_return import strip as christmas_strip
from i18n.daily_prayer_snippet import EDITS, H1, PATH, restore
from i18n.keyed_master import apply_keyed_master, strip_static_fallback
from i18n.page_repairs import sealed_english
from i18n.seo_continuations import pinned_preimage
from i18n.store_nav import strip as store_strip
from test_static_language_fallback import StaticLanguageFallback, GeneratedNavNegatives, GeneratedLocaleNav  # noqa: E402,F401 - runs in this CI step too
import test_catholic_sources  # noqa: E402
from test_catholic_sources import ArabicPages, CatholicSources, SaintCards  # noqa: E402,F401 - runs in this CI step too

class LocaleMirrorPolicy(unittest.TestCase):
    def setUp(self):
        self.registry=json.loads((ROOT/'locales/registry.json').read_text())
        self.policy=json.loads((ROOT/'config/locale-mirror-policy.json').read_text())

    def test_every_test_of_the_sources_runs_in_this_step(self):
        cases={name for name,value in vars(test_catholic_sources).items() if isinstance(value,type) and issubclass(value,unittest.TestCase)}
        self.assertGreater(len(cases),2)
        self.assertEqual(cases-set(globals()),set(),'name it in the import above')

    def test_registered_english_escape_for_non_equivalent_miracles_hub(self):
        from i18n.same_page_injection import with_english_sources, _english_source_cache
        _english_source_cache.clear()
        manifest=json.loads((ROOT/'locales/same-page-manifest.pending.json').read_text())
        enriched=with_english_sources(ROOT,manifest)
        self.assertEqual(enriched['englishSources']['/ar/miracles'],'/miracles/')
        # An English escape route must not promote the Arabic hub to verified.
        for family in enriched['pages'].values():
            for code,variant in family['variants'].items():
                if variant['path'].rstrip('/')=='/ar/miracles':
                    self.assertNotEqual(variant['status'],'verified')

    def test_every_locale_page_has_explicit_master_and_status(self):
        files={p.relative_to(ROOT).as_posix() for lang in self.registry['locales'] if lang!='en' for p in (ROOT/lang).rglob('*.html')}
        self.assertEqual(files,set(self.policy['pages']),'Every new or removed locale route must update mirror coverage')
        for path,entry in self.policy['pages'].items():
            self.assertIn(entry['status'],('strict','migration-debt','extracted-feature'),path)
            self.assertTrue((ROOT/entry['master']).is_file(),path)
            self.assertFalse(Path(entry['master']).is_absolute(),path)
            self.assertNotIn('..',Path(entry['master']).parts,path)
            self.assertTrue(entry['route'].startswith('/'+entry['locale']+'/'),path)

    def test_activated_home_routes_cannot_stay_migration_debt(self):
        for lang in self.registry.get('homepageMirrors',{}).get('renderLocales',[]):
            self.assertEqual(self.policy['pages'][lang+'/index.html']['status'],'strict',lang)

    def test_registered_film_master_family(self):
        from i18n.film_master_family import registered, validate_family
        if registered(ROOT):
            self.assertEqual(validate_family(ROOT),[])

    def test_extracted_features_have_bounded_provenance_and_shell(self):
        from i18n.film_master_family import FAMILY, registered, validate_family
        for path, entry in self.policy['pages'].items():
            if entry['status'] != 'extracted-feature':
                continue
            self.assertNotIn(path,self.policy['exceptions'])
            self.assertEqual(entry['family'],FAMILY,path+': only the strict film family may be an extracted feature')
            self.assertEqual(path,entry['locale']+'/charbel-film-premiere.html')
            self.assertEqual((entry['route'],entry['master'],entry['masterRoute']),('/'+entry['locale']+'/charbel-film-premiere','charbel-film-premiere.html','/charbel-film-premiere'),path)
            self.assertTrue(registered(ROOT),path+': extracted-feature family must be registered in locales/registry.json')
            self.assertFalse(entry.get('normalizers'),path)
            self.assertEqual(validate_family(ROOT),[],path)

    def test_strict_pages_have_no_unregistered_structure_changes(self):
        for path,entry in self.policy['pages'].items():
            if entry['status']!='strict': continue
            # No exception masking is implemented. A bounded exception needs a
            # specific tested normalizer and verified evidence, never a wildcard.
            self.assertNotIn(path,self.policy['exceptions'],'No whole-page bypasses permitted')
            normalizers=entry.get('normalizers',[])
            for name in normalizers:
                self.assertIn(name,tuple(NORMALIZERS)+tuple(CONTEXT_NORMALIZERS),f'{path}: unregistered normalizer {name}')
            context=None
            if any(name in CONTEXT_NORMALIZERS for name in normalizers):
                from i18n.localized_source_links import resolve_family
                context={'family':resolve_family(self.registry,entry['master'],entry['route'],entry['locale']),
                         'lang':entry['locale'], 'root':ROOT}
            from i18n.annaya_mass_dated import strip as _am_strip
            from i18n.how_we_source_home import strip as _hws_strip  # EN-only sourcing note is not a locale message
            from i18n.taratil_section import strip as _tar_strip  # EN-only taratil section is not a locale message
            from i18n.angel_library_section import strip as _angel_strip  # the Arabic library waits for a native reader
            from i18n.home_order import PATH as _home, shared as _home_shared  # the homepage without its English-only parts
            from i18n.dec22_christmas_strip import strip as _dec22_strip
            from i18n.en_healing_snippet import strip as _healing_strip
            from i18n.inline_signup import strip as _signup_strip  # EN-only signup block is not a locale message
            from i18n.archive_links import restore as _archive_strip  # the two saint pages exist only in English
            master_bytes=_angel_strip(entry['master'],_healing_strip(entry['master'],_signup_strip(entry['master'],(ROOT/entry['master']).read_bytes())))
            from i18n.prayer_valley_section import strip as library_before_valley
            master_bytes=library_before_valley(ROOT,entry['master'],master_bytes)
            master_bytes=_archive_strip(entry['master'],master_bytes)
            if entry['master']==_home:master_bytes=_home_shared(master_bytes).encode()
            differences=check_pair(_dec22_strip(entry['master'],_tar_strip(entry['master'],_hws_strip(entry['master'],_am_strip(entry['master'],master_bytes)))).decode(),(ROOT/path).read_text(),entry['masterRoute'],entry['route'],normalizers,context)
            self.assertEqual(differences,[],f'{path}: divergence from {entry["master"]}')

    def test_only_the_english_library_uses_each_mountain_message_once(self):
        from collections import Counter
        from tempfile import TemporaryDirectory
        from check_i18n_policy import extract_html, prayer_valley_wording
        library = 'prayer-library.html'
        catalog = Path('locales/en/prayer-valley-copy.json')
        source = Path('src/pages') / library
        words = json.loads((ROOT / catalog).read_text())['copy']
        verse = 'prayer-library.valley.verse-text'
        words[verse] = f'"{words[verse]}"'
        credited = prayer_valley_wording(ROOT, library)
        self.assertEqual(credited, Counter(words.values()))
        self.assertFalse(credited - extract_html((ROOT / library).read_text()))
        self.assertFalse(prayer_valley_wording(ROOT, 'ar/' + library))
        self.assertFalse(prayer_valley_wording(ROOT, 'prayers.html'))
        with TemporaryDirectory() as folder:
            root = Path(folder)
            for path in (catalog, source):
                (root / path).parent.mkdir(parents=True, exist_ok=True)
            (root / catalog).write_bytes((ROOT / catalog).read_bytes())
            template = (ROOT / source).read_text()
            token = '{{copy prayer-valley prayer-library.valley.plate-alt}}'
            self.assertIn(token, template)
            for wrong in ('', 'cave-healing', 'cave-unknown'):
                (root / source).write_text(template.replace('cave-sick', wrong, 1))
                with self.assertRaises(ValueError):
                    prayer_valley_wording(root, library)
            for replacement in ('', token * 2, token.replace('plate-alt', 'unknown')):
                (root / source).write_text(template.replace(token, replacement))
                with self.subTest(replacement=replacement), self.assertRaises(ValueError):
                    prayer_valley_wording(root, library)

    def test_prayer_library_waits_for_native_review_as_one_unit(self):
        from i18n.angel_library_section import strip as angel_strip  # the angel prayers in the library wait as a unit of their own
        from i18n.prayer_valley_section import PATH as library, strip
        english = angel_strip(library, (ROOT / library).read_bytes())
        original = strip(ROOT, library, english)
        self.assertEqual(hashlib.sha256(original).hexdigest(),
                         '7d254097441b64f766487589681e774fae5ca76238dec06775e7564785261f40')
        # The Arabic page without the twelve entries that wait for a native reader (docs/arabic-library-sources.md).
        # Read again on 2 January 2027: two entries got one hidden search word each, both published words (the page itself invites to type one of them).
        from i18n.ways import strip as without_ways  # The menu and the door to the angels have published words only. Everything else waits.
        self.assertEqual(hashlib.sha256(without_ways((ROOT / 'ar' / library).read_bytes())).hexdigest(),
                         'c1f4e5c5a10f7e3e7c166f63754ea7f7514705444d7e62b8e16900d535d650be')
        self.assertEqual(strip(ROOT, library, original), original)
        self.assertEqual(strip(ROOT, 'other.html', english), english)
        for needle in (b'prayer-valley-title', b'valley-first-tall', b'data-search="students"', b'prayer-well.js',
                       b'pv-base', b'grid-row: 3;', b'prayer-library-print.css?v=20261230-11',
                       b'prayer-scene.js', b'prayer-finder.js', b'1886.pdf', b'<span hidden>',
                       b'id="p-healing"', b'drive from me the spirit', b'https://eeparchy.com/', b'Every prayer here comes from'):
            self.assertIn(needle, english)
            for replacement in (b'', needle * 2):
                with self.subTest(needle=needle, replacement=replacement):
                    with self.assertRaises(ValueError):
                        strip(ROOT, library, english.replace(needle, replacement, 1))

    def test_every_prayer_of_the_library_names_its_catholic_source(self):
        # The owner's rule of 31 December 2026: every prayer and every Bible passage comes from a Catholic or Maronite source.
        import re
        from bs4 import BeautifulSoup
        library = 'prayer-library.html'
        words = json.loads((ROOT / 'locales/en/library-prayers-copy.json').read_text())['copy']
        bound = re.findall(r'\{\{copy library-prayers ([\w.-]+)\}\}', (ROOT / 'src/pages' / library).read_text())
        self.assertEqual(set(bound), set(words))
        named = re.compile(r'Douay-Rheims|Catechism|Maronite Catholic Church|Eparchy of|Pope Benedict XVI|Pope Francis|EWTN|Diocese of')
        led_on = {'p-feast-charbel', 'p-after-communion', 'p-before-confession'}  # They lead to a prayer that stands elsewhere with its source.
        cards = BeautifulSoup((ROOT / library).read_text(), 'html.parser').select('.prayer-card')
        self.assertGreater(len(cards), 20)
        for card in cards:
            source = [dt.find_next_sibling('dd').get_text() for dt in card.select('dt') if dt.get_text() == 'Source & tradition']
            with self.subTest(prayer=card['id']):
                self.assertEqual(len(source), 1)
                if card['id'] not in led_on:
                    self.assertRegex(source[0], named)

    def test_healing_english_snippet_preserves_reviewed_arabic_preimage(self):
        import hashlib
        from i18n.en_healing_snippet import EDITS, PATH, strip
        from i18n.inline_signup import strip as signup_strip  # the pin is read without the EN signup block
        from i18n.ways import strip as without_ways
        raw = without_ways(signup_strip(PATH, (ROOT / PATH).read_bytes()))
        preimage = strip(PATH, raw)
        self.assertNotEqual(preimage, raw)
        self.assertEqual(hashlib.sha256(preimage).hexdigest(),
                         '849a81aba5c4552eedd7ec5c079329de9bebfabe470bc4c02ee8a9efc8182376')
        self.assertEqual(strip(PATH, preimage), preimage)
        self.assertEqual(strip('ar/' + PATH, raw), raw)
        for before, after in EDITS:
            for mutated in (raw.replace(after, before, 1), raw.replace(after, after * 2, 1)):
                with self.assertRaisesRegex(ValueError, 'reviewed line'):
                    strip(PATH, mutated)

    def test_citation_targets_match_registration(self):
        # The structural signature records no hrefs, so citation correctness is
        # asserted explicitly: every rendered twin of a sourceLinks family
        # carries exactly one anchor per registered target (or the master target
        # when the locale registers no swap) and no anchor registered to another
        # locale or family.
        from bs4 import BeautifulSoup
        from i18n.localized_source_links import registered_targets
        for name,cfg in self.registry.get('pageMirrors',{}).items():
            source_links=cfg.get('sourceLinks') or {}
            if not source_links: continue
            master_hrefs=list({master for mapping in source_links.values() for master in mapping})
            self.assertTrue(master_hrefs,name+': sourceLinks without master hrefs')
            for lang,route in (cfg.get('routes') or {}).items():
                page=ROOT/(route.lstrip('/')+'.html')
                self.assertTrue(page.is_file(),f'{name}:{lang} rendered twin missing: {page}')
                soup=BeautifulSoup(page.read_text(),'html.parser')
                mapping=source_links.get(lang) or {}
                own_targets=set(mapping.values())
                for master_href in master_hrefs:
                    expected=mapping.get(master_href,master_href)
                    found=len(soup.select(f'a[href="{expected}"]'))
                    self.assertEqual(found,1,f'{name}:{lang} citation target {expected} occurs {found} times')
                foreign={h:o for h,o in registered_targets(self.registry,skip_family=name,skip_lang=lang).items() if h not in own_targets}
                for anchor in soup.select('a[href]'):
                    self.assertNotIn(anchor['href'],foreign,f'{name}:{lang} carries citation target registered to {foreign.get(anchor["href"])}: {anchor["href"]}')


PIN = json.loads((ROOT / 'locales/en/daily-prayer-bindings.json').read_text())['masterSha256']


def pinned(raw):
    """The hash the pin reader takes of this page: its finite continuations, in its order."""
    raw = store_strip(pinned_preimage(ROOT, PATH, raw))
    raw = sealed_english(ROOT, PATH, raw)
    return hashlib.sha256(strip_static_fallback(christmas_strip(PATH, restore(PATH, raw)))).hexdigest()


class DailyPrayerSnippet(unittest.TestCase):
    def setUp(self):
        self.page = (ROOT / PATH).read_bytes()

    def test_current_page_restores_to_the_pinned_master(self):
        self.assertIn(H1[1], self.page)
        self.assertEqual(pinned(self.page), PIN)
        apply_keyed_master(ROOT, 'daily-prayer', 'en')  # the real pin reader accepts it

    def test_daily_prayer_restores_only_the_picture_and_exact_client_tag(self):
        from i18n.page_pictures import take
        tag = b'<script defer src="testimony-client.js?v=20261228-1"></script>'
        previous = b'<script defer src="testimony-client.js?v=20260923-1"></script>'
        self.assertEqual(self.page.count(tag), 1)
        self.assertNotIn(previous, self.page)
        expected = take(self.page).replace(tag, previous, 1)
        self.assertEqual(sealed_english(ROOT, PATH, self.page), expected)
        for changed in (b'', tag * 2, tag.replace(b' defer', b''),
                        tag.replace(b'20261228-1', b'20261228-1&extra=1')):
            with self.subTest(changed=changed):
                self.assertNotEqual(pinned(self.page.replace(tag, changed, 1)), PIN)

    def test_drifted_h1_or_title_does_not_satisfy_the_pin(self):
        h1 = self.page.replace(H1[1], b'>Daily Prayer: Begin Every Evening in Prayer</h1>', 1)
        self.assertNotEqual(pinned(h1), PIN)
        title = self.page.replace(EDITS[0][1], b'Daily Prayer with Saint Charbel | Every Morning')
        with self.assertRaises(ValueError):
            restore(PATH, title)
        one_title = self.page.replace(EDITS[0][1], b'Another title', 1)
        self.assertNotEqual(pinned(one_title), PIN)

    def test_half_reverted_head_is_refused(self):
        for old, new in EDITS:
            with self.assertRaises(ValueError):
                restore(PATH, self.page.replace(new, old, 1))

    def test_other_paths_are_untouched(self):
        self.assertIs(restore('stories.html', self.page), self.page)


if __name__=='__main__':unittest.main()
