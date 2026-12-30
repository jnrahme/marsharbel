"""proof.py : looks at the hillside in its place. Blender -b --factory-startup --python proof.py -- hours=day,night cams=wide,tall scale=.5 spp=64 out=tmp/p [crop=x0,x1,y0,y1] [lamps=1] [only=1 : everything dark except the lanterns] [bare=1 : without valley and cedars] [fine=1 : the recipe of finish.py] [check=1 : is the way hidden anywhere?] [cedar=folder of the neighbour]
The valley is the copy tmp/valley.blend, cedars and chapel come from tmp/cedar (a copy of the neighbour's folder)."""
import sys; T='/marsharbel-work/Motion-2026-12-29/terrain/'; H=T+'hill2/'; sys.path[:0]=[T,H]
import os; os.environ.setdefault('CYCLES_CONCURRENT_STATES_MAX','2097152')      # the renderer takes 5 GB more for itself without this
import warnings; warnings.filterwarnings('ignore'); import bpy, numpy as np, math, time, frame, light, mathutils, kit
A=dict(a.split('=',1) for a in sys.argv[sys.argv.index('--')+1:] if '=' in a) if '--' in sys.argv else {}; t0=time.time()
def bring(path,name):
    with bpy.data.libraries.load(path) as (a,b): b.collections=[c for c in a.collections if c==name]
    for c in b.collections: bpy.context.scene.collection.children.link(c)
    return b.collections
def valley():
    for p in (H+'tmp/valley.blend',T+'valley/valley.blend'):
        if os.path.exists(p): bring(p,'VALLEY'); return
def main():
    s=bpy.context.scene
    if bpy.data.collections.get('HILL') is None: bpy.ops.wm.open_mainfile(filepath=A.get('file',H+'hill.blend')); s=bpy.context.scene
    import hill; frame.cameras(); frame.gpu(); c=s.cycles; c.transparent_max_bounces=24; c.max_bounces=6; c.use_adaptive_sampling=True; c.use_denoising=True; s.render.use_persistent_data=True
    try: c.denoiser='OPENIMAGEDENOISE'; c.denoising_use_gpu=True
    except Exception as e: print(e)
    if 'bare' not in A: valley()
    for d in (A.get('cedar',''),H+'tmp/cedar/',T+'cedar/'):
        if d and os.path.exists(d+'/use.py'): sys.path.insert(0,d); import use; use.chapel(); use.lit(A.get('lamps','0')=='1' or 'only' in A); break
    if 'bare' not in A: use.cedars(plan=hill.CEDAR_PLAN)
    print('scene',round(time.time()-t0,1),flush=True); k=float(A.get('scale','.5')); c.samples=int(A.get('spp','64')); c.use_denoising=A.get('dn','1')!='0'; c.adaptive_threshold=float(A.get('thr','.02')); c.pixel_filter_type='BLACKMAN_HARRIS'; c.filter_width=float(A.get('fw','1.5')); s.render.image_settings.file_format=A.get('fmt','JPEG'); s.render.image_settings.quality=95
    if 'check' in A:      # what bake.py will find: is every part of the way and every lantern seen from the eye?
        import bake; bpy.context.view_layer.update()
        for q in ('wide','tall'):
            J=bake.way(q); print('CHECK',q,'points of the way hidden:',[i for i,p in enumerate(J['path']) if not p[3]],'of',len(J['path']),'| lanterns hidden:',[i for i,l in enumerate(J['lamps']) if not l['seen']],'| in the picture:',sum(0<=l['x']<=1000 and 0<=l['y']<=1000 for l in J['lamps']),'| first',J['path'][0][:2],'last',J['path'][-1][:2]); L=[(l['x'],l['y']) for l in J['lamps']]; W,h=frame.CAMS[q][:2]; dg=bpy.context.evaluated_depsgraph_get(); cu=bpy.data.objects['PATH'].data.splines[0].points
            for n,p_ in enumerate(J['path']):
                if not p_[3]:
                    v=min((mathutils.Vector(k.co[:3]) for k in cu),key=lambda v:abs(frame.pixel(q,*v)[0]*1000-p_[0])+abs(frame.pixel(q,*v)[1]*1000-p_[1])); t=v+mathutils.Vector((0,0,.5)); hit=s.ray_cast(dg,mathutils.Vector((0,0,0)),t.normalized(),distance=t.length-1.2); print('   ',q,'point',n,'at',[round(x,1) for x in v],'covered by',hit[4].name if hit[0] else None,[round(x,1) for x in hit[1]])
            print(q,'lamps',L); print(q,'gaps in picture points',[round(math.hypot((a[0]-b[0])*W/1000,(a[1]-b[1])*h/1000)) for a,b in zip(L,L[1:])])
        return
    box=tuple(map(float,A['crop'].split(','))) if 'crop' in A else None
    if box: s.render.use_border=True; s.render.use_crop_to_border=True; s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=box[0],box[1],1-box[3],1-box[2]
    for q in A.get('hours','day').split(','):
        (light if 'plain' in A else hill).set_hour(q); on=A.get('lamps','0')=='1' or 'only' in A; b=__import__('bake'); b.glow(True); b.glow(False); b.glow(on)
        for k_,v in (('FILL','HILL_FILL'),('CLOUD','HILL_CLOUD')):
            if A.get(k_)=='0': bpy.data.objects[v].hide_render=True
        if 'only' in A:
            for n in ('SUN_MOON','HILL_FILL'): bpy.data.objects[n].hide_render=True
            for v in bpy.data.collections:
                if v.name.startswith('VILLAGE_LIGHTS'): v.hide_render=True
            w=bpy.data.worlds.new('BLACK'); s.world=w; [n.inputs['Strength'].__setattr__('default_value',0) for n in (w.node_tree.nodes if w.node_tree else []) if n.type=='BACKGROUND']; w.color=(0,0,0); s.render.use_compositing=False
        for v in A.get('cams','wide,tall').split(','):
            f=H+f"{A.get('out','tmp/p')}-{v}-{q}.{'jpg' if A.get('fmt','JPEG')=='JPEG' else 'png'}"
            if 'fine' in A: import finish; finish.picture(v,q,f,int(A.get('spp','128')),k,float(A.get('over','1.5')),float(A.get('share','.3')),float(A.get('grain','.012')),1.1,float(A.get('thr','.01')),box)
            else: frame.aim(v,k); s.render.filepath=f; bpy.ops.render.render(write_still=True)
            print(v,q,round(time.time()-t0,1),flush=True)
main()
