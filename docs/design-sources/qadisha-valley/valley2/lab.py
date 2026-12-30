"""lab.py : one render of an hour, taken apart into its lights (sun or moon, sky, air, lamps), so that other strengths can be tried afterwards without rendering (tone.py).
    blender -b --factory-startup --python lab.py -- name=a hours=day,evening cams=wide,tall scale=.5 spp=96 [trial] [bare]"""
import sys; A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []; opt=dict(a.split('=',1) for a in A if '=' in a); sys.argv=sys.argv[:1]
import os; D='/marsharbel-work/Motion-2026-12-29/terrain/'; sys.path[:0]=([D+'valley2/trial'] if 'trial' in A else [])+[D,D+'valley2']
import bpy, numpy as np, math, time, frame, light; print('light',light.__file__)
t=time.time(); bpy.ops.wm.open_mainfile(filepath=opt.get('valley',D+'valley2/valley.blend')); s=bpy.context.scene
if 'bare' not in A:
    with bpy.data.libraries.load(D+'hill/hill.blend',link=False) as (a,b): b.collections=[c for c in a.collections if c=='HILL']
    s.collection.children.link(b.collections[0]); sys.path.insert(0,D+'cedar'); import use; bpy.context.view_layer.update(); use.chapel(); use.cedars(); use.lit(False)
v=s.view_layers[0]; [v.lightgroups.add(name=n) for n in ('sun','sky','lamps','village')]
v.use_pass_position=True; v.use_pass_z=True; v.use_pass_diffuse_color=True
frame.gpu(); s.cycles.samples=int(opt.get('spp',96)); s.cycles.use_denoising=False; s.render.use_persistent_data=True
i=s.render.image_settings; i.media_type='MULTI_LAYER_IMAGE'; i.file_format='OPEN_EXR_MULTILAYER'; i.color_depth='16'
print('open',round(time.time()-t,1),flush=True)
for h in opt.get('hours','dawn,day,evening,night').split(','):
    light.set_hour(h); bpy.data.objects['SUN_MOON'].lightgroup='sun'; s.world.lightgroup='sky'; s.render.use_compositing=False
    for o in bpy.data.objects:
        if o.name.startswith(('LANTERN','CHAPEL_LIGHT','CHAPEL_GLOW')): o.lightgroup='lamps'
        if o.name.startswith('VILLAGE_LAMPS'): o.lightgroup='village'
    for k in opt.get('cams','wide').split(','): frame.aim(k,float(opt.get('scale',.5))); s.render.filepath=D+f"valley2/tmp/{opt.get('name','lab')}-{k}-{h}.exr"; bpy.ops.render.render(write_still=True); print(h,k,round(time.time()-t,1),flush=True)
