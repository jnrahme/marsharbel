# REFINE Nov 30 2026. Two-sided fronts matching the cream-L1 + red-echo back grammar.
# Small-to-medium chest lockup, coordinated but not identical to the back.
# Soft-hand knockout and echo offset are specified in inches and converted by the file's ppi
# (XS-M files are counter-scaled at 391.3 px/in).
import sys, os, numpy as np, cv2
sys.path.insert(0, '/workspace/marsharbel-designer/practice-2026-11-30/src')
from d2lib import *
import front3 as F3
from front3 import GROUP, GROUPS_BY_BLANK, TOPPAD_IN, arch_badge, label_block, stack

# L1 word gets the red echo. Support lines stay cream (text) or silver/pale-gold (text2).
# 12 front drops "WE ARE" (it stays on the back) so HEALED can be the large chest word
# without putting red across a three-word line.
STACKS = {
    6: dict(lines=[([('JESUS', 'text')], 0.34), ([('SAVES', 'text')], None)], echo=1, soft=False),
    8: dict(lines=[([('PRAY', 'text')], 0.34), ([('FOR US', 'text')], None)], echo=1, soft=False),
    12: dict(lines=[([('BY HIS WOUNDS', 'text')], 0.28), ([('HEALED', 'text')], None)], echo=1, soft=False),
    14: dict(lines=[([('IT IS', 'text2')], 0.34), ([('FINISHED', 'text')], None), ([('JOHN 19:30', 'text2')], 0.22)],
            echo=1, soft=False),
}
# 14 option B: tighter lockup, no verse under the name (verse lives at the hip in v3 B).
STACKS_B = {
    14: dict(lines=[([('IT IS', 'text2')], 0.30), ([('FINISHED', 'text')], None)], echo=1, soft=False),
}

def _px(inches, ppi):
    return max(1, int(round(inches * ppi)))

def soft_knockout_canvas(Z, cap, y_top, ppi, frac=0.42, pitch_in=26 / 300, kmin_in=9 / 300, kmax_in=14 / 300, outline_in=13 / 300):
    pitch = _px(pitch_in, ppi)
    kmin = _px(kmin_in, ppi)
    kmax = _px(kmax_in, ppi)
    outline = _px(outline_in, ppi)
    y0 = int(y_top + (1 - frac) * cap)
    y1 = int(y_top + cap + _px(0.08, ppi))
    inner = ero(Z, outline)
    K = np.zeros_like(Z)
    start = y0 - (y0 % pitch)
    for y in range(start, y1, pitch):
        t = np.clip((y - y0) / max(1, (y_top + cap - y0)), 0, 1)
        k = int(round(kmin + (kmax - kmin) * t))
        if y >= y0:
            K[y:y + k] = True
    return Z & ~(K & inner)

def put_line(R, ms, tw, c, x, y):
    xx = x
    word_union = np.zeros_like(next(iter(R.values())))
    for (m, inf), r in ms:
        put(R[r], m, xx, y - inf['flat_top'])
        put(word_union, m, xx, y - inf['flat_top'])
        xx += m.shape[1] + int(c * 0.28)
    return word_union

def apply_echo(R, word_mask, cap, ppi, role='accent'):
    """Solid red offset echo behind the L1 word. Small choke (not the back's 33 px KEY)
    so a 0.8–1.2 in chest word still shows a visible shadow."""
    off = max(_px(0.06, ppi), int(round(0.10 * cap)))
    key = _px(6 / 300, ppi)  # ~0.02 in, enough to hide underbase peek
    H, W = word_mask.shape
    E = np.zeros_like(word_mask)
    E[off:, off:] = word_mask[:-off, :-off]
    # punch the full letter (plus choke) out so the echo sits behind, not on top
    E &= ~dil(word_mask, key)
    # drop grit fragments; threshold scales with printed 0.1 x 0.1 in at 300 dpi
    frag = max(80, int(900 * (ppi / 300.0) ** 2 * (cap / (900 * ppi / 300.0)) ** 2)) if cap else 80
    # simpler: 0.04 in square at this ppi
    frag = max(80, int((0.04 * ppi) ** 2))
    n, lab, st, _ = cv2.connectedComponentsWithStats(E.astype(np.uint8), 8)
    if n > 1:
        kill = np.zeros(n, bool)
        kill[1:] = st[1:, 4] < frag
        E &= ~kill[lab]
    R[role] |= E
    return off

def front_r(n, layout, group, hip=True):
    g = GROUP[group]
    ppi = g['ppi']
    FW, FH = g['px']
    R = {r: np.zeros((FH, FW), bool) for r in ('text', 'text2', 'accent', 'hero')}
    cx = FW // 2
    off = int(g['offset'] * ppi)
    y0 = int(TOPPAD_IN * ppi)
    S = STACKS_B[n] if layout == 'B' else STACKS[n]
    if layout == 'A':
        ring, cross = arch_badge(ppi)
        h, w = ring.shape
        xL = cx + off - w // 2  # wearer's LEFT chest = image right
        put(R['text'], ring, xL, y0)
        put(R['text2'], cross, xL, y0)
        nm, ni = small(f'{n:02d} / 12', cap=int(0.22 * ppi), path=ANTON, track_em=0.25)
        put(R['text2'], nm, cx + off - nm.shape[1] // 2, y0 + h + int(0.18 * ppi) - ni['flat_top'])
        # wearer's RIGHT chest = image left
        st, sh = stack(S['lines'], ppi, 3.0)
        # if L1 has an echo, add a gap after it so the next line (or the canvas) clears the offset
        cx_lock = cx - off
        echo_i = S.get('echo')
        y_echo_extra = 0
        for i, (ms, tw, c, y) in enumerate(st):
            yy = y0 + int(0.15 * ppi) + y + y_echo_extra
            union = put_line(R, ms, tw, c, cx_lock - tw // 2, yy)
            if echo_i is not None and i == echo_i:
                eoff = apply_echo(R, union, c, ppi)
                if S.get('soft') and c >= 0.70 * ppi:  # house knockout needs ~0.7 in cap
                    knocked = soft_knockout_canvas(union, c, yy, ppi)
                    # replace cream (text) pixels of this word with the knocked version
                    R['text'][union] = False
                    R['text'] |= knocked
                # subsequent lines shift down by the visible echo
                y_echo_extra += eoff + _px(0.04, ppi)
    else:
        st, sh = stack(S['lines'], ppi, 3.3)
        echo_i = S.get('echo')
        y_echo_extra = 0
        y_base = y0
        last_bottom = y_base
        for i, (ms, tw, c, y) in enumerate(st):
            yy = y_base + y + y_echo_extra
            union = put_line(R, ms, tw, c, (cx + off) - tw // 2, yy)
            last_bottom = yy + c
            if echo_i is not None and i == echo_i:
                eoff = apply_echo(R, union, c, ppi)
                if S.get('soft') and c >= 0.70 * ppi:
                    knocked = soft_knockout_canvas(union, c, yy, ppi)
                    R['text'][union] = False
                    R['text'] |= knocked
                y_echo_extra += eoff + _px(0.04, ppi)
                last_bottom = yy + c + eoff
        mb, mi = small('MARSHARBEL', cap=int(0.22 * ppi), path=ANTON, track_em=0.45)
        put(R['text2'], mb, cx + off - mb.shape[1] // 2, last_bottom + int(0.22 * ppi) - mi['flat_top'])
        L = label_block(n, ppi)
        put(R['text'], L, cx - off - L.shape[1] // 2, y0 + int(0.05 * ppi))
        if hip:
            ring, cross = arch_badge(ppi, h_in=1.0, stroke_in=0.06)
            hy = int(g['hip_y'] * ppi) - ring.shape[0]
            rf, ri = small('JOHN 19:30', cap=int(0.24 * ppi), path=ANTON, track_em=0.30)
            totw = ring.shape[1] + int(0.18 * ppi) + rf.shape[1]
            hx = cx - off - totw // 2
            put(R['text2'], ring, hx, hy)
            put(R['text2'], cross, hx, hy)
            put(R['text2'], rf, hx + ring.shape[1] + int(0.18 * ppi), hy + ring.shape[0] - ri['cap'] - ri['flat_top'])
    bad = [r for r, m in R.items() if m[:, :2].any() or m[:, -2:].any() or m[:2].any() or m[-2:].any()]
    assert not bad, f'front art touches the file edge: {n}{layout}{group} {bad}'
    return R
