#!/usr/bin/env python3
"""Fail when a workflow could carry a deploy credential, or a private key is committed.

Rule (Joey, 2026-12-03): credentials stay on the server, never in GitHub.
Checks, all fail closed:
  1. .github/workflows/*: no reference to a credential-shaped secret name
     (VPS_*, *SSH*, *PRIVATE_KEY*, *DEPLOY_KEY*, *KNOWN_HOSTS*, *_PEM) unless the
     exact name is listed in config/security/allowed-workflow-secrets.json.
  2. .github/workflows/*: no step that installs SSH credentials (ssh-agent
     actions, ssh-add, writing ~/.ssh keys).
  3. Tracked text files: no PEM or OpenSSH private key block.
  4. Tracked files: no GitHub access-token-shaped strings, even in binary files.
Usage: python3 scripts/ci/check_no_deploy_secrets.py [--root DIR] [--ref COMMIT | --staged]
"""
import argparse, json, os, re, subprocess, sys
from pathlib import Path

SECRET_REF = re.compile(r'secrets\.([A-Za-z0-9_]+)')
CRED_NAME = re.compile(r'(^VPS_)|SSH|PRIVATE_KEY|DEPLOY_KEY|KNOWN_HOSTS|_PEM$|_PEM_', re.I)
SSH_INSTALL = [re.compile(p, re.I) for p in (
    r'webfactory/ssh-agent', r'shimataro/ssh-key-action', r'\bssh-add\b',
    r'(>|tee)\s*\S*\.ssh/(id_|id\b)', r'install\s+-d[^\n]*\.ssh')]
KEY_BLOCK = re.compile('-----BEGIN ' + r'(?:[A-Z0-9]+ )*PRIVATE KEY-----')
# Use the same conservative minimum payload length for all six prefixes. Bare
# prefix names in documentation are not credentials. Git grep uses POSIX ERE.
GITHUB_TOKEN = r'(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})'
COMMIT_ID = re.compile(r'(?:[0-9a-f]{40}|[0-9a-f]{64})\Z')


def github_token_problem(root, ref=None, staged=False):
    args = ['git', '--no-pager', '--no-replace-objects', '-C', str(root),
            'grep', '--threads=8', '--quiet', '--no-textconv', '--extended-regexp', '-e', GITHUB_TOKEN]
    if ref is not None:
        if not COMMIT_ID.fullmatch(ref):
            return 'GitHub token scan needs an exact commit ID'
        args.append(ref)
    elif staged:
        args.append('--cached')
    args.append('--')
    env = {name: value for name, value in os.environ.items() if not name.startswith('GIT_TRACE')}
    env.update(GIT_NO_LAZY_FETCH='1', GIT_TERMINAL_PROMPT='0', LC_ALL='C')
    try:
        result = subprocess.run(args, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                stderr=subprocess.DEVNULL, check=False)
    except OSError:
        return 'GitHub token scan could not complete; details suppressed'
    if result.returncode == 1:
        return None
    if result.returncode == 0:
        return 'tracked file contains GitHub token-shaped material; details suppressed'
    return 'GitHub token scan could not complete; details suppressed'


def tracked(root):
    try:
        out = subprocess.check_output(['git', '-C', str(root), 'ls-files', '-z'], stderr=subprocess.DEVNULL)
        return [root / p for p in out.decode().split('\0') if p]
    except Exception:
        return [p for p in root.rglob('*') if p.is_file() and '.git' not in p.parts and 'node_modules' not in p.parts]


def check(root, ref=None, staged=False):
    root = Path(root)
    # Stop before legacy diagnostics if a token was found or the token scan failed.
    token_problem = github_token_problem(root, ref, staged)
    if token_problem:
        return [token_problem]
    problems = []
    cfg = root / 'config/security/allowed-workflow-secrets.json'
    allowed = set(json.loads(cfg.read_text()).get('allowedCredentialShapedSecrets', [])) if cfg.exists() else set()
    for wf in sorted((root / '.github/workflows').glob('*.y*ml')):
        text = wf.read_text(errors='replace')
        for name in sorted(set(SECRET_REF.findall(text))):
            if CRED_NAME.search(name) and name not in allowed:
                problems.append(f'{wf.relative_to(root)}: references credential-shaped secret {name} (credentials stay on the server)')
        for rx in SSH_INSTALL:
            if rx.search(text):
                problems.append(f'{wf.relative_to(root)}: installs SSH credentials in CI (pattern {rx.pattern})')
    for p in tracked(root):
        if p.name == 'check_no_deploy_secrets.py' or not p.is_file() or p.stat().st_size > 2_000_000:
            continue
        try:
            text = p.read_text()
        except (UnicodeDecodeError, OSError):
            continue
        if KEY_BLOCK.search(text):
            problems.append(f'{p.relative_to(root)}: contains a private key block')
    return problems


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', default=Path(__file__).resolve().parents[2])
    source = ap.add_mutually_exclusive_group()
    source.add_argument('--ref', help='Scan this exact commit for GitHub tokens instead of the checkout')
    source.add_argument('--staged', action='store_true', help='Scan the index for GitHub tokens')
    args = ap.parse_args()
    try:
        probs = check(args.root, args.ref, args.staged)
    except (OSError, ValueError):
        probs = ['deploy-secret guard could not complete; details suppressed']
    for line in probs:
        print('FAIL', re.sub(GITHUB_TOKEN, '[REDACTED]', line))
    print('deploy-secret guard:', 'FAILED' if probs else 'ok')
    sys.exit(1 if probs else 0)
