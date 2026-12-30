"""dev.py : looks at the valley while it grows. blender -b --factory-startup --python dev.py -- name=.. hours=dawn,day cams=wide,tall scale=.5 crop=x0,y0,x1,y1 (0..1 of the picture) spp=48 [fresh] [bald] [hill] [bare]"""
import sys; A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []; opt=dict(a.split('=') for a in A if '=' in a); sys.argv=sys.argv[:1]
import os; D='/marsharbel-work/Motion-2026-12-29/terrain/'; sys.path[:0]=[D,D+'valley2']
import bpy, numpy as np, math, valley as V, frame, light
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; cams=opt.get('cams','wide').split(','); sc=float(opt.get('scale',.5)); crop=[float(v) for v in opt['crop'].split(',')] if 'crop' in opt else None; span=(-.425,.425)
if crop:       # only the part of the net that the crop shows
    w,h,fv,hz,tu=frame.CAMS[cams[0]]; f=w/2/math.tan(math.radians(fv/2)); span=[math.tan(math.atan(((u-.5)*w)/f)+math.radians(tu)) for u in (crop[0]-.02,crop[2]+.02)]
fine=sc>.7; V.build(opt.get('old','all'),step=float(opt.get('step',.85 if fine else 1.6)),span=span,houses='nohouse' not in A,woods='bald' not in A)
if 'hill' in A and os.path.exists(D+'hill/hill.blend'):
    with bpy.data.libraries.load(D+'hill/hill.blend',link=False) as (a,b): b.collections=[c for c in a.collections if c=='HILL']
    s.collection.children.link(b.collections[0]); V.say('hill')
elif 'bare' not in A:
    src=open(D+'layout.py').read(); t=__import__('time').time(); a=src.index('def grid('); z=src.index('far=grid'); exec(src[a:z]); a=src.index('def spur('); z=src.index("frame.cameras()"); exec(src[a:z])
if 'clay' in A:
    me=bpy.data.meshes['GROUND']; n=len(me.vertices); me.attributes['col'].data.foreach_set('color',np.tile(np.array((.33,.33,.33,1.),np.float32),n))
frame.cameras(); frame.gpu(); s.cycles.samples=int(opt.get('spp',48)); s.cycles.use_denoising='raw' not in A; s.cycles.denoising_use_gpu=True; s.render.image_settings.file_format='PNG'
for h in opt.get('hours','day').split(','):
    light.set_hour(h)
    for k in cams:
        frame.aim(k,sc)
        if crop: q=crop; s.render.use_border=s.render.use_crop_to_border=True; s.render.border_min_x,s.render.border_max_x=q[0],q[2]; s.render.border_min_y,s.render.border_max_y=1-q[3],1-q[1]
        s.render.filepath=D+f"valley2/look/{opt.get('name','dev')}-{k}-{h}.png"; bpy.ops.render.render(write_still=True); V.say(h,k)
