import importlib.util
from pathlib import Path
from datetime import datetime
import unittest

spec = importlib.util.spec_from_file_location('stage_queue', Path(__file__).with_name('stage-queue.py'))
queue = importlib.util.module_from_spec(spec)
spec.loader.exec_module(queue)


class Fixture:
    def __init__(self, *, event='pull_request', current=True, unreadable=False):
        self.event, self.current, self.unreadable = event, current, unreadable

    def pulls(self):
        return [{'number': 1309, 'head': {'sha': 'head'}, 'base': {'ref': 'stage'}, 'draft': False}]

    def get(self, path, **query):
        if path == '/branches/stage':
            return {'commit': {'sha': 'stage'}}
        if path == '/commits/stage':
            return {'commit': {'committer': {'date': '2026-12-15T23:00:00Z'}}}
        if path == '/pulls/1309':
            return {'number': 1309, 'state': 'open', 'base': {'ref': 'stage'}, 'head': {'sha': 'head'},
                    'draft': False, 'mergeable': True, 'mergeable_state': 'clean'}
        if path.startswith('/compare/'):
            return {'merge_base_commit': {'sha': 'stage' if self.current else 'older'}}
        if path == '/actions/runs':
            if self.unreadable:
                raise OSError('runs unreadable')
            runs = [{'id': i, 'event': self.event, 'head_sha': 'head', 'path': f'.github/workflows/{name}',
                     'pull_requests': [{'number': 1309, 'base': {'ref': 'stage'}}],
                     'status': 'completed', 'conclusion': 'success', 'run_attempt': 1,
                     'updated_at': '2026-12-16T11:59:00Z'} for i, name in enumerate(queue.WORKFLOWS)]
            return {'total_count': len(runs), 'workflow_runs': runs}
        if path.endswith('/statuses'):
            return self.history()
        if path.endswith('/status'):
            return {'total_count': 1, 'statuses': self.history()[:1]}
        raise AssertionError(path)

    def history(self):
        return [{'context': 'ci-ok', 'state': 'success', 'id': 1,
                 'created_at': '2026-12-16T12:00:00Z', 'updated_at': '2026-12-16T12:00:00Z'}]


class QueueTest(unittest.TestCase):
    def test_ordinary_exact_counts(self):
        report = queue.read_queue(Fixture(), set(), False)
        self.assertEqual(report['current_base']['ordinary_green'], 1)
        self.assertFalse(report['at_least_three_ordinary_green_candidates'])
        self.assertEqual(report['open_depth'], 1)

    def test_dispatch_only_cannot_count(self):
        report = queue.read_queue(Fixture(event='workflow_dispatch'), set(), False)
        self.assertEqual(report['current_base']['pending'], 1)
        self.assertEqual(report['current_base']['ordinary_green'], 0)

    def test_stale_cannot_count(self):
        report = queue.read_queue(Fixture(current=False), set(), False)
        self.assertEqual(report['stale_base_depth'], 1)
        self.assertEqual(report['current_base']['ordinary_green'], 0)

    def test_global_and_per_item_holds(self):
        for held, hold_all in [({1309}, False), (set(), True)]:
            report = queue.read_queue(Fixture(), held, hold_all)
            self.assertEqual(report['current_base']['held'], 1)
            self.assertEqual(report['current_base']['ordinary_green'], 0)

    def test_unreadable_stays_unknown(self):
        report = queue.read_queue(Fixture(unreadable=True), set(), False)
        self.assertEqual(report['unverified_depth'], 1)
        self.assertIsNone(report['at_least_three_ordinary_green_candidates'])
        self.assertEqual(report['rows'][0]['state'], 'unknown')

    def test_mixed_inventory_suppresses_green_totals(self):
        class Mixed(Fixture):
            def pulls(self):
                return [{'number': n, 'head': {'sha': f'head-{n}'}, 'base': {'ref': 'stage'}, 'draft': False} for n in range(1309, 1313)]

            def get(self, path, **query):
                if path == '/pulls/1312':
                    raise OSError('unreadable PR')
                if path.startswith('/pulls/'):
                    n = int(path.rsplit('/', 1)[-1])
                    result = super().get('/pulls/1309')
                    result['number'] = n
                    result['head']['sha'] = f'head-{n}'
                    return result
                result = super().get(path, **query)
                if path == '/actions/runs':
                    for run in result['workflow_runs']:
                        run['head_sha'] = query['head_sha']
                        run['pull_requests'][0]['number'] = int(query['head_sha'].split('-')[1])
                return result

        report = queue.read_queue(Mixed(), set(), False)
        self.assertEqual([row['state'] for row in report['rows']], ['ordinary_green'] * 3 + ['unknown'])
        self.assertIsNone(report['current_base']['ordinary_green'])
        self.assertIsNone(report['all_open']['ordinary_green'])
        self.assertIsNone(report['at_least_three_ordinary_green_candidates'])

    def test_changed_head_prevents_snapshot(self):
        class Changed(Fixture):
            reads = 0

            def pulls(self):
                self.reads += 1
                rows = super().pulls()
                if self.reads > 1:
                    rows[0]['head']['sha'] = 'new-head'
                return rows

        with self.assertRaisesRegex(ValueError, 'identity changed'):
            queue.read_queue(Changed(), set(), False)

    def test_same_head_draft_flip_invalidates_snapshot(self):
        class DraftFlip(Fixture):
            reads = 0

            def pulls(self):
                self.reads += 1
                rows = super().pulls()
                if self.reads > 1:
                    rows[0]['draft'] = True
                return rows

        with self.assertRaisesRegex(ValueError, 'identity changed'):
            queue.read_queue(DraftFlip(), set(), False)

    def test_same_head_rerun_invalidates_green(self):
        class Rerun(Fixture):
            reads = 0

            def get(self, path, **query):
                result = super().get(path, **query)
                if path == '/actions/runs':
                    self.reads += 1
                    if self.reads > 1:
                        result['workflow_runs'][0].update(run_attempt=2, status='queued', conclusion=None)
                return result

        report = queue.read_queue(Rerun(), set(), False)
        self.assertEqual(report['rows'][0]['state'], 'unknown')
        self.assertIsNone(report['current_base']['ordinary_green'])


    def test_idle_threshold(self):
        for at, idle in [('2026-12-16T12:59:59+00:00', False), ('2026-12-16T13:00:00+00:00', True)]:
            report = queue.read_queue(Fixture(), set(), False, now=datetime.fromisoformat(at))
            self.assertEqual(report['rows'][0]['idle_green'], idle)
            self.assertEqual(report['idle_green_depth'], int(idle))

    def test_repeated_success_does_not_reset_clock_but_pending_does(self):
        class OtherStatuses(Fixture):
            def __init__(self, pending):
                super().__init__()
                self.pending = pending

            def history(self):
                past = super().history()[0]
                later = dict(past, id=3, created_at='2026-12-16T12:40:00Z', updated_at='2026-12-16T12:40:00Z')
                pending = dict(past, id=2, state='pending', created_at='2026-12-16T12:35:00Z', updated_at='2026-12-16T12:35:00Z')
                return [later] + ([pending] if self.pending else []) + [past]

        now = datetime.fromisoformat('2026-12-16T13:01:00+00:00')
        self.assertTrue(queue.read_queue(OtherStatuses(False), set(), False, now=now)['rows'][0]['idle_green'])
        self.assertFalse(queue.read_queue(OtherStatuses(True), set(), False, now=now)['rows'][0]['idle_green'])

    def test_recompleted_ordinary_run_starts_clock_after_old_ci_ok(self):
        class Recompleted(Fixture):
            def get(self, path, **query):
                result = super().get(path, **query)
                if path == '/actions/runs':
                    result['workflow_runs'][0].update(run_attempt=2, updated_at='2026-12-16T12:40:00Z')
                return result

        report = queue.read_queue(Recompleted(), set(), False, now=datetime.fromisoformat('2026-12-16T13:01:00+00:00'))
        self.assertEqual(report['rows'][0]['ordinary_green_since'], '2026-12-16T12:40:00+00:00')
        self.assertFalse(report['rows'][0]['idle_green'])

    def test_all_ordinary_green_but_github_blocked_flags_idle(self):
        class Blocked(Fixture):
            def get(self, path, **query):
                result = super().get(path, **query)
                if path == '/pulls/1309':
                    result['mergeable_state'] = 'blocked'
                return result

        report = queue.read_queue(Blocked(), set(), False, now=datetime.fromisoformat('2026-12-16T13:01:00+00:00'))
        self.assertEqual(report['rows'][0]['state'], 'blocked')
        self.assertTrue(report['rows'][0]['idle_green'])
        self.assertFalse(queue.read_queue(Blocked(), {1309}, False)['rows'][0]['idle_green'])

    def test_action_required_does_not_flag_idle_on_dispatch_ci_ok(self):
        class Held(Fixture):
            def get(self, path, **query):
                result = super().get(path, **query)
                if path == '/actions/runs':
                    result['workflow_runs'][0].update(conclusion='action_required')
                return result

        report = queue.read_queue(Held(), set(), False)
        self.assertTrue(report['rows'][0]['ordinary_action_required'])
        self.assertFalse(report['rows'][0]['idle_green'])

    def test_unverifiable_attempt_history_is_not_zero_or_green(self):
        class HistoryMissing(Fixture):
            def get(self, path, **query):
                return [] if path.endswith('/statuses') else super().get(path, **query)

        report = queue.read_queue(HistoryMissing(), set(), False)
        self.assertEqual(report['rows'][0]['state'], 'unknown')
        self.assertIsNone(report['idle_green_depth'])


if __name__ == '__main__':
    unittest.main()
