"""tone.py : puts the lights of lab.py together again with other strengths and shows them through Blender's own colour file. Blender's Python: $P tone.py
   import tone; L=tone.load('r1','wide','day'); img=tone.show(L, sun=(1.4,1.39,1.4), sky=2.26, seen=(..), air=1.4, look='AgX - High Contrast')"""
import sys, os, numpy as np, OpenImageIO as oiio, PyOpenColorIO as ocio
D='/marsharbel-work/Motion-2026-12-29/terrain/valley2/'
CFG=ocio.Config.CreateFromFile('/Applications/Blender.app/Contents/Resources/5.3/datafiles/colormanagement/config.ocio')
def exr(p):
    i=oiio.ImageInput.open(p); d={}; n=0
    while i.seek_subimage(n,0):
        s=i.spec(); a=np.asarray(i.read_image(n,0,0,s.nchannels,'float')).reshape(s.height,s.width,s.nchannels); d.update({k:a[...,j] for j,k in enumerate(s.channelnames)}); n+=1
    i.close(); return d
def load(name,cam,hour):
    e=exr(f'{D}tmp/{name}-{cam}-{hour}.exr'); out={}
    def rgb(tag): k=[x for x in e if x.split('.')[-2]==tag]; return np.stack([e[next(x for x in k if x.endswith('.'+c))] for c in 'RGB'],-1)
    for t in ('Combined','Combined_sun','Combined_sky','Combined_lamps','Combined_village'):
        try: out[t.replace('Combined_','').replace('Combined','all')]=rgb(t)
        except Exception as x: print('no',t,x)
    z=next(e[k] for k in e if k.split('.')[-2]=='Depth'); out['z']=z; out['isky']=z>1e8; out['keys']=sorted(e)
    out['air']=out['all']-sum(out[k] for k in ('sun','sky','lamps','village') if k in out); return out
def view(a,look='AgX - Medium High Contrast'):
    t=ocio.DisplayViewTransform(); t.setSrc('Linear Rec.709'); t.setDisplay('sRGB'); t.setView('AgX'); g=ocio.LegacyViewingPipeline(); g.setDisplayViewTransform(t); g.setLooksOverrideEnabled(True); g.setLooksOverride(look); p=g.getProcessor(CFG,CFG.getCurrentContext()).getDefaultCPUProcessor(); b=np.ascontiguousarray(np.maximum(a,0).astype(np.float32)).copy(); p.applyRGB(b); return np.clip(b,0,1)
def mix(L,sun=1.,sky=1.,seen=1.,air=1.,lamps=1.,village=1.):
    m=L['isky'][...,None]; f=lambda v:np.asarray(v,np.float32)
    return L['sun']*f(sun)+np.where(m,L['sky']*f(seen),L['sky']*f(sky))+L['air']*f(air)+L['lamps']*f(lamps)+L['village']*f(village)
def write(p,a,q=93):
    a=np.clip(np.asarray(a)*255+.5,0,255).astype(np.uint8); s=oiio.ImageSpec(a.shape[1],a.shape[0],3,'uint8'); s.attribute('Compression',f'jpeg:{q}') if p.endswith('jpg') else None; o=oiio.ImageOutput.create(p); o.open(p,s); o.write_image(np.ascontiguousarray(a)); o.close()
def m(img,x0,x1,y0,y1,full=(1920,860)):
    h,w=img.shape[:2]; fx=w/full[0]; fy=h/full[1]; return img[int(y0*fy):int(y1*fy),int(x0*fx):int(x1*fx)]
