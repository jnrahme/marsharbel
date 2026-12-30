"""fetch.py : the free material of the valley (Poly Haven, CC0). Loads only what is missing; one line for each in assets/SOURCES.md."""
import urllib.request, os, json
D='/marsharbel-work/Motion-2026-12-29/terrain/assets/'
NEED={'marble_cliff_05':('Diffuse/2k/jpg','Displacement/2k/exr'),'marble_cliff_04':('Diffuse/2k/jpg','Displacement/2k/exr'),'rocky_terrain_03':('Diffuse/2k/jpg','Displacement/2k/exr'),'aerial_rocks_02':('Diffuse/2k/jpg','Displacement/2k/exr'),'aerial_grass_rock':('Diffuse/2k/jpg',)}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'terrain-render/1.0'}),timeout=60).read()
def path(name,kind): k,r,e=kind.split('/'); return f'{D}{name}/textures/{name}_{k.lower()}_{r}.{e}'
def all():
    for n,kinds in NEED.items():
        miss=[k for k in kinds if not os.path.exists(path(n,k))]
        if not miss: continue
        f=json.loads(get('https://api.polyhaven.com/files/'+n)); os.makedirs(D+n+'/textures',exist_ok=True)
        for k in miss: a,r,e=k.split('/'); open(path(n,k),'wb').write(get(f[a][r][e]['url']))
        p=D+'SOURCES.md'; s=open(p).read()
        if f'| {n} |' not in s: open(p,'a').write(f'| {n} | https://polyhaven.com/a/{n} (texture 2k, used by valley) | CC0 |\n')
        print('loaded',n,miss)
if __name__=='__main__': all()
