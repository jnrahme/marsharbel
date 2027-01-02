# DROP 002 v2 UNIFIED SYSTEM (Joey, Nov 27 2026 2:45/2:46 AM). See ../STYLE_SYSTEM.md.
# Every back: headline ABOVE / one ARCH window centred vertically in the design area / secondary words or verse BELOW / label strip.
# Arch: AH = 0.60 x design height, AW = 0.80 x AH, cream keyline frame ring; engraving cover-fitted, cream paper with lines knocked out.
# Zones are filled edge to edge: the top line starts at TOP, the bottom line sits on the label strip (no empty band).
import numpy as np, cv2
import designs as D
from designs import frame, CREDIT, HOODIE, GAP_L, SPEC, LAT, ENG
from d2lib import *
import heroes2 as HZ
HZ.HEROES[14]['crop']=(450,0,2350,3300)          # taller crop for the Latin-cross window
HZ.HEROES[16]['crop']=(1300,80,3000,2205)           # Sudarium recropped to the arch aspect
ALIGN={14:0.0,10:0.30,12:0.25,17:0.30,13:0.45,6:0.35}    # vertical crop position when cover-fitting (0 top .. 1 bottom)
ARCH_H=0.60; ARCH_AR=0.80; GAP=70; RING=(45,22)   # ring: offset, stroke (px)
WT={'big':1.0,'mid':0.40,'mid6':0.60}
def B(t,r='bg',h=True): return ('big',[(t,r)],h)
def Mi(t,r='text'): return ('mid',[(t,r)],False)
def L(parts,kind='big'): return (kind,parts,False)
def Sm(t,cap,r='text'): return (('small',cap),[(t,r)],False)
SPECS={
 6: ([B('JESUS')],[L([('SAVES','accent')])]),
 7: ([L([('SAINT','accent')])],[B('CHARBEL')]),
 8: ([B('PRAY')],[L([('FOR US','accent')])]),
 9: ([L([('AVE','accent')])],[B('MARIA')]),
 10:([B('IRON')],[L([('SHARPENS','accent')],'mid6'),B('IRON')]),
 11:([L([('IRON SHARPENS IRON','text')]),Mi('AS ONE')],[B('FRIEND'),L([('SHARPENS','text'),('ANOTHER','accent')])]),
 12:([Mi('BY HIS'),B('WOUNDS')],[Mi('WE ARE'),L([('HEALED','accent')])]),
 13:([Mi('WITH HIS','text2'),B('STRIPES','accent')],[Mi('WE ARE','text2'),L([('HEALED','text2')])]),
 14:([Mi('IT IS','accent'),B('FINISHED')],[L([('HE BOWED HIS HEAD','text')]),L([('AND GAVE UP HIS SPIRIT','text')])]),
 15:([L([('IT IS','text'),('FINISHED','accent')]),Sm('JOHN 19:30',120)],[Mi('HE IS'),B('RISEN')]),
 16:([],[]),
 17:([B('CRUX')],[L([(LAT[0][0],'text')]),L([(LAT[1][0],'text')]),L([(LAT[2][0],'text'),(LAT[2][1],'accent'),(LAT[2][2],'text')])]),
}
HEAD={11:'PROVERBS 27:17',14:'JOHN 19:30',17:'THE PRAYER OF THE MEDAL OF SAINT BENEDICT'}
LEFT={17:ENG}
_wl={}
def width_cap(parts,width=W-2*M):
    k=(tuple(parts),int(width))
    if k not in _wl:
        lo,hi=40,2400
        while hi-lo>1:
            mid=(lo+hi)//2; ms,tw=line_of(parts,mid,gap=int(mid*0.28)); lo,hi=(mid,hi) if tw<=width else (lo,mid)
        _wl[k]=lo
    return _wl[k]
def solve(lines,Zh):
    """caps per line filling height Zh; returns caps, slack"""
    if not lines: return [],Zh
    fixed=[l[0][1] if isinstance(l[0],tuple) else None for l in lines]; wl=[width_cap(l[1]) for l in lines]
    def caps(k): return [f if f else min(int(k*WT[l[0]]),c) for l,f,c in zip(lines,fixed,wl)]
    tot=lambda cs: sum(cs)+GAP*(len(cs)-1)
    lo,hi=10,6000
    while hi-lo>1:
        mid=(lo+hi)//2; lo,hi=(mid,hi) if tot(caps(mid))<=Zh else (lo,mid)
    cs=caps(lo); return cs,Zh-tot(cs)
def place_zone(P,lines,y0,y1,side):
    cs,sl=solve(lines,y1-y0); n=len(cs)
    if n==0: return []
    gaps=[GAP+(sl/(n-1) if n>1 else 0)]*(n-1)
    y=y0 if (n>1 or side=='A') else y0+sl   # single bottom line sits on the label; single top line starts at TOP
    if n==1 and side=='A': y=y0+sl//2 if sl>0 else y0
    out=[]
    for i,((kind,parts,hat),c) in enumerate(zip(lines,cs)):
        ms,tw=line_of(parts,c,gap=int(c*0.28)); x=(W-tw)//2
        for (m,inf),r in ms:
            Z=place(m,x,int(y)-inf['flat_top'])
            if hat: P.insert(2,Plane(hatched(Z),Z,r))
            else: P.append(Plane(Z,Z,r))
            x+=m.shape[1]+int(c*0.28)
        out.append((int(y),c)); y+=c+(gaps[i] if i<n-1 else 0)
    return out
def cover(n,AW,AH):
    S=HZ.src(n); h0,w0=S.shape; s=max(AW/w0,AH/h0); s=min(s,1.35); ink=S.ink(s); h,w=ink.shape
    assert h>=AH-2 and w>=AW-2,(n,s,h,w,AH,AW)
    ay=ALIGN.get(n,0.5); y0=int((h-AH)*ay); x0=(w-AW)//2
    return ink[y0:y0+AH,x0:x0+AW],s
def latin_cross(AH,AW):
    ch=AH-120; cw=int(min(AW-80,0.67*ch)); bar=int(0.26*cw); cy=ch//3   # crossbar centred 1/3 down (classic Latin cross)
    m=np.zeros((AH,AW),bool); x0=(AW-cw)//2; y0=60; cx=AW//2
    m[y0:y0+ch,cx-bar//2:cx+bar//2]=True; m[y0+cy-bar//2:y0+cy+bar//2,x0:x0+cw]=True
    return m,dict(cross_h=ch,cross_w=cw,bar=bar,upper_arm=cy-bar//2,side_arm=(cw-bar)//2)
def arch_hero(n,AW,AH,dark):
    arch=win_arch(AH,AW)
    if HZ.HEROES[n]['shape']=='heighten':   # 8 Praying Hands: white heightening prints cream on dark; ink panel w/ knock-out on light
        hl,_,s=HZ.hero(n,AW,AH,dark=True); hh,ww=hl.shape; B_=np.zeros((AH,AW),bool); put(B_,hl,(AW-ww)//2,(AH-hh)//2)
        m=(B_&ero(arch,30)) if dark else (arch&~B_)
        return m,arch,s
    ink,s=cover(n,AW,AH)
    win=arch
    if n==14: win,info=latin_cross(AH,AW); SPEC.setdefault(14,{}).update(info)
    m,_=hero_masks(ink,win,dark); return m,win,s
def back(n,dark):
    P,lt=frame(n,left_lines=LEFT.get(n,CREDIT[n]),head=HEAD.get(n)); TOP=D.TOP; yb=lt-GAP_L
    Dh=yb-TOP; AH=int(ARCH_H*Dh); AW=min(int(ARCH_AR*AH),W-2*M-400); yc=(TOP+yb)//2; at=yc-AH//2; ab=at+AH; x=(W-AW)//2
    A,Bl=SPECS[n]
    ova=int(0.18*AH*0.5) if A and A[-1][2] else 0; ovb=0   # square arch foot: no overlap below (it hid the word)
    if n==16:   # Thorn Crown: hatched Latin cross behind the arch, crossbar 1/3 down, collar to label
        bar=760; cy=TOP+Dh//3; X=np.zeros((H,W),bool); X[TOP:yb,W//2-bar//2:W//2+bar//2]=True; X[cy-bar//2:cy+bar//2,M:W-M]=True
        P.append(Plane(hatched(X,outline=16),X,'bg'))
    place_zone(P,A,TOP,at-GAP-RING[0]-RING[1]+ova,'A')
    place_zone(P,Bl,ab+GAP+RING[0]+RING[1]-ovb,yb,'B')
    m,win,s=arch_hero(n,AW,AH,dark); arch=win_arch(AH,AW)
    ring=dil(np.pad(arch,100),RING[0]+RING[1])&~dil(np.pad(arch,100),RING[0])
    Zr=place(ring,x-100,at-100); Zs=place(dil(np.pad(arch,100),RING[0]+RING[1]),x-100,at-100)
    P.append(Plane(place(m,x,at),Zs,'hero',open_=False)); P.append(Plane(Zr,Zr,'text',open_=False))
    SPEC.setdefault(n,{}).update(hero_scale=round(s,3),arch_in=(round(AW/300,2),round(AH/300,2)),arch_centre_y_in=round(yc/300,2),design_area_in=(round(TOP/300,2),round(yb/300,2)))
    return compose(P)
BACKS={n:(lambda dark,n=n: back(n,dark)) for n in range(6,18)}
