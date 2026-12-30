import copy,hashlib,json,sys,tempfile,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'scripts'))
from i18n.reviewed_movie import movie_manifest,ROUTES
from i18n.reviewed_history import digest
class MovieReceipt(unittest.TestCase):
 def fixture(self,root):
  (root/'locales').mkdir();(root/'ar').mkdir();record={'gateStatus':'approved','contentReviewMode':'model-only','nativeReviewStatus':'not-certified','sourceRevision':'a'*40,'independentReviewRef':'independent-review','renderedReviewRef':'pixel-review','variants':{}}
  for lang,route in ROUTES.items():
   p=root/(route.lstrip('/')+'.html');p.write_text('<html><main><h1>'+lang+'</h1></main></html>');c=root/f'locales/{lang}';c.mkdir();catalog=c/'movie-master-copy.json';catalog.write_text('{}');record['variants'][lang]={'path':route,'bodySha256':digest(p.read_text()),'catalogSha256':hashlib.sha256(catalog.read_bytes()).hexdigest()}
  (root/'locales/movie-equivalence.json').write_text(json.dumps(record));return record
 def test_reviewed_exact_pair_and_native_is_not_certified(self):
  with tempfile.TemporaryDirectory() as d:
   r=Path(d);self.fixture(r);out=movie_manifest(r,{}, {'version':1,'pages':{}});p=out['pages']['movie-en-ar-equivalence'];self.assertEqual(set(p['variants']),{'en','ar'});self.assertEqual(p['variants']['ar']['proof']['nativeReviewStatus'],'not-certified');self.assertNotIn('nativeSampleReview',p['variants']['ar']['proof'])
 def test_missing_review_drift_wrong_route_and_extra_locale_rejected(self):
  with tempfile.TemporaryDirectory() as d:
   r=Path(d);original=self.fixture(r);path=r/'locales/movie-equivalence.json'
   for mutate in [lambda x:x.update(independentReviewRef=''),lambda x:x.update(nativeReviewStatus='certified'),lambda x:x['variants']['ar'].update(path='/ar/news'),lambda x:x['variants'].update(fr=copy.deepcopy(x['variants']['ar'])),lambda x:x['variants']['ar'].update(bodySha256='0'*64),lambda x:x['variants']['ar'].update(catalogSha256='0'*64)]:
    x=copy.deepcopy(original);mutate(x);path.write_text(json.dumps(x))
    with self.assertRaises(ValueError):movie_manifest(r,{}, {'version':1,'pages':{}})
 def test_pending_record_does_not_enable_selector(self):
  with tempfile.TemporaryDirectory() as d:
   r=Path(d);x=self.fixture(r);x['gateStatus']='pending';(r/'locales/movie-equivalence.json').write_text(json.dumps(x));m={'version':1,'pages':{}};self.assertEqual(movie_manifest(r,{},m),m)


class MovieActualPair(unittest.TestCase):
 def test_real_key_coverage_schema_routes_sources_and_internal_twins(self):
  from bs4 import BeautifulSoup
  from urllib.parse import urlsplit
  from i18n.page_repairs import restore  # The signs for links into English stand only on the Arabic page.
  en=BeautifulSoup((ROOT/'saint-charbel-movie.html').read_text(),'html.parser');ar=BeautifulSoup(restore((ROOT/'ar/saint-charbel-movie.html').read_text()),'html.parser')
  catalogs={l:json.loads((ROOT/f'locales/{l}/movie-master-copy.json').read_text())for l in ['en','ar']};self.assertEqual(set(catalogs['en']),set(catalogs['ar']))
  self.assertEqual([e.name for e in en.main.descendants if getattr(e,'name',None)],[e.name for e in ar.main.descendants if getattr(e,'name',None)])
  for tag,attr in [('img','src'),('iframe','src')]:self.assertEqual([x.get(attr)for x in en.main.select(tag)],[x.get(attr)for x in ar.main.select(tag)])
  self.assertEqual([a['href']for a in en.main.select('a[href^="https:"]')],[a['href']for a in ar.main.select('a[href^="https:"]')])
  for soup,route in [(en,'/saint-charbel-movie'),(ar,'/ar/saint-charbel-movie')]:
   self.assertEqual(soup.select_one('link[rel=canonical]')['href'],'https://marsharbel.com'+route)
   for code,target in [('en','/saint-charbel-movie'),('ar','/ar/saint-charbel-movie')]:self.assertEqual(soup.select_one(f'link[hreflang="{code}"]')['href'],'https://marsharbel.com'+target)
  schemas=[json.loads(s.string)for s in ar.select('script[type="application/ld+json"]')];self.assertTrue(schemas)
  for schema in schemas:
   self.assertEqual(schema['inLanguage'],'ar');self.assertEqual(schema['url'],'https://marsharbel.com/ar/saint-charbel-movie')
  self.assertEqual([e['id']for e in en.main.select('[id]')],[e['id']for e in ar.main.select('[id]')])


class MovieChristmasContinuation(unittest.TestCase):
    def test_exact_inverse_and_binding(self):
        from i18n.christmas_movie_continuation import PATH, MARKER, INSERT, preimage
        from i18n.keyed_master import apply_keyed_master
        import subprocess

        raw = (ROOT / PATH).read_bytes()
        if MARKER not in raw:
            self.skipTest('The seasonal film link is absent')
        restored, current = preimage(ROOT, raw, raw)
        self.assertEqual(restored, current)
        self.assertEqual(restored, raw.replace(INSERT, b'', 1))
        from i18n.store_nav import strip as store_strip  # finite shared-nav Store link
        # The generated locale control is composed after the Movie master pin.
        from i18n.keyed_master import strip_generated_locale_nav
        historic = subprocess.check_output(
            ['git', 'show', '871aefe363390944c23cb9c569fb0a7ad0de899a:' + PATH], cwd=ROOT)
        from i18n.movie_search_snippet import restore_head
        self.assertEqual(strip_generated_locale_nav(restore_head(store_strip(restored))), strip_generated_locale_nav(historic))
        self.assertEqual(digest(raw.decode()), digest(restored.decode()))
        self.assertEqual(movie_manifest(ROOT, {}, {'pages': {}})['pages'],
                         movie_manifest(ROOT, {ROOT / PATH: restored.decode()}, {'pages': {}})['pages'])
        apply_keyed_master(ROOT, 'movie-master', 'en')
        apply_keyed_master(ROOT, 'movie-master', 'ar')
        self.assertNotIn(MARKER, (ROOT / 'ar' / PATH).read_bytes())

    def test_wrong_target_label_position_or_count_cannot_get_credit(self):
        from i18n.christmas_movie_continuation import PATH, MARKER, INSERT, preimage
        from unittest.mock import patch

        raw = (ROOT / PATH).read_bytes()
        if MARKER not in raw:
            self.skipTest('The seasonal film link is absent')
        with patch('i18n.mb16_home_continuation.git', side_effect=lambda root, _, arg: (root / arg[5:]).read_bytes()):
            for bad in (raw.replace(b'href="/saint-charbel-christmas-week"', b'href="/news"', 1),
                        raw.replace(b'Christmas Week guide', b'Christmas guide', 1),
                        raw.replace(INSERT, b'') + INSERT, raw + INSERT):
                with self.assertRaisesRegex(ValueError, 'noncanonical'):
                    preimage(ROOT, bad, bad)
        with self.assertRaisesRegex(ValueError, 'prior preimage'):
            preimage(ROOT, raw.replace(INSERT, b''), raw)


class MovieSearchSnippet(unittest.TestCase):
    def test_title_and_description_match_the_parsed_search_social_and_webpage_values(self):
        from bs4 import BeautifulSoup

        soup = BeautifulSoup((ROOT / 'saint-charbel-movie.html').read_text(), 'html.parser')
        catalog = json.loads((ROOT / 'locales/en/movie-status-copy.json').read_text())['copy']
        web = next(x for x in (json.loads(s.string) for s in soup.select('head script[type="application/ld+json"]'))
                   if x.get('@type') == 'WebPage')
        title, description = catalog['pageTitle'], catalog['pageDescription']
        self.assertEqual(soup.title.get_text(), title)
        self.assertEqual(soup.select_one('meta[property="og:title"]')['content'], title)
        self.assertEqual(soup.select_one('meta[name="twitter:title"]')['content'], title)
        self.assertEqual(web['name'], title)
        self.assertEqual(soup.select_one('meta[name="description"]')['content'], description)
        self.assertEqual(soup.select_one('meta[property="og:description"]')['content'], description)
        self.assertEqual(soup.select_one('meta[name="twitter:description"]')['content'], description)
        self.assertEqual(web['description'], description)

    def test_exact_head_only_and_partial_drift_rejected(self):
        from i18n.movie_search_snippet import EDITS, restore_head

        raw = (ROOT / 'saint-charbel-movie.html').read_bytes()
        if EDITS[0][1] not in raw:
            self.skipTest('The revised snippet is absent')
        _, _, body = raw.partition(b'</head>')
        restored = restore_head(raw)
        self.assertEqual(restored.partition(b'</head>')[2], body)
        for old, new in EDITS:
            self.assertEqual(restored.partition(b'</head>')[0].count(old), 4)
            self.assertNotIn(new, restored.partition(b'</head>')[0])
            with self.assertRaisesRegex(ValueError, 'incomplete head'):
                restore_head(raw.replace(new, old, 1))


if __name__ == "__main__":
    unittest.main()
