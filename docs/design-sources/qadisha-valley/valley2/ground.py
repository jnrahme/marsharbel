"""ground.py : the shape of the valley. The measured heights (a point every 16 m) give the true mountains; water, layers of limestone and frost give them the detail that the measurement cannot see.
Only numpy, runs in Blender's Python."""
import sys; sys.path.insert(0,'/marsharbel-work/Motion-2026-12-29/terrain')
import numpy as np, math, frame, time
F=np.float32
# ---------- small tools
def blur(a,s):
    """gaussian, s in cells, edges held"""
    if s<=0: return a
    r=max(1,int(math.ceil(3*s))); k=np.exp(-.5*(np.arange(-r,r+1)/s)**2).astype(F); k/=k.sum()
    if s>6:      # big blurs on a smaller copy
        q=int(s//3); h,w=a.shape; H=h//q*q; W=w//q*q
        if H>=8*q and W>=8*q:
            p=np.pad(a,((0,(q-h%q)%q),(0,(q-w%q)%q)),mode='edge'); b=p.reshape(p.shape[0]//q,q,p.shape[1]//q,q).mean((1,3)); b=blur(b,math.sqrt(max(.01,(s/q)**2-1/12*(1-1/q**2)))); return blur(up(b,h,w,q),q*.45)
    p=np.pad(a,((r,r),(0,0)),mode='edge'); o=np.zeros_like(a)
    for i,c in enumerate(k): o+=c*p[i:i+a.shape[0]]
    p=np.pad(o,((0,0),(r,r)),mode='edge'); o=np.zeros_like(a)
    for i,c in enumerate(k): o+=c*p[:,i:i+a.shape[1]]
    return o
def up(b,h,w,q):
    """back to h x w cells from blocks of q, linear"""
    y=(np.arange(h)+.5)/q-.5; x=(np.arange(w)+.5)/q-.5; y=np.clip(y,0,b.shape[0]-1.001); x=np.clip(x,0,b.shape[1]-1.001); i=y.astype(int); j=x.astype(int); u=(y-i).astype(F)[:,None]; v=(x-j).astype(F)
    t=b[i]*(1-u)+b[i+1]*u; return t[:,j]*(1-v)+t[:,j+1]*v
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def at(a,g,x,y):
    """value of grid a (frame g: x0,y0,cell) at places, bilinear"""
    u=np.clip((x-g[0])/g[2],0,a.shape[1]-1.001); v=np.clip((y-g[1])/g[2],0,a.shape[0]-1.001); i=v.astype(np.int32); j=u.astype(np.int32); s=(u-j).astype(F); t=(v-i).astype(F); k=i*a.shape[1]+j; r=a.ravel(); w=a.shape[1]
    return (r[k]*(1-s)+r[k+1]*s)*(1-t)+(r[k+w]*(1-s)+r[k+w+1]*s)*t
# ---------- noise
_P=np.random.default_rng(7).permutation(4096).astype(np.int32); _P=np.concatenate([_P,_P])
_G2=np.stack([np.cos(np.arange(4096)*2.399963),np.sin(np.arange(4096)*2.399963)],-1).astype(F)
_g=np.random.default_rng(8).normal(size=(4096,3)); _G3=(_g/np.linalg.norm(_g,axis=1,keepdims=True)).astype(F)
def n2(x,y,seed=0):
    """gradient noise, about -1..1"""
    x=np.asarray(x,F)+seed*37.13; y=np.asarray(y,F)+seed*17.77; i=np.floor(x); j=np.floor(y); u=x-i; v=y-j; i=i.astype(np.int32)&4095; j=j.astype(np.int32)&4095
    su=u*u*u*(u*(u*6-15)+10); sv=v*v*v*(v*(v*6-15)+10); a=_P[i]; b=_P[(i+1)&4095]
    def c(p,q,du,dv): g=_G2[_P[p+q]&4095]; return g[...,0]*du+g[...,1]*dv
    j1=(j+1)&4095; r=(c(a,j,u,v)*(1-su)+c(b,j,u-1,v)*su)*(1-sv)+(c(a,j1,u,v-1)*(1-su)+c(b,j1,u-1,v-1)*su)*sv; return r*1.45
def n3(x,y,z,seed=0):
    x=np.asarray(x,F)+seed*31.7; y=np.asarray(y,F)+seed*11.3; z=np.asarray(z,F)+seed*5.9; i=np.floor(x); j=np.floor(y); k=np.floor(z); u=x-i; v=y-j; w=z-k; i=i.astype(np.int32)&4095; j=j.astype(np.int32)&4095; k=k.astype(np.int32)&4095
    f=lambda t: t*t*t*(t*(t*6-15)+10)
    su=f(u); sv=f(v); sw=f(w); i1=(i+1)&4095; j1=(j+1)&4095; k1=(k+1)&4095
    def c(a,b,cc,du,dv,dw): g=_G3[_P[_P[_P[a]+b]+cc]]; return g[...,0]*du+g[...,1]*dv+g[...,2]*dw
    A=c(i,j,k,u,v,w)*(1-su)+c(i1,j,k,u-1,v,w)*su; B=c(i,j1,k,u,v-1,w)*(1-su)+c(i1,j1,k,u-1,v-1,w)*su; C=c(i,j,k1,u,v,w-1)*(1-su)+c(i1,j,k1,u-1,v,w-1)*su; D=c(i,j1,k1,u,v-1,w-1)*(1-su)+c(i1,j1,k1,u-1,v-1,w-1)*su
    return ((A*(1-sv)+B*sv)*(1-sw)+(C*(1-sv)+D*sv)*sw)*1.55
def fbm2(x,y,o=4,seed=0,gain=.5,lac=2.03):
    r=0; a=1; t=0
    for q in range(o): r=r+a*n2(x,y,seed+q*3); t+=a; a*=gain; x=x*lac; y=y*lac
    return r/t*1.3
def fbm3(x,y,z,o=4,seed=0,gain=.5,lac=2.03):
    r=0; a=1; t=0
    for q in range(o): r=r+a*n3(x,y,z,seed+q*3); t+=a; a*=gain; x=x*lac; y=y*lac; z=z*lac
    return r/t*1.3
# ---------- the measured ground
_R=None
def base(x,y):
    """measured heights without the grain of the radar, smooth between the points (cubic B-spline); steep walls keep their shape"""
    global _R
    if _R is None:
        c=15.79; g=(-13000.,-2500.,c); X,Y=np.meshgrid(g[0]+np.arange(1650)*c,g[1]+np.arange(1950)*c); h=frame.height(X,Y).astype(F); gy,gx=np.gradient(blur(h,1.2),c); st=np.hypot(gx,gy); far=smooth(4500,9000,Y)
        a=blur(h,.8+0.); b=blur(h,2.0); d=blur(h,3.4); k=smooth(.45,.85,blur(st,1.5)); m=b*(1-far)+d*far; _R=((m*(1-k)+a*k)if True else a,g)
    a,g=_R; u=np.clip((np.asarray(x)-g[0])/g[2],1,a.shape[1]-3.01); v=np.clip((np.asarray(y)-g[1])/g[2],1,a.shape[0]-3.01); i=v.astype(np.int32); j=u.astype(np.int32); s=(u-j).astype(F); t=(v-i).astype(F); w=a.shape[1]; r=a.ravel(); k=(i-1)*w+j-1
    B=lambda q: ((1-q)**3/6,(3*q**3-6*q**2+4)/6,(-3*q**3+3*q**2+3*q+1)/6,q**3/6)
    bs=B(s); bt=B(t); o=0
    for m in range(4):
        row=0
        for n in range(4): row=row+bs[n]*r[k+n]
        o=o+bt[m]*row; k=k+w
    return o
# ---------- water
_DX=np.array([1,1,0,-1,-1,-1,0,1],np.int32); _DY=np.array([0,1,1,1,0,-1,-1,-1],np.int32)
def drain(h,cell,rng,gx,gy):
    """where the water of each cell goes: one of the two neighbours beside the true direction of the slope, by chance in the right proportion, so that no line follows the grid"""
    H,W=h.shape; n=np.arange(H*W,dtype=np.int32); th=np.arctan2(-gy,-gx)/(math.pi/4); th=np.where(th<0,th+8,th).astype(F); k=np.floor(th); q=(th-k)>rng.random(h.shape,dtype=F); k0=k.astype(np.int32)&7; k1=(k0+1)&7; a=np.where(q,k1,k0).ravel(); b=np.where(q,k0,k1).ravel(); off=_DY*W+_DX
    hr=h.ravel(); m=np.zeros(H*W,bool); mm=m.reshape(H,W); mm[1:-1,1:-1]=True; ra=np.where(m,n+off[a],n); rb=np.where(m,n+off[b],n); r=np.where(hr[ra]<hr,ra,np.where(hr[rb]<hr,rb,n)); return r
def gather(r,rain=None):
    """how much ground drains through each cell (pointer doubling over the tree of receivers)"""
    n=np.arange(r.size,dtype=np.int32); acc=np.ones(r.size,F) if rain is None else rain.ravel().astype(F); q=r.copy(); alive=q!=n
    for _ in range(13):      # alive: the jump of 2^k cells does not run past the end of the stream
        i=np.nonzero(alive)[0]
        if len(i)<8: break
        acc=acc+np.bincount(q[i],weights=acc[i],minlength=r.size).astype(F); alive=alive&alive[q]; q=q[q]
    return acc
def erode(h,cell,n,k=.02,m=.45,keep=90.,seed=1,diff=.02,hard=None,A=None,mix=.35):
    """n rounds of running water: gullies grow where water gathers, the large shape stays the measured one"""
    rng=np.random.default_rng(seed); h0=h.copy()
    for i in range(n):
        g=blur(h,.7); gy,gx=np.gradient(g,cell); r=drain(h,cell,rng,gx,gy); a=gather(r).reshape(h.shape)*(cell*cell); A=a if A is None else A*(1-mix)+a*mix; w=np.maximum(blur(A,.6),cell*cell); S=np.hypot(gx,gy); f=k*w**m
        if hard is not None: f=f*hard
        d=f*S/(1+f/cell); lo=np.minimum(np.minimum(np.roll(h,1,0),np.roll(h,-1,0)),np.minimum(np.roll(h,1,1),np.roll(h,-1,1))); new=np.maximum(h-d,np.minimum(h,lo+.05*cell)); c=blur(new,.8); new+=diff*4*(c-new); pit=(r==np.arange(r.size)).reshape(h.shape); new[pit]=np.maximum(new[pit],c[pit]); h=new.astype(F)
        if keep: h=h+blur(h0-h,keep/cell)
    return h,A
def finer(h):
    """twice as many points"""
    H,W=h.shape; y=np.arange(2*H)/2; x=np.arange(2*W)/2; i=np.minimum(y.astype(int),H-2); j=np.minimum(x.astype(int),W-2); u=(y-i)[:,None].astype(F); v=(x-j).astype(F); a=h[i]*(1-u)+h[i+1]*u; return blur(a[:,j]*(1-v)+a[:,j+1]*v,.75)
# ---------- limestone
def beds(seed=5,force=1.):
    """the pile of layers: height of a point in the pile -> height after the soft layers have worn back and the hard ones stand as walls (keeps the mean slope)"""
    r=np.random.default_rng(seed); z=np.arange(-700,2100,.5); 
    def pile(lo,hi,p,sm,thin=.85):
        o=np.zeros(len(z)); q=0; hard=r.random()<p
        while q<len(z):
            n=int(r.uniform(lo,hi)/.5*(1.15 if hard else thin)); o[q:q+n]=r.uniform(.72,1) if hard else r.uniform(0,.25); q+=n; hard=not hard
        k=np.exp(-.5*(np.arange(-20,21)*.5/sm)**2); k/=k.sum(); return np.convolve(np.pad(o,20,mode='edge'),k,'valid')
    big=pile(30,84,.5,1.8,.42); mid=pile(7,21,.5,.8); small=pile(1.6,5,.5,.35); D=np.exp(force*(1.55*(big-.5)+1.05*(mid-.5)*(.5+big)+(.55 if force<1.5 else .20)*(small-.5)))
    def run(a,m): n=int(m/.5); k=np.ones(n)/n; return np.convolve(np.pad(a,(n//2,n-1-n//2),mode='edge'),k,'valid')
    D/=run(D,170); f=np.cumsum(D)*.5; f=f-f[1400]; e=f-z; e-=run(run(e,150),90); up=np.concatenate([[0],np.cumsum((big[1:]>.5)&(big[:-1]<=.5))]); return z.astype(F),(z+e).astype(F),big.astype(F),mid.astype(F),small.astype(F),up.astype(F)
BEDS=[beds(5),beds(11),beds(5,2.35),beds(11,2.35)]
def layer(s,q): return np.interp(s,BEDS[q][0],BEDS[q][1]).astype(F)
def hardness(s,q): return [np.interp(s,BEDS[q][0],BEDS[q][k]).astype(F) for k in (2,3,4)]
def pile_height(x,y,h):
    """height of a point inside the pile: the layers dip a little to the west and are gently folded"""
    return h+.030*y*1.0-.012*x+14*n2(x/900,y/1100,61)+5*n2(x/260,y/310,62)
def facets(u,v,size,tall,seed):
    """a wall broken into flat slabs: every slab has its own depth and its own tilt. Returns depth (about -1..1), a number for the slab (0..1) and how near its border is (0 at the border)"""
    a=u/size; b=v/(size*tall); i=np.floor(a).astype(np.int32); j=np.floor(b).astype(np.int32); b1=np.full(a.shape,9.,F); b2=b1.copy(); k=np.zeros(a.shape,np.int32); U=b1*0; V=b1*0
    for dj in (-1,0,1):
        for di in (-1,0,1):
            h=_P[(_P[(i+di+seed*13)&4095]+j+dj)&4095]; du=(a-(i+di+.10+.80*((h*.6180)%1.))).astype(F); dv=(b-(j+dj+.10+.80*((h*.3819)%1.))).astype(F); e=du*du+dv*dv; m=e<b1; b2=np.where(m,b1,np.minimum(b2,e)); k=np.where(m,h,k); U=np.where(m,du,U); V=np.where(m,dv,V); b1=np.where(m,e,b1)
    r=lambda q: ((k*q)%1.).astype(F)
    return (r(.7548)-.5)*1.5+(r(.5698)-.5)*2.6*U+(r(.2847)-.42)*2.4*V,r(.9137),np.sqrt(b2)-np.sqrt(b1)
def dots(x,y,size,seed):
    """irregular dots: distance to the middle of the nearest one (in sizes) and its number"""
    u=x/size; v=y/size; i=np.floor(u).astype(np.int32); j=np.floor(v).astype(np.int32); b=np.full(u.shape,9.,F); k=np.zeros(u.shape,np.int32)
    for dj in (-1,0,1):
        for di in (-1,0,1): h=_P[(_P[(i+di+seed*13)&4095]+j+dj)&4095]; e=((i+di+.2+.6*((h*.6180)%1.)-u)**2+(j+dj+.2+.6*((h*.3819)%1.)-v)**2).astype(F); m=e<b; b=np.where(m,e,b); k=np.where(m,h,k)
    return np.sqrt(b),k
def crag(h,x,y,g,amount=1.):
    """walls of layered limestone on every steep slope: bays and buttresses, clefts and columns (each thick bed has its own outline), then hard beds as walls and soft ones as ledges"""
    c=g[2]; b=blur(h,30/c); gy,gx=np.gradient(b,c); st=np.hypot(gx,gy)+1e-6; ux=-gx/st; uy=-gy/st; w=smooth(.34,.95,st)*amount; s=pile_height(x,y,h); k=(c/2)**.55
    n=np.floor(np.interp(s,BEDS[2][0],BEDS[2][5])+.5).astype(F); X=x+n*173.3; Y=y+n*91.7; wx=X+5*k*n2(X/(17*k),Y/(17*k),77); wy=Y+5*k*n2(X/(17*k),Y/(17*k),78)
    d=24*n2(X/(210*k),Y/(210*k),71)+11*n2(X/(78*k),Y/(78*k),72); r=np.clip(1-np.abs(n2((x+.3*n*173.3)/(125*k)+.25*n2(x/(40*k),y/(40*k),70),(y+.3*n*91.7)/(125*k),73))/.115,0,1); d+=23*r*r*(3-2*r)*smooth(-.35,.25,n2(x/(330*k),y/(330*k),74))
    for size,amp,sd in ((31.,6.5,1),(12.,3.0,2)): q,_=cells(wx,wy,size*k,sd); d+=amp*(((q*.7548)%1.)-.5)*2
    d=d*k*np.minimum(1,w*1.4); h=at(h,g,x+ux*d,y+uy*d); s=pile_height(x,y,h); u=smooth(-.25,.25,n2(x/700,y/520,64)); e=smooth(.9,1.8,st); f=(layer(s,0)*(1-e)+layer(s,2)*e)*(1-u)+(layer(s,1)*(1-e)+layer(s,3)*e)*u; return h+smooth(.30,.85,st)*amount*(.72+.5*np.clip(n2(x/420,y/420,63)+.45,0,1))*(f-s)
def cells(x,y,size,seed):
    """irregular columns seen from above: number of the nearest one, and how near its border is (0 at the border)"""
    u=x/size; v=y/size; i=np.floor(u).astype(np.int32); j=np.floor(v).astype(np.int32); b1=np.full(u.shape,9.,F); b2=b1.copy(); k=np.zeros(u.shape,np.int32)
    for dj in (-1,0,1):
        for di in (-1,0,1):
            h=_P[(_P[(i+di+seed*13)&4095]+j+dj)&4095]; du=i+di+.12+.76*((h*.6180)%1.)-u; dv=j+dj+.12+.76*((h*.3819)%1.)-v; e=(du*du+dv*dv).astype(F); m=e<b1; b2=np.where(m,b1,np.minimum(b2,e)); k=np.where(m,h,k); b1=np.where(m,e,b1)
    return k,np.sqrt(b2)-np.sqrt(b1)
def talus(h,cell,reach=11.,most=.80):
    """broken rock gathers at the foot of the walls"""
    b=blur(h,reach/cell); gy,gx=np.gradient(b,cell); st=np.hypot(gx,gy); w=smooth(1.35,most,st); return np.maximum(h,h+(b-.6-h)*w*(b>h))
def zone(x0,x1,y0,y1,cells,rounds,k,keep,rough,seed,amount=1.,log=print):
    """one part of the valley: heights on a grid with cells[-1] metres between the points, and how much water runs through each"""
    t=time.time(); c=cells[0]; nx=int((x1-x0)/c); ny=int((y1-y0)/c); X,Y=np.meshgrid(np.arange(nx)*c+x0,np.arange(ny)*c+y0); h=base(X,Y).astype(F); A=None
    for q,(cell,n) in enumerate(zip(cells,rounds)):
        if q: h=finer(h); A=finer(A); X,Y=np.meshgrid(np.arange(h.shape[1])*cell+x0,np.arange(h.shape[0])*cell+y0)
        h=h+rough*cell*.42*fbm2(X/(cell*8),Y/(cell*8),3,seed+q*7)
        if q==len(cells)-1:
            h=crag(h,X,Y,(x0,y0,cell),amount)
        h,A=erode(h,cell,n,k=k,keep=keep*cell/cells[0],seed=seed+q,A=A,diff=.02 if q<len(cells)-1 else .008)
    # a wall that runs askew over the grid must not turn into a row of teeth
    gy,gx=np.gradient(h,cells[-1]); m=smooth(5.,9.,np.hypot(gx,gy)); h=h*(1-m)+blur(h,.9)*m
    h=talus(h,cells[-1],max(9.,2.5*cells[-1])); log(f'zone {x0}..{x1} {y0}..{y1} {h.shape} {time.time()-t:.1f} s'); return dict(h=h.astype(F),A=A.astype(F),g=(x0,y0,cells[-1]))
def fields(Z):
    """slope over about 16 m, hollow (+) or crest (-) over 40 m and over 150 m, water"""
    h=Z['h']; c=Z['g'][2]; b=blur(h,max(1.,8/c)); gy,gx=np.gradient(b,c); Z['s']=np.hypot(gx,gy).astype(F); Z['nx']=(-gx).astype(F); Z['ny']=(-gy).astype(F); Z['c']=(blur(h,20/c if c<8 else 24/c)-h).astype(F); Z['C']=(blur(h,75/c)-h).astype(F); Z['a']=np.log10(np.maximum(Z['A'],1)).astype(F); return Z

# ---------- from the grids to what the eye sees
class Land:
    """the finished ground: height at any place, from the finest grid that knows it"""
    def __init__(s,zones): s.z=zones          # finest first
    def mix(s,x,y,key):
        o=None; left=np.ones(np.shape(x),F)
        for q,Z in enumerate(s.z):
            g=Z['g']; h=Z[key]; X1=g[0]+(h.shape[1]-1)*g[2]; Y1=g[1]+(h.shape[0]-1)*g[2]; e=np.minimum(np.minimum(x-g[0],X1-x),np.minimum(y-g[1],Y1-y)); w=smooth(0,min(220,60*g[2]),e) if q<len(s.z)-1 else np.ones(np.shape(x),F)
            w=np.minimum(w,1)*left; m=w>0
            if o is None: o=np.zeros(np.shape(x),F)
            if m.all(): o+=w*at(h,g,x,y)
            elif m.any(): o[m]+=w[m]*at(h,g,x[m],y[m])
            left=left-w
        return o
    def height(s,x,y): return s.mix(np.asarray(x,F),np.asarray(y,F),'h')
def fan(land,step=.85,span=(-.425,.425),low=-.170,near=690.,far=19800.,n=5200,log=print):
    """a net of points as the eye sees it: one column and one row for each .85 picture points of the wide picture, every point where the look first meets the ground. So the net is as fine everywhere as the picture, and hidden ground costs nothing."""
    t0=time.time(); W,H,fov,hz,_=frame.CAMS['wide']; f=W/2/math.tan(math.radians(fov/2)); t=np.arange(span[0],span[1],step/f).astype(F); ly=np.linspace(math.log(near),math.log(far),n); y=np.exp(ly).astype(F); top=-9.; E=[]
    for a in range(0,len(t),400): X=t[a:a+400,None]*y; E.append((land.height(X,np.broadcast_to(y,X.shape))/y).astype(F))
    E=np.concatenate(E); top=float(E.max()); e=np.arange(top,low,-step/f); Y=np.empty((len(t),len(e)),F); Z=Y.copy()
    for i in range(len(t)):
        q=E[i]; env=np.maximum.accumulate(q); k=np.searchsorted(env,e); m=int(q.argmax()); sky=k>=n; k=np.clip(k,1,n-1); g=(e-q[k-1])/np.maximum(q[k]-q[k-1],1e-9); r=y[k-1]+np.clip(g,0,1)*(y[k]-y[k-1]); r[sky]=y[m]; low_=e<=q[0]; r[low_]=y[0]; Y[i]=r; Z[i]=np.where(sky,q[m]*y[m],np.where(low_,q[0]*y[0],e*r))      # exactly on the line of the look
    X=t[:,None]*Y; log(f'net {Y.shape} {time.time()-t0:.1f} s'); return X.astype(F),Y,Z
def edges(Y):
    """0..1: how close a point is to a place where the look leaps from a near edge to the ground behind it"""
    a=np.abs(np.diff(Y,axis=0))/Y[:-1]>.007; b=np.abs(np.diff(Y,axis=1))/Y[:,:-1]>.012; J=np.zeros(Y.shape,F); J[:-1][a]=1; J[1:][a]=1; J[:,:-1][b]=1; J[:,1:][b]=1; return np.clip(blur(J,2.2)*3.2,0,1)
# ---------- scanned stone and turf (Poly Haven) as fields in metres
import fetch
class Scan:
    """a photographed surface, sampled in metres with the right fineness for the distance; the tile is broken into patches that are shifted against each other, so nothing repeats"""
    def __init__(s,name,size,kinds=('Diffuse/2k/jpg','Displacement/2k/exr')):
        import OpenImageIO as oiio
        s.size=size; ch=[]
        for k in kinds:
            i=oiio.ImageInput.open(fetch.path(name,k)); q=i.spec(); a=np.asarray(i.read_image(0,0,0,q.nchannels,'float'),F).reshape(q.height,q.width,q.nchannels)[::-1]; i.close()
            if k.startswith('Diff'): a=a[...,:3]; a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4).astype(F)
            else: a=a[...,:1]; a=(a-a.mean())
            ch.append(a[:2048,:2048])
        a=np.concatenate(ch,-1); s.mip=[a]
        while a.shape[0]>4: a=(a[::2,::2]+a[1::2,::2]+a[::2,1::2]+a[1::2,1::2])/4; s.mip.append(a)
        s.mean=s.mip[-1].mean((0,1))
    def _one(s,u,v,lod):
        o=np.zeros((*u.shape,s.mip[0].shape[2]),F)
        for l in range(int(lod.min()),int(lod.max())+1):
            m=lod==l
            if not m.any(): continue
            a=s.mip[min(l,len(s.mip)-1)]; n=a.shape[0]; x=(u[m]%1.)*n; y=(v[m]%1.)*n; i=np.floor(x); j=np.floor(y); fx=(x-i)[:,None]; fy=(y-j)[:,None]; i=i.astype(np.int32)%n; j=j.astype(np.int32)%n; i1=(i+1)%n; j1=(j+1)%n
            o[m]=(a[j,i]*(1-fx)+a[j,i1]*fx)*(1-fy)+(a[j1,i]*(1-fx)+a[j1,i1]*fx)*fy
        return o
    def at(s,x,y,px,scale=1.,patch=True,seed=0):
        """x,y in metres, px = metres that one picture point covers there, scale = enlargement of the scan"""
        S=s.size*scale; u=(x/S).astype(F); v=(y/S).astype(F); lod=np.clip(np.floor(np.log2(np.maximum(px/S*s.mip[0].shape[0],1.))+.35),0,len(s.mip)-2).astype(np.int32); lod=np.broadcast_to(lod,u.shape)
        if not patch: return s._one(u,v,lod)
        # two layers of patches (each smaller than the tile), every patch with its own shift and some of them mirrored, mixed by a soft field
        k=1.55; w1=.30*n2(u*2.9,v*2.9,seed+3); w2=.30*n2(u*2.9,v*2.9,seed+4)
        def lay(o,q):
            a=np.floor(u*k+o+w1).astype(np.int32); b=np.floor(v*k+o+w2).astype(np.int32); h=_P[(_P[(a+seed*7+q)&4095]+b)&4095]; f=1-2*(h&1).astype(F); return s._one(u*f+(h%997)*.6180,v+(h%991)*.3819,lod)
        A=lay(0.,0); B=lay(.5,900); fu=np.abs(((u*k+w1)%1.)-.5)*2; fv=np.abs(((v*k+w2)%1.)-.5)*2; w=smooth(.45,.92,np.maximum(fu,fv))[...,None]; return A*(1-w)+B*w

# ---------- what covers the ground
def lerp(a,b,t): t=np.asarray(t)[...,None]; return a*(1-t)+np.asarray(b,F)*t
def _side(P,ax):
    """difference to the neighbours along one direction, taken only on the side where the ground goes on"""
    P=np.moveaxis(P,ax,0); d=np.diff(P,axis=0); q=np.linalg.norm(d,axis=-1)+1e-6; w=1/(q*q*q); o=np.zeros_like(P); s=np.zeros(P.shape[:2],F); o[:-1]+=d*w[...,None]; s[:-1]+=w; o[1:]+=d*w[...,None]; s[1:]+=w; o/=s[...,None]+1e-12; return np.moveaxis(o,0,ax)
def normals(P): n=np.cross(_side(P,0),_side(P,1)); n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-12; n[(n*P).sum(-1)>0]*=-1; return n.astype(F)
def wall(scan,P,N,px,scale,seed):
    """a scan laid on upright rock from the two sides"""
    a=np.abs(N[...,0])**3+1e-4; b=np.abs(N[...,1])**3+1e-4; t=(a/(a+b))[...,None]; return scan.at(P[...,1]*.62,P[...,2],px,scale,True,seed)*t+scan.at(P[...,0],P[...,2],px,scale,True,seed+1)*(1-t)
def snow_cover(x,y,z,slope,nx,ny,c,C):
    """0..1: wind-blown snow, whole above about 2000 m, in hollows from 1650 m, thin on the side of the sun and on crests, none on steep rock"""
    n=fbm2(x/520,y/520,4,81)*170+fbm2(x/75,y/75,4,85)*85; sunny=np.clip((nx*.33-ny*.70)/np.sqrt(1+slope*slope),-1,1); e=z-545-n-sunny*190+np.clip(c,-9,14)*38+np.clip(C,-25,40)*7; k=smooth(-6,6,e+45*fbm2(x/14,y/14,2,89)); lim=1.05+.26*n2(x/60,y/60,87)+.10*n2(x/22,y/22,88)+.00022*np.clip(z-700,0,1000)+.012*np.clip(c,-8,8); return k*(1-smooth(lim-.10,lim+.05,slope))
def terraces(x,y,z,s,g):
    """old field steps with dry walls round the villages: how strongly (0..1), the changed height, and 1 on the face of a wall. Many walls have fallen in places, the steps follow the slope and are never quite even"""
    m=smooth(.09,.17,s)*smooth(.75,.55,s)*smooth(-75,-15,z)*smooth(455,350,z)*smooth(-.55,-.20,fbm2(x/340,y/340,3,131)); near=smooth(1900,1100,y); step=2.4+.0011*y; q=z/step+.55*n2(x/110,y/110,133)+(.22+.5*near)*n2(x/31,y/31,134)+.30*near*n2(x/12,y/12,136); i=np.floor(q); f=q-i; whole=smooth(-.42,.05,fbm2(x/34,y/34,2,137)); r=smooth(.74,.94,f); new=(i+.16*f+.84*r-q)*step; w=smooth(.72,.80,f)*(1-smooth(.95,1.,f)); foot=smooth(.66,.73,f)*(1-smooth(.74,.80,f)); return m*(.25+.75*whole),new,w*whole,i,foot*whole
def masonry(u,v,bed,width,seed):
    """beds and joints on a wall: u along the wall, v height in the pile (metres). Returns how near a crack is (0..1) and a number for each block (-1..1)"""
    q=(v+.45*bed*n2(v/(2.6*bed),u/(9*bed),seed))/bed; i=np.floor(q); f=q-i; ii=i.astype(np.int32); g=np.where((_P[(ii+seed*31)&4095]&3)<2,ii,ii-1); o=(_P[(g+seed*57)&4095]%89)/89.; w=width*(.65+.7*((_P[(g+seed*91)&4095]%61)/61.)); p=u/w+o+.22*n2(u/(1.7*width),v/(5*bed),seed+1); j=np.floor(p); e=p-j; eu=np.minimum(e,1-e)*w; ev=np.minimum(f,1-f)*bed; lim=.115*bed; c=np.maximum(np.clip(1-eu/lim,0,1),.8*np.clip(1-ev/lim,0,1)); h=_P[(_P[(ii+seed*17)&4095]+j.astype(np.int32))&4095]; return c.astype(F),(h/2047.5-1).astype(F)
class Skin: pass
def relief(P,px):
    """how far each point stands out (+) or back (-) from the ground round it, at three sizes, in shares of that size: what stands back is dark and stained, edges are worn and pale"""
    out=[]; ld=np.log(np.linalg.norm(P,axis=-1))
    for s in (2.2,6.,18.): B=np.stack([blur(P[...,i],s) for i in range(3)],-1); n=normals(B); j=smooth(.045,.015,np.abs(blur(ld,s)-ld)); out.append(np.clip(((P-B)*n).sum(-1)/(s*px),-1.2,1.2)*j)
    return out
CAVES=[]      # x y z of the hermits' caves, filled by dress
def caves(P,N,d,rock,n=15,seed=5):
    """dark mouths in the great walls: some of the caves in which the hermits lived"""
    r=np.random.default_rng(seed); D=np.zeros(P.shape[:2],F); view=-(N*P).sum(-1)/d; ok=np.argwhere((rock>.8)&(N[...,2]<.42)&(view>.35)&(d<3900)&(d>1500)&(P[...,2]>-330)); 
    if not len(ok): return D
    CAVES.clear()
    for i,j in ok[r.permutation(len(ok))[:4000]]:
        c=P[i,j]
        if len(CAVES)>=n: break
        if any((c[0]-q[0])**2+(c[1]-q[1])**2+(c[2]-q[2])**2<90.**2 for q in CAVES): continue
        w=r.uniform(2.4,7.); h=w*r.uniform(.38,.72); rw=int(min(90,2.2*w/(d[i,j]/2637*.85)/.32))+3; rh=int(min(90,2.2*h/(d[i,j]/2637*.85)))+3; I=slice(max(0,i-rw),i+rw+1); J=slice(max(0,j-rh),j+rh+1); q=P[I,J]-c; t=np.array((-N[i,j,1],N[i,j,0])); t/=np.linalg.norm(t)+1e-6; u=(q[...,0]*t[0]+q[...,1]*t[1])/w; v=q[...,2]/h; e=np.sqrt(u*u+np.where(v<0,(v*1.7)**2,v*v)); far=np.abs(q[...,0]*N[i,j,0]+q[...,1]*N[i,j,1])<w*2.2; D[I,J]=np.maximum(D[I,J],(1-smooth(.72,1.,e+.16*n2(q[...,0]/2.2,q[...,2]/2.2,i%97)))*far*min(7.5,w*1.15)); CAVES.append(tuple(float(k) for k in c))
    return D
def dress(land,X,Y,Z,log=print,wood=None):
    """the net of points gets field steps, roads and rough stone, and every point its colour and what grows there"""
    t=time.time(); S=Skin(); f=frame.CAMS['wide'][0]/2/math.tan(math.radians(20)); d=np.sqrt(X*X+Y*Y+Z*Z); px=d/f; g={k:land.mix(X,Y,k) for k in ('s','c','C','a','nx','ny')}; low=1-smooth(330,620,Z)
    tm,tn,tw,ti,tf=terraces(X,Y,Z,g['s'],g); Z=Z+tm*tn; road=np.zeros(X.shape,F); cut=road.copy()
    if 'rd' in land.z[1]:
        rd=land.mix(X,Y,'rd'); rz=land.mix(X,Y,'rz'); near=rd<16; w=smooth(9.5,4.2,rd); up=smooth(.3,2.5,Z-rz); Z=np.where(near,Z*(1-w)+(rz)*w,Z); road=smooth(4.6,3.3,rd)*near; cut=near*smooth(3.4,4.6,rd)*smooth(15.5,10.,rd)*up; tm=tm*(1-w)
    nr=smooth(1750,1050,d); sto=np.zeros(X.shape,F); qn=nr>0
    if qn.any():
        xn,yn=X[qn],Y[qn]; e1,k1=dots(xn,yn,2.7,1); e2,k2=dots(xn,yn,1.25,2); a1=.10+.26*((k1*.7548)%1.); a2=.12+.24*((k2*.7548)%1.); r1=smooth(a1,a1*.45,e1)*(((k1*.5698)%1.)<.20+.25*n2(xn/33,yn/33,181)); r2=smooth(a2,a2*.45,e2)*(((k2*.5698)%1.)<.16+.2*n2(xn/21,yn/21,182)); sto[qn]=np.maximum(r1,r2)*nr[qn]; Z=Z.copy(); Z[qn]+=(r1*(.35+.9*a1*2.7)*.6+r2*.28+.13*n2(xn/1.5,yn/1.5,183)+.22*n2(xn/4.2,yn/4.2,184))*nr[qn]*(1-road[qn])
    # all rows above the skyline lie on its last point: they take slope and light from the first row below it, or the crest would grow spikes
    first=np.minimum((Y==Y[:,:1]).cumprod(1).sum(1),Y.shape[1]-1); row=np.maximum(np.arange(Y.shape[1])[None],first[:,None]); col_=np.arange(len(Y))[:,None]; fill=lambda A: A[col_,row]
    P=np.stack([X,Y,Z],-1).astype(F); N=fill(normals(P)); s0=np.sqrt(np.maximum(0,1/np.maximum(N[...,2],.02)**2-1)); log(f'fields {time.time()-t:.1f}')
    pile=pile_height(X,Y,Z); h1=hardness(pile,0); h2=hardness(pile,1); u=smooth(-.25,.25,n2(X/700,Y/520,64)); hb,hm,hs=[a*(1-u)+b*u for a,b in zip(h1,h2)]
    big=n2(X/310,Y/310,91); mid=fbm2(X/46,Y/46,3,92); rock=smooth(1.15,1.65,np.minimum(s0,3)*.55+g['s']*.55+.18*mid+.20*(hb-.5))*(1-tm*.9); log(f'rock {time.time()-t:.1f}')
    # stone breaks out of the slopes: scanned outcrops, seen from above, where it is fairly steep
    R=Scan('rocky_terrain_03',90.); q=R.at(X,Y,px,1.15,True,3); red=q[...,0]/(q[...,1]+1e-3); out=smooth(1.18,1.62,red); crop=.5*out*smooth(.60,1.05,g['s']+.24*mid+.16*big); A=Scan('aerial_rocks_02',50.); q2=A.at(X,Y,px,1.6,True,5); out2=smooth(.92,1.12,q2[...,2]/q2[...,1]*2.05); crop=np.maximum(crop*.8,out2*smooth(.40,.90,g['s']+.24*mid-.12*big)*.85)*(1-tm)*(1-road); rk=np.maximum(rock,crop); log(f'outcrops {time.time()-t:.1f}')
    # rough stone: scanned walls, beds, upright joints and caves push the surface in and out; far away the same at a larger scale
    m=rock>.03; W1=Scan('marble_cliff_05',20.); W2=Scan('marble_cliff_04',12.66); w1=np.zeros((*X.shape,4),F); w2=w1.copy(); NM=np.stack([g['nx'],g['ny'],np.full(X.shape,.55,F)],-1); NM/=np.linalg.norm(NM,axis=-1,keepdims=True); N=N*.62+NM*.38; N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-9      # push along the large shape of the wall, not along every small face
    Pm=P[m]; Nm=NM[m]; pm=px[m]; oq=np.clip(np.abs((Pm*Nm).sum(-1))/d[m],.28,1.); pe=pm/oq; fz=smooth(3600,6200,d[m])[:,None]
    def two(W,a,b,sd): n=fz[:,0]<1; k=fz[:,0]>0; o=np.zeros((len(Pm),4),F); o[n]=wall(W,Pm[n],Nm[n],pe[n],a,sd)*(1-fz[n]); o[k]+=wall(W,Pm[k],Nm[k],pe[k],b,sd+7)*fz[k]; return o
    w1[m]=two(W1,1.5,2.4,1); w2[m]=two(W2,2.2,3.4,2); w1[~m,:3]=W1.mean[:3]; w2[~m,:3]=W2.mean[:3]; w3=np.ones((*X.shape,3),F); w3[m]=np.clip(two(W1,.9,1.5,11)[:,:3]/W1.mean[:3]*.5+two(W2,1.2,2.,12)[:,:3].mean(-1,keepdims=True)/W2.mean[:3].mean()*.5,.2,2.); x,y,z=Pm[:,0],Pm[:,1],Pm[:,2]; fine=lambda size: smooth(1.2,2.5,size/pe)
    pl=pile[m]; sx=np.abs(Nm[:,0])+.10*n3(x/20,y/20,z/20,145)>np.abs(Nm[:,1]); al=np.where(sx,y,x)*np.where(sx,.62,1.); q8=al+2.2*n2(al/19,pl/19,171)+.9*n2(al/7,pl/7,172); p8=pl+2.0*n2(al/21,pl/15,173)+.7*n2(al/6,pl/6,174)
    d1,t1,g1=facets(q8,p8,8.,3.5,1); d2,t2,g2=facets(q8,p8,4.,2.5,2); d3,t3,g3=facets(q8,p8,1.8,1.5,3); c1,b1=masonry(al,pl,2.4,4.,1); v1=fine(8.); v2=fine(4.); v3=fine(1.8); vm=fine(2.4); hsm=hs[m]-.5
    bro=smooth(-.22,.30,n3(x/135,y/135,z/70,147)+.45*n3(x/52,y/52,z/34,148)); r3=3.5*d1*v1+(.75+1.7*bro)*d2*v2+(.25+.9*bro)*d3*v3-.8*c1*(.12+.88*bro)*vm-1.1*smooth(.10,.0,g1)*(t1<.5)*v1-.7*smooth(.12,.0,g2)*(t2<.45)*(.2+.8*bro)*v2+.8*fbm3(x/16,y/16,z/16,2,95)+1.5*(hm[m]-.5)+1.1*hsm*fine(3.)*smooth(-.5,.3,n3(x/70,y/70,z/40,149))
    sn0=snow_cover(X,Y,Z,np.minimum(s0,4)*.5+g['s']*.5,g['nx'],g['ny'],g['c'],g['C'])*(1-road*.8); push=np.zeros(X.shape,F); push[m]=rock[m]*smooth(.12,.35,oq)*(2.4*w1[m][:,3]+2.6*w2[m][:,3]+r3); jo_=np.zeros(X.shape,F); jo_[m]=np.maximum(.55*c1*(.15+.85*bro)*vm,np.maximum(smooth(.09,.0,g1)*(t1<.5)*v1,.7*smooth(.10,.0,g2)*(t2<.45)*v2*(.15+.85*bro)))*rock[m]; br_=np.ones(X.shape,F); br_[m]=bro; bl_=jo_.copy(); bl_[m]=((t1-.5)*.9*v1+(t2-.5)*.8*v2+(t3-.5)*.5*v3)*rock[m]
    hole=caves(P,N,d,rock); push+=crop*(1-rock)*1.2*(q[...,3]+.4)*np.clip(px,.8,2); push*=1-sn0; V=P/np.linalg.norm(P,axis=-1,keepdims=True); D=N*(push-hole)[...,None]; along=(D*V).sum(-1,keepdims=True)*V; P+=along+(D-along)*(1-edges(Y))[...,None]; del V,D,along      # at an edge before deeper ground a point moves only along the look, or the edge would fray
    N2=fill(normals(P)); S.P=P; S.N=N2; ra,rb,rc=relief(P,px); cav=np.clip(1+.45*ra,.75,1.12); log(f'rough stone {time.time()-t:.1f}')
    # colours (linear)
    tone=n2(pile/31,X/900,161); big3=n3(X/115,Y/115,Z/66,165); warm=smooth(-.10,.60,n3(X/150,Y/150,Z/60,101)+.55*tone); c=lerp(np.broadcast_to(np.array((.345,.338,.318),F),P.shape),(.355,.298,.226),warm*.85); c=c*(1+.14*tone+.22*big3+.12*n3(X/37,Y/37,Z/24,166))[...,None]
    stain=smooth(.02,.52,n3(X/62,Y/62,Z/40,103)+.10*hb-.12)*rock; c=lerp(c,(.300,.175,.108),stain*.72)
    st=np.zeros(X.shape,F); q5=al/6.5; st[m]=smooth(.12,.62,n2(q5+.25*n2(q5*.5,z/23,163),z/95,105)); c=c*(1-.26*(st*rock*(.10+.90*smooth(-.05,.50,n3(X/90,Y/90,Z/45,107))))[...,None])
    l1=w1[...,:3]/W1.mean[:3]; l2=w2[...,:3]/W2.mean[:3]; l2=l2*.5+.5*l2.mean(-1,keepdims=True); kc=(.72+.62*br_)[...,None]; c=c*np.clip(.5*l1+.5*l2,.25,1.8)**(1.25*kc)*w3**(1.15*kc)*(.82+.30*hm)[...,None]*(1+.10*bl_)[...,None]*(1-.25*jo_)[...,None]; c=c*(cav*(1-.66*np.minimum(1,hole/3)))[...,None]; hi=smooth(560,900,Z); c=c*(1-.50*hi)[...,None]; c=lerp(c,c.mean(-1,keepdims=True)*np.array((1.02,1.,.98),F),hi*.7); stone=c
    green=smooth(-.80,.22,fbm2(X/140,Y/140,4,111)+.55*np.clip(g['c']/4,-1,1)+.16*(g['a']-2.6)-.0018*(Z-60)-.18*np.clip(g['ny']*-.7+g['nx']*.4,-1,1))
    turf=lerp(np.broadcast_to(np.array((.176,.152,.084),F),P.shape),(.094,.126,.037),green*low); turf=lerp(turf,(.165,.138,.102),1-low); turf=turf*np.clip(1+.38*fbm2(X/9,Y/9,3,113)+.24*n2(X/3.1,Y/3.1,117),.4,1.7)[...,None]*(.70+.6*q2[...,1]/q2[...,1].mean())[...,None]; soil=smooth(.15,.6,fbm2(X/70,Y/70,3,119)); turf=lerp(turf,(.215,.145,.088),soil*.35*low)
    if qn.any():
        T3=Scan('aerial_grass_rock',15.,('Diffuse/2k/jpg',)); w5=T3.at(X[qn],Y[qn],px[qn],1.3,True,9); w5=np.clip(w5/T3.mean,.3,2.6); w5=w5*.45+.55*w5.mean(-1,keepdims=True); turf[qn]*=1+(w5**1.3-1)*nr[qn][:,None]*.9
    # each field step its own crop: young green, straw, turned red earth
    h=_P[(_P[(np.floor(X/74+.6*n2(X/60,Y/60,135)).astype(np.int32)*7+ti.astype(np.int32)//2)&4095]+np.floor(Y/130).astype(np.int32))&4095]/4096.; crop_c=np.where((h<.50)[...,None],np.array((.098,.146,.034),F),np.where((h<.70)[...,None],np.array((.190,.158,.088),F),np.array((.180,.112,.066),F))); turf=turf*(1-.62*tm[...,None])+.62*tm[...,None]*crop_c*(.85+.3*mid)[...,None]*1.05
    scree=smooth(.50,.72,g['s'])*(1-smooth(.95,1.25,g['s']))*smooth(-.1,.5,fbm2(X/60,Y/60,3,121)+.25); turf=lerp(turf,(.27,.245,.20),scree*.50*(.55+.45*out))
    if wood is not None: wd,_=wood(land,X,Y,Z,g); turf=lerp(turf,(.10,.10,.048),np.clip(wd*.85,0,.8)); S.wood=wd
    col=turf*(1-rk[...,None])+stone*rk[...,None]; col=lerp(col,(.36,.345,.31),sto*(1-rk)*.9); grain=1+nr*.75*n2(X/.62+Z/.5,Y/.62-Z/.45,185); col=lerp(col,np.array((.42,.39,.34),F)*grain[...,None],np.clip(tm*tw*.9,0,1)); col=lerp(col,(.07,.06,.045),np.clip(tm*tf*.8,0,1)); col=lerp(col,(.47,.41,.31),cut*.85); col=lerp(col,(.31,.30,.28),road*.95)
    sl=np.minimum(np.sqrt(np.maximum(0,1/np.maximum(N2[...,2],.05)**2-1)),4)*.5+g['s']*.5; sn=snow_cover(X,Y,Z,sl,g['nx'],g['ny'],g['c'],g['C'])*(1-road*.8); col=lerp(col,(.80,.825,.865),sn*(.93+.07*n2(X/35,Y/90,151)))
    S.col=np.clip(col,0,1).astype(F); S.snow=sn; S.rock=rk; S.slope=g['s']; S.d=d; S.terr=tm; log(f'colours {time.time()-t:.1f}'); return S
