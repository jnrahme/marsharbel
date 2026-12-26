# DROP 002 left-chest fronts (4.5 in wide) + sleeve marks. Marks are built from each back's window geometry / hero envelope.
import numpy as np, cv2
from d2lib import *
import heroes2 as HZ
WF=1350
SLUG={6:'jesus-saves',7:'saint-charbel',8:'pray-for-us',9:'ave-maria',10:'iron-sharpens-iron',11:'iron-sharpens-iron-as-one-friend',
 12:'by-his-wounds',13:'with-his-stripes',14:'it-is-finished',15:'it-is-finished-he-is-risen',16:'thorn-crown',17:'saint-benedict-medal-prayer'}
BLANK={6:'BC3001',7:'M2580',8:'BC3501',9:'M2580',10:'BC3001',11:'BC3001',12:'BC3001',13:'BC3501',14:'BC3001',15:'BC3001',16:'M2580',17:'BC3501'}
BLANK_NAME={'BC3001':'Bella+Canvas 3001 tee','BC3501':'Bella+Canvas 3501 long-sleeve','M2580':'Cotton Heritage M2580 hoodie'}
FRONT={6:[[('JESUS','text'),('SAVES','accent')]],7:[[('SAINT','accent'),('CHARBEL','text')]],8:[[('PRAY','text'),('FOR US','accent')]],
 9:[[('AVE','accent'),('MARIA','text')]],10:[[('IRON','text'),('SHARPENS','accent'),('IRON','text')]],
 11:[[('IRON SHARPENS IRON','text')],[('PROVERBS 27:17','text')]],12:[[('BY HIS WOUNDS','text')],[('WE ARE HEALED','accent')]],
 13:[[('WITH HIS','text'),('STRIPES','accent')],[('WE ARE HEALED','text2')]],14:[[('IT IS','accent'),('FINISHED','text')],[('JOHN 19:30','text')]],
 15:[[('IT IS','text'),('FINISHED','accent')],[('HE IS RISEN','text')]],16:[],17:[[('CRUX SACRA SIT MIHI LUX','text')],[('NON DRACO SIT MIHI DUX','text')]]}
def fit_parts(parts,width):
    lo,hi=20,900
    while hi-lo>1:
        mid=(lo+hi)//2; ms,tw=line_of(parts,mid,gap=int(mid*0.28)); lo,hi=(mid,hi) if tw<=width else (lo,mid)
    ms,tw=line_of(parts,lo,gap=int(lo*0.28)); return ms,tw,lo
BADGE_SHAPE={n:'arch_tall' for n in range(6,18)}   # v2: one arch badge for every number (unified system)
def badge(n,hgt=600):
    shp=BADGE_SHAPE.get(n,HZ.HEROES[n]['shape']); P_=30
    if False:   # v1 cross badge for 16, retired
        w,h=int(hgt*0.62),hgt; sh=np.zeros((h,w),bool); bar=int(0.34*w); ay=int(0.20*h); sh[:,w//2-bar//2:w//2+bar//2]=True; sh[ay:ay+bar,:]=True
        cy=ay+bar//2
    else:
        if shp=='arch_tall': h,w=hgt,int(hgt*0.62); sh=win_arch(h,w)
        elif shp=='circle': h=w=hgt; sh=win_circle(hgt)
        else:
            S=HZ.src(n); h0,w0=S.shape; h=hgt; w=int(w0*hgt/h0); sh=HZ.shape_mask(shp,h,w)
        cy={'arch':0.60,'arch_tall':0.60,'lancet':0.62,'cross':0.25,'shield':0.40}.get(shp,0.5)*sh.shape[0]
        if shp=='cross': cy=int(0.07*h+0.18*h)
    pad=np.pad(sh,P_); out=(pad&~ero(pad,24))[P_:-P_,P_:-P_]|(sh&~np.pad(np.ones((sh.shape[0]-48,sh.shape[1]-48),bool),24)) if False else (pad&~ero(pad,24))[P_:-P_,P_:-P_]
    a,i=word(f'{n:02d}',cap=int(0.24*sh.shape[0]))
    num=np.zeros_like(sh); put(num,a,(sh.shape[1]-a.shape[1])//2,int(cy)-i['cap']//2-i['flat_top'])
    return {'hero':out,'accent':num}
def front(n):
    B=badge(n); parts=[]
    bh,bw=B['hero'].shape
    rows=[]
    for k,line in enumerate(FRONT[n]):
        ms,tw,cap=fit_parts(line,WF if k==0 else int(WF*0.62)); rows.append((line,cap,tw))
    mb,ib=small('MARSHARBEL',cap=CAP_S,path=ANTON,track_em=0.45)
    hh=bh+90+sum(c for _,c,_ in rows)+60*len(rows)+ib['cap']+40
    out={r:np.zeros((hh,WF),bool) for r in ('hero','text','text2','accent')}
    put(out['hero'],B['hero'],(WF-bw)//2,0)
    if B.get('accent') is not None: put(out['accent'],B['accent'],(WF-bw)//2,0)
    y=bh+90
    for line,cap,tw in rows:
        ms,_=line_of(line,cap,gap=int(cap*0.28)); x=(WF-tw)//2
        for (m,i),r in ms: put(out[r],m,x,y-i['flat_top']); x+=m.shape[1]+int(cap*0.28)
        y+=cap+60
    put(out['text'],mb,(WF-mb.shape[1])//2,y+10-ib['flat_top'])
    for r in out: out[r]&=~np.zeros_like(out[r])
    # crop to ink rows
    A=np.zeros((hh,WF),bool)
    for r in out: A|=out[r]
    ys=np.where(A.any(1))[0]; y0,y1=ys.min(),ys.max()+1
    return {r:m[y0:y1] for r,m in out.items() if m.any()}
def sleeves(n):
    a,_=small('MMXXVI',cap=110,path=ANTON,track_em=0.30); b,_=small(f'{n:02d} / 12',cap=110,path=ANTON,track_em=0.30)
    return {'left':{'text':a},'right':{'text':b}}
