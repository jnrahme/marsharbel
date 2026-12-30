"""flora.py : the plants of the slope in numbers: kermes oak scrub, bushes that are still bare in March, cushions of thorny burnet and thyme, almond trees in flower, turf. numpy only.
Every function gives points, faces (four corners each) and values at the points. They are made for a look from 80 to 180 metres: a leaf is about one point of the picture, sprays of leaves are two to five."""
import numpy as np, math

def unit(v): return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
def ball(r,n,up=0.):
    """n directions, evenly spread, drawn upward by up"""
    v=r.normal(size=(n,3)); v[:,2]+=up; return unit(v)
def cards(C,N,l,w,r,fold=.0):
    """one small four cornered leaf at every place C that looks along N, l long and w wide (half sizes)"""
    t=unit(np.cross(N,r.normal(size=C.shape))); s=np.cross(N,t); l=np.broadcast_to(l,len(C))[:,None]; w=np.broadcast_to(w,len(C))[:,None]; P=np.stack([C-t*l,C+s*w-N*fold*w,C+t*l,C-s*w-N*fold*w],1); return P.reshape(-1,3),np.arange(len(C)*4).reshape(-1,4)
def tubes(A,B,ra,rb,sides=3):
    """thin tapering sticks from A to B"""
    n=len(A); d=unit(B-A); q=np.where(np.abs(d[:,2:3])<.9,np.array([[0,0,1.]]),np.array([[1.,0,0]])); u=unit(np.cross(d,q)); v=np.cross(d,u); P=[]
    for X,rr in ((A,ra),(B,rb)):
        for k in range(sides): a=2*math.pi*k/sides; P.append(X+(u*math.cos(a)+v*math.sin(a))*np.broadcast_to(rr,n)[:,None])
    P=np.stack(P,1).reshape(-1,3); b=np.arange(n)[:,None]*2*sides; F=np.concatenate([np.stack([b[:,0]+k,b[:,0]+(k+1)%sides,b[:,0]+sides+(k+1)%sides,b[:,0]+sides+k],1) for k in range(sides)]); return P,F
def together(parts):
    """parts: (points, faces, {name: values}) in one mesh; what a part does not have is 0 there"""
    P=np.vstack([p[0] for p in parts]); F=[]; b=0; names=sorted({k for p in parts for k in p[2]}); V={k:[] for k in names}
    for p in parts:
        F.append(p[1]+b); b+=len(p[0])
        for k in names: v=p[2].get(k,0.); V[k].append(np.broadcast_to(np.asarray(v,float),len(p[0])))
    return P,np.vstack(F),{k:np.concatenate(v) for k,v in V.items()}

def shrub(seed,R=.8,H=1.,leaf=.034,spray=.10,sprays=520,leaves=11,lobes=9,rough=.16):
    """evergreen oak scrub: a hummock out of lobes, every lobe covered with sprays of leaves, dark inside. R half width, H height. Values: b chance of the leaf, s chance of the spray, h height 0..1, core 1 = dark inside"""
    r=np.random.default_rng(seed); k=lobes; a=r.uniform(0,6.283,k); q=np.sqrt(r.uniform(0,1,k))*R*.74; q[0]=.18*R; c=np.column_stack([q*np.cos(a),q*np.sin(a)*.80,np.zeros(k)]); big=np.exp(r.normal(-.02,.24,k)); rad=np.column_stack([r.uniform(.27,.46,k)*R,r.uniform(.27,.44,k)*R,r.uniform(.24,.42,k)*H])*big[:,None]; c[:,2]=np.clip(H*r.uniform(.30,.92,k)*(1-.50*(q/R)**2)-rad[:,2]*.8,.10*H,None); c[0,2]=H-rad[0,2]*1.05
    # places of the sprays on the outer skin
    w=rad.prod(1)**(2/3); i=r.choice(k,sprays*3,p=w/w.sum()); u=ball(r,sprays*3,.35); p=c[i]+u*rad[i]*(1+r.normal(-.02,rough,(sprays*3,1))*.6); inside=np.zeros(len(p),bool)
    for j in range(k): inside|=(j!=i)&(np.linalg.norm((p-c[j])/rad[j],axis=1)<.86)
    ok=~inside&(p[:,2]>.02); p,u=p[ok][:sprays],u[ok][:sprays]; n=len(p); s=r.random(n); m=np.repeat(np.arange(n),leaves); d=r.normal(size=(len(m),3))*np.array((1,1,.7)); C=p[m]+d*spray*.5*r.uniform(.6,1.25,(n,1))[m]; N=unit(u[m]*.75+r.normal(size=(len(m),3))*.75+np.array((0,0,.35))); L=leaf*r.uniform(.65,1.35,len(m)); X,F=cards(C,N,L,L*.62,r); b=np.repeat(r.random(len(m)),4)
    parts=[(X,F,dict(b=b,s=np.repeat(s[m],4),h=np.clip(X[:,2]/H,0,1)))]
    # the dark inside: low, rough balls
    for j in range(k):
        nu,nv=8,5; a=np.linspace(0,2*math.pi,nu,endpoint=False); e=np.linspace(-.9,1.2,nv); G=np.array([(math.cos(x)*math.cos(y),math.sin(x)*math.cos(y),math.sin(y)) for y in e for x in a])*rad[j]*.80*(1+r.normal(0,.06,(nu*nv,1)))+c[j]; G[:,2]=np.maximum(G[:,2],0.); f=np.array([(v*nu+x,v*nu+(x+1)%nu,(v+1)*nu+(x+1)%nu,(v+1)*nu+x) for v in range(nv-1) for x in range(nu)]+[((nv-1)*nu,(nv-1)*nu+2,(nv-1)*nu+4,(nv-1)*nu+6)]); parts.append((G,f,dict(core=1.,h=np.clip(G[:,2]/H,0,1))))
    return together(parts)

def grow(r,A,D,l,ra,levels,split,spread,up,bend=.18,wide=1.):
    """sticks that divide again and again: gives the pieces (from, to, radius below, radius above, level) and the ends of the last ones"""
    seg=[]; P,U,rad,L=[np.asarray(v,float) for v in (A,D,ra,l)]
    for lv in range(levels):
        n=len(P); m=3
        for q in range(m): U=unit(U+r.normal(size=(n,3))*bend+np.array((0,0,up))*.30); Q=P+U*(L/m)[:,None]; r1=rad*(1-.13); seg.append((P,Q,rad,r1,np.full(n,lv))); P,rad=Q,r1
        if lv==levels-1: break
        k=split[lv]; i=np.repeat(np.arange(n),k); V=unit(np.cross(U[i],r.normal(size=(len(i),3)))); t=np.radians(r.uniform(*spread[lv],len(i)))[:,None]; U=unit(U[i]*np.cos(t)+V*np.sin(t)*np.array((wide,wide,1.))+np.array((0,0,up*.25))); back=r.uniform(0,.55,len(i))*(np.tile(np.arange(k),n)>0); P=P[i]-(P[i]-seg[-m][0][i])*back[:,None]; L=L[i]*r.uniform(.52,.86,len(i)); rad=rad[i]*r.uniform(.50,.74,len(i))
    return [np.concatenate([s[j] for s in seg]) for j in range(5)],P,U
def bare(seed,R=.8,H=1.5,stems=11,thick=.017):
    """a bush without leaves: many grey brown rods that divide. Values: b chance of the stick, t 0 below .. 1 tip"""
    r=np.random.default_rng(seed); a=r.uniform(0,6.283,stems); t=np.radians(r.uniform(4,46,stems)); D=np.column_stack([np.sin(t)*np.cos(a)*R/H*1.5,np.sin(t)*np.sin(a)*R/H*1.5,np.cos(t)]); A=np.column_stack([r.normal(0,.07,(stems,2)),np.zeros(stems)-.05]); S,E,U=grow(r,A,unit(D),H*r.uniform(.34,.50,stems),thick*r.uniform(.7,1.2,stems),4,(4,4,3),((14,40),(16,46),(18,55)),.35,.13)
    X,F=tubes(S[0],S[1],np.maximum(S[2],.0042),np.maximum(S[3],.0036)); n=len(S[0]); return together([(X,F,dict(b=np.repeat(r.random(n),6),t=np.repeat(S[4]/3.,6)))])
def almond(seed,H=3.6,trunk=1.15,flowers=5200,size=.030,gaps=.45):
    """an old almond tree in flower: short leaning trunk, limbs that rise, blossom in loose clouds with the dark twigs between. Values: wood 1, b chance of the flower, s chance of the cloud"""
    r=np.random.default_rng(seed); lean=np.array((r.normal(0,.16),r.normal(0,.12),1.)); k=int(r.integers(3,6)); A=np.array([[0,0,-.15]]); T,E,U=grow(r,A,unit(lean)[None],np.array([trunk+.15]),np.array([.115]),1,(),(),.2,.10); a=np.arange(k)*2*math.pi/k+r.uniform(0,6.3)+r.normal(0,.3,k); t=np.radians(r.uniform(26,58,k)); D=np.column_stack([np.sin(t)*np.cos(a),np.sin(t)*np.sin(a),np.cos(t)]); h=H-trunk
    S,E,U=grow(r,np.repeat(E,k,0)-np.array((0,0,1.))*r.uniform(0,.18,(k,1)),D,h*r.uniform(.40,.56,k),.062*r.uniform(.75,1.1,k),4,(4,4,4),((18,44),(20,52),(20,60)),.38,.13,1.15)
    X,F=tubes(np.vstack([T[0],S[0]]),np.vstack([T[1],S[1]]),np.maximum(np.r_[T[2],S[2]],.0055),np.maximum(np.r_[T[3],S[3]],.0045),5); parts=[(X,F,dict(wood=1.))]
    m=S[4]>=2; p0,p1=S[0][m],S[1][m]; keep=r.random(len(p0))>gaps*np.clip(.6+.8*np.sin(p0@r.normal(size=3)*2.6+r.uniform(0,6)),0,1.6); p0,p1=p0[keep],p1[keep]; c=np.repeat(np.arange(len(p0)),max(1,flowers//len(p0)//3)); q=p0[c]+(p1[c]-p0[c])*r.random((len(c),1)); s=r.random(len(c)); i=np.repeat(np.arange(len(c)),3); C=q[i]+r.normal(0,.034,(len(i),3)); L=size*r.uniform(.7,1.3,len(i)); Y,G=cards(C,ball(r,len(i),.4),L,L*.9,r); parts.append((Y,G,dict(b=np.repeat(r.random(len(i)),4),s=np.repeat(s[i],4)))); return together(parts)
def cushion(seed,R=.26,H=.24,n=150,leaf=.020,open_=.0):
    """a low hummock of thorny burnet or thyme"""
    r=np.random.default_rng(seed); u=ball(r,n*2,.6); u=u[u[:,2]>-.05][:n]; bump=1+.16*np.sin(u@np.array((3.1,1.7,.4))+r.uniform(0,6))+.10*np.sin(u@np.array((-2.3,4.9,1.4))+r.uniform(0,6)); p=u*np.array((R,R*.92,H))*(bump*r.uniform(.86,1.04,len(u)))[:,None]; s=r.random(len(p)); m=np.repeat(np.arange(len(p)),3); C=p[m]+r.normal(0,leaf*1.1,(len(m),3)); C[:,2]=np.maximum(C[:,2],0); N=unit(u[m]+r.normal(size=(len(m),3))*.7); L=leaf*r.uniform(.7,1.4,len(m)); X,F=cards(C,N,L,L*.7,r); parts=[(X,F,dict(b=np.repeat(r.random(len(m)),4),s=np.repeat(s[m],4),h=np.clip(X[:,2]/H,0,1)))]
    nu,nv=7,3; a=np.linspace(0,2*math.pi,nu,endpoint=False); G=np.array([(math.cos(x)*math.cos(y)*R*.84,math.sin(x)*math.cos(y)*R*.78,math.sin(y)*H*.84) for y in (0.,.65,1.25) for x in a]); f=np.array([(v*nu+x,v*nu+(x+1)%nu,(v+1)*nu+(x+1)%nu,(v+1)*nu+x) for v in range(nv-1) for x in range(nu)]+[(2*nu,2*nu+2,2*nu+4,2*nu+6)]); parts.append((G,f,dict(core=1.,h=np.clip(G[:,2]/H,0,1)))); return together(parts)
def tuft(seed,n,height,spread,disc,width,droop=.35,stiff=1.7):
    """a tuft of turf: n bent blades; t: 0 at the root, 1 at the tip; b: number of the blade as chance"""
    r=np.random.default_rng(seed); ph=r.uniform(0,2*math.pi,n); q=np.sqrt(r.random(n))*disc; th=r.uniform(0,2*math.pi,n); bx,by=q*np.cos(th),q*np.sin(th); ph=np.where(r.random(n)<.55,th+r.normal(0,.7,n),ph); H=height*r.uniform(.45,1.15,n); D=spread*r.uniform(.25,1.15,n); tt=np.array([0,.45,1.]); W=width*r.uniform(.7,1.35,n); P=[];T=[]
    for t in tt:
        o=D*t**stiff; z=H*(t-droop*t**2.6*np.minimum(1.,D/spread)); w=W*(1-t)**.55; a=ph+math.pi/2; tw=.45*np.sin(ph*3); cx,cy=bx+o*np.cos(ph),by+o*np.sin(ph)
        for sg in (-1,1): P.append(np.column_stack([cx+sg*w*np.cos(a+tw)/2,cy+sg*w*np.sin(a+tw)/2,z])); T.append(np.full(n,t))
    k=np.arange(n); F=[np.stack([k+2*j*n,k+(2*j+1)*n,k+(2*j+3)*n,k+(2*j+2)*n],1) for j in range(len(tt)-1)]; b=r.random(n)[np.tile(k,2*len(tt))]; return np.vstack(P),np.vstack(F),dict(t=np.concatenate(T),b=b)
