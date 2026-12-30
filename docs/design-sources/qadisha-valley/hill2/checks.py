"""checks.py : two questions to the finished hill.blend. 1. Does anything hang in the air above the skyline? Renders the cover of HILL alone and looks for pieces that do not touch the rest. 2. Is every lantern seen from the eye, from its foot to its roof?"""
import sys; T='/marsharbel-work/Motion-2026-12-29/terrain/'; sys.path[:0]=[T,T+'hill2']
import bpy, numpy as np, frame, light, mathutils, os, OpenImageIO as oiio
os.makedirs(T+'hill2/tmp',exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=T+'hill2/hill.blend'); s=bpy.context.scene; frame.cameras(); frame.gpu(); light.set_hour('day'); s.render.film_transparent=True; s.cycles.samples=24; s.cycles.use_denoising=False; s.render.use_compositing=False; s.cycles.transparent_max_bounces=24; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
for k in ('wide','tall'):
    frame.aim(k); s.render.filepath=T+f'hill2/tmp/cover-{k}.png'; bpy.ops.render.render(write_still=True); a=oiio.ImageInput.open(s.render.filepath).read_image()[...,3]>.12; h,w=a.shape; lab=np.zeros((h,w),int); n=0; out=[]
    par=[0]
    def root(i):
        while par[i]!=i: par[i]=par[par[i]]; i=par[i]
        return i
    for y in range(h):      # rows of cover, joined with the row above
        r=np.flatnonzero(np.diff(np.r_[0,a[y].astype(int),0]))
        for i,j in zip(r[::2],r[1::2]):
            up=set(lab[y-1,max(0,i-1):j+1])-{0} if y else set()
            if up: q=[root(u) for u in up]; m=min(q); [par.__setitem__(u,m) for u in q]
            else: par.append(len(par)); m=len(par)-1
            lab[y,i:j]=m
    R=np.array([root(i) for i in range(len(par))]); lab=R[lab]; ids,c=np.unique(lab[lab>0],return_counts=True); big=ids[np.argmax(c)]
    for i,q in zip(ids,c):
        if i!=big and q>5:
            y,x=np.nonzero(lab==i)
            if y.max()<h-1 and x.min()>0 and x.max()<w-1: out.append((int(q),round(float(x.mean()/w),3),round(float(y.mean()/h),3)))
    print('ISLANDS',k,sorted(out,reverse=True)[:12])
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); half=[]
for o in sorted([o for o in bpy.data.objects if o.name.startswith('LANTERN_') and o.name[8:].isdigit()],key=lambda o:o.name):
    p=o.matrix_world.translation; n=0
    for dz in (.05,.15,.25,.35,.42): q=p+mathutils.Vector((0,0,dz)); n+=s.ray_cast(dg,mathutils.Vector((0,0,0)),q.normalized(),distance=q.length-.25)[0]
    if n>1: half.append((o.name,n))
print('LANTERNS',sum(o.name.startswith('LANTERN_') and o.name[8:].isdigit() for o in bpy.data.objects),'partly hidden:',half)
