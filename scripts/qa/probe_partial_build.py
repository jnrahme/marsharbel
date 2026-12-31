import sys,json,shutil,tempfile,importlib.util,copy,re,difflib,os
from collections import Counter
from unittest.mock import patch
from bs4 import BeautifulSoup
from pathlib import Path
R=Path(__file__).resolve().parents[2];sys.path.insert(0,str(R/'scripts'))
from i18n.catalog import read_json,load_catalog,PRAYER_FAMILIES
from i18n.make_bindings import build
from i18n.menu_words import awaiting_review
from i18n.citation_amendment import EXPORT_CONTRACT
# Production proof runs first on the real git-backed root. No fixture patches.
spec=importlib.util.spec_from_file_location('production_probe_builder',R/'scripts/build-international.py')
production_builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(production_builder)
production=production_builder.outputs(R)
for file,text in production.items():
 assert file.is_file(),'Missing production output: '+str(file.relative_to(R))
 assert file.read_text()==text,'Production build drift: '+str(file.relative_to(R))
original_registry=read_json(R/'locales/registry.json')
print('PRODUCTION LEG real validators + committed-byte equality',len(production))
# Build synthetic capability world in isolated copy, never production writes.
# Large binary trees are read, not rewritten, by the synthetic build. Hardlinking
# them keeps the isolated copy from duplicating hundreds of megabytes.
_FIXTURE_LINK={'media','story-production','manual-narration','personal-docs','docs','book-pages','source-pages','gallery'}
def _fixture_copy(src,dst):
    top=os.path.relpath(src,R).split(os.sep,1)[0]
    if top in _FIXTURE_LINK:
        try:os.link(src,dst);return
        except OSError:pass
    shutil.copy2(src,dst)
temp=tempfile.TemporaryDirectory();T=Path(temp.name);shutil.copytree(R,T,dirs_exist_ok=True,ignore=shutil.ignore_patterns('.git','node_modules'),copy_function=_fixture_copy)
# Keep this synthetic world git-less. Bind the real native continuation first,
# then give only the synthetic master its exact reviewed pre-continuation bytes.
from i18n.christmas_movie_continuation import PATH as MOVIE_MASTER, preimage as movie_preimage
movie_raw=(R/MOVIE_MASTER).read_bytes()
assert (T/MOVIE_MASTER).read_bytes()==movie_raw
movie_base,_=movie_preimage(R,movie_raw,movie_raw)
if movie_base!=movie_raw:
 (T/MOVIE_MASTER).write_bytes(movie_base)

r=read_json(T/'locales/registry.json');r['locales']['zz']={'nativeName':'Test','direction':'ltr','ogLocale':'zz_ZZ','selectorAliases':[],'slugs':{},'capabilities':{'home':False,'topicGuides':[],'mirrorTabs':['travel'],'runtime':True,'selectorCopy':True}};r['ogLocaleOrder'].append('zz');(T/'locales/zz').mkdir()
for f in ['common','runtime','encyclopedia-trail','travel','share']:
 source=T/f'locales/de/{f}.json';shutil.copyfile(source,T/f'locales/zz/{f}.json')
# German waits for a native reader's yes to the two words of the stop button. The invented language has every word.
words=read_json(T/'locales/zz/common.json');words.update({key:'Test' for key in awaiting_review('de')});(T/'locales/zz/common.json').write_text(json.dumps(words,ensure_ascii=False))
(T/'locales/zz/pages.json').write_text('{}\n')
cp=read_json(T/'locales/same-page-copy.json');cp['zz']=dict(cp['de'])
for v in cp.values():v['names']={**v['names'],'zz':'Test'}
(T/'locales/same-page-copy.json').write_text(json.dumps(cp,ensure_ascii=False))
for path in ['/travel',*read_json(T/'locales/travel-routes.json')['destinations']]:
 page=path[1:];family='test-'+page;# actual source binding generated using fixture-local module ROOT
 import i18n.make_bindings as mb;mb.ROOT=T
 contract,fixture_copy=mb.build(page+'.html',family,'test')
 # Renderer's schema/home interface requires a stable alias.
 fixture_copy['test.header.home']='Home';contract['messages']=fixture_copy
 for lang,kind,data in [('en','bindings',contract),('en','copy',fixture_copy),('zz','copy',fixture_copy)]:
  (T/f'locales/{lang}/{family}-{kind}.json').write_text(json.dumps(data,ensure_ascii=False))
 r['pageMirrors'][family]={'master':page+'.html','english':path,'routes':{'zz':'/zz/'+page},'renderLocales':['zz']}
# Add only the three explicitly permitted keyed Prayer families. English values
# are synthetic fixture copy, never production translation or review evidence.
r['locales']['zz']['capabilities']['mirrorTabs'].append('prayers')
for family,(english,pinned) in PRAYER_FAMILIES.items():
 cfg=r['pageMirrors'][family];cfg['routes']['zz']='/zz'+english;cfg['renderLocales'].append('zz')
 shutil.copyfile(T/f'locales/en/{family}-copy.json',T/f'locales/zz/{family}-copy.json')
r['locales']['zz']['capabilities']['mirrorTabs'].append('history')
r['pageMirrors']['history-master']['routes']['zz']='/zz/history'
r['pageMirrors']['history-master']['renderLocales'].append('zz')
shutil.copyfile(T/'locales/en/history-master-copy.json',T/'locales/zz/history-master-copy.json')
(T/'locales/registry.json').write_text(json.dumps(r,ensure_ascii=False))
m=read_json(T/'locales/same-page-manifest.pending.json');m['languages'].append('zz');m['aliases']['zz']='zz';(T/'locales/same-page-manifest.pending.json').write_text(json.dumps(m))
spec=importlib.util.spec_from_file_location('partial_fixture_builder',T/'scripts/build-international.py');b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)

SCOPED_KEYS=frozenset({
 'annaya-tour-travel-master-equivalence','bekaa-kafra-travel-master-equivalence',
 'bkerke-maronite-patriarchate-travel-master-equivalence','cedars-of-god-lebanon-travel-master-equivalence',
 'our-lady-of-lebanon-harissa-travel-master-equivalence','qadisha-valley-travel-master-equivalence',
 'qannoubine-monastery-travel-master-equivalence','qozhaya-monastery-travel-master-equivalence',
 'saint-charbel-hermitage-travel-master-equivalence','saint-charbel-places-lebanon-travel-master-equivalence',
 'saint-charbel-trail-travel-master-equivalence','travel-travel-master-equivalence',
})
PENDING_KEYS={
 'page-0c3101330827fc67':'/annaya-tour','page-e9cfbe50da9de9f7':'/bekaa-kafra',
 'page-62d85c73a9bdfa99':'/bkerke-maronite-patriarchate','page-a7734b0c52abce0b':'/cedars-of-god-lebanon',
 'page-0e8499e9e2421b0d':'/de/travel','page-840507ec030f0af8':'/our-lady-of-lebanon-harissa',
 'page-3d48199e3f92943a':'/qadisha-valley','page-81558ec897fdcbbb':'/qannoubine-monastery',
 'page-957e0d01739ef65e':'/qozhaya-monastery','page-b0c56b3ffb9333da':'/saint-charbel-hermitage',
 'page-8b59e8d442e73c8a':'/saint-charbel-places-lebanon','page-4cb67ba7bdb9d9e3':'/saint-charbel-trail',
 'page-d858dcfecbd57093':'/travel',
}
from i18n import travel_metadata as tm,reviewed_travel as rt,travel_variant_evidence as ve
from i18n.travel_scoped_delta import Tokens
real_compose=tm.compose_travel_clusters;real_travel=rt.travel_manifest;real_final=ve.validate_final_outputs
final_calls=[]
hits=Counter();composition={'negative':False,'synthetic_heads':set(),'production':set(),'roundtrip':0,'roundtrip-pretty':0,'roundtrip-minified':0}

def head_map(text):
 return {n['hreflang']:n['href'] for n in BeautifulSoup(text.split('</head>')[0],'html.parser').select('link[hreflang]')}

def prepare_fixture_heads(root,registry,texts):
 clusters=tm.travel_clusters(root,registry);owners={route:c for c in clusters.values() for route in c.values()}
 for file,text in list(texts.items()):
  if file.suffix!='.html':continue
  soup=BeautifulSoup(text.split('</head>')[0],'html.parser');canonical=soup.select_one('link[rel=canonical]')
  if not canonical:continue
  route=canonical['href'].removeprefix(registry['site']);cluster=owners.get(route)
  if cluster is None:continue
  expected={c:registry['site']+v for c,v in cluster.items()}
  actual=head_map(text)
  if file.relative_to(root).parts[0]=='zz':
   # Real synthetic renderer emits only its explicit family routes initially.
   assert all(expected.get(c)==v for c,v in actual.items()),file
   end=text.index('</head>');head=re.sub(r'<link\b[^>]*\bhreflang=["\'][^>]*>\s*','',text[:end])
   block='\n'.join('<link rel="alternate" hreflang="'+c+'" href="'+v+'" />' for c,v in expected.items())
   texts[file]=head+block+'\n'+text[end:]
   composition['synthetic_heads'].add(file.relative_to(root).as_posix())
  elif set(expected)-set(actual)=={'zz'}:
   if not composition['negative']:
    try:real_compose(root,registry,{file:text});raise AssertionError('Strict composer accepted missing zz')
    except ValueError as exc:assert 'discovery gap' in str(exc),exc
    composition['negative']=True;print('NEGATIVE strict composer rejects missing fixture head',file.relative_to(root))
   token=next(t for t in Tokens(text[:text.index('</head>')]).tokens if t[0]=='tag' and t[3]=='link' and dict(t[4]).get('hreflang')=='x-default')
   raw=text[token[1]:token[2]]
   # Exact raw self-anchor serialization, only two bound scalar substitutions.
   new=raw.replace('hreflang="x-default"','hreflang="zz"').replace('href="'+expected['x-default']+'"','href="'+expected['zz']+'"')
   assert new!=raw and head_map('<head>'+new+'</head>')=={'zz':expected['zz']}
   # Line-whole insertion: the x-default anchor keeps its committed bytes and
   # the prepared head is the original plus exactly one zz line.
   line_start=text.rfind('\n',0,token[1])+1
   indent=text[line_start:token[1]]
   if indent.strip()=='':
    # Pretty-printed head: one indented zz line before the x-default line.
    inserted=indent+new+'\n'
    prepared=text[:line_start]+inserted+text[line_start:]
    assert prepared[:line_start]+prepared[line_start+len(inserted):]==text,(file,'prepared-minus-zz-line != original head')
    composition['roundtrip-pretty']+=1
   else:
    # Minified head: anchors share one line; the exact tag plus its own
    # trailing separator goes at the tag boundary, other bytes untouched.
    inserted=new+'\n'
    prepared=text[:token[1]]+inserted+text[token[1]:]
    assert prepared[:token[1]]+prepared[token[1]+len(inserted):]==text,(file,'prepared-minus-zz-line != original head')
    composition['roundtrip-minified']+=1
   texts[file]=prepared
   composition['production'].add(file.relative_to(root).as_posix())
   composition['roundtrip']+=1
 # This is the real strict composer, on fully prepared fixture-owned inputs.
 return real_compose(root,registry,texts)

def synthetic_travel(root,texts,manifest):
 # Remove no evidence checks for legacy groups. Only scoped release overlay is
 # absent from this counterfactual locale world, without generating null proofs.
 out=real_travel(root,texts,manifest)
 for key,route in PENDING_KEYS.items():
  row=out['pages'].pop(key)
  assert {v['path'] for v in row['variants'].values()}=={route},key
 assert len(PENDING_KEYS)==13
 print('SYNTHETIC omitted pending routes',json.dumps(PENDING_KEYS,sort_keys=True))
 assert not SCOPED_KEYS & set(out['pages'])
 return out

def observed_final(root,texts):
 count=sum(group.get('evidenceSchema') in ('scoped-variants-v1','annaya-hero-v1') for group in read_json(root/'locales/travel-equivalence.json')['groups'].values())
 final_calls.append(count);print('REAL FINAL VALIDATOR called; scoped records',count)
 return real_final(root,texts)

def fail_diff(file,expected,actual):
 if expected!=actual:
  print(''.join(difflib.unified_diff(expected.splitlines(True),actual.splitlines(True),fromfile='production/'+file,tofile='synthetic-normalized/'+file))[:16000])
  raise AssertionError('Unexpected synthetic production diff: '+file)

def strip_html_zz(text):
 # Exact parsed node positions, never regex spanning neighbouring nodes.
 head_end=text.index('</head>');tokens=Tokens(text[:head_end]).tokens;edits=[]
 for kind,start,end,tag,attrs in tokens:
  if kind!='tag':continue
  attrs=dict(attrs);raw=text[start:end];category=None
  if tag=='link' and attrs.get('hreflang')=='zz':
   assert attrs.get('rel')=='alternate' and attrs.get('href','').startswith('https://marsharbel.com/zz/'),raw
   allowed=['<link rel="alternate" hreflang="zz" href="'+attrs['href']+'" />','<link href="'+attrs['href']+'" hreflang="zz" rel="alternate"/>']
   assert raw in allowed,raw;category='alternate'
  if tag=='meta' and attrs.get('property')=='og:locale:alternate' and attrs.get('content')=='zz_ZZ':
   assert raw in ['<meta property="og:locale:alternate" content="zz_ZZ" />','<meta content="zz_ZZ" property="og:locale:alternate"/>'],raw;category='og'
  if category:
   # Remove the whole zz line: the line's own leading whitespace, the exact
   # tag, and its trailing separator. Neighbour lines keep their exact bytes.
   line_start=text.rfind('\n',0,start)+1
   if text[line_start:start].strip()=='':start=line_start
   if text[end:end+1]=='\n':end+=1
   edits.append((start,end,''));hits[category]+=1
 for start,end,replacement in reversed(edits):text=text[:start]+replacement+text[end:]
 # Dictionary key location is parsed and checked before its exact raw scalar removal.
 soup=BeautifulSoup(text,'html.parser')
 for script in soup.select('script#sc-runtime-labels'):
  payload=str(script.string);data=json.loads(payload)
  if data['nativeNames'].get('zz')!='Test':
   # Authored-mirror pages are generated without the zz probe locale; a
   # generated page losing zz still fails here (negative control).
   assert soup.html.has_attr('data-authored-mirror'),'zz runtime nativeNames missing on a generated page'
   continue
  assert data['nativeNames'].get('zz')=='Test'
  token=', "zz": "Test"';assert payload.count(token)==1
  replacement=payload.replace(token,'',1);parsed=json.loads(replacement)
  del data['nativeNames']['zz'];assert parsed==data
  assert text.count(payload)==1;text=text.replace(payload,replacement,1);hits['runtime']+=1
 return text

def json_assignment(text):
 prefix,body=text.split(' = ',1);return prefix,json.loads(body.rstrip().removesuffix(';'))

def pin_segregated_pair(va,vb,expected,key,lang):
 # Real side must equal the committed git-mode manifest variant EXACTLY: the
 # whole approved production proof, every field, no drift tolerated (T16).
 assert va==expected,(key,lang,'real side drifted from committed production manifest')
 # Synthetic side: EXACT allowed proof keys and whole-contract equality - no
 # injected fields, no prefix or truncated contract.
 proof=vb.get('proof',{})
 assert set(proof)=={'type','exportContract','citationAmendment'},(key,lang,'synthetic proof keys',sorted(proof))
 assert proof['type']=='unverified-export',(key,lang,'synthetic proof type')
 assert proof['exportContract']==EXPORT_CONTRACT,(key,lang,'export contract not whole-equal')
 assert proof['citationAmendment']==expected['proof'].get('citationAmendment'),(key,lang,'addendum differs')
 assert vb.get('status')=='unverified-export',(key,lang,'synthetic status')
 for f in ('path','contentSha256','sourceSha256','aliases'):
  assert vb.get(f)==expected.get(f),(key,lang,f)

SECRET_PRAYER_KEYS=frozenset({
 'secret-prayer-powerful-secret-prayers',
 'secret-prayer-mary-who-goes-ahead-prayer',
 'secret-prayer-lebanese-mountain-prayers',
 'secret-prayer-terco-da-batalha',
})

def pin_secret_prayer_inventory(pages,expected):
 # Exact four identities stay compared in both worlds, never masked or removed.
 assert {k for k in pages if k.startswith('secret-prayer-')}==SECRET_PRAYER_KEYS
 assert set(expected)==SECRET_PRAYER_KEYS
 for key in SECRET_PRAYER_KEYS:
  page=pages[key];slug=key.removeprefix('secret-prayer-')
  assert page['sourcePath']==slug+'.html'
  assert set(page['variants'])=={'en','ar','fr'}
  for lang,variant in page['variants'].items():
   assert variant['path']=='/'+('' if lang=='en' else lang+'/')+slug
   assert variant['status']=='technically-paired'
   proof=variant['proof']
   assert set(proof)=={'type','scope','nativeReviewStatus','editorialReviewStatus','bodySha256','catalogSha256','bindingsSha256'}
   assert proof['type']=='secret-prayer-technical-pairing'
   assert proof['scope']=='four-secret-prayer-families-en-ar-fr-technical-only'
   assert proof['nativeReviewStatus']==proof['editorialReviewStatus']=='not-certified'
  assert page==expected[key],('Secret prayer whole-object drift',key)

ARCHIVE_KEY='saint-archive-technical-pairing'
def pin_archive_inventory(pages,expected):
 assert {k for k in pages if k.startswith('saint-archive-')}=={ARCHIVE_KEY}
 assert set(expected)=={ARCHIVE_KEY}
 assert pages[ARCHIVE_KEY]==expected[ARCHIVE_KEY], 'Archive technical identity/proof drift'

MOVIE_KEY='movie-en-ar-equivalence'
MOVIE_PENDING_KEY='page-0089f5b3cfa0f0f5'
MOVIE_PENDING_ROW={'sourceRevision': 'cafafac38171bf6ff74409498c2343b254c5d683', 'sourceSha256': 'd16a4e12e74c9022ed4e136039057f0ad1e4a05feddfcdaa47421fc9db34fa57', 'sourcePath': 'saint-charbel-movie.html', 'anchorIDs': {}, 'variants': {'en': {'path': '/saint-charbel-movie', 'status': 'pending', 'contentSha256': 'd16a4e12e74c9022ed4e136039057f0ad1e4a05feddfcdaa47421fc9db34fa57', 'sourceSha256': 'd16a4e12e74c9022ed4e136039057f0ad1e4a05feddfcdaa47421fc9db34fa57', 'aliases': [], 'proof': {}}}}
def movie_prior_inventory(prior_keys,pending):
 assert MOVIE_PENDING_KEY in prior_keys
 assert pending.get(MOVIE_PENDING_KEY)==MOVIE_PENDING_ROW, 'Original pending movie identity drift'
 return prior_keys - {MOVIE_PENDING_KEY}

def pin_movie_inventory(pages,expected):
 assert MOVIE_PENDING_KEY not in pages, 'Replaced pending movie identity reappeared'
 assert {k for k in pages if k.startswith('movie-')}=={MOVIE_KEY}
 assert set(expected)=={MOVIE_KEY}
 assert pages[MOVIE_KEY]==expected[MOVIE_KEY], 'Movie whole-object drift'

def compare_json(file,old,new):
 prefix,a=json_assignment(old);other,b=json_assignment(new);assert prefix==other
 if file=='same-page-manifest.js':
  # Veronica family (PR #896): exactly one new production family, bound by
  # source, per-locale route and proof shape - present and identical on the
  # real and synthetic sides, never excluded from comparison.
  VK='veronica-story-master-equivalence'
  for side in (a,b):
   v=side['pages'].get(VK)
   assert v and v.get('sourcePath')=='veronica-giuliani-story.html',VK
   assert set(v['variants'])=={'en','ar','fr','es','pt','it','de','pl','ru','hi','th','zh-Hans'},VK
   for lang,variant in v['variants'].items():
    proof=variant.get('proof',{})
    assert variant.get('path')==('/veronica-giuliani-story' if lang=='en' else '/'+lang+'/veronica-giuliani-story'),(VK,lang)
    assert variant.get('status')=='verified' and proof.get('contentReviewMode')=='model-only' and proof.get('nativeReviewStatus')=='not-certified' and proof.get('scope')=='enabled-tests-only',(VK,lang)
  assert a['pages'][VK]==b['pages'][VK],VK
  # Exact pre-activation family inventory, frozen from stage 0990963.
  prior_keys=frozenset({
   'annaya-master-equivalence',
   'annaya-tour-travel-master-equivalence',
   'ar2-chaplet-equivalence',
   'ar2-dafne-gutierrez-equivalence',
   'ar2-encyclopedia-equivalence',
   'ar2-eucharistic-amsterdam-equivalence',
   'ar2-eucharistic-bolsena-orvieto-equivalence',
   'ar2-eucharistic-faverney-equivalence',
   'ar2-eucharistic-hub-equivalence',
   'ar2-eucharistic-ivorra-equivalence',
   'ar2-eucharistic-lanciano-equivalence',
   'ar2-eucharistic-legnica-equivalence',
   'ar2-eucharistic-ludbreg-equivalence',
   'ar2-eucharistic-santarem-equivalence',
   'ar2-eucharistic-siena-equivalence',
   'ar2-eucharistic-sokolka-equivalence',
   'ar2-feast-day-equivalence',
   'ar2-gallery-equivalence',
   'ar2-home-equivalence',
   'ar2-litany-equivalence',
   'ar2-miracles-hub-equivalence',
   'ar2-news-equivalence',
   'ar2-nohad-el-shami-equivalence',
   'ar2-prayer-library-equivalence',
   'ar2-raymond-nader-equivalence',
   'ar2-rosary-intro-equivalence',
   'ar2-saints-equivalence',
   'ar2-testimonies-equivalence',
   'ar2-videos-equivalence',
   'ar2-voice-testimony-equivalence',
   'bekaa-kafra-travel-master-equivalence',
   'bkerke-maronite-patriarchate-travel-master-equivalence',
   'cedars-of-god-lebanon-travel-master-equivalence',
   'history-master-equivalence',
   'our-lady-of-lebanon-harissa-travel-master-equivalence',
   'page-0089f5b3cfa0f0f5',
   'page-01755bd864673f79',
   'page-01ac85f258bccae9',
   'page-029fdc3ee119b0b6',
   'page-04a9fda08c2a0092',
   'page-0556d2746d12dc45',
   'page-0a87ccfd2e562141',
   'page-0bbc76ed18fb27e3',
   'page-0e570669d01bcc54',
   'page-0e5772dc9d54b9e2',
   'page-106b65c8a49fbafd',
   'page-111ed9aadaaf3861',
   'page-151201fe5def1d02',
   'page-1b2e99b9ce06c61c',
   'page-22aad7013b860b07',
   'page-2515e31451509b79',
   'page-2602c9394ad661e6',
   'page-28fe37240a97f0b7',
   'page-2a4d1907cb7e2567',
   'page-2ca967304a678860',
   'page-2db3ada381cd3433',
   'page-2e46b79e4c3437a9',
   'page-2ea7f23f8c842103',
   'page-2eb1d4063bbcec06',
   'page-34c9357c354006e8',
   'page-35f05e570413e6ca',
   'page-364110817ac61849',
   'page-36af1138c08d39ee',
   'page-377b1a13fb57e735',
   'page-3ea38acb79c398f6',
   'page-41d1e507ae88a936',
   'page-4392884f75dc7b44',
   'page-43c9727f7108b9ac',
   'page-43dc77bcfe1c9e87',
   'page-43de2e40595867b1',
   'page-4544f0e6b3bad1e3',
   'page-46b28444bf6e08fb',
   'page-46edb956cf459a3f',
   'page-48438672d3301b5e',
   'page-48ab663efe3cc02b',
   'page-4bc3f4bf5b780d60',
   'page-5117d2a477279022',
   'page-560ff54281482833',
   'page-56a51a8316b5bb7d',
   'page-578a562fa34d41e5',
   'page-5a4d12640c89bc87',
   'page-5dd3c5820d62bb54',
   'page-610220f9cfe797e1',
   'page-6446a8ad4c08568d',
   'page-66263e78718207e5',
   'page-67f802945882fe9e',
   'page-6866c834ad535089',
   'page-6b889ba788ccfba1',
   'page-6f6f0536b2e828ad',
   'page-70afc08575403c40',
   'page-722d50583eeaa369',
   'page-7a0cff544cff3dd7',
   'page-800ab04250beda43',
   'page-8027f28afb0d468f',
   'page-8034008c1a676758',
   'page-804c6a365111cedf',
   'page-80f58987bd9a732e',
   'page-81680bd531f3508d',
   'page-81e51d8c796fc7fe',
   'page-85106a08c1004390',
   'page-859ff9fa7aade08f',
   'page-8aa558faf345bcbb',
   'page-8bff3caf5d53ba7e',
   'page-8c7c2ae0b06f3fcd',
   'page-9104695d6a2a2d13',
   'page-939d2f595f54e356',
   'page-94093b8d660b79a7',
   'page-97a5358bfb83e1bd',
   'page-97b7399d8e3d4ce3',
   'page-9821e45a634e6181',
   'page-9875826ea42f7af6',
   'page-9b56259de30d80af',
   'page-9c455f953ff8f1e9',
   'page-9c4a459ae176d4f7',
   'page-9d6a49e4e15ef079',
   'page-9ed34195854a54f2',
   'page-a11177f2ce64fe39',
   'page-a165b2e8d84566f2',
   'page-a9a9c1e6da4ba9d2',
   'page-aaa2cb5ad0e74fea',
   'page-ab130b573d702b93',
   'page-ac0a7c19e1b12611',
   'page-b79f28afc7711c19',
   'page-b88025a975271dd1',
   'page-c60325967297f7a8',
   'page-c9c0662c611d0380',
   'page-cc21308feedec35d',
   'page-cea9a729e72120c4',
   'page-cf5a08d3b895f189',
   'page-d1fba67ae042091e',
   'page-d39fd753e9671df6',
   'page-d631c3cf32e2e507',
   'page-d7a34d3daefaad79',
   'page-d99b9c386348e2dc',
   'page-db8f440732cff48d',
   'page-dcd190434b014663',
   'page-e3c73d5fb5814acd',
   'page-e5885ef564a355d0',
   'page-e5d5d14a80ffe2a3',
   'page-f51ad92970ccd826',
   'page-f68b6869fa58450d',
   'page-f85128cbb47c7f2e',
   'page-f913da6e8fea1a74',
   'page-fb046814b0a65f46',
   'page-fba7eb84ea476109',
   'page-fc25b61d6edf2274',
   'page-fc9bf9fa6c395f91',
   'pilgrimage-master-equivalence',
   'qadisha-valley-travel-master-equivalence',
   'qannoubine-monastery-travel-master-equivalence',
   'qozhaya-monastery-travel-master-equivalence',
   'rosary-guide-equivalence',
   'saint-charbel-hermitage-travel-master-equivalence',
   'saint-charbel-novena-master-equivalence',
   'saint-charbel-places-lebanon-travel-master-equivalence',
   'saint-charbel-prayers-master-equivalence',
   'saint-charbel-trail-travel-master-equivalence',
   'travel-travel-master-equivalence',
   'twenty-second-master-equivalence',
   'veronica-story-master-equivalence',
  })
  # Only the 20 authorized rosary-book families may extend that inventory.
  rosary_keys=frozenset({
   'glorious-ascension-master-equivalence',
   'glorious-assumption-master-equivalence',
   'glorious-coronation-master-equivalence',
   'glorious-pentecost-master-equivalence',
   'glorious-resurrection-master-equivalence',
   'joyful-annunciation-master-equivalence',
   'joyful-finding-temple-master-equivalence',
   'joyful-nativity-master-equivalence',
   'joyful-presentation-master-equivalence',
   'joyful-visitation-master-equivalence',
   'luminous-baptism-master-equivalence',
   'luminous-cana-master-equivalence',
   'luminous-eucharist-master-equivalence',
   'luminous-proclamation-master-equivalence',
   'luminous-transfiguration-master-equivalence',
   'sorrowful-agony-garden-master-equivalence',
   'sorrowful-carrying-cross-master-equivalence',
   'sorrowful-crowning-thorns-master-equivalence',
   'sorrowful-crucifixion-master-equivalence',
   'sorrowful-scourging-master-equivalence',
  })
  assert len(prior_keys)==160 and len(rosary_keys)==20
  assert not prior_keys & rosary_keys
  from i18n.secret_prayer_pairing import secret_prayer_manifest
  secret_expected=secret_prayer_manifest(R,{}, {'pages':{}})['pages']
  committed=json_assignment((R/'same-page-manifest.js').read_text())[1]['pages']
  for key in SECRET_PRAYER_KEYS:
   assert committed[key]==secret_expected[key],('Secret committed proof drift',key)
  for side in (a,b):pin_secret_prayer_inventory(side['pages'],secret_expected)
  assert not SECRET_PRAYER_KEYS & (prior_keys | rosary_keys)
  from i18n.saint_archive_pairing import archive_manifest
  archive_expected=archive_manifest(R,{}, {'pages':{}})['pages']
  pin_archive_inventory(committed,archive_expected)
  for side in (a,b):pin_archive_inventory(side['pages'],archive_expected)
  assert ARCHIVE_KEY not in prior_keys | rosary_keys | SECRET_PRAYER_KEYS
  from i18n.reviewed_movie import movie_manifest
  movie_expected=movie_manifest(R,{}, {'pages':{}})['pages']
  pin_movie_inventory(committed,movie_expected)
  for side in (a,b):pin_movie_inventory(side['pages'],movie_expected)
  assert MOVIE_KEY not in prior_keys | rosary_keys | SECRET_PRAYER_KEYS | {ARCHIVE_KEY}
  prior_keys=movie_prior_inventory(prior_keys,read_json(R/'locales/same-page-manifest.pending.json')['pages'])
  assert set(a['pages'])==prior_keys | rosary_keys | SECRET_PRAYER_KEYS | {ARCHIVE_KEY,MOVIE_KEY}
  assert len(SCOPED_KEYS)==12
  assert SCOPED_KEYS<=set(a['pages']);assert not SCOPED_KEYS&set(b['pages'])
  # Travel-4 (scrum re-pin 2026-10-12): the real manifest carries the 4 ar travel twins
  # inside the verified travel families with scoped-ar2-variant proofs, never as
  # standalone pages; the synthetic overlay excludes those families, so the twins remain
  # synthetic-only pending rows and are excluded below with the same proof-class treatment.
  ar_travel_sources={'ar/travel.html','ar/qadisha-valley.html','ar/qannoubine-monastery.html','ar/qozhaya-monastery.html'}
  for family in ('travel-travel-master-equivalence','qadisha-valley-travel-master-equivalence','qannoubine-monastery-travel-master-equivalence','qozhaya-monastery-travel-master-equivalence'):
   assert a['pages'][family]['variants'].get('ar',{}).get('proof',{}).get('type')=='scoped-ar2-variant',family
  assert not any(page.get('sourcePath') in ar_travel_sources for page in a['pages'].values())
  for key in SCOPED_KEYS:del a['pages'][key]
  synthetic_only=sorted(key for key,page in b['pages'].items() if page.get('sourcePath') in ar_travel_sources)
  assert len(synthetic_only)==4,synthetic_only
  for key in synthetic_only:
   variants=b['pages'][key]['variants']
   assert list(variants)==['ar'] and variants['ar'].get('status')=='pending',key
   del b['pages'][key]
  hits['manifest-travel4-ar']+=4
  # Citation-segregated families (T13, exact boundary T16): citation-covered pages
  # build in the synthetic world WITHOUT .git, where the trust boundary emits only
  # 'unverified-export' variants, while the real git-mode build carries the reviewed
  # payload. The real variant must equal the committed production manifest variant
  # EXACTLY (whole approved proof, no field drift); the synthetic proof must carry
  # EXACTLY the allowed keys with whole-contract equality. Only then are status and
  # proof stripped for the byte compare of the remainder.
  _sidecar=json.loads((R/'locales/citation-amendment-2026-11.json').read_text())
  _cov={fam+'-equivalence' for fam in _sidecar['families'] if fam!='ar2'}
  _cov|={'ar2-'+slug+'-equivalence' for slug in _sidecar['families']['ar2']['pages']}
  _cov-=set(SCOPED_KEYS)
  assert len(_cov)>=2,_cov
  _cmt=json.loads((lambda t:t[t.index('{'):t.rindex('}')+1])((R/'same-page-manifest.js').read_text()))['pages']
  # NEGATIVE oracle escapes (T16): each reproduced escape must be rejected by the pin.
  _k=sorted(_cov)[0];_l=sorted(_cmt[_k]['variants'])[0]
  _ea=copy.deepcopy(_cmt[_k]['variants'][_l]);_eb=copy.deepcopy(b['pages'][_k]['variants'][_l])
  _bad=copy.deepcopy(_ea);_bad['proof']['renderedReviewStatus']='UNREVIEWED'
  try:pin_segregated_pair(_bad,_eb,_ea,_k,_l);raise SystemExit('ESCAPE ACCEPTED: corrupted real proof field')
  except AssertionError:print('NEGATIVE corrupted real proof field rejected')
  _bad=copy.deepcopy(_eb);_bad['proof']['state']='approved'
  try:pin_segregated_pair(_ea,_bad,_ea,_k,_l);raise SystemExit('ESCAPE ACCEPTED: injected synthetic proof field')
  except AssertionError:print('NEGATIVE injected synthetic proof field rejected')
  _bad=copy.deepcopy(_eb);_bad['proof']['exportContract']=_bad['proof']['exportContract'][:40]
  try:pin_segregated_pair(_ea,_bad,_ea,_k,_l);raise SystemExit('ESCAPE ACCEPTED: prefix export contract')
  except AssertionError:print('NEGATIVE prefix export contract rejected')
  for key in sorted(_cov):
   pa,pb=a['pages'].get(key),b['pages'].get(key)
   assert pa and pb,('citation-covered page missing',key)
   assert set(pa['variants'])==set(pb['variants'])==set(_cmt[key]['variants']),('variant set differs',key)
   for lang in pa['variants']:
    va,vb=pa['variants'][lang],pb['variants'][lang]
    pin_segregated_pair(va,vb,_cmt[key]['variants'][lang],key,lang)
    va.pop('status');va.pop('proof');vb.pop('status');vb.pop('proof')
   hits['manifest-citation-segregated']+=len(pa['variants'])
  # Both sides retain exactly the same frozen inventory plus authorized rosary
  # families after removing only the 12 explicitly scoped Travel families.
  expected_remaining=(prior_keys | rosary_keys | SECRET_PRAYER_KEYS | {ARCHIVE_KEY,MOVIE_KEY}) - SCOPED_KEYS
  assert set(a['pages'])==set(b['pages'])==expected_remaining
  assert b['aliases'].pop('zz')=='zz';assert b['languages'].pop()=='zz'
  extra={k:b['englishSources'].pop(k) for k in list(b['englishSources']) if k.startswith('/zz/')}
  assert len(extra)==19 and all(k=='/zz'+v.rstrip('/') for k,v in extra.items()),extra
  hits['manifest-routes']+=19
  # Same proof-class exclusion as the 12 page keys: the scoped masters' self-route
  # identity entries come from the omitted overlay rows. Assert identity in the
  # real manifest AND absence in the synthetic one before removing.
  scoped_routes={'/'+key.removesuffix('-travel-master-equivalence') for key in SCOPED_KEYS}
  assert len(scoped_routes)==12
  for route in scoped_routes:
   assert a['englishSources'].get(route)==route,(route,'real englishSources self-route not identity')
   assert route not in b['englishSources'],(route,'synthetic englishSources carries scoped self-route')
  for route in scoped_routes:del a['englishSources'][route]
  # /de/travel is pending-omitted yet its englishSources entry resolves to /travel and survives on both sides.
  assert a['englishSources'].get('/de/travel')=='/travel'==b['englishSources'].get('/de/travel'),'de/travel must survive resolving to /travel'
  # Travel-4 (scrum-approved 2026-10-12, REVERSED direction, same proof-class
  # pattern): the real manifest resolves the 4 ar travel twins via the ar variants
  # inside the families, so their englishSources keys never appear on the real side;
  # the synthetic overlay carries them via its pending rows. EXACTLY these 4 keys by
  # explicit list - no startswith('/ar/') wildcard: #752's 15 pairs appear on both
  # sides and must stay compared. Assert real-side absence AND synthetic identity,
  # then drop from the synthetic side.
  ar4={'/ar/travel':'/travel','/ar/qadisha-valley':'/qadisha-valley','/ar/qannoubine-monastery':'/qannoubine-monastery','/ar/qozhaya-monastery':'/qozhaya-monastery'}
  for ar_route,en_route in ar4.items():
   assert ar_route not in a['englishSources'],(ar_route,'real englishSources carries ar travel twin')
   assert b['englishSources'].get(ar_route)==en_route,(ar_route,'synthetic englishSources ar travel twin not identity')
  for ar_route in ar4:del b['englishSources'][ar_route]
  hits['manifest-travel4-ar-sources']+=4
  hits['manifest-sources']+=12;print('MANIFEST proof excluded in synthetic only 12; legacy overlays real; compared 224')
  print('MANIFEST englishSources scoped self-routes excluded',len(scoped_routes),json.dumps(sorted(scoped_routes)))
  print('EXCLUDED TOTAL 12 page keys + 12 englishSources + 13 pending + 19 zz =',12+12+13+19)
 elif file=='same-page-copy.js':
  zz=b.pop('zz');expected=copy.deepcopy(b['de']);assert zz==expected
  for row in b.values():assert row['names'].pop('zz')=='Test';hits['copy-names']+=1
 elif file=='locale-routes.js':
  assert b['aliases'].pop('zz')=='zz';count=0
  for english,row in b['topics'].items():
   if 'zz' in row:assert row.pop('zz')=='/zz'+english;count+=1
  assert count==19;hits['routing']+=count
 else:raise AssertionError('Unbound generated JS diff: '+file)
 if a!=b and file=='same-page-manifest.js':
  import json as _j
  for k in sorted(set(a)|set(b)):
   if k=='pages':continue
   if a.get(k)!=b.get(k):
    if isinstance(a.get(k),dict) and isinstance(b.get(k),dict):
     ka,kb=a[k],b[k]
     only_a=sorted(x for x in ka if x not in kb);only_b=sorted(x for x in kb if x not in ka)
     valdiff=sorted((x,ka[x],kb[x]) for x in ka if x in kb and ka[x]!=kb[x])
     print('DIFF top',k,'only_a',only_a[:10],'only_b',only_b[:10],'valdiff',valdiff[:10])
    else:print('DIFF top',k,':',str(a.get(k))[:160],' VS ',str(b.get(k))[:160])
  shown=0
  for pk in sorted(set(a.get('pages',{}))|set(b.get('pages',{}))):
   if a['pages'].get(pk)!=b['pages'].get(pk):
    print('DIFF page',pk)
    ka,kb=a['pages'].get(pk) or {},b['pages'].get(pk) or {}
    for f in sorted(set(ka)|set(kb)):
     if ka.get(f)!=kb.get(f):
      print('  field',f,':',_j.dumps(ka.get(f))[:220],' VS ',_j.dumps(kb.get(f))[:220])
    shown+=1
    if shown>=3:break
 assert a==b,(file,'Non-zz JSON difference')

# Review-frozen (family, locale) pairs from the REAL root, captured before the
# synthetic-root evidence deletion below removes exactly this class there. Pinned
# pages keep their review-frozen header bytes in production (nav marking skips
# them); the synthetic world cannot see the grant, so its re-render marks those
# headers. The synthetic comparison below therefore excludes the <header> element
# for exactly these files - every other byte is still compared, and every
# unpinned page is compared in full.
review_frozen_pairs=ve.review_pinned_locales(R)
review_frozen_files=set()
for frozen_family,frozen_lang in review_frozen_pairs:
 frozen_cfg=original_registry.get('pageMirrors',{}).get(frozen_family) or {}
 frozen_route=frozen_cfg.get('routes',{}).get(frozen_lang)
 if frozen_route:
  frozen_path=frozen_route.lstrip('/')
  review_frozen_files.add(frozen_path+'index.html' if frozen_path.endswith('/') else frozen_path+'.html')
assert len(review_frozen_files)==len(review_frozen_pairs),(review_frozen_pairs,review_frozen_files)

def without_header(text):
 # Constant placeholder: both sides lose exactly their <header> element bytes.
 return re.sub(r'<header\b[\s\S]*?</header>','<header></header>',text,count=1)

# The synthetic locale cannot claim the twelve full-file scoped release grants.
# Filter only that exact class from the copied evidence input; keep legacy records.
record=read_json(T/'locales/travel-equivalence.json')
removed={key for key,value in record['groups'].items() if value.get('evidenceSchema') in ('scoped-variants-v1','annaya-hero-v1')}
assert {key+'-equivalence' for key in removed}==SCOPED_KEYS and len(removed)==12
for key in removed:del record['groups'][key]
(T/'locales/travel-equivalence.json').write_text(json.dumps(record))
print('BOUNDARY full original production build; synthetic scoped overlay absent; legacy checks ON')
print('CLUSTERS original',json.dumps(tm.travel_clusters(R,original_registry),sort_keys=True))
print('CLUSTERS synthetic',json.dumps(tm.travel_clusters(T,r),sort_keys=True))
try:
 original=read_json(T/'locales/registry.json')
 # Strict malformed/collision/catalog probes before expensive full rendering.
 for label,mutate in [('unlisted-tab',lambda x:x['locales']['zz']['capabilities']['mirrorTabs'].append('media')),('unlisted-prayer-master',lambda x:x['pageMirrors'].update(extra={'english':'/history-extra','master':'history.html','routes':{'zz':'/zz/history-extra'},'renderLocales':['zz']})),('nontravel-collision',lambda x:x['pageMirrors'].update(extra={'english':'/history','master':'history.html','routes':{'zz':'/zz/travel'},'renderLocales':['zz']})),('empty-capability',lambda x:x['locales']['zz']['capabilities'].update(mirrorTabs=[])),('collision',lambda x:x['pageMirrors']['test-annaya-tour']['routes'].update(zz='/zz/travel')),('home',lambda x:x['locales']['zz'].update(home='/zz/')),('zh-tw',lambda x:x['locales']['zz'].update(selectorAliases=['zh-TW']))]:
  if label=='zh-tw':continue  # Direct zh-Hans guard covered in unit fixture.
  import copy as cpmod
  bad=cpmod.deepcopy(original);mutate(bad);(T/'locales/registry.json').write_text(json.dumps(bad))
  try:load_catalog(T);raise AssertionError('accepted '+label)
  except ValueError:pass
 (T/'locales/registry.json').write_text(json.dumps(original))
 selectors=read_json(T/'locales/same-page-copy.json');badnames=json.loads(json.dumps(selectors));badnames['fr']['names'].pop('zz');(T/'locales/same-page-copy.json').write_text(json.dumps(badnames))
 try:load_catalog(T);raise AssertionError('accepted incomplete French names')
 except ValueError:pass
 (T/'locales/same-page-copy.json').write_text(json.dumps(selectors))
 for filename,key in [('runtime.json','install.label'),('common.json','navigation.home')]:
  file=T/'locales/zz'/filename;data=read_json(file);old=dict(data);data.pop(key);file.write_text(json.dumps(data))
  try:load_catalog(T);raise AssertionError('accepted missing '+key)
  except ValueError:pass
  file.write_text(json.dumps(old))
 with patch.object(tm,'compose_travel_clusters',side_effect=prepare_fixture_heads),patch.object(rt,'travel_manifest',side_effect=synthetic_travel),patch.object(ve,'validate_final_outputs',side_effect=observed_final):
  # Adding zz changes every homepage's runtime labels. Rebuild each fixture
  # on its verified production date so that UTC midnight cannot change the
  # footer. Keep the full rendered date and its translation in the byte check.
  from i18n import last_change
  real_day_of=last_change.day_of
  def fixture_day_of(new,old,disk,today):
   day,_=last_change.read(disk)
   return real_day_of(new,old,disk,day or today)
  with patch.object(last_change,'day_of',fixture_day_of):
   out=b.outputs(T)
 zz=[p for p in out if p.relative_to(T).parts[0]=='zz' and p.suffix=='.html'];assert len(zz)==19,zz;assert T/'zz/index.html' not in out;assert 'zz' not in json.loads(out[T/'locale-routes.js'].split(' = ')[1].rstrip(';\n'))['homes'];print('PARTIAL FULL OUTPUT PASS',len(out),len(zz));assert not any('/eucharistic' in str(p) for p in zz);assert {T/('zz'+v[0]+'.html') for v in PRAYER_FAMILIES.values()} <= set(zz)

 assert final_calls==[0],final_calls
 assert composition['negative'] and len(composition['synthetic_heads'])==14
 expected_production=set()
 original_clusters=tm.travel_clusters(R,original_registry)
 owned={route for cluster in original_clusters.values() for route in cluster.values()}
 for file,text in production.items():
  if file.suffix!='.html':continue
  canonical=BeautifulSoup(text.split('</head>')[0],'html.parser').select_one('link[rel=canonical]')
  if canonical and canonical['href'].removeprefix(original_registry['site']) in owned:
   expected_production.add(file.relative_to(R).as_posix())
 authored=set(tm.PARTIAL_AUTHORED_FILES)
 assert len(authored)==19 and authored<=expected_production
 composed=expected_production-authored
 assert not composition['production']&authored
 assert composition['production']==composed,(len(composition['production']),len(composed),composition['production']^composed)
 assert expected_production-composition['production']==authored
 synthetic_clusters=tm.travel_clusters(T,r)
 original_owners={route:cluster for cluster in original_clusters.values() for route in cluster.values()}
 synthetic_owners={route:cluster for cluster in synthetic_clusters.values() for route in cluster.values()}
 en_external={'travel.html','qadisha-valley.html','qannoubine-monastery.html','qozhaya-monastery.html'}
 assert len(en_external)==4 and en_external<=authored
 locale_runtime=authored-en_external
 assert len(locale_runtime)==15 and not en_external&locale_runtime
 print('AUTHORED EXTERNAL RUNTIME class4',json.dumps(sorted(en_external)))
 print('AUTHORED EMBEDDED RUNTIME class15',json.dumps(sorted(locale_runtime)))
 _,synthetic_copy=json_assignment(out[T/'same-page-copy.js'])
 assert synthetic_copy['en']['names']['zz']=='Test' and synthetic_copy['zz']['names']['zz']=='Test'
 print('EN external same-page-copy ZZ name positively checked')
 for file in sorted(authored):
  text=out[T/file];raw_head=text.split('</head>')[0]
  soup=BeautifulSoup(raw_head,'html.parser');canonical=soup.select_one('link[rel=canonical]')
  links=soup.select('link[hreflang]');codes=[link['hreflang'] for link in links]
  route=canonical['href'].removeprefix(r['site']) if canonical else ''
  actual={link['hreflang']:link['href'] for link in links}
  expected={code:r['site']+path for code,path in original_owners.get(route,{}).items()}
  complete={code:r['site']+path for code,path in synthetic_owners.get(route,{}).items()}
  fixture_routes={cfg['english']:cfg['routes']['zz'] for cfg in r['pageMirrors'].values() if 'zz' in cfg.get('routes',{})}
  english=next((source for source,cluster in original_clusters.items() if route in cluster.values()),None)
  fixture_zz=r['site']+fixture_routes[english]
  assert complete=={**expected,'zz':fixture_zz}
  zz_links=[link for link in links if link.get('hreflang')=='zz']
  zz_meta=soup.select('meta[property="og:locale:alternate"][content="zz_ZZ"]')
  runtime=soup.select('script#sc-runtime-labels')
  runtime_hits=sum(json.loads(str(script.string)).get('nativeNames',{}).get('zz')=='Test' for script in runtime)
  if file in en_external:
   assert not runtime and not BeautifulSoup(production[R/file],'html.parser').select('script#sc-runtime-labels'),file
   expected_runtime=0
  else:
   assert len(runtime)==1 and len(BeautifulSoup(production[R/file],'html.parser').select('script#sc-runtime-labels'))==1,file
   expected_runtime=1
  counts={'alternate':len(zz_links),'og':len(zz_meta),'runtime':runtime_hits}
  print('AUTHORED ZZ CLASSES',file,json.dumps(counts,sort_keys=True))
  if file=='ar/qadisha-valley.html':
   print('DISTINCT alternate link:',str(zz_links[0]) if zz_links else '<absent>')
   print('DISTINCT OG alternate meta:',str(zz_meta[0]) if zz_meta else '<absent>')
   print('DISTINCT runtime nativeNames JSON key:', '"zz": "Test"' if runtime_hits else '<absent>')
  if counts!={'alternate':1,'og':1,'runtime':expected_runtime} or len(codes)!=len(set(codes)) or actual!=complete or actual.get('zz')!=fixture_zz or any(link.get('rel')!=['alternate'] for link in links):
   print('AUTHORED RAW HEAD FAILURE',file,raw_head)
   raise AssertionError('Unbound authored synthetic head: '+file)
 assert composition['roundtrip']==len(composition['production']),(composition['roundtrip'],len(composition['production']))
 print('PREPARED ROUND TRIP',composition['roundtrip'],'=',composition['roundtrip-pretty'],'pretty +',composition['roundtrip-minified'],'minified; prepared-minus-zz-line == original head on every prepared page')
 print('PRODUCTION TRAVEL OWNERS',len(expected_production),'=',len(composition['production']),'+',len(authored),'authored actual-head complement checked; injected masks NOT renderer proof')
 print('SYNTHETIC VALIDATORS real renderer/structural catalog capability collision; legacy Travel History Prayer body+catalog; real final validator sees zero scoped records')
 assert all(Path(f).parts[0]=='zz' for f in composition['synthetic_heads'])
 assert len(zz)==19 and not any(p.relative_to(T).parts[0]!='zz' for p in zz)
 for file in zz:
  text=out[file];soup=BeautifulSoup(text,'html.parser');assert len(soup.select('main'))==1
  route='/'+file.relative_to(T).as_posix().removesuffix('.html')
  assert soup.select_one('link[rel=canonical]')['href']==r['site']+route
 print('SYNTHETIC explicit pages checked 19; production in zz set 0; Travel heads checked 14')
 sitemap=out[T/'sitemap.xml'];zzrows=re.findall(r'<url><loc>(https://marsharbel.com/zz/[^<]+)</loc></url>',sitemap)
 assert len(zzrows)==19 and len(set(zzrows))==19 and 'https://marsharbel.com/zz/history' in zzrows
 assert not (T/'zz/history.html').exists()
 # Negative real source_for control: restoring that crash is observable.
 from i18n import sitemap_dates
 with patch.object(sitemap_dates,'source_for',side_effect=ValueError('no source file for https://marsharbel.com/zz/history: expected zz/history.html')):
  assert sitemap_dates.generated_lastmod(T,'https://marsharbel.com/zz/history',{})==''
 with patch.object(sitemap_dates,'source_for',side_effect=ValueError('unexpected source failure')):
  try:sitemap_dates.generated_lastmod(T,'https://marsharbel.com/zz/history',{});raise AssertionError('swallowed source crash')
  except ValueError:pass
 from i18n.keyed_master import strip_static_fallback_text
 for prod_file,old in production.items():
  file=prod_file.relative_to(R).as_posix();candidate=out[T/file]
  if file.endswith('.html'):
   normalized=strip_html_zz(candidate)
   # The marked generated locale-nav / noscript fallback are composition that
   # reflects the synthetic language inventory (zz anchors). Compare production
   # bytes minus exactly those owned blocks on BOTH sides; authored corruption
   # outside them still diffs (negative below).
   normalized=strip_static_fallback_text(normalized);old_stripped=strip_static_fallback_text(old)
   if file in review_frozen_files:fail_diff(file,without_header(old_stripped),without_header(normalized))
   else:fail_diff(file,old_stripped,normalized)
   if file=='travel.html':
    corrupted=candidate.replace('</main>','X</main>',1);assert corrupted!=candidate
    try:fail_diff(file,old,strip_html_zz(corrupted));raise AssertionError('accepted real candidate corruption')
    except AssertionError as exc:assert 'Unexpected synthetic production diff' in str(exc)
    print('NEGATIVE real travel candidate stray-byte refused')
  elif file in ('same-page-manifest.js','same-page-copy.js','locale-routes.js'):compare_json(file,old,candidate)
  elif file=='sitemap.xml':
   normalized=candidate
   for url in zzrows:
    line='  <url><loc>'+url+'</loc></url>\n';assert normalized.count(line)==1;normalized=normalized.replace(line,'',1)
   fail_diff(file,old,normalized);hits['sitemap']+=19
  else:fail_diff(file,old,candidate)
 assert hits['alternate']>0 and hits['og']>0 and hits['runtime']>0 and hits['copy-names']==12
 # Unexpected production prose always fails the identical-byte comparison.
 try:fail_diff('negative-control','<main>Original</main>','<main>Unexpected</main>');raise AssertionError('accepted unexpected content')
 except AssertionError as exc:assert 'Unexpected synthetic production diff' in str(exc)
 print('MASK COUNTS',json.dumps(hits,sort_keys=True));print('SPLIT PARTIAL PROBE PASS')
except Exception as e:print(type(e).__name__,str(e));raise
