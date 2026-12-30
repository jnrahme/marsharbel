import importlib.util
import pathlib
import json
import os
import tempfile
import subprocess
import unittest
from contextlib import redirect_stderr
from io import StringIO
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('guard', pathlib.Path(__file__).resolve().parents[1] / 'github/check_duplicate_stage_pr.py')
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)


class DuplicateStagePr(unittest.TestCase):
    def test_same_route_with_regen_drift(self):
        self.assertEqual(guard.compare(['src/pages/x.html', 'sitemap.xml'], [(42, ['x.html', 'search-index/en.json'])]), [(42, 'same scope', ['x.html'])])

    def test_partial_scope_warns_but_disjoint_does_not(self):
        self.assertEqual(guard.compare(['x.html', 'z.html', 'sitemap.xml'], [(42, ['x.html']), (43, ['y.html', 'sitemap.xml'])]), [(42, 'overlapping scope', ['x.html'])])

    def test_derived_only_exact_match(self):
        self.assertEqual(guard.compare(['sitemap.xml'], [(42, ['sitemap.xml'])]), [(42, 'same scope', ['sitemap.xml'])])

    def invoke(self, *responses):
        with patch.object(guard, 'gh', side_effect=responses), redirect_stderr(StringIO()) as out:
            return guard.main(['--head', 'test/my-branch']), out.getvalue()

    def test_existing_open_draft_blocks(self):
        response = {'status': 'ahead', 'files': [{'filename': 'x.html'}]}
        pr = {'number': 42, 'draft': True, 'head': {'ref': 'test/my-branch', 'repo': {'full_name': guard.REPO}}}
        status, out = self.invoke(response, [[pr]])
        self.assertEqual(status, 1)
        self.assertIn('update it in place', out)

    def test_api_error_fails_closed(self):
        status, out = self.invoke(subprocess.CalledProcessError(1, ['gh']))
        self.assertEqual(status, 2)
        self.assertIn('could not verify', out)

    def test_diverged_head_fails_closed(self):
        self.assertEqual(self.invoke({'status': 'diverged', 'files': [{'filename': 'x.html'}]})[0], 2)

    def test_truncated_or_malformed_files_fail_closed(self):
        head = {'ref': 'other', 'repo': {'full_name': guard.REPO}}
        compare = {'status': 'ahead', 'files': [{'filename': 'x.html'}]}
        for bad in ([], [[{'filename': 'y.html'}]], [[{'filename': 'y.html'}] * 2],
                    [[{'filename': 'y.html'}, {'filename': None}]], {'error': 'bad'}):
            ret, out = self.invoke(compare, [[{'number': 40, 'head': head}]], bad, {'changed_files': 2})
            self.assertEqual(ret, 2)
            self.assertIn('PR #40', out)

    def test_wrapper_blocks_duplicate_or_reaches_create(self):
        wrapper = pathlib.Path(__file__).resolve().parents[1] / 'github/open-reviewed-pr.sh'
        stub_text = """#!/usr/bin/env python3
import json,os,sys
args=sys.argv[1:]
if args[:2]==['pr','create']:
    open(os.environ['CREATE_LOG'],'a').write('created\\n')
    print('https://example.invalid/pr/42')
elif '/compare/' in args[-1]:
    print(json.dumps({'status':'ahead','files':[{'filename':'x.html'}]}))
elif '/pulls?' in args[-1]:
    print(json.dumps([[{'number':40,'head':{'ref':'other'},'changed_files':1}]]))
elif args[-1].endswith('/files?per_page=100'):
    print(json.dumps([[{'filename':os.environ['OTHER_FILE']}]]))
else:
    sys.exit(3)
"""
        with tempfile.TemporaryDirectory() as d:
            root = pathlib.Path(d)
            stub = root / 'gh'
            stub.write_text(stub_text)
            stub.chmod(0o755)
            log = root / 'created'
            env = dict(os.environ, PATH=f"{root}:{os.environ['PATH']}", CREATE_LOG=str(log))
            command = ['bash', str(wrapper), '--qa-reviewed', '--hold', '--head', 'test/branch']
            bad = subprocess.run(command, env=dict(env, OTHER_FILE='x.html'), capture_output=True, text=True)
            self.assertEqual(bad.returncode, 1, bad.stderr)
            self.assertFalse(log.exists())
            good = subprocess.run(command, env=dict(env, OTHER_FILE='y.html'), capture_output=True, text=True)
            self.assertEqual(good.returncode, 0, good.stderr)
            self.assertTrue(log.exists())
            self.assertIn('Held for owner review', good.stdout)


if __name__ == '__main__':
    unittest.main()
