"""fetch.py : free material (Poly Haven, CC0) for the hillside. python3 fetch.py ; writes to D/terrain/assets/<name>/ and one line for each to SOURCES.md. What is there already is left alone."""
import json,subprocess,os,sys,time
A='/marsharbel-work/Motion-2026-12-29/terrain/assets/'; UA='terrain-render/1.0'
MODELS={'rock_face_01':'2k','rock_face_02':'2k','rock_moss_set_01':'2k','rock_moss_set_02':'2k','searsia_lucida':'1k','searsia_burchellii':'1k','othonna_cerarioides':'1k','wild_rooibos_bush':'1k','leipoldtia_schultzei':'1k'}
TEX={'rocky_trail':'2k','forrest_ground_01':'2k','rocks_ground_03':'2k','rock_boulder_dry':'2k','marble_rock_02':'2k','rocks_ground_01':'2k'}
def curl(u,p=None):
    if p is None: return subprocess.run(['curl','-s','-L','-m','60','-A',UA,u],capture_output=True).stdout
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True); t=p+f'.part{os.getpid()}'; subprocess.run(['curl','-s','-L','-m','600','--retry','4','-A',UA,'-o',t,u],check=True); os.replace(t,p)
def note(n,kind):
    f=A+'SOURCES.md'; s=open(f).read()
    if f'| {n} |' in s or f'| {n} (' in s: return
    with open(f,'a') as h: h.write(f'| {n} | https://polyhaven.com/a/{n} ({kind}, used by hill) | CC0 |\n')
tot=0
def one(n,r,fm):
    global tot
    f=json.loads(curl(f'https://api.polyhaven.com/files/{n}')); x=f[fm][r][fm]; d=A+n+'/'
    todo=[(d+f'{n}_{r}.{fm}',x['url'],x['size'])]+[(d+k,v['url'],v['size']) for k,v in x.get('include',{}).items()]
    for p,u,s in todo: curl(u,p); assert os.path.getsize(p)==s,(p,os.path.getsize(p),s); tot+=s
    note(n,'model '+r); print(n,round(sum(t[2] for t in todo)/1e6,1),'MB',flush=True)
def tex(n,r):
    global tot
    f=json.loads(curl(f'https://api.polyhaven.com/files/{n}')); d=A+n+'/textures/'
    for m,w in (('Diffuse','diff'),('nor_gl','nor_gl'),('Rough','rough'),('Displacement','disp')):
        if m in f and r in f[m]: x=f[m][r].get('jpg') or f[m][r].get('png'); p=d+os.path.basename(x['url']); curl(x['url'],p); tot+=x['size']
        else: print('  missing',n,m)
    note(n,'texture '+r); print(n,flush=True)
if __name__=='__main__':
    for n,r in TEX.items(): tex(n,r)
    for n,r in MODELS.items(): one(n,r,'blend')
    print('total MB',round(tot/1e6))
