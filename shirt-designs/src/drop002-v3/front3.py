# v3 two-sided fronts in ONE transparent file. L+ = 15x18 in @300 (Printful 'Large front', sizes L-5XL);
# XS-M = same 4500x5400 canvas but counter-scaled: Printful prints it at 11.5x13.8 in, so 1 printed in = 391.3 file px.
import numpy as np, cv2
from d2lib import *
import unified as U
GROUP={'L':dict(ppi=300.0,offset=4.1,area=(15.0,18.0),hip_y=16.2,px=(4500,5400)),
       'XSM':dict(ppi=4500/11.5,offset=3.7,area=(11.5,13.8),hip_y=12.4,px=(4500,5400)),
       'ALL':dict(ppi=300.0,offset=3.4,area=(12.0,16.0),hip_y=14.6,px=(3600,4800))}     # BC3501 / M2580 front 12x16
GROUPS_BY_BLANK={'BC3001':('L','XSM'),'BC3501':('ALL',),'M2580':('ALL',)}
TOPPAD_IN=2.0
def arch_badge(ppi,h_in=2.7,stroke_in=0.08,num=None):
    h=int(h_in*ppi); w=int(0.62*h); st=max(8,int(stroke_in*ppi))
    a=win_arch(h,w); P_=40; pa=np.pad(a,P_); ring=(pa&~ero(pa,st))[P_:-P_,P_:-P_]; ring[-2:]=False
    inner=ero(a,st+int(0.10*ppi)); ih=inner.any(1).sum()
    cross,info=U.latin_cross(int(0.86*h),int(0.80*w)); cross=ero(cross,0) if True else cross
    C=np.zeros_like(a); put(C,cross,(w-cross.shape[1])//2,int(0.07*h))
    return ring,C&inner
def stack(lines,ppi,width_in):
    """lines: [(parts, cap_in or None(=fit width))] -> list of (masks per role), total size"""
    out=[]; y=0; Wd=int(width_in*ppi)
    for parts,cap_in in lines:
        c=int(cap_in*ppi) if cap_in else min(U.width_cap(parts,Wd),int(0.75*ppi))
        ms,tw=line_of(parts,c,gap=int(c*0.28)); out.append((ms,tw,c,y)); y+=c+int(0.12*ppi)
    return out,y-int(0.12*ppi)
def put_stack(R,st,cx,y0):
    for ms,tw,c,y in st:
        x=cx-tw//2
        for (m,inf),r in ms:
              put(R[r],m,x,y0+y-inf['flat_top']); x+=m.shape[1]+int(c*0.28)
def label_block(n,ppi,width_in=2.6):
    cap=int(0.24*ppi); rule=max(8,int(0.035*ppi)); Wd=int(width_in*ppi)
    rows=[small(f'DROP 002 · {n:02d} / 12',cap=cap,path=ANTON,track_em=0.22),small('MARSHARBEL',cap=cap,path=ANTON,track_em=0.30),
            small('ANNAYA, LEBANON',cap=cap,track_em=0.14)]
    Wd=max(Wd,max(a.shape[1] for a,i in rows)+int(0.2*ppi))
    gap=int(0.13*ppi); hh=rule+gap+sum(i['cap'] for a,i in rows)+gap*len(rows)+rule
    B=np.zeros((hh+4,Wd),bool); B[:rule]=True; y=rule+gap
    for a,i in rows: put(B,a,(Wd-a.shape[1])//2,y-i['flat_top']); y+=i['cap']+gap
    B[y:y+rule]=True; return B[:y+rule]
from fronts import FRONT
def _a_stack(n):
    L=FRONT[n]
    if not L: return None
    first=L[0]
    head=[(first[:-1],0.34),([first[-1]],None)] if len(first)>1 else [(first,None)]   # stacked lockup, as #14
    return head+[(l,0.24) for l in L[1:]]
FRONTS3={n:dict(A_stack=_a_stack(n)) for n in range(6,18)}
FRONTS3[14]=dict(A_stack=[([('IT IS','accent')],0.34),([('FINISHED','text')],None),([('JOHN 19:30','text2')],0.22)],
         B_lock=[([('IT IS','accent')],0.30),([('FINISHED','text')],None)],hip_ref='JOHN 19:30')
def front3(n,layout,group,hip=True):
    g=GROUP[group]; ppi=g['ppi']; F=FRONTS3[n]; FW,FH=g['px']; R={r:np.zeros((FH,FW),bool) for r in ('text','text2','accent','hero')}
    cx=FW//2; off=int(g['offset']*ppi); y0=int(TOPPAD_IN*ppi)
    if layout=='A':
        ring,cross=arch_badge(ppi); h,w=ring.shape; xL=cx+off-w//2      # wearer's LEFT chest = image right
        put(R['text'],ring,xL,y0); put(R['text2'],cross,xL,y0)
        nm,ni=small(f'{n:02d} / 12',cap=int(0.22*ppi),path=ANTON,track_em=0.25); put(R['text2'],nm,cx+off-nm.shape[1]//2,y0+h+int(0.18*ppi)-ni['flat_top'])
        if F['A_stack']: st,sh=stack(F['A_stack'],ppi,3.0); put_stack(R,st,cx-off,y0+int(0.15*ppi))   # wearer's RIGHT chest = image left
        else: Lb=label_block(n,ppi); put(R['text'],Lb,cx-off-Lb.shape[1]//2,y0+int(0.15*ppi))
    else:
        st,sh=stack(F['B_lock'],ppi,3.3); put_stack(R,st,cx+off,y0)
        mb,mi=small('MARSHARBEL',cap=int(0.22*ppi),path=ANTON,track_em=0.45); put(R['text2'],mb,cx+off-mb.shape[1]//2,y0+sh+int(0.22*ppi)-mi['flat_top'])
        L=label_block(n,ppi); put(R['text'],L,cx-off-L.shape[1]//2,y0+int(0.05*ppi))
        if hip:
            # hip: small arch mark + verse ref, wearer's right hip (image left), near the bottom of the area
            ring,cross=arch_badge(ppi,h_in=1.0,stroke_in=0.06); hy=int(g['hip_y']*ppi)-ring.shape[0]
            rf,ri=small(F['hip_ref'],cap=int(0.24*ppi),path=ANTON,track_em=0.30)
            totw=ring.shape[1]+int(0.18*ppi)+rf.shape[1]; hx=cx-off-totw//2
            put(R['text2'],ring,hx,hy); put(R['text2'],cross,hx,hy)
            put(R['text2'],rf,hx+ring.shape[1]+int(0.18*ppi),hy+ring.shape[0]-ri['cap']-ri['flat_top'])
    bad=[r for r,m in R.items() if m[:, :2].any() or m[:, -2:].any() or m[:2].any() or m[-2:].any()]
    assert not bad, f'front art touches the file edge: {n}{layout}{group} {bad}'
    return R
