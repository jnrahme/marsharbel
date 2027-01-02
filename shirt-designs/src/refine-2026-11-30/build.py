# REFINE Nov 30 2026. Build final black-garment backs + matching fronts.
# Writes ONLY to refine-2026-11-30/print and work. Nothing is uploaded, published or purchased.
# drop002-2026-11-26 and practice-2026-11-30 are read-only.
import sys, os, json, glob, numpy as np
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, '/workspace/marsharbel-designer/practice-2026-11-30/src')
sys.path.insert(0, os.path.join(HERE, 'src'))
import r3set as RS
import fronts_r as FR
import palettes3 as P3
from d2lib import *
from fronts import SLUG, BLANK

PO = f'{HERE}/print'
WK = f'{HERE}/work'
os.makedirs(PO, exist_ok=True)
os.makedirs(WK, exist_ok=True)

# Approved option A (Joey, Nov 30): cream L1, red offset echo, soft-hand lines.
# 06: heavy_max 1080 (was 1000) so L1 clears the 3x light-mass rule with more margin
#     after the soft lines; width still well inside the 11.6 in budget (SAVES at 1000 is 8.49 in).
# 14: IT IS stays silver (text2); red only in FINISHED's echo.
VAR = {
    6: dict(lead_role='text', heavy_role='text', echo=('solid', 'accent'), soft=True, heavy_max=1080),
    8: dict(lead_role='text', heavy_role='text', echo=('solid', 'accent'), soft=True),
    12: dict(heavy_role='text', echo=('solid', 'accent'), soft=True),  # BY HIS stays text2, WOUNDS text
    14: dict(lead_role='text2', echo=('solid', 'accent'), soft=True),
}
ORDER_BACK = ('rays', 'bg', 'hero', 'text', 'text2', 'accent')
ORDER_FRONT = ('hero', 'text', 'text2', 'accent')
FPAL = {'text': CREAM, 'text2': None, 'accent': RED, 'hero': CREAM}  # text2 filled per family

def _clean(stem):
    for f in glob.glob(stem + '*'):
        os.remove(f)

def build_back(n):
    pal = dict(P3.DARK[n])
    pal['bg'] = pal['rays'] if n != 14 else SILVER
    stem = f'{PO}/{n:02d}_{SLUG[n]}_REFINE-1130_{BLANK[n]}_back_black-garment'
    _clean(stem)
    res, sp = RS.back_r(n, True, **VAR[n])
    np.savez_compressed(f'{WK}/{n:02d}-back.npz', **res)
    fn = save_roles(res, pal, stem, order=ORDER_BACK)
    sp['file'] = fn
    print('BACK', n, fn, {k: sp[k] for k in ('lead', 'heavy', 'arch_in', 'echo_off_px', 'hero_scale', 'heavy_max')}, flush=True)
    return fn, sp

def build_front(n, layouts=None):
    layouts = layouts or (('A', 'B') if n == 14 else ('A',))
    b = BLANK[n]
    pal = {'text': CREAM, 'text2': P3.DARK[n]['text2'], 'accent': RED, 'hero': CREAM}
    out = {}
    for lay in layouts:
        for grp in FR.GROUPS_BY_BLANK[b]:
            tag = {'L': 'L-5XL_15x18in', 'XSM': 'XS-M_counterscaled-prints-11.5x13.8in', 'ALL': 'all-sizes_12x16in'}[grp]
            stem = f'{PO}/{n:02d}_{SLUG[n]}_REFINE-1130_{b}_front-two-sided-{lay}_{tag}_black-garment'
            _clean(stem)
            R = FR.front_r(n, lay, grp, hip=(b != 'M2580'))
            fn = save_roles(R, pal, stem, order=ORDER_FRONT)
            out[(lay, grp)] = fn
            print('FRONT', n, lay, grp, fn, flush=True)
    return out

if __name__ == '__main__':
    ns = [int(a) for a in sys.argv[1:]] or [6, 8, 12, 14]
    specs = {}
    fronts = {}
    for n in ns:
        fn, sp = build_back(n)
        specs[str(n)] = sp
        fronts[str(n)] = {f'{lay}|{grp}': f for (lay, grp), f in build_front(n).items()}
    p = f'{WK}/spec.json'
    json.dump({'backs': specs, 'fronts': fronts}, open(p, 'w'), indent=1, default=str)
    print('wrote', p, flush=True)
