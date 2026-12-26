# PRACTICE Dec 1 2026 (box only, nothing uploaded). Light-garment (sand/natural) colorway of the APPROVED
# Nov 30 refine grammar for backs 06/08/12/14 + matching fronts. Reuses refine-2026-11-30 builders read-only;
# writes ONLY to practice-2026-12-01/print and work.
import sys, os, json, glob, numpy as np
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, '/workspace/marsharbel-designer/practice-2026-11-30/src')
sys.path.insert(0, '/workspace/marsharbel-designer/refine-2026-11-30/src')
import d2lib
from d2lib import *
import r3set as RS, fronts_r as FR
from fronts import SLUG, BLANK

BROWN = (0x6B, 0x4E, 0x2A)       # darker gold/brown support ink for light garments (4.8:1 on sand)
WARM_GREY = (0x5E, 0x58, 0x50)   # warm pewter: silver-family support on light (4.4:1 on sand), tinted toward the garment
d2lib.NAMES[BROWN] = 'BROWN'; d2lib.NAMES[WARM_GREY] = 'WARM-GREY'
FAM = {6: 'gold', 8: 'silver', 12: 'gold', 14: 'silver'}
def pal_light(n):
    g = FAM[n] == 'gold'
    return dict(rays=DEEP_GOLD if g else GREY, bg=INK if n != 14 else WARM_GREY, hero=INK, text=INK,
                text2=BROWN if g else WARM_GREY, accent=RED)
PO = f'{HERE}/print'; WK = f'{HERE}/work'
# Same type/layout parameters as the approved black build (refine build.py VAR). Variant A = recolor only.
VAR = {
    (6, 'A'): dict(lead_role='text', heavy_role='text', echo=('solid', 'accent'), soft=True, heavy_max=1080),
    (6, 'B'): dict(lead_role='text', heavy_role='accent', echo=('solid', 'text'), soft=True, heavy_max=1080),  # red L1, ink echo
    (8, 'A'): dict(lead_role='text', heavy_role='text', echo=('solid', 'accent'), soft=True, panel_tone=True),  # line-tone ink panel
    (8, 'S'): dict(lead_role='text', heavy_role='text', echo=('solid', 'accent'), soft=True),  # solid ink panel (reference)
    (12, 'A'): dict(heavy_role='text', echo=('solid', 'accent'), soft=True),
    (14, 'A'): dict(lead_role='text2', echo=('solid', 'accent'), soft=True),
}
def panel_tone(Hm, pitch=26, knock=14, edge=24, close=61, halo=18):
    """08 Praying Hands on light: the hero is an ink-filled panel with the hands knocked out (garment = highlight).
    Solid, it out-weighs L1 about 2:1 in contrast mass. Cut garment-coloured horizontal lines (same 26 px pitch as the
    soft-hand lines) through the BACKGROUND of the panel only: the hands' silhouette (highlights closed + filled) plus an
    18 px halo stays solid so the hands keep their figure/ground, and the 24 px window keyline stays solid."""
    import cv2
    u = Hm.astype(np.uint8)
    ff = np.pad(u, 1).copy(); m = np.zeros((ff.shape[0] + 2, ff.shape[1] + 2), np.uint8)
    cv2.floodFill(ff, m, (0, 0), 2)
    region = (ff[1:-1, 1:-1] != 2)                      # window interior incl. ink
    HL = region & ~Hm                                   # garment-coloured highlights (the hands)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (close, close))
    hand = cv2.morphologyEx(HL.astype(np.uint8), cv2.MORPH_CLOSE, k)
    n_, lab, st, _ = cv2.connectedComponentsWithStats(hand, 8)
    keep = np.zeros(n_, bool); keep[1:] = st[1:, 4] >= 0.02 * region.sum()   # drop sparkle dust, keep the hands
    hand = keep[lab]
    hf = np.pad(hand.astype(np.uint8), 1).copy(); m2 = np.zeros((hf.shape[0] + 2, hf.shape[1] + 2), np.uint8)
    cv2.floodFill(hf, m2, (0, 0), 2); hand = hf[1:-1, 1:-1] != 2
    bg = ero(region, edge) & ~dil(hand, halo) & Hm
    K = np.zeros_like(Hm)
    for y in range(0, Hm.shape[0], pitch):
        K[y:y + knock] = True
    out = Hm & ~(K & bg)
    return min4(out)
ORDER_BACK = ('rays', 'bg', 'hero', 'text', 'text2', 'accent')
ORDER_FRONT = ('hero', 'text', 'text2', 'accent')
def _clean(stem):
    for f in glob.glob(stem + '*'): os.remove(f)
def build_back(n, v):
    stem = f'{PO}/{n:02d}_{SLUG[n]}_PRACTICE-1201-{v}_{BLANK[n]}_back_light-garment-sand'
    _clean(stem)
    kw = dict(VAR[(n, v)]); tone = kw.pop('panel_tone', False)
    res, sp = RS.back_r(n, False, **kw)
    if tone:
        res['hero'] = panel_tone(res['hero'])
        sp['panel_tone'] = dict(pitch=26, knock=14, edge=24, close=61, halo=18)
    np.savez_compressed(f'{WK}/{n:02d}{v}-back.npz', **res)
    fn = save_roles(res, pal_light(n), stem, order=ORDER_BACK)
    sp['file'] = fn; sp['variant'] = v
    sp['role_px'] = {k: int(m.sum()) for k, m in res.items()}
    print('BACK', n, v, os.path.basename(fn), sp['role_px'], flush=True)
    return fn, sp
def build_front(n):
    b = BLANK[n]; out = {}
    pal = {'text': INK, 'text2': pal_light(n)['text2'], 'accent': RED, 'hero': INK}
    for lay in (('A', 'B') if n == 14 else ('A',)):
        for grp in FR.GROUPS_BY_BLANK[b]:
            tag = {'L': 'L-5XL_15x18in', 'XSM': 'XS-M_counterscaled-prints-11.5x13.8in', 'ALL': 'all-sizes_12x16in'}[grp]
            stem = f'{PO}/{n:02d}_{SLUG[n]}_PRACTICE-1201_{b}_front-two-sided-{lay}_{tag}_light-garment-sand'
            _clean(stem)
            R = FR.front_r(n, lay, grp, hip=(b != 'M2580'))
            out[f'{lay}|{grp}'] = save_roles(R, pal, stem, order=ORDER_FRONT)
            print('FRONT', n, lay, grp, flush=True)
    return out
if __name__ == '__main__':
    os.makedirs(PO, exist_ok=True); os.makedirs(WK, exist_ok=True)
    keys = [(n, v) for (n, v) in VAR]
    if len(sys.argv) > 1: keys = [k for k in keys if str(k[0]) in sys.argv[1:]]
    specs, fronts = {}, {}
    for n, v in keys:
        fn, sp = build_back(n, v); specs[f'{n}{v}'] = sp
        if v == 'A' and '--nofront' not in sys.argv: fronts[str(n)] = build_front(n)
    p = f'{WK}/spec.json'
    old = json.load(open(p)) if os.path.exists(p) else {'backs': {}, 'fronts': {}}
    old['backs'].update(specs); old['fronts'].update(fronts)
    json.dump(old, open(p, 'w'), indent=1, default=str)
