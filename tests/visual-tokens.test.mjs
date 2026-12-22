import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {renderSiteHtml,sanitizeSiteCfg} from '../host/lib/site-gen.mjs';
const read=f=>readFile(new URL('../'+f,import.meta.url),'utf8');
const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05);};
const tokens=(src,theme)=>{const m=src.match(new RegExp('hb-tokens:'+theme+'  (.+?) \\*/'));assert.ok(m,theme+' tokens');return m[1];};
test('the builder and the public page share one set of design tokens per theme',async()=>{
 const app=await read('index.html'),gen=await read('host/lib/site-gen.mjs');
 for(const theme of ['energy','neighbor'])assert.equal(tokens(app,theme),tokens(gen,theme));
});
test('text on every action and every choice passes 4.5 to 1 in both themes',async()=>{
 const app=await read('index.html');
 for(const theme of ['energy','neighbor']){const t=tokens(app,theme),pair=k=>t.match(new RegExp(k+' (#[0-9A-F]{6})/(#[0-9A-F]{6})')).slice(1);
  for(const k of ['action','pick'])assert.ok(ratio(...pair(k))>=4.5,theme+' '+k+' '+ratio(...pair(k)));}
 assert.ok(ratio('#D94B3D','#FFFFFF')<4.5,'the old red is the reason for the change');
});
test('no email, page or screen puts white words on the old red',async()=>{
 for(const f of ['index.html','parents.html','host/lib/router.mjs','host/lib/site-gen.mjs','host/lib/trial-coaching.mjs','host/lib/gear.mjs','assets/gear-studio.mjs'])assert.doesNotMatch((await read(f)).replace(/\/\^#\(\?:d94b3d\|cf4335\)\$\/i/g,''),/#d94b3d/i,f);
});
test('a chosen font or color still wins over the theme',()=>{
 const cfg=x=>sanitizeSiteCfg({type:'snow',theme:'hustle',palette:'cobalt',first:'Maya',biz:'Maya’s Snow',services:[{n:'Shovel',p:'10'}],days:Array(7).fill(true),...x},{forcedPublish:null});
 const own=renderSiteHtml(cfg({font:'pacifico'})),plain=renderSiteHtml(cfg({}));
 assert.match(plain,/\.hero h1,section h2[^{]*\{font-family:"HB Energy"/);assert.doesNotMatch(own,/\.hero h1,section h2[^{]*\{font-family:"HB Energy"/);assert.match(own,/HB-pacifico/);assert.match(own,/--accent:#3E8BFF/i);
});
