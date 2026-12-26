import sys,json,os,glob; sys.path.insert(0,'/workspace/marsharbel-designer/drop002-2026-11-26/src')
import numpy as np, cv2
import mock2 as MK
from PIL import Image, ImageDraw
CS='/workspace/pfres/cs'; OUT='/workspace/marsharbel-designer/drop002-2026-11-26/preview/streetwear-direction/case-study'
meta=json.load(open(CS+'/meta.json')); byrank={(m['brand'],m['rank']):m for m in meta}
INK=(25,25,25); GRY=(95,95,95)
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
def palette(path,k=4):
    im=cv2.imread(path); h,w=im.shape[:2]; c=im[int(h*.25):int(h*.8),int(w*.25):int(w*.75)]
    bgc=np.median(np.vstack([im[:8].reshape(-1,3),im[:,:8].reshape(-1,3)]),axis=0)
    px=c.reshape(-1,3).astype(np.float32); px=px[np.abs(px-bgc).sum(1)>40] if (np.abs(px-bgc).sum(1)>40).sum()>500 else px
    _,lab,cen=cv2.kmeans(px,k,None,(cv2.TERM_CRITERIA_EPS+cv2.TERM_CRITERIA_MAX_ITER,20,1),3,cv2.KMEANS_PP_CENTERS)
    cnt=np.bincount(lab.ravel(),minlength=k); o=np.argsort(-cnt); return ['#%02x%02x%02x'%tuple(int(v) for v in cen[i][::-1]) for i in o[:3]]
BR=[
 dict(name='UNDERGOLD',url='undergold.com/collections/all?sort_by=best-selling',
  signal='Best-seller rank 2-14 are all boxy black / vintage-grey tees, $71.50-75. 10-year Colombian label, Mexico City stock + collab (Publimetro 2026-11-20); worn by Xavi, Sech. All 9 sampled listings in stock (no sold-out tags on tees).',
  shots=[(2,0),(2,2),(3,0),(3,2),(8,0),(8,2),(14,0)],
  take=['Composition: ONE large graphic block on the back (top ~13%, to ~73% of length, ~78% of body width) + one small chest mark.','Front/back pairing: big art on one side, small tonal mark or tiny text line on the other; never two big sides on best-sellers.','Colour: washed or deep black; ink = silver/grey/white, one accent; vintage grey boxy tee for the variant.','Type: blackletter monogram + tiny tracked caps; outline/chrome logos; text is texture, headline is the graphic.','Art-garment: tonal and metallic prints, gradients/wash on grey; no background panel.']),
 dict(name='ELEVATED FAITH',url='elevatedfaith.com/collections/all?sort_by=best-selling',
  signal='115K followers (Threads), 71 Trustpilot reviews, 4.8 (54) on product pages, 670 active Meta ads (Nov 2026; sprites.ai). Best-sellers 7,10,14,15,18,19 are garment-dyed tees/hoodies at $21-42.',
  shots=[(7,0),(7,4),(14,0),(10,0),(15,0),(19,0)],
  take=['Garment colours: plum, sage, mauve/pink, washed blue - muted garment-dyed, not black.','Back = large illustrated block (florals, script lockup); front = small left-chest or centre phrase in the same ink.','Type: hand script + soft serif, sentence case; scripture/identity lines ("Created by the Creator", "Child of God", "God is greater").','Most sales come from a gentle, wearable tone; uses model lifestyle photos, not flat-lays.']),
 dict(name='HELLSTAR',url='hellstar.com/collections/all?sort_by=best-selling',
  signal='#1 Hellstarskull hoodie $150 and #3 Inner Peace Records hoodie $150 are SOLD OUT in the sorted best-seller list; tees $90 in stock. Largest sacred-imagery streetwear label sampled (Jesus with crown of thorns on #7 El Cielo).',
  shots=[(7,0),(7,1),(8,0),(8,1),(12,0),(1,0)],
  take=['Sacred iconography at scale: crown-of-thorns head is the front hit, a hand motif is the back; saturated neon accents on black.','Distressed, washed black / cream garments; print has dust and crackle; heavy condensed grunge headlines ("PATH TO PARADISE").','Hoodies are the sold-out best-sellers at the highest price.','Counter-point: Hellstar goes full-chest/back oversize, which Printful 12x16 cannot reach, so borrow the imagery and wash, not the scale.']),
 dict(name='GALLERY DEPT.',url='gallerydept.com/collections/all?sort_by=best-selling',
  signal='Souvenir / French tees $250-295; ranks 4, 5, 9 show SOLD OUT. Secular benchmark for minimal back/front pairing.',
  shots=[(3,0),(3,1),(4,0),(7,0),(9,0)],
  take=['Pairing: tiny two-line chest mark on the front + large bold wordmark on the back, same single ink.','Tonal/one-ink prints on washed white, olive, camo, stripe; type is bold neutral grotesque, tight leading, no tracking.','Proof that a text-only back sells at premium prices; ink is nearly the garment colour.'])]
TW=330; TH=410; W=3000
S=Image.new('RGB',(W,200+len(BR)*(TH+330)+300),(255,255,255)); d=ImageDraw.Draw(S)
d.text((20,14),'Case study: what is selling now (streetwear + Christian streetwear)  ·  visual reference sheet',font=MK.F(40),fill=INK)
d.text((20,66),'Signals used: sorted best-seller collections, sold-out tags, review/follower counts. Thumbnails are small crops of the brands\' own product photos, for reference only.',font=MK.F(23),fill=GRY)
y=120
for b in BR:
    d.rectangle([10,y,W-10,y+TH+300],outline=(200,200,195),width=2)
    d.text((24,y+10),b['name'],font=MK.F(34),fill=INK); d.text((24,y+54),b['url'],font=MK.F(20),fill=GRY)
    yy=y+84
    for l in wrap(d,b['signal'],MK.F(21),1900): d.text((24,yy),l,font=MK.F(21),fill=GRY); yy+=26
    # thumbs
    x=24; pal=None
    for (rk,ix) in b['shots']:
        key=(b['name'].lower().replace(' ','').replace('.','').replace('dept','dept')+'.com'); 
        dom={'UNDERGOLD':'undergold.com','ELEVATED FAITH':'elevatedfaith.com','HELLSTAR':'hellstar.com','GALLERY DEPT.':'gallerydept.com'}[b['name']]
        p=f'{CS}/img/{dom.split(".")[0]}_{rk:03d}_{ix}.jpg'
        if not os.path.exists(p): continue
        im=Image.open(p).convert('RGB'); im.thumbnail((TW,TH)); S.paste(im,(x,yy+4))
        m=byrank[(dom,rk)]; cap=f"#{rk} {m['title']} ${m['price']} {'' if m['avail'] else 'SOLD OUT'}"
        if pal is None: pal=palette(p)
        for j,l in enumerate(wrap(d,cap,MK.F(17),TW)[:2]): d.text((x,yy+TH+8+j*20),l,font=MK.F(17),fill=INK)
        d.text((x,yy+TH+50),f"{dom}/products/{m['handle']}"[:44]+'..',font=MK.F(13),fill=GRY)
        x+=TW+8
        if x+TW>1990: break
    # palette
    px=2040; d.text((px,y+84),'Palette (sampled from thumbnails):',font=MK.F(20),fill=INK)
    for i,h in enumerate(pal or []): d.rectangle([px+i*150,y+114,px+i*150+130,y+160],fill=h,outline=(120,120,120)); d.text((px+i*150,y+166),h,font=MK.F(18),fill=GRY)
    ty=y+214; d.text((px,ty-6),'Takeaways',font=MK.F(24),fill=INK); ty+=30
    for t in b['take']:
        for j,l in enumerate(wrap(d,('- ' if True else '')+t,MK.F(19),W-px-40)): d.text((px,ty),l,font=MK.F(19),fill=GRY); ty+=23
        ty+=4
    y+=TH+330
d.text((20,y+10),'Notes: the "Underdog" brand from the brief could not be separately identified; Undergold is the measured reference. Follower/review figures: threads.com/@elevatedfaith, trustpilot.com/review/elevatedfaith.com, sprites.ai/elevated-faith-ads. Palette hexes are sampled from compressed JPEG thumbnails and are approximate.',font=MK.F(20),fill=GRY)
S=S.crop((0,0,W,y+60)); S.save(OUT+'/CASE-STUDY_selling-streetwear_reference-sheet.png'); print(S.size)
