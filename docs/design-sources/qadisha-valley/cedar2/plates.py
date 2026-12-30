"""plates.py : the valley alone (without hillside, cedars and chapel) as linear pictures, so that every look at my part needs neither the memory nor the time of the valley.
Blender -b --factory-startup --python plates.py -- hours=dawn,day,evening,night kinds=wide,tall,near,house"""
import sys, os; T='/marsharbel-work/Motion-2026-12-29/terrain/'; sys.path[:0]=[T]; os.environ.setdefault('CYCLES_CONCURRENT_STATES_MAX','2097152')
import bpy, time, frame, light
A=dict(a.split('=',1) for a in sys.argv[sys.argv.index('--')+1:] if '=' in a); t0=time.time(); OUT=T+'cedar2/tmp/plates/'
#            camera, scale, border x0 x1 y0 y1 (from the top)
KINDS=dict(wide=('wide',1.,0,1,0,1),tall=('tall',1.,0,1,0,1),near=('wide',2.,.50,.90,.32,.68),house=('wide',3.,.655,.795,.46,.67))
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
with bpy.data.libraries.load(T+'cedar2/tmp/valley.blend') as (a,b): b.collections=['VALLEY']
s.collection.children.link(b.collections[0]); frame.cameras(); frame.gpu(); s.cycles.samples=int(A.get('spp','48')); s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.02; s.cycles.use_denoising=True; s.cycles.max_bounces=5; s.render.use_persistent_data=True; s.cycles.transparent_max_bounces=8
i=s.render.image_settings; i.file_format='OPEN_EXR'; i.color_mode='RGB'; i.color_depth='16'
for h in A.get('hours','day,evening,night,dawn').split(','):
    light.set_hour(h); s.render.use_compositing=False
    for k in A.get('kinds','wide,near,house,tall').split(','):
        c,q,x0,x1,y0,y1=KINDS[k]; frame.aim(c,q); s.render.use_border=s.render.use_crop_to_border=k in ('near','house'); s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=x0,x1,1-y1,1-y0; s.render.filepath=f'{OUT}{k}-{h}.exr'; bpy.ops.render.render(write_still=True); print('PLATE',k,h,round(time.time()-t0,1),flush=True)
