"""plants.py : the trees and bushes of the valley as small meshes that are used many times. They are seen from 700 m to 9 km at 2 to 30 picture points, so a crown is a cloud of leaf tufts around dark cores.
make(name) -> object; KINDS lists them in the order of the index that the points carry."""
import bpy, numpy as np, math
F=np.float32
def _ball(n):
    """points evenly on a sphere"""
    i=np.arange(n)+.5; a=np.arccos(1-2*i/n); b=math.pi*(1+5**.5)*i; return np.stack([np.cos(b)*np.sin(a),np.sin(b)*np.sin(a),np.cos(a)],-1)
_ICO=None
def _ico():
    global _ICO
    if _ICO is None:
        p=(1+5**.5)/2; v=np.array([(-1,p,0),(1,p,0),(-1,-p,0),(1,-p,0),(0,-1,p),(0,1,p),(0,-1,-p),(0,1,-p),(p,0,-1),(p,0,1),(-p,0,-1),(-p,0,1)],float); v/=np.linalg.norm(v[0]); f=np.array([(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)])
        _ICO=(v,f)
    return _ICO
class Soup:
    def __init__(s): s.v=[]; s.f=[]; s.c=[]; s.n=0; s.nr=[]
    def add(s,v,f,c,nr): v=np.asarray(v,F); s.v.append(v); s.f.append(np.asarray(f)+s.n); s.n+=len(v); s.c.append(np.broadcast_to(np.asarray(c,F),(len(v),3)).copy()); s.nr.append(np.asarray(nr,F))
    def mesh(s,name,mat):
        v=np.concatenate(s.v); f=np.concatenate(s.f).astype(np.int32); c=np.concatenate(s.c); nr=np.concatenate(s.nr); nr=nr/(np.linalg.norm(nr,axis=1,keepdims=True)+1e-9); me=bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,3,dtype=np.int32)); me.update(); me.shade_smooth(); me.normals_split_custom_set_from_vertices(nr)
        a=me.attributes.new('col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.concatenate([c,np.ones((len(c),1),F)],1).ravel()); me.materials.append(mat); return me
def puff(s,r,centre,size,col,leaves=60,leaf=.34,core=True,up=.25,dark=.65):
    """one bunch of foliage: a dark core, tufts around it"""
    centre=np.asarray(centre,float); size=np.broadcast_to(np.asarray(size,float),3)
    if core:
        v,f=_ico(); w=v*(1+r.uniform(-.18,.18,(12,1)))*size*.78+centre; s.add(w,f,np.asarray(col)*dark*(.8+.4*(v[:,2:]*.5+.5)),v+(0,0,up))
    d=_ball(leaves)+r.normal(0,.22,(leaves,3)); d/=np.linalg.norm(d,axis=1,keepdims=True); rad=r.uniform(.72,1.12,(leaves,1)); p=centre+d*size*rad
    t=np.cross(d,r.normal(size=(leaves,3))); t/=np.linalg.norm(t,axis=1,keepdims=True); b=np.cross(d*.75+r.normal(0,.55,(leaves,3)),t); b/=np.linalg.norm(b,axis=1,keepdims=True); L=leaf*r.uniform(.6,1.35,(leaves,1)); q=np.stack([p+t*L,p-t*L*.5+b*L*.87,p-t*L*.5-b*L*.87],1).reshape(-1,3)
    shade=(.62+.38*(d[:,2:]*.5+.5))*(.8+.4*r.random((leaves,1)))*np.clip((rad-.6)/.4,.55,1.1); c=np.repeat(np.asarray(col)*shade,3,0); s.add(q,np.arange(leaves*3).reshape(-1,3),c,np.repeat(d*size[::-1]/size.max()+r.normal(0,.28,(leaves,3))+(0,0,up),3,0))
def stick(s,a,b,ra,rb,col=(.16,.125,.095),n=5):
    a=np.asarray(a,float); b=np.asarray(b,float); d=b-a; d/=np.linalg.norm(d)+1e-9; u=np.cross(d,(.3,.9,.2)); u/=np.linalg.norm(u); w=np.cross(d,u); t=np.arange(n)/n*2*math.pi; ring=np.cos(t)[:,None]*u+np.sin(t)[:,None]*w; i=np.arange(n); j=(i+1)%n
    s.add(np.concatenate([a+ring*ra,b+ring*rb]),np.concatenate([np.stack([i,j,j+n],-1),np.stack([i,j+n,i+n],-1)]),col,np.concatenate([ring,ring]))
def oak(r,h=6.,w=6.4,col=(.160,.180,.065)):
    s=Soup(); stick(s,(0,0,-.8),(r.uniform(-.3,.3),r.uniform(-.3,.3),h*.45),.24,.15)
    for i in range(int(r.integers(13,18))):
        a=i*2.4+r.uniform(-.6,.6); k=((i+.5)/16)**.5; z=h*(.24+.60*r.random()*(1.12-.62*k)); p=(math.cos(a)*k*w*.36,math.sin(a)*k*w*.36,z); q=r.uniform(.75,1.25)*w*.185; puff(s,r,p,(q,q,q*.82),np.array(col)*r.uniform(.72,1.32),84,.25)
    return s
def pine(r,h=11.,w=5.6,col=(.145,.190,.070),flat=.0):
    s=Soup(); lean=r.uniform(-.06,.06,2)*h; stick(s,(0,0,-.8),(*lean,h*.93),.22,.05,(.21,.14,.095)); n=int(r.integers(19,25))
    for i in range(n):
        t=(i+r.random())/n; z=h*(.22+.74*t); a=i*2.4+r.uniform(-.5,.5); wide=w*.5*((1-t)**.55*(1-flat)+flat*(1.1-abs(t-.8)))*r.uniform(.7,1.1); k=r.uniform(.35,.85)*wide; p=(math.cos(a)*k+lean[0]*t,math.sin(a)*k+lean[1]*t,z); q=max(.6,wide*.52)*r.uniform(.8,1.2); puff(s,r,p,(q*1.1,q*1.1,q*.66),np.array(col)*r.uniform(.70,1.28),64,.24,up=.35)
        if i%3==0: stick(s,(lean[0]*t,lean[1]*t,z-.4),p,.07,.03,(.19,.13,.09),4)
    return s
def cypress(r,h=9.,w=1.7,col=(.100,.135,.055)):
    s=Soup(); stick(s,(0,0,-.6),(0,0,h*.4),.14,.08)
    for i in range(11): t=(i+.35)/11; q=w*.5*(math.sin(min(1,t*1.6+.25)*math.pi*.5)*(1-t**2.6)+.12); puff(s,r,(r.uniform(-.08,.08),r.uniform(-.08,.08),h*(.09+.9*t)),(q,q,h*.085),np.array(col)*r.uniform(.8,1.2),60,.19,up=.1)
    return s
def bush(r,h=1.6,w=2.4,col=(.187,.195,.080),n=6,leaves=40,leaf=.17):
    s=Soup()
    for i in range(n): a=r.uniform(0,6.28); k=r.random()*w*.30; q=w*.27*r.uniform(.8,1.25); puff(s,r,(math.cos(a)*k,math.sin(a)*k,h*.42*r.uniform(.75,1.15)),(q,q,h*.42),np.array(col)*r.uniform(.72,1.28),leaves,leaf)
    return s
def bare(r,h=5.,w=4.6,col=(.175,.150,.118),bloom=0.,tall=False):
    """a tree without leaves in March: grey twigs, buds, here and there blossom"""
    s=Soup(); stick(s,(0,0,-.5),(0,0,h*.35),.16,.12,(.17,.145,.12)); n=26
    for i in range(n):
        a=i*2.4; t=r.random(); z0=h*r.uniform(.25,.5)
        if tall: z0=h*r.uniform(.1,.7); p=np.array((math.cos(a)*w*.5*r.uniform(.4,1),math.sin(a)*w*.5*r.uniform(.4,1),min(h,z0+h*r.uniform(.22,.38))))
        else: p=np.array((math.cos(a)*w*.5*r.uniform(.45,1),math.sin(a)*w*.5*r.uniform(.45,1),h*r.uniform(.62,1.)))
        stick(s,(0,0,z0),p,.05,.018,np.array(col)*r.uniform(.7,1.2),3); m=10; d=r.normal(size=(m,3)); q=p+d*(.36,.36,.26); u=r.normal(size=(m,3)); u/=np.linalg.norm(u,axis=1,keepdims=True); e=.42*r.uniform(.6,1.3,(m,1)); k=np.cross(u,r.normal(size=(m,3))); k/=np.linalg.norm(k,axis=1,keepdims=True); tri=np.stack([q-u*e,q+u*e,q+k*.055],1).reshape(-1,3); cc=np.where(r.random((m,1))<bloom,(.62,.50,.50),np.array(col)*r.uniform(.7,1.35,(m,1))); s.add(tri,np.arange(m*3).reshape(-1,3),np.repeat(cc,3,0),np.repeat(d+(0,0,.5),3,0))
        if bloom:
            m=9; d=r.normal(size=(m,3)); q=p+d*.42; u=r.normal(size=(m,3)); u/=np.linalg.norm(u,axis=1,keepdims=True); k=np.cross(u,r.normal(size=(m,3))); k/=np.linalg.norm(k,axis=1,keepdims=True); tri=np.stack([q-u*.13,q+u*.13,q+k*.2],1).reshape(-1,3); s.add(tri,np.arange(m*3).reshape(-1,3),(.60,.50,.49),np.repeat(d+(0,0,.6),3,0))
    return s
def cedar(r,h=15.,w=14.,col=(.034,.052,.030)):
    s=Soup(); stick(s,(0,0,-1),(0,0,h*.9),.6,.15,(.13,.105,.085),6)
    for i in range(9):
        t=(i+.6)/9; z=h*(.28+.70*t); W=w*.5*(1-.62*t**1.6)
        for j in range(4): a=i*2.1+j*1.57+r.uniform(-.4,.4); k=W*r.uniform(.45,.8); puff(s,r,(math.cos(a)*k,math.sin(a)*k,z+r.uniform(-.3,.3)),(W*.34,W*.34,.42),np.array(col)*r.uniform(.8,1.25),26,.5,up=.6)
    return s
# kind: maker, arguments ; the index is the number that a point carries
KINDS=[('oak0',oak,dict(h=6.2,w=6.6)),('oak1',oak,dict(h=5.2,w=6.8,col=(.184,.200,.074))),('oak2',oak,dict(h=7.4,w=7.0,col=(.132,.160,.058))),
 ('pine0',pine,dict(h=11.5,w=5.6)),('pine1',pine,dict(h=9.,w=5.2,col=(.168,.210,.076))),('pine2',pine,dict(h=13.,w=7.2,flat=.55,col=(.135,.180,.064))),
 ('cypress0',cypress,dict()),('cypress1',cypress,dict(h=7.,w=2.1,col=(.120,.155,.070))),
 ('bush0',bush,dict()),('bush1',bush,dict(h=1.1,w=1.9,col=(.205,.185,.092))),('bush2',bush,dict(h=2.4,w=3.1,col=(.155,.180,.066),n=8,leaves=46)),
 ('bare0',bare,dict()),('bare1',bare,dict(h=4.,w=4.2,bloom=.35)),('poplar',bare,dict(h=13.,w=2.6,tall=True,col=(.20,.175,.135))),
 ('cedar0',cedar,dict()),('cedar1',cedar,dict(h=11.,w=10.)),
 ('fresh0',oak,dict(h=7.2,w=5.8,col=(.165,.200,.062))),('fresh1',cypress,dict(h=12.,w=2.9,col=(.150,.185,.066)))]      # poplars, walnuts and willows in their first green
INDEX={k[0]:i for i,k in enumerate(KINDS)}
def leaf_material(light,name='VALLEY leaves'):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); a=t.nodes.new('ShaderNodeAttribute'); a.attribute_name='col'; i=t.nodes.new('ShaderNodeAttribute'); i.attribute_type='INSTANCER'; i.attribute_name='tint'; mx=t.nodes.new('ShaderNodeVectorMath'); mx.operation='MULTIPLY'; t.links.new(a.outputs['Color'],mx.inputs[0]); t.links.new(i.outputs['Vector'],mx.inputs[1]); c,g=light.air(t,mx.outputs[0])
    d=t.nodes.new('ShaderNodeBsdfDiffuse'); l=t.nodes.new('ShaderNodeBsdfTranslucent'); x=t.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value=.30; t.links.new(c,d.inputs[0]); y=t.nodes.new('ShaderNodeVectorMath'); y.operation='MULTIPLY'; y.inputs[1].default_value=(1.45,1.35,.7); t.links.new(c,y.inputs[0]); t.links.new(y.outputs[0],l.inputs[0]); t.links.new(d.outputs[0],x.inputs[1]); t.links.new(l.outputs[0],x.inputs[2]); e=t.nodes.new('ShaderNodeEmission'); t.links.new(g,e.inputs[0]); s=t.nodes.new('ShaderNodeAddShader'); t.links.new(x.outputs[0],s.inputs[0]); t.links.new(e.outputs[0],s.inputs[1]); t.links.new(s.outputs[0],o.inputs[0]); return m
def make_all(light,coll):
    m=leaf_material(light); out=[]
    for i,(n,f,k) in enumerate(KINDS): s=f(np.random.default_rng(100+i),**k); me=s.mesh(n,m); o=bpy.data.objects.new(f'P{i:02d}_{n}',me); coll.objects.link(o); out.append(o)
    return out
