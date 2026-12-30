"""hours.py : pictures of the saved valley.blend in the light of the four hours, written to look/<name>-<cam>-<hour>.png
    blender -b --factory-startup --python hours.py -- name=.. hours=dawn,day,evening,night cams=wide,tall scale=1 spp=128 [crop=x0,y0,x1,y1] [hill] [chapel] [lit]
hill = with the hillside of hill.blend (without it the placeholder of layout.py), chapel = also the house and the cedars, lit = with light in the house. over=sun=(..),dust=.. tries other values of light.HOURS."""
import sys; A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []; opt=dict(a.split('=',1) for a in A if '=' in a); sys.argv=sys.argv[:1]
import os; D='/marsharbel-work/Motion-2026-12-29/terrain/'; sys.path[:0]=([D+'valley2/trial'] if 'trial' in A else [])+[D,D+'valley2']
import bpy, numpy as np, math, time, frame, light
t=time.time(); bpy.ops.wm.open_mainfile(filepath=D+'valley2/valley.blend')
s=bpy.context.scene; light.DAPPLE=int(opt.get('dapple',light.DAPPLE))
if 'hill' in A:
    with bpy.data.libraries.load(D+'hill/hill.blend',link=False) as (a,b): b.collections=[c for c in a.collections if c=='HILL']
    s.collection.children.link(b.collections[0])
    if 'chapel' in A: sys.path.insert(0,D+'cedar'); import use; bpy.context.view_layer.update(); use.chapel(); use.cedars(); use.lit('lit' in A)
else:
    src=open(D+'layout.py').read(); a=src.index('def grid('); z=src.index('far=grid'); exec(src[a:z]); a=src.index('def spur('); z=src.index("frame.cameras()"); exec(src[a:z])
q=[float(v) for v in opt['crop'].split(',')] if 'crop' in opt else None
if q: s.render.use_border=s.render.use_crop_to_border=True; s.render.border_min_x,s.render.border_max_x=q[0],q[2]; s.render.border_min_y,s.render.border_max_y=1-q[3],1-q[1]
frame.gpu(); s.cycles.samples=int(opt.get('spp',48)); s.cycles.use_denoising=True; s.cycles.denoising_use_gpu=True; s.render.image_settings.file_format='PNG'
if 'over' in opt: [light.HOURS[h].update(eval('dict('+opt['over']+')')) for h in opt['hours'].split(',')]
for h in opt.get('hours','dawn,day,evening,night').split(','):
    light.set_hour(h)
    for k in opt.get('cams','wide').split(','): frame.aim(k,float(opt.get('scale',.5))); s.render.filepath=D+f"valley2/look/{opt.get('name','hours')}-{k}-{h}.png"; bpy.ops.render.render(write_still=True); print(h,k,round(time.time()-t,1),flush=True)
