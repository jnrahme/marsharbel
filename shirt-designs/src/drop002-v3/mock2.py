# True-scale flat garment previews (size M) for DROP 002. Not photographs; simplified outlines with real dimensions.
import glob, math, numpy as np
from PIL import Image, ImageDraw, ImageFont
AN='/usr/share/fonts/truetype/sand-box/google/Anton/Anton-Regular.ttf'
AR=glob.glob('/usr/share/fonts/truetype/sand-box/google/Archivo/Archivo-VariableFont*')[0]
BG=(232,226,214); CALL=(214,72,38); BLACK=(26,26,28); LIGHT=(238,236,230)
def F(sz,p=AR): return ImageFont.truetype(p,sz)
# garment specs (inches). origin = HPS line centre, y down
G={
 'BC3001':dict(name='Bella+Canvas 3001 tee · M',half=10.0,length=29.0,neck=3.5,fdrop=2.6,bdrop=0.6,rib=0.65,
     body=[(3.5,0),(9.0,1.5),(15.0,7.6),(12.2,10.4),(10.0,9.0),(10.0,29.0)],back_top=3.0,front_top=3.0),
 'BC3501':dict(name='Bella+Canvas 3501 long sleeve · M',half=10.0,length=29.0,neck=3.5,fdrop=2.6,bdrop=0.6,rib=0.65,
     body=[(3.5,0),(9.0,1.5),(17.0,23.5),(19.6,25.6),(17.4,26.9),(10.4,10.0),(10.0,9.0),(10.0,29.0)],back_top=3.0,front_top=3.0),
 'M2580':dict(name='Cotton Heritage M2580 hoodie · M',half=10.75,length=27.0,neck=3.9,fdrop=3.4,bdrop=0.9,rib=0.0,
     body=[(3.9,0),(9.6,1.8),(17.2,22.5),(19.4,24.8),(17.0,25.9),(11.0,10.5),(10.75,9.5),(10.75,27.0)],back_top=6.75,front_top=3.4,hem_rib=2.5,cuff=2.5),
}
HOODIES=('M2580','BC4719')
G['MC1087']=dict(name='Cotton Heritage MC1087 box tee · M (Printful 917)',half=12.0,length=29.25,neck=3.7,fdrop=2.8,bdrop=0.6,rib=0.7,
     body=[(3.7,0),(12.9,1.4),(21.3,5.9),(16.6,10.9),(12.0,9.8),(12.0,29.25)],back_top=3.0,front_top=3.0)
G['BC3010']=dict(name='Bella+Canvas 3010 oversized boxy tee · M (Printful 1592)',half=10.56,length=28.0,neck=3.7,fdrop=2.8,bdrop=0.6,rib=0.7,
     body=[(3.7,0),(11.4,1.4),(18.9,5.4),(14.2,10.3),(10.56,9.5),(10.56,28.0)],back_top=3.0,front_top=3.0)
G['BC4719']=dict(name='Bella+Canvas 4719 oversized heavyweight hoodie · M (Printful 892)',half=11.75,length=28.5,neck=4.2,fdrop=3.6,bdrop=1.0,rib=0.0,
     body=[(4.2,0),(10.8,1.9),(19.0,23.5),(21.4,26.0),(19.0,27.2),(12.2,11.0),(11.75,10.0),(11.75,28.5)],back_top=6.75,front_top=3.4,hem_rib=2.5,cuff=2.5)
def garment(ppi,key,view,colour,ml=2.0,mr=2.0,top=3.2,bottom=1.4):
    g=G[key]; span=max(x for x,y in g['body'])
    w=int((2*span+ml+mr)*ppi); h=int((g['length']+top+bottom)*ppi)
    im=Image.new('RGB',(w,h),BG); d=ImageDraw.Draw(im); cx=(ml+span)*ppi; oy=top*ppi
    P=lambda x,y:(cx+x*ppi,oy+y*ppi)
    pts=[P(x,y) for x,y in g['body']]+[P(-x,y) for x,y in reversed(g['body'])]
    d.polygon(pts,fill=colour)
    dark=sum(colour)<300; edge=tuple(int(c*0.72) for c in colour) if not dark else tuple(min(255,c+22) for c in colour)
    d.line(pts+[pts[0]],fill=edge,width=max(1,ppi//18))
    if key in HOODIES:
        hr=g['hem_rib']; d.line([P(-g['half'],g['length']-hr),P(g['half'],g['length']-hr)],fill=edge,width=max(1,ppi//18))
        for s in (1,-1):
            x0,y0=g['body'][3]; x1,y1=g['body'][4]
            t=g['cuff']/math.hypot(x1-x0,y1-y0)
            # cuff line approx parallel to sleeve end
            ax,ay=g['body'][2]; bx,by=g['body'][5]
            d.line([P(s*(x0-(x0-ax)*0.1),y0-(y0-ay)*0.1),P(s*(x1-(x1-bx)*0.1),y1-(y1-by)*0.1)],fill=edge,width=max(1,ppi//18))
    else:
        if key=='BC3501':
            for s in (1,-1):
                d.line([P(s*17.0*0.98+ s*0.0,23.5-2.0),P(s*(17.4-1.2),26.9-2.2)],fill=edge,width=max(1,ppi//18))
    nk=g['neck']; drop=g['fdrop'] if view=='front' else g['bdrop']; rib=g['rib']
    def arc(rx,dy,n=60): return [P(rx*math.cos(t),dy*math.sin(t)) for t in np.linspace(0,math.pi,n)]
    if key in HOODIES:
        # hood: front view shows the hood opening behind; back view shows the hood lying flat
        hood_c=tuple(int(c*0.86) for c in colour) if not dark else tuple(min(255,c+10) for c in colour)
        if view=='front':
            d.polygon([P(-6.2,0.4),P(-5.6,-2.8),P(-3.0,-3.1),P(3.0,-3.1),P(5.6,-2.8),P(6.2,0.4)],fill=hood_c,outline=edge)
            d.polygon(arc(nk,drop)+[P(-nk,-0.1),P(nk,-0.1)],fill=tuple(int(c*0.55) for c in colour) if not dark else (12,12,13))
            # pouch
            d.polygon([P(-6.5,17.0),P(6.5,17.0),P(7.8,24.2),P(-7.8,24.2)],outline=edge,width=max(1,ppi//18))
            for s in ((1,-1) if key!='BC4719' else ()): d.line([P(s*0.9,drop+0.2),P(s*1.1,drop+9.0)],fill=(200,200,200) if dark else (90,90,90),width=max(1,ppi//14))
        else:
            d.polygon([P(-6.8,0.2),P(-6.0,-2.6),P(-2.5,-3.0),P(2.5,-3.0),P(6.0,-2.6),P(6.8,0.2)],fill=hood_c,outline=edge)
    else:
        rcol=tuple(min(255,int(c*1.18)+8) for c in colour) if dark else tuple(int(c*0.9) for c in colour)
        d.polygon(arc(nk+rib,drop+rib)+[P(-nk-rib,-0.01),P(nk+rib,-0.01)],fill=rcol)
        d.polygon(arc(nk,drop)+[P(-nk,-0.3),P(nk,-0.3)],fill=tuple(int(c*0.55) for c in colour) if view=='front' else tuple(int(c*0.8) for c in colour))
        d.rectangle([P(-nk-rib-0.2,-0.6),P(nk+rib+0.2,0)],fill=BG)
    seam=drop+rib
    return im,d,cx,oy,seam
def paste(im,path,xc_in,y_in,cx,oy,ppi):
    a=Image.open(path).convert('RGBA'); pw=a.width/300*ppi; ph=a.height/300*ppi
    a=a.resize((max(1,round(pw)),max(1,round(ph))),Image.LANCZOS); x=round(cx+xc_in*ppi-pw/2); y=round(oy+y_in*ppi); im.paste(a,(x,y),a); return x,y,pw,ph
def hood_down(d,cx,oy,ppi):
    P=lambda x,y:(cx+x*ppi,oy+y*ppi); pts=[P(-6.6,0.3),P(-6.9,4.0),P(-4.6,8.6),P(0,10.0),P(4.6,8.6),P(6.9,4.0),P(6.6,0.3)]
    for a,b in zip(pts,pts[1:]):
        L=math.hypot(b[0]-a[0],b[1]-a[1]); n=max(2,int(L//8))
        for i in range(0,n,2): t0=i/n; t1=min(1,(i+1)/n); d.line([(a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0),(a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1)],fill=CALL,width=2)
def render(ppi,key,view,colour,art=None,sleeves=None,notes=True):
    g=G[key]; im,d,cx,oy,seam=garment(ppi,key,view,colour)
    fs=max(12,int(0.42*ppi))
    if view=='back' and art:
        top=g['back_top']+(0 if key not in HOODIES else 0)+seam
        if key in HOODIES: top=g['back_top']+seam
        x,y,pw,ph=paste(im,art,0.0,top,cx,oy,ppi); bot=top+16.0
        if notes:
            d.line([(cx-6*ppi,oy+top*ppi),(cx-6*ppi-0.4*ppi,oy+top*ppi)],fill=CALL,width=2)
            gap=g['length']-(g.get('hem_rib',0))-bot
            d.text((cx+6.2*ppi,oy+(bot-0.2)*ppi),f'print ends {g["length"]-bot:.1f} in above hem' if key not in HOODIES else f'print ends {gap:.1f} in above rib',font=F(fs),fill=CALL,anchor='ld')
            d.text((cx-6.1*ppi,oy+top*ppi-4),f'12 x 16 in · {top-seam:.2f} in below collar' if key not in HOODIES else f'12 x 16 in · {top-seam:.2f} in below hood seam',font=F(fs),fill=CALL,anchor='ld')
            if key in HOODIES: hood_down(d,cx,oy,ppi)
    if view=='front' and art:
        paste(im,art,4.0,seam+g['front_top'],cx,oy,ppi)
    if sleeves and view=='front':
        for p,xs,ys in ((sleeves[0],+12.6,4.6),(sleeves[1],-12.6,4.6)) if key=='BC3001' else ((sleeves[0],+13.2,8.5),(sleeves[1],-13.2,8.5)):
            paste(im,p,xs,ys,cx,oy,ppi)
    return im
