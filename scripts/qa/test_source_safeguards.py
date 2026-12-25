import json,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
class SourceSafeguards(unittest.TestCase):
 def test_calendar_and_home_slots(self):
  key='saint-charbel-novena.when-to-pray-it.the-feast-falls-on-the-third-sunday-of-july-in-the-maronite'
  for lang in ('en','ar','de','fr','es','pt','it','pl','ru'):
   novena=json.loads((ROOT/f'locales/{lang}/saint-charbel-novena-master-copy.json').read_text())
   self.assertIn('28',novena[key],lang)
  en=json.loads((ROOT/'locales/en/home-copy.json').read_text())
  self.assertIn('not a Church declaration',en['home.monthly-prayer.why-the-22nd-this-monthly-devotion-recalls-nouhad-el'])
  self.assertIn('reports seeing',en['home.accessibility.an-artistic-rendition-of-saint-charbel-in-a-black'])
 def test_pinned_meta_guard_fail_closed(self):
  import hashlib,sys,tempfile
  sys.path.insert(0,str(ROOT/'scripts'))
  from i18n import pinned_meta_guard as g
  sha=lambda b:hashlib.sha256(b).hexdigest()
  self.assertIsNone(g.effective_catalog(ROOT,'no-such-family','xx','0'*64))
  mk='p.metadata.title-x'
  old={mk:'Old',  'p.body.a':'Body'}
  new={mk:'New',  'p.body.a':'Body'}
  with tempfile.TemporaryDirectory() as t:
   t=Path(t);(t/'locales').mkdir()
   def put(cat,sub_key=mk,edits=None):
    (t/'cat.json').write_bytes(g._dump(cat,2))
    rec={'note':'n','entries':[{'family':'f','lang':'xx','catalog':'cat.json','indent':2,'pinnedSha256':sha(g._dump(old,2)),'currentSha256':sha(g._dump(new,2)),'edits':edits or [[sub_key,'Old','New']]}]}
    (t/g.RECORD).write_text(__import__('json').dumps(rec))
   pin=sha(g._dump(old,2))
   put(new)
   self.assertEqual(g.effective_catalog(t,'f','xx',pin),sha(g._dump(new,2)))
   put(old)
   self.assertEqual(g.effective_catalog(t,'f','xx',pin),pin)
   put({mk:'New','p.body.a':'Body changed'})
   with self.assertRaises(ValueError):g.effective_catalog(t,'f','xx',pin)
   put(new,'p.body.a',[['p.body.a','Body','Body']])
   with self.assertRaises(ValueError):g.effective_catalog(t,'f','xx',pin)


if __name__ == '__main__':
    unittest.main()
