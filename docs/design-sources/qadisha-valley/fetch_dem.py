"""Height tiles (SRTM, NASA/USGS, public domain) for the mountains of Lebanon, zoom 13, about 16 m per point."""
import urllib.request, concurrent.futures as f, os, math
Z=13; X=range(4908,4922); Y=range(3260,3274)
def get(k):
    x,y=k; p=f'dem/{Z}_{x}_{y}.png'
    if os.path.exists(p) and os.path.getsize(p)>100: return 0
    for n in range(4):
        try:
            d=urllib.request.urlopen(urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png',headers={'User-Agent':'curl/8.7.1'}),timeout=30).read(); open(p,'wb').write(d); return len(d)
        except Exception as e:
            if n==3: raise
with f.ThreadPoolExecutor(8) as e: s=list(e.map(get,[(x,y) for x in X for y in Y]))
print(len(s),'tiles',sum(s),'bytes')
