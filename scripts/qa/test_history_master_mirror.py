import hashlib,json,re,sys,unittest
from pathlib import Path
from bs4 import BeautifulSoup
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'scripts'))
from apply_seo_tags import faq_pairs
from i18n import history_dates,travel_facts,page_repairs
from i18n.page_mirror import render_page
from i18n.encyclopedia_nav import MARKING_LOCALES
from i18n.mirror_structure import check_pair
class HistoryMirrors(unittest.TestCase):
 def setUp(self):self.r=json.loads((ROOT/'locales/registry.json').read_text())
 def test_all_eight_full_masters_and_localized_schema(self):
  master=(ROOT/'history.html').read_text()
  for lang,route in self.r['pageMirrors']['history-master']['routes'].items():
   text=render_page(ROOT,self.r,lang,'history-master',route);s=BeautifulSoup(text,'html.parser')
   parity=BeautifulSoup(text,'html.parser')
   hints=parity.select('.launch-english-qualifier')
   if lang in self.r.get('limitedLaunchLocales',[]):
    qualifier=json.loads((ROOT/f'locales/{lang}/launch-availability.json').read_text())['availability.englishQualifier']
    self.assertTrue(hints,lang)
    for hint in hints:
     self.assertEqual(hint.get_text().strip(),qualifier);self.assertEqual(hint.parent.name,'a');hint.decompose()
   else:self.assertFalse(hints,lang)
   self.assertEqual(check_pair(master,str(parity),'/history',route,('english-nav-disclosure',) if lang in MARKING_LOCALES else ()),[],lang)
   self.assertEqual(s.html['lang'],lang);self.assertEqual(s.main['tabindex'],'-1')
   self.assertEqual(s.select_one('link[rel=canonical]')['href'],self.r['site']+route)
   self.assertEqual(s.select_one('a.skip-link')['href'],'#main-content')
   visit=s.select_one('#visit p').get_text(' ',strip=True)
   paragraph=s.select_one('#visit p')
   for link in paragraph.select('a'):
    after=link.next_sibling
    if after and str(after).lstrip()[:1].isalnum():self.assertTrue(str(after)[0].isspace(),(lang,str(after)))
   self.assertNotIn('[object Object]',visit);self.assertEqual(len(s.select('#visit p a')),3)
   self.assertTrue(all(a.get_text(strip=True) for a in s.select('#visit p a')),lang)
   copy=json.loads((ROOT/f'locales/{lang}/history-master-copy.json').read_text())
   schemas=[json.loads(x.string) for x in s.select('script[type="application/ld+json"]')]
   self.assertEqual(next(x for x in schemas if x['@type']=='Person')['name'],copy['history.header.saint-charbel'])
   self.assertEqual(next(x for x in schemas if x['@type']=='WebPage')['breadcrumb']['itemListElement'][0]['name'],copy['history.header.home'])
   faq=next(section for section in s.select('main section') if len(section.select('h3')) == 9)
   schema=next(json.loads(x.string) for x in s.select('script[type="application/ld+json"]') if json.loads(x.string)['@type']=='FAQPage')
   clean=lambda t:t.replace('\u2068','').replace('\u2069','')
   self.assertEqual([(q['name'],q['acceptedAnswer']['text']) for q in schema['mainEntity']],[(clean(h.get_text(' ',strip=True)),clean(p.get_text(' ',strip=True))) for h,p in zip(faq.select('h3'),faq.select('p'))])
 def test_source_label_and_status_cell_keep_their_own_keys(self):
  contract=json.loads((ROOT/'locales/en/history-master-bindings.json').read_text())
  for key,tag in [('history.section.dicastery-for-the-causes-of-saints-entry-for-the','a'),('history.status.documented-in-church-sources-paul-vi-s-1977-homily','td')]:
   binding=next(b for b in contract['bindings'] if b['key']==key)
   node=BeautifulSoup((ROOT/'history.html').read_text(),'html.parser').select_one(binding['selector'])
   self.assertEqual(node.name,tag)
   self.assertEqual(' '.join(node.get_text().split()),binding['source'])
  en=json.loads((ROOT/'locales/en/history-master-copy.json').read_text())
  self.assertTrue(en['history.section.dicastery-for-the-causes-of-saints-entry-for-the'].startswith('Dicastery'))
  self.assertTrue(en['history.status.documented-in-church-sources-paul-vi-s-1977-homily'].startswith('Documented'))
 def test_missing_and_wrong_type_copy_fail(self):
  c=json.loads((ROOT/'locales/fr/history-master-copy.json').read_text());c.pop(next(iter(c)))
  with self.assertRaisesRegex(ValueError,'missing/extra'):render_page(ROOT,self.r,'fr','history-master','/fr/biographie',c)
  c=json.loads((ROOT/'locales/fr/history-master-copy.json').read_text());c[next(iter(c))]={}
  with self.assertRaisesRegex(ValueError,'unsafe'):render_page(ROOT,self.r,'fr','history-master','/fr/biographie',c)
 def test_arabic_latin_runs_are_bidi_isolated(self):
  s=BeautifulSoup(render_page(ROOT,self.r,'ar','history-master','/ar/biography'),'html.parser')
  self.assertIn('\u2068ora et labora\u2069',s.main.get_text())
  # 2026-10-15 Batch 1: the monastery figure became the owner-granted night
  # aerial and the CC BY-SA credit left with the retired asset.
  self.assertNotIn('CC BY-SA 4.0',s.main.get_text())
  figs=s.main.find_all('figure')
  self.assertIn('/media/tour/annaya-night-aerial.webp',figs[2].find('img')['src'])
  self.assertIn('\u0623\u0628\u0631\u0632 \u0634\u0631\u0628\u0644 \u0646\u0630\u0648\u0631\u0647',figs[2].get_text())
  import re as _re
  stripped=_re.sub('\u2068[^\u2069]*\u2069','',s.main.get_text())
  self.assertIsNone(_re.search(r'[A-Za-z]{3,}',stripped),'unisolated Latin run in Arabic page')
class OneLife(unittest.TestCase):
 """The day of his ordination, and one set of facts on every page."""
 def setUp(self):
  routes=json.loads((ROOT/'locales/registry.json').read_text())['pageMirrors']['history-master']['routes']
  self.pages={'en':'history.html',**{lang:route.lstrip('/')+'.html' for lang,route in routes.items()}}
 def test_partial_locale_outside_history_family_preserves_its_own_page(self):
  page = '<main lang="zz"><p>Fixture</p></main>'
  self.assertEqual(history_dates.apply('zz', page), page)

 def test_words_of_today_come_off_and_go_on_exactly(self):
  self.assertEqual(set(self.pages),set(history_dates.LANGS))
  places=[(lang,page,history_dates.edits(lang)) for lang,page in self.pages.items()]
  for lang,page,pairs in [*places,('source','src/pages/history.html',history_dates.edits('en',source=True))]:
   with self.subTest(lang):
    # The final spelling pass also changes place names inside dated sentences.
    text=page_repairs.restore((ROOT/page).read_text())
    reviewed=history_dates.strip(text)
    self.assertTrue(all(new in text and new not in reviewed for _,new in pairs))
    self.assertEqual(history_dates.swap(reviewed,pairs),text)
    self.assertEqual(history_dates.strip(text.encode()),reviewed.encode())
    self.assertEqual(history_dates.strip(reviewed),reviewed)
    for old,new in pairs:
     for bad in (text.replace(new,''),text.replace(new,new+new),text.replace(new,new[:-6]+'x'+new[-6:]),text.replace(new,old)):
      with self.assertRaisesRegex(ValueError,'expected exactly one'):history_dates.strip(bad)
 def test_homepage_and_history_page_give_the_same_days(self):
  pairs={'history.ordination.day':'home.key-facts.july-23-1859-in-bkerke','history.section.december-24-1898':'home.key-facts.died-text',
   'history.section.december-5-1965-paul-vi-st-peter-s-three':'home.key-facts.december-5-1965-by-pope-paul-vi-at-the-close-of-the-second-v',
   'history.section.october-9-1977-paul-vi-st-peter-s':'home.key-facts.october-9-1977-by-pope-paul-vi-he-was-the-first-lebanese-sai'}
  for lang in history_dates.LANGS:
   today,reviewed=history_dates.words(lang);history={**reviewed,**today}
   home=json.loads((ROOT/f'locales/{lang}/home-copy.json').read_text())
   for key,fact in pairs.items():
    day=re.match(r'.*?\d{4}',history[key])[0]
    self.assertRegex(day,r'^\D*\d{1,2}\D',(lang,key));self.assertIn(day,home[fact],(lang,key))
 def test_father_and_family_are_told_the_same_way(self):
  for page in ('index.html','story.html','charbel-story-v2.html'):
   text=' '.join(BeautifulSoup((ROOT/page).read_text(),'html.parser').main.get_text(' ').split())
   self.assertIn('modest farming family',text,page);self.assertRegex(text,r'a mule driver, died',page);self.assertNotIn("farmer's son",text,page)
  self.assertIn('his father, a mule driver,',(ROOT/'history.html').read_text())
 def test_he_died_in_the_hermitage_and_rests_in_the_monastery(self):
  pages=travel_facts.pages();self.assertEqual(len(pages),28)
  self.assertEqual({file:len(pairs) for file,pairs in pages.items() if len(pairs)!=1},dict.fromkeys([prefix+'saint-charbel-hermitage.html' for prefix in('','de/','ru/','zh-Hans/')],3))
  for file,pairs in pages.items():
   with self.subTest(file):
    text=(ROOT/file).read_text();reviewed=travel_facts.strip(file,text)
    self.assertEqual(travel_facts.apply(file,reviewed),text);self.assertEqual(travel_facts.apply('fixture.html',reviewed),reviewed)
    with self.assertRaisesRegex(ValueError,'expected exactly one'):travel_facts.apply(file,text)
    self.assertEqual(travel_facts.strip(file,text.encode()),reviewed.encode())
    self.assertEqual(travel_facts.strip(file,reviewed),reviewed);self.assertEqual(travel_facts.strip('index.html',text),text)
    for then,today in pairs:
     self.assertEqual((text.count(today),text.count(then),reviewed.count(then)),(1,0,1))
     with self.assertRaisesRegex(ValueError,'expected exactly one'):travel_facts.strip(file,text.replace(today,today+today))
  html=(ROOT/'how-did-saint-charbel-die.html').read_text();answers=dict(faq_pairs(html))
  self.assertIn('Hermitage of Saints Peter and Paul',answers['Where did Saint Charbel die?'])
  self.assertIn('at his hermitage above the monastery',answers['When did Saint Charbel die?'])
  schema=[json.loads(x.string) for x in BeautifulSoup(html,'html.parser').select('script[type="application/ld+json"]')]
  faq=next(x for x in schema if x.get('@type')=='FAQPage')
  self.assertEqual({q['name']:q['acceptedAnswer']['text'] for q in faq['mainEntity']},answers)
if __name__=='__main__':unittest.main()
