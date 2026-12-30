"""look.py : quick looks at cedars and chapel in their true place. The valley behind is a finished picture (plates.py), so memory and time stay small.
Blender -b --factory-startup --python look.py -- views=house,house3,trees hours=day,night lamps=0,1 out=name [spp=128] [one=1 : state of round one] [plan=judge|hill|hill2|one] [set=key:value,...]"""
import sys, os; T='/marsharbel-work/Motion-2026-12-29/terrain/'; M=T+'cedar2/'; sys.path[:0]=[T,T+'hill',M]; os.environ.setdefault('CYCLES_CONCURRENT_STATES_MAX','2097152')
import warnings; warnings.filterwarnings('ignore'); import bpy, numpy as np, math, time, ast, re, frame, light, OpenImageIO as oiio
A=dict(a.split('=',1) for a in sys.argv[sys.argv.index('--')+1:] if '=' in a) if '--' in sys.argv else {}; t0=time.time(); PL=M+'tmp/plates/'; OUT=M+'tmp/look/'; os.makedirs(OUT,exist_ok=True)
#           camera, scale, x0 x1 y0 y1 in pixels of the full picture
VIEWS=dict(house=('wide',1.,1258,1526,396,576),house3=('wide',3.,1258,1526,396,576),trees=('wide',1.,960,1720,280,600),trees2=('wide',2.,960,1720,280,600),group=('wide',2.,970,1320,370,590),tallc=('wide',2.,1390,1700,280,570),tallc1=('wide',1.,1390,1740,270,570),young=('wide',1.,540,780,580,780),young2=('wide',2.,540,780,580,780),right=('wide',1.,1400,1920,280,780),door=('wide',6.,1326,1436,470,560),whole=('wide',.5,0,1920,0,860),wide=('wide',1.,0,1920,0,860),tall=('tall',.8,0,1000,0,1180),tallhouse=('tall',1.,380,1000,400,680),tall1=('tall',1.,0,1000,0,1180),bell=('wide',6.,1345,1420,410,490),twig=('wide',8.,1430,1530,330,400),twig2=('wide',5.,1000,1160,410,520),trunk=('wide',5.,1520,1640,460,560),trunk2=('wide',5.,1130,1250,480,580))
PLANS=dict(one=[('CEDAR_5_TALL',40.0,180.0,17.0,315),('CEDAR_6_OLD',16.4,195.0,15.0,45),('CEDAR_3_GROWN',20.6,190.0,13.0,135),('CEDAR_4_GROWN',24.2,199.0,12.5,0),('CEDAR_1_YOUNG',49.5,147.0,7.0,0),('CEDAR_4_GROWN',59.0,170.0,11.0,180),('CEDAR_2_YOUNG',-17.5,153.0,8.5,0)],
 judge=[('CEDAR_5_TALL',39.4,170.4,16.5,270),('CEDAR_6_OLD',16.4,195.0,15.0,45),('CEDAR_3_GROWN',20.6,190.0,10.5,135),('CEDAR_4_GROWN',25.5,202.0,9.0,0),('CEDAR_1_YOUNG',49.5,147.0,7.0,0),('CEDAR_4_GROWN',59.0,170.0,11.0,180),('CEDAR_2_YOUNG',-17.5,153.0,8.5,0)],use=[('CEDAR_5_TALL',40.0,180.0,17.5,270),('CEDAR_6_OLD',12.0,192.5,14.5,90),('CEDAR_3_GROWN',19.8,190.5,12.5,45),('CEDAR_4_GROWN',22.0,197.5,11.5,90),('CEDAR_1_YOUNG',42.5,147.0,8.0,0),('CEDAR_4_GROWN',59.0,170.0,11.0,180),('CEDAR_2_YOUNG',-17.5,153.0,8.5,225)])
def plan():
    p=A.get('plan','judge')
    if 'tall' in A: x,y,h,t=map(float,A['tall'].split(',')); return [('CEDAR_5_TALL',x,y,h,t)]+PLANS[p][1:]
    if p in PLANS: return PLANS[p]
    return ast.literal_eval(re.search(r'^CEDAR_PLAN=(\[.*?\])\s*(#.*)?$',open(T+p+'/hill.py').read(),re.M).group(1))
def card(kind,hour,far):
    """the finished picture of the valley, standing behind the hillside; only the eye sees it"""
    p=f'{PL}{kind}-{hour}.exr'
    if not os.path.exists(p): return None
    c,q,x0,x1,y0,y1=dict(wide=('wide',1.,0,1,0,1),tall=('tall',1.,0,1,0,1),near=('wide',2.,.50,.90,.32,.68),house=('wide',3.,.655,.795,.46,.67))[kind]; w,h,fov,hz,turn=frame.CAMS[c]; a=math.radians(turn); f=w/2/math.tan(math.radians(fov/2)); V=[]
    for u,v in ((x0,y1),(x1,y1),(x1,y0),(x0,y0)): X,Y,Z=(u-.5)*w/f*far,far,(hz-v)*h/f*far; V.append((X*math.cos(a)+Y*math.sin(a),-X*math.sin(a)+Y*math.cos(a),Z))
    n='PLATE_'+kind; o=bpy.data.objects.get(n)
    if not o:
        me=bpy.data.meshes.new(n); me.from_pydata(V,[],[(0,1,2,3)]); uv=me.uv_layers.new(name='UV'); [setattr(uv.data[i],'uv',t) for i,t in enumerate(((0,0),(1,0),(1,1),(0,1)))]; m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); ot=t.nodes.new('ShaderNodeOutputMaterial'); e=t.nodes.new('ShaderNodeEmission'); i=t.nodes.new('ShaderNodeTexImage'); i.extension='EXTEND'; i.interpolation='Linear'; t.links.new(i.outputs[0],e.inputs[0]); t.links.new(e.outputs[0],ot.inputs[0]); m.cycles.emission_sampling='NONE'; me.materials.append(m)
        o=bpy.data.objects.new(n,me); bpy.context.scene.collection.objects.link(o); o.visible_diffuse=o.visible_glossy=o.visible_transmission=o.visible_shadow=o.visible_volume_scatter=False
    i=next(x for x in o.data.materials[0].node_tree.nodes if x.type=='TEX_IMAGE'); i.image=bpy.data.images.load(p,check_existing=True); i.image.colorspace_settings.name='Linear Rec.709'; return o
def scene():
    bpy.ops.wm.open_mainfile(filepath=A.get('hill',M+'tmp/hill.blend')); s=bpy.context.scene
    with bpy.data.libraries.load(M+'tmp/valley.blend') as (a,b): b.objects=['AROUND','HIDDEN']
    for o in b.objects: s.collection.objects.link(o)
    # the front of the valley, coarse and unseen: only the light that it throws back
    x=np.arange(-9000,9001,150.); y=np.concatenate([np.arange(700,4000,75.),np.arange(4000,20000,200.)]); X,Y=np.meshgrid(x,y); Z=frame.height(X,Y); h,w=X.shape; i=(np.arange(h-1)[:,None]*w+np.arange(w-1)).ravel(); me=bpy.data.meshes.new('BOUNCE'); me.from_pydata(np.stack([X,Y,Z],-1).reshape(-1,3).tolist(),[],np.stack([i,i+1,i+w+1,i+w],-1).tolist()); o=bpy.data.objects.new('BOUNCE',me); s.collection.objects.link(o); o.visible_camera=False
    m=bpy.data.materials.new('BOUNCE'); m.use_nodes=True; t=m.node_tree; b_=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); g=t.nodes.new('ShaderNodeNewGeometry'); z=t.nodes.new('ShaderNodeSeparateXYZ'); r=t.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=560; r.inputs['From Max'].default_value=820; c=t.nodes.new('ShaderNodeMix'); c.data_type='RGBA'; c.inputs[6].default_value=(.20,.19,.13,1); c.inputs[7].default_value=(.80,.83,.88,1); t.links.new(g.outputs['Position'],z.inputs[0]); t.links.new(z.outputs[2],r.inputs[0]); t.links.new(r.outputs[0],c.inputs[0]); t.links.new(c.outputs[2],b_.inputs['Base Color']); b_.inputs['Roughness'].default_value=1; me.materials.append(m)
    import use; one=A.get('one')=='1'
    if one: use._bring=lambda f,n,_b=use._bring:(_one(f,n))
    use.chapel()
    if A.get('trees','1')=='1': use.cedars(plan=plan())
    frame.cameras(); frame.gpu(); c=s.cycles; c.samples=int(A.get('spp','128')); c.use_adaptive_sampling=True; c.adaptive_threshold=float(A.get('thr','.015')); c.use_denoising=A.get('dn','1')=='1'; c.max_bounces=6; c.transparent_max_bounces=24; s.render.use_persistent_data=True; c.filter_width=float(A.get('fw','1.5'))
    try: c.denoiser='OPENIMAGEDENOISE'; c.denoising_use_gpu=True
    except Exception as e: print(e)
def _one(f,n):
    if n in bpy.data.collections: return bpy.data.collections[n]
    with bpy.data.libraries.load(M+'tmp/'+f.replace('.blend','-one.blend')) as (a,b): b.collections=[n]
    for i in bpy.data.images:
        if 'assets/' in i.filepath: i.filepath=T+'assets/'+i.filepath.split('assets/')[1]
    return b.collections[0]
def lamps(on):
    import bake; bake.glow(True); bake.glow(on)
def shot(view,hour,path,plain=True):
    s=bpy.context.scene; c,q,x0,x1,y0,y1=VIEWS[view]; W,H=frame.CAMS[c][:2]; frame.aim(c,q); full=(x0,x1,y0,y1)==(0,W,0,H); s.render.use_border=s.render.use_crop_to_border=not full; s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=x0/W,x1/W,1-y1/H,1-y0/H
    for n in ('wide','near','house','tall'):
        k=card(n,hour,dict(wide=640.,near=636.,house=632.,tall=640.)[n])
        if k: k.hide_render=(n=='tall')!=(c=='tall')
    i=s.render.image_settings
    if plain: i.media_type='IMAGE'; i.file_format='PNG'; i.color_mode='RGB'; i.color_depth='8'
    s.render.filepath=path; bpy.ops.render.render(write_still=True)
def mask(view,path):
    """which picture points show what: red = needles, green = wood of the cedars, blue = chapel"""
    s=bpy.context.scene; v=s.view_layers[0]; v.use_pass_object_index=v.use_pass_material_index=True; keep=(s.cycles.samples,s.cycles.use_denoising,s.render.use_compositing); s.cycles.samples=1; s.cycles.use_denoising=False; s.render.use_compositing=False
    for m in bpy.data.materials: m.pass_index=1 if m.name.startswith(('CEDAR_NEEDLE','CEDAR_TWIG')) else 2 if m.name.startswith('CEDAR') else 3 if m.name.startswith('CHAPEL') else 0
    i=s.render.image_settings; i.media_type='MULTI_LAYER_IMAGE'; i.file_format='OPEN_EXR_MULTILAYER'; i.color_depth='32'; shot(view,light.NOW,path+'.exr',False)
    import bake; e=bake.exr(path+'.exr'); k=next(e[x] for x in e if 'IndexMA' in x or 'Material Index' in x); np.save(path+'.npy',np.round(k).astype(np.uint8)); os.remove(path+'.exr'); i.media_type='IMAGE'; s.cycles.samples,s.cycles.use_denoising,s.render.use_compositing=keep; v.use_pass_object_index=v.use_pass_material_index=False
def tweak():
    """set=GLOW:1.2,CHAPEL_LIGHT_DOOR:300 ... : strength of lamps, for trying"""
    for kv in filter(None,A.get('set','').split(',')):
        k,v=kv.split(':'); o=bpy.data.objects.get(k)
        if o and o.type=='LIGHT': o.data.energy=float(v)
        else: print('tweak: nothing called',k)
def main():
    scene(); tweak(); print('scene',round(time.time()-t0,1),flush=True)
    if 'exec' in A: exec(open(A['exec']).read(),globals())
    if A.get('mask')=='1':
        light.set_hour('day'); lamps(False); [mask(v,f"{OUT}{A.get('out','x')}-{v}-mask") for v in A.get('views','house').split(',')]
    if A.get('sky')=='more':      # the sky light that the judge proposes for light.py (tell 4), only to see what it would do to my part
        for h,(k,b,q) in dict(day=(.070,.42,.95),night=(.014,.38,1.)).items(): H=light.HOURS[h]; H['sky']=(*H['sky'][:2],k,H['sky'][3]); H['back']=b; H['sun']=tuple(c*q for c in H['sun'])
    for h in A.get('hours','day').split(','):
        light.set_hour(h)
        for l in A.get('lamps','0').split(','):
            lamps(l=='1')
            if 'turns' in A:      # the tall cedar turned step by step
                o=next(o for o in bpy.data.objects if o.name.startswith('CEDAR_5_TALL_'))
                for q in A['turns'].split(','): o.rotation_euler.z=math.radians(float(q)); p=f"{OUT}{A.get('out','x')}-tallc-{h}-{q}.png"; shot('tallc1',h,p)
                continue
            for v in A.get('views','house').split(','): p=f"{OUT}{A.get('out','x')}-{v}-{h}-{l}.png"; shot(v,h,p); print('LOOK',p,round(time.time()-t0,1),flush=True)
if __name__=='__main__': main()
