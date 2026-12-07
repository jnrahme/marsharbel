"""Fail-closed title/meta delta for hash-pinned locale catalogs.

Joey, 2026-12-05 19:03 (D-PINNED-META-GUARD-20261205): allow only the title tag and
meta description keys of a pinned master to change. Body bytes and the reviewed
pins stay exactly as pinned. The pins in the *-equivalence.json records are never
edited. A catalog counts as pinned when it equals the pinned bytes, or when putting
the recorded old values back into exactly the recorded keys gives bytes whose sha256
is the pinned sha256. Anything else raises.
"""
import hashlib
import json
from pathlib import Path

MODULE = 'scripts/i18n/pinned_meta_guard.py'
RECORD = 'locales/pinned-meta-guard.json'
# The only catalog keys this guard may ever touch: metadata title/description rows.
ALLOWED_KEY_PARTS = ('.metadata.title-', '.metadata.og-title-', '.metadata.twitter-title-',
                     '.metadata.description-', '.metadata.og-description-', '.metadata.twitter-description-')


def _sha(b):
    return hashlib.sha256(b).hexdigest()


def _dump(data, indent):
    return (json.dumps(data, ensure_ascii=False, indent=indent) + '\n').encode('utf-8')


def _entries(root):
    path = Path(root) / RECORD
    if not path.exists():
        return {}
    rec = json.loads(path.read_text(encoding='utf-8'))
    if set(rec) != {'note', 'entries'}:
        raise ValueError('pinned meta guard: record shape drift')
    out = {}
    for e in rec['entries']:
        if set(e) != {'family', 'lang', 'catalog', 'indent', 'pinnedSha256', 'currentSha256', 'edits'}:
            raise ValueError('pinned meta guard: entry shape drift')
        for key, old, new in e['edits']:
            if not any(part in key for part in ALLOWED_KEY_PARTS):
                raise ValueError('pinned meta guard: key outside title/meta scope: ' + key)
        out[(e['family'], e['lang'])] = e
    return out


def preimage_bytes(root, entry, current):
    data = json.loads(current.decode('utf-8'))
    for key, old, new in entry['edits']:
        if data.get(key) != new:
            raise ValueError('pinned meta guard: value drift at ' + key)
        data[key] = old
    return _dump(data, entry['indent'])


def effective_catalog(root, family, lang, pinned_sha):
    """Expected catalog sha for a pin reader, or None when this guard does not cover the page."""
    entry = _entries(root).get((family, lang))
    if not entry:
        return None
    if entry['pinnedSha256'] != pinned_sha:
        raise ValueError('pinned meta guard: record pin differs from the equivalence pin ' + family + ' ' + lang)
    current = (Path(root) / entry['catalog']).read_bytes()
    if _sha(current) == pinned_sha:
        return pinned_sha
    if _sha(current) != entry['currentSha256']:
        raise ValueError('pinned meta guard: catalog changed beyond the recorded delta ' + family + ' ' + lang)
    if _sha(preimage_bytes(root, entry, current)) != pinned_sha:
        raise ValueError('pinned meta guard: preimage does not reproduce the pin ' + family + ' ' + lang)
    return entry['currentSha256']
