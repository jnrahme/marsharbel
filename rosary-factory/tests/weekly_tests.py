#!/usr/bin/env python3
"""Offline weekly Rosary contract tests; no network or upload."""
import datetime
import json
import unittest
import wave
import tempfile
from array import array
import sys
from copy import deepcopy
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import weekly_edition as weekly


class WeeklyContract(unittest.TestCase):
    def test_weekly_rotation_and_flag_off_packs(self):
        for date, mystery in zip(('2026-12-27','2027-01-03','2027-01-10','2027-01-17'), weekly.WEEKLY_ROT):
            self.assertEqual(weekly.weekly_mystery(datetime.date.fromisoformat(date)), mystery)
            p = ROOT / 'packs/en' / mystery
            pack = json.loads((p / 'pack.json').read_text())
            self.assertNotIn('edition_profile', pack)
            cfg = weekly.load_config(ROOT, p, pack, None)
            self.assertEqual(len(cfg['verses']), 5)
            self.assertTrue(all(row['source_url'].startswith('https://www.drbo.org/') for row in cfg['verses']))
            self.assertEqual(len(cfg['wk']['titles_yt']), 3)
            self.assertTrue(all(len(t) <= 60 for t in cfg['wk']['titles_yt']))
            self.assertLessEqual(len(cfg['wk']['tags']), 8)
        with self.assertRaisesRegex(SystemExit, 'Sundays only'):
            weekly.weekly_mystery(datetime.date(2026,12,26))

    def test_art_does_not_assume_standing_reproductions_are_cleared(self):
        for name in ('joyful', 'luminous', 'glorious', 'sorrowful'):
            p = ROOT / 'packs/en' / name
            pack = json.loads((p/'pack.json').read_text())
            cfg = weekly.load_config(ROOT, p, pack, None)
            if name == 'joyful':
                rows = weekly.art_slots(cfg, require_rights=True)
                self.assertTrue(all(key.startswith('w') and not row['italian_held'] for _,key,row in rows))
                for i,key,row in rows:
                    frame = weekly.decade_card(pack['label'], pack['titles'][str(i)], i, cfg['verses'][i-1], Image.new('RGB',(60,60),'blue'))
                    self.assertEqual(frame.size, (1280,720))
            else:
                with self.assertRaisesRegex(SystemExit, 'art rights are not verified'):
                    weekly.art_slots(cfg, require_rights=True)
        cana = weekly.art_slots(weekly.load_config(ROOT, ROOT/'packs/en/luminous', json.loads((ROOT/'packs/en/luminous/pack.json').read_text()), None))[1]
        self.assertEqual(cana[1], 'w2')
        self.assertTrue(cana[2]['commons_url'].startswith('https://commons.wikimedia.org/wiki/File:'))

    def test_trim_requirements_and_negative_cases(self):
        events = [dict(kind='ANN', film_start=1, source_key='ann'),
                  dict(kind='MED', film_start=4, source_key='med1'),
                  dict(kind='OF', film_start=7, source_key='our_father')]
        pack = dict(donor_audio_interval=[1,25],map_intro_s=1,donor_sha256='a'*64)
        review = dict(donor_sha256='a'*64,map_sha256='b'*64,review_ref='test fixture',prayers_complete=True,
                      remaining_spoken_text_reviewed=True,cuts=[dict(kind='meditation',start=4.5,end=6.5,source_key='med1'),
                      dict(kind='silence',start=20.75,end=22.25,reviewed_silence_start=20,reviewed_silence_end=23)])
        cuts, remap = weekly.plan_trim(events, pack, review, 'b'*64)
        self.assertEqual(cuts, [(4.5,6.5),(20.75,22.25)])
        self.assertEqual(remap(7), 5)
        for mutate, msg in ((lambda r: r.update(donor_sha256='c'*64), 'hashes'),
                            (lambda r: r.update(prayers_complete=False), 'full prayers'),
                            (lambda r: r['cuts'].pop(0), 'every site-written'),
                            (lambda r: r['cuts'][0].update(end=7.5), 'neighboring'),
                            (lambda r: r['cuts'][1].update(start=20.1,end=22.9), 'retained rest'),
                            (lambda r: r['cuts'].append(dict(kind='silence',start=22.4,end=22.5,reviewed_silence_start=20,reviewed_silence_end=23)), 'cannot overlap')):
            bad = deepcopy(review)
            mutate(bad)
            with self.assertRaisesRegex(SystemExit,msg):
                weekly.plan_trim(events,pack,bad,'b'*64)


    def test_pcm_splices_samples_without_changing_retained_signal(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            donor, scripture, output = [root / fn for fn in ('donor.wav', 'scripture.wav', 'out.wav')]
            for path, samples in ((donor,[11,12,13,21,22,23,31,32,33]),(scripture,[51,52,53])):
                with wave.open(str(path),'wb') as out:
                    out.setparams((1,2,44100,0,'NONE','not compressed'))
                    out.writeframes(array('h',samples).tobytes())
            weekly.splice_pcm(donor, [(None,0,3),(scripture,0,3),(None,6,9)],output)
            self.assertEqual(weekly.pcm_frames(output),9)
            with wave.open(str(output),'rb') as data:
                self.assertEqual(list(array('h',data.readframes(9))),[11,12,13,51,52,53,31,32,33])


if __name__ == '__main__':
    unittest.main()
