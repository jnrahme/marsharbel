# DTG file checks (reuses refine-2026-11-30/src/verify.check read-only) + light-garment rules.
import sys, os, json, glob
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import importlib.util
import build_light  # registers BROWN / WARM-GREY ink names
# load refine's verify.py BY PATH (a plain 'import verify' resolves to practice-2026-11-30/src/verify.py,
# which runs on import and rewrites drop002/work/verify.json; that happened once on Dec 1, see README)
_spec = importlib.util.spec_from_file_location('refine_verify', '/workspace/marsharbel-designer/refine-2026-11-30/src/verify.py')
V = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(V)
recs, bad = [], []
for p in sorted(glob.glob(f'{HERE}/print/*.png')):
    r = V.check(p)
    # light rule: no CREAM / PALE-* inks on sand (contrast <= 1.8:1); red only in the RED role
    r['light_ink_ok'] = not any(i in ('CREAM', 'PALE-GOLD', 'PALE-SILVER') for i in r['inks'])
    r['ok'] = r['ok'] and r['light_ink_ok']
    recs.append(r); bad += [] if r['ok'] else [r['file']]
    print('OK' if r['ok'] else 'FAIL', r['file'][:80], r['size'], 'semi', r['semi_alpha_px'], 'inks', r['inks'],
          'thin', r['thin_px'], 'minf', r['min_feature_px'], flush=True)
json.dump(dict(files=len(recs), failed=bad, detail=recs), open(f'{HERE}/work/verify.json', 'w'), indent=1)
print('files', len(recs), 'failed', len(bad), bad)
