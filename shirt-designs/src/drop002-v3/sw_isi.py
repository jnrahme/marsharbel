# IT IS FINISHED streetwear options (Nov 28, 2026). Run from /workspace/marsharbel-designer/build with PYTHONPATH=undergold-set-2026-11-25/src
import sys; sys.path.insert(0,'/workspace/marsharbel-designer/drop002-2026-11-26/src')
import numpy as np, cv2
from sw_covered import *
import sw_covered as C
ISI=SW+'/it-is-finished/print'; os.makedirs(ISI,exist_ok=True)
Z=np.load('/tmp/isi_hero.npz'); HINK,HWIN=Z['ink'],Z['win']
def hero_scaled(h):
    s=h/HINK.shape[0]; w=int(HINK.shape[1]*s)
    ink=cv2.resize(HINK.astype(np.float32),(w,h),interpolation=cv2.INTER_AREA)>=0.5
    win=cv2.resize(HWIN.astype(np.float32),(w,h),interpolation=cv2.INTER_AREA)>=0.5
    ink=cv2.morphologyEx(ink.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8)).astype(bool)&win
    return ink,win
def marks():
    S=np.zeros((120,W),bool); a,_=small('MMXXVI',path=ANTON,track_em=0.25); b,_=small('14 / 12',path=ANTON,track_em=0.25)
    put(S,a,M,0); put(S,b,W-M-b.shape[1],0); return S[:max(a.shape[0],b.shape[0])]
def isi_back(hatch=True,ch=2500,it_cap=300,gap=90):
    P=[]; A=place(marks(),0,0); P.append(Plane(A,A,'text2'))
    sub=block([line(t,190) for t in ('HE BOWED HIS HEAD','AND GAVE UP HIS SPIRIT')],[56])
    ref=block([line('JOHN 19:30',CAP_R,path=ANTON,track=0.22),line('WOODCUT AFTER ALBRECHT D\u00dcRER, THE LARGE PASSION, C. 1498',CAP_R)],[44])
    bl=[line('MARSHARBEL',CAP_R,path=ANTON,track=0.22)[0],line('\u00b7',CAP_R)[0],line('ANNAYA, LEBANON',CAP_R)[0],line('\u00b7',CAP_R)[0],line('DROP 002',CAP_R)[0]]
    sp=70; bw=sum(m.shape[1] for m in bl)+sp*(len(bl)-1); brand=np.zeros((max(m.shape[0] for m in bl),bw),bool); x=0
    for m in bl: put(brand,m,x,(brand.shape[0]-m.shape[0])//2); x+=m.shape[1]+sp
    y_brand=HH-brand.shape[0]; y_ref=y_brand-110-ref.shape[0]; y_sub=y_ref-110-sub.shape[0]
    fin,fi=word('FINISHED',width=W-2*M); cap=fi['cap']; y_fin=y_sub-gap-cap
    it,ii=word('IT IS',cap=it_cap); y_it=170
    top=y_it+it.shape[0]+gap; ov=int(0.25*cap); ch=min(ch,y_fin+ov-top)
    ink,win=hero_scaled(ch); cx=(W-win.shape[1])//2
    X=np.zeros((HH,W),bool); S=np.zeros((HH,W),bool); put(X,ink,cx,top); put(S,win,cx,top)
    C_=place(fin,M-int(fi['hangL']),y_fin-fi['flat_top'])
    P.append(Plane(hatched(C_) if hatch else C_,C_,'bg')); P.append(Plane(X,S,'hero',open_=False))
    Zi=place(it,(W-it.shape[1])//2,y_it-ii['flat_top']); P.append(Plane(Zi,Zi,'accent'))
    for m,y,r in ((sub,y_sub,'text'),(ref,y_ref,'text2'),(brand,y_brand,'text2')): Zz=place(m,(W-m.shape[1])//2,y); P.append(Plane(Zz,Zz,r))
    SPEC=dict(cross_h_in=round(ch/300,2),cross_w_in=round(win.shape[1]/300,2),finished_cap_in=round(cap/300,2),it_is_cap_in=round(it.shape[0]/300,2),cross_top_in=round(top/300,2),sub_top_in=round(y_sub/300,2))
    return compose(P),SPEC
def isi_front(back_res,y_off=1250,detail=(1000,1100)):
    hero=back_res['hero']; ys,xs=np.where(hero); cxh=(xs.min()+xs.max())//2; y0=ys.min()+80
    cw_,ch_=detail; x0=cxh-cw_//2; det=hero[y0:y0+ch_,x0:x0+cw_].copy()
    t=18; gap=40; big=np.zeros((ch_+2*(t+gap),cw_+2*(t+gap)),bool); big[t+gap:t+gap+ch_,t+gap:t+gap+cw_]=det
    big[:t]=1; big[-t:]=1; big[:,:t]=1; big[:,-t:]=1
    out={k:np.zeros((FH,FW),bool) for k in ('hero','bg','text','accent','text2')}
    dx=FW//2+1160-big.shape[1]//2; put(out['hero'],big,dx,y_off)
    colw=960; lx=FW//2-1160-colw//2
    it,_=word('IT IS',width=int(colw*0.36)); fin,_=word('FINISHED',width=colw)
    y=y_off; put(out['accent'],it,lx+(colw-it.shape[1])//2,y); y+=it.shape[0]+60; put(out['bg'],fin,lx,y); y+=fin.shape[0]+110
    n,_=small('14 / 12',cap=CAP_R,path=ANTON,track_em=0.25); put(out['text2'],n,lx+(colw-n.shape[1])//2,y); return out
G=(0xB0,0x8A,0x4F); CRM=(0xF2,0xEA,0xD8); PG=(0xD8,0xC0,0x8C); PS=(0xC9,0xC9,0xC4); SV=(0x9A,0x9A,0x96)
PALS={'A_gold-on-black':dict(bg=G,hero=CRM,text=CRM,accent=RED,text2=PG),
      'B_silver-on-black':dict(bg=PS,hero=CRM,text=CRM,accent=RED,text2=SV),
      'C_ink-on-white':dict(bg=(0x8A,0x6A,0x3A),hero=INK,text=INK,accent=RED,text2=(0x6E,0x6E,0x6A))}
if __name__=='__main__':
    D=isi_back(True); L=isi_back(True)  # layout identical; ink roles differ by file
    res,spec=isi_back(True); print(spec); res2,_=isi_back(False)
    # light variant keyline logic differs (dark=False in covered); here hero is cream-lines on dark; for the white tee ink the engraving, window knocked out
    for name,pal in PALS.items():
        r=res2 if name.startswith('B') else res
        n=save_roles(r,pal,f'{ISI}/it-is-finished_SW1_back_{name}_3600x4800_12.00x16.00in_300dpi.png'); fr=isi_front(r)
        save_roles(fr,pal,f'{ISI}/it-is-finished_SW1_front-two-element_{name}_3600x4800_12.00x16.00in_300dpi.png'); print(name,n)
    np.savez_compressed('/tmp/isi_sw_dark.npz',**res)
