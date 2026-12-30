"""cedar.py : seven Lebanon cedars (Cedrus libani) of different age, built from nothing and saved as cedar.blend, collection CEDARS.

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python cedar.py

One object for each tree, origin at the foot, +Z up: wood as mesh, needles as instances (geometry nodes, collection CEDAR_SPRAYS; switched off for the viewport, on for renders).
The seven stand in a row behind the eye (y = -300); take copies of them, see use.py."""
import bpy, numpy as np, math, os, sys, time
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
rad=np.radians

# ---------------------------------------------------------------- small mathematics
def unit(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def heading(a,e): return np.stack([np.cos(a)*np.cos(e),np.sin(a)*np.cos(e),np.sin(e)],-1)
def lattice(p,scale,seed):
    """smooth noise 0..1 at points p (n,3), one feature about every 1/scale metres"""
    g=np.random.default_rng(seed).random((32,32,32)); q=p*scale+seed*.37; i=np.floor(q).astype(int); f=q-i; f=f*f*(3-2*f); o=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): o=o+g[(i[:,0]+a)&31,(i[:,1]+b)&31,(i[:,2]+c)&31]*(f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2])
    return o
def spline(c,n):
    """Catmull-Rom through the points c (m,k), n points at even parameter"""
    c=np.asarray(c,float); m=len(c); p=np.vstack([2*c[0]-c[1],c,2*c[-1]-c[-2]]); t=np.linspace(0,m-1,n); i=np.minimum(t.astype(int),m-2); u=(t-i)[:,None]; a,b,d,e=p[i],p[i+1],p[i+2],p[i+3]
    return .5*(2*b+(d-a)*u+(2*a-5*b+4*d-e)*u*u+(3*b-a-3*d+e)*u**3)
def quat(x,up):
    """rotation (w,x,y,z) that turns +X to x and +Z as near as possible to up"""
    x=unit(x); y=unit(np.cross(up,x)); z=np.cross(x,y); m=np.stack([x,y,z],-1); w=np.sqrt(np.maximum(0,1+m[:,0,0]+m[:,1,1]+m[:,2,2]))/2
    a=np.sqrt(np.maximum(0,1+m[:,0,0]-m[:,1,1]-m[:,2,2]))/2; b=np.sqrt(np.maximum(0,1-m[:,0,0]+m[:,1,1]-m[:,2,2]))/2; c=np.sqrt(np.maximum(0,1-m[:,0,0]-m[:,1,1]+m[:,2,2]))/2
    return unit(np.stack([w,np.copysign(a,m[:,2,1]-m[:,1,2]),np.copysign(b,m[:,0,2]-m[:,2,0]),np.copysign(c,m[:,1,0]-m[:,0,1])],-1))

# ---------------------------------------------------------------- a tree
class Tree:
    def __init__(s,seed):
        s.r=np.random.default_rng(seed); s.seed=seed; s.V=[]; s.F=[]; s.n=0; s.tub=[]; s.rd=[]; s.dead=[]; s.axes=[]; s.S=[]; s.Q=[]; s.nt=0; s.fine=lambda p:1.; s.lit=1.; s.stand=1.
    # -- wood
    def put(s,V,F,tub,rd,dead):
        s.V.append(V); s.F.append(F+s.n); s.n+=len(V); s.tub.append(tub); s.rd.append(rd); s.dead.append(np.full(len(V),float(dead)))
    def thick(s,P,R,k=12,flute=0.,flare=0.,lump=0.,dead=0.,level=1.):
        """a trunk or limb: rings carried along the line without twist"""
        n=len(P); T=unit(unit(np.gradient(P,axis=0))*[level,level,1]); N=np.zeros((n,3)); N[0]=unit(np.cross(T[0],[0,1,0] if abs(T[0][1])<.9 else [1,0,0]))
        for i in range(1,n): N[i]=unit(N[i-1]-T[i]*np.dot(N[i-1],T[i]))
        B=np.cross(T,N); a=np.linspace(0,2*np.pi,k,endpoint=False); L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]); f=s.r.uniform(0,6.28,8)
        A,Z=np.meshgrid(a,L); r=R[:,None]*np.ones((1,k))
        if flute: r=r*(1+flute*(.50*np.sin(3*A+f[0]+.35*Z)+.38*np.sin(5*A+f[1]-.25*Z)+.30*np.sin(8*A+f[2]+.2*Z)+.18*np.sin(13*A+f[3])))
        if flare: r=r*(1+flare*np.exp(-np.maximum(P[:,2],-.25)/.75)[:,None]*(.60+.30*np.sin(5*A+f[4]+.3*Z)+.20*np.sin(3*A+f[5])+.16*np.sin(9*A+f[6])))
        X=P[:,None]+r[...,None]*(np.cos(A)[...,None]*N[:,None]+np.sin(A)[...,None]*B[:,None])
        if lump: q=X.reshape(-1,3); r=r+lump*((lattice(q,2.3,s.seed+1)-.5)+.6*(lattice(q,5.1,s.seed+2)-.5)).reshape(r.shape)*2; X=P[:,None]+r[...,None]*(np.cos(A)[...,None]*N[:,None]+np.sin(A)[...,None]*B[:,None])
        i=(np.arange(n-1)[:,None]*k+np.arange(k)).ravel(); j=(np.arange(n-1)[:,None]*k+(np.arange(k)+1)%k).ravel()
        o=s.r.uniform(-50,50,3); s.put(X.reshape(-1,3),np.stack([i,j,j+k,i+k],-1),(np.stack([np.cos(A)*r,np.sin(A)*r,Z],-1)+o).reshape(-1,3),r.ravel(),dead); return L
    def thin(s,P,r0,r1,k=3,dead=0.):
        """many small twigs at once: P (m,n,3)"""
        m,n=P.shape[:2]
        if not m: return
        T=unit(np.gradient(P,axis=1)); N=unit(np.cross(T,np.array([.05,.03,1.]))); B=np.cross(T,N); a=np.linspace(0,2*np.pi,k,endpoint=False); u=np.linspace(0,1,n)[None,:]; R=(r0[:,None]*(1-u)+r1[:,None]*u)
        X=P[:,:,None]+R[:,:,None,None]*(np.cos(a)[:,None]*N[:,:,None]+np.sin(a)[:,None]*B[:,:,None]); b=(np.arange(m)[:,None,None]*n*k+np.arange(n-1)[:,None]*k); i=(b+np.arange(k)).ravel(); j=(b+(np.arange(k)+1)%k).ravel()
        s.put(X.reshape(-1,3),np.stack([i,j,j+k,i+k],-1),X.reshape(-1,3)*1.,np.repeat(R.ravel(),k),dead)
    # -- branches
    def limb(s,p,az,L,e0=45,e1=-3,r0=None,W=None,leaf=.34,pw=2.,fork=.55,wander=.16,dead=False,tone=None,k=9,depth=0,dens=1.):
        """a limb: leaves the trunk rising (e0), levels out (e1), wanders a little, often divides, and carries a flat plate of foliage from `leaf` on"""
        r=s.r; n=max(7,int(L/.42)); u=np.linspace(0,1,n); f=r.uniform(0,6.28,4); e=rad(e1+(e0-e1)*(1-u)**pw)+rad(5)*np.sin(u*7+f[0])*u; a=az+wander*(np.sin(u*3.1+f[1])-np.sin(f[1])+.45*np.sin(u*8.3+f[2])-.45*np.sin(f[2]))
        c=r.uniform(.15,.8,3)[:,None]; w=r.normal(0,1.6*wander,(3,1)); a=a+(w*np.tanh((u-c)*14)).sum(0)-(w*np.tanh(-c*14)).sum(0); e=e+(r.normal(0,rad(5),(3,1))*np.tanh((u-c)*14)).sum(0)*u; P=np.vstack([p,p+np.cumsum(heading(a,e)[:-1]*L/(n-1),0)]); r0=r0 or .019*L+.012; R=r0*(1-.93*u**.85)*(1+.35*np.exp(-u*14)); s.thick(P,R,k=max(5,k-3*depth),flute=.05,dead=float(dead)); W=W if W else .40*L; tone=r.normal(0,1) if tone is None else tone
        if dead: s.twiggy(P,a,L)
        else: s.axes.append(dict(P=P,a=a,e=e,L=L,W=W,leaf=leaf,tone=tone,dens=dens,R=R))
        if depth<2 and L>2.2 and r.random()<fork*(1 if depth==0 else .5):
            c=r.uniform(.28,.55); i=int(c*(n-1)); g=r.choice([-1,1])*r.uniform(.42,.75); s.limb(P[i],a[i]+g,L*(1-c)*r.uniform(.8,1.05),e0=math.degrees(e[i])+r.uniform(4,24),e1=e1+r.uniform(-3,5),r0=R[i]*.78,W=W*.8,leaf=min(.30,max(.08,(leaf*L-c*L)/((1-c)*L))),pw=1.6,fork=fork,wander=wander,dead=dead,tone=tone+r.normal(0,.3),k=k,depth=depth+1,dens=dens)
        return P
    def twiggy(s,P,a,L):
        """bare side twigs of a dead limb"""
        r=s.r; m=int(L*3); i=r.integers(len(P)//4,len(P),m); aa=a[i]+r.choice([-1,1],m)*r.uniform(.5,1.2,m); l=r.uniform(.2,.9,m)*(.3+.12*L); n=6; u=np.linspace(0,1,n)[None]; f=r.uniform(0,6.28,(m,2))
        d=heading(aa[:,None]+.5*np.sin(u*5+f[:,:1]),rad(r.uniform(-15,35,m))[:,None]+.4*np.sin(u*6+f[:,1:])); Q=P[i][:,None]+np.concatenate([np.zeros((m,1,3)),np.cumsum(d[:,:-1]*(l/(n-1))[:,None,None],1)],1); s.thin(Q,.007+.012*l,np.full(m,.002),4,1.)
        m2=m*4; i=r.integers(0,m,m2); c=r.integers(1,n,m2); Q2=Q[i,c]; aa=aa[i]+r.choice([-1,1],m2)*r.uniform(.4,1.1,m2); l=l[i]*r.uniform(.2,.5,m2); u=np.linspace(0,1,4)[None]; d=heading(aa[:,None]+.3*u,rad(r.uniform(-25,50,m2))[:,None]+0*u); s.thin(Q2[:,None]+u[...,None]*l[:,None,None]*d,np.full(m2,.0045),np.full(m2,.0015),3,1.)
    def plates(s,d2=.27,d3=.165):
        """side branches, twigs and the places of the needle sprays for all limbs at once"""
        r=s.r; q=[[] for _ in range(10)]
        for x in s.axes:
            L,l0,W=x['L'],x['leaf'],x['W']; t=np.arange(l0*L,L*.97,d2/x['dens']); t=np.clip(t+r.uniform(-.35,.35,len(t))*d2,0,L*.985); v=np.clip((t/L-l0)/(1-l0),0,1); g=np.where(np.arange(len(t))%2,1,-1)*r.choice([-1,1])
            keep=r.random(len(t))>.07; t,v,g=t[keep],v[keep],g[keep]; sh=1.42*(v+.10)**.50*(1.03-v)**.62; l=W*sh*r.uniform(.55,1.22,len(t))+.16; an=rad(66-34*v+r.normal(0,8,len(t)))
            m=max(1,int(L*(1-l0)*1.25*x['dens'])); t2=np.sort(r.uniform(l0*L+.1*L,L*.9,m)); v2=np.clip((t2/L-l0)/(1-l0),0,1); t=np.append(t,t2); v=np.append(v,v2); g=np.append(g,r.choice([-1,1],m)); l=np.append(l,W*r.uniform(.40,.85,m)*(1.15-.6*v2)+.2); an=np.append(an,rad(r.uniform(8,62,m))); hi=np.append(np.zeros(len(t)-m),np.ones(m))
            t=np.append(t,L*r.uniform(.72,.80)); hi=np.append(hi,0.); v=np.append(v,1.); g=np.append(g,1); l=np.append(l,L*.23+.25); an=np.append(an,0.)
            j=t/L*(len(x['P'])-1); i=np.minimum(j.astype(int),len(x['P'])-2); f=(j-i)[:,None]; p=x['P'][i]*(1-f)+x['P'][i+1]*f
            for a,b in zip(q,(p,x['a'][i],x['e'][i],g,an,l,v,np.full(len(t),x['tone']),x['R'][i],hi)): a.append(b)
        p,al,el,g,an,l,v,tn,Ra,hi=[np.concatenate(a) for a in q]; m=len(p); n=7; u=np.linspace(0,1,n)[None]; f=r.uniform(0,6.28,(m,3))
        a=al[:,None]+(g*an)[:,None]*(1-.42*u)+.16*np.sin(u*6+f[:,:1])*u; e=(rad(r.uniform(-2,20,m)+hi*r.uniform(22,42,m))+.35*el)[:,None]*(1-u)+rad(r.uniform(-13,8,m))[:,None]*u+rad(5)*np.sin(u*7+f[:,1:2]); e[an==0]=(el[an==0]*.6)[:,None]
        D=heading(a,e); P=p[:,None]+np.concatenate([np.zeros((m,1,3)),np.cumsum(D[:,:-1]*(l/(n-1))[:,None,None],1)],1); s.thin(P,np.minimum(.007+.0125*l,Ra*.9+.002),np.full(m,.0035),5)
        # twigs on the side branches, left and right, and short ones that stand up
        def twigs(d,up):
            k=np.maximum(1,np.ceil(l/d*(s.stand if up else 1.)).astype(int)); i=np.repeat(np.arange(m),k); c=np.concatenate([np.arange(x) for x in k]); w=np.clip((c+.55+r.uniform(-.3,.3,len(i)))/k[i],0,.995); j=w*(n-1); z=np.minimum(j.astype(int),n-2); f=(j-z)[:,None]; b=P[i,z]*(1-f)+P[i,z+1]*f; ga=np.where(c%2,1,-1); M=len(i)
            if up: ll=r.uniform(.05,.21,M)*(1.1-.5*w); aa=a[i,z]+r.uniform(-1.2,1.2,M); ee=rad(r.uniform(28,72,M))
            else: ll=np.clip((.13+.40*(l[i]*(1-w))**.75)*r.uniform(.6,1.2,M),.10,.70); aa=a[i,z]+ga*rad(56-20*w+r.normal(0,9,M)); ee=rad(r.uniform(-6,22,M))
            N=4; u=np.linspace(0,1,N)[None]; h=heading(aa[:,None]-(0 if up else 1)*(ga*.42)[:,None]*u,ee[:,None]*(1-.6*u) if not up else ee[:,None]+.2*u); Q=b[:,None]+np.concatenate([np.zeros((M,1,3)),np.cumsum(h[:,:-1]*(ll/(N-1))[:,None,None],1)],1); s.sprays(Q,h,ll,i,w,v,tn,up)
        twigs(d3,False); twigs(.30,True)
    def sprays(s,Q,h,ll,i,w,v,tn,up):
        r=s.r; M=len(Q); k=np.maximum(1,np.ceil(ll/.17).astype(int)); j=np.repeat(np.arange(M),k); c=np.concatenate([np.arange(x) for x in k]); t=(c+1)/k[j]*.92; q=t*3; z=np.minimum(q.astype(int),2); f=(q-z)[:,None]; p=Q[j,z]*(1-f)+Q[j,z+1]*f; d=h[j,z]; B=len(j)
        side=np.where(t<.9,np.where(c%2,1,-1)*r.uniform(.3,.8,B),r.normal(0,.12,B)); ca,sa=np.cos(side),np.sin(side); d=np.stack([d[:,0]*ca-d[:,1]*sa,d[:,0]*sa+d[:,1]*ca,d[:,2]+r.uniform(-.06,.22,B)],-1); d=unit(d); p=p-d*.07
        upv=np.stack([r.normal(0,.22,B),r.normal(0,.22,B),np.ones(B)],-1); ii=i[j]; edge=np.clip(.62*v[ii]**1.6+.42*w[j]**2+(.12 if up else 0)+r.normal(0,.12,B),0,1); s.S.append((p,d,upv,r.uniform(.78,1.22,B)*s.fine(p),edge*s.lit,tn[ii]+r.normal(0,.35,B),j+s.nt)); s.nt+=M; s.Q.append((Q,ll))
    def cover(s,p,cell,lo,hi):
        """how much foliage hangs between lo and hi metres above each spray: 1 = one closed layer"""
        g=np.floor(p[:,:2]/cell).astype(int); g-=g.min(0); key=g[:,0]*8192+g[:,1]; o=np.lexsort((-p[:,2],key)); n=np.zeros(len(p)); z=p[o,2]; k=key[o]; st=np.r_[0,np.flatnonzero(np.diff(k))+1,len(k)]
        for a,b in zip(st[:-1],st[1:]): d=-z[a:b]; n[o[a:b]]=np.searchsorted(d,d-lo)-(np.searchsorted(d,d-hi) if hi else 0)
        return n/(cell*cell*30)
    def prune(s,shade,hole):
        """light: where much foliage hangs above, little is left; the plates get lumps and holes"""
        p,d,u,c,e,t,j=[np.concatenate(x) for x in zip(*s.S)]; r=s.r; above=s.cover(p,.55,.45,0); n=lattice(p,.85,s.seed+5)*.38+lattice(p*[1,1,.6],1.9,s.seed+6)*.36+lattice(p*[1,1,.5],3.6,s.seed+9)*.26; q=p*[1,1,.25]; p=p+np.outer(.22*(lattice(q,1.45,s.seed+7)-.5)+.22*(lattice(q,3.6,s.seed+8)-.5),[0,0,1.])
        keep=r.random(len(p))<np.clip(1.12-above/shade,.10,1)*np.clip((n-hole)/.10,.04,1); s.above=above[keep]; s.sp=[x[keep] for x in (p,d,u,c,e,t)]; s.under=np.clip(.62*s.cover(s.sp[0],.30,.05,.55)+.16*s.above,0,1)
        Q,ll=[np.concatenate(x) for x in zip(*s.Q)]; g=(np.bincount(j[keep],minlength=s.nt)>0)|(r.random(s.nt)<.22); s.thin(Q[g],.0028+.0035*ll[g],np.full(g.sum(),.0016),3); return len(p)
    # -- to Blender
    def make(s,name,coll,mats,nodes,kin=.5,cones=.05,**props):
        V=np.concatenate(s.V); F=np.concatenate(s.F); p,d,u,c,e,t=s.sp; nv=len(V); ns=len(p); me=bpy.data.meshes.new(name); me.vertices.add(nv+ns); me.vertices.foreach_set('co',np.concatenate([V,p]).astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel().astype(np.int32)); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,4,dtype=np.int32)); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool)); me.update()
        def at(n,ty,wood,spr,field='value',dt=np.float32): x=me.attributes.new(n,ty,'POINT'); x.data.foreach_set(field,np.concatenate([wood,spr]).astype(dt).ravel())
        z=np.zeros; at('tub','FLOAT_VECTOR',np.concatenate(s.tub),p,'vector'); at('girth','FLOAT',np.concatenate(s.rd),z(ns)); at('dead','FLOAT',np.concatenate(s.dead),z(ns)); at('leaf','BOOLEAN',z(nv),np.ones(ns),dt=bool); q=z((nv,4)); q[:,0]=1; at('turn','QUATERNION',q,quat(d,u)); at('size','FLOAT',z(nv),c)
        kind=s.r.integers(0,NK,ns); hi=(e>.45)&(s.above<2)&(s.r.random(ns)<cones); kind[hi]=NK+s.r.integers(0,2,hi.sum()); at('kind','INT',z(nv),kind,dt=np.int32); at('edge','FLOAT',z(nv),e); at('tone','FLOAT',z(nv),np.clip(.5+.17*t,0,1)); at('kin','FLOAT',z(nv),np.full(ns,kin)); at('deep','FLOAT',z(nv),s.under)
        me.materials.append(mats['bark']); o=bpy.data.objects.new(name,me); coll.objects.link(o); o.location=(30*len(coll.objects)-120,-300,0); m=o.modifiers.new('needles','NODES'); m.node_group=nodes; m.show_viewport=False; h=p[:,2].max(); w=np.ptp(p[:,:2],axis=0)
        o['height_m']=round(float(h),1); o['width_x_m'],o['width_y_m']=[round(float(x),1) for x in w]; o['reach_m']=round(float(np.hypot(p[:,0],p[:,1]).max()),1)
        for a,b in props.items(): o[a]=b
        print(f'{name}: {h:.1f} m high, {w[0]:.1f} x {w[1]:.1f} m wide, {len(F)*2/1e3:.0f} thousand triangles of wood, {ns} sprays, {len(s.axes)} limbs',flush=True); return o

# ---------------------------------------------------------------- needles
NK=10
def spray_mesh(name,seed,mats,cone=False):
    """a twig about 0.36 m long with side shoots and tufts of needles, flat, the needles look up and outward"""
    r=np.random.default_rng(seed); V=[]; F=[]; M=[]; n=0; P=[]; X=[]
    def line(p,a,e,l,k,bend):
        u=np.linspace(0,1,k); q=np.vstack([p,p+np.cumsum(heading(a+bend*u,e+rad(8)*np.sin(u*5+a*9))[:-1]*l/(k-1),0)]); return q
    main=line(np.zeros(3),0.,rad(r.uniform(-4,6)),.34,9,r.uniform(-.25,.25)); lines=[(main,.0032)]
    for i in range(r.integers(7,10)):
        w=.12+i*.092+r.uniform(-.03,.03); j=min(w,.97)*8; z=min(int(j),7); p=main[z]*(1-j+z)+main[z+1]*(j-z); g=1 if i%2 else -1; lines.append((line(p,g*rad(r.uniform(38,62)),rad(r.uniform(-6,26)),r.uniform(.08,.17)*(1.15-.6*w),5,-g*.3),.0022))
    for q,t in lines:
        d=unit(np.gradient(q,axis=0)); s=unit(np.cross(d,[0,0,1.])); b=np.cross(s,d)
        for i in range(len(q)):
            for a in (0,2.09,4.19): V.append(q[i]+t*(math.cos(a)*s[i]+math.sin(a)*b[i]))
        for i in range(len(q)-1):
            for a in range(3): F.append((n+i*3+a,n+i*3+(a+1)%3,n+i*3+3+(a+1)%3)); F.append((n+i*3+a,n+i*3+3+(a+1)%3,n+i*3+3+a)); M+=[1,1]
        n+=3*len(q); L=np.linalg.norm(np.diff(q,axis=0),axis=1).sum(); k=int(L/.0165)+1; j=(np.arange(k)+r.uniform(.2,.8,k))/k*(len(q)-1); z=np.minimum(j.astype(int),len(q)-2); f=(j-z)[:,None]; P.append(q[z]*(1-f)+q[z+1]*f); X.append(np.stack([d[z],s[z],b[z]],1))
        P.append(q[-1:]); X.append(np.stack([d[-1:],s[-1:],b[-1:]],1))
    P=np.concatenate(P); X=np.concatenate(X); K=len(P); nn=12; g=r.uniform(-1.25,1.25,K); ax=unit(X[:,2]*np.cos(g)[:,None]+X[:,1]*np.sin(g)[:,None]+X[:,0]*r.uniform(-.1,.5,K)[:,None])
    t1=unit(np.cross(ax,[.3,.2,.9])); t2=np.cross(ax,t1); a=r.uniform(0,6.28,(K,nn)); o=rad(r.uniform(18,86,(K,nn))); nd=ax[:,None]*np.cos(o)[...,None]+(t1[:,None]*np.cos(a)[...,None]+t2[:,None]*np.sin(a)[...,None])*np.sin(o)[...,None]; ln=r.uniform(.019,.031,(K,nn,1)); sd=unit(np.cross(nd,r.normal(0,1,(K,nn,3))))*.0035
    c=P[:,None]+nd*.002; T=np.stack([c-sd,c+sd,c+nd*ln],2).reshape(-1,3); i=np.arange(0,len(T),3)[:,None]+np.arange(3)+n; V=np.vstack([V,T]); F+=i.tolist(); M+=[0]*len(i); n=len(V)
    if cone:
        for w in r.uniform(.3,.8,r.integers(1,3)):
            j=w*8; z=int(j); p=main[z]+[0,r.uniform(-.02,.02),.004]; a=np.linspace(0,2*np.pi,8,endpoint=False); zz=np.array([0,.012,.035,.06,.078,.086]); rr=np.array([.008,.021,.026,.024,.014,.002]); C=np.stack([np.cos(a)*rr[:,None],np.sin(a)*rr[:,None],np.repeat(zz[:,None],8,1)],-1).reshape(-1,3)+p; b=(np.arange(5)[:,None]*8+np.arange(8)).ravel(); e=(np.arange(5)[:,None]*8+(np.arange(8)+1)%8).ravel(); F+=np.concatenate([np.stack([b,e,e+8],-1),np.stack([b,e+8,b+8],-1)]).__add__(n).tolist(); M+=[2]*(2*len(b)); V=np.vstack([V,C]); n=len(V)
    me=bpy.data.meshes.new(name); me.from_pydata(V.tolist(),[],F); me.polygons.foreach_set('material_index',np.array(M,np.int32))
    for m in ('needle','twig','cone'): me.materials.append(mats[m])
    me.update(); return me,len(F)

def needle_nodes(coll):
    g=bpy.data.node_groups.new('CEDAR_NEEDLES','GeometryNodeTree'); g.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry'); N=g.nodes.new; L=g.links.new
    def named(n,t): x=N('GeometryNodeInputNamedAttribute'); x.data_type=t; x.inputs[0].default_value=n; return next(o for o in x.outputs if o.enabled and o.name=='Attribute')
    i=N('NodeGroupInput'); o=N('NodeGroupOutput'); sep=N('GeometryNodeSeparateGeometry'); sep.domain='POINT'; L(i.outputs[0],sep.inputs[0]); L(named('leaf','BOOLEAN'),sep.inputs[1]); c=N('GeometryNodeCollectionInfo'); c.inputs[0].default_value=coll; c.inputs[1].default_value=True; c.inputs[2].default_value=True
    p=N('GeometryNodeInstanceOnPoints'); L(sep.outputs[0],p.inputs['Points']); L(c.outputs[0],p.inputs['Instance']); p.inputs['Pick Instance'].default_value=True; L(named('kind','INT'),p.inputs['Instance Index']); L(named('turn','QUATERNION'),p.inputs['Rotation']); L(named('size','FLOAT'),p.inputs['Scale']); j=N('GeometryNodeJoinGeometry'); L(p.outputs[0],j.inputs[0]); L(sep.outputs[1],j.inputs[0]); L(j.outputs[0],o.inputs[0]); return g

# ---------------------------------------------------------------- materials
def material(name,f):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); f(t,b,t.nodes.new,t.links.new); return m
def attribute(N,name,kind='GEOMETRY'): a=N('ShaderNodeAttribute'); a.attribute_name=name; a.attribute_type=kind; return a.outputs['Fac']
def mix(N,L,f,a,b,mode='MIX'):
    x=N('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type=mode
    for s,v in ((x.inputs[0],f),(x.inputs[6],a),(x.inputs[7],b)):
        if hasattr(v,'is_output'): L(v,s)
        else: s.default_value=v if isinstance(v,(int,float)) else (*v,1)
    return x.outputs[2]
def math_(N,L,op,a,b=0.,c=0.,clamp=False):
    x=N('ShaderNodeMath'); x.operation=op; x.use_clamp=clamp
    for s,v in zip(x.inputs,(a,b,c)):
        if hasattr(v,'is_output'): L(v,s)
        else: s.default_value=v
    return x.outputs[0]
_E=lambda k,v: type(v)(os.environ.get(k,v)) if not isinstance(v,tuple) else tuple(float(x) for x in os.environ[k].replace("_"," ").split()) if k in os.environ else v
INNER=(_E('IN0',(.22,.27,.12)),_E('IN1',(.185,.26,.165))); TIP=(_E('TIP0',(.34,.38,.135)),_E('TIP1',(.28,.36,.225)))      # needles inside and at the tips: olive kin, blue-grey kin
DUSK=_E('DUSK',.32); HAZE=_E('HAZE',.04); WOOD=_E('WOOD',2.0); BRIGHT=_E('BRIGHT',1.10); THROUGH=_E('THROUGH',.20); SIEVE=_E('SIEVE',.20); NEAR=_E('NEAR',.04)
def near_air(N,L):
    """-> (1 at dawn, else 0 ; light of the morning air between the eye and this place). The group is a copy of AIR in light.py that travels with this file: light.set_hour finds every group whose name begins with AIR and sets it for the hour, nobody has to call anything"""
    g=bpy.data.node_groups.get('AIR_NEAR')
    if not g:
        sys.path.insert(0,os.path.dirname(HERE[:-1])); import light; g=light._group().copy(); g.name='AIR_NEAR'; g.interface.new_socket('Dawn',in_out='OUTPUT',socket_type='NodeSocketFloat'); x=g.nodes.new('ShaderNodeSeparateXYZ'); g.links.new(g.nodes['WHICH'].outputs[0],x.inputs[0]); g.links.new(x.outputs[0],next(n for n in g.nodes if n.type=='GROUP_OUTPUT').inputs['Dawn'])
    n=N('ShaderNodeGroup'); n.node_tree=g; n.inputs[0].default_value=(1,1,1,1); return n.outputs['Dawn'],n.outputs['Glow']
def veil(t,N,L,surface,share):
    """puts the shine of the morning air over a finished surface"""
    dawn,glow=near_air(N,L); e=N('ShaderNodeEmission'); L(glow,e.inputs[0]); L(math_(N,L,'MULTIPLY',dawn,share),e.inputs[1]); a=N('ShaderNodeAddShader'); L(surface,a.inputs[0]); L(e.outputs[0],a.inputs[1]); L(a.outputs[0],next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL').inputs[0])
def materials():
    def needle(t,b,N,L):
        """blue-green inside, olive to grey-blue at the lit tips; how much is lit comes from the light alone, not from the colour"""
        e=attribute(N,'edge','INSTANCER'); q=attribute(N,'tone','INSTANCER'); kin=attribute(N,'kin','INSTANCER'); i=N('ShaderNodeObjectInfo').outputs['Random']
        c=mix(N,L,math_(N,L,'MULTIPLY_ADD',e,1.05,-.10,True),mix(N,L,kin,INNER[0],INNER[1]),mix(N,L,kin,TIP[0],TIP[1])); c=mix(N,L,math_(N,L,'MULTIPLY_ADD',q,.9,-.2,True),c,mix(N,L,.55,c,(.150,.170,.055))); h=N('ShaderNodeHueSaturation'); L(math_(N,L,'MULTIPLY',math_(N,L,'MULTIPLY_ADD',i,.5,BRIGHT-.25),math_(N,L,'MULTIPLY_ADD',near_air(N,L)[0],-DUSK,1.)),h.inputs['Value']); L(c,h.inputs['Color']); c=h.outputs[0]
        L(c,b.inputs['Base Color']); b.inputs['Roughness'].default_value=.46; b.inputs['Specular IOR Level'].default_value=.42; tr=N('ShaderNodeBsdfTranslucent'); L(mix(N,L,.5,c,(.26,.34,.07)),tr.inputs[0]); x=N('ShaderNodeMixShader'); x.inputs[0].default_value=THROUGH; L(b.outputs[0],x.inputs[1]); L(tr.outputs[0],x.inputs[2])
        # a real tuft has gaps between needles of one millimetre, mine are fewer and broader: so a share of the light passes, the eye still sees all of them
        g=N('ShaderNodeBsdfTransparent'); y=N('ShaderNodeMixShader'); lp=N('ShaderNodeLightPath').outputs; L(math_(N,L,'MULTIPLY',math_(N,L,'SUBTRACT',1.,lp['Is Camera Ray']),math_(N,L,'MAXIMUM',SIEVE,math_(N,L,'MULTIPLY_ADD',lp['Ray Length'],-1/NEAR,2.,True))),y.inputs[0]); L(x.outputs[0],y.inputs[1]); L(g.outputs[0],y.inputs[2]); veil(t,N,L,y.outputs[0],HAZE)
    def bark(t,b,N,L):
        a=N('ShaderNodeAttribute'); a.attribute_name='tub'; at=a.outputs['Vector']; g=attribute(N,'girth')
        def noise(v,scale,detail=3.,rough=.55): n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough; L(v,n.inputs['Vector']); return n
        w=noise(at,2.6,4); ad=N('ShaderNodeVectorMath'); ad.operation='MULTIPLY_ADD'; L(w.outputs['Color'],ad.inputs[0]); ad.inputs[1].default_value=(.15,.15,.62); L(at,ad.inputs[2]); m=N('ShaderNodeVectorMath'); m.operation='MULTIPLY'; m.inputs[1].default_value=(1,1,.30); L(ad.outputs[0],m.inputs[0])
        v=N('ShaderNodeTexVoronoi'); v.feature='DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value=13.5; L(m.outputs[0],v.inputs['Vector']); c1=N('ShaderNodeTexVoronoi'); c1.inputs['Scale'].default_value=13.5; L(m.outputs[0],c1.inputs['Vector']); sx=N('ShaderNodeSeparateColor'); L(c1.outputs['Color'],sx.inputs[0]); f=noise(at,21,5,.65)
        q=lambda *c: tuple(x*WOOD for x in c)
        crack=math_(N,L,'MULTIPLY_ADD',v.outputs[0],4.2,.26,True); plate=mix(N,L,sx.outputs[0],q(.18,.16,.14),q(.34,.305,.265)); plate=mix(N,L,math_(N,L,'MULTIPLY_ADD',f.outputs[0],1.8,-.45,True),q(.066,.053,.044),plate); c=mix(N,L,crack,q(.050,.042,.035),plate); c=mix(N,L,math_(N,L,'MULTIPLY_ADD',noise(at,.9,3).outputs[0],2.2,-1.05,True),c,mix(N,L,crack,q(.044,.044,.037),q(.297,.286,.246)))
        c=mix(N,L,math_(N,L,'MULTIPLY_ADD',g,-14.,1.25,True),c,mix(N,L,f.outputs[0],q(.062,.048,.037),q(.242,.189,.145))); c=mix(N,L,attribute(N,'dead'),c,mix(N,L,f.outputs[0],(.13,.12,.108),(.46,.44,.41))); c=mix(N,L,math_(N,L,'MULTIPLY',near_air(N,L)[0],DUSK),c,(0,0,0)); veil(t,N,L,b.outputs[0],HAZE); L(c,b.inputs['Base Color']); b.inputs['Roughness'].default_value=.92; b.inputs['Specular IOR Level'].default_value=.2
        h=math_(N,L,'MULTIPLY_ADD',crack,.75,math_(N,L,'MULTIPLY',f.outputs[0],.35)); u=N('ShaderNodeBump'); u.inputs['Strength'].default_value=1.; u.inputs['Distance'].default_value=.05; L(h,u.inputs['Height']); L(u.outputs[0],b.inputs['Normal'])
    def flat(c,ro): return lambda t,b,N,L:(setattr(b.inputs['Base Color'],'default_value',(*c,1)),setattr(b.inputs['Roughness'],'default_value',ro))
    return dict(needle=material('CEDAR_NEEDLE',needle),bark=material('CEDAR_BARK',bark),twig=material('CEDAR_TWIG',flat((.075,.052,.034),.85)),cone=material('CEDAR_CONE',flat((.165,.120,.082),.8)))

# ---------------------------------------------------------------- the seven trees
GA=2.39996
def crown(s,stem,z0,z1,dz,prof,H,az0=0.,out=None,spread=1.,jitter=.25,vary=(.78,1.13),**k):
    """limbs around a stem from height z0 to z1, every dz metres, in a spiral, so long that they reach the outline prof(height share)->radius; out=(x,y,weight): limbs grow away from this side"""
    P,R=stem; r=s.r; z=z0; a=az0
    while z<z1:
        i=int(np.clip(np.searchsorted(P[:,2],z),1,len(P)-1)); p=P[i]; a+=GA+r.normal(0,jitter); aa=a; w=1.
        if out is not None:
            o=math.atan2(p[1]-out[1],p[0]-out[0]); d=(a-o+math.pi)%(2*math.pi)-math.pi; aa=o+d*out[2]; w=1 if abs(d*out[2])<1.7 else .55
        v=z/H; rr=np.interp(v,prof[0],prof[1])*spread*w*r.uniform(*vary); q=p[:2]; L=max(.5,rr-(q[0]*math.cos(aa)+q[1]*math.sin(aa))); kk=dict(k); e=kk.pop('e0',(30,55)); f=kk.pop('e1',(-6,3)); low=np.clip(1-(z-z0)/(z1-z0),0,1); s.limb(p,aa,L*1.08,e0=e[0]*low+e[1]*(1-low)+r.normal(0,5),e1=f[0]*low+f[1]*(1-low)+r.normal(0,2.5),r0=min(.62*R[i],.019*L+.014),**kk); z+=dz*r.uniform(.6,1.4)
def top(s,stem,n,L,e0=48,e1=2,**k):
    """the flat top of an old cedar: limbs that spread from the end of a stem like the ribs of an umbrella"""
    P,R=stem; r=s.r; a=r.uniform(0,6.28)
    for i in range(n): a+=6.283/n*r.uniform(.75,1.25); j=-1-int(r.integers(0,4)); s.limb(P[j],a,L*r.uniform(.7,1.2),e0=e0+r.normal(0,8),e1=e1+r.normal(0,3),r0=max(.03,R[j]*.75),**k)
def stem(s,c,rr,n=40,k=16,sway=.10,**q):
    """a trunk or main stem through the points c with the radii rr"""
    P=spline(c,n); u=np.linspace(0,1,n); R=np.interp(u,np.linspace(0,1,len(rr)),rr); w=np.zeros((9,3)); w[1:-1,:2]=s.r.normal(0,sway*rr[len(rr)//2],(7,2)); P+=spline(w,n); s.thick(P,R,k=k,level=.45,**q); return P,R

def young(seed=11,H=9.,wide=1.,bend=.05):
    """about 40 years: a cone with a long thin leader; limbs in loose whorls, straight, rising near the top and level below, needles from the trunk outward in thin blades, small and few at the top"""
    s=Tree(seed); r=s.r; st=stem(s,[(0,0,-.6),(0,0,0),(.6*bend,.02,H*.30),(-.5*bend,.5*bend,H*.62),(.25*bend,.1*bend,H*.88),(.3*bend,.1*bend,H),(.26*bend,.12*bend,H+.75)],[.23,.19,.135,.075,.028,.011,.004],n=70,k=12,flute=.05,flare=.35); P,R=st; z=.5; a=r.uniform(0,6.28); s.fine=lambda p:np.interp(H-p[:,2],[-.7,0,.5,1.6,3.2],[.20,.30,.42,.66,.86]); s.lit=.72; s.stand=.35
    while z<H-.12:
        d=H-z; u=1-d/H; n=r.integers(3,6) if d>1.4 else r.integers(2,4); base=wide*.56*min(d,5.6)**.90*(1-.045*max(0,d-5.6))
        for q in range(n):
            a+=6.283/n+r.normal(0,.28); L=base*(r.uniform(.50,1.0) if r.random()>.16 else r.uniform(1.0,1.25))+.03; zz=z+r.uniform(-.13,.13)*min(1.,d); i=int(np.clip(np.searchsorted(P[:,2],zz),1,len(P)-1)); hi=np.interp(u,[0,.45,.80,1],[2,12,30,48]); s.limb(P[i],a,L,e0=hi+r.normal(0,6),e1=hi*.5-5+r.normal(0,5),r0=min(.55*R[i],.012*L+.005),W=(.19+.05*(d>4.5))*L+.05,leaf=.04,fork=.16+.2*(d>4.5),k=5,wander=.06,dens=1.1,pw=1.2)
        z+=np.interp(d,[0,1.2,4,9],[.17,.27,.36,.33])*r.uniform(.7,1.3)
    s.limb(P[int(np.searchsorted(P[:,2],H-.05))],a,.68,e0=88,e1=89,r0=.007,W=.015,leaf=.02,fork=0,k=5,dens=.9,wander=.01); s.plates(d2=.17,d3=.13); s.prune(20.,.10); return s
def young_b():
    """about 35 years, grown up in the wind: looser, a little bent"""
    return young(seed=18,H=8.6,wide=1.10,bend=.35)
def grown(seed=23):
    """about 90 years: a broad dome over a cone, two leaders, the lower tiers sweep far out and hang a little"""
    s=Tree(seed); H=14.; a=stem(s,[(0,0,-.9),(0,0,0),(.1,.05,3),(.0,.2,6),(.25,.25,9),(.2,.35,12.1)],[.50,.44,.34,.25,.15,.045],k=18,flute=.08,flare=.5,lump=.03); b=stem(s,[a[0][16],a[0][16]+[-.5,-.1,1.4],a[0][16]+[-.95,-.35,3.6],a[0][16]+[-1.2,-.4,5.6]],[.17,.15,.10,.04],n=22,k=12,flute=.06)
    pr=([0,.1,.25,.45,.65,.82,.93,1],[4.0,5.4,6.0,5.3,4.3,3.2,2.1,1.0]); crown(s,a,3.2,11.4,.19,pr,H,e0=(12,52),e1=(-14,4),leaf=.20,fork=.65,jitter=.4); crown(s,b,8.0,12.0,.32,pr,H,out=(0,.2,.55),e0=(35,50),e1=(-4,2),leaf=.18); top(s,a,7,2.3,leaf=.10); top(s,b,6,1.9,leaf=.10)
    s.plates(d2=.25); s.prune(7.5,.27); return s
def grown_b(seed=29):
    """about 80 years: one leader, open level tiers, the top already begins to spread"""
    s=Tree(seed); H=12.; a=stem(s,[(0,0,-.9),(0,0,0),(-.1,.05,2.6),(.15,.1,5.4),(-.05,.0,8.2),(.15,.1,10.6)],[.44,.38,.30,.21,.12,.04],k=18,flute=.08,flare=.5,lump=.03)
    pr=([0,.12,.28,.45,.62,.80,.92,1],[4.2,5.3,5.5,4.9,4.2,3.5,2.7,1.8]); crown(s,a,1.9,9.9,.25,pr,H,az0=1.1,e0=(16,50),e1=(-11,3),leaf=.24,fork=.7,jitter=.45,wander=.2); top(s,a,8,2.9,e0=42,leaf=.16,fork=.7)
    s.plates(d2=.25); s.prune(7.,.30); return s
def tall(seed=37):
    """about 160 years, the cedar of the flag: a clear trunk, separate level plates with sky between them, a flat top"""
    s=Tree(seed); H=19.; a=stem(s,[(0,0,-1),(0,0,0),(.15,.05,3.2),(.45,.0,6.6),(.05,.15,10.5),(.45,.1,14.0),(.2,.2,16.2)],[.80,.68,.55,.46,.33,.20,.08],n=56,k=22,flute=.09,flare=.55,lump=.04); i=int(np.searchsorted(a[0][:,2],6.4)); p=a[0][i]; b=stem(s,[p,p+[.85,.25,1.7],p+[1.55,.4,4.4],p+[1.85,.3,7.2],p+[2.5,.4,8.8]],[.32,.29,.22,.14,.06],n=30,k=14,flute=.07)
    pr=([0,.15,.22,.35,.50,.65,.80,.92,1],[8.5,10.4,11.2,10.2,8.8,7.4,6.2,5.0,3.6]); crown(s,a,3.0,14.2,.35,pr,H,az0=.6,out=(.9,.1,.94),vary=(.74,1.10),e0=(16,50),e1=(-7,2),leaf=.32,fork=.85,wander=.20); crown(s,b,9.6,14.4,.5,pr,H,az0=2.,out=(-.4,0,.55),e0=(30,46),e1=(-4,1),leaf=.28,fork=.75,wander=.22); top(s,a,8,4.3,e0=36,e1=0,leaf=.22,fork=.85); top(s,b,7,3.7,e0=34,e1=0,leaf=.22,fork=.85)
    s.limb(a[0][int(np.searchsorted(a[0][:,2],2.4))],2.5,2.8,e0=20,e1=-12,r0=.09,dead=True,fork=1.); s.plates(d2=.25); s.prune(7.5,.32); return s
def old(seed=53):
    """about 400 years: a huge short trunk that divides low into five stems, wider than high, flat tiers"""
    s=Tree(seed); H=16.; r=s.r; a=stem(s,[(0,0,-1.2),(0,0,0),(.05,0,1.5),(.1,.05,3.0)],[1.25,1.10,1.02,1.02],n=34,k=40,flute=.12,flare=.42,lump=.08,sway=.03); S=[]
    for j,(az,out,h,q) in enumerate([(0.3,3.1,14.6,.50),(1.7,2.5,15.0,.44),(2.75,3.6,13.4,.46),(3.9,2.4,14.9,.46),(5.3,3.3,13.8,.48),(5.9,.5,15.3,.42)]):
        d=np.array([math.cos(az),math.sin(az),0]); S.append(stem(s,[a[0][17]+d*.12,[0.05,.02,2.3]+d*.50,[.1,.05,3.5]+d*(.55+.22*out),a[0][-1]*[1,1,0]+d*out*.70+[0,0,h*.46],d*out*.92+[0,0,h*.70],d*out+[0,0,h*.92]],[q*1.1,q*1.15,q*1.0,q*.74,q*.46,q*.17],n=40,k=16,flute=.09,lump=.05))
    pr=([0,.12,.22,.38,.55,.72,.86,.95,1],[7,9.0,10.2,11.0,10.6,9.4,7.6,5.8,4.])
    for j,t in enumerate(S): crown(s,t,3.0+.35*(j%3),12.9,.85,pr,H,az0=j*1.1,out=(0,0,.42 if j<5 else 1.),e0=(22,46),e1=(-8,1),leaf=.32,fork=.75,wander=.24); top(s,t,6,3.3,e0=40,leaf=.22,fork=.7)
    s.limb(S[2][0][9],2.2,4.6,e0=24,e1=-6,r0=.13,dead=True,fork=1.); s.plates(d2=.29); s.prune(5.5,.34); return s
def veteran(seed=71):
    """about 700 years: three tall stems from one foot, bent by the wind to one side, few large plates, a dead crown spire"""
    s=Tree(seed); H=22.; a=stem(s,[(0,0,-1.2),(0,0,0),(.1,.0,2.4),(.5,.1,6),(.9,.0,10.5),(1.7,.1,15.),(2.3,.0,18.2),(2.6,.1,19.4)],[1.15,.96,.82,.58,.43,.28,.15,.07],n=60,k=30,flute=.12,flare=.55,lump=.07); f=a[0][10]
    b=stem(s,[f+[-.3,.2,0],f+[-1.0,.5,2.2],f+[-1.5,.7,6.0],f+[-1.2,.9,10.2],f+[-.6,1.0,13.0]],[.50,.44,.32,.20,.08],n=36,k=18,flute=.1,lump=.05); c=stem(s,[f+[.5,-.3,.4],f+[1.7,-.8,2.6],f+[2.9,-1.1,6.2],f+[4.0,-1.2,9.6],f+[4.7,-1.2,11.4]],[.40,.36,.26,.16,.06],n=34,k=16,flute=.1,lump=.05)
    pr=([0,.15,.3,.45,.6,.75,.88,1],[7.5,10.2,11.0,9.6,8.0,8.0,8.6,6.5])
    crown(s,a,5.0,17.8,.55,pr,H,az0=.2,out=(-.6,0,.70),e0=(20,46),e1=(-10,2),leaf=.32,fork=.85,wander=.26); crown(s,b,4.4,14.2,.60,pr,H,az0=1.3,out=(1.,0,.55),spread=.88,e0=(24,46),e1=(-9,1),leaf=.30,fork=.75,wander=.26); crown(s,c,4.4,12.4,.65,pr,H,az0=2.,out=(-.5,0,.45),e0=(20,42),e1=(-9,0),leaf=.30,fork=.75,wander=.26); top(s,a,9,6.0,e0=38,leaf=.24,fork=.95); top(s,b,6,3.6,e0=42,leaf=.2,fork=.8); top(s,c,6,3.4,e0=38,leaf=.2,fork=.8)
    s.limb(b[0][-8],2.8,2.6,e0=78,e1=55,r0=.09,dead=True,fork=1.,wander=.4); s.limb(a[0][14],3.5,4.8,e0=18,e1=-10,r0=.15,dead=True,fork=1.); s.plates(d2=.26); s.prune(6.,.34); return s
#          how it grows, how blue its green is (0..1), share of the outer sprays with cones
TREES=dict(CEDAR_1_YOUNG=(young,.60,0),CEDAR_2_YOUNG=(young_b,.15,0),CEDAR_3_GROWN=(grown,.05,.03),CEDAR_4_GROWN=(grown_b,.85,.03),CEDAR_5_TALL=(tall,.50,.05),CEDAR_6_OLD=(old,.95,.05),CEDAR_7_VETERAN=(veteran,.20,.05))

def build(only=None):
    """makes the collections CEDARS and CEDAR_SPRAYS in the open file"""
    t=time.time(); mats=materials(); sp=bpy.data.collections.new('CEDAR_SPRAYS'); tri=0
    for i in range(NK+2): me,k=spray_mesh(f'cedar_spray_{i:02d}',100+i,mats,i>=NK); sp.objects.link(bpy.data.objects.new(f'cedar_spray_{i:02d}',me)); tri+=k
    print(f'{NK+2} sprays, {tri} triangles together, {time.time()-t:.1f} s',flush=True); nodes=needle_nodes(sp); c=bpy.data.collections.new('CEDARS'); bpy.context.scene.collection.children.link(c); out={}
    for n,(f,kin,cones) in TREES.items():
        if only and not any(x in n for x in only): continue
        out[n]=f().make(n,c,mats,nodes,kin,cones,about=f.__doc__.strip()); print(f'  {time.time()-t:.1f} s',flush=True)
    return out
if __name__=='__main__' and '--look' not in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True); build(); bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=HERE+'cedar.blend',compress=True); print('saved',os.path.getsize(HERE+'cedar.blend')//1024,'KB')
