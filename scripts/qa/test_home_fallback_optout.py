"""The movie fallback opt-out stays OFF by default; flipping it makes unreviewed languages unavailable instead of the English movie page."""
import json, subprocess, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DRIVER = r'''
const fs=require('fs'),vm=require('vm');
const ctx={};ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync('same-page-manifest.js','utf8'),ctx);
let src=fs.readFileSync('same-page-resolver.js','utf8');
if(process.argv[1]==='on')src=src.replace("'saint-charbel-movie.html': false","'saint-charbel-movie.html': true");
const m={exports:{}};new Function('module','exports','root',src)(m,m.exports,{});
const api=m.exports;
const out={};
for(const [k,u] of [['movie','https://marsharbel.com/saint-charbel-movie'],['oil','https://marsharbel.com/saint-charbel-oil']])
  for(const l of ['fr','ar']){const r=api.resolve(ctx.SC_SAME_PAGE_MANIFEST,u,l,'en');out[k+'-'+l]=r.reason}
console.log(JSON.stringify(out));
'''


def run(mode):
    return json.loads(subprocess.check_output(['node', '-e', DRIVER, mode], cwd=ROOT, text=True))


class HomeFallbackOptOut(unittest.TestCase):
    def test_default_off_keeps_current_behavior(self):
        out = run('off')
        self.assertEqual(out['movie-fr'], 'english-fallback')
        self.assertEqual(out['oil-fr'], 'published-home-fallback')

    def test_flag_on_blocks_only_the_movie_fallback(self):
        out = run('on')
        self.assertEqual(out['movie-fr'], 'translation-unavailable')
        self.assertEqual(out['movie-ar'], 'verified-twin')
        self.assertEqual(out['oil-fr'], 'published-home-fallback')


if __name__ == '__main__':
    unittest.main()
