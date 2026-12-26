import sys, json, time, numpy as np
from designs import *
from unified import BACKS
from palettes import DARK, light
from PIL import Image
os.makedirs(f'{D2}/work/roles',exist_ok=True)
ns=[int(a) for a in sys.argv[1:]] or sorted(BACKS)
for n in ns:
    t=time.time()
    for dark in (True,False):
        res=BACKS[n](dark); np.savez_compressed(f'{D2}/work/roles/back{n}_{"dark" if dark else "light"}.npz',**res)
    # quick preview
    pal=DARK[n]; rgb=np.zeros((H,W,3),np.uint8); rgb[:]=(26,26,28)
    for r in ('bg','hero','text','text2','accent'):
        if r in res: pass
    d=dict(np.load(f'{D2}/work/roles/back{n}_dark.npz'))
    for r in ('bg','hero','text','text2','accent'):
        if r in d: rgb[d[r]]=pal[r]
    Image.fromarray(rgb).resize((900,1200),Image.LANCZOS).save(f'{D2}/work/qb{n}.png')
    print(n,round(time.time()-t,1),'s',SPEC.get(n),flush=True)
json.dump({str(k):v for k,v in SPEC.items()},open(f'{D2}/work/spec_{"_".join(map(str,ns))}.json','w'),indent=1)
