"""Final build bytes stay equal to nineteen frozen committed authored files."""
import hashlib,json,importlib.util,unittest,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'scripts'))
from i18n.keyed_master import strip_generated_locale_nav
from i18n.qadisha_kadisha_meta import preimage_text as _kadisha_preimage
def _pin_view(file,data):
 """Frozen hashes bind the pre-Kadisha-edit bytes; the finite reviewed delta is undone, nothing else."""
 from i18n.annaya_mass_dated import strip as _am_strip
 from i18n.store_nav import strip as _store_strip  # exact EN-only shared-nav Store line
 from i18n.page_repairs import restore as _without_repairs  # exactly the recorded small repairs of this page
 return _am_strip(file,_store_strip(_kadisha_preimage(ROOT,file,_without_repairs(data).decode('utf-8')).encode('utf-8')))
_FINAL=None
def final_outputs():
 """Build once per process; the builder is deterministic."""
 global _FINAL
 if _FINAL is None:
  spec=importlib.util.spec_from_file_location('authored_final_build',ROOT/'scripts/build-international.py')
  builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(builder)
  _FINAL=builder.outputs()
 return _FINAL
def frozen_files():
 raw=(ROOT/'scripts/qa/fixtures/travel-authored-heads-f6e0d947.json').read_bytes()
 assert hashlib.sha256(raw).hexdigest()=='1cbbea7c251579d49714711ed100fac6ea2513c98682c9197ae6edb5a402f138','frozen fixture bytes changed - that is a re-seal, not a harness fix'
 return json.loads(raw)['files']
class AuthoredFinalHashTests(unittest.TestCase):
 def test_actual_pipeline_nineteen_frozen_full_file_hashes(self):
  files=frozen_files();self.assertEqual(len(files),19)
  # PR3: the marked generated locale-nav is a post-pin generator-owned control
  # overlay; strip ONLY that block before comparing with the frozen authored
  # hashes. Authored bytes are never stripped (covered by the drift negative).
  final=final_outputs()
  for file,row in files.items():
   stripped=strip_generated_locale_nav(_pin_view(file,final[ROOT/file].encode()))
   with self.subTest(file=file):self.assertEqual(hashlib.sha256(stripped).hexdigest(),row['fileSha256'])
 def test_kadisha_english_snippet_restores_frozen_file_without_body_changes(self):
  path='qadisha-valley.html'
  raw=(ROOT/path).read_bytes()
  from i18n.qadisha_kadisha_meta import EDITS
  if EDITS[path][0][1].encode() not in raw and b'Visiting Kadisha Valley, Lebanon: Hikes &amp; Monasteries' not in raw:
   self.skipTest('The revised Qadisha snippet is absent')
  normalized=strip_generated_locale_nav(_pin_view(path,raw))
  self.assertEqual(hashlib.sha256(normalized).hexdigest(),frozen_files()[path]['fileSha256'])
  head,_,body=raw.partition(b'</head>')
  mutated=head+b'</head>'+body.replace(b'<main',b'<main data-unreviewed="true"',1)
  self.assertNotEqual(hashlib.sha256(strip_generated_locale_nav(_pin_view(path,mutated))).hexdigest(),frozen_files()[path]['fileSha256'])
 def test_authored_drift_still_fails_and_restore_passes(self):
  """Negative: one authored byte outside the generator-owned block must still
  fail after stripping (the strip never masks authored drift); the restored
  exact bytes pass again."""
  files=frozen_files();file=sorted(files)[0];row=files[file]
  original=final_outputs()[ROOT/file].encode()
  self.assertIn(b'<title>',original)
  title_start=original.index(b'<title>')+7
  self.assertNotIn(b'i18n-locale-nav:start',original[:title_start],'mutation point must sit outside the generator-owned block')
  drift=original[:title_start]+bytes([original[title_start]^1])+original[title_start+1:]
  self.assertNotEqual(hashlib.sha256(strip_generated_locale_nav(_pin_view(file,drift))).hexdigest(),row['fileSha256'],'authored drift outside the generated block must fail')
  self.assertEqual(hashlib.sha256(strip_generated_locale_nav(_pin_view(file,original))).hexdigest(),row['fileSha256'],'restored exact bytes must pass')
if __name__=='__main__':unittest.main()
