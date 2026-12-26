import sys, json, urllib.request, urllib.parse
UA={'User-Agent':'MarsharbelDesigner/1.0 (research; box)'}
API='https://commons.wikimedia.org/w/api.php'
def get(params):
    params['format']='json'
    r=urllib.request.Request(API+'?'+urllib.parse.urlencode(params),headers=UA)
    return json.load(urllib.request.urlopen(r,timeout=60))
def search(q,n=15):
    d=get(dict(action='query',list='search',srnamespace=6,srlimit=n,srsearch=q))
    titles=[x['title'] for x in d['query']['search']]
    if not titles: return []
    info=get(dict(action='query',titles='|'.join(titles),prop='imageinfo',iiprop='size|url|extmetadata|mime'))
    out=[]
    for p in info['query']['pages'].values():
        ii=(p.get('imageinfo') or [{}])[0]; em=ii.get('extmetadata',{})
        out.append((p['title'],ii.get('width'),ii.get('height'),ii.get('mime'),em.get('LicenseShortName',{}).get('value'),ii.get('url')))
    return out
if __name__=='__main__':
    for q in sys.argv[1:]:
        print('##',q)
        for t in search(q):
            if t[3] and 'image' in t[3]: print(' ',t[1],'x',t[2],'|',t[4],'|',t[0][:110])
