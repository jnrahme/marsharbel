"""Restore the pre-refresh English 22nd-of-the-month page before checking the master pin.

The English page was refreshed; the eight locale mirrors and every pin stay on
the earlier bytes until the locale copy is reviewed.
"""
import json
from pathlib import Path

PATH = '22nd-of-the-month.html'
MARKER = '<title>Saint Charbel on the 22nd of Each Month'
SEGMENTS = json.loads(Path(__file__).with_suffix('.json').read_text())


def restore(path, raw):
    if path != PATH:
        return raw
    from i18n.inline_signup import strip as _signup_strip  # the signup sits inside a refreshed segment
    raw = _signup_strip(path, raw)
    is_bytes = isinstance(raw, bytes)
    text = raw.decode('utf-8') if is_bytes else raw
    if MARKER not in text:
        return raw
    for old, new in SEGMENTS:
        if text.count(new) != 1:
            raise ValueError('22nd refresh: changed or incomplete projection')
        text = text.replace(new, old)
    return text.encode('utf-8') if is_bytes else text
