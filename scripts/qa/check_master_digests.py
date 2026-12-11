"""Read-only pre-push validation of changed keyed English masters/bindings."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from i18n.keyed_master import apply_keyed_master


def changed_paths(root, base):
    def git(*args):
        return subprocess.check_output(['git', '-C', str(root), *args])

    ancestor = git('merge-base', base, 'HEAD').decode().strip()
    entries = git('diff', '--name-only', '--no-renames', '-z', ancestor, '--')
    entries += git('ls-files', '--others', '--exclude-standard', '-z')
    return {path.decode() for path in entries.split(b'\0') if path}


def check(root, paths):
    errors = []
    count = 0
    for relative in sorted(paths):
        path = Path(relative)
        if (path.parent == Path('locales/en') and path.name.endswith('-bindings.json')
                and not (root / path).is_file()):
            errors.append(f'{relative}: changed binding file is missing; review its master/catalog linkage')
    for path in sorted((root / 'locales/en').glob('*-bindings.json')):
        relative = path.relative_to(root).as_posix()
        try:
            contract = json.loads(path.read_text(encoding='utf-8'))
            master = contract['master']
        except (OSError, ValueError, KeyError) as exc:
            errors.append(f'{relative}: cannot read master binding: {exc}')
            continue
        family = path.name.removesuffix('-bindings.json')
        copy = f'locales/en/{family}-copy.json'
        if not paths.intersection((relative, master, copy)):
            continue
        count += 1
        try:
            if not (root / master).resolve().is_relative_to(root.resolve()):
                raise ValueError('master is outside the checkout')
            apply_keyed_master(root, family, 'en')
        except (OSError, ValueError, KeyError, IndexError, TypeError) as exc:
            errors.append(f'{relative} ({master}): {exc}')
    return count, errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='origin/stage', help='PR target ref (default: origin/stage)')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    try:
        count, errors = check(root, changed_paths(root, args.base))
    except subprocess.CalledProcessError as exc:
        raise SystemExit(f'Cannot compare master digests to {args.base}; fetch the PR base first.') from exc
    if errors:
        raise SystemExit('\n'.join(errors) + '\nNo files changed. Review the master and its bindings/catalogs; do not auto-repin.')
    print(f'Master digest check passed: {count} changed keyed English families.')


if __name__ == '__main__':
    main()
