"""Finite MB16 home discovery deltas, never broad hash refreshes."""
import copy
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'scripts'))
from i18n import mb16_home_continuation as m

class MB16HomeContinuation(unittest.TestCase):
    def setUp(self):
        self.originals={p:m.git(ROOT,'show',m.BASE+':'+p)for p in m.PATHS}
    def test_roundtrip_footer_alternate_and_combined(self):
        for path,raw in self.originals.items():
            for form in (None,'sorted','generator'):
                for alt in ((False,True)if path=='index.html'else(False,)):
                    self.assertEqual(m.verify_delta(path,raw,m.derive(path,raw,form,alt)),raw)
    def test_actual_generator_and_control_serializers(self):
        import importlib.util
        from i18n.same_page_injection import inject_control
        spec=importlib.util.spec_from_file_location('mb16_serializer_builder',ROOT/'scripts/build-international.py')
        builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(builder)
        registry=json.loads((ROOT/'locales/registry.json').read_text())
        manifest=json.loads((ROOT/'same-page-manifest.js').read_text().removeprefix('window.SC_SAME_PAGE_MANIFEST = ').rstrip(';\n'))
        copy=json.loads((ROOT/'locales/same-page-copy.json').read_text())
        for path,raw in self.originals.items():
            text=builder.replace_block(raw.decode(),'i18n-navigation',builder.footer_locale_bar(registry))
            if path=='index.html':text=builder.replace_block(text,'i18n-alternates',builder.alternate_links(registry))
            self.assertEqual(m.verify_delta(path,raw,text.encode()),raw)
            final=inject_control(text,ROOT,manifest,copy)
            self.assertEqual(m.verify_delta(path,raw,final.encode()),raw)

    def test_outside_and_inside_mutations_reject_regardless_of_hash(self):
        for path,raw in self.originals.items():
            good=m.derive(path,raw,'sorted',path=='index.html')
            for changed in (good.replace(b'<main',b'<main data-drift="1"',1),good.replace('简体中文'.encode(),b'Changed',1),good.replace(b'hreflang="zh-Hans"',b'hreflang="foreign"',1),good.replace(b'href="/zh-Hans/"',b'href="https://foreign.invalid/"',1),good.replace(b'<nav aria-label="Languages"',b'<nav data-extra="1" aria-label="Languages"',1)):
                forged={'sha256':m.sha(changed)}
                self.assertEqual(forged['sha256'],hashlib.sha256(changed).hexdigest())
                with self.assertRaises(ValueError):m.verify_delta(path,raw,changed)
    def test_christmas_novena_is_one_exact_addition(self):
        from i18n.christmas_novena_continuation import PATH, BEFORE, AFTER, INSERT, strip
        from i18n.free_books_links import strip as strip_books
        full = (ROOT / PATH).read_bytes()
        # Isolate the older exact landmark only after proving the exact new link.
        current = strip_books(PATH, full)
        prior = strip(PATH, current)
        self.assertEqual(prior.count(BEFORE + AFTER), 1)
        self.assertEqual(prior.replace(BEFORE + AFTER, BEFORE + INSERT + AFTER, 1), current)
        self.assertEqual(strip('ar/novena.html', current), current)
        for wrong in (current.replace(b'December 16 to 24', b'December 15 to 23', 1),
                      current.replace(b'href="/saint-charbel-christmas-week"', b'href="/news"', 1),
                      current.replace(b'aria-labelledby="christmas-week-novena-link"', b'aria-labelledby="wrong"', 1),
                      current + INSERT, prior + INSERT):
            with self.assertRaisesRegex(ValueError, 'noncanonical'):
                strip(PATH, wrong)
        canon = m.preimage(ROOT, PATH, full)
        self.assertEqual(canon, m.preimage(ROOT, PATH, current))
        self.assertEqual(canon, m.preimage(ROOT, PATH, prior))
        with self.assertRaisesRegex(ValueError, 'differs outside'):
            m.preimage(ROOT, PATH, current.replace(b'<main ', b'<main data-drift="1" ', 1))
        self.assertNotIn(INSERT, (ROOT / 'ar/novena.html').read_bytes())

    def test_christmas_home_is_one_exact_addition(self):
        from i18n.christmas_home_continuation import PATH, AFTER, INSERT, strip
        from i18n.charbel_files_latest_home import preimage as latest_episode_preimage
        # Isolate the historical Christmas operation after proving the exact new card.
        # The card left the page with the new order, so this reads the page in the old one.
        from i18n.home_order import restore
        current = latest_episode_preimage(PATH, restore(PATH, (ROOT / PATH).read_bytes()), ROOT)
        prior = strip(PATH, current)
        self.assertEqual(prior.count(AFTER), 1)
        self.assertEqual(prior.replace(AFTER, INSERT + AFTER, 1), current)
        arabic = (ROOT / 'ar/index.html').read_bytes()
        self.assertEqual(strip('ar/index.html', arabic), arabic)
        for wrong in (current.replace(b'December 16 to 24', b'December 15 to 23', 1),
                      current.replace(b'href="/saint-charbel-christmas-week"', b'href="/news"', 1),
                      current + INSERT, prior + INSERT):
            with self.assertRaisesRegex(ValueError, 'noncanonical'):
                strip(PATH, wrong)
        canon = m.preimage(ROOT, PATH, current)
        self.assertEqual(canon, m.preimage(ROOT, PATH, prior))
        with self.assertRaisesRegex(ValueError, 'differs outside'):
            m.preimage(ROOT, PATH, current.replace(b'<main ', b'<main data-drift="1" ', 1))
        self.assertNotIn(INSERT, (ROOT / 'ar/index.html').read_bytes())

    def test_gitless_christmas_home_uses_the_same_pinned_master(self):
        import shutil
        from i18n.christmas_home_continuation import PATH, INSERT, strip
        from i18n.charbel_files_latest_home import preimage as latest_episode_preimage
        from i18n.keyed_master import apply_keyed_master
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copytree(ROOT / 'locales', root / 'locales')
            (root / 'scripts/i18n').mkdir(parents=True)
            for rel in (m.MODULE, 'scripts/build-international.py', 'scripts/i18n/same_page_injection.py'):
                shutil.copyfile(ROOT / rel, root / rel)
            # This old export fixture tests Christmas in isolation, not the latest slot.
            from i18n.home_order import restore
            current = latest_episode_preimage(PATH, restore(PATH, (ROOT / PATH).read_bytes()), ROOT)
            self.assertEqual(current.count(INSERT), 1)
            self.assertFalse((root / '.git').exists())
            out = root / PATH
            out.write_bytes(current)
            exact, localized, _ = apply_keyed_master(root, 'home', 'ar')
            out.write_bytes(strip(PATH, current))
            original, localized_original, _ = apply_keyed_master(root, 'home', 'ar')
            self.assertEqual(exact, original)
            self.assertEqual(str(localized), str(localized_original))
            out.write_bytes(current.replace(INSERT, INSERT.replace(b'December 16 to 24', b'December 17 to 24'), 1))
            with self.assertRaisesRegex(ValueError, 'Christmas Home: noncanonical'):
                apply_keyed_master(root, 'home', 'ar')
            out.write_bytes(current.replace(b'<main ', b'<main data-drift="1" ', 1))
            with self.assertRaisesRegex(ValueError, 'home master changed'):
                apply_keyed_master(root, 'home', 'ar')

    def test_christmas_prayers_exact_outside_main(self):
        from i18n.christmas_prayers_continuation import PATH, BEFORE, AFTER, INSERT, strip
        current = (ROOT / PATH).read_bytes()
        prior = strip(PATH, current)
        self.assertEqual(prior.count(BEFORE + AFTER), 1)
        self.assertEqual(prior.replace(BEFORE + AFTER, BEFORE + INSERT + AFTER, 1), current)
        self.assertEqual(current.split(b'</main>', 1)[0], prior.split(b'</main>', 1)[0])
        self.assertEqual(m.preimage(ROOT, PATH, current), m.preimage(ROOT, PATH, prior))
        for wrong in (current.replace(b'Christmas Week', b'Advent', 1),
                      current.replace(b'href="/saint-charbel-christmas-week"', b'href="/news"', 1),
                      current.replace(BEFORE + INSERT + AFTER, INSERT + BEFORE + AFTER, 1),
                      current + INSERT, prior + INSERT):
            with self.assertRaisesRegex(ValueError, 'noncanonical'):
                strip(PATH, wrong)
        self.assertNotIn(INSERT, (ROOT / 'ar/prayers.html').read_bytes())

    def test_no_delta_passthrough_is_not_outside_edit_normalization(self):
        temp,root,git,base=self.native_fixture()
        try:
            path='history.html';raw=self.originals[path]
            outside=raw.replace(b'<main',b'<main data-unreviewed="1"',1)
            (root/path).write_bytes(outside);git('add','.');git('commit','-qm','outside fixture')
            with patch.object(m,'BASE',base):
                self.assertEqual(m.preimage(root,path,outside),outside)
                self.assertNotEqual(m.sha(m.preimage(root,path,outside)),m.sha(raw))
                mixed=m.derive(path,outside,'sorted')
                (root/path).write_bytes(mixed)
                with self.assertRaises(ValueError):m.preimage(root,path,mixed)
        finally:temp.cleanup()

    def test_marker_and_alternate_negatives(self):
        raw=self.originals['index.html'];good=m.derive('index.html',raw,'sorted',True)
        a,z=m.span(good,b'i18n-navigation',b'footer');block=good[a:z]
        head_a,head_z=m.span(good,b'i18n-alternates',b'head');alt=good[head_a:head_z]
        cases=[good+block,good.replace(block,b'',1),block+good.replace(block,b'',1),good+alt,good.replace(alt,b'',1),good.replace(b'hreflang="zh-Hans" href="https://marsharbel.com/zh-Hans/"',b'hreflang="zh-Hans" href="https://foreign.invalid/"',1),good.replace(alt,alt.replace(b'hreflang="fr"',b'hreflang="extra"'),1)]
        lines=alt.splitlines();lines[1],lines[2]=lines[2],lines[1];cases.append(good.replace(alt,b'\n'.join(lines),1))
        for changed in cases:
            with self.assertRaises(ValueError):m.verify_delta('index.html',raw,changed)
        with self.assertRaises(ValueError):m.derive('history.html',self.originals['history.html'],add_alternate=True)
    def test_exact_generated_saint_composition_and_fail_closed(self):
        from i18n import mb16_saint_home as saint
        import shutil
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for rel in [saint.MODULE, *saint.INPUTS]:
                target = root / rel
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ROOT / rel, target)
            # A new finite test date, with existing fixture copy. No claim of
            # reviewed editorial content is made by this generator proof.
            manifest = json.loads((root / 'locales/saint-of-day.json').read_text())
            copy_path = root / 'locales/en/saint-of-day.json'
            copies = json.loads(copy_path.read_text())
            old = sorted(manifest['entries'])[0]
            manifest['entries'] = {'2026-11-25': manifest['entries'][old]}
            copies = {'2026-11-25': copies[old]}
            (root / 'locales/saint-of-day.json').write_text(json.dumps(manifest))
            copy_path.write_text(json.dumps(copies))
            original = self.originals['index.html']
            good = m.derive('index.html', original, 'sorted', True)
            a, z = saint.span(good)
            candidate = good[:a] + saint.generated_block(root) + good[z:]
            restored = saint.restore(root, original, candidate)
            self.assertEqual(m.verify_delta('index.html', original, restored), original)
            pinned = saint.reapply(original, candidate)
            self.assertNotEqual(pinned, original)
            self.assertEqual(saint.reapply(restored, candidate), candidate)
            for bad in (candidate.replace(b'<main', b'<main data-drift="1"', 1),
                        candidate.replace(b'href="/zh-Hans/"', b'href="/foreign/"', 1)):
                with self.assertRaises(ValueError):
                    m.verify_delta('index.html', original, saint.restore(root, original, bad))
            for bad in (candidate.replace(b'data-saint-date="2026-11-25"', b'data-saint-date="2026-11-26"', 1),
                        candidate + saint.START, candidate.replace(saint.END, b'', 1),
                        candidate.replace(b'<!-- saint-of-day:start -->', b'', 1)):
                with self.assertRaises(ValueError): saint.restore(root, original, bad)
            template = root / 'templates/saint-of-day/home.html'
            raw = template.read_bytes()
            template.write_bytes(raw + b' ')
            with self.assertRaisesRegex(ValueError, 'fixed generator/template changed'):
                saint.restore(root, original, candidate)
            template.write_bytes(raw)
            template.rename(template.with_suffix('.held'))
            template.symlink_to(template.with_suffix('.held'))
            with self.assertRaisesRegex(ValueError, 'nonregular'):
                saint.restore(root, original, candidate)


    def test_title_h1_layer_roundtrip_and_fail_closed(self):
        from i18n import mb16_title_home as title
        original = self.originals['index.html']
        record = json.loads((ROOT / title.RECORD).read_bytes())
        self.assertEqual(record['base'], m.BASE)
        self.assertEqual(record['paths']['index.html'], hashlib.sha256(original).hexdigest())
        candidate = title.derive(original)
        self.assertEqual(candidate.count(title.NEW_TITLE.encode()), 4)
        self.assertEqual(candidate.count(title.NEW_H1.encode()), 1)
        self.assertEqual(title.strip_edits(candidate), original)
        self.assertEqual(title.strip_edits(original), original)
        self.assertEqual(title.verify_delta(original, candidate), original)
        for bad in (candidate.replace(title.NEW_TITLE.encode(), b'X', 1), candidate + b' '):
            with self.assertRaises(ValueError):
                title.verify_delta(original, bad)
        short = candidate.replace(title.NEW_TITLE.encode(), b'', 1)
        with self.assertRaises(ValueError):
            title.strip_edits(short)

    def test_title_h1_composes_with_home_and_saint_proof(self):
        from i18n import mb16_saint_home as saint
        from i18n import mb16_title_home as title
        original = self.originals['index.html']
        derived = title.derive(original)
        a, z = saint.span(derived)
        full = derived[:a] + saint.generated_block(ROOT) + derived[z:]
        restored = title.strip_edits(saint.restore(ROOT, original, full))
        self.assertEqual(m.verify_delta('index.html', original, restored), original)
        self.assertEqual(title.derive(saint.reapply(original, full)), full)
        for bad in (full.replace(title.NEW_TITLE.encode(), b'Other', 1), full + b'\n'):
            with self.assertRaises(ValueError):
                m.verify_delta('index.html', original, title.strip_edits(saint.restore(ROOT, original, bad)))

    def test_native_saint_snapshots_and_build_candidate(self):
        from i18n import mb16_saint_home as saint
        import shutil
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            subprocess.run(['git', 'clone', '--quiet', '--shared', str(ROOT), str(root)], check=True)
            def git(*args):
                return subprocess.check_output(['git', '-C', str(root), '-c', 'user.name=Fixture',
                    '-c', 'user.email=fixture@example.invalid', *args], stderr=subprocess.PIPE)
            # Generate a new data-only pack in a native tree before committing.
            path = root / 'locales/saint-of-day.json'
            manifest = json.loads(path.read_text())
            old = sorted(manifest['entries'])[0]
            manifest['entries'] = {'2026-11-25': manifest['entries'][old]}
            path.write_text(json.dumps(manifest))
            path = root / 'locales/en/saint-of-day.json'
            copies = json.loads(path.read_text())
            path.write_text(json.dumps({'2026-11-25': copies[old]}))
            raw = (root / 'index.html').read_bytes()
            a, z = saint.span(raw)
            candidate = raw[:a] + saint.generated_block(root) + raw[z:]
            (root / 'index.html').write_bytes(candidate)
            pinned = m.preimage(root, 'index.html', candidate)
            from i18n import mb16_title_home as title
            self.assertEqual(saint.span(title.strip_edits(pinned))[0], saint.span(self.originals['index.html'])[0])
            self.assertIn(b'2026-11-25', pinned)
            git('add', 'index.html', 'locales/saint-of-day.json', 'locales/en/saint-of-day.json')
            git('commit', '-qm', 'native generated saint fixture')
            self.assertEqual(m.preimage(root, 'index.html', candidate), pinned)
            wrong = candidate.replace(b'data-saint-date="2026-11-25"', b'data-saint-date="2026-11-26"', 1)
            (root / 'index.html').write_bytes(wrong)
            with self.assertRaises(ValueError): m.preimage(root, 'index.html', wrong)
            (root / 'index.html').write_bytes(candidate)
            control = root / saint.MODULE
            control.write_bytes(control.read_bytes() + b' ')
            with self.assertRaisesRegex(ValueError, 'module differs from native HEAD'):
                m.preimage(root, 'index.html', candidate)

    def native_fixture(self):
        temp=tempfile.TemporaryDirectory();root=Path(temp.name)
        def git(*args):return subprocess.check_output(['git','-C',str(root),'-c','user.name=Fixture','-c','user.email=fixture@example.invalid',*args],stderr=subprocess.PIPE)
        git('init','-q')
        files={p:raw for p,raw in self.originals.items()}
        for p in [m.MODULE,'scripts/build-international.py','scripts/i18n/same_page_injection.py','locales/registry.json']:files[p]=(ROOT/p).read_bytes()
        from i18n.secret_prayers_registry_continuation import registry_preimage
        files['locales/registry.json']=registry_preimage(ROOT,files['locales/registry.json'])
        for p,raw in files.items():(root/p).parent.mkdir(parents=True,exist_ok=True);(root/p).write_bytes(raw)
        git('add','.');git('commit','-qm','base');base=git('rev-parse','HEAD').decode().strip()
        record=json.loads((ROOT/m.RECORD).read_bytes());record['base']=base
        for key,p in [('registrySha256','locales/registry.json'),('generatorSha256','scripts/build-international.py'),('controlSha256','scripts/i18n/same_page_injection.py')]:record[key]=m.sha((root/p).read_bytes())
        (root/m.RECORD).write_text(json.dumps(record));git('add','.');git('commit','-qm','record')
        return temp,root,git,base
    def test_native_every_proof_input_symlink_and_parent_symlink_rejected(self):
        temp,root,git,base=self.native_fixture()
        try:
            path='visit-annaya.html';raw=self.originals[path];good=m.derive(path,raw,'sorted')
            with patch.object(m,'BASE',base):
                for rel in [m.RECORD,m.MODULE,'locales/registry.json','scripts/build-international.py','scripts/i18n/same_page_injection.py',path]:
                    file=root/rel;payload=file.read_bytes();target=root/'same-bytes';target.write_bytes(payload)
                    file.unlink();file.symlink_to(target)
                    with self.assertRaisesRegex(ValueError,'nonregular'):m.preimage(root,path,good)
                    file.unlink();file.write_bytes(payload);target.unlink()
                parent=root/'scripts/i18n';parent.rename(root/'i18n-held');parent.symlink_to(root/'i18n-held',target_is_directory=True)
                with self.assertRaisesRegex(ValueError,'symlink proof parent'):m.preimage(root,path,good)
        finally:temp.cleanup()

    def test_native_binding_no_memo_and_symlink_and_export(self):
        temp,root,git,base=self.native_fixture()
        try:
            path='visit-annaya.html';raw=self.originals[path];good=m.derive(path,raw,'sorted')
            with patch.object(m,'BASE',base):
                self.assertEqual(m.preimage(root,path,good),raw)
                (root/path).write_bytes(good);self.assertEqual(m.preimage(root,path,good),raw)
                (root/path).write_bytes(good.replace(b'<main',b'<main data-bad="1"',1))
                with self.assertRaises(ValueError):m.preimage(root,path,good)
                (root/path).write_bytes(raw)
                record=root/m.RECORD;old=record.read_bytes();record.unlink();record.symlink_to(root/'locales/registry.json')
                with self.assertRaises(ValueError):m.preimage(root,path,good)
                record.unlink();record.write_bytes(old)
                cfg=root/'locales/registry.json';original=cfg.read_bytes();r=json.loads(original);r['locales']['fr']['home']='/foreign/';cfg.write_text(json.dumps(r));data=json.loads(record.read_bytes());data['registrySha256']=m.sha(cfg.read_bytes());record.write_text(json.dumps(data));git('add','.');git('commit','-qm','forged registry hash')
                with self.assertRaises(ValueError):m.preimage(root,path,good)
                cfg.write_bytes(original);record.write_bytes(old);git('add','.');git('commit','-qm','restore fixture')
                (root/'.git').rename(root/'.git-hidden')
                with self.assertRaises(ValueError):m.preimage(root,path,good)
        finally:temp.cleanup()

class LucyRegistryUnion(unittest.TestCase):
 def test_finite_union_preserves_original_pin(self):
  from i18n.secret_prayers_registry_continuation import registry_preimage,ORIGINAL_SHA256
  from i18n.lucy_registry_continuation import FAMILY
  import hashlib,json,copy
  raw=(ROOT/'locales/registry.json').read_bytes()
  self.assertEqual(hashlib.sha256(registry_preimage(ROOT,raw)).hexdigest(),ORIGINAL_SHA256)
  data=json.loads(raw)
  if 'lucy-story-master' in data['pageMirrors']:
   self.assertEqual(data['pageMirrors'].pop('lucy-story-master'),FAMILY)
   removed=(json.dumps(data,ensure_ascii=False,indent=1)+'\n').encode()
   self.assertEqual(hashlib.sha256(registry_preimage(ROOT,removed)).hexdigest(),ORIGINAL_SHA256)
  data['pageMirrors']['lucy-story-master']=copy.deepcopy(FAMILY)
  added=(json.dumps(data,ensure_ascii=False,indent=1)+'\n').encode()
  self.assertEqual(hashlib.sha256(registry_preimage(ROOT,added)).hexdigest(),ORIGINAL_SHA256)
  for field,value in [('master','foreign.html'),('routes',{'ar':'/ar/lucy-story'}),('renderLocales',['ar'])]:
   bad=copy.deepcopy(data);bad['pageMirrors']['lucy-story-master'][field]=value
   with self.assertRaises(ValueError):registry_preimage(ROOT,(json.dumps(bad,ensure_ascii=False,indent=1)+'\n').encode())
  bad=copy.deepcopy(data);bad['pageMirrors']['foreign-master']=FAMILY
  with self.assertRaises(ValueError):registry_preimage(ROOT,(json.dumps(bad,ensure_ascii=False,indent=1)+'\n').encode())

class LatestEpisodeHomeTest(unittest.TestCase):
    def test_strip_is_exact_english_only_and_rejects_mutations(self):
        from i18n import charbel_files_latest_home as episode
        from i18n.home_order import restore
        original = restore(episode.PATH, (ROOT / episode.PATH).read_bytes())
        block = episode.card(ROOT)
        clean = episode.preimage(episode.PATH, original, ROOT)
        close, intro = episode.ANCHOR.split(b'\n', 1)
        self.assertEqual(clean.replace(episode.ANCHOR, close + b'\n' + block + intro, 1), original)
        old_slot = b'  <main id="main-content"'
        for wrong in (
            original.replace(block, block + block),
            clean + block,
            clean.replace(old_slot, block + old_slot, 1),
            original.replace(block, block.replace(b'youtu.be/', b'example.com/')),
            original.replace(block, block.replace(b'bekaa-kafra-winter.webp', b'other.webp')),
            original.replace(block, block.replace(b'loading="lazy"', b'fetchpriority="high"')),
            original.replace(block, block.replace(b'latest-episode-title', b'wrong-title')),
            original.replace(block, block.replace(b'Then Called His Life', b'Wrong wording')),
            original.replace(block + intro, b'    <section></section>\n' + block + intro),
        ):
            with self.subTest(byte_count=len(wrong)), self.assertRaisesRegex(ValueError, 'noncanonical strip'):
                episode.preimage(episode.PATH, wrong, ROOT)
        with self.assertRaisesRegex(ValueError, 'English homepage only'):
            episode.preimage('ar/index.html', original, ROOT)
        registry = json.loads((ROOT / 'locales/registry.json').read_text())
        for code in registry['locales']:
            if code != 'en':
                self.assertNotIn(episode.MARKER, (ROOT / code / 'index.html').read_bytes(), code)

    def test_option_one_copy_and_commons_credit_remain_one_watch_link(self):
        from bs4 import BeautifulSoup
        from i18n import charbel_files_latest_home as episode
        strip = BeautifulSoup(episode.card(ROOT).decode('utf-8'), 'html.parser').aside
        self.assertEqual(strip.select_one('#latest-episode-title').get_text(),
                         'Part 1: A Pope Canonized Saint Charbel, Then Called His Life "Perplexing"')
        self.assertEqual(strip.select_one('.sc-latest-episode-label').get_text(),
                         'Watch on YouTube · Charbel Files')
        watch, credit = strip.find_all('a')
        self.assertEqual(watch['href'], 'https://youtu.be/ntpo0FcDFDk')
        self.assertEqual(credit['href'], 'https://commons.wikimedia.org/wiki/File:Bekaa_Kafra_winter.jpg')
        self.assertEqual(watch.img['src'], './media/tour/bekaa-kafra-winter.webp')
        self.assertNotIn('C. 1851', strip.get_text())

    def test_ar2_home_proof_excludes_only_this_english_strip(self):
        from i18n import charbel_files_latest_home as episode
        from i18n.ar2_equivalence import reviewed_english_home
        from i18n.reviewed_history import digest
        text = (ROOT / episode.PATH).read_text()
        card = episode.card(ROOT).decode()
        self.assertEqual(text.count(card), 1)
        unscoped = text.replace(card, '')
        self.assertNotEqual(digest(text), digest(unscoped))
        self.assertEqual(digest(reviewed_english_home(ROOT, text)), digest(unscoped))
        self.assertNotIn('latest-episode-title', reviewed_english_home(ROOT, text))
        with self.assertRaisesRegex(ValueError, 'noncanonical strip'):
            reviewed_english_home(ROOT, text.replace('youtu.be/', 'example.com/'))

    def test_latest_episode_data_rejects_invalid_and_duplicate_inputs(self):
        import tempfile
        from i18n import charbel_files_latest_home as episode
        with tempfile.TemporaryDirectory() as tmp:
            catalog = Path(tmp) / episode.CATALOG
            catalog.parent.mkdir(parents=True)
            real = (ROOT / episode.CATALOG).read_text()
            for bad in (
                real.replace(episode.VIDEO_ID, 'bad id'),
                real.replace(episode.VIDEO_ID, 'abcdefghijk'),
                real.replace('"watch": "Watch"', '"watch": "Other"'),
                real.replace('"watch": "Watch"', '"wrongKey": "Watch"'),
                real.replace('"watch": "Watch"', '"watch": "Watch", "watch": "Watch"'),
            ):
                catalog.write_text(bad)
                with self.assertRaises(ValueError):
                    episode.card(tmp)
            valid = json.loads(real)
            valid['copy']['title'] = 'A & <B>'
            catalog.write_text(json.dumps(valid))
            self.assertIn(b'A &amp; &lt;B&gt;', episode.card(tmp))
            catalog.unlink()
            catalog.symlink_to(ROOT / episode.CATALOG)
            with self.assertRaisesRegex(ValueError, 'nonregular English record'):
                episode.card(tmp)

    def test_missing_projection_and_non_native_record_do_not_qualify(self):
        from unittest.mock import patch
        from i18n import charbel_files_latest_home as episode
        from i18n import mb16_home_continuation
        from i18n.home_order import restore
        raw = restore(episode.PATH, (ROOT / episode.PATH).read_bytes())
        clean = episode.preimage(episode.PATH, raw, ROOT)
        head = mb16_home_continuation.git(ROOT, 'rev-parse', 'HEAD').decode().strip()
        episode.verify_native(ROOT, head, raw, raw)
        with self.assertRaisesRegex(ValueError, 'strip missing'):
            episode.verify_native(ROOT, head, raw, clean)
        native_git = mb16_home_continuation.git
        def stale_catalog(root, *args):
            if args[-1].endswith(':' + episode.CATALOG):
                return b'{}'
            return native_git(root, *args)
        with patch.object(mb16_home_continuation, 'git', stale_catalog), self.assertRaisesRegex(ValueError, 'differs from native HEAD'):
            episode.verify_native(ROOT, head, raw, raw)

if __name__=='__main__':unittest.main()
