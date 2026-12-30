"""hill.py : builds the near hillside with the way to the chapel and saves hill.blend (collection HILL).
Blender -b --factory-startup --python hill.py [-- quick] ; needs the free models and pictures of fetch.py.
In HILL: ground, ledges, walls, way, plants; curve PATH; LANTERN_nn, LANTERN_GLOW_nn, LANTERN_LIGHT_nn; empties CHAPEL_SPOT and CEDAR_SPOT_nn."""
import sys; T='/marsharbel-work/Motion-2026-12-29/terrain/'; sys.path[:0]=[T,T+'hill']
import bpy, numpy as np, math, mathutils, time, frame, shape as S, stones as K, kit
from kit import Mat, mesh, obj, scatter, models, tint
QUICK='quick' in sys.argv; t0=time.time()
def say(*a): print('[hill %5.1f]'%(time.time()-t0),*a,flush=True)
rnd=np.random.default_rng

# where the cedars may stand: x, y, height of the tree in metres, what it is (the places never hide the way)
CEDARS=[(40.0,180.0,17,'tall, beside the chapel'),(20.6,190.0,13,'group behind the chapel'),(16.4,195.0,15,'group behind the chapel'),(24.2,199.0,12.5,'group behind the chapel'),(49.5,147.0,7,'single, slope'),(59.0,170.0,11,'single, shoulder'),(-17.5,153.0,8.5,'single, edge of the gorge')]
# the same for use.cedars(plan=hill.CEDAR_PLAN) of the neighbour: tree, x, y, height, turn. The group stands close to the house, so that the deep of the gorge stays open to its left
CEDAR_PLAN=[('CEDAR_5_TALL',40.0,180.0,17.0,315),('CEDAR_6_OLD',16.4,195.0,15.0,45),('CEDAR_3_GROWN',20.6,190.0,13.0,135),('CEDAR_4_GROWN',24.2,199.0,12.5,0),('CEDAR_1_YOUNG',49.5,147.0,7.0,0),('CEDAR_4_GROWN',59.0,170.0,11.0,180),('CEDAR_2_YOUNG',-17.5,153.0,8.5,0)]

CRAGS=[(-14.2,157.6,6,.95),(-21.6,149.6,7,1.05),(-27.5,142.,5,1.1),(-7.5,163.6,3,.6)]
# small trees that belong to the hill: x, y, kind, size
TREES=[(41.3,158.2,'almond',1.0),(47.3,159.6,'almond',.85),(33.2,131.0,'almond',.95),(-25.5,134.6,'almond',.9),(38.0,163.6,'oak',.8),(50.5,166.5,'oak',1.35),(63.5,172.0,'oak',1.3),(29.0,121.5,'oak',1.0),(-20.0,142.5,'oak',.95),(40.5,133.0,'oak',.9),(-17.5,127.0,'oak',1.0),(34.5,150.5,'oak',.8),(47.2,174.6,'oak',.60),(48.9,175.0,'oak',.66),(51.0,175.6,'oak',.76)]

MAQUIS=[(37.5,156,2.6,4,.35),(47,131,4.,4,.45),(31.5,119.5,3.6,5,.9),(28,109,4,4,.8),(-21.5,130.5,3.2,4,.8),(-12.5,116,3.5,4,.7),(56,161,6,5,.7),(70,172,7,6,.8),(48,170.5,4,3,.7)]      # x, y, half widths, strength

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); C=bpy.data.collections.new('HILL'); bpy.context.scene.collection.children.link(C)
    h=S.build(.16 if QUICK else .1); say('form'); h.C=C; seen(h); lanterns_where(h); ground(h); say('ground'); LS=limestones(); rocks(h,LS); say('rocks'); walls(h); say('walls'); paving(h); say('way'); plants(h); say('plants'); lanterns(h); marks(h); say('lanterns'); return h

# ------------------------------------------------------------------ what the eye sees
def seen(h):
    """a view of the way as the two cameras have it: used to keep plants from hiding it"""
    w=h.w; q=w.P[::4]; n=w.n[::4]; hf=w.half[::4]; R=[]
    for u in (-.8,0,.8): R.append(np.column_stack([q[:,0]+n[:,0]*hf*u,q[:,1]+n[:,1]*hf*u,w.zs[::4]]))
    R=np.vstack(R); R=R[R[:,2]/R[:,1]>-.30]; h.R=np.column_stack([R[:,0]/R[:,1],R[:,2]/R[:,1],R[:,1]])
    x=np.linspace(21.5,34.5,40); f=np.column_stack([x,np.full(40,174.),np.full(40,-2.7)]); h.F=np.column_stack([f[:,0]/f[:,1],f[:,2]/f[:,1],f[:,1]])
def hides(h,x,y,z,r,top,chapel=True):
    """True where something of radius r and height top at x,y,z stands before the way or the chapel"""
    a=x/y; hi=(z+top)/y; ra=r/y; bad=np.zeros(len(x),bool); V=np.vstack([h.R,h.F]) if chapel else h.R
    for k in range(0,len(x),4000):
        s=slice(k,k+4000); m=(np.abs(V[None,:,0]-a[s,None])<ra[s,None])&(V[None,:,1]<hi[s,None])&(V[None,:,2]>y[s,None]+.2); bad[s]=m.any(1)
    return bad
def view(x,y,m=0.):
    """inside one of the two pictures (with m metres to spare) and not behind the shoulder"""
    return (x>-.364*y-m-4)&(x<.364*y+m+4)

# ------------------------------------------------------------------ ground
def ground(h):
    g=h.g; Z=h.Z; dx=g.dx; r=S.field
    h.wet=np.clip(.5+S.blur(Z,2.6/dx)*1.6-Z*1.6,0,1); scree=np.zeros(g.shape); q=np.zeros(g.shape[1])
    for j in range(g.shape[0]-1,-1,-1): q=np.maximum(q*math.exp(-dx/1.7),h.rock[j]); scree[j]=q
    h.scree=np.clip(S.blur(scree,.25/dx)-h.rock,0,1); n1=r(g.shape,dx,3.,13,1.2,21); n2=r(g.shape,dx,1.,4.,1.,22); h.n1,h.n2=n1,n2
    h.green=np.clip(.36+.30*n1+.16*n2+.55*(h.wet-.5),0,1); h.dry=np.clip(.5+.32*r(g.shape,dx,2.,9.,1.1,23)+.2*n2,0,1); on=h.e<0; foot=S.sstep(1.1,-.1,h.e)*(~on)
    fine=.022*r(g.shape,dx,.35,1.2,.8,31)+.012*r(g.shape,dx,.22,.6,.6,32); Z=Z+np.where(on,.35,1.)*fine+h.rock*.10*r(g.shape,dx,.5,1.6,1.,33); h.G=Z
    for a,b,c,*_ in h.L:      # no bank of earth close to a lantern: it would burn white
        i,j=int((a-S.X0)/dx),int((b-S.Y0)/dx); k=int(1.7/dx); sl=(slice(max(0,j-k),j+k),slice(max(0,i-k),i+k)); d=np.hypot(g.X[sl]-a,g.Y[sl]-b); Z[sl]=np.where(on[sl],Z[sl],np.minimum(Z[sl],c+.02+.30*np.maximum(0,d-.45)+np.where(d>1.4,(d-1.4)*3,0)))
    h.G=Z; x,y=g.X,g.Y; keep=view(x,y,14)&(h.d>-1)&(y<g.xs[None]*0+S.line(g.xs,[(a,b) for a,b,c in S.CREST],3.)[None]+S.line(g.xs,S.FLAT,3.)[None]+7)&(y>84)
    k=keep[:-1,:-1]&keep[1:,1:]&keep[:-1,1:]&keep[1:,:-1]; H,W=g.shape; j,i=np.nonzero(k); a=j*W+i; F=np.stack([a,a+1,a+W+1,a+W],1); used=np.zeros(H*W,bool); used[F.ravel()]=True; no=np.cumsum(used)-1
    P=np.stack([x,y,Z],-1).reshape(-1,3)[used]; f=lambda A:A.reshape(-1)[used]
    m=mesh('HILL_GROUND',P,[no[F]],True,[ground_mat()],rock=f(np.clip(h.rock,0,1)),scree=f(h.scree),green=f(h.green),bed=f(np.where(on,1.,0.)),foot=f(foot)); obj('HILL_GROUND',m,h.C); say('ground points',len(P))

def ground_mat():
    m=Mat('hill_ground'); p=m.world(); rock,scree,green,bed,foot=[m.attr(k) for k in ('rock','scree','green','bed','foot')]
    # two turned copies of every picture, changed by a soft noise, so that nothing repeats
    def two(name,size,seed,box=False,kind='diff',data=False):
        f=f'{name}/textures/{name}_{kind}_2k.jpg'; a=m.img(f,m.mapping(p,(seed*3.1,seed*1.7,0),(0,0,seed*.9),(1/size,)*3),data,box); b=m.img(f,m.mapping(p,(seed*1.3,seed*4.1,0),(0,0,seed*.9+2.1),(1/(size*1.37),)*3),data,box); return m.mix(m.rng(m.noise(p,.55,3,.6),.42,.58),a,b)
    red=m.hsv(two('rocky_trail',2.,1.),.5,.82,.84); grey=m.hsv(two('rocks_ground_03',3.,2.),.5,.9,1.02); litter=m.hsv(two('forrest_ground_01',2.2,3.),.485,.72,.80); stones=m.hsv(two('rocks_ground_01',2.,4.),.5,.6,1.32)
    big=m.noise(p,.12,4,.6); fine=m.noise(p,1.3,5,.65); soil=m.mix(m.rng(big,.38,.62),grey,red); soil=m.mix(m.math('MULTIPLY',m.rng(m.math('ADD',green,m.math('MULTIPLY',fine,.5)),.45,.85),.8),soil,litter)
    soil=m.mix(m.rng(m.math('ADD',scree,m.math('MULTIPLY',m.math('SUBTRACT',fine,.5),1.1)),.18,.55),soil,stones); soil=m.mix(m.math('MULTIPLY',foot,.45),soil,stones); soil=m.mix(1.,soil,m.ramp(m.noise(p,.23,3,.5),[(.3,(.78,.76,.74)),(.7,(1.16,1.12,1.05))]),'MULTIPLY')
    way=m.mix(m.rng(fine,.40,.62),m.hsv(two('rocky_trail',1.7,5.),.5,.66,1.35),m.hsv(two('rocks_ground_03',2.,6.),.5,.80,1.85)); soil=m.mix(m.rng(bed,.3,.7),soil,way)
    lime=m.mix(m.rng(m.noise(p,.9,6,.7),.38,.62),rock_color(m,p,.27),m.hsv(stones,.5,.8,.8)); k=m.rng(m.math('ADD',rock,m.math('MULTIPLY',m.math('SUBTRACT',fine,.5),.9)),.52,.80); col=m.mix(k,soil,lime)
    hgt=m.math('ADD',m.bw(two('rocks_ground_01',2.,4.,kind='disp',data=True)),m.math('MULTIPLY',m.noise(p,5.,4,.7),.7)); hr=m.math('ADD',m.math('MULTIPLY',m.noise(p,1.1,6,.65),1.),m.math('MULTIPLY',m.bw(two('rock_boulder_dry',2.6,7.,True,'disp',True)),.6))
    return m.surface(Base_Color=col,Roughness=.95,Specular_IOR_Level=.25,Normal=m.bump(hr,m.math('MULTIPLY',k,.9),.30,m.bump(hgt,.8,.05)))

def rock_color(m,p,bright=.42,size=2.4,rand=None):
    """weathered limestone of Mount Lebanon: pale grey to cream, dark lichen, ochre where water runs"""
    q=p if rand is None else m.vmath('ADD',p,m.vmath('SCALE',m.node('ShaderNodeCombineXYZ').outputs[0],1.)); a=m.img('rock_boulder_dry/textures/rock_boulder_dry_diff_2k.jpg',m.mapping(q,scale=(1/size,)*3),box=True); b=m.img('marble_rock_02/textures/marble_rock_02_diff_2k.jpg',m.mapping(q,(.3,.6,.1),(0,0,.6),(1/(size*1.5),)*3),box=True)
    c=m.mix(m.rng(m.noise(q,.7,4,.6),.40,.62),m.hsv(a,.5,.55,1.05),m.hsv(b,.5,.42,.86)); c=m.hsv(c,.5,1.,bright/.36)
    c=m.mix(m.math('MULTIPLY',m.rng(m.noise(q,3.1,6,.72),.53,.68),.62),c,(.13,.125,.11)); c=m.mix(m.math('MULTIPLY',m.rng(m.noise(m.mapping(q,(5,3,1),scale=(1,1,.35)),1.3,4,.6),.58,.74),.45),c,(.36,.235,.12)); return c

# ------------------------------------------------------------------ stones
def limestones():
    """the scanned rocks, all turned into the same pale limestone"""
    out={}
    for name,want,res,gain,sat in (('rock_moss_set_02',('rock_moss_set_02_rock*',),'2k',1.38,.32),('rock_moss_set_01',('rock_moss_set_01_rock*',),'2k',1.50,.26),('rock_face_01',('rock_face_01',),'2k',1.22,.40),('rock_face_02',('rock_face_02',),'2k',1.36,.36)):
        L=models(name,*want); m=Mat('lime_'+name); uv=m.node('ShaderNodeUVMap').outputs[0]; f=f'{name}/textures/{name}_'; c=m.img(f+f'diff_{res}.jpg',uv); g=m.bw(c); tone=m.attr('tone','INSTANCER')
        c=m.hsv(c,.5,sat,m.math('MULTIPLY',m.rng(tone,0,1,.82,1.18,False),gain)); c=m.mix(.35,c,m.mix(1.,(.62,.57,.49),m.ramp(g,[(.03,(.25,.25,.25)),(.30,(1.1,1.1,1.1))]),'MULTIPLY')); p=m.world()
        up=m.xyz(m.normal())[2]; c=m.mix(m.math('MULTIPLY',m.rng(m.noise(p,2.6,6,.7),.52,.68),.5),c,(.12,.115,.10)); c=m.mix(m.math('MULTIPLY',m.rng(m.noise(m.mapping(p,scale=(1,1,.3)),1.1,4,.6),.60,.76),.42),c,(.36,.23,.115)); c=m.mix(m.math('MULTIPLY',m.rng(up,.5,.95),.18),c,(.60,.56,.48))
        nm=m.node('ShaderNodeNormalMap'); m.put(nm.inputs['Color'],m.img(f+f'nor_gl_{res}.exr',uv,True)); m.surface(Base_Color=c,Roughness=.9,Specular_IOR_Level=.3,Normal=nm.outputs[0])
        for o in L: o.data.materials.clear(); o.data.materials.append(m.m)
        out[name]=L
    return out
def size(o): P=kit.arrays(o); return P.min(0),P.max(0)
def poisson(x,y,w,dmin,r,limit=10**9):
    """a choice of places at least dmin (number or per place) apart, the strong ones first"""
    order=np.argsort(-w*r.random(len(x))); d=np.broadcast_to(dmin,len(x)); c=float(np.max(d)); grid={}; out=[]
    for i in order:
        a,b=int(x[i]//c),int(y[i]//c); ok=True
        for u in range(a-1,a+2):
            for v in range(b-1,b+2):
                for j in grid.get((u,v),()):
                    if (x[i]-x[j])**2+(y[i]-y[j])**2<max(d[i],d[j])**2*.999: ok=False; break
                if not ok: break
            if not ok: break
        if ok:
            grid.setdefault((a,b),[]).append(i); out.append(i)
            if len(out)>=limit: break
    return np.array(out,int)
def slope_yaw(h,x,y,sig=1.5):
    """direction in which the ground falls, as an angle in the plan"""
    if not hasattr(h,'gr'): B=S.blur(h.Z0,sig/h.g.dx); h.gr=np.gradient(B,h.g.dx)
    return np.arctan2(-h.g.read(h.gr[0],x,y),-h.g.read(h.gr[1],x,y))
def rocks(h,LS):
    g=h.g; r=rnd(5); src=LS['rock_moss_set_02']+LS['rock_moss_set_01']+LS['rock_face_01']+LS['rock_face_02']; ext=[size(o) for o in src]; n2,n1=len(LS['rock_moss_set_02']),len(LS['rock_moss_set_01']); P=[];R=[];Q=[];I=[]
    def put(i,x,y,z,yaw,s,tilt=.12,sink=.3):
        lo,hi=ext[i]; hh=(hi[2]-lo[2])*np.mean(s); P.append((x,y,z-lo[2]*np.mean(s)-hh*sink)); R.append((r.normal(0,tilt),r.normal(0,tilt),yaw)); Q.append(np.broadcast_to(s,3)); I.append(i)
    # 1. the fronts of the ledges: broken beds, one piece leans on the next
    m=(h.rock>.5)&view(g.X,g.Y,6)&(h.d>1.5)&(h.e>1.5)&(h.plat>2); j=np.flatnonzero(m); j=j[r.random(len(j))<min(1,60000/len(j))]; x,y=g.X.flat[j],g.Y.flat[j]; k=poisson(x,y,np.ones(len(j)),r.uniform(.62,1.35,len(j)),r); x,y=x[k],y[k]; z=g.read(h.G,x,y); fall=slope_yaw(h,x,y); mass=g.read(S.blur(h.rock,.8/g.dx),x,y)
    for a,b,c,f,w in zip(x,y,z,fall,mass):
        u=r.random(); s=(.55+.75*min(1,w*1.6))*float(np.exp(r.normal(-.08,.26)))
        if u<.34: i=n2+n1+r.integers(2); s*=.50; put(i,a-math.cos(f)*.9*s,b-math.sin(f)*.9*s,c-1.0*s,f+math.pi/2+r.normal(0,.20),np.array((r.uniform(.9,1.35),1.,r.uniform(.70,1.0)))*s,.06,.14)
        else: i=r.integers(n2+n1); s*=.92 if i<n2 else .58; put(i,a,b,c,f+math.pi/2+r.normal(0,.28)+math.pi*r.integers(2),np.array((r.uniform(1.,1.5),1.,r.uniform(.70,1.0)))*s,.12,.36)
    say('ledge rocks',len(P))
    # crags on the edge above the gorge: the place of the single cedar
    for a,b,n,big in CRAGS:
        for q in range(n):
            x,y=a+r.normal(0,1.5),b+r.normal(0,.9); i=r.integers(n2+n1); s=big*float(np.exp(r.normal(0,.28)))*(1. if i<n2 else .62); put(i,x,y,float(g.read(h.G,x,y)),r.normal(.35,.5)+math.pi*r.integers(2),np.array((r.uniform(.9,1.3),1.,r.uniform(.9,1.35)))*s,.2,.24)
    # 2. single boulders, half in the ground
    m=(h.e>1.3)&(h.plat>1.5)&(h.d>1)&view(g.X,g.Y,3)&(h.rock<.3); j=np.flatnonzero(m); j=j[r.random(len(j))<.03]; x,y=g.X.flat[j],g.Y.flat[j]; w=.10+h.scree.flat[j]*1.6+.5*np.clip(h.n1.flat[j]*-.6,0,1); k=poisson(x,y,w**.7,r.uniform(1.6,4.4,len(j)),r,420); x,y=x[k],y[k]; z=g.read(h.G,x,y)
    for a,b,c in zip(x,y,z): i=r.integers(n2+n1); s=float(np.exp(r.normal(-1.05,.42)))*(1. if i<n2 else .7); put(i,a,b,c,r.uniform(0,6.3),np.array((r.uniform(.85,1.2),1,r.uniform(.7,1.)))*s,.16,.40)
    # 3. loose stones: below the ledges, at the way, some anywhere
    m=(h.e>-.05)&(h.plat>.4)&(h.d>.2)&view(g.X,g.Y,2); j=np.flatnonzero(m); w=.030+.42*h.scree.flat[j]**1.3+.09*S.sstep(1.3,.1,h.e.flat[j])+.10*np.clip(-h.n2.flat[j],0,1.5); area=g.dx**2; j=j[r.random(len(j))<w*area*(9 if not QUICK else 5)*2.2]; x,y=g.X.flat[j]+r.uniform(-.05,.05,len(j)),g.Y.flat[j]+r.uniform(-.05,.05,len(j)); z=g.read(h.G,x,y); big=len(P)
    s=np.exp(r.normal(-2.65,.56,len(x))); s=np.minimum(s,np.where(h.e.flat[j]<.5,.10,.34)); i=r.integers(0,n2+n1,len(x)); s=np.where(i>=n2,s*.65,s); lo=np.array([e[0][2] for e in ext]); hi=np.array([e[1][2] for e in ext])
    P=np.vstack([np.array(P),np.column_stack([x,y,z-lo[i]*s-(hi[i]-lo[i])*s*.28])]); R=np.vstack([np.array(R),np.column_stack([r.normal(0,.3,len(x)),r.normal(0,.3,len(x)),r.uniform(0,6.3,len(x))])]); Q=np.vstack([np.array(Q),np.column_stack([s*r.uniform(.8,1.2,len(x)),s,s*r.uniform(.7,1.,len(x))])]); I=np.concatenate([I,i])
    scatter('HILL_ROCKS',src,P,R,Q,I,h.C); h.boulders=np.column_stack([P[:big],Q[:big,0]*1.1]); say('stones',len(P))

# ------------------------------------------------------------------ walls, way
def block_mat():
    """hewn and broken limestone of walls, kerb and steps"""
    m=Mat('hill_blocks'); p=m.world(); tone=m.attr('tone','INSTANCER'); c=rock_color(m,p,.262,1.1); c=m.hsv(c,.5,.92,m.rng(tone,0,1,.58,1.36,False)); c=m.mix(m.math('MULTIPLY',m.rng(m.math('FRACT',m.math('MULTIPLY',tone,7.31)),.6,1.),.35),c,(.40,.30,.185)); h=m.math('ADD',m.noise(p,6.,5,.7),m.math('MULTIPLY',m.noise(p,22.,3,.6),.35))
    return m.surface(Base_Color=c,Roughness=.92,Specular_IOR_Level=.3,Normal=m.bump(h,.7,.03))
def blocks(h):
    if not hasattr(h,'B'): mt=block_mat(); h.B=[mesh(f'block_{i:02d}',*(lambda a:(a[0],[a[1]]))(K.block(100+i,7,8+i%5)),True,[mt]) for i in range(16)]; h.BB=dict(P=[],R=[],Q=[])
    return h.B
def lay(h,x,y,z,yaw,sx,sy,sz,r,jit=.05):
    n=len(x); h.BB['P'].append(np.column_stack([x,y,z])); h.BB['R'].append(np.column_stack([r.normal(0,jit,n),r.normal(0,jit,n),yaw+r.normal(0,jit,n)+math.pi*r.integers(0,2,n)])); h.BB['Q'].append(np.column_stack([sx,sy,sz]))
def dry_wall(h,P,foot,top,r,out=-1,depth=.34,batter=.12,w=(.2,.52),hh=(.11,.23)):
    """a wall of loose stones along the line P (plan); out: -1 the face looks to the right of the line, +1 to the left"""
    blocks(h); q,s=S.even(np.column_stack([P[:,:2],foot,top]),.05); t,n=S.sides(q); f=lambda k:(lambda x:np.interp(x,s,q[:,k])); a=K.pack(s[-1],f(2),f(3),r,w,hh)
    if len(a)==0: return
    l,z,ww,hi,cap=a.T; i=np.searchsorted(s,l).clip(0,len(s)-1); lean=(z-f(2)(l))*batter; o=out*(.02-lean+r.normal(0,.022,len(l))); d=depth*r.uniform(.85,1.25,len(l)); lay(h,q[i,0]+n[i,0]*(o-out*d*.35),q[i,1]+n[i,1]*(o-out*d*.35),z,np.arctan2(t[i,1],t[i,0]),ww*1.07,d,hi*1.08,r,.075)
def walls(h):
    r=rnd(8); g=h.g
    for k,w in enumerate(h.walls):      # the old field walls: whole, but tired: fallen in at some places
        P=w['P']; s=np.arange(len(P))*.1; gap=.32*np.clip(np.interp(s,np.arange(0,60,1.7),rnd(40+k).normal(0,1,36)),0,1.6); dry_wall(h,P[:,:2],w['foot']-.12,np.maximum(w['top']+.06-gap,w['foot']-.1),r)
    # terrace of the chapel: from the left corner at the back along the front to the right, with an opening for the steps
    cx,cy,a,b,c=S.PLAT; ang=np.linspace(math.pi,1.5*math.pi,24); L=[(cx-a,cy+b-c-3)]+[(cx-a+c+c*math.cos(q),cy-b+c+c*math.sin(q)) for q in ang]+[(cx+a-c+c*math.cos(q),cy-b+c+c*math.sin(q)) for q in ang+math.pi/2]+[(cx+a,cy)]; q,s=S.even(np.array(L),.1); t,n=S.sides(q)
    foot=g.read(h.G,q[:,0]-n[:,0]*.38,q[:,1]-n[:,1]*.38); top=np.full(len(q),-3.0+.05); top=np.maximum(top+.05*np.sin(s*1.3),foot); ok=(top-foot>.12)&~((np.abs(q[:,0]-S.DOOR[0])<1.12)&(q[:,1]<174)); e=np.flatnonzero(np.diff(np.r_[0,ok.astype(int),0]))
    for u,v in zip(e[::2],e[1::2]):
        if v-u>8: dry_wall(h,q[u:v],foot[u:v]-.12,top[u:v],r,-1,.40,.10,(.26,.62),(.15,.28))
    # the small wall that carries the way on the valley side
    w=h.w; side=np.where(w.cross>0,-1,1)      # +1: the hill falls to the left
    for sg in (-1,1):
        x=w.P[:,0]+w.n[:,0]*sg*(w.half+.24); y=w.P[:,1]+w.n[:,1]*sg*(w.half+.24); xo=w.P[:,0]+w.n[:,0]*sg*(w.half+.62); yo=w.P[:,1]+w.n[:,1]*sg*(w.half+.62); f=S.gauss1(g.read(h.Z0,xo,yo),4); tp=w.zs+w.tilt*sg*(w.half+.2)+.0; ok=(side==sg)&(tp-f>.13)&(w.s<w.s[-1]-6.2); e=np.flatnonzero(np.diff(np.r_[0,ok.astype(int),0]))
        for u,v in zip(e[::2],e[1::2]):
            if v-u>10: dry_wall(h,np.column_stack([x,y])[u:v],f[u:v]-.10,np.maximum.accumulate(S.gauss1(tp[u:v],3))-.05*np.clip(np.interp(np.arange(v-u)*.1,np.arange(0,90,1.3),rnd(60+u).normal(0,1.2,70)),0,3),r,sg,.30,.06,(.14,.52),(.08,.22))
def on_way(h,s,u):
    w=h.w; i=np.clip(np.asarray(s)/w.ds,0,len(w.s)-1.001); a=i.astype(int); f=i-a; L=lambda A:(A[a].T*(1-f)+A[a+1].T*f).T; p=L(w.P[:,:2]); n=L(w.n); return p+n*np.asarray(u)[:,None],L(w.tilt),np.arctan2(L(w.t)[:,1],L(w.t)[:,0])
def paving(h):
    w=h.w; r=rnd(11); L=w.s[-1]; blocks(h); half=w.half[::10]; hs=lambda s:float(np.interp(s,w.s,w.half)); ed=np.array(h.edges); inst=(ed[:,0]>w.stair0-.3)&(ed[:,0]<w.stair1+.3)
    # how much of the way is still paved: worn and washed out in places
    keep=S.gauss1(rnd(77).normal(size=int(L/.5)+3),2.2); keep/=keep.std(); kp=lambda s:np.interp(s,np.arange(len(keep))*.5,keep)
    pts=K.scatter_strip(L-.25,half,.31,r); q=K.cells(pts,lambda s:-hs(s)-.03,lambda s:hs(s)+.03,.028,r); V=[];F=[];G=[];tone=[];ins=[];wear=[]; n=0
    es=ed[:,0]; lv=np.array([a[1] for a in h.edges]+[h.edges[-1][2]])
    for p,c in zip(pts,q):
        if c is None or K.area(c)<.012: continue
        s0,u0=c.mean(0); near=np.min(np.abs(es-s0))
        if (s0>w.stair0-.1 and s0<w.stair1): continue
        miss=r.random()<(.20+.60*S.sstep(-.1,-1.2,kp(s0))+.22*S.sstep(.55,1.,abs(u0)/hs(s0))); 
        if miss and r.random()<.7: continue
        up=r.normal(.017,.010)-(.022 if miss else 0); v,f,t,e=K.slab(K.soften(c,r),max(up,-.01),r); a=np.array([r.normal(0,.025),r.normal(0,.03)]); v[:,2]+=(v[:,:2]-[s0,u0])@a
        xy,ti,_=on_way(h,v[:,0],v[:,1]); z=float(np.interp(s0,w.s,w.zs))+ti*v[:,1]+v[:,2]+(v[:,0]-s0)*float(np.clip(np.interp(s0,w.s,w.grade),0,.17))*(near>.55); V.append(np.column_stack([xy,z])); F.append(f+n); G.append(t+n); n+=len(v); tone.append(np.full(len(v),r.random())); ins.append(e); wear.append(np.exp(-(v[:,1]/(.62*hs(s0)))**2))
    m=mesh('WAY_SLABS',np.vstack(V),[np.vstack(F),np.vstack(G)],True,[slab_mat()],tone=np.concatenate(tone),inside=np.concatenate(ins),wear=np.concatenate(wear)); obj('WAY_SLABS',m,h.C); say('slabs',len(V))
    # steps: long stones across the way
    X=[];Y=[]
    for s0,z0,z1 in h.edges:
        st=(s0>w.stair0-.3)&(s0<w.stair1+.3); H=hs(s0)+(.06 if st else .04); u=-H
        while u<H-.12:
            l=min(r.uniform(.42,.95),H-u); l=H-u if H-u-l<.25 else l; d=r.uniform(.36,.44) if st else r.uniform(.24,.36); X.append((s0+d/2+r.normal(0,.012),u+l/2,z1-(z1-z0+.09)/2+r.normal(.008,.008),l*1.01,d,(z1-z0+.10))); u+=l
    X=np.array(X); xy,ti,an=on_way(h,X[:,0],X[:,1]); lay(h,xy[:,0],xy[:,1],X[:,2]+ti*X[:,1],an+math.pi/2,X[:,3],X[:,4],X[:,5],r,.018)
    # kerb: strong stones on the valley side, smaller ones here and there above
    side=np.where(w.cross>0,-1.,1.); X=[]; s=.3
    while s<L-6.2:
        l=float(np.clip(np.exp(r.normal(-.86,.38)),.17,.95)); sd=np.interp(s,w.s,S.gauss1(side,6)); hi=r.choice([-.02,.03,.07,.12,.20,.30],p=[.20,.26,.24,.16,.09,.05])
        for sg in (-1,1):
            down=sg*sd>.25
            if not down and r.random()<.42: continue
            if down and r.random()<.17: continue
            a=hi if down else r.uniform(.02,.12); H=.30 if down else .22; ll=l if down else l*.75; X.append((s+l/2,sg*(hs(s)+(.15 if down else .11)+r.normal(0,.045)),a-H/2,ll*1.0,r.uniform(.20,.38) if down else r.uniform(.15,.27),H*r.uniform(.85,1.25)))
        s+=l+abs(r.normal(.015,.02))
    X=np.array(X); xy,ti,an=on_way(h,X[:,0],X[:,1]); z=np.interp(X[:,0],w.s,w.zs)+ti*X[:,1]+X[:,2]; lay(h,xy[:,0],xy[:,1],z,an,X[:,3],X[:,4],X[:,5],r,.13)
    # stones that have fallen from the edge
    n=170; s=r.uniform(4,L-9,n); sd=np.interp(s,w.s,S.gauss1(side,6)); u=sd*(np.interp(s,w.s,w.half)+.55+np.abs(r.normal(0,.55,n))); xy,ti,an=on_way(h,s,u); k=np.exp(r.normal(-1.45,.35,n)); lay(h,xy[:,0],xy[:,1],h.g.read(h.G,xy[:,0],xy[:,1])+k*.12,r.uniform(0,6.3,n),k*1.35,k,k*.75,r,.35)
    B=h.BB; P,R,Q=[np.vstack(B[k]) for k in 'PRQ']; ok=view(P[:,0],P[:,1],4)&(P[:,1]>98); P,R,Q=P[ok],R[ok],Q[ok]; scatter('HILL_WALLS',h.B,P,R,Q,rnd(3).integers(0,len(h.B),len(P)),h.C); say('laid stones',len(P))
def slab_mat():
    m=Mat('way_slabs'); p=m.world(); tone,ins,wear=m.attr('tone'),m.attr('inside'),m.attr('wear'); c=rock_color(m,p,.36,.9); c=m.mix(m.math('MULTIPLY',m.rng(wear,.35,.95),.60),c,m.mix(m.noise(p,2.1,4,.6),(.66,.58,.455),(.56,.505,.41))); c=m.hsv(c,.5,1.,m.rng(tone,0,1,.72,1.20,False))
    earth=m.mix(m.noise(p,3.,3,.6),(.33,.255,.168),(.46,.38,.27)); c=m.mix(1.,c,m.ramp(m.noise(p,.21,4,.62),[(.32,(.74,.72,.69)),(.66,(1.10,1.08,1.05))]),'MULTIPLY'); earth=m.mix(1.,earth,m.ramp(m.noise(p,.21,4,.62),[(.32,(.80,.77,.73)),(.66,(1.08,1.07,1.05))]),'MULTIPLY'); dirt=m.math('ADD',m.rng(ins,.32,.02,0,.8),m.math('MULTIPLY',m.rng(m.noise(p,1.1,6,.72),.44,.66),.75),clamp=True); c=m.mix(dirt,c,earth); hh=m.math('ADD',m.noise(p,5.,5,.7),m.math('MULTIPLY',m.noise(p,19.,3,.6),.3))
    return m.surface(Base_Color=c,Roughness=m.mixf(wear,.92,.72),Specular_IOR_Level=.35,Normal=m.bump(hh,.55,.025))

# ------------------------------------------------------------------ plants
def tuft(seed,n,height,spread,disc,width,droop=.35,stiff=1.7):
    """a tuft of grass: n bent blades; t: 0 at the root, 1 at the tip; b: number of the blade as chance"""
    r=rnd(seed); ph=r.uniform(0,2*math.pi,n); q=np.sqrt(r.random(n))*disc; th=r.uniform(0,2*math.pi,n); bx,by=q*np.cos(th),q*np.sin(th); ph=np.where(r.random(n)<.65,th+r.normal(0,.6,n),ph); H=height*r.uniform(.45,1.1,n); D=spread*r.uniform(.25,1.15,n); tt=np.array([0,.34,.70,1.]); W=width*r.uniform(.7,1.3,n); P=[];T=[];B=[]
    for t in tt:
        o=D*t**stiff; z=H*(t-droop*t**2.6*(D/spread)); w=W*(1-t)**.65; a=ph+math.pi/2; tw=.35*np.sin(ph*3); cx,cy=bx+o*np.cos(ph),by+o*np.sin(ph)
        for sg in (-1,1): P.append(np.column_stack([cx+sg*w*np.cos(a+tw)/2,cy+sg*w*np.sin(a+tw)/2,z])); T.append(np.full(n,t)); B.append(np.arange(n)/n)
    k=np.arange(n); F=[np.stack([k+2*j*n,k+(2*j+1)*n,k+(2*j+3)*n,k+(2*j+2)*n],1) for j in range(3)]; b=r.random(n)[np.tile(k,8)]; return np.vstack(P),[np.vstack(F)],np.concatenate(T),b
def grass_mat():
    m=Mat('hill_grass'); t,b=m.attr('t'),m.attr('b'); g=m.attr('green','INSTANCER'); tone=m.attr('tone','INSTANCER'); pale=m.attr('pale','INSTANCER')
    dry=m.ramp(t,[(0,(.36,.250,.105)),(.35,(.60,.440,.200)),(.75,(.76,.600,.315)),(1,(.80,.665,.40))]); old=m.ramp(t,[(0,(.36,.295,.18)),(.4,(.60,.515,.36)),(1,(.78,.71,.55))]); fresh=m.ramp(t,[(0,(.135,.140,.044)),(.45,(.24,.275,.072)),(1,(.38,.39,.140))])
    c=m.mix(pale,dry,old); k=m.math('ADD',g,m.math('MULTIPLY',m.math('SUBTRACT',b,.5),.75)); c=m.mix(m.rng(k,.42,.58),c,fresh); c=m.hsv(c,.5,1.,m.math('MULTIPLY',m.rng(tone,0,1,.74,1.24,False),m.rng(b,0,1,.8,1.2,False)))
    d=m.node('ShaderNodeBsdfDiffuse'); m.put(d.inputs['Color'],c); l=m.node('ShaderNodeBsdfTranslucent'); m.put(l.inputs['Color'],m.mix(1.,c,(1.05,.98,.62),'MULTIPLY')); x=m.node('ShaderNodeMixShader'); x.inputs[0].default_value=.38; m.t.links.new(d.outputs[0],x.inputs[1]); m.t.links.new(l.outputs[0],x.inputs[2]); m.t.links.new(x.outputs[0],m.out.inputs[0]); return m.m
def plants(h):
    g=h.g; r=rnd(17); far=lambda: view(g.X,g.Y,2)&(h.d>-1)&(h.d<76)&(g.Y>98)
    crest=(g.Y<S.line(g.xs,[(a,b) for a,b,c in S.CREST],3.)[None]+4+np.where((g.xs>-4)&(g.xs<48),S.line(g.xs,S.FLAT,3.)-3,0)[None])
    # ---- shrubs first: they decide where grass has room. Around a lantern nothing high grows
    lamp=np.full(g.shape,9.)
    for q in h.L:
        i0,j0=int((q[0]-S.X0)/g.dx),int((q[1]-S.Y0)/g.dx); k=int(2.6/g.dx); sl=(slice(max(0,j0-k),j0+k),slice(max(0,i0-k),i0+k)); lamp[sl]=np.minimum(lamp[sl],np.hypot(g.X[sl]-q[0],g.Y[sl]-q[1]))
    dark=models('searsia_lucida','searsia_lucida_[abcd]_LOD1')+models('othonna_cerarioides','othonna_cerarioides_[abcd]_LOD1')+models('searsia_burchellii','searsia_burchellii_small_LOD1','searsia_burchellii_medium_LOD1')
    for o in dark:
        kit.rooted(kit.whole(o))
        for m in o.data.materials:
            n=m.name
            if 'othonna' in n: tint(m,(.76,.82,.55),.92,1.22,.49,.25)
            elif 'burchellii' in n: tint(m,(.90,.98,.62),1.0,2.35,.505,.25)
            else: tint(m,(.84,.92,.57),.92,1.42,.505,.25)
    m=far()&crest&(h.e>1.5)&(h.plat>2.2)&(h.rock<.8)&(lamp>2.3); j=np.flatnonzero(m); j=j[r.random(len(j))<.05]; x,y=g.X.flat[j],g.Y.flat[j]; ledge=S.blur(h.rock,1.6/g.dx).flat[j]; w=.03+1.5*ledge+.55*np.clip(h.n1.flat[j]-.35,0,1.2)+.5*S.sstep(34,60,x)+.35*S.sstep(-10,-26,x); w*=np.clip(h.wet.flat[j]*1.5,.25,1.3); mq=np.zeros(len(j))
    for a,b,c,d,e in MAQUIS: mq=np.maximum(mq,e*np.exp(-((x-a)/c)**2-((y-b)/d)**2))
    w=w+2.5*mq*(r.random(len(j))<.85); k=poisson(x,y,w**.8,r.uniform(1.9,5.2,len(j))*(1-.62*S.sstep(.25,.7,mq)),r,330); x,y,mq=x[k],y[k],mq[k]; P=[];R=[];Q=[];I=[]; spots=[]
    for a,b,mm in zip(x,y,mq):
        big=float(np.exp(r.normal(-.12,.34)))*(1.7 if r.random()<.20+.35*mm else 1.); edge=float(np.interp(a,g.xs,S.line(g.xs,[(p,q) for p,q,c in S.CREST],3.)))-b      # how far below the edge: nothing big may stand on the skyline of the left half
        if edge<5 and a<20: big=min(big,.62)
        n=r.integers(3,8); kind=r.random(); cl=[]; wide=big>1.15
        for i in range(n):
            o=r.normal(0,.44*big,2) if i else np.zeros(2); u=r.random(); i0=(8+r.integers(0,2) if u<.55 else 4+r.integers(0,4) if u<.85 else r.integers(0,4)) if wide else (r.integers(0,4) if u<.42 else 4+r.integers(0,4) if u<.80 else 8)
            if kind<.30 and i0<4: i0=4+r.integers(0,4)
            f=1-.25*min(1,np.hypot(*o)/big); s=(min(big,1.1)*r.uniform(.70,1.05) if i0<4 else min(big,1.45)*r.uniform(.8,1.15) if i0<8 else big*(r.uniform(.44,.62) if i0==8 else r.uniform(.34,.50)))*f; sc=(s*1.40,s*1.40,s*.76) if 4<=i0<8 else (s*1.20,s*1.20,s*.88); cl.append((a+o[0],b+o[1],i0,sc))
        top=max(c[3][2]*dark[c[2]].dimensions[2] for c in cl); spots.append((a,b,.75*big+.35,top)); P+=[(c[0],c[1]) for c in cl]; Q+=[c[3] for c in cl]; I+=[c[2] for c in cl]; R+=[len(spots)-1]*len(cl)
    P=np.array(P); Q=np.array(Q); I=np.array(I); who=np.array(R); sp=np.array(spots); bad=hides(h,sp[:,0],sp[:,1],g.read(h.G,sp[:,0],sp[:,1]),sp[:,2]+.2,sp[:,3]*1.05); ok=~bad[who]; say('scrub',int((~bad).sum()),'of',len(sp)); P,Q,I=P[ok],Q[ok],I[ok]; h.sp=sp[~bad]
    scatter('HILL_SCRUB',dark,np.column_stack([P,g.read(h.G,P[:,0],P[:,1])-.05]),np.column_stack([r.normal(0,.10,len(P)),r.normal(0,.10,len(P)),r.uniform(0,6.3,len(P))]),Q,I,h.C)
    trees(h,dark); shade=np.zeros(g.shape)
    for a,b,c,d in np.vstack([h.sp,h.tr]):
        i0,i1=int((a-c-S.X0)/g.dx),int((a+c-S.X0)/g.dx)+1; j0,j1=int((b-c-S.Y0)/g.dx),int((b+c-S.Y0)/g.dx)+1; q=np.hypot(g.X[j0:j1,i0:i1]-a,g.Y[j0:j1,i0:i1]-b)/c; shade[j0:j1,i0:i1]=np.maximum(shade[j0:j1,i0:i1],S.sstep(1.1,.6,q))
    h.lamp=lamp
    # ---- cushions: thyme, thorny burnet, spurge
    low=models('wild_rooibos_bush','wild_rooibos_bush_[abcd]_LOD1')+models('othonna_cerarioides','othonna_cerarioides_[efg]_LOD1')+models('leipoldtia_schultzei','leipoldtia_schultzei_Large_LOD1','leipoldtia_schultzei_Small_LOD1')
    for o in low:
        kit.rooted(kit.whole(o,.06))
        for m in o.data.materials:
            if 'rooibos' in m.name: tint(m,(1.05,1.0,.86),.62,1.75,.5,.30)
            elif 'othonna' in m.name: tint(m,(.86,.95,.52),1.1,1.0,.485,.25)
            else: tint(m,(.80,.86,.70),.80,.80,.5,.25)
    m=far()&crest&(h.e>.45)&(h.plat>.8)&(h.rock<.6)&(shade<.3)&(lamp>1.); j=np.flatnonzero(m); j=j[r.random(len(j))<.10]; x,y=g.X.flat[j],g.Y.flat[j]; w=.12+.8*np.clip(-h.n1.flat[j]*.5+h.n2.flat[j]*.5,0,1)+.5*h.scree.flat[j]; k=poisson(x,y,w,r.uniform(.55,2.3,len(j)),r,2600 if not QUICK else 1500); x,y=x[k],y[k]; n=len(k)
    u=r.random(n)+.18*g.read(h.n1,x,y); i=np.where(u<.56,r.integers(0,4,n),np.where(u<.93,4+r.integers(0,3,n),7+r.integers(0,2,n))); s=np.exp(r.normal(.02,.28,n))*np.where(i<4,1.25,np.where(i<7,1.,.55)); hh=np.array([o.dimensions[2] for o in low])[i]*s; z=g.read(h.G,x,y); ok=~hides(h,x,y,z,.40*s+.08,hh*.95); x,y,z,i,s=x[ok],y[ok],z[ok],i[ok],s[ok]
    X=[];rr=rnd(18)
    for a,b,c,d,e in zip(x,y,z,i,s):      # every cushion of two or three plants, so that it is dense
        for q in range(1 if d>=7 else 3): o=rr.normal(0,.13*e,2) if q else (0,0); X.append((a+o[0],b+o[1],d if q==0 or d>=7 else (rr.integers(0,4) if d<4 else 4+rr.integers(0,3)),e*rr.uniform(.8,1.1),rr.normal(0,.22),rr.normal(0,.22),rr.uniform(0,6.3)))
    X=np.array(X); f=np.where((X[:,2]>=4)&(X[:,2]<7),.62,.85); scatter('HILL_CUSHIONS',low,np.column_stack([X[:,:2],g.read(h.G,X[:,0],X[:,1])-.03]),X[:,4:7],np.column_stack([X[:,3]*1.12,X[:,3]*1.12,X[:,3]*f]),X[:,2],h.C); say('cushions',len(x))
    # ---- grass
    gm=grass_mat(); V=[]
    for a in [(1,190,.42,.32,.21,.0095,.30),(2,210,.34,.36,.25,.0095,.45),(3,150,.48,.28,.16,.0085,.25),(4,240,.17,.25,.28,.0095,.35),(5,250,.12,.20,.29,.0095,.30),(6,220,.23,.31,.26,.0095,.5),(7,50,.62,.25,.17,.0060,.2)]:
        P,F,t,b=tuft(a[0],a[1],*a[2:7]); V.append(mesh(f'tuft_{a[0]}',P,F,True,[gm],t=t,b=b))
    dens=(19. if not QUICK else 9.); m=far()&crest&(h.e>-.62)&(h.plat>.35); j=np.flatnonzero(m); e=h.e.flat[j]; rk=h.rock.flat[j]
    w=(1-.93*S.sstep(.25,.7,rk))*(1-.75*np.clip(h.scree.flat[j]*1.5,0,1))*(1-.85*shade.flat[j])*np.clip(.78+.34*h.n2.flat[j]+.16*h.n1.flat[j],.12,1.25)*np.where(e<0,.10*S.sstep(-.62,-.05,e),S.sstep(-.1,.5,e)*.75+.25); j=j[r.random(len(j))<w*dens*g.dx**2]; n=len(j); x,y=g.X.flat[j]+r.uniform(-.5,.5,n)*g.dx,g.Y.flat[j]+r.uniform(-.5,.5,n)*g.dx; e=h.e.flat[j]
    gr=np.clip(h.green.flat[j]+r.normal(0,.10,n),0,1); tall=np.clip(.55+.40*h.n2.flat[j]-.5*(gr-.4)+r.normal(0,.18,n),0,1); u=r.random(n); i=np.where(tall>.62,np.where(u<.4,0,np.where(u<.75,1,np.where(u<.95,2,6))),np.where(tall>.38,np.where(u<.5,5,np.where(u<.8,1,3)),np.where(u<.55,3,4)))
    s=np.exp(r.normal(.0,.24,n))*np.where(e<.9,.50+.45*S.sstep(-.1,.9,e),1.); near=(e<1.3)&(h.low.flat[j]); s=np.where(near,np.minimum(s,.62+.3*S.sstep(.3,1.3,e)),s); i=np.where((e<.45)&(i!=4),np.where(u<.5,3,5),i)
    z=g.read(h.G,x,y)-.015; P2,s2,i2,g2=edge_plants(h,V); n2=len(s2); P=np.vstack([np.column_stack([x,y,z]),P2]); s=np.r_[s,s2]; i=np.r_[i,i2]; gr=np.r_[gr,g2]; pale=np.r_[np.clip(h.dry.flat[j]+r.normal(0,.12,n),0,1),r.random(n2)]
    d=np.min(np.hypot(P[:,0][:,None]-h.L[None,:,0],P[:,1][:,None]-h.L[None,:,1]),1); s=s*(.45+.55*S.sstep(.4,1.5,d)); ok=d>.30; P,s,i,gr,pale=P[ok],s[ok],i[ok],gr[ok],pale[ok]; n=len(s)      # a lantern stands free: no blade burns white in its light
    scatter('HILL_GRASS',V,P,np.column_stack([r.normal(0,.12,n),r.normal(0,.12,n),r.uniform(0,6.3,n)]),np.column_stack([s*r.uniform(.9,1.2,n),s*r.uniform(.9,1.2,n),s]),i,h.C,green=gr,pale=pale); flowers(h); say('grass',n)

def trees(h,dark):
    """a few small evergreen oaks, and almond trees in flower on the old terraces (they flower there in March)"""
    g=h.g; r=rnd(29); big=[kit.rooted(kit.whole(o)) for o in models('searsia_burchellii','searsia_burchellii_large_LOD1')]; src=big+dark[8:10]; h.tr=[]; bl=blossom()
    al=[o.copy() for o in src]
    for o in al:
        o.data=o.data.copy()
        for i,m in enumerate(o.data.materials):
            if 'leaves' in m.name: o.data.materials[i]=bl
    for kind,L,name in (('oak',src,'HILL_OAKS'),('almond',al,'HILL_ALMONDS')):
        P=[];R=[];Q=[];I=[]
        for x,y,k,s in TREES:
            if k!=kind: continue
            z=float(g.read(h.G,x,y))-.06; h.tr.append((x,y,(1.9 if k=='oak' else 1.3)*s,3.2*s))
            for q in range(3 if k=='oak' else 1): P.append((x+r.normal(0,.35*s)*(q>0),y+r.normal(0,.35*s)*(q>0),z)); R.append((r.normal(0,.05),r.normal(0,.05),r.uniform(0,6.3))); I.append(0 if q==0 else r.integers(1,3)); Q.append((s*1.0,s*1.0,s*1.12) if k=='oak' else (s*.92,s*.92,s*1.22))
        scatter(name,L,P,R,np.array(Q),I,h.C)
def blossom():
    m=Mat('almond_blossom'); uv=m.node('ShaderNodeUVMap').outputs[0]; a=m.bw(m.img('searsia_burchellii/textures/searsia_burchellii_alpha_1k.png',uv,True)); g=m.bw(m.img('searsia_burchellii/textures/searsia_burchellii_diff_1k.jpg',uv)); c=m.mix(m.rng(m.noise(m.pos(),3.,3,.6),.35,.7),(.80,.66,.66),(.86,.79,.77)); c=m.mix(1.,c,m.ramp(g,[(.02,(.72,.66,.66)),(.16,(1.06,1.05,1.05))]),'MULTIPLY')
    d=m.node('ShaderNodeBsdfDiffuse'); m.put(d.inputs['Color'],c); l=m.node('ShaderNodeBsdfTranslucent'); m.put(l.inputs['Color'],c); x=m.node('ShaderNodeMixShader'); x.inputs[0].default_value=.4; m.t.links.new(d.outputs[0],x.inputs[1]); m.t.links.new(l.outputs[0],x.inputs[2]); tr=m.node('ShaderNodeBsdfTransparent'); y=m.node('ShaderNodeMixShader'); m.put(y.inputs[0],a); m.t.links.new(tr.outputs[0],y.inputs[1]); m.t.links.new(x.outputs[0],y.inputs[2]); m.t.links.new(y.outputs[0],m.out.inputs[0]); return m.m
def edge_plants(h,V):
    """grass and herbs that grow at the foot of the small wall, on the kerb and out of its joints, so that the way has no drawn line"""
    w=h.w; r=rnd(37); L=w.s[-1]; side=S.gauss1(np.where(w.cross>0,-1.,1.),6); n=5200 if not QUICK else 2600; s=r.uniform(1,L-6.5,n); f=np.interp(s,np.arange(0,L+2,.9),rnd(38).normal(0,1,len(np.arange(0,L+2,.9)))); keep=r.random(n)<np.clip(.50+.42*f,.04,1.); s=s[keep]; n=len(s); u=r.random(n); sd=np.sign(np.interp(s,w.s,side)); sd=np.where(u<.72,sd,-sd); hf=np.interp(s,w.s,w.half)
    e=np.where(u<.50,.42+np.abs(r.normal(0,.16,n)),np.where(u<.72,.12+r.normal(0,.09,n),.08+np.abs(r.normal(0,.22,n)))); xy,ti,an=on_way(h,s,sd*(hf+e)); z=h.g.read(h.G,xy[:,0],xy[:,1]); k=np.exp(r.normal(-.28,.26,n)); k=np.where((u>=.50)&(u<.72),np.minimum(k,.55),k); i=r.choice([0,1,3,4,5],n,p=[.16,.22,.24,.18,.20]); return np.column_stack([xy,z-.01]),k,i,np.clip(r.normal(.46,.22,n),0,1)
def flowers(h):
    """the small flowers of March in the green places: red anemones, yellow and white ones"""
    g=h.g; r=rnd(41); m=Mat('hill_flowers'); t=m.attr('t'); k=m.attr('kind','INSTANCER'); petal=m.ramp(k,[(0,(.62,.030,.022)),(.40,(.62,.030,.022)),(.41,(.72,.47,.030)),(.70,(.72,.47,.030)),(.71,(.78,.76,.70)),(1.,(.78,.76,.70))]); m.t.nodes[-1].color_ramp.interpolation='CONSTANT' if m.t.nodes[-1].type=='VALTORGB' else 'LINEAR'; m.surface(Base_Color=m.mix(m.rng(t,.4,.6),(.11,.14,.035),petal),Roughness=.7,Specular_IOR_Level=.2)
    V=[]
    for q in range(4):
        P=[];F=[];T=[]
        for i in range(9):
            x,y=r.normal(0,.13,2); H=r.uniform(.10,.21); a=r.uniform(0,6.3); b=len(P); lean=r.normal(0,.03,2); P+=[(x-.003,y,0),(x+.003,y,0),(x+.003+lean[0],y+lean[1],H),(x-.003+lean[0],y+lean[1],H)]; T+=[0]*4; F.append((b,b+1,b+2,b+3)); R=r.uniform(.020,.034); c=len(P); n=6; P+=[(x+lean[0]+R*math.cos(a+2*math.pi*j/n),y+lean[1]+R*math.sin(a+2*math.pi*j/n),H+.012*(j%2)) for j in range(n)]; T+=[1]*n; F+=[(c,c+1,c+2,c+3),(c,c+3,c+4,c+5)]
        V.append(mesh(f'flower_{q}',np.array(P),[np.array(F)],False,[m.m],t=np.array(T,float)))
    j=np.flatnonzero((h.e>.05)&(h.plat>1)&(h.rock<.3)&(h.d>.5)&view(g.X,g.Y,1)&(g.Y>100)); w=np.clip(h.green.flat[j]-.42,0,1)*1.6*np.clip(S.field(g.shape,g.dx,1.5,7,1.,43).flat[j]-.25,0,1.6)+.02*S.sstep(2.5,.2,h.e.flat[j]); j=j[r.random(len(j))<w*1.7*g.dx**2]; n=len(j); x,y=g.X.flat[j],g.Y.flat[j]; kind=np.clip(.5+.5*np.sin(S.field(g.shape,g.dx,4,18,1.,44).flat[j]*2.6)+r.normal(0,.12,n),0,1); scatter('HILL_FLOWERS',V,np.column_stack([x,y,g.read(h.G,x,y)]),np.column_stack([r.normal(0,.1,n),r.normal(0,.1,n),r.uniform(0,6.3,n)]),np.exp(r.normal(0,.2,n)),r.integers(0,4,n),h.C,kind=kind); say('flowers',n)

# ------------------------------------------------------------------ lanterns
def lanterns_where(h):
    """places of the lanterns: even steps in the picture, never closer than 2.7 m, on the valley side (in the bends outside)"""
    w=h.w; P=np.column_stack([w.P[:,:2],w.zs]); ph=np.array([frame.pixel('tall',*p)[:2] for p in P]); pw=np.array([frame.pixel('wide',*p)[:2] for p in P]); d=lambda q,W,H:np.hypot(np.gradient(q[:,0]*W),np.gradient(q[:,1]*H)); a=.5*d(ph,1000,1180)+.5*d(pw,1920,860)*.55; a=S.gauss1(np.maximum(a,.0),12)+3.2*w.ds; start=np.argmax(ph[:,1]<1.03); end=np.searchsorted(w.s,w.stair0-.5); c=np.cumsum(a); N=29
    m=np.interp(np.linspace(c[start],c[end],N),c,np.arange(len(c))).astype(int); side=np.where(S.gauss1(np.where(w.cross>0,-1.,1.),10)>0,1,-1); t=np.arctan2(w.t[:,1],w.t[:,0]); turn=S.gauss1(np.gradient(np.unwrap(t),w.s),12); out=np.where(np.abs(turn)>.13,-np.sign(turn),side); L=[]
    for i in m: sg=out[i]; q=P[i,:2]+w.n[i]*sg*(w.half[i]+.17); L.append((q[0],q[1],w.zs[i]+w.tilt[i]*sg*w.half[i],math.atan2(w.t[i,1],w.t[i,0]),w.s[i]))
    i=np.searchsorted(w.s,w.stair1+.25); q=P[i,:2]+np.array((1.32,0)); L.append((q[0],q[1],-3.0,0.,w.s[i])); h.L=np.array(L); l=h.L; h.R=np.vstack([h.R]+[np.column_stack([(l[:,0]+u)/l[:,1],(l[:,2]+v)/l[:,1],l[:,1]]) for u,v in ((-.2,.1),(.2,.1),(-.2,.75),(.2,.75),(0,1.0))]); say('lanterns',len(L),'steps',np.round(np.diff(h.L[:,4]),1))
def lantern_mesh():
    """a small old lantern: iron frame, stone coloured by rust, four panes, a flat pyramid as roof. Origin at the foot; about 0.25 x 0.25 x 0.46 m"""
    P=[];F=[]
    def box(x0,x1,y0,y1,z0,z1,k=1.):
        n=len(P); c,d=(x0+x1)/2,(y0+y1)/2
        for z,q in ((z0,1.),(z1,k)):
            for x,y in ((x0,y0),(x1,y0),(x1,y1),(x0,y1)): P.append((c+(x-c)*q,d+(y-d)*q,z))
        F.extend([(n+3,n+2,n+1,n),(n+4,n+5,n+6,n+7)]+[(n+i,n+(i+1)%4,n+4+(i+1)%4,n+4+i) for i in range(4)])
    a=.115; box(-a,a,-a,a,0,.022); e=.009
    for x in (-1,1):
        for y in (-1,1): cx,cy=x*(a-.016),y*(a-.016); box(cx-e,cx+e,cy-e,cy+e,.022,.262)
    box(-a-.006,a+.006,-a-.006,a+.006,.262,.274); box(-a-.03,a+.03,-a-.03,a+.03,.274,.352,.30); box(-.034,.034,-.034,.034,.352,.378); box(-.042,.042,-.042,.042,.378,.386,.5)
    n=10; ang=np.linspace(0,math.pi,n)                                  # the ring for the hand
    for i in range(n-1):
        p,q=[(math.cos(t)*.052,.386+math.sin(t)*.075) for t in (ang[i],ang[i+1])]; k=len(P)
        for x,z in (p,q):
            for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1)): P.append((x*(1+sx*.05),sy*.004,z+sx*.004*math.sin(ang[i])))
        F.extend([(k+j,k+(j+1)%4,k+4+(j+1)%4,k+4+j) for j in range(4)])
    return np.array(P),np.array(F)
def lanterns(h):
    r=rnd(23); g=h.g; iron=Mat('lantern_iron'); p=iron.pos(); iron.surface(Base_Color=iron.mix(iron.rng(iron.noise(p,28.,4,.7),.40,.64),(.030,.026,.022),(.15,.062,.024)),Metallic=.55,Roughness=.62); fm=mesh('lantern_frame',*(lambda a:(a[0],[a[1]]))(lantern_mesh()),False,[iron.m])
    # panes: sooty glass by day. The material is called GLOW... and has one single node with a strength, a plain number, so that bake.glow can switch it
    gl=Mat('GLOW_lantern'); t=gl.attr('t'); gl.t.nodes.remove(gl.b); d=gl.node('ShaderNodeBsdfDiffuse'); d.inputs['Color'].default_value=(.045,.040,.034,1); y=gl.node('ShaderNodeBsdfGlossy'); y.inputs['Roughness'].default_value=.25; x=gl.node('ShaderNodeMixShader'); x.inputs[0].default_value=.07; e=gl.node('ShaderNodeEmission'); gl.put(e.inputs['Color'],gl.ramp(t,[(0,(.22,.055,.008)),(.45,(.80,.30,.065)),(1.,(1.,.66,.28))])); e.inputs['Strength'].default_value=GLOW; ad=gl.node('ShaderNodeAddShader')
    for u,v in ((d.outputs[0],x.inputs[1]),(y.outputs[0],x.inputs[2]),(x.outputs[0],ad.inputs[0]),(e.outputs[0],ad.inputs[1]),(ad.outputs[0],gl.out.inputs[0])): gl.t.links.new(u,v)
    # the light one sees: a flame inside and the four panes, warm at the height of the flame
    a=.099; P=[];F=[];tt=[]; zz=np.linspace(.030,.256,7); 
    for k in range(4):
        c,s=[(1,0),(0,1),(-1,0),(0,-1)][k]; b=len(P)
        for z in zz:
            for u in np.linspace(-.9,.9,7): x,y=a,u*a; P.append((c*x-s*y,s*x+c*y,z)); tt.append(math.exp(-((z-.13)/.07)**2-(u/.75)**2))
        F+=[(b+j*7+i,b+j*7+i+1,b+(j+1)*7+i+1,b+(j+1)*7+i) for j in range(6) for i in range(6)]
    pane=mesh('lantern_glow',np.array(P),[np.array(F)],True,[gl.m],t=np.array(tt)); posts=[]; bm=block_mat()
    for i in range(5): q,f=K.block(300+i,7,6,.93,.02); posts.append(mesh(f'lantern_post_{i}',q*np.array((r.uniform(.27,.33),r.uniform(.27,.33),r.uniform(.62,.78))),[f],True,[bm]))
    for i,(x,y,z,yaw,s) in enumerate(h.L):
        n=f'{i:02d}'; pm=posts[i%5]; ph=max(v.co.z for v in pm.vertices); lift=r.uniform(.36,.56); lift=.42 if i==len(h.L)-1 else lift; a=yaw+r.normal(0,.12); obj('HILL_POST_'+n,pm,h.C,(x,y,z+lift-ph),(r.normal(0,.03),r.normal(0,.03),a)); q=(x,y,z+lift-.012); obj('LANTERN_'+n,fm,h.C,q,(0,0,a),(1.12,)*3); e=obj('LANTERN_GLOW_'+n,pane,h.C,q,(0,0,a),(1.12,)*3); e.visible_shadow=False; e.visible_diffuse=False; e.visible_glossy=False
        l=bpy.data.lights.new('LANTERN_LIGHT_'+n,'POINT'); l.energy=LIGHT; l.color=(1.,.545,.215); l.shadow_soft_size=.035; k=obj('LANTERN_LIGHT_'+n,l,h.C,(q[0],q[1],q[2]+.165)); k['s']=float(s)
LIGHT,GLOW=205.,6.
def lit(on=True):
    """all lanterns on or off, as bake.glow does it"""
    for o in bpy.data.objects:
        if o.name.startswith('LANTERN_LIGHT_'): o.hide_render=not on
    m=bpy.data.materials['GLOW_lantern']; next(n for n in m.node_tree.nodes if n.type=='EMISSION').inputs['Strength'].default_value=GLOW if on else 0.

# ------------------------------------------------------------------ way as a curve, places for the others
def marks(h):
    w=h.w; c=bpy.data.curves.new('PATH','CURVE'); c.dimensions='3D'; P=np.column_stack([w.P[:,:2],w.zs]); i=np.argmax(np.array([frame.pixel('tall',*p)[1] for p in P])<1.06); q=np.unique(np.r_[np.arange(i,len(P)-1,5),len(P)-1]); P=P[q]; s=c.splines.new('POLY'); s.points.add(len(P)-1); s.points.foreach_set('co',np.column_stack([P,np.ones(len(P))]).astype('f4').ravel()); obj('PATH',c,h.C)
    e=obj('CHAPEL_SPOT',None,h.C,S.CHAPEL); e.empty_display_size=3
    for i,(x,y,H,what) in enumerate(CEDARS): e=obj(f'CEDAR_SPOT_{i:02d}',None,h.C,(x,y,float(h.g.read(h.G,x,y))-.1)); e['height']=float(H); e['what']=what; z=float(h.g.read(h.G,x,y)); b=[hides(h,np.array([x]),np.array([y]),np.array([z]),np.array([r]),np.array([t]),False)[0] for r,t in ((.4,H),(H*.42,H))]; print('   cedar',i,'foot',round(x,1),round(y,1),round(z,1),'trunk hides way:',b[0],' crown (radius %.1f) hides way:'%(H*.42),b[1])

if __name__=='__main__':
    main(); out=T+'hill/hill.blend'; bpy.data.orphans_purge(do_recursive=True); bpy.context.preferences.filepaths.save_version=0; import os; bpy.ops.wm.save_as_mainfile(filepath=out+'.new',compress=True,relative_remap=False); os.replace(out+'.new',out); say('saved'); print(round(os.path.getsize(out)/1e6),'MB')
