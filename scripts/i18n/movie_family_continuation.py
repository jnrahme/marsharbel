"""Finite movie-family registry/control additions. Return old pinned bytes, no reseals."""
import hashlib,json,subprocess
BASE='50d333e64015a371c89929b5b07934ebfcc5c8e7'
FAMILY={'master':'saint-charbel-movie.html','english':'/saint-charbel-movie','routes':{'ar':'/ar/saint-charbel-movie'},'renderLocales':['ar']}
CONTROL_ADDITION="    from i18n.reviewed_movie import movie_manifest\n    manifest = movie_manifest(root,texts,manifest)\n"
def preimage(root,path,raw,expected):
 if hashlib.sha256(raw).hexdigest()==expected:return raw
 if path=='locales/registry.json':
  original=subprocess.check_output(['git','show',BASE+':'+path],cwd=root)
  old=json.loads(original);candidate=json.loads(original)
  if 'movie-master' in old['pageMirrors']:raise ValueError('Movie family existed at fixed base')
  candidate['pageMirrors']['movie-master']=FAMILY
  if raw!=(json.dumps(candidate,ensure_ascii=False,indent=1)+'\n').encode():raise ValueError('Movie registry extension outside exact family')
 elif path=='scripts/i18n/same_page_injection.py':
  if raw.count(CONTROL_ADDITION.encode())!=1:raise ValueError('Movie control integration differs')
  original=raw.replace(CONTROL_ADDITION.encode(),b'',1)
 else:raise ValueError('Movie continuation path outside scope')
 if hashlib.sha256(original).hexdigest()!=expected:raise ValueError('Movie continuation original pin differs')
 return original
