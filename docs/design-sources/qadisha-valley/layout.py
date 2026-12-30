import sys; sys.path.insert(0,'/marsharbel-work/Motion-2026-12-29/terrain')
import bpy, numpy as np, math, frame, time
t=time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
def grid(name,xs,ys,z,smooth=True):
    X,Y=np.meshgrid(xs,ys); P=np.stack([X,Y,z(X,Y)],-1).reshape(-1,3); w=len(xs); h=len(ys); i=(np.arange(h-1)[:,None]*w+np.arange(w-1)).ravel(); F=np.stack([i,i+1,i+w+1,i+w],-1)
    m=bpy.data.meshes.new(name); m.vertices.add(len(P)); m.vertices.foreach_set('co',P.ravel()); m.loops.add(F.size); m.loops.foreach_set('vertex_index',F.ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start',np.arange(0,F.size,4)); m.update(); m.validate()
    m.polygons.foreach_set('use_smooth',np.full(len(F),smooth)); o=bpy.data.objects.new(name,m); s.collection.objects.link(o); return o
def mat(name,f):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=next(x for x in n.nodes if x.type=='BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value=.95; f(n,b); return m
def land(n,b):
    g=n.nodes.new('ShaderNodeNewGeometry'); p=n.nodes.new('ShaderNodeSeparateXYZ'); n.links.new(g.outputs['Position'],p.inputs[0]); q=n.nodes.new('ShaderNodeSeparateXYZ'); n.links.new(g.outputs['Normal'],q.inputs[0])
    r=n.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.80; e[0].color=(.34,.27,.20,1); e[1].position=.93; e[1].color=(.09,.11,.045,1); n.links.new(q.outputs['Z'],r.inputs[0])
    k=n.nodes.new('ShaderNodeMapRange'); k.inputs['From Min'].default_value=430; k.inputs['From Max'].default_value=760; n.links.new(p.outputs['Z'],k.inputs[0]); x=n.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; n.links.new(k.outputs[0],x.inputs[0]); n.links.new(r.outputs[0],x.inputs[6]); x.inputs[7].default_value=(.86,.88,.93,1); n.links.new(x.outputs[2],b.inputs['Base Color'])
far=grid('far',np.arange(-13000,13001,32),np.arange(700,26000,32),frame.height); far.data.materials.append(mat('land',land))
# placeholder of the near spur: a shoulder that comes from the right and falls to the left into the gorge
def spur(X,Y):
    top=-3.2+.16*np.maximum(0,X-40)+.0012*np.maximum(0,X-40)**2-.012*np.maximum(0,16-X)**1.75; r=np.clip((Y-92)/80,0,1); back=np.clip((Y-190)/70,0,1)
    return top-27*(1-r)**1.15-back**1.4*150
near=grid('near',np.arange(-90,190,1.),np.arange(60,300,1.),spur); near.data.materials.append(mat('soil',lambda n,b:setattr(b.inputs['Base Color'],'default_value',(.13,.11,.06,1))))
x,y=28,177; bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,float(spur(np.array(x*1.),np.array(y*1.)))+2.4),scale=(10,6,5.4)); bpy.context.object.data.materials.append(mat('stone',lambda n,b:setattr(b.inputs['Base Color'],'default_value',(.55,.46,.34,1))))
frame.cameras(); frame.gpu(); w=bpy.data.worlds.new('W'); s.world=w; w.use_nodes=True; bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.38,.55,.85,1); bg.inputs[1].default_value=.55
l=bpy.data.lights.new('sun','SUN'); l.energy=3.6; l.angle=.01; l.color=(1,.86,.66); o=bpy.data.objects.new('sun',l); s.collection.objects.link(o); import mathutils; o.rotation_euler=mathutils.Vector(frame.sun(243,27)).to_track_quat('Z','Y').to_euler()
s.cycles.samples=24; s.cycles.use_denoising=True; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [i.identifier for i in s.view_settings.bl_rna.properties['look'].enum_items] else 'None'
vl=s.view_layers[0]; print('built',round(time.time()-t,1))
for k in ('wide','tall'):
    frame.aim(k,.5); s.render.image_settings.file_format='JPEG'; s.render.filepath=frame.D+f'layout-{k}.jpg'; bpy.ops.render.render(write_still=True); print(k,round(time.time()-t,1))
for name,la,lo in [('Dimane',34.2475,35.9250),('Bsharri',34.2508,36.0114),('Hasroun',34.2445,35.9847),('Hadchit',34.2590,35.9930),('Hadath',34.2270,35.9270),('Hawqa',34.2690,35.9560),('Qannoubine',34.2560,35.9530),('Cedars',34.2436,36.0486),('Qornet es-Sawda',34.3011,36.1159),('Bqaa Kafra',34.2330,36.0080),('Blaouza',34.2640,35.9750)]:
    x,y,z=frame.place(la,lo); print(name,round(x),round(y),round(z),'azimuth in frame',round(math.degrees(math.atan2(x,y)),1),'height angle',round(math.degrees(math.atan2(z,math.hypot(x,y))),1))
print('eye above sea',frame.EYE)
