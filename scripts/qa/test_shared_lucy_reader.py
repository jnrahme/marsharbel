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


    def test_voice_catalog_exact_count_and_policy_negatives(self):
        import ast
        from collections import Counter
        catalog = json.loads((ROOT / 'locales/en/story-copy.json').read_text())['values']
        self.assertEqual(catalog.get('storybook.js'), {'Story Voice': 5})  # lucy + george + catherine + nicholas + estephan-nehme hidden readers
        policy = ast.parse((ROOT / 'scripts/qa/check_i18n_policy.py').read_text())
        nodes = [n for n in ast.walk(policy) if isinstance(n, ast.AugAssign)
                 and isinstance(n.target, ast.Name) and n.target.id == 'additions'
                 and isinstance(n.op, ast.Sub)
                 and ast.unparse(n.value) == 'Counter(story_copy_catalog.get(lfile, {}))']
        self.assertEqual(len(nodes), 1)
        code = compile(ast.Module(body=nodes, type_ignores=[]), '<actual-story-copy-policy>', 'exec')
        def remaining(values, file='storybook.js'):
            scope = dict(Counter=Counter, story_copy_catalog=catalog,
                         lfile=file, additions=Counter(values))
            exec(code, scope)
            return scope['additions']
        self.assertEqual(remaining(['Story Voice', 'Story Voice', 'Story Voice', 'Story Voice', 'Story Voice']), Counter())
        self.assertEqual(remaining(['Story Voice', 'Story Voice', 'Story Voice', 'Story Voice', 'Story Voice', 'Story Voice']), Counter({'Story Voice': 1}))
        self.assertEqual(remaining(['Story Voice', 'Story Voice', 'Unregistered Lucy wording']),
                         Counter({'Unregistered Lucy wording': 1}))
        self.assertEqual(remaining(['Story Voice'], 'other-reader.js'), Counter({'Story Voice': 1}))

if __name__ == '__main__':
    unittest.main()
