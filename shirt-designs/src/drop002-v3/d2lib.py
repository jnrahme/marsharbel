# DROP 002 shared system (Nov 26, 2026). CONCEPT ONLY: nothing uploaded, published or ordered.
# Heroes are public-domain engravings/woodcuts (Wikimedia Commons / archive.org), thresholded at native resolution
# (paper-normalised gray, global Otsu), resampled <=1.35x. No AI art, no ML upscaling, no code-drawn faces.
import os, sys, numpy as np, cv2
R='/workspace/marsharbel-designer'; D2=f'{R}/drop002-2026-11-26'
sys.path[:0]=[f'{R}/undergold-set-2026-11-25/src']
_cwd=os.getcwd(); os.chdir(f'{R}/build')
import ug
os.chdir(_cwd)
from ug import word, small, hatched, Plane, compose, dil, ero, put, disk, ANTON, OSW, O
ug.H=4800
W,H,M,KEY=3600,4800,60,33
CAP_S=68                                    # 0.227 in small cap (>= 0.22 in floor)
CREAM=(0xF2,0xEA,0xD8); INK=(0x11,0x11,0x11); RED=(0xAB,0x23,0x28); SILVER=(0x9A,0x9A,0x96); GOLD=(0xB0,0x8A,0x4F)
PALE_SILVER=(0xC9,0xC9,0xC4); PALE_GOLD=(0xD8,0xC0,0x8C); DEEP_GOLD=(0x8A,0x6A,0x3A); GREY=(0x6E,0x6E,0x6A)   # v3 tints (SHADES_BY_BLANK.md)
NAMES={CREAM:'CREAM',INK:'INK',RED:'RED',SILVER:'SILVER',GOLD:'GOLD',PALE_SILVER:'PALE-SILVER',PALE_GOLD:'PALE-GOLD',DEEP_GOLD:'DEEP-GOLD',GREY:'GREY'}
REFS=f'{D2}/refs/full'
class Src:
    """paper-normalised engraving, Otsu threshold at native resolution."""
    def __init__(self,path,crop=None,k=1.0,specks=40,blur=25):
        g=cv2.imread(path,cv2.IMREAD_GRAYSCALE).astype(np.float32)
        if crop: x0,y0,x1,y1=crop; g=g[y0:y1,x0:x1]
        bg=cv2.GaussianBlur(cv2.dilate(g,np.ones((31,31))),(0,0),blur)
        self.u=np.clip(g/np.maximum(bg,1),0,1).astype(np.float32)
        t,_=cv2.threshold((self.u*255).astype(np.uint8),0,255,cv2.THRESH_BINARY+cv2.THRESH_OTSU)
        self.t=t/255.0*k; self.specks=specks; self.shape=self.u.shape
    def ink(self,s):
        assert s<=1.351,f'scale {s:.3f} > 1.35x'
        h,w=self.u.shape; u=cv2.resize(self.u,(int(round(w*s)),int(round(h*s))),interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_LANCZOS4)
        m=u<self.t; n,lab,st,_=cv2.connectedComponentsWithStats(m.astype(np.uint8),8)
        kill=np.zeros(n,bool); kill[1:]=st[1:,4]<max(3,int(self.specks*s*s)); return m&~kill[lab]
def dtg_dark(cream):
    k=disk(1); d=cv2.morphologyEx(cream.astype(np.uint8),cv2.MORPH_OPEN,k).astype(bool)
    n,lab,st,_=cv2.connectedComponentsWithStats(d.astype(np.uint8),8); kill=np.zeros(n,bool); kill[1:]=st[1:,4]<25; d&=~kill[lab]
    n,lab,st,_=cv2.connectedComponentsWithStats((~d).astype(np.uint8),4); fill=np.zeros(n,bool); fill[1:]=st[1:,4]<12; d|=fill[lab]
    return d
def dtg_light(lines):
    l=lines.astype(np.uint8); op=cv2.morphologyEx(l,cv2.MORPH_OPEN,disk(1)); thin=(l>0)&(op==0)
    out=(l>0)|cv2.dilate(thin.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool)
    n,lab,st,_=cv2.connectedComponentsWithStats(out.astype(np.uint8),8); kill=np.zeros(n,bool); kill[1:]=st[1:,4]<25
    return out&~kill[lab]
# ---------- window shapes (bool masks, h x w) ----------
def win_rect(h,w,r=0):
    m=np.zeros((h,w),np.uint8)
    if r<=0: m[:]=1; return m.astype(bool)
    cv2.rectangle(m,(r,0),(w-1-r,h-1),1,-1); cv2.rectangle(m,(0,r),(w-1,h-1-r),1,-1)
    for cx,cy in ((r,r),(w-1-r,r),(r,h-1-r),(w-1-r,h-1-r)): cv2.circle(m,(cx,cy),r,1,-1)
    return m.astype(bool)
def win_arch(h,w):
    m=np.zeros((h,w),np.uint8); r=w//2; cv2.rectangle(m,(0,r),(w-1,h-1),1,-1); cv2.circle(m,(r,r),r,1,-1); return m.astype(bool)
def win_circle(d):
    yy,xx=np.mgrid[0:d,0:d]; return np.hypot(xx-(d-1)/2,yy-(d-1)/2)<=d/2
def win_diamond(h,w):
    yy,xx=np.mgrid[0:h,0:w]; return np.abs(xx-(w-1)/2)/(w/2)+np.abs(yy-(h-1)/2)/(h/2)<=1
def win_cross(h,w,bar,arm_y,arm_h):
    m=np.zeros((h,w),bool); cx=w//2; m[:,cx-bar//2:cx+bar//2]=True; m[arm_y:arm_y+arm_h,:]=True; return m
def envelope(ink,close=40,erode=6):
    """figure envelope: close the ink, fill holes, erode slightly."""
    c=cv2.morphologyEx(ink.astype(np.uint8),cv2.MORPH_CLOSE,disk(close))
    ff=c.copy(); h,w=c.shape; msk=np.zeros((h+2,w+2),np.uint8)
    pad=np.pad(c,1); cv2.floodFill(pad,None,(0,0),2); filled=(pad[1:-1,1:-1]!=2)
    n,lab,st,_=cv2.connectedComponentsWithStats(filled.astype(np.uint8),8)
    if n>1: keep=np.zeros(n,bool); keep[1:]=st[1:,4]>=0.02*st[1:,4].max(); filled=keep[lab]
    return ero(filled,erode)
def hero_masks(ink,win,dark,keyline=24):
    """returns (print mask, silhouette). dark: cream paper inside window, lines knocked out (+1 px choke).
    light: ink lines inside window + closed keyline around the window."""
    if dark:
        cream=win&~dil(ink,1); return dtg_dark(cream),win
    lines=dtg_light(ink&win); edge=win&~ero(win,keyline); return lines|edge,win
def place(mask,x,y,h=H,w=W):
    Z=np.zeros((h,w),bool); put(Z,mask,x,y); return Z
def line_of(parts,cap,gap=100,width=None,track=0.0):
    """[(txt,role)] on one baseline; returns list of (mask,info,role) and total width"""
    ms=[(word(t,cap=cap,track_em=track),r) for t,r in parts]
    tw=sum(m.shape[1] for (m,_),_ in ms)+gap*(len(ms)-1); return ms,tw
def set_line(P,parts,cap,y,gap=100,align='c',x0=M,track=0.0,key=True):
    ms,tw=line_of(parts,cap,gap,track=track); x={'c':(W-tw)//2,'l':x0,'r':W-M-tw}[align]
    for (m,i),r in ms:
        Z=place(m,x-int(i.get('hangL',0)) if x==x0 else x,y-i['flat_top']); P.append(Plane(Z,Z,r,key=key)); x+=m.shape[1]+gap
    return ms[0][0][1]['cap']
def big_word(txt,width=W-2*M,track=0.0):
    a,i=word(txt,width=width,track_em=track); return a,i
def stack_small(lines,gap=30,align='l',cap=CAP_S,path=OSW,var=b'Medium',track=0.10):
    L=[small(t,cap=cap,path=path,var=var if path==OSW else None,track_em=track) for t in lines]
    tops=[];y=0
    for a,i in L: tops.append(y-i['flat_top']); y+=(i['baseline']-i['flat_top']+1)+gap
    hh=max(t+a.shape[0] for t,(a,i) in zip(tops,L)); wd=max(a.shape[1] for a,i in L); B=np.zeros((hh+2,wd),bool)
    for t,(a,i) in zip(tops,L): put(B,a,0 if align=='l' else wd-a.shape[1],t)
    return B
LABEL_R=['MARSHARBEL','ANNAYA, LEBANON']
def label_strip(left_lines,left_head,n,accent_n=False):
    """bottom legal strip: rule / left block (message or engraving credit, head line in Anton) + right collection label / rule.
    returns dict role->mask (local, h x W)"""
    RULE=10; pad=50
    left_parts=[small(left_head,cap=CAP_S,path=ANTON,track_em=0.22)] if left_head else []
    lb=stack_small(left_lines) if left_lines else None
    Lh=[]; 
    if left_head: Lh.append(left_parts[0][0])
    blocks=[]
    hd=small(left_head,cap=CAP_S,path=ANTON,track_em=0.22)[0] if left_head else None
    lt=np.zeros((0,1),bool)
    parts=[x for x in (hd,lb) if x is not None]
    lw=max(p.shape[1] for p in parts); lh=sum(p.shape[0] for p in parts)+30*(len(parts)-1)
    left=np.zeros((lh,lw),bool); y=0
    for p in parts: put(left,p,0,y); y+=p.shape[0]+30
    r1=small('MARSHARBEL',cap=CAP_S,path=ANTON,track_em=0.22)[0]; r2=stack_small(['ANNAYA, LEBANON'])
    r3=small(f'DROP 002 · {n:02d} / 12',cap=CAP_S,path=ANTON,track_em=0.22)[0]
    rh=r1.shape[0]+r2.shape[0]+r3.shape[0]+60; rw=max(r1.shape[1],r2.shape[1],r3.shape[1])
    hh=max(lh,rh); S=np.zeros((RULE+pad+hh+pad+RULE,W),bool); A=np.zeros_like(S)
    S[0:RULE,M:W-M]=True; S[-RULE:,M:W-M]=True
    put(S,left,M,RULE+pad)
    y=RULE+pad; x=W-M
    put(S,r1,x-r1.shape[1],y); y+=r1.shape[0]+30; put(S,r2,x-r2.shape[1],y); y+=r2.shape[0]+30
    put(A if accent_n else S,r3,x-r3.shape[1],y)
    assert left.shape[1]+rw+120<W-2*M, 'label columns collide'
    return S,A
def shoulder_marks(n):
    a,_=small('MMXXVI',cap=CAP_S,path=ANTON,track_em=0.25); b,_=small(f'{n:02d} / 12',cap=CAP_S,path=ANTON,track_em=0.25)
    S=np.zeros((max(a.shape[0],b.shape[0]),W),bool); put(S,a,M,0); put(S,b,W-M-b.shape[1],0); return S
def min4(m):
    u=m.astype(np.uint8); n,lab,st,_=cv2.connectedComponentsWithStats(u,8); dt=cv2.distanceTransform(u,cv2.DIST_L2,3)
    mx=np.zeros(n); np.maximum.at(mx,lab.ravel(),dt.ravel()); kill=2*mx<4; kill[0]=False; return m&~kill[lab]
def save_roles(masks,pal,path,order=('bg','hero','text','text2','accent')):
    from PIL import Image
    masks={k:min4(v) for k,v in masks.items() if v is not None}
    sh=next(iter(masks.values())).shape; rgb=np.zeros(sh+(3,),np.uint8); A=np.zeros(sh,bool); used=[]
    for r in order:
        if r in masks and masks[r].any():
            rgb[masks[r]]=pal[r]; A|=masks[r]
            if pal[r] not in used: used.append(pal[r])
    inks='+'.join(NAMES[c] for c in used)
    fn=f'{path}_{inks}_{sh[1]}x{sh[0]}_{sh[1]/300:.2f}x{sh[0]/300:.2f}in_300dpi.png'
    Image.fromarray(np.dstack([rgb,np.where(A,255,0).astype(np.uint8)]),'RGBA').save(fn,dpi=(300,300)); return fn
