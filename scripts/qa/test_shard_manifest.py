#!/usr/bin/env python3
"""Completeness gate for scripts/qa/shard-manifest.tsv.

The manifest decides which steps run_full_qa.sh --shard K/N executes, so an
incomplete or stale manifest would silently drop coverage. This test derives
the ground-truth inventory by EXECUTING the script's own expansion
(--list-steps, which walks the same qa_step/index code path, including the
17-item mirror loop, the litany_mirror pipefail special case, and the
--skip-i18n-test consumed slot) and asserts index+command PAIRS, not call
sites and not a command set: a reordered, edited, added or removed step must
fail this gate. Fail closed, always.

StepWiring checks the script itself: a check that is not a step of its own is
invisible to the manifest, and its failure can go unnoticed.
"""
import importlib.util
import os
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = 'scripts/qa/run_full_qa.sh'
MANIFEST = ROOT / 'scripts/qa/shard-manifest.tsv'
SHARDS = 8

def list_steps(skip):
    out = subprocess.run(['bash', SCRIPT, '--list-steps'] + (['--skip-i18n-test'] if skip else []),
                         capture_output=True, text=True, cwd=ROOT)
    if out.returncode != 0:
        raise AssertionError('--list-steps failed: ' + out.stderr[-500:])
    pairs = {}
    for line in out.stdout.splitlines():
        if '\t' not in line:
            continue
        idx, cmd = line.split('\t', 1)
        if idx.isdigit():
            pairs[int(idx)] = cmd
    return pairs

def manifest_rows():
    rows = {}
    for line in MANIFEST.read_text().splitlines():
        if not line or line.startswith('#'):
            continue
        idx, shard, secs, cmd = line.split('\t', 3)
        rows[int(idx)] = (int(shard), int(secs), cmd)
    return rows

class ShardManifestCompleteness(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.full = list_steps(False)
        cls.skip = list_steps(True)
        cls.manifest = manifest_rows()

    def test_runtime_expansion_shape(self):
        # 174 slots in file order, indices dense 0..173.
        self.assertEqual(sorted(self.full), list(range(len(self.full))))
        self.assertEqual(len(self.full), 174)
        # Under --skip-i18n-test exactly one slot is consumed but unexecuted,
        # and it is the i18n:test slot.
        consumed = sorted(set(self.full) - set(self.skip))
        self.assertEqual(len(consumed), 1)
        self.assertEqual(self.full[consumed[0]], 'npm run i18n:test')
        self.assertEqual(len(self.skip), 173)
        for command in (
            'python3 -m unittest discover -s scripts/qa -p test_movie_family_continuation.py',
            'node scripts/tests/movie-model-routing.cjs',
            'python3 -m unittest discover -s scripts/qa -p test_movie_equivalence.py',
            'python3 scripts/build_saint_day_archive.py --check',
            'python3 -m unittest discover -s scripts/qa -p test_saint_archive_history.py',
            'python3 -m unittest discover -s scripts/qa -p test_film_freshness_nov11.py',
            'python3 -m unittest discover -s scripts/qa -p test_rosary_books_pairing.py',
            'node scripts/tests/same_page_rosary_books.cjs',
            'python3 scripts/qa/check_content_schemas.py',
            'python3 -m unittest discover -s scripts/qa -p test_content_schemas.py',
            # Ran outside qa_step, in every shard, until they became steps.
            'python3 scripts/qa/test_arabic_prayer_discovery_composition.py',
            'python3 scripts/qa/test_arabic_prayer_registry_continuation.py',
            'python3 scripts/qa/test_secret_prayers_en_release.py',
            'python3 scripts/qa/test_secret_prayers_ar_fr_release.py',
            'python3 scripts/qa/test_secret_prayer_pairing.py',
            'python3 scripts/qa/test_secret_creator_bidi.py',
            # Were one line, joined with &&.
            'node scripts/content-api/extract-news-from-homes.mjs --check',
            'node scripts/content-api/extract-news-feed.mjs --check',
        ):
            self.assertEqual(list(self.full.values()).count(command), 1)
            self.assertEqual(list(self.skip.values()).count(command), 1)
        # The 17-item mirror loop is present in the expansion (order-sensitive):
        # litany_mirror runs through its pipefail wrapper, not a bare unittest call.
        # The citation gate is present exactly once, by exact command identity.
        citation = [c for c in self.full.values() if c == 'python3 scripts/qa/check_citation_amendment.py']
        self.assertEqual(len(citation), 1)
        litany = [c for c in self.full.values() if 'litany' in c]
        self.assertEqual(len(litany), 1)
        self.assertIn('pipefail', litany[0])
        self.assertIn('tmp/litany.txt', litany[0])

    def test_manifest_covers_every_slot_exactly_once_with_matching_pairs(self):
        self.assertEqual(sorted(self.manifest), sorted(self.full),
                         'manifest indices must equal the runtime expansion, exactly once each')
        for idx, cmd in self.full.items():
            shard, secs, mcmd = self.manifest[idx]
            self.assertEqual(mcmd, cmd, f'index {idx}: manifest command does not match the runtime step')
            self.assertGreaterEqual(shard, 0)
            self.assertLess(shard, SHARDS)
            self.assertGreaterEqual(secs, 0)

    def test_runtime_shard_selection_is_disjoint_and_complete(self):
        # Drive the script's own selection path: --list-steps --shard K/N runs
        # the same manifest lookup (and fail-closed checks) as execution. The
        # eight shard lists must partition the skip-i18n runtime inventory.
        seen = []
        for k in range(SHARDS):
            out = subprocess.run(['bash', SCRIPT, '--list-steps', '--skip-i18n-test', '--shard', f'{k}/{SHARDS}'],
                                 capture_output=True, text=True, cwd=ROOT)
            if out.returncode != 0:
                raise AssertionError(f'--list-steps --shard {k}/{SHARDS} failed: {out.stderr[-500:]}')
            seen += [int(l.split('\t', 1)[0]) for l in out.stdout.splitlines()
                     if '\t' in l and l.split('\t', 1)[0].isdigit()]
        self.assertEqual(sorted(seen), sorted(self.skip),
                         'shard selections must cover every runtime step exactly once')

    def test_every_shard_non_empty(self):
        counts = {s: 0 for s in range(SHARDS)}
        for shard, _, _ in self.manifest.values():
            counts[shard] += 1
        empty = [s for s, n in counts.items() if n == 0]
        self.assertEqual(empty, [], f'shards with no steps: {empty}')

    def test_manifest_is_lpt_of_recorded_weights(self):
        # est_seconds is the packing weight. The consumed i18n:test slot is
        # recorded but packed at 0, matching build_shard_manifest.py: qa-shard
        # never runs it. A hand-edited shard column that is not this LPT fails.
        path = ROOT / 'scripts/qa/build_shard_manifest.py'
        spec = importlib.util.spec_from_file_location('build_shard_manifest', path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)

        def weight(idx):
            _shard, secs, cmd = self.manifest[idx]
            return 0 if cmd == 'npm run i18n:test' else secs

        assignment, _loads = mod.lpt_assignment(sorted(self.manifest), weight, SHARDS)
        for idx, (shard, _secs, cmd) in self.manifest.items():
            self.assertEqual(assignment[idx], shard, cmd)


NEWS = 'node scripts/content-api/extract-news-from-homes.mjs --check'
QUOTED = re.compile(r"'[^']*'" + '|"[^"]*"')
TOOLS = ('node', 'npm', 'npx', 'python3', 'env')


class StepWiring(unittest.TestCase):
    def test_every_check_is_a_step_of_its_own(self):
        for number, line in enumerate((ROOT / SCRIPT).read_text().splitlines(), 1):
            code = QUOTED.sub('Q', line).strip()
            if code.startswith('#'):
                continue
            where = f'{SCRIPT}:{number}: {line}'
            # The consumed i18n:test slot is the one line with a condition.
            if code.startswith('if [[ -n Q ]]; then STEP_INDEX='):
                self.assertTrue(code.endswith('else qa_step npm run i18n:test; fi'), where)
                continue
            words = code.split()
            if words[:1] == ['qa_step']:
                # With "qa_step A && B", bash ignores a failure of A, and B runs
                # in every shard and while the steps are only listed.
                self.assertNotRegex(code, r'[&|;<>]|\\$', where)
            else:
                self.assertNotIn('qa_step', words, where)
                self.assertNotIn((words or [''])[0], TOOLS + ('bash', 'sh'), where + ' runs outside qa_step')

    def run_copy(self, *options, broken=''):
        """Run a copy of the script. Every tool is a stand-in that records its call."""
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            (tmp / 'repo/scripts/qa').mkdir(parents=True)
            (tmp / 'bin').mkdir()
            for name in (SCRIPT, 'scripts/qa/shard-manifest.tsv'):
                shutil.copy(ROOT / name, tmp / 'repo' / name)
            subprocess.run(['git', 'init', '-q', str(tmp / 'repo')], check=True)
            for name in TOOLS:
                tool = tmp / 'bin' / name
                tool.write_text('#!/bin/bash\n'
                                f'call="{name} $*"\n'
                                'printf "%s\\n" "$call" >> "$CALLS"\n'
                                '[ "$call" != "$BROKEN" ]\n')
                tool.chmod(0o755)
            calls = tmp / 'calls'
            calls.write_text('')
            env = {k: v for k, v in os.environ.items() if k != 'CI' and not k.startswith(('GITHUB_', 'GIT_', 'SITEMAP_'))}
            env.update(PATH=f"{tmp / 'bin'}{os.pathsep}{env['PATH']}", CALLS=str(calls), BROKEN=broken)
            result = subprocess.run(['bash', SCRIPT, *options], cwd=tmp / 'repo', env=env, capture_output=True, text=True)
            return result, calls.read_text().splitlines()

    def test_listing_runs_no_check(self):
        result, calls = self.run_copy('--list-steps')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(calls, [])

    def test_a_failing_step_fails_its_shard(self):
        shard = [row[0] for row in manifest_rows().values() if row[2] == NEWS]
        self.assertEqual(len(shard), 1)
        options = ('--skip-i18n-test', '--shard', f'{shard[0]}/{SHARDS}')
        result, calls = self.run_copy(*options)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(calls.count(NEWS), 1)
        self.assertNotEqual(calls[-1], NEWS)
        result, calls = self.run_copy(*options, broken=NEWS)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(calls[-1], NEWS, 'the shard went on after a failed step')


if __name__ == '__main__':
    unittest.main()
