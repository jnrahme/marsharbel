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
if __name__=='__main__':unittest.main()
