"""Technical routes for the existing keyed archive, never language certification."""
import hashlib,json
from bs4 import BeautifulSoup
from i18n.reviewed_history import digest
from i18n.french_lines import plain as french_plain  # The fixed space before a colon in French headlines.
from i18n.page_pictures import take  # The picture in the head of the page comes after its seal.
from i18n.thai_lines import plain  # Whole Thai words in headings: the same letters, one more element around them.
FAMILY='saint-of-the-day-master'
LANGUAGES=('en','ar','de','es','fr','hi','it','pl','pt','ru','th','zh-Hans')
# Joey, Dec 9 2026 3:32 PM: the archive check may ignore ONLY these invisible direction marks
# (the RTL renderer wraps Latin text in isolates). Any other difference still fails.
DIRECTION_MARKS=dict.fromkeys(map(ord,'\u200e\u200f\u061c\u2066\u2067\u2068\u2069'))
def same_body(expected,actual):
    return str(expected).translate(DIRECTION_MARKS)==str(actual).translate(DIRECTION_MARKS)
CONTROL_ADDITION=b'    from i18n.saint_archive_pairing import archive_manifest\n    manifest = archive_manifest(root,texts,manifest)\n'

def control_preimage(raw):
    anchor=b'    out={}\n    for path,text in texts.items():'
    if raw.count(CONTROL_ADDITION)!=1 or raw.count(CONTROL_ADDITION+anchor)!=1:
        raise ValueError('Archive control continuation location/count differs')
    return raw.replace(CONTROL_ADDITION+anchor,anchor,1)

def archive_manifest(root,texts,manifest):
    registry_path=root/'locales/registry.json'
    if not registry_path.exists():return manifest
    registry=json.loads(registry_path.read_text())
    if FAMILY not in registry.get('pageMirrors',{}):return manifest
    family=registry['pageMirrors'][FAMILY]
    expected={c:f'/{c}/saint-of-the-day' for c in LANGUAGES if c!='en'}
    if family['master']!='saint-of-the-day.html' or family['english']!='/saint-of-the-day' or family['routes']!=expected or set(family['renderLocales'])!=set(expected):
        raise ValueError('Archive routing scope differs')
    bindings=root/f'locales/en/{FAMILY}-bindings.json'
    contract=json.loads(bindings.read_text());english=json.loads((root/f'locales/en/{FAMILY}-copy.json').read_text())
    from i18n.keyed_master import strip_static_fallback,apply_keyed_master
    raw=(root/family['master']).read_bytes()
    from i18n.daily_prayer_link import strip as _dpl_strip  # finite reviewed link delta, EN only
    raw=_dpl_strip(family['master'],raw)
    from i18n.store_nav import strip as _store_strip  # finite EN-only shared-nav Store link; pins stay on pre-link bytes
    raw=_store_strip(raw)
    if hashlib.sha256(strip_static_fallback(raw)).hexdigest()!=contract['masterSha256']:
        raise ValueError('Archive master binding drift')
    page={'sourcePath':family['master'],'sourceRevision':'ed2e3525f87bdbd0c5cc7020d0fb01dd2a68d284','sourceSha256':digest(raw.decode()),'anchorIDs':{},'variants':{}}
    paths={'en':family['english'],**family['routes']}
    for code,path in paths.items():
        file=root/(path.lstrip('/')+'.html');text=texts.get(file,file.read_text());soup=BeautifulSoup(french_plain(plain(take(text))) if code=='fr' else plain(take(text)),'html.parser')
        copy_path=root/f'locales/{code}/{FAMILY}-copy.json';catalog=json.loads(copy_path.read_text())
        if set(catalog)!=set(english) or any(not isinstance(v,str) or not v.strip() for v in catalog.values()):raise ValueError('Archive catalog coverage drift')
        if soup.html.get('lang')!=code or soup.select_one('link[rel=canonical]')['href']!='https://marsharbel.com'+path:raise ValueError('Archive page identity drift')
        for el in soup.main.select('[id]'):page['anchorIDs'].setdefault(el['id'],{})[code]=el['id']
        if code!='en':
            _,expected_page,_=apply_keyed_master(root,FAMILY,code)
            from i18n.saint_review_labels import add_archive_labels
            add_archive_labels(root, expected_page, code)
            if not same_body(expected_page.main,soup.main):raise ValueError('Archive keyed body differs: '+code)
        body=digest(text)
        page['variants'][code]={'path':path,'aliases':[],'status':'technically-paired','sourceSha256':page['sourceSha256'],'contentSha256':body,'proof':{'type':'saint-archive-technical-pairing','scope':'existing-keyed-saint-archive-only','nativeReviewStatus':'not-certified','editorialReviewStatus':'not-certified','bodySha256':body,'catalogSha256':hashlib.sha256(copy_path.read_bytes()).hexdigest(),'bindingsSha256':hashlib.sha256(bindings.read_bytes()).hexdigest()}}
    out=json.loads(json.dumps(manifest))
    for key in list(out['pages']):
        if any(v['path'] in paths.values() for v in out['pages'][key]['variants'].values()):
            if any(v.get('status')!='pending' for v in out['pages'][key]['variants'].values()):raise ValueError('Archive replaces reviewed identity')
            del out['pages'][key]
    out['pages']['saint-archive-technical-pairing']=page
    return out
