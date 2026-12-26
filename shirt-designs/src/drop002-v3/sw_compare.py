import sys,json,os; sys.path.insert(0,'/workspace/marsharbel-designer/drop002-2026-11-26/src')
import sw_mock as M, mock2 as MK
from PIL import Image, ImageDraw
D='/workspace/marsharbel-designer/drop002-2026-11-26'; OUT=D+'/preview/streetwear-direction/product-comparison'; os.makedirs(OUT,exist_ok=True)
T=json.load(open('/workspace/pfres/table.json')); byid={r['id']:r for r in T}
blank='/tmp/blank_art.png'; Image.new('RGBA',(3600,4800),(0,0,0,0)).save(blank)
INK=(25,25,25); GRY=(95,95,95); GRN=(30,120,60); AMB=(190,120,10); RED_=(170,30,30)
def wrap(d,txt,font,w):
    out=[]
    for para in txt.split('\n'):
        line=''
        for wd in para.split():
            t=(line+' '+wd).strip()
            if d.textlength(t,font=font)<=w: line=t
            else: out.append(line); line=wd
        out.append(line)
    return out
# silhouettes: back views at 14 ppi with 12x16 boxes (true scale between them)
sil=[('BC3001','#141414','71 · Bella+Canvas 3001 (baseline)'),('MC1087','#363533','917 · Cotton Heritage MC1087 box tee'),('BC3010','#141414','1592 · Bella+Canvas 3010 oversized boxy tee'),
     ('M2580','#161816','380 · Cotton Heritage M2580 hoodie'),('BC4719','#161816','892 · Bella+Canvas 4719 oversized hoodie'),('BC3501','#141414','356 · Bella+Canvas 3501 long sleeve')]
ppi=14; tiles=[]
for k,h,n in sil:
    fr,bk,info=M.view(k,h,blank,None,None,ppi); g=MK.G[k]; hood=k in MK.HOODIES
    t=Image.new('RGB',(bk.width,bk.height+120),(244,240,230)); t.paste(bk,(0,100)); d=ImageDraw.Draw(t)
    d.text((10,8),n,font=MK.F(22),fill=INK)
    d.text((10,40),f'M: length {g["length"]:g} in · 12x16 back box top {info["back_top"]-info["seam"]:.2f} in below {"hood seam" if hood else "collar"}',font=MK.F(18),fill=GRY)
    d.text((10,66),f'ends {g["length"]-info["back_bot"]:.2f} in above hem = {100*info["back_bot"]/g["length"]:.0f}% of length (top {100*info["back_top"]/g["length"]:.0f}%)',font=MK.F(18),fill=GRY)
    tiles.append(t)
TW=max(t.width for t in tiles)+20; TH=max(t.height for t in tiles)+10
cols=3; rows_=2
tbl_cols=[('ID · product',330),('Sizes',230),('Technique',250),('Back / front print area (M)',390),('Large placements',230),('Colours (n) · key hexes',560),('Blank $ (all sizes)',170),('Notes',640)]
W=max(cols*TW+20,sum(c[1] for c in tbl_cols)+40); 
sel=[71,917,1706,1592,1626,1636,586,880,508,892,1543,294,146,380,953,1669,1540,1658,356]
notes={71:'Baseline. Front 15x18 (L+) / 11.5x13.8 (XS-M downscaled); back 12x16: CONFIRMED.',
 917:'Box fit, drop shoulder, 7 oz. Vintage Black/White garment-dyed look. Best tee for the streetwear direction.',
 1706:'Cheapest boxy tee ($8.50), 5.3 oz, only 5 colours, DTG only.',
 1592:'6 oz boxy, cropped-style 28 in. DTG + DTFlex. Muted colours; Natural/Toast good for light ink.',
 1626:'Garment-dyed 7.5 oz drop-shoulder; Mocha/Oatmeal/Shadow washed tones; DTG only.',
 1636:'7.5 oz max-heavyweight, 22 colours incl. Burgundy/Olive/Charcoal; sleeves available; DTG only.',
 586:'Comfort Colors 1717: 50 garment-dyed colours; the colour-range leader; classic (not oversized) fit.',
 880:'4810GD garment-dyed heavyweight: Washed Black/Maroon/Pine/Charcoal. DTG+embroidery only (no DTFlex).',
 508:'MC1086 heavyweight classic fit, 7 colours.',
 892:'Oversized, 10 oz, no drawcords. Large-back placement (DTG+DTFlex) on page. Hoodie 12x16 sits lowest (83%).',
 1543:'IND4000 heavyweight hoodie; large-back placements listed (DTG+DTFlex); size unpublished.',
 294:'3719 hoodie; back_large_dtf listed; size unpublished.',
 146:'Gildan 18500: the cheapest hoodie ($22.63+); regular fit.',
 380:'M2580 premium hoodie; Undergold hoodie set already built on it (12x16 at 6.75 in).',
 953:'M2635 box hoodie: shorter/wider body, 6 colours.',
 1669:'Lane Seven LS19001 10 oz heavyweight hoodie, DTG.',
 1540:'LS17001 super heavyweight, DTFlex + embroidery only (no DTG).',
 1658:'Stanley/Stella sculpted heavyweight hoodie, $60+, DTFlex + embroidery only.',
 356:'3501 long sleeve; front_large_dtf and back_large_dtf listed; size unpublished.'}
def tech(r): return ' · '.join({'DTG':'DTG','DTFILM':'DTFlex','EMBROIDERY':'Emb.'}.get(t,t) for t in r['tech'])
def area(r):
    if r['id']==71: return 'back 12x16 (confirmed) · front 15x18 / 11.5x13.8 (confirmed)'
    f=[k for k in r['files']]; s='back 12x16 (assumed) ' if 'back' in f or 'back_dtf' in f else 'back n/a '
    return s+'· front 12x16 (assumed)'
def large(r):
    l=[k for k in r['files'] if 'large' in k]; return ', '.join(l) if l else '-'
def msz(r): return f"{r['pmin']:.2f}-{r['pmax']:.2f}"
def swatches(d,x,y,r):
    items=list(r['cols'].items()); dark=[c for c in items if any(w in c[0].lower() for w in ('black','charcoal','asphalt','pepper','graphite','shadow','storm','espresso','midnight'))][:3]
    show=(dark+[c for c in items if c not in dark])[:9]
    for i,(n,h) in enumerate(show): d.rectangle([x+i*34,y,x+i*34+28,y+28],fill=h,outline=(120,120,120))
    return [n+' '+h for n,h in dark]
rowH=96
H=100+rows_*TH+60+70+len(sel)*rowH+330
S=Image.new('RGB',(W,H),(255,255,255)); d=ImageDraw.Draw(S)
d.text((20,14),'Printful garment comparison for the streetwear direction  ·  silhouettes true scale (size M, 14 px/in), 12x16 print boxes',font=MK.F(34),fill=INK)
d.text((20,58),'Only the 3001 sizes are confirmed (Printful File guidelines tab is not machine-readable). Other areas are ASSUMED = 3001 12x16 until checked in the Design Maker. Nothing uploaded.',font=MK.F(22),fill=GRY)
for i,t in enumerate(tiles): S.paste(t,(10+(i%cols)*TW,100+(i//cols)*TH))
y=100+rows_*TH+30
x=20; 
for n,w in tbl_cols: d.text((x,y),n,font=MK.F(22),fill=INK); x+=w
y+=34; d.line([20,y,W-20,y],fill=INK,width=2); y+=8
for pid in sel:
    r=byid[pid]; x=20; F=MK.F(19)
    cells=[f"{pid} · {r['name'].replace('Unisex ','').replace(' | ',' | ')}",','.join(r['sizes']),tech(r),area(r),large(r),'',msz(r),notes[pid]]
    hl=GRN if pid in (917,892) else (INK)
    for (n,w),c in zip(tbl_cols,cells):
        if n.startswith('Colours'):
            names=swatches(d,x,y,r); d.text((x,y+34),f"{r['ncol']} colours · "+'; '.join(names)[:80],font=MK.F(15),fill=GRY)
        else:
            for j,l in enumerate(wrap(d,c,F,w-14)[:4]): d.text((x,y+j*22),l,font=F,fill=hl if n.startswith('ID') else GRY)
        x+=w
    y+=rowH; d.line([20,y-6,W-20,y-6],fill=(215,210,200))
y+=10
txt=['Multi-ink: DTG and DTFlex print full colour with no ink limit (our files stay at <=4 inks by house rule; DTG prints a white underbase on dark garments). Standard embroidery: 15 thread colours, max 6 per design; unlimited-colour embroidery +$3.95 on select products (help.printful.com/hc/en-us/articles/50264124024977, .../50263985175953).',
 'Closest to the reference (~22-24 in tall back): NOTHING on Printful DTG/DTFlex. Best real options: the oversized hoodie 4719 (12x16 ends at 83% of length, 4.75 in above the hem) and unpublished "large back" placements on 4719, IND4000, 3719, 3501 (DTFlex), MC1087 and THEBOXY. All-over print (257) is the only route to the hem and is ruled out. Undergold best-sellers use ~10-15% to 52-75% of length, which a 12x16 matches on a tee (15-70%).',
 'Sources: Printful catalog API (public v1): api.printful.com/products/<id> (techniques, files/placements, per-variant colour hex and price); product pages printful.com/custom/... (MC1087, 4719); osmanthimage.com/guides/printful-file-requirements-posters-tshirts (3001 areas). Prices are the catalog "price" range across sizes and colours, Nov 28 2026; back placement +$5.95 on top.']
for t in txt:
    for l in wrap(d,t,MK.F(21),W-40): d.text((20,y),l,font=MK.F(21),fill=INK if t.startswith('Closest') else GRY); y+=27
    y+=8
S=S.crop((0,0,W,y+20)); S.save(f'{OUT}/PRODUCT-COMPARISON_garments_true-scale_M.png'); print(S.size)
