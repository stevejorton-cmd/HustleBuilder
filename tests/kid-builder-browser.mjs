// The kid's path through the builder, on a phone: five steps, two typed fields,
// a page that is always in view, one-line jobs, and one next thing in My jobs.
import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import puppeteer from 'puppeteer-core';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),port=8914,base='http://localhost:'+port,dir=await mkdtemp(path.join(tmpdir(),'hb-kid-'));
const child=spawn(process.execPath,['host/dev-server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),PUBLIC_URL:base,HB_STORE_DIR:dir,PUBLISH_TEST_MODE:'1',COOKIE_INSECURE:'1',DATABASE_URL:'',DATABASE_URL_UNPOOLED:'',RESEND_API_KEY:'',STRIPE_SECRET_KEY:''},stdio:['ignore','pipe','inherit']});
let browser,checks=0;const pass=n=>{checks++;console.log('PASS '+n);};const KEY='hustle-builder-v3';
const draft=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'{}'),KEY);
const label=p=>p.$eval('#plabel',e=>e.textContent);
async function open(width=390,seed){
  const ctx=await browser.createBrowserContext(),p=await ctx.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(String(e)));
  await p.setViewport({width,height:844});
  if(seed)await p.evaluateOnNewDocument((k,v)=>{if(window===window.top&&!localStorage.getItem('kb-seeded')){localStorage.setItem('kb-seeded','1');localStorage.setItem('hb-anonymous-draft','1');localStorage.setItem(k,JSON.stringify(v));}},KEY,seed);
  await p.goto(base+'/',{waitUntil:'networkidle0'});await p.evaluate(()=>{const i=document.getElementById('intro'),b=document.getElementById('introStart');if(i&&!i.hidden&&b)b.click();});
  return p;
}
// Wait out smooth scrolling, then make sure nothing covers the control.
async function tap(p,sel){await p.$eval(sel,e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.waitForFunction(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));},{timeout:5000},sel);await p.click(sel);}
const saved=(p,fn)=>p.waitForFunction(fn,{timeout:8000},KEY);
try{
  await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('server timeout')),10000);child.stdout.on('data',d=>{if(String(d).includes('listening')){clearTimeout(t);ok();}});});
  browser=await puppeteer.launch({executablePath:process.env.CHROME||'/usr/local/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const p=await open();
  assert.equal(await p.evaluate(()=>document.activeElement.tagName),'H2');pass('closing the welcome puts the reader on the step heading, not the step menu');
  await p.click('.tile[data-type="snow"]');
  await p.click('#next');assert.equal(await label(p),'Step 2 of 5');
  assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Put your name on it.');pass('moving to a step moves focus to its heading');
  await p.type('input[data-k="first"]','Maya');await p.type('input[data-k="town"]','Elkhorn');
  await p.waitForFunction(()=>document.getElementById('frame').srcdoc.includes('Maya'));
  const strip=await p.$eval('.phone',e=>{const r=e.getBoundingClientRect();return {h:r.height,top:r.top,inert:e.inert};});
  assert.ok(strip.h>90&&strip.h<200&&strip.top<200&&strip.inert,JSON.stringify(strip));pass('the page shows in a strip and stays out of the keyboard path');
  await p.click('#next');
  const FOUR=['Shovel the driveway','Clear the walk and steps','Salt the walk','Brush snow off the car'];
  assert.deepEqual(await p.$$eval('.svc-name b',e=>e.map(x=>x.textContent)),FOUR);
  assert.ok(await p.$$eval('.svcrow',r=>r.every(x=>x.getBoundingClientRect().height<100)));pass('a new snow page has four jobs, one line each');
  await p.click('.svcrow:nth-child(1) .bump:last-of-type');assert.equal(await p.$eval('.svcrow:nth-child(1) .price input',e=>e.value),'11');
  await p.click('.svcrow:nth-child(2) .svc-name');assert.equal(await p.$eval('.svcrow:nth-child(2) .svc-name',e=>e.getAttribute('aria-expanded')),'true');
  assert.ok(await p.$('.svcrow:nth-child(2) .svc-more:not([hidden]) textarea'));pass('a price changes with a tap and a job opens to edit');
  await p.evaluate(()=>document.getElementById('addSvc').click());assert.equal(await p.$$eval('.svc-more:not([hidden])',e=>e.length),1);
  await p.evaluate(()=>[...document.querySelectorAll('.svcrow')].pop().querySelector('.svc-actions button:last-child').click());
  await p.click('#next');assert.equal(await p.$$eval('.hrow',e=>e.length),1);
  await p.evaluate(()=>[...document.querySelectorAll('#hoursBox .link')][0].click());assert.equal(await p.$$eval('.hrow',e=>e.length),5);
  await p.evaluate(()=>[...document.querySelectorAll('#hoursBox .link')][0].click());await p.select('.hrow select','10:00');
  await saved(p,k=>JSON.parse(localStorage.getItem(k)).sched.filter(x=>x.on).every(x=>x.from==='10:00'));pass('days with the same hours share one row, and still split when asked');
  await p.click('#next');assert.equal(await label(p),'Step 5 of 5');assert.equal(await p.$eval('#next',e=>e.hidden),true);
  await tap(p,'#extrasBox > summary');await tap(p,'[data-extra="5"]');
  assert.equal(await p.$eval('#next',e=>e.textContent),'Done');assert.ok(await p.$('#stylePickExtra .style-picker'));
  await p.click('#next');assert.equal(await label(p),'Step 5 of 5');await p.select('#stepJump','0');assert.ok(await p.$('#stylePickHome .style-picker'));pass('extras come back to Go live and the style picker is never duplicated');
  await p.click('#mBoss');
  assert.equal(await p.$$eval('#bossBody .btn:not(.ghost)',e=>e.length),1);
  assert.match(await p.$eval('#bossBody h2',e=>e.textContent),/Show your page to a parent/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollHeight)<1400);
  await tap(p,'[data-next="tools"]');assert.ok(await p.$('#bossBody .bcard.rank'));pass('My jobs shows one next thing, with every tool a tap away');
  assert.deepEqual(p.errors,[]);
  // Drafts saved by the old eight-step builder.
  const old=[{n:'Shovel the driveway',p:'10'},{n:'Shovel driveway and walk',p:'12'},{n:'Clear the walk and steps',p:'5'},{n:'Salt the walk',p:'3'},{n:'Clear the front steps',p:'4'},{n:'Brush snow off the car',p:'4'},{n:'Snow shoveling, about 45 minutes',p:'12'}];
  for(const [step,want] of [[2,'Step 3 of 5'],[4,'Step 5 of 5'],[6,'Step 5 of 5'],[7,'Step 5 of 5']]){
    const q=await open(390,{type:'snow',first:'Old',town:'Lincoln',builderStep:step,services:old,svcEdited:false});
    assert.equal(await label(q),want);const names=await q.$$eval('.svc-name b',e=>e.map(x=>x.textContent));assert.equal(names.length,7);assert.ok(names.every((n,i)=>old[i].n.startsWith(n)),names.join('|'));
    assert.equal((await draft(q)).services.length,7);assert.deepEqual(q.errors,[]);await q.close();
  }
  pass('a saved snow page keeps all seven of its jobs, whatever step it was left on');
  const q=await open(390,{type:'pet',first:'Old',town:'Lincoln',builderStep:5,svcEdited:true,services:[{n:'Walk Biscuit twice',p:'17',d:'Two loops'}],proof:[{a:'data:image/gif;base64,R0lGODlhAQABAAAAACw=',b:'',cap:'Front yard'}],svcSets:{lawn:{services:[{n:'Mow the hill',p:'33'}],edited:true}}});
  const d=await draft(q);assert.equal(d.services[0].d,'Two loops');assert.equal(d.proof[0].cap,'Front yard');assert.equal(d.svcSets.lawn.services[0].p,'33');pass('custom jobs, photos and another job’s list survive opening');
  for(const w of [320,390,768,1366]){await q.setViewport({width:w,height:844});for(const s of ['0','1','2','3','5','6','4','7']){await q.select('#stepJump',s);const o=await q.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);assert.ok(o<=1,'overflow '+w+' step '+s);}}
  pass('no sideways scrolling at 320, 390, 768 or 1366');
  // A job name must not depend on whether the fonts have arrived yet.
  {const c=await browser.createBrowserContext(),q=await c.newPage();await q.setViewport({width:390,height:844});await q.setRequestInterception(true);
    q.on('request',r=>r.resourceType()==='font'||/fonts?[./]/.test(new URL(r.url()).pathname+'.')||/\.css/.test(r.url())?r.abort():r.continue());
    await q.goto(base+'/',{waitUntil:'networkidle0'});await q.evaluate(()=>{const i=document.getElementById('intro');if(i&&!i.hidden)document.getElementById('introStart').click();});
    await q.click('.tile[data-type="snow"]');await q.click('#next');await q.type('input[data-k="first"]','Maya');await q.click('#next');
    assert.deepEqual(await q.$$eval('.svc-name b',e=>e.map(x=>x.textContent)),FOUR);await c.close();pass('job names stay whole when the fonts are slow or missing');}
  console.log('Kid builder checks passed: '+checks);
}finally{if(browser)await browser.close();child.kill('SIGTERM');await rm(dir,{recursive:true,force:true});}
