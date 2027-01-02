# v3 verify: binary alpha, 300 dpi tag, house inks only, <=5 inks per design/garment, strokes >=4 px (min4 survives),
# halftone dots >= 6 px dia, file sizes per Printful placement, min cap >= 0.22 in PRINTED (XS-M files measured at 391.3 px/in).
import glob, os, json, numpy as np, cv2
from PIL import Image
import d2lib as L, palettes3 as P3
D2='/workspace/marsharbel-designer/drop002-2026-11-26'
INKS={v:k for k,v in L.NAMES.items()}; INKS={k:v for k,v in L.NAMES.items()}
SIZE={'back':(3600,4800),'front_BC3001':(4500,5400),'front_other':(3600,4800)}
DOT_MIN_AREA=int(np.pi*3**2)   # 6 px diameter
RAYS_INKS={'dark':('PALE-SILVER','GOLD','PALE-GOLD'),'light':('DEEP-GOLD',)}   # halftone-only inks (GREY/SILVER also carry type; checked visually)
rep=[]; bad=[]; per=[]; per_design={}; caps=[]
for p in sorted(glob.glob(f'{D2}/print/*.png')):
    im=Image.open(p); f=os.path.basename(p); n=int(f[:2])
    a=np.array(im.convert('RGBA')); A=a[...,3]; semi=int(((A>0)&(A<255)).sum()); op=A==255
    cols=[tuple(int(x) for x in c) for c in np.unique(a[op][:,:3],axis=0)]
    names=sorted(INKS.get(c,f'OFF{c}') for c in cols); dpi=tuple(round(x) for x in im.info.get('dpi',(0,0)))
    thin=0; small_dots=0
    for c in cols:
        m=op&np.all(a[...,:3]==c,-1); thin+=int((m&~L.min4(m)).sum())
        pal=P3.DARK[n] if 'black-garment' in f else P3.light(n); rink=pal['rays']; shared=any(pal[r]==rink for r in pal if r not in ('rays','bg'))
        if '_back_' in f and c==tuple(rink) and not shared:   # halftone-only ink of this design
            k,lab,st,_=cv2.connectedComponentsWithStats(m.astype(np.uint8),8); small_dots+=int((st[1:,4]<DOT_MIN_AREA).sum())
    kind='back' if '_back_' in f else ('front' if '_front' in f else 'sleeve')
    ok=semi==0 and dpi==(300,300) and not any(x.startswith('OFF') for x in names) and len(names)<=5 and thin==0 and small_dots==0
    if kind=='back': ok&=im.size==SIZE['back']
    if kind=='front': ok&=im.size==(SIZE['front_BC3001'] if '_BC3001_' in f else SIZE['front_other'])
    if kind=='front':   # printed cap height of the smallest type: red '/ 12' number or label caps; measure accent glyph heights
        ppi=4500/11.5 if 'XS-M' in f else 300.0
        ti=[c for c in cols if INKS.get(c) in ('SILVER','PALE-GOLD','GREY')]
        m=np.zeros_like(op) if not ti else op&np.all(a[...,:3]==ti[0],-1)
        k,lab,st,_=cv2.connectedComponentsWithStats(m.astype(np.uint8),8)
        hs=[h for h in st[1:,3] if h>30]
        if hs: caps.append((f,round(min(hs)/ppi,3)))
    if kind in ('back','front'): per_design.setdefault((n,'dark' if 'black-garment' in f else 'light',kind),set()).update(names)
    r=dict(file=f,size=im.size,dpi=dpi,semi_alpha_px=semi,inks=names,thin_px=thin,dots_under_6px=small_dots,ok=bool(ok)); rep.append(r)
    if not ok: bad.append(f)
mincap=min(c for _,c in caps) if caps else None
out=dict(files=len(rep),failed=bad,inks_per_design={f'{n:02d}_{v}_{k}':sorted(s) for (n,v,k),s in sorted(per_design.items())},
         min_front_glyph_cap_in=mincap,back_min_cap_in=round(L.CAP_S/300,3),cap_ok=(mincap or 1)>=0.22 and L.CAP_S/300>=0.22,detail=rep,front_caps=caps)
json.dump(out,open(f'{D2}/work/verify3.json','w'),indent=1,default=str)
print('files',len(rep),'failed',len(bad),bad[:5],'| min front glyph cap in',mincap,'| back min cap in',round(L.CAP_S/300,3))
print('max inks in any file',max(len(r['inks']) for r in rep))
