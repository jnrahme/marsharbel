import json,sys,unittest,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'scripts'))
from bs4 import BeautifulSoup
from i18n.feature_mirror import adapted,one
from test_film_availability_dec14 import FilmAvailability  # Run the EN continuation in the existing CI shard.
from i18n.keyed_master import apply_keyed_master
from i18n.film_availability_dec14 import strip as film_availability_preimage
from i18n.film_master_family import own_home
from i18n.french_lines import plain as french_plain
from i18n.thai_lines import plain

class FilmFreshnessNovember11(unittest.TestCase):
    def test_every_premiere_has_dated_status_not_upcoming_opening(self):
        pack=json.loads((ROOT/'locales/film-freshness-nov11-translations.json').read_text())
        registry=json.loads((ROOT/'locales/registry.json').read_text())
        cfg=registry['pageMirrors']['film-premiere-master']
        for code,route in {'en':cfg['english'],**cfg['routes']}.items():
            with self.subTest(locale=code):
                self.assertIn(code,pack,f"film-freshness-nov11 pack is missing locale {code}")
                path=route.strip('/')+'.html'
                soup=BeautifulSoup(film_availability_preimage(path,(ROOT/path).read_bytes()),'html.parser')
                _,keyed,copy=apply_keyed_master(ROOT,'film-premiere-master',code)
                article=plain(str(one(soup,'main > article.film-news-article')));self.assertEqual(french_plain(article) if code=='fr' else article,own_home(registry,code,keyed))
                self.assertEqual(soup.select_one('article span.tag').get_text(),pack[code]['date'])
                self.assertIn(pack[code]['release'],soup.get_text())
                self.assertTrue(copy['premiere.release'].startswith(pack[code]['historicalRelease']+' '))
                if code=='de':
                    self.assertIn('am 9. Oktober unter der Schirmherrschaft',copy['premiere.release'])
                    self.assertIn('ab dem 22. Oktober. Verfügbarkeit',copy['premiere.release'])
                if code!='en':self.assertEqual(soup.select_one('meta[name=description]')['content'],pack[code]['release'])
    def test_pack_covers_every_registry_locale(self):
        pack=json.loads((ROOT/'locales/film-freshness-nov11-translations.json').read_text())
        registry=json.loads((ROOT/'locales/registry.json').read_text())
        missing=[code for code in registry['locales'] if code not in pack]
        self.assertEqual(missing,[],f"film-freshness-nov11 pack is missing locales: {missing}; add each locale's keys to locales/film-freshness-nov11-translations.json")
        for code in registry['locales']:
            entry=pack.get(code)
            if not isinstance(entry,dict):continue
            with self.subTest(locale=code):
                for key in ('date','release','historicalRelease','homeDek','openingValue'):
                    self.assertIn(key,entry,f"film-freshness-nov11 pack locale {code} is missing key '{key}'")
    def test_home_date_matches_visible_film_check(self):
        for code, locale in json.loads((ROOT/'locales/registry.json').read_text())['locales'].items():
            with self.subTest(code=code):
                base = ROOT / locale['home'].lstrip('/')
                home = BeautifulSoup((base/'index.html').read_text(), 'html.parser')
                film = BeautifulSoup((base/'charbel-film-premiere.html').read_text(), 'html.parser')
                badge = film.select_one('.film-news-article .tag.ok').get_text(strip=True)
                lead = home.select_one('.home-news-lead--film').get_text()
                from i18n.film_card_recheck import checked_on
                checked = checked_on(ROOT)
                copy = json.loads((ROOT/f'locales/{code}/home-copy.json').read_text())
                month = copy[f'home.date.month-{checked.month}']
                for text in (badge, lead):
                    self.assertIn(str(checked.day), text)
                    self.assertIn(month, text)

    def test_home_premiere_text_and_locale_destination_match(self):
        pack=json.loads((ROOT/'locales/film-freshness-nov11-translations.json').read_text())
        registry=json.loads((ROOT/'locales/registry.json').read_text())
        for code,locale in registry['locales'].items():
            home=locale.get('home')
            if not home:continue
            with self.subTest(locale=code):
                self.assertIn(code,pack,f"film-freshness-nov11 pack is missing locale {code}")
                file='index.html' if code=='en' else code+'/index.html'
                soup=BeautifulSoup((ROOT/file).read_text(),'html.parser');lead=soup.select_one('a.home-news-lead--film')
                self.assertIsNotNone(lead,f"{file}: no a.home-news-lead--film element; home premiere lead missing for locale {code}")
                from i18n.film_card_recheck import KEY, render
                copy = json.loads((ROOT/f'locales/{code}/home-copy.json').read_text())
                self.assertEqual(copy[KEY], pack[code]['homeDek'])
                self.assertIn(render(ROOT, copy),lead.get_text())
                self.assertIn(pack[code]['openingValue'],lead.get_text())
                from urllib.parse import urljoin
                self.assertEqual(urljoin('https://marsharbel.com'+home,lead['href']),'https://marsharbel.com'+('' if code=='en' else '/'+code)+'/charbel-film-premiere')
    def test_article_original_publication_preserved_modification_explicit(self):
        path='charbel-film-premiere.html'
        soup=BeautifulSoup(film_availability_preimage(path,(ROOT/path).read_bytes()),'html.parser')
        schemas=[json.loads(n.string) for n in soup.select('script[type="application/ld+json"]')]
        article=next(s['mainEntity'] for s in schemas if isinstance(s,dict) and isinstance(s.get('mainEntity'),dict) and s['mainEntity'].get('@type')=='Article')
        self.assertEqual(article['datePublished'],'2026-10-11')
        # Serializer's modification is intentionally on the enclosing WebPage.
        webpage=next(s for s in schemas if isinstance(s,dict) and s.get('mainEntity')==article)
        self.assertEqual(webpage['dateModified'],'2026-11-11')
        self.assertIn('Checked November 11',soup.select_one('meta[name=description]')['content'])

if __name__=='__main__':unittest.main()
