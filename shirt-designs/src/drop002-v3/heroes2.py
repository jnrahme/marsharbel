# DROP 002 hero sources: crop (native px), window shape, Otsu factor. See ../SOURCES.md.
import numpy as np, cv2
from d2lib import *
F=REFS
HEROES={
 6: dict(src=f'{R}/refs/peaceful/A_Wierix_Salvator-Mundi_RP-P-OB-66.885_Rijksmuseum_CC0.jpg', crop=(160,260,2830,3760), shape='lancet'),
 7: dict(src=f'{F}/Fenn_Cedar-of-Lebanon_PicturesquePalestine-v2-1881_IA-picturesquepales02wils_leaf0272.jpg', crop=(330,620,2640,3190), shape='sil', close=14),
 8: dict(src=f'{F}/Albrecht_Dürer_-_Praying_Hands,_1508_-_Google_Art_Project.jpg', crop=(160,780,2330,3600), shape='heighten', hl=1.08, lo=0.72),
 9: dict(src=f'{F}/Albrecht_Dürer,_The_Madonna_on_the_Crescent,_1510-1511,_NGA_6746.jpg', crop=(90,300,3290,3500), shape='circle'),
 10:dict(src=f'{F}/Albrecht_Dürer,_Saint_George_Standing,_c._1507-1508,_NGA_6613.jpg', crop=(60,40,2500,3960), shape='shield'),
 11:dict(src=f'{F}/Afscheid_van_David_en_Jonathan,_RP-P-OB-45.859.jpg', crop=(1900,700,4700,3500), shape='octagon'),
 12:dict(src=f'{F}/Albrecht_Dürer,_The_Man_of_Sorrows_with_Arms_Outstretched,_c._1500,_NGA_6596.jpg', crop=(40,40,2370,3900), shape='arch'),
 13:dict(src=f'{F}/Albrecht_Dürer,_The_Flagellation,_1512,_NGA_6623.jpg', crop=(70,520,2460,3900), shape='plate'),
 14:dict(src=f'{F}/Albrecht_Dürer,_The_Crucifixion,_c._1497-1498,_NGA_6739.jpg', crop=(130,60,2770,2300), shape='cross'),
 15:dict(src=f'{F}/Albrecht_Dürer,_The_Resurrection,_1510,_NGA_6743.jpg', crop=(160,20,2760,2620), shape='circle'),
 16:dict(src=f'{F}/Albrecht_Dürer,_The_Sudarium_Held_by_Two_Angels,_1513,_NGA_6638.jpg', crop=(700,50,3300,2000), shape='plate_r'),
 17:dict(src=f'{F}/bailliu_benedictus_RP-P-BI-504.jpg', crop=(330,850,3330,5800), shape='arch'),
}
_cache={}
def src(n):
    if n not in _cache: h=HEROES[n]; _cache[n]=Src(h['src'],h['crop'],k=h.get('k',1.0))
    return _cache[n]
def shape_mask(shape,h,w):
    if shape in ('plate',): return win_rect(h,w)
    if shape=='plate_r': return win_rect(h,w,r=int(0.08*min(h,w)))
    if shape=='arch': return win_arch(h,w)
    if shape=='circle': return win_circle(min(h,w))[:h,:w] if h==w else win_circle(min(h,w))
    if shape=='lancet':
        m=np.zeros((h,w),np.uint8); r=int(w*0.95); top=int(r*np.sqrt(1-((r-w/2)/r)**2)) if r>w/2 else w//2
        yy,xx=np.mgrid[0:h,0:w]
        a=np.hypot(xx-(w-r),yy-top)<=r; b=np.hypot(xx-(r-1),yy-top)<=r
        return ((a&b)|(yy>=top))
    if shape=='shield':
        yy,xx=np.mgrid[0:h,0:w].astype(np.float32); y0=0.58*h; cx=(w-1)/2
        t=np.clip((yy-y0)/(h-y0),0,1); half=(w/2)*np.sqrt(np.clip(1-t**2,0,1))
        return np.abs(xx-cx)<=np.where(yy<y0,w/2,half)
    if shape=='octagon':
        c=int(0.29*min(h,w)); yy,xx=np.mgrid[0:h,0:w]
        return (xx+yy>=c)&((w-1-xx)+yy>=c)&(xx+(h-1-yy)>=c)&((w-1-xx)+(h-1-yy)>=c)
    if shape=='cross':
        return win_cross(h,w,bar=int(0.36*w),arm_y=int(0.07*h),arm_h=int(0.36*h))
    raise ValueError(shape)
def hero(n,box_w,box_h,dark=True):
    """fit the crop into box (no >1.35x), return (print_mask, silhouette, scale)"""
    S=src(n); h0,w0=S.shape; s=min(box_w/w0,box_h/h0,1.35); ink=S.ink(s); h,w=ink.shape
    shp=HEROES[n]['shape']
    if shp=='circle':
        d=min(h,w); y0=(h-d)//2; x0=(w-d)//2; ink=ink[y0:y0+d,x0:x0+d]; h,w=ink.shape
    if shp=='heighten':
        # white-heightened brush drawing on a mid-tone ground (Durer, Praying Hands). On DARK garments the white heightening
        # prints cream exactly as drawn (light on a mid-dark ground: not a photo negative); dark lines + ground = garment.
        # On LIGHT garments the dark ink lines print. Normalised by a broad median of the ground (not the paper max).
        hh=HEROES[n]; g=cv2.imread(hh['src'],0).astype(np.float32); x0,y0,x1,y1=hh['crop']; g=g[y0:y1,x0:x1]
        bg=cv2.GaussianBlur(cv2.medianBlur(cv2.resize(g,None,fx=0.125,fy=0.125).astype(np.uint8),21).astype(np.float32),(0,0),6)
        r=g/np.maximum(cv2.resize(bg,(g.shape[1],g.shape[0])),1)
        rr=cv2.resize(r,(w,h),interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_LANCZOS4)
        dk=rr<hh.get('lo',0.72); env=cv2.morphologyEx(dk.astype(np.uint8),cv2.MORPH_CLOSE,disk(int(48*s))).astype(bool)
        pad=np.pad(env,1).astype(np.uint8); cv2.floodFill(pad,None,(0,0),2); env=pad[1:-1,1:-1]!=2
        nn,lab,st,_=cv2.connectedComponentsWithStats(env.astype(np.uint8),8); env=lab==(1+np.argmax(st[1:,4])); env=dil(env,int(10*s))
        def clean(m,a):
            nn,lab,st,_=cv2.connectedComponentsWithStats(m.astype(np.uint8),8); kill=np.zeros(nn,bool); kill[1:]=st[1:,4]<a; return m&~kill[lab]
        if dark: return dtg_dark(clean((rr>hh.get('hl',1.18))&env,int(40*s*s))),env,s
        # light garments: ink panel (arch) with the white heightening knocked out, i.e. the drawing as made on its toned ground
        win=win_arch(h,w); return dtg_light(win&~clean(rr>hh.get('hl',1.18),int(40*s*s))),win,s
    if shp=='sil':
        base=ink.copy()
        if HEROES[n].get('hl'):
            uu=cv2.resize(S.u,(w,h),interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_LANCZOS4); base|=uu>HEROES[n]['hl']
            base=cv2.morphologyEx(base.astype(np.uint8),cv2.MORPH_OPEN,disk(3)).astype(bool)
        win=envelope(base,close=HEROES[n].get('close',30),erode=4)
        nn,lab,st,_=cv2.connectedComponentsWithStats(win.astype(np.uint8),8)
        if nn>2: win=lab==(1+np.argmax(st[1:,4]))
        if dark: m=dtg_dark(win&~dil(ink,1))
        else: m=dtg_light(ink&win)
        return m,win,s
    win=shape_mask(shp,h,w)
    m,_=hero_masks(ink,win,dark); return m,win,s
