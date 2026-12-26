import os, glob, json, sys, numpy as np
from d2lib import *
from fronts import front, sleeves, SLUG, BLANK
from palettes import DARK, PALNAME, light
PO=f'{D2}/print'; os.makedirs(PO,exist_ok=True)
ns=[int(a) for a in sys.argv[1:]] or list(range(6,18))
for n in ns:
    for f in glob.glob(f'{PO}/{n:02d}_*.png'): os.remove(f)
    stem=f'{PO}/{n:02d}_{SLUG[n]}_D2_{BLANK[n]}'
    dk=dict(np.load(f'{D2}/work/roles/back{n}_dark.npz')); lt=dict(np.load(f'{D2}/work/roles/back{n}_light.npz'))
    out=[save_roles(dk,DARK[n],f'{stem}_back_black-garment_{PALNAME[n]}'), save_roles(lt,light(n),f'{stem}_back_light-garment_'+('ink' if n==16 else 'ink-red'))]
    fr=front(n); fd={**DARK[n]}; fd['hero']=CREAM if DARK[n]['hero'] in (GOLD,SILVER) and n not in (9,) else DARK[n]['hero']
    out.append(save_roles(fr,fd,f'{stem}_front-left-chest_black-garment')); out.append(save_roles(fr,light(n),f'{stem}_front-left-chest_light-garment'))
    for side,m in sleeves(n).items():
        out.append(save_roles(m,{'text':CREAM},f'{stem}_sleeve-{side}_black-garment')); out.append(save_roles(m,{'text':INK},f'{stem}_sleeve-{side}_light-garment'))
    print(n,[os.path.basename(o) for o in out],flush=True)
