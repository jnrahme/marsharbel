import hashlib,json,sys,unittest,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'scripts'))
from i18n.movie_family_continuation import preimage,BASE,FAMILY,CONTROL_ADDITION
class MovieContinuation(unittest.TestCase):
 def test_original_pins_stay_exact(self):
  for p in ['locales/registry.json','scripts/i18n/same_page_injection.py']:
   raw=subprocess.check_output(['git','show',BASE+':'+p],cwd=ROOT);self.assertEqual(preimage(ROOT,p,raw,hashlib.sha256(raw).hexdigest()),raw)
 def test_only_exact_family_can_be_added(self):
  p='locales/registry.json';old=subprocess.check_output(['git','show',BASE+':'+p],cwd=ROOT);pin=hashlib.sha256(old).hexdigest();data=json.loads(old);data['pageMirrors']['movie-master']=FAMILY
  self.assertEqual(preimage(ROOT,p,(json.dumps(data,ensure_ascii=False,indent=1)+'\n').encode(),pin),old)
  for alter in [lambda d:d['pageMirrors']['movie-master']['renderLocales'].append('fr'),lambda d:d['homePublicationLocales'].pop(),lambda d:d['pageMirrors']['movie-master']['routes'].update(ar='/ar/news')]:
   d=json.loads(json.dumps(data));alter(d)
   with self.assertRaises(ValueError):preimage(ROOT,p,(json.dumps(d,ensure_ascii=False,indent=1)+'\n').encode(),pin)
 def test_control_allows_one_exact_integration_only(self):
  p='scripts/i18n/same_page_injection.py';old=subprocess.check_output(['git','show',BASE+':'+p],cwd=ROOT);pin=hashlib.sha256(old).hexdigest();raw=old.replace(b'    out={}\n    for path,text in texts.items():',CONTROL_ADDITION.encode()+b'    out={}\n    for path,text in texts.items():')
  self.assertEqual(preimage(ROOT,p,raw,pin),old)
  for bad in [raw+CONTROL_ADDITION.encode(),raw.replace(b'    out={}',b'    out={"bad":True}')]:
   with self.assertRaises(ValueError):preimage(ROOT,p,bad,pin)
class MovieUnion(unittest.TestCase):
 def test_current_registry_control_union_preserves_old_pins(self):
  from i18n.secret_prayers_registry_continuation import registry_preimage,control_preimage,ORIGINAL_SHA256,CONTROL_ORIGINAL_SHA256
  raw=(ROOT/'locales/registry.json').read_bytes()
  self.assertEqual(hashlib.sha256(registry_preimage(ROOT,raw)).hexdigest(),ORIGINAL_SHA256)
  control=(ROOT/'scripts/i18n/same_page_injection.py').read_bytes()
  self.assertEqual(hashlib.sha256(control_preimage(ROOT,control)).hexdigest(),CONTROL_ORIGINAL_SHA256)
  for edit in [lambda x:x['pageMirrors']['movie-master']['routes'].update(ar='/ar/news'),lambda x:x['pageMirrors']['movie-master']['routes'].update(fr='/fr/saint-charbel-movie'),lambda x:x['pageMirrors']['movie-master'].update(english='/news'),lambda x:x['locales']['fr'].update(home='/foreign/')]:
   d=json.loads(raw);edit(d)
   with self.assertRaises(ValueError):registry_preimage(ROOT,(json.dumps(d,ensure_ascii=False,indent=1)+'\n').encode())
  for bad in [control+CONTROL_ADDITION.encode(),control.replace(CONTROL_ADDITION.encode(),b'',1)+CONTROL_ADDITION.encode(),control.replace(b'    out={}',b'    out={"foreign":True}')]:
   with self.assertRaises(ValueError):control_preimage(ROOT,bad)

class MovieManifestInventory(unittest.TestCase):
 def test_exact_movie_object_and_hostile_mutations(self):
  import ast,copy
  source=ast.parse((ROOT/'scripts/qa/probe_partial_build.py').read_text())
  selected=[n for n in source.body if (isinstance(n,ast.FunctionDef) and n.name in ('pin_movie_inventory','movie_prior_inventory')) or (isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id in ('MOVIE_KEY','MOVIE_PENDING_KEY','MOVIE_PENDING_ROW') for t in n.targets))]
  self.assertEqual(len(selected),5)
  scope={};exec(compile(ast.Module(body=selected,type_ignores=[]),'<movie-inventory-test>','exec'),scope)
  key=scope['MOVIE_KEY'];pin=scope['pin_movie_inventory']
  manifest=(ROOT/'same-page-manifest.js').read_text();pages=json.loads(manifest[manifest.index('{'):manifest.rindex('}')+1])['pages']
  expected={key:copy.deepcopy(pages[key])}
  pin(pages,expected)
  oldkey=scope['MOVIE_PENDING_KEY'];oldrow=scope['MOVIE_PENDING_ROW'];prior=scope['movie_prior_inventory']
  self.assertEqual(prior({oldkey,'unrelated'},{oldkey:copy.deepcopy(oldrow)}), {'unrelated'})
  for changed in [None,{},dict(oldrow,sourcePath='news.html'),dict(oldrow,sourceRevision='0'*40)]:
   with self.assertRaises(AssertionError):prior({oldkey,'unrelated'},{oldkey:changed})
  with self.assertRaises(AssertionError):prior({'unrelated'},{oldkey:oldrow})
  bad=copy.deepcopy(pages);bad[oldkey]=copy.deepcopy(oldrow)
  with self.assertRaises(AssertionError):pin(bad,expected)
  mutations=[]
  bad=copy.deepcopy(pages);del bad[key];mutations.append(bad)
  bad=copy.deepcopy(pages);bad['movie-unapproved']=copy.deepcopy(expected[key]);mutations.append(bad)
  for change in ('route','status','proof','extra-locale','missing-locale','extra-field'):
   bad=copy.deepcopy(pages);row=bad[key];v=row['variants']['ar']
   if change=='route':v['path']='/ar/news'
   elif change=='status':v['status']='pending'
   elif change=='proof':v['proof']['nativeReviewStatus']='certified'
   elif change=='extra-locale':row['variants']['fr']=copy.deepcopy(v)
   elif change=='missing-locale':del row['variants']['ar']
   else:row['unapproved']=True
   mutations.append(bad)
  for bad in mutations:
   with self.assertRaises(AssertionError):pin(bad,expected)
  with self.assertRaises(AssertionError):pin(pages,{**expected,'movie-unapproved':expected[key]})

class MovieProvenance(unittest.TestCase):
 def test_exact_source_rebuild_and_bound_metadata_only(self):
  import copy,tempfile
  from collections import Counter
  from i18n import manifest_policy as policy
  raw=(ROOT/'same-page-manifest.js').read_text();manifest=json.loads(raw[len(policy.PREFIX):-2]);key='movie-en-ar-equivalence'
  scopes=policy.movie_provenance(ROOT,manifest)
  expected=Counter()
  for variant in manifest['pages'][key]['variants'].values():
   for field in ('editorialReview','renderedReview'):
    value=variant['proof'][field]
    if policy._extracted_prose(value):expected[value]+=1
  self.assertEqual(scopes,expected);self.assertTrue(scopes)
  phrase=manifest['pages'][key]['variants']['ar']['proof']['renderedReview']
  candidate=copy.deepcopy(manifest);candidate['unboundDisplay']=phrase;candidate['newDisplay']='Foreign display wording'
  with tempfile.TemporaryDirectory() as d:
   path=Path(d)/'manifest.js';path.write_text(policy.PREFIX+json.dumps(candidate)+';\n')
   values=json.loads(subprocess.check_output(['node',str(ROOT/'scripts/i18n/extract-js-text.mjs'),str(path)],text=True))
  remainder=Counter(values)-policy.movie_provenance(ROOT,candidate)
  self.assertEqual(remainder[phrase],1);self.assertEqual(remainder['Foreign display wording'],1)
  cases=[]
  bad=copy.deepcopy(manifest);del bad['pages'][key];cases.append(bad)
  bad=copy.deepcopy(manifest);bad['pages']['movie-foreign']=copy.deepcopy(bad['pages'][key]);cases.append(bad)
  for field,value in [('renderedReview','Changed review prose'),('type','unapproved-review')]:
   bad=copy.deepcopy(manifest);bad['pages'][key]['variants']['ar']['proof'][field]=value;cases.append(bad)
  bad=copy.deepcopy(manifest);bad['pages'][key]['variants']['ar']['path']='/ar/news';cases.append(bad)
  bad=copy.deepcopy(manifest);bad['pages'][key]['variants']['fr']=copy.deepcopy(bad['pages'][key]['variants']['ar']);cases.append(bad)
  for bad in cases:
   with self.assertRaises(ValueError):policy.movie_provenance(ROOT,bad)

if __name__=='__main__':unittest.main()
