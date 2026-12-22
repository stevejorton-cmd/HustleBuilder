// A parent's yes on a phone, then the account home: one decision per screen,
// one main button per screen, requests first.
import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import puppeteer from 'puppeteer-core';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),port=8915,base='http://127.0.0.1:'+port,dir=await mkdtemp(path.join(tmpdir(),'hb-yes-'));
const child=spawn(process.execPath,['host/dev-server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),HB_STORE_DIR:dir,PUBLISH_TEST_MODE:'1',PAYWALL_MODE:'test'},stdio:['ignore','pipe','inherit']});
let browser,checks=0;const pass=n=>{checks++;console.log('PASS '+n);};
async function tap(p,sel){await p.waitForSelector(sel,{visible:true,timeout:8000});await p.$eval(sel,e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.waitForFunction(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));},{timeout:5000},sel);await p.click(sel);}
// Red, filled buttons a parent can see right now, inside the page itself.
const mains=p=>p.evaluate(()=>[...document.querySelectorAll('#pubBox .btn:not(.ghost):not(.outline)')].filter(e=>e.checkVisibility()).map(e=>e.id));
const stage=p=>p.$eval('#parentHere',e=>e.dataset.stage);
const wide=p=>p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
async function noSideScroll(p,where){for(const width of [320,390,768,1366]){await p.setViewport({width,height:844});assert.ok(await wide(p)<=1,where+' overflows at '+width);}await p.setViewport({width:390,height:844});}
async function build(p,first){await p.goto(base+'/',{waitUntil:'networkidle0'});await p.evaluate(()=>{const i=document.getElementById('intro');if(i&&!i.hidden)document.getElementById('introStart').click();});await p.select('#stepJump','1');await p.type('input[data-k="first"]',first);await p.type('input[data-k="town"]','Lincoln');await p.select('#stepJump','7');}
try{
  await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('server timeout')),10000);child.stdout.on('data',d=>{if(String(d).includes('listening')){clearTimeout(t);ok();}});});
  browser=await puppeteer.launch({executablePath:process.env.CHROME||'/usr/local/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const p=await browser.newPage(),errors=[],posts=[];p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});await p.setViewport({width:390,height:844});
  await build(p,'Maya');
  assert.equal(await p.$eval('#askParent',e=>e.classList.contains('ghost')),true);
  await tap(p,'#parentHere > summary');assert.equal(await stage(p),'look');
  await p.waitForFunction(()=>/Maya.*Lincoln/.test(document.getElementById('approveSummary').textContent)); // the panel fills in as it opens
  assert.deepEqual(await mains(p),['approveLooks']);
  assert.equal(await p.evaluate(()=>['askCopy','launchPitch','extrasBox'].some(id=>document.getElementById(id).checkVisibility())||document.querySelector('.nav').checkVisibility()),false);
  await noSideScroll(p,'look');pass('the parent looks at the page first, with nothing to fill in');
  await tap(p,'#approveLooks');assert.equal(await stage(p),'agree');await p.type('#pubEmail','yes-parent@example.com');
  assert.deepEqual(await mains(p),['pubSend']);assert.equal(await p.$eval('#pubCodeEntry',e=>e.hidden),true);
  await tap(p,'#parentOwner');await tap(p,'#pubSend');await p.waitForFunction(()=>/code is \d{6}/.test(document.getElementById('pubCodeMsg').textContent));
  assert.deepEqual(await mains(p),['pubVerify']);pass('the code box appears only once a code is sent');
  await p.type('#pubCode',(await p.$eval('#pubCodeMsg',e=>e.textContent)).match(/\d{6}/)[0]);await tap(p,'#pubVerify');
  await p.waitForSelector('#agreeNext',{visible:true});assert.equal(await p.$eval('#pubConsent',e=>e.checked),false);assert.deepEqual(await mains(p),['agreeNext']);
  assert.ok(await p.evaluate(()=>document.getElementById('pubPrivacy').checkVisibility()&&document.getElementById('pubPrivacy').getBoundingClientRect().top<document.getElementById('agreeNext').getBoundingClientRect().top));
  await tap(p,'#agreeNext');assert.equal(await stage(p),'agree');assert.ok(!posts.includes('/api/consent'));await noSideScroll(p,'agree');pass('consent starts unchecked, stands alone, and cannot be skipped');
  await tap(p,'#pubConsent');await tap(p,'#agreeNext');assert.equal(await stage(p),'confirm');assert.ok(!posts.includes('/api/consent'),'nothing is sent until the parent confirms');
  assert.deepEqual(await mains(p),['pubGo']);assert.equal(await p.evaluate(()=>['pubPlans','pubIndex','shareStreet','calBox','pubPay','playtestCode'].some(id=>document.getElementById(id).checkVisibility())),false);
  assert.ok(await p.evaluate(()=>document.getElementById('cardCheckNote').getBoundingClientRect().top-document.getElementById('pubGo').getBoundingClientRect().bottom<40));
  await noSideScroll(p,'confirm');pass('one main choice, the free trial, with the card charge explained beside it');
  await tap(p,'#pubGo');await p.waitForFunction(()=>document.getElementById('parentHere').dataset.stage==='done',{timeout:20000});
  assert.match(await p.$eval('#doneH',e=>e.textContent),/Maya’s page is live/);assert.ok(await p.$eval('#pubUrl',e=>e.checkVisibility()));assert.doesNotMatch(await p.$eval('#pubOk',e=>e.textContent),/family plan/);
  assert.equal(await p.evaluate(()=>document.querySelector('.nav').checkVisibility()),true);
  await p.select('#stepJump','2');assert.equal(await p.$eval('#next',e=>e.checkVisibility()),true);pass('the page is live and the kid gets the builder controls back');
  const slug=await p.$eval('#pubUrl',e=>e.href.split('/').pop());
  // Account home.
  const book=(n)=>fetch(base+'/api/book',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({requestId:'parent-yes-request-00'+n,slug,name:'Pat',contact:'pat@example.com',service:'Shovel the driveway',when:'Next week',address:'123 Example Lane',start:new Date(Date.now()+(6+n)*864e5).toISOString().slice(0,10)+'T16:00',t:5000})}).then(r=>r.json());
  assert.equal((await book(1)).ok,true);
  await p.goto(base+'/?account=1',{waitUntil:'networkidle0'});await p.waitForSelector('#acctPendingBadge',{visible:true});
  assert.match(await p.$eval('#acctPendingBadge',e=>e.textContent),/1 booking request needs your answer.*Shovel the driveway for Maya/);
  const home=await p.evaluate(()=>{const top=s=>document.querySelector(s).getBoundingClientRect().top;return {order:[top('#acctPendingBadge'),top('#accountSites .acct'),top('#acctSettings')],actions:[...document.querySelectorAll('#accountSites .acct .kid-actions button')].map(b=>b.textContent),settings:document.getElementById('acctSettings').open,form:document.getElementById('pubBox').checkVisibility(),height:document.documentElement.scrollHeight,controls:[...document.querySelectorAll('button,a[href],input,select,textarea,summary')].filter(e=>e.checkVisibility()).length};});
  assert.deepEqual(home.order,[...home.order].sort((a,b)=>a-b));assert.deepEqual(home.actions,['Edit','Flyers','Share']);assert.equal(home.settings,false);assert.equal(home.form,false);assert.ok(home.height<2200&&home.controls<30,JSON.stringify(home));
  await noSideScroll(p,'account');pass('the account opens with the new request, then the kid, with settings behind one tap');
  await p.$eval('#acctSettings',e=>{e.open=true;});await p.$$eval('.acct-more',els=>els.forEach(e=>{e.open=true;}));
  for(const s of ['#acctPlanBox [data-pay="season"]','#calGoogle','#shareStreet','#pubDelete','#acctVenmo'])assert.equal(await p.$eval(s,e=>e.checkVisibility()),true,s);
  const labels=await p.$$eval('.acct-more button',b=>b.map(x=>x.textContent));for(const l of ['Jobs','Copy link','Prices','Door hanger','Send edit link to Maya','My Business Gear','Pause the page','Take the page offline'])assert.ok(labels.includes(l),l);
  await noSideScroll(p,'settings');pass('every setting from before is still there');
  await tap(p,'#acctPendingBadge .btn');await p.waitForFunction(()=>document.body.classList.contains('boss-on')&&document.querySelector('#jobList [data-st="confirmed"]'),{timeout:15000});pass('Answer goes straight to that request');
  // A second kid: the parent already agreed, so there is nothing to agree to again.
  await p.goto(base+'/?account=1',{waitUntil:'networkidle0'});await p.waitForSelector('#startNewPage',{visible:true});await tap(p,'#startNewPage');await tap(p,'#npGo');await p.waitForFunction(()=>document.querySelector('input[data-k=first]').value==='');
  await p.select('#stepJump','1');await p.type('input[data-k="first"]','Leo');await p.type('input[data-k="town"]','Lincoln');await p.select('#stepJump','7');
  if(await p.$eval('#parentHere',e=>!e.open))await tap(p,'#parentHere > summary');assert.equal(await stage(p),'look');await tap(p,'#approveLooks');assert.equal(await stage(p),'confirm');
  assert.match(await p.$eval('#pubGo',e=>e.textContent),/Put this page online too/);assert.equal(await p.$eval('#cardCheckNote',e=>e.checkVisibility()),false);assert.equal(await p.$eval('#planFirst',e=>e.checkVisibility()),false);
  await tap(p,'#pubGo');await p.waitForFunction(()=>document.getElementById('parentHere').dataset.stage==='done'&&/Leo/.test(document.getElementById('doneH').textContent),{timeout:20000});assert.match(await p.$eval('#pubOk',e=>e.textContent),/family plan/);pass('a second kid needs a look and one tap');
  assert.deepEqual(errors,[]);console.log('Parent yes checks passed: '+checks);
}catch(e){if(process.env.SHOTS&&browser){const ps=await browser.pages();await ps.at(-1).screenshot({path:process.env.SHOTS+'/parent-yes-fail.png',fullPage:true});}throw e;}
finally{if(browser)await browser.close();child.kill('SIGTERM');await rm(dir,{recursive:true,force:true});}
