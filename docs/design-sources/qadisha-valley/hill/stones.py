"""stones.py : stones made in numbers: paving of the way, steps, kerb, dry walls. numpy only; every function gives plain arrays (points, faces, values) or lists of places for instances."""
import numpy as np, math

# ------------------------------------------------------------------ one rough block, about 1 x 1 x 1, middle at 0
def cube(n):
    """a cube of n x n x 6 squares with shared corners: points in -.5 .. .5 and faces"""
    P={}; F=[]; L=np.linspace(-.5,.5,n+1)
    def v(p): k=tuple(np.round(p,6)); return P.setdefault(k,len(P))
    for ax in range(3):
        for sg in (-.5,.5):
            for i in range(n):
                for j in range(n):
                    q=[]
                    for a,b in ((0,0),(1,0),(1,1),(0,1)): p=[0,0,0]; p[ax]=sg; p[(ax+1)%3]=L[i+a]; p[(ax+2)%3]=L[j+b]; q.append(v(p))
                    F.append(q if sg>0 else q[::-1])
    return np.array(list(P)),np.array(F)
def lump(P,r,k,lam):
    """soft random push of the points: a sum of a few waves"""
    d=np.zeros_like(P)
    for _ in range(k): q=r.normal(size=3); q/=np.linalg.norm(q); a=r.normal(size=3); a/=np.linalg.norm(a); d+=a*np.sin(P@q*2*np.pi/(lam*r.uniform(.7,1.5))+r.uniform(0,6.3))[:,None]
    return d/math.sqrt(k)
def block(seed,n=7,cuts=9,sharp=.86,rough=.018):
    """a stone broken out of a bed: a box whose corners and edges are knocked off by random planes"""
    r=np.random.default_rng(seed); P,F=cube(n); q=np.linalg.norm(P*2,axis=1,keepdims=True); m=np.abs(P*2).max(1,keepdims=True); P=P*(sharp+(1-sharp)*m/q*1.25)
    P=P+lump(P,r,5,1.5)*.035
    for _ in range(cuts):
        k=r.normal(size=3); k[2]*=.7; k/=np.linalg.norm(k); reach=(np.abs(k)*.5).sum(); d=reach*r.uniform(.70,.93); o=P@k-d; w=o>0; P[w]-=np.outer(o[w]*.92,k)
    P=P+lump(P,r,8,.34)*rough+lump(P,r,8,.16)*rough*.5; P-=(P.max(0)+P.min(0))/2; P/=(P.max(0)-P.min(0)); return P,F

# ------------------------------------------------------------------ paving: cells between scattered points, cut to the strip
def scatter_strip(L,half,size,r,stretch=1.25):
    """points in the strip 0..L x -half..half, at least size apart (in s the distance counts less: stones lie across the way)"""
    out=[]; cell=size/1.5; grid={}
    n=int(L*2*half.max()/(size*size)*26)
    S=r.uniform(0,L,n); U=r.uniform(-1,1,n); K=r.uniform(.72,1.35,n)**1.2
    H=np.interp(S,np.linspace(0,L,len(half)),half)
    for s,u,k,h in zip(S,U*H,K,H):
        d=size*k; a,b=int(s*stretch/cell),int((u+5)/cell); ok=True
        for i in range(a-3,a+4):
            for j in range(b-3,b+4):
                for t in grid.get((i,j),()):
                    if (t[0]*stretch-s*stretch)**2+(t[1]-u)**2<(.5*(d+t[2]))**2: ok=False; break
                if not ok: break
            if not ok: break
        if ok: t=(s,u,d); grid.setdefault((a,b),[]).append(t); out.append(t)
    return np.array(out)
def cut(poly,a,b,c):
    """keep the part of a polygon where a*x+b*y<=c"""
    d=poly[:,0]*a+poly[:,1]*b-c; o=[]; n=len(poly)
    for i in range(n):
        j=(i+1)%n
        if d[i]<=0: o.append(poly[i])
        if d[i]*d[j]<0: t=d[i]/(d[i]-d[j]); o.append(poly[i]+t*(poly[j]-poly[i]))
    return np.array(o) if len(o)>2 else None
def cells(pts,lo,hi,gap,r):
    """around every point the cell that is nearer to it than to its neighbours, made smaller by the joint; lo(s), hi(s) are the edges of the strip"""
    X=pts[:,:2]; o=[]; order=np.argsort(X[:,0]); Xs=X[order]
    for i,p in enumerate(X):
        a,b=np.searchsorted(Xs[:,0],[p[0]-1.6,p[0]+1.6]); nb=Xs[a:b]; d=((nb-p)**2).sum(1); nb=nb[(d>1e-9)&(d<2.6)]; nb=nb[np.argsort(((nb-p)**2).sum(1))][:16]; g=gap*r.uniform(.6,1.7)
        q=np.array([[p[0]-.6,-3],[p[0]+.6,-3],[p[0]+.6,3],[p[0]-.6,3]],float)
        for t in nb:
            k=t-p; l=np.hypot(*k); k=k/l; q=cut(q,k[0],k[1],k@((p+t)/2)-g/2)
            if q is None: break
        if q is not None: q=cut(q,0,1,hi(p[0])-g*.3)
        if q is not None: q=cut(q,0,-1,-lo(p[0])-g*.3)
        o.append(q if q is not None and len(q)>2 else None)
    return o
def area(q): x,y=q.T; return .5*abs(np.dot(x,np.roll(y,-1))-np.dot(y,np.roll(x,-1)))
def soften(q,r,step=.07):
    """a polygon as a worn outline: corners cut, sides slightly bent, points every few centimetres"""
    n=len(q); o=[]
    for i in range(n):
        a,b,c=q[i-1],q[i],q[(i+1)%n]; k=r.uniform(.16,.34); o+= [b+(a-b)*k*.9,b+(a-b)*k*.35+(c-b)*k*.35,b+(c-b)*k*.9]
    o=np.array(o); d=np.hypot(*(np.roll(o,-1,0)-o).T); out=[]
    for i in range(len(o)):
        m=max(1,int(round(d[i]/step))); out+=[o[i]+(o[(i+1)%len(o)]-o[i])*t/m for t in range(m)]
    o=np.array(out); c=o.mean(0); v=o-c; l=np.hypot(*v.T); return o+v/np.maximum(l,1e-6)[:,None]*(r.normal(size=len(o))*.006)[:,None]
def slab(q,h,r,thick=.16,dome=.012,rough=.006):
    """points (s,u,z over the bed) and faces of one flat stone; also how far a point is inside (0 edge .. 1 middle)"""
    n=len(q); c=q.mean(0); rad=np.hypot(*(q-c).T).mean(); rings=[(1.0,-thick,0.),(1.0,h-.030,.05),(1-.012/rad,h-.012,.12),(1-.034/rad,h,.3),(.62,h+dome*.8,.7),(.30,h+dome,.95)]; P=[]; I=[]
    for k,z,e in rings:
        p=c+(q-c)*k; zz=np.full(n,z)
        if e>.02: zz=zz+r.normal(size=n)*rough*(.5+e)
        P.append(np.column_stack([p,zz])); I.append(np.full(n,e))
    P.append(np.array([[*c,h+dome]])); I.append(np.array([1.])); F=[]; a=np.arange(n); b=(a+1)%n
    for k in range(len(rings)-1): F.append(np.stack([k*n+a,k*n+b,(k+1)*n+b,(k+1)*n+a],1))
    top=(len(rings)-1)*n; T=np.stack([top+a,top+b,np.full(n,top+n),np.full(n,top+n)],1); return np.vstack(P),np.vstack(F),T[:,:3],np.concatenate(I)

# ------------------------------------------------------------------ dry walls
def pack(length,foot,top,r,w=(.2,.52),hh=(.11,.24),ds=.05):
    """fills a wall face with stones, always at the lowest place. foot, top: functions of the way along the wall. Gives rows (along, height of the middle, width, height, is top)"""
    n=max(4,int(length/ds)); x=(np.arange(n)+.5)*ds; H=foot(x)-r.uniform(.02,.12); T=top(x); out=[]; H=H.copy(); guard=0
    while guard<200000:
        guard+=1; need=T-H; k=np.where(need>.07)[0]
        if len(k)==0: break
        i=k[np.argmin(H[k]-foot(x[k]))]; a=i
        while a>0 and abs(H[a-1]-H[i])<.03 and need[a-1]>.05: a-=1
        b=i
        while b<n-1 and abs(H[b+1]-H[i])<.03 and need[b+1]>.05: b+=1
        room=(b-a+1)*ds; ww=r.uniform(*w)*r.choice([1,1,1,1.35]); 
        if room<ww*1.5: ww=room if room<w[1]*1.35 else room/2
        ww=max(ww,.10); m=max(1,int(round(ww/ds))); j0=a; j1=min(n,a+m); lev=float(np.mean(H[j0:j1])); left=float(np.mean(T[j0:j1]))-lev; h=min(r.uniform(*hh),max(.08,left+.02)); 
        if left-h<.06: h=max(.07,left)
        out.append(((j0+j1)/2*ds,lev+h/2,(j1-j0)*ds,h,left-h<.05)); H[j0:j1]=lev+h
    return np.array(out) if out else np.zeros((0,5))
