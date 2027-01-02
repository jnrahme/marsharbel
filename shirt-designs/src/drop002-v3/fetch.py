import sys, json, urllib.request, urllib.parse, os, time
from commons import get, UA
def info(title):
    d=get(dict(action='query',titles=title,prop='imageinfo',iiprop='size|url|extmetadata|mime',iiurlwidth=600))
    p=next(iter(d['query']['pages'].values())); ii=p['imageinfo'][0]; return p['title'],ii
def dl(url,path):
    for k in range(5):
        try:
            r=urllib.request.Request(url,headers=UA); open(path,'wb').write(urllib.request.urlopen(r,timeout=300).read()); return
        except Exception as e: print('retry',e); time.sleep(5*(k+1))
if __name__=='__main__':
    mode=sys.argv[1]; out=sys.argv[2]; os.makedirs(out,exist_ok=True); meta={}
    for t in sys.argv[3:]:
        title,ii=info(t if t.startswith('File:') else 'File:'+t)
        em={k:v.get('value') for k,v in ii.get('extmetadata',{}).items() if k in ('LicenseShortName','LicenseUrl','Artist','DateTimeOriginal','ImageDescription','Credit','UsageTerms','Copyrighted')}
        meta[title]=dict(width=ii['width'],height=ii['height'],url=ii['url'],page=ii.get('descriptionurl'),**em)
        u=ii['thumburl'] if mode=='thumb' else ii['url']
        fn=os.path.join(out,(title[5:].replace(' ','_').replace('/','_'))[:90]+('.jpg' if mode=='thumb' else os.path.splitext(ii['url'])[1]))
        dl(u,fn); print(ii['width'],ii['height'],em.get('LicenseShortName'),fn)
    json.dump(meta,open(os.path.join(out,f'meta_{int(time.time())}.json'),'w'),indent=1)
