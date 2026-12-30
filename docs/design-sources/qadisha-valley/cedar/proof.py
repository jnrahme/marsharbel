"""proof.py : looks at the cedars and the chapel. Blender -b --factory-startup --python proof.py -- <what> [spp=96]
  cedars   every cedar one and a half times its true size, before the evening sky and in the sun -> proof/cedars-evening.jpg, cedars-sun.jpg
  true     every cedar in the four hours at its true size in the wide picture (1:1) -> proof/cedars-true-size.png
  chapel   the chapel on the hillside, four hours, dark and lit, 1:1 and three times -> proof/chapel-true-size.png, chapel-x3.jpg
  place    the two whole pictures, hours=dawn,day,evening,night cams=wide,tall -> proof/place-<cam>-<hour>.jpg
`chapel` and `place` need hill/hill.blend of the neighbour (only read); valley/valley.blend stands behind if it is there (valley=0 leaves it out: less memory), otherwise the bare ground."""
import sys, os; T='/marsharbel-work/Motion-2026-12-29/terrain/'; sys.path[:0]=[T,T+'hill',T+'cedar']; sys.argv.append('--look')
import warnings; warnings.filterwarnings('ignore'); import bpy, numpy as np, math, time, shutil, frame, light, stage, use
import OpenImageIO as oiio
A=[a for a in sys.argv[sys.argv.index('--')+1:] if a!='--look']; what=A[0]; K=dict(a.split('=',1) for a in A[1:]); OUT=T+'cedar/proof/'; os.makedirs(OUT,exist_ok=True); TMP=OUT+f'tmp{os.getpid()}/'; os.makedirs(TMP); t0=time.time(); HOURS=K.get('hours','dawn,day,evening,night').split(',')
def read(p): b=oiio.ImageBuf(p); return np.asarray(b.get_pixels(oiio.UINT8))[...,:3]
def write(p,a,q=92): b=oiio.ImageBuf(oiio.ImageSpec(a.shape[1],a.shape[0],3,'uint8')); b.set_pixels(oiio.ROI(),np.ascontiguousarray(a)); b.specmod().attribute('CompressionQuality',q); b.write(p); print(p,a.shape[1],a.shape[0],os.path.getsize(p)//1024,'KB',flush=True)
def sheet(rows,gap=6,bg=24):
    """pictures side by side at their own size, nothing is scaled"""
    R=[]
    for r in rows: h=max(a.shape[0] for a in r); R.append(np.concatenate([np.concatenate([np.concatenate([np.full((h-a.shape[0],a.shape[1],3),bg,np.uint8),a]),np.full((h,gap,3),bg,np.uint8)],1) for a in r],1))
    w=max(a.shape[1] for a in R); return np.concatenate([np.concatenate([np.concatenate([a,np.full((a.shape[0],w-a.shape[1],3),bg,np.uint8)],1),np.full((gap,w,3),bg,np.uint8)]) for a in R])
def shot(name): s=bpy.context.scene; i=s.render.image_settings; i.file_format='PNG'; i.color_mode='RGB'; s.render.filepath=TMP+name+'.png'; bpy.ops.render.render(write_still=True); return read(TMP+name+'.png')
def trees():
    bpy.ops.wm.read_factory_settings(use_empty=True); c=use._bring('cedar.blend','CEDARS'); bpy.context.scene.collection.children.link(c); stage.setup(int(K.get('spp','96'))); stage.ground(); L=list(c.objects)
    for o in L: o.location=(0,0,0); o.hide_render=True
    return L
TURN=dict(CEDAR_5_TALL=270,CEDAR_6_OLD=90,CEDAR_3_GROWN=45,CEDAR_4_GROWN=90,CEDAR_1_YOUNG=0,CEDAR_2_YOUNG=225,CEDAR_7_VETERAN=225)
def tile(o,ppm,air=1.2):
    o.hide_render=False; o.rotation_euler.z=math.radians(TURN[o.name]); H=o['height_m']; W=2*o['reach_m']; stage.camera((0,0,H/2+.2),ppm,int((W+air)*ppm),int((H+air)*ppm)); a=shot(o.name); o.hide_render=True; return a
def hillside():
    bpy.ops.wm.open_mainfile(filepath=T+'hill/hill.blend'); s=bpy.context.scene; import kit; use.chapel(); use.cedars(); frame.cameras(); stage.setup(int(K.get('spp','160'))); s.cycles.transparent_max_bounces=24; s.render.use_persistent_data=True
    if os.path.exists(T+'valley/valley.blend') and K.get('valley','1')=='1':
        with bpy.data.libraries.load(T+'valley/valley.blend') as (a,b): b.collections=['VALLEY']
        s.collection.children.link(b.collections[0]); print('scene with the valley',round(time.time()-t0,1),flush=True); return
    def col(m):
        p=m.world(); n=m.xyz(m.normal())[2]; z=m.xyz(p)[2]; c=m.ramp(n,[(.78,(.36,.30,.24)),(.93,(.085,.10,.045))]); c=m.mix(m.rng(m.noise(p,.012,8,.7),.40,.62),c,(.14,.125,.075)); k=m.rng(m.math('ADD',z,m.math('MULTIPLY',m.noise(p,.004,8,.7),260)),560,800); return m.mix(k,c,(.84,.87,.92))
    m=kit.Mat('far'); c=col(m); m.surface(Roughness=.95); c,e=light.air(m.t,c); m.put(m.b.inputs['Emission Color'],e); m.b.inputs['Emission Strength'].default_value=1; m.put(m.b.inputs['Base Color'],c)
    x=np.arange(-13000,13001,48); y=np.concatenate([np.arange(700,6000,24),np.arange(6000,26000,60)]); X,Y=np.meshgrid(x,y); h,w=X.shape; i=(np.arange(h-1)[:,None]*w+np.arange(w-1)).ravel(); kit.obj('FAR',kit.mesh('FAR',np.stack([X,Y,frame.height(X,Y)],-1).reshape(-1,3),[np.stack([i,i+1,i+w+1,i+w],-1)],True,[m.m]),s.collection); print('scene',round(time.time()-t0,1),flush=True)
def lamps(on):
    import hill; use.lit(on); hill.lit(on)
if what=='cedars':
    L=trees()
    for hour,name in (('evening','cedars-evening'),('day','cedars-sun')): stage.light(hour); a=[tile(o,44.7/2) for o in L]; write(OUT+name+".jpg",sheet([a[:5],a[5:]]))
elif what=='true':
    L=trees(); R=[]
    for hour in HOURS: stage.light(hour); R.append([tile(o,14.9) for o in L])
    write(OUT+'cedars-true-size.png',sheet(R))
elif what=='chapel':
    hillside(); s=bpy.context.scene; s.render.use_border=s.render.use_crop_to_border=True; s.render.border_min_x,s.render.border_max_x=.655,.795; s.render.border_min_y,s.render.border_max_y=.33,.54
    for k,name in ((1,'chapel-true-size.png'),(3,'chapel-x3.jpg')):
        R=[[],[]]
        for hour in HOURS:
            light.set_hour(hour); frame.aim('wide',k)
            for on in (0,1): lamps(bool(on)); R[on].append(shot(f'{k}{hour}{on}')); print(k,hour,on,round(time.time()-t0,1),flush=True)
        write(OUT+name,sheet(R if k==1 else [[R[0][i],R[1][i]] for i in range(len(HOURS))]))
elif what=='place':
    hillside(); lamps(K.get('lamps','1')=='1')
    for hour in HOURS:
        light.set_hour(hour)
        for c in K.get('cams','wide,tall').split(','): frame.aim(c); write(OUT+f'place-{c}-{hour}.jpg',shot(c+hour)); print(round(time.time()-t0,1),flush=True)
shutil.rmtree(TMP)
