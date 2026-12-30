"""meter.py : the judge's numbers out of full-size pictures. $P meter.py <pattern with {h}, wide pictures> ; e.g. proof/wide-{h}.jpg"""
import sys, os, numpy as np, colorsys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from sheet import read, gauss
Y=np.array([.299,.587,.114])
def fine(a):
    L=a@Y; b1=L-gauss(L,1.); b8=gauss(L,4.)-gauss(L,8.); return float(b1.std()/b8.std())
def hsv(a): mx,mn=a.max(-1),a.min(-1); d=np.maximum(mx-mn,1e-6); r,g,b=a[...,0],a[...,1],a[...,2]; h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60; return h,(mx-mn)/np.maximum(mx,1e-6),mx
def cut(a,x0,x1,y0,y1): return a[y0:y1,x0:x1]
WALL=(0,560,600,860); WALL2=(0,480,560,700); MID=(560,980,470,600)      # near wall, middle wall (without the hillside in front)
def patches(rock):
    """connected dark places in the snow: how many, how high (points)"""
    H,W=rock.shape; lab=np.zeros((H,W),np.int32); n=0; hs=[]; ws=[]
    for y in range(H):
        for x in range(W):
            if rock[y,x] and not lab[y,x]:
                n+=1; st=[(y,x)]; lab[y,x]=n; y0=y1=y; x0=x1=x; c=0
                while st:
                    j,i=st.pop(); c+=1; y0=min(y0,j); y1=max(y1,j); x0=min(x0,i); x1=max(x1,i)
                    for dj in (-1,0,1):
                        for di in (-1,0,1):
                            v,u=j+dj,i+di
                            if 0<=v<H and 0<=u<W and rock[v,u] and not lab[v,u]: lab[v,u]=n; st.append((v,u))
                if c>=6: hs.append(y1-y0+1); ws.append(x1-x0+1)
    return np.array(hs),np.array(ws)
def report(pat,hours=('dawn','day','evening','night')):
    I={h:read(pat.format(h=h)) for h in hours if os.path.exists(pat.format(h=h))}
    for n,c in (('near wall',WALL),('near wall high',WALL2),('middle wall',MID)):
        print(n.ljust(15),'detail:blotches',{h:round(fine(cut(a,*c)),2) for h,a in I.items()},end=' ')
        if 'day' in I and 'evening' in I: q=[cut(I[h],*c)@Y for h in ('day','evening')]; q=[v-gauss(v,30.) for v in q]; print('day:evening %.2f'%np.corrcoef(q[0].ravel(),q[1].ravel())[0,1],end='')
        print()
    if 'day' in I:
        a=I['day']; f=cut(a,700,985,455,615); h,s,v=hsv(f); L=f@Y*255; pale=(L>118)&(s<.34); leaf=(L<100); q=f[leaf].mean(0)*255; hl,sl,vl=hsv(f[leaf]); print('green gorge     pale rock and houses %.0f %%'%(100*pale.mean()),'plants',q.round().tolist(),'hue %.0f'%np.median(hl),'light %.0f'%(L[leaf].mean()),'whole field',(f.reshape(-1,3).mean(0)*255).round().tolist())
        L=a@Y*255; print('day             >215: %.2f %%  <16: %.2f %%'%(100*(L>215).mean(),100*(L<16).mean()),'sky at the edge',(cut(a,0,1920,0,40).reshape(-1,3).mean(0)*255).round().tolist())
        # dark places in the snow of the ridge
        tot=[]; box=((0,680,95,260),(600,1080,195,310),(1320,1510,190,237),(1516,1735,247,294))
        for b in box: q=cut(a,*b); L=q@Y; sky=(q[...,2]-q[...,0])>.22; base=gauss(L,14.); rock=(L<base-.055)&~sky; hs,ws=patches(rock); tot.append((hs,ws))
        hs=np.concatenate([t[0] for t in tot]); print('snow            dark patches',len(hs),'height p50 p90 max',np.percentile(hs,[50,90,100]).round(1).tolist())
if __name__=='__main__': report(sys.argv[1])
