"""Finite feast-day Daily prayer delta: exact, inert until it lands, fails closed."""
import json
import subprocess
import sys
import unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'scripts'))
from i18n import dp_feast_de as m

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

if __name__ == '__main__':
    unittest.main()
