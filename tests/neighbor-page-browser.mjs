// The neighbor who scanned a flyer: who, cost and safety first, then a short
// form with problems said beside the field, and a review only a parent can show.
import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import puppeteer from 'puppeteer-core';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),port=8916,base='http://127.0.0.1:'+port,dir=await mkdtemp(path.join(tmpdir(),'hb-neighbor-'));
const child=spawn(process.execPath,['host/dev-server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),HB_STORE_DIR:dir,PUBLISH_TEST_MODE:'1',PAYWALL_MODE:'test'},stdio:['ignore','pipe','inherit']});
let browser,checks=0;const pass=n=>{checks++;console.log('PASS '+n);};
const api=async(p,body,token)=>{const r=await fetch(base+p,{method:body?'POST':'GET',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,...await r.json().catch(()=>({}))};};
const week=[0,1,1,1,1,1,0].map(on=>({on:!!on,from:'16:00',to:'20:00'}));
const JOBS={snow:[['Shovel the driveway','10'],['Clear the walk','5'],['Salt the walk','3']],lawn:[['Mow a small yard','20'],['Edge the walk','8']],pet:[['Dog walk, 15 minutes','5'],['Feed a pet','6']],sit:[['Play and snacks','10']]};
const cfg=type=>({type,theme:type==='lawn'||type==='sit'?'neighbor':'hustle',look:'day',first:'Maya',biz:'Maya’s Helping Hands',town:'Elkhorn',tagline:'Careful work.',about:'I’m Maya.',pets:['dog'],services:JOBS[type].map(([n,p])=>({n,p})),days:week.map(d=>d.on),sched:week});
async function open(url,width=390){const p=await(await browser.createBrowserContext()).newPage();p.errors=[];p.posts=[];p.on('pageerror',e=>p.errors.push(String(e)));p.on('request',r=>{if(r.method()==='POST')p.posts.push(JSON.parse(r.postData()||'{}'));});await p.setViewport({width,height:844});await p.goto(base+url,{waitUntil:'networkidle0'});return p;}
async function tap(p,sel){await p.waitForSelector(sel,{visible:true,timeout:6000});await p.$eval(sel,e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.waitForFunction(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e.contains(h);},{timeout:5000},sel);await p.click(sel);}
const errs=p=>p.$$eval('.ferr:not([hidden])',e=>e.map(x=>x.id));
try{
  await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('server timeout')),10000);child.stdout.on('data',d=>{if(String(d).includes('listening')){clearTimeout(t);ok();}});});
  browser=await puppeteer.launch({executablePath:process.env.CHROME||'/usr/local/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const email='neighbor-parent@example.com',start=await api('/api/auth/start',{email}),token=(await api('/api/auth/verify',{email,code:start.devCode})).token;await api('/api/consent',{consent:true},token);
  for(const type of Object.keys(JOBS)){const r=await api('/api/publish',{slug:'np-'+type,cfg:cfg(type)},token);assert.equal(r.ok,true,type+JSON.stringify(r));}
  for(const type of Object.keys(JOBS)){
    const p=await open('/np-'+type);
    const first=await p.evaluate(()=>{const b=s=>document.querySelector(s).getBoundingClientRect(),cta=[...document.querySelectorAll('#heroCta,#heroCtaMobile')].find(e=>e.checkVisibility());return {cta:cta.getBoundingClientRect().bottom,form:b('#book').top,meta:[...document.querySelectorAll('.meta')].find(e=>e.checkVisibility()).textContent,next:document.querySelector('main').firstElementChild.id};});
    assert.ok(first.cta<700&&first.form<844,type+JSON.stringify(first));assert.equal(first.next,'book');assert.match(first.meta,/Serving Elkhorn/);assert.match(first.meta,/A parent confirms every job/);
    const low=Math.min(...JOBS[type].map(j=>+j[1]));assert.ok(first.meta.includes((JOBS[type].length>1?'From ':'')+'$'+low),first.meta);
    assert.equal(await p.$$eval('.rates .n',e=>e.length),JOBS[type].length+1);
    assert.equal(await p.evaluate(()=>[...document.querySelectorAll('#askForm button,#askForm input:not([type=checkbox]),#askForm select,#askForm summary,#askForm .rates label')].filter(e=>e.checkVisibility()&&e.id!=='hp').every(e=>e.getBoundingClientRect().height>=48)),true,type+' targets');
    assert.equal(await p.evaluate(()=>[...document.querySelectorAll('#askForm label,#askForm legend,#askForm input,#askForm .nday')].filter(e=>e.checkVisibility()).every(e=>parseFloat(getComputedStyle(e).fontSize)>=17)),true,type+' type size');
    for(const width of [320,390,768,1366]){await p.setViewport({width,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)<=1,type+' '+width);}
    assert.deepEqual(p.errors,[]);await p.close();
  }
  pass('who, where, lowest price and safety come first, then the form, for snow, lawn, pets and babysitting');
  const p=await open('/np-snow');
  await tap(p,'#heroCta');await p.waitForFunction(()=>Math.abs(document.getElementById('book').getBoundingClientRect().top)<60);
  assert.equal(await p.evaluate(()=>{const b=document.getElementById('book'),a=document.getElementById('hb-parent-inquiry');return !b.contains(a)&&b.compareDocumentPosition(a)===Node.DOCUMENT_POSITION_FOLLOWING;}),true);pass('Request a job lands on the form, and questions to the parent sit after it');
  await tap(p,'#sendHost');assert.deepEqual(await errs(p),['errJob','errDay','errNm','errCt','errAddr']);assert.equal(p.posts.length,0);
  assert.equal(await p.$eval('#nm',e=>e.getAttribute('aria-describedby')),'errNm');assert.equal(await p.evaluate(()=>document.activeElement.name),'job');
  await tap(p,'.rates li:nth-child(1) label');await tap(p,'.rates li:nth-child(3) label');await tap(p,'.nday');assert.deepEqual(await errs(p),['errNm','errCt','errAddr']);
  await p.type('#nm','Riley');assert.deepEqual(await errs(p),['errCt','errAddr']);assert.equal(await p.$eval('#err',e=>e.textContent),'');pass('each problem is said beside its field and clears when it is fixed');
  await tap(p,'.rates li:last-child label');assert.equal(await p.$$eval('.rates input:checked',e=>e.length),1);await tap(p,'.rates li:nth-child(1) label');await tap(p,'.rates li:nth-child(3) label');assert.equal(await p.$$eval('.rates input:checked',e=>e.length),2);
  await tap(p,'#moreDays > summary');await tap(p,'#next');await p.evaluate(()=>{[...document.querySelectorAll('.day')].find(b=>!b.disabled).click();});assert.match(await p.$eval('#picked',e=>e.textContent),/^Selected: /);
  await p.type('#ct','riley@example.com');await p.type('#addr','100 Example Lane');await new Promise(r=>setTimeout(r,3200));
  await p.evaluate(()=>{const b=document.getElementById('sendHost');b.click();b.click();});await p.waitForSelector('#askForm.is-sent',{timeout:8000});
  assert.equal(p.posts.length,1,'a double tap sends once');assert.equal(p.posts[0].service,'Shovel the driveway + Salt the walk');assert.equal(p.posts[0].price,'13');
  const sent=await p.$eval('#sentBox',e=>e.innerText);assert.match(sent,/Request sent/);assert.match(sent,/reply to you at riley@example\.com/);assert.match(sent,/Nothing is booked until then/);assert.match(sent,/pay after the job/);assert.equal(await p.$eval('#sendHost',e=>e.checkVisibility()),false);
  assert.equal(await p.evaluate(()=>document.activeElement.id),'sentBox');pass('two jobs go in one request, and the confirmation says what happens next');
  const pet=await open('/np-pet');await pet.select('#freq',"While I'm away");await tap(pet,'#sendHost');assert.ok((await errs(pet)).includes('errAway'));await pet.$eval('#petCount',e=>{e.value='0';});await tap(pet,'#sendHost');assert.ok((await errs(pet)).includes('errPet'));pass('pet visits ask for the pet and the days away, in place');
  // Reviews.
  const r=await open('/np-snow');await r.type('#rvName','Pat');await r.type('#rvText','Careful & on time. <b>Great</b> kid.');await new Promise(x=>setTimeout(x,3200));await tap(r,'#sendRvMail');await r.waitForSelector('#rvSent:not([hidden])');
  assert.match(await r.$eval('#rvSent',e=>e.textContent),/decide if it goes on this page/);assert.doesNotMatch(await(await fetch(base+'/np-snow')).text(),/Careful &amp; on time/);
  const acct=await api('/api/account',null,token),row=acct.sites.find(x=>x.slug==='np-snow').reviews[0];assert.equal(row.status,'waiting');assert.equal(row.name,'Pat');
  const parent=await(await browser.createBrowserContext()).newPage();parent.on('pageerror',e=>p.errors.push(String(e)));await parent.setViewport({width:390,height:844});await parent.goto(base+'/?account=1',{waitUntil:'networkidle0'});
  await parent.evaluate(async e=>{const s=await(await fetch('/api/auth/start',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:e})})).json();await fetch('/api/auth/verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:e,code:s.devCode})});},email);
  await parent.goto(base+'/?account=1',{waitUntil:'networkidle0'});await parent.waitForSelector('#acctReviews .acct-review');await tap(parent,'#acctReviews .btn:not(.outline)');await parent.waitForFunction(()=>/review is on the page/.test(document.getElementById('accountMsg').textContent));
  const live=await open('/np-snow');assert.match(await live.$eval('#reviews .rev q',e=>e.textContent),/Careful & on time\. b ?Great/);assert.equal(await live.$('#reviews b'),null);
  await api('/api/publish',{slug:'np-snow',cfg:cfg('snow')},token);assert.match(await(await fetch(base+'/np-snow')).text(),/Careful &amp; on time/);
  await api('/api/account/review',{slug:'np-snow',id:row.id,action:'hide'},token);assert.doesNotMatch(await(await fetch(base+'/np-snow')).text(),/Careful &amp; on time/);pass('a review stays hidden until the parent shows it, survives an update, and can be hidden again');
  // A page published before this change is stored as HTML and must keep working.
  const old=(await readFile(path.join(root,'tests/old-page-fixture.html'),'utf8')).replaceAll('http://127.0.0.1/',base+'/');
  assert.equal((await api('/api/publish',{slug:'sample-snow',html:old},token)).ok,true);
  const o=await open('/sample-snow');assert.equal(await o.evaluate(()=>{const form=document.getElementById('sendHost'),ask=document.getElementById('hb-parent-inquiry');return form.compareDocumentPosition(ask)===Node.DOCUMENT_POSITION_FOLLOWING;}),true);
  await o.evaluate(()=>[...document.querySelectorAll('.day')].find(b=>!b.disabled).click());await o.type('#nm','Lee');await o.type('#ct','lee@example.com');await o.type('#addr','101 Example Lane');await new Promise(x=>setTimeout(x,3200));await o.evaluate(()=>document.getElementById('sendHost').click());await o.waitForFunction(()=>/Request saved!/.test(document.getElementById('sentBox').textContent),{timeout:8000});
  const oldReview=await api('/api/book',{kind:'review',slug:'sample-snow',name:'Kim',stars:5,text:'Very polite.',t:5000});assert.equal(oldReview.ok,true);const id=(await api('/api/account',null,token)).sites.find(x=>x.slug==='sample-snow').reviews[0].id;await api('/api/account/review',{slug:'sample-snow',id,action:'show'},token);
  const o2=await open('/sample-snow');assert.ok(await o2.$eval('#reviews',e=>e.checkVisibility()&&/Very polite/.test(e.textContent)));for(const q of [p,o,o2,r,live,pet])assert.deepEqual(q.errors,[]);pass('a page published before the redesign still books, with the question box after its form');
  console.log('Neighbor page checks passed: '+checks);
}finally{if(browser)await browser.close();child.kill('SIGTERM');await rm(dir,{recursive:true,force:true});}
