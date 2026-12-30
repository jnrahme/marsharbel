"""stage.py : a plain test stage for looking at a single cedar or at the chapel: a bit of ground, the light of terrain/light.py, the eye of the real picture at another scale."""
import bpy, math, sys, numpy as np
sys.path.insert(0,'/marsharbel-work/Motion-2026-12-29/terrain')
import frame, light as true_light
def light(hour): true_light.set_hour(hour)
def setup(samples=64):
    s=bpy.context.scene; frame.gpu(); s.cycles.samples=samples; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.02; s.cycles.use_denoising=True; s.cycles.max_bounces=6; s.cycles.transparent_max_bounces=8
def camera(target,px_per_m,w,h,dist=177.,eye=3.,az=0.,mid=.5):
    """looks at target from `dist` metres in front of it (-Y, turned by az degrees), `eye` metres above its foot, px_per_m pixels for a metre; mid = where the target lies from the top. The wide picture has 14.9 pixels a metre at 177 m"""
    s=bpy.context.scene; c=bpy.data.cameras.get('LOOK') or bpy.data.cameras.new('LOOK'); o=bpy.data.objects.get('LOOK')
    if not o: o=bpy.data.objects.new('LOOK',c); s.collection.objects.link(o)
    x,y,z=target; a=math.radians(az); o.location=(x-dist*math.sin(a),y-dist*math.cos(a),eye); o.rotation_euler=(math.pi/2,0,-a); c.sensor_fit='HORIZONTAL'; c.angle=2*math.atan(w/2/(px_per_m*dist)); c.shift_y=((z-eye)*px_per_m)/w-(.5-mid)*h/w; c.clip_start=1; c.clip_end=90000; s.camera=o; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100
def shoot(path):
    s=bpy.context.scene; i=s.render.image_settings; i.file_format='PNG' if path.endswith('png') else 'JPEG'; i.quality=92; s.render.filepath=path; bpy.ops.render.render(write_still=True)
def ground(half=60,d=1.,name='STAGE_GROUND'):
    m=bpy.data.meshes.new(name); m.from_pydata([(-half,-half,0),(half,-half,0),(half,half,0),(-half,half,0)],[],[(0,1,2,3)]); m.update(); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o)
    k=bpy.data.materials.new(name); k.use_nodes=True; t=k.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); c=t.nodes.new('ShaderNodeTexCoord'); n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.6; n.inputs['Detail'].default_value=9; n.inputs['Roughness'].default_value=.7; t.links.new(c.outputs['Object'],n.inputs['Vector']); r=t.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.36; e[0].color=(.055,.060,.022,1); e[1].position=.68; e[1].color=(.30,.25,.17,1); x=e.new(.52); x.color=(.13,.118,.055,1); t.links.new(n.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.95; m.materials.append(k); return o
