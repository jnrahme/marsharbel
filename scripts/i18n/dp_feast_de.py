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

# --- Layer 3: who gives the day of his ordination, and where he was canonized (2026-12-26).
# His own Order gives July 23, 1859, at Bkerke; the page of the Canadian eparchy that was named here no
# longer opens. Paul VI canonized him in Saint Peter's Basilica, not in the Square (CNEWA, Spring 1978;
# Santi e Beati), as the history and canonization pages say. Exact replacements on top of layer 2, the
# same in every file, each with its exact inverse. preimage() takes them back first and then proves layers
# 1 and 2 on their own records: nothing in them is loosened. The wording shown lives in the catalogs.
NEW3_MASTER_SHA = 'e90ff30bad58c66a4b1b823d47d75ef6b9b9bd3a03fabfa7df9285ac3f611438'
_LINK3 = ('https://www.maronites.ca/maronites/maronite-saints/saint-charbel/',
          'https://olm.org.lb/en/saints/1/%D8%A7%D9%84%D9%82%D8%AF%D9%8A%D8%B3-%D8%B4%D8%B1%D8%A8%D9%84')
_EN3 = (
    (', according to the Canadian Maronite eparchy. The nearness',
     ', at Bkerke, according to the Lebanese Maronite Order. The nearness'),
    ("Pope Paul VI canonizes him at a public Mass in Saint Peter's Square.",
     "Pope Paul VI canonizes him at a Mass in Saint Peter's Basilica."),
    ('The Canadian Maronite eparchy records that he was ordained',
     'The Lebanese Maronite Order records that he was ordained'),
    ('Canadian Maronite eparchy: ordination and hermitage chronology; its beatification date is not used here',
     'Lebanese Maronite Order: Saint Charbel, his life in dates (ordained at Bkerke on July 23, 1859)'),
)
_DE3 = (
    (' statt, wie die kanadische maronitische Eparchie berichtet. Die N\xe4he',
     ' in Bkerke statt, wie der Libanesische Maronitische Orden angibt. Die N\xe4he'),
    ('spricht ihn bei einer \xf6ffentlichen Messe auf dem Petersplatz heilig.',
     'spricht ihn bei einer Messe im Petersdom heilig.'),
    ('Die kanadische maronitische Eparchie nennt den 23. Juli 1859',
     'Der Libanesische Maronitische Orden nennt den 23. Juli 1859'),
    ('Kanadische maronitische Eparchie: Chronologie der Priesterweihe und Einsiedelei; ihr Datum der Seligsprechung wird hier nicht verwendet',
     'Libanesischer Maronitischer Orden: Heiliger Charbel, sein Leben in Daten (Priesterweihe in Bkerke am 23. Juli 1859)'),
)
_AR3 = (
    ('\u060c \u0628\u062d\u0633\u0628 \u0627\u0644\u0623\u0628\u0631\u0634\u064a\u0629 \u0627\u0644\u0645\u0627\u0631\u0648\u0646\u064a\u0629 \u0627\u0644\u0643\u0646\u062f\u064a\u0629. \u0648\u0642\u0631\u0628',
     '\u060c \u0641\u064a \u0628\u0643\u0631\u0643\u064a\u060c \u0628\u062d\u0633\u0628 \u0627\u0644\u0631\u0647\u0628\u0627\u0646\u064a\u0629 \u0627\u0644\u0644\u0628\u0646\u0627\u0646\u064a\u0629 \u0627\u0644\u0645\u0627\u0631\u0648\u0646\u064a\u0629. \u0648\u0642\u0631\u0628'),
    ('\u0642\u062f\u0627\u0633\u062a\u0647 \u0641\u064a \u0642\u062f\u0627\u0633 \u0639\u0627\u0645 \u0641\u064a \u0633\u0627\u062d\u0629 \u0627\u0644\u0642\u062f\u0651\u064a\u0633 \u0628\u0637\u0631\u0633.',
     '\u0642\u062f\u0627\u0633\u062a\u0647 \u062e\u0644\u0627\u0644 \u0642\u062f\u0627\u0633 \u0641\u064a \u0628\u0627\u0632\u064a\u0644\u064a\u0643 \u0627\u0644\u0642\u062f\u0651\u064a\u0633 \u0628\u0637\u0631\u0633.'),
    ('\u062a\u0633\u062c\u0651\u0644 \u0627\u0644\u0623\u0628\u0631\u0634\u064a\u0629 \u0627\u0644\u0645\u0627\u0631\u0648\u0646\u064a\u0629 \u0627\u0644\u0643\u0646\u062f\u064a\u0629 \u0633\u064a\u0627\u0645\u062a\u0647',
     '\u062a\u0633\u062c\u0651\u0644 \u0627\u0644\u0631\u0647\u0628\u0627\u0646\u064a\u0629 \u0627\u0644\u0644\u0628\u0646\u0627\u0646\u064a\u0629 \u0627\u0644\u0645\u0627\u0631\u0648\u0646\u064a\u0629 \u0633\u064a\u0627\u0645\u062a\u0647'),
    ('\u0627\u0644\u0623\u0628\u0631\u0634\u064a\u0629 \u0627\u0644\u0645\u0627\u0631\u0648\u0646\u064a\u0629 \u0627\u0644\u0643\u0646\u062f\u064a\u0629: \u062a\u0633\u0644\u0633\u0644 \u0627\u0644\u0633\u064a\u0627\u0645\u0629 \u0648\u0627\u0644\u0645\u0646\u0633\u0643\u0629\u061b \u0644\u0627 \u0646\u0639\u062a\u0645\u062f \u062a\u0627\u0631\u064a\u062e \u0627\u0644\u062a\u0637\u0648\u064a\u0628 \u0627\u0644\u0648\u0627\u0631\u062f \u0641\u064a\u0647\u0627',
     '\u0627\u0644\u0631\u0647\u0628\u0627\u0646\u064a\u0629 \u0627\u0644\u0644\u0628\u0646\u0627\u0646\u064a\u0629 \u0627\u0644\u0645\u0627\u0631\u0648\u0646\u064a\u0629: \u0645\u0627\u0631 \u0634\u0631\u0628\u0644\u060c \u0645\u0631\u0627\u062d\u0644 \u062d\u064a\u0627\u062a\u0647 \u0628\u0627\u0644\u062a\u0648\u0627\u0631\u064a\u062e (\u0627\u0644\u0631\u0633\u0627\u0645\u0629 \u0641\u064a \u0628\u0643\u0631\u0643\u064a\u060c \u0662\u0663 \u062a\u0645\u0648\u0632 \u0661\u0668\u0665\u0669)'),
)
_SRC3 = (
    (', according to the Canadian Maronite eparchy. The nearness of that anniversary to July 24 does not establish why the date was chosen. The sources consulted here do not supply a calendar decision explaining the choice, so this guide does not claim an official reason.',
     '{{copy saint-pillars feast.ordination.whoGivesTheDay}}'),
    ("Pope Paul VI canonizes him at a public Mass in Saint Peter's Square.",
     '{{copy saint-pillars feast.canonized.place}}'),
    ('Saint Charbel died on Christmas Eve, December 24, 1898. The Canadian Maronite eparchy records that he was ordained on July 23, 1859, but the nearness of his ordination anniversary is not by itself proof of why the Roman calendar chose July 24. We know the dates; claims about the decision deserve a documentary source. Keep the history separate from a tidy but unsupported explanation.',
     '{{copy saint-pillars feast.ordination.notAProof}}'),
    ('Canadian Maronite eparchy: ordination and hermitage chronology; its beatification date is not used here',
     '{{copy saint-pillars feast.sources.lebaneseMaroniteOrder}}'),
)

def facts(path):
    """The (old, new) pairs of layer 3 as they stand in one file."""
    if path == DE:
        return _EN3 + _DE3 + ((NEW2_MASTER_SHA, NEW3_MASTER_SHA),)
    rows = {MASTER: _EN3, SRC: _SRC3, DEP: _DE3, AR: _AR3}.get(path)
    if rows is None:
        raise ValueError('feast DE: layer 3 path')
    return rows + (_LINK3,)

def derive3(path, raw, forward=True):
    text = raw.decode()
    for old, new in facts(path):
        if not forward:
            old, new = new, old
        if text.count(old) != 1 or text.count(new) != 0:
            raise ValueError('feast DE: layer 3 occurrence drift ' + path)
        text = text.replace(old, new)
    return text.encode()

def undo3(path, current):
    """Current bytes without the words of layer 3: all of them come off, or none is there."""
    text = current.decode()
    if not any(new in text for _, new in facts(path)):
        return current
    return derive3(path, current, forward=False)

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
    if path == MASTER:
        from i18n.store_nav import strip as _store_strip  # finite EN-only shared-nav Store link; pins stay on pre-link bytes
        current = _store_strip(current)
    root = Path(root)
    record = root / RECORD
    if not record.exists():
        return current
    current = undo3(path, current)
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
