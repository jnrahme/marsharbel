#!/usr/bin/env python3
"""Read-only inventory of the stage PR queue. A report is not merge authorization."""
import argparse
from collections import Counter
from datetime import datetime, timezone
import json
import os
import sys
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BUCKETS = ('ordinary_green', 'pending', 'blocked', 'held', 'unknown')
WORKFLOWS = ('qa.yml', 'quality.yml', 'dead-code-check.yml', 'fast-gates.yml')
PERMANENT_HOLDS = {559, 947, 939, 1155, 982}
IDLE_GREEN_SECONDS = 3600


class GitHub:
    def __init__(self, repo):
        self.base = f'https://api.github.com/repos/{repo}'
        self.headers = {'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'}
        if os.getenv('GH_TOKEN'):
            self.headers['Authorization'] = 'Bearer ' + os.environ['GH_TOKEN']

    def get(self, path, **query):
        url = self.base + path + ('?' + urlencode(query) if query else '')
        with urlopen(Request(url, headers=self.headers), timeout=12) as res:
            return json.load(res)

    def pulls(self):
        prs = []
        for page in range(1, 11):
            batch = self.get('/pulls', state='open', base='stage', per_page=100, page=page)
            prs.extend(batch)
            if len(batch) < 100:
                if len({pr['number'] for pr in prs}) != len(prs):
                    raise ValueError('PR pagination changed during the read')
                return prs
        raise ValueError('PR inventory exceeds the reporting bound')


def check_state(pr, runs, statuses):
    if pr['mergeable'] is False or pr['mergeable_state'] in ('dirty', 'blocked', 'draft'):
        return 'blocked'
    if any(run['status'] == 'completed' and run['conclusion'] in ('failure', 'timed_out', 'startup_failure', 'action_required')
           for run in runs) or statuses in ('failure', 'error'):
        return 'blocked'
    if pr['mergeable'] is None or pr['mergeable_state'] == 'unknown':
        return 'unknown'
    if ordinary_green(runs, statuses) and pr['mergeable_state'] == 'clean':
        return 'ordinary_green'
    return 'pending'


def ordinary_green(runs, status):
    return (len(runs) == len(WORKFLOWS) and status == 'success'
            and all(run['status'] == 'completed' and run['conclusion'] == 'success' for run in runs))


def green_since(api, sha, identity):
    """First consecutive ci-ok success of this exact head, not the last refresh."""
    events = api.get(f'/commits/{sha}/statuses', per_page=100, page=1)
    if len(events) == 100:
        raise ValueError('commit status history may be incomplete')
    statuses = [event for event in events if event['context'] == 'ci-ok']
    if not statuses or (statuses[0]['id'], statuses[0]['state'], statuses[0]['updated_at']) != identity:
        raise ValueError('ci-ok history disagrees with the current status')
    usable = []
    for status in statuses:
        if status['state'] != 'success':
            break
        usable.append(datetime.fromisoformat(status['created_at'].replace('Z', '+00:00')))
    if not usable or usable != sorted(usable, reverse=True):
        raise ValueError('ci-ok success history is unordered or incomplete')
    return usable[-1]


def ordinary_evidence(api, number, sha):
    response = api.get('/actions/runs', head_sha=sha, event='pull_request', per_page=100)
    if response['total_count'] != len(response['workflow_runs']):
        raise ValueError('ordinary workflow inventory incomplete')
    newest = {}
    for run in sorted(response['workflow_runs'], key=lambda r: r['id']):
        if (run['event'] == 'pull_request' and run['head_sha'] == sha
                and run['path'].startswith('.github/workflows/')
                and any(link['number'] == number and link['base']['ref'] == 'stage' for link in run['pull_requests'])):
            name = run['path'].rsplit('/', 1)[-1]
            if name in WORKFLOWS:
                newest[name] = run
    commit_statuses = api.get(f'/commits/{sha}/status', per_page=100)
    if commit_statuses['total_count'] != len(commit_statuses['statuses']):
        raise ValueError('commit status inventory incomplete')
    ci_ok = next((s for s in commit_statuses['statuses'] if s['context'] == 'ci-ok'), None)
    status = ci_ok['state'] if ci_ok else None
    identity = (
        tuple(sorted((key, run['id'], run['run_attempt'], run['status'], run['conclusion'], run['updated_at'])
                     for key, run in newest.items())),
        (ci_ok['id'], status, ci_ok['updated_at']) if ci_ok else None,
    )
    return tuple(newest.values()), status, identity


def pr_identity(pr):
    return (pr['number'], pr['head']['sha'], pr['base']['ref'], pr['draft'])


def pr_row(api, stub, stage, held, hold_all, now):
    number = stub['number']
    pr = api.get(f'/pulls/{number}')
    sha = pr['head']['sha']
    if pr['state'] != 'open' or pr['base']['ref'] != 'stage' or pr_identity(pr) != pr_identity(stub):
        raise ValueError('PR changed during the read')
    compare = api.get(f'/compare/{stage}...{sha}', per_page=1)
    current = compare['merge_base_commit']['sha'] == stage
    identity = None
    since, idle, held_runs = None, False, False
    if hold_all or number in held or pr['draft']:
        state = 'held'
    elif not current:
        state = 'blocked'
    else:
        runs, ci_ok, identity = ordinary_evidence(api, number, sha)
        state = check_state(pr, runs, ci_ok)
        held_runs = any(run['conclusion'] == 'action_required' for run in runs)
        if ordinary_green(runs, ci_ok):
            since = max(green_since(api, sha, identity[1]), *(
                datetime.fromisoformat(run['updated_at'].replace('Z', '+00:00')) for run in runs))
            if since > now:
                raise ValueError('ordinary green clock is in the future')
            idle = (now - since).total_seconds() >= IDLE_GREEN_SECONDS
    return {'pr': number, 'head': sha, 'current_base': current, 'state': state,
            'ordinary_action_required': held_runs, 'ordinary_green_since': since.isoformat() if since else None,
            'idle_green': idle, '_evidence': identity, '_mergeable': (pr['mergeable'], pr['mergeable_state'])}


def read_queue(api, holds, hold_all, *, now=None):
    now = now or datetime.now(timezone.utc)
    stage = api.get('/branches/stage')['commit']['sha']
    date = api.get(f'/commits/{stage}')['commit']['committer']['date']
    age = max(0, int((now - datetime.fromisoformat(date.replace('Z', '+00:00'))).total_seconds()))
    snapshot = api.pulls()
    rows = []
    for stub in snapshot:
        try:
            rows.append(pr_row(api, stub, stage, holds, hold_all, now))
        except (KeyError, TypeError, ValueError, OSError) as e:
            rows.append({'pr': stub['number'], 'current_base': None, 'state': 'unknown', 'error': str(e)})
    for row in rows:
        identity = row.pop('_evidence', None)
        mergeable = row.pop('_mergeable', None)
        if row.get('ordinary_green_since') is None:
            continue
        try:
            if ordinary_evidence(api, row['pr'], row['head'])[2] != identity:
                raise ValueError('ordinary workflow or ci-ok identity changed during the read')
            pr = api.get(f"/pulls/{row['pr']}")
            if (pr['mergeable'], pr['mergeable_state']) != mergeable:
                raise ValueError('GitHub mergeability changed during the read')
        except (KeyError, TypeError, ValueError, OSError) as e:
            row.update(state='unknown', error=str(e), ordinary_green_since=None, idle_green=None)
    identities = lambda items: {pr_identity(pr) for pr in items}
    if api.get('/branches/stage')['commit']['sha'] != stage or identities(api.pulls()) != identities(snapshot):
        raise ValueError('stage or open PR identity changed during the read')
    counts = Counter(row['state'] for row in rows if row['current_base'] is True)
    all_counts = Counter(row['state'] for row in rows)
    unknown = sum(row['current_base'] is None or row['state'] == 'unknown' for row in rows)
    return {'stage': stage, 'open_depth': len(rows), 'last_stage_landing_age_seconds': age,
            'all_open': {k: None if k == 'ordinary_green' and unknown else all_counts[k] for k in BUCKETS},
            'stale_base_depth': sum(row['current_base'] is False for row in rows),
            'current_base': {k: None if k == 'ordinary_green' and unknown else counts[k] for k in BUCKETS},
            'unverified_depth': unknown,
            'idle_green_after_seconds': IDLE_GREEN_SECONDS,
            'idle_green_depth': None if unknown else sum(row.get('idle_green') is True for row in rows),
            'at_least_three_ordinary_green_candidates': None if unknown or hold_all else counts['ordinary_green'] >= 3,
            'rows': rows}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    scope = parser.add_mutually_exclusive_group(required=True)
    scope.add_argument('--holds', help='Verified comma-separated PR holds, or none. Recheck before each read.')
    scope.add_argument('--hold-all', action='store_true', help='An active stop applies to the whole queue.')
    args = parser.parse_args()
    try:
        holds = set(map(int, args.holds.split(','))) if args.holds and args.holds != 'none' else set()
        out = read_queue(GitHub('jnrahme/marsharbel'), PERMANENT_HOLDS | holds, args.hold_all)
    except (KeyError, TypeError, ValueError, OSError) as e:
        out = {'open_depth': None, 'current_base': None, 'at_least_three_ordinary_green_candidates': None, 'error': str(e)}
    json.dump(out, sys.stdout, indent=2)
    print()


if __name__ == '__main__':
    main()
