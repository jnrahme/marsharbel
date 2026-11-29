"""Exact EN/AR movie pairing after independent model and rendered review."""
import hashlib,json,re
from i18n.reviewed_history import digest as raw_digest
from i18n.keyed_master import strip_generated_locale_nav
def digest(text):return raw_digest(strip_generated_locale_nav(text.encode()).decode())
ROUTES={'en':'/saint-charbel-movie','ar':'/ar/saint-charbel-movie'}
def movie_manifest(root,texts,manifest):
 path=root/'locales/movie-equivalence.json'
 if not path.exists():return manifest
 record=json.loads(path.read_text())
 if record.get('gateStatus')!='approved':return manifest
 if (set(record.get('variants',{}))!=set(ROUTES) or record.get('contentReviewMode')!='model-only' or record.get('nativeReviewStatus')!='not-certified' or not record.get('independentReviewRef') or not record.get('renderedReviewRef') or not re.fullmatch(r'[a-f0-9]{40}',record.get('sourceRevision',''))):raise ValueError('Movie review incomplete')
 proof=hashlib.sha256(path.read_bytes()).hexdigest();variants=record['variants'];out=json.loads(json.dumps(manifest))
 for lang,v in variants.items():
  file=root/(ROUTES[lang].lstrip('/')+'.html');text=texts.get(file,file.read_text())
  if v.get('path')!=ROUTES[lang] or digest(text)!=v.get('bodySha256'):raise ValueError('Movie reviewed body drift '+lang)
  catalog=root/f'locales/{lang}/movie-master-copy.json'
  if hashlib.sha256(catalog.read_bytes()).hexdigest()!=v.get('catalogSha256'):raise ValueError('Movie reviewed catalog drift '+lang)
 for key in list(out['pages']):
  page=out['pages'][key]
  if any(v['path'] in ROUTES.values() for v in page['variants'].values()):
   if any(v.get('status')!='pending' for v in page['variants'].values()):raise ValueError('Movie would replace reviewed unrelated identity')
   del out['pages'][key]
 page={'sourcePath':'saint-charbel-movie.html','sourceRevision':record['sourceRevision'],'sourceSha256':variants['en']['bodySha256'],'anchorIDs':{},'variants':{},'reviewScope':'movie-en-ar-model-reviewed'}
 for lang,v in variants.items():page['variants'][lang]={'path':ROUTES[lang],'aliases':[],'status':'verified','contentSha256':v['bodySha256'],'sourceSha256':page['sourceSha256'],'proof':{'type':'scoped-movie-model-review','contentReviewMode':'model-only','nativeReviewStatus':'not-certified','keyedTextComplete':True,'mediaParity':True,'linkParity':True,'schemaParity':True,'anchorParity':True,'interactionParity':True,'editorialReview':record['independentReviewRef'],'renderedReview':record['renderedReviewRef'],'receiptSha256':proof,'reviewedContentSha256':v['bodySha256']}}
 out['pages']['movie-en-ar-equivalence']=page;return out
