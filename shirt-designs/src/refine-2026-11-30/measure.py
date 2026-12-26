# Light-mass and ink-area metrics on refine backs (black tee, garment luminance of the mock black).
import sys, os, json, glob, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, '/workspace/marsharbel-designer/practice-2026-11-30/src')
from measure import rl, GARM

def load(p):
    a = np.array(Image.open(p)).astype(float)
    A = a[..., 3] > 0
    L = np.where(A, rl(a[..., :3]), GARM)
    cream = A & (a[..., 0] == 0xF2) & (a[..., 1] == 0xEA)
    return L, A, cream

def blk(L, A, cream, y0, y1):
    y0 = max(0, int(y0)); y1 = min(L.shape[0], int(y1))
    s = ((L[y0:y1] - GARM).clip(0) * A[y0:y1]).sum() / 1e3
    return dict(light_mass=round(float(s), 1),
                ink_sq_in=round(A[y0:y1].sum() / 90000, 2),
                cream_sq_in=round(cream[y0:y1].sum() / 90000, 2))

def measure_one(n, sp, path):
    L, A, cr = load(path)
    leads = sp['lead']  # list of (text, cap, y)
    y0 = min(e[2] for e in leads) - 8
    y1 = max(e[2] + e[1] for e in leads) + 8
    hv = sp['heavy']  # (text, cap, y)
    off = sp.get('echo_off_px') or 0
    # L1 band includes the visible red echo hanging below the word
    heavy = blk(L, A, cr, hv[2] - 8, hv[2] + hv[1] + off + 8)
    lead = blk(L, A, cr, y0, y1)
    out = dict(file=os.path.basename(path), lead=lead, L1_heavy=heavy)
    tails = sp.get('tails') or []
    if tails:
        # verse starts below the echo
        tl0 = hv[2] + hv[1] + off + 40
        tl1 = 4290
        out['verse'] = blk(L, A, cr, tl0, tl1)
        out['L1_to_verse'] = round(heavy['light_mass'] / max(0.1, out['verse']['light_mass']), 2)
    # pre (e.g. WE ARE on 12) — reported but not used as the competitor
    if sp.get('pres'):
        pr = sp['pres']
        out['pre'] = blk(L, A, cr, min(e[2] for e in pr) - 8, max(e[2] + e[1] for e in pr) + 8)
    out['whole_back'] = dict(ink_sq_in=round(A.sum() / 90000, 1), cream_sq_in=round(cr.sum() / 90000, 1))
    out['L1_to_lead'] = round(heavy['light_mass'] / max(0.1, lead['light_mass']), 2)
    out['heavy_cap_in'] = round(hv[1] / 300, 2)
    out['lead_caps_in'] = [round(e[1] / 300, 2) for e in leads]
    return out

if __name__ == '__main__':
    spec = json.load(open(f'{HERE}/work/spec.json'))
    backs = spec['backs'] if 'backs' in spec else spec
    out = {}
    for n, sp in backs.items():
        r = measure_one(int(n), sp, sp['file'])
        out[str(n)] = r
        print(n, 'L1:lead', r['L1_to_lead'],
              (f"L1:verse {r['L1_to_verse']}" if 'L1_to_verse' in r else ''),
              'ink', r['whole_back'], r['L1_heavy'], r['lead'], flush=True)
    json.dump(out, open(f'{HERE}/work/metrics.json', 'w'), indent=1)
