"""shape.py : the form of the near hillside and of the way to the chapel. numpy only, no Blender.
Frame of D/terrain/frame.py: the eye is the origin, +Y = where one looks, +X right, +Z up, metres.
Second round: beds of limestone of different thickness that lie nearly level and run up to the way and to the edge of the gorge, old field walls over the whole right side, a way with sharp unequal corners that is carried by walls under its outer side."""
import numpy as np, math

X0,X1,Y0,Y1=-72.,112.,82.,214.          # the finely made ground
CHAPEL=(28.,177.,-3.); DOOR=(26.55,173.95)      # sill of the door: chapel.py has it 1.45 m left of the middle

# ------------------------------------------------------------------ small tools
def gauss1(a,sig):
    """smooth along the last axis, sig in samples"""
    if sig<.3: return a
    r=int(sig*3.5)+1; k=np.exp(-.5*(np.arange(-r,r+1)/sig)**2); k/=k.sum(); p=np.concatenate([np.repeat(a[...,:1],r,-1),a,np.repeat(a[...,-1:],r,-1)],-1)
    if p.ndim==1: return np.convolve(p,k,'valid')
    n=p.shape[-1]; m=1<<int(math.ceil(math.log2(n+len(k)))); return np.fft.irfft(np.fft.rfft(p,m,-1)*np.fft.rfft(k,m),m,-1)[...,2*r:2*r+a.shape[-1]]
def blur(a,sig): return gauss1(gauss1(a,sig).T,sig).T
def sstep(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def line(xs,pts,sig):
    """a soft line through points (x,value), evaluated at the even spaced xs"""
    p=np.array(pts,float); return gauss1(np.interp(xs,p[:,0],p[:,1]),sig/(xs[1]-xs[0]))
def field(shape,dx,lam0,lam1,beta,seed):
    """random relief: only waves between lam0 and lam1 metres, strength falls with the wave number ^ -beta; mean 0, spread 1"""
    h,w=shape; r=np.random.default_rng(seed); H=1<<int(math.ceil(math.log2(h*1.15))); W=1<<int(math.ceil(math.log2(w*1.15)))
    fy=np.fft.fftfreq(H,dx)[:,None]; fx=np.fft.rfftfreq(W,dx)[None]; f=np.hypot(fx,fy); f[0,0]=1
    a=f**-beta*np.exp(-(f*lam0)**4*.5)*(1-np.exp(-(f*lam1)**4*.5)); a[0,0]=0
    # the same random numbers for every step width: made in the wave domain
    n=np.exp(2j*np.pi*r.random((H,W//2+1)))*np.sqrt(-np.log(r.random((H,W//2+1))+1e-12))
    s=np.fft.irfft2(n*a,(H,W))[:h,:w]; return (s-s.mean())/s.std()
def wander(n,ds,lam0,lam1,seed):
    """the same along a line of n points"""
    x=field((4,max(8,n)),ds,lam0,lam1,1.2,seed)[0][:n]; return (x-x.mean())/x.std()
def runs(L,ds,on,off,seed,first=0.):
    """a line that is 1 in stretches of on metres (from, to) and 0 in stretches of off metres"""
    r=np.random.default_rng(seed); a=np.zeros(int(L/ds)+2); s=first; k=0
    while s<L: l=r.uniform(*(on if k else off)); a[int(s/ds):int((s+l)/ds)]=k; s+=l; k=1-k
    return a

class Grid:
    """even grid over the hillside; read(A,x,y) reads a field A at any point"""
    def __init__(s,dx):
        s.dx=dx; s.xs=np.arange(X0,X1+dx/2,dx); s.ys=np.arange(Y0,Y1+dx/2,dx); s.X,s.Y=np.meshgrid(s.xs,s.ys); s.shape=s.X.shape
    def read(s,A,x,y):
        u=np.clip((np.asarray(x,float)-X0)/s.dx,0,s.shape[1]-1.001); v=np.clip((np.asarray(y,float)-Y0)/s.dx,0,s.shape[0]-1.001); i=u.astype(int); j=v.astype(int); u=u-i; v=v-j
        return (A[j,i]*(1-u)+A[j,i+1]*u)*(1-v)+(A[j+1,i]*(1-u)+A[j+1,i+1]*u)*v
def even(P,ds):
    """points of a line at even distances (measured in the plan), and the way along it"""
    s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(P,axis=0).T[:2]))]); n=max(1,int(round(s[-1]/ds))); q=np.linspace(0,s[-1],n+1); return np.stack([np.interp(q,s,P[:,k]) for k in range(P.shape[1])],1),q
def sides(P):
    t=np.gradient(P[:,:2],axis=0); t/=np.hypot(*t.T)[:,None]+1e-12; return t,np.stack([-t[:,1],t[:,0]],1)     # direction, normal to the left
def near(g,P,R):
    """for every cell of the grid nearer than R to the line P: distance, offset to the left (+), number of the nearest point"""
    D=np.full(g.shape,1e9); I=np.full(g.shape,-1,int); r=int(R/g.dx)+1; h,w=g.shape
    for i,(x,y) in enumerate(P[:,:2]):
        a=int((x-X0)/g.dx); b=int((y-Y0)/g.dx); a0,a1,b0,b1=max(0,a-r),min(w,a+r+1),max(0,b-r),min(h,b+r+1)
        if a0>=a1 or b0>=b1: continue
        d=(g.X[b0:b1,a0:a1]-x)**2+(g.Y[b0:b1,a0:a1]-y)**2; m=d<D[b0:b1,a0:a1]; D[b0:b1,a0:a1][m]=d[m]; I[b0:b1,a0:a1][m]=i
    D=np.sqrt(D); D[D>R]=1e9; I[D>R]=-1; _,n=sides(P); U=np.zeros(g.shape); k=I>=0; j=I[k]; U[k]=(g.X[k]-P[j,0])*n[j,0]+(g.Y[k]-P[j,1])*n[j,1]; return D,U,I
def fillet(P,R,step=.05):
    """the line through the points P (plan, then anything) with corners rounded to the radius R[i]"""
    P=np.asarray(P,float); out=[P[0]]
    for i in range(1,len(P)-1):
        a,b,c=P[i-1,:2],P[i,:2],P[i+1,:2]; u=b-a; v=c-b; lu,lv=np.hypot(*u),np.hypot(*v); u=u/lu; v=v/lv; phi=math.acos(np.clip(u@v,-1,1))
        if phi<.02: out.append(P[i]); continue
        t=min(R[i]*math.tan(phi/2),.49*lu,.49*lv); r=t/math.tan(phi/2); m=(v-u)/np.hypot(*(v-u)); o=b+m*r/math.cos(phi/2); p=b-u*t; q=b+v*t; a0=math.atan2(*(p-o)[::-1]); turn=1 if u[0]*v[1]-u[1]*v[0]>0 else -1; n=max(3,int(r*phi/step))
        for k in range(n+1): f=k/n; w=a0+turn*phi*f; e=(P[i,2:]+(P[i-1,2:]-P[i,2:])*t/lu)*(1-f)**2+2*f*(1-f)*P[i,2:]+(P[i,2:]+(P[i+1,2:]-P[i,2:])*t/lv)*f*f; out.append(np.r_[o+r*np.array((math.cos(w),math.sin(w))),e])
    return np.vstack(out+[P[-1]])

# ------------------------------------------------------------------ the big form
# the edge of the shoulder as one sees it: x, y, z from the left (falls into the gorge) over the chapel to the right
CREST=[(-72,96,-52),(-50,112,-37),(-40,124,-29),(-30,138,-22),(-20,151,-15.6),(-10,162,-10.6),(0,169,-7.4),(9,171,-5.7),(17,171.2,-4.6),(28,171,-4.15),(37,171.4,-3.5),(44,173,-2.4),(52,176,-.8),(62,180,1.6),(75,184,4.6),(90,188,8),(112,192,12)]
FLAT=[(-72,1),(-12,1.5),(2,5),(10,17),(17,23),(26,27),(37,16),(46,7),(60,4),(112,4)]       # how deep the top is before it falls behind
STEEP=[(-72,.62),(-30,.52),(-10,.475),(10,.455),(28,.45),(45,.43),(70,.40),(112,.38)]
def base(g,seed=3):
    """ground without way, walls and beds. d: how far in front of the edge"""
    xs=g.xs; yc=line(xs,[(a,b) for a,b,c in CREST],3.)[None]; zc=line(xs,[(a,c) for a,b,c in CREST],3.)[None]; fl=line(xs,FLAT,3.)[None]; m=line(xs,STEEP,4.)[None]
    d=np.maximum(0,yc-g.Y); f=m*(np.sqrt(d*d+16)-4)
    b=np.maximum(0,g.Y-yc-fl); left=sstep(12,-12,g.X); back=(.55+.6*left)*(np.sqrt(b*b+9)-3)
    z=zc-f-back; s=g.shape; away=sstep(.3,4,d)
    hx=36+.10*(170-g.Y); z-=.9*np.exp(-((g.X-hx)/7.5)**2)*sstep(5,24,d)           # a shallow hollow to the right of the way
    rx=53+.05*(170-g.Y); z+=1.9*np.exp(-((g.X-rx)/8)**2)*sstep(3,20,d)            # and a rib beyond it: relief for the light
    lx=-15-.35*(150-g.Y); z+=1.3*np.exp(-((g.X-lx)/5)**2)*sstep(2,12,d)
    z+=away*(.72*field(s,g.dx,11,40,1.6,seed)+.24*field(s,g.dx,4,14,1.4,seed+1))+.05*field(s,g.dx,1.6,5,1.2,seed+2)*sstep(0,3,d+b)
    return z,d

# ------------------------------------------------------------------ the beds of limestone
FRONT=.90       # share of a step that is walked over; the rest is the front
def beds(seed=11,lo=-64.,hi=18.):
    """heights of the joints between the beds: two or three hard beds on each other, then a soft one that lies under grass"""
    r=np.random.default_rng(seed); e=[lo]; k=[]
    while e[-1]<hi:
        for _ in range(int(r.integers(2,5))): e.append(e[-1]+r.uniform(1.0,1.9)); k.append(1.)
        for _ in range(int(r.integers(1,3))): e.append(e[-1]+r.uniform(1.7,2.6)); k.append(0.)
    return np.array(e),np.array(k+[1.])
def strata(g,Z,seed=3):
    """number of the bed and place in it (0 foot .. 1 top) for every cell"""
    e,k=beds(); q=Z+.30*field(g.shape,g.dx,9,30,1.3,seed+7)+.10*field(g.shape,g.dx,1.6,6,1.1,seed+8)+.022*g.X; i=np.clip(np.searchsorted(e,q)-1,0,len(e)-2); T=e[i+1]-e[i]; return i,(q-e[i])/T,T,k[i]

# ------------------------------------------------------------------ the way: x, height of the way, how much it is filled up over the slope, radius of the corner. The place across the slope follows from the ground
WAY=[(-13.4,-37.8,.0,4.),(-8.9,-33.9,.1,5.),(-1.9,-31.3,.0,6.),(7.0,-30.05,.45,6.),(16.4,-27.35,1.00,3.),
     (21.9,-26.15,1.30,1.7),(17.2,-24.95,.35,2.6),
     (10.6,-24.05,.0,6.),(2.2,-21.95,.35,6.),(-5.6,-21.15,.45,5.),
     (-12.3,-20.05,1.15,2.2),(-13.2,-18.75,.75,2.2),
     (-6.6,-18.0,.10,6.),(2.4,-16.95,.55,6.),(9.4,-14.85,.75,4.),
     (14.9,-13.75,1.25,2.0),(14.3,-12.75,.70,1.7),
     (7.4,-11.75,.0,5.),(1.4,-10.0,.25,4.),
     (-4.2,-9.15,.80,1.4),(.6,-8.35,.25,3.),
     (7.6,-7.55,.0,6.),(13.8,-6.45,.45,6.),(19.6,-5.75,.10,5.),(22.9,-5.15,.05,3.)]
STAIR=[(25.6,168.15,-4.6),(26.48,169.45,-4.25),(DOOR[0],171.8,-3.02),(DOOR[0],DOOR[1],-3.0)]
class Way: pass
def way(g,Z,ds=.1):
    S=blur(Z,1.6/g.dx); pts=[]; R=[]
    for x,z,f,r in WAY:
        ys=np.arange(Y0,172,.1); c=np.maximum.accumulate(g.read(S,np.full(len(ys),x),ys)); pts.append((x,float(np.interp(z-f,c+np.arange(len(c))*1e-7,ys)),z,f)); R.append(r)
    P=fillet(np.array(pts+[(a,b,c,0.) for a,b,c in STAIR]),R+[2.,1.2,1.,1.]); P,s=even(P,ds); w=Way(); L=s[-1]; n=len(s)
    # nobody lays a way with a ruler: it sways a little on the long legs
    t,nn=sides(P); a=np.unwrap(np.arctan2(t[:,1],t[:,0])); turn=gauss1(np.abs(np.gradient(a,s)),1.2/ds); sway=.17*wander(n,ds,3.,11.,5)*sstep(.22,.05,turn)*sstep(L-7,L-13,s); P[:,:2]+=nn*sway[:,None]; P[:,2]+=.07*wander(n,ds,3.,9.,6)*sstep(L-7,L-13,s)
    z=gauss1(np.maximum.accumulate(P[:,2]),1.1/ds); k=sstep(L-9,L-6,s); z=np.maximum.accumulate(z*(1-k)+P[:,2]*k)
    w.P=np.column_stack([P[:,:2],z]); w.s=s; w.ds=ds; w.fill=gauss1(np.maximum(0,P[:,3]),.6/ds); w.t,w.n=sides(w.P); w.grade=gauss1(np.gradient(z,s),8)
    a=np.unwrap(np.arctan2(w.t[:,1],w.t[:,0])); w.bend=gauss1(np.gradient(a,s),1.0/ds); w.turn=np.abs(w.bend)          # 1/radius
    half=.90*(1+.25*np.clip(wander(n,ds,5.,14.,7),-1.5,1.6))+.34*sstep(.10,.34,w.turn); half=gauss1(np.where(s>L-6.5,1.02,half),.8/ds)
    G=np.gradient(S,g.dx); w.cross=gauss1(g.read(G[1],*w.P.T[:2])*w.n[:,0]+g.read(G[0],*w.P.T[:2])*w.n[:,1],1/ds)           # how the hill rises across the way, to the left
    w.tilt=np.clip(.40*w.cross,-.2,.2)*(1-k); w.stair0=L-(DOOR[1]-169.5)-.1; w.stair1=L-(DOOR[1]-171.8); w.cp=np.array(pts)
    # the outer side: where the hill falls away, in the corners always outside. +1 left, -1 right
    w.out=np.where(gauss1(np.where(w.turn>.16,-np.sign(w.bend)*1.6,np.where(w.cross>0,-1.,1.)),.5/ds)>0,1,-1)
    # three places where a ledge stands into the way from above
    bite=np.zeros(n)
    for q,b,l in BITES: bite+=b*np.exp(-np.abs((s-q*L)/l)**2.6)
    e=.10*wander(n,ds,.7,2.6,8); e2=.10*wander(n,ds,.7,2.6,9)          # the edge itself is not a line either
    w.half=half; up=half+e-bite; lo=half+e2; q=sstep(L-6.5,L-7.5,s); up=up*q+half*(1-q); lo=lo*q+half*(1-q); w.left=np.where(w.out>0,lo,up); w.right=np.where(w.out>0,up,lo); w.left=gauss1(w.left,.15/ds); w.right=gauss1(w.right,.15/ds); w.bite=bite
    # a third of the way has no carrying wall, only a grassy edge
    w.wall=(gauss1(np.interp(s,np.arange(0,L+2,.5),runs(L+2,.5,(7.,15.),(3.5,8.),4)[:len(np.arange(0,L+2,.5))]),1./ds)>.5)|(w.fill>.42)
    return w
BITES=[(.205,.42,1.3),(.455,.48,1.7),(.700,.36,1.2)]      # where along the way (0..1), how far in, half length

def steps(w,climb=.115,H=.14,start=.205):
    """height of the way with steps: mule steps in the bends (long treads that climb themselves, low risers), a real stair before the chapel. Gives the height and the edges (place, height below, height above)"""
    s,z=w.s,w.P[:,2]; e=[]; out=z.copy(); stair=(s>w.stair0)&(s<w.stair1+.2); on=((w.grade>start)&(s<w.stair0-1.2))|stair; run=np.flatnonzero(np.diff(np.r_[0,on.astype(int),0]))
    for a,b in zip(run[::2],run[1::2]):
        L=s[min(b,len(s)-1)]-s[a]; c,h=(.02,.155) if stair[a] else (climb,H); rise=z[b-1]-z[a]-c*L
        if L<1.6 or rise<h: continue
        n=max(1,int(round(rise/h))); f=(z[a:b]-z[a]-c*(s[a:b]-s[a]))/rise; f=np.maximum.accumulate(f); at=np.interp((np.arange(n)+.5)/n,f+np.arange(b-a)*1e-9,s[a:b]); q=np.searchsorted(at,s[a:b]); lev=z[a]+c*(s[a:b]-s[a]); out[a:b]=lev+q*rise/n
        for j in range(n): y=z[a]+c*(at[j]-s[a]); e.append((at[j],y+j*rise/n,y+(j+1)*rise/n))
    return out,e

# ------------------------------------------------------------------ everything together
PLAT=(28.4,178.2,10.9,6.9,2.6)      # terrace of the chapel: middle, half sizes, rounding
def plat_sdf(x,y): cx,cy,a,b,r=PLAT; qx=np.abs(x-cx)-a+r; qy=np.abs(y-cy)-b+r; return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
# old field walls: from, to, height of the foot at the left end, height of the wall, how much the foot rises to the right
TERR=[dict(x=(43.0,84),z=-5.4,h=1.05,up=.050),dict(x=(35.0,80),z=-8.3,h=1.15,up=.030),dict(x=(27.0,86),z=-11.7,h=1.30,up=.022),dict(x=(25.5,82),z=-15.4,h=1.20,up=.030),dict(x=(30.0,74),z=-18.9,h=1.40,up=.020),dict(x=(25.0,66),z=-22.7,h=1.20,up=.024),dict(x=(29.0,58),z=-26.6,h=1.35,up=.015),
      dict(x=(-31,-16.5),z=-22.4,h=1.15,up=.018),dict(x=(-27,-14.0),z=-26.3,h=1.00,up=.030)]
class Hill: pass
def open_view(h,w,zs,Z,reach=11.):
    """no hump of the ground may stand between the eye and the way: what rises above the line of sight in front of it is taken down softly"""
    g=h.g; lim=np.full(g.shape,1e9)
    for u in (-1.24,-1.,-.4,.3,1.,1.24):
        P=w.P[:,:2]+w.n*(np.where(u>0,w.left,w.right)*u)[:,None]; z=zs+w.tilt*w.half*np.clip(u,-1,1); r=np.arange(.3,reach,g.dx*.7)[None]; y=P[:,1:2]-r; x=P[:,:1]*y/P[:,1:2]; q=z[:,None]*y/P[:,1:2]-.16-.030*r; i=np.rint((x-X0)/g.dx).astype(int); j=np.rint((y-Y0)/g.dx).astype(int); m=(i>=0)&(i<g.shape[1])&(j>=0)&(j<g.shape[0]); np.minimum.at(lim,(j[m],i[m]),np.broadcast_to(q,x.shape)[m])
    for k in range(2): lim=np.minimum(lim,np.minimum(np.roll(lim,1,1),np.roll(lim,-1,1)))
    cut=np.where((lim<1e8)&(h.e>.10),np.maximum(0,Z-lim),0); soft=blur(cut,.9/g.dx); h.cut=np.maximum(cut,np.minimum(soft,2)*sstep(.10,.9,h.e)); return Z-h.cut
def build(dx=.1,seed=3,ledges=True):
    h=Hill(); g=h.g=Grid(dx); Z,d=base(g,seed); h.d=d; h.raw=Z.copy()
    w=h.w=way(g,Z); D,U,I=near(g,w.P,9.); i=np.maximum(I,0); h.D,h.U,h.I=D,U,I; h.half=np.where(I>=0,np.where(U>0,w.left[i],w.right[i]),1.); h.e=np.where(I>=0,np.abs(U)-h.half,9.); pl=plat_sdf(g.X,g.Y); h.plat=pl
    # ---- the old fields on the right: less rock in them, but some of it breaks through the walls
    xs=g.xs; right=sstep(24,31,g.X)*sstep(3,8,d)*sstep(74,60,d); h.fields=right*sstep(-.9,-.2,field(g.shape,dx,12,40,1.4,seed+12)+.25)
    # ---- beds of limestone: the slope becomes steps with a front of rock
    free=sstep(.35,1.7,h.e)*sstep(1.5,6,pl); ex=field(g.shape,dx,9,34,1.4,seed+9)
    h.on=np.clip(sstep(-.62,.22,ex+.12*sstep(44,64,g.X)+.55*sstep(-4,-20,g.X)+.30*sstep(26,40,d)-.80*h.fields)*free,0,1)*np.maximum(sstep(-.5,2.5,d),sstep(-2,-10,g.X))
    h.bed,fr,T,hard=strata(g,Z,seed); h.on*=np.where(hard<1,.22,1.)
    a=FRONT; st=np.where(fr<a,.30*fr/a,.30+.70*(fr-a)/(1-a)); h.rock=np.zeros(g.shape); h.fr=fr; h.T=T
    if ledges: Z=Z+(st-fr)*T*h.on; h.rock=h.on*sstep(a-.05,a+.01,fr)
    # ---- old field walls: they end before the way, fall in at places, give way to the rock
    h.walls=[]; ro=blur(h.on,1.2/dx)
    for k,t in enumerate(TERR):
        xx=np.arange(t['x'][0],t['x'][1]+.01,.1); S=blur(Z,1.0/dx); ys=np.arange(Y0,172,.1); y=[]
        for x in xx:
            c=np.maximum.accumulate(g.read(S,np.full(len(ys),x),ys)); y.append(np.interp(t['z']+t['up']*(x-xx[0]),c+np.arange(len(c))*1e-7,ys))
        y=gauss1(np.array(y),11); n=len(xx); e=np.minimum(xx-xx[0],xx[-1]-xx) if t['x'][1]<62 else xx-xx[0]; fall=sstep(.72,1.25,wander(n,.1,5,16,60+k)); worn=1-.10*np.clip(wander(n,.1,1.2,5,70+k),0,2)
        hh=t['h']*sstep(-.3,2.0,e)*(1-.92*fall)*worn*(1-.95*sstep(.55,.8,g.read(ro,xx,y+.3)))*sstep(1.2,3.2,g.read(np.where(I>=0,D-1.,9.),xx,y)); hh=gauss1(hh,2.5)
        P=np.column_stack([xx,y,np.zeros(n)]); DD,UU,II=near(g,P,7.); foot=gauss1(g.read(Z,xx,y-.30),3); top=foot+hh; m=II>=0; j=np.maximum(II,0); inner=(II>0)&(II<n-1); up=m&inner&(UU>.14); f=np.where(up,top[j]-.05+.07*UU,-1e9); Z=np.where(up&(hh[j]>.12),np.maximum(Z,f),Z); h.walls.append(dict(P=P,top=top,foot=foot,h=hh)); h.rock*=np.where(m&(hh[j]>.25),sstep(.8,2.2,DD),1)
    # ---- the terrace of the chapel
    k=sstep(-.12,-.42,pl); Z=Z*(1-k)+k*(-3.0-.012*np.maximum(0,175-g.Y))
    # ---- the bed of the way: level across for the most part, filled up to the slope behind it; outside a wall or a grassy edge
    zs,h.edges=steps(w); w.zs=zs; lev=zs[i]+w.tilt[i]*U; e=h.e; low=(U*w.out[i]>0); h.low=low&(I>=0); on=(I>=0)&(pl>-.3); Z0=Z.copy()
    plain=w.P[i,2]+w.tilt[i]*U; back=np.where(on&~low&(e>-.3)&(e<6.5),plain+.05*e-.55*np.maximum(0,e-2.6),-1e9); more=np.maximum(0,back-Z)*sstep(.05,.35,w.fill[i]); Z=Z+np.where(on&(e<=0),0,np.minimum(blur(more,.55/dx),np.where(low,.9,9.)))      # soft, so that nothing tears where two legs meet
    kl=np.where(e<.05,1,np.where(w.wall[i],np.exp(-((e-.05)/.09)**2),np.exp(-((e-.05)/.62)**2))); ku=np.exp(-(np.maximum(e,0)/np.where(h.on>.4,.30,.55))**2); k=np.where(e<=0,1,np.where(low,kl,ku))*on; Z=Z*(1-k)+k*(lev-.004); Z=open_view(h,w,zs,Z); h.fill=np.where(I>=0,lev-Z0,0)
    h.rock*=np.where(I>=0,sstep(.15,.5,e),1); h.Z=Z; h.Z0=Z0; return h

def fronts(h,least=.30):
    """the fronts of the beds as lines: list of arrays (x, y, height below, height above, bed), left to right"""
    g=h.g; q=h.bed+np.clip(h.fr,0,1); mid=FRONT+(1-FRONT)*.55; F=h.bed+np.where(h.fr<mid,0,1); out=[]; step=np.diff(F,axis=0)>0; act=[]
    for i in range(0,g.shape[1]):
        js=np.flatnonzero(step[:,i]); ys=g.ys[js]+g.dx*.5; used=set(); keep=[]
        for c in act:
            if len(ys):
                k=int(np.argmin(np.abs(ys-c[-1][1])))
                if abs(ys[k]-c[-1][1])<max(.45,g.dx*4) and k not in used: used.add(k); c.append((g.xs[i],ys[k])); keep.append(c); continue
            if len(c)>12: out.append(np.array(c))
        act=keep+[[(g.xs[i],y)] for k,y in enumerate(ys) if k not in used]
    out+=[np.array(c) for c in act if len(c)>12]; res=[]
    for c in out:
        y=gauss1(c[:,1],.35/g.dx); lo=np.minimum(g.read(h.Z,c[:,0],y-.45),g.read(h.Z,c[:,0],y-.25)); hi=np.maximum(g.read(h.Z,c[:,0],y+.30),g.read(h.Z,c[:,0],y+.15)); res.append(np.column_stack([c[:,0],y,lo,hi,g.read(h.on,c[:,0],y)]))
    return res
