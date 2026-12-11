"""Finite preimage for the feast-day Daily prayer link (DE exact catalog + master).

Reconstruction only. Current bytes must be either the immutable C2 bytes or
exactly the fixed delta applied to them; anything else is rejected. Inert
until the delta lands. Never writes files.
"""
import hashlib
import json
import re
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


# --- Layer 2: feast upcoming-dates correction (2026-12-07). Exact string replacements applied
# AFTER the Daily-prayer-link delta above, each with an exact inverse. Joey approved this
# second fixed-delta layer 2026-12-07 (disclosed in the PR). Nothing in layer 1 is loosened.
NEW2_MASTER_SHA = '763d7dadebcbfc410eac59d03cf2ffe7f7e2f59a04897e416f1954acddb7fa9c'
_EN_Y = ['2026','2027','2028','2029','2030']
_EN_D = ['Sunday, July 19','Sunday, July 18','Sunday, July 16','Sunday, July 15','Sunday, July 21']
_EN_D2 = ['Sunday, July 18','Sunday, July 16','Sunday, July 15','Sunday, July 21','Sunday, July 20']
_DE_D = ['Sonntag, 19. Juli','Sonntag, 18. Juli','Sonntag, 16. Juli','Sonntag, 15. Juli','Sonntag, 21. Juli']
_DE_D2 = ['Sonntag, 18. Juli','Sonntag, 16. Juli','Sonntag, 15. Juli','Sonntag, 21. Juli','Sonntag, 20. Juli']
_AR_Y = ['\u0662\u0660\u0662\u0666','\u0662\u0660\u0662\u0667','\u0662\u0660\u0662\u0668','\u0662\u0660\u0662\u0669','\u0662\u0660\u0663\u0660']
_AR_D = ['\u0627\u0644\u0623\u062d\u062f \u0661\u0669 \u062a\u0645\u0648\u0632','\u0627\u0644\u0623\u062d\u062f \u0661\u0668 \u062a\u0645\u0648\u0632','\u0627\u0644\u0623\u062d\u062f \u0661\u0666 \u062a\u0645\u0648\u0632','\u0627\u0644\u0623\u062d\u062f \u0661\u0665 \u062a\u0645\u0648\u0632','\u0627\u0644\u0623\u062d\u062f \u0662\u0661 \u062a\u0645\u0648\u0632']
_AR_D2 = _AR_D[1:] + ['\u0627\u0644\u0623\u062d\u062f \u0662\u0660 \u062a\u0645\u0648\u0632']
_EN_P = 'In 2026 the third Sunday is July 19, five days before July 24. In 2027 it is July 18, six days earlier.'
_EN_P2 = 'In 2027 the third Sunday is July 18, six days before July 24. In 2028 it is July 16, eight days earlier.'

def _items(years, dates, last_year_lines=None):
    return ''.join(f'<li><strong>{y}:</strong> {d}</li>\n' for y, d in zip(years, dates))

def _swap(data, old, new, label):
    if data.count(old) != 1 or data.count(new) != 0:
        raise ValueError('feast DE: layer 2 occurrence drift ' + label)
    return data.replace(old, new)

def _lists(path):
    if path in (MASTER, SRC):
        return _items(_EN_Y, _EN_D), _items(_EN_Y[1:] + ['2031'], _EN_D2)
    if path == DEP:
        return _items(_EN_Y, _DE_D), _items(_EN_Y[1:] + ['2031'], _DE_D2)
    if path == AR:
        return _items(_AR_Y, _AR_D), _items(_AR_Y[1:] + ['\u0662\u0660\u0663\u0661'], _AR_D2)
    raise ValueError('feast DE: layer 2 path')

_DE_SLOTS = [str(i) for i in range(31, 41)]

def _de_catalog(original, forward):
    data = json.loads(original, object_pairs_hook=dict)
    slots = data['slots']
    old_pins = (NEW_MASTER_SHA, NEW2_MASTER_SHA) if forward else (NEW2_MASTER_SHA, NEW_MASTER_SHA)
    if data.get('masterSha256') != old_pins[0]:
        raise ValueError('feast DE: layer 2 master pin drift')
    src_old = [x for pair in zip([y + ':' for y in _EN_Y], _EN_D) for x in pair]
    src_new = [x for pair in zip([y + ':' for y in _EN_Y[1:] + ['2031']], _EN_D2) for x in pair]
    txt_old = [x for pair in zip([y + ':' for y in _EN_Y], _DE_D) for x in pair]
    txt_new = [x for pair in zip([y + ':' for y in _EN_Y[1:] + ['2031']], _DE_D2) for x in pair]
    if not forward:
        src_old, src_new, txt_old, txt_new = src_new, src_old, txt_new, txt_old
    # list slots: source and text swap; slot labels are digits-only in DE
    for k, so, sn, to, tn in zip(_DE_SLOTS, src_old, src_new, txt_old, txt_new):
        if slots[k]['source'] != so or slots[k]['text'] != to:
            raise ValueError('feast DE: layer 2 list slot drift ' + k)
        slots[k] = {'source': sn, 'text': tn}
    p_old, p_new = (_EN_P, _EN_P2) if forward else (_EN_P2, _EN_P)
    node = slots['107']
    if node['source'].count(p_old) != 1:
        raise ValueError('feast DE: layer 2 paragraph slot drift')
    node['source'] = node['source'].replace(p_old, p_new)   # German text left for native review
    data['masterSha256'] = old_pins[1]
    out = json.dumps(data, indent=2, ensure_ascii=False).encode()
    return out + b'\n' if original.endswith(b'\n') else out

def derive2(path, derived, forward=True):
    if path == DE:
        return _de_catalog(derived, forward)
    old, new = _lists(path)
    if not forward:
        old, new = new, old
    text = derived.decode()
    text = _swap(text, old, new, path)
    if path in (MASTER, SRC):
        po, pn = (_EN_P, _EN_P2) if forward else (_EN_P2, _EN_P)
        text = _swap(text, po, pn, path + ' paragraph')
    return text.encode()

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

def _c2_bytes(root, path, current, c2_sha, dates2=None):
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
    if dates2 and hashlib.sha256(current).hexdigest() == dates2:
        current = derive2(path, current, forward=False)
    original = _invert(path, current)
    if hashlib.sha256(original).hexdigest() != c2_sha:
        raise ValueError('feast DE: C2 reconstruction differs from pin')
    if derive(path, original) != current:
        raise ValueError('feast DE: C2 reconstruction does not re-derive current bytes')
    return original

def preimage(root, path, current):
    if path not in PATHS:
        return current
    # German header EN-marker delta (2026-12-09 ruling): exact-inverse
    # header-marking normalization, no re-pin (record/original unchanged).
    current = re.sub(rb'<span class="enc-language"><span class="enc-language-full">(\(Englisch\))</span><span class="enc-language-short" aria-hidden="true">EN</span></span>', rb'<span class="enc-language">\1</span>', current)
    root = Path(root)
    record = root / RECORD
    if not record.exists():
        return current
    data = json.loads(record.read_bytes())
    if set(data) != {'base', 'paths'} or data['base'] != C2 or set(data['paths']) != PATHS:
        raise ValueError('feast DE: record scope drift')
    row = data['paths'][path]
    original = _c2_bytes(root, path, current, row['c2Sha256'], row.get('dates2Sha256'))
    if hashlib.sha256(original).hexdigest() != row['c2Sha256']:
        raise ValueError('feast DE: C2 pin drift')
    if current == original:
        return current
    derived = derive(path, original)
    if hashlib.sha256(derived).hexdigest() != row['derivedSha256']:
        raise ValueError('feast DE: derived delta differs from pinned record')
    if current == derived:
        return original
    dates2 = row.get('dates2Sha256')
    if dates2:
        d2 = derive2(path, derived)
        if hashlib.sha256(d2).hexdigest() == dates2 and current == d2:
            return original
    raise ValueError('feast DE: bytes outside fixed delta')
