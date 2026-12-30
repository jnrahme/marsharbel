"""fetch.py : gets the few Poly Haven textures (CC0) that the chapel needs into terrain/assets, if they are not there yet"""
import json, os, urllib.request
A='/marsharbel-work/Motion-2026-12-29/terrain/assets/'; UA={'User-Agent':'terrain-render/1.0'}
WANT={'worn_rock_natural_01':('2k',('Diffuse','Displacement')),'medieval_wood':('1k',('Diffuse',))}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=90).read()
for n,(res,maps) in WANT.items():
    os.makedirs(A+n,exist_ok=True); f=None
    for m in maps:
        p=f'{A}{n}/{n}_{m.lower()}_{res}.jpg'
        if os.path.exists(p): continue
        f=f or json.loads(get('https://api.polyhaven.com/files/'+n)); open(p,'wb').write(get(f[m][res]['jpg']['url'])); print(p,os.path.getsize(p)//1024,'KB')
    s=open(A+'SOURCES.md').read(); l=f'| {n} | https://polyhaven.com/a/{n} (texture {res}, used by cedar) | CC0 |\n'
    if l not in s: open(A+'SOURCES.md','a').write(l)
