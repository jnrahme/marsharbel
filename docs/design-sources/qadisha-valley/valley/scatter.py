"""scatter.py : where the woods, the bushes and the orchards stand, and the one object that sets them there (geometry nodes, instances)."""
import bpy, numpy as np, math, frame, ground as G, plants
F=np.float32
def horizon(land,half=.43,n=2600):
    """for each direction and distance: how high something must reach to be seen over the ground in front of it (height angle, as a table)"""
    t=np.linspace(-half,half,1400).astype(F); ly=np.linspace(math.log(690),math.log(19800),n); y=np.exp(ly).astype(F); X=t[:,None]*y; Y=np.broadcast_to(y,X.shape); a=land.height(X,Y)/y; top=np.maximum.accumulate(a,axis=1); return dict(a=np.concatenate([np.full((len(t),1),-9,F),top[:,:-1]],1),t0=-half,dt=t[1]-t[0],l0=ly[0],dl=ly[1]-ly[0])
def seen(hz,x,y,z,margin=.0004):
    i=np.clip(((x/y-hz['t0'])/hz['dt']).round(),0,hz['a'].shape[0]-1).astype(np.int32); j=np.clip(((np.log(y)-hz['l0'])/hz['dl']).astype(np.int32)-2,0,hz['a'].shape[1]-1); return z/y>hz['a'][i,j]-margin
def wood(land,x,y,z,g=None):
    """how dense the wood is, 0..1"""
    g=g or {k:land.mix(x,y,k) for k in ('s','c','C','a','nx','ny')}; s=g['s']; l=np.sqrt(1+s*s); north=np.clip((-.35*g['nx']+.75*g['ny'])/l,-1,1)      # + = turned away from the sun
    n=G.fbm2(x/330,y/330,4,201); m=G.fbm2(x/58,y/58,3,205); slope=G.smooth(.16,.46,s)*(1-.80*G.smooth(.95,1.5,s)); hollow=np.clip(g['c']/5,-1,1)*.22+np.clip(g['C']/30,-1,1)*.16+.09*(g['a']-2.7)
    d=.44+.66*n+.46*m+hollow+.34*north; d=G.smooth(.10,.80,d)*slope; top=1-G.smooth(300,560,z+90*n); gorge=1+.35*G.smooth(0,-160,z); return np.clip(d*top*gorge,0,1),g
def farm(land,x,y,z,g):
    """orchards and gardens on the gentle ground round the villages, 0..1"""
    return G.smooth(.55,.28,g['s'])*G.smooth(-90,-10,z)*G.smooth(470,300,z)*G.smooth(-.1,.35,G.fbm2(x/210,y/210,3,211)+.1)
def jitter(x0,x1,y0,y1,step,rng):
    nx=int((x1-x0)/step); ny=int((y1-y0)/step); X,Y=np.meshgrid(np.arange(nx),np.arange(ny)); return (x0+(X.ravel()+rng.random(nx*ny))*step).astype(F),(y0+(Y.ravel()+rng.random(nx*ny))*step).astype(F)
def plan(land,log=print,avoid=None):
    """all plants as arrays: x y z kind size turn tint"""
    rng=np.random.default_rng(3); hz=horizon(land); out=[]; I=plants.INDEX
    def put(x,y,z,kind,size,tint): out.append((x,y,z,kind.astype(np.int32),size.astype(F),tint.astype(F)))
    for y0,y1,st,sb in ((690,2000,4.0,2.6),(2000,3400,4.7,3.2),(3400,5200,5.8,5.4),(5200,7600,7.4,8.),(7600,10500,10.,0)):
        h=.43*y1; x,y=jitter(-h,h,y0,y1,st,rng); m=np.abs(x)<.43*y; x,y=x[m],y[m]; z=land.height(x,y); m=seen(hz,x,y,z+6); x,y,z=x[m],y[m],z[m]; d,g=wood(land,x,y,z); r=rng.random(len(x)); f=farm(land,x,y,z,g); steep=g['s']>1.15
        if avoid is not None: keep=~avoid(x,y); d=d*keep; f=f*keep
        big=r<d*(1.-.5*steep)*.92; k=np.count_nonzero(big); u=rng.random(k); X,Y,Zz=x[big],y[big],z[big]; pine=G.smooth(-.05,.35,G.n2(X/420,Y/420,221)+.25*(u-.5)-.0009*(Zz-150)); v=rng.random(k)
        kind=np.where(v<pine*.80,rng.integers(I['pine0'],I['pine2']+1,k),rng.integers(I['oak0'],I['oak2']+1,k)); cy=(rng.random(k)<.07)&(Zz<250); kind=np.where(cy,rng.integers(I['cypress0'],I['cypress1']+1,k),kind); size=(.62+.62*rng.random(k)**1.3)*(.80+.35*d[big])*np.where(g['s'][big]>1.,.72,1.)*(1+.18*(y1>6000)); put(X,Y,Zz,kind,size,np.stack([.80+.45*rng.random(k),.84+.36*rng.random(k),.75+.5*rng.random(k)],-1)*(1.12-.30*d[big])[:,None])
        wet=G.smooth(3.6,4.7,g['a'][big])*G.smooth(330,200,Zz)*G.smooth(.75,.5,g['s'][big]); fr=rng.random(k)<.03+.55*wet; out[-1][3][fr]=np.where(rng.random(fr.sum())<.6,I['fresh0'],I['fresh1'])
        # orchards: rows that follow the slope
        o=(~big)&(rng.random(len(x))<f*.34); k=np.count_nonzero(o); kind=np.where(rng.random(k)<.62,I['bare0'],np.where(rng.random(k)<.55,I['bare1'],np.where(rng.random(k)<.45,I['poplar'],np.where(rng.random(k)<.5,I['fresh0'],I['oak1'])))); put(x[o],y[o],z[o],kind,.65+.6*rng.random(k),np.stack([.85+.3*rng.random(k)]*3,-1))
        if sb:      # bushes between the trees and on the ledges of the walls
            x,y=jitter(-h,h,y0,y1,sb,rng); m=np.abs(x)<.43*y; x,y=x[m],y[m]; z=land.height(x,y); m=seen(hz,x,y,z+1.6); x,y,z=x[m],y[m],z[m]; d,g=wood(land,x,y,z); e=1.5; hs=np.hypot(land.height(x+e,y)-land.height(x-e,y),land.height(x,y+e)-land.height(x,y-e))/(2*e); ledge=G.smooth(1.9,.75,hs)*G.smooth(.6,1.1,g['s'])*(.35+.65*G.smooth(-1.5,2.5,g['c'])); cleft=G.smooth(1.6,6.,g['c'])*G.smooth(.7,1.2,g['s'])
            q=np.clip(.10+.42*d+.62*cleft+.75*ledge*G.smooth(-.35,.35,G.fbm2(x/40,y/40,2,231)),0,.9)*G.smooth(.10,.30,g['s'])*G.smooth(620,420,z)
            if avoid is not None: q=q*~avoid(x,y)
            b=rng.random(len(x))<q; k=np.count_nonzero(b); kind=rng.integers(I['bush0'],I['bush2']+1,k); tall=(rng.random(k)<(.26*ledge+.22*cleft)[b]); kind=np.where(tall,rng.integers(I['oak0'],I['oak2']+1,k),kind); put(x[b],y[b],z[b],kind,(.55+.85*rng.random(k)**1.6)*np.where(tall,.62,1.15)*(1.+.35*(y0>3000)),np.stack([.8+.5*rng.random(k),.82+.4*rng.random(k),.75+.5*rng.random(k)],-1))
        if y0<700:      # cushions of thyme and thorn on the nearest slope
            x,y=jitter(-.43*1350,.43*1350,690,1350,1.9,rng); m=np.abs(x)<.43*y; x,y=x[m],y[m]; z=land.height(x,y); m=seen(hz,x,y,z+.8); x,y,z=x[m],y[m],z[m]; q=.10+.16*G.smooth(-.4,.4,G.fbm2(x/18,y/18,2,241)); q=q*G.smooth(1350,1050,y)
            if avoid is not None: q=q*~avoid(x,y)
            b=rng.random(len(x))<q; k=np.count_nonzero(b); put(x[b],y[b],z[b],rng.integers(I['bush0'],I['bush2'],k),.22+.38*rng.random(k)**1.5,np.stack([.95+.6*rng.random(k),.95+.45*rng.random(k),.8+.5*rng.random(k)],-1))
        log(f'  {y0}..{y1}: {sum(len(o[0]) for o in out)}')
    for (cx,cy),n,a,b,big in (((255,9758),420,190,120,1.),((610,9560),90,120,60,.6),((-260,9470),70,110,50,.6),((60,9250),60,150,40,.55)):
        q=rng.normal(size=(n,2))*.46; r=np.hypot(q[:,0],q[:,1]); q=q[r<1.05]; x=(cx+q[:,0]*a).astype(F); y=(cy+q[:,1]*b).astype(F); z=land.height(x,y); k=len(x); put(x,y,z,rng.integers(I['cedar0'],I['cedar1']+1,k),big*(.75+.55*rng.random(k)),np.stack([.8+.4*rng.random(k)]*3,-1)*np.array((1.,1.,1.05)))
    x,y,z,k,s,t=[np.concatenate(a) for a in zip(*out)]; m=seen(hz,x,y,z+np.where(k>=I['cedar0'],12.,np.where(k>=I['bush0'],2.,7.))*s,.0002); return dict(x=x[m],y=y[m],z=z[m],kind=k[m],size=s[m],tint=t[m],turn=rng.random(m.sum()).astype(F)*6.283)
def cloud(name,p,coll,kinds):
    """points with their attributes and the nodes that set one plant on each"""
    n=len(p['x']); me=bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co',np.stack([p['x'],p['y'],p['z']],-1).astype(F).ravel())
    def at(k,t,v,f): a=me.attributes.new(k,t,'POINT'); a.data.foreach_set(f,v.ravel())
    at('kind','INT',p['kind'].astype(np.int32),'value'); r=np.zeros((n,3),F); r[:,2]=p['turn']; at('turn','FLOAT_VECTOR',r,'vector'); q=np.random.default_rng(9).random(n)*.24+.88; at('size','FLOAT_VECTOR',np.stack([p['size'],p['size'],p['size']*q],-1).astype(F),'vector'); at('tint','FLOAT_VECTOR',p['tint'].astype(F),'vector')
    if 'airshade' in p: at('airshade','FLOAT_VECTOR',p['airshade'].astype(F),'vector')
    o=bpy.data.objects.new(name,me); coll.objects.link(o); t=bpy.data.node_groups.new(name,'GeometryNodeTree'); t.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); t.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry'); N=t.nodes; L=t.links
    a=N.new('NodeGroupInput'); b=N.new('NodeGroupOutput'); mp=N.new('GeometryNodeMeshToPoints'); ci=N.new('GeometryNodeCollectionInfo'); ci.inputs['Collection'].default_value=kinds; ci.inputs['Separate Children'].default_value=True; ci.inputs['Reset Children'].default_value=True; ins=N.new('GeometryNodeInstanceOnPoints'); ins.inputs['Pick Instance'].default_value=True
    def named(k,typ): x=N.new('GeometryNodeInputNamedAttribute'); x.data_type=typ; x.inputs['Name'].default_value=k; return next(o for o in x.outputs if o.enabled and o.name=='Attribute')
    e=N.new('FunctionNodeEulerToRotation'); L.new(named('turn','FLOAT_VECTOR'),e.inputs[0]); L.new(a.outputs[0],mp.inputs['Mesh']); L.new(mp.outputs[0],ins.inputs['Points']); L.new(ci.outputs[0],ins.inputs['Instance']); L.new(named('kind','INT'),ins.inputs['Instance Index']); L.new(e.outputs[0],ins.inputs['Rotation']); L.new(named('size','FLOAT_VECTOR'),ins.inputs['Scale']); L.new(ins.outputs[0],b.inputs[0]); md=o.modifiers.new('plants','NODES'); md.node_group=t; return o
