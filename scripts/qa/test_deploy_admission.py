#!/usr/bin/env python3
"""Fail-closed semantics of the stage deploy admission snapshot.

The admission script lives as a heredoc inside .github/workflows/deploy-stage.yml
(written to $RUNNER_TEMP at job start). These tests EXTRACT that real body from
the workflow at test time - never a copy - and drive snapshot() with scripted
API fakes and a controlled clock. Scenarios locked to the observed 2026-10-23
failure (QA run 39905156534 completed between the run and attempt reads;
admission job 120255315789 hard-failed at 05:26:24Z on a healthy pipeline):

  transient mid-transition pair  -> bounded Pending retry, then admits
  changed attempt                -> still fails closed
  stable pair mismatch           -> fails closed after the grace is exhausted
  terminal failure conclusion    -> still fails closed
  exhaustion                     -> the retry allowance is per-run and bounded
"""
import importlib.util, json, re, tempfile, types, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WF = ROOT / '.github/workflows/deploy-stage.yml'
SHA = 'a' * 40
TREE = 'b' * 40
REPO = 'jnrahme/marsharbel'
QA_WID = 241818046


def load_admission():
    text = WF.read_text()
    # The marker appears twice: the admission job writes the heredoc and the
    # publication job re-extracts it from the checked-out workflow file.
    assert text.count("<<'ADMISSION_PY'") == 2, 'admission heredoc markers changed'
    body = text.split("<<'ADMISSION_PY'\n", 1)[1].split('\n          ADMISSION_PY', 1)[0]
    lines = body.split('\n')
    assert all(l.startswith(' ' * 10) or not l.strip() for l in lines), 'unexpected heredoc indent'
    source = '\n'.join(l[10:] for l in lines)
    tmp = Path(tempfile.mkdtemp()) / 'admission.py'
    tmp.write_text(source)
    spec = importlib.util.spec_from_file_location('admission_under_test', tmp)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def run_record(run_id, attempt, status, conclusion, wid=QA_WID, path='.github/workflows/qa.yml'):
    return {'id': run_id, 'run_attempt': attempt, 'workflow_id': wid, 'path': path,
            'repository': {'full_name': REPO}, 'head_repository': {'full_name': REPO},
            'head_sha': SHA, 'head_branch': 'stage', 'event': 'push',
            'head_commit': {'id': SHA, 'tree_id': TREE},
            'html_url': f'https://github.com/{REPO}/actions/runs/{run_id}',
            'status': status, 'conclusion': conclusion}


def job_record(run_id, attempt, job_id, name, conclusion='success'):
    return {'id': job_id, 'run_id': run_id, 'run_attempt': attempt, 'name': name,
            'head_sha': SHA, 'head_branch': 'stage', 'status': 'completed',
            'conclusion': conclusion,
            'html_url': f'https://github.com/{REPO}/actions/runs/{run_id}/job/{job_id}'}


class FakeAPI:
    """Scripted reads. current_script/attempt_script are lists of (status, conclusion)
    consumed one per read; the last entry repeats."""

    def __init__(self, current_script, attempt_script, job_names=('qa',), latest_attempt=1):
        self.current_script = list(current_script)
        self.attempt_script = list(attempt_script)
        self.job_names = list(job_names)
        self.latest_attempt = latest_attempt
        self.run_id = 9001

    def _next(self, script):
        return script.pop(0) if len(script) > 1 else script[0]

    def get(self, path):
        if path.startswith('/actions/workflows/'):
            p = '.github/workflows/' + path.rsplit('/', 1)[1]
            return {'id': QA_WID, 'path': p, 'state': 'active'}
        m = re.fullmatch(r'/actions/runs/(\d+)', path)
        if m:
            status, conclusion = self._next(self.current_script)
            return run_record(self.run_id, self.latest_attempt, status, conclusion)
        m = re.fullmatch(r'/actions/runs/(\d+)/attempts/(\d+)', path)
        if m:
            status, conclusion = self._next(self.attempt_script)
            return run_record(self.run_id, int(m.group(2)), status, conclusion)
        raise AssertionError('unexpected get ' + path)

    def pages(self, path, key):
        if key == 'workflow_runs':
            return [run_record(self.run_id, self.latest_attempt, 'in_progress', None)]
        if key == 'jobs':
            return [job_record(self.run_id, self.latest_attempt, 7000 + i, n) for i, n in enumerate(self.job_names)]
        raise AssertionError('unexpected pages ' + path)


def expected():
    return {'repo': REPO, 'sha': SHA, 'tree': TREE,
            'sources': {'.github/workflows/qa.yml': {'blob': 'c' * 40}}}


class FakeTime:
    def __init__(self):
        self.now = 1000.0

    def monotonic(self):
        return self.now

    def sleep(self, seconds):
        self.now += seconds


class AdmissionSnapshot(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.adm = load_admission()

    def setUp(self):
        # Single-workflow, single-job world: snapshot logic under test, not workflow constants.
        self.adm.WORKFLOWS = {'.github/workflows/qa.yml': ['qa']}
        self.clock = FakeTime()
        self._real_time = self.adm.time
        self.adm.time = self.clock
        # Each snapshot gets a fresh settle budget.
        self.adm.settle_first_seen = {}

    def tearDown(self):
        self.adm.time = self._real_time

    def test_transient_mid_transition_pair_retries_then_admits(self):
        # The observed failure: run read in_progress, attempt read completed/success.
        api = FakeAPI(current_script=[('in_progress', None), ('completed', 'success')],
                      attempt_script=[('completed', 'success')])
        with self.assertRaises(self.adm.Pending, msg='mid-transition pair must retry, not hard-fail'):
            self.adm.snapshot(api, expected())
        # The retry window re-reads; consistent records admit with full identity.
        self.adm.settle_first_seen = {}
        result = self.adm.snapshot(api, expected())
        self.assertEqual(result[0]['run_id'], 9001)
        self.assertEqual(result[0]['attempt'], 1)
        self.assertEqual([j['name'] for j in result[0]['jobs']], ['qa'])

    def test_changed_attempt_still_fails_closed(self):
        api = FakeAPI(current_script=[('completed', 'success')], attempt_script=[('completed', 'success')],
                      latest_attempt=2)
        # Listing/current say attempt 2; force the current record to read attempt 1.
        original_get = api.get
        def stale_current(path):
            record = original_get(path)
            if re.fullmatch(r'/actions/runs/\d+', path):
                record['run_attempt'] = 1
            return record
        api.get = stale_current
        with self.assertRaises(self.adm.Closed) as ctx:
            self.adm.snapshot(api, expected())
        self.assertIn('attempt moved backwards', str(ctx.exception))

    def test_stable_pair_mismatch_exhausts_grace_then_fails_closed(self):
        api = FakeAPI(current_script=[('in_progress', None)], attempt_script=[('completed', 'success')])
        # First mismatch consumes into the grace window -> Pending...
        with self.assertRaises(self.adm.Pending):
            self.adm.snapshot(api, expected())
        # ...but a pair that NEVER stabilises outlives the bounded allowance.
        self.clock.now += self.adm.SETTLE_GRACE_SECONDS + 1
        with self.assertRaises(self.adm.Closed) as ctx:
            self.adm.snapshot(api, expected())
        self.assertIn('attempt changed during read', str(ctx.exception))

    def test_terminal_failure_still_fails_closed(self):
        api = FakeAPI(current_script=[('completed', 'failure')], attempt_script=[('completed', 'failure')])
        with self.assertRaises(self.adm.Closed) as ctx:
            self.adm.snapshot(api, expected())
        self.assertIn('dependency not successful', str(ctx.exception))

    def test_grace_allowance_is_bounded_and_per_run(self):
        api = FakeAPI(current_script=[('in_progress', None)], attempt_script=[('completed', 'success')])
        # Repeated mismatches inside the window keep retrying (bounded by the clock)...
        for _ in range(3):
            with self.assertRaises(self.adm.Pending):
                self.adm.snapshot(api, expected())
            self.clock.now += 60
        # ...and the allowance is still the single shared per-run budget.
        self.assertIn(9001, self.adm.settle_first_seen)
        self.clock.now += self.adm.SETTLE_GRACE_SECONDS + 1
        with self.assertRaises(self.adm.Closed):
            self.adm.snapshot(api, expected())


class ApiRetry(unittest.TestCase):
    """Q-002: API.get retries transient curl/JSON failures, bounded and fail-closed."""

    @classmethod
    def setUpClass(cls):
        cls.adm = load_admission()

    def make_api(self, script):
        import os, time as real_time
        calls = []

        class Result:
            def __init__(self, rc, out):
                self.returncode, self.stdout = rc, out

        def fake_run(cmd, **kw):
            index = min(len(calls), len(script) - 1)
            rc, out = script[index]
            calls.append(index)
            return Result(rc, out)

        os.environ['GH_TOKEN'] = 'test-token'
        api = self.adm.API('owner/repo', real_time.monotonic() + 60)
        return api, calls, fake_run

    def run_with(self, script):
        from unittest import mock
        api, calls, fake_run = self.make_api(script)
        run_patch = mock.patch.object(self.adm.subprocess, 'run', fake_run)
        sleep_patch = mock.patch.object(self.adm.time, 'sleep', lambda s: None)
        run_patch.start()
        sleep_patch.start()
        self.addCleanup(run_patch.stop)
        self.addCleanup(sleep_patch.stop)
        return api, calls

    def test_recovers_after_transient_curl_failure(self):
        api, calls = self.run_with([(22, ''), (0, '{"ok": true}')])
        self.assertEqual(api.get('/x'), {'ok': True})
        self.assertEqual(len(calls), 2)

    def test_recovers_after_malformed_json(self):
        api, calls = self.run_with([(0, 'not json'), (0, '{"ok": 1}')])
        self.assertEqual(api.get('/x'), {'ok': 1})
        self.assertEqual(len(calls), 2)

    def test_persistent_failure_is_bounded_and_closed(self):
        api, calls = self.run_with([(7, '')] * 6)
        with self.assertRaises(self.adm.Closed) as ctx:
            api.get('/x')
        self.assertEqual(len(calls), self.adm.API.RETRIES)
        self.assertIn('attempts', str(ctx.exception))

    def test_deadline_exhaustion_is_not_retried(self):
        import os, time as real_time
        from unittest import mock
        api, calls, fake_run = self.make_api([(0, '{"ok": 1}')])
        api.deadline = real_time.monotonic() - 1
        with mock.patch.object(self.adm.subprocess, 'run', fake_run):
            with self.assertRaises(self.adm.Closed):
                api.get('/x')
        self.assertEqual(len(calls), 0)


class AdmissionJobSet(unittest.TestCase):
    """The checked-in job multiset is what stage admission compares exactly."""

    def test_qa_job_set_keeps_every_prior_job_and_requires_freshness(self):
        adm = load_admission()
        names = adm.WORKFLOWS['.github/workflows/qa.yml']
        prior = ['qa-shard (%s/8)' % k for k in range(8)] + [
            'qa-gates', 'i18n-test', 'qa', 'dispatch-gate', 'qa-shared-derived']
        self.assertEqual(sorted(names), sorted(prior + ['qa-freshness', 'dead-code-held']))
        self.assertEqual(names.count('qa-freshness'), 1)
        self.assertEqual(names.count('dead-code-held'), 1)
        # The dispatch-only check name must not be in the push multiset.
        # On a push the job is named dead-code-held and does not run the script.
        self.assertNotIn('dead-code', names)
        quality = adm.WORKFLOWS['.github/workflows/quality.yml']
        self.assertEqual(
            quality,
            ['browser-quality-shard (%s)' % k for k in range(1, 9)] + ['browser-quality', 'dispatch-gate'],
        )
        self.assertNotIn('qa-freshness', quality)


class AdmissionAttempt(unittest.TestCase):
    """A partial rerun keeps the artifact from the attempt that uploaded it."""

    @classmethod
    def setUpClass(cls):
        cls.adm = load_admission()

    def test_partial_rerun_accepts_the_attempt_that_uploaded(self):
        self.adm.same_admission_attempt('1', '2', '900', '1', '900')

    def test_same_attempt_still_matches(self):
        self.adm.same_admission_attempt('1', '1', '900', '1', '900')

    def test_future_attempt_fails_closed(self):
        with self.assertRaises(self.adm.Closed) as ctx:
            self.adm.same_admission_attempt('3', '2', '900', '3', '900')
        self.assertIn('newer than this run attempt', str(ctx.exception))

    def test_run_id_mismatch_fails_closed(self):
        with self.assertRaises(self.adm.Closed) as ctx:
            self.adm.same_admission_attempt('1', '2', '901', '1', '900')
        self.assertIn('run_id', str(ctx.exception))

    def test_record_attempt_must_match_the_cited_attempt(self):
        with self.assertRaises(self.adm.Closed) as ctx:
            self.adm.same_admission_attempt('1', '2', '900', '2', '900')
        self.assertIn('run_attempt', str(ctx.exception))

    def test_missing_attempt_fails_closed(self):
        with self.assertRaises(self.adm.Closed) as ctx:
            self.adm.same_admission_attempt('', '2', '900', '1', '900')
        self.assertIn('admission attempt missing', str(ctx.exception))

    def test_assert_attempt_mode_reads_the_record(self):
        import os
        from unittest import mock
        record = {'run_id': '900', 'run_attempt': '1', 'admission': 'success'}
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / 'admission.json').write_text(json.dumps(record))
            env = {'ADMISSION_ATTEMPT': '1', 'GITHUB_RUN_ATTEMPT': '2', 'GITHUB_RUN_ID': '900'}
            with mock.patch.dict(os.environ, env, clear=False):
                self.assertEqual(self.adm.main('assert-attempt', tmp), 0)
            env['ADMISSION_ATTEMPT'] = '4'
            with mock.patch.dict(os.environ, env, clear=False):
                self.assertEqual(self.adm.main('assert-attempt', tmp), 1)


class AdmissionAttemptWiring(unittest.TestCase):
    def test_verify_downloads_the_attempt_the_admission_job_recorded(self):
        text = WF.read_text()
        self.assertIn('admission_attempt: ${{ github.run_attempt }}', text)
        self.assertEqual(
            text.count('name: stage-admission-${{ github.run_id }}-${{ github.run_attempt }}'),
            1,
        )
        self.assertIn(
            'name: stage-admission-${{ github.run_id }}-${{ needs.qa.outputs.admission_attempt }}',
            text,
        )
        self.assertIn('ADMISSION_ATTEMPT: ${{ needs.qa.outputs.admission_attempt }}', text)
        self.assertIn('admission.py" assert-attempt', text)
        self.assertIn('admission attempt is newer than this run attempt', text)
        self.assertIn('admission record run_id or run_attempt mismatch', text)
        self.assertIn('name: stage-publication-${{ github.run_id }}-${{ github.run_attempt }}', text)
        self.assertIn("'qa-freshness'", text)


if __name__ == '__main__':
    unittest.main()
