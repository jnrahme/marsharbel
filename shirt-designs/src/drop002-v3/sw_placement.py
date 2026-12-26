import sys,json,os,glob; sys.path.insert(0,'/workspace/marsharbel-designer/drop002-2026-11-26/src')
import sw_mock as M, mock2 as MK
from PIL import Image, ImageDraw
D='/workspace/marsharbel-designer/drop002-2026-11-26'; SW=D+'/preview/streetwear-direction'; OUT=SW+'/case-study'; os.makedirs(OUT,exist_ok=True)
P=SW+'/covered-by-his-blood/print/'; b=glob.glob(P+'covered*_back_vintage-black*')[0]; f=glob.glob(P+'covered*_front*vintage-black*')[0]
ppi=30; INK=(25,25,25); GRY=(95,95,95); UGC=(150,70,200)
fr,bk,info=M.view('MC1087','#363533',b,f,None,ppi,box=True); g=MK.G['MC1087']; L=g['length']; half=g['half']
fr2,d1,cx,oy,seam=MK.garment(ppi,'MC1087','front',(54,53,51))
def ov(img,top,bot,w_in,cxo,label,col=UGC,dash=True):
    d=ImageDraw.Draw(img); x0=cx+(cxo-w_in/2)*ppi; x1=cx+(cxo+w_in/2)*ppi; y0=oy+top*L*ppi; y1=oy+bot*L*ppi
    d.rectangle([x0,y0,x1,y1],outline=col,width=3); d.text((x0+6,y1-26),label,font=MK.F(20),fill=col)
# UG big art: top 10-25% (median 13%), bottom 42-86% (median 73%), width 61-85% (median 78%) of body width 24 in
ov(bk,0.13,0.73,0.78*2*half,0,'Undergold median back art box (13% / 73% / 78% wide)')
# UG small chest mark: top 23-32% bottom ~42%, width 17-29%, cx +0.23 half-width
ov(fr,0.27,0.40,0.23*2*half,0.23*half,'UG small mark (27%, 17-29% wide)')
cw,ch=bk.width,bk.height
H=ch+700; W=cw*2+60+0
S=Image.new('RGB',(max(W,2900),H),(255,255,255)); d=ImageDraw.Draw(S)
d.text((20,14),'Placement study: Undergold best-sellers vs our Covered By His Blood rebuild  ·  Cotton Heritage MC1087 box tee, size M, true scale',font=MK.F(34),fill=INK)
d.text((20,58),'Purple = Undergold (measured on public product flat-lay photos, ±3%); orange = Printful 12x16 print area (assumed position); art shown = Covered SW1 on Vintage Black.',font=MK.F(22),fill=GRY)
S.paste(fr,(10,100)); S.paste(bk,(cw+30,100)); y=100+ch+20
rows=[('','Undergold (n products)','Ours: Covered tee (MC1087 M)','In inches on M (length 29.25, body 24)'),
 ('Back art top (from shoulder)','10-25% (median 13%)','14.7% (box top 4.3 in)','UG 2.9-7.3 in (median 3.8) vs ours 4.3 in'),
 ('Back art bottom','42-86% (median 73%)','69% (box bottom 20.3 in)','UG median 21.4 in vs ours 20.3 in; hem gap 8.95 in vs UG median ~7.9 in'),
 ('Back art width (of body)','61-85% (median 78%)','50% (12 in, Printful cap)','UG 14.6-20.4 in vs ours 12 in: the one proportion Printful will not let us match on a tee'),
 ('Small chest mark top','23-32% (5 products)','22% (6.5 in from shoulder)','UG 6.7-9.4 in vs ours 6.5 in'),
 ('Small mark width','17-29% of body','13% wordmark + 17% detail','UG 4.1-7.0 in vs ours 3.2 in + 4.0 in'),
 ('Small mark offset','centred on 3 of 5; +0.22-0.24 half-width on 2','+/-0.32 of half-width (two elements)','UG 0 or ~5 in off centre vs ours 3.9 in each side'),
 ('Front/back balance','one big block + one small mark; hem gap 25-60% of length','back 12x16 + small two-element front','same grammar; ours is back 50% body width, UG 78%')]
cwid=[560,640,640,1000]
for i,r in enumerate(rows):
    x=20
    for w,c in zip(cwid,r):
        d.text((x,y),c,font=MK.F(22 if i else 24),fill=INK if (i==0 or x==20) else GRY); x+=w
    y+=44 if i else 40
    if i==0: d.line([20,y-6,sum(cwid)+20,y-6],fill=INK,width=2)
y+=10
src=['Method: product flat-lay photos of the 14 best-selling Undergold tees (collection sorted best-selling; ranks 2,3,5,6,7,8,12,13,14) were measured for art bounding box vs garment bounding box; front/back labelled by art size. Washed/gradient tees (#5, #12) and #2 (text lines) were noisy and excluded from medians. Ranges are indicative.',
 'Undergold sources: undergold.com/collections/all?sort_by=best-selling ; e.g. undergold.com/products/capsule-angel-tshirt-black, /act-1-ug-star-tshirt-black, /line-ug-monogram-tshirt-black, /line-solid-u-tshirt-black, /94-undrgld-tshirt-black, /holy-state-deco-tshirt-black. Brand context: Publimetro Mexico 2026-11-20 (10 years, wears on Xavi and Sech, spiritual brutalism).',
 'Garment geometry: Printful size guide for MC1087 M as recorded in src/mock2.py. Print boxes: Printful 12x16 (back, 3.0 in below collar; front box top 1.0 in below collar ASSUMED). The "Underdog" brand named in the brief was not independently found; all data is Undergold.']
for t in src:
    words=t.split(); line=''
    for wd in words:
        if d.textlength((line+' '+wd).strip(),font=MK.F(21))<=S.width-40: line=(line+' '+wd).strip()
        else: d.text((20,y),line,font=MK.F(21),fill=GRY); y+=27; line=wd
    d.text((20,y),line,font=MK.F(21),fill=GRY); y+=34
S=S.crop((0,0,S.width,y+10)); S.save(OUT+'/PLACEMENT-STUDY_undergold-vs-covered_M.png'); print(S.size)
