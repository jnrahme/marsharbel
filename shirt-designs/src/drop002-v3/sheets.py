import glob, os, sys
from mock import *
from fronts import SLUG, BLANK, BLANK_NAME, FRONT
from palettes import PALNAME
D2='/workspace/marsharbel-designer/drop002-2026-11-26'; PO=f'{D2}/print'; PV=f'{D2}/preview'; os.makedirs(PV,exist_ok=True)
CONCEPT={}
import json
try: CONCEPT=json.load(open(f'{D2}/work/concepts.json'))
except Exception: pass
def g(p): r=glob.glob(f'{PO}/{p}'); assert len(r)==1,(p,r); return r[0]
def files(n):
    s=f'{n:02d}_{SLUG[n]}_D2_{BLANK[n]}'
    return dict(back=g(f'{s}_back_black-garment_*'),back_l=g(f'{s}_back_light-garment_*'),front=g(f'{s}_front-left-chest_black-garment_*'),
                front_l=g(f'{s}_front-left-chest_light-garment_*'),sl=g(f'{s}_sleeve-left_black-garment_*'),sr=g(f'{s}_sleeve-right_black-garment_*'))
PPI=30
def column(n):
    f=files(n); k=BLANK[n]
    fr=render(PPI,k,'front',BLACK,f['front'],(f['sl'],f['sr'])); bk=render(PPI,k,'back',BLACK,f['back'])
    lb=render(14,k,'back',LIGHT,f['back_l'],notes=False)
    return fr,bk,lb
def sheet(ns,name,title):
    cols=[column(n) for n in ns]; cw=max(max(c[0].width,c[1].width) for c in cols)+30
    head=170; ch=max(c[0].height for c in cols); bh=max(c[1].height for c in cols); lh=max(c[2].height for c in cols)
    Hs=head+60+ch+60+bh+80+lh+40
    S=Image.new('RGB',(cw*len(ns),Hs),BG); d=ImageDraw.Draw(S)
    d.text((30,20),title,font=F(70,AN),fill=(20,20,22))
    d.text((30,110),'v2 UNIFIED ARCH SYSTEM · TRUE SCALE, size M (30 px = 1 in) · backs 12 x 16 in, fronts 4.5 in left chest, sleeve marks · black garment; light-garment back below at reduced scale · concept files, nothing uploaded or ordered',font=F(24),fill=(60,60,64))
    for i,(n,(fr,bk,lb)) in enumerate(zip(ns,cols)):
        x=i*cw
        d.text((x+20,head+10),f'{n:02d}  {SLUG[n].replace("-"," ").upper()}',font=F(40,AN),fill=(20,20,22))
        d.text((x+20,head+60-6),f'{BLANK_NAME[BLANK[n]]} · {PALNAME[n]}',font=F(22),fill=(70,70,74))
        y=head+60+20; S.paste(fr,(x+(cw-fr.width)//2,y)); d.text((x+20,y+fr.height-30),'FRONT',font=F(24),fill=(40,40,44))
        y+=ch+40; S.paste(bk,(x+(cw-bk.width)//2,y)); d.text((x+20,y+bk.height-30),'BACK',font=F(24),fill=(40,40,44))
        y+=bh+40; S.paste(lb,(x+(cw-lb.width)//2,y)); d.text((x+20,y+10),'light garment (reduced)',font=F(20),fill=(40,40,44))
    S.save(f'{PV}/{name}',optimize=True); print(name,S.size)
if __name__=='__main__':
    which=sys.argv[1:] or ['a','b','c']
    if 'a' in which: sheet([6,7,8,9],'DROP002_SHEET_06-09_front-back_true-scale_M.png','DROP 002 · 06–09 · FRONT + BACK')
    if 'b' in which: sheet([10,11,12,13],'DROP002_SHEET_10-13_front-back_true-scale_M.png','DROP 002 · 10–13 · FRONT + BACK')
    if 'c' in which: sheet([14,15,16,17],'DROP002_SHEET_14-17_front-back_true-scale_M.png','DROP 002 · 14–17 · FRONT + BACK')

def single(n):
    fr,bk,lb=column(n); W_=fr.width+bk.width+lb.width+120; H_=max(fr.height,bk.height)+200
    S=Image.new('RGB',(W_,H_),BG); d=ImageDraw.Draw(S)
    d.text((30,20),f'{n:02d}  {SLUG[n].replace("-"," ").upper()}',font=F(64,AN),fill=(20,20,22))
    d.text((30,100),f'{BLANK_NAME[BLANK[n]]} · {PALNAME[n]} · true scale size M (30 px = 1 in) · front | back | light-garment back (reduced)',font=F(24),fill=(60,60,64))
    S.paste(fr,(30,170)); S.paste(bk,(60+fr.width,170)); S.paste(lb,(90+fr.width+bk.width,170+bk.height-lb.height))
    p=f'{PV}/DROP002_{n:02d}_{SLUG[n]}_front-back_true-scale_M.png'; S.save(p,optimize=True); print(os.path.basename(p),S.size)
def contact():
    ns=list(range(6,18)); tiles=[]
    for n in ns:
        f=files(n); k=BLANK[n]
        fr=render(12,k,'front',BLACK,f['front'],(f['sl'],f['sr']),notes=False); bk=render(12,k,'back',BLACK,f['back'],notes=False)
        tiles.append((n,fr,bk))
    tw=max(t[1].width+t[2].width for t in tiles)+50; th=max(max(t[1].height,t[2].height) for t in tiles)+90
    cols=6; S=Image.new('RGB',(tw*cols+40,140+th*2),BG); d=ImageDraw.Draw(S)
    d.text((30,20),'DROP 002 · 06–17 · CONTACT SHEET · v2 unified arch system',font=F(64,AN),fill=(20,20,22))
    d.text((30,96),'front + back per number, black garment, true relative scale size M (12 px = 1 in) · concept files, nothing uploaded or ordered',font=F(22),fill=(60,60,64))
    for i,(n,fr,bk) in enumerate(tiles):
        x=20+(i%cols)*tw; y=140+(i//cols)*th
        d.text((x+10,y),f'{n:02d}  {SLUG[n].replace("-"," ").upper()}',font=F(34,AN),fill=(20,20,22))
        d.text((x+10,y+42),BLANK_NAME[BLANK[n]],font=F(18),fill=(70,70,74))
        S.paste(fr,(x,y+80)); S.paste(bk,(x+fr.width+20,y+80))
    S.save(f'{PV}/DROP002_CONTACT_06-17_front-back.png',optimize=True); print('contact',S.size)
if __name__=='__main__' and 'single' in sys.argv:
    for n in range(6,18): single(n)
if __name__=='__main__' and 'contact' in sys.argv: contact()
