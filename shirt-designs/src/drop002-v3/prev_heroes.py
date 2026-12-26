import numpy as np, cv2, sys
from heroes2 import *
from PIL import Image
tiles=[]
ns=[int(a) for a in sys.argv[1:]] or list(HEROES)
for n in ns:
    m,win,s=hero(n,1200,1600,dark=True)
    img=np.zeros(m.shape+(3,),np.uint8); img[:]=(26,26,28); img[m]=CREAM
    im=Image.fromarray(img); im.thumbnail((400,520)); tiles.append((n,im,s,m.shape))
    print(n,m.shape,round(s,3),flush=True)
S=Image.new('RGB',(6*410,2*540),(200,200,200))
for k,(n,im,s,sh) in enumerate(tiles): S.paste(im,((k%6)*410,(k//6)*540))
S.save('../work/hero_preview.png')
