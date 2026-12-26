# DROP 002 backs + fronts + sleeves, items 06-17 (Nov 26, 2026). Roles -> palettes at save time.
import json, numpy as np, cv2
from d2lib import *
from heroes2 import hero, HEROES
TOP0=170; GAP_L=110; SPEC={}
HOODIE={7,9,16}   # M2580: the hood lies over the top ~2.4 in of the back area at centre, so content starts lower
TOP=TOP0
def settop(n):
    global TOP; TOP=760 if n in HOODIE else TOP0
def credit(n): return CREDIT[n]
CREDIT={6:['ENGRAVING AFTER HIERONYMUS WIERIX','ANTWERP, C. 1600'],7:['WOOD ENGRAVING AFTER HARRY FENN','PICTURESQUE PALESTINE, 1881'],
 8:['AFTER ALBRECHT DÜRER','BRUSH DRAWING, 1508'],9:['WOODCUT AFTER ALBRECHT DÜRER','NUREMBERG, 1511'],10:['ENGRAVING AFTER ALBRECHT DÜRER','NUREMBERG, C. 1508'],
 11:['ENGRAVING, RIJKSMUSEUM','RP-P-OB-45.859'],12:['ENGRAVING AFTER ALBRECHT DÜRER','NUREMBERG, C. 1500'],13:['ENGRAVING AFTER ALBRECHT DÜRER','THE PASSION, 1512'],
 14:['WOODCUT AFTER ALBRECHT DÜRER','THE LARGE PASSION, C. 1498'],15:['WOODCUT AFTER ALBRECHT DÜRER','THE LARGE PASSION, 1510'],16:['ENGRAVING AFTER ALBRECHT DÜRER','NUREMBERG, 1513'],
 17:['ENGRAVING AFTER PIETER DE BAILLIU','ANTWERP, 17TH CENTURY']}
def frame(n,left_lines=None,head=None):
    settop(n); P=[]; sm=shoulder_marks(n); Z=place(sm,0,0 if n not in HOODIE else TOP-150); P.append(Plane(Z,Z,'text'))
    if left_lines is None: left_lines=CREDIT[n]
    S,A=label_strip(left_lines,head,n); lt=H-S.shape[0]
    Z=place(S,0,lt); P.append(Plane(Z,Z,'text'))
    return P,lt
def bigw(P,txt,y,role='bg',width=W-2*M,x=None,hatch=True,align='c'):
    a,i=word(txt,width=width); cap=i['cap']
    xx=x if x is not None else (M-int(i['hangL']) if width>=W-2*M-2 else {'c':(W-a.shape[1])//2,'l':M-int(i['hangL']),'r':W-M-a.shape[1]}[align])
    Z=place(a,xx,y-i['flat_top']); P.append(Plane(hatched(Z) if hatch else Z,Z,role)); return cap,a.shape[1]
def hero_plane(P,n,cx,top,bw,bh,dark,anchor='top'):
    m,win,s=hero(n,bw,bh,dark); h,w=m.shape; x=cx-w//2; y=top if anchor=='top' else top-h
    P.append(Plane(place(m,x,y),place(win,x,y),'hero',open_=False)); SPEC.setdefault(n,{}).update(hero_scale=round(s,3),hero_in=(round(w/300,2),round(h/300,2)))
    return x,y,w,h
def textline(P,parts,cap,y,align='c',gap=None):
    gap=gap or int(cap*0.28); return set_line(P,parts,cap,y,gap=gap,align=align)
def wcap(txt,width):
    return word(txt,width=width)[1]['cap']
# ------------------------------------------------------------------ designs
def d6(dark):   # JESUS SAVES: JESUS (hatched) < Salvator Mundi in a lancet arch < SAVES (red)
    P,lt=frame(6); c1,_=bigw(P,'JESUS',TOP)
    c2=wcap('SAVES',2700); ys=lt-GAP_L-c2
    top=TOP+int(0.36*c1); bot=ys+int(0.42*c2)
    hero_plane(P,6,W//2,bot,3000,bot-top,dark,anchor='bot')
    a,i=word('SAVES',width=2700); Z=place(a,(W-a.shape[1])//2,ys-i['flat_top']); P.append(Plane(Z,Z,'accent'))
    return compose(P)
def d7(dark):   # SAINT CHARBEL: cedar plate < CHARBEL (hatched) ; SAINT red overlaps the plate's lower left
    P,lt=frame(7); c=wcap('CHARBEL',W-2*M); yc=lt-GAP_L-c
    plate_bot=yc+int(0.30*c)
    x,y,w,h=hero_plane(P,7,W//2,plate_bot,W-2*M,plate_bot-TOP-130,dark,anchor='bot')
    a,i=word('CHARBEL',width=W-2*M); Z=place(a,M-int(i['hangL']),yc-i['flat_top']); P.insert(2,Plane(hatched(Z),Z,'bg'))
    s,si=word('SAINT',cap=int(0.42*c)); Z=place(s,M+40,yc-int(0.10*c)-si['cap']-si['flat_top']); P.append(Plane(Z,Z,'accent'))
    return compose(P)
def d8(dark):   # PRAY FOR US: praying hands (white heightening, free-standing) < PRAY (hatched, hands' cuffs break over it) < FOR US (red)
    P,lt=frame(8); c2=wcap('FOR US',2300); ys=lt-GAP_L-c2
    c1=wcap('PRAY',3000); yp=ys-90-c1
    bot=yp+int(0.52*c1)
    hero_plane(P,8,W//2+140,bot,3300,bot-TOP,dark,anchor='bot')
    a1,i1=word('PRAY',width=3000); Zp=place(a1,(W-a1.shape[1])//2,yp-i1['flat_top']); P.insert(2,Plane(hatched(Zp),Zp,'bg'))
    a,i=word('FOR US',width=2300); Z=place(a,(W-a.shape[1])//2,ys-i['flat_top']); P.append(Plane(Z,Z,'accent'))
    return compose(P)
def d9(dark):   # AVE MARIA: AVE (red) / Madonna-on-the-crescent disc < MARIA (hatched)
    P,lt=frame(9); ca=wcap('AVE',900); a,i=word('AVE',width=900); Z=place(a,(W-a.shape[1])//2,TOP+60-i['flat_top'])
    c=wcap('MARIA',W-2*M); ym=lt-GAP_L-c
    top=TOP+60+int(0.55*ca); bot=ym+int(0.36*c)
    hero_plane(P,9,W//2,top,W-2*M,bot-top,dark)
    a2,i2=word('MARIA',width=W-2*M); Zm=place(a2,M-int(i2['hangL']),ym-i2['flat_top']); P.insert(2,Plane(hatched(Zm),Zm,'bg'))
    P.append(Plane(Z,Z,'accent'))
    return compose(P)
def stacked_column(txt,cap,gap):
    """upright stacked letters (never rotated), centred in a column"""
    L=[word(ch,cap=cap) for ch in txt]; wd=max(a.shape[1] for a,i in L); hh=sum(i['cap'] for a,i in L)+gap*(len(L)-1)
    B=np.zeros((hh+20,wd),bool); y=0
    for a,i in L: put(B,a,(wd-a.shape[1])//2,y-i['flat_top']); y+=i['cap']+gap
    return B
def d10(dark):  # IRON | St George in a shield | IRON as two hatched pillars, SHARPENS (red) underneath
    P,lt=frame(10); c2=wcap('SHARPENS',W-2*M); ys=lt-GAP_L-c2
    colh=ys-110-TOP; cap=int((colh-3*80)/4)
    col=stacked_column('IRON',cap,80)
    P.append(Plane(hatched(place(col,M,TOP)),place(col,M,TOP),'bg')); P.append(Plane(hatched(place(col,W-M-col.shape[1],TOP)),place(col,W-M-col.shape[1],TOP),'bg'))
    inner=W-2*M-2*col.shape[1]-2*90
    hero_plane(P,10,W//2,TOP,inner,ys+int(0.25*c2)-TOP,dark)
    a,i=word('SHARPENS',width=W-2*M); Z=place(a,M-int(i['hangL']),ys-i['flat_top']); P.append(Plane(Z,Z,'accent'))
    SPEC.setdefault(10,{})['pillar_cap_in']=round(cap/300,2)
    return compose(P)
def d11(dark):  # IRON SHARPENS IRON / two friends in an octagon < FRIEND (hatched) / SHARPENS ANOTHER (red ANOTHER)
    P,lt=frame(11,left_lines=['AS IRON SHARPENS IRON,','SO ONE FRIEND SHARPENS ANOTHER.'] if False else CREDIT[11],head='PROVERBS 27:17')
    c0=wcap('IRON SHARPENS IRON',W-2*M); a,i=word('IRON SHARPENS IRON',width=W-2*M); Z=place(a,M-int(i['hangL']),TOP+40-i['flat_top']); P.append(Plane(Z,Z,'text'))
    c3=int(0.30*wcap('SHARPENS ANOTHER',W-2*M)/0.30); ms,tw=line_of([('SHARPENS','text'),('ANOTHER','accent')],cap=10)
    # fit 'SHARPENS ANOTHER' to width
    lo,hi=50,900
    while hi-lo>1:
        mid=(lo+hi)//2; ms,tw=line_of([('SHARPENS','text'),('ANOTHER','accent')],cap=mid,gap=int(mid*0.28))
        lo,hi=(mid,hi) if tw<=W-2*M else (lo,mid)
    c3=lo; y3=lt-GAP_L-c3
    cf=wcap('FRIEND',W-2*M); yf=y3-100-cf
    top=TOP+40+c0+110; bot=yf+int(0.30*cf)
    x,y,w,h=hero_plane(P,11,W//2,top,W-2*M,bot-top,dark)
    a2,i2=word('FRIEND',width=W-2*M); Zf=place(a2,M-int(i2['hangL']),yf-i2['flat_top']); P.insert(2,Plane(hatched(Zf),Zf,'bg'))
    ao,io=word('AS ONE',cap=int(0.26*cf)); Zo=place(ao,M,yf-60-io['cap']-io['flat_top']); P.append(Plane(Zo,Zo,'text'))
    textline(P,[('SHARPENS','text'),('ANOTHER','accent')],c3,y3)
    return compose(P)
def d12(dark):  # BY HIS / WOUNDS (hatched) < Man of Sorrows in an arch < WE ARE HEALED (red)
    P,lt=frame(12); cb=200; ab,ib=word('BY HIS',cap=cb); Z=place(ab,M,TOP+30-ib['flat_top']); P.append(Plane(Z,Z,'text'))
    yw=TOP+30+cb+80; c1,_=bigw(P,'WOUNDS',yw)
    c2=wcap('WE ARE HEALED',W-2*M); y2=lt-GAP_L-c2
    top=yw+int(0.55*c1); bot=y2+int(0.35*c2)
    hero_plane(P,12,W//2,bot,W-2*M,bot-top,dark,anchor='bot')
    a,i=word('WE ARE HEALED',width=W-2*M); Z=place(a,M-int(i['hangL']),y2-i['flat_top']); P.append(Plane(Z,Z,'accent'))
    return compose(P)
def d13(dark):  # Flagellation plate < STRIPES (hatched RED) ; WITH HIS above-left, WE ARE HEALED below
    P,lt=frame(13); c3=wcap('WE ARE HEALED',2600); y3=lt-GAP_L-c3
    cs=wcap('STRIPES',W-2*M); ys=y3-100-cs
    bot=ys+int(0.30*cs)
    hero_plane(P,13,W//2,bot,W-2*M-300,bot-TOP,dark,anchor='bot')
    a2,i2=word('STRIPES',width=W-2*M); Zs=place(a2,M-int(i2['hangL']),ys-i2['flat_top']); P.insert(2,Plane(hatched(Zs),Zs,'accent'))
    aw,iw=word('WITH HIS',cap=int(0.22*cs)); Zw=place(aw,M,ys-50-iw['cap']-iw['flat_top']); P.append(Plane(Zw,Zw,'text2'))
    a,i=word('WE ARE HEALED',width=2600); Z=place(a,(W-a.shape[1])//2,y3-i['flat_top']); P.append(Plane(Z,Z,'text2'))
    return compose(P)
def d14(dark):  # Crucifixion in a cross window < FINISHED (hatched); IT IS (red) left of the foot; verse below
    P,lt=frame(14,left_lines=CREDIT[14],head='JOHN 19:30')
    v=[small(t,cap=130,path=ANTON,track_em=0.12) for t in ('HE BOWED HIS HEAD','AND GAVE UP HIS SPIRIT')]
    vh=sum(i['cap'] for a,i in v)+60; yv=lt-GAP_L-vh
    cf=wcap('FINISHED',W-2*M); yf=yv-110-cf
    bot=yf-70   # cross foot stops above FINISHED (was overlapping and broke the word)
    x,y,w,h=hero_plane(P,14,W//2,bot,W-2*M,bot-TOP,dark,anchor='bot')
    a2,i2=word('FINISHED',width=W-2*M); Zf=place(a2,M-int(i2['hangL']),yf-i2['flat_top']); P.insert(2,Plane(hatched(Zf),Zf,'bg'))
    ai,ii=word('IT IS',cap=int(0.30*cf)); Zi=place(ai,M,yf-60-ii['cap']-ii['flat_top']); P.append(Plane(Zi,Zi,'accent'))
    yy=yv
    for a,i in v: Z=place(a,(W-a.shape[1])//2,yy-i['flat_top']); P.append(Plane(Z,Z,'text')); yy+=i['cap']+60
    return compose(P)
def d15(dark):  # IT IS FINISHED (red FINISHED) / JOHN 19:30 / Resurrection sun-disc < HE IS / RISEN (hatched gold)
    P,lt=frame(15)
    lo,hi=50,900
    while hi-lo>1:
        mid=(lo+hi)//2; ms,tw=line_of([('IT IS','text'),('FINISHED','accent')],cap=mid,gap=int(mid*0.28)); lo,hi=(mid,hi) if tw<=W-2*M else (lo,mid)
    c0=lo; textline(P,[('IT IS','text'),('FINISHED','accent')],c0,TOP+40)
    jr,ji=small('JOHN 19:30',cap=110,path=ANTON,track_em=0.30); yj=TOP+40+c0+70; Z=place(jr,(W-jr.shape[1])//2,yj-ji['flat_top']); P.append(Plane(Z,Z,'text'))
    cr=wcap('RISEN',W-2*M); yr=lt-GAP_L-cr
    top=yj+ji['cap']+100; bot=yr+int(0.34*cr)
    hero_plane(P,15,W//2,top,W-2*M,bot-top,dark)
    a2,i2=word('RISEN',width=W-2*M); Zr=place(a2,M-int(i2['hangL']),yr-i2['flat_top']); P.insert(2,Plane(hatched(Zr),Zr,'bg'))
    ah,ih=word('HE IS',cap=int(0.24*cr)); Zh=place(ah,M,yr-60-ih['cap']-ih['flat_top']); P.append(Plane(Zh,Zh,'text'))
    return compose(P)
def d16(dark):  # Thorn Crown: hatched Latin cross (collar to label) < Sudarium plate on the crossing. No words (as the original).
    P,lt=frame(16); bot=lt-GAP_L
    m,win,s=hero(16,2700,2600,dark); h,w=m.shape
    cyc=TOP+int(0.40*(bot-TOP)); bar=820; arm=760
    X=np.zeros((H,W),bool); X[TOP:bot,W//2-bar//2:W//2+bar//2]=True; X[cyc-arm//2:cyc+arm//2,M:W-M]=True
    P.append(Plane(hatched(X,outline=16),X,'bg'))
    x=(W-w)//2; y=cyc-h//2; P.append(Plane(place(m,x,y),place(win,x,y),'hero',open_=False)); SPEC.setdefault(16,{}).update(hero_scale=round(s,3),hero_in=(round(w/300,2),round(h/300,2)))
    return compose(P)
LAT=[('SACRA SIT MIHI LUX · NON DRACO SIT MIHI DUX',),('VADE RETRO SATANA · NUNQUAM SUADE MIHI VANA',),('SUNT MALA QUAE LIBAS · IPSE','VENENA','BIBAS')]
ENG=['MAY THE HOLY CROSS BE MY LIGHT;','LET NOT THE DRAGON BE MY GUIDE.','BEGONE, SATAN! NEVER TEMPT ME','WITH YOUR VANITIES!','WHAT YOU OFFER ME IS EVIL;','DRINK THE POISON YOURSELF!']
def d17(dark):  # CRUX (hatched gold) < St Benedict (broken chalice, raven) in an arch ; Latin prayer, VENENA red
    P,lt=frame(17,left_lines=ENG,head='THE PRAYER OF THE MEDAL OF SAINT BENEDICT')
    capL=118; rows=[]
    for r in LAT:
        if len(r)==1: rows.append([(r[0],'text')])
        else: rows.append([(r[0],'text'),(r[1],'accent'),(r[2],'text')])
    lh=len(rows)*capL+(len(rows)-1)*70; yl=lt-GAP_L-lh
    c1,_=bigw(P,'CRUX',TOP,width=W-2*M)
    top=TOP+int(0.30*c1); bot=yl-100
    hero_plane(P,17,W//2,bot,W-2*M,bot-top,dark,anchor='bot')
    yy=yl
    for r in rows: textline(P,r,capL,yy,gap=int(capL*0.30)); yy+=capL+70
    return compose(P)
BACKS={6:d6,7:d7,8:d8,9:d9,10:d10,11:d11,12:d12,13:d13,14:d14,15:d15,16:d16,17:d17}
