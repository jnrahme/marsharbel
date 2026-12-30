"""look.py : pictures side by side, and numbers out of them. Runs with Blender's own Python (numpy, OpenImageIO):
   P=/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13
   $P look.py sheet out.jpg cols "a.jpg[@x0,x1,y0,y1][*zoom]" b.jpg ...     crops in picture points, zoom by a number (nearest above 1, Lanczos below)
   $P look.py stat "a.jpg@x0,x1,y0,y1" ...                                  hue, saturation, light, share of black, share of grey stone, fine : blotch
"""
import sys, numpy as np, OpenImageIO as oiio, colorsys
def read(p):
    b=oiio.ImageBuf(p); a=b.get_pixels(oiio.FLOAT); a=a.reshape(b.spec().height,b.spec().width,-1); return (np.repeat(a,3,2) if a.shape[2]==1 else a[...,:3]).astype(np.float32)
def write(p,a,q=92):
    a=np.clip(np.asarray(a)*255+.5,0,255).astype(np.uint8); s=oiio.ImageSpec(a.shape[1],a.shape[0],3,'uint8'); s.attribute('CompressionQuality',q); s.attribute('Compression',f'jpeg:{q}') if p.endswith('jpg') else None; o=oiio.ImageOutput.create(p); o.open(p,s); o.write_image(np.ascontiguousarray(a)); o.close()
def resize(a,w,h,f='lanczos3'):
    b=oiio.ImageBuf(np.ascontiguousarray(a)); r=oiio.ImageBufAlgo.resize(b,f,roi=oiio.ROI(0,w,0,h,0,1,0,a.shape[2])); return r.get_pixels(oiio.FLOAT).reshape(h,w,-1)
def part(t):
    """a.jpg@x0,x1,y0,y1*zoom"""
    z=1.
    if '*' in t: t,z=t.rsplit('*',1); z=float(z)
    if '@' in t: p,c=t.rsplit('@',1); a=read(p); x0,x1,y0,y1=[int(float(v)) for v in c.split(',')]; a=a[y0:y1,x0:x1]
    else: a=read(t)
    if z>1 and z==int(z): a=a.repeat(int(z),0).repeat(int(z),1)
    elif z!=1: a=np.clip(resize(a,round(a.shape[1]*z),round(a.shape[0]*z)),0,1)
    return a
def sheet(out,cols,L,gap=6):
    I=[part(t) for t in L]; R=[I[k:k+cols] for k in range(0,len(I),cols)]; W=max(sum(i.shape[1]+gap for i in r)-gap for r in R); H=sum(max(i.shape[0] for i in r)+gap for r in R)-gap; m=np.full((H,W,3),.08,np.float32); y=0
    for r in R:
        x=0
        for i in r: m[y:y+i.shape[0],x:x+i.shape[1]]=i; x+=i.shape[1]+gap
        y+=max(i.shape[0] for i in r)+gap
    write(out,m); print(out,W,'x',H)
def gauss(a,s):
    r=int(s*3.5)+1; k=np.exp(-.5*(np.arange(-r,r+1)/s)**2); k/=k.sum()
    for ax in (0,1): p=np.concatenate([np.take(a,[0]*r,ax),a,np.take(a,[-1]*r,ax)],ax); a=np.apply_along_axis(lambda v:np.convolve(v,k,'valid'),ax,p)
    return a
def lin(a): return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def stat(a):
    L=a@np.array([.299,.587,.114]); mx,mn=a.max(-1),a.min(-1); sat=(mx-mn)/np.maximum(mx,1e-4); m=a.reshape(-1,3).mean(0); h,s,v=colorsys.rgb_to_hsv(*map(float,m))
    b1=L-gauss(L,1.); b8=gauss(L,4.)-gauss(L,8.); f1=float(b1.std()/b8.std())       # one picture point against blotches of about eight
    dx=np.abs(np.diff(L,axis=1)).mean()/max(L.mean(),1e-4)
    grey=(sat<.24)&(L>.33)
    return dict(hue=round(h*360,1),sat=round(s,3),light=round(float(L.mean())*255,1),lin=round(float(lin(a).mean()),4),black=round(float((L*255<16).mean()),3),grey=round(float(grey.mean()),3),fine=round(f1,2),grain=round(float(dx),3),spread=round(float(L.std()/max(L.mean(),1e-4)),3))
if __name__=='__main__':
    if sys.argv[1]=='sheet': sheet(sys.argv[2],int(sys.argv[3]),sys.argv[4:])
    else:
        for t in sys.argv[2:]: print(t.split('/')[-1].ljust(44),stat(part(t)))
