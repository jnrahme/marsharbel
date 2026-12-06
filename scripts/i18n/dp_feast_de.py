"""Finite preimage for the feast-day Daily prayer link (DE exact catalog + master).

Reconstruction only. Current bytes must be either the immutable C2 bytes or
exactly the fixed delta applied to them; anything else is rejected. Inert
until the delta lands. Never writes files.
"""
import hashlib
import json
import subprocess
from pathlib import Path

MODULE = 'scripts/i18n/dp_feast_de.py'
RECORD = 'locales/dp-feast-de.json'
C2 = '69a74a3d4d011b7893467bcf4f051b6f52076724'
DE = 'locales/de/feast-exact.json'
MASTER = 'saint-charbel-feast-day.html'
SRC = 'src/pages/saint-charbel-feast-day.html'
AR = 'ar/feast-day.html'
AR_ANCHOR = '<a class="btn subtle" href="/ar/prayer-library">\u0645\u0643\u062a\u0628\u0629 \u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0643\u0627\u0645\u0644\u0629</a>\n'.encode()
AR_LINK = '<a class="btn subtle" href="/daily-prayer">\u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u064a\u0648\u0645\u064a\u0629 (\u0628\u0627\u0644\u0625\u0646\u062c\u0644\u064a\u0632\u064a\u0629)</a>\n'.encode()
DEP = 'de/gedenktag.html'
DEP_ANCHOR = '<a class="btn subtle" href="/prayer-library">Vollst\u00e4ndige Gebetssammlung</a>\n'.encode()
DEP_LINK = '<a class="btn subtle" href="/daily-prayer">T\u00e4gliches Gebet (Englisch)</a>\n'.encode()
PATHS = frozenset({DE, MASTER, SRC, AR, DEP})
OLD_MASTER_SHA = 'dc49738da7efc7f3b66e365ae589644b9578e4c39d103c8caa735a7efc3f4ee2'
NEW_MASTER_SHA = '81f467923df68d2226739853037116c18ec06fa69c7ab2d0298be8922903d547'
ANCHOR = b'<a class="btn subtle" href="prayer-library">Full Prayer Library</a>\n'
LINK = b'                <a class="btn subtle" href="daily-prayer">Daily prayer</a>\n'
NODE = {'source': 'Daily prayer', 'text': 'T\u00e4gliches Gebet (Englisch)'}
INSERT_AT = 13

def derive(path, original):
    if path == MASTER:
        if original.count(ANCHOR) != 1 or b'href="daily-prayer"' in original:
            raise ValueError('feast DE: master occurrence drift')
        return original.replace(ANCHOR, ANCHOR + LINK)
    if path == DEP:
        if original.count(DEP_ANCHOR) != 1 or b'href="/daily-prayer"' in original:
            raise ValueError('feast DE: de page occurrence drift')
        return original.replace(DEP_ANCHOR, DEP_ANCHOR + DEP_LINK)
    if path == AR:
        if original.count(AR_ANCHOR) != 1 or b'href="/daily-prayer"' in original:
            raise ValueError('feast DE: ar twin occurrence drift')
        return original.replace(AR_ANCHOR, AR_ANCHOR + AR_LINK)
    if path == SRC:
        if original.count(ANCHOR) != 1 or b'href="daily-prayer"' in original:
            raise ValueError('feast DE: source occurrence drift')
        return original.replace(ANCHOR, ANCHOR + LINK)
    if path == DE:
        data = json.loads(original, object_pairs_hook=dict)
        if data.get('masterSha256') != OLD_MASTER_SHA:
            raise ValueError('feast DE: old master pin drift')
        slots = data['slots']
        if json.dumps(data, indent=2, ensure_ascii=False).encode() + b'\n' != original and \
           json.dumps(data, indent=2, ensure_ascii=False).encode() != original:
            raise ValueError('feast DE: catalog serialization drift')
        if str(INSERT_AT) not in slots or slots[str(INSERT_AT)].get('source') != 'Part of the':
            raise ValueError('feast DE: insertion point drift')
        keys = sorted(slots, key=int)
        if keys != [str(i) for i in range(1, len(keys) + 1)] and keys != [str(i) for i in range(0, len(keys))]:
            raise ValueError('feast DE: slot numbering drift')
        new = {}
        for k in keys:
            n = int(k)
            if n == INSERT_AT:
                new[str(n)] = dict(NODE)
            new[str(n + 1 if n >= INSERT_AT else n)] = slots[k]
        data['slots'] = new
        data['masterSha256'] = NEW_MASTER_SHA
        out = json.dumps(data, indent=2, ensure_ascii=False).encode()
        return out + b'\n' if original.endswith(b'\n') else out
    raise ValueError('feast DE: path outside finite inventory')

def _git(root, *args):
    return subprocess.check_output(['git', '-C', str(root), *args], stderr=subprocess.PIPE)

def _invert(path, derived_bytes):
    # Exact inverse of derive(); every check fail-closed. Used to reconstruct
    # the C2 bytes from the current bytes when the C2 commit is not in the
    # local object store (the proof still verifies the reconstruction against
    # the pinned c2Sha256 before trusting it).
    if path == MASTER or path == SRC:
        if derived_bytes.count(ANCHOR + LINK) != 1:
            raise ValueError('feast DE: master inverse occurrence drift')
        return derived_bytes.replace(ANCHOR + LINK, ANCHOR)
    if path == DEP:
        if derived_bytes.count(DEP_ANCHOR + DEP_LINK) != 1:
            raise ValueError('feast DE: de page inverse occurrence drift')
        return derived_bytes.replace(DEP_ANCHOR + DEP_LINK, DEP_ANCHOR)
    if path == AR:
        if derived_bytes.count(AR_ANCHOR + AR_LINK) != 1:
            raise ValueError('feast DE: ar twin inverse occurrence drift')
        return derived_bytes.replace(AR_ANCHOR + AR_LINK, AR_ANCHOR)
    if path == DE:
        data = json.loads(derived_bytes, object_pairs_hook=dict)
        if data.get('masterSha256') != NEW_MASTER_SHA:
            raise ValueError('feast DE: new master pin drift')
        slots = data['slots']
        if slots.get(str(INSERT_AT)) != NODE:
            raise ValueError('feast DE: inserted node drift')
        keys = sorted(slots, key=int)
        above = [k for k in keys if int(k) > INSERT_AT]
        if above != [str(INSERT_AT + 1 + i) for i in range(len(above))]:
            raise ValueError('feast DE: inverse slot numbering drift')
        new = {}
        for k in keys:
            n = int(k)
            if n == INSERT_AT:
                continue
            new[str(n - 1 if n > INSERT_AT else n)] = slots[k]
        data['slots'] = new
        data['masterSha256'] = OLD_MASTER_SHA
        out = json.dumps(data, indent=2, ensure_ascii=False).encode()
        return out + b'\n' if derived_bytes.endswith(b'\n') else out
    raise ValueError('feast DE: path outside finite inventory')

def _c2_bytes(root, path, current, c2_sha):
    # Primary source: the C2 commit in local history. Fallback: reconstruct by
    # inverting the fixed delta from the current bytes; the reconstruction is
    # accepted only if it hashes to the pinned c2Sha256 AND re-derives to
    # exactly the current bytes, so the proof strength is unchanged.
    try:
        return _git(root, 'show', C2 + ':' + path)
    except subprocess.CalledProcessError:
        pass
    if hashlib.sha256(current).hexdigest() == c2_sha:
        return current
    original = _invert(path, current)
    if hashlib.sha256(original).hexdigest() != c2_sha:
        raise ValueError('feast DE: C2 reconstruction differs from pin')
    if derive(path, original) != current:
        raise ValueError('feast DE: C2 reconstruction does not re-derive current bytes')
    return original

def preimage(root, path, current):
    if path not in PATHS:
        return current
    root = Path(root)
    record = root / RECORD
    if not record.exists():
        return current
    data = json.loads(record.read_bytes())
    if set(data) != {'base', 'paths'} or data['base'] != C2 or set(data['paths']) != PATHS:
        raise ValueError('feast DE: record scope drift')
    row = data['paths'][path]
    original = _c2_bytes(root, path, current, row['c2Sha256'])
    if hashlib.sha256(original).hexdigest() != row['c2Sha256']:
        raise ValueError('feast DE: C2 pin drift')
    if current == original:
        return current
    derived = derive(path, original)
    if hashlib.sha256(derived).hexdigest() != row['derivedSha256']:
        raise ValueError('feast DE: derived delta differs from pinned record')
    if current != derived:
        raise ValueError('feast DE: bytes outside fixed delta')
    return original
