#!/usr/bin/env python3
"""The Playwright image CI runs in: the version package-lock.json installs, so the two cannot differ."""
import json
import re
import sys
from pathlib import Path


def image(root=Path(__file__).resolve().parents[2]):
    lock = json.loads((Path(root) / 'package-lock.json').read_text(encoding='utf-8'))
    version = lock['packages']['node_modules/@playwright/test']['version']
    if not re.fullmatch(r'\d+\.\d+\.\d+', version):
        raise SystemExit(f'unexpected @playwright/test version in package-lock.json: {version!r}')
    return f'mcr.microsoft.com/playwright:v{version}-noble'


if __name__ == '__main__':
    sys.stdout.write(image() + '\n')
