# DROP 002 v3 (Joey, Nov 27 2026 11:12/11:13 AM): bottom-weighted backs inside Printful's fixed 12x16 back area,
# two-sided fronts (15x18 L+ file and an XS-M counter-scaled file), DTG-safe tints with coarse halftone.
import numpy as np, cv2, math
import designs as D
from designs import frame, CREDIT, GAP_L, SPEC, LAT, ENG
from d2lib import *
import heroes2 as HZ
import unified as U          # latin_cross, cover, ALIGN, crops
TOPPAD=130                    # first art 1.0 in below the file top (Printful's area starts close to the collar)
RING=(45,22); GAP=80
# ---------------------------------------------------------------- halftone (DTG-safe: binary dots, >=6 px, 15 lpi)
def halftone(field,pitch=20,angle=45,dmin=6,gapmin=5):
    """field: float HxW in [0,1]. Round dots on a rotated grid; dot diameter ~ pitch*sqrt(I); dots < dmin dropped;
    dots never closer than gapmin px so they stay separate (no merged blobs)."""
    H_,W_=field.shape; out=np.zeros((H_,W_),np.uint8); a=math.radians(angle); ca,sa=math.cos(a),math.sin(a)
    R=int(math.hypot(H_,W_)/pitch)+2; cx,cy=W_/2,H_/2; dmax=pitch-gapmin
    for i in range(-R,R+1):
        for j in range(-R,R+1):
            x=cx+(i*ca-j*sa)*pitch; y=cy+(i*sa+j*ca)*pitch
            if 0<=x<W_ and 0<=y<H_:
                I=field[int(y),int(x)]
                if I<=0: continue
                d=min(dmax,pitch*math.sqrt(I)*1.05)
                if d<dmin: continue
                cv2.circle(out,(int(round(x)),int(round(y))),int(round(d/2)),1,-1)
    return out.astype(bool)
def rays_field(H_,W_,cx,cy,r0,r1,n=12,width=0.55,phase=0.0):
    yy,xx=np.mgrid[0:H_,0:W_].astype(np.float32); th=np.arctan2(yy-cy,xx-cx)+phase; r=np.hypot(xx-cx,yy-cy)
    prof=np.clip((np.cos(n*th)-(1-2*width))/(2*width),0,1)      # tapered ray profile (soft sides via dot size, not opacity)
    fade=np.clip(1-(r-r0)/max(1,(r1-r0)),0,1)**1.6
    return (prof*fade).astype(np.float32)
# ---------------------------------------------------------------- back
def fit_cap(parts,width,cmax):
    return min(U.width_cap(parts,width),cmax)
def lineset(P,parts,cap,y,role_override=None,front=False):
    ms,tw=line_of(parts,cap,gap=int(cap*0.28)); x=(W-tw)//2; Zs=[]
    for (m,inf),r in ms:
        Z=place(m,x,y-inf['flat_top']); P.append(Plane(Z,Z,role_override or r)); x+=m.shape[1]+int(cap*0.28); Zs.append(Z)
    return Zs
def _ln(e,default):        # lead/pre/tail entry: parts list, or (parts, cap)
    return (e[0],e[1]) if isinstance(e,tuple) else (e,default)
T,T2,A_,=('text','text2','accent')
SPECS3={   # wording identical to v2 (unified.SPECS); only the hierarchy changed (one solid heavy word at the bottom)
 6: dict(lead=[[('JESUS',T)]],lead_cap=520,heavy=[('SAVES',A_)]),
 7: dict(lead=[[('SAINT',A_)]],heavy=[('CHARBEL',T)]),
 8: dict(lead=[[('PRAY',T)]],lead_cap=520,heavy=[('FOR US',A_)]),
 9: dict(lead=[[('AVE',A_)]],lead_cap=420,heavy=[('MARIA',T)]),
 10:dict(lead=[[('IRON',T)]],lead_cap=420,pre=[[('SHARPENS',A_)]],heavy=[('IRON',T)]),
 11:dict(lead=[[('IRON SHARPENS IRON',T)],([('AS ONE',T2)],180)],heavy=[('FRIEND',T)],tail=[[('SHARPENS',T),('ANOTHER',A_)]],tail_cap=300,head='PROVERBS 27:17'),
 12:dict(lead=[([('BY HIS',T2)],180),[('WOUNDS',T)]],pre=[[('WE ARE',T2)]],heavy=[('HEALED',A_)]),
 13:dict(lead=[([('WITH HIS',T2)],180),[('STRIPES',A_)]],pre=[[('WE ARE',T2)]],heavy=[('HEALED',T)]),
 14:dict(lead=[[('IT IS','accent')]],lead_cap=330,heavy=[('FINISHED','text')],tail=[[('HE BOWED HIS HEAD','text2')],[('AND GAVE UP HIS SPIRIT','text2')]],
         tail_cap=185,window='cross',head='JOHN 19:30'),
 15:dict(lead=[[('IT IS',T),('FINISHED',A_)],([('JOHN 19:30',T2)],120)],lead_cap=300,pre=[[('HE IS',T2)]],heavy=[('RISEN',T)]),
 16:dict(lead=[],heavy=None,arch_hmax=2850),
 17:dict(lead=[],heavy=[('CRUX',T)],heavy_max=760,tail=[[(LAT[0][0],T)],[(LAT[1][0],T)],[(LAT[2][0],T),(LAT[2][1],A_),(LAT[2][2],T)]],tail_cap=150,
         head='THE PRAYER OF THE MEDAL OF SAINT BENEDICT',left=ENG),
}
def back3(n,dark):
    S=SPECS3[n]
    P,lt=frame(n,left_lines=S.get('left',CREDIT[n]),head=S.get('head')); TOP=D.TOP
    y=TOP+TOPPAD; leads=[]
    for e in S['lead']:
        parts,cm=_ln(e,S.get('lead_cap',330)); c=fit_cap(parts,W-2*M,cm); leads.append((parts,c,y)); y+=c+GAP
    at=y+10+RING[0]+RING[1]
    # bottom chain (label strip -> tail -> heavy -> pre), arch foot tucks behind the lowest-but-one block
    tails=S.get('tail',[]); tc=min([S.get('tail_cap',185)]+[U.width_cap(t,W-2*M) for t in tails])
    th=len(tails)*tc+(len(tails)-1)*60 if tails else 0
    ytail=lt-GAP_L-th
    if S['heavy']:
        hc=fit_cap(S['heavy'],W-2*M,S.get('heavy_max',1000)); yh=(ytail-100 if tails else lt-GAP_L)-hc
    else: hc=0; yh=lt-GAP_L
    pres=[]; yp=yh
    for e in reversed(S.get('pre',[])):
        parts,cm=_ln(e,S.get('pre_cap',300)); c=fit_cap(parts,W-2*M,cm); yp-=70+c; pres.insert(0,(parts,c,yp))
    blk=pres[0][1] if pres else hc
    ov=int(0.20*blk) if blk else -60; ab=yp+ov; AH=ab-at
    if AH>S.get('arch_hmax',99999): AH=S['arch_hmax']; at=ab-AH     # source resolution limit: keep the foot low, drop the top
    AW=min(int(0.80*AH),W-2*M-400); x=(W-AW)//2
    # rays (behind everything), centred on the arch's head circle
    nr=S.get('rays',16); cy=at+AW//2; field=rays_field(H,W,W//2,cy,r0=AW*0.45,r1=AW*1.25,n=nr,width=0.42,phase=math.pi/nr)
    field[:TOP+TOPPAD-40]=0; field[yp-90:]=0
    Rm=halftone(field); P.insert(2,Plane(Rm,Rm,'rays',key=False))
    # arch hero + ring
    m,win,s=U.arch_hero(n,AW,AH,dark) if S.get('window')!='cross' else _cross_hero(n,AW,AH,dark)
    arch=win_arch(AH,AW); padA=np.pad(arch,100)
    ring=dil(padA,RING[0]+RING[1])&~dil(padA,RING[0]); 
    if blk: ring[100+AH-2:]=False   # open foot: the heavy word carries the base
    Zr=place(ring,x-100,at-100); Zs=place(dil(padA,RING[0]+RING[1]),x-100,at-100)
    P.append(Plane(place(m,x,at),Zs,'hero',open_=False)); P.append(Plane(Zr,Zr,'text',open_=False))
    # heavy word in front of the arch foot (bottom weight), then lead + tail
    if S['heavy']: lineset(P,S['heavy'],hc,yh)
    for parts,c,yy in pres: lineset(P,parts,c,yy)
    for parts,c,yy in leads: lineset(P,parts,c,yy)
    yy=ytail
    for parts in tails: lineset(P,parts,tc,yy); yy+=tc+60
    SPEC.setdefault(n,{}).update(v3=dict(arch_in=(round(AW/300,2),round(AH/300,2)),arch_top_in=round(at/300,2),arch_centre_in=round((at+AH/2)/300,2),
        heavy_cap_in=round(hc/300,2),hero_scale=round(s,3)))
    res=compose(P)
    if 'rays' in res:      # clear ray stubs around the lead lines (no orphan dot clusters between letters)
        lead=np.zeros((H,W),bool)
        for k,v in res.items():
            if k!='rays': lead[TOP:at-10]|=v[TOP:at-10]
        ys,xs=np.nonzero(lead)
        if len(ys): res['rays'][max(0,ys.min()-110):ys.max()+110,max(0,xs.min()-140):xs.max()+140]=False
        k,lab,st,_=cv2.connectedComponentsWithStats(res['rays'].astype(np.uint8),8)   # drop dot fragments clipped by keylines (< 6 px dot)
        res['rays']=np.isin(lab,np.nonzero(st[:,4]>=int(np.pi*9)+1)[0][1:]) if k>1 else res['rays']
    return res
def _cross_hero(n,AW,AH,dark):
    ink,s=U.cover(n,AW,AH); win,info=U.latin_cross(AH,AW); SPEC.setdefault(n,{}).update(info)
    m,_=hero_masks(ink,win,dark); return m,win,s
