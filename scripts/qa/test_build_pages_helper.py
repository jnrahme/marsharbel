"""One Python process composes all pages of a build. A bad helper stops the build."""
import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HELPER = 'scripts/inject-same-page-stdin.py'
PAGES = {'a.html', 'b.html', 'c.html'}
FAKE = '''import json, os, signal, sys
for line in sys.stdin:
    request = json.loads(line)
    with open('helper.log', 'a') as log:
        print(os.getpid(), request['page'], file=log)
    answer = dict(request, text=request['text'] + '<!-- composed -->')
    if request['page'] == 'b.html':
        {on_b}
    print(json.dumps(answer), flush=True)
{at_end}
'''
BAD_ON_B = {
    'an error on one page': "raise ValueError('broken page')",
    'killed': 'os.kill(os.getpid(), signal.SIGKILL)',
    'quiet exit': 'sys.exit(0)',
    'half an answer': "print(json.dumps(answer)[:-9], end='', flush=True); os._exit(0)",
    'not JSON': "answer = None; print('a stray line')",
    'answer for another page': "answer['page'] = 'a.html'",
    'answer for another request': "answer['id'] += 1",
    'no text': "del answer['text']",
    'text is not a string': "answer['text'] = ['x']",
    'empty text': "answer['text'] = ''",
    'two answers': 'print(json.dumps(answer))',
}


class BuilderWithFakeHelper(unittest.TestCase):
    """The real builder on a small site."""

    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.site = Path(directory.name)
        shutil.copytree(ROOT / 'scripts/lib', self.site / 'scripts/lib')
        for name in ('scripts/build-pages.mjs', 'partials/primary-navigation.html', 'locales/en/video-playback.json',
                     'locales/rosary-videos.json', 'locales/travel-equivalence.json'):
            (self.site / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(ROOT / name, self.site / name)
        (self.site / 'partials/fragments').mkdir()
        (self.site / 'src/pages').mkdir(parents=True)
        for page in PAGES:
            (self.site / 'src/pages' / page).write_text('<link rel="canonical" href="https://marsharbel.com/">{{> rosary-videos}}\n')

    def fake(self, on_b='pass', at_end=''):
        (self.site / HELPER).write_text(FAKE.format(on_b=on_b, at_end=at_end))

    def build(self, *args, **env):
        (self.site / 'helper.log').unlink(missing_ok=True)
        return subprocess.run([shutil.which('node'), 'scripts/build-pages.mjs', *args], cwd=self.site, text=True,
                              capture_output=True, timeout=60, env={**os.environ, 'SHOP_LINK_ENABLED': '0', **env})

    def calls(self):
        lines = [line.split() for line in (self.site / 'helper.log').read_text().splitlines()]
        return {pid for pid, _ in lines}, sorted(page for _, page in lines)

    def test_one_process_for_all_pages_and_a_new_one_after_each_written_page(self):
        self.fake()
        first = self.build()
        self.assertEqual(first.returncode, 0, first.stderr)
        self.assertIn('3 pages built from src/pages; 3 written.', first.stdout)
        pids, pages = self.calls()
        self.assertEqual((len(pids), pages), (3, sorted(PAGES)))
        for page in PAGES:
            self.assertTrue((self.site / page).read_text().endswith('<!-- composed -->'))
        for args in ((), ('--check',)):
            again = self.build(*args)
            self.assertEqual(again.returncode, 0, again.stderr)
            pids, pages = self.calls()
            self.assertEqual((len(pids), pages), (1, sorted(PAGES)))

    def test_check_still_fails_on_an_outdated_page_and_writes_nothing(self):
        self.fake()
        self.assertEqual(self.build().returncode, 0)
        (self.site / 'b.html').write_text('old')
        result = self.build('--check')
        self.assertEqual(result.returncode, 1)
        self.assertIn('1 out of date.\nb.html', result.stdout)
        self.assertEqual((self.site / 'b.html').read_text(), 'old')

    def test_a_changed_page_keeps_its_link_for_readers_without_scripts(self):
        """The seals of some pages are compared before the step that writes this link runs again."""
        self.fake()
        page = '<link rel="canonical" href="https://marsharbel.com/">\n{}  <main>{}</main>\n'
        link = ('  <noscript><nav class="sc-static-language" aria-label="Language"><a href="https://marsharbel.com/ar/b" hreflang="ar">'
                '\u0627\u0644\u0639\u0631\u0628\u064a\u0629</a></nav></noscript>\n')
        source, served = self.site / 'src/pages/b.html', self.site / 'b.html'
        source.write_text(page.format('', 'old'))
        self.assertEqual(self.build().returncode, 0)
        served.write_text(page.format(link, 'old') + '<!-- composed -->')
        self.assertIn('0 written.', self.build().stdout)
        source.write_text(page.format('', 'new'))
        self.assertIn('1 written.', self.build().stdout)
        self.assertEqual(served.read_text(), page.format(link, 'new') + '<!-- composed -->')

    def test_bad_helper_stops_the_build_and_names_the_page(self):
        for name, on_b in BAD_ON_B.items():
            for args in ((), ('--check',)):
                with self.subTest(name, args=args):
                    self.fake(on_b)
                    result = self.build(*args)
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn('Error: b.html: language-control composition failed', result.stderr)
                    self.assertNotIn('pages built', result.stdout)
                    self.assertFalse((self.site / 'b.html').exists())
        self.fake(BAD_ON_B['an error on one page'])
        self.assertIn('ValueError: broken page', self.build().stderr)

    def test_a_helper_that_hangs_stops_the_build_and_names_the_page(self):
        for name, fake in (('on a page', {'on_b': 'import time; time.sleep(60)'}), ('at the end', {'at_end': 'import time; time.sleep(60)'})):
            with self.subTest(name):
                self.fake(**fake)
                result = self.build(SAME_PAGE_HELPER_PATIENCE_MS='1500')
                self.assertNotEqual(result.returncode, 0)
                self.assertIn('did not answer within 1.5 seconds', result.stderr)
                self.assertRegex(result.stderr, r'[abc]\.html: language-control composition failed')

    def test_bad_end_after_the_last_page_stops_the_build(self):
        for at_end in ('sys.exit(3)', "print('a stray line')"):
            with self.subTest(at_end):
                self.fake(at_end=at_end)
                result = self.build('--check')
                self.assertNotEqual(result.returncode, 0)
                self.assertRegex(result.stderr, r'Error: [abc]\.html: language-control composition failed')
                self.assertNotIn('pages built', result.stdout)

    def test_missing_python_stops_the_build(self):
        result = self.build(PATH=str(self.site))
        self.assertNotEqual(result.returncode, 0)
        self.assertRegex(result.stderr, r'Error: [abc]\.html: language-control composition failed.*ENOENT')


class RealHelper(unittest.TestCase):
    def run_helper(self, data, *args):
        return subprocess.run(['python3', HELPER, *args], cwd=ROOT, input=data, capture_output=True)

    def serve(self, pages):
        requests = [json.dumps({'id': i, 'page': page, 'text': text}) + '\n' for i, (page, text) in enumerate(pages)]
        result = self.run_helper(''.join(requests).encode(), '--serve')
        return result, [json.loads(line) for line in result.stdout.splitlines()]

    def test_serve_gives_the_bytes_of_the_one_page_mode(self):
        # A prayer family, a travel family, an Arabic prayer head, and Windows line endings.
        names = ('saint-charbel-prayers.html', 'travel.html', 'saint-charbel-prayer-for-healing.html')
        pages = [(name, (ROOT / name).read_text(encoding='utf-8')) for name in names]
        pages.append(('history.html', (ROOT / 'history.html').read_text(encoding='utf-8').replace('\n', '\r\n')))
        result, answers = self.serve(pages)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual([(a['id'], a['page']) for a in answers], [(i, name) for i, (name, _) in enumerate(pages)])
        for (name, text), answer in zip(pages, answers):
            with self.subTest(name):
                single = self.run_helper(text.encode())
                self.assertEqual(single.returncode, 0, single.stderr)
                self.assertEqual(answer['text'].encode(), single.stdout)

    def test_serve_ends_at_the_first_broken_page(self):
        good = (ROOT / 'history.html').read_text(encoding='utf-8')
        result, answers = self.serve([('good', good), ('broken', good.replace('</body>', '')), ('late', good)])
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(b'Missing unique body end', result.stderr)
        self.assertEqual([a['page'] for a in answers], ['good'])

    def test_unknown_option_is_refused(self):
        self.assertNotEqual(self.run_helper(b'', '--server').returncode, 0)


if __name__ == '__main__':
    unittest.main()
