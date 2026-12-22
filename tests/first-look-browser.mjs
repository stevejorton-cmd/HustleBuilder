// The first screen a family sees, and the page that says what $9.99 buys. The
// sample flyer is whole, uncovered and led by a photo, on the welcome screen,
// on the parents page and in the flyer a kid really prints.
import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import puppeteer from 'puppeteer-core';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),port=8922,base='http://127.0.0.1:'+port,dir=await mkdtemp(path.join(tmpdir(),'hb-first-'));
const child=spawn(process.execPath,['host/dev-server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),HB_STORE_DIR:dir,PUBLISH_TEST_MODE:'1',PAYWALL_MODE:'test'},stdio:['ignore','pipe','inherit']});
let browser,checks=0;const pass=n=>{checks++;console.log('PASS '+n);},errors=[];
async function open(url,width,season){const p=await(await browser.createBrowserContext()).newPage();p.on('pageerror',e=>errors.push(String(e)));await p.setViewport({width,height:width<700?844:900});if(season)await p.evaluateOnNewDocument(s=>{if(window===window.top)localStorage.setItem('hb-season-mode',s);},season);await p.goto(base+url,{waitUntil:'networkidle0'});return p;}
// A photo has many colors in its top strip. Flat paper has a few.
const colors=(p,sel)=>p.$eval(sel,cv=>{const d=cv.getContext('2d').getImageData(0,0,cv.width,Math.round(cv.height*.2)).data,seen=new Set();for(let i=0;i<d.length;i+=4*37)seen.add((d[i]>>4)+','+(d[i+1]>>4)+','+(d[i+2]>>4));return seen.size;});
const over=p=>p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
try{
  await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('server timeout')),10000);child.stdout.on('data',d=>{if(String(d).includes('listening')){clearTimeout(t);ok();}});});
  browser=await puppeteer.launch({executablePath:process.env.CHROME||'/usr/local/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const width of [320,390,768,1366])for(const season of ['winter','fall','summer']){
    const p=await open('/',width,season);if(width<761)await p.click('#exampleTab1');await p.waitForFunction(()=>document.getElementById('exampleFlyer').dataset.photo==='1');
    const at=await p.evaluate(()=>{const f=document.querySelector('.example-paper').getBoundingClientRect(),c=document.getElementById('exampleFlyer').getBoundingClientRect(),hit=(x,y)=>document.elementFromPoint(x,y)?.id;return {inside:c.top>=f.top&&c.bottom<=f.bottom&&c.left>=f.left&&c.right<=f.right,shape:c.width/c.height,corners:[hit(c.left+14,c.top+14),hit(c.right-14,c.top+14),hit(c.left+14,c.bottom-14),hit(c.right-14,c.bottom-14)]};});
    assert.equal(at.inside,true,width+' '+season+' the whole flyer shows');assert.ok(Math.abs(at.shape-850/1100)<.03,String(at.shape));assert.deepEqual(at.corners,Array(4).fill('exampleFlyer'),'nothing covers it');
    assert.ok(await colors(p,'#exampleFlyer')>60,'led by a photo');assert.ok(await over(p)<=1);
    if(width===1366)assert.ok(await p.$eval('.example-site-body',e=>e.scrollHeight-e.clientHeight)<=0,'both sample prices show');
    await p.browserContext().close();
  }
  pass('the welcome flyer is whole, uncovered and led by a photo, in every season at every width');
  {const p=await open('/',390);await Promise.all([p.waitForNavigation({waitUntil:'networkidle0'}),p.click('.intro-parent a')]);assert.equal(new URL(p.url()).pathname,'/parents');
    const words=await p.$eval('.parents-get',e=>e.innerText);for(const w of [/What \$9\.99 gets your family/,/live website/,/Flyers/,/approve every job/,/Private messages/,/Calendar and job tracker/,/Every kid at home/])assert.match(words,w);assert.ok(words.split(/\s+/).length<110,'quick to read');
    for(const width of [320,390,768,1366]){await p.setViewport({width,height:900});await p.$eval('#parentsFlyer',e=>e.scrollIntoView());await p.waitForFunction(()=>{const i=document.getElementById('parentsFlyer');return i.complete&&i.naturalWidth===850;});assert.ok(await over(p)<=1,String(width));}
    await p.browserContext().close();}
  pass('a new parent goes from the welcome screen to what the price buys');
  {const p=await open('/?build=1',1366);await p.evaluate(()=>{localStorage.setItem('hb-anonymous-draft','1');localStorage.setItem('hustle-builder-v3',JSON.stringify({type:'pet',pets:['cat'],theme:'neighbor',palette:'forest',siteFont:'fredoka',first:'Maya',town:'Elkhorn',builderStep:7,services:[{n:'Feed a pet',p:'6'}],flyerStyle:'bold',flyerFmt:'full'}));});
    await p.reload({waitUntil:'networkidle0'});await p.evaluate(()=>{const i=document.getElementById('intro');if(i&&!i.hidden)document.getElementById('introStart').click();});await p.click('#mFlyers');await new Promise(r=>setTimeout(r,1200));
    assert.ok(await colors(p,'#fCanvas')>60,'the color flyer a kid prints has the photo');
    await p.evaluate(()=>document.querySelector('#fStyle button:nth-child(1)').click());await new Promise(r=>setTimeout(r,500));assert.ok(await colors(p,'#fCanvas')<30,'ink saver stays plain');await p.browserContext().close();}
  pass('the flyer a kid prints matches the sample, and ink saver stays plain');
  assert.deepEqual(errors,[]);console.log('FIRST LOOK '+checks+' passed');
}finally{await browser?.close();child.kill();await rm(dir,{recursive:true,force:true});}
