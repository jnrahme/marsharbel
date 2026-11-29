"""Shared Lucy hooks stay dormant without book data; no book content ships here."""
import json
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class SharedLucyReader(unittest.TestCase):
    def test_id_resolution_is_dormant_and_legacy_ids_unchanged(self):
        source = (ROOT / 'storybook.js').read_text()
        start = source.index('  const getStoryId = () => {')
        end = source.index('  const storyId = getStoryId();', start)
        function = source[start:end]
        script = r'''
const vm = require('node:vm');
const fn = JSON.parse(process.argv[1]);
function run(query, body, data) {
 const sandbox = {URLSearchParams, window: {location: {search: query}, LUCY_STORY_EN: data}, document: {body: {dataset: {story: body}}}};
 return vm.runInNewContext(fn + '\ngetStoryId()', sandbox);
}
const ids = ['veronica','augustine','marina','maroun','sergius','magdalene','jude','francis','joseph','anthony','therese','massabki','peter','pio','jpii','teresa','rafqa','hardini','charbel-v2'];
for (const id of ids) if (run('', id, undefined) !== id) throw Error('legacy body ' + id);
for (const id of ids) if (run('?story=' + id, '', [{}]) !== id) throw Error('legacy query ' + id);
for (const data of [undefined, null, [], {}, 'bad']) {
 if (run('?story=lucy', '', data) !== 'charbel') throw Error('empty Lucy changed query fallback');
 if (run('', 'lucy', data) !== 'charbel') throw Error('empty Lucy changed body fallback');
}
if (run('', 'lucy', [{}]) !== 'lucy') throw Error('future body data not activated');
if (run('?story=lucy', 'maroun', [{}]) !== 'lucy') throw Error('query precedence changed');
if (run('?story=unknown', 'lucy', [{}]) !== 'charbel') throw Error('unknown precedence changed');
console.log('shared reader identity controls passed');
'''
        result = subprocess.run(['node', '-e', script, json.dumps(function)], cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_lucy_hooks_use_existing_shared_renderer(self):
        source = (ROOT / 'storybook.js').read_text()
        self.assertIn("lucy: { en: window.LUCY_STORY_EN || [] }", source)
        self.assertIn("if (storyId === 'lucy')", source)
        self.assertIn("setAttribute('alt', page.alt || '')", source)


if __name__ == '__main__':
    unittest.main()
