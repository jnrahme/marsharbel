// Catalog guard smoke test: a stale or empty locales/<lang>/storybook.json must never
// render "undefined"/"[object ...]" UI. Run: node scripts/qa/storybook_catalog_guard.cjs
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd(),mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.mp3':'audio/mpeg','.woff2':'font/woff2'};const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');let f=path.join(root,decodeURIComponent(u.pathname));if(!fs.existsSync(f)&&fs.existsSync(f+'.html'))f+='.html';if(!f.startsWith(root)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)});
(async()=>{await new Promise(r=>server.listen(4198,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome'});try{
const expectedAllStories=JSON.parse(fs.readFileSync(path.join(root,'locales/en/storybook.json'))).allStories;
const seen=[];
// 1) Empty catalog on an AR page at phone width: no undefined text, shelf pill skipped.
{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,reducedMotion:'reduce'});
await page.route('**/locales/**/storybook.json*',route=>{seen.push(route.request().url());route.fulfill({status:200,contentType:'application/json',body:'{}'})});
await page.goto('http://127.0.0.1:4198/ar/luminous-eucharist.html',{waitUntil:'networkidle'});
const text=await page.evaluate(()=>document.body.innerText);
if(text.includes('undefined')||text.includes('[object'))throw Error('stale catalog leaked placeholder text');
if(await page.locator('.story-shelf-link').count())throw Error('shelf pill rendered without a label');
await page.close()}
// 2) Real EN catalog still renders the shelf pill (storybook.js path).
{const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
await page.goto('http://127.0.0.1:4198/charbel-story-v2.html',{waitUntil:'networkidle'});
const shelf=await page.locator('.story-shelf-link').textContent();
if(shelf!==expectedAllStories)throw Error('EN shelf pill regressed: '+shelf);
await page.close()}
// 3) Real EN catalog on a rosary book (storybook-rosary.js path).
{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,reducedMotion:'reduce'});
await page.goto('http://127.0.0.1:4198/luminous-eucharist.html',{waitUntil:'networkidle'});
const shelf=await page.locator('.story-shelf-link').textContent();
if(shelf!==expectedAllStories)throw Error('rosary shelf pill regressed: '+shelf);
await page.close()}
// 4) The catalog fetch carries the version query that busts pinned edge entries.
if(!seen.length||!seen.every(u=>u.includes('storybook.json?v=')))throw Error('catalog fetch missing version query: '+seen.join(','));
console.log(JSON.stringify({emptyCatalogGuard:true,shelfSkippedWithoutLabel:true,enShelf:expectedAllStories,rosaryShelf:true,versionedFetch:seen.length}));
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exit(1)});
