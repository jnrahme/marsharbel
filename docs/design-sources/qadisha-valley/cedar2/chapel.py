"""chapel.py : a small old mountain chapel of Mount Lebanon, built stone by stone and saved as chapel.blend, collection CHAPEL.

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python chapel.py

Everything hangs on the empty CHAPEL_ROOT: put it (or a parent) at (28,177,-3). z = 0 is the ground outside, the floor inside lies 0.20 higher, two steps lead up to it.
The front looks toward -Y; CHAPEL_ROOT already carries the turn of 12 degrees and the shift that bring the door onto the end of the way.
Dark = hide_render on all CHAPEL_LIGHT_* and strength 0 in the material GLOW_CHAPEL (as bake.glow does it); chapel.lit(False) does both."""
import bpy, numpy as np, math, os, sys, time
HERE=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,HERE)
from cedar import lattice, material, mix, math_, attribute, unit, spline
ASSETS=os.path.dirname(HERE[:-1])+'/assets/'
LX,LY,TOP=5.,3.,4.05                      # half length, half depth, height of the wall below the parapet
DOOR=-1.45                                # middle of the door on the front wall
WIN=(dict(x=1.60,R=.15,e=.02,spring=2.95,z0=2.30),dict(x=3.75,R=.19,e=.02,spring=2.45,z0=1.95))      # the two windows of the front wall: slits, not alike, one higher than the other
SIGHT=2.3                                 # middle of the altar on the back wall. The line of sight through the door meets that wall at .33: altar and cross stay out of it, or they read as a closed door leaf
RECESS=dict(x=DOOR,R=.92,e=.13,spring=1.80,z0=-.4); LEAF=dict(x=DOOR,R=.50,e=.05,spring=1.38,z0=-.4)
TURN=12.; PLACE=(.40,.20,0.)               # turn of the house and shift: with the collection at (28,177,-3) the door stands on the end of the way (27.6,173.95) and one sees two sides of the house
rng=np.random.default_rng(1828); UP=.20

# ---------------------------------------------------------------- stones
class Stones:
    """collects stones as rounded, hewn, chipped boxes; every stone gets its own tone and its own place in the photographed stone"""
    def __init__(s): s.V=[]; s.F=[]; s.T=[]; s.O=[]; s.n=0
    def add(s,pos,size,na=13,nb=9,nc=3,r=.013,rough=.013,bulge=.011,chip=.24,tone=None,boss=0.,wavy=0.,worn=0.):
        """pos(a,b,c) -> points (m,k,3) for a,b in -1..1 (length, height) and c = depth in metres; size (m,3) = length, height, depth
        boss: height of the rough face that the mason left standing, a few broken planes; wavy: how far the edges draw back unevenly; worn: how often a corner is gone"""
        m=len(size)
        if not m: return
        L,H,D=[size[:,i][:,None] for i in range(3)]; r=np.broadcast_to(np.asarray(r,float).reshape(-1,1) if np.ndim(r) else np.full((m,1),r),(m,1))
        def lines(W,n): w=W/2; e=np.concatenate([0*w,.35*r,1.2*r],1); t=np.linspace(0,1,n-4)[1:-1][None]; q=np.concatenate([-w+e,(-w+1.2*r)*(1-t)+(w-1.2*r)*t,w-e[:,::-1]],1); return q/w,np.minimum(q+w,w-q)
        A,ea=lines(L,na); B,eb=lines(H,nb); a=np.repeat(A[:,:,None],nb,2); b=np.repeat(B[:,None,:],na,1); ra=np.maximum(0,r[:,:,None]-ea[:,:,None]); rb=np.maximum(0,r[:,:,None]-eb[:,None,:]); q=np.minimum(np.sqrt(ra**2+rb**2),r[:,:,None]); back=r[:,:,None]-np.sqrt(np.maximum(0,r[:,:,None]**2-q**2)); f=(1-a**2)*(1-b**2); ph=rng.random((m,2)); up=np.sin(a*2.2+6*ph[:,0][:,None,None])*np.cos(b*1.7+6*ph[:,1][:,None,None]); c=back-bulge*(f**.6*(.7+.6*up))
        k=rng.random(m)<chip; ca=rng.choice([-1.,1.],m); cb=rng.choice([-1.,1.],m); rr=rng.uniform(.035,.10,m); d=np.sqrt(((a-ca[:,None,None])*L[:,:,None]/2)**2+((b-cb[:,None,None])*H[:,:,None]/2)**2); c=c+(k*rng.uniform(.012,.045,m))[:,None,None]*np.clip(1.25-d/rr[:,None,None],0,1)
        X,Z=a*L[:,:,None]/2,b*H[:,:,None]/2; ea_,eb_=ea[:,:,None],eb[:,None,:]
        if boss:
            u=lambda lo,hi:rng.uniform(lo,hi,(m,6))[:,:,None,None]; g=lambda q:rng.normal(0,q,(m,6))[:,:,None,None]; t=(u(.30,1.)*boss*rng.uniform(.45,1.35,m)[:,None,None,None]+g(.17)*X[:,None]+g(.21)*Z[:,None]).min(1); ed=np.clip(ea_/(.9*r[:,:,None]+.012),0,1)*np.clip(eb_/(.9*r[:,:,None]+.012),0,1); c=c-np.clip(t,-.010,1.4*boss)*ed*ed*(3-2*ed)
        for ca,cb in ((-1,-1),(1,-1),(-1,1),(1,1)) if worn else ():
            d=np.sqrt((X-ca*L[:,:,None]/2)**2+(Z-cb*H[:,:,None]/2)**2); c=c+((rng.random(m)<worn)*rng.uniform(.010,.050,m))[:,None,None]*np.clip(1.2-d/rng.uniform(.025,.085,m)[:,None,None],0,1)
        if wavy:
            w=lambda q,k:.5+.30*np.sin(q*k+rng.uniform(0,6.28,(m,1,1)))+.20*np.sin(q*k*2.7+rng.uniform(0,6.28,(m,1,1))); a,b=a*(1-2*wavy/L[:,:,None]*w(b*np.sign(a)+3*(a>0),2.1)*np.abs(a)**5),b*(1-2*wavy/H[:,:,None]*w(a*np.sign(b)+3*(b>0),3.3)*np.abs(b)**5)
        # the front, then rings going back
        idx=np.arange(na*nb).reshape(na,nb); ring=np.concatenate([idx[:-1,0],idx[-1,:-1],idx[:0:-1,-1],idx[0,:0:-1]]); R=len(ring); a=a.reshape(m,-1); b=b.reshape(m,-1); c=c.reshape(m,-1); cs=[c]; g=np.linspace(0,1,nc+1)[1:]
        for t in g: cs.append(c[:,ring]*(1-t)+(D*t))
        a=np.concatenate([a]+[a[:,ring]]*nc,1); b=np.concatenate([b]+[b[:,ring]]*nc,1); c=np.concatenate(cs,1); P=pos(a,b,c); K=P.shape[1]; q=P.reshape(-1,3)
        dv=np.stack([lattice(q,5.2,11)-.5,lattice(q,5.2,12)-.5,lattice(q,5.2,13)-.5],-1)*2.6*rough+np.stack([lattice(q,17,14)-.5,lattice(q,17,15)-.5,lattice(q,17,16)-.5],-1)*1.3*rough; q=q+dv
        i,j=np.meshgrid(np.arange(na-1),np.arange(nb-1),indexing='ij'); F=[np.stack([idx[i,j],idx[i+1,j],idx[i+1,j+1],idx[i,j+1]],-1).reshape(-1,4)]; prev=ring
        for t in range(nc): cur=na*nb+t*R+np.arange(R); F.append(np.stack([cur,np.roll(cur,-1),np.roll(prev,-1),prev],-1)); prev=cur
        F=np.concatenate(F); F=(F[None]+np.arange(m)[:,None,None]*K).reshape(-1,4)+s.n; t=rng.random((m,3)) if tone is None else np.broadcast_to(tone,(m,3)); s.V.append(q); s.F.append(F); s.n+=len(q); s.T.append(np.repeat(t,K,0)); s.O.append(np.repeat(rng.uniform(-9,9,(m,3)),K,0)+q)
    def make(s,name,mat,coll):
        V=np.concatenate(s.V); F=np.concatenate(s.F); me=mesh(name,settle(V),F,True); at=me.attributes.new('tone','FLOAT_COLOR','POINT'); T=np.concatenate(s.T); at.data.foreach_set('color',np.column_stack([T,np.ones(len(T))]).astype(np.float32).ravel()); at=me.attributes.new('own','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',np.concatenate(s.O).astype(np.float32).ravel()); me.materials.append(mat); o=bpy.data.objects.new(name,me); coll.objects.link(o); return o
def settle(V):
    """three hundred years: the walls lean in a little and no course is quite straight any more"""
    V=np.array(V,float); z=np.clip(V[:,2],0,5); V[:,:2]*=(1-.0035*z)[:,None]; q=V*[1,1,1]; V[:,2]+=(lattice(q*[1,1,.2],.42,31)-.5)*.10*np.clip(z/2,0,1); V[:,0]+=(lattice(q,.55,32)-.5)*.05; V[:,1]+=(lattice(q,.55,33)-.5)*.05; V[:,2]+=UP; return V
def mesh(name,V,F,smooth=False):
    F=np.asarray(F); me=bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co',np.asarray(V,np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,F.shape[1],dtype=np.int32)); me.polygons.foreach_set('use_smooth',np.full(len(F),smooth)); me.update(); me.validate(); return me

# ---------------------------------------------------------------- walls
def half(o,z,t=0.):
    """half width of an opening with a slightly pointed arch at height z, t metres outside its edge"""
    z=np.asarray(z,float)-o['spring']; r=o['R']+o['e']+t; return np.where(z<=0,o['R']+t,np.sqrt(np.maximum(0,r*r-z*z))-o['e'])
def courses(z0,z1,h=(.24,.33)):
    z=[z0]
    while z[-1]<z1-h[0]*.6: z.append(z[-1]+(rng.uniform(*h) if h[0]>.3 or rng.random()<.62 else rng.uniform(.18,.23) if rng.random()<.5 else rng.uniform(.34,.40)))
    z=np.array(z); return z0+(z-z0)*(z1-z0)/(z[-1]-z0)
def wall(S,O,U,N,x0,x1,Z,openings=(),lengths=(.30,.72),quoin=None,ragged=0.,ring=.13,depth=.30,out=.013,joint=(.004,.011),lean=.004,gone=0.,hold=(9.,9.),**k):
    """fills a wall with courses; openings = arches that stay free; quoin(i,side) = how far the corner stone reaches into the course i"""
    O,U,N=[np.asarray(v,float) for v in (O,U,N)]; P=[]; old=[]
    for i,(a,b) in enumerate(zip(Z[:-1],Z[1:])):
        cuts=[]; L=x0+(quoin(i,0) if quoin else 0); R=x1-(quoin(i,1) if quoin else 0)
        for o in openings:
            if b>o['z0'] and a<o['top']:
                za,zb=max(a,o['z0']),b; wa,wb=half(o,za,ring if za>o['spring'] else 0),half(o,zb,ring if zb>o['spring'] else 0)
                if za<=o['spring']<zb: wa=o['R']; wb=max(wb,.62*o['R'])
                if zb>=o['top']: wb=min(wa*.55,.2)
                cuts.append((o['x']-wa,o['x']-wb,o['x']+wa,o['x']+wb))
        cuts.sort(); e=[(L,L)];
        for c in cuts: e+=[(c[0],c[1]),(c[2],c[3])]
        e.append((R,R)); joints=[]
        for (l0,l1),(r0,r1) in zip(e[::2],e[1::2]):
            l,r=(l0+l1)/2,(r0+r1)/2
            if r-l<.05: continue
            x=[l]
            while r-x[-1]>lengths[1]*1.25:
                for _ in range(12):
                    n=x[-1]+rng.uniform(*lengths)*(1.2 if a<.5 else 1)
                    if all(abs(n-q)>.09 for q in old): break
                x.append(n)
            if r-x[-1]>lengths[1]*.95: x.append((x[-1]+r)/2)
            x.append(r); joints+=x[1:-1]
            for j in range(len(x)-1): P.append((l0 if j==0 else x[j],l1 if j==0 else x[j],r0 if j==len(x)-2 else x[j+1],r1 if j==len(x)-2 else x[j+1],a,b))
        old=joints
    Q=[]
    for q in P:      # here and there two flat stones instead of one
        if q[2]-q[0]<.62 and q[5]-q[4]>.25 and rng.random()<.10 and abs(q[0]-q[1])+abs(q[2]-q[3])<.01: c=q[4]+(q[5]-q[4])*rng.uniform(.35,.65); Q+=[q[:4]+(q[4],c),q[:4]+(c,q[5])]
        else: Q.append(q)
    P=np.array(Q); P=P[(rng.random(len(P))>=gone)|((P[:,2]>hold[0])&(P[:,0]<hold[1]))]      # a few stones are gone, but none between hold
    if ragged: P[:,5]-=(P[:,5]>Z[-1]-1e-6)*(np.abs(rng.normal(0,ragged,len(P)))+(rng.random(len(P))<.09)*rng.uniform(.08,.17,len(P)))
    g=rng.uniform(*joint,(len(P),4)); lo0,lo1,hi0,hi1,a,b=P.T; lo0=lo0+g[:,0]; lo1=lo1+g[:,0]; hi0=hi0-g[:,1]; hi1=hi1-g[:,1]; a=a+g[:,2]; b=b-g[:,3]; o=rng.normal(0,out,len(P)); tl=rng.normal(0,.012,(len(P),2)); ro=rng.normal(0,lean,len(P))
    def pos(A,B,C):
        v=(B+1)/2; w=(A+1)/2; x=(lo0[:,None]*(1-v)+lo1[:,None]*v)*(1-w)+(hi0[:,None]*(1-v)+hi1[:,None]*v)*w; z=a[:,None]*(1-v)+b[:,None]*v+A*ro[:,None]*(hi0-lo0)[:,None]/2; x=x-B*ro[:,None]*(b-a)[:,None]/2; y=o[:,None]+A*tl[:,:1]*.6+B*tl[:,1:]*.4-C; return O+U*x[...,None]+N*y[...,None]+np.array([0,0,1.])*z[...,None]
    S.add(pos,np.stack([(hi0+hi1-lo0-lo1)/2,b-a,np.full(len(P),depth)],1),**k)
def skin(O,U,N,x0,x1,z0,z1,openings=(),d=.05):
    """the lime mortar between the stones: nearly flush, washed out in places"""
    O,U,N=[np.asarray(v,float) for v in (O,U,N)]; nx,nz=int((x1-x0)/d)+1,int((z1-z0)/d)+1; X,Z=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(z0,z1,nz),indexing='ij'); P=O+U*X[...,None]+np.array([0,0,1.])*Z[...,None]; q=P.reshape(-1,3); s=.034+.020*(lattice(q,6.,41)-.5)+.10*np.maximum(0,lattice(q,1.9,42)*.6+lattice(q,8.,43)*.4-.61); P=q-N*s[:,None]
    i=np.arange(nx*nz).reshape(nx,nz); F=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4); cx=(X[:-1,:-1]+d/2).ravel(); cz=(Z[:-1,:-1]+d/2).ravel(); k=np.ones(len(F),bool)
    for o in openings: k&=~((np.abs(cx-o['x'])<half(o,cz,.06))&(cz>o['z0']-.03)&(cz<o['top']+.10))
    return P,F[k]
def arch(S,O,U,N,o,t,n,depth=.34,out=.028,tone=None,**k):
    """the wedge stones of an arch, n on each side"""
    O,U,N=[np.asarray(v,float) for v in (O,U,N)]; R=o['R']+o['e']; q=np.repeat([-1.,1.],n); i=np.tile(np.arange(n),2); fr=(np.arange(n+1)+np.r_[0,rng.uniform(-.12,.12,n-1),0])/n; g=.006/(R+t/2); oo=out+rng.normal(0,.006,2*n)
    def pos(A,B,C):
        r=R+t*(B+1)/2+rng.normal(0,.004,(2*n,1)); full=np.arccos(np.clip(o['e']/r,-1,1)); th=full*(fr[i][:,None]*(1-(A+1)/2)+fr[i+1][:,None]*(A+1)/2)+g*(-A); x=o['x']+q[:,None]*(r*np.cos(th)-o['e']); z=o['spring']+r*np.sin(th); return O+U*x[...,None]+N*(oo[:,None]-C)[...,None]+np.array([0,0,1.])*z[...,None]
    # the left half is mirrored: turn the order along the arch so that all faces look outward
    def pos2(A,B,C): return pos(np.where(q[:,None]>0,-A,A),B,C)
    S.add(pos2,np.stack([np.full(2*n,(R+t/2)*math.acos(o['e']/(R+t/2))/n),np.full(2*n,t),np.full(2*n,depth)],1),tone=tone,**k)
def block(S,c,size,turn=0.,**k):
    """single hewn blocks: centre of the front face, size (length, height, depth), front toward -Y turned by `turn` degrees"""
    c=np.atleast_2d(np.asarray(c,float)); size=np.broadcast_to(np.asarray(size,float),(len(c),3)); a=math.radians(turn); U=np.array([math.cos(a),math.sin(a),0]); N=np.array([math.sin(a),-math.cos(a),0])
    S.add(lambda A,B,C:c[:,None]+U*(A*size[:,:1]/2)[...,None]-N*C[...,None]+np.array([0,0,1.])*(B*size[:,1:2]/2)[...,None],size,**k)

# ---------------------------------------------------------------- materials
def picture(N,name,file,colour=True):
    i=N('ShaderNodeTexImage'); i.image=bpy.data.images.load(ASSETS+file,check_existing=True); i.projection='BOX'; i.projection_blend=.25
    if not colour: i.image.colorspace_settings.name='Non-Color'
    return i
def stone_material(name,palette,dirt=1.,detail=1.,steps=False,value=(.62,.92),rough=0.):
    def f(t,b,N,L):
        own=N('ShaderNodeAttribute'); own.attribute_name='own'; sc=N('ShaderNodeVectorMath'); sc.operation='SCALE'; sc.inputs['Scale'].default_value=.62; L(own.outputs['Vector'],sc.inputs[0]); d=picture(N,'diff','worn_rock_natural_01/worn_rock_natural_01_diffuse_2k.jpg'); L(sc.outputs[0],d.inputs[0]); h=picture(N,'disp','worn_rock_natural_01/worn_rock_natural_01_displacement_2k.jpg',False); L(sc.outputs[0],h.inputs[0])
        tn=N('ShaderNodeAttribute'); tn.attribute_name='tone'; s=N('ShaderNodeSeparateColor'); L(tn.outputs['Color'],s.inputs[0]); r,g,bl=s.outputs[0],s.outputs[1],s.outputs[2]
        c=N('ShaderNodeValToRGB'); e=c.color_ramp.elements; e[0].position=0; e[0].color=(*palette[0],1); e[1].position=1; e[1].color=(*palette[-1],1)
        for i,p in enumerate(palette[1:-1],1): x=e.new(i/(len(palette)-1)); x.color=(*p,1)
        if steps:      # one tone for each stone, no mixtures
            c.color_ramp.interpolation='CONSTANT'
            for i,x in enumerate(sorted(c.color_ramp.elements,key=lambda x:x.position)): x.position=i/len(palette)
        L(r,c.inputs[0]); lum=N('ShaderNodeRGBToBW'); L(d.outputs[0],lum.inputs[0]); k=math_(N,L,'MULTIPLY_ADD',lum.outputs[0],2.3*detail,1-.80*detail); col=mix(N,L,1.,c.outputs[0],mix(N,L,.35,(1,1,1),d.outputs[0]),'MULTIPLY'); hsv=N('ShaderNodeHueSaturation'); L(k,hsv.inputs['Value']); L(col,hsv.inputs['Color']); col=hsv.outputs[0]; v=N('ShaderNodeHueSaturation'); L(math_(N,L,'MULTIPLY_ADD',g,*value),v.inputs['Value']); L(col,v.inputs['Color']); col=v.outputs[0]
        geo=N('ShaderNodeTexCoord').outputs['Object']; p=N('ShaderNodeSeparateXYZ'); L(geo,p.inputs[0]); x,y,z=p.outputs
        def noise(scale,vec=(1,1,1),detail=6.,rough=.6): m=N('ShaderNodeVectorMath'); m.operation='MULTIPLY'; m.inputs[1].default_value=vec; L(geo,m.inputs[0]); n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough; L(m.outputs[0],n.inputs['Vector']); return n.outputs[0]
        # ochre and grey fields that go over many stones; grey-black crust of lichen, more toward the top; dark streaks below the parapet; moss and splashed earth at the foot
        col=mix(N,L,math_(N,L,'MULTIPLY_ADD',noise(.55,detail=4),2.6,-1.05,True),col,mix(N,L,1.,col,(1.12,.93,.68),'MULTIPLY')); col=mix(N,L,math_(N,L,'MULTIPLY',math_(N,L,'MULTIPLY_ADD',noise(.8,(1,1,1.4),5),4.2,-2.05,True),.62*dirt),col,mix(N,L,1.,col,(.55,.56,.57),'MULTIPLY'))
        crust=math_(N,L,'MULTIPLY_ADD',noise(1.15,detail=8,rough=.68),5.2,math_(N,L,'MULTIPLY_ADD',z,.21,-3.05),True); crust=math_(N,L,'MULTIPLY',crust,math_(N,L,'MULTIPLY_ADD',noise(19,detail=4),3.0,-.85,True),0,True); col=mix(N,L,math_(N,L,'MULTIPLY',crust,.86*dirt),col,(.070,.064,.055))
        streak=math_(N,L,'MULTIPLY',math_(N,L,'MULTIPLY_ADD',noise(3.0,(1,1,.10),5),5.2,-2.55,True),math_(N,L,'MULTIPLY_ADD',z,.62,-1.85,True)); col=mix(N,L,math_(N,L,'MULTIPLY',streak,.80*dirt),col,(.050,.046,.040)); foot=math_(N,L,'MULTIPLY',math_(N,L,'MULTIPLY_ADD',z,-1.0,1.25,True),math_(N,L,'MULTIPLY_ADD',noise(2.6),3.8,-1.35,True)); col=mix(N,L,math_(N,L,'MULTIPLY',foot,.80*dirt),col,mix(N,L,math_(N,L,'MULTIPLY_ADD',noise(5),3.,-1.,True),(.060,.066,.024),(.150,.115,.070)))
        # rust that runs down from the iron of the windows
        for w in WIN:
            dx=math_(N,L,'ABSOLUTE',math_(N,L,'ADD',x,-w['x']-.06)); q=math_(N,L,'MULTIPLY',math_(N,L,'MULTIPLY_ADD',dx,-8.,1.,True),math_(N,L,'MULTIPLY',math_(N,L,'LESS_THAN',z,w['z0']+.16),math_(N,L,'MULTIPLY_ADD',z,.9,.9*(1.-w['z0']-.2),True))); q=math_(N,L,'MULTIPLY',q,math_(N,L,'MULTIPLY_ADD',noise(6,(2.2,1,.10),3),3.,-.9,True)); col=mix(N,L,math_(N,L,'MULTIPLY',q,.85*dirt),col,(.19,.085,.034))
        pale=N('ShaderNodeHueSaturation'); pale.inputs['Saturation'].default_value=.74; pale.inputs['Value'].default_value=1.05; L(col,pale.inputs['Color']); L(pale.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.93; b.inputs['Specular IOR Level'].default_value=.25; u=N('ShaderNodeBump'); u.inputs['Strength'].default_value=.85; u.inputs['Distance'].default_value=.022+.030*rough; L(math_(N,L,'MULTIPLY_ADD',noise(38,detail=2),.22,math_(N,L,'MULTIPLY_ADD',noise(13,detail=5,rough=.7),1.5*rough,h.outputs[0])),u.inputs['Height']); L(u.outputs[0],b.inputs['Normal'])
    return material(name,f)
def plain(name,c,rough=.9,metal=0.,bump=0.,scale=20.,c2=None,spec=.3):
    def f(t,b,N,L):
        b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Specular IOR Level'].default_value=spec; n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=6; g=N('ShaderNodeTexCoord'); L(g.outputs['Object'],n.inputs['Vector']); L(mix(N,L,math_(N,L,'MULTIPLY_ADD',n.outputs[0],2.2,-.6,True),c,c2 or tuple(.72*x for x in c)),b.inputs['Base Color'])
        if bump: u=N('ShaderNodeBump'); u.inputs['Distance'].default_value=bump; L(n.outputs[0],u.inputs['Height']); L(u.outputs[0],b.inputs['Normal'])
    return material(name,f)
def plaster_material():
    """old lime plaster of the room: smoked dark toward the vault, stained, fallen off in patches near the floor"""
    def f(t,b,N,L):
        g=N('ShaderNodeTexCoord').outputs['Object']; p=N('ShaderNodeSeparateXYZ'); L(g,p.inputs[0]); z=p.outputs[2]
        def noise(scale,detail=5.,rough=.6): n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough; L(g,n.inputs['Vector']); return n.outputs[0]
        c=mix(N,L,math_(N,L,'MULTIPLY_ADD',noise(2.1),3.2,-1.1,True),(.50,.41,.33),(.33,.255,.195)); c=mix(N,L,math_(N,L,'MULTIPLY_ADD',noise(3.4,7.,.7),7.,-4.0,True),c,(.20,.16,.125)); c=mix(N,L,math_(N,L,'MULTIPLY_ADD',z,.62,-.70,True),c,(.10,.075,.052)); L(c,b.inputs['Base Color']); b.inputs['Roughness'].default_value=.95; b.inputs['Specular IOR Level'].default_value=.2; u=N('ShaderNodeBump'); u.inputs['Distance'].default_value=.02; L(noise(9.,6.),u.inputs['Height']); L(u.outputs[0],b.inputs['Normal'])
    return material('CHAPEL_LIME',f)
def wood_material():
    def f(t,b,N,L):
        g=N('ShaderNodeTexCoord'); m=N('ShaderNodeMapping'); m.inputs['Scale'].default_value=(.9,.9,.9); L(g.outputs['Object'],m.inputs[0]); d=picture(N,'wood','medieval_wood/medieval_wood_diffuse_1k.jpg'); L(m.outputs[0],d.inputs[0]); L(mix(N,L,.55,d.outputs[0],(.085,.055,.034)),b.inputs['Base Color']); b.inputs['Roughness'].default_value=.8; u=N('ShaderNodeBump'); u.inputs['Distance'].default_value=.01; L(d.outputs[0],u.inputs['Height']); L(u.outputs[0],b.inputs['Normal'])
    return material('CHAPEL_WOOD',f)
def glow_material():
    """panes and flames: sooty glass, and light behind it. Only this one shader node, because bake.glow takes the strength of the first one it finds"""
    def f(t,b,N,L):
        g=N('ShaderNodeTexCoord'); n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.6; n.inputs['Detail'].default_value=2; L(g.outputs['Object'],n.inputs['Vector']); L(mix(N,L,math_(N,L,'MULTIPLY_ADD',n.outputs[0],2.2,-.6,True),(1.,.33,.065),(1.,.50,.16)),b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=GLOW; b.inputs['Base Color'].default_value=(.020,.022,.024,1); b.inputs['Roughness'].default_value=.16; b.inputs['Specular IOR Level'].default_value=.55
    return material('GLOW_CHAPEL',f)
GLOW=.9; ROOM=420.; ALTAR=105.; LEAD=200.; BELL=220.

# ---------------------------------------------------------------- what grows on and at the old walls
def bush(at,out,n=26,l=.55,leaf=.028,droop=1.5):
    """a small bush that grows out of a joint and hangs down (caper, wall pellitory): stems with round leaves"""
    at,out=np.array(at,float),unit(np.array(out,float)); side=unit(np.cross(out,[0,0,1.])) if abs(out[2])<.9 else np.array([1.,0,0]); V=[];S=[]
    for _ in range(n):
        d=unit(out*rng.uniform(.4,1.)+side*rng.normal(0,.65)+np.array([0,0,rng.uniform(.0,.9)])); L=l*rng.uniform(.4,1.1); k=int(L/.035)+3; u=np.linspace(0,1,k)[:,None]; q=at+d*u*L+np.array([0,0,-1.])*(u**2)*L*droop*rng.uniform(.5,1.1)+out*.02; S.append((q[0],q[k//2],q[-1]))
        for w in q[1:]:
            for _ in range(2): a=unit(rng.normal(0,1,3)+out*.8+[0,0,.7]); b=unit(np.cross(a,rng.normal(0,1,3))); c=np.cross(a,b); r=leaf*rng.uniform(.6,1.25); o=w+rng.normal(0,.018,3); V+=[o-b*r,o-c*r*.8,o+b*r,o+c*r*.8]
    return np.array(V)
def tufts(P,H,n=30):
    """grass and weeds at the foot of the walls: P (m,3), H (m) heights; every blade two bent pieces"""
    m=len(P); M=m*n; i=np.repeat(np.arange(m),n); a=rng.uniform(0,6.283,M); r=np.abs(rng.normal(0,.035,M))*(1+H[i]*3); b=P[i]+np.stack([np.cos(a)*r,np.sin(a)*r,np.full(M,-.03)],-1); h=H[i]*rng.uniform(.45,1.15,M); d=np.stack([np.cos(a),np.sin(a),0*a],-1)*(h*rng.uniform(.1,.75,M))[:,None]; w=np.stack([-np.sin(a),np.cos(a),0*a],-1)*(.0028+.006*h)[:,None]; z=np.array([0,0,1.])
    m1=b+d*.35+z*(h*.6)[:,None]; tp=b+d+z*h[:,None]; V=np.stack([b-w,b+w,m1+w*.8,m1-w*.8,tp+w*.15,tp-w*.15],1).reshape(-1,3); q=np.arange(M)[:,None]*6; return V,np.concatenate([q+[0,1,2,3],q+[3,2,4,5]])
def green_material(name,cols,tr=.35):
    def f(t,b,N,L):
        i=N('ShaderNodeNewGeometry').outputs['Random Per Island']; c=N('ShaderNodeValToRGB'); e=c.color_ramp.elements; e[0].color=(*cols[0],1); e[1].color=(*cols[-1],1)
        for k,p in enumerate(cols[1:-1],1): x=e.new(k/(len(cols)-1)); x.color=(*p,1)
        L(i,c.inputs[0]); L(c.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.55; s=N('ShaderNodeBsdfTranslucent'); L(c.outputs[0],s.inputs[0]); m=N('ShaderNodeMixShader'); m.inputs[0].default_value=tr; L(b.outputs[0],m.inputs[1]); L(s.outputs[0],m.inputs[2]); L(m.outputs[0],next(x for x in t.nodes if x.type=='OUTPUT_MATERIAL').inputs[0])
    return material(name,f)

# ---------------------------------------------------------------- the chapel
def prism(name,o,y0,y1,grow=0.,n=12,z0=None):
    """the outline of an arch as a body from y0 to y1, to cut it out of the wall"""
    z0=o['z0'] if z0 is None else z0; r=o['R']+o['e']+grow; full=math.acos(o['e']/r); a=np.linspace(0,full,n); R=np.stack([r*np.cos(a)-o['e'],o['spring']+r*np.sin(a)],1); pts=np.vstack([[[o['R']+grow,z0]],R,(R*[-1,1])[::-1][1:],[[-(o['R']+grow),z0]]]); k=len(pts); V=np.vstack([np.column_stack([pts[:,0]+o['x'],np.full(k,y),pts[:,1]]) for y in (y0,y1)]); me=bpy.data.meshes.new(name); me.from_pydata(V.tolist(),[],[list(range(k)),list(range(2*k-1,k-1,-1))]+[[(i+1)%k,i,i+k,(i+1)%k+k] for i in range(k)]); me.update(); return me
def box(name,lo,hi):
    lo,hi=np.array(lo,float),np.array(hi,float); V=[[(lo,hi)[i][0],(lo,hi)[j][1],(lo,hi)[k][2]] for i in (0,1) for j in (0,1) for k in (0,1)]; me=bpy.data.meshes.new(name); me.from_pydata(V,[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); me.update(); return me
def carve(name,body,cutters,coll):
    """body minus all cutters"""
    o=bpy.data.objects.new(name,body); coll.objects.link(o); tmp=[]
    for i,c in enumerate(cutters): q=bpy.data.objects.new(f'cut{i}',c); coll.objects.link(q); tmp.append(q); m=o.modifiers.new(f'c{i}','BOOLEAN'); m.operation='DIFFERENCE'; m.solver='EXACT'; m.object=q
    bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data=me; me.name=name
    for q in tmp: bpy.data.objects.remove(q)
    return o
def lathe(prof,n=28):
    a=np.linspace(0,2*np.pi,n,endpoint=False); p=np.array(prof,float); V=np.stack([p[:,None,0]*np.cos(a),p[:,None,0]*np.sin(a),np.repeat(p[:,1:],n,1)],-1).reshape(-1,3); m=len(p); i=(np.arange(m-1)[:,None]*n+np.arange(n)).ravel(); j=(np.arange(m-1)[:,None]*n+(np.arange(n)+1)%n).ravel(); return V,np.stack([i,j,j+n,i+n],-1)
def bars(P,Q,r,k=6):
    """round bars from P to Q"""
    P,Q=np.atleast_2d(np.array(P,float)),np.atleast_2d(np.array(Q,float)); T=unit(Q-P); N=unit(np.cross(T,[.31,.17,.93])); B=np.cross(T,N); a=np.linspace(0,2*np.pi,k,endpoint=False); o=r*(np.cos(a)[:,None]*N[:,None]+np.sin(a)[:,None]*B[:,None]); V=np.concatenate([P[:,None]+o,Q[:,None]+o],1).reshape(-1,3); b=np.arange(len(P))[:,None]*2*k; i=(b+np.arange(k)).ravel(); j=(b+(np.arange(k)+1)%k).ravel(); return V,np.stack([i,j,j+k,i+k],-1)
def lamp(name,kind,coll,at,energy,colour=(1.,.56,.24),toward=None,**k):
    l=bpy.data.lights.new(name,kind); l.energy=energy; l.color=colour
    for a,b in k.items(): setattr(l,a,b)
    o=bpy.data.objects.new(name,l); o.location=(at[0],at[1],at[2]+UP); coll.objects.link(o); o.visible_camera=False
    if toward is not None: import mathutils; o.rotation_euler=(mathutils.Vector(toward)).to_track_quat('-Z','Y').to_euler()
    return o

def build():
    t0=time.time(); global rng; rng=np.random.default_rng(1828); C=bpy.data.collections.new('CHAPEL'); bpy.context.scene.collection.children.link(C)
    for o in (RECESS,LEAF): o['top']=o['spring']+math.sqrt((o['R']+o['e'])**2-o['e']**2)
    wins=[dict(w) for w in WIN]; side=[dict(x=0.,R=.20,e=.02,spring=2.75,z0=2.25)]
    for o in wins+side: o['top']=o['spring']+math.sqrt((o['R']+o['e'])**2-o['e']**2)
    warm=[(.085,.074,.062),(.235,.212,.178),(.250,.222,.185),(.32,.285,.23),(.33,.28,.215),(.41,.355,.275),(.43,.36,.26),(.40,.36,.29),(.44,.385,.30),(.46,.35,.215),(.50,.44,.345),(.48,.405,.30),(.52,.46,.37),(.58,.52,.42)]; stone=stone_material('CHAPEL_STONE',warm,steps=True,value=(.55,.92),rough=1.); pale=stone_material('CHAPEL_DRESSED',[(.36,.325,.26),(.44,.39,.305),(.50,.44,.34),(.46,.39,.285),(.40,.36,.29)],dirt=.95,steps=True); step=stone_material('CHAPEL_STEP',[(.40,.365,.30),(.46,.42,.34)],dirt=.35)
    mortar=plain('CHAPEL_MORTAR',(.21,.185,.145),.96,bump=.02,scale=9,c2=(.105,.090,.068)); lime=plaster_material(); wood=wood_material(); iron=plain('CHAPEL_IRON',(.055,.042,.034),.65,.6,scale=40,c2=(.16,.075,.035)); bronze=plain('CHAPEL_BRONZE',(.20,.135,.060),.42,.9,scale=14,c2=(.075,.095,.065),spec=.5)
    F=((0,-LY,0),(1,0,0),(0,-1,0)); B=((0,LY,0),(-1,0,0),(0,1,0)); W=((-LX,0,0),(0,-1,0),(-1,0,0)); E=((LX,0,0),(0,1,0),(1,0,0))
    # the courses run around the house; the corner stones reach alternately far into the long and into the short side
    S=Stones(); Z=np.concatenate([courses(-1.25,0,(.34,.46))[:-1],courses(0,TOP)]); m=len(Z)-1; long=rng.uniform(.50,.72,(m,4)); short=rng.uniform(.30,.38,(m,4)); alt=np.array([[(i+c)%2 for c in range(4)] for i in range(m)]); front=np.where(alt,long,short); deep=np.where(alt,short,long)
    OLD=dict(joint=(.004,.013),out=.022,lean=.010,r=.022,rough=.012,bulge=.010,boss=.036,wavy=.017,worn=.55,chip=0.); wall(S,*F,-LX,LX,Z,[RECESS]+wins,quoin=lambda i,s:front[i,s],na=17,nb=12,**OLD); wall(S,*B,-LX,LX,Z,quoin=lambda i,s:front[i,3-s],lengths=(.4,.8),na=9,nb=7,nc=2,**OLD); wall(S,*W,-LY,LY,Z,side,quoin=lambda i,s:deep[i,2] if s==0 else deep[i,0],na=15,nb=11,**OLD); wall(S,*E,-LY,LY,Z,side,quoin=lambda i,s:deep[i,1] if s==0 else deep[i,3],**OLD)
    for c,(sx,sy) in enumerate(((-1,-1),(1,-1),(-1,1),(1,1))):
        g=.011; L=front[:,c]-g; D=deep[:,c]-g; H=np.diff(Z)-2*g; zc=(Z[1:]+Z[:-1])/2; o=rng.normal(.006,.007,m); x=sx*(LX-L/2); n=np.array([0,sy,0.]); u=np.array([-sy,0,0.])
        S.add(lambda A,B_,C_:np.stack([x[:,None]+u[0]*A*L[:,None]/2+sx*o[:,None],sy*(LY+o[:,None]-C_),zc[:,None]+B_*H[:,None]/2],-1),np.stack([L,H,D],1),na=17,nb=12,nc=9,r=.024,rough=.013,boss=.020,wavy=.010,worn=.55,chip=0.)
    # arches, recess with the low door, sills
    D=Stones()
    arch(D,*F,RECESS,.30,6,depth=.36,out=.030,na=9,nb=9,bulge=.006,r=.016,rough=.008,worn=.4)
    for w in wins: arch(D,*F,w,.16,2,depth=.34,out=.018,na=9,nb=8,bulge=.004,r=.010,rough=.005)
    for w,q in ((side[0],W),(side[0],E)): arch(S,*q,w,.17,3,depth=.34,out=.018,na=9,nb=8,bulge=.004,r=.010,rough=.005)
    wall(D,(0,-LY+.36,0),(1,0,0),(0,-1,0),DOOR-1.15,DOOR+1.15,courses(-.20,3.05,(.23,.29)),[LEAF],lengths=(.32,.62),ring=.10,out=.004,na=13,nb=9,r=.010,rough=.006,bulge=.004,chip=.08); arch(D,(0,-LY+.36,0),(1,0,0),(0,-1,0),LEAF,.20,4,depth=.30,out=.018,na=9,nb=8,r=.010,rough=.005,bulge=.003,chip=.05)
    block(D,[(w['x']+q,-LY-.045,w['z0']-.06) for w,q in zip(wins,(.03,-.04))],[(2*w['R']+.34,.12,.44) for w in wins],na=15,nb=7,r=.020,worn=.6)
    # the lintel stone above the door with a small carved cross
    y=-LY+.36-.034; block(D,(DOOR,y,2.30),(.86,.27,.24),na=17,nb=8,r=.012,rough=.006,bulge=0,chip=.0); block(D,[(DOOR,y-.016,2.30),(DOOR,y-.015,2.325)],[(.034,.180,.05),(.125,.034,.05)],na=7,nb=7,nc=2,r=.004,rough=.002,bulge=0,chip=0)
    # drip course and parapet, broken a little by the years
    for q,h,w in ((F,LX+.06,1),(B,LX+.06,1),(W,LY-.42,0),(E,LY-.42,0)): O=np.array(q[0],float)+np.array(q[2],float)*.06; wall(D,O,q[1],q[2],-h,h,np.array([TOP,TOP+.11]),lengths=(.40,.95),depth=.48,out=.016,na=17,nb=7,r=.024,rough=.018,bulge=0.,worn=.6,wavy=.012,lean=.012,gone=.10,hold=(DOOR-1.2,DOOR+1.2) if w and q is F else (9.,9.))
    pz=TOP+.11
    for q,h in ((F,LX-.01),(B,LX-.01),(W,LY-.40),(E,LY-.40)):
        O=np.array(q[0],float)-np.array(q[2],float)*.015; wall(S,O,q[1],q[2],-h,h,np.array([pz,pz+.29]),ragged=.050,lengths=(.30,.80),depth=.40,out=.022,na=15,nb=9,r=.030,rough=.018,bulge=.010,chip=0.,worn=.75,wavy=.016,boss=.022,lean=.016,joint=(.006,.016),gone=.05,hold=(DOOR-1.2,DOOR+1.2) if q is F else (9.,9.))
    # bell arch above the door, slender and so high that the cross stands clear above the houses of Hasroun, which lie exactly behind it
    bz=pz+.25; bx=DOOR; by=-LY+.03; G=Stones(); BW=dict(x=bx,R=.41,e=.035,spring=bz+1.02,z0=0); q=dict(r=.018,rough=.011,bulge=.004,chip=0.,worn=.45,boss=.006); block(G,(bx,by-.05,bz+.05),(1.92,.20,.66),na=19,nb=8,nc=5,**q); block(G,(bx,by-.02,bz+.245),(1.70,.19,.56),na=19,nb=8,nc=5,**q); h=np.array([.27,.25,.265,.245,.255,.24]); z=bz+.335+np.cumsum(np.r_[0,h])
    for sgn in (-1,1): block(G,[(bx+sgn*(.41+.17+rng.normal(0,.004)),by+rng.normal(0,.004),(z[i]+z[i+1])/2) for i in range(len(h))],[(.34+rng.normal(0,.008),h[i]-.010,.47) for i in range(len(h))],na=9,nb=8,nc=5,**q)
    block(G,[(bx+sgn*(.41+.165),by-.035,z[-1]+.035) for sgn in (-1,1)],(.43,.070,.54),na=9,nb=6,nc=5,r=.012,rough=.005,bulge=0); BW['spring']=z[-1]+.07; arch(G,(0,by,0),(1,0,0),(0,-1,0),BW,.27,4,depth=.47,out=.0,na=8,nb=8,nc=5,**q); az=BW['spring']+math.sqrt((.445+.27)**2-.035**2)
    block(G,(bx,by+.02,az-.02),(.70,.14,.42),na=11,nb=7,nc=4,**q); block(G,(bx,by+.05,az+.115),(.38,.14,.36),na=9,nb=7,nc=4,**q); cz=az+.18; K=Stones(); block(K,[(bx,by+.17,cz+.48)],(.120,.98,.11),na=7,nb=15,nc=3,r=.010,rough=.004,bulge=0,chip=0); block(K,[(bx,by+.168,cz+.64)],(.62,.120,.114),na=13,nb=7,nc=3,r=.010,rough=.004,bulge=0,chip=0)
    # steps: a worn slab and a broad one below it
    T=Stones(); block(T,(DOOR,-LY-.34,-.075),(1.62,.15,.78),na=25,nb=8,nc=7,r=.030,rough=.012,bulge=0); block(T,(DOOR+.06,-LY-.74,-.20),(2.30,.17,.95),na=31,nb=8,nc=7,r=.035,rough=.016,bulge=0)
    for v in T.V: d=np.abs(v[:,0]-DOOR); v[:,2]-=.030*np.exp(-(d/.42)**2)*(v[:,2]>-.12)*np.exp(-((v[:,1]+LY+.36)/.35)**2)
    for s,n,mt in ((S,'CHAPEL_WALLS',stone),(D,'CHAPEL_TRIM',pale),(G,'CHAPEL_BELL_ARCH',pale),(K,'CHAPEL_CROSS',stone_material('CHAPEL_CROSS',[(.46,.415,.335),(.50,.45,.36)],dirt=.6,detail=.7)),(T,'CHAPEL_STEP',step)): s.make(n,mt,C)
    # the body of the walls behind the stones, with the room, the door and the windows cut out
    g=.080; body=box('CHAPEL_BODY',(-LX+g,-LY+g,-1.2),(LX-g,LY-g,TOP+.05)); cut=[box('room',(-LX+.80,-LY+.80,0),(LX-.80,LY-.80,3.55)),prism('recess',RECESS,-LY-.5,-LY+.36+g,.02),prism('door',LEAF,-LY-.4,-LY+1.2,.012,z0=0.)]+[prism('win',w,-LY-.5,-LY+1.2,.015) for w in wins]; o=carve('CHAPEL_BODY',body,cut,C); me=o.data; me.materials.clear(); me.materials.append(mortar); me.materials.append(lime)
    for p in me.polygons: c=p.center; p.material_index=int(abs(c.x)<LX-.35 and -LY+.45<c.y<LY-.35 and c.z<3.8)
    me.vertices.foreach_set('co',settle(np.array([v.co[:] for v in me.vertices])).astype(np.float32).ravel())
    X,Y=np.meshgrid(np.linspace(-LX+.3,LX-.3,60),np.linspace(-LY+.3,LY-.3,36)); q=np.stack([X,Y,TOP+.05+.10*(1-(Y/LY)**2)],-1).reshape(-1,3); q[:,2]+=.05*(lattice(q,1.5,5)-.5); i=(np.arange(35)[:,None]*60+np.arange(59)).ravel(); ro=bpy.data.objects.new('CHAPEL_ROOF',mesh('CHAPEL_ROOF',settle(q),np.stack([i,i+1,i+61,i+60],-1),True)); ro.data.materials.append(plain('CHAPEL_ROOF',(.30,.27,.215),.97,bump=.03,scale=4,c2=(.13,.12,.075))); C.objects.link(ro)
    M=[skin(*F,-LX+.02,LX-.02,-1.2,TOP,[RECESS]+wins),skin(*B,-LX+.02,LX-.02,-1.2,TOP),skin(*W,-LY+.02,LY-.02,-1.2,TOP,side),skin(*E,-LY+.02,LY-.02,-1.2,TOP,side)]+[skin(np.array(q[0],float)-np.array(q[2],float)*.03,q[1],q[2],-h,h,pz-.10,pz+.10) for q,h in ((F,LX-.05),(B,LX-.05),(W,LY-.05),(E,LY-.05))]; n=0; V=[]; f_=[]
    for a_,b_ in M: V.append(a_); f_.append(b_+n); n+=len(a_)
    o=bpy.data.objects.new('CHAPEL_MORTAR',mesh('CHAPEL_MORTAR',settle(np.concatenate(V)),np.concatenate(f_),True)); o.data.materials.append(mortar); C.objects.link(o)
    # the hearts of the small piers, so that no light falls through their joints
    q=[box('h',(bx+sgn*(.41+.17)-.145,by+.02,bz),(bx+sgn*(.41+.17)+.145,by+.44,BW['spring']+.02)) for sgn in (-1,1)]+[box('h',(-LX+.10,-LY+.10,TOP-.1),(LX-.10,-LY+.34,pz+.10)),box('h',(-LX+.10,LY-.34,TOP-.1),(LX-.10,LY-.10,pz+.10)),box('h',(-LX+.10,-LY+.12,TOP-.1),(-LX+.34,LY-.12,pz+.10)),box('h',(LX-.34,-LY+.12,TOP-.1),(LX-.10,LY-.12,pz+.10))]
    for i,me in enumerate(q): me.vertices.foreach_set('co',settle(np.array([v.co[:] for v in me.vertices])).astype(np.float32).ravel()); o=bpy.data.objects.new(f'CHAPEL_HEART_{i}',me); me.materials.append(mortar); C.objects.link(o)
    # door leaf (open inward), altar, bell with its yoke, bars and frames of the windows, glass, weeds, light
    def thing(name,V,F_,mt,smooth=False): o=bpy.data.objects.new(name,mesh(name,settle(V),F_,smooth)); o.data.materials.append(mt); C.objects.link(o); return o
    hx,hy=DOOR-.49,-LY+.82; a=math.radians(97)
    for i in range(6): u=np.array([0,.155,.155,0])+i*.163; w=np.array([0,0,.045,.045]); x=np.tile(u,2); y=np.tile(w,2); z=np.repeat([.02,1.80-.02*(i%2)],4); thing(f'CHAPEL_LEAF_{i}',np.stack([hx+x*math.cos(a)-y*math.sin(a),hy+x*math.sin(a)+y*math.cos(a),z],-1),[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],wood)
    # what one sees through the open door from the path (12 degrees turned to the left): the bare back wall with a stone bench at its foot and a small oil lamp that hangs before it
    LY_=.55; LX_=DOOR+(LY_+LY)*.342-.05; V,q=lathe([(0,0),(.030,.004),(.052,.030),(.058,.070),(.050,.100),(.040,.104),(.044,.070),(.036,.030),(0,.02)],14); bowl=(V+[LX_,LY_,1.33],q); V,q=bars([(LX_+.05*math.cos(t),LY_+.05*math.sin(t),1.43) for t in (0,2.09,4.19)]+[(LX_,LY_,1.72)],[(LX_,LY_,1.72)]*3+[(LX_,LY_,3.5)],.006); thing('CHAPEL_LAMP_CHAIN',V,q,iron)
    B2=Stones(); block(B2,[(-3.2+x_,LY-.80-.42,.22) for x_ in (0,.98,2.0,3.0,4.05)],[(w_,.44,.40) for w_ in (.95,1.0,.97,1.02,1.04)],na=13,nb=9,nc=5,r=.03,rough=.015,bulge=.01,worn=.6); B2.make('CHAPEL_BENCH',pale,C)
    # further in, out of sight from the path: a small stone altar, on the wall above it a plain wooden cross, two candles
    ax,ay=SIGHT,LY-.80; A=Stones(); block(A,[(ax,ay-.62,.42),(ax,ay-.66,.90)],[(1.02,.82,.60),(1.22,.12,.66)],na=17,nb=9,nc=5,r=.02,rough=.008,bulge=0); A.make('CHAPEL_ALTAR',pale,C)
    X,Z_=np.meshgrid(np.linspace(-.54,.54,60),np.linspace(.08,.975,22)); f=np.clip((.95-Z_)/.9,0,1); q=np.stack([ax+X*(1+.03*f),ay-.690-.016*f*np.sin(X*31+1.3*np.sin(X*9))-.010*f*np.sin(X*57+.6)-.03*np.clip((Z_-.955)/.02,0,1)*-1,Z_],-1).reshape(-1,3); i=(np.arange(21)[:,None]*60+np.arange(59)).ravel(); thing('CHAPEL_CLOTH',q,np.stack([i,i+1,i+61,i+60],-1),plain('CHAPEL_LINEN',(.80,.75,.65),.85,scale=60,c2=(.72,.67,.57)),True)
    for i,(w,h,z) in enumerate(((.075,.78,1.50),(.44,.075,1.62))): me=box('x',(ax-w/2,ay-.045,z-h/2),(ax+w/2,ay+.02,z+h/2)); V=np.array([v.co[:] for v in me.vertices]); q=[tuple(p.vertices) for p in me.polygons]; bpy.data.meshes.remove(me); thing(f'CHAPEL_CROSS_INSIDE_{i}',V,q,wood)
    P=[(ax+d,ay-.40,.96) for d in (-.33,.33)]; V,q=bars(P,[(x,y,z+h) for (x,y,z),h in zip(P,(.20,.17))],.021,10); thing('CHAPEL_CANDLES',V,q,plain('CHAPEL_WAX',(.72,.62,.44),.5),True); fl=[(x,y,z+h) for (x,y,z),h in zip(P,(.20,.17))]; V,q=lathe([(0,0),(.010,.012),(.012,.028),(.006,.055),(0,.078)],8); flames=(np.concatenate([V+f for f in fl]),np.concatenate([q+i*len(V) for i in range(2)]))
    V,q=lathe([(.0,.405),(.055,.40),(.095,.375),(.118,.32),(.128,.22),(.148,.12),(.185,.045),(.212,.0),(.200,.0),(.170,.05),(.13,.13),(.11,.25)]); zb=BW['spring']-.52; thing('CHAPEL_BELL',V+[bx,by+.22,zb],q,bronze,True); V,q=bars([(bx-.47,by+.22,zb+.45),(bx,by+.22,zb+.10),(bx-.17,by+.22,zb+.45)],[(bx+.47,by+.22,zb+.45),(bx,by+.22,zb-.05),(bx-.05,by+.22,zb+.38)],.028); thing('CHAPEL_YOKE',V,q,iron,True)
    P=[];Q=[]
    for w in wins:      # bars and frame take their width from the opening
        r_,h_=w['R'],w['top']-w['z0']; b_=[(0,.99)] if r_<.17 else [(-.45,.90),(.45,.90)]; c_=(.22,.47,.72); P+=[(w['x']+d*r_,-LY+.13,w['z0']) for d,_ in b_]+[(w['x']-r_-.01,-LY+.13,w['z0']+z*h_) for z in c_]; Q+=[(w['x']+d*r_,-LY+.13,w['z0']+z*h_) for d,z in b_]+[(w['x']+r_+.01,-LY+.13,w['z0']+z*h_) for z in c_]
    V,q=bars(P,Q,.0085); thing('CHAPEL_BARS',V,q,iron,True); P=[];Q=[]
    for w in wins: y=-LY+.40; r_,h_=w['R'],w['top']-w['z0']; P+=[(w['x'],y,w['z0']),(w['x']-r_,y,w['z0']+.55*h_),(w['x']-r_+.02,y,w['z0']),(w['x']+r_-.02,y,w['z0'])]; Q+=[(w['x'],y,w['top']),(w['x']+r_,y,w['z0']+.55*h_),(w['x']-r_+.02,y,w['spring']),(w['x']+r_-.02,y,w['spring'])]
    V,q=bars(P,Q,.019,4); thing('CHAPEL_FRAMES',V,q,wood)
    V=np.concatenate([np.array([[w['x']-w['R']-.015,-LY+.42,w['z0']-.02],[w['x']+w['R']+.015,-LY+.42,w['z0']-.02],[w['x']+w['R']+.015,-LY+.42,w['top']+.02],[w['x']-w['R']-.015,-LY+.42,w['top']+.02]]) for w in wins]); q=np.array([(4*i,4*i+1,4*i+2,4*i+3) for i in range(len(wins))]); thing('CHAPEL_GLOW',np.concatenate([V,flames[0],bowl[0]]),np.concatenate([q,flames[1]+len(V),bowl[1]+len(V)+len(flames[0])]),glow_material()); o=C.objects['CHAPEL_GLOW']; o.visible_shadow=o.visible_diffuse=False      # daylight falls through the panes into the room
    V=np.concatenate([bush((LX-.55,-LY,pz+.12),(.15,-1,.3),34,.62),bush((bx+1.05,-LY-.02,pz+.20),(.2,-1,.6),16,.34,droop=.8),bush((WIN[0]['x']+.52,-LY,2.62),(.1,-1,.1),13,.32),bush((-LX,.9,3.0),(-1,-.2,.2),26,.5),bush((-LX+.35,-LY,pz+.22),(-.3,-1,.9),14,.30,droop=.5),bush((DOOR-1.75,-LY,.62),(-.1,-1,.2),14,.30),bush((LX-1.3,-LY,1.02),(.1,-1,.2),10,.26)]); thing('CHAPEL_BUSHES',V,np.arange(len(V)).reshape(-1,4),green_material('CHAPEL_LEAVES',[(.050,.075,.030),(.095,.130,.050),(.135,.160,.065),(.075,.100,.045)]))
    u=rng.uniform(-LX,LX,70); u=u[np.abs(u-DOOR)>1.05]; v=rng.uniform(-LY,LY,26); w=rng.uniform(-LY,LY,26); P=np.concatenate([np.stack([u,-LY-.04-np.abs(rng.normal(0,.10,len(u))),0*u],-1),np.stack([-LX-.04-np.abs(rng.normal(0,.12,26)),v,0*v],-1),np.stack([LX+.04+np.abs(rng.normal(0,.12,26)),w,0*w],-1)]); P[:,2]=-UP; H=np.clip(rng.gamma(2.4,.075,len(P)),.05,.62); k=rng.uniform(-LX+.2,LX-.2,16); T2=np.stack([k,np.full(16,-LY+.16),np.full(16,pz+.24)],-1); V,q=tufts(np.concatenate([P,T2]),np.concatenate([H,rng.uniform(.07,.24,16)])); thing('CHAPEL_WEEDS',V,q,green_material('CHAPEL_GRASS',[(.090,.110,.035),(.21,.185,.080),(.33,.265,.125),(.24,.20,.095),(.12,.14,.05)]))
    lamp('CHAPEL_LIGHT_ROOM','SPOT',C,(LX_,LY_,1.50),ROOM,toward=(0,0,-1),spot_size=math.radians(156),spot_blend=.75,shadow_soft_size=.05); lamp('CHAPEL_LIGHT_ALTAR','POINT',C,(ax-.35,ay-.42,1.22),ALTAR,shadow_soft_size=.05); lamp('CHAPEL_LIGHT_DOOR','AREA',C,(DOOR,-LY+2.0,1.15),LEAD,toward=(0,-1,-.42),shape='RECTANGLE',size=.85,size_y=1.3)
    for i,w in enumerate(wins): lamp(f'CHAPEL_LIGHT_WINDOW_{i+1}','AREA',C,(w['x'],-LY+.38,(w['z0']+w['top'])/2),9*w['R']*(w['top']-w['z0'])/.21,toward=(0,-1,-.45),shape='RECTANGLE',size=1.6*w['R'],size_y=.75*(w['top']-w['z0']))
    at=np.array([bx-2.6,-LY-3.4,pz+1.2]); lamp('CHAPEL_LIGHT_BELL','SPOT',C,at,BELL,toward=np.array([bx,by+.1,bz+1.35])-at,spot_size=math.radians(40),spot_blend=.8,shadow_soft_size=.12)      # from the left in front, higher than the parapet, so that the piers are lit down to their foot: only with it bell and cross are seen from afar after sunset
    e=bpy.data.objects.new('CHAPEL_DOOR',None); e.location=(DOOR,-LY-1.22,0.); C.objects.link(e); e.empty_display_size=.5
    root=bpy.data.objects.new('CHAPEL_ROOT',None); root.empty_display_size=2; C.objects.link(root); root.location=PLACE; root.rotation_euler.z=math.radians(TURN)
    for o in C.objects:
        if o is not root: o.parent=root
    print('chapel',sum(len(o.data.polygons) for o in C.objects if o.type=='MESH')*2//1000,'thousand triangles,',round(time.time()-t0,1),'s',flush=True); return C
def lit(on=True):
    """the chapel dark or with light inside"""
    for o in bpy.data.objects:
        if o.name.startswith('CHAPEL_LIGHT_'): o.hide_render=not on
    m=bpy.data.materials['GLOW_CHAPEL']; next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Emission Strength'].default_value=GLOW if on else 0
if __name__=='__main__' and '--look' not in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True); build(); bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=HERE+'chapel.blend',compress=True); print('saved',os.path.getsize(HERE+'chapel.blend')//1024,'KB')
