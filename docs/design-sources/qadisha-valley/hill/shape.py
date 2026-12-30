"""shape.py : the form of the near hillside and of the way to the chapel. numpy only, no Blender.
Frame of D/terrain/frame.py: the eye is the origin, +Y = where one looks, +X right, +Z up, metres."""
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

class Grid:
    """even grid over the hillside; read(A,x,y) reads a field A at any point"""
    def __init__(s,dx):
        s.dx=dx; s.xs=np.arange(X0,X1+dx/2,dx); s.ys=np.arange(Y0,Y1+dx/2,dx); s.X,s.Y=np.meshgrid(s.xs,s.ys); s.shape=s.X.shape
    def read(s,A,x,y):
        u=np.clip((np.asarray(x,float)-X0)/s.dx,0,s.shape[1]-1.001); v=np.clip((np.asarray(y,float)-Y0)/s.dx,0,s.shape[0]-1.001); i=u.astype(int); j=v.astype(int); u=u-i; v=v-j
        return (A[j,i]*(1-u)+A[j,i+1]*u)*(1-v)+(A[j+1,i]*(1-u)+A[j+1,i+1]*u)*v
def spline(P,n=40):
    """centripetal Catmull-Rom through the points"""
    P=np.array(P,float); P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); out=[]
    for i in range(1,len(P)-2):
        a,b,c,d=P[i-1:i+3]; t0=0; t1=t0+np.linalg.norm(b-a)**.5; t2=t1+np.linalg.norm(c-b)**.5; t3=t2+np.linalg.norm(d-c)**.5; t=np.linspace(t1,t2,n,endpoint=False)[:,None]
        A=(t1-t)/(t1-t0)*a+(t-t0)/(t1-t0)*b; B=(t2-t)/(t2-t1)*b+(t-t1)/(t2-t1)*c; C=(t3-t)/(t3-t2)*c+(t-t2)/(t3-t2)*d
        E=(t2-t)/(t2-t0)*A+(t-t0)/(t2-t0)*B; F=(t3-t)/(t3-t1)*B+(t-t1)/(t3-t1)*C; out.append((t2-t)/(t2-t1)*E+(t-t1)/(t2-t1)*F)
    return np.vstack(out+[P[-2:-1]])
def even(P,ds):
    """points of a line at even distances (measured in the plan), and the way along it"""
    s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(P,axis=0).T[:2]))]); n=int(round(s[-1]/ds)); q=np.linspace(0,s[-1],n+1); return np.stack([np.interp(q,s,P[:,k]) for k in range(P.shape[1])],1),q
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

# ------------------------------------------------------------------ the big form
# the edge of the shoulder as one sees it: x, y, z from the left (falls into the gorge) over the chapel to the right
CREST=[(-72,96,-52),(-50,112,-37),(-40,124,-29),(-30,138,-22),(-20,151,-15.6),(-10,162,-10.6),(0,169,-7.4),(9,171,-5.7),(17,171.2,-4.6),(28,171,-4.15),(37,171.4,-3.5),(44,173,-2.4),(52,176,-.8),(62,180,1.6),(75,184,4.6),(90,188,8),(112,192,12)]
FLAT=[(-72,1),(-12,1.5),(2,5),(10,17),(17,23),(26,27),(37,16),(46,7),(60,4),(112,4)]       # how deep the top is before it falls behind
STEEP=[(-72,.62),(-30,.52),(-10,.475),(10,.455),(28,.45),(45,.43),(70,.40),(112,.38)]
def base(g,seed=3):
    """ground without way, walls and ledges"""
    xs=g.xs; yc=line(xs,[(a,b) for a,b,c in CREST],3.)[None]; zc=line(xs,[(a,c) for a,b,c in CREST],3.)[None]; fl=line(xs,FLAT,3.)[None]; m=line(xs,STEEP,4.)[None]
    d=np.maximum(0,yc-g.Y); f=m*(np.sqrt(d*d+16)-4)
    b=np.maximum(0,g.Y-yc-fl); left=sstep(12,-12,g.X); back=(.55+.6*left)*(np.sqrt(b*b+9)-3)
    z=zc-f-back; s=g.shape; away=sstep(2,14,d)
    hx=36+.10*(170-g.Y); z-=1.8*np.exp(-((g.X-hx)/7.5)**2)*sstep(5,24,d)          # a hollow to the right of the way
    rx=53+.05*(170-g.Y); z+=1.8*np.exp(-((g.X-rx)/8)**2)*sstep(3,20,d)            # and a rib beyond it: relief for the light
    lx=-15-.35*(150-g.Y); z+=1.1*np.exp(-((g.X-lx)/5)**2)*sstep(4,16,d)
    z+=away*(.70*field(s,g.dx,11,40,1.6,seed)+.20*field(s,g.dx,4,14,1.4,seed+1))+.05*field(s,g.dx,1.6,5,1.2,seed+2)*sstep(0,3,d+b)
    return z,d

# ------------------------------------------------------------------ the way: x and height of its points, the place across the slope follows from the ground
def _turn(x,z,side,r=3.9,dz=1.25): return [(x-side*r,z-dz),(x-side*1.15,z-dz*.66),(x,z),(x-side*1.15,z+dz*.66),(x-side*r,z+dz)]
WAY=[(-13,-37.4),(-9.8,-34.2),(-3.8,-31.2),(6.5,-29.2)]+_turn(18.7,-26.1,1)+[(4.5,-22.9)]+_turn(-12.2,-19.7,-1)+[(4.5,-16.7)]+_turn(20.4,-13.2,1)+[(9.5,-11.1)]+_turn(-2.0,-8.9,-1,3.2,1.0)+[(10.5,-6.95),(18.0,-5.85),(22.6,-5.2)]
STAIR=[(25.6,168.15,-4.6),(26.48,169.45,-4.25),(DOOR[0],171.8,-3.02),(DOOR[0],DOOR[1],-3.0)]
class Way: pass
def way(g,Z,ds=.1):
    S=blur(Z,1.8/g.dx); pts=[]
    for x,z in WAY:
        ys=np.arange(Y0,172,.1); c=np.maximum.accumulate(g.read(S,np.full(len(ys),x),ys)); pts.append((x,float(np.interp(z,c+np.arange(len(c))*1e-7,ys)),z))
    P=spline(pts+STAIR); P,s=even(P,ds); w=Way(); z=gauss1(np.maximum.accumulate(P[:,2]),1.6/ds); k=sstep(s[-1]-9,s[-1]-6,s); z=np.maximum.accumulate(z*(1-k)+P[:,2]*k)
    w.P=np.column_stack([P[:,:2],z]); w.s=s; w.ds=ds; w.t,w.n=sides(w.P); w.grade=gauss1(np.gradient(z,s),8)
    a=np.unwrap(np.arctan2(w.t[:,1],w.t[:,0])); w.turn=gauss1(np.abs(np.gradient(a,s)),1.2/ds)          # 1/radius
    w.half=.92+.38*sstep(.08,.24,w.turn); w.half=gauss1(np.where(s>s[-1]-6.5,1.02,w.half),1/ds)
    G=np.gradient(S,g.dx); w.cross=gauss1(g.read(G[1],*w.P.T[:2])*w.n[:,0]+g.read(G[0],*w.P.T[:2])*w.n[:,1],1/ds)           # how the hill falls across the way, to the left
    w.tilt=np.clip(.40*w.cross,-.2,.2)*(1-k); w.stair0=s[-1]-(DOOR[1]-169.5)-.1; w.stair1=s[-1]-(DOOR[1]-171.8); w.cp=np.array(pts); return w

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
TERR=[dict(x=(29.5,49),z=-11.6,h=1.25),dict(x=(24.5,37),z=-22.6,h=1.15),dict(x=(-31,-16.5),z=-22.4,h=1.1)]      # old field walls: from, to, height of the foot, height of the wall
class Hill: pass
def open_view(h,w,zs,Z,reach=11.):
    """no hump of the ground may stand between the eye and the way: what rises above the line of sight in front of it is taken down softly"""
    g=h.g; lim=np.full(g.shape,1e9)
    for u in (-1.24,-1.,-.4,.3,1.,1.24):
        P=w.P[:,:2]+w.n*(w.half*u)[:,None]; z=zs+w.tilt*w.half*np.clip(u,-1,1); r=np.arange(.3,reach,g.dx*.7)[None]; y=P[:,1:2]-r; x=P[:,:1]*y/P[:,1:2]; q=z[:,None]*y/P[:,1:2]-.16-.030*r; i=np.rint((x-X0)/g.dx).astype(int); j=np.rint((y-Y0)/g.dx).astype(int); m=(i>=0)&(i<g.shape[1])&(j>=0)&(j<g.shape[0]); np.minimum.at(lim,(j[m],i[m]),np.broadcast_to(q,x.shape)[m])
    for k in range(2): lim=np.minimum(lim,np.minimum(np.roll(lim,1,1),np.roll(lim,-1,1)))
    cut=np.where((lim<1e8)&(h.e>.10),np.maximum(0,Z-lim),0); soft=blur(cut,.9/g.dx); h.cut=np.maximum(cut,np.minimum(soft,2)*sstep(.10,.9,h.e)); return Z-h.cut
def build(dx=.1,seed=3,ledges=True):
    h=Hill(); g=h.g=Grid(dx); Z,d=base(g,seed); h.d=d
    w=h.w=way(g,Z); D,U,I=near(g,w.P,9.); h.D,h.U,h.I=D,U,I; h.half=np.where(I>=0,w.half[I],1.)
    free=sstep(3.2,7.5,np.where(I>=0,D-h.half,9.)); pl=plat_sdf(g.X,g.Y); free*=sstep(1.5,6,pl)
    # beds of limestone that lie level: the slope becomes steps with rock at the front
    h.rock=np.zeros(g.shape)
    if ledges:
        T=3.0; q=(Z+.9*field(g.shape,dx,7,26,1.3,seed+7)+.25*field(g.shape,dx,1.5,6,1.2,seed+8)+.02*g.X)/T; fl=np.floor(q); fr=q-fl
        a=.76; st=np.where(fr<a,.30*fr/a,.30+.70*(fr-a)/(1-a)); on=sstep(.05,.75,field(g.shape,dx,9,34,1.4,seed+9)+.55*sstep(38,60,g.X)+.45*sstep(-6,-22,g.X)-.1)*free*sstep(2,8,d)
        Z=Z+(st-fr)*T*on; h.rock=on*sstep(a-.06,a+.04,fr); h.bed=fl; h.on=on
    # old field walls
    h.walls=[]
    for k,t in enumerate(TERR):
        xs=np.arange(t['x'][0],t['x'][1]+.01,.1); S=blur(Z,1.0/dx); ys=np.arange(Y0,172,.1); y=[]
        for x in xs:
            c=np.maximum.accumulate(g.read(S,np.full(len(ys),x),ys)); y.append(np.interp(t['z']+.018*(x-xs[0]),c+np.arange(len(c))*1e-7,ys))
        y=gauss1(np.array(y),9); P=np.column_stack([xs,y,np.zeros(len(xs))]); DD,UU,II=near(g,P,7.); e=np.minimum(xs-xs[0],xs[-1]-xs); hh=t['h']*sstep(-.4,2.2,e)
        foot=g.read(Z,xs,y-.25); top=gauss1(foot+hh,8); m=II>=0; up=m&(UU>.16); f=np.where(up,top[II]-.05+.09*UU,-1e9); inner=(II>0)&(II<len(xs)-1); Z=np.where(up&inner,np.maximum(Z,f),Z); h.walls.append(dict(P=P,top=top,foot=foot,h=hh))
        if ledges: h.rock*=np.where(m,sstep(1.5,3.5,DD),1)
    # the terrace of the chapel
    k=sstep(-.12,-.42,pl); Z=Z*(1-k)+k*(-3.0-.012*np.maximum(0,175-g.Y)); h.plat=pl
    # the bed of the way: level across for the most part, a small bank above, a small wall below
    zs,h.edges=steps(w); w.zs=zs; i=np.maximum(I,0); lev=zs[i]+w.tilt[i]*U; e=np.abs(U)-h.half; low=(U*w.cross[i]<0)     # side on which the hill falls away
    Z0=Z.copy(); k=np.where(e<=0,1,np.where(low,np.where(e<.06,1,np.exp(-((e-.06)/.10)**2)),np.exp(-(e/.55)**2)))*(I>=0)*(pl>-.3); Z=Z*(1-k)+k*(lev-.004); h.e=np.where(I>=0,e,9.); Z=open_view(h,w,zs,Z); h.low=low&(I>=0); h.fill=np.where(I>=0,lev-Z0,0)
    h.Z=Z; h.Z0=Z0; return h
