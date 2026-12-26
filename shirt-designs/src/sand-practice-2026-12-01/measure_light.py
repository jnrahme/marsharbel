# Contrast-mass hierarchy on light garments (dark-on-light adaptation of the Nov 27 light-mass squint metric).
# contrast mass = sum over opaque pixels of |L(ink as printed) - L(garment)| / 1e3, L = WCAG relative luminance.
# Two ink models: 'flat' (ink on white underbase, as the file colour) and 'mult' (no underbase: translucent
# CMYK multiplies with the garment, printed = ink*garment/255). Garments are screen approximations.
import sys, os, json, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GARMENTS = {'sand': (0xD9, 0xCB, 0xAE), 'natural': (0xEF, 0xE6, 0xD2)}
def rl(rgb):
    c = np.asarray(rgb, float) / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return c @ np.array([0.2126, 0.7152, 0.0722])
def cmass(path, garm, model):
    a = np.array(Image.open(path)).astype(float); A = a[..., 3] > 0
    rgb = a[..., :3] * (np.array(garm) / 255.0 if model == 'mult' else 1.0)
    Lg = float(rl(garm)); L = np.where(A, rl(rgb), Lg)
    return np.abs(L - Lg) * A, A
def band(M, A, y0, y1):
    y0 = max(0, int(y0)); y1 = min(M.shape[0], int(y1))
    return dict(cmass=round(float(M[y0:y1].sum()) / 1e3, 1), ink_sq_in=round(A[y0:y1].sum() / 90000, 2))
def measure_one(sp, garm, model, path=None):
    M, A = cmass(path or sp['file'], garm, model)
    leads = sp['lead']; hv = sp['heavy']; off = sp.get('echo_off_px') or 0
    lead = band(M, A, min(e[2] for e in leads) - 8, max(e[2] + e[1] for e in leads) + 8)
    heavy = band(M, A, hv[2] - 8, hv[2] + hv[1] + off + 8)
    # hero window band (between lead and the heavy word / pre) for reference: not text, so not part of the 3x rule
    top = max(e[2] + e[1] for e in leads) + 8
    bot = (min(e[2] for e in sp['pres']) - 8) if sp.get('pres') else hv[2] - 8
    out = dict(lead=lead, L1=heavy, hero_band=band(M, A, top, bot))
    out['L1_to_lead'] = round(heavy['cmass'] / max(0.1, lead['cmass']), 2)
    if sp.get('tails'):
        v = band(M, A, hv[2] + hv[1] + off + 40, 4290); out['verse'] = v
        out['L1_to_verse'] = round(heavy['cmass'] / max(0.1, v['cmass']), 2)
    if sp.get('pres'):
        pr = sp['pres']; out['pre'] = band(M, A, min(e[2] for e in pr) - 8, max(e[2] + e[1] for e in pr) + 8)
        out['L1_to_pre'] = round(heavy['cmass'] / max(0.1, out['pre']['cmass']), 2)
    out['L1_to_hero_band'] = round(heavy['cmass'] / max(0.1, out['hero_band']['cmass']), 2)
    out['total_ink_sq_in'] = round(A.sum() / 90000, 1)
    out['heavy_cap_in'] = round(hv[1] / 300, 2)
    return out
if __name__ == '__main__':
    spec = json.load(open(f'{HERE}/work/spec.json'))['backs']
    res = {}
    for k, sp in sorted(spec.items()):
        res[k] = {}
        for g, gc in GARMENTS.items():
            for model in ('flat', 'mult'):
                r = measure_one(sp, gc, model); res[k][f'{g}_{model}'] = r
                print(k, g, model, 'L1:lead', r['L1_to_lead'], 'L1:verse', r.get('L1_to_verse'), 'L1:pre', r.get('L1_to_pre'),
                      'L1:heroband', r['L1_to_hero_band'], 'L1', r['L1'], 'lead', r['lead'], 'hero', r['hero_band'], 'ink', r['total_ink_sq_in'], flush=True)
    # reference: approved black backs with the same metric on black garment
    ref = json.load(open('/workspace/marsharbel-designer/refine-2026-11-30/work/spec.json'))['backs']
    for n, sp in ref.items():
        r = measure_one(sp, (26, 26, 28), 'flat'); res[f'{n}_black_ref'] = r
        print(n, 'BLACK ref L1:lead', r['L1_to_lead'], 'L1:heroband', r['L1_to_hero_band'], flush=True)
    json.dump(res, open(f'{HERE}/work/metrics.json', 'w'), indent=1)
