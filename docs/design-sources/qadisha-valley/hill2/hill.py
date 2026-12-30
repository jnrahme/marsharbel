"""hill.py : builds the near hillside with the way to the chapel and saves hill.blend (collection HILL). Second round.
Blender -b --factory-startup --python hill.py [-- quick] ; needs the free models and pictures of D/terrain/assets and hill2/assets (fetch.py).
In HILL: ground, beds of limestone, field walls, way, plants; curve PATH; LANTERN_nn, LANTERN_GLOW_nn, LANTERN_LIGHT_nn; empties CHAPEL_SPOT and CEDAR_SPOT_nn; the lamp HILL_FILL and the cloud HILL_CLOUD, both off until hill.set_hour(name) is called instead of light.set_hour(name)."""
import sys; T='/marsharbel-work/Motion-2026-12-29/terrain/'; sys.path[:0]=[T,T+'hill2']
import bpy, numpy as np, math, mathutils, time, frame, shape as S, stones as K, flora as F, kit
from kit import Mat, mesh, obj, scatter, models
QUICK='quick' in sys.argv; t0=time.time()
def say(*a): print('[hill %5.1f]'%(time.time()-t0),*a,flush=True)
rnd=np.random.default_rng

# where the cedars stand, for use.cedars(plan=hill.CEDAR_PLAN) of the neighbour: tree, x, y, height, turn. The tall one stands before the right end of the house, the group behind it steps down toward the bell
CEDAR_PLAN=[('CEDAR_5_TALL',39.4,170.4,16.5,270),('CEDAR_6_OLD',16.4,195.0,15.0,45),('CEDAR_3_GROWN',20.6,190.0,10.5,135),('CEDAR_4_GROWN',25.5,202.0,9.0,0),('CEDAR_4_GROWN',59.0,170.0,11.0,180),('CEDAR_2_YOUNG',-17.5,153.0,8.5,0)]
CRAGS=[(-14.2,157.6,6,1.45),(-21.6,149.6,7,1.7),(-27.5,142.,6,1.9),(-33.5,133.5,6,2.0),(-7.8,163.4,3,.7)]      # bare rock on the edge above the gorge: x, y, pieces, size
# small trees that belong to the hill: x, y, kind, size. The almonds stand in a loose row on the field behind the wall at -11.7
ROW=dict(x=(30.5,58.5),wall=2,n=8,back=(1.6,3.0))
OAKS=[(49.5,167.0,1.15),(63.5,172.0,1.25),(29.5,120.8,.95),(-20.2,142.0,.85),(-17.8,126.4,.95),(45.8,174.4,.62),(48.4,175.2,.70),(51.2,175.9,.80),(55.0,139.5,1.0),(-26.0,133.0,.8)]
THICKETS=[(40.5,163.5,3.,2.2,.8),(47,131,4.5,3.5,.7),(31.5,118.8,3.8,4.,1.),(28,108.5,4,3.5,.8),(-21.5,131.5,3.4,4,.9),(-12.5,115.5,3.5,4,.8),(57,160,6,4.5,.8),(70,172,7,6,.9),(48,171.,4,3,.7),(24.5,139.5,2.6,2.0,.6),(-24.5,122,4.,4.,.9),(38,122,4,3,.7),(5.5,150.5,1.8,1.4,.5),(-16,147,2.6,2.2,.6)]      # x, y, half widths, strength

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); C=bpy.data.collections.new('HILL'); bpy.context.scene.collection.children.link(C)
    h=S.build(.16 if QUICK else .1); say('form'); h.C=C; seen(h); lanterns_where(h); plan_walls(h); ground(h); say('ground'); LS=limestones(); rocks(h,LS); say('rocks'); walls(h); say('walls'); paving(h); patch(h); laid(h); say('way'); plants(h); say('plants'); lanterns(h); marks(h); weather(h); say('lanterns'); return h

# ------------------------------------------------------------------ what the eye sees
def seen(h):
    """a view of the way as the two cameras have it: used to keep plants and rocks from hiding it"""
    w=h.w; q=w.P[::4]; n=w.n[::4]; R=[]
    for u in (-.85,0,.85): k=(w.left if u>0 else w.right)[::4]*u; R.append(np.column_stack([q[:,0]+n[:,0]*k,q[:,1]+n[:,1]*k,w.zs[::4]]))
    R=np.vstack(R); R=R[R[:,2]/R[:,1]>-.30]; h.R=np.column_stack([R[:,0]/R[:,1],R[:,2]/R[:,1],R[:,1]])
    x=np.linspace(21.5,34.5,40); f=np.column_stack([x,np.full(40,174.),np.full(40,-2.7)]); h.F=np.column_stack([f[:,0]/f[:,1],f[:,2]/f[:,1],f[:,1]])
def hides(h,x,y,z,r,top,chapel=True):
    """True where something of radius r and height top at x,y,z stands before the way or the chapel"""
    a=x/y; hi=(z+top)/y; ra=r/y; bad=np.zeros(len(x),bool); V=np.vstack([h.R,h.F]) if chapel else h.R
    for k in range(0,len(x),4000):
        s=slice(k,k+4000); m=(np.abs(V[None,:,0]-a[s,None])<ra[s,None])&(V[None,:,1]<hi[s,None])&(V[None,:,2]>y[s,None]+.2); bad[s]=m.any(1)
    return bad
def view(x,y,m=0.):
    """inside one of the two pictures (with m metres to spare) and not behind the shoulder"""
    return (x>-.364*y-m-4)&(x<.364*y+m+4)
def crest(h): g=h.g; return S.line(g.xs,[(a,b) for a,b,c in S.CREST],3.)[None]

# ------------------------------------------------------------------ ground
def ground(h):
    g=h.g; Z=h.Z; dx=g.dx; r=S.field; on=h.e<0; h.lines=S.fronts(h)
    # behind every front the earth stands half a metre back: what one sees are the pieces of the bed, never the bare form
    low=Z.copy(); at=h.rock.copy()
    for k in range(1,int(BACK/dx)+1): q=np.roll(Z,k,0); q[:k]=Z[:k]; low=np.minimum(low,q); q=np.roll(h.rock,k,0); q[:k]=0; at=np.maximum(at,q)
    Z=np.where((at>.22)&(h.e>.30)&(h.plat>.8),low,Z)
    h.wet=np.clip(.5+S.blur(Z,2.6/dx)*1.6-Z*1.6,0,1); scree=np.zeros(g.shape); q=np.zeros(g.shape[1])
    for j in range(g.shape[0]-1,-1,-1): q=np.maximum(q*math.exp(-dx/1.5),h.rock[j]); scree[j]=q
    h.scree=np.clip(S.blur(scree,.25/dx)-h.rock,0,1); n1=r(g.shape,dx,3.,13,1.2,21); n2=r(g.shape,dx,.8,4.,1.,22); h.n1,h.n2=n1,n2
    # bare rock also on the first metre behind the edge of a bed, broken by cracks where turf sits
    h.shelf=h.on*S.sstep(.26,.05,h.fr)*S.sstep(-.35,.55,n2+.5*r(g.shape,dx,.3,1.1,.8,24)); bare=np.clip(h.rock+h.shelf,0,1)
    # earth: trodden and washed out places, below the walls and beside the way
    h.earth=np.clip(S.sstep(.80,1.75,-n1*.75+.65*r(g.shape,dx,1.5,8,1.1,25))+.55*S.sstep(.9,.1,h.e)*(~on)*S.sstep(-.4,.9,r(g.shape,dx,1.2,6,1.,26)),0,1)
    h.green=np.clip(.70+.20*n1+.15*n2+.45*(h.wet-.5)+.18*h.fields-.45*h.earth-.25*h.scree,0,1); h.dry=np.clip(.5+.32*r(g.shape,dx,2.,9.,1.1,23)+.2*n2,0,1); foot=S.sstep(1.1,-.1,h.e)*(~on)
    fine=(.024*r(g.shape,dx,.35,1.2,.8,31)+.012*r(g.shape,dx,.22,.6,.6,32))*S.sstep(.45,.15,h.rock); Z=Z+np.where(on,.35,1.)*fine
    for a,b,c,*_ in h.L:      # no bank of earth close to a lantern: it would burn white
        i,j=int((a-S.X0)/dx),int((b-S.Y0)/dx); k=int(2.5/dx); sl=(slice(max(0,j-k),j+k),slice(max(0,i-k),i+k)); d=np.hypot(g.X[sl]-a,g.Y[sl]-b); Z[sl]=np.where(on[sl]|(h.e[sl]<.12),Z[sl],np.minimum(Z[sl],c+.10+.34*np.maximum(0,d-.45)+np.where(d>1.6,(d-1.6)*1.2,0)))
    # beside the way a drop that no wall holds is a grassy bank: it grows out from every edge
    bank=~h.held&(h.e>0)&(h.e<1.5)&(h.plat>.35)
    for _ in range(int(1.4/dx)): Z=np.where(bank,np.maximum(Z,np.maximum(np.maximum(np.roll(Z,1,0),np.roll(Z,-1,0)),np.maximum(np.roll(Z,1,1),np.roll(Z,-1,1)))-1.05*dx),Z)
    free=~h.held&(h.e>.04)&(h.plat>.35)&~((at>.22)&(h.e>.30))
    for _ in range(int(1.5/dx)): Z=np.where(free,np.minimum(Z,np.minimum(np.minimum(np.roll(Z,1,0),np.roll(Z,-1,0)),np.minimum(np.roll(Z,1,1),np.roll(Z,-1,1)))+1.10*dx),Z)
    q=np.gradient(Z,dx); q=np.hypot(*q); h.steep=S.sstep(1.15,2.0,np.maximum(q,np.maximum(np.roll(q,1,0),np.roll(q,-1,0)))); h.green=h.green*(1-h.steep); h.G=Z; x,y=g.X,g.Y; keep=view(x,y,14)&(h.d>-1)&(y<crest(h)+S.line(g.xs,S.FLAT,3.)[None]+7)&(y>84)
    k=keep[:-1,:-1]&keep[1:,1:]&keep[:-1,1:]&keep[1:,:-1]; H,W=g.shape; j,i=np.nonzero(k); a=j*W+i; Q=np.stack([a,a+1,a+W+1,a+W],1); used=np.zeros(H*W,bool); used[Q.ravel()]=True; no=np.cumsum(used)-1
    P=np.stack([x,y,Z],-1).reshape(-1,3)[used]; f=lambda A:np.asarray(A,float).reshape(-1)[used]
    m=mesh('HILL_GROUND',P,[no[Q]],True,[ground_mat()],rock=f(bare),scree=f(h.scree),green=f(h.green),bed=f(on),foot=f(foot),earth=f(h.earth),steep=f(np.where(on,0,h.steep))); obj('HILL_GROUND',m,h.C); h.bare=bare; say('ground points',len(P))

BACK=.55
def pebbles(m,p,scale,share,seed=0.):
    """small stones as a pattern: 1 on a stone; and a chance for each"""
    v=m.node('ShaderNodeTexVoronoi'); v.voronoi_dimensions='3D'; v.feature='F1'; m.put(v.inputs['Vector'],m.mapping(p,(seed*3.7,seed*1.9,seed),(0,0,seed),(scale,)*3)); v.inputs['Scale'].default_value=1.; v.inputs['Randomness'].default_value=1.; r,g,b=m.xyz(v.outputs['Color'])[:3]; edge=m.rng(r,0,1,.20,.46,False); on=m.math('MULTIPLY',m.math('LESS_THAN',v.outputs['Distance'],edge),m.math('LESS_THAN',g,share)); return on,b
def ground_mat():
    m=Mat('hill_ground'); p=m.world(); rock,scree,green,bed,foot,earth,steep=[m.attr(k) for k in ('rock','scree','green','bed','foot','earth','steep')]
    # two turned copies of every picture, changed by a soft noise, so that nothing repeats
    def two(name,size,seed,box=False,kind='diff',data=False):
        f=f'{name}/textures/{name}_{kind}_2k.jpg'; a=m.img(f,m.mapping(p,(seed*3.1,seed*1.7,0),(0,0,seed*.9),(1/size,)*3),data,box); b=m.img(f,m.mapping(p,(seed*1.3,seed*4.1,0),(0,0,seed*.9+2.1),(1/(size*1.37),)*3),data,box); return m.mix(m.rng(m.noise(p,.55,3,.6),.42,.58),a,b)
    fine=m.noise(p,1.3,5,.65); tiny=m.noise(p,6.5,4,.7); red=m.hsv(two('rocky_trail',2.,1.),.487,.92,.72); grey=m.hsv(two('rocks_ground_03',3.,2.),.5,.75,.95); litter=m.hsv(two('forrest_ground_01',2.2,3.),.50,.55,.95); rub=m.hsv(two('rocks_ground_01',2.,4.),.5,.45,1.30)
    # turf is green down to its roots; where it is thin one sees last year's straw and earth
    turf=m.mix(m.rng(tiny,.36,.64),(.102,.142,.052),(.190,.228,.106)); thin=m.mix(m.rng(tiny,.35,.65),m.mix(.5,litter,(.20,.175,.12)),(.29,.265,.195)); k=m.math('ADD',green,m.math('MULTIPLY',m.math('SUBTRACT',fine,.5),1.1)); soil=m.mix(m.rng(k,.36,.62),thin,turf)
    clay=m.mix(m.rng(m.noise(p,.35,4,.6),.38,.62),m.mix(.55,red,(.225,.160,.110)),m.mix(.5,grey,(.27,.225,.170))); soil=m.mix(m.rng(m.math('ADD',earth,m.math('MULTIPLY',m.math('SUBTRACT',fine,.5),1.3)),.42,.74),soil,clay)
    soil=m.mix(m.rng(m.math('ADD',scree,m.math('MULTIPLY',m.math('SUBTRACT',fine,.5),1.1)),.20,.58),soil,m.mix(.35,rub,clay)); soil=m.mix(m.math('MULTIPLY',foot,.35),soil,rub); soil=m.mix(1.,soil,m.ramp(m.noise(p,.23,3,.5),[(.3,(.80,.79,.78)),(.7,(1.14,1.11,1.06))]),'MULTIPLY')
    # the bed of the way: pale trodden earth and gravel
    way=m.mix(m.rng(fine,.40,.62),m.mix(.5,m.hsv(two('rocky_trail',1.7,5.),.5,.70,1.60),(.55,.445,.32)),m.mix(.45,m.hsv(two('rocks_ground_03',2.,6.),.5,.65,2.0),(.60,.51,.39))); soil=m.mix(m.rng(bed,.3,.7),soil,way)
    # small stones, 3 to 12 cm
    s1,c1=pebbles(m,p,9.5,m.math('ADD',.13,m.math('ADD',m.math('MULTIPLY',scree,.50),m.math('MULTIPLY',earth,.30)),clamp=True),1.); s2,c2=pebbles(m,p,19.,m.math('ADD',.16,m.math('MULTIPLY',earth,.42)),2.); ps=m.mix(c1,(.15,.140,.118),(.40,.385,.345)); soil=m.mix(m.math('MULTIPLY',s2,.75),soil,m.mix(c2,(.17,.155,.130),(.38,.36,.315))); soil=m.mix(m.math('MULTIPLY',s1,.92),soil,ps); soil=m.mix(m.math('MULTIPLY',steep,.88),soil,m.mix(tiny,(.030,.025,.020),(.072,.058,.045)))
    k=m.rng(m.math('ADD',rock,m.math('MULTIPLY',m.math('SUBTRACT',fine,.5),.8)),.46,.62); col=m.mix(k,soil,rock_color(m,p,.215)); hgt=m.math('ADD',m.bw(two('rocks_ground_01',2.,4.,kind='disp',data=True)),m.math('ADD',m.math('MULTIPLY',tiny,.7),m.math('MULTIPLY',s1,.9)))
    beds=m.mapping(p,scale=(.55,.55,2.6)); hr=m.math('ADD',m.noise(beds,1.7,6,.68),m.math('MULTIPLY',m.bw(two('rock_boulder_dry',2.6,7.,True,'disp',True)),.6)); return m.surface(Base_Color=col,Roughness=.95,Specular_IOR_Level=.25,Normal=m.bump(hr,m.math('MULTIPLY',k,.9),.30,m.bump(hgt,.8,.05)))

def rock_color(m,p,bright=.42,size=2.4,dark=.30):
    """weathered limestone of Mount Lebanon: grey to cream, black lichen in patches, ochre where the face is sheltered. The pattern runs along the beds"""
    q=m.mapping(p,scale=(.62,.62,1.9)); a=m.img('rock_boulder_dry/textures/rock_boulder_dry_diff_2k.jpg',m.mapping(p,scale=(1/size,)*3),box=True); b=m.img('marble_rock_02/textures/marble_rock_02_diff_2k.jpg',m.mapping(p,(.3,.6,.1),(0,0,.6),(1/(size*1.5),)*3),box=True)
    c=m.mix(m.rng(m.noise(p,.7,4,.6),.40,.62),m.hsv(a,.5,.38,1.05),m.hsv(b,.5,.30,.86)); c=m.hsv(c,.5,1.,bright/.36)
    c=m.mix(m.math('MULTIPLY',m.rng(m.noise(q,3.0,6,.74),.50,.62),dark+.35),c,(.115,.113,.102)); c=m.mix(m.math('MULTIPLY',m.rng(m.noise(p,5.5,4,.7),.62,.70),.55),c,(.62,.61,.57)); up=m.xyz(m.normal())[2]
    return m.mix(m.math('MULTIPLY',m.math('MULTIPLY',m.rng(m.noise(q,.9,4,.6),.50,.70),.50),m.rng(up,.65,.15)),c,(.37,.25,.135))

# ------------------------------------------------------------------ stones
def average(path):
    """mean light of a colour picture, linear"""
    import OpenImageIO as oiio; b=oiio.ImageBuf(kit.where(path.split('/')[0])+path); a=oiio.ImageBufAlgo.resize(b,roi=oiio.ROI(0,64,0,64,0,1,0,3)).get_pixels(oiio.FLOAT).reshape(-1,3); a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); a=a[a.sum(1)>.01]; return float((a@np.array((.2126,.7152,.0722))).mean())
def lime(name,res):
    """a scanned rock of any kind, painted as limestone: only the drawing of the scan stays, the colours are those of the Qadisha"""
    m=Mat('lime_'+name); uv=m.node('ShaderNodeUVMap').outputs[0]; f=f'{name}/textures/{name}_'; mean=average(f+f'diff_{res}.jpg'); scan=m.img(f+f'diff_{res}.jpg',uv); g=m.bw(scan); tone=m.attr('tone','INSTANCER'); p=m.world(); q=m.mapping(p,scale=(.62,.62,1.9)); up=m.xyz(m.normal())[2]
    d=m.ramp(m.math('DIVIDE',g,mean*2.6),[(.04,(.30,.29,.27)),(.20,(.74,.73,.70)),(.42,(1.03,1.03,1.02)),(.85,(1.42,1.42,1.40))]); c=m.mix(m.rng(m.math('ADD',m.noise(p,.42,3,.6),m.math('MULTIPLY',m.math('SUBTRACT',tone,.5),.35)),.40,.62),(.252,.257,.247),(.292,.274,.236)); c=m.mix(1.,c,d,'MULTIPLY'); c=m.mix(.12,c,m.hsv(scan,.5,.7,.24/mean))
    c=m.mix(m.math('MULTIPLY',m.rng(m.noise(q,2.4,6,.74),.48,.62),.66),c,(.088,.087,.080)); c=m.mix(m.math('MULTIPLY',m.rng(m.noise(p,5.2,4,.7),.60,.69),.36),c,(.47,.46,.43)); c=m.mix(m.math('MULTIPLY',m.math('MULTIPLY',m.rng(m.noise(q,.8,4,.6),.50,.68),.55),m.rng(up,.6,.1)),c,(.37,.245,.13)); c=m.mix(m.math('MULTIPLY',m.rng(up,.55,.95),.20),c,(.36,.352,.325)); c=m.hsv(c,.5,1.,m.rng(tone,0,1,.78,1.20,False))
    nm=m.node('ShaderNodeNormalMap'); m.put(nm.inputs['Color'],m.img(f+f'nor_gl_{res}.exr',uv,True)); m.surface(Base_Color=c,Roughness=.92,Specular_IOR_Level=.25,Normal=nm.outputs[0]); return m.m
def limestones():
    """the scanned rocks, all painted as the same limestone. Each: mesh, its size (w, d, h) with the front toward -y and the origin in front, middle, below; kind: 'row' piece of a bed, 'long' stretch of a face, 'lump' anything"""
    L=[]; low=[]
    for name,want,res,faces,kinds in (('rock_moss_set_02',('rock_moss_set_02_rock*',),'2k',3500,'lump'),('rock_moss_set_01',('rock_moss_set_01_rock*',),'2k',4000,'lump'),('namaqualand_boulder_02',('*LOD0',),'1k',12000,'row'),('namaqualand_boulder_03',('*LOD0',),'1k',7000,'row'),('namaqualand_boulder_05',('*LOD0',),'1k',6000,'row'),('boulder_01',('*LOD0',),'1k',9000,'lump'),('rock_face_01',('rock_face_01',),'2k',14000,'long'),('rock_face_02',('rock_face_02',),'2k',14000,'long'),('namaqualand_cliff_01',('*LOD0',),'1k',22000,'long'),('namaqualand_cliff_02',('*LOD0',),'1k',60000,'long')):
        mt=lime(name,res)
        for o in models(name,*want):
            kit.fewer(o,faces); o.data.materials.clear(); o.data.materials.append(mt); P=kit.arrays(o); lo,hi=P.min(0),P.max(0)
            for turn in ((0,) if kinds=='long' else (0,math.pi)):
                me=o.data.copy(); Q=P-[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2]]; Q=Q*[1,1,1] if turn==0 else Q*[-1,-1,1]; Q[:,1]+=(hi[1]-lo[1])/2; me.vertices.foreach_set('co',Q.astype('f4').ravel()); me.update(); L.append(dict(m=me,W=float(hi[0]-lo[0]),D=float(hi[1]-lo[1]),H=float(hi[2]-lo[2]),kind=kinds,name=name,flat=(o.name[-2:] in ('07','08','10','13','03') if 'moss' in name else name in ('namaqualand_boulder_03','namaqualand_boulder_05'))))
            if kinds!='long':
                o.data=o.data.copy(); kit.fewer(o,900); P=kit.arrays(o); lo,hi=P.min(0),P.max(0); k=1/max(hi[0]-lo[0],hi[1]-lo[1]); o.data.vertices.foreach_set('co',((P-[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2])*k).astype('f4').ravel()); o.data.update(); low.append((o.data,float((hi[2]-lo[2])*k)))
    return L,low
def poisson(x,y,w,dmin,r,limit=10**9):
    """a choice of places at least dmin (number or per place) apart, the strong ones first"""
    order=np.argsort(-w*r.random(len(x))); d=np.broadcast_to(dmin,len(x)); c=float(np.max(d)); grid={}; out=[]
    for i in order:
        a,b=int(x[i]//c),int(y[i]//c); ok=True
        for u in range(a-1,a+2):
            for v in range(b-1,b+2):
                for j in grid.get((u,v),()):
                    if (x[i]-x[j])**2+(y[i]-y[j])**2<max(d[i],d[j])**2*.999: ok=False; break
                if not ok: break
            if not ok: break
        if ok:
            grid.setdefault((a,b),[]).append(i); out.append(i)
            if len(out)>=limit: break
    return np.array(out,int)
def slope_yaw(h,x,y,sig=1.5):
    """direction in which the ground falls, as an angle in the plan"""
    if not hasattr(h,'gr'): B=S.blur(h.Z0,sig/h.g.dx); h.gr=np.gradient(B,h.g.dx)
    return np.arctan2(-h.g.read(h.gr[0],x,y),-h.g.read(h.gr[1],x,y))
def rocks(h,LS):
    g=h.g; r=rnd(5); src,low=LS; row=[i for i,s in enumerate(src) if s['kind']!='long']; long=[i for i,s in enumerate(src) if s['kind']=='long']; P=[];R=[];Q=[];I=[];big=[]
    def put(i,x,y,ztop,yaw,wx,hz,dy=None,tilt=.05,turnover=0.):
        """piece i with the middle of its front at x,y, its highest point at ztop, wx wide and hz high"""
        s=src[i]; sx,sz=wx/s['W'],hz/s['H']; sy=(dy/s['D']) if dy else (sx+sz)/2; P.append((x,y,ztop-hz)); R.append((r.normal(0,tilt)+turnover,r.normal(0,tilt),yaw)); Q.append((sx,sy,sz)); I.append(i); big.append((x,y,max(wx,s['D']*sy)*.5,hz))
    # 1. the fronts of the beds. Every front has two or three layers that run on over its whole length, each with its own upright joints; the cap stands out a little and throws a line of shade. Here and there a stretch of a scanned face
    flat=[i for i in row if src[i]['flat']]; face=[i for i in long if src[i]['name'].startswith('rock_face')]; cliff=[i for i in long if src[i]['name']=='namaqualand_cliff_02'][0]; asp=np.array([src[i]['H']/src[i]['W'] for i in flat]); n_=0
    for c in h.lines:
        x,y,lo,hi,on=c.T; s=np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(y)))]; hh=hi-lo; e=g.read(h.e,x,y); ok=(on>.30)&(hh>.30)&view(x,y,4)&(e>.30)&(g.read(h.plat,x,y)>1.2)&(g.read(h.rock,x,y+.05)+g.read(h.rock,x,y+.2)>.25); yaw=np.arctan2(S.gauss1(np.gradient(y),.6/g.dx),np.gradient(x)); hs=S.gauss1(hh,.5/g.dx)
        for u,v in stretches(ok,int(.5/g.dx)):
            q=s[u]
            while q<s[v-1]-.2:
                run=s[v-1]-q; k0=np.searchsorted(s,q); H=float(np.median(hh[k0:min(v,k0+int(3./g.dx))])); u_=r.random()
                if run>3.4 and H>.75 and u_<.30:      # a stretch of a scanned face with its own cracks
                    W=min(run*1.02,r.uniform(3.4,7.8)); a=src[cliff]; hz=max(H*r.uniform(1.15,1.45),W*a['H']/a['W']*.85); m=min(np.searchsorted(s,q+W/2),v-1); f=yaw[m]-math.pi/2; o=r.uniform(.10,.30); put(cliff,x[m]+math.cos(f)*o,y[m]+math.sin(f)*o,hi[m]+r.uniform(.0,.16),yaw[m],W,hz,float(np.clip(a['D']*W/a['W'],1.,2.2)),.02); q+=W*.97; n_+=1; continue
                L_=min(run,r.uniform(3.,9.)); nl=1 if H<.55 else 2 if H<1.25 else 3; cut=np.cumsum(np.r_[0,r.uniform(.6,1.4,nl)*np.array([.8,1.,1.15])[:nl]]); cut/=cut[-1]; outs=r.normal(.06,.08,nl); outs[0]+=.10
                for l in range(nl):
                    p=q-r.uniform(0,.5)
                    while p<q+L_-.15:
                        lh=max(.18,(cut[l+1]-cut[l])*H); W=float(np.clip(lh*math.exp(r.normal(.95,.36)),.45,3.0)); m=int(np.clip(np.searchsorted(s,p+W/2),u,v-1)); hz=(cut[l+1]-cut[l])*float(hs[m])*1.18+(.20 if l==nl-1 else .10); f=yaw[m]-math.pi/2; o=outs[l]+r.normal(0,.05)
                        j=face[int(r.integers(len(face)))] if (nl<3 and W>1.3 and lh>.7 and r.random()<.35) else flat[int(np.argmin(np.abs(np.log(asp*W/hz))+r.uniform(0,.9,len(flat))))]
                        put(j,x[m]+math.cos(f)*o,y[m]+math.sin(f)*o,float(hi[m])-cut[l]*float(hs[m])+r.normal(.04,.035),yaw[m]+r.normal(0,.06),W*1.05,hz,r.uniform(.85,1.3),.035); n_+=1; p+=W*r.uniform(.90,1.02)
                q+=L_
        for u,v in stretches((on>.04)&(hh<.75)&(e>.5)&view(x,y,2)&~ok,int(1./g.dx)):
            for q in np.arange(s[u],s[v-1],.34):
                if r.random()<.42: k0=min(np.searchsorted(s,q),v-1); W=float(np.clip(np.exp(r.normal(-1.18,.38)),.14,.62)); j=row[int(r.integers(len(row)))]; hz=W*src[j]['H']/src[j]['W']; put(j,x[k0]+r.normal(0,.12),y[k0]+r.normal(-.05,.16),float(g.read(h.G,x[k0],y[k0]))+hz*r.uniform(.45,.75),yaw[k0]+r.normal(0,.5),W,hz,None,.14)
    say('pieces of the beds',n_,'with the lines of small stones',len(P))
    # 2. crags on the edge above the gorge: the place of the single cedar
    for a,b,n,size in CRAGS:
        for q in range(n):
            x,y=a+r.normal(0,1.6),b+r.normal(0,1.0); i=row[int(r.integers(len(row)))]; s=src[i]; W=size*float(np.exp(r.normal(-.05,.30))); hz=W*s['H']/s['W']*r.uniform(.9,1.5); put(i,x,y,float(g.read(h.G,x,y))+hz*r.uniform(.45,.72),r.normal(.55,.5),W,hz,None,.16)
    # 3. heads of rock that look out of the turf, thick near the beds
    near=S.blur(h.on*np.where(h.fr>.5,1.,.6),1.8/g.dx); m=(h.e>.75)&(h.plat>1.2)&(h.d>-.5)&(g.Y<crest(h)+3)&view(g.X,g.Y,3)&(h.rock<.4); j=np.flatnonzero(m); j=j[r.random(len(j))<(.05 if not QUICK else .1)]; x,y=g.X.flat[j],g.Y.flat[j]; w=.05+1.1*near.flat[j]**1.3+.35*np.clip(-h.n1.flat[j]*.6,0,1)+.5*h.shelf.flat[j]-.05*h.fields.flat[j]; k=poisson(x,y,np.maximum(w,.01)**.9,r.uniform(.6,2.6,len(j)),r,1700); x,y=x[k],y[k]; z=g.read(h.G,x,y); f=slope_yaw(h,x,y)
    for a,b,c,q in zip(x,y,z,f): i=row[int(r.integers(len(row)))]; s=src[i]; W=float(np.clip(np.exp(r.normal(-.72,.50)),.22,1.7)); hz=W*s['H']/s['W']*r.uniform(.75,1.25); put(i,a+math.cos(q)*W*.4,b+math.sin(q)*W*.4,c+hz*r.uniform(.38,.68),(q+math.pi/2+r.normal(0,.35)) if r.random()<.6 else r.uniform(0,6.3),W,hz,None,.15)
    say('heads',len(k)); B=np.array(big); P=np.array(P); ok=~hides(h,B[:,0],B[:,1]+.0,P[:,2],B[:,2]*.95,B[:,3]); say('pieces before the way taken out',int((~ok).sum())); P,R,Q,I=P[ok],np.array(R)[ok],np.array(Q)[ok],np.array(I)[ok]; scatter('HILL_ROCKS',[s['m'] for s in src],P,R,Q,I,h.C); h.boulders=np.column_stack([P,B[ok][:,2]])
    # 4. loose stones: below the beds, at the way, some anywhere; some as big as a loaf, many as big as a fist
    m=(h.e>-.05)&(h.plat>.4)&(h.d>-1)&(g.Y<crest(h)+3)&view(g.X,g.Y,2)&(g.Y>98); j=np.flatnonzero(m); w=.105+.62*h.scree.flat[j]**1.2+.10*S.sstep(1.3,.1,h.e.flat[j])+.16*np.clip(-h.n2.flat[j],0,1.5)+.20*h.earth.flat[j]+.10*near.flat[j]; j=j[r.random(len(j))<w*g.dx**2*(17. if not QUICK else 9.)]; n=len(j); x,y=g.X.flat[j]+r.uniform(-.05,.05,n),g.Y.flat[j]+r.uniform(-.05,.05,n)
    s=np.where(r.random(n)<.36,np.exp(r.normal(-1.50,.38,n)),np.exp(r.normal(-2.45,.40,n))); s=np.minimum(s,np.where(h.e.flat[j]<.55,.13,.75)); i=r.integers(0,len(low),n); hh=np.array([a[1] for a in low])[i]*s*.85; z=g.read(h.G,x,y); ok=~hides(h,x,y,z,s*.5,hh*.8); say('stones before the way taken out',int((~ok).sum())); P=np.column_stack([x,y,z+hh*.18]); R=np.column_stack([r.normal(0,.3,n),r.normal(0,.3,n),r.uniform(0,6.3,n)]); Q=np.column_stack([s*r.uniform(.8,1.2,n),s,s*.85]); scatter('HILL_STONES',[a[0] for a in low],P[ok],R[ok],Q[ok],i[ok],h.C); say('stones',int(ok.sum()))

# ------------------------------------------------------------------ walls, way
def block_mat():
    """hewn and broken limestone of walls and steps, greyer and darker than the worn way: nobody walks on it, lichen grows there"""
    m=Mat('hill_blocks'); p=m.world(); tone=m.attr('tone','INSTANCER'); way=m.attr('way','INSTANCER'); c=rock_color(m,p,.112,1.1,.34); c=m.mix(way,c,rock_color(m,p,.36,1.1,.0)); c=m.hsv(c,.5,.80,m.rng(tone,0,1,.55,1.42,False)); c=m.mix(m.math('MULTIPLY',m.rng(m.math('FRACT',m.math('MULTIPLY',tone,7.31)),.6,1.),.30),c,(.24,.185,.125)); h=m.math('ADD',m.noise(p,6.,5,.7),m.math('MULTIPLY',m.noise(p,22.,3,.6),.35))
    return m.surface(Base_Color=c,Roughness=.92,Specular_IOR_Level=.3,Normal=m.bump(h,.7,.03))
def blocks(h):
    if not hasattr(h,'B'): mt=block_mat(); h.B=[mesh(f'block_{i:02d}',*(lambda a:(a[0],[a[1]]))(K.block(100+i,7,8+i%5)),True,[mt]) for i in range(16)]; h.BB=dict(P=[],R=[],Q=[],W=[])
    return h.B
def lay(h,x,y,z,yaw,sx,sy,sz,r,jit=.05,way=0.):
    n=len(x); h.BB['P'].append(np.column_stack([x,y,z])); h.BB['R'].append(np.column_stack([r.normal(0,jit,n),r.normal(0,jit,n),yaw+r.normal(0,jit,n)+math.pi*r.integers(0,2,n)])); h.BB['Q'].append(np.column_stack([sx,sy,sz])); h.BB['W'].append(np.full(n,float(way)))
def dry_wall(h,P,foot,top,r,out=-1,depth=.34,batter=.12,w=(.17,.52),hh=(.11,.23)):
    """a wall of loose stones along the line P (plan); out: -1 the face looks to the right of the line, +1 to the left"""
    blocks(h); q,s=S.even(np.column_stack([P[:,:2],foot,top]),.05); t,n=S.sides(q); f=lambda k:(lambda x:np.interp(x,s,q[:,k])); a=K.courses(s[-1],f(2),f(3),r,w,hh)
    if len(a)==0: return
    l,z,ww,hi,cap=a.T; i=np.searchsorted(s,l).clip(0,len(s)-1); lean=(z-f(2)(l))*batter; o=out*(.02-lean+r.normal(0,.026,len(l))); d=depth*r.uniform(.85,1.25,len(l)); lay(h,q[i,0]+n[i,0]*(o-out*d*.35),q[i,1]+n[i,1]*(o-out*d*.35),z,np.arctan2(t[i,1],t[i,0]),ww*1.045,d,hi*1.05,r,.07)
def stretches(ok,least=8):
    e=np.flatnonzero(np.diff(np.r_[0,np.asarray(ok).astype(int),0])); return [(u,v) for u,v in zip(e[::2],e[1::2]) if v-u>least]
def plan_walls(h):
    """where walls really stand: old field walls (number, from, to) and the wall that carries the way (side, from, to). Behind them the earth keeps its step (h.held), everywhere else it slumps"""
    g=h.g; w=h.w; h.held=np.zeros(g.shape,bool); h.plan=[]
    for k,q in enumerate(h.walls):
        for u,v in stretches((q['h']>.17)&(q['top']-q['foot']>.14)):
            h.plan.append(('field',k,u,v)); i=((q['P'][u:v,0]-S.X0)/g.dx).round().astype(int).clip(0,g.shape[1]-1); j=((q['P'][u:v,1]-S.Y0)/g.dx).round().astype(int)
            for d in range(-1,int(.8/g.dx)): h.held[(j+d).clip(0,g.shape[0]-1),i]=True
    for sg in (-1,1):
        ed=np.where(sg>0,w.left,w.right); at=lambda o:(w.P[:,0]+w.n[:,0]*sg*(ed+o),w.P[:,1]+w.n[:,1]*sg*(ed+o)); hh=w.zs+w.tilt*sg*ed-S.gauss1(np.minimum(g.read(h.Z,*at(.46)),g.read(h.Z,*at(.62))),2.5); ok=(w.wall&(hh>.17)&(w.out==sg)|(hh>.30))&(w.s<w.s[-1]-6.2)
        for u,v in stretches(ok,4): h.plan.append(('way',sg,u,v)); h.held|=(h.I>=u)&(h.I<v)&(h.U*sg>0)&(h.e<.40)
def walls(h):
    r=rnd(8); g=h.g; w=h.w
    for kind,k,u,v in h.plan:
        if kind=='field':      # the old field walls: whole, but tired: fallen in at some places
            q=h.walls[k]; P=q['P']; foot=np.minimum(g.read(h.G,P[:,0],P[:,1]-.34),g.read(h.G,P[:,0],P[:,1]-.6)); top=np.minimum(q['top'],foot+q['h']+.45)+.04; dry_wall(h,P[u:v,:2],foot[u:v]-.10,top[u:v],r,-1,.36,.13,(.19,.60),(.12,.26))
        else:                  # the wall that carries the way: it grows like a wedge under the outer side of the corners
            sg=k; ed=np.where(sg>0,w.left,w.right); at=lambda o:(w.P[:,0]+w.n[:,0]*sg*(ed+o),w.P[:,1]+w.n[:,1]*sg*(ed+o)); x,y=at(.29); f=S.gauss1(np.minimum(g.read(h.G,*at(.52)),g.read(h.G,*at(.68))),2.5); tp=w.zs+w.tilt*sg*ed; c=np.arange(v-u)*.1; dry_wall(h,np.column_stack([x,y])[u:v],f[u:v]-.10,S.gauss1(tp[u:v],4)-.045*np.clip(np.interp(c,np.arange(0,200,1.3),rnd(60+u).normal(0,1.2,154)),0,3)-.02,r,sg,.32,.09,(.15,.56),(.10,.23))
    for w_ in h.walls:         # what fell out lies below
        P=w_['P']; fell=np.flatnonzero((np.abs(np.gradient(w_['h']))>.012)|((w_['h']>.02)&(w_['h']<.3))); n=int(len(fell)*.5)
        if n: i=r.choice(fell,n); x=P[i,0]+r.normal(0,.5,n); y=P[i,1]-np.abs(r.normal(.35,.75,n)); s=np.exp(r.normal(-1.45,.32,n)); lay(h,x,y,g.read(h.G,x,y)+s*.18,r.uniform(0,6.3,n),s*1.3,s,s*.8,r,.35)
    # terrace of the chapel: from the left corner at the back along the front to the right, with an opening for the steps
    cx,cy,a,b,c=S.PLAT; ang=np.linspace(math.pi,1.5*math.pi,24); L=[(cx-a,cy+b-c-3)]+[(cx-a+c+c*math.cos(q),cy-b+c+c*math.sin(q)) for q in ang]+[(cx+a-c+c*math.cos(q),cy-b+c+c*math.sin(q)) for q in ang+math.pi/2]+[(cx+a,cy)]; q,s=S.even(np.array(L),.1); t,n=S.sides(q)
    foot=g.read(h.G,q[:,0]-n[:,0]*.38,q[:,1]-n[:,1]*.38); top=np.full(len(q),-3.0+.02); top=np.maximum(top+.05*np.sin(s*1.3)+.04*np.sin(s*.47+1),foot); ok=(top-foot>.12)&~((np.abs(q[:,0]-S.DOOR[0])<1.12)&(q[:,1]<174))
    for u,v in stretches(ok): dry_wall(h,q[u:v],foot[u:v]-.12,top[u:v],r,-1,.40,.10,(.24,.68),(.15,.29))
def on_way(h,s,u):
    w=h.w; i=np.clip(np.asarray(s)/w.ds,0,len(w.s)-1.001); a=i.astype(int); f=i-a; L=lambda A:(A[a].T*(1-f)+A[a+1].T*f).T; p=L(w.P[:,:2]); n=L(w.n); return p+n*np.asarray(u)[:,None],L(w.tilt),np.arctan2(L(w.t)[:,1],L(w.t)[:,0])
def paving(h):
    w=h.w; r=rnd(11); L=w.s[-1]; blocks(h); both=np.maximum(w.left,w.right); hl=lambda s:float(np.interp(s,w.s,w.left)); hr=lambda s:float(np.interp(s,w.s,w.right)); ed=np.array(h.edges)
    # stretches of three to nine metres where most slabs are gone; in some the middle is washed out, in others one side
    gone=S.gauss1(S.runs(L+2,.1,(3.,8.5),(5.,12.),21,1.),6); mid=S.gauss1(S.runs(L+2,.1,(6.,14.),(6.,16.),22),6); gn=lambda s:float(np.interp(s,np.arange(len(gone))*.1,gone)); md=lambda s:float(np.interp(s,np.arange(len(mid))*.1,mid)); rag=S.wander(int(L/.1)+3,.1,.5,2.2,23); rg=lambda s:float(np.interp(s,np.arange(len(rag))*.1,rag))
    pts=K.scatter_strip(L-.25,both[::10],.31,r); q=K.cells(pts,lambda s:-hr(s)-.03+.10*max(0,rg(s)),lambda s:hl(s)+.03-.10*max(0,-rg(s)),.030,r); V=[];Fc=[];G=[];tone=[];ins=[];wear=[]; n=0; es=ed[:,0]
    for p,c in zip(pts,q):
        if c is None or K.area(c)<.012: continue
        s0,u0=c.mean(0); near=np.min(np.abs(es-s0)); e=u0/(hl(s0) if u0>0 else hr(s0))
        if (s0>w.stair0-.1 and s0<w.stair1): continue
        a=gn(s0); m=md(s0); hole=a*(.80*m*S.sstep(.72,.40,abs(e+.12*rg(s0*.6)))+(1-m)*.74); miss=r.random()<.12+hole+.24*S.sstep(.60,1.,abs(e))
        if miss and r.random()<.84: continue
        up=r.normal(.017,.012)-(.024 if miss else 0); v,f,t,i=K.slab(K.soften(c,r),max(up,-.01),r); a=np.array([r.normal(0,.03),r.normal(0,.035)]); v[:,2]+=(v[:,:2]-[s0,u0])@a
        xy,ti,_=on_way(h,v[:,0],v[:,1]); z=float(np.interp(s0,w.s,w.zs))+ti*v[:,1]+v[:,2]+(v[:,0]-s0)*float(np.clip(np.interp(s0,w.s,w.grade),0,.17))*(near>.55); V.append(np.column_stack([xy,z])); Fc.append(f+n); G.append(t+n); n+=len(v); tone.append(np.full(len(v),r.random())); ins.append(i); wear.append(np.exp(-(v[:,1]/(.62*max(hl(s0),hr(s0))))**2))
    m=mesh('WAY_SLABS',np.vstack(V),[np.vstack(Fc),np.vstack(G)],True,[slab_mat()],tone=np.concatenate(tone),inside=np.concatenate(ins),wear=np.concatenate(wear)); obj('WAY_SLABS',m,h.C); say('slabs',len(V))
    # steps: long stones across the way
    X=[]
    for s0,z0,z1 in h.edges:
        st=(s0>w.stair0-.3)&(s0<w.stair1+.3); a,b=hr(s0)+(.06 if st else r.uniform(-.10,.08)),hl(s0)+(.06 if st else r.uniform(-.10,.08)); u=-a
        while u<b-.12:
            l=min(r.uniform(.38,.95),b-u); l=b-u if b-u-l<.25 else l; d=r.uniform(.36,.44) if st else r.uniform(.22,.36)
            if st or r.random()>.07: X.append((s0+d/2+r.normal(0,.012 if st else .035),u+l/2,z1-(z1-z0+.09)/2+r.normal(.008,.008 if st else .014),l*1.01,d,(z1-z0+.10)))
            u+=l
    X=np.array(X); xy,ti,an=on_way(h,X[:,0],X[:,1]); lay(h,xy[:,0],xy[:,1],X[:,2]+ti*X[:,1],an+math.pi/2,X[:,3],X[:,4],X[:,5],r,.022,.8)
    # kerb: strong stones on the outer side in stretches with gaps of two to seven metres, above the way only here and there
    kd=S.runs(L+2,.1,(2.,7.5),(2.,7.),31); ku=S.runs(L+2,.1,(1.,3.),(6.,18.),32); X=[]; s=.3
    while s<L-6.2:
        l=float(np.clip(np.exp(r.normal(-.86,.40)),.17,1.0)); i=int(s/w.ds); hi=r.choice([-.05,.00,.05,.11,.19,.30],p=[.24,.26,.22,.14,.09,.05])
        for sg in (-1,1):
            down=w.out[i]==sg; have=(kd if down else ku)[int(s/.1)]
            if r.random()<(.10 if have else .93): continue
            a=hi if down else r.uniform(.0,.13); H=.30 if down else .22; ll=l if down else l*.75; X.append((s+l/2,sg*((hl(s) if sg>0 else hr(s))+(.12 if down else .10)+r.normal(0,.07)),a-H/2,ll*1.0,r.uniform(.20,.42) if down else r.uniform(.15,.30),H*r.uniform(.8,1.3)))
        s+=l+abs(r.normal(.015,.03))
    X=np.array(X); xy,ti,an=on_way(h,X[:,0],X[:,1]); z=np.interp(X[:,0],w.s,w.zs)+ti*X[:,1]+X[:,2]; lay(h,xy[:,0],xy[:,1],z,an+r.normal(0,.12,len(X)),X[:,3],X[:,4],X[:,5],r,.13,.25)
    # rock that stands into the way where it was too hard to cut
    for q,b,l in S.BITES:
        for d in np.arange(-l*.9,l*.95,.55): s0=q*L+d+r.normal(0,.1); i=int(s0/w.ds); sg=-w.out[i]; e=(hl(s0) if sg>0 else hr(s0)); a=r.uniform(.55,.95); xy,ti,an=on_way(h,np.array([s0]),np.array([sg*(e+.24+r.uniform(0,.12))])); lay(h,xy[:,0],xy[:,1],np.array([float(np.interp(s0,w.s,w.zs))+.10+r.uniform(-.05,.16)]),an,np.array([a]),np.array([.62]),np.array([r.uniform(.45,.85)]),r,.10,0.)
    # stones that have fallen from the edge
    n=230; s=r.uniform(4,L-9,n); i=(s/w.ds).astype(int); sd=w.out[i]; u=sd*(np.where(sd>0,w.left[i],w.right[i])+.50+np.abs(r.normal(0,.60,n))); xy,ti,an=on_way(h,s,u); k=np.exp(r.normal(-1.50,.36,n)); lay(h,xy[:,0],xy[:,1],h.g.read(h.G,xy[:,0],xy[:,1])+k*.12,r.uniform(0,6.3,n),k*1.35,k,k*.75,r,.35)
def patch(h):
    """whatever is still a steep face of bare earth beside the way or at the end of a wall gets stones too"""
    g=h.g; dx=g.dx; r=rnd(13); gy,gx=np.gradient(h.G,dx); st=(np.hypot(gx,gy)>1.9)&(gy>.5)&(h.e>-.22)&(h.e<3.)&(h.plat>.3)&~((h.rock>.2)|(h.bare>.45)); cov=np.zeros(g.shape,bool); P=np.vstack(h.BB['P']); i=((P[:,0]-S.X0)/dx).round().astype(int).clip(0,g.shape[1]-1); j=((P[:,1]-S.Y0)/dx).round().astype(int).clip(0,g.shape[0]-1); cov[j,i]=True; cov=S.blur(cov.astype(float),.16/dx)>.05; q=np.flatnonzero(st&~cov&view(g.X,g.Y,2)&(g.Y>98))
    if not len(q): return
    x,y=g.X.flat[q],g.Y.flat[q]; k=poisson(x,y,np.ones(len(q)),.17,r); x,y=x[k],y[k]; n=len(k); yaw=np.arctan2(gy.flat[q[k]],gx.flat[q[k]])+math.pi/2; lay(h,x,y-.05,g.read(h.G,x,y)+r.normal(0,.04,n),yaw,r.uniform(.20,.46,n),r.uniform(.26,.40,n),r.uniform(.15,.27,n),r,.09); say('stones on bare faces',n)
def laid(h):
    B=h.BB; P,R,Q=[np.vstack(B[k]) for k in 'PRQ']; W=np.concatenate(B['W']); ok=view(P[:,0],P[:,1],4)&(P[:,1]>98); P,R,Q,W=P[ok],R[ok],Q[ok],W[ok]; scatter('HILL_WALLS',h.B,P,R,Q,rnd(3).integers(0,len(h.B),len(P)),h.C,way=W); say('laid stones',len(P))
def slab_mat():
    m=Mat('way_slabs'); p=m.world(); tone,ins,wear=m.attr('tone'),m.attr('inside'),m.attr('wear'); c=rock_color(m,p,.46,.9,.0); c=m.mix(m.math('MULTIPLY',m.rng(wear,.20,.85),.72),c,m.mix(m.noise(p,2.1,4,.6),(.69,.595,.450),(.61,.535,.420))); c=m.hsv(c,.5,1.,m.rng(tone,0,1,.78,1.18,False))
    earth=m.mix(m.noise(p,3.,3,.6),(.42,.325,.225),(.55,.455,.335)); c=m.mix(1.,c,m.ramp(m.noise(p,.21,4,.62),[(.32,(.78,.76,.73)),(.66,(1.10,1.08,1.05))]),'MULTIPLY'); earth=m.mix(1.,earth,m.ramp(m.noise(p,.21,4,.62),[(.32,(.80,.77,.73)),(.66,(1.08,1.07,1.05))]),'MULTIPLY'); dirt=m.math('ADD',m.rng(ins,.32,.02,0,.8),m.math('MULTIPLY',m.rng(m.noise(p,1.1,6,.72),.44,.66),.70),clamp=True); c=m.mix(dirt,c,earth); hh=m.math('ADD',m.noise(p,5.,5,.7),m.math('MULTIPLY',m.noise(p,19.,3,.6),.3))
    return m.surface(Base_Color=c,Roughness=m.mixf(wear,.92,.72),Specular_IOR_Level=.35,Normal=m.bump(hh,.55,.025))

# ------------------------------------------------------------------ plants
def leaf_mat(name,lo,hi,core,through=.28,spread=.26,old=None):
    """leaves of a bush: every leaf, every spray and every bush has its own tone; dark inside"""
    m=Mat(name); b,s,z,co=[m.attr(k) for k in ('b','s','h','core')]; tone=m.attr('tone','INSTANCER'); kin=m.attr('kin','INSTANCER'); c=m.mix(m.math('ADD',m.math('MULTIPLY',b,.5),m.math('MULTIPLY',s,.5)),lo,hi)
    if old: c=m.mix(m.math('MULTIPLY',m.rng(kin,.35,1.),.85),c,m.mix(b,*old))
    c=m.hsv(c,.5,1.,m.math('MULTIPLY',m.math('MULTIPLY',m.rng(s,0,1,.70,1.30,False),m.rng(z,0,.8,.60,1.14,False)),m.rng(tone,0,1,1-spread,1+spread,False))); c=m.mix(co,c,core); d=m.node('ShaderNodeBsdfDiffuse'); m.put(d.inputs['Color'],c); l=m.node('ShaderNodeBsdfTranslucent'); m.put(l.inputs['Color'],m.mix(1.,c,(1.10,1.05,.55),'MULTIPLY')); x=m.node('ShaderNodeMixShader'); m.put(x.inputs[0],m.math('MULTIPLY',m.math('SUBTRACT',1.,co),through)); m.t.links.new(d.outputs[0],x.inputs[1]); m.t.links.new(l.outputs[0],x.inputs[2]); m.t.links.new(x.outputs[0],m.out.inputs[0]); return m.m
def plant(name,d,mat): P,f,V=d; return mesh(name,P,[f],False,[mat],**V)
def grass_mat():
    m=Mat('hill_grass'); t,b=m.attr('t'),m.attr('b'); g=m.attr('green','INSTANCER'); tone=m.attr('tone','INSTANCER'); pale=m.attr('pale','INSTANCER')
    dry=m.ramp(t,[(0,(.27,.25,.165)),(.4,(.44,.425,.315)),(1,(.56,.545,.44))]); old=m.ramp(t,[(0,(.28,.255,.20)),(.4,(.47,.45,.385)),(1,(.63,.61,.54))]); fresh=m.mix(tone,m.ramp(t,[(0,(.105,.155,.052)),(.45,(.182,.268,.098)),(1,(.290,.378,.166))]),m.ramp(t,[(0,(.125,.158,.060)),(.45,(.225,.284,.118)),(1,(.345,.395,.198))]))
    c=m.mix(pale,dry,old); k=m.math('ADD',g,m.math('MULTIPLY',m.math('SUBTRACT',b,.5),.80)); c=m.mix(m.rng(k,.40,.58),c,fresh); c=m.hsv(c,.5,1.,m.math('MULTIPLY',m.rng(tone,0,1,.84,1.16,False),m.rng(b,0,1,.82,1.18,False)))
    d=m.node('ShaderNodeBsdfDiffuse'); m.put(d.inputs['Color'],c); l=m.node('ShaderNodeBsdfTranslucent'); m.put(l.inputs['Color'],m.mix(1.,c,(1.02,1.0,.66),'MULTIPLY')); x=m.node('ShaderNodeMixShader'); m.put(x.inputs[0],m.rng(g,.15,.55,.52,.32)); m.t.links.new(d.outputs[0],x.inputs[1]); m.t.links.new(l.outputs[0],x.inputs[2]); m.t.links.new(x.outputs[0],m.out.inputs[0]); return m.m
def plants(h):
    g=h.g; r=rnd(17); far=lambda: view(g.X,g.Y,2)&(h.d>-1)&(h.d<76)&(g.Y>98); yc=crest(h)
    top=(g.Y<yc+4+np.where((g.xs>-4)&(g.xs<48),S.line(g.xs,S.FLAT,3.)-3,0)[None])
    lamp=np.full(g.shape,9.)      # around a lantern nothing high grows
    for q in h.L:
        i0,j0=int((q[0]-S.X0)/g.dx),int((q[1]-S.Y0)/g.dx); k=int(2.8/g.dx); sl=(slice(max(0,j0-k),j0+k),slice(max(0,i0-k),i0+k)); lamp[sl]=np.minimum(lamp[sl],np.hypot(g.X[sl]-q[0],g.Y[sl]-q[1]))
    h.lamp=lamp; foot=np.zeros(g.shape)      # the foot of the field walls, where wood is left standing
    for w in h.walls: k=w['h']>.3; j=((w['P'][k,1]-.7-S.Y0)/g.dx).round().astype(int).clip(0,g.shape[0]-1); i=((w['P'][k,0]-S.X0)/g.dx).round().astype(int).clip(0,g.shape[1]-1); foot[j,i]=1
    foot=np.clip(S.blur(foot,.45/g.dx)*(.45/g.dx)*2.6,0,1)
    # ---- shrubs: evergreen kermes oak, and what is still bare in March (deciduous oak, hawthorn, wild pear)
    oak=leaf_mat('scrub_oak',(.078,.094,.042),(.205,.222,.112),(.026,.029,.016),.28,.30,((.115,.120,.085),(.215,.218,.165))); twig=Mat('scrub_bare'); tn=twig.attr('tone','INSTANCER'); twig.surface(Base_Color=twig.hsv(twig.mix(twig.attr('b'),(.095,.080,.066),(.225,.200,.170)),.5,1.,twig.rng(tn,0,1,.75,1.25,False)),Roughness=.9)
    kinds=[(.42,.45,230,6),(.55,.62,300,7),(.62,.95,360,8),(.80,.80,460,9),(.90,1.20,560,10),(1.05,1.0,660,11),(1.15,1.45,820,12),(1.45,1.35,1080,14),(1.55,1.9,1300,15)]; V=[plant(f'oak_{i}',F.shrub(400+i,a,b,sprays=c,lobes=d,rough=.30),oak) for i,(a,b,c,d) in enumerate(kinds)]; dim=[(a,b) for a,b,_,_ in kinds]; n0=len(V)
    for i,(a,b,c) in enumerate(((.50,.90,9),(.70,1.30,11),(.85,1.70,12),(1.05,2.15,14),(1.2,1.6,15))): V.append(plant(f'bare_{i}',F.bare(440+i,a,b,c),twig.m)); dim.append((a,b))
    dim=np.array(dim); edge=yc-g.Y; m=far()&top&(h.e>1.1)&(h.plat>1.8)&(lamp>2.4)&(h.rock<.9); j=np.flatnonzero(m); j=j[r.random(len(j))<(.06 if not QUICK else .15)]; x,y=g.X.flat[j],g.Y.flat[j]; led=S.blur(np.clip(h.rock+h.scree*.5,0,1),1.0/g.dx).flat[j]; mq=np.zeros(len(j))
    for a,b,c,d,e in THICKETS: mq=np.maximum(mq,e*np.exp(-((x-a)/c)**2-((y-b)/d)**2))
    w=.005+1.5*led+1.3*foot.flat[j]+1.9*mq*(r.random(len(j))<.8)+.25*np.clip(h.n1.flat[j]-.7,0,1.); w*=np.clip(h.wet.flat[j]*1.4,.3,1.25)*(1-.55*h.fields.flat[j]*(foot.flat[j]<.2)); k=poisson(x,y,w,np.exp(r.normal(.85,.45,len(j)))*(1-.50*S.sstep(.2,.7,mq)),r,330); x,y,mq=x[k],y[k],mq[k]; own=np.arange(len(k)); more=[]
    for a in range(len(k)):      # bushes stand in groups: old ones with their children round them, in a line along the rock
        if r.random()<.62:
            f=slope_yaw(h,x[a:a+1],y[a:a+1])[0]+math.pi/2
            for q in range(int(r.integers(1,5))): d=r.uniform(.45,1.35)*(1+.35*q); t=f+r.normal(0,.55)+math.pi*r.integers(2); more.append((x[a]+math.cos(t)*d,y[a]+math.sin(t)*d,mq[a],a))
    more=np.array(more); ok=g.read(np.where(m,1.,0.),more[:,0],more[:,1])>.5; more=more[ok]; x=np.r_[x,more[:,0]]; y=np.r_[y,more[:,1]]; mq=np.r_[mq,more[:,2]]; own=np.r_[own,more[:,3].astype(int)]; child=np.r_[np.zeros(len(k)),np.ones(len(more))]; n=len(x); ed=g.read(edge+0.*g.X,x,y)
    bare=(r.random(n)<.22)|((r.random(len(k))<.25)[own]&(r.random(n)<.6)); want=np.exp(r.normal(-.16,.36,n))*(1+.40*mq)*np.where(bare,1.15,1.)*np.where(child>0,r.uniform(.45,.95,n),1.); left=(x<8)&(ed<5); want=np.where(left&(x>-30)&(x<-6),np.minimum(want,1.35),want); want=np.where((x>-6)&(x<6)&(ed<7),np.minimum(want,.55),want); want=np.where((x>=6)&(x<20)&(ed<5),np.minimum(want,.6),want); idx=np.zeros(n,int)
    for a in range(n): c=np.arange(n0,len(V)) if bare[a] else np.arange(n0); q=np.abs(np.log(dim[c].max(1)/(want[a]*1.05)))+r.uniform(0,.35,len(c)); idx[a]=c[np.argmin(q)]
    sc=np.clip(want*1.05/dim[idx].max(1),.55,1.7)*r.uniform(.88,1.12,n); hgt=dim[idx,1]*sc*r.uniform(.85,1.1,n); rad=dim[idx,0]*sc; extra=[(22.35,174.35,4,1.0,0),(21.5,174.75,1,.95,0),(23.0,173.75,0,.8,0),(18.4,170.45,2,.8,0)]+[(a,b,c,d,0) for a,b,c,d in EDGE]      # the oak at the left front corner of the chapel, and those on the edge of the gorge
    x=np.r_[x,[a[0] for a in extra]]; y=np.r_[y,[a[1] for a in extra]]; idx=np.r_[idx,[a[2] for a in extra]]; sc=np.r_[sc,[a[3] for a in extra]]; hgt=np.r_[hgt,[dim[a[2],1]*a[3] for a in extra]]; rad=np.r_[rad,[dim[a[2],0]*a[3] for a in extra]]; z=g.read(h.G,x,y); bad=hides(h,x,y,z,rad+.10,hgt*1.03); bad[-len(extra):]&=hides(h,x[-len(extra):],y[-len(extra):],z[-len(extra):],rad[-len(extra):],hgt[-len(extra):],False); ok=~bad; say('scrub',int(ok.sum()),'of',len(x),'bare',int((idx[ok]>=n0).sum())); x,y,z,idx,sc,hgt,rad=[v[ok] for v in (x,y,z,idx,sc,hgt,rad)]; n=len(x); h.sp=np.column_stack([x,y,rad,hgt])
    scatter('HILL_SCRUB',V,np.column_stack([x,y,z-.05]),np.column_stack([r.normal(0,.10,n),r.normal(0,.10,n),r.uniform(0,6.3,n)]),np.column_stack([sc*r.uniform(.85,1.2,n),sc*r.uniform(.85,1.2,n),hgt/dim[idx,1]]),idx,h.C,kin=np.clip((S.field(g.shape,g.dx,5,24,1.2,61).flat[(((y-S.Y0)/g.dx).round().astype(int).clip(0,g.shape[0]-1))*g.shape[1]+((x-S.X0)/g.dx).round().astype(int).clip(0,g.shape[1]-1)])*.30+.48+r.normal(0,.20,n),0,1))
    trees(h,oak); shade=np.zeros(g.shape)
    for a,b,c,d in np.vstack([h.sp,h.tr]):
        i0,i1=int((a-c-S.X0)/g.dx),int((a+c-S.X0)/g.dx)+1; j0,j1=int((b-c-S.Y0)/g.dx),int((b+c-S.Y0)/g.dx)+1
        if i0<0 or j0<0 or i1>=g.shape[1] or j1>=g.shape[0]: continue
        q=np.hypot(g.X[j0:j1,i0:i1]-a,g.Y[j0:j1,i0:i1]-b)/c; shade[j0:j1,i0:i1]=np.maximum(shade[j0:j1,i0:i1],S.sstep(1.1,.6,q))
    # ---- cushions: thorny burnet (grey brown, fresh green tips), thyme
    cu=leaf_mat('cushions',(.080,.074,.043),(.185,.170,.105),(.030,.026,.018),.15,.30,((.125,.105,.082),(.255,.225,.185))); V=[plant(f'cushion_{i}',F.cushion(480+i,a,a*b,int(110+900*a*a)),cu) for i,(a,b) in enumerate(((.14,.8),(.19,.95),(.24,.8),(.30,.85),(.36,.75),(.22,1.1)))]; rr=np.array((.14,.19,.24,.30,.36,.22)); hh=rr*np.array((.8,.95,.8,.85,.75,1.1))
    m=far()&top&(h.e>.35)&(h.plat>.7)&(h.rock<.6)&(shade<.35)&(lamp>.9); j=np.flatnonzero(m); j=j[r.random(len(j))<(.12 if not QUICK else .3)]; x,y=g.X.flat[j],g.Y.flat[j]; w=.06+.75*np.clip(-h.n1.flat[j]*.45+h.n2.flat[j]*.5,0,1.2)+.55*h.scree.flat[j]+.5*near_rock(h).flat[j]-.05*h.fields.flat[j]; k=poisson(x,y,np.maximum(w,.01),np.exp(r.normal(-.35,.45,len(j))),r,4200 if not QUICK else 2000); x,y=x[k],y[k]; n=len(k); i=r.integers(0,len(V),n); s=np.exp(r.normal(.05,.28,n)); z=g.read(h.G,x,y); ok=~hides(h,x,y,z,rr[i]*s,hh[i]*s*.95); x,y,z,i,s=[v[ok] for v in (x,y,z,i,s)]; n=len(x)
    scatter('HILL_CUSHIONS',V,np.column_stack([x,y,z-.02]),np.column_stack([r.normal(0,.12,n),r.normal(0,.12,n),r.uniform(0,6.3,n)]),np.column_stack([s*r.uniform(.85,1.25,n),s*r.uniform(.85,1.25,n),s*r.uniform(.8,1.15,n)]),i,h.C,kin=np.clip(r.normal(.45,.35,n)+.25*g.read(h.n1,x,y),0,1)); say('cushions',n)
    # ---- turf: a third of the blades of round one, three times as wide, half as high
    gm=grass_mat(); V=[plant(f'tuft_{i}',F.tuft(*a),gm) for i,a in enumerate([(1,60,.165,.15,.21,.027,.35),(2,66,.125,.17,.24,.028,.45),(3,52,.205,.13,.16,.025,.25),(4,76,.075,.13,.28,.028,.35),(5,80,.052,.10,.29,.028,.30),(6,58,.095,.24,.26,.030,.85),(7,24,.47,.20,.15,.015,.2),(8,40,.36,.20,.18,.016,.30)])]
    dens=(25. if not QUICK else 12.); m=far()&top&(h.e>-.62)&(h.plat>.30); j=np.flatnonzero(m); e=h.e.flat[j]; bare=h.bare.flat[j]; h.tongue=.42*np.clip(tongues(h).flat[j],0,1)
    w=(1-.96*S.sstep(.22,.60,bare))*(1-.72*np.clip(h.scree.flat[j]*1.5,0,1))*(1-.85*shade.flat[j])*(1-.88*S.sstep(.35,.85,h.earth.flat[j]))*np.clip(.86+.30*h.n2.flat[j]+.14*h.n1.flat[j],.15,1.25)*np.where(e<0,np.where(e>-h.tongue,.80,.05*S.sstep(-.62,-.05,e)),S.sstep(-.1,.5,e)*.70+.30); j=j[r.random(len(j))<w*dens*g.dx**2]; n=len(j); x,y=g.X.flat[j]+r.uniform(-.5,.5,n)*g.dx,g.Y.flat[j]+r.uniform(-.5,.5,n)*g.dx; e=h.e.flat[j]
    gr=np.clip(h.green.flat[j]+r.normal(0,.13,n),0,1); tall=np.clip(.30+.34*h.n2.flat[j]+.15*(gr-.5)-.16*h.fields.flat[j]+r.normal(0,.20,n),0,1); u=r.random(n); i=np.where(tall>.62,np.where(u<.45,0,np.where(u<.80,1,2)),np.where(tall>.34,np.where(u<.35,1,np.where(u<.75,3,5)),np.where(u<.55,3,4))); i=np.where((gr<.42)&(r.random(n)<.65),5,i); stalk=r.random(n)<.012+.10*(foot.flat[j]>.25)+.07*(shade.flat[j]>.05); i=np.where(stalk&(e>1.2)&(lamp.flat[j]>2),6,i); gr=np.where(i==6,.1,gr)
    back=edge.flat[j]; rim=(r.random(n)<.45*S.sstep(-3.2,-.4,back)*S.sstep(3.4,.8,back)*np.clip(.75+.5*h.n2.flat[j],.15,1.))&(x<17)&(e>1.); i=np.where(rim,7,i); gr=np.where(rim,.12+.25*r.random(n),gr); s=np.exp(r.normal(.02,.24,n))*np.where(e<.9,.55+.45*S.sstep(-.1,.9,e),1.); i=np.where((e<.45)&(i!=4),np.where(u<.5,3,4),i); z=g.read(h.G,x,y)-.012; P2,s2,i2,g2=[np.concatenate(v) for v in zip(edge_plants(h),fringe(h))]; n2=len(s2); P=np.vstack([np.column_stack([x,y,z]),P2]); s=np.r_[s,s2]; i=np.r_[i,i2]; gr=np.r_[gr,g2]; pale=np.r_[np.clip(h.dry.flat[j]+r.normal(0,.15,n),0,1),r.random(n2)]
    d=g.read(lamp,P[:,0],P[:,1]); s=s*(.45+.55*S.sstep(.4,1.5,d)); ok=d>.30; P,s,i,gr,pale=P[ok],s[ok],i[ok],gr[ok],pale[ok]; n=len(s)      # a lantern stands free: no blade burns white in its light
    scatter('HILL_GRASS',V,P,np.column_stack([r.normal(0,.12,n),r.normal(0,.12,n),r.uniform(0,6.3,n)]),np.column_stack([s*r.uniform(.9,1.25,n),s*r.uniform(.9,1.25,n),s]),i,h.C,green=gr,pale=pale); flowers(h); say('turf',n)
EDGE=[(-9.4,161.2,3,1.05),(-12.6,158.9,2,1.2),(-15.4,155.6,9,.85),(-19.6,150.7,4,1.0),(-23.6,146.4,10,.8),(-25.4,143.8,3,1.2),(-29.4,138.4,5,1.1)]
def near_rock(h):
    if not hasattr(h,'nr'): h.nr=np.clip(S.blur(np.clip(h.rock,0,1),1.1/h.g.dx)*2.2,0,1)
    return h.nr
def tongues(h):
    """where turf grows into the tread from the sides"""
    w=h.w; L=w.s[-1]; n=len(w.s); a=S.sstep(-.05,1.1,S.wander(n,w.ds,1.0,6.,51)); b=S.sstep(-.35,.9,S.wander(n,w.ds,1.0,6.,52)); i=np.maximum(h.I,0); return np.where(h.I>=0,np.where(h.U*w.out[i]>0,a[i],b[i]),0.)*np.where(w.s[i]<L-7,1,0)
def trees(h,oak):
    """a few small evergreen oaks, and a loose row of old almond trees in flower on the field behind the wall (they flower there in March)"""
    g=h.g; r=rnd(29); h.tr=[]; V=[plant(f'tree_oak_{i}',F.shrub(460+i,1.35,2.5,sprays=1900,lobes=17,rough=.24),oak) for i in range(4)]; P=[];R=[];Q=[];I=[]
    for k,(x,y,s) in enumerate(OAKS): z=float(g.read(h.G,x,y))-.08; h.tr.append((x,y,1.45*s,2.6*s)); P.append((x,y,z)); R.append((r.normal(0,.06),r.normal(0,.06),r.uniform(0,6.3))); Q.append((s*r.uniform(.95,1.2),s*r.uniform(.95,1.2),s*r.uniform(.9,1.15))); I.append(k%4)
    scatter('HILL_OAKS',V,P,R,np.array(Q),I,h.C,kin=np.zeros(len(P)))
    m=Mat('almond'); wood,b,s=[m.attr(k) for k in ('wood','b','s')]; c=m.mix(m.math('ADD',m.math('MULTIPLY',b,.5),m.math('MULTIPLY',s,.5)),(.66,.585,.575),(.86,.815,.80)); c=m.mix(wood,c,m.mix(m.noise(m.world(),9.,4,.7),(.040,.032,.027),(.115,.098,.084))); d=m.node('ShaderNodeBsdfDiffuse'); m.put(d.inputs['Color'],c); l=m.node('ShaderNodeBsdfTranslucent'); m.put(l.inputs['Color'],c); x=m.node('ShaderNodeMixShader'); m.put(x.inputs[0],m.math('MULTIPLY',m.math('SUBTRACT',1.,wood),.35)); m.t.links.new(d.outputs[0],x.inputs[1]); m.t.links.new(l.outputs[0],x.inputs[2]); m.t.links.new(x.outputs[0],m.out.inputs[0])
    V=[plant(f'almond_{i}',F.almond(470+i,a,b,int(6400*c),.031,.46),m.m) for i,(a,b,c) in enumerate(((3.5,1.15,1.),(3.9,1.25,1.2),(3.1,1.0,.8),(4.2,1.3,1.35),(3.4,1.2,.75)))]; w=h.walls[ROW['wall']]; xs=np.linspace(*ROW['x'],ROW['n'])+r.normal(0,.75,ROW['n']); P=[];R=[];Q=[];I=[]
    for k,x in enumerate(xs): y=float(np.interp(x,w['P'][:,0],w['P'][:,1]))+r.uniform(*ROW['back']); z=float(g.read(h.G,x,y)); s=r.uniform(.82,1.08); h.tr.append((x,y,.5,3.6*s)); P.append((x,y,z)); R.append((0,0,r.uniform(0,6.3))); Q.append((s*1.05,s*1.05,s)); I.append([0,1,2,3,4,0,1,3][k%8])
    P=np.array(P); ok=~hides(h,P[:,0],P[:,1],P[:,2],np.full(len(P),1.7),np.full(len(P),3.8)); say('almond trees',int(ok.sum()),'of',len(P)); P=P[ok]; scatter('HILL_ALMONDS',V,P,np.array(R)[ok],np.array(Q)[ok],np.array(I)[ok],h.C)
def edge_plants(h):
    """grass and herbs that grow at the foot of the wall, on the kerb and out of its joints, so that the way has no drawn line"""
    w=h.w; r=rnd(37); L=w.s[-1]; n=6400 if not QUICK else 3200; s=r.uniform(1,L-6.5,n); f=np.interp(s,np.arange(0,L+2,.9),rnd(38).normal(0,1,len(np.arange(0,L+2,.9)))); keep=r.random(n)<np.clip(.46+.48*f,.03,1.); s=s[keep]; n=len(s); u=r.random(n); i=(s/w.ds).astype(int); sd=np.where(u<.70,w.out[i],-w.out[i]); hf=np.where(sd>0,w.left[i],w.right[i])
    e=np.where(u<.46,.44+np.abs(r.normal(0,.20,n)),np.where(u<.70,.10+r.normal(0,.11,n),.04+np.abs(r.normal(0,.24,n)))); xy,ti,an=on_way(h,s,sd*(hf+e)); z=h.g.read(h.G,xy[:,0],xy[:,1]); k=np.exp(r.normal(-.12,.26,n)); k=np.where((u>=.46)&(u<.70),np.minimum(k,.72),k); i=r.choice([0,1,3,4,5],n,p=[.20,.24,.22,.18,.16]); return np.column_stack([xy,z-.01]),k,i,np.clip(r.normal(.55,.25,n),0,1)
def fringe(h):
    """tall dry grass of last year on the edge that one sees against the valley, from the chapel down to the lower left: nobody mows there. It catches the first sun as a thin line of gold"""
    g=h.g; r=rnd(39); n=5200 if not QUICK else 2600; x=r.uniform(-46,17.2,n); y=np.interp(x,g.xs,crest(h)[0])+r.normal(-.15,.75,n); keep=(r.random(n)<np.clip(.72+.55*g.read(h.n2,x,y),.12,1.))&(g.read(h.bare,x,y)<.55)&(g.read(h.e,x,y)>.9)&(g.read(h.plat,x,y)>.6); x,y=x[keep],y[keep]; n=len(x); return np.column_stack([x,y,g.read(h.G,x,y)-.02]),np.exp(r.normal(-.08,.26,n)),np.full(n,7),np.clip(r.normal(.14,.12,n),0,1)
def flowers(h):
    """the small flowers of March in the green places: red anemones, yellow and white ones"""
    g=h.g; r=rnd(41); m=Mat('hill_flowers'); t=m.attr('t'); k=m.attr('kind','INSTANCER'); petal=m.ramp(k,[(0,(.62,.030,.022)),(.40,(.62,.030,.022)),(.41,(.72,.47,.030)),(.70,(.72,.47,.030)),(.71,(.78,.76,.70)),(1.,(.78,.76,.70))]); m.surface(Base_Color=m.mix(m.rng(t,.4,.6),(.11,.14,.035),petal),Roughness=.7,Specular_IOR_Level=.2)
    V=[]
    for q in range(4):
        P=[];Fc=[];Tt=[]
        for i in range(9):
            x,y=r.normal(0,.13,2); H=r.uniform(.08,.18); a=r.uniform(0,6.3); b=len(P); lean=r.normal(0,.03,2); P+=[(x-.003,y,0),(x+.003,y,0),(x+.003+lean[0],y+lean[1],H),(x-.003+lean[0],y+lean[1],H)]; Tt+=[0]*4; Fc.append((b,b+1,b+2,b+3)); R=r.uniform(.020,.034); c=len(P); n=6; P+=[(x+lean[0]+R*math.cos(a+2*math.pi*j/n),y+lean[1]+R*math.sin(a+2*math.pi*j/n),H+.012*(j%2)) for j in range(n)]; Tt+=[1]*n; Fc+=[(c,c+1,c+2,c+3),(c,c+3,c+4,c+5)]
        V.append(mesh(f'flower_{q}',np.array(P),[np.array(Fc)],False,[m.m],t=np.array(Tt,float)))
    j=np.flatnonzero((h.e>.05)&(h.plat>1)&(h.rock<.3)&(h.d>.5)&view(g.X,g.Y,1)&(g.Y>100)); w=np.clip(h.green.flat[j]-.50,0,1)*1.3*np.clip(S.field(g.shape,g.dx,1.5,7,1.,43).flat[j]-.45,0,1.6)+.015*S.sstep(2.5,.2,h.e.flat[j]); j=j[r.random(len(j))<w*1.5*g.dx**2]; n=len(j); x,y=g.X.flat[j],g.Y.flat[j]; kind=np.clip(.5+.5*np.sin(S.field(g.shape,g.dx,4,18,1.,44).flat[j]*2.6)+r.normal(0,.12,n),0,1); scatter('HILL_FLOWERS',V,np.column_stack([x,y,g.read(h.G,x,y)]),np.column_stack([r.normal(0,.1,n),r.normal(0,.1,n),r.uniform(0,6.3,n)]),np.exp(r.normal(0,.2,n)),r.integers(0,4,n),h.C,kind=kind); say('flowers',n)

# ------------------------------------------------------------------ lanterns
def lanterns_where(h):
    """places of the lanterns: nearly even steps in the picture, each one moved by up to 15 percent of a step, always on the outer side, where no bank stands behind them"""
    w=h.w; P=np.column_stack([w.P[:,:2],w.zs]); ph=np.array([frame.pixel('tall',*p)[:2] for p in P]); pw=np.array([frame.pixel('wide',*p)[:2] for p in P]); d=lambda q,W,H:np.hypot(np.gradient(q[:,0]*W),np.gradient(q[:,1]*H)); a=.5*d(ph,1000,1180)+.5*d(pw,1920,860)*.55; a=S.gauss1(np.maximum(a,.0),12)+3.2*w.ds; start=np.argmax(ph[:,1]<.995); end=np.searchsorted(w.s,w.stair0-.5); c=np.cumsum(a); N=29; r=rnd(24); at=np.linspace(c[start],c[end],N); at[1:-1]+=r.uniform(-.15,.15,N-2)*(at[1]-at[0]); m=np.interp(at,c,np.arange(len(c))).astype(int); L=[]
    for i in m:
        sg=w.out[i]; j=i
        while w.turn[j]>.10 and w.cross[j]*sg>.02 and j>1: j-=1; sg=w.out[j]      # not where the outer side of a corner lies uphill
        i=j; e=(w.left if sg>0 else w.right)[i]; q=P[i,:2]+w.n[i]*sg*(e+.15); L.append((q[0],q[1],w.zs[i]+w.tilt[i]*sg*e,math.atan2(w.t[i,1],w.t[i,0]),w.s[i]))
    i=np.searchsorted(w.s,w.stair1+.25); q=P[i,:2]+np.array((1.32,0)); L.append((q[0],q[1],-3.0,0.,w.s[i])); h.L=np.array(L); l=h.L; h.R=np.vstack([h.R]+[np.column_stack([(l[:,0]+u)/l[:,1],(l[:,2]+v)/l[:,1],l[:,1]]) for u,v in ((-.2,.1),(.2,.1),(-.2,.75),(.2,.75),(0,1.0))]); say('lanterns',len(L),'steps',np.round(np.diff(h.L[:,4]),1))
def lantern_mesh():
    """a small old lantern: iron frame, stone coloured by rust, four panes, a flat pyramid as roof. Origin at the foot; about 0.25 x 0.25 x 0.46 m"""
    P=[];F_=[]
    def box(x0,x1,y0,y1,z0,z1,k=1.):
        n=len(P); c,d=(x0+x1)/2,(y0+y1)/2
        for z,q in ((z0,1.),(z1,k)):
            for x,y in ((x0,y0),(x1,y0),(x1,y1),(x0,y1)): P.append((c+(x-c)*q,d+(y-d)*q,z))
        F_.extend([(n+3,n+2,n+1,n),(n+4,n+5,n+6,n+7)]+[(n+i,n+(i+1)%4,n+4+(i+1)%4,n+4+i) for i in range(4)])
    a=.115; box(-a,a,-a,a,0,.022); e=.009
    for x in (-1,1):
        for y in (-1,1): cx,cy=x*(a-.016),y*(a-.016); box(cx-e,cx+e,cy-e,cy+e,.022,.262)
    box(-a-.006,a+.006,-a-.006,a+.006,.262,.274); box(-a-.03,a+.03,-a-.03,a+.03,.274,.352,.30); box(-.034,.034,-.034,.034,.352,.378); box(-.042,.042,-.042,.042,.378,.386,.5)
    n=10; ang=np.linspace(0,math.pi,n)                                  # the ring for the hand
    for i in range(n-1):
        p,q=[(math.cos(t)*.052,.386+math.sin(t)*.075) for t in (ang[i],ang[i+1])]; k=len(P)
        for x,z in (p,q):
            for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1)): P.append((x*(1+sx*.05),sy*.004,z+sx*.004*math.sin(ang[i])))
        F_.extend([(k+j,k+(j+1)%4,k+4+(j+1)%4,k+4+j) for j in range(4)])
    return np.array(P),np.array(F_)
def lanterns(h):
    r=rnd(23); g=h.g; w=h.w; iron=Mat('lantern_iron'); p=iron.pos(); iron.surface(Base_Color=iron.mix(iron.rng(iron.noise(p,28.,4,.7),.40,.64),(.050,.044,.038),(.17,.078,.036)),Metallic=.25,Roughness=.75); fm=mesh('lantern_frame',*(lambda a:(a[0],[a[1]]))(lantern_mesh()),False,[iron.m])
    # panes: sooty glass by day. The material is called GLOW... and has one single node with a strength, a plain number, so that bake.glow can switch it
    gl=Mat('GLOW_lantern'); t=gl.attr('t'); gl.t.nodes.remove(gl.b); d=gl.node('ShaderNodeBsdfDiffuse'); d.inputs['Color'].default_value=(.075,.066,.055,1); y=gl.node('ShaderNodeBsdfGlossy'); y.inputs['Roughness'].default_value=.5; x=gl.node('ShaderNodeMixShader'); x.inputs[0].default_value=.05; e=gl.node('ShaderNodeEmission'); gl.put(e.inputs['Color'],gl.ramp(t,[(0,(.22,.055,.008)),(.45,(.80,.30,.065)),(1.,(1.,.66,.28))])); e.inputs['Strength'].default_value=GLOW; ad=gl.node('ShaderNodeAddShader')
    for u,v in ((d.outputs[0],x.inputs[1]),(y.outputs[0],x.inputs[2]),(x.outputs[0],ad.inputs[0]),(e.outputs[0],ad.inputs[1]),(ad.outputs[0],gl.out.inputs[0])): gl.t.links.new(u,v)
    # the light one sees: a flame inside and the four panes, warm at the height of the flame
    a=.099; P=[];Fc=[];tt=[]; zz=np.linspace(.030,.256,7);
    for k in range(4):
        c,s=[(1,0),(0,1),(-1,0),(0,-1)][k]; b=len(P)
        for z in zz:
            for u in np.linspace(-.9,.9,7): x,y=a,u*a; P.append((c*x-s*y,s*x+c*y,z)); tt.append(math.exp(-((z-.13)/.07)**2-(u/.75)**2))
        Fc+=[(b+j*7+i,b+j*7+i+1,b+(j+1)*7+i+1,b+(j+1)*7+i) for j in range(6) for i in range(6)]
    pane=mesh('lantern_glow',np.array(P),[np.array(Fc)],True,[gl.m],t=np.array(tt)); posts=[]; low=[]; pm_=Mat('lantern_posts'); q_=pm_.world(); pm_.surface(Base_Color=pm_.hsv(rock_color(pm_,q_,.30,1.1,.12),.5,.85,pm_.rng(pm_.random(),0,1,.72,1.22,False)),Roughness=.92,Specular_IOR_Level=.25,Normal=pm_.bump(pm_.noise(q_,7.,5,.7),.7,.03)); bm=pm_.m
    for i in range(5): q,f=K.block(300+i,7,6,.93,.02); posts.append(mesh(f'lantern_post_{i}',q*np.array((r.uniform(.24,.34),r.uniform(.24,.34),r.uniform(.72,.92))),[f],True,[bm])); q,f=K.block(320+i,7,9,.86,.03); low.append(mesh(f'lantern_stone_{i}',q*np.array((r.uniform(.42,.66),r.uniform(.34,.46),r.uniform(.34,.44))),[f],True,[bm]))
    order=r.permutation(len(h.L)-1); flat=set(order[:(len(h.L)-1)//3].tolist())
    for i,(x,y,z,yaw,s) in enumerate(h.L):
        n=f'{i:02d}'; last=i==len(h.L)-1; bend=float(np.interp(s,w.s,w.turn)); on=i in flat and not last; pm=(low if on else posts)[i%5]; ph=max(v.co.z for v in pm.vertices); lift=.42 if last else r.uniform(.05,.16) if on else r.uniform(.17,.62); a=yaw+r.normal(0,.35); tip=(r.normal(0,.03),r.normal(0,.03)) if last else tuple(r.normal(0,.055,2)); obj('HILL_POST_'+n,pm,h.C,(x,y,z+lift-ph),(tip[0],tip[1],a)); q=(x-math.sin(-tip[1])*0,y,z+lift-.012); obj('LANTERN_'+n,fm,h.C,q,(tip[0],tip[1],a),(1.12,)*3); e=obj('LANTERN_GLOW_'+n,pane,h.C,q,(tip[0],tip[1],a),(1.12,)*3); e.visible_shadow=False; e.visible_diffuse=False; e.visible_glossy=False
        l=bpy.data.lights.new('LANTERN_LIGHT_'+n,'POINT'); k=r.random(); l.energy=float(LIGHT if last else r.uniform(90,185))*(.55 if on else .66 if bend>.16 else 1.); l.color=(1.,.50+.10*k,.17+.11*k); l.shadow_soft_size=.035; k=obj('LANTERN_LIGHT_'+n,l,h.C,(q[0],q[1],q[2]+.165)); k['s']=float(s)
LIGHT,GLOW=150.,6.
def lit(on=True):
    """all lanterns on or off, as bake.glow does it"""
    for o in bpy.data.objects:
        if o.name.startswith('LANTERN_LIGHT_'): o.hide_render=not on
    m=bpy.data.materials['GLOW_lantern']; next(n for n in m.node_tree.nodes if n.type=='EMISSION').inputs['Strength'].default_value=GLOW if on else 0.

# ------------------------------------------------------------------ way as a curve, places for the others
def marks(h):
    w=h.w; c=bpy.data.curves.new('PATH','CURVE'); c.dimensions='3D'; P=np.column_stack([w.P[:,:2],w.zs]); i=np.argmax(np.array([frame.pixel('tall',*p)[1] for p in P])<1.06); q=np.unique(np.r_[np.arange(i,len(P)-1,5),len(P)-1]); P=P[q]; s=c.splines.new('POLY'); s.points.add(len(P)-1); s.points.foreach_set('co',np.column_stack([P,np.ones(len(P))]).astype('f4').ravel()); obj('PATH',c,h.C)
    e=obj('CHAPEL_SPOT',None,h.C,S.CHAPEL); e.empty_display_size=3
    for i,(what,x,y,H,turn) in enumerate(CEDAR_PLAN): z=float(h.g.read(h.G,x,y)); e=obj(f'CEDAR_SPOT_{i:02d}',None,h.C,(x,y,z-.1)); e['height']=float(H); e['what']=what; b=[hides(h,np.array([x]),np.array([y]),np.array([z]),np.array([r]),np.array([t]),False)[0] for r,t in ((.4,H),(H*.42,H))]; print('   cedar',i,what,'foot',round(x,1),round(y,1),round(z,1),'trunk hides way:',b[0],' crown (radius %.1f) hides way:'%(H*.42),b[1])

# ------------------------------------------------------------------ what changes with the hour on the hillside
# HILL_FILL: direction (azimuth, height), angle of the lamp, light in W/m2, and how much of it is only there because the sky of light.py is too weak for near things: (strength of the sky it was made for, strength at which that part is no longer needed, share)
FILL={'dawn':dict(az=272.,el=24.,angle=70.,light=(.46,.31,.17),sky=(.185,.40,.5)),      # the morning glow behind the eye; without it the slope is colder than everything round it
      'day':dict(az=243.,el=88.,angle=178.,light=(.21,.36,.62),sky=(.031,.070,1.)),       # by day the shade was 10 times darker than the sun on open ground, photographs show 2.4 to 4.5
      'evening':dict(az=296.,el=33.,angle=40.,light=(.235,.285,.355),sky=(.25,.50,.5)),
      'night':dict(az=300.,el=35.,angle=40.,light=(.238,.325,.433),sky=(.0058,.014,.5))}
def weather(h):
    """HILL_FILL: the light that the bright far side of the valley and the snow throw back on the hill, only for things in HILL. HILL_CLOUD: one soft cloud over the lower right part by day. Both are off until set_hour"""
    l=bpy.data.lights.new('HILL_FILL','SUN'); l.angle=math.radians(40); l.energy=0.; o=obj('HILL_FILL',l,h.C); o.hide_render=True; o.light_linking.receiver_collection=h.C
    x0,y0,z0=44.,128.,-22.; d=frame.sun(243,28); H=260.; q=(x0+d[0]/d[2]*H,y0+d[1]/d[2]*H,z0+H); m=Mat('HILL_CLOUD'); t=m.t; t.nodes.remove(m.b); p=m.pos(); s=m.xyz(p); u=m.math('DIVIDE',s[0],27.); v=m.math('DIVIDE',s[1],21.); rr=m.math('SQRT',m.math('ADD',m.math('MULTIPLY',u,u),m.math('MULTIPLY',v,v))); rr=m.math('ADD',rr,m.math('MULTIPLY',m.math('SUBTRACT',m.noise(p,.055,4,.55),.5),.9)); k=m.rng(rr,1.12,.52,0,CLOUD); x=m.node('ShaderNodeBsdfTransparent'); m.put(x.inputs[0],m.mix(k,(1,1,1),(0,0,0))); t.links.new(x.outputs[0],m.out.inputs[0])
    R=60.; e=obj('HILL_CLOUD',mesh('HILL_CLOUD',np.array([(-R,-R,0),(R,-R,0),(R,R,0),(-R,R,0)],float),[np.array([(0,1,2,3)])],False,[m.m]),h.C,q); e.visible_camera=e.visible_diffuse=e.visible_glossy=e.visible_transmission=False; e.hide_render=True
CLOUD=.55
def set_hour(name):
    """light.set_hour and what belongs only to the hillside. For bake.run(..., set_hour=hill.set_hour)"""
    import light; H=light.set_hour(name); o=bpy.data.objects.get('HILL_FILL'); f=FILL.get(name)
    if o:
        o.hide_render=f is None
        if f: a,b,k=f['sky']; now=H['sky'][2]; e=[v*(1-k*min(1.,max(0.,(now-a)/(b-a)))) for v in f['light']]; m=max(e); o.data.angle=math.radians(f['angle']); o.rotation_euler=mathutils.Vector(frame.sun(f['az'],f['el'])).to_track_quat('Z','Y').to_euler(); o.data.color=[v/max(m,1e-6) for v in e]; o.data.energy=m; o.hide_render=m<1e-3
    c=bpy.data.objects.get('HILL_CLOUD')
    if c: c.hide_render=name!='day'
    return H

if __name__=='__main__':
    main(); out=T+'hill2/hill.blend'; bpy.data.orphans_purge(do_recursive=True); bpy.context.preferences.filepaths.save_version=0; import os; bpy.ops.wm.save_as_mainfile(filepath=out+'.new',compress=True,relative_remap=False); os.replace(out+'.new',out); say('saved'); print(round(os.path.getsize(out)/1e6),'MB')
