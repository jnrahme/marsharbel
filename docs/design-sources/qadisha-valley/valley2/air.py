"""air.py : where the first sun already reaches the air of the valley, and where the mist lies thicker. One number for each point that the eye sees: attribute `airshade` of light.py (x = share of the air before it that is still in the shade of the ridge at dawn, z = how much thicker (+) or thinner (-) the mist is on the way)."""
import numpy as np, math, ground as G, frame, light
F=np.float32
class Air:
    def __init__(s,land):
        c=30.; s.g=(-9000.,300.,c); nx=600; ny=660; X,Y=np.meshgrid(s.g[0]+np.arange(nx)*c,s.g[1]+np.arange(ny)*c); h=land.height(X,Y); H=light.HOURS['dawn']; sx,sy,sz=frame.sun(H['az'],H['el']); k=sx/sy; fall=c*sz/sy; S=np.full(h.shape,-9e3,F); x=np.arange(nx)
        # the edge of the shade sinks as one goes away from the ridge
        for j in range(ny-2,-1,-1): S[j]=np.interp(x+k,x,np.maximum(h[j+1],S[j+1]))-fall
        s.S=G.blur(S,1.3); s.fog=np.clip(1+1.15*G.fbm2(X/900,Y/1300,4,301)+.45*G.fbm2(X/240,Y/330,3,305),.05,2.6).astype(F)
    def at(s,x,y,z,steps=26):
        """x y z arrays of any shape"""
        sh=np.shape(x); x,y,z=[np.asarray(a,F).ravel() for a in (x,y,z)]; out=np.zeros((len(x),3),F); H=light.HOURS['dawn']; Hd=H['H']; Hf=H['Hf']; t=((np.arange(steps)+.5)/steps)**.8; w=np.diff(np.concatenate([[0],((np.arange(steps)+1.)/steps)**.8]))
        for a in range(0,len(x),400000):
            q=slice(a,a+400000); X,Y,Z=x[q],y[q],z[q]; lit=np.zeros(len(X),F); all_=lit.copy(); f0=lit.copy(); f1=lit.copy()
            for ti,wi in zip(t,w):
                u,v,zz=X*ti,Y*ti,Z*ti; d=np.exp(-zz/Hd)*wi; V=G.smooth(-22,22,zz-G.at(s.S,s.g,u,v)); lit+=d*V; all_+=d; e=np.exp(-np.clip(zz,-600,900)/Hf)*wi; f0+=e; f1+=e*G.at(s.fog,s.g,u,v)
            out[q,0]=1-lit/all_; out[q,2]=f1/f0-1
        return out.reshape(*sh,3)
