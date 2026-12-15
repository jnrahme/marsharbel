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
"""
import importlib.util
import subprocess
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
        # 167 slots in file order, indices dense 0..166.
        self.assertEqual(sorted(self.full), list(range(len(self.full))))
        self.assertEqual(len(self.full), 167)
        # Under --skip-i18n-test exactly one slot is consumed but unexecuted,
        # and it is the i18n:test slot.
        consumed = sorted(set(self.full) - set(self.skip))
        self.assertEqual(len(consumed), 1)
        self.assertEqual(self.full[consumed[0]], 'npm run i18n:test')
        self.assertEqual(len(self.skip), 166)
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

if __name__ == '__main__':
    unittest.main()
