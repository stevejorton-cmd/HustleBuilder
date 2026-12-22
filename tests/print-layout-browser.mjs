// Every quick format and every poster, with awkward content: a 4-letter name, a
// 30-letter name, one job, eight jobs, the longest web address, a phone number.
// Nothing may overlap, run off the paper, sit on the code or print under 9 pt.
import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import puppeteer from 'puppeteer-core';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),port=8917,base='http://localhost:'+port,dir=await mkdtemp(path.join(tmpdir(),'hb-print-'));
const child=spawn(process.execPath,['host/dev-server.mjs'],{cwd:root,env:{...process.env,PORT:String(port),PUBLIC_URL:base,HB_STORE_DIR:dir,PUBLISH_TEST_MODE:'1',COOKIE_INSECURE:'1',DATABASE_URL:'',DATABASE_URL_UNPOOLED:'',RESEND_API_KEY:'',STRIPE_SECRET_KEY:''},stdio:['ignore','pipe','inherit']});
let browser,checks=0;const pass=n=>{checks++;console.log('PASS '+n);},zz=t=>new Promise(r=>setTimeout(r,t));
const jobs={snow:[['Shovel the driveway',10],['Clear the walk and steps',5],['Salt the walk',3],['Brush snow off the car',4],['Shovel driveway and walk',12],['Clear the front steps',4],['Haul firewood to the porch',8],['Bring bins back in',2]],lawn:[['Mow a small yard',20],['Mow a medium yard',30],['Edge the walk',8],['Pull weeds, one bed',12],['Rake leaves, small yard',15],['Water plants while away',5],['Sweep the patio',6],['Trim small hedges',18]],pet:[['Dog walk, 15 minutes',5],['Dog walk, 30 minutes',9],['Feed a pet',6],['Scoop the yard',10],['Pet sitting visit',12],['Brush a dog',7],['Clean a fish tank',14],['Refill water bowls',3]]};
const LONG='hustlebuilder.org/montgomerys-neighborhood-snow-removal-cre';
// Records each piece of text and each code as it is drawn.
const patch=()=>{const P=CanvasRenderingContext2D.prototype,ft=P.fillText,fr=P.fillRect;const box=(c,x0,y0,x1,y1)=>{const m=c.getTransform();const q=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(([x,y])=>[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f]);return q;};
 P.fillText=function(t,x,y,mw){const r=ft.apply(this,arguments);const L=this.canvas.__t;if(L&&String(t).trim()){const m=this.measureText(t);const tr=this.getTransform();L.push({t:String(t),q:box(this,x-m.actualBoundingBoxLeft,y-m.actualBoundingBoxAscent,x+m.actualBoundingBoxRight,y+m.actualBoundingBoxDescent),s:parseFloat((this.font.match(/([\d.]+)px/)||[])[1])*Math.hypot(tr.a,tr.b),col:this.fillStyle});}return r;};
 P.fillRect=function(x,y,w,h){const T=this.getTransform();if(x===0&&y===0&&w*T.a>=this.canvas.width-1&&h*T.d>=this.canvas.height-1&&T.e===0){this.canvas.__t=[];this.canvas.__qr=[];}else if(w===h&&w>=60&&/^#f{3,6}$/i.test(this.fillStyle)&&this.canvas.__qr)this.canvas.__qr.push(box(this,x,y,x+w,y+h));return fr.apply(this,arguments);};};
const audit=(sel,minPx)=>{const cv=document.querySelector(sel),W=cv.width,H=cv.height,k=W/850,T=cv.__t||[],Q=cv.__qr||[],bad=[];const bb=q=>{const X=q.map(p=>p[0]),Y=q.map(p=>p[1]);return [Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)];};
 const axes=q=>[[q[1][0]-q[0][0],q[1][1]-q[0][1]],[q[3][0]-q[0][0],q[3][1]-q[0][1]]].map(v=>{const l=Math.hypot(...v)||1;return [v[0]/l,v[1]/l];});const pen=(a,b)=>{let min=1e9;for(const ax of [...axes(a),...axes(b)]){const p=q=>q.map(v=>v[0]*ax[0]+v[1]*ax[1]),A=p(a),B=p(b);const o=Math.min(Math.max(...A),Math.max(...B))-Math.max(Math.min(...A),Math.min(...B));min=Math.min(min,o);}return min;};
 T.forEach((a,i)=>{const r=bb(a.q);if(r[0]<6*k||r[1]<4*k||r[2]>W-6*k||r[3]>H-4*k)bad.push('CLIP "'+a.t.slice(0,30)+'" '+r.map(Math.round));if(minPx&&a.s<minPx)bad.push('SMALL '+a.s.toFixed(1)+' "'+a.t.slice(0,30)+'"');for(let j=i+1;j<T.length;j++){const o=pen(a.q,T[j].q);if(o>1.5*k)bad.push('OVER '+Math.round(o)+' "'+a.t.slice(0,24)+'" x "'+T[j].t.slice(0,24)+'"');}for(const q of Q){const o=pen(a.q,q);if(o>1.5*k)bad.push('ONQR '+Math.round(o)+' "'+a.t.slice(0,30)+'"');}});
 // Words must stand out from the paper right beside them.
 const g=cv.getContext('2d'),lum=a=>{const f=a.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*f[0]+.7152*f[1]+.0722*f[2];};
 for(const a of T){const m=/^#([0-9a-f]{6})$/i.exec(a.col);if(!m||a.q[0][1]!==a.q[1][1])continue;const n=parseInt(m[1],16),x=Math.round(a.q[0][0]-4*k),y=Math.round((a.q[0][1]+a.q[3][1])/2);if(x<0||y<0||x>=W||y>=H)continue;const d=[...g.getImageData(x,y,1,1).data].slice(0,3),l1=lum([n>>16,(n>>8)&255,n&255]),l2=lum(d),c=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);if(c<2)bad.push('FAINT '+c.toFixed(1)+' "'+a.t.slice(0,30)+'"');}
 return {bad:[...new Set(bad)],texts:T.length,qrs:Q.length};};
const cases=[
  {type:'snow',theme:'hustle',biz:'Montgomery’s Snow Removal Crew',n:8,url:LONG,phone:'(262) 555-0142'},
  {type:'lawn',theme:'neighbor',biz:'Montgomery’s Snow Removal Crew',n:8,url:LONG,phone:'(262) 555-0142'},
  {type:'pet',theme:'hustle',biz:'Zip!',n:1,url:'hustlebuilder.org/zip'},
  {type:'snow',theme:'neighbor',biz:'Maya’s Snow Removal',n:4,url:'hustlebuilder.org/maya'}];
try{
  await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('server timeout')),10000);child.stdout.on('data',d=>{if(String(d).includes('listening')){clearTimeout(t);ok();}});});
  browser=await puppeteer.launch({executablePath:process.env.CHROME||'/usr/local/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const c of cases){
    const ctx=await browser.createBrowserContext(),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.setViewport({width:1366,height:900});await p.evaluateOnNewDocument(patch);
    const S={type:c.type,theme:c.theme,palette:c.theme==='neighbor'?'forest':'mower',paletteTouched:true,look:c.theme==='neighbor'?'day':'night',siteFont:c.theme==='neighbor'?'fredoka':'',first:'Maya',town:'Elkhorn',bizName:c.biz,phone:c.phone||'',flyerPhone:!!c.phone,builderStep:7,svcEdited:true,services:jobs[c.type].slice(0,c.n).map(([n,x])=>({n,p:String(x)})),siteUrl:'https://'+c.url,flyerStyle:'ink'};
    await p.evaluateOnNewDocument(v=>{if(window===window.top&&!localStorage.getItem('pl')){localStorage.setItem('pl','1');localStorage.setItem('hb-anonymous-draft','1');// a live page has no DRAFT stripe
      localStorage.setItem('hb-export-deadline',new Date(Date.now()+9e8).toISOString());localStorage.setItem('hustle-builder-v3',JSON.stringify(v));}},S);
    await p.goto(base+'/?build=1',{waitUntil:'networkidle0'});await p.evaluate(()=>{const i=document.getElementById('intro');if(i&&!i.hidden)document.getElementById('introStart').click();});await p.click('#mFlyers');await zz(700);
    const bad=[];let drawn=0;const look=async(sel,min,name)=>{const r=await p.evaluate(audit,sel,min);drawn++;assert.ok(r.texts>3,name+' drew nothing');assert.ok(r.qrs>0,name+' has no code');if(r.bad.length)bad.push(name+': '+r.bad.join('; '));return r;};
    for(const st of [1,2]){await p.evaluate(i=>document.querySelector(`#fStyle button:nth-child(${i})`).click(),st);
      for(const [grp,n] of [['#fFmt',6],['#fFmt2',2]])for(let i=1;i<=n;i++){const nm=await p.evaluate(([g,i])=>{const e=document.querySelector(`${g} button:nth-child(${i})`);e.click();return e.innerText.trim();},[grp,i]);await zz(90);await look('#fCanvas',grp==='#fFmt'?12.45:0,nm+(st===1?' ink':' color'));}}
    await p.evaluate(()=>document.querySelector('#openStudio').click());await zz(700);
    for(const mode of ['Ink saver','Full color']){await p.evaluate(m=>{const b=[...document.querySelectorAll('#stPanel button')].find(x=>x.innerText.trim().startsWith(m));b.click();},mode);await zz(300);
      for(let i=0;i<10;i++){const nm=await p.evaluate(i=>{const e=document.querySelectorAll('#stPanel .lay')[i];e.click();return e.innerText.trim();},i);await zz(110);await look('#pCanvas',12.45,nm+' '+mode);}}
    assert.deepEqual(bad,[],c.type+' '+c.theme+' '+c.biz);assert.deepEqual(errors,[]);assert.equal(drawn,36);
    pass(`${c.biz} (${c.type}, ${c.theme}, ${c.n} job${c.n>1?'s':''}): 16 flyers and 20 posters are clear, at least 9 pt, code uncovered`);
    await ctx.close();
  }
  // Posters saved with a retired layout open in the closest one that is left.
  {const ctx=await browser.createBrowserContext(),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.setViewport({width:1366,height:900});
    for(const [old,now] of [[4,'2. Worksite'],[7,'2. Worksite'],[9,'1. Billboard'],[13,'1. Billboard'],[8,'7. Tape'],[12,'10. Chalkboard']]){
      await p.goto(base+'/?build=1',{waitUntil:'domcontentloaded'});await p.evaluate(n=>{localStorage.setItem('hb-anonymous-draft','1');localStorage.setItem('hustle-builder-v3',JSON.stringify({type:'snow',first:'Maya',town:'Elkhorn',builderStep:7,studio:{layout:n,bg:'ink'}}));},old);
      await p.reload({waitUntil:'networkidle0'});await p.evaluate(()=>{const i=document.getElementById('intro');if(i&&!i.hidden)document.getElementById('introStart').click();});await p.click('#mFlyers');await zz(400);await p.evaluate(()=>document.querySelector('#openStudio').click());await zz(500);
      assert.deepEqual(await p.$$eval('#stPanel .lay[aria-pressed="true"]',e=>e.map(x=>x.innerText.trim())),[now],'saved layout '+old);}
    assert.equal(await p.$$eval('#stPanel .lay',e=>e.length),10);assert.deepEqual(errors,[]);await ctx.close();pass('ten layouts, and a poster saved with a retired one still opens');}
  console.log('PRINT '+checks+' passed');
}finally{if(browser)await browser.close();child.kill();await rm(dir,{recursive:true,force:true});}
