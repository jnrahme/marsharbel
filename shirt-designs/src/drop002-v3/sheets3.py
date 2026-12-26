import glob, os, sys
from PIL import Image, ImageDraw
import mock as MK, save3 as S3
from fronts import SLUG, BLANK, BLANK_NAME
import palettes3 as P3
PR=S3.PR; PV=S3.PV
def g(p): r=glob.glob(f'{PR}/{p}'); assert len(r)==1,(p,r); return r[0]
def files(n):
    s=f'{n:02d}_{SLUG[n]}_D2v3_{BLANK[n]}'; out={'back':{},'front':{}}
    for dark,gn in ((True,'black-garment'),(False,'light-garment')):
        out['back'][dark]=g(f'{s}_back_{gn}_*')
        for lay in ('A','B'):
            for grp,tag in (('L','L-5XL'),('XSM','XS-M'),('ALL','all-sizes')):
                r=glob.glob(f'{PR}/{s}_front-two-sided-{lay}_{tag}_*_{gn}_*')
                if r: out['front'][(dark,lay,grp)]=r[0]
    return out
def sheet(ns,name,title,lay='A'):
    rows=[]
    for n in ns:
        f=files(n); b=S3.mock(n,f,lay,True,ppi=30); w=S3.mock(n,f,lay,False,ppi=15); rows.append((n,b,w))
    Wd=max(b.width+w.width for _,b,w in rows)+60; Hd=180+sum(b.height+70 for _,b,_ in rows)
    S=Image.new('RGB',(Wd,Hd),MK.BG); d=ImageDraw.Draw(S)
    d.text((30,20),title,font=MK.F(70,MK.AN),fill=(20,20,22))
    d.text((30,110),f'v3 · OPTION {lay} fronts (two-sided chest) + bottom-weighted 12x16 backs · TRUE SCALE size M (30 px = 1 in) · white-garment version at half scale · MOCKUPS FOR APPROVAL, nothing uploaded or ordered',font=MK.F(24),fill=(60,60,64))
    y=180
    for n,b,w in rows:
        d.text((30,y),f'{n:02d}  {SLUG[n].replace("-"," ").upper()} · {BLANK_NAME[BLANK[n]]} · {P3.PALNAME[n]}',font=MK.F(36,MK.AN),fill=(20,20,22))
        S.paste(b,(20,y+50)); S.paste(w,(40+b.width,y+50+b.height-w.height)); y+=b.height+70
    S.save(f'{PV}/{name}',optimize=True); print(name,S.size)
def contact(lay='A'):
    tiles=[(n,S3.mock(n,files(n),lay,True,ppi=12)) for n in range(6,18)]
    tw=max(t.width for _,t in tiles)+20; th=max(t.height for _,t in tiles)+50; cols=3
    S=Image.new('RGB',(tw*cols+40,150+th*4),MK.BG); d=ImageDraw.Draw(S)
    d.text((30,20),'DROP 002 v3 · 06–17 · CONTACT SHEET · bottom-weighted backs + two-sided fronts (option A)',font=MK.F(56,MK.AN),fill=(20,20,22))
    d.text((30,96),'black garment, true relative scale size M (12 px = 1 in) · mockups for approval, nothing uploaded or ordered',font=MK.F(22),fill=(60,60,64))
    for i,(n,t) in enumerate(tiles):
        x=20+(i%cols)*tw; y=150+(i//cols)*th; d.text((x,y),f'{n:02d} {SLUG[n].upper()}',font=MK.F(26,MK.AN),fill=(20,20,22)); S.paste(t,(x,y+36))
    S.save(f'{PV}/DROP002v3_CONTACT_06-17_option-A.png',optimize=True); print('contact',S.size)
if __name__=='__main__':
    sheet([6,7,8,9],'DROP002v3_SHEET_06-09_option-A_front-back_true-scale_M.png','DROP 002 v3 · 06–09 · FRONT + BACK')
    sheet([10,11,12,13],'DROP002v3_SHEET_10-13_option-A_front-back_true-scale_M.png','DROP 002 v3 · 10–13 · FRONT + BACK')
    sheet([14,15,16,17],'DROP002v3_SHEET_14-17_option-A_front-back_true-scale_M.png','DROP 002 v3 · 14–17 · FRONT + BACK')
    contact()
