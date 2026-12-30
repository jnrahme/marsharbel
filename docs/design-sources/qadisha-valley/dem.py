"""dem.py : one height field from the tiles (run inside Blender's Python, it has numpy). Saves dem.npy (metres, north row first) and its frame."""
import bpy, numpy as np, json, math, glob, os
D='/marsharbel-work/Motion-2026-12-29/terrain/'
Z=13; X=range(4908,4922); Y=range(3260,3274)
H=np.zeros((len(Y)*256,len(X)*256),np.float32)
for j,y in enumerate(Y):
    for i,x in enumerate(X):
        im=bpy.data.images.load(f'{D}dem/{Z}_{x}_{y}.png'); im.colorspace_settings.name='Non-Color'
        a=np.empty(256*256*im.channels,np.float32); im.pixels.foreach_get(a); a=np.rint(a.reshape(256,256,-1)*255)[::-1]
        H[j*256:(j+1)*256,i*256:(i+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768; bpy.data.images.remove(im)
np.save(D+'dem.npy',H); print('heights',H.min(),H.max(),H.shape)
n=2**Z*256; top=Y[0]*256; left=X[0]*256
j,i=np.unravel_index(H.argmax(),H.shape); lon=(left+i+.5)/n*360-180; lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*(top+j+.5)/n)))); print('highest point',H.max(),lat,lon)
