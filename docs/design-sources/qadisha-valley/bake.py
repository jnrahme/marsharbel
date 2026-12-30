"""bake.py : what the page needs, out of the open Blender scene.
   run(out, cams, hours, samples, set_hour) ->
     qadisha-<cam>-<hour>.webp   the picture, lanterns and chapel dark
     qadisha-<cam>-data.webp     three grey fields under each other, half size: depth | light | order
     way-points.json             the path and the lanterns in thousandths of each picture
   The scene must hold: cameras of frame.py, a curve PATH, lights LANTERN_LIGHT_nn (order of the way), CHAPEL_LIGHT_*, glowing things in materials whose name starts with GLOW (lanterns, panes)."""
import sys; sys.path.insert(0,'/marsharbel-work/Motion-2026-12-29/terrain')
import bpy, numpy as np, math, json, os, subprocess, time, frame, mathutils
import OpenImageIO as oiio
TMP='/marsharbel-work/Motion-2026-12-29/terrain/tmp/'; os.makedirs(TMP,exist_ok=True)
def exr(p):
    """every channel of every part of the file (Blender 5 writes one part for each pass)"""
    i=oiio.ImageInput.open(p); d={}; n=0
    while i.seek_subimage(n,0):
        s=i.spec(); a=np.asarray(i.read_image(n,0,0,s.nchannels,'float')).reshape(s.height,s.width,s.nchannels); d.update({k:a[...,j] for j,k in enumerate(s.channelnames)}); n+=1
    i.close(); return d
def pick(d,*ends): return next(d[k] for k in d if any(k.endswith(e) for e in ends))
def png(p,a):
    a=np.asarray(a); s=oiio.ImageSpec(a.shape[1],a.shape[0],1 if a.ndim==2 else a.shape[2],'uint8'); o=oiio.ImageOutput.create(p); o.open(p,s); o.write_image(np.clip(a*255+.5,0,255).astype(np.uint8).reshape(a.shape[0],a.shape[1],-1)); o.close()
def webp(src,dst,q,*more): subprocess.run(['/opt/homebrew/bin/cwebp','-quiet','-m','6','-q',str(q),*more,src,'-o',dst],check=True); return os.path.getsize(dst)
def lamps(): return sorted([o for o in bpy.data.objects if o.type=='LIGHT' and o.name.startswith('LANTERN_LIGHT_')],key=lambda o:o.name)
def inside(): return [o for o in bpy.data.objects if o.type=='LIGHT' and o.name.startswith('CHAPEL_LIGHT')]
def glow(on):
    """lanterns, panes and their lights on or off"""
    for o in lamps()+inside(): o.hide_render=not on
    for m in bpy.data.materials:
        if m.name.startswith('GLOW') and m.node_tree:
            for n in m.node_tree.nodes:
                if n.type=='EMISSION' or n.type=='BSDF_PRINCIPLED':
                    k=n.inputs['Strength'] if n.type=='EMISSION' else n.inputs['Emission Strength']
                    if 'full' not in m: m['full']=k.default_value
                    k.default_value=m['full'] if on else 0
def half(a): h,w=a.shape[0]//2*2,a.shape[1]//2*2; a=a[:h,:w]; return (a[::2,::2]+a[1::2,::2]+a[::2,1::2]+a[1::2,1::2])/4
def way(k,n=56):
    c=bpy.data.objects['PATH']; me=c.to_mesh(); P=[c.matrix_world@v.co for v in me.vertices]; L=[0]
    for a,b in zip(P,P[1:]): L.append(L[-1]+(b-a).length)
    dg=bpy.context.evaluated_depsgraph_get(); out=[]
    def at(s):
        i=max(0,min(len(P)-2,int(np.searchsorted(L,s))-1)); t=(s-L[i])/max(1e-6,L[i+1]-L[i]); return P[i].lerp(P[i+1],t)
    def seen(p):
        q=p+mathutils.Vector((0,0,.5)); d=q.length; hit,loc,*_=bpy.context.scene.ray_cast(dg,mathutils.Vector((0,0,0)),q.normalized(),distance=d-1.2); return not hit
    f=frame.CAMS[k][0]/2/math.tan(math.radians(frame.CAMS[k][2]/2)); pts=[]
    for i in range(401):
        s=L[-1]*i/400; p=at(s); x,y,d=frame.pixel(k,*p); pts.append((s/L[-1],x,y,f/d,seen(p)))
    first=next((i for i,p in enumerate(pts) if p[2]<=1.02 and -.05<p[1]<1.05),0); pts=pts[first:]
    # evenly spread in the picture, not in metres
    w,h=frame.CAMS[k][:2]; D=[0]
    for a,b in zip(pts,pts[1:]): D.append(D[-1]+math.hypot((b[1]-a[1])*w,(b[2]-a[2])*h))
    take=[pts[int(np.searchsorted(D,D[-1]*i/(n-1)))] if i<n-1 else pts[-1] for i in range(n)]
    s0=pts[0][0]
    def prog(s): return float(np.interp(s,[p[0] for p in pts],[d/D[-1] for d in D]))
    lamp=[]
    for o in lamps():
        q=o.matrix_world.translation; s=min(range(401),key=lambda i:(at(L[-1]*i/400)-q).length)/400; x,y,d=frame.pixel(k,*q); lamp.append(dict(at=round(prog(s)*1000) if s>=s0 else 0,x=round(x*1000),y=round(y*1000),size=round(f/d*10)/10,seen=seen(q)))
    return dict(path=[[round(x*1000),round(y*1000),round(z*10)/10,int(v)] for _,x,y,z,v in take],lamps=lamp)
def data(k,out):
    s=bpy.context.scene; v=s.view_layers[0]; s.render.use_compositing=False; frame.aim(k); v.use_pass_z=True; v.use_pass_position=True
    keep=(s.cycles.samples,s.cycles.use_denoising); s.render.image_settings.media_type='MULTI_LAYER_IMAGE' if hasattr(s.render.image_settings,'media_type') else None; s.render.image_settings.file_format='OPEN_EXR_MULTILAYER'; s.render.image_settings.color_depth='32'
    s.cycles.samples=1; s.cycles.use_denoising=False; s.render.filepath=TMP+f'{k}-depth.exr'; bpy.ops.render.render(write_still=True); e=exr(s.render.filepath)
    pos=np.stack([pick(e,'Position.X'),pick(e,'Position.Y'),pick(e,'Position.Z')],-1); dist=np.linalg.norm(pos,axis=-1); sky=(pick(e,'Depth.Z','Depth.V','Z.V')>1e8)|(dist<1); dist=np.where(sky,40000,dist)
    depth=np.clip(np.log(np.maximum(dist,80)/80)/math.log(500),0,1); depth[sky]=1
    # only the lanterns and the chapel
    glow(True); w=s.world; s.world=bpy.data.worlds.new('dark'); s.world.color=(0,0,0); [setattr(n.inputs['Strength'],'default_value',0) for n in (s.world.node_tree.nodes if s.world.node_tree else []) if n.type=='BACKGROUND']; off=[o for o in bpy.data.objects if o.type=='LIGHT' and o not in lamps()+inside() and not o.hide_render]
    for o in off: o.hide_render=True
    other=[c for c in bpy.data.collections if c.name.startswith('VILLAGE_LIGHTS') and not c.hide_render]
    for c in other: c.hide_render=True
    s.cycles.samples=max(64,keep[0]); s.cycles.use_denoising=True; s.render.filepath=TMP+f'{k}-light.exr'; bpy.ops.render.render(write_still=True); e=exr(s.render.filepath)
    for o in off: o.hide_render=False
    for c in other: c.hide_render=False
    s.world=w; glow(False); s.cycles.samples,s.cycles.use_denoising=keep
    L=.3*pick(e,'Combined.R')+.59*pick(e,'Combined.G')+.11*pick(e,'Combined.B'); L=np.nan_to_num(L); top=np.percentile(L[L>1e-4],99.3) if (L>1e-4).any() else 1; L=np.clip(L/top,0,1)
    pts=json.load(open(out+'/way-points.json'))[k]; order=np.zeros(L.shape,np.float32); W=np.full(L.shape,1e-9,np.float32); ls=lamps()
    for o,q in zip(ls,pts['lamps']):
        p=np.array(o.matrix_world.translation); r2=((pos-p)**2).sum(-1); g=o.data.energy/(r2+.4)**1.6; order+=g*q['at']/1000; W+=g
    for o in inside():
        p=np.array(o.matrix_world.translation); r2=((pos-p)**2).sum(-1); g=o.data.energy/(r2+.4)**1.6; order+=g; W+=g
    order=np.clip(order/W,0,1); order[sky]=1
    a=np.concatenate([half(depth),np.sqrt(half(L)),half(order)],0); png(TMP+f'{k}-data.png',a); return webp(TMP+f'{k}-data.png',f'{out}/qadisha-{k}-data.webp',84)
def picture(k,hour,out,samples,q=74):
    s=bpy.context.scene; frame.aim(k); s.cycles.samples=samples; s.cycles.use_denoising=True; i=s.render.image_settings
    if hasattr(i,'media_type'): i.media_type='IMAGE'
    i.file_format='PNG'; i.color_mode='RGB'; i.color_depth='8'; s.render.filepath=TMP+f'{k}-{hour}.png'; bpy.ops.render.render(write_still=True); return webp(s.render.filepath,f'{out}/qadisha-{k}-{hour}.webp',q,'-sharp_yuv')
def run(out,cams=('wide','tall'),hours=('dawn','day','evening','night'),samples=128,set_hour=None,fields=True):
    os.makedirs(out,exist_ok=True); t=time.time(); glow(False); p=out+'/way-points.json'; J=json.load(open(p)) if os.path.exists(p) else {}
    for k in cams: J[k]=way(k)
    json.dump(J,open(p,'w'),separators=(',',':')); print('points',{k:len(v['lamps']) for k,v in J.items()},flush=True)
    for k in cams:
        if fields: print(k,'data',data(k,out),round(time.time()-t),flush=True)
        for h in hours: set_hour(h); glow(False); print(k,h,picture(k,h,out,samples),round(time.time()-t),flush=True)
