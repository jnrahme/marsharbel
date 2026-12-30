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

# ------------------------------------------------------------------ limestone: beds with joints, weathered heads
def crate(nx,ny,nz):
    """the skin of a box of nx x ny x nz cells with shared corners: points in -.5 .. .5 and faces"""
    P={}; F=[]; N=(nx,ny,nz); L=[np.linspace(-.5,.5,n+1) for n in N]
    def v(p): return P.setdefault(p,len(P))
    for ax in range(3):
        b,c=(ax+1)%3,(ax+2)%3
        for sg in (0,N[ax]):
            for i in range(N[b]):
                for j in range(N[c]):
                    q=[]
                    for u,w in ((0,0),(1,0),(1,1),(0,1)): p=[0,0,0]; p[ax]=sg; p[b]=i+u; p[c]=j+w; q.append(v(tuple(p)))
                    F.append(q if sg else q[::-1])
    K=np.array(list(P)); return np.column_stack([L[a][K[:,a]] for a in range(3)]),np.array(F)
def waves(X,r,k,lam,stretch=(1,1,1)):
    """a soft random number for every point: a sum of k waves of about lam metres"""
    d=np.zeros(len(X)); Y=X/np.asarray(stretch,float)
    for _ in range(k): q=r.normal(size=3); q/=np.linalg.norm(q); d+=np.sin(Y@q*2*np.pi/(lam*r.uniform(.65,1.5))+r.uniform(0,6.3))
    return d/math.sqrt(k/2)
def bed(seed,w,d,h,cell=.07,wear=.5):
    """a piece of a limestone bed, w x d x h metres, front toward -y, origin in the middle of the foot: level layers with open joints, worn upper edge, flutes down the face, chips and pits"""
    r=np.random.default_rng(seed); n=[max(5,min(34,int(round(v/cell)))) for v in (w,d,h)]; P,F=crate(*n); S=np.array((w,d,h)); X=P*S; q=np.abs(P*2)
    # outward direction, soft round the edges; how near to an edge
    N=np.sign(P)*q**7; N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; two=np.sort(q,1)[:,1]; edge=np.clip((two-.62)/.38,0,1)**2; top=np.clip(P[:,2]*2,0,1); side=np.clip(1-np.abs(N[:,2]),0,1); z=X[:,2]+h/2
    a=min(w,h,d); X=X-N*((edge*(.05+.10*wear*top)*a*(1+.8*waves(X,r,5,.5*a+.25)))[:,None]).clip(-.02,.30*a)
    # layers: the joints lie level and are washed out, some layers stand further out than others
    z0=0; k=0; e=np.zeros(len(X))
    while z0<h-.16:
        t=r.uniform(.16,.52); z1=min(h,z0+t); m=(z>=z0)&(z<z1); e+=m*r.normal(0,.030+.02*wear); j=z1+.02*np.sin(X[:,0]*r.uniform(1.5,4)+r.uniform(0,6)); e-=(.05+.05*r.random())*np.exp(-((z-j)/.035)**2)*np.clip(.65+.6*waves(X,r,3,1.1),0,1.3)*(z1<h-.1); z0=z1; k+=1
    e+=.030*waves(X,r,6,.75)+.020*waves(X,r,8,.30)+.022*np.abs(waves(X,r,6,.26,(1,1,5.)))*-1.*wear; X=X+N*(e*side)[:,None]; X[:,2]+=(1-side)*top*(.030*waves(X,r,5,.8)+.018*waves(X,r,7,.28)-.03*np.abs(waves(X,r,5,.22)))
    for _ in range(int(3+5*wear*w/a)):      # chips broken off by planes
        p=r.normal(size=3); p[2]=abs(p[2])*.8+.2; p[1]-=.5; p/=np.linalg.norm(p); c=np.array((r.uniform(-.5,.5)*w*1.1,-d*.5*r.uniform(.7,1.),h*(r.uniform(.2,.55))-h*.0)); o=(X-c)@p-a*r.uniform(.02,.16); near=np.exp(-(np.linalg.norm((X-c)/np.array((.55*a+.15,.6*d,.6*h)),axis=1))**4); g=(o>0); X[g]-=np.outer(o[g]*near[g]*.95,p)
    for _ in range(int(2+3*wear)):          # pits
        c=X[r.integers(len(X))]; rad=r.uniform(.05,.13); dd=np.linalg.norm(X-c,axis=1); X-=N*((rad*.75*np.clip(1-(dd/rad)**2,0,1))[:,None])
    X[:,2]+=h/2; return X,F
def head(seed,size=1.,cell=.075):
    """a weathered head of rock that looks out of the turf: round above, cut by flutes and pits; about size metres wide, origin at the foot"""
    r=np.random.default_rng(seed); w,d,h=size*r.uniform(.8,1.35),size*r.uniform(.65,1.1),size*r.uniform(.55,1.05); n=[max(6,int(v/cell/size)) for v in (w,d,h)]; P,F=crate(*n); q=np.abs(P*2); m=q.max(1,keepdims=True); B=P*m/(np.linalg.norm(P,axis=1,keepdims=True)*2+1e-9)*2*.5; k=r.uniform(.30,.62); P=P*k+B*(1-k); X=P*np.array((w,d,h)); N=P/np.linalg.norm(P,axis=1,keepdims=True); s=size
    e=.10*waves(X,r,6,.9*s)+.055*waves(X,r,8,.42*s)-.075*np.abs(waves(X,r,6,.34*s,(1,1,4.)))-.05*np.abs(waves(X,r,7,.20*s))**1.5+.02*waves(X,r,8,.16*s); X=X+N*(e*s)[:,None]
    for _ in range(6): p=r.normal(size=3); p/=np.linalg.norm(p); o=X@p-(np.abs(X@p).max()*r.uniform(.62,.9)); g=o>0; X[g]-=np.outer(o[g]*.9,p)
    X[:,2]-=X[:,2].min(); return X,F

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
def courses(length,foot,top,r,w=(.17,.52),hh=(.11,.23)):
    """a dry wall in layers: every layer has its own height, no joint stands on the joint below, here and there one stone goes through two layers, the crown is uneven. foot, top: functions of the way along the wall. Gives rows (along, height of the middle, width, height, is top)"""
    xs=np.linspace(0,length,max(4,int(length/.1))); f=foot(xs); base=np.convolve(np.pad(f,8,'edge'),np.ones(17)/17,'valid')[:len(xs)]; b=lambda x:np.interp(x,xs,base); need=float(np.max(top(xs)-base)); out=[]; z=-.12; last=np.array([-9.]); held=[]; crown=lambda x:np.interp(x,np.arange(0,length+2,.7),crest); crest=r.normal(-.02,.055,len(np.arange(0,length+2,.7)))
    while z<need+.02:
        H=r.uniform(*hh)*(1.18 if z<.15 else 1.); x=-r.uniform(0,w[1]); joints=[]; block=held; held=[]
        while x<length:
            ww=float(np.clip(np.exp(r.normal(math.log((w[0]+w[1])/2.15),.42)),w[0]*.7,w[1]*1.35)); e=x+ww; k=np.argmin(np.abs(last-e))
            if abs(last[k]-e)<.06: e=last[k]+r.choice([-1,1])*r.uniform(.06,.12); ww=max(.09,e-x)
            m=x+ww/2; hit=next((q for q in block if q[0]-.02<m<q[1]+.02),None)
            if hit: x=max(hit[1],x+.03); joints.append(x); continue
            if 0<m<length:
                T=float(top(np.array([m]))[0])+float(crown(m)); lo=float(b(m))+z; h=H*r.uniform(.90,1.08); jump=r.random()<.10 and lo+H*2<T
                if jump: h=H*r.uniform(1.7,1.95); held.append((x,x+ww))
                if lo+.045<T: h=min(h,max(.07,T-lo)); a=max(0.,x); c=min(length,x+ww); out.append(((a+c)/2,lo+h/2+r.normal(0,.008),c-a,h,lo+h>T-.04))
            x+=ww; joints.append(x)
        last=np.array(joints); z+=H
    return np.array(out) if out else np.zeros((0,5))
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
