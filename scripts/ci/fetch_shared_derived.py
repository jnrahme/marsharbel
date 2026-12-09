#!/usr/bin/env python3
"""Download the once-per-run shared-derived artifact and apply it.

Shards and qa-gates call this instead of regen_shared_derived.sh. The producing
job is qa-shared-derived. This polls because those jobs start in parallel with
it (their checkout and installs overlap the regen) and only block once they
are ready to test.

Fails closed: a failed or skipped producer, a SHA mismatch, or a missing
artifact is an error. The patch is applied unstaged so a drift from the
committed bytes stays visible to the same git checks as a local regen.
"""
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

JOB_NAME = 'qa-shared-derived'
ARTIFACT = 'qa-shared-derived'
APPLY = Path(__file__).resolve().parent / 'apply_shared_derived.sh'
# Producer timeout is 20 minutes. Stay inside the 45-minute shard budget.
DEADLINE_S = 20 * 60
POLL_S = 10
# Upload can lag the job's success conclusion by a few seconds.
SUCCESS_WITHOUT_ARTIFACT_S = 120


def decide(job, artifact_present, success_age_s=None):
    """Return 'ready', 'wait', or 'fail: <reason>'.

    success_age_s is how long the producer has been success without the
    artifact. None means this observation is the first success.
    """
    if job is None:
        return 'wait'
    status = job.get('status')
    conclusion = job.get('conclusion')
    if status != 'completed':
        return 'wait'
    if conclusion != 'success':
        return 'fail: %s finished with %s' % (JOB_NAME, conclusion or status)
    if artifact_present:
        return 'ready'
    if success_age_s is not None and success_age_s > SUCCESS_WITHOUT_ARTIFACT_S:
        return 'fail: %s succeeded but artifact %s was not published' % (JOB_NAME, ARTIFACT)
    return 'wait'


def redact(text):
    return re.sub(r'(sig=)[^&\s]+', r'\1REDACTED', text or '')


def api_json(url, token, attempts=5):
    # 5xx and network blips happen while a run is in progress. Auth and
    # missing-run errors will not start working if we keep polling.
    last = 'unknown error'
    for attempt in range(attempts):
        req = urllib.request.Request(url, headers={
            'Authorization': 'Bearer ' + token,
            'Accept': 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'marsharbel-qa-shared-derived',
        })
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode())
        except urllib.error.HTTPError as error:
            body = redact(error.read().decode('utf-8', 'replace')[:500])
            last = 'GitHub API %s %s: %s' % (error.code, url.split('?', 1)[0], body)
            if error.code in (401, 403, 404):
                raise SystemExit(last)
        except urllib.error.URLError as error:
            last = 'GitHub API unreachable: %s' % redact(str(error.reason))
        if attempt + 1 < attempts:
            time.sleep(min(2 ** attempt, 8))
    raise SystemExit(last)


def find_job(jobs):
    matches = [j for j in jobs if j.get('name') == JOB_NAME]
    if len(matches) > 1:
        raise SystemExit('more than one %s job in this attempt' % JOB_NAME)
    return matches[0] if matches else None


def find_artifact(artifacts):
    matches = [a for a in artifacts if a.get('name') == ARTIFACT and not a.get('expired')]
    if len(matches) > 1:
        raise SystemExit('more than one %s artifact' % ARTIFACT)
    return matches[0] if matches else None


class _DropAuthOnRedirect(urllib.request.HTTPRedirectHandler):
    # The artifact endpoint 302s to a signed blob URL. urllib copies
    # Authorization onto that request, and the blob host rejects it.
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        new = super().redirect_request(req, fp, code, msg, headers, newurl)
        if new is not None:
            for key in list(new.headers):
                if key.lower() == 'authorization':
                    del new.headers[key]
        return new


def download_zip(url, token, dest):
    opener = urllib.request.build_opener(_DropAuthOnRedirect)
    req = urllib.request.Request(url, headers={
        'Authorization': 'Bearer ' + token,
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'marsharbel-qa-shared-derived',
    })
    try:
        with opener.open(req, timeout=180) as resp:
            dest.write_bytes(resp.read())
    except urllib.error.HTTPError as error:
        body = redact(error.read().decode('utf-8', 'replace')[:300])
        raise SystemExit('artifact download failed: %s %s' % (error.code, body))


def safe_extract(zf, dest):
    root = dest.resolve()
    for info in zf.infolist():
        parts = Path(info.filename).parts
        if info.filename.startswith('/') or '..' in parts:
            raise SystemExit('unsafe path in shared derived artifact')
        target = (root / info.filename).resolve()
        if target != root and root not in target.parents:
            raise SystemExit('unsafe path in shared derived artifact')
    zf.extractall(root)


def locate(dest):
    if (dest / 'source-sha').is_file() and (dest / 'shared-derived.patch').is_file():
        return dest
    kids = [p for p in dest.iterdir() if p.is_dir()]
    for kid in kids:
        if (kid / 'source-sha').is_file() and (kid / 'shared-derived.patch').is_file():
            return kid
    raise SystemExit('shared derived artifact is missing source-sha or shared-derived.patch')


def wait_until_ready(poll, sleep, monotonic, deadline_s):
    success_at = None
    while True:
        now = monotonic()
        if now >= deadline_s:
            raise SystemExit('timed out waiting for %s' % ARTIFACT)
        job, artifact_present = poll()
        age = None if success_at is None or job is None or job.get('conclusion') != 'success' else now - success_at
        if job is not None and job.get('status') == 'completed' and job.get('conclusion') == 'success':
            if success_at is None:
                success_at = now
                age = 0
        else:
            success_at = None
            age = None
        decision = decide(job, artifact_present, age)
        if decision == 'ready':
            return
        if decision.startswith('fail:'):
            raise SystemExit(decision[len('fail: '):])
        status = 'not scheduled yet' if job is None else '%s/%s' % (job.get('status'), job.get('conclusion'))
        print('waiting for %s (%s)' % (JOB_NAME, status), flush=True)
        sleep(min(POLL_S, max(0, deadline_s - monotonic())))


def main():
    token = os.environ.get('GITHUB_TOKEN') or ''
    repo = os.environ.get('GITHUB_REPOSITORY') or ''
    run_id = os.environ.get('GITHUB_RUN_ID') or ''
    api = os.environ.get('GITHUB_API_URL') or 'https://api.github.com'
    missing = [name for name, value in (
        ('GITHUB_TOKEN', token), ('GITHUB_REPOSITORY', repo), ('GITHUB_RUN_ID', run_id)) if not value]
    if missing:
        raise SystemExit('missing environment (container jobs must set these on the step): ' + ', '.join(missing))
    base = '%s/repos/%s' % (api.rstrip('/'), repo)

    def listed(payload, key):
        rows = payload.get(key) or []
        total = payload.get('total_count')
        if isinstance(total, int) and total > len(rows):
            raise SystemExit('%s list was truncated (%s of %s)' % (key, len(rows), total))
        return rows

    def poll():
        jobs = api_json('%s/actions/runs/%s/jobs?filter=latest&per_page=100' % (base, run_id), token)
        arts = api_json('%s/actions/runs/%s/artifacts?per_page=100' % (base, run_id), token)
        job = find_job(listed(jobs, 'jobs'))
        art = find_artifact(listed(arts, 'artifacts'))
        return job, art is not None

    # Stash the artifact record from the last successful poll inside poll's closure
    # by listing again once ready. Two reads are cheap and avoid a race with a
    # half-published record: wait_until_ready only returns when one was visible.
    start = time.monotonic()
    wait_until_ready(poll, time.sleep, time.monotonic, start + DEADLINE_S)
    arts = api_json('%s/actions/runs/%s/artifacts?per_page=100' % (base, run_id), token)
    art = find_artifact(listed(arts, 'artifacts'))
    if art is None or not art.get('archive_download_url'):
        raise SystemExit('artifact %s disappeared before download' % ARTIFACT)
    dest = Path('tmp/qa-shared-derived-in')
    if dest.exists():
        raise SystemExit('refusing to reuse %s' % dest)
    dest.mkdir(parents=True)
    zip_path = dest / 'artifact.zip'
    download_zip(art['archive_download_url'], token, zip_path)
    with zipfile.ZipFile(zip_path) as zf:
        safe_extract(zf, dest)
    zip_path.unlink()
    folder = locate(dest)
    subprocess.check_call(['bash', str(APPLY), str(folder)])


if __name__ == '__main__':
    main()
