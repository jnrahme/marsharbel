import sys, json, time, numpy as np, os
from v3 import *
from PIL import Image
import palettes3 as P3
os.makedirs(f'{D2}/work/roles3',exist_ok=True)
ns=[int(a) for a in sys.argv[1:]]
for n in ns:
    t=time.time()
    for dark in (True,False):
        res=back3(n,dark); np.savez_compressed(f'{D2}/work/roles3/back{n}_{"dark" if dark else "light"}.npz',**res)
        pal=P3.DARK[n] if dark else P3.light(n); rgb=np.zeros((H,W,3),np.uint8); rgb[:]=(18,18,19) if dark else (240,238,232)
        for r in P3.ORDER:
            if r in res: rgb[res[r]]=pal[r]
        Image.fromarray(rgb).resize((900,1200),Image.LANCZOS).save(f'{D2}/work/q3_{n}_{"d" if dark else "l"}.png')
    print(n,round(time.time()-t,1),'s',SPEC.get(n),flush=True)
