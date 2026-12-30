"""frame.py : the one frame that everybody works in. 1 unit = 1 metre, the eye is the origin, +Y = the direction one looks (true azimuth AZ), +X = right, +Z = up.
import frame; frame.height(x,y) gives the true ground (SRTM) at a point of the frame, curvature of the Earth included."""
import numpy as np, math
D='/marsharbel-work/Motion-2026-12-29/terrain/'
LAT,LON,AZ=34.2520,35.9430,94.0; UP=260.0
_Z=13; _n=2**_Z*256; _L=4908*256; _T=3260*256; M=156543.03392*math.cos(math.radians(LAT))/2**_Z
H=np.load(D+'dem.npy',mmap_mode='r')
X0=(LON+180)/360*_n-_L; Y0=(1-math.asinh(math.tan(math.radians(LAT)))/math.pi)/2*_n-_T
def _s(x,y):
    x=np.clip(np.asarray(x,float),0,H.shape[1]-2.001); y=np.clip(np.asarray(y,float),0,H.shape[0]-2.001); i=x.astype(int); j=y.astype(int); u=x-i; v=y-j
    return (H[j,i]*(1-u)+H[j,i+1]*u)*(1-v)+(H[j+1,i]*(1-u)+H[j+1,i+1]*u)*v
EYE=float(_s(X0,Y0))+UP
_a=math.radians(AZ)
def height(x,y):
    x=np.asarray(x,float); y=np.asarray(y,float); e=x*math.cos(_a)+y*math.sin(_a); n=-x*math.sin(_a)+y*math.cos(_a)
    return _s(X0+e/M,Y0-n/M)-EYE-(x*x+y*y)*.87/2/6371000
def place(lat,lon):
    """a real place (degrees) in the frame"""
    e=((lon+180)/360*_n-_L-X0)*M; n=-((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*_n-_T-Y0)*M
    x=e*math.cos(_a)-n*math.sin(_a); y=e*math.sin(_a)+n*math.cos(_a); return x,y,float(height(x,y))
# the two pictures: width, height, horizontal field in degrees, where the horizon (eye level) lies from the top 0..1, turn to the right in degrees
CAMS={'wide':(1920,860,40.0,.585,0.0),'tall':(1000,1180,26.0,.50,3.0)}
def cameras():
    import bpy
    out={}
    for k,(w,h,fov,hz,turn) in CAMS.items():
        c=bpy.data.cameras.new('CAM_'+k.upper()); o=bpy.data.objects.new('CAM_'+k.upper(),c); bpy.context.scene.collection.objects.link(o)
        c.sensor_fit='HORIZONTAL'; c.angle=math.radians(fov); o.rotation_euler=(math.pi/2,0,-math.radians(turn)); c.shift_y=(hz-.5)*h/w; c.clip_start=.5; c.clip_end=80000; out[k]=o
    return out
def aim(k,scale=1.0):
    import bpy
    s=bpy.context.scene; w,h=CAMS[k][:2]; s.camera=bpy.data.objects['CAM_'+k.upper()]; s.render.resolution_x=int(w*scale); s.render.resolution_y=int(h*scale); s.render.resolution_percentage=100
def sun(az,el):
    """direction to a light at a true azimuth and height, in the frame"""
    a=math.radians(az-AZ); e=math.radians(el); return (math.sin(a)*math.cos(e),math.cos(a)*math.cos(e),math.sin(e))
def gpu():
    import bpy
    p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
    for d in p.devices: d.use=d.type=='METAL'
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='GPU'

def pixel(k,x,y,z):
    """where a point of the frame lies in a picture: 0..1 from the left, 0..1 from the top, distance"""
    w,h,fov,hz,turn=CAMS[k]; a=math.radians(turn); X=x*math.cos(a)-y*math.sin(a); Y=x*math.sin(a)+y*math.cos(a); f=w/2/math.tan(math.radians(fov/2)); return .5+X/Y*f/w, hz-z/Y*f/h, math.hypot(x,y)
