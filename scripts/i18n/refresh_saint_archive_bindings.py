"""Extend the archive keyed contract, preserving every prior keyed value."""
import json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from i18n.make_bindings import build
FAMILY='saint-of-the-day-master'
def refresh(root, *, verify_only=False):
 import i18n.make_bindings as mb
 mb.ROOT=root
 path=root/f'locales/en/{FAMILY}-bindings.json';old=json.loads(path.read_text());new,_=build('saint-of-the-day.html',FAMILY,'saintDay')
 catalogs={p.parent.name:json.loads(p.read_text()) for p in root.glob(f'locales/*/{FAMILY}-copy.json')}
 result={l:dict(c) for l,c in catalogs.items()};history=json.loads((root/'locales/saint-day-archive.json').read_text());items={e['date']:e for e in history['entries']}
 def sig(b):return tuple(b.get(k) for k in ['selector','source','kind','nodeIndex','attribute'])
 existing={sig(b):b for b in old['bindings']}
 import re
 # The oldest cards are sealed: they keep every word and every key. Only the name of the calendar may stand in a link.
 def plain(b):return sig({**b,'selector':re.sub(r'( > p:nth-of-type\(1\) > span:nth-of-type\(1\)) > a:nth-of-type\(1\)$',r'\1',b['selector'])})
 sealed=tuple(f'#saint-day-{date} ' for date,item in items.items() if 'copy' not in item)
 for date in sealed:
  words=[{plain(b) for b in book['bindings'] if b['selector'].startswith(date)} for book in (old,new)]
  if words[0]!=words[1]:raise ValueError('Historical archive words changed: '+date)
 for b in new['bindings']:
  if sig(b) in existing:b['key']=existing[sig(b)]['key'];continue
  match=re.match(r'#saint-day-(\d{4}-\d{2}-\d{2}) > (.*)',b['selector'])
  if not match:raise ValueError('Unreviewed archive chrome changed: '+b['selector'])
  date,selector=match.groups();item=items[date]
  if 'copy' not in item:
   b['key']=next(o['key'] for o in old['bindings'] if plain(o)==plain(b));continue
  if '> time:' in selector:field='date'
  elif '> span:' in selector:field='calendar'
  elif selector.startswith('h3:'):field='name'
  elif selector.startswith('p:nth-of-type(2)'):field='story'
  elif selector.startswith('p:nth-of-type(3)'):field='provenance'
  elif selector.startswith('a:'):field='infoCta'
  else:raise ValueError('Unknown dated archive binding: '+selector)
  key='saintDay.archive.'+date+'.'+field;b['key']=key
  for lang in catalogs:
   if field=='date':value='.'.join(reversed(date.split('-')))
   else:value=item['copy'][lang][field]
   if key in result[lang] and result[lang][key]!=value and field not in item.get('amendedFields',[]):raise ValueError('Archive reviewed value changed: '+key)
   result[lang][key]=value
 # Every historical message stays present, including shared chrome keys.
 new['messages']=result['en']
 def encode(data):return json.dumps(data,ensure_ascii=False,indent=1)+'\n'
 catalogs_to_write={root/f'locales/{lang}/{FAMILY}-copy.json':encode(c) for lang,c in result.items()}
 if verify_only:
  # HEAD is volatile; every other contract byte and every catalog must already match.
  contract={**new,'sourceRevision':old['sourceRevision']}
  outputs={path:encode(contract),**catalogs_to_write}
  changed=[str(p.relative_to(root)) for p,data in outputs.items() if p.read_bytes()!=data.encode('utf-8')]
  if changed:raise ValueError('Protected archive bindings or catalogs would change: '+', '.join(changed))
  return contract
 path.write_text(encode(new))
 for p,data in catalogs_to_write.items():p.write_text(data)
 return new
if __name__=='__main__':refresh(Path(__file__).resolve().parents[2])
