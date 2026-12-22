import puppeteer from 'puppeteer-core';
import {spawn} from 'node:child_process';import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url).pathname,dir=await mkdtemp(tmpdir()+'/hb-browser-'),port=18978,base='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['host/dev-server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),HB_STORE_DIR:dir,PUBLISH_TEST_MODE:'1',PAYWALL_MODE:'test',PUBLIC_ORIGIN:base},stdio:['ignore','pipe','pipe']});
let browser;const results=[];
const post=async(path,body,token)=>{const r=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});assert.equal(r.status,200);return r.json();};
try{
 await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('startup timeout')),10000);child.stdout.on('data',d=>{if(d.toString().includes('listening')){clearTimeout(t);resolve();}});child.once('error',reject);});
 browser=await puppeteer.launch({executablePath:process.env.CHROME||'/usr/local/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const email='parent@example.com',auth=await post('/api/auth/start',{email}),session=await post('/api/auth/verify',{email,code:auth.devCode});await post('/api/consent',{consent:true},session.token);
 const dismissIntro=async(p)=>{await p.evaluate(()=>{const el=document.getElementById("intro");const b=document.getElementById("introSkip");if(el&&!el.hidden&&b)b.click();const kid=document.getElementById("parentsKid");if(kid)kid.click();}).catch(()=>{});};
 const victim=await browser.newPage();await victim.goto(base);await dismissIntro(victim);
 const cookieLogin=await victim.evaluate(async email=>{const start=await (await fetch('/api/auth/start',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email})})).json();return (await fetch('/api/auth/verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,code:start.devCode})})).json();},email);
 session.token=cookieLogin.token;assert.ok((await victim.cookies()).some(c=>c.name==='hb_session'&&c.httpOnly));
 await victim.evaluate(token=>localStorage.setItem('hb-parent-session',JSON.stringify({token,email:'parent@example.com'})),session.token);
 const payload='<!doctype html><html><head><title>Isolation probe</title></head><body><!-- hb-public --><h1>Sam</h1><script>try{window.stolen=localStorage.getItem("hb-parent-session");window.blocked=false}catch(e){window.blocked=true;window.denial=e.name}</script></body></html>';
 await post('/api/publish',{slug:'isolated-yard',html:payload},session.token);
 const site=await browser.newPage();await site.goto(base+'/isolated-yard');
 const probe=await site.evaluate(()=>({blocked:window.blocked,denial:window.denial,stolen:window.stolen||null}));assert.equal(probe.blocked,true);assert.equal(probe.denial,'SecurityError');assert.equal(probe.stolen,null);results.push({name:'published script cannot read builder localStorage',pass:true,...probe});
 const apiBlocked=await site.evaluate(async base=>{try{await fetch(base+'/api/account',{credentials:'include'});return false;}catch{return true;}},base);assert.equal(apiBlocked,true);results.push({name:'published script cannot read parent account API with ambient cookies',pass:true});
 const booking=await site.evaluate(async base=>{const r=await fetch(base+'/api/book',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({requestId:'browser-probe-request',slug:'isolated-yard',name:'Neighbor',contact:'4025550199',service:'Mow',when:'Tomorrow',address:'123 Test Lane',t:5000})});return {status:r.status,body:await r.json()};},base);assert.equal(booking.status,200);assert.equal(booking.body.ok,true);results.push({name:'opaque-origin page successfully books through restricted CORS',pass:true});
 const ask=await post('/api/ask',{email:'other@example.com',first:'Sam',biz:'Sam’s Yard'});const parent=await browser.newPage();await parent.goto(base+'/?ask='+ask.token);await parent.waitForSelector('#askInviteNotice:not([hidden])');
 const state=await parent.evaluate(()=>({notice:document.querySelector('#askInviteNotice').textContent,hidden:document.querySelector('#pubBox').hidden}));assert.equal(state.hidden,true);assert.match(state.notice,/device where they built it/);results.push({name:'invitation on another device explains how to review the original draft',pass:true});
 // Sweep both supported seasonal pickers at phone width without changing the shipped season.
 const seasonSource=await readFile(new URL('../config/season.js',import.meta.url),'utf8');
 const seasonLine=/^const SEASON = "(auto|fall|winter|snow|summer)";$/m;
 const shippedSeason=seasonSource.match(seasonLine)?.[1];
 assert.ok(shippedSeason,'unknown deployed season');
 const seasonalTypes={fall:['snow','prep','lawn','pet','both'],snow:['snow','lawn','both','pet','prep']};
 const sharedTypes=['odd','wash','help','tutor','other'];
 for(const [season,seasonal] of Object.entries(seasonalTypes)){
  for(const type of [...seasonal,...sharedTypes]){
   const p=await browser.newPage();await p.setViewport({width:390,height:844});const errors=[];p.on('pageerror',e=>errors.push(String(e)));
   if(season!==shippedSeason){
    await p.setBypassServiceWorker(true);
    await p.setRequestInterception(true);
    p.on('request',request=>request.url()===base+'/config/season.js'
      ?request.respond({status:200,contentType:'application/javascript',body:seasonSource.replace(seasonLine,'const SEASON = "'+season+'";')})
      :request.continue());
   }
   await p.goto(base);await dismissIntro(p);await p.select('#stepJump','0');
   assert.deepEqual(await p.$$eval('#tiles button.tile',tiles=>tiles.map(el=>el.dataset.type)),seasonal,season+' main picker');
   const selector='button.tile[data-type="'+type+'"]';assert.ok(await p.$(selector),'missing '+season+' type: '+type);
   await p.evaluate(()=>{document.getElementById('moreWork').open=true;});await p.click(selector);for(let step=0;step<4;step++){await p.click('#next');}
   await p.waitForSelector('#pubEmail');assert.equal(errors.length,0,errors.join('\n'));const width=await p.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));assert.ok(width.scroll<=width.client+2,type+' overflow');results.push({name:'phone builder step sweep: '+season+'/'+type,pass:true});await p.close();
  }
 }
 const anonymousContext=await browser.createBrowserContext();
 const offline=await anonymousContext.newPage();const offlineErrors=[];offline.on('pageerror',e=>offlineErrors.push(String(e)));await offline.goto(base,{waitUntil:'networkidle0'});await dismissIntro(offline);
 await offline.evaluate(()=>navigator.serviceWorker.ready);
 await offline.select('#stepJump','1');await offline.type('input[data-k="first"]','OfflineSam');
 await offline.waitForFunction(()=>Object.keys(localStorage).some(k=>String(localStorage.getItem(k)).includes('OfflineSam')));
 await offline.waitForFunction(async()=>!!(await caches.match('/')));
 const cached=await offline.evaluate(async()=>{const urls=[];for(const name of await caches.keys())for(const request of await (await caches.open(name)).keys())urls.push(request.url);return urls;});
 assert.ok(cached.every(url=>!new URL(url).pathname.startsWith('/api/')));results.push({name:'service worker never caches private API responses',pass:true});
 // Artwork is cached on first use, not at install, so a second online visit fills the cache.
 // Reopening offline must then retain all service cards.
 await offline.reload({waitUntil:'networkidle0'});
 await offline.select('#stepJump','0');
 await offline.waitForFunction(()=>{document.querySelectorAll('#tiles img, #moreTiles img').forEach(i=>i.loading='eager');const a=Array.from(document.querySelectorAll('#tiles img, #moreTiles img'));return a.length&&a.every(img=>img.complete&&img.naturalWidth>0);});
 await offline.click('button.tile[data-type="prep"]');
 await new Promise(r=>setTimeout(r,1200));
 await offline.setOfflineMode(true);await offline.reload({waitUntil:'domcontentloaded'});
 // Recovery follows the failed identity request, not DOMContentLoaded.
 try{await offline.waitForFunction(()=>document.querySelector('input[data-k="first"]').value==='OfflineSam');}catch(error){console.log('offline recovery diagnostic',await offline.evaluate(()=>({online:navigator.onLine,anonymous:typeof anonymousDraft==='undefined'?'undefined':anonymousDraft,saved:typeof savedRaw==='undefined'?'undefined':!!savedRaw,owner:!!localStorage.getItem('hb-draft-owner'),marker:localStorage.getItem('hb-anonymous-draft'),storedFirst:JSON.parse(localStorage.getItem('hustle-builder-v3')||'{}').first,stateFirst:typeof S==='undefined'?'undefined':S.first,input:document.querySelector('input[data-k="first"]').value,status:document.getElementById('saveState').textContent,origin:typeof publishOrigin==='function'?publishOrigin():'undefined'})),offlineErrors);throw error;}
 await offline.select('#stepJump','0');
 await offline.waitForFunction(()=>Array.from(document.querySelectorAll('#tiles img, #moreTiles img')).every(img=>img.complete&&img.naturalWidth>0));
 await offline.click('button.tile[data-type="prep"]');
 // Pages are rendered by the server, so offline the preview says so instead of going blank.
 await offline.waitForFunction(()=>/preview is on its way/.test(document.querySelector('#frame').srcdoc)&&!document.querySelector('#previewNote').hidden);
 results.push({name:'offline reopening keeps service photos visible and explains the paused preview',pass:true});
 await offline.select('#stepJump','1');
 assert.match(await offline.$eval('input[data-k="first"]',el=>el.value),/OfflineSam/);results.push({name:'v4 builder reopens saved progress offline',pass:true});
 await offline.setOfflineMode(false);await offline.close();await anonymousContext.close();
 // Parent-owned work is deliberately not shown without online identity validation.
 // It must be preserved, not silently overwritten by the empty offline shell.
 const owned=await browser.newPage();await owned.goto(base,{waitUntil:'networkidle0'});await dismissIntro(owned);
 await owned.waitForFunction(()=>{const el=document.getElementById('pubVerified');return el&&!el.hidden;});
 await owned.select('#stepJump','1');await owned.type('input[data-k="first"]','OwnedOfflineSam');
 await owned.waitForFunction(()=>localStorage.getItem('hb-draft-owner')==='parent@example.com'&&JSON.parse(localStorage.getItem('hustle-builder-v3')).first==='OwnedOfflineSam');
 await owned.setOfflineMode(true);await owned.reload({waitUntil:'domcontentloaded'});
 await owned.waitForFunction(()=>/saved family draft/.test(document.getElementById('saveState').textContent));
 assert.equal(await owned.$eval('input[data-k="first"]',el=>el.value),'');
 assert.equal(await owned.evaluate(()=>JSON.parse(localStorage.getItem('hustle-builder-v3')).first),'OwnedOfflineSam');
 results.push({name:'offline parent draft stays private and is preserved',pass:true});
 await owned.setOfflineMode(false);await owned.reload({waitUntil:'domcontentloaded'});
 await owned.waitForFunction(()=>document.querySelector('input[data-k="first"]').value==='OwnedOfflineSam');
 results.push({name:'parent draft restores after online identity verification',pass:true});await owned.close();
 console.log(JSON.stringify(results,null,2));
}finally{if(browser)await browser.close();child.kill('SIGTERM');await rm(dir,{recursive:true,force:true});await writeFile(new URL('../stress/browser-security-results.json',import.meta.url),JSON.stringify(results,null,2));}
