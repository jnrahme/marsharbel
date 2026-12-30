const assert=require('node:assert/strict');const {resolve,locate}=require('../../same-page-resolver.js');
const hash='a'.repeat(64),revision='b'.repeat(40);
function variant(path){return{path,status:'verified',contentSha256:hash,sourceSha256:hash,proof:{keyedTextComplete:true,mediaParity:true,linkParity:true,schemaParity:true,anchorParity:true,interactionParity:true,editorialReview:'editorial-test-proof',nativeSampleReview:'native-test-proof',renderedReview:'render-test-proof'}}}
const manifest={version:1,languages:['en','ar','fr','es','pt','it','de','pl'],aliases:{en:'en',ar:'ar'},pages:{history:{sourceSha256:hash,sourceRevision:revision,variants:{en:variant('/history'),ar:variant('/ar/full-history')},anchorIDs:{timeline:{en:'timeline',ar:'chronologie'}}},guide:{sourceSha256:hash,sourceRevision:revision,variants:{en:variant('/en/biography'),ar:variant('/ar/biography')},anchorIDs:{}}}};
let n=0;function test(name,f){f();n++;console.log('PASS',name)}
test('same page, preserve query and mapped fragment',()=>{let r=resolve(manifest,'https://marsharbel.com/history?campaign=a#timeline','ar','en');assert.equal(r.href,'https://marsharbel.com/ar/full-history?campaign=a#chronologie')});
test('aliases and reverse English choice, preference irrelevant',()=>assert.equal(resolve(manifest,'https://marsharbel.com/ar/full-history.html?lang=fr#chronologie','en','ar').href,'https://marsharbel.com/history#timeline'));
test('separate guide stays separate guide',()=>assert.equal(resolve(manifest,'https://marsharbel.com/ar/biography','en','ar').href,'https://marsharbel.com/en/biography'));
test('missing third locale preserves exact URL and actual language',()=>{let u='https://marsharbel.com/ar/full-history?a=b#chronologie';let r=resolve(manifest,u,'fr','ar');assert.equal(r.href,u);assert.equal(r.contentLanguage,'ar');assert.equal(r.available,false)});
test('unknown fragment blocks safely',()=>assert.equal(resolve(manifest,'https://marsharbel.com/history#not-reviewed','ar','en').available,false));
test('unknown path stays put',()=>assert.equal(resolve(manifest,'https://marsharbel.com/not-reviewed?x=1#z','ar','en').href,'https://marsharbel.com/not-reviewed?x=1#z'));
test('same-language leaves query/hash untouched',()=>assert.equal(resolve(manifest,'https://marsharbel.com/history?x=1#z','en','en').href,'https://marsharbel.com/history?x=1#z'));
test('all missing review and parity properties fail closed',()=>{let v=manifest.pages.history.variants.ar;for(const key of Object.keys(v.proof)){let value=v.proof[key];delete v.proof[key];assert.equal(resolve(manifest,'https://marsharbel.com/history','ar','en').available,false);v.proof[key]=value}});
test('stale source hash blocks',()=>{let v=manifest.pages.history.variants.ar;v.sourceSha256='c'.repeat(64);assert.equal(resolve(manifest,'https://marsharbel.com/history','ar','en').available,false);v.sourceSha256=hash});
test('pending twin blocks',()=>{let v=manifest.pages.history.variants.ar;v.status='pending';assert.equal(resolve(manifest,'https://marsharbel.com/history','ar','en').available,false);v.status='verified'});
test('every offered code unavailable except actual source and reviewed Arabic',()=>{const fs=require('fs');const langs=JSON.parse(fs.readFileSync('scripts/tests/fixtures/legacy-language-options.json','utf8'));for(const lang of langs){const r=resolve(manifest,'https://marsharbel.com/history',lang.code,'en');assert.equal(r.available,['en','ar'].includes(lang.code))}assert.equal(langs.length,106)});
test('ambiguous identity throws not silent first match',()=>{manifest.pages.duplicate={variants:{fr:variant('/history')}};assert.throws(()=>locate(manifest,'/history'),/ambiguous-page-identity/);delete manifest.pages.duplicate});
console.log(n,'resolver cases passed; review IDs here are test fixtures only');
manifest.englishSources={'/ar/full-history':'/history'};
manifest.pages.history.variants.ar.status='pending';
let sourceEscape=resolve(manifest,'https://marsharbel.com/ar/full-history?lang=ar&campaign=test#unknown','en','ar');
assert.equal(sourceEscape.available,true);assert.equal(sourceEscape.reason,'english-source');assert.equal(sourceEscape.href,'https://marsharbel.com/history?campaign=test');
assert.equal(resolve(manifest,'https://marsharbel.com/ar/full-history','fr','ar').available,false);
console.log('English source is always offered even when current translation is pending; non-English gate unchanged PASS');
manifest.publishedHomes={en:'/',ar:'/ar/',fr:'/fr/'};
assert.equal(resolve(manifest,'https://marsharbel.com/ar/?lang=ar','fr','ar').href,'https://marsharbel.com/fr/');
assert.equal(resolve(manifest,'https://marsharbel.com/ar/full-history','fr','ar').available,false);
console.log('All published home routes switch, article review gate stays unchanged PASS');

// The English source escape preserves only reviewed, explicitly mapped fragments.
manifest.pages.history.variants.ar.status='verified';
assert.equal(resolve(manifest,'https://marsharbel.com/ar/full-history?lang=ar&campaign=test#chronologie','en','ar').href,'https://marsharbel.com/history?campaign=test#timeline');
assert.equal(resolve(manifest,'https://marsharbel.com/ar/full-history#not-reviewed','en','ar').href,'https://marsharbel.com/history');
assert.equal(resolve(manifest,'https://marsharbel.com/ar/full-history#%E0%A4%A','en','ar').href,'https://marsharbel.com/history');
manifest.pages.history.variants.en.status='pending';
assert.equal(resolve(manifest,'https://marsharbel.com/ar/full-history#chronologie','en','ar').href,'https://marsharbel.com/history');
manifest.pages.history.variants.en.status='verified';
manifest.pages.history.variants.ar.status='pending';
assert.equal(resolve(manifest,'https://marsharbel.com/ar/full-history#chronologie','en','ar').href,'https://marsharbel.com/history');
manifest.pages.history.variants.ar.status='verified';
console.log('English escape reviewed anchors preserved; unknown/malformed/pending fragments cleared PASS');

// Chinese now has a published home; travel keeps its own English source.
{
 const entry={version:1,languages:['en','zh-Hans','fr'],pages:{},englishSources:{'/zh-Hans/travel':'/travel'},publishedHomes:{en:'/',fr:'/fr/','zh-Hans':'/zh-Hans/'}};
 for(const path of ['/zh-Hans/','/zh-Hans/index','/zh-Hans/index.html']){
  assert.equal(resolve(entry,'https://marsharbel.com'+path+'?lang=zh-Hans&campaign=entry#planning','en','zh-Hans').href,'https://marsharbel.com/?campaign=entry');
  assert.equal(resolve(entry,'https://marsharbel.com'+path,'fr','zh-Hans').href,'https://marsharbel.com/fr/');
 }
 assert.equal(resolve(entry,'https://marsharbel.com/zh-Hans/travel','en','zh-Hans').href,'https://marsharbel.com/travel');
 for(const sourcePath of ['saint-charbel-movie.html','saint-charbel-oil.html']){
  const page={sourcePath,variants:{en:{path:'/'+sourcePath.replace('.html',''),status:'pending'}}};
  entry.pages.only=page;
  const result=resolve(entry,'https://marsharbel.com'+page.variants.en.path+'?lang=en&campaign=entry#x','fr','en');
  if(sourcePath==='saint-charbel-movie.html'){
    assert.equal(result.available,false);
    assert.equal(result.reason,'translation-unavailable');
    assert.equal(result.href,'https://marsharbel.com/saint-charbel-movie?lang=en&campaign=entry#x');
    assert.equal(result.contentLanguage,'en');
  }else{
    assert.equal(result.available,true);
    assert.equal(result.reason,'published-home-fallback');
    assert.equal(result.href,'https://marsharbel.com/fr/?campaign=entry');
  }
  page.sourceSha256=hash;page.sourceRevision=revision;page.variants.en=variant(page.variants.en.path);page.variants.fr=variant('/fr/verified-'+sourcePath.replace('.html',''));
  const reviewed=resolve(entry,'https://marsharbel.com'+page.variants.en.path,'fr','en');assert.equal(reviewed.reason,'verified-twin');assert.equal(new URL(reviewed.href).pathname,page.variants.fr.path);
  delete page.variants.fr;
  assert.equal(resolve(entry,'https://marsharbel.com'+page.variants.en.path,'xx','en').available,false);
 }
 entry.pages.only.sourcePath='other.html';assert.equal(resolve(entry,'https://marsharbel.com/saint-charbel-oil','fr','en').available,false);
 console.log('Chinese real-home routing, movie opt-out and finite oil locale-home fallback PASS');
}

// Film premiere pages exist for every published language but are not same-page twins.
// The header switcher must open that language's film page, and a home only when the film page is absent.
{
 const fs=require('fs'),vm=require('vm');
 const ctx={};ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(fs.readFileSync('same-page-manifest.js','utf8'),ctx);
 const manifest=ctx.SC_SAME_PAGE_MANIFEST;
 const langs=['ar','fr','es','pt','it','de','pl','ru','hi','th','zh-Hans'];
 for(const lang of langs){
  const fromEnglish=resolve(manifest,'https://marsharbel.com/charbel-film-premiere?lang=en&campaign=film#trailer',lang,'en');
  assert.equal(fromEnglish.available,true,lang);
  assert.equal(fromEnglish.reason,'film-locale',lang);
  assert.equal(fromEnglish.contentLanguage,lang);
  assert.equal(new URL(fromEnglish.href).pathname,'/'+lang+'/charbel-film-premiere');
  assert.equal(new URL(fromEnglish.href).search,'?campaign=film');
  assert.equal(new URL(fromEnglish.href).hash,'');
  const back=resolve(manifest,'https://marsharbel.com/'+lang+'/charbel-film-premiere','en',lang);
  assert.equal(back.reason,'english-source');
  assert.equal(new URL(back.href).pathname,'/charbel-film-premiere');
 }
 const crossed=resolve(manifest,'https://marsharbel.com/fr/charbel-film-premiere','ar','fr');
 assert.equal(crossed.reason,'film-locale');
 assert.equal(new URL(crossed.href).pathname,'/ar/charbel-film-premiere');
 assert.equal(resolve(manifest,'https://marsharbel.com/charbel-film-premiere','en','en').reason,'same-language');
 const withoutHindi=JSON.parse(JSON.stringify(manifest));
 delete withoutHindi.englishSources['/hi/charbel-film-premiere'];
 const hindiHome=resolve(withoutHindi,'https://marsharbel.com/charbel-film-premiere','hi','en');
 assert.equal(hindiHome.reason,'published-home-fallback');
 assert.equal(new URL(hindiHome.href).pathname,'/hi/');
 for(const [actual,path] of [['en','/saint-charbel-movie'],['ar','/ar/saint-charbel-movie']]){
  for(const lang of manifest.languages){
   const current='https://marsharbel.com'+path;
   const result=resolve(manifest,current,lang,actual);
   assert.equal(result.available,['en','ar'].includes(lang),`${actual}:${lang}`);
   assert.equal(new URL(result.href).pathname,lang==='en'?'/saint-charbel-movie':lang==='ar'?'/ar/saint-charbel-movie':path);
  }
 }
 assert.equal(resolve(manifest,'https://marsharbel.com/saint-charbel-prayer-for-healing','ar','en').available,false);
 console.log('Movie exact EN/AR twins and all missing-language choices disabled; unapproved Arabic Healing remains unavailable PASS');
 assert.equal(resolve(manifest,'https://marsharbel.com/news','fr','en').available,false);
 console.log('Film premiere switcher opens each language film page, otherwise that language home PASS');
}

// Locale story shelves are published, but they are not a reviewed same-page family.
{
 const fs=require('fs'),vm=require('vm');
 const ctx={};ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(fs.readFileSync('same-page-manifest.js','utf8'),ctx);
 const manifest=ctx.SC_SAME_PAGE_MANIFEST;
 const langs=['ar','fr','es','pt','it','de','pl','ru','hi','th','zh-Hans'];
 for(const lang of langs){
  const fromEnglish=resolve(manifest,'https://marsharbel.com/stories?q=charbel',lang,'en');
  assert.equal(fromEnglish.available,true,lang);
  assert.equal(fromEnglish.reason,'stories-locale',lang);
  assert.equal(new URL(fromEnglish.href).pathname,'/'+lang+'/stories');
  const back=resolve(manifest,'https://marsharbel.com/'+lang+'/stories','en',lang);
  assert.equal(back.reason,'english-source');
  assert.equal(new URL(back.href).pathname,'/stories');
 }
 const crossed=resolve(manifest,'https://marsharbel.com/de/stories','ar','de');
 assert.equal(crossed.reason,'stories-locale');
 assert.equal(new URL(crossed.href).pathname,'/ar/stories');
 assert.equal(resolve(manifest,'https://marsharbel.com/stories','en','en').reason,'same-language');
 console.log('Story shelf switcher opens each language shelf PASS');
}

// The angel prayers have an address of their own in every language of their registry. The others have no such page (Arabic and German wait for a native reader).
{
 const fs=require('fs'),vm=require('vm');
 const ctx={};ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(fs.readFileSync('same-page-manifest.js','utf8'),ctx);
 const manifest=ctx.SC_SAME_PAGE_MANIFEST;
 const {english,routes}=require('../../locales/registry.json').pageMirrors['angel-prayers-master'];
 const all={en:english,...routes};
 for(const [from,start] of Object.entries(all))for(const [to,goal] of Object.entries(all)){
  const r=resolve(manifest,'https://marsharbel.com'+start,to,from);
  assert.equal(r.available,true,from+' to '+to);assert.equal(new URL(r.href).pathname,goal);assert.equal(r.contentLanguage,to);
  assert.equal(r.reason,from===to?'same-language':to==='en'?'english-source':'angel-prayers-locale');
 }
 const missing=manifest.languages.filter(code=>!all[code]);
 assert.ok(missing.includes('ru'));
 for(const code of missing)assert.equal(resolve(manifest,'https://marsharbel.com'+english,code,'en').available,false,code);
 console.log('Language selector opens the angel prayers in every language that has them PASS');
}

{
 const {homePublicationLocales, locales, site, sponsorRoutes} = require('../../locales/registry.json');
 const publishedHomes = Object.fromEntries(homePublicationLocales.map(lang => [lang, locales[lang].home]));
 const entry = {languages:homePublicationLocales, pages:{}, publishedHomes};
 for (const [lang, route] of Object.entries(sponsorRoutes)) {
  for (const [target, destination] of Object.entries(sponsorRoutes)) {
   const switched = resolve(entry, site + route + '?lang=' + lang + '&campaign=home#top', target, lang);
   assert.equal(switched.available, true);
   assert.equal(switched.contentLanguage, target);
   assert.equal(switched.href, site + destination + (lang === target ? '?lang=' + lang + '&campaign=home#top' : '?campaign=home'));
  }
  assert.equal(resolve(entry, site + route, 'unknown', lang).available, false);
 }
 assert.equal(resolve(entry, site + '/sponsors-archive', 'ar', 'en').available, false);
 console.log('Each sponsor route keeps the same page across published languages PASS');
}
