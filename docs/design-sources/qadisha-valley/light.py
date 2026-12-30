"""light.py : sun or moon, sky, air and exposure of the four hours, the same for every part of the picture.
CHANGED 2026-12-30 17:31 (second round; numbers and what they mean for each material: LIGHT-CHANGED.md, the state before: light-round1.py): day sun x 1.4, day sky x 2.26 but bluer for the camera, day look High Contrast, a deeper cloud shadow on the near wall; last sun of the evening x 2.2 and its shade 220 m higher; night sky x 2.4, colours of the valley fade under the moon. Dawn is untouched.
    import light; light.set_hour('dawn' | 'day' | 'evening' | 'night')
set_hour makes what it needs (lamp SUN_MOON, world SKY, node group AIR, the shade WEST_SHADE, compositor LENS) and changes it when called again; it also finds the groups that came with an appended valley. View exposure stays 0 at every hour.
    col, glow = light.air(node_tree, colour_socket)    # for things farther than 700 m: colour dimmed by the air, and the light of the air itself -> Base Color and Emission Color (strength 1)
The light of the air is only there while the world SKY is in use: with another world (the pass that shows only the lanterns) it goes out by itself.
The numbers of sun and sky were measured from Blender's physical sky (multiple scattering, 1287 m above the sea) at the true heights of the sun, so lamp, sky and air agree in colour and direction."""
import sys; sys.path.insert(0,'/marsharbel-work/Motion-2026-12-29/terrain')
import bpy, math, mathutils, frame
# az, el: true direction. sun: light on a plane that faces it (W/m2, with the white balance of the hour). sky: height of the sun in the sky model, dust, strength, tint. ray, dust, H, fog, Hf, amb, glow, g: see AIR. cloud: how much, how bright. bloom: the glare of the lens.
HOURS={
 'dawn':   dict(az=97.0, el=6.75, sun=(9.2,5.1,1.95), angle=.53, sky=(6.75,1.9,.185,(1.07,.96,.92)), back=.35, ray=1.0, dust=2.7e-5, H=1000, fog=1.9e-4, Hf=140, amb=(.19,.162,.176), glow=(3.3,1.62,.47), g=.72, lamp=0., share=0., star=0, cloud=(.40,(1.45,.87,.49)), bloom=(.9,1.2,.75), look='AgX - Medium High Contrast'),
 'day':    dict(az=243., el=28., sun=(6.8,5.7,4.4), angle=.53, sky=(28.,1.0,.070,(.97,1,1.04)), back=(.40,.50,.72), ray=1.0, dust=1.1e-5, H=1500, fog=2.6e-5, Hf=160, amb=(.46,.56,.67), glow=(.70,.59,.46), g=.7, lamp=0., share=0., star=0, cloud=(.42,(1.10,1.13,1.19)), dapple=.58, wall=1.26, bloom=(0.,1.,.5), look='AgX - High Contrast'),
 'evening':dict(az=268., el=1.6, sun=(18.9,5.4,1.6), angle=.53, sky=(1.6,1.1,.25,(1.0,.92,1.14)), back=.62, ray=1.0, dust=1.6e-5, H=1300, fog=5.0e-5, Hf=170, amb=(.215,.215,.32), glow=(.4,.2,.12), g=.6, lamp=.85, share=.21, star=0, cloud=(.50,(1.02,.54,.46)), bloom=(.10,1.,.45), look='AgX - Medium High Contrast'),
 'night':  dict(az=215., el=42., sun=(.50,.71,1.03), angle=.52, sky=(42.,1.0,.014,(.40,.66,1.02)), back=.38, ray=.9, dust=1.2e-5, H=1400, fog=5.0e-5, Hf=150, amb=(.020,.034,.062), glow=(.05,.07,.10), g=.6, lamp=1., share=1., grey=.65, star=1, cloud=(.22,(.045,.060,.085)), bloom=(.16,.6,.5), look='AgX - Medium High Contrast'),
}
RAYLEIGH=(4.9e-6,1.14e-5,2.80e-5)      # per metre at 1287 m, red green blue; gets thinner with 8000 m of height
NOW='day'; STATE=2; DAPPLE=1; WEST=1700; WEST_Y=-20000
def _lk(t,a,b): t.links.new(a,b)
def _math(t,op,a=None,b=None,c=None):
    n=t.nodes.new('ShaderNodeMath'); n.operation=op
    for i,v in enumerate((a,b,c)):
        if v is None: continue
        if isinstance(v,(int,float)): n.inputs[i].default_value=v
        else: _lk(t,v,n.inputs[i])
    return n.outputs[0]
def _vec(t,op,a=None,b=None,s=None):
    n=t.nodes.new('ShaderNodeVectorMath'); n.operation=op
    for i,v in enumerate((a,b)):
        if v is None: continue
        if isinstance(v,(tuple,list)): n.inputs[i].default_value=v
        else: _lk(t,v,n.inputs[i])
    if s is not None:
        if isinstance(s,(int,float)): n.inputs['Scale'].default_value=s
        else: _lk(t,s,n.inputs['Scale'])
    return n.outputs['Value'] if op in ('LENGTH','DOT_PRODUCT','DISTANCE') else n.outputs[0]
def _value(t,name,v=0.):
    n=t.nodes.new('ShaderNodeValue'); n.name=n.label=name; n.outputs[0].default_value=v; return n.outputs[0]
def _rgb(t,name,v=(0,0,0)):
    n=t.nodes.new('ShaderNodeCombineXYZ'); n.name=n.label=name
    for i in range(3): n.inputs[i].default_value=v[i]
    return n.outputs[0]
def _ramp(t,x,a,b,lo=0.,hi=1.):
    n=t.nodes.new('ShaderNodeMapRange'); n.interpolation_type='SMOOTHSTEP'; _lk(t,x,n.inputs['Value'])
    for k,v in (('From Min',a),('From Max',b),('To Min',lo),('To Max',hi)):
        if isinstance(v,(int,float)): n.inputs[k].default_value=v
        else: _lk(t,v,n.inputs[k])
    return n.outputs[0]
def _group():
    """AIR: what the air does to a colour at its true distance from the eye (the eye is the origin). Three layers that get thinner with height: clear air, dust, mist of the gorge. Only for rays from the camera.
    Attribute `airshade` (vector) on the mesh or on instances: x = share of the air on the way that the sun of the dawn does not reach, z = how much thicker (+) or thinner (-) the mist is there."""
    g=bpy.data.node_groups.get('AIR')
    if g: return g
    g=bpy.data.node_groups.new('AIR','ShaderNodeTree'); I=g.interface
    I.new_socket('Color',in_out='INPUT',socket_type='NodeSocketColor'); I.new_socket('Color',in_out='OUTPUT',socket_type='NodeSocketColor'); I.new_socket('Glow',in_out='OUTPUT',socket_type='NodeSocketColor'); I.new_socket('Clear',in_out='OUTPUT',socket_type='NodeSocketFloat')
    gi=g.nodes.new('NodeGroupInput'); go=g.nodes.new('NodeGroupOutput'); geo=g.nodes.new('ShaderNodeNewGeometry'); P=geo.outputs['Position']; d=_vec(g,'LENGTH',P); dr=_vec(g,'NORMALIZE',P)
    s=g.nodes.new('ShaderNodeSeparateXYZ'); _lk(g,P,s.inputs[0]); z=s.outputs['Z']
    def layer(name,H):
        u=_math(g,'ADD',_math(g,'DIVIDE',z,_value(g,'H_'+name,H)),1.3e-4); return _math(g,'MULTIPLY',d,_math(g,'DIVIDE',_math(g,'SUBTRACT',1.,_math(g,'EXPONENT',_math(g,'MULTIPLY',u,-1.))),u))
    a1=g.nodes.new('ShaderNodeAttribute'); a1.attribute_type='GEOMETRY'; a1.attribute_name='airshade'; a2=g.nodes.new('ShaderNodeAttribute'); a2.attribute_type='INSTANCER'; a2.attribute_name='airshade'; sh=_vec(g,'ADD',a1.outputs['Vector'],a2.outputs['Vector'])
    shz=g.nodes.new('ShaderNodeSeparateXYZ'); _lk(g,sh,shz.inputs[0])
    tR=_vec(g,'SCALE',_rgb(g,'RAY',RAYLEIGH),s=layer('ray',8000.)); tM=_math(g,'MULTIPLY',layer('dust',1300.),_value(g,'DUST',2e-5)); tF=_math(g,'MULTIPLY',_math(g,'MULTIPLY',layer('fog',150.),_value(g,'FOG',3e-5)),_math(g,'ADD',1.,shz.outputs['Z']))
    grey=_math(g,'ADD',tM,tF); cx=g.nodes.new('ShaderNodeCombineXYZ'); [ _lk(g,grey,cx.inputs[i]) for i in range(3) ]; tau=_vec(g,'ADD',tR,cx.outputs[0]); st=g.nodes.new('ShaderNodeSeparateXYZ'); _lk(g,tau,st.inputs[0]); ct=g.nodes.new('ShaderNodeCombineXYZ')
    for i in range(3): _lk(g,_math(g,'EXPONENT',_math(g,'MULTIPLY',st.outputs[i],-1.)),ct.inputs[i])
    cam=g.nodes.new('ShaderNodeLightPath').outputs['Is Camera Ray']; T=g.nodes.new('ShaderNodeMix'); T.data_type='VECTOR'; _lk(g,cam,T.inputs[0]); T.inputs[4].default_value=(1,1,1); _lk(g,ct.outputs[0],T.inputs[5]); T=T.outputs[1]
    cs=_vec(g,'DOT_PRODUCT',dr,_rgb(g,'SUNDIR',(0,1,0))); gg=_value(g,'G',.7); g2=_math(g,'MULTIPLY',gg,gg); den=_math(g,'POWER',_math(g,'MAXIMUM',_math(g,'SUBTRACT',_math(g,'ADD',1.,g2),_math(g,'MULTIPLY',_math(g,'MULTIPLY',cs,gg),2.)),1e-4),1.5); hg=_math(g,'DIVIDE',_math(g,'SUBTRACT',1.,g2),den)
    lit=_math(g,'SUBTRACT',1.,_math(g,'MINIMUM',1.,_vec(g,'DOT_PRODUCT',sh,_rgb(g,'WHICH',(0,0,0)))))
    S=_vec(g,'ADD',_rgb(g,'AMB',(.3,.4,.5)),_vec(g,'SCALE',_rgb(g,'SUNGLOW',(.4,.3,.2)),s=_math(g,'MULTIPLY',hg,lit)))
    E=_vec(g,'SCALE',_vec(g,'MULTIPLY',S,_vec(g,'SUBTRACT',(1,1,1),T)),s=_value(g,'ON',1.))
    _lk(g,_vec(g,'MULTIPLY',gi.outputs[0],T),go.inputs[0]); _lk(g,E,go.inputs[1]); sT=g.nodes.new('ShaderNodeSeparateXYZ'); _lk(g,T,sT.inputs[0]); _lk(g,sT.outputs[1],go.inputs[2]); return g
def _fade(g):
    """AIR: under the moon the eye sees hardly any colour, so what goes in is drawn toward its own grey by GREY (0 by day); lamps (attribute `lamp`) keep theirs. Older groups (from an appended valley) get the node here."""
    if 'GREY' in g.nodes: return g
    i=next(n for n in g.nodes if n.type=='GROUP_INPUT').outputs[0]; to=[l.to_socket for l in i.links]; w=_vec(g,'DOT_PRODUCT',i,(.2126,.7152,.0722)); m=g.nodes.new('ShaderNodeMix'); m.data_type='VECTOR'; q=g.nodes.new('ShaderNodeAttribute'); q.attribute_name='lamp'; _lk(g,_math(g,'MULTIPLY',_value(g,'GREY',0.),_math(g,'LESS_THAN',q.outputs['Fac'],1e-4)),m.inputs[0]); _lk(g,i,m.inputs[4]); c=g.nodes.new('ShaderNodeCombineXYZ'); [_lk(g,w,c.inputs[k]) for k in range(3)]; _lk(g,c.outputs[0],m.inputs[5])
    for q in to: _lk(g,m.outputs[1],q)
    return g
def _all(prefix,node): return [g for g in bpy.data.node_groups if g.name.startswith(prefix) and node in g.nodes]
def air(nt,colour):
    """puts the air into a material: returns the sockets for Base Color and Emission Color"""
    n=nt.nodes.new('ShaderNodeGroup'); n.node_tree=_group()
    if isinstance(colour,(tuple,list)): n.inputs[0].default_value=(*colour[:3],1)
    else: nt.links.new(colour,n.inputs[0])
    return n.outputs[0],n.outputs[1]
def _follow(scene,*a):
    """before each picture: the air shines only under the sky of light.py"""
    on=1. if scene.world and scene.world.name.startswith('SKY') else 0.
    for g in _all('AIR','ON'): g.nodes['ON'].outputs[0].default_value=on
def _world(name):
    H=HOURS[name]; w=bpy.data.worlds.get('SKY') or bpy.data.worlds.new('SKY'); bpy.context.scene.world=w; w.use_nodes=True; t=w.node_tree; t.nodes.clear()
    out=t.nodes.new('ShaderNodeOutputWorld'); bg=t.nodes.new('ShaderNodeBackground'); _lk(t,bg.outputs[0],out.inputs[0]); el,dust,k,tint=H['sky']
    sky=t.nodes.new('ShaderNodeTexSky'); sky.sky_type='MULTIPLE_SCATTERING'; sky.sun_disc=False; sky.sun_elevation=math.radians(el); sky.sun_rotation=math.radians(H['az']-frame.AZ); sky.altitude=1287; sky.air_density=1; sky.aerosol_density=dust; sky.ozone_density=1
    c=_vec(t,'SCALE',_vec(t,'MULTIPLY',sky.outputs[0],tint),s=k); co=t.nodes.new('ShaderNodeTexCoord'); dr=_vec(t,'NORMALIZE',co.outputs['Generated']); cam=t.nodes.new('ShaderNodeLightPath').outputs['Is Camera Ray']
    # what only the camera sees: the sky a little darker or lighter than its light, thin high clouds, stars, the disc of the sun
    b=H['back']; b=b if isinstance(b,tuple) else (b,)*3; k_=t.nodes.new('ShaderNodeMix'); k_.data_type='VECTOR'; _lk(t,cam,k_.inputs[0]); k_.inputs[4].default_value=(1,1,1); k_.inputs[5].default_value=b; c=_vec(t,'MULTIPLY',c,k_.outputs[1]); s=t.nodes.new('ShaderNodeSeparateXYZ'); _lk(t,dr,s.inputs[0]); q=_math(t,'DIVIDE',1.,_math(t,'MAXIMUM',_math(t,'ADD',s.outputs['Z'],.035),.02)); p=t.nodes.new('ShaderNodeCombineXYZ'); _lk(t,_math(t,'MULTIPLY',s.outputs['X'],q),p.inputs[0]); _lk(t,_math(t,'MULTIPLY',s.outputs['Y'],q),p.inputs[1]); p.inputs[2].default_value=dict(dawn=3.,day=7.3,evening=11.7,night=5.1)[name]
    r=t.nodes.new('ShaderNodeVectorRotate'); r.rotation_type='Z_AXIS'; r.inputs['Angle'].default_value=math.radians(24); _lk(t,p.outputs[0],r.inputs['Vector']); st=_vec(t,'MULTIPLY',r.outputs[0],(.55,1.5,1.))
    def noise(v,scale,detail,rough,dist): n=t.nodes.new('ShaderNodeTexNoise'); n.noise_dimensions='3D'; n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough; n.inputs['Distortion'].default_value=dist; _lk(t,v,n.inputs['Vector']); return n.outputs[0]
    amount,shine=H['cloud']; veil=_math(t,'MULTIPLY',_ramp(t,noise(st,.85,9.,.62,.6),.46,.80),_ramp(t,noise(p.outputs[0],.33,3.,.5,0.),.38,.66)); veil=_math(t,'MULTIPLY',_math(t,'MULTIPLY',veil,amount*1.5),_ramp(t,s.outputs['Z'],.03,.13)); veil=_math(t,'MULTIPLY',_math(t,'MINIMUM',veil,.85),cam)
    m=t.nodes.new('ShaderNodeMix'); m.data_type='VECTOR'; _lk(t,veil,m.inputs[0]); _lk(t,c,m.inputs[4]); near=_vec(t,'DOT_PRODUCT',dr,frame.sun(H['az'],H['el'])); m2=_vec(t,'SCALE',shine,s=_math(t,'ADD',1.,_math(t,'MULTIPLY',_ramp(t,near,.93,1.),2.2 if name=='dawn' else 0.))); _lk(t,m2,m.inputs[5]); c=m.outputs[1]
    if name=='dawn':
        a=_math(t,'ARCCOSINE',_math(t,'MINIMUM',near,1.)); c=_vec(t,'ADD',c,_vec(t,'SCALE',(90,66,36),s=_math(t,'MULTIPLY',_ramp(t,a,math.radians(.282),math.radians(.252)),cam)))
        for wide,(k_,q) in ((1.1,(1.9,(1.,.70,.36))),(4.2,(.42,(1.,.62,.28)))): c=_vec(t,'ADD',c,_vec(t,'SCALE',q,s=_math(t,'MULTIPLY',_math(t,'MULTIPLY',_math(t,'EXPONENT',_math(t,'MULTIPLY',a,-1./math.radians(wide))),k_),cam)))
    if name=='evening':      # the shadow of the Earth is still low, above it the pink belt, then blue
        r=t.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp; e.elements[0].position=.02; e.elements[0].color=(.80,.86,1.10,1); e.elements[1].position=.40; e.elements[1].color=(.66,.92,1.30,1)
        for p_,k_ in ((.105,(1.12,.86,.95,1)),(.165,(1.18,.84,.92,1)),(.26,(.88,.88,1.10,1))): q=e.elements.new(p_); q.color=k_
        _lk(t,s.outputs['Z'],r.inputs[0]); m3=t.nodes.new('ShaderNodeMix'); m3.data_type='VECTOR'; _lk(t,cam,m3.inputs[0]); m3.inputs[4].default_value=(1,1,1); _lk(t,r.outputs[0],m3.inputs[5]); c=_vec(t,'MULTIPLY',c,m3.outputs[1])
    if H['star']:
        v=t.nodes.new('ShaderNodeTexVoronoi'); v.voronoi_dimensions='3D'; v.feature='F1'; v.inputs['Scale'].default_value=210; _lk(t,dr,v.inputs['Vector']); w1=t.nodes.new('ShaderNodeTexWhiteNoise'); w1.noise_dimensions='3D'; _lk(t,v.outputs['Position'],w1.inputs['Vector'])
        mag=_math(t,'POWER',w1.outputs['Value'],9.); r=_math(t,'MULTIPLY_ADD',mag,.060,.062); warm=t.nodes.new('ShaderNodeMix'); warm.data_type='VECTOR'; sc=t.nodes.new('ShaderNodeSeparateXYZ'); _lk(t,w1.outputs['Color'],sc.inputs[0]); _lk(t,sc.outputs[1],warm.inputs[0]); warm.inputs[4].default_value=(1.1,.93,.78); warm.inputs[5].default_value=(.80,.93,1.2)
        c=_vec(t,'ADD',c,_vec(t,'SCALE',warm.outputs[1],s=_math(t,'MULTIPLY',_math(t,'MULTIPLY',_ramp(t,v.outputs['Distance'],r,0.),_math(t,'MULTIPLY_ADD',mag,2.6,.075)),_math(t,'MULTIPLY',cam,_math(t,'SUBTRACT',1.,veil)))))
    _lk(t,c,bg.inputs[0]); bg.inputs[1].default_value=1; w.cycles.sampling_method='MANUAL'; w.cycles.sample_map_resolution=1024; return w
def _new(name):
    """an unseen shade that is already there; one from an older state of this file (it may come with a saved scene) goes away and is made again"""
    o=bpy.data.objects.get(name)
    if o and o.get('state')!=STATE: bpy.data.objects.remove(o); [bpy.data.images.remove(i) for i in list(bpy.data.images) if i.name.startswith(name)]; o=None
    return o
def _west():
    """evening: what stands between the last sun and the valley (hills and a bank of cloud far in the west). The camera never sees it, it only throws the blue shade: at y metres everything below about WEST-.028*(y-WEST_Y) lies in it."""
    o=_new('WEST_SHADE')
    if o: return o
    import random; r=random.Random(4); n=300; f=[(r.uniform(.6,1.5)*2*math.pi/L,r.uniform(0,6.3),A) for L,A in ((23000,60),(9000,45),(4300,34),(2100,24),(1100,14),(600,8))]
    x=[-32000+64000*i/n for i in range(n+1)]; v=[(a,WEST_Y,-1400) for a in x]+[(a,WEST_Y,WEST+sum(A*math.sin(k*a+p) for k,p,A in f)) for a in x]
    m=bpy.data.meshes.new('WEST_SHADE'); m.from_pydata(v,[],[(i,i+1,n+2+i,n+1+i) for i in range(n)]); b=bpy.data.materials.new('WEST_SHADE'); b.use_nodes=True; next(q for q in b.node_tree.nodes if q.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value=(.1,.1,.12,1); m.materials.append(b); o=bpy.data.objects.new('WEST_SHADE',m); o['state']=STATE; bpy.context.scene.collection.objects.link(o); o.visible_camera=False; return o
def _wall(x,y):
    """day: one large soft shadow on the lower two thirds of the near wall of the gorge, its rim stays in the sun (x, y = where the ray to the sun leaves the level of the eye)"""
    import numpy as np; f=lambda a,b,v: (lambda t: t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1)); s=(1439+1.8*(x+480)-y)/2.06; s=s+34*np.sin(x/61.+y/143.)+22*np.sin(x/33.-y/71.+1.3)+11*np.sin(x/17.+y/29.+.4)
    return f(-55,60,s)*f(700,930,y)*f(560,330,x)*f(2650,2150,y)
def _clouds(name):
    """day: soft shadows of a few high clouds that lie outside the picture, so that sun and shade change over the valley; the hillside with the way stays in the sun"""
    o=_new('CLOUD_SHADE'); k=HOURS[name].get('dapple',0.)
    if not o and k:
        import numpy as np; n=1024; H=HOURS[name]; z=4200.; d=frame.sun(H['az'],H['el']); sx,sy=d[0]/d[2]*z,d[1]/d[2]*z; x0,x1,y0,y1=-10500.,10500.,-1500.,21000.; X,Y=np.meshgrid(np.linspace(x0,x1,n),np.linspace(y0,y1,n)); r=np.random.default_rng(DAPPLE); g=np.zeros((n,n))
        for L,a in ((5200,1.),(2700,.62),(1350,.33),(700,.17),(360,.09)):
            for _ in range(7): t=r.uniform(0,6.283); w=2*math.pi/L*r.uniform(.75,1.3); g+=a*np.sin(w*(X*math.cos(t)+Y*.8*math.sin(t))+r.uniform(0,6.283))/2.6
        q=np.clip((g-.10)/.75,0,1); q=q*q*(3-2*q); q*=1-np.exp(-((X-60)**2+(Y-150)**2)/900.**2); q=np.maximum(q,H.get('wall',0.)*_wall(X,Y)); im=bpy.data.images.new('CLOUD_SHADE',n,n,float_buffer=True); im.colorspace_settings.name='Non-Color'; px=np.ones((n,n,4),np.float32); px[...,:3]=q[...,None]; im.pixels.foreach_set(px.ravel()); im.pack()
        m=bpy.data.meshes.new('CLOUD_SHADE'); m.from_pydata([(x0+sx,y0+sy,z),(x1+sx,y0+sy,z),(x1+sx,y1+sy,z),(x0+sx,y1+sy,z)],[],[(0,1,2,3)]); u=m.uv_layers.new(name='UV'); [setattr(u.data[i],'uv',c) for i,c in enumerate(((0,0),(1,0),(1,1),(0,1)))]
        b=bpy.data.materials.new('CLOUD_SHADE'); b.use_nodes=True; t=b.node_tree; t.nodes.clear(); ot=t.nodes.new('ShaderNodeOutputMaterial'); tr=t.nodes.new('ShaderNodeBsdfTransparent'); tx=t.nodes.new('ShaderNodeTexImage'); tx.image=im; tx.extension='EXTEND'; v=_value(t,'DEPTH',k); c=_math(t,'SUBTRACT',1.,_math(t,'MULTIPLY',tx.outputs['Color'],v)); _lk(t,c,tr.inputs[0]); _lk(t,tr.outputs[0],ot.inputs[0]); m.materials.append(b)
        o=bpy.data.objects.new('CLOUD_SHADE',m); o['state']=STATE; bpy.context.scene.collection.objects.link(o); o.visible_camera=o.visible_diffuse=o.visible_glossy=o.visible_transmission=False
    if o:
        if o.name not in bpy.context.scene.collection.all_objects: bpy.context.scene.collection.objects.link(o)
        o.hide_render=not k
def _lens(name):
    """the glare of a real lens: strong round the sun of the dawn, faint round the lamps"""
    s=bpy.context.scene; b=HOURS[name]['bloom']
    if not hasattr(s,'compositing_node_group'): return
    g=bpy.data.node_groups.get('LENS')
    if not g:
        g=bpy.data.node_groups.new('LENS','CompositorNodeTree'); g.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor'); r=g.nodes.new('CompositorNodeRLayers'); q=g.nodes.new('CompositorNodeGlare'); q.name='GLARE'; o=g.nodes.new('NodeGroupOutput'); g.links.new(r.outputs['Image'],q.inputs['Image']); g.links.new(q.outputs['Image'],o.inputs[0]); q.inputs['Type'].default_value='Bloom'; q.inputs['Quality'].default_value='High'
    q=g.nodes['GLARE']; q.inputs['Strength'].default_value=b[0]; q.inputs['Threshold'].default_value=b[1]; q.inputs['Size'].default_value=b[2]; q.mute=b[0]<=0; s.compositing_node_group=g; s.render.use_compositing=True
def set_hour(name):
    """everything that changes with the hour"""
    global NOW
    NOW=name; H=HOURS[name]; s=bpy.context.scene; o=bpy.data.objects.get('SUN_MOON')
    if not o: o=bpy.data.objects.new('SUN_MOON',bpy.data.lights.new('SUN_MOON','SUN'))
    if o.name not in s.collection.all_objects: s.collection.objects.link(o)
    d=mathutils.Vector(frame.sun(H['az'],H['el'])); o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); o.hide_render=False; m=max(H['sun']); o.data.color=[c/m for c in H['sun']]; o.data.energy=m; o.data.angle=math.radians(H['angle'])
    _world(name); _group()
    for g in _all('AIR','SUNGLOW'):
        n=_fade(g).nodes
        def put(k,v):
            for i in range(3): n[k].inputs[i].default_value=float(v[i])
        def val(k,v): n[k].outputs[0].default_value=float(v)
        put('RAY',[r*H['ray'] for r in RAYLEIGH]); val('DUST',H['dust']); val('FOG',H['fog']); val('H_dust',H['H']); val('H_fog',H['Hf']); put('AMB',H['amb']); put('SUNGLOW',[c/(4*math.pi) for c in H['glow']]); val('G',H['g']); put('SUNDIR',d); put('WHICH',(name=='dawn',name=='evening',0)); val('GREY',H.get('grey',0.)); val('ON',1)
    _clouds(name); w=_west()
    if w.name not in s.collection.all_objects: s.collection.objects.link(w)
    w.hide_render=name!='evening'
    for c in bpy.data.collections:
        if c.name.startswith('VILLAGE_LIGHTS'): c.hide_render=H['lamp']<=0
    for g in _all('LAMPS','POWER'): g.nodes['POWER'].outputs[0].default_value=H['lamp']; g.nodes['SHARE'].outputs[0].default_value=H['share']
    v=s.view_settings; v.view_transform='AgX'; v.look=H['look']; v.exposure=0; v.gamma=1; _lens(name)
    h=bpy.app.handlers.render_init
    if not any(getattr(f,'__name__','')=='_follow' for f in h): h.append(_follow)
    return H
