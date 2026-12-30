"""roads.py : the mountain roads. Each one finds its own way between true places: short, but never steeper than a car likes, so it swings up the slopes in bends like the real ones."""
import numpy as np, math, heapq, frame, ground as G
F=np.float32
AT={'blaouza':(-900,2130),'hadwest':(-677,2492),'hadmid':(-485,3277),'hadchit':(-549,3767),'hadeast':(-729,4368),'hadtip':(-300,3860),'bsharri':(-306,6288),'hasroun':(850,3400),'bazoun':(870,4140),'bqorqacha':(1190,4860),'kafra':(1692,6114),'cedars':(255,9500),'south':(1560,2350),'bridge':(330,7050),'ski':(-900,10700),'z1':(420,7500),'z2':(-180,7760),'z3':(640,8150),'z4':(160,8650),'high1':(-1950,4700),'high2':(-1050,5900),'high3':(-1250,7300)}
WAYS=[(('blaouza','hadwest','hadmid','hadchit','hadeast','bsharri'),1.),(('hadchit','hadtip'),.6),(('south','hasroun','bazoun','bqorqacha','bridge','bsharri'),1.),(('bqorqacha','kafra','cedars'),.9),(('bsharri','z1','z2','z3','z4','cedars','ski'),.9),(('hadeast','high1','high2','high3'),.6)]
def path(h,g,a,b,steep=.085):
    """cheapest way over the grid (16 directions)"""
    H,W=h.shape; c=g[2]; q=lambda p: (int(round((p[1]-g[1])/c)),int(round((p[0]-g[0])/c))); s=q(a); e=q(b); N=[(0,1),(1,0),(0,-1),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1),(1,2),(2,1),(-1,2),(2,-1),(1,-2),(-2,1),(-1,-2),(-2,-1)]; L=[math.hypot(*n)*c for n in N]; hh=h.tolist(); best={s:0.}; come={}; todo=[(0.,s)]; done=set()
    while todo:
        f,u=heapq.heappop(todo)
        if u in done: continue
        done.add(u)
        if u==e: break
        i,j=u; z=hh[i][j]; bu=best[u]
        for (di,dj),l in zip(N,L):
            y=i+di; x=j+dj
            if not(0<=y<H and 0<=x<W): continue
            gr=abs(hh[y][x]-z)/l; k=bu+l*(1+(gr/steep)**2.6*1.1)
            v=(y,x)
            if k<best.get(v,1e18): best[v]=k; come[v]=u; heapq.heappush(todo,(k+math.hypot(e[0]-y,e[1]-x)*c,v))
    p=[e]
    while p[-1]!=s: p.append(come[p[-1]])
    return np.array([(g[0]+j*c,g[1]+i*c) for i,j in p[::-1]],float)
def smooth_line(p,step=5.):
    for _ in range(3): q=np.empty((2*len(p)-2,2)); q[::2]=p[:-1]*.75+p[1:]*.25; q[1::2]=p[:-1]*.25+p[1:]*.75; p=np.concatenate([p[:1],q,p[-1:]])
    d=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(p,axis=0).T))]); t=np.arange(0,d[-1],step); return np.stack([np.interp(t,d,p[:,0]),np.interp(t,d,p[:,1])],-1)
def lay(land,log=print):
    """finds the roads, writes their distance (rd) and height (rz) into the grids of the land, returns the lines x y z"""
    c=20.; g=(-2600.,2100.,c); X,Y=np.meshgrid(g[0]+np.arange(int(5400/c))*c,g[1]+np.arange(int(8900/c))*c); h=G.blur(land.height(X,Y),1.); out=[]
    for names,w in WAYS:
        p=np.concatenate([path(h,g,AT[a],AT[b])[(1 if k else 0):] for k,(a,b) in enumerate(zip(names,names[1:]))]); p=smooth_line(p); z=land.height(p[:,0],p[:,1]); n=len(z); k=np.exp(-.5*(np.arange(-12,13)/5.)**2); k/=k.sum(); z=np.convolve(np.pad(z,12,mode='edge'),k,'valid'); out.append(np.column_stack([p,z])); log('road',names[0],names[-1],round(n*5/1000,1),'km')
    for Z in land.z:
        h=Z['h']; g=Z['g']; rd=np.full(h.shape,60.,F); rz=np.zeros(h.shape,F); c=g[2]; R=int(math.ceil(18/c))+1
        for p in out:
            for x,y,z in p[::max(1,int(c/5))]:
                j=int(round((x-g[0])/c)); i=int(round((y-g[1])/c))
                if not(R<i<h.shape[0]-R-1 and R<j<h.shape[1]-R-1): continue
                I=slice(i-R,i+R+1); J=slice(j-R,j+R+1); d=np.hypot(g[0]+np.arange(j-R,j+R+1)*c-x,(g[1]+np.arange(i-R,i+R+1)*c-y)[:,None]); a=rd[I,J]; m=d<a; a[m]=d[m]; rz[I,J][m]=z
        m=rd>=59; rz[m]=h[m]; Z['rd']=rd; Z['rz']=rz
    return out
