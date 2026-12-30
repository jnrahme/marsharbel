"""village.py : the villages at their true places. A few hundred houses each: pale stone and plaster, flat roofs and red tiles, a church; at night windows and a few street lamps."""
import bpy, numpy as np, math, ground as G
F=np.float32
# name: middle, houses, half length along and across, share of red roofs, floors, churches (how many towers), direction of the long side if it does not follow road or slope
PLACES={'bsharri':((-306,6288),430,560,250,.42,(2,5),(2,1)),'hasroun':((870,3410),260,400,190,.74,(1,4),(1,1)),'hadchit':((-355,3862),150,215,150,.34,(1,4),(1,),-.22),'hadchit road':((-570,3780),150,640,170,.30,(2,6),()),'hadchit west':((-600,2660),55,330,170,.36,(2,5),()),'kafra':((1692,6114),170,330,160,.40,(1,3),(1,)),'bqorqacha':((1190,4860),95,300,120,.45,(1,3),(1,)),'bazoun':((891,4165),110,240,130,.5,(1,3),(1,)),'cedars':((330,9420),34,240,60,.6,(1,3),())}
WALL=np.array([(.60,.55,.46),(.66,.63,.56),(.74,.72,.68),(.50,.46,.385),(.56,.475,.36),(.45,.435,.41),(.64,.59,.50),(.70,.67,.60)],F)
TILE=np.array([(.36,.115,.060),(.30,.095,.050),(.42,.165,.085),(.26,.10,.065),(.38,.14,.075)],F)
THROW=8.      # how much stronger the lamps are for what they light than for the eye
RAW=np.array((.335,.325,.305),F)
class Soup:
    def __init__(s): s.v=[]; s.f=[]; s.c=[]; s.n=0
    def quad(s,p,c): s.v.append(np.asarray(p,F).reshape(-1,3)); k=len(s.v[-1])//4; s.f.append(np.arange(4*k).reshape(-1,4)+s.n); s.c.append(np.repeat(np.broadcast_to(np.asarray(c,F),(k,3)),4,0)); s.n+=4*k
    def mesh(s,name,mat):
        v=np.concatenate(s.v); f=np.concatenate(s.f).astype(np.int32); c=np.concatenate(s.c); me=bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,4,dtype=np.int32)); me.update(); a=me.attributes.new('col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.concatenate([c,np.ones((len(c),1),F)],1).ravel()); me.materials.append(mat); return me
def box(w,d,z0,z1):
    """the four walls of a box as quads, front first (toward -y of the house)"""
    a,b=w/2,d/2; return np.array([[(-a,-b,z0),(a,-b,z0),(a,-b,z1),(-a,-b,z1)],[(a,-b,z0),(a,b,z0),(a,b,z1),(a,-b,z1)],[(a,b,z0),(-a,b,z0),(-a,b,z1),(a,b,z1)],[(-a,b,z0),(-a,-b,z0),(-a,-b,z1),(-a,b,z1)]],float)
def turn(p,x,y,z,a): c,s=math.cos(a),math.sin(a); p=np.asarray(p,float); q=p.copy(); q[...,0]=p[...,0]*c-p[...,1]*s+x; q[...,1]=p[...,0]*s+p[...,1]*c+y; q[...,2]=p[...,2]+z; return q
def hip(w,d,z,h,o=.55): a,b=w/2+o,d/2+o; r=max(0.,a-b); return [[(-a,-b,z),(a,-b,z),(r,0,z+h),(-r,0,z+h)],[(a,b,z),(-a,b,z),(-r,0,z+h),(r,0,z+h)],[(a,-b,z),(a,b,z),(r,0,z+h),(r,0,z+h)],[(-a,b,z),(-a,-b,z),(-r,0,z+h),(-r,0,z+h)]]
def house(S,L,r,x,y,z,a,w,d,n,red,wall,tile):
    H=n*3.15; T=lambda p: turn(p,x,y,z,a); S.quad(T(box(w,d,-5.,H+(0 if red else .75))),wall*np.array([1,.97,1,.97])[:,None])
    if red: S.quad(T(hip(w,d,H,min(w,d)*.24)),tile*r.uniform(.85,1.12,(4,1)))
    else:
        S.quad(T([[(-w/2,-d/2,H+.1),(w/2,-d/2,H+.1),(w/2,d/2,H+.1),(-w/2,d/2,H+.1)]]),np.array((.33,.32,.30))*r.uniform(.8,1.25))
        S.quad(T(np.array(box(w-.5,d-.5,H+.1,H+.75))[:,::-1]),wall*.8)
        if r.random()<.55: u,v=r.uniform(-w*.3,w*.3),r.uniform(-d*.25,d*.25); q=box(2.6,3.,H,H+2.4); q[...,0]+=u; q[...,1]+=v; S.quad(T(q),wall*.95); S.quad(T([[(u-1.3,v-1.5,H+2.4),(u+1.3,v-1.5,H+2.4),(u+1.3,v+1.5,H+2.4),(u-1.3,v+1.5,H+2.4)]]),(.35,.34,.32))
    for side,(len_,off) in enumerate(((w,d/2),(d,w/2),(w,d/2),(d,w/2))):
        m=max(1,int(len_/3.1)); f=(np.arange(m)+.5)/m*len_-len_/2; e=off+.06; big=side==0 and r.random()<.6
        for k in range(n):
            zz=k*3.15+1.0; ww=.95 if big else .55; hh=1.9 if big else 1.35; zb=k*3.15+.25 if big else zz; keep=r.random(m)<.86; u=f[keep]
            if not len(u): continue
            def panes(e): 
                q=np.stack([np.stack([u-ww,np.full_like(u,-e),np.full_like(u,zb)],-1),np.stack([u+ww,np.full_like(u,-e),np.full_like(u,zb)],-1),np.stack([u+ww,np.full_like(u,-e),np.full_like(u,zb+hh)],-1),np.stack([u-ww,np.full_like(u,-e),np.full_like(u,zb+hh)],-1)],1); b=side*math.pi/2; c,s=math.cos(b),math.sin(b); o=q.copy(); o[...,0]=q[...,0]*c-q[...,1]*s; o[...,1]=q[...,0]*s+q[...,1]*c; return o
            S.quad(T(panes(e)),np.array((.045,.05,.055))*r.uniform(.6,1.8,(len(u),1))); lit=r.random(len(u))
            if side!=2 or True: L.append((T(panes(e+.05)),lit,r.random(len(u))))
        if big and n>1:
            for k in range(1,n): q=box(len_*.92,1.5,k*3.15-.22,k*3.15+.0); q[...,1]-=off+.75; S.quad(T(q),wall*1.02); S.quad(T([[(-len_*.46,-off-1.5,k*3.15),(len_*.46,-off-1.5,k*3.15),(len_*.46,-off,k*3.15),(-len_*.46,-off,k*3.15)]]),wall*.9); S.quad(T([[(-len_*.46,-off-1.5,k*3.15-.22),(-len_*.46,-off,k*3.15-.22),(len_*.46,-off,k*3.15-.22),(len_*.46,-off-1.5,k*3.15-.22)]]),wall*.7)
def church(S,L,r,x,y,z,a,towers):
    w,d,H=12.,24.,9.; c=np.array((.55,.50,.41),F); t=np.array((.40,.13,.068),F); T=lambda p: turn(p,x,y,z,a); S.quad(T(box(w,d,-5,H)),c); a2,b=w/2+.5,d/2+.4; S.quad(T([[(-a2,-b,H),(0,-b,H+4.4),(0,b,H+4.4),(-a2,b,H)],[(a2,b,H),(0,b,H+4.4),(0,-b,H+4.4),(a2,-b,H)]]),t); S.quad(T([[(-w/2,-d/2,H),(w/2,-d/2,H),(0,-d/2,H+4),(0,-d/2,H+4)],[(w/2,d/2,H),(-w/2,d/2,H),(0,d/2,H+4),(0,d/2,H+4)]]),c)
    for k in range(towers):
        u=0 if towers==1 else (-5.2 if k==0 else 5.2); h=21. if towers==2 else 17.; q=box(4.4,4.4,-5,h); q[...,0]+=u+(w/2+2 if towers==1 else 0); q[...,1]-=d/2-(0 if towers==1 else -1); S.quad(T(q),c*1.05); o=np.array((u+(w/2+2 if towers==1 else 0),-(d/2-(0 if towers==1 else -1)))); e=2.5; top=(o[0],o[1],h+(9 if towers==2 else 5)); S.quad(T([[(o[0]-e,o[1]-e,h),(o[0]+e,o[1]-e,h),top,top],[(o[0]+e,o[1]-e,h),(o[0]+e,o[1]+e,h),top,top],[(o[0]+e,o[1]+e,h),(o[0]-e,o[1]+e,h),top,top],[(o[0]-e,o[1]+e,h),(o[0]-e,o[1]-e,h),top,top]]),t)
        for s in range(4): g=box(1.3,4.5,h-5.5,h-1.6) if s==0 else box(4.5,1.3,h-5.5,h-1.6); g[...,0]+=o[0]; g[...,1]+=o[1]; S.quad(T(g),(.05,.05,.05)) if s<2 else None
    if towers==2:      # a dome over the crossing
        n=10
        for i in range(4):
            t0,t1=i/4*math.pi/2,(i+1)/4*math.pi/2
            for j in range(n):
                p0,p1=j/n*2*math.pi,(j+1)/n*2*math.pi; f=lambda t_,p_: (5.2*math.cos(t_)*math.cos(p_),4+5.2*math.cos(t_)*math.sin(p_),H+4.6+5.6*math.sin(t_)); S.quad(T([[f(t0,p0),f(t0,p1),f(t1,p1),f(t1,p0)]]),t)
        q=[[(5.2*math.cos(j/n*6.283),4+5.2*math.sin(j/n*6.283),H),(5.2*math.cos((j+1)/n*6.283),4+5.2*math.sin((j+1)/n*6.283),H),(5.2*math.cos((j+1)/n*6.283),4+5.2*math.sin((j+1)/n*6.283),H+4.6),(5.2*math.cos(j/n*6.283),4+5.2*math.sin(j/n*6.283),H+4.6)] for j in range(n)]; S.quad(T(q),c)
    u=np.linspace(-d*.36,d*.36,5)
    for s in (-1,1): S.quad(T(np.stack([np.stack([np.full(5,s*(w/2+.06)),u-.6*s,np.full(5,3.)],-1),np.stack([np.full(5,s*(w/2+.06)),u+.6*s,np.full(5,3.)],-1),np.stack([np.full(5,s*(w/2+.06)),u+.6*s,np.full(5,6.6)],-1),np.stack([np.full(5,s*(w/2+.06)),u-.6*s,np.full(5,6.6)],-1)],1)),(.05,.055,.065))
def plan(land,roads,log=print):
    """where every house stands: x y z turn width depth floors red wall tile"""
    r=np.random.default_rng(12); H=[]; C=[]; R=np.concatenate(roads); cell={}; 
    def free(x,y,d):
        i,j=int(x//20),int(y//20)
        for a in (-1,0,1):
            for b in (-1,0,1):
                for (u,v,e) in cell.get((i+a,j+b),()):
                    if (u-x)**2+(v-y)**2<((d+e)*.5)**2: return False
        return True
    def take(x,y,d): cell.setdefault((int(x//20),int(y//20)),[]).append((x,y,d))
    gc=5.; gx0,gy0=-3000.,2200.; X,Y=np.meshgrid(gx0+np.arange(1200)*gc,gy0+np.arange(1560)*gc); Q=land.height(X,Y); GY,GX=np.gradient(G.blur(Q,1.4),gc); Q=Q.tolist(); GX=GX.tolist(); GY=GY.tolist()
    def ground(x,y): j=(x-gx0)/gc; i=(y-gy0)/gc; j=min(1198.,max(0.,j)); i=min(1558.,max(0.,i)); a=int(i); b=int(j); u=j-b; v=i-a; return (Q[a][b]*(1-u)+Q[a][b+1]*u)*(1-v)+(Q[a+1][b]*(1-u)+Q[a+1][b+1]*u)*v,GX[a][b],GY[a][b]
    # distance to the next road, looked up in cells
    rc={}
    for u,v in R[:,:2].tolist(): rc.setdefault((int(u//30),int(v//30)),[]).append((u,v))
    def off(x,y):
        i,j=int(x//30),int(y//30); return min((math.hypot(u-x,v-y) for a in (-1,0,1) for b in (-1,0,1) for u,v in rc.get((i+a,j+b),())),default=99.)
    for name,((cx,cy),n,la,lb,red,fl,ch,*way) in PLACES.items():
        near=R[np.hypot(R[:,0]-cx,R[:,1]-cy)<la*1.25]; _,gx,gy=ground(cx,cy); t0=math.atan2(gx,-gy) if math.hypot(gx,gy)>.03 else math.atan2(1,0)      # along the contour
        if len(near)>8: q=near[:,:2]-near[:,:2].mean(0); w,v=np.linalg.eigh(q.T@q); t0=math.atan2(v[1,1],v[0,1])
        if way: t0=way[0]; near=near[:0]
        for k,tw in enumerate(ch):
            for _ in range(60):
                x=cx+r.normal(0,la*.16)+(k*la*.4); y=cy+r.normal(0,la*.16); h,gx,gy=ground(x,y)
                if math.hypot(gx,gy)<.38 and off(x,y)>16 and free(x,y,34): take(x,y,34); C.append((x,y,h,math.atan2(-gy,-gx)+math.pi/2+r.normal(0,.2),tw)); break
        made=0; tries=0
        while made<n and tries<n*26:
            tries+=1; core=r.random()
            if len(near)>8 and core<.50: k=int(r.integers(len(near)-1)); p=near[k]; q=near[k+1]; d=(q-p)[:2]; L=math.hypot(d[0],d[1])+1e-6; side=r.choice((-1,1))*r.uniform(10,30); x=p[0]-d[1]/L*side; y=p[1]+d[0]/L*side; keep=math.exp(-((x-cx)**2+(y-cy)**2)/(2*(la*.62)**2))
            else: a,b=r.normal(0,la*.42),r.normal(0,lb*.50); x=cx+a*math.cos(t0)-b*math.sin(t0); y=cy+a*math.sin(t0)+b*math.cos(t0); keep=1
            if r.random()>keep: continue
            h,gx,gy=ground(x,y); s=math.hypot(gx,gy); far=math.hypot(x-cx,y-cy)/la
            if s>.62: continue
            w=r.uniform(10,17); d=r.uniform(9,13); f=int(np.clip(round(r.triangular(fl[0],fl[0]+.6,fl[1]+.4)*(1.05-.3*far)),1,fl[1]))
            if f>=4: w=r.uniform(14,21); d=r.uniform(11,14)
            if off(x,y)<5+d*.5 or not free(x,y,max(w,d)*1.12+1.5): continue
            take(x,y,max(w,d)*1.12+1.5); a=(math.atan2(-gy,-gx) if s>.05 else t0)+math.pi/2+r.normal(0,.16); H.append((x,y,h-.4,a,w,d,f,r.random()<red*(1.15 if f<4 else .35),r.integers(len(WALL)),r.integers(len(TILE)))); made+=1
        log('village',name,made,'houses')
    # single farms and houses along the roads
    made=0
    for _ in range(2600):
        if made>=130: break
        p=R[r.integers(len(R)-1)]; side=r.choice((-1,1))*r.uniform(11,70); x=p[0]+r.normal(0,1)*side; y=p[1]+side; h,gx,gy=ground(x,y); s=math.hypot(gx,gy)
        if s>.5 or h>640 or off(x,y)<11 or not free(x,y,46): continue
        take(x,y,30); w=r.uniform(9,15); d=r.uniform(8,11); H.append((x,y,h-.4,math.atan2(-gy,-gx)+math.pi/2+r.normal(0,.2),w,d,int(r.integers(1,4)),r.random()<.5,r.integers(len(WALL)),r.integers(len(TILE)))); made+=1
    log('houses',len(H),'churches',len(C)); return H,C
def materials(light):
    m=bpy.data.materials.new('VALLEY houses'); m.use_nodes=True; t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value=.9; b.inputs['Specular IOR Level'].default_value=.0; a=t.nodes.new('ShaderNodeAttribute'); a.attribute_name='col'; c,g=light.air(t,a.outputs['Color']); t.links.new(c,b.inputs['Base Color']); t.links.new(g,b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1
    # lit windows and lamps: attribute lamp = colour, when = 0..1 (small ones are lit first)
    g=bpy.data.node_groups.get('LAMPS')
    if not g:
        g=bpy.data.node_groups.new('LAMPS','ShaderNodeTree'); g.interface.new_socket('Power',in_out='OUTPUT',socket_type='NodeSocketFloat'); g.interface.new_socket('Share',in_out='OUTPUT',socket_type='NodeSocketFloat'); o=g.nodes.new('NodeGroupOutput')
        for i,k in enumerate(('POWER','SHARE')): v=g.nodes.new('ShaderNodeValue'); v.name=v.label=k; v.outputs[0].default_value=1; g.links.new(v.outputs[0],o.inputs[i])
    l=bpy.data.materials.new('VILLAGE lamps'); l.use_nodes=True; t=l.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); e=t.nodes.new('ShaderNodeEmission'); a=t.nodes.new('ShaderNodeAttribute'); a.attribute_name='lamp'; w=t.nodes.new('ShaderNodeAttribute'); w.attribute_name='when'; n=t.nodes.new('ShaderNodeGroup'); n.node_tree=g; q=t.nodes.new('ShaderNodeMath'); q.operation='LESS_THAN'; t.links.new(w.outputs['Factor'],q.inputs[0]); t.links.new(n.outputs['Share'],q.inputs[1]); k=t.nodes.new('ShaderNodeMath'); k.operation='MULTIPLY'; t.links.new(q.outputs[0],k.inputs[0]); t.links.new(n.outputs['Power'],k.inputs[1])
    lp=t.nodes.new('ShaderNodeLightPath'); mr=t.nodes.new('ShaderNodeMath'); mr.operation='MULTIPLY_ADD'; t.links.new(lp.outputs['Is Camera Ray'],mr.inputs[0]); mr.inputs[1].default_value=1-THROW; mr.inputs[2].default_value=THROW; k2=t.nodes.new('ShaderNodeMath'); k2.operation='MULTIPLY'; t.links.new(k.outputs[0],k2.inputs[0]); t.links.new(mr.outputs[0],k2.inputs[1])
    c,_=light.air(t,a.outputs['Color']); t.links.new(c,e.inputs[0]); t.links.new(k2.outputs[0],e.inputs[1]); tr=t.nodes.new('ShaderNodeBsdfTransparent'); mx=t.nodes.new('ShaderNodeMixShader'); t.links.new(q.outputs[0],mx.inputs[0]); t.links.new(tr.outputs[0],mx.inputs[1]); t.links.new(e.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0]); return m,l
def build(land,roads,light,coll,lamps,log=print):
    H,C=plan(land,roads,log); r=np.random.default_rng(21); S=Soup(); L=[]; m,lm=materials(light); q=np.random.default_rng(22)
    for x,y,z,a,w,d,n,red,wc,tc in H:
        raw=not red and q.random()<.34      # about every fifth house is raw grey concrete, as everywhere in Lebanon
        house(S,L,r,x,y,z,a,w,d,n,red,(RAW if raw else WALL[wc])*r.uniform(.82,1.12),TILE[tc]*r.uniform(.8,1.15))
    for x,y,z,a,tw in C: church(S,L,r,x,y,z,a,tw)
    o=bpy.data.objects.new('VILLAGES',S.mesh('VILLAGES',m)); coll.objects.link(o)
    # windows: warm, a few cool; a third of the houses is dark
    q=np.concatenate([a for a,_,_ in L]); w=np.concatenate([b for _,b,_ in L]).astype(F); t=np.concatenate([c for _,_,c in L]); keep=w<.34; q,w,t=q[keep],w[keep]/.34,t[keep]; col=np.where((t<.62)[:,None],np.array((1.,.43,.12)),np.where((t<.94)[:,None],np.array((1.,.60,.27)),np.array((.82,.92,1.))))*(.35+1.0*((t*7.3)%1.)**1.5)[:,None]*9
    # street lamps along the roads in the villages
    P=[]; R=[]
    for p in roads:
        for i in range(0,len(p),7):
            x,y,z=p[i]; near=min(math.hypot(x-c[0][0],y-c[0][1])/c[2] for k,c in PLACES.items() if k!='cedars')
            if near<.95 and r.random()<1.15-near*.7: s=r.choice((-1,1)); b=p[min(len(p)-1,i+1)]-p[max(0,i-1)]; e=math.hypot(b[0],b[1])+1e-6; P.append((x-b[1]/e*4.6*s,y+b[0]/e*4.6*s,z+6.2)); R.append(r.random())
    P=np.array(P); rad=.50; oct=np.array([(1,0,0),(0,1,0),(-1,0,0),(0,-1,0),(0,0,1),(0,0,-1)],float)*rad; fc=[(0,1,4,4),(1,2,4,4),(2,3,4,4),(3,0,4,4),(1,0,5,5),(2,1,5,5),(3,2,5,5),(0,3,5,5)]; ql=np.concatenate([P[:,None,None]+oct[np.array(fc)][None]]).reshape(-1,4,3); cl=np.repeat(np.where((np.array(R)<.72)[:,None],np.array((1.,.50,.16)),np.array((.95,.93,.88)))*13,8,0); wl=np.repeat(np.array(R)*.9,8)
    def quiet(c):      # the lights of Hasroun lie just behind the bell and the cross of the chapel: there only one in five burns
        a=c[:,0]/c[:,1]; e=c[:,2]/c[:,1]; return ~((a>.122)&(a<.194)&(e>.002)&(e<.038)&(r.random(len(c))>.2))
    kq=quiet(q.mean(1)); q,w,col=q[kq],w[kq],col[kq]; kl=quiet(ql.reshape(len(P),-1,3).mean(1)); ql=ql.reshape(len(P),8,4,3)[kl].reshape(-1,4,3); cl=cl.reshape(len(P),8,3)[kl].reshape(-1,3); wl=wl.reshape(len(P),8)[kl].ravel()
    v=np.concatenate([q.reshape(-1,3),ql.reshape(-1,3)]).astype(F); c=np.repeat(np.concatenate([col,cl]),4,0).astype(F); wh=np.repeat(np.concatenate([w,wl]),4).astype(F); n=len(v)//4; me=bpy.data.meshes.new('VILLAGE_LAMPS'); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(4*n); me.loops.foreach_set('vertex_index',np.arange(4*n,dtype=np.int32)); me.polygons.add(n); me.polygons.foreach_set('loop_start',np.arange(0,4*n,4,dtype=np.int32)); me.update(); a=me.attributes.new('lamp','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.concatenate([c,np.ones((len(c),1),F)],1).ravel()); a=me.attributes.new('when','FLOAT','POINT'); a.data.foreach_set('value',wh); me.materials.append(lm); ol=bpy.data.objects.new('VILLAGE_LAMPS',me); lamps.objects.link(ol)
    for i,(x,y,z,a_,tw) in enumerate(C):      # the front of each church is lit from below
        c,s_=math.cos(a_),math.sin(a_); g=bpy.data.lights.new('VILLAGE_CHURCH_%02d'%i,'SPOT'); g.energy=10000; g.color=(1.,.74,.44); g.spot_size=math.radians(95); g.spot_blend=.6; g.shadow_soft_size=.6; o=bpy.data.objects.new(g.name,g); u,v=(3. if tw==1 else 0.),-12.-17.; o.location=(x+u*c-v*s_,y+u*s_+v*c,z+1.8); import mathutils; o.rotation_euler=(mathutils.Vector((x,y,z+9.))-o.location).to_track_quat('-Z','Y').to_euler(); lamps.objects.link(o)
    log('windows lit at most',len(q),'street lamps',len(P)); return H,C
