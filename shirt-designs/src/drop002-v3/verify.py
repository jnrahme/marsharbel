import glob, os, json, numpy as np
from PIL import Image
import d2lib as L
import fronts as FR
D2='/workspace/marsharbel-designer/drop002-2026-11-26'
INKS={(0xF2,0xEA,0xD8):'CREAM',(0x11,0x11,0x11):'INK',(0xAB,0x23,0x28):'RED',(0x9A,0x9A,0x96):'SILVER',(0xB0,0x8A,0x4F):'GOLD'}
rep=[]; bad=[]; per_design={}
for p in sorted(glob.glob(f'{D2}/print/*.png')):
    im=Image.open(p); f=os.path.basename(p); n=int(f[:2])
    a=np.array(im.convert('RGBA')); A=a[...,3]
    semi=int(((A>0)&(A<255)).sum()); op=A==255
    cols={tuple(c) for c in np.unique(a[op][:,:3],axis=0)}
    names=sorted(INKS.get(c,f'OFF{c}') for c in cols)
    dpi=tuple(round(x) for x in im.info.get('dpi',(0,0)))
    thin=0
    for c in cols:
        m=op&np.all(a[...,:3]==c,-1); thin+=int((m&~L.min4(m)).sum())
    r=dict(file=f,size=im.size,dpi=dpi,semi_alpha_px=semi,inks=names,n_inks=len(names),thin_px=thin)
    ok=semi==0 and dpi==(300,300) and all(not x.startswith('OFF') for x in names) and len(names)<=4 and thin==0
    if '_back_' in f: ok&=im.size==(3600,4800)
    if '_back_' in f or '_front' in f: per_design.setdefault((n,'dark' if 'black-garment' in f else 'light'),set()).update(names)
    r['ok']=bool(ok); rep.append(r); (bad.append(f) if not ok else None)
caps={}
for n in range(6,18):
    cs=[FR.fit_parts(line,FR.WF if k==0 else int(FR.WF*0.62))[2] for k,line in enumerate(FR.FRONT[n])]
    caps[n]=min(cs+[L.CAP_S])
design_inks={f'{n:02d}_{v}':sorted(s) for (n,v),s in sorted(per_design.items())}
over=[k for k,s in design_inks.items() if len(s)>4]
mincap=min(caps.values())
out=dict(files=len(rep),failed=bad,design_inks=design_inks,designs_over_4_inks=over,min_cap_px_front=caps,min_cap_px_back=L.CAP_S,
         min_cap_in=round(mincap/300,3),cap_ok=mincap>=66,detail=rep)
json.dump(out,open(f'{D2}/work/verify.json','w'),indent=1,default=str)
print('files',len(rep),'failed',bad,'over4',over,'min cap px',mincap,round(mincap/300,3),'in');print(design_inks)
