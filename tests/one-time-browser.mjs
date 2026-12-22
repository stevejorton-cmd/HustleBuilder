// Two neighbors, one hour: the page tells the second one before anything is
// sent, keeps their answers, and the parent is asked before promising it twice.
import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import puppeteer from 'puppeteer-core';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),port=8921,base='http://127.0.0.1:'+port,dir=await mkdtemp(path.join(tmpdir(),'hb-onetime-'));
const child=spawn(process.execPath,['host/dev-server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),HB_STORE_DIR:dir,PUBLISH_TEST_MODE:'1',PAYWALL_MODE:'test'},stdio:['ignore','pipe','inherit']});
let browser,checks=0;const pass=n=>{checks++;console.log('PASS '+n);},wait=ms=>new Promise(r=>setTimeout(r,ms));
const api=async(p,body,token)=>(await fetch(base+p,{method:body?'POST':'GET',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})})).json();
const cfg=(theme,to)=>({type:'snow',theme,look:'day',first:'Maya',biz:'Maya’s Snow Removal',town:'Elkhorn',tagline:'Careful work.',about:'I’m Maya.',pets:[],services:[{n:'Shovel the driveway',p:'10'},{n:'Salt the walk',p:'3'}],days:[1,1,1,1,1,1,1],sched:[0,1,2,3,4,5,6].map(()=>({on:true,from:'16:00',to}))});
const errors=[];
async function open(url,width=390){const p=await(await browser.createBrowserContext()).newPage();p.on('pageerror',e=>errors.push(String(e)));await p.setViewport({width,height:844});await p.goto(base+url,{waitUntil:'networkidle0'});return p;}
async function fill(slug,name,width){const p=await open('/'+slug,width);await p.evaluate(()=>{document.querySelector('.rates input').click();document.querySelectorAll('.nday')[1].click();});await p.type('#nm',name);await p.type('#ct',name.toLowerCase()+'@example.com');await p.type('#addr','1 Example Lane');return p;}
const send=async p=>{await p.bringToFront();await p.$eval('#sendHost',e=>{e.scrollIntoView({block:'center',behavior:'instant'});e.click();});await p.waitForFunction(()=>document.getElementById('askForm').classList.contains('is-sent')||(document.getElementById('err').textContent&&!document.getElementById('sendHost').disabled),{timeout:8000});await wait(150);return p.evaluate(()=>({sent:document.getElementById('askForm').classList.contains('is-sent'),err:document.getElementById('err').textContent,day:document.getElementById('errDay').textContent,tm:document.getElementById('tm').value,name:document.getElementById('nm').value,job:document.querySelector('.rates input').checked,sum:document.getElementById('bookSummary').textContent,over:document.documentElement.scrollWidth-document.documentElement.clientWidth}));};
try{
  await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('server timeout')),10000);child.stdout.on('data',d=>{if(String(d).includes('listening')){clearTimeout(t);ok();}});});
  browser=await puppeteer.launch({executablePath:process.env.CHROME||'/usr/local/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const email='onetime@example.com',s=await api('/api/auth/start',{email}),token=(await api('/api/auth/verify',{email,code:s.devCode})).token;await api('/api/consent',{consent:true},token);
  for(const [slug,theme,to] of [['one-energy','hustle','20:00'],['one-forest','neighbor','20:00'],['one-hour','hustle','17:00']])assert.equal((await api('/api/publish',{slug,cfg:cfg(theme,to)},token)).ok,true,slug);
  const job=async(slug,name)=>(await api('/api/my-jobs',null,token)).jobs.find(j=>j.businessKey===slug&&j.firstName===name),yes=async(slug,name)=>assert.equal((await api('/api/job/'+(await job(slug,name)).action,{status:'confirmed',json:true},token)).status,'confirmed');
  for(const [slug,width] of [['one-energy',390],['one-forest',320]]){
    const sam=await fill(slug,'Sam',width),lee=await fill(slug,'Lee',width),pat=await fill(slug,'Pat',width);await wait(2800);
    assert.equal((await send(sam)).sent,true);assert.equal((await send(pat)).sent,true);await yes(slug,'Sam');
    const no=await send(lee);assert.equal(no.sent,false);assert.match(no.err,/ at 4:00 PM was just booked\. The closest open time is 5:00 PM\. Tap Send again/);assert.equal(no.day,no.err);
    assert.equal(no.tm,'17:00');assert.match(no.sum,/at 5:00 PM/);assert.equal(no.name,'Lee');assert.equal(no.job,true);assert.ok(no.over<=1);
    assert.equal(await lee.evaluate(()=>{const r=document.getElementById('err').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}),true,'the message is on screen');
    assert.equal(await job(slug,'Lee'),undefined);
    const ok=await send(lee);assert.equal(ok.sent,true);assert.match((await job(slug,'Lee')).when,/at 5:00 PM$/);
  }
  pass('a taken time is refused, every answer is kept, and the closest open time is one tap away');
  const a=await fill('one-hour','Sam'),b=await fill('one-hour','Lee');await wait(2800);await send(a);await yes('one-hour','Sam');
  const full=await send(b);assert.equal(full.sent,false);assert.match(full.err,/ just filled up\. Please pick another day\./);assert.equal(await b.$$eval('.nday[aria-pressed=true]',e=>e.length),0);
  await b.$$eval('.nday',e=>e[0].click());assert.equal(await b.$eval('#err',e=>e.textContent),'');assert.equal(await b.$eval('#errDay',e=>e.hidden),true);assert.equal((await send(b)).sent,true);
  pass('when the day is full the neighbor picks another day');
  // A page published before this change is stored as HTML. It cannot line up a new
  // time by itself, but it says what happened and sends once the time is changed.
  const old=(await readFile(path.join(root,'tests/old-page-fixture.html'),'utf8')).replaceAll('http://127.0.0.1/',base+'/');assert.equal((await api('/api/publish',{slug:'sample-snow',html:old},token)).ok,true);
  const oldFill=async n=>{const o=await open('/sample-snow');await o.evaluate(()=>[...document.querySelectorAll('.day')].filter(x=>!x.disabled)[1].click());await o.type('#nm',n);await o.type('#ct',n.toLowerCase()+'@example.com');await o.type('#addr','2 Example Lane');return o;};
  const o1=await oldFill('Sam'),o2=await oldFill('Lee');await wait(2800);const press=async o=>{await o.bringToFront();await o.$eval('#sendHost',e=>e.click());await o.waitForFunction(()=>!document.getElementById('sentBox').hidden&&!document.getElementById('sendHost').disabled,{timeout:8000});return o.$eval('#sentBox',e=>e.textContent);};
  assert.match(await press(o1),/^Request saved/);await yes('sample-snow','Sam');assert.match(await press(o2),/^Someone just booked that time\. Pick a different time or day/);
  assert.equal(await job('sample-snow','Lee'),undefined);await o2.$eval('#tm',e=>{e.selectedIndex=e.options.length-1;e.dispatchEvent(new Event('change',{bubbles:true}));});assert.match(await press(o2),/^Request saved/);assert.ok(await job('sample-snow','Lee'));
  pass('a page published before this change explains it and still sends');
  const P=await open('/');await P.evaluate(async e=>{const h={'content-type':'application/json'},x=await(await fetch('/api/auth/start',{method:'POST',headers:h,body:JSON.stringify({email:e})})).json();await fetch('/api/auth/verify',{method:'POST',headers:h,body:JSON.stringify({email:e,code:x.devCode})});},email);
  await P.goto(base+'/?jobs=1',{waitUntil:'networkidle0'});await P.waitForSelector('.kidjob');
  const card=()=>P.evaluateHandle(()=>[...document.querySelectorAll('.kidjob')].find(e=>/Pat ·/.test(e.textContent)&&e.querySelector('[data-st=confirmed]')));
  assert.match(await(await card()).evaluate(e=>e.textContent),/Same time as another job\. Maya already has a job at that time: Shovel the driveway for Sam/);
  const tap=async()=>{await(await card()).evaluate(e=>e.querySelector('[data-st=confirmed]').click());await P.waitForSelector('#cfYes',{visible:true});};
  await tap();assert.match(await P.$eval('#cfYes',e=>e.closest('.modal').textContent),/Two jobs at the same time\?.*for Sam.*Nothing has been confirmed yet/);
  const gap=await P.$eval('#cfYes',e=>e.getBoundingClientRect().top-e.parentElement.previousElementSibling.getBoundingClientRect().bottom);assert.ok(gap>=8,'words clear the buttons: '+gap);
  await P.click('#cfNo');await P.waitForFunction(()=>/Not confirmed/.test(document.getElementById('jobStatus').textContent));
  const pats=async()=>(await api('/api/my-jobs',null,token)).jobs.filter(j=>j.firstName==='Pat'&&j.status==='confirmed').length;assert.equal(await pats(),0);
  await tap();await P.click('#cfYes');await P.waitForFunction(()=>/^Saved/.test(document.getElementById('jobStatus').textContent),{timeout:8000});assert.equal(await pats(),1);
  pass('the parent is told first, can go back, and can still take both');
  assert.deepEqual(errors,[]);console.log('ONE TIME '+checks+' passed');
}finally{await browser?.close();child.kill();await rm(dir,{recursive:true,force:true});}
