"""Finite feast-day Daily prayer delta: exact, inert until it lands, fails closed."""
import json
import subprocess
import sys
import unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'scripts'))
from i18n import dp_feast_de as m
from i18n.store_nav import strip as store_strip
from i18n.page_repairs import restore as without_repairs

def c2(path):
    return subprocess.check_output(['git', '-C', str(ROOT), 'show', m.C2+':'+path])

class FeastDe(unittest.TestCase):
    def test_original_is_inert(self):
        for p in sorted(m.PATHS):
            o = c2(p)
            self.assertEqual(m.preimage(ROOT, p, o), o)
        self.assertEqual(m.preimage(ROOT, 'index.html', b'x'), b'x')

    def test_delta_returns_c2_and_mutations_fail(self):
        for p in sorted(m.PATHS):
            o = c2(p)
            d = m.derive(p, o)
            self.assertNotEqual(d, o)
            self.assertEqual(m.preimage(ROOT, p, d), o)
            for bad in (d + b' ', d.replace(b'daily-prayer', b'other', 1) if p != m.DE else d.replace('Englisch'.encode(), b'Changed', 1)):
                with self.assertRaises(ValueError):
                    m.preimage(ROOT, p, bad)

    def test_c2_reconstruction_when_history_unavailable(self):
        # CI checkouts may not carry the local-only C2 commit: _git fails and
        # the module must reconstruct C2 by inverting the fixed delta, then
        # verify the reconstruction against the pinned hashes (fail-closed).
        real_git = m._git
        def no_history(root, *args):
            raise subprocess.CalledProcessError(128, ['git'] + list(args))
        m._git = no_history
        try:
            for p in sorted(m.PATHS):
                o = c2(p)
                d = m.derive(p, o)
                self.assertEqual(m.preimage(ROOT, p, d), o)   # reconstructed, exact
                self.assertEqual(m.preimage(ROOT, p, o), o)   # current IS C2: hash match
                for bad in (d + b' ', d.replace(b'daily-prayer', b'other', 1) if p != m.DE else d.replace('Englisch'.encode(), b'Changed', 1)):
                    with self.assertRaises(ValueError):
                        m.preimage(ROOT, p, bad)
        finally:
            m._git = real_git

    def test_delta_shape(self):
        d = json.loads(m.derive(m.DE, c2(m.DE)))
        self.assertEqual(d['slots']['13'], m.NODE)
        self.assertEqual(d['slots']['14']['source'], 'Part of the')
        self.assertEqual(d['masterSha256'], m.NEW_MASTER_SHA)

class LayerThree(unittest.TestCase):
    """Who gives the day of his ordination, and where he was canonized: exact on top of layer 2."""
    def now(self, path):
        raw = without_repairs((ROOT/path).read_bytes())
        return store_strip(raw) if path == m.MASTER else raw

    def test_pages_and_catalogs_come_back_to_the_pinned_bytes(self):
        for p in sorted(m.PATHS):
            now = self.now(p)
            before = m.undo3(p, now)
            self.assertNotEqual(before, now)
            self.assertEqual(m.derive3(p, before), now)
            self.assertEqual(m.undo3(p, before), before)
            self.assertEqual(m.preimage(ROOT, p, now), c2(p))

    def test_a_missing_doubled_or_changed_sentence_is_refused(self):
        for p in sorted(m.PATHS):
            now = self.now(p)
            for old, new in ((a.encode(), b.encode()) for a, b in m.facts(p)):
                self.assertEqual(now.count(new), 1)
                for bad in (now.replace(new, old), now.replace(new, new+new), now.replace(new, new[:-4]+b'x'+new[-4:]), now.replace(new, b'')):
                    with self.assertRaises(ValueError):
                        m.preimage(ROOT, p, bad)

if __name__ == '__main__':
    unittest.main()
