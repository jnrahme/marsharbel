"""Missing date uses clean git author date; carried dates never drift."""
import os, subprocess, sys, unittest, tempfile
from datetime import date
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'scripts'))
from i18n import sitemap_dates as m
import sitemap_lastmod as lm
class SitemapDateTests(unittest.TestCase):
 def test_new_clean_source_uses_git_author_date(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);source=root/'ru/travel.html'
   with patch.object(m,'source_for',return_value=source),patch.object(m,'git',side_effect=['','ru/travel.html','2026-10-09']) as git:
    self.assertEqual(m.generated_lastmod(root,'https://marsharbel.com/ru/travel',{}),'2026-10-09')
    self.assertEqual(git.call_args.args,(root,'log','-1','--format=%as','--','ru/travel.html'))
 def test_carried_date_unchanged_even_when_git_disagrees(self):
  with patch.object(m,'git',return_value='2026-10-09') as git,patch.object(m,'source_for') as source:
   self.assertEqual(m.generated_lastmod(ROOT,'https://marsharbel.com/ru/travel',{'https://marsharbel.com/ru/travel':'2026-09-01'}),'2026-09-01')
   git.assert_not_called();source.assert_not_called()
 def test_dirty_untracked_no_history_omit_and_bad_format_refuses(self):
  source=ROOT/'ru/travel.html'
  for values in [[' M ru/travel.html'],['',''],['','ru/travel.html','']]:
   with self.subTest(values=values),patch.object(m,'source_for',return_value=source),patch.object(m,'git',side_effect=values):
    self.assertEqual(m.generated_lastmod(ROOT,'https://marsharbel.com/ru/travel',{}),'')
  with patch.object(m,'source_for',return_value=source),patch.object(m,'git',side_effect=['','ru/travel.html','10/09/2026']),self.assertRaises(ValueError):
   m.generated_lastmod(ROOT,'https://marsharbel.com/ru/travel',{})
 def test_missing_source_omits_but_other_source_errors_propagate(self):
  url='https://marsharbel.com/zz/history'
  with patch.object(m,'source_for',side_effect=ValueError('no source file for '+url+': expected zz/history.html')),patch.object(m,'git') as git:
   self.assertEqual(m.generated_lastmod(ROOT,url,{}),'');git.assert_not_called()
  with patch.object(m,'source_for',side_effect=ValueError('not a site URL: bad')),self.assertRaises(ValueError):
   m.generated_lastmod(ROOT,'bad',{})

class SitemapLastmodBaselineTests(unittest.TestCase):
 """Baseline-aware lastmod: byte-identical pages keep their base-ref date."""
 REL='ar/charbel-film-premiere.html'
 def _patch(self,values):
  return patch.object(lm,'git',side_effect=values)
 def test_identical_blob_keeps_baseline_date(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);source=root/self.REL
   with patch.object(m,'source_for',return_value=source):
    # status(clean), rev-parse HEAD:blob, rev-parse base:blob(same), log at baseline
    with self._patch(['','blobAAA','blobAAA','2026-10-10']) as git:
     self.assertEqual(lm.last_changed(root,source,baseline='origin/stage'),'2026-10-10')
     self.assertEqual(git.call_args.args,(root,'log','-1','--format=%as','origin/stage','--',self.REL))
 def test_changed_blob_uses_branch_history(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);source=root/self.REL
   with self._patch(['','blobAAA','blobBBB','2026-10-23']) as git:
    self.assertEqual(lm.last_changed(root,source,baseline='origin/stage'),'2026-10-23')
    self.assertEqual(git.call_args.args,(root,'log','-1','--format=%as','--',self.REL))
 def test_new_page_absent_at_baseline_uses_branch_history(self):
  import subprocess
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);source=root/self.REL
   with self._patch(['','blobAAA',subprocess.CalledProcessError(128,'git'),'2026-10-23']):
    self.assertEqual(lm.last_changed(root,source,baseline='origin/stage'),'2026-10-23')
 def test_dirty_file_still_today_with_baseline(self):
  from datetime import date
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);source=root/self.REL
   with self._patch([' M '+self.REL]):
    self.assertEqual(lm.last_changed(root,source,baseline='origin/stage'),date.today().isoformat())
 def test_no_baseline_keeps_legacy_convention(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);source=root/self.REL
   with patch.dict('os.environ',{},clear=True):
    with self._patch(['','2026-10-23']) as git:
     self.assertEqual(lm.last_changed(root,source), '2026-10-23')
     self.assertEqual(git.call_args.args,(root,'log','-1','--format=%as','--',self.REL))

class SitemapLastmodSquashBaseTests(unittest.TestCase):
 """Stage-push mode: freshness measured as of the pre-merge ref (SITEMAP_SQUASH_BASE)."""
 REL='history.html'
 def _patch(self,values):
  return patch.object(lm,'git',side_effect=values)
 def test_existing_page_uses_premerge_date(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);source=root/self.REL
   with patch.dict('os.environ',{'SITEMAP_SQUASH_BASE':'HEAD^'},clear=True):
    with self._patch(['','2026-11-20']) as git:
     self.assertEqual(lm.last_changed(root,source),'2026-11-20')
     self.assertEqual(git.call_args.args,(root,'log','-1','--format=%as','HEAD^','--',self.REL))
 def test_page_new_in_merge_returns_none(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);source=root/'zh-Hans/index.html'
   with patch.dict('os.environ',{'SITEMAP_SQUASH_BASE':'HEAD^'},clear=True):
    with self._patch(['','']):
     self.assertIsNone(lm.last_changed(root,source))
 def test_dirty_file_still_today_in_squash_mode(self):
  from datetime import date
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);source=root/self.REL
   with patch.dict('os.environ',{'SITEMAP_SQUASH_BASE':'HEAD^'},clear=True):
    with self._patch([' M '+self.REL]):
     self.assertEqual(lm.last_changed(root,source),date.today().isoformat())
 def test_explicit_baseline_wins_over_squash_base(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);source=root/self.REL
   with patch.dict('os.environ',{'SITEMAP_SQUASH_BASE':'HEAD^'},clear=True):
    # status(clean), rev-parse HEAD:blob, rev-parse base:blob(same), log at baseline
    with self._patch(['','blobAAA','blobAAA','2026-11-19']) as git:
     self.assertEqual(lm.last_changed(root,source,baseline='origin/stage'),'2026-11-19')
     self.assertEqual(git.call_args.args,(root,'log','-1','--format=%as','origin/stage','--',self.REL))
 def test_validate_skips_freshness_for_page_new_in_merge(self):
  sm='<urlset><url><loc>https://marsharbel.com/zh-Hans/</loc><lastmod>2026-11-19</lastmod></url></urlset>'
  src=ROOT/'zh-Hans/index.html'
  with patch.dict('os.environ',{'SITEMAP_SQUASH_BASE':'HEAD^'},clear=True):
   with patch.object(lm,'history_available',return_value=True),patch.object(lm,'source_for',return_value=src):
    with patch.object(lm,'git',side_effect=['','']):
     self.assertEqual(lm.validate(ROOT,text=sm),[])


class SitemapLastmodMonotonicTests(unittest.TestCase):
 """Update never moves a committed lastmod backward; forward moves still apply."""
 def _run(self, sitemap, computed):
  import tempfile
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);(root/'sitemap.xml').write_text(sitemap)
   with patch.object(lm,'source_for',return_value=root/'x.html'),patch.object(lm,'last_changed',return_value=computed):
    lm.update(root)
   return (root/'sitemap.xml').read_text()
 def test_newer_committed_lastmod_is_kept(self):
  sm='<urlset><url><loc>https://marsharbel.com/x</loc><lastmod>2026-12-02</lastmod></url></urlset>'
  self.assertIn('2026-12-02', self._run(sm,'2026-12-01'))
 def test_older_committed_lastmod_moves_forward(self):
  sm='<urlset><url><loc>https://marsharbel.com/x</loc><lastmod>2026-12-01</lastmod></url></urlset>'
  self.assertIn('2026-12-03', self._run(sm,'2026-12-03'))
 def test_equal_is_byte_stable(self):
  sm='<urlset><url><loc>https://marsharbel.com/x</loc><lastmod>2026-12-02</lastmod></url></urlset>'
  self.assertEqual(sm, self._run(sm,'2026-12-02'))
 def test_malformed_existing_does_not_clamp(self):
  sm='<urlset><url><loc>https://marsharbel.com/x</loc><lastmod>10/09/2026</lastmod></url></urlset>'
  self.assertIn('2026-12-01', self._run(sm,'2026-12-01'))

 def test_one_day_forward_skew_is_byte_stable(self):
  # Day-roll case: PR carried 12-03, the squash commit is dated 12-04, no content change.
  sm='<urlset><url><loc>https://marsharbel.com/x</loc><lastmod>2026-12-03</lastmod></url></urlset>'
  self.assertEqual(sm, self._run(sm,'2026-12-04'))
 def test_two_days_behind_still_moves_forward(self):
  sm='<urlset><url><loc>https://marsharbel.com/x</loc><lastmod>2026-12-02</lastmod></url></urlset>'
  self.assertIn('2026-12-04', self._run(sm,'2026-12-04'))

class SitemapRestampTests(unittest.TestCase):
 """Sync-day restamp: only listed URLs older than today move; nothing else changes."""
 SM='<urlset><url><loc>https://marsharbel.com/a</loc><lastmod>2026-12-01</lastmod></url><url><loc>https://marsharbel.com/b</loc><lastmod>2026-12-01</lastmod></url></urlset>'
 def test_listed_old_url_is_stamped_others_untouched(self):
  out=lm.restamp(self.SM,{'https://marsharbel.com/a'},'2026-12-04')
  self.assertIn('<loc>https://marsharbel.com/a</loc><lastmod>2026-12-04</lastmod>',out)
  self.assertIn('<loc>https://marsharbel.com/b</loc><lastmod>2026-12-01</lastmod>',out)
 def test_same_or_newer_date_is_byte_stable(self):
  sm=self.SM.replace('2026-12-01','2026-12-04')
  self.assertEqual(sm,lm.restamp(sm,{'https://marsharbel.com/a','https://marsharbel.com/b'},'2026-12-04'))
  self.assertEqual(sm,lm.restamp(sm,{'https://marsharbel.com/a'},'2026-12-03'))
 def test_restamped_value_passes_the_freshness_skew(self):
  out=lm.restamp(self.SM,{'https://marsharbel.com/a'},'2026-12-04')
  self.assertEqual(out.count('<lastmod>2026-12-04</lastmod>'),1)

class SitemapUtcRolloverTests(unittest.TestCase):
 def test_compose_then_regenerate_and_keep_fresh_tomorrow(self):
  # Actual Git history; source date and the UTC clock cross midnight, but a
  # fresh committed result stays fresh and regeneration stays byte-identical.
  with tempfile.TemporaryDirectory() as d:
   root = Path(d)
   def commit(message, when):
    env = dict(os.environ, GIT_AUTHOR_DATE=when, GIT_COMMITTER_DATE=when)
    subprocess.run(['git', '-C', d, 'add', '.'], check=True)
    subprocess.run(['git', '-C', d, '-c', 'user.name=fixture', '-c',
                    'user.email=fixture@example.invalid', 'commit', '-qm', message],
                   env=env, check=True)
   lm.git(root, 'init', '-q')
   page = root / 'christmas-week.html'
   other = root / 'other.html'
   sitemap = root / 'sitemap.xml'
   old = ('<urlset><url><loc>https://marsharbel.com/christmas-week</loc>'
          '<lastmod>2026-12-11</lastmod></url>'
          '<url><loc>https://marsharbel.com/other</loc>'
          '<lastmod>2026-12-11</lastmod></url></urlset>')
   page.write_text('original')
   other.write_text('unrelated')
   sitemap.write_text(old)
   commit('stage', '2026-12-11T12:00:00Z')
   base = lm.git(root, 'rev-parse', 'HEAD')
   class Today(date):
    @classmethod
    def today(cls):
     return cls(2026, 12, 14)
   with patch.dict(os.environ, {'SITEMAP_BASELINE': base}, clear=False), patch.object(lm, 'date', Today):
    self.assertFalse(lm.update(root))
   # This is the late served-page change the early pass did not see.
   page.write_text('final composed layout')
   commit('page change after UTC midnight', '2026-12-15T00:01:00Z')
   class Tomorrow(date):
    @classmethod
    def today(cls):
     return cls(2026, 12, 15)
   class DayAfter(date):
    @classmethod
    def today(cls):
     return cls(2026, 12, 16)
   with patch.object(lm, 'date', Tomorrow):
    stale = lm.validate(root, baseline=base)
    self.assertEqual(len(stale), 1)
    self.assertIn('2026-12-11 < 2026-12-15', stale[0])
    self.assertTrue(lm.update(root, baseline=base))
    fresh = sitemap.read_text()
    self.assertEqual(dict((url, stamp) for _, url, stamp in lm.entries(fresh)), {
      'https://marsharbel.com/christmas-week': '2026-12-15',
      'https://marsharbel.com/other': '2026-12-11',
    })
    self.assertEqual(lm.validate(root, baseline=base), [])
   commit('canonical final sitemap', '2026-12-15T00:02:00Z')
   with patch.object(lm, 'date', DayAfter):
    self.assertEqual(lm.validate(root, baseline=base), [])
    self.assertFalse(lm.update(root, baseline=base))
    self.assertEqual(sitemap.read_text(), fresh)
    self.assertEqual(len(lm.validate(root, text=old, baseline=base)), 1)
    self.assertTrue(any('in the future' in e for e in lm.validate(
      root, text=fresh.replace('2026-12-15', '2026-12-17'), baseline=base)))
    self.assertTrue(any('missing lastmod' in e for e in lm.validate(
      root, text=fresh.replace('<lastmod>2026-12-15</lastmod>', ''), baseline=base)))

 def test_prep_and_sync_check_the_final_sitemap(self):
  prep = (ROOT / 'scripts/ci/prepush_regen.sh').read_text()
  self.assertEqual(prep.count('gen sitemap-lastmod'), 1)
  self.assertLess(prep.index('gen pages-fixed-point'), prep.index('gen sitemap-lastmod'))
  sync = (ROOT / 'scripts/ci/sync_pr_with_stage.sh').read_text()
  self.assertIn('BASE_BRANCH="${AUTOSYNC_BASE:-stage}"', sync)
  final_check = 'sitemap_lastmod.py --check --baseline "origin/$BASE_BRANCH" || exit 1'
  self.assertLess(sync.index('shared derived regen failed'), sync.index(final_check))
  self.assertLess(sync.index(final_check), sync.rindex('Regenerate derived files after merging stage'))

if __name__=='__main__':unittest.main()
