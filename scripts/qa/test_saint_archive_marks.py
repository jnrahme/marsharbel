import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'scripts'))
from i18n.saint_archive_pairing import same_body

class ArchiveDirectionMarks(unittest.TestCase):
    def test_only_direction_marks_are_ignored(self):
        base='<p>Saint Eleutherius 15.12.2026</p>'
        for mark in '\u200e\u200f\u061c\u2066\u2067\u2068\u2069':
            self.assertTrue(same_body(base,base.replace('Saint','%sSaint%s'%(mark,mark))))
        self.assertTrue(same_body(base,'<p>\u2068Saint Eleutherius\u2069 15.12.2026</p>'))
    def test_any_other_difference_still_fails(self):
        base='<p>Saint Eleutherius 15.12.2026</p>'
        for other in ('<p>Saint Eleutherius 16.12.2026</p>','<p>Saint  Eleutherius 15.12.2026</p>','<p>Saint Eleutherius 15.12.2026 </p>','<p>Saint\u200bEleutherius 15.12.2026</p>','<p>Saint\u00a0Eleutherius 15.12.2026</p>','<p>Saint Eleutherius 15.12.2026</p><p></p>'):
            self.assertFalse(same_body(base,other),other)
if __name__=='__main__':unittest.main()
