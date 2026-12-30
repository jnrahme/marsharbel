"""valley.py : builds the valley of Qadisha from 700 m to the snow ridge and saves valley.blend (collection VALLEY).
    Blender -b --factory-startup --python valley.py [-- old]      (old = takes the eroded heights of the last time from cache.npz)
In VALLEY: GROUND (the net that the eye sees), AROUND (coarse ground outside the pictures, only for shade and bounced light), VILLAGES, WOODS (points that carry the plants), collection VILLAGE_LIGHTS with VILLAGE_LAMPS. Light, air and hours: ../light.py."""
import sys,os,time; D='/marsharbel-work/Motion-2026-12-29/terrain/'; sys.path[:0]=[D,D+'valley2']
import bpy, numpy as np, math, frame, light, fetch, ground as G, roads, village, plants, scatter, air
from mathutils import kdtree
F=np.float32; T0=time.time()
def say(*a): print('[valley %5.1f]'%(time.time()-T0),*a,flush=True)
ZONES=[((-1450,1450,600,3480),(8.,4.,2.),(60,30,12),.006,140,1.,1,1.),((-3300,3300,2900,7900),(16.,8.,4.),(60,30,12),.006,220,1.,21,1.),((-8600,8600,7000,20200),(32.,16.,8.),(60,34,14),.0075,420,1.6,41,.35)]
def zones(old='all'):
    """three grids, 2 m, 4 m and 8 m between the points, each worn by water for itself. old: '' = all new, 'all' = as last time (cache), '12' = only the first one new"""
    Z=[]
    for i,(b,c,n,k,keep,ro,sd,am) in enumerate(ZONES):
        p=D+f'valley2/cache{i}.npz'
        if (old=='all' or str(i) in old) and os.path.exists(p): f=np.load(p); Z.append(dict(h=f['h'],A=f['A'],g=tuple(float(v) for v in f['g']))); continue
        z=G.zone(*b,c,n,k,keep,ro,sd,am,log=say); np.savez(p,**z); Z.append(z)
    return Z
def net(name,P,N=None,keep=None):
    n,m=P.shape[:2]; i=(np.arange(n-1)[:,None]*m+np.arange(m-1)).ravel(); Q=np.stack([i,i+1,i+m+1,i+m],-1).astype(np.int32)
    if keep is not None: Q=Q[keep.ravel()]
    me=bpy.data.meshes.new(name); me.vertices.add(n*m); me.vertices.foreach_set('co',P.astype(F).ravel()); me.loops.add(Q.size); me.loops.foreach_set('vertex_index',Q.ravel()); me.polygons.add(len(Q)); me.polygons.foreach_set('loop_start',np.arange(0,Q.size,4,dtype=np.int32)); me.update(); me.shade_smooth()
    if N is not None: me.normals_split_custom_set_from_vertices(N.reshape(-1,3))
    return me
def put(me,name,typ,v,f): a=me.attributes.new(name,typ,'POINT'); a.data.foreach_set(f,np.asarray(v,F).ravel())
def matt(name,col='col'):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value=1; b.inputs['Specular IOR Level'].default_value=0; b.inputs['Emission Strength'].default_value=1
    if isinstance(col,str): q=t.nodes.new('ShaderNodeAttribute'); q.attribute_name=col; col=q.outputs['Color']
    c,g=light.air(t,col)
    if isinstance(c,tuple): return m
    t.links.new(c,b.inputs['Base Color']); t.links.new(g,b.inputs['Emission Color']); return m
def around(coll):
    """the country outside the two pictures: nobody sees it, but it shades and lights what one sees"""
    a=np.radians(np.concatenate([np.arange(23.2,336.9,1.6)])); r=np.exp(np.linspace(math.log(720),math.log(23500),150)); X=(np.sin(a)[:,None]*r).astype(F); Y=(np.cos(a)[:,None]*r).astype(F); Z=frame.height(X,Y).astype(F)-6; P=np.stack([X,Y,Z],-1); me=net('AROUND',P); s=G.smooth(560,900,Z); put(me,'col','FLOAT_COLOR',np.concatenate([G.lerp(np.broadcast_to(np.array((.15,.14,.085),F),P.shape),(.80,.82,.86),s),np.ones((*Z.shape,1),F)],-1),'color'); me.materials.append(matt('VALLEY around')); o=bpy.data.objects.new('AROUND',me); o.visible_camera=False; coll.objects.link(o); return o
def hidden(land,coll):
    """the ground that the eye cannot see between the edges it sees: only there to throw shade"""
    t=np.arange(-.425,.4251,.0024).astype(F); y=np.exp(np.linspace(math.log(690),math.log(19800),1000)).astype(F); X=t[:,None]*y; Y=np.broadcast_to(y,X.shape); h=land.height(X,Y); e=h/y; env=np.maximum.accumulate(e,1); hid=e<env-.0016; k=hid[1:,1:]&hid[:-1,1:]&hid[1:,:-1]&hid[:-1,:-1]; P=np.stack([X,Y,h],-1); me=net('HIDDEN',P,None,k); put(me,'col','FLOAT_COLOR',np.tile(np.array((.17,.155,.10,1.),F),(h.size,1)),'color'); me.materials.append(bpy.data.materials.get('VALLEY around') or matt('VALLEY around')); o=bpy.data.objects.new('HIDDEN',me); o.visible_camera=False; coll.objects.link(o)
def build(old='',step=.85,span=(-.425,.425),houses=True,woods=True,outside=True):
    fetch.all(); s=bpy.context.scene; C=bpy.data.collections.new('VALLEY'); s.collection.children.link(C); land=G.Land([G.fields(z) for z in zones(old)]); say('grids'); ways=roads.lay(land,say); A=air.Air(land)
    X,Y,Z=G.fan(land,step=step,span=span,log=say); S=G.dress(land,X,Y,Z,say,wood=scatter.wood); k=~((Y[1:,1:]==Y[1:,:-1])&(Y[:-1,1:]==Y[:-1,:-1])); me=net('GROUND',S.P,S.N,k); put(me,'col','FLOAT_COLOR',np.concatenate([S.col,np.ones((*S.col.shape[:2],1),F)],-1),'color'); put(me,'airshade','FLOAT_VECTOR',A.at(S.P[...,0],S.P[...,1],S.P[...,2]),'vector'); me.materials.append(matt('VALLEY ground')); C.objects.link(bpy.data.objects.new('GROUND',me)); say('ground points',len(me.vertices)); del S,X,Y,Z
    if outside: around(C); hidden(land,C)
    H=[]
    if houses:
        L=bpy.data.collections.new('VILLAGE_LIGHTS'); C.children.link(L); H,K=village.build(land,ways,light,C,L,say); H=H+K
        for o in list(C.objects)+list(L.objects):
            if o.type=='MESH' and o.name.startswith('VILLAGE'): m=o.data; v=np.empty(len(m.vertices)*3,F); m.vertices.foreach_get('co',v); v=v.reshape(-1,3); put(m,'airshade','FLOAT_VECTOR',A.at(v[:,0],v[:,1],v[:,2]),'vector')
    if woods:
        k=kdtree.KDTree(max(1,len(H))); [k.insert((h[0],h[1],0),i) for i,h in enumerate(H)]; k.balance(); W=land.z[1]
        def avoid(x,y): a=G.at(W['rd'],W['g'],x,y)<8; return a|np.array([(k.find((u,v,0))[2] or 1e9)<7. for u,v in zip(x.tolist(),y.tolist())],bool) if len(H) and len(x) else a
        q=bpy.data.collections.new('VALLEY_KINDS'); plants.make_all(light,q); p=scatter.plan(land,say,avoid); p['airshade']=A.at(p['x'],p['y'],p['z']); scatter.cloud('WOODS',p,C,q); say('plants',len(p['x']))
    say('triangles',{o.name:sum(len(q.vertices)-2 for q in o.data.polygons) if len(o.data.polygons)<400000 else 2*len(o.data.polygons) for o in C.all_objects if o.type=='MESH' and len(o.data.polygons)}); return C,land,ways
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.save_version=0; s=bpy.context.scene; build('all' if 'old' in sys.argv else ''); frame.cameras(); frame.gpu(); light.set_hour('day'); frame.aim('wide'); s.cycles.samples=128
    bpy.ops.wm.save_as_mainfile(filepath=D+'valley2/valley.blend',compress=True); say('saved',round(os.path.getsize(D+'valley2/valley.blend')/1e6),'MB')
if __name__=='__main__': main()
