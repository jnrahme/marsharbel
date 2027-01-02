# True-scale (size M) flat mockups with print boxes for the streetwear direction. Simplified outlines with real spec dimensions.
import sys; sys.path.insert(0,'/workspace/marsharbel-designer/drop002-2026-11-26/src')
import numpy as np, math
from PIL import Image, ImageDraw
import mock2 as MK
CALL=MK.CALL
def hexrgb(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16) for i in (0,2,4))
GL={ # print-area assumptions per garment (inches): (back_w,back_h,back_top_below_collar_or_hoodseam, front_w,front_h,front_top_below_collar, front_assumed?)
 'MC1087':dict(back=(12,16,3.0),front=(12,16,1.0),link='https://www.printful.com/custom/mens/t-shirts/mens-box-tee-cotton-heritage-mc1087'),
 'BC3010':dict(back=(12,16,3.0),front=(12,16,1.0),link='https://www.printful.com/custom/womens/shirts/unisex-oversized-boxy-tee-bella-canvas-3010'),
 'BC4719':dict(back=(12,16,6.75),front=(12,16,1.0),link='https://www.printful.com/custom/mens/hoodies/unisex-oversized-heavyweight-hoodie-bella-canvas-4719'),
 'BC3501':dict(back=(12,16,3.0),front=(12,16,1.0),link=''),
 'M2580':dict(back=(12,16,6.75),front=(12,16,1.0),link=''),
 'BC3001':dict(back=(12,16,3.0),front=(12,16,1.0),link=''),
}
def paste_art(im,path,w_in,h_in,xc,top,cx,oy,ppi,file_ppi=300):
    a=Image.open(path).convert('RGBA'); a=a.resize((round(a.width/file_ppi*ppi),round(a.height/file_ppi*ppi)),Image.LANCZOS)
    im.paste(a,(round(cx+xc*ppi-a.width/2),round(oy+top*ppi)),a)
def view(key,hexcol,back=None,front=None,sleeves=None,ppi=30,notes=True,box=True):
    """returns (front_img, back_img) of the garment with art + print boxes."""
    col=hexrgb(hexcol) if isinstance(hexcol,str) else hexcol; g=MK.G[key]; cfg=GL[key]; hood=key in MK.HOODIES
    out=[]
    fs=max(11,int(0.40*ppi)); Fn=MK.F(fs)
    fr,d,cx,oy,seam=MK.garment(ppi,key,'front',col)
    if front:
        ftop=seam+cfg['front'][2]; fw,fh=cfg['front'][0],cfg['front'][1]
        paste_art(fr,front,fw,fh,0,ftop,cx,oy,ppi)
        if box:
            d.rectangle([cx-fw/2*ppi,oy+ftop*ppi,cx+fw/2*ppi,oy+(ftop+fh)*ppi],outline=CALL,width=1)
            d.text((cx-fw/2*ppi,oy+ftop*ppi-4),f'front area {fw:g} x {fh:g} in (ASSUMED) · top {cfg["front"][2]:.1f} in below collar',font=Fn,fill=CALL,anchor='ld')
    if sleeves:
        for p,xs,ys in ((sleeves[0],-(g['body'][2][0]-2.6),g['body'][2][1]-1.2),(sleeves[1],(g['body'][2][0]-2.6),g['body'][2][1]-1.2)):
            paste_art(fr,p,0,0,xs,ys,cx,oy,ppi)
    if hood: MK.hood_down  # hood-down overlay only on back
    bk,d2,cx2,oy2,seam2=MK.garment(ppi,key,'back',col)
    if back:
        btop=seam2+cfg['back'][2]; bw,bh=cfg['back'][0],cfg['back'][1]
        paste_art(bk,back,bw,bh,0,btop,cx2,oy2,ppi)
        bot=btop+bh; gap=g['length']-bot
        if box:
            d2.rectangle([cx2-bw/2*ppi,oy2+btop*ppi,cx2+bw/2*ppi,oy2+bot*ppi],outline=CALL,width=1)
            lab=f'back area {bw:g} x {bh:g} in · {"%.2f in below hood seam"%cfg["back"][2] if hood else "%.1f in below collar"%cfg["back"][2]} (ASSUMED)'
            d2.text((cx2-bw/2*ppi,oy2+btop*ppi-4),lab,font=Fn,fill=CALL,anchor='ld')
            d2.text((cx2+bw/2*ppi+4,oy2+(bot-0.1)*ppi),f'ends {gap:.1f} in above hem' + (f' ({gap-g.get("hem_rib",0):.1f} above rib)' if hood else ''),font=Fn,fill=CALL,anchor='lb')
        if hood: MK.hood_down(d2,cx2,oy2,ppi)
    return fr,bk,dict(back_top=cfg['back'][2]+seam2,back_bot=cfg['back'][2]+seam2+cfg['back'][1],length=g['length'],seam=seam2)
def pair(key,hexcol,back,front,title,sleeves=None,ppi=30,footer=None,bg=MK.BG):
    fr,bk,info=view(key,hexcol,back,front,sleeves,ppi)
    W_=fr.width+bk.width+ppi; H_=max(fr.height,bk.height)+int(1.9*ppi)
    S=Image.new('RGB',(W_,H_),bg); S.paste(fr,(0,int(1.3*ppi))); S.paste(bk,(fr.width+ppi,int(1.3*ppi))); D=ImageDraw.Draw(S)
    D.text((ppi*0.5,int(0.35*ppi)),title,font=MK.F(int(0.44*ppi)),fill=(40,40,40))
    if footer: D.text((ppi*0.5,H_-int(0.25*ppi)),footer,font=MK.F(int(0.36*ppi)),fill=(90,90,90),anchor='ls')
    return S
