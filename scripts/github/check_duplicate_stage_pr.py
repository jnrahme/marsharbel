#!/usr/bin/env python3
"""Check a proposed stage PR against open work, including drafts."""
import argparse
import json
import re
import subprocess
import sys

REPO = 'jnrahme/marsharbel'
DERIVED = {'sitemap.xml', 'sitemap-images.xml', 'sitemap-video.xml',
           'same-page-manifest.js', 'same-page-copy.js', 'home.css', 'feed.xml'}


def scope(paths):
    return {p.removeprefix('src/pages/') for p in paths
            if p not in DERIVED and not p.startswith('search-index/')}


def compare(candidate, opened):
    raw = set(candidate)
    candidate = scope(raw)
    matches = []
    for n, paths in opened:
        other_raw = set(paths)
        other = scope(other_raw)
        if raw == other_raw or (candidate and candidate == other):
            matches.append((n, 'same scope', sorted(candidate or raw)))
        elif overlap := candidate & other:
            matches.append((n, 'overlapping scope', sorted(overlap)))
    return matches


def gh(*args):
    return json.loads(subprocess.check_output(['gh', *args], text=True))


def file_paths(rows):
    return {value for row in rows for key in ('filename', 'previous_filename')
            if (value := row.get(key))}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--head', required=True, help='Already pushed same-repo branch')
    args = parser.parse_args(argv)
    if not re.fullmatch(r'[A-Za-z0-9_./-]+', args.head) or args.head.startswith('-'):
        parser.error('expected a same-repo branch name')
    try:
        comparison = gh('api', f'repos/{REPO}/compare/stage...{args.head}')
        rows = comparison['files']
        if not rows or len(rows) >= 300 or comparison.get('status') != 'ahead':
            raise ValueError('head must contain current stage and have 1–299 changed files')
        active = gh('api', '--paginate', '--slurp', f'repos/{REPO}/pulls?state=open&base=stage&per_page=100')
        proposals = []
        for page in active:
            for pr in page:
                n = int(pr['number'])
                if (pr['head'].get('repo') or {}).get('full_name') == REPO and pr['head']['ref'] == args.head:
                    print(f'Blocked: branch already has open PR #{n}; update it in place.', file=sys.stderr)
                    return 1
                pages = gh('api', '--paginate', '--slurp', f'repos/{REPO}/pulls/{n}/files?per_page=100')
                count = pr.get('changed_files')
                if count is None:
                    count = gh('api', f'repos/{REPO}/pulls/{n}').get('changed_files')
                if not isinstance(pages, list) or any(not isinstance(batch, list) for batch in pages):
                    raise ValueError(f'malformed file pagination for PR #{n}')
                files = [item for batch in pages for item in batch]
                if (type(count) is not int or not 0 < count <= 3000 or len(files) != count
                        or any(not isinstance(row, dict) or not isinstance(row.get('filename'), str)
                               or not row['filename'] for row in files)
                        or len({row['filename'] for row in files}) != count):
                    raise ValueError(f'cannot inspect complete file list for PR #{n}')
                proposals.append((n, file_paths(files)))
        blocked = False
        for n, kind, paths in compare(file_paths(rows), proposals):
            blocked |= kind == 'same scope'
            level = 'Blocked' if kind == 'same scope' else 'Review overlap'
            print(f'{level}: {kind} as open PR #{n}: {", ".join(paths)}', file=sys.stderr)
        return int(blocked)
    except (subprocess.CalledProcessError, OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        print(f'Duplicate PR check could not verify open work: {exc}', file=sys.stderr)
        return 2


if __name__ == '__main__':
    sys.exit(main())
