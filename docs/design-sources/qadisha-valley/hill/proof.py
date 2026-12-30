"""proof.py : looks at the hillside. Blender -b --factory-startup --python proof.py -- hours=day,night cams=wide,tall scale=.5 spp=48 out=name [crop=x0,x1,y0,y1] [lamps=1] [only=1 : everything dark except the lanterns] [bare=1 : no stand-ins]
The valley behind is only the bare ground until valley.blend is there; chapel and cedars are taken from the neighbours when they exist."""
import sys; T='/marsharbel-work/Motion-2026-12-29/terrain/'; sys.path[:0]=[T,T+'hill']
import os; os.environ.setdefault('CYCLES_CONCURRENT_STATES_MAX','2097152')      # the renderer takes 5 GB more for itself without this
import warnings; warnings.filterwarnings('ignore'); import bpy, numpy as np, math, time, frame, light, mathutils, kit
A=dict(a.split('=',1) for a in sys.argv[sys.argv.index('--')+1:] if '=' in a) if '--' in sys.argv else {}; t0=time.time()
def bring(path,name):
    with bpy.data.libraries.load(path) as (a,b): b.collections=[c for c in a.collections if c==name]
    for c in b.collections: bpy.context.scene.collection.children.link(c)
    return b.collections
def plain(name,col,air=False,f=None):
    m=kit.Mat(name); c=f(m) if f else col; m.surface(Roughness=.95)
    if air: c,e=light.air(m.t,c); m.put(m.b.inputs['Emission Color'],e); m.b.inputs['Emission Strength'].default_value=1
    m.put(m.b.inputs['Base Color'],c); return m.m
def far_ground():
    def col(m):
        p=m.world(); n=m.xyz(m.normal())[2]; z=m.xyz(p)[2]; c=m.ramp(n,[(.78,(.36,.30,.24)),(.93,(.085,.10,.045))]); c=m.mix(m.rng(m.noise(p,.012,8,.7),.40,.62),c,(.14,.125,.075)); k=m.rng(m.math('ADD',z,m.math('MULTIPLY',m.noise(p,.004,8,.7),260)),560,800); return m.mix(k,c,(.84,.87,.92))
    x=np.concatenate([np.arange(-13000,13001,48)]); y=np.concatenate([np.arange(700,6000,24),np.arange(6000,26000,60)]); X,Y=np.meshgrid(x,y); h,w=X.shape; i=(np.arange(h-1)[:,None]*w+np.arange(w-1)).ravel()
    o=kit.obj('FAR',kit.mesh('FAR',np.stack([X,Y,frame.height(X,Y)],-1).reshape(-1,3),[np.stack([i,i+1,i+w+1,i+w],-1)],True,[plain('far',None,True,col)]),bpy.context.scene.collection)
def chapel():
    if os.path.exists(T+'cedar/chapel.blend') and A.get('chapel')!='box': c=bring(T+'cedar/chapel.blend','CHAPEL'); e=bpy.data.objects.new('CH',None); bpy.context.scene.collection.objects.link(e); [setattr(o,'parent',e) for o in c[0].all_objects if o.parent is None]; e.location=(28,177,-3); return
    st=plain('house',(.50,.44,.35)); dk=plain('hole',(.02,.018,.015)); C=bpy.context.scene.collection
    def box(x0,x1,y0,y1,z0,z1,m): P=np.array([(x,y,z) for z in (z0,z1) for x,y in ((x0,y0),(x1,y0),(x1,y1),(x0,y1))]); kit.obj('CHAPEL_BOX',kit.mesh('b',P,[np.array([(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,4+(i+1)%4,4+i) for i in range(4)])],False,[m]),C,(28,177,-3))
    box(-5,5,-3,3,-.1,4.4,st); box(-5.1,5.1,-3.1,3.1,4.2,4.5,st); box(-1.0,.2,-3.03,-2.9,0,2.0,dk); box(-3.6,-3.1,-3.03,-2.9,1.7,2.6,dk); box(2.3,2.8,-3.03,-2.9,1.7,2.6,dk); box(-5.2,-4.8,-1.0,-.6,4.4,6.2,st); box(-5.2,-4.8,.6,1.0,4.4,6.2,st); box(-5.2,-4.8,-1.0,1.0,6.1,6.5,st)
def cedars():
    S=sorted([o for o in bpy.data.objects if o.name.startswith('CEDAR_SPOT')],key=lambda o:o.name); C=bpy.context.scene.collection
    gm=plain('needle',(.022,.040,.022)); r=np.random.default_rng(2)
    for o in S:      # flat tiers of a cedar out of rough discs, only as a stand-in
        H=o['height']; P=[];F=[]
        for k in range(9):
            z=H*(.22+.76*k/8); R=H*.34*(1-.72*(k/8)**1.5)*r.uniform(.8,1.1); n=22; b=len(P); cx,cy=r.normal(0,.05*H,2)*.4
            for q,zz in ((1.,0),(.55,.055*H)):
                for i in range(n): a=2*math.pi*i/n; rr=R*q*r.uniform(.72,1.12); P.append((cx+rr*math.cos(a),cy+rr*math.sin(a),z+zz*r.uniform(.4,1.2)-.02*H*q*r.random()))
            P.append((cx,cy,z+.07*H)); P.append((cx,cy,z-.01*H)); F+=[(b+i,b+(i+1)%n,b+n+(i+1)%n) for i in range(n)]+[(b+i,b+n+(i+1)%n,b+n+i) for i in range(n)]+[(b+n+i,b+n+(i+1)%n,b+2*n) for i in range(n)]+[(b+(i+1)%n,b+i,b+2*n+1) for i in range(n)]
        b=len(P); P+=[(math.cos(a)*H*.018,math.sin(a)*H*.018,z) for z in (-.3,H*.9) for a in np.linspace(0,2*math.pi,8)[:-1]]; F+=[(b+i,b+(i+1)%7,b+7+(i+1)%7) for i in range(7)]+[(b+i,b+7+(i+1)%7,b+7+i) for i in range(7)]; kit.obj('CEDAR_X',kit.mesh('c',np.array(P),[np.array(F)],False,[gm]),C,o.location)
def main():
    s=bpy.context.scene
    if bpy.data.collections.get('HILL') is None: bpy.ops.wm.open_mainfile(filepath=A.get('file',T+'hill/hill.blend')); s=bpy.context.scene
    import hill; frame.cameras(); frame.gpu(); s.cycles.transparent_max_bounces=24; s.cycles.max_bounces=6; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.02; s.cycles.use_denoising=True; s.render.use_persistent_data=True
    try: s.cycles.denoiser='OPENIMAGEDENOISE'; s.cycles.denoising_use_gpu=True
    except Exception as e: print(e)
    real=os.path.exists(T+'cedar/use.py') and os.path.exists(T+'cedar/cedar.blend') and os.path.exists(T+'cedar/chapel.blend') and 'mine' not in A
    if 'bare' not in A and os.path.exists(T+'valley/valley.blend') and A.get('valley','1')=='1': bring(T+'valley/valley.blend','VALLEY'); print('valley.blend',flush=True)
    elif 'bare' not in A: far_ground()
    if real: sys.path.insert(0,T+'cedar'); import use; use.chapel(); use.lit(A.get('lamps','0')=='1' or 'only' in A)
    else: chapel()
    if 'bare' not in A: use.cedars(plan=hill.CEDAR_PLAN) if real else cedars()
    print('scene',round(time.time()-t0,1),flush=True); k=float(A.get('scale','.5')); s.cycles.samples=int(A.get('spp','48')); s.cycles.use_denoising=A.get('dn','1')!='0'; s.cycles.adaptive_threshold=float(A.get('thr','.02')); s.cycles.pixel_filter_type='BLACKMAN_HARRIS'; s.cycles.filter_width=float(A.get('fw','1.5')); s.render.image_settings.file_format=A.get('fmt','JPEG'); s.render.image_settings.quality=93
    if 'check' in A:      # what bake.py will find: is every part of the way and every lantern seen from the eye?
        import bake; bpy.context.view_layer.update()
        for c in ('wide','tall'): J=bake.way(c); print('CHECK',c,'points of the way hidden:',[i for i,p in enumerate(J['path']) if not p[3]],'of',len(J['path']),'| lanterns hidden:',[i for i,l in enumerate(J['lamps']) if not l['seen']],'| in the picture:',sum(0<=l['x']<=1000 and 0<=l['y']<=1000 for l in J['lamps']),'| first',J['path'][0][:2],'last',J['path'][-1][:2])
        for c in ('wide','tall'): J=bake.way(c); print(c,'lamps',[(l['x'],l['y']) for l in J['lamps']])
        return
    if 'crop' in A: a,b,c,d=map(float,A['crop'].split(',')); s.render.use_border=True; s.render.use_crop_to_border=True; s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=a,b,1-d,1-c
    for q in A.get('hours','day').split(','):
        light.set_hour(q)
        for o in bpy.data.objects:
            if 'W' in A and o.name.startswith('LANTERN_LIGHT_'): o.data.energy=float(A['W'])
        on=A.get('lamps','0')=='1' or 'only' in A; (__import__('bake').glow(True),__import__('bake').glow(False),__import__('bake').glow(on))
        if 'only' in A:
            bpy.data.objects['SUN_MOON'].hide_render=True; [setattr(c,'hide_render',True) for c in bpy.data.collections if c.name.startswith('VILLAGE_LIGHTS')]; w=bpy.data.worlds.new('BLACK'); s.world=w; [n.inputs['Strength'].__setattr__('default_value',0) for n in (w.node_tree.nodes if w.node_tree else []) if n.type=='BACKGROUND']; w.color=(0,0,0); s.render.use_compositing=False
        for c in A.get('cams','wide,tall').split(','): frame.aim(c,k); s.render.filepath=T+f"hill/{A.get('out','tmp/p')}-{c}-{q}.{'jpg' if A.get('fmt','JPEG')=='JPEG' else 'png'}"; bpy.ops.render.render(write_still=True); print(c,q,round(time.time()-t0,1),flush=True)
main()
