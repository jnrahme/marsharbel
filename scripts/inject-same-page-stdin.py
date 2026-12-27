"""Add the language control and the discovery heads to composed pages.

Without arguments: one page on stdin, the finished page on stdout.
With --serve: one JSON line per page on stdin ({"id", "page", "text"}), one JSON
line per page on stdout, until stdin closes. An error ends the process.

The i18n modules keep what they read from the served pages for as long as the
process lives. Start a new process after a served page was written.
"""
import json,re,sys
from pathlib import Path
from urllib.parse import urlsplit
sys.path.insert(0,str(Path(__file__).resolve().parent))
from i18n.same_page_injection import GENERATED_LOCALE_NAV,inject_control
from i18n.prayer_metadata import compose_arabic_prayer_heads,compose_prayer_clusters
from i18n.travel_metadata import compose_travel_clusters

root=Path(__file__).resolve().parents[1]

def compose(text):
 manifest=json.loads((root/'locales/same-page-manifest.pending.json').read_text())
 copy=json.loads((root/'locales/same-page-copy.json').read_text())
 canonical=re.search(r'<link\b[^>]*rel=["\']canonical["\'][^>]*href=["\']([^"\']+)',text)
 if not canonical:
  return inject_control(text,root,manifest,copy)
 route=urlsplit(canonical[1]).path
 file=root/(route.lstrip('/')+'.html')
 registry=json.loads((root/'locales/registry.json').read_text())
 prayer_routes={'/en/prayers'}
 for family in ('saint-charbel-prayers-master','saint-charbel-novena-master'):
  prayer_routes.update(registry.get('pageMirrors',{}).get(family,{}).get('discoveryRoutes',{}).values())
 if route in prayer_routes:
  text=inject_control(text,root,manifest,copy)
  text=compose_prayer_clusters(root,registry,{file:text},source_inputs=True).get(file,text)
 text=compose_travel_clusters(root,registry,{file:text},source_inputs=True).get(file,text)
 text=inject_control(text,root,manifest,copy)
 text=compose_arabic_prayer_heads(root,registry,{file:text},source_inputs=True).get(file,text)
 # build-same-page-control.py writes the list of languages for readers without scripts. The story shelf needs no review
 # record for it, so it would be in here already.
 return GENERATED_LOCALE_NAV.sub('',text)

def serve():
 for line in sys.stdin.buffer:
  request=json.loads(line)
  text=compose(request['text'])
  # json.dumps escapes non-ASCII, so the answer does not depend on the locale.
  print(json.dumps({'id':request['id'],'page':request['page'],'text':text}),flush=True)

if __name__=='__main__':
 if sys.argv[1:]==['--serve']:serve()
 elif sys.argv[1:]:sys.exit('usage: inject-same-page-stdin.py [--serve]')
 else:sys.stdout.write(compose(sys.stdin.read()))
