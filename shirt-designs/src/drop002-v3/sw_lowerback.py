import sys,json,glob,os; sys.path.insert(0,'/workspace/marsharbel-designer/drop002-2026-11-26/src')
import sw_mock as M, mock2 as MK
from PIL import Image, ImageDraw
D='/workspace/marsharbel-designer/drop002-2026-11-26'; OUT=D+'/preview/lower-back-options'; os.makedirs(OUT,exist_ok=True)
ART=glob.glob(D+'/print/14_*back_black-garment*')[0]
def mprice(pid):
    d=json.load(open(f'/workspace/pfres/p{pid}.json'))['result']['variants']; p=[float(v['price']) for v in d if v['size']=='M' and v.get('price')]; return min(p),max(p)
INK=(25,25,25); GRY=(95,95,95); OR=MK.CALL; GRN=(30,120,60); AMB=(190,120,10); RED_=(170,30,30)
def wrap(d,txt,font,w):
    out=[]; 
    for para in txt.split('\n'):
        line=''
        for wd in para.split():
            t=(line+' '+wd).strip()
            if d.textlength(t,font=font)<=w: line=t
            else: out.append(line); line=wd
        out.append(line)
    return out
PW,PH=1000,1190
def panel(title,sub,key,hexc,spec,verdict,vcol,art=ART,box=True,ppi=21):
    P=Image.new('RGB',(PW,PH),(244,240,230)); d=ImageDraw.Draw(P)
    d.text((20,16),title,font=MK.F(28),fill=INK); 
    y=52
    for l in wrap(d,sub,MK.F(19),PW-40): d.text((20,y),l,font=MK.F(19),fill=GRY); y+=24
    if key:
        fr,bk,info=M.view(key,hexc,art,None,None,ppi,box=box)
        bk=bk.resize((min(bk.width,PW-20),int(bk.height*min(1,(PW-20)/bk.width)))); P.paste(bk,((PW-bk.width)//2,y+8)); y+=bk.height+24
    else: y+=20
    F=MK.F(21); FB=MK.F(21)
    for k,v in spec:
        d.text((20,y),k,font=FB,fill=INK)
        ls=wrap(d,v,F,PW-290)
        for l in ls: d.text((270,y),l,font=F,fill=GRY); y+=26
        y+=6
    y+=8; d.rectangle([20,y,PW-20,y+8],fill=vcol); y+=18
    for l in wrap(d,verdict,MK.F(23),PW-40): d.text((20,y),l,font=MK.F(23),fill=vcol); y+=30
    return P
m3=mprice(71); m10=mprice(917); m1=mprice(892); m35=mprice(356)
pA=panel('A  Standard back, art weighted low (v3 as built)','Bella+Canvas 3001 · size M · black · #14 It Is Finished (v3) in the 12x16 box','BC3001','#141414',[
 ('Placement','Back print (DTG), same area on every size; DTG back is the only back placement on the 3001'),
 ('Max size','12 x 16 in  (source: Printful 3001 guidelines via osmanthimage.com)'),
 ('From collar','top = 3.0 in below collar seam (convention used in all mockups; Printful gives size only) = 4.25 in from shoulder point'),
 ('To hem','box ends 8.75 in above the hem (about 10 in if the 3 in is counted from the collar\'s lower edge); art ink ends flush with the box bottom = 70% of garment length'),
 ('Extra cost','$0 as the only print; +$5.95 for a second placement. Blank M $%.2f'%m3[0]),
 ('Technique','DTG (also DTFlex back, +$5.95)')],
 'VERDICT: realistic, available now. Cannot get closer to the hem than 8.75 in; in-box weighting is the only lever.',GRN)
pB=panel('B  3501 long sleeve "Large back print" (DTFlex)','Bella+Canvas 3501 · size M · black · standard 12x16 box shown; large-back size NOT published','BC3501','#141414',[
 ('Placement','back_large_dtf listed in Printful catalog API (also front_large_dtf). Standard DTG back is 12x16'),
 ('Max size','NOT PUBLISHED. File guidelines tab is JS-only and v2 printfiles need OAuth, so it cannot be drawn to scale'),
 ('From collar','unknown (shown box = standard back, 3.0 in below collar)'),
 ('To hem','unknown; standard box ends 8.75 in above hem'),
 ('Extra cost','+$5.95 (back_large_dtf, catalog API). Blank M $%.2f'%m35[0]),
 ('Technique','DTFlex (film transfer), full colour; not a tee, it is a long sleeve')],
 'VERDICT: unverified. Only worth it if Printful confirms a size larger/lower than 12x16 (open the placement in the Design Maker or ask support).',AMB)
pC=panel('C  Oversized hoodie, back 12x16','Bella+Canvas 4719 heavyweight hoodie · size M · black · #14 art; area position ASSUMED (hood seam + 6.75 in)','BC4719','#161816',[
 ('Placement','Back print (DTG/DTFlex); "Large back print" also listed on the product page (size not published)'),
 ('Max size','12 x 16 in assumed same as 3001/M2580; large back unpublished'),
 ('From collar','6.75 in below hood seam (assumed, from Printful M2580 hoodie spec used in the Undergold hoodie set)'),
 ('To hem','ends 4.75 in above hem (2.25 in above the rib) = 83% of garment length vs 70% on a tee'),
 ('Extra cost','+$5.95 back; Blank M $%.2f-$%.2f'%m1),
 ('Technique','DTG, DTFlex, embroidery (chest, wrist only)')],
 'VERDICT: the best real way to sit lower. Hoodie, not tee; position is an assumption until checked in the Design Maker.',GRN)
pD=panel('D  Box tee "Back large" (MC1087 / THEBOXY)','Cotton Heritage MC1087 · size M · black · #14 art in the 12x16 box','MC1087','#161616',[
 ('Placement','back_large (+front_large) exists in the catalog API for Printful 917 and 1706; the public product page lists only Front/Back print for DTG'),
 ('Max size','NOT PUBLISHED for back_large; standard back assumed 12x16'),
 ('From collar','standard: 3.0 in below collar seam (assumed)'),
 ('To hem','standard box ends 8.95 in above hem (M length 29.25 in) = 69% of length'),
 ('Extra cost','+$5.95 either back placement. Blank M $%.2f'%m10[0]),
 ('Technique','DTG, DTFlex, embroidery')],
 'VERDICT: no proven gain. Box tee length makes the 12x16 end about the same height as the 3001.',AMB)
pE=panel('E  Placements that do NOT reach the hem','what the catalog actually offers below/around the back, and the split option',None,None,[
 ('Split option','Impossible with real placements: no Printful DTG/DTF placement exists near the hem or lower back on a tee. The only version is an accent INSIDE the 12x16 (option A)'),
 ('Outside label','label_outside, +$2.49: the neck tag, at the collar, not the hem'),
 ('Sleeves','sleeve_left / sleeve_right, +$2.49 on tees and +$5.95 on some hoodies; upper arm only'),
 ('Embroidery','chest, wrist, sleeve-top placements only; none on the back or hem'),
 ('Staff note','a Printful rep on Reddit (Apr 2026) said a larger back area is limited to select products such as the 3001 L+ (URL not retained; treat as unverified)'),
 ('AOP (257)','all-over print reaches the hem; RULED OUT by Joey')],
 'VERDICT: nothing below the standard back is available on a tee. Do not design around a hem placement.',RED_)
# chart panel
def chart():
    P=Image.new('RGB',(PW,PH),(244,240,230)); d=ImageDraw.Draw(P); d.text((20,16),'F  Where the back art sits (inches from shoulder point, M)',font=MK.F(28),fill=INK)
    rows=[('3001 tee 12x16',4.25,20.25,29.0,(60,110,180)),('MC1087 box tee 12x16',4.3,20.3,29.25,(60,110,180)),('M2580 hoodie 12x16',7.65,23.65,27.0,(60,150,110)),('4719 hoodie 12x16',7.75,23.75,28.5,(60,150,110)),
          ('Undergold best-sellers (10-15% to 52-75%)',3.0,21.8,29.0,(200,150,40)),('Joey reference ~22-24 in tall',4.0,27.0,29.0,(170,30,30))]
    x0,x1=60,PW-40; sc=(x1-x0)/32; y=130
    for i in range(0,33,4): xx=x0+i*sc; d.line([xx,100,xx,100+len(rows)*120],fill=(210,205,195)); d.text((xx,84),str(i),font=MK.F(18),fill=GRY,anchor='mm')
    for n,a,b,L,c in rows:
        d.text((x0,y-30),n,font=MK.F(20),fill=INK); d.rectangle([x0+a*sc,y,x0+b*sc,y+34],fill=c)
        d.text((x0+a*sc+6,y+17),f'{a:.1f}',font=MK.F(18),fill='white',anchor='lm'); d.text((x0+b*sc-6,y+17),f'{b:.1f}',font=MK.F(18),fill='white',anchor='rm')
        d.line([x0+L*sc,y-6,x0+L*sc,y+40],fill=INK,width=3); d.text((x0+L*sc+6,y+50),f'hem {L:g}',font=MK.F(16),fill=GRY); y+=120
    y+=20
    for l in wrap(d,'Bars: top and bottom of the back art measured down from the shoulder point; black tick = hem. 12x16 in boxes use the same convention as the mockups (tee top 3.0 in below the collar seam; hoodie 6.75 in below the hood seam, ASSUMED). The reference row is Joey\'s description (22-24 in tall); no Printful DTG/DTF placement is that tall. Undergold row: measured from public product photos (see case-study/placement-study).',MK.F(20),PW-40): d.text((20,y),l,font=MK.F(20),fill=GRY); y+=26
    return P
pF=chart()
SW_=3*PW+40; S=Image.new('RGB',(SW_,2*PH+380),(255,255,255)); d=ImageDraw.Draw(S)
d.text((20,14),'Lower-back options for Marsharbel tees  ·  true scale, size M, black garments  ·  everything below is mockup only (nothing uploaded)',font=MK.F(34),fill=INK)
d.text((20,58),'Drawn at ~21 px/in. Orange boxes = print area. Sizes/positions other than the 3001 12x16 are not published by Printful and are marked ASSUMED or unverified.',font=MK.F(22),fill=GRY)
for i,p in enumerate((pA,pB,pC,pD,pE,pF)): S.paste(p,(10+(i%3)*(PW+10),100+(i//3)*(PH+10)))
src=['Sources: Printful catalog API (public v1) api.printful.com/products/{71,356,892,917,1706} for placements and prices; Printful product pages: printful.com/custom/mens/t-shirts/mens-box-tee-cotton-heritage-mc1087 and printful.com/custom/mens/hoodies/unisex-oversized-heavyweight-hoodie-bella-canvas-4719;',
 '3001 areas: osmanthimage.com/guides/printful-file-requirements-posters-tshirts and help.printful.com/hc/en-us/articles/20835112874908 (front 15x18, XS-M downscaled to 11.5x13.8; back 12x16); embroidery limits: help.printful.com/hc/en-us/articles/50263985175953.',
 'Garment dimensions (M): Printful size guides as recorded in src/mock2.py. Position of any area other than the 3001 back is assumed. AOP (product 257) is the only route to the hem and is ruled out.']
y=100+2*(PH+10)+10
for s in src:
    for l in wrap(d,s,MK.F(22),SW_-40): d.text((20,y),l,font=MK.F(22),fill=GRY); y+=28
    y+=8
S=S.crop((0,0,SW_,y+20)); S.save(f'{OUT}/LOWER-BACK_options-comparison_true-scale_M_black.png'); print(S.size)
import shutil
for f in glob.glob(D+'/preview/DROP002v3_14_option-*_front-back_true-scale_M_*.png'): shutil.copy(f,OUT+'/'+os.path.basename(f).replace('DROP002v3_14','LOWER-BACK_14_3001-in-box'))
for key,hx,nm in (('BC4719','#161816','hoodie-4719'),('MC1087','#161616','box-tee-MC1087')):
    Sx=M.pair(key,hx,ART,None,f'#14 It Is Finished (v3 art) · {key} · size M · back 12x16 box (position assumed) · mockup only',footer='True scale 30 px/in.'); Sx.save(f'{OUT}/LOWER-BACK_14_{nm}_front-back_true-scale_M_black.png')
print(os.listdir(OUT))
