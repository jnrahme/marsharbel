# REFINE Nov 30 2026 (box only, nothing uploaded). Final cream-L1 + red-echo + soft-hand grammar
# for 06, 08, 12 and 14, starting from the practice-2026-11-30 prototypes (R3c / R4).
# Same v3 system (frame, shoulder marks, label strip, halftone rays, arch window, Durer/engraving heroes).
# Changes are limited to the type planes. drop002 v3 files are not written.
import os, sys, math, copy, numpy as np, cv2
sys.path.insert(0, '/workspace/marsharbel-designer/practice-2026-11-30/src')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import v3
from v3 import *
from d2lib import *
import unified as U, designs as D

def soft_knockout(Z, cap, y_top, frac=0.42, pitch=26, kmin=9, kmax=14, outline=13):
    """Z: word mask (HxW). Lines start at y_top+(1-frac)*cap and thicken to kmax at the baseline."""
    y0 = int(y_top + (1 - frac) * cap)
    y1 = y_top + cap + 40
    inner = ero(Z, outline)
    K = np.zeros_like(Z)
    for y in range(y0 - (y0 % pitch), y1, pitch):
        t = np.clip((y - y0) / max(1, (y_top + cap - y0)), 0, 1)
        k = int(round(kmin + (kmax - kmin) * t))
        if y >= y0:
            K[y:y + k] = True
    return Z & ~(K & inner)

def back_r(n, dark, lead_role=None, heavy_role=None, echo=None, soft=False, echo_off=0.10,
           heavy_max=None, soft_kw=None, log=None):
    S = copy.deepcopy(SPECS3[n])
    if heavy_max is not None:
        S['heavy_max'] = heavy_max
    if lead_role:
        S['lead'] = [[(t, lead_role) for t, _ in (e[0] if isinstance(e, tuple) else e)] for e in S['lead']]
    if heavy_role:
        S['heavy'] = [(t, heavy_role) for t, _ in S['heavy']]
    P, lt = frame(n, left_lines=S.get('left', CREDIT[n]), head=S.get('head'))
    TOP = D.TOP
    y = TOP + TOPPAD
    leads = []
    for e in S['lead']:
        parts, cm = v3._ln(e, S.get('lead_cap', 330))
        c = fit_cap(parts, W - 2 * M, cm)
        leads.append((parts, c, y))
        y += c + GAP
    at = y + 10 + RING[0] + RING[1]
    tails = S.get('tail', [])
    tc = min([S.get('tail_cap', 185)] + [U.width_cap(t, W - 2 * M) for t in tails])
    th = len(tails) * tc + (len(tails) - 1) * 60 if tails else 0
    ytail = lt - GAP_L - th
    hc = fit_cap(S['heavy'], W - 2 * M, S.get('heavy_max', 1000))
    yh = (ytail - 100 if tails else lt - GAP_L) - hc
    if echo:
        yh -= int(echo_off * hc) + (20 if tails else 0)  # echo must not touch the label rule or the verse
    pres = []
    yp = yh
    for e in reversed(S.get('pre', [])):
        parts, cm = v3._ln(e, S.get('pre_cap', 300))
        c = fit_cap(parts, W - 2 * M, cm)
        yp -= 70 + c
        pres.insert(0, (parts, c, yp))
    blk = pres[0][1] if pres else hc
    ov = int(0.20 * blk)
    ab = yp + ov
    AH = ab - at
    if AH > S.get('arch_hmax', 99999):
        AH = S['arch_hmax']
        at = ab - AH
    AW = min(int(0.80 * AH), W - 2 * M - 400)
    x = (W - AW) // 2
    nr = S.get('rays', 16)
    cy = at + AW // 2
    field = rays_field(H, W, W // 2, cy, r0=AW * 0.45, r1=AW * 1.25, n=nr, width=0.42, phase=math.pi / nr)
    field[:TOP + TOPPAD - 40] = 0
    field[yp - 90:] = 0
    Rm = halftone(field)
    P.insert(2, Plane(Rm, Rm, 'rays', key=False))
    m, win, s = U.arch_hero(n, AW, AH, dark) if S.get('window') != 'cross' else v3._cross_hero(n, AW, AH, dark)
    arch = win_arch(AH, AW)
    padA = np.pad(arch, 100)
    ring = dil(padA, RING[0] + RING[1]) & ~dil(padA, RING[0])
    ring[100 + AH - 2:] = False
    Zr = place(ring, x - 100, at - 100)
    Zs = place(dil(padA, RING[0] + RING[1]), x - 100, at - 100)
    P.append(Plane(place(m, x, at), Zs, 'hero', open_=False))
    P.append(Plane(Zr, Zr, 'text', open_=False))
    # ---- heavy word (+ echo behind it, in front of the hero)
    ms, tw = line_of(S['heavy'], hc, gap=int(hc * 0.28))
    xx = (W - tw) // 2
    HZ = np.zeros((H, W), bool)
    off = int(echo_off * hc)
    for (mm, inf), r in ms:
        HZ |= place(mm, xx, yh - inf['flat_top'])
        xx += mm.shape[1] + int(hc * 0.28)
    if echo:
        kind, role = echo
        E = np.zeros((H, W), bool)
        E[off:, off:] = HZ[:-off, :-off]
        P.append(Plane(hatched(E, outline=13) if kind == 'tone' else E, E, role))
    kw = dict(frac=0.42, pitch=26, kmin=9, kmax=14, outline=13)
    if soft_kw:
        kw.update(soft_kw)
    ink = soft_knockout(HZ, hc, yh, **kw) if soft else HZ
    P.append(Plane(ink, HZ, S['heavy'][0][1]))
    for parts, c, yy in pres:
        v3.lineset(P, parts, c, yy)
    for parts, c, yy in leads:
        v3.lineset(P, parts, c, yy)
    yy = ytail
    for parts in tails:
        v3.lineset(P, parts, tc, yy)
        yy += tc + 60
    spec = dict(
        n=n,
        lead=[(' '.join(t for t, _ in p), c, yy_) for p, c, yy_ in leads],
        heavy=(' '.join(t for t, _ in S['heavy']), hc, yh),
        pres=[(' '.join(t for t, _ in p), c, yy_) for p, c, yy_ in pres],
        tails=[(' '.join(t for t, _ in p), tc) for p in tails],
        ytail=ytail,
        arch_in=(round(AW / 300, 2), round(AH / 300, 2)),
        echo=echo, echo_off_px=off if echo else 0, soft=soft,
        soft_kw=kw if soft else None,
        hero_scale=round(s, 3),
        heavy_max=S.get('heavy_max', 1000),
    )
    res = compose(P)
    if 'rays' in res:
        lead = np.zeros((H, W), bool)
        for k, v in res.items():
            if k != 'rays':
                lead[TOP:at - 10] |= v[TOP:at - 10]
        ys, xs = np.nonzero(lead)
        if len(ys):
            res['rays'][max(0, ys.min() - 110):ys.max() + 110, max(0, xs.min() - 140):xs.max() + 140] = False
        k, lab, st, _ = cv2.connectedComponentsWithStats(res['rays'].astype(np.uint8), 8)
        res['rays'] = np.isin(lab, np.nonzero(st[:, 4] >= int(np.pi * 9) + 1)[0][1:]) if k > 1 else res['rays']
    if echo:  # fragments < 900 px left in keyline channels print as grit
        r = echo[1]
        n_, lab, st, _ = cv2.connectedComponentsWithStats(res[r].astype(np.uint8), 8)
        kill = np.zeros(n_, bool)
        kill[1:] = st[1:, 4] < 900
        zone = np.zeros((H, W), bool)
        zone[yh - 50:yh + hc + off + 60] = True
        inz = np.zeros(n_, bool)
        np.logical_or.at(inz, lab[zone], True)
        res[r] &= ~(kill & inz)[lab]
    return res, spec
