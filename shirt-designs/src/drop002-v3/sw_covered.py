# Streetwear direction (Nov 28, 2026): COVERED BY HIS BLOOD rebuilt for Printful's real DTG back area (12x16 in).
# Reuses the UG2 engine (cross window, hatched word, engraving). No label strip: verse sits in the lower art block.
# Run from /workspace/marsharbel-designer/build with PYTHONPATH=undergold-set-2026-11-25/src
import sys, os, json, numpy as np, cv2
sys.path.insert(0,'/workspace/marsharbel-designer/undergold-set-2026-11-25/src')
import build_ug2 as U
from build_ug2 import *
import ug
from build_backs import shoulder_marks
import v5
SW='/workspace/marsharbel-designer/drop002-2026-11-26/preview/streetwear-direction'
HH=4800; ug.H=4800
CAP_V=76; CAP_R=66
def line(txt,cap,path=None,track=0.10,var=b'Medium'):
    if path is None: return small(txt,cap=cap,track_em=track)
    return small(txt,cap=cap,path=path,track_em=track)
def block(lines,gaps,align='c',width=None):
    """stack (mask,info) lines by ink boxes; returns mask"""
    wd=width or max(a.shape[1] for a,i in lines); hh=sum(a.shape[0] for a,i in lines)+sum(gaps)
    B=np.zeros((hh,wd),bool); y=0
    for k,(a,i) in enumerate(lines):
        x=(wd-a.shape[1])//2 if align=='c' else 0; put(B,a,x,y); y+=a.shape[0]+(gaps[k] if k<len(gaps) else 0)
    return B
OLD='/workspace/marsharbel-designer/undergold-set-2026-11-25/print_ug2/covered-by-his-blood_UG2_back_black-tee_PICK-P2-aged-gold_GOLD+CREAM+RED_3600x4800_12.00x16.00in_300dpi.png'
def old_hero():
    """The engraving data behind the cross window was lost with the old build dir, so lift the cream hero ink out of the approved UG2 back."""
    from PIL import Image
    a=np.array(Image.open(OLD)); cream=(a[...,3]>0)&(np.abs(a[...,:3].astype(int)-np.array([0xF2,0xEA,0xD8])).sum(2)<6)
    lab=U.label_strip([['REDEEMED WITH THE PRECIOUS','BLOOD OF CHRIST, A LAMB WITHOUT','BLEMISH OR DEFECT.']],'1 PETER 1:18\u201319 NIV',None); lt=HH-lab.shape[0]
    SH=440; cov,c2=word('COVERED',width=W-2*M); cap=c2['cap']; top=lt-GAP_L-SH-GAP_W-cap; ov=int(0.27*cap); ch=top+ov-TOP; b=min(int(ch/2.3),int((W-2*M)/v5.SPAN))
    X,S,ci,cw=cross_planes(b,ch,(W-int(round(v5.SPAN*b)))//2,TOP,True)
    ys,xs=np.where(S); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    ink=cream[y0:y1,x0:x1]&S[y0:y1,x0:x1]; return ink,S[y0:y1,x0:x1]
_OH=None
def cross_planes_old(b,ch,cx,top,dark):
    global _OH
    X,S,ci,cw=cross_planes(b,ch,cx,top,dark)
    if _OH is None: _OH=old_hero()
    ink,win=_OH; ys,xs=np.where(S); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    r=cv2.resize(ink.astype(np.float32),(x1-x0,y1-y0),interpolation=cv2.INTER_AREA)>=0.5
    r=cv2.morphologyEx(r.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8)).astype(bool)
    X2=np.zeros((HH,W),bool); X2[y0:y1,x0:x1]=r&S[y0:y1,x0:x1]; return X2,S,ci,cw
def covered_back(dark=True,top=170,gap_w=110,gap_s=100):
    P=[]; sm=shoulder_marks('02'); A=place(sm,0,0); P.append(Plane(A,A,'text2'))
    verse=block([line(t,CAP_V) for t in ('REDEEMED WITH THE PRECIOUS','BLOOD OF CHRIST, A LAMB WITHOUT','BLEMISH OR DEFECT.')],[46,46])
    ref=line('1 PETER 1:18\u201319 NIV',CAP_R,path=ANTON,track=0.22)[0]
    brand=block([line('MARSHARBEL',CAP_R,path=ANTON,track=0.22),line('ANNAYA, LEBANON',CAP_R),line('DROP 001',CAP_R)],[0,0]) if False else None
    bl=[line('MARSHARBEL',CAP_R,path=ANTON,track=0.22)[0],line('\u00b7',CAP_R)[0],line('ANNAYA, LEBANON',CAP_R)[0],line('\u00b7',CAP_R)[0],line('DROP 001',CAP_R)[0]]
    sp=70; bw=sum(m.shape[1] for m in bl)+sp*(len(bl)-1); brand=np.zeros((max(m.shape[0] for m in bl),bw),bool); x=0
    for m in bl: put(brand,m,x,(brand.shape[0]-m.shape[0])//2); x+=m.shape[1]+sp
    y_brand=HH-brand.shape[0]; y_ref=y_brand-120-ref.shape[0]; y_verse=y_ref-70-verse.shape[0]
    SH=400; cov,c2=word('COVERED',width=W-2*M); cap=c2['cap']
    y_byhis=y_verse-gap_s-SH; top_c=y_byhis-gap_w-cap; ov=int(0.27*cap); ch=top_c+ov-top
    b=min(int(ch/2.3),int((W-2*M)/v5.SPAN)); X,S,ci,cw=cross_planes_old(b,ch,(W-int(round(v5.SPAN*b)))//2,top,dark)
    C=place(cov,M-int(c2['hangL']),top_c-c2['flat_top']); P.append(Plane(hatched(C),C,'bg')); P.append(Plane(X,S,'hero',open_=False))
    for m,i,x,r in text_line([('BY HIS','text'),('BLOOD','accent')],SH): Z=place(m,x,y_byhis-i['flat_top']); P.append(Plane(Z,Z,r))
    for m,y in ((verse,y_verse),(ref,y_ref),(brand,y_brand)): Z=place(m,(W-m.shape[1])//2,y); P.append(Plane(Z,Z,'text2'))
    SPEC=dict(cross_w_in=round(cw/300,2),cross_h_in=round(ch/300,2),covered_cap_in=round(cap/300,2),byhis_cap_in=SH/300,top_in=top/300,covered_top_in=round(top_c/300,2),verse_top_in=round(y_verse/300,2))
    return compose(P),SPEC
PAL={  # flat inks, <=4 per file; binary alpha
 'vintage-black': dict(tee=(0x36,0x35,0x33),bg=(0xB0,0x8A,0x4F),hero=CR if 'CR' in dir() else (0xF2,0xEA,0xD8),text=(0xF2,0xEA,0xD8),accent=RED,text2=(0xD8,0xC0,0x8C)),
 'maroon-tonal':  dict(tee=(0x62,0x19,0x26),bg=(0xB8,0x5A,0x66),hero=(0xE8,0xDC,0xC2),text=(0xE8,0xDC,0xC2),accent=(0xC2,0x9A,0x55),text2=(0xE8,0xDC,0xC2)),
 'light':         dict(tee=(0xFF,0xF9,0xF2),bg=(0x8A,0x6A,0x3A),hero=INK,text=INK,accent=RED,text2=(0x6E,0x6E,0x6A)),
}
def save_roles(res,pal,path,order=('bg','hero','text','text2','accent')):
    rgb=np.zeros(next(iter(res.values())).shape+(3,),np.uint8); A=np.zeros(rgb.shape[:2],bool); used=[]
    for r in order:
        if r in res and res[r].any(): rgb[res[r]]=pal[r]; A|=res[r]; used.append(pal[r])
    im=Image.fromarray(np.dstack([rgb,np.where(A,255,0).astype(np.uint8)]),'RGBA'); im.save(path,dpi=(300,300)); return len(set(used))
if __name__=='__main__' and len(sys.argv)==1:
    os.makedirs(f'{SW}/covered-by-his-blood/print',exist_ok=True)
    out={}
    for dark in (True,False):
        res,spec=covered_back(dark); np.savez_compressed(f'/tmp/cov_sw_{"dark" if dark else "light"}.npz',**res)
        pal=PAL['vintage-black'] if dark else PAL['light']
        n=save_roles(res,pal,f'{SW}/covered-by-his-blood/print/covered-by-his-blood_SW1_back_{"vintage-black" if dark else "light"}_3600x4800_12.00x16.00in_300dpi.png'); print(dark,n,spec)

# ---------------------------------------------------------------- front: two small elements in ONE transparent file (single front print)
FW,FH=3600,4800           # 12 x 16 in file (assumed front area; Printful File guidelines not publicly readable)
def covered_front(dark,back_res,y_off=1250,detail=(1050,1200),centre=(1500,1100)):
    hero=back_res['hero']; cw_,ch_=detail; x0=centre[0]-cw_//2; y0=centre[1]-ch_//2
    det=hero[y0:y0+ch_,x0:x0+cw_].copy()
    # a garment-coloured keyline is implicit: file is transparent; frame the crop with a 0.06 in rule so it reads as a deliberate window
    fr=np.zeros_like(det); t=18; fr[:t]=1; fr[-t:]=1; fr[:,:t]=1; fr[:,-t:]=1
    gap=40; big=np.zeros((ch_+2*(t+gap),cw_+2*(t+gap)),bool); big[t+gap:t+gap+ch_,t+gap:t+gap+cw_]=det
    ring=np.zeros_like(big); ring[:t]=1; ring[-t:]=1; ring[:,:t]=1; ring[:,-t:]=1
    detail_mask=big|ring
    out={k:np.zeros((FH,FW),bool) for k in ('hero','bg','text','accent','text2')}
    dx=FW//2+1160-detail_mask.shape[1]//2; put(out['hero'],detail_mask,dx,y_off)
    # left column: stacked wordmark, top-aligned with the detail window
    colw=960; lx=FW//2-1160-colw//2
    cov,ci=word('COVERED',width=colw); a,ai=word('BY HIS',width=int(colw*0.62)); bl,bi=word('BLOOD',width=int(colw*0.62))
    y=y_off; put(out['bg'],cov,lx,y); y+=cov.shape[0]+70
    # BY HIS / BLOOD side by side keeps the stack short
    h2=max(a.shape[0],bl.shape[0]); tot=a.shape[1]+60+bl.shape[1]; sx=lx+(colw-tot)//2
    put(out['text'],a,sx,y+(h2-a.shape[0])//2); put(out['accent'],bl,sx+a.shape[1]+60,y+(h2-bl.shape[0])//2); y+=h2+110
    n,_=small('02 / 03',cap=CAP_R,path=ANTON,track_em=0.25); put(out['text2'],n,lx+(colw-n.shape[1])//2,y)
    return out
def sleeve_mark(txt,width):
    a,i=word(txt,width=width); return {'text':a}
def build_fronts():
    res=dict(np.load('/tmp/cov_sw_dark.npz')); F=covered_front(True,res)
    pal=PAL['vintage-black']; fp=f'{SW}/covered-by-his-blood/print/covered-by-his-blood_SW1_front-two-element_vintage-black_3600x4800_12.00x16.00in_300dpi.png'
    save_roles(F,pal,fp)
    lt=dict(np.load('/tmp/cov_sw_light.npz')); FL=covered_front(False,lt)
    save_roles(FL,PAL['light'],fp.replace('vintage-black','light')); save_roles(F,PAL['maroon-tonal'],fp.replace('vintage-black','maroon-tonal'))
    save_roles(dict(np.load('/tmp/cov_sw_dark.npz')),PAL['maroon-tonal'],fp.replace('front-two-element_vintage-black_3600x4800','back_maroon-tonal_3600x4800'))
    for nm,t,w in (('left','MMXXVI',520),('right','02 / 03',470)):
        m=sleeve_mark(t,w)
        for dk,pl,tag in ((True,PAL['vintage-black'],'vintage-black'),(False,PAL['light'],'light')):
            mm={'text':m['text']}; ink=(0xF2,0xEA,0xD8) if dk else (0x11,0x11,0x11)
            a=m['text']; im=np.zeros(a.shape+(4,),np.uint8); im[a]=ink+(255,); Image.fromarray(im,'RGBA').save(f'{SW}/covered-by-his-blood/print/marsharbel_SW1_sleeve-{nm}_{tag}_{a.shape[1]}x{a.shape[0]}_{a.shape[1]/300:.2f}x{a.shape[0]/300:.2f}in_300dpi.png',dpi=(300,300))
if __name__=='__main__' and len(sys.argv)>1 and sys.argv[1]=='fronts': build_fronts()
