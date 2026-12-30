"""kit.py : small tools for building with Blender in scripts: meshes from arrays, materials in few lines, thousands of instances from a list of places."""
import bpy, numpy as np, math, os, glob, warnings
warnings.filterwarnings('ignore')
A='/marsharbel-work/Motion-2026-12-29/terrain/assets/'      # shared, only read
MINE=os.path.dirname(os.path.abspath(__file__))+'/assets/'                                      # what the second round added (fetch.py)
def where(name): return MINE if os.path.isdir(MINE+name) else A

# ------------------------------------------------------------------ meshes
def mesh(name,P,faces,smooth=True,mats=(),slots=None,**attrs):
    """P points; faces: list of arrays with 3 or 4 columns; attrs: values at the points (n) or colours (n,3)"""
    m=bpy.data.meshes.new(name); P=np.asarray(P,'f4'); faces=[np.asarray(f,'i4') for f in faces if len(f)]; L=np.concatenate([f.ravel() for f in faces]); n=np.concatenate([np.full(len(f),f.shape[1],'i4') for f in faces]); st=np.concatenate([[0],np.cumsum(n)[:-1]]).astype('i4')
    m.vertices.add(len(P)); m.vertices.foreach_set('co',P.ravel()); m.loops.add(len(L)); m.loops.foreach_set('vertex_index',L); m.polygons.add(len(n)); m.polygons.foreach_set('loop_start',st)
    if slots is not None: m.polygons.foreach_set('material_index',np.concatenate(slots).astype('i4'))
    m.polygons.foreach_set('use_smooth',np.full(len(n),smooth)); m.update(calc_edges=True)
    for k,v in attrs.items():
        v=np.asarray(v,'f4')
        if v.ndim==2: a=m.attributes.new(k,'FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.column_stack([v[:,:3],np.ones(len(v),'f4')]).ravel())
        else: a=m.attributes.new(k,'FLOAT','POINT'); a.data.foreach_set('value',v)
    for x in mats: m.materials.append(x)
    return m
def obj(name,data,coll,loc=(0,0,0),rot=(0,0,0),scale=(1,1,1)):
    o=bpy.data.objects.new(name,data); o.location=loc; o.rotation_euler=rot; o.scale=scale; coll.objects.link(o); return o
def arrays(o):
    m=o.data; P=np.empty(len(m.vertices)*3,'f4'); m.vertices.foreach_get('co',P); return P.reshape(-1,3)

# ------------------------------------------------------------------ materials: every helper takes and gives sockets (or numbers)
class Mat:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=next(x for x in s.t.nodes if x.type=='BSDF_PRINCIPLED'); s.out=next(x for x in s.t.nodes if x.type=='OUTPUT_MATERIAL')
    def put(s,socket,v):
        if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,socket)
        elif isinstance(v,(tuple,list)) and len(v)==3 and len(getattr(socket,'default_value',(0,)*3))==4: socket.default_value=(*v,1)
        else: socket.default_value=v
    def node(s,kind,**k):
        n=s.t.nodes.new(kind)
        for a,b in k.items(): setattr(n,a,b)
        return n
    def pos(s,kind='Object'): return s.node('ShaderNodeTexCoord').outputs[kind]
    def world(s): return s.node('ShaderNodeNewGeometry').outputs['Position']
    def normal(s): return s.node('ShaderNodeNewGeometry').outputs['Normal']
    def xyz(s,v): n=s.node('ShaderNodeSeparateXYZ'); s.put(n.inputs[0],v); return n.outputs
    def mapping(s,v,loc=(0,0,0),rot=(0,0,0),scale=(1,1,1)):
        n=s.node('ShaderNodeMapping'); s.put(n.inputs['Vector'],v); s.put(n.inputs['Location'],loc); s.put(n.inputs['Rotation'],rot); s.put(n.inputs['Scale'],scale); return n.outputs[0]
    def img(s,path,v=None,data=False,box=False):
        n=s.node('ShaderNodeTexImage'); n.image=image(path,data)
        if box: n.projection='BOX'; n.projection_blend=.35
        if v is not None: s.put(n.inputs[0],v)
        return n.outputs['Color']
    def math(s,op,a,b=0.,c=None,clamp=False):
        n=s.node('ShaderNodeMath',operation=op,use_clamp=clamp); s.put(n.inputs[0],a); s.put(n.inputs[1],b)
        if c is not None: s.put(n.inputs[2],c)
        return n.outputs[0]
    def vmath(s,op,a,b=(0,0,0)):
        n=s.node('ShaderNodeVectorMath',operation=op); s.put(n.inputs[0],a)
        if op=='SCALE': s.put(n.inputs['Scale'],b)
        else: s.put(n.inputs[1],b)
        return n.outputs['Value' if op in('LENGTH','DOT_PRODUCT','DISTANCE') else 'Vector']
    def mix(s,f,a,b,mode='MIX'):
        n=s.node('ShaderNodeMix',data_type='RGBA',blend_type=mode,clamp_factor=True); s.put(n.inputs[0],f); s.put(n.inputs[6],a); s.put(n.inputs[7],b); return n.outputs[2]
    def mixf(s,f,a,b): n=s.node('ShaderNodeMix',data_type='FLOAT',clamp_factor=True); s.put(n.inputs[0],f); s.put(n.inputs[2],a); s.put(n.inputs[3],b); return n.outputs[0]
    def rng(s,v,a,b,c=0.,d=1.,smooth=True):
        n=s.node('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP' if smooth else 'LINEAR',clamp=True); s.put(n.inputs['Value'],v); s.put(n.inputs['From Min'],a); s.put(n.inputs['From Max'],b); s.put(n.inputs['To Min'],c); s.put(n.inputs['To Max'],d); return n.outputs['Result']
    def noise(s,v,scale,detail=4.,rough=.55,dist=0.,color=False):
        n=s.node('ShaderNodeTexNoise'); s.put(n.inputs['Vector'],v); s.put(n.inputs['Scale'],scale); s.put(n.inputs['Detail'],detail); s.put(n.inputs['Roughness'],rough); s.put(n.inputs['Distortion'],dist); return n.outputs['Color' if color else 0]
    def ramp(s,f,stops):
        n=s.node('ShaderNodeValToRGB'); s.put(n.inputs[0],f); e=n.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for x,(p,c) in zip(e,stops): x.position=p; x.color=(*c,1) if len(c)==3 else c
        return n.outputs[0]
    def attr(s,name,kind='GEOMETRY',color=False): n=s.node('ShaderNodeAttribute',attribute_name=name,attribute_type=kind); return n.outputs['Color' if color else 'Fac']
    def random(s): return s.node('ShaderNodeObjectInfo').outputs['Random']
    def hsv(s,c,h=.5,sat=1.,v=1.): n=s.node('ShaderNodeHueSaturation'); s.put(n.inputs['Hue'],h); s.put(n.inputs['Saturation'],sat); s.put(n.inputs['Value'],v); s.put(n.inputs['Color'],c); return n.outputs[0]
    def bw(s,c): n=s.node('ShaderNodeRGBToBW'); s.put(n.inputs[0],c); return n.outputs[0]
    def bump(s,h,strength,dist,normal=None):
        n=s.node('ShaderNodeBump'); s.put(n.inputs['Height'],h); s.put(n.inputs['Strength'],strength); s.put(n.inputs['Distance'],dist)
        if normal is not None: s.put(n.inputs['Normal'],normal)
        return n.outputs[0]
    def surface(s,**k):
        for a,v in k.items(): s.put(s.b.inputs[a.replace('_',' ')],v)
        return s.m
def image(path,data=False):
    p=path if path.startswith('/') else where(path.split('/')[0])+path
    for i in bpy.data.images:
        if i.get('src')==p: return i
    i=bpy.data.images.load(p); i['src']=p
    if data: i.colorspace_settings.name='Non-Color'
    return i

# ------------------------------------------------------------------ models from files
def models(name,*want,prefix=''):
    """mesh objects out of a file of the asset folder, at the origin, not in any scene"""
    import fnmatch
    f=glob.glob(where(name)+name+'/*.blend')[0]
    with bpy.data.libraries.load(f) as (a,b): b.objects=[o for o in a.objects if any(fnmatch.fnmatch(o,w) for w in want)]
    out=sorted([o for o in b.objects if o and o.type=='MESH'],key=lambda o:o.name)
    for o in out:
        o.parent=None; o.location=(0,0,0); o.rotation_euler=(0,0,0); o.scale=(1,1,1)
        for i in list(o.modifiers): o.modifiers.remove(i)
        for i in o.data.materials:
            for x in (i.node_tree.nodes if i and i.node_tree else ()):
                if x.type=='TEX_IMAGE' and x.image: x.image.filepath=bpy.path.abspath(x.image.filepath,library=x.image.library) if x.image.library else os.path.normpath(os.path.join(where(name)+name,x.image.filepath.replace('//','').lstrip('/'))) if x.image.filepath.startswith('//') else x.image.filepath
    return out
def fewer(o,faces):
    """the same model with fewer faces (seen from far away)"""
    n=len(o.data.polygons)
    if n<=faces: return o
    c=bpy.data.collections.get('FEWER') or bpy.data.collections.new('FEWER'); s=bpy.context.scene.collection
    if c.name not in s.children: s.children.link(c)
    c.objects.link(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=faces/n; bpy.context.view_layer.update(); q=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.remove(m); c.objects.unlink(o); o.data=q; return o
def whole(o,cell=.09):
    """takes away what hangs in the air: some scanned shrubs have twigs that touch nothing. Keeps the largest connected body"""
    m=o.data; P=arrays(o); q=np.floor(P/cell).astype(int); V,inv=np.unique(q,axis=0,return_inverse=True); inv=inv.ravel(); at={tuple(v):i for i,v in enumerate(V)}; lab=np.full(len(V),-1); n=0; N=[(a,b,c) for a in (-1,0,1) for b in (-1,0,1) for c in (-1,0,1) if (a,b,c)!=(0,0,0)]
    # a face joins the cells of its corners
    L=np.empty(len(m.loops),'i4'); m.loops.foreach_get('vertex_index',L); st=np.empty(len(m.polygons),'i4'); m.polygons.foreach_get('loop_start',st); par=np.arange(len(V))
    def root(i):
        while par[i]!=i: par[i]=par[par[i]]; i=par[i]
        return i
    first=np.repeat(inv[L[st]],np.diff(np.r_[st,len(L)])); E=np.unique(np.stack([first,inv[L]],1),axis=0)
    for a,b in E:
        a,b=root(a),root(b)
        if a!=b: par[a]=b
    for i,v in enumerate(V):
        for d in N[13:]:
            j=at.get((v[0]+d[0],v[1]+d[1],v[2]+d[2]))
            if j is not None:
                a,b=root(i),root(j)
                if a!=b: par[a]=b
    lab=np.array([root(i) for i in range(len(V))])[inv]; ids,cnt=np.unique(lab,return_counts=True); keep=ids[np.argmax(cnt)]; bad=lab!=keep
    if bad.any():
        import bmesh; b=bmesh.new(); b.from_mesh(m); b.verts.ensure_lookup_table(); bmesh.ops.delete(b,geom=[b.verts[i] for i in np.flatnonzero(bad)],context='VERTS'); b.to_mesh(m); b.free(); print('   ',o.name,'loose points taken away:',int(bad.sum()),'of',len(bad),[int(c) for c in sorted(cnt)[::-1][:5]])
    return o
def rooted(o):
    """moves a plant so that its foot is the origin (some scans lie metres away from it)"""
    P=arrays(o); z0,z1=P[:,2].min(),P[:,2].max(); low=P[P[:,2]<z0+.12*(z1-z0)]; c=np.array([*np.median(low[:,:2],0),z0]); mid=(P.min(0)+P.max(0))/2; wide=np.ptp(P,axis=0)[:2].max()
    if np.hypot(*c[:2])>.12*wide or abs(z0)>.1*(z1-z0): q=np.array([*(mid[:2] if np.hypot(*(c-mid)[:2])>.35*wide else c[:2]),z0]); o.data.vertices.foreach_set('co',(P-q).astype('f4').ravel()); o.data.update(); print('   ',o.name,'moved to its foot by',np.round(-q,2))
    return o
def tint(m,mul=(1,1,1),sat=1.,val=1.,hue=.5,spread=.25,seedname='tone'):
    """changes the colour picture of a finished plant material: tone, saturation, and a different brightness for every plant"""
    if m.get('tinted'): return
    m['tinted']=1; t=m.node_tree
    for x in [x for x in t.nodes if x.type=='TEX_IMAGE' and x.image and 'diff' in x.image.name]:
        L=[l for l in t.links if l.from_node==x and l.from_socket.name=='Color']; to=[l.to_socket for l in L]
        if not to: continue
        h=t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Hue'].default_value=hue; h.inputs['Saturation'].default_value=sat
        r=t.nodes.new('ShaderNodeAttribute'); r.attribute_type='INSTANCER'; r.attribute_name=seedname; g=t.nodes.new('ShaderNodeMapRange'); g.inputs['To Min'].default_value=val*(1-spread); g.inputs['To Max'].default_value=val*(1+spread); t.links.new(r.outputs['Fac'],g.inputs['Value']); t.links.new(g.outputs[0],h.inputs['Value'])
        c=t.nodes.new('ShaderNodeMix'); c.data_type='RGBA'; c.blend_type='MULTIPLY'; c.inputs[0].default_value=1; c.inputs[7].default_value=(*mul,1); t.links.new(x.outputs['Color'],h.inputs['Color']); t.links.new(h.outputs[0],c.inputs[6])
        for s in to: t.links.new(c.outputs[2],s)

# ------------------------------------------------------------------ instances
def scatter(name,sources,P,rot,scl,idx,coll,tone=None,**extra):
    """one object that shows sources[idx[i]] at P[i] with rotation rot[i] (euler) and size scl[i] (number or 3). tone and extra can be read in materials as INSTANCER attributes"""
    n=len(P); P=np.asarray(P,'f4').reshape(-1,3); scl=np.asarray(scl,'f4'); scl=np.repeat(scl[:,None],3,1) if scl.ndim==1 else scl; m=bpy.data.meshes.new(name+'_points'); m.vertices.add(n); m.vertices.foreach_set('co',P.ravel())
    for k,v in (('rot',np.asarray(rot,'f4')),('scl',scl)): a=m.attributes.new(k,'FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',v.ravel())
    a=m.attributes.new('idx','INT','POINT'); a.data.foreach_set('value',np.asarray(idx,'i4'))
    extra=dict(extra,tone=np.random.default_rng(n).random(n) if tone is None else tone)
    for k,v in extra.items(): a=m.attributes.new(k,'FLOAT','POINT'); a.data.foreach_set('value',np.asarray(v,'f4'))
    src=bpy.data.collections.new(name+'_SRC')
    for i,o in enumerate(sources):
        q=bpy.data.objects.new(f'{name}_{i:02d}',o.data if hasattr(o,'data') else o); src.objects.link(q)
    g=bpy.data.node_groups.new(name,'GeometryNodeTree'); g.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry'); N=g.nodes; L=g.links
    gi=N.new('NodeGroupInput'); go=N.new('NodeGroupOutput'); ip=N.new('GeometryNodeInstanceOnPoints'); ci=N.new('GeometryNodeCollectionInfo'); ci.transform_space='ORIGINAL'; ci.inputs['Collection'].default_value=src; ci.inputs['Separate Children'].default_value=True; ci.inputs['Reset Children'].default_value=True
    def at(k,t): x=N.new('GeometryNodeInputNamedAttribute'); x.data_type=t; x.inputs['Name'].default_value=k; return x.outputs['Attribute']
    L.new(gi.outputs[0],ip.inputs['Points']); L.new(ci.outputs[0],ip.inputs['Instance']); ip.inputs['Pick Instance'].default_value=True; L.new(at('idx','INT'),ip.inputs['Instance Index']); er=N.new('FunctionNodeEulerToRotation'); L.new(at('rot','FLOAT_VECTOR'),er.inputs[0]); L.new(er.outputs[0],ip.inputs['Rotation']); L.new(at('scl','FLOAT_VECTOR'),ip.inputs['Scale']); L.new(ip.outputs[0],go.inputs[0])
    o=obj(name,m,coll); x=o.modifiers.new('scatter','NODES'); x.node_group=g; return o
