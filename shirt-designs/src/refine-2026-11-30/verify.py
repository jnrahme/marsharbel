# DTG file checks for refine print files. Nothing is uploaded.
import sys, os, json, glob, numpy as np, cv2
from PIL import Image
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, '/workspace/marsharbel-designer/practice-2026-11-30/src')
import d2lib as L

INKS = L.NAMES
DOT_MIN_AREA = int(np.pi * 3 ** 2)

def min_feature(m):
    u = m.astype(np.uint8)
    dt = cv2.distanceTransform(u, cv2.DIST_L2, 3)
    # 2 * max inscribed radius among ink pixels
    if not m.any():
        return None
    return float(2 * dt[m].min()), float(2 * dt[m].max())

def check(path):
    im = Image.open(path)
    f = os.path.basename(path)
    a = np.array(im.convert('RGBA'))
    A = a[..., 3]
    semi = int(((A > 0) & (A < 255)).sum())
    op = A == 255
    cols = [tuple(int(x) for x in c) for c in np.unique(a[op][:, :3], axis=0)] if op.any() else []
    names = sorted(INKS.get(c, f'OFF{c}') for c in cols)
    dpi = tuple(round(x) for x in im.info.get('dpi', (0, 0)))
    thin = 0
    minf = []
    for c in cols:
        m = op & np.all(a[..., :3] == c, -1)
        thin += int((m & ~L.min4(m)).sum())
        if m.any():
            dt = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 3)
            # min stroke among pixels that are not tiny corners: 5th percentile of 2*dt where dt>0
            pos = dt[m]
            if pos.size:
                minf.append(float(np.percentile(pos, 5) * 2))
    ys = np.where(op.any(1))[0]
    ink_rows = (int(ys[0]), int(ys[-1])) if len(ys) else None
    kind = 'back' if '_back_' in f else ('front' if '_front' in f else 'other')
    size_ok = True
    if kind == 'back':
        size_ok = im.size == (3600, 4800)
    if kind == 'front':
        size_ok = im.size == ((4500, 5400) if '_BC3001_' in f else (3600, 4800))
    off = any(x.startswith('OFF') for x in names)
    ok = semi == 0 and dpi == (300, 300) and not off and len(names) <= 4 and thin == 0 and size_ok
    return dict(file=f, kind=kind, size=im.size, dpi=dpi, semi_alpha_px=semi, inks=names,
                n_inks=len(names), thin_px=thin, ink_rows=ink_rows,
                min_feature_px=round(min(minf), 2) if minf else None, ok=bool(ok))

if __name__ == '__main__':
    recs = []
    bad = []
    for p in sorted(glob.glob(f'{HERE}/print/*.png')):
        r = check(p)
        recs.append(r)
        if not r['ok']:
            bad.append(r['file'])
        print(('OK' if r['ok'] else 'FAIL'), r['file'][:70], r['size'], 'semi', r['semi_alpha_px'],
              'inks', r['n_inks'], r['inks'], 'thin', r['thin_px'], 'minf', r['min_feature_px'], flush=True)
    out = dict(files=len(recs), failed=bad, detail=recs)
    json.dump(out, open(f'{HERE}/work/verify.json', 'w'), indent=1)
    print('files', len(recs), 'failed', len(bad), bad)
