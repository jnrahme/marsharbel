import copy,hashlib,importlib.util,json,re,subprocess,tempfile,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('archive',ROOT/'scripts/build_saint_day_archive.py');archive=importlib.util.module_from_spec(spec);spec.loader.exec_module(archive)
class ArchivePairing(unittest.TestCase):
 # Every case builds from the same unchanged repository files, and one build takes minutes.
 # Build once, then give each case its own copy to mutate.
 _built=None
 def manifest(self):
  import sys
  sys.path.insert(0,str(ROOT/'scripts'))
  from i18n.saint_archive_pairing import archive_manifest
  if ArchivePairing._built is None:
   ArchivePairing._built=archive_manifest(ROOT,{}, {'version':1,'pages':{},'languages':['en','ar','fr','es'],'aliases':{}})
  return copy.deepcopy(ArchivePairing._built)
 def resolve(self,m,route='/saint-of-the-day',target='ar'):
  code="const a=require(process.argv[1]);let d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(JSON.stringify(a.resolve(d.m,'https://marsharbel.com'+d.route,d.target,'en')));"
  return json.loads(subprocess.check_output(['node','-e',code,str(ROOT/'same-page-resolver.js')],input=json.dumps({'m':m,'route':route,'target':target}),text=True))
 def test_exact_family_and_technical_only(self):
  m=self.manifest();p=m['pages']['saint-archive-technical-pairing'];self.assertEqual(len(p['variants']),12)
  for c in ('ar','fr','es'):
   self.assertEqual(self.resolve(m,target=c)['href'],'https://marsharbel.com/'+c+'/saint-of-the-day')
   self.assertEqual(self.resolve(m,route='/saint-of-the-day#saint-day-2026-11-28',target=c)['href'],'https://marsharbel.com/'+c+'/saint-of-the-day#saint-day-2026-11-28')
  for v in p['variants'].values():self.assertNotIn('nativeSampleReview',v['proof'])
 def test_reverse_date_anchor_preserved(self):
  m=self.manifest();m['englishSources']={f'/{c}/saint-of-the-day':'/saint-of-the-day' for c in ('ar','fr','es')}
  for c in ('ar','fr','es'):self.assertEqual(self.resolve(m,route=f'/{c}/saint-of-the-day#saint-day-2026-11-28',target='en')['href'],'https://marsharbel.com/saint-of-the-day#saint-day-2026-11-28')
 def test_scope_proof_and_identity_mutations_stay_unavailable(self):
  for field,value in [('path','/ar/foreign'),('status','verified')]:
   m=self.manifest();m['pages']['saint-archive-technical-pairing']['variants']['ar'][field]=value;self.assertFalse(self.resolve(m)['available'])
  for field in ('type','scope','nativeReviewStatus','editorialReviewStatus','bodySha256','bindingsSha256','catalogSha256'):
   m=self.manifest();m['pages']['saint-archive-technical-pairing']['variants']['ar']['proof'][field]='wrong';self.assertFalse(self.resolve(m)['available'])
  m=self.manifest();m['pages']['saint-archive-technical-pairing']['sourcePath']='foreign.html';self.assertFalse(self.resolve(m)['available'])
 def test_probe_inventory_exact_archive_no_exclusion(self):
  import ast
  tree=ast.parse((ROOT/'scripts/qa/probe_partial_build.py').read_text())
  nodes=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='pin_archive_inventory' or isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='ARCHIVE_KEY' for t in n.targets)]
  ns={};exec(compile(ast.Module(body=nodes,type_ignores=[]),'<archive-inventory>','exec'),ns)
  expected=self.manifest()['pages'];check=ns['pin_archive_inventory'];check(copy.deepcopy(expected),expected)
  for key in ('sourcePath','sourceSha256','sourceRevision'):
   bad=copy.deepcopy(expected);bad['saint-archive-technical-pairing'][key]='wrong'
   with self.assertRaises(AssertionError):check(bad,expected)
  for field in ('path','status','contentSha256','sourceSha256','proof'):
   bad=copy.deepcopy(expected);bad['saint-archive-technical-pairing']['variants']['ar'][field]='wrong'
   with self.assertRaises(AssertionError):check(bad,expected)
  bad=copy.deepcopy(expected);bad['saint-archive-foreign']=copy.deepcopy(next(iter(expected.values())))
  with self.assertRaises(AssertionError):check(bad,expected)
 def test_unknown_anchor_fails_closed(self):self.assertFalse(self.resolve(self.manifest(),route='/saint-of-the-day#missing')['available'])

class ArchiveHistory(unittest.TestCase):
 def fixture(self,root):
  (root/'locales').mkdir();data=json.loads((ROOT/'locales/saint-day-archive.json').read_text());(root/'locales/saint-day-archive.json').write_text(json.dumps(data));return data
 def test_seed_rows_byte_identical_to_reviewed_base(self):
  baseline=subprocess.check_output(['git','show','50d333e64015a371c89929b5b07934ebfcc5c8e7:src/pages/saint-of-the-day.html'],cwd=ROOT,text=True)
  rows=re.findall(r'          <li>.*?          </li>',baseline.split('<!-- i18n-saint-day-archive:start -->')[1].split('<!-- i18n-saint-day-archive:end -->')[0],re.S)
  data=json.loads((ROOT/'locales/saint-day-archive.json').read_text());self.assertEqual([e['reviewedHtml'] for e in data['entries'] if 'reviewedHtml'in e],rows)
 def test_pruned_home_manifest_cannot_delete_history(self):
  with tempfile.TemporaryDirectory() as d:
   r=Path(d);self.fixture(r);before=archive.render_block(r)
   (r/'locales/saint-of-day.json').write_text('{"entries":{}}');self.assertEqual(archive.render_block(r),before)
   (r/'locales/saint-of-day.json').unlink();self.assertEqual(archive.render_block(r),before)
 def test_duplicate_dates_rejected(self):
  with tempfile.TemporaryDirectory() as d:
   r=Path(d);data=self.fixture(r);data['entries'].append(copy.deepcopy(data['entries'][0]));(r/'locales/saint-day-archive.json').write_text(json.dumps(data))
   with self.assertRaisesRegex(ValueError,'Duplicate'):archive.render_block(r)
 def test_history_tamper_rejected(self):
  with tempfile.TemporaryDirectory() as d:
   r=Path(d);data=self.fixture(r);data['entries'][0]['reviewedHtml']+=' changed';(r/'locales/saint-day-archive.json').write_text(json.dumps(data))
   with self.assertRaisesRegex(ValueError,'bytes changed'):archive.render_block(r)
 def test_exact_dates_and_no_invented_gap(self):
  block=archive.render_block(ROOT);self.assertEqual(re.findall(r'id="saint-day-([^"]+)"',block),['2026-11-'+d for d in [f'{d:02d}' for d in range(17,31)]]+['2026-12-0'+str(d) for d in range(1,10)]+['2026-12-1'+str(d) for d in range(0,10)]+['2026-12-20','2026-12-21']+[f'2026-12-{day}' for day in range(22,32)]+[f'2027-01-{day:02d}' for day in range(1,32)]+[f'2027-02-{day:02d}' for day in range(1,29)]+[f'2027-03-{day:02d}' for day in range(1,32)]+[f'2027-04-{day:02d}' for day in range(1,31)]+[f'2027-05-{day:02d}' for day in range(1,32)])
 def test_appended_text_exact_in_twelve_languages(self):
  h=json.loads((ROOT/'locales/saint-day-archive.json').read_text())
  for e in h['entries']:
   if 'copy' not in e:continue
   for l,p in e['copy'].items():
    current=json.loads((ROOT/f'locales/{l}/saint-of-day.json').read_text())
    if e['date'] in current:self.assertEqual(p,current[e['date']])
 def test_only_reviewed_badges_pass_the_archive_normalizer(self):
  from bs4 import BeautifulSoup
  from i18n.saint_review_labels import FAMILY, MARKER, add_archive_labels, normalize_archive_labels
  from i18n.keyed_master import apply_keyed_master
  _, keyed, _ = apply_keyed_master(ROOT, FAMILY, 'ar')
  expected = str(keyed)
  add_archive_labels(ROOT, keyed, 'ar')
  context = {'family': FAMILY, 'lang': 'ar', 'root': ROOT}
  for mutation in ('none', 'missing', 'duplicate', 'text', 'direction', 'position', 'unexpected', 'nested'):
   with self.subTest(mutation=mutation):
    soup = BeautifulSoup(str(keyed), 'html.parser')
    node = soup.select_one(f'[{MARKER}]')
    if mutation == 'missing': node.decompose()
    elif mutation == 'duplicate': node.insert_after(copy.copy(node))
    elif mutation == 'text': node.string = 'Wrong disclosure'
    elif mutation == 'direction': node['dir'] = 'rtl'
    elif mutation == 'position': node.parent.insert(0, node.extract())
    elif mutation == 'unexpected': soup.main.append(node.extract())
    elif mutation == 'nested': node.string.wrap(soup.new_tag('em'))
    if mutation == 'none': self.assertEqual(str(normalize_archive_labels(soup, context)), expected)
    else:
     with self.assertRaises(ValueError): normalize_archive_labels(soup, context)
  with self.assertRaises(ValueError):
   normalize_archive_labels(keyed, {**context, 'family': 'home'})

 def test_archive_disclosure_ignores_monogram_but_not_prose(self):
  from bs4 import BeautifulSoup
  from unittest.mock import patch
  from i18n.saint_review_labels import ENGLISH_PROSE_KEYS, MODEL_REVIEW, _archive_slots
  day = '2026-12-22'
  english = {field: f'English {field}' for field in ENGLISH_PROSE_KEYS}
  row = {'date': day, 'entry': {'translationStatus': next(iter(MODEL_REVIEW))},
         'copy': {'en': english, 'ar': {**english, 'monogram': 'A'}}}
  soup = BeautifulSoup(f'<main><article id="saint-day-{day}"></article></main>', 'html.parser')
  with patch('i18n.saint_review_labels.read_json', return_value={'entries': [row]}):
   self.assertEqual(_archive_slots(ROOT, soup, 'ar')[0][2], 'shownInEnglish')
   row['copy']['ar']['provenance'] = 'Different source prose'
   self.assertEqual(_archive_slots(ROOT, soup, 'ar')[0][2], 'translationUnderReview')

 def test_every_card_leads_to_the_calendar_that_has_its_day(self):
  # A life of a saint can stand on another day there: the Order has Saint Hilary on the 14th, the calendar of the Eparchy on the 13th.
  # From this day on a calendar has the days of the cards. Every name was compared with its day there on 1 January 2027. The next calendar gets its own line.
  calendars=[('2026-11-17','https://www.stmaron.org/s/2026-Eparchial-Desk-Calendar.pdf'),('2026-12-27','https://www.stmaron.org/s/Eparchial-Desk-Calendar-2027.pdf')]
  from bs4 import BeautifulSoup
  dates=[e['date'] for e in json.loads((ROOT/'locales/saint-day-archive.json').read_text())['entries']]
  for lang in json.loads((ROOT/'locales/registry.json').read_text())['homePublicationLocales']:
   page=BeautifulSoup((ROOT/('' if lang=='en' else lang)/'saint-of-the-day.html').read_text(),'html.parser')
   self.assertEqual([a['id'] for a in page.select('article[id^="saint-day-"]')],['saint-day-'+d for d in dates],lang)
   for day in dates:
    name=page.select_one(f'#saint-day-{day} > .news-lead-kicker > .news-meta')
    self.assertEqual([a['href'] for a in name.select('a') if a.get_text(strip=True)==name.get_text(strip=True)!=''],[[url for start,url in calendars if start<=day][-1]],(lang,day))
 def test_the_apps_get_the_page_about_the_saint(self):
  # The list for the apps is read from this page. When the name of the calendar became a link, 161 saints led to a calendar there.
  from bs4 import BeautifulSoup
  page=BeautifulSoup((ROOT/'saint-of-the-day.html').read_text(),'html.parser')
  days=json.loads((ROOT/'api/v1/saint-of-the-day.en.json').read_text())['days'];self.assertGreater(len(days),190)
  for day in days:self.assertEqual(day['sourceUrl'],page.select_one(f'#saint-day-{day["date"]} > h3 > a')['href'],day['date'])
 def test_the_page_promises_only_what_every_card_has(self):
  # One card in four leads to a Gospel, the others to the life of the saint. And the days follow the calendars of two years.
  words=('.metadata.description-','.this-week-s-saints.the-same-dated-cards-','.editorial-standard.every-entry-')
  for lang in json.loads((ROOT/'locales/registry.json').read_text())['homePublicationLocales']:
   copy_=json.loads((ROOT/f'locales/{lang}/saint-of-the-day-master-copy.json').read_text());lines=[v for k,v in copy_.items() if any(w in k for w in words)]
   self.assertEqual(len(lines),3,lang);self.assertNotRegex(' '.join(lines),r'20\d\d|Gospel|links the sources|traditions differ',lang)
   # Six cards of November 2026 lead to their source without a word about it. So neither the introduction nor the editorial standard says that every card names its sources.
   if lang=='en':self.assertEqual([len(re.findall('sources',v)) for k,v in copy_.items() if '.this-week-s-saints.the-same-dated-cards-' in k or '.editorial-standard.every-entry-' in k],[0,0])
   else:self.assertEqual([v.count(';')+v.count('؛') for k,v in copy_.items() if '.this-week-s-saints.the-same-dated-cards-' in k],[0],lang)
 def test_catalog_key_coverage(self):
  base=json.loads((ROOT/'locales/en/saint-of-the-day-master-copy.json').read_text())
  for l in ['ar','de','es','fr','hi','it','pl','pt','ru','th','zh-Hans']:self.assertEqual(set(base),set(json.loads((ROOT/f'locales/{l}/saint-of-the-day-master-copy.json').read_text())))
class DailySynchronization(unittest.TestCase):
 def fixture(self,root):
  import shutil
  (root/'locales').mkdir();shutil.copy(ROOT/'locales/saint-day-archive.json',root/'locales');shutil.copy(ROOT/'locales/registry.json',root/'locales')
  manifest=json.loads((ROOT/'locales/saint-of-day.json').read_text());from datetime import date,timedelta;history=json.loads((root/'locales/saint-day-archive.json').read_text());self.day=(max(date.fromisoformat(e['date']) for e in history['entries'])+timedelta(days=1)).isoformat();first=sorted(manifest['entries'])[0];manifest['entries']={self.day:copy.deepcopy(manifest['entries'][first])};(root/'locales/saint-of-day.json').write_text(json.dumps(manifest))
  for lang in json.loads((root/'locales/registry.json').read_text())['homePublicationLocales']:
   dest=root/f'locales/{lang}';dest.mkdir();original=json.loads((ROOT/f'locales/{lang}/saint-of-day.json').read_text());(dest/'saint-of-day.json').write_text(json.dumps({self.day:original[first]}))
 def test_next_daily_card_is_appended_and_pruning_cannot_remove_it(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);self.fixture(root);before=len(json.loads((root/'locales/saint-day-archive.json').read_text())['entries'])
   with self.assertRaisesRegex(ValueError,'not archived'):archive.merge_daily_history(root,True)
   history=archive.merge_daily_history(root);self.assertEqual(len(history['entries']),before+1);self.assertEqual(len(history['entries'][-1]['copy']),12);archive.merge_daily_history(root,True)
   (root/'locales/saint-of-day.json').write_text('{"entries":{}}');self.assertEqual(archive.merge_daily_history(root)['entries'],history['entries'])
 def test_missing_translation_is_not_admitted(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);self.fixture(root);path=root/'locales/saint-day-archive.json';before=path.read_bytes();(root/'locales/ar/saint-of-day.json').write_text('{}')
   with self.assertRaises(KeyError):archive.merge_daily_history(root)
   self.assertEqual(path.read_bytes(),before)
 def test_changed_archived_card_fails_instead_of_silent_rewrite(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);self.fixture(root);archive.merge_daily_history(root);path=root/'locales/en/saint-of-day.json';obj=json.loads(path.read_text());obj[self.day]['story']+=' changed';path.write_text(json.dumps(obj))
   with self.assertRaisesRegex(ValueError,'conflict'):archive.merge_daily_history(root)
 def test_future_binding_refresh_preserves_all_old_values(self):
  import shutil
  from bs4 import BeautifulSoup
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);self.fixture(root);history=archive.merge_daily_history(root);(root/'src/pages').mkdir(parents=True);shutil.copy(ROOT/'src/pages/saint-of-the-day.html',root/'src/pages');path,source=archive.output(root);path.write_text(source)
   # Source already composed by the daily command; retain only its dated block here.
   served=(ROOT/'saint-of-the-day.html').read_text();import re
   served=re.sub(r'<!-- i18n-saint-day-archive:start -->.*?<!-- i18n-saint-day-archive:end -->',lambda m:archive.render_block(root),served,flags=re.S);(root/'saint-of-the-day.html').write_text(served)
   for lang in json.loads((root/'locales/registry.json').read_text())['homePublicationLocales']:
    shutil.copy(ROOT/f'locales/{lang}/saint-of-the-day-master-copy.json',root/f'locales/{lang}')
   shutil.copy(ROOT/'locales/en/saint-of-the-day-master-bindings.json',root/'locales/en')
   import sys;sys.path.insert(0,str(ROOT/'scripts'));from i18n.refresh_saint_archive_bindings import refresh
   old=json.loads((root/'locales/ar/saint-of-the-day-master-copy.json').read_text());refresh(root);new=json.loads((root/'locales/ar/saint-of-the-day-master-copy.json').read_text());self.assertTrue(all(new[k]==v for k,v in old.items()));self.assertEqual(new['saintDay.archive.'+self.day+'.story'],history['entries'][-1]['copy']['ar']['story'])
class VerifyOnlyArchiveBindings(unittest.TestCase):
 def test_revision_only_is_read_only_and_material_changes_fail(self):
  import shutil
  import sys
  from unittest.mock import patch
  sys.path.insert(0,str(ROOT/'scripts'))
  from i18n import make_bindings
  from i18n.refresh_saint_archive_bindings import refresh
  rel=Path('locales/en/saint-of-the-day-master-bindings.json')
  with tempfile.TemporaryDirectory() as d:
   root=Path(d)
   files=[rel,Path('saint-of-the-day.html'),Path('locales/saint-day-archive.json')]
   files.extend(p.relative_to(ROOT) for p in (ROOT/'locales').glob('*/saint-of-the-day-master-copy.json'))
   for name in files:
    path=root/name;path.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/name,path)
   before={name:(root/name).read_bytes() for name in files}
   old=json.loads(before[rel])
   with patch.object(make_bindings,'ROOT',root), patch.object(Path,'write_bytes',side_effect=AssertionError('unexpected write')), patch.object(Path,'write_text',side_effect=AssertionError('unexpected write')):
    proposal,_=make_bindings.build('saint-of-the-day.html','saint-of-the-day-master','saintDay')
    self.assertNotEqual(proposal['sourceRevision'],old['sourceRevision'])
    self.assertEqual(refresh(root,verify_only=True),old)
   self.assertEqual({name:(root/name).read_bytes() for name in files},before)
   bad=copy.deepcopy(old);bad['masterSha256']='0'*64
   (root/rel).write_text(json.dumps(bad,ensure_ascii=False,indent=1)+'\n')
   with patch.object(make_bindings,'ROOT',root), patch.object(Path,'write_bytes',side_effect=AssertionError('unexpected write')), patch.object(Path,'write_text',side_effect=AssertionError('unexpected write')):
    with self.assertRaisesRegex(ValueError,'Protected archive bindings'):
     refresh(root,verify_only=True)
   (root/rel).write_bytes(before[rel])
   catalog=Path('locales/ar/saint-of-the-day-master-copy.json')
   # Equivalent JSON with changed bytes must not be rewritten in verify-only mode.
   (root/catalog).write_bytes(before[catalog]+b'\n')
   with patch.object(make_bindings,'ROOT',root), patch.object(Path,'write_bytes',side_effect=AssertionError('unexpected write')), patch.object(Path,'write_text',side_effect=AssertionError('unexpected write')):
    with self.assertRaisesRegex(ValueError,'locales/ar/saint-of-the-day-master-copy'):
     refresh(root,verify_only=True)
   (root/catalog).write_bytes(before[catalog])
   # No card changes a word or an address while the list is written anew: the sealed ones, and those with records.
   page=before[Path('saint-of-the-day.html')].decode()
   for day,changes in (('2026-11-17',((r'\n *<p class="news-lead-summary">.*?</p>',''),('remembers','honors'),('</h3>','</h3><p>New</p>'),('saints/11/17/','saints/11/18/'),('2026-Eparchial-Desk-Calendar','Eparchial-Desk-Calendar-2027'),(r'<a [^>]*>(Maronite calendar)</a>',r'\1'))),('2027-01-09',(('<h3',' <h3'),(r'Calendar-2027','Calendar-2026')))):
    i=page.index(f'id="saint-day-{day}"');j=page.index('</article>',i);card=page[i:j]
    for old_,new_ in changes:
     changed,n=re.subn(old_,new_,card,count=1);self.assertEqual(n,1,(day,old_));(root/'saint-of-the-day.html').write_text(page[:i]+changed+page[j:])
     with self.assertRaisesRegex(ValueError,'differs from its records',msg=(day,old_)):refresh(root)
   (root/'saint-of-the-day.html').write_text(page);refresh(root)
if __name__=='__main__':unittest.main()
