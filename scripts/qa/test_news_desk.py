import importlib.util
import json
import sys
from pathlib import Path
import unittest
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location('news_desk', ROOT/'scripts/build_news_desk.py')
news_desk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(news_desk)

class NewsDeskTests(unittest.TestCase):
    def test_new_year_creates_a_new_group_without_a_template_edit(self):
        from bs4 import BeautifulSoup
        from i18n.news_months import group_cards
        copy = json.loads((ROOT/'locales/en/home-copy.json').read_text())
        template = (ROOT/'templates/news-desk/cards.html').read_text()
        next_month = template.replace('datetime="2026-12-30"', 'datetime="2027-01-01"', 1)
        page = BeautifulSoup(group_cards(next_month, copy), 'html.parser')
        self.assertEqual([p.text for p in page.select('.news-band')[:3]],
                         ['January 2027', 'December 2026', 'November 2026'])
        with self.assertRaises(ValueError):
            group_cards(next_month.replace('2027-01-01', '2027-02-30'), copy)

    def test_every_card_under_its_own_month(self):
        from bs4 import BeautifulSoup
        for lang, page in [('en', 'news.html'), ('ar', 'ar/news.html')]:
            months = json.loads((ROOT/f'locales/{lang}/home-copy.json').read_text())
            soup = BeautifulSoup((ROOT/page).read_text(), 'html.parser')
            groups = soup.select('.news-band + .news-list')
            self.assertEqual(len(groups), len(soup.select('.news-list')))
            seen = []
            for group in groups:
                dates = {t['datetime'][:7] for t in group.select('time')}
                self.assertEqual(len(dates), 1, (lang, dates))
                month = dates.pop()
                seen.append(month)
                name = months[f'home.date.month-{int(month[5:])}']
                self.assertEqual(group.find_previous_sibling().get_text(strip=True), f'{name} {month[:4]}')
            self.assertEqual(seen, sorted(set(seen), reverse=True))
            self.assertTrue(soup.select_one('#news-band-nov2026'))

    def test_bkerke_nov13_final_statement_has_precise_attribution_and_no_delivery_claim(self):
        from bs4 import BeautifulSoup
        for path, attribution, initiative, caveat in [
            ('news.html', 'reproduced by MTV and LBCI', 'Catholic dioceses and religious orders', 'no funding total or confirmation of newly delivered aid'),
            ('ar/news.html', 'كما نشرته إم تي في وإل بي سي آي', 'الأبرشيات والرهبانيات الكاثوليكية', 'ولا يحدّد البيان مبلغًا للتمويل أو يؤكّد تسليم مساعدات جديدة'),
        ]:
            soup = BeautifulSoup((ROOT/path).read_text(), 'html.parser')
            row = soup.select_one('#apecl-bkerke-solidarity-2026-11-09')
            updates = row.select('.news-row-update')
            self.assertEqual(len(updates), 3)
            self.assertIn('13', updates[2].strong.get_text())
            for expected in (attribution, initiative, caveat):
                self.assertIn(expected, updates[2].get_text(' '))
            self.assertNotIn('still expected', row.get_text())
            self.assertNotIn('ولا يزال صدور البيان الختامي', row.get_text())
            self.assertEqual(row.select_one('time')['datetime'], '2026-11-09')
            self.assertFalse(row.select('img'))
            credit = soup.select_one('#credit-apecl-bkerke-solidarity-2026-11-09')
            self.assertIsNotNone(credit.select_one('a[href="https://www.mtv.com.lb/news/1757989"]'))
            self.assertTrue(any('/967804/' in a['href'] and a['href'].endswith('/ar') for a in credit.select('a[href]')))

    def test_bkerke_nov12_update_preserves_history_and_bounds_claim(self):
        from bs4 import BeautifulSoup
        for path, election, caveat in [
            ('news.html', 'Bishop Elias Nassar', 'not new funding or delivered aid'),
            ('ar/news.html', 'المطران إلياس نصار', 'وليس تمويلًا جديدًا أو تسليم مساعدات'),
        ]:
            soup = BeautifulSoup((ROOT/path).read_text(), 'html.parser')
            row = soup.select_one('#apecl-bkerke-solidarity-2026-11-09')
            updates = row.select('.news-row-update')
            self.assertEqual(len(updates), 3)
            self.assertIn('11', updates[0].strong.get_text())
            self.assertIn('12', updates[1].strong.get_text())
            self.assertIn(election, updates[1].get_text(' '))
            self.assertIn(caveat, updates[1].get_text(' '))
            self.assertEqual(row.select_one('time')['datetime'], '2026-11-09')
            self.assertEqual(len(row.select('img')), 0)
            credit = soup.select_one('#credit-apecl-bkerke-solidarity-2026-11-09')
            self.assertTrue(any('12' in a.get_text() and a['href'].startswith('https://apecl.org/') for a in credit.select('a[href]')))

    def test_massabki_priority_is_maronite_and_mayor_is_paraphrased(self):
        from bs4 import BeautifulSoup
        source = 'https://maronite.org.au/news/three-brothers-become-first-maronite-laymen-to-be-canonised/'
        en = json.loads((ROOT/'locales/en/news-desk.json').read_text())
        self.assertIn('first Maronite laymen to be canonized', en['massabkiCentenary.summary'])
        self.assertNotIn('modern canonical norms', en['massabkiCentenary.summary'])
        self.assertNotIn('"a religious and national celebration', en['massabkiCentenary.summary'])
        for path in ['news.html', 'ar/news.html']:
            soup = BeautifulSoup((ROOT/path).read_text(), 'html.parser')
            self.assertIsNotNone(soup.select_one('a[href="'+source+'"]'))
        packet = json.loads((ROOT/'locales/massabki-oct25-home-translations.json').read_text())
        self.assertIn('علمانيين موارنة', packet['ar']['popeRosary.homeCredit'])
        self.assertIn('beatyfikacji braci Massabkich', packet['pl']['popeRosary.homeTitle'])
        self.assertNotIn('błogosławieństwa', packet['pl']['popeRosary.homeTitle'])

    def test_el_paso_is_archived_not_upcoming(self):
        text=(ROOT/'news.html').read_text()
        self.assertNotIn('Upcoming parish festival',text)
        self.assertNotIn('El Paso will host',text)
        self.assertIn('Archived parish announcement',text)
        self.assertIn('not a post-event report',text)

    def test_movie_opening_status(self):
        import json
        catalog=json.loads((ROOT/'locales/en/movie-status-copy.json').read_text())
        source=(ROOT/'src/pages/saint-charbel-movie.html').read_text()
        from html import unescape
        served=(ROOT/'saint-charbel-movie.html').read_text()
        for key,value in catalog['copy'].items():
            self.assertIn('{{copy movie-status '+key+'}}',source)
            self.assertIn(value,unescape(served))
        self.assertNotIn('was released in Lebanon in 2026',served)
        self.assertIn('id="mar-charbel-october-opening-2026-10"',(ROOT/'news.html').read_text())

    def test_premiere_feature_is_sourced_and_not_a_worldwide_release(self):
        news=(ROOT/'news.html').read_text()
        movie=(ROOT/'saint-charbel-movie.html').read_text()
        self.assertEqual(news.count('id="charbel-premiere-release-2026-10"'),1)
        # /news carries a compact row; sources stay in its credits list and the
        # full claims live in the standalone article (PR 2 decoupling).
        self.assertIn('https://www.nidaalwatan.com/article/401403',news)
        self.assertIn('https://www.lorientlejour.com/article/1550058/la-projection-du-film-charbel-au-profit-de-anta-akhi.html',news)
        from bs4 import BeautifulSoup
        from i18n.film_availability_dec14 import PATH, strip
        raw = (ROOT / PATH).read_bytes()
        # The historical assertions stay exact. The new projection has its own
        # focused suite and still runs the stale-claim negatives below.
        article=BeautifulSoup(strip(PATH, raw),'html.parser').select_one('main > article.film-news-article')
        current=BeautifulSoup(raw,'html.parser').select_one('main > article.film-news-article')
        self.assertIsNotNone(current)
        current_text=current.get_text(' ')
        self.assertIsNotNone(article)
        article_text=article.get_text(' ')
        self.assertIn('Availability checked November 11, 2026',article_text)
        self.assertIn('VOX Cinemas Lebanon lists Charbel as Now Showing',article_text)
        self.assertIn('no scheduled sessions in the checked listing',article_text)
        self.assertIn('a listing is not a seat guarantee',article_text)
        self.assertNotIn('Standard 7:00 and 7:30pm',article_text)
        self.assertNotIn('GOLD 7:30pm',article_text)
        self.assertNotIn('upcoming public cinema opening',article_text)
        self.assertIn('International release dates, streaming distribution and any English-dubbed version remain unconfirmed; VOX lists the film with Arabic audio and English subtitles',article_text)
        self.assertNotIn('English-language availability remain unconfirmed',article_text)
        for stale in ('Standard 7:00 and 7:30pm', 'GOLD 7:30pm',
                      'upcoming public cinema opening', 'English-language availability remain unconfirmed'):
            self.assertNotIn(stale,current_text)
        self.assertIn('VOX Cinemas Lebanon lists Mar Charbel as Now Showing',news)
        self.assertNotIn('movie-poster-hero.webp',movie)

    def test_ministers_visit_card(self):
        text = (ROOT/'news.html').read_text()
        self.assertEqual(text.count('id="religious-trails-minister-visit-2026-10"'), 1)
        self.assertIn('not a new agreement or a trail opening', text)

    def test_douaihy_hoayek_altar_card(self):
        text = (ROOT/'news.html').read_text()
        self.assertEqual(text.count('id="douaihy-hoayek-altar-consecration-2026-09"'), 1)
        self.assertIn('Both remain Blessed, not canonized saints', text)

    def test_gallery_series_news(self):
        text = (ROOT/'news.html').read_text()
        self.assertEqual(text.count('id="gallery-ai-transformation-series-2026-10"'), 1)
        self.assertIn('artistic renditions, not photographs', text)
        self.assertIn('href="./gallery"', text)
        # The long caveats live on the gallery page the row links to.
        gallery=(ROOT/'gallery.html').read_text()
        self.assertIn('dark beard with a grey center streak', gallery)
        self.assertIn('not independent verification', gallery)

    def test_news_generator_owns_source_and_served_blocks(self):
        import re
        outputs = news_desk.outputs()
        for file, marker in [('index.html', 'news-home'), ('news.html', 'news-desk')]:
            source = ROOT/'src/pages'/file
            self.assertIn(source, outputs)
            pattern = rf'<!-- i18n-{marker}:start -->.*?<!-- i18n-{marker}:end -->'
            self.assertEqual(re.search(pattern, outputs[source], re.S).group(),
                             re.search(pattern, outputs[ROOT/file], re.S).group())

    def test_generated_output_fresh(self):
        for path, text in news_desk.outputs().items():
            self.assertEqual(path.read_text(), text, str(path))
    def test_news_has_sourced_cards(self):
        text = (ROOT/'news.html').read_text()
        for ident in ['el-paso-lebanese-festival-2026-10','emmitsburg-shrine-anniversary-2026-09','kfifan-patron-relics-2026-10']:
            self.assertEqual(text.count('id="'+ident+'"'), 1)
            if ident.startswith('emmitsburg'):
                self.assertIn('./news#'+ident, (ROOT/'index.html').read_text())
        index = (ROOT/'index.html').read_text()
        for ident in ['pope-leo-assisi-cancel-2026-10-23','mary-mediterranean-harissa-2026-10-28']:
            self.assertIn('./news#'+ident, index)
        self.assertIn('https://stsharbelelpaso.org/',text)
        self.assertIn('https://www.familyofsaintsharbel.org/our-news',text)
    def test_static_editorial_news(self):
        text = (ROOT/'index.html').read_text()
        self.assertEqual(text.count('class="home-news-lead home-news-lead--film"'), 1)
        self.assertEqual(text.count('class="home-news-row"'), 5)
        # REVISION 2026-10-30: text-only almoner supporting row (no photo, rights-safe)
        self.assertEqual(text.count('class="home-news-row home-news-row--text"'), 3)
        self.assertIn('class="home-news-row home-news-row--text" href="./news#almoner-zaporizhzhia-poltava-2026-10-30"', text)
        self.assertNotIn('news-rotator.js', text)
        self.assertIn('class="home-news-lead home-news-lead--film" href="./charbel-film-premiere"', text)
        self.assertNotIn('el-paso-lebanese-festival-2026-10', text)


    def test_almoner_home_refresh_check_reproducible(self):
        # REVISION 2026-10-30 (PR #901 repair): refresh --check must be green
        # on the committed artifact. The contract carries content-derived
        # evidence only (masterSha256 + fully regenerated bindings/catalogs);
        # provenance lives in commit history, never in a stored git revision,
        # so a squash merge cannot break reproducibility.
        import subprocess, sys
        r = subprocess.run([sys.executable, str(ROOT / 'scripts/i18n/refresh_almoner_oct30_home.py'), '--check'],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, (r.stdout + r.stderr)[-500:])

    def test_papal_rows_en_ar_parity(self):
        from bs4 import BeautifulSoup
        expected = {
            'pope-leo-assisi-cancel-2026-10-23': ('chip-update', 'Update'),
            'pope-leo-gemelli-prayer-2026-10-13': ('chip-update', 'Update'),
            'pope-leo-gemelli-discharge-2026-10-17': ('chip-update', 'Update'),
            'pope-leo-rosary-announcement-2026-10-13': ('chip-event', 'Prayer'),
        }
        en_text = (ROOT/'news.html').read_text()
        ar_text = (ROOT/'ar/news.html').read_text()
        en = BeautifulSoup(en_text, 'html.parser')
        ar = BeautifulSoup(ar_text, 'html.parser')
        for rid, (chip_class, chip_text) in expected.items():
            self.assertEqual(en_text.count(f'id="{rid}"'), 1)
            self.assertEqual(ar_text.count(f'id="{rid}"'), 1)
            en_row = en.select_one(f'article#{rid}')
            ar_row = ar.select_one(f'article#{rid}')
            self.assertIsNotNone(en_row)
            self.assertIsNotNone(ar_row)
            en_links = [a.get('href') for a in en_row.select('a')]
            ar_links = [a.get('href') for a in ar_row.select('a')]
            # Row hrefs stay on the row's cited primary source, and AR carries the same hrefs as EN.
            domains = {
                'pope-leo-assisi-cancel-2026-10-23': 'https://www.vaticannews.va/',
                'pope-leo-gemelli-prayer-2026-10-13': 'https://www.vaticannews.va/',
                'pope-leo-gemelli-discharge-2026-10-17': 'https://www.vaticannews.va/',
                'pope-leo-rosary-announcement-2026-10-13': 'https://www.usccb.org/',
            }
            self.assertTrue(en_links)
            for href in en_links + ar_links:
                self.assertIn(domains[rid], href)
            self.assertEqual(en_links, ar_links)
            # Same chip class on both; EN chip text matches the ruling vocabulary.
            self.assertIn(chip_class, en_row.select_one('.chip').get('class'))
            self.assertIn(chip_class, ar_row.select_one('.chip').get('class'))
            self.assertEqual(en_row.select_one('.chip').get_text(strip=True), chip_text)
            # Each row href is cited in the credits list on both pages.
            for soup in (en, ar):
                credit_hrefs = [a.get('href') for a in soup.select('.news-credits-list a')]
                for href in en_links:
                    self.assertIn(href, credit_hrefs)

    def test_ddf_venite_row_en_ar_parity(self):
        from bs4 import BeautifulSoup
        rid = 'ddf-venite-ad-me-2026-10-22'
        primary = 'https://www.doctrinafidei.va/'
        en_text = (ROOT/'news.html').read_text()
        ar_text = (ROOT/'ar/news.html').read_text()
        self.assertEqual(en_text.count(f'id="{rid}"'), 1)
        self.assertEqual(ar_text.count(f'id="{rid}"'), 1)
        en = BeautifulSoup(en_text, 'html.parser')
        ar = BeautifulSoup(ar_text, 'html.parser')
        en_row = en.select_one(f'article#{rid}')
        ar_row = ar.select_one(f'article#{rid}')
        self.assertIsNotNone(en_row)
        self.assertIsNotNone(ar_row)
        en_links = [a.get('href') for a in en_row.select('a')]
        ar_links = [a.get('href') for a in ar_row.select('a')]
        # Row href stays on the Dicastery announcement, and AR carries the same hrefs as EN.
        self.assertTrue(en_links)
        for href in en_links + ar_links:
            self.assertIn(primary, href)
        self.assertEqual(en_links, ar_links)
        # Same chip class on both; EN chip text matches the ruling vocabulary.
        self.assertIn('chip-announcement', en_row.select_one('.chip').get('class'))
        self.assertIn('chip-announcement', ar_row.select_one('.chip').get('class'))
        self.assertEqual(en_row.select_one('.chip').get_text(strip=True), 'Announcement')
        # Considerations, not a doctrinal note, on both twins.
        self.assertIn('not a doctrinal note', en_row.get_text(' '))
        self.assertIn('ملاحظة عقائدية', ar_row.get_text(' '))
        # The row href is cited in the credits list on both pages.
        for soup in (en, ar):
            credit_hrefs = [a.get('href') for a in soup.select('.news-credits-list a')]
            for href in en_links:
                self.assertIn(href, credit_hrefs)


    def test_marian_meeting_row_en_ar_parity(self):
        from bs4 import BeautifulSoup
        rid = 'mary-mediterranean-harissa-2026-10-28'
        en_text = (ROOT/'news.html').read_text()
        ar_text = (ROOT/'ar/news.html').read_text()
        self.assertEqual(en_text.count(f'id="{rid}"'), 1)
        self.assertEqual(ar_text.count(f'id="{rid}"'), 1)
        en = BeautifulSoup(en_text, 'html.parser')
        ar = BeautifulSoup(ar_text, 'html.parser')
        en_row = en.select_one(f'article#{rid}')
        ar_row = ar.select_one(f'article#{rid}')
        self.assertIsNotNone(en_row)
        self.assertIsNotNone(ar_row)
        url = 'https://www.vaticannews.va/en/pope/news/2026-10/pope-rediscover-in-mary-the-path-to-peace.html'
        en_links = [a.get('href') for a in en_row.select('a')]
        ar_links = [a.get('href') for a in ar_row.select('a')]
        self.assertEqual(en_links, [url])
        self.assertEqual(en_links, ar_links)
        self.assertIn('chip-update', en_row.select_one('.chip').get('class'))
        self.assertIn('chip-update', ar_row.select_one('.chip').get('class'))
        self.assertEqual(en_row.select_one('time').get('datetime'), '2026-10-28')
        # Message only, signed by Cardinal Parolin: no papal-attendance claim on either twin.
        self.assertIn('Parolin', en_row.get_text(' '))
        self.assertIn('بارولين', ar_row.get_text(' '))
        self.assertIn('Harissa', en_row.get_text(' '))
        self.assertIn('حريصا', ar_row.get_text(' '))
        for soup in (en, ar):
            credit_hrefs = [a.get('href') for a in soup.select('.news-credits-list a')]
            self.assertIn(url, credit_hrefs)

    def test_ukraine_ceasefire_row_en_ar_parity(self):
        from bs4 import BeautifulSoup
        rid = 'ukraine-oleshky-ceasefire-2026-10-28'
        en_text = (ROOT/'news.html').read_text()
        ar_text = (ROOT/'ar/news.html').read_text()
        self.assertEqual(en_text.count(f'id="{rid}"'), 1)
        self.assertEqual(ar_text.count(f'id="{rid}"'), 1)
        en = BeautifulSoup(en_text, 'html.parser')
        ar = BeautifulSoup(ar_text, 'html.parser')
        en_row = en.select_one(f'article#{rid}')
        ar_row = ar.select_one(f'article#{rid}')
        self.assertIsNotNone(en_row)
        self.assertIsNotNone(ar_row)
        url = 'https://www.vaticannews.va/en/world/news/2026-10/pope-leo-s-appeals-help-bring-ceasefire-to-southern-ukraine.html'
        en_links = [a.get('href') for a in en_row.select('a')]
        ar_links = [a.get('href') for a in ar_row.select('a')]
        self.assertEqual(en_links, [url])
        self.assertEqual(en_links, ar_links)
        self.assertIn('chip-update', en_row.select_one('.chip').get('class'))
        self.assertIn('chip-update', ar_row.select_one('.chip').get('class'))
        self.assertEqual(en_row.select_one('time').get('datetime'), '2026-10-28')
        # Local humanitarian respite only: no nationwide-ceasefire or sole-causation claim.
        self.assertIn('Oleshky', en_row.get_text(' '))
        self.assertIn('أوليشكي', ar_row.get_text(' '))
        self.assertNotIn('nationwide', en_row.get_text(' ').lower())
        for soup in (en, ar):
            credit_hrefs = [a.get('href') for a in soup.select('.news-credits-list a')]
            self.assertIn(url, credit_hrefs)

    def test_acn_report_row_en_ar_parity(self):
        from bs4 import BeautifulSoup
        rid = 'acn-persecuted-forgotten-2026-10-27'
        en_text = (ROOT/'news.html').read_text()
        ar_text = (ROOT/'ar/news.html').read_text()
        self.assertEqual(en_text.count(f'id="{rid}"'), 1)
        self.assertEqual(ar_text.count(f'id="{rid}"'), 1)
        en = BeautifulSoup(en_text, 'html.parser')
        ar = BeautifulSoup(ar_text, 'html.parser')
        en_row = en.select_one(f'article#{rid}')
        ar_row = ar.select_one(f'article#{rid}')
        self.assertIsNotNone(en_row)
        self.assertIsNotNone(ar_row)
        url = 'https://acninternational.org/christian-persecution-worsens-in-much-of-the-world-according-to-new-acn-report/'
        en_links = [a.get('href') for a in en_row.select('a')]
        ar_links = [a.get('href') for a in ar_row.select('a')]
        self.assertEqual(en_links, [url])
        self.assertEqual(en_links, ar_links)
        self.assertIn('chip-update', en_row.select_one('.chip').get('class'))
        self.assertIn('chip-update', ar_row.select_one('.chip').get('class'))
        self.assertEqual(en_row.select_one('time').get('datetime'), '2026-10-27')
        # Bounded finding: 55 percent of the 18 countries examined, not all countries.
        self.assertIn('18 countries examined', en_row.get_text(' '))
        self.assertIn('الثمانية عشر', ar_row.get_text(' '))
        for soup in (en, ar):
            credit_hrefs = [a.get('href') for a in soup.select('.news-credits-list a')]
            self.assertIn(url, credit_hrefs)

    def test_almoner_kyiv_row_en_ar_parity(self):
        from bs4 import BeautifulSoup
        rid = 'almoner-kyiv-visit-2026-10-29'
        en_text = (ROOT/'news.html').read_text()
        ar_text = (ROOT/'ar/news.html').read_text()
        self.assertEqual(en_text.count(f'id="{rid}"'), 1)
        self.assertEqual(ar_text.count(f'id="{rid}"'), 1)
        en = BeautifulSoup(en_text, 'html.parser')
        ar = BeautifulSoup(ar_text, 'html.parser')
        en_row = en.select_one(f'article#{rid}')
        ar_row = ar.select_one(f'article#{rid}')
        self.assertIsNotNone(en_row)
        self.assertIsNotNone(ar_row)
        url = 'https://www.vaticannews.va/en/vatican-city/news/2026-10/pope-s-almoner-visits-ukraine-to-offer-support-to-people.html'
        en_links = [a.get('href') for a in en_row.select('a')]
        ar_links = [a.get('href') for a in ar_row.select('a')]
        self.assertEqual(en_links, [url])
        self.assertEqual(en_links, ar_links)
        self.assertIn('chip-update', en_row.select_one('.chip').get('class'))
        self.assertIn('chip-update', ar_row.select_one('.chip').get('class'))
        self.assertEqual(en_row.select_one('time').get('datetime'), '2026-10-29')
        # Bounded finding: conclusion of the multi-city mission is scheduled, not accomplished.
        self.assertIn('scheduled', en_row.get_text(' '))
        self.assertIn('من المقرر', ar_row.get_text(' '))
        # Kept distinct from the Oleshky ceasefire; no claim the visit reached Oleshky.
        self.assertIn('separate from the humanitarian ceasefire around Oleshky', en_row.get_text(' '))
        self.assertNotIn('Oleshky', en_row.select_one('h3').get_text(' '))
        for soup in (en, ar):
            credit_hrefs = [a.get('href') for a in soup.select('.news-credits-list a')]
            self.assertIn(url, credit_hrefs)

    def test_spain_train_row_en_ar_parity(self):
        from bs4 import BeautifulSoup
        rid = 'spain-urda-train-telegram-2026-10-29'
        en_text = (ROOT/'news.html').read_text()
        ar_text = (ROOT/'ar/news.html').read_text()
        self.assertEqual(en_text.count(f'id="{rid}"'), 1)
        self.assertEqual(ar_text.count(f'id="{rid}"'), 1)
        en = BeautifulSoup(en_text, 'html.parser')
        ar = BeautifulSoup(ar_text, 'html.parser')
        en_row = en.select_one(f'article#{rid}')
        ar_row = ar.select_one(f'article#{rid}')
        self.assertIsNotNone(en_row)
        self.assertIsNotNone(ar_row)
        url = 'https://www.vaticannews.va/en/pope/news/2026-10/pope-leo-mourns-lives-lost-in-spain-train-crash.html'
        en_links = [a.get('href') for a in en_row.select('a')]
        ar_links = [a.get('href') for a in ar_row.select('a')]
        self.assertEqual(en_links, [url])
        self.assertEqual(en_links, ar_links)
        self.assertIn('chip-update', en_row.select_one('.chip').get('class'))
        self.assertIn('chip-update', ar_row.select_one('.chip').get('class'))
        self.assertEqual(en_row.select_one('time').get('datetime'), '2026-10-29')
        # Bounded finding: provisional toll, search ongoing (source silent on cause; no status asserted).
        self.assertIn('remained provisional', en_row.get_text(' '))
        self.assertNotIn('cause', en_row.get_text(' '))
        self.assertIn('مؤقتة', ar_row.get_text(' '))
        self.assertNotIn('سبب', ar_row.get_text(' '))
        for soup in (en, ar):
            credit_hrefs = [a.get('href') for a in soup.select('.news-credits-list a')]
            self.assertIn(url, credit_hrefs)

    def test_almoner_zaporizhzhia_row_en_ar_parity(self):
        from bs4 import BeautifulSoup
        rid = 'almoner-zaporizhzhia-poltava-2026-10-30'
        en_text = (ROOT/'news.html').read_text()
        ar_text = (ROOT/'ar/news.html').read_text()
        self.assertEqual(en_text.count(f'id="{rid}"'), 1)
        self.assertEqual(ar_text.count(f'id="{rid}"'), 1)
        en = BeautifulSoup(en_text, 'html.parser')
        ar = BeautifulSoup(ar_text, 'html.parser')
        en_row = en.select_one(f'article#{rid}')
        ar_row = ar.select_one(f'article#{rid}')
        self.assertIsNotNone(en_row)
        self.assertIsNotNone(ar_row)
        url = 'https://www.vaticannews.va/en/vatican-city/news/2026-10/papal-almoner-pope-charity-ukraine-30-october-2026.html'
        en_links = [a.get('href') for a in en_row.select('a')]
        ar_links = [a.get('href') for a in ar_row.select('a')]
        self.assertEqual(en_links, [url])
        self.assertEqual(en_links, ar_links)
        self.assertIn('chip-update', en_row.select_one('.chip').get('class'))
        self.assertIn('chip-update', ar_row.select_one('.chip').get('class'))
        self.assertEqual(en_row.select_one('time').get('datetime'), '2026-10-30')
        # Bounded finding: only Zaporizhzhia and Poltava confirmed; completion not claimed.
        self.assertIn('does not confirm', en_row.get_text(' '))
        self.assertIn('Zaporizhzhia and Poltava', en_row.get_text(' '))
        self.assertNotIn('completed', en_row.get_text(' '))
        self.assertNotIn('concluded', en_row.get_text(' '))
        # Separate figures kept distinct: ~2,000 at the reported distribution, ~10,000 weekly.
        self.assertIn('2,000', en_row.get_text(' '))
        self.assertIn('10,000', en_row.get_text(' '))
        for soup in (en, ar):
            credit_hrefs = [a.get('href') for a in soup.select('.news-credits-list a')]
            self.assertIn(url, credit_hrefs)

    def test_pope_leo_ai_row_en_ar_parity(self):
        from bs4 import BeautifulSoup
        rid = 'pope-leo-ai-address-2026-10-30'
        en_text = (ROOT/'news.html').read_text()
        ar_text = (ROOT/'ar/news.html').read_text()
        self.assertEqual(en_text.count(f'id="{rid}"'), 1)
        self.assertEqual(ar_text.count(f'id="{rid}"'), 1)
        en = BeautifulSoup(en_text, 'html.parser')
        ar = BeautifulSoup(ar_text, 'html.parser')
        en_row = en.select_one(f'article#{rid}')
        ar_row = ar.select_one(f'article#{rid}')
        self.assertIsNotNone(en_row)
        self.assertIsNotNone(ar_row)
        url = 'https://www.vaticannews.va/en/pope/news/2026-10/pope-ai-decisions-affecting-human-life-must-never-be-delegated.html'
        en_links = [a.get('href') for a in en_row.select('a')]
        ar_links = [a.get('href') for a in ar_row.select('a')]
        self.assertEqual(en_links, [url])
        self.assertEqual(en_links, ar_links)
        self.assertIn('chip-update', en_row.select_one('.chip').get('class'))
        self.assertIn('chip-update', ar_row.select_one('.chip').get('class'))
        self.assertEqual(en_row.select_one('time').get('datetime'), '2026-10-30')
        # Bounded finding: an address, not a new encyclical or binding regulation.
        self.assertIn('not a new encyclical or a binding regulation', en_row.get_text(' '))
        self.assertIn('Magnifica Humanitas', en_row.get_text(' '))
        for soup in (en, ar):
            credit_hrefs = [a.get('href') for a in soup.select('.news-credits-list a')]
            self.assertIn(url, credit_hrefs)

    def test_massabki_row_en_ar_parity(self):
        from bs4 import BeautifulSoup
        rid = 'massabki-centenary-aqoura-2026-10-25'
        en_text = (ROOT/'news.html').read_text()
        ar_text = (ROOT/'ar/news.html').read_text()
        self.assertEqual(en_text.count(f'id="{rid}"'), 1)
        self.assertEqual(ar_text.count(f'id="{rid}"'), 1)
        en = BeautifulSoup(en_text, 'html.parser')
        ar = BeautifulSoup(ar_text, 'html.parser')
        en_row = en.select_one(f'article#{rid}')
        ar_row = ar.select_one(f'article#{rid}')
        self.assertIsNotNone(en_row)
        self.assertIsNotNone(ar_row)
        en_links = [a.get('href') for a in en_row.select('a')]
        ar_links = [a.get('href') for a in ar_row.select('a')]
        # The row href is the cited post-event primary source, identical on both twins.
        self.assertEqual(en_links, ['https://www.elnashra.com/news/show/1806076'])
        self.assertEqual(en_links, ar_links)
        # Same chip class and ruling vocabulary on both twins.
        self.assertIn('chip-update', en_row.select_one('.chip').get('class'))
        self.assertIn('chip-update', ar_row.select_one('.chip').get('class'))
        self.assertEqual(en_row.select_one('.chip').get_text(strip=True), 'Update')
        self.assertEqual(en_row.select_one('time').get('datetime'), '2026-10-25')
        # Outcome wording stays distinct from the pre-event mayoral announcement.
        self.assertIn('had announced', en_row.get_text(' '))
        # The cited sources that still open appear in the credits list on both pages. Noursat took its report of 2024 away.
        for soup in (en, ar):
            credit_hrefs = [a.get('href') for a in soup.select('.news-credits-list a')]
            for href in ['https://www.elnashra.com/news/show/1806076',
                         'https://jbeiltoday.com/news/170288']:
                self.assertIn(href, credit_hrefs)
            self.assertNotIn('https://noursat.tv/6371/', credit_hrefs)

    def test_unsupported_movie_headline_removed(self):
        self.assertNotIn('rolls out worldwide', (ROOT/'index.html').read_text())



class AlmonerRefreshSandboxTests(unittest.TestCase):
    """PR #901 regression: the almoner home refresh --check must be
    reproducible with no git metadata present (squash merge, shallow clone,
    exported tarball) and must still fail on real content drift."""
    SCRIPT = 'scripts/i18n/refresh_almoner_oct30_home.py'

    @classmethod
    def setUpClass(cls):
        import shutil, tempfile
        cls.tmp = tempfile.TemporaryDirectory(prefix='almoner-check-')
        cls.sandbox = Path(cls.tmp.name)
        shutil.copytree(ROOT / 'scripts' / 'i18n', cls.sandbox / 'scripts' / 'i18n')
        shutil.copytree(ROOT / 'locales', cls.sandbox / 'locales')
        shutil.copy2(ROOT / 'index.html', cls.sandbox / 'index.html')
        # Deliberately no .git: a stored sourceRevision pin would fail here.

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def run_check(self):
        import subprocess, sys
        return subprocess.run([sys.executable, self.SCRIPT, '--check'],
                              cwd=self.sandbox, capture_output=True, text=True)

    def reset(self, rel):
        import shutil
        shutil.copy2(ROOT / rel, self.sandbox / rel)

    def assert_drift_detected(self, rel, mutate, signatures=('Needs refresh',)):
        # Drift must fail the check. Contract-file drift surfaces as a soft
        # 'Needs refresh' diff; drift that breaks a binding guard surfaces as
        # a hard validation error. Both are detection; accept the listed
        # signatures but require a non-zero exit.
        self.reset(rel)
        try:
            mutate(self.sandbox / rel)
            r = self.run_check()
            out = r.stdout + r.stderr
            self.assertNotEqual(r.returncode, 0, out[-500:])
            self.assertTrue(any(s in out for s in signatures), out[-500:])
        finally:
            self.reset(rel)

    def test_contract_carries_no_git_revision_pin(self):
        contract = json.loads((ROOT / 'locales/en/home-bindings.json').read_text())
        self.assertNotIn('sourceRevision', contract)

    def test_check_reproducible_without_git_metadata(self):
        first = self.run_check()
        self.assertEqual(first.returncode, 0, (first.stdout + first.stderr)[-500:])
        second = self.run_check()
        self.assertEqual(second.returncode, 0, (second.stdout + second.stderr)[-500:])

    def test_check_rejects_noncanonical_christmas_continuation(self):
        spec = importlib.util.spec_from_file_location(
            'christmas_home_continuation', ROOT / 'scripts/i18n/christmas_home_continuation.py')
        continuation = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(continuation)

        def mutate(path):
            sys.path.insert(0, str(ROOT / 'scripts'))
            from i18n.home_order import restore
            raw = restore('index.html', path.read_bytes())  # The card has a place only in the old order.
            if continuation.MARKER not in raw:
                self.assertEqual(raw.count(continuation.AFTER), 1)
                raw = raw.replace(continuation.AFTER, continuation.INSERT + continuation.AFTER, 1)
            self.assertEqual(raw.count(continuation.MARKER), 1)
            path.write_bytes(raw.replace(continuation.MARKER, continuation.MARKER + b'="changed"', 1))

        self.assert_drift_detected('index.html', mutate, ('Christmas Home: noncanonical',))

    def test_check_fails_on_catalog_value_drift(self):
        def mutate(path):
            data = json.loads(path.read_text())
            key = sorted(data)[0]
            data[key] = data[key] + ' DRIFT'
            path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
        self.assert_drift_detected('locales/en/home-copy.json', mutate)

    def test_check_fails_on_binding_source_drift(self):
        def mutate(path):
            data = json.loads(path.read_text())
            data['bindings'][0]['source'] = data['bindings'][0]['source'] + 'x'
            path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
        self.assert_drift_detected('locales/en/home-bindings.json', mutate,
                                   ('Unrelated source drift', 'Needs refresh'))

    def test_check_fails_on_binding_selector_drift(self):
        def mutate(path):
            data = json.loads(path.read_text())
            # Valid CSS that matches no node: exercises the selector gate.
            data['bindings'][0]['selector'] = data['bindings'][0]['selector'] + ' > spanx'
            path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
        self.assert_drift_detected('locales/en/home-bindings.json', mutate,
                                   ('Unrelated binding selector changed', 'Needs refresh'))

    def test_check_fails_on_master_byte_drift(self):
        def mutate(path):
            raw = path.read_bytes()
            assert raw.count(b'St Charbel') >= 1
            path.write_bytes(raw.replace(b'St Charbel', b'St Charbel!', 1))
        self.assert_drift_detected('index.html', mutate,
                                   ('drift', 'Needs refresh'))


class NewsMetadataTests(unittest.TestCase):
    # November recovery adds source-dated Nov9 APECL and Nov2 Nahariya entries.
    REVISION = '2026-11-17'
    # Authored content revision and actual regenerated sitemap day are distinct.
    # Keep both exact; the sitemap generator's one-day skew is not a backdate.
    # On Dec 26 the gallery headline, summary and credit were corrected to describe the portrait.
    # On Dec 30 the menu of every page got the way to Praying with the Angels.
    # On January 1 the news desk split the December and November lists.
    SITEMAP_REVISION = '2027-01-01'
    # The Arabic movie twin link changed on Nov28; editorial revision stays Nov17.
    # On Dec26 the page got one spelling of the village and its signs for links into English.
    # On Jan1 the sentences of the English card of Dec30 got their language and direction.
    AR_SITEMAP_REVISION = '2027-01-01'

    def assert_news_metadata(self, html, lastmod, revision=None):
        if revision is None:
            revision = self.SITEMAP_REVISION
        from bs4 import BeautifulSoup
        soup = BeautifulSoup(html, 'html.parser')
        page = next(json.loads(n.string) for n in soup.select('script[type="application/ld+json"]')
                    if json.loads(n.string).get('@type') == 'WebPage')
        self.assertEqual(page['dateModified'], self.REVISION)
        self.assertEqual(lastmod, revision)
        self.assertEqual(page['mainEntity']['headline'], soup.h1.get_text(' ', strip=True))
        self.assertEqual(page['mainEntity']['datePublished'], '2026-09-20')

    def test_en_ar_metadata_matches_reviewed_revision_and_visible_headline(self):
        import xml.etree.ElementTree as ET
        ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
        dates = {n.find('s:loc', ns).text: n.find('s:lastmod', ns).text
                 for n in ET.parse(ROOT/'sitemap.xml').getroot()}
        revisions = {'news.html': self.SITEMAP_REVISION,
                     'ar/news.html': self.AR_SITEMAP_REVISION}
        for file, url in [('news.html', 'https://marsharbel.com/news'),
                          ('ar/news.html', 'https://marsharbel.com/ar/news')]:
            with self.subTest(file=file):
                self.assert_news_metadata((ROOT/file).read_text(), dates[url], revisions[file])

    def test_old_webpage_date_is_rejected(self):
        html = (ROOT/'news.html').read_text().replace('"dateModified": "'+self.REVISION+'"',
                                                    '"dateModified": "2026-10-10"')
        with self.assertRaises(AssertionError):
            self.assert_news_metadata(html, self.SITEMAP_REVISION)

    def test_old_sitemap_date_is_rejected(self):
        with self.assertRaises(AssertionError):
            self.assert_news_metadata((ROOT/'news.html').read_text(), '2026-10-15')

    def test_sitemap_older_than_allowed_skew_is_rejected(self):
        from datetime import date, timedelta
        spec = importlib.util.spec_from_file_location('sitemap_lastmod', ROOT/'scripts/sitemap_lastmod.py')
        sitemap = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(sitemap)
        stale = (date.fromisoformat(self.SITEMAP_REVISION) - sitemap.SKEW - timedelta(days=1)).isoformat()
        with self.assertRaises(AssertionError):
            self.assert_news_metadata((ROOT/'news.html').read_text(), stale)

    def test_english_headline_on_arabic_page_is_rejected(self):
        html = (ROOT/'ar/news.html').read_text().replace('"headline": "مار شربل في الأخبار"',
                                                       '"headline": "Saint Charbel in the News"')
        with self.assertRaises(AssertionError):
            self.assert_news_metadata(html, self.SITEMAP_REVISION)


class NewsImageRecordTests(unittest.TestCase):
    def setUp(self):
        self.records = json.loads((ROOT/'locales/en/news-image-records.json').read_text())['slots']
        self.template = (ROOT/'templates/news-desk/home.html').read_text()

    def test_records_cover_every_home_slot_and_template_renders_from_records(self):
        self.assertEqual(set(self.records), set(news_desk.SLOT_ANCHORS))
        # Premiere lead still renders from its template anchors.
        self.assertIn('${img.premiere.src}', self.template)
        self.assertIn('${img.premiere.width}', self.template)
        self.assertIn('${img.premiere.height}', self.template)
        # Supporting rows render from content/news/en.json (the same file the
        # content API serves): three lines in view, the older ones in a fold under their dates.
        for place in ('${newsLines}', '${newsOlderTitle}', '${newsOlderOrder}', '${newsOlder}'):
            self.assertEqual(self.template.count(place), 1)
        self.assertNotIn('src="./media/', self.template)

    def test_records_validate_against_template_anchors(self):
        news_desk.load_image_records(ROOT, self.template)

    def _copy_contract_inputs(self, tmp):
        import shutil
        shutil.copytree(ROOT/'locales/en', tmp/'locales/en')
        (tmp/'content/news').mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT/'content/news/en.json', tmp/'content/news/en.json')
        self._touch_assets(tmp)

    def test_story_drift_fails_closed(self):
        import tempfile, shutil
        tmp = Path(tempfile.mkdtemp())
        self._copy_contract_inputs(tmp)
        rec = json.loads((tmp/'locales/en/news-image-records.json').read_text())
        rec['slots']['trail']['storyId'] = 'some-other-story'
        (tmp/'locales/en/news-image-records.json').write_text(json.dumps(rec))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('trail', str(ctx.exception))
        self.assertIn('story drift', str(ctx.exception))

    def test_seed_story_drift_fails_closed(self):
        # A home row disappearing from content/news/en.json without a record
        # change must fail the build closed.
        tmp = self._records_root()
        seed = json.loads((tmp/'content/news/en.json').read_text())
        seed['items'] = [i for i in seed['items'] if 'emmitsburg' not in i.get('href', '')]
        (tmp/'content/news/en.json').write_text(json.dumps(seed))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('emmitsburg', str(ctx.exception))

    def test_seed_photo_drift_fails_closed(self):
        # The rendered home photo must stay byte-matched to its image record.
        tmp = self._records_root()
        seed = json.loads((tmp/'content/news/en.json').read_text())
        for item in seed['items']:
            if 'doctor-borik' in item.get('href', ''):
                item['image']['src'] = '/media/swapped.webp'
        (tmp/'content/news/en.json').write_text(json.dumps(seed))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('borik', str(ctx.exception))
        self.assertIn('src drift', str(ctx.exception))

    def _touch_assets(self, tmp):
        for slot, rec in self.records.items():
            asset = tmp / rec['image']['src']
            asset.parent.mkdir(parents=True, exist_ok=True)
            asset.touch()

    def _record_with(self, mutate):
        import tempfile, shutil
        tmp = Path(tempfile.mkdtemp())
        self._copy_contract_inputs(tmp)
        rec = json.loads((tmp/'locales/en/news-image-records.json').read_text())
        mutate(rec['slots']['premiere'])
        (tmp/'locales/en/news-image-records.json').write_text(json.dumps(rec))
        return tmp

    def _records_root(self, mutate_top=lambda rec: None):
        import tempfile, shutil
        tmp = Path(tempfile.mkdtemp())
        self._copy_contract_inputs(tmp)
        rec = json.loads((tmp/'locales/en/news-image-records.json').read_text())
        mutate_top(rec)
        (tmp/'locales/en/news-image-records.json').write_text(json.dumps(rec))
        return tmp

    def test_valid_fixture_passes(self):
        news_desk.load_image_records(self._records_root(), self.template)

    def test_schema_version_pinned(self):
        tmp = self._records_root(lambda rec: rec.update(schemaVersion=99))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('schemaVersion', str(ctx.exception))

    def test_exactly_the_six_slots(self):
        tmp = self._records_root(lambda rec: rec['slots'].pop('trail'))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('slot set', str(ctx.exception))
        tmp = self._records_root(lambda rec: rec['slots'].update(extra=rec['slots']['trail']))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('slot set', str(ctx.exception))

    def test_subject_and_context_types_required(self):
        tmp = self._records_root(lambda rec: rec['slots']['premiere'].update(subject=''))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('subject', str(ctx.exception))
        tmp = self._records_root(lambda rec: rec['slots']['premiere'].update(contextNotEvent='yes'))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('contextNotEvent', str(ctx.exception))

    def test_checked_at_must_be_a_real_date(self):
        tmp = self._records_root(lambda rec: rec['slots']['premiere']['revalidation'].update(checkedAt='soon'))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('checkedAt', str(ctx.exception))

    def test_licensed_slots_require_evidence_urls(self):
        tmp = self._records_root(lambda rec: rec['slots']['popeGemelli']['license'].update(licenseUrl=''))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('licenseUrl', str(ctx.exception))
        tmp = self._records_root(lambda rec: rec['slots']['emmitsburg']['license'].update(sourceUrl=''))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('sourceUrl', str(ctx.exception))

    def test_unlicensed_status_requires_reason(self):
        tmp = self._records_root(lambda rec: rec['slots']['borik']['license'].pop('reason'))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('reason', str(ctx.exception))
        tmp = self._records_root(lambda rec: rec['slots']['borik']['license'].update(reason='  '))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('reason', str(ctx.exception))

    def test_uncertain_slots_are_not_marked_licensed(self):
        """The documented-uncertainty slot must never silently claim a verified licence."""
        self.assertNotEqual(self.records['borik']['license']['status'], 'licensed')
        self.assertIn('Charbel.jpg', self.records['borik']['license']['sourceUrl'])
        self.assertIn('photograph', self.records['borik']['subject'])

    def test_src_traversal_rejected(self):
        tmp = self._record_with(lambda slot: slot['image'].update(src='./media/../index.html'))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('escapes media', str(ctx.exception))

    def test_src_injection_charset_rejected(self):
        tmp = self._record_with(lambda slot: slot['image'].update(src='./media/test" onerror="bad.jpg'))
        with self.assertRaises(ValueError) as ctx:
            news_desk.load_image_records(tmp, self.template)
        self.assertIn('invalid characters', str(ctx.exception))

    def test_bool_and_nonpositive_dims_rejected(self):
        for bad in (True, -5, 0, '960'):
            tmp = self._record_with(lambda slot, bad=bad: slot['image'].update(width=bad))
            with self.assertRaises(ValueError, msg=repr(bad)) as ctx:
                news_desk.load_image_records(tmp, self.template)
            self.assertIn('positive integer', str(ctx.exception), repr(bad))

    def test_license_evidence_fields_and_revalidation_notes_present(self):
        for slot, rec in self.records.items():
            for field in ('author', 'spdx', 'permittedUse', 'adaptations'):
                self.assertTrue(rec['license'].get(field), '%s license.%s' % (slot, field))
            self.assertTrue(rec['revalidation']['note'], slot)

    def test_trail_swap_from_permission_gap_is_documented(self):
        """The trail slot's 2026-10-15 swap from the LLEW CC BY-SA derivative to
        the owner-granted monastery photo (owner-reported permission with a
        record gap) must stay documented, not silent."""
        trail = self.records['trail']
        self.assertEqual(trail['license']['status'], 'courtesy-permission-record-gap')
        self.assertEqual(trail['license']['spdx'], 'LicenseRef-owner-reported-permission')
        self.assertIn('saintcharbel.com', trail['license']['sourceUrl'])
        self.assertTrue(trail['image']['src'].endswith('/annaya-church-dusk-entrance.webp'))
        self.assertIn('LLEW', trail['revalidation']['note'])
        self.assertIn('2026-10-15', trail['revalidation']['note'])

    def test_home_img_alts_match_refresh_catalog(self):
        """Alt attributes must equal the refresh_pope_home_news.py EN catalog so
        the refresh script and the records renderer never diverge."""
        import re
        refresh = (ROOT/'scripts/i18n/refresh_pope_home_news.py').read_text()
        index = (ROOT/'index.html').read_text()
        block = index.split('i18n-news-home')[1].split('i18n-news-home')[0]
        for alt in re.findall(r'alt="([^"]+)"', block):
            if 'Gemelli' in alt or 'Rosary' in alt:
                self.assertIn(alt.replace('&amp;', '&'), refresh.replace('&amp;', '&'))



class NovemberRecoveryTests(unittest.TestCase):
    def test_source_dates_and_church_response_bounds(self):
        from bs4 import BeautifulSoup
        pack=json.loads((ROOT/'locales/news-recovery-nov10-translations.json').read_text())
        for filename in ('news.html','ar/news.html'):
            soup=BeautifulSoup((ROOT/filename).read_text(),'html.parser')
            for name in ('apecl','nahariya'):
                rec=pack[name];row=soup.select_one('#'+rec['id'])
                self.assertIsNotNone(row)
                self.assertEqual(row.select_one('time')['datetime'],rec['date'])
                self.assertEqual((soup.select_one('#credit-'+rec['id']+' > a') if name == 'apecl' else row.select_one('.news-row-title a'))['href'],rec['url'])
                self.assertEqual(len(row.select('img')),0)
                self.assertEqual(row.select_one('.news-row-summary').get_text(),rec['ar' if filename.startswith('ar/') else 'en']['summary'])
        self.assertIn('not a final statement',pack['apecl']['en']['summary'])
        self.assertIn('no investigation outcome',pack['nahariya']['en']['summary'])

    def test_home_teaser_whole_card_and_registered_locales(self):
        from bs4 import BeautifulSoup
        pack=json.loads((ROOT/'locales/news-recovery-nov10-translations.json').read_text())
        reg=json.loads((ROOT/'locales/registry.json').read_text())
        for code in ('en',*reg['homepageMirrors']['renderLocales']):
            file=ROOT/('index.html' if code=='en' else code+'/index.html')
            soup=BeautifulSoup(file.read_text(),'html.parser')
            row=soup.select_one('#latest-news a.home-news-row--text[href$="#apecl-bkerke-solidarity-2026-11-09"]')
            self.assertEqual(row['href'].split('#')[-1],pack['apecl']['id'])
            updated=json.loads((ROOT/'locales/bkerke-nov11-reviewed-translations.json').read_text())
            self.assertEqual(row.select_one('.home-news-title').get_text(),updated['home'][code][1])
            self.assertEqual(len(row.select('img,a')),0)

    def test_unlicensed_source_images_never_embedded(self):
        text='\n'.join((ROOT/p).read_text() for p in ('index.html','news.html','ar/index.html','ar/news.html'))
        from bs4 import BeautifulSoup
        for n in BeautifulSoup(text,'html.parser').select('img[src]'):
            self.assertNotIn('apecl.org',n['src'])
            self.assertNotIn('nahariya',n['src'])


class BkerkeNovember11Tests(unittest.TestCase):
    def test_labeled_update_preserves_opening_and_both_source_records(self):
        from bs4 import BeautifulSoup
        old=json.loads((ROOT/'locales/news-recovery-nov10-translations.json').read_text())
        pack=json.loads((ROOT/'locales/bkerke-nov11-reviewed-translations.json').read_text())
        for code,path in [('en','news.html'),('ar','ar/news.html')]:
            soup=BeautifulSoup((ROOT/path).read_text(),'html.parser')
            row=soup.select_one('#'+pack['id']);credit=soup.select_one('#credit-'+pack['id'])
            self.assertEqual(row.select_one('time')['datetime'],old['apecl']['date'])
            paragraphs=row.select('.news-row-summary,.news-row-update')
            self.assertEqual(len(paragraphs),4)
            self.assertEqual(paragraphs[0].get_text(),old['apecl'][code]['summary'])
            self.assertEqual(paragraphs[1].select_one('strong').get_text(),pack['archive'][code]['update-label'])
            obsolete = {
                'en': " The session's final statement is still expected on November 13.",
                'ar': ' ولا يزال صدور البيان الختامي للدورة متوقّعًا في 13 تشرين الثاني.'
            }
            self.assertEqual(paragraphs[1].select_one('span').get_text(),pack['archive'][code]['update-summary'].removesuffix(obsolete[code]))
            self.assertEqual(row.select_one('.news-row-title a')['href'],pack['primary'])
            self.assertEqual(credit.select('a')[0]['href'],old['apecl']['url'])
            self.assertEqual(credit.select('a')[1]['href'],pack['primary'])
            self.assertEqual(credit.select('a')[5]['href'],pack['secondary'])
            self.assertFalse(row.select('img'))
        english=pack['archive']['en']['update-summary']
        for expected in ['decided on November 11 to form','Alma al-Shaab','Qauzah','Debel','Rmeich','Ain Ebel','Yaroun','Lebanese state','Holy See','international bodies','not confirmation of new funding or delivered aid','expected on November 13']:
            self.assertIn(expected,english)

    def test_all_registered_home_values_are_reviewed_and_match(self):
        from bs4 import BeautifulSoup
        pack=json.loads((ROOT/'locales/bkerke-nov11-reviewed-translations.json').read_text())
        reg=json.loads((ROOT/'locales/registry.json').read_text())
        expected={'en',*reg['homepageMirrors']['renderLocales']}
        self.assertEqual(set(pack['home']),expected)
        for code in expected:
            soup=BeautifulSoup((ROOT/('index.html' if code=='en' else code+'/index.html')).read_text(),'html.parser')
            row=soup.select_one('#latest-news a.home-news-row--text[href$="#apecl-bkerke-solidarity-2026-11-09"]')
            actual=[row.select_one('.'+cls).get_text() for cls in ['home-news-meta','home-news-title','home-news-credit']]
            self.assertEqual(actual,pack['home'][code])
            self.assertEqual(row['href'].split('#')[-1],pack['id'])
            self.assertFalse(row.select('img,a'))

class ParisStatueTests(unittest.TestCase):
    def test_archive_and_all_registered_home_values(self):
        from bs4 import BeautifulSoup
        pack=json.loads((ROOT/'locales/paris-statue-nov15-intake.json').read_text())
        reg=json.loads((ROOT/'locales/registry.json').read_text())
        ident=pack['id']
        self.assertEqual(reg['pageMirrors']['news-master']['renderLocales'],['ar'])
        self.assertEqual(set(reg['homepageMirrors']['renderLocales']),{'ar','fr','es','pt','it','de','pl','ru','hi','th','zh-Hans'})
        for code in ('en','ar'):
            soup=BeautifulSoup((ROOT/('news.html' if code=='en' else 'ar/news.html')).read_text(),'html.parser')
            row=soup.select_one('#'+ident)
            for key,css in [('title','.news-row-title a'),('summary','.news-row-summary'),('date','time'),('chip','.chip')]:
                self.assertEqual(row.select_one(css).get_text(),pack['archive'][code][key])
            self.assertEqual(row.select_one('time')['datetime'],pack['eventDate'])
            self.assertEqual(row.select_one('a')['href'],pack['sourceUrl'])
            self.assertFalse(row.select('img'))
            credit=soup.select_one('#credit-'+ident+' a')
            self.assertEqual(credit['href'],pack['sourceUrl'])
            self.assertEqual(credit.get_text(),pack['archive'][code]['source'])
        for code in ('en',*reg['homepageMirrors']['renderLocales']):
            soup=BeautifulSoup((ROOT/('index.html' if code=='en' else code+'/index.html')).read_text(),'html.parser')
            row=soup.select_one('#latest-news a.home-news-row--text')
            self.assertEqual(row['href'].split('#')[-1],ident)
            for key,css in [('title','.home-news-title'),('date','.home-news-meta'),('credit','.home-news-credit')]:
                self.assertEqual(row.select_one(css).get_text(),pack['home'][code][key])
            self.assertFalse(row.select('img,a'))
            self.assertIn('charbel-film-premiere',soup.select_one('#latest-news .home-news-lead')['href'])

class AlexandriaRelicsTests(unittest.TestCase):
    def test_archive_row_in_en_and_ar_is_text_only_and_bounded(self):
        from bs4 import BeautifulSoup
        pack=json.loads((ROOT/'locales/alexandria-relics-nov30-intake.json').read_text())
        ident=pack['id']
        reg=json.loads((ROOT/'locales/registry.json').read_text())
        self.assertEqual(reg['pageMirrors']['news-master']['renderLocales'],['ar'])
        for code in ('en','ar'):
            soup=BeautifulSoup((ROOT/('news.html' if code=='en' else 'ar/news.html')).read_text(),'html.parser')
            row=soup.select_one('#'+ident)
            for key,css in [('title','.news-row-title a'),('summary','.news-row-summary'),('date','time'),('chip','.chip')]:
                self.assertEqual(row.select_one(css).get_text(),pack['archive'][code][key])
            self.assertEqual(row.select_one('time')['datetime'],pack['eventDate'])
            self.assertEqual(row.select_one('a')['href'],pack['sourceUrl'])
            self.assertTrue(pack['sourceUrl'].startswith('https://catholic-eg.com/'))
            self.assertFalse(row.select('img'))
            credit=soup.select_one('#credit-'+ident+' a')
            self.assertEqual(credit['href'],pack['sourceUrl'])
            self.assertEqual(credit.get_text(),pack['archive'][code]['source'])
            text=row.get_text(' ').lower()
            for banned in ('miracle','tour','origin','معجزة','جولة'):
                self.assertNotIn(banned,text)

class WestBankChurchesTests(unittest.TestCase):
    def test_archive_row_in_en_and_ar_is_text_only_and_attributed(self):
        from bs4 import BeautifulSoup
        pack=json.loads((ROOT/'locales/westbank-churches-dec01-intake.json').read_text())
        ident=pack['id']
        for code in ('en','ar'):
            soup=BeautifulSoup((ROOT/('news.html' if code=='en' else 'ar/news.html')).read_text(),'html.parser')
            row=soup.select_one('#'+ident)
            for key,css in [('title','.news-row-title a'),('summary','.news-row-summary'),('date','time'),('chip','.chip')]:
                self.assertEqual(row.select_one(css).get_text(),pack['archive'][code][key])
            self.assertEqual(row.select_one('time')['datetime'],pack['eventDate'])
            self.assertEqual(row.select_one('a')['href'],pack['sourceUrl'])
            self.assertTrue(pack['sourceUrl'].startswith('https://www.lpj.org/en/news/statement-from-jerusalem'))
            self.assertFalse(row.select('img'))
            links=soup.select('#credit-'+ident+' a')
            self.assertEqual([a['href'] for a in links],[pack['sourceUrl']]+pack['corroborationUrls'])
            for a,key in zip(links,('source','creditInitial','creditVatican','creditFides')):
                self.assertEqual(a.get_text(),pack['archive'][code][key])
            text=row.get_text(' ').lower()
            for banned in ('casualt','arrest','investigat','herzog','eisenkot','faran','door','entirely','killed','injur','إصابات','اعتقال','قتلى'):
                self.assertNotIn(banned,text)

class MaroniteBishopsTests(unittest.TestCase):
    def test_archive_row_in_en_and_ar_is_text_only_and_attributed(self):
        from bs4 import BeautifulSoup
        pack=json.loads((ROOT/'locales/maronite-bishops-dec02-intake.json').read_text())
        ident=pack['id']
        for code in ('en','ar'):
            soup=BeautifulSoup((ROOT/('news.html' if code=='en' else 'ar/news.html')).read_text(),'html.parser')
            row=soup.select_one('#'+ident)
            for key,css in [('title','.news-row-title a'),('summary','.news-row-summary'),('date','time'),('chip','.chip')]:
                self.assertEqual(row.select_one(css).get_text(),pack['archive'][code][key])
            self.assertEqual(row.select_one('time')['datetime'],pack['eventDate'])
            self.assertEqual(row.select_one('a')['href'],pack['sourceUrl'])
            self.assertTrue(pack['sourceUrl'].startswith('https://www.lebanon24.com/'))
            self.assertFalse(row.select('img'))
            credit=soup.select_one('#credit-'+ident+' a')
            self.assertEqual(credit['href'],pack['sourceUrl'])
            self.assertEqual(credit.get_text(),pack['archive'][code]['source'])
            text=row.get_text(' ').lower()
            for banned in ('casualt','killed','injur','miracle','معجزة','قتلى','إصابات'):
                self.assertNotIn(banned,text)


class EnglishPassageTests(unittest.TestCase):
    """News that waits for its Arabic words stands on the Arabic page in English, and the page says so to a screen reader."""
    def test_every_english_sentence_of_the_arabic_catalog_is_marked(self):
        from bs4 import BeautifulSoup
        copy = json.loads((ROOT/'locales/ar/news-master-copy.json').read_text())
        english = {text[1:text.index('\u2069')] for text in copy.values() if text.startswith('\u2066')}
        html = (ROOT/'ar/news.html').read_text()
        marked = BeautifulSoup(html, 'html.parser').main.select('[lang="en"][dir="ltr"]')
        self.assertEqual({node.get_text() for node in marked}, english)
        self.assertNotIn('\u2066', html)
        # A phone shows two lines of the summary. They end at the right place only when the paragraph itself runs from the left.
        self.assertEqual([node['class'] for node in marked if node.name == 'p'], [['news-row-summary']])

    def test_the_news_feed_carries_the_whole_english_summary(self):
        from bs4 import BeautifulSoup
        items = {item['id']: item for item in json.loads((ROOT/'content/news-feed/ar.json').read_text())['items']}
        self.assertEqual([ident for ident, item in items.items() if not item['summary']], [])
        rows = BeautifulSoup((ROOT/'ar/news.html').read_text(), 'html.parser').select('.news-row:has(.news-row-summary[lang="en"])')
        self.assertTrue(rows)
        for row in rows:
            self.assertEqual(items[row['id']]['summary'], row.select_one('.news-row-summary').get_text())

    def test_a_passage_that_cannot_be_marked_stops_the_build(self):
        from i18n.english_passages import FAMILY, mark
        page = '<p>\u2066\u2068Two words\u2069, one line.\u2069 \u0646\u0635</p>'
        self.assertEqual(mark(FAMILY, page), '<p><span lang="en" dir="ltr">Two words, one line.</span> \u0646\u0635</p>')
        self.assertEqual(mark(FAMILY, '<p class="x">\u2066\u2068Two words\u2069.\u2069</p>'), '<p class="x" lang="en" dir="ltr">Two words.</p>')
        self.assertIs(mark('music-master', page), page)
        for broken in ('<p>\u0646\u0635 \u2066Words\u2069</p>', '<p>\u2066Words</p>', '<p title="\u2066Words\u2069"></p>'):
            with self.subTest(page=broken), self.assertRaises(ValueError):
                mark(FAMILY, broken)


class AnnayaPopeSquareTests(unittest.TestCase):
    def test_archive_row_in_en_and_ar_is_text_only_and_attributed(self):
        from bs4 import BeautifulSoup
        pack=json.loads((ROOT/'locales/annaya-pope-square-dec01-intake.json').read_text())
        ident=pack['id']
        for code in ('en','ar'):
            soup=BeautifulSoup((ROOT/('news.html' if code=='en' else 'ar/news.html')).read_text(),'html.parser')
            row=soup.select_one('#'+ident)
            for key,css in [('title','.news-row-title a'),('summary','.news-row-summary'),('date','time'),('chip','.chip')]:
                self.assertEqual(row.select_one(css).get_text(),pack['archive'][code][key])
            self.assertEqual(row.select_one('time')['datetime'],pack['eventDate'])
            self.assertEqual(row.select_one('a')['href'],pack['sourceUrl'])
            self.assertTrue(pack['sourceUrl'].startswith('https://www.lebanon24.com/'))
            self.assertFalse(row.select('img'))
            credit=soup.select_one('#credit-'+ident+' a')
            self.assertEqual(credit['href'],pack['sourceUrl'])
            self.assertEqual(credit.get_text(),pack['archive'][code]['source'])

if __name__ == '__main__':

    unittest.main()
