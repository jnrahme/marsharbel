"""tile.py out.jpg columns a.jpg b.jpg ... : pictures side by side"""
import sys
from PIL import Image
o,c=sys.argv[1],int(sys.argv[2]); I=[Image.open(p).convert('RGB') for p in sys.argv[3:]]; R=[I[k:k+c] for k in range(0,len(I),c)]; W=max(sum(i.width+6 for i in r)-6 for r in R); H=sum(max(i.height for i in r)+6 for r in R)-6; im=Image.new('RGB',(W,H),(20,20,20)); y=0
for r in R:
    x=0
    for i in r: im.paste(i,(x,y)); x+=i.width+6
    y+=max(i.height for i in r)+6
im.save(o,quality=92); print(im.size)
