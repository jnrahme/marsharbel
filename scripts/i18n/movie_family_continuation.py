"""Finite movie-family registry/control additions. Return old pinned bytes, no reseals."""
import hashlib,json,subprocess
BASE='50d333e64015a371c89929b5b07934ebfcc5c8e7'
FAMILY={'master':'saint-charbel-movie.html','english':'/saint-charbel-movie','routes':{'ar':'/ar/saint-charbel-movie'},'renderLocales':['ar']}
CONTROL_ADDITION="    from i18n.reviewed_movie import movie_manifest\n    manifest = movie_manifest(root,texts,manifest)\n"
def preimage(root,path,raw,expected):
 if hashlib.sha256(raw).hexdigest()==expected:return raw
 if path=='locales/registry.json':
  data=json.loads(raw)
  if raw!=(json.dumps(data,ensure_ascii=False,indent=1)+'\n').encode():raise ValueError('Movie registry serializer differs')
  if data['pageMirrors'].get('movie-master')!=FAMILY:raise ValueError('Movie registry extension outside exact family')
  del data['pageMirrors']['movie-master']
  original=(json.dumps(data,ensure_ascii=False,indent=1)+'\n').encode()
  if 'powerful-secret-prayers-master' in data['pageMirrors']:
   from i18n.secret_prayers_registry_continuation import registry_preimage
   original=registry_preimage(root,original)
 elif path=='scripts/i18n/same_page_injection.py':
  if raw.count(CONTROL_ADDITION.encode())!=1:raise ValueError('Movie control integration differs')
  original=raw.replace(CONTROL_ADDITION.encode(),b'',1)
  if b'from i18n.secret_prayer_pairing import secret_prayer_manifest' in original:
   from i18n.secret_prayers_registry_continuation import control_preimage
   original=control_preimage(root,original)
 else:raise ValueError('Movie continuation path outside scope')
 if hashlib.sha256(original).hexdigest()!=expected:raise ValueError('Movie continuation original pin differs')
 return original

def remove_movie_family(mirrors):
 if mirrors.get('movie-master')!=FAMILY:raise ValueError('Movie registry differs from exact EN/AR family')
 del mirrors['movie-master']

def remove_movie_control(raw):
 anchor=b'    out={}\n    for path,text in texts.items():'
 addition=CONTROL_ADDITION.encode()
 if raw.count(addition)!=1 or raw.count(addition+anchor)!=1:raise ValueError('Movie control location/count differs')
 return raw.replace(addition+anchor,anchor,1)
