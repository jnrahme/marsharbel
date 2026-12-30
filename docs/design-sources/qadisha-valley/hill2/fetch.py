"""fetch.py : free material (Poly Haven, CC0) for the hillside. python3 fetch.py
The common part lies in D/terrain/assets/ (shared, only read here: round one fetched it). What the second round needs besides goes to hill2/assets/, one line for each in hill2/assets/SOURCES.md. What is there already is left alone."""
import json,subprocess,os,sys
A=os.path.dirname(os.path.abspath(__file__))+'/assets/'; UA='terrain-render/1.0'
MODELS={'namaqualand_cliff_02':'1k','namaqualand_cliff_01':'1k','namaqualand_boulder_02':'1k','namaqualand_boulder_03':'1k','namaqualand_boulder_05':'1k','boulder_01':'1k'}
def curl(u,p=None):
    if p is None: return subprocess.run(['curl','-s','-L','-m','60','-A',UA,u],capture_output=True).stdout
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True); t=p+f'.part{os.getpid()}'; subprocess.run(['curl','-s','-L','-m','600','--retry','4','-A',UA,'-o',t,u],check=True); os.replace(t,p)
def one(n,r):
    f=json.loads(curl(f'https://api.polyhaven.com/files/{n}')); x=f['blend'][r]['blend']; d=A+n+'/'; todo=[(d+f'{n}_{r}.blend',x['url'],x['size'])]+[(d+k,v['url'],v['size']) for k,v in x.get('include',{}).items()]
    if 'size' in sys.argv: print(n,round(sum(t[2] for t in todo)/1e6,1),'MB',[os.path.basename(t[0]) for t in todo]); return 0
    for p,u,s in todo: curl(u,p); assert os.path.getsize(p)==s,(p,os.path.getsize(p),s)
    s=A+'SOURCES.md'; old=open(s).read() if os.path.exists(s) else '# Free material of the second round, only for the hillside\n\n| name | address | licence |\n| --- | --- | --- |\n'
    if f'| {n} |' not in old: open(s,'w').write(old+f'| {n} | https://polyhaven.com/a/{n} (model {r}) | CC0 |\n')
    print(n,round(sum(t[2] for t in todo)/1e6,1),'MB',flush=True); return sum(t[2] for t in todo)
if __name__=='__main__': print('total MB',round(sum(one(n,r) for n,r in MODELS.items())/1e6))
