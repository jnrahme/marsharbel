# DTG shade swatch sheet: which house inks/tints read on which blank. Garment colours are approximate screen values.
import numpy as np, json
from PIL import Image, ImageDraw, ImageFont
import d2lib as L
from v3 import halftone
AN='/usr/share/fonts/truetype/sand-box/google/Anton/Anton-Regular.ttf'
import glob; AR=glob.glob('/usr/share/fonts/truetype/sand-box/google/Archivo/Archivo-VariableFont*')[0]
G=[('BLACK',(0x0c,0x0c,0x0c),'dark'),('NAVY',(0x1f,0x2a,0x44),'dark'),('FOREST',(0x22,0x3a,0x2c),'dark'),('MAROON',(0x5b,0x1f,0x2a),'dark'),
   ('WHITE',(0xff,0xff,0xff),'light'),('NATURAL',(0xef,0xe6,0xd2),'light'),('ATHLETIC HEATHER',(0xb9,0xb9,0xb9),'light')]
INKS=[('CREAM',L.CREAM),('PALE-GOLD',L.PALE_GOLD),('GOLD',L.GOLD),('DEEP-GOLD',L.DEEP_GOLD),('PALE-SILVER',L.PALE_SILVER),('SILVER',L.SILVER),('GREY',L.GREY),('RED',L.RED),('INK',L.INK)]
def lum(c):
    c=[x/255 for x in c]; c=[x/12.92 if x<=0.03928 else ((x+0.055)/1.055)**2.4 for x in c]; return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]
def cr(a,b): la,lb=sorted([lum(a),lum(b)],reverse=True); return (la+0.05)/(lb+0.05)
RULE={  # explicit policy overrides on top of contrast (Printful guidance)
 ('dark','INK'):'NO',            # black ink on dark prints grey over the white underbase -> leave transparent
 ('light','CREAM'):'NO',('light','PALE-GOLD'):'NO',('light','PALE-SILVER'):'NO',   # light-on-light; no white ink on white
}
def verdict(gk,gc,iname,ic):
    if (gk,iname) in RULE: return RULE[(gk,iname)]
    c=cr(gc,ic)
    if gk=='dark' and iname=='RED' and gc!=(0x0c,0x0c,0x0c): return 'LARGE' if c>=1.6 else 'NO'
    return 'OK' if c>=4.5 else ('LARGE' if c>=2.2 else 'NO')
cw,ch=250,230; lw=300; top=200
S=Image.new('RGB',(lw+cw*len(INKS)+40,top+ch*len(G)+260),(232,226,214)); d=ImageDraw.Draw(S)
f1=ImageFont.truetype(AN,54); f2=ImageFont.truetype(AR,20); f3=ImageFont.truetype(AN,30); f4=ImageFont.truetype(AN,22)
d.text((30,24),'DROP 002 v3 · DTG SHADES BY BLANK · solid tint (top) + 15 lpi halftone 50% (bottom), binary pixels only',font=f1,fill=(20,20,22))
d.text((30,96),'OK = contrast >= 4.5:1 (any size) · LARGE = 2.2-4.5:1, use only for big type / halftone fields · NO = do not use (Printful: black ink on dark prints grey; no white/cream on white; light-on-light / dark-on-dark).',font=f2,fill=(50,50,54))
d.text((30,124),'Garment swatches are approximate screen colours, not Printful lab values. Halftone: round dots, 20 px pitch @300 dpi (15 lpi), min dot 6 px, min gap 5 px. MOCKUP / GUIDE ONLY.',font=f2,fill=(50,50,54))
ht=halftone(np.full((100,cw-30),0.5,np.float32)).astype(bool)
table={}
for j,(iname,ic) in enumerate(INKS): d.text((lw+j*cw+10,top-44),iname,font=f3,fill=(20,20,22))
for i,(gn,gc,gk) in enumerate(G):
    y=top+i*ch; d.text((20,y+20),gn,font=f3,fill=(20,20,22)); d.text((20,y+60),f'{gk} blank · #{"%02x%02x%02x"%gc}',font=f2,fill=(60,60,64))
    for j,(iname,ic) in enumerate(INKS):
        x=lw+j*cw; d.rectangle([x,y,x+cw-10,y+ch-10],fill=gc)
        v=verdict(gk,gc,iname,ic); c=cr(gc,ic); table.setdefault(gn,{})[iname]=dict(contrast=round(c,2),verdict=v)
        if v!='NO' or True:
            d.rectangle([x+10,y+10,x+cw-20,y+80],fill=ic)
            arr=np.array(S); sub=arr[y+90:y+190,x+10:x+cw-20]; sub[ht[:sub.shape[0],:sub.shape[1]]]=ic; S=Image.fromarray(arr); d=ImageDraw.Draw(S)
        col={'OK':(40,150,70),'LARGE':(210,150,30),'NO':(200,40,40)}[v]
        d.rectangle([x+10,y+192,x+cw-20,y+ch-14],fill=col); d.text((x+16,y+194),f'{v} {c:.1f}:1',font=f4,fill=(255,255,255))
        if v=='NO': d.line([x+10,y+10,x+cw-20,y+190],fill=(200,40,40),width=5)
y=top+ch*len(G)+30
for k,t in enumerate(['House palette per blank (used in v3 files):',
 'BLACK: CREAM · SILVER/PALE-SILVER or GOLD/PALE-GOLD (tint pair per family) · RED accent. Never INK (leave transparent).',
 'NAVY / FOREST: same as black, but RED only for big words (>= 1 in cap); prefer CREAM or GOLD accent for small type.',
 'MAROON: swap RED accent -> GOLD or CREAM (red-on-maroon disappears; Printful notes light inks may look tinted on red/maroon).',
 'WHITE / NATURAL / HEATHER: INK · RED · DEEP-GOLD · GREY. No CREAM, PALE-GOLD, PALE-SILVER (no white ink on white garments). GREY halftone on heather = LARGE only.']):
    d.text((30,y+k*40),t,font=f2 if k else f3,fill=(20,20,22))
P='/workspace/marsharbel-designer/drop002-2026-11-26'
S.save(f'{P}/preview/DROP002v3_SHADES_BY_BLANK_swatches.png'); json.dump(table,open(f'{P}/work/shades_table.json','w'),indent=1)
for g,row in table.items(): print(g,{k:(v['verdict'],v['contrast']) for k,v in row.items()})
