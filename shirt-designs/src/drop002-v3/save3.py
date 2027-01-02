# v3 print files + true-scale mockups. Build/preview only: nothing is uploaded anywhere.
import sys, os, json, numpy as np
from PIL import Image, ImageDraw
from v3 import back3, SPEC
from d2lib import *
import palettes3 as P3, front3 as F3, mock as MK
from fronts import SLUG, BLANK, sleeves
PR=f'{D2}/print'; PV=f'{D2}/preview'; os.makedirs(PR,exist_ok=True); os.makedirs(PV,exist_ok=True)
FPAL_D={'text':CREAM,'text2':SILVER,'accent':RED,'hero':CREAM}
def fpal(n,dark): 
    if dark: return dict(FPAL_D,**P3.FRONT_DARK.get(n,{})) if hasattr(P3,'FRONT_DARK') else FPAL_D
    return {'text':INK,'text2':GREY,'accent':RED,'hero':INK}
FRONT_AREA_TOP={'BC3001':1.0,'BC3501':1.0,'M2580':1.0}   # ASSUMED in below collar seam; Printful does not publish it
def build(n,layouts=None):
    layouts=layouts or (('A','B') if n==14 else ('A',))
    b=BLANK[n]; stem=f'{PR}/{n:02d}_{SLUG[n]}_D2v3_{b}'; out={'back':{},'front':{}}
    for dark in (True,False):
        g='black-garment' if dark else 'light-garment'
        res=back3(n,dark); pal=P3.DARK[n] if dark else P3.light(n)
        out['back'][dark]=save_roles(res,pal,f'{stem}_back_{g}_{P3.PALNAME[n] if dark else "ink-tones"}',order=P3.ORDER)
        for lay in layouts:
            for grp in F3.GROUPS_BY_BLANK[b]:
                R=F3.front3(n,lay,grp,hip=(b!='M2580'))
                tag={'L':'L-5XL_15x18in','XSM':'XS-M_counterscaled-prints-11.5x13.8in','ALL':'all-sizes_12x16in'}[grp]
                out['front'][(dark,lay,grp)]=save_roles(R,fpal(n,dark),f'{stem}_front-two-sided-{lay}_{tag}_{g}',order=('hero','text','text2','accent'))
        for side,m in sleeves(n).items():
            save_roles(m,{'text':CREAM if dark else INK},f'{stem}_sleeve-{side}_{g}')
    return out
def paste_ppi(im,path,file_ppi,xc_in,y_in,cx,oy,ppi):
    a=Image.open(path).convert('RGBA'); pw=a.width/file_ppi*ppi; ph=a.height/file_ppi*ppi
    a=a.resize((round(pw),round(ph)),Image.LANCZOS); im.paste(a,(round(cx+xc_in*ppi-pw/2),round(oy+y_in*ppi)),a); return pw/ppi,ph/ppi
def mock(n,files,lay,dark,ppi=30):
    b=BLANK[n]; col=MK.BLACK if dark else MK.LIGHT; fs=max(12,int(0.42*ppi)); g=MK.G[b]
    grp={'BC3001':'XSM','BC3501':'ALL','M2580':'ALL'}[b]; fppi=F3.GROUP[grp]['ppi']
    fr,d,cx,oy,seam=MK.garment(ppi,b,'front',col)
    top=seam+FRONT_AREA_TOP[b]; w,h=paste_ppi(fr,files['front'][(dark,lay,grp)],fppi,0,top,cx,oy,ppi)
    d.rectangle([cx-w/2*ppi,oy+top*ppi,cx+w/2*ppi,oy+(top+h)*ppi],outline=MK.CALL,width=1)
    d.text((cx-w/2*ppi,oy+top*ppi-4),f'front area {w:.1f} x {h:.1f} in (size M) · top assumed {FRONT_AREA_TOP[b]:.1f} in below collar',font=MK.F(fs),fill=MK.CALL,anchor='ld')
    bk=MK.render(ppi,b,'back',col,art=files['back'][dark])
    W_=fr.width+bk.width+ppi; H_=max(fr.height,bk.height)+int(1.6*ppi)
    S=Image.new('RGB',(W_,H_),MK.BG); S.paste(fr,(0,int(1.2*ppi))); S.paste(bk,(fr.width+ppi,int(1.2*ppi))); D_=ImageDraw.Draw(S)
    D_.text((ppi,int(0.3*ppi)),f'DROP 002 v3 · #{n:02d} {SLUG[n].upper()} · OPTION {lay} · {g["name"]} · {"black" if dark else "white"} · TRUE SCALE ({ppi} px/in) · back top 3.0 in below collar is ASSUMED (Printful fixes the 12x16 area; it cannot be moved lower) · MOCKUP ONLY, NOT UPLOADED',font=MK.F(int(fs*0.95)),fill=(40,40,40))
    return S
if __name__=='__main__':
    ns=[int(a) for a in sys.argv[1:]]; man={}
    for n in ns:
        files=build(n); man[n]={'back':{str(k):v for k,v in files['back'].items()},'front':{'|'.join(map(str,k)):v for k,v in files['front'].items()},'spec':SPEC.get(n)}
        for lay in (('A','B') if n==14 else ('A',)):
            for dark in (True,False):
                mock(n,files,lay,dark).save(f'{PV}/DROP002v3_{n:02d}_option-{lay}_front-back_true-scale_M_{"black" if dark else "white"}.png')
        print(n,'ok',flush=True)
    p=f'{D2}/work/manifest3.json'; old=json.load(open(p)) if os.path.exists(p) else {}; old.update({str(k):v for k,v in man.items()}); json.dump(old,open(p,'w'),indent=1,default=str)
