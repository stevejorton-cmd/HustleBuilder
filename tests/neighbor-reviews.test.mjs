import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileStore,setStore} from '../host/lib/store.mjs';
import {handleRequest} from '../host/lib/router.mjs';
import {withParentInquiry,withShownReviews} from '../host/lib/preview.mjs';

const ORIGIN='https://hustlebuilder.org';let dir;
test.beforeEach(async()=>{dir=await mkdtemp(path.join(tmpdir(),'hb-reviews-'));setStore(fileStore(dir));Object.assign(process.env,{PUBLISH_TEST_MODE:'1',PAYWALL_MODE:'test',PUBLIC_ORIGIN:ORIGIN});});
test.afterEach(async()=>{await rm(dir,{recursive:true,force:true});});
async function call(method,url,body,token,ip='203.0.113.5'){const r=await handleRequest({method,path:url,origin:ORIGIN,query:new URL(ORIGIN+url).searchParams,headers:{origin:ORIGIN,'x-forwarded-for':ip,'x-real-ip':ip,authorization:token?'Bearer '+token:''},body:body?JSON.stringify(body):''});let data={};try{data=JSON.parse(r.body);}catch{}return {...data,status:r.status,body:r.body};}
async function family(email,slug){const s=await call('POST','/api/auth/start',{email}),v=await call('POST','/api/auth/verify',{email,code:s.devCode});await call('POST','/api/consent',{consent:true},v.token);assert.equal((await call('POST','/api/publish',{slug,html:'<!doctype html><html><head><title>Sample</title></head><body><!-- hb-public --><section id="book"><form></form></section></body></html>'},v.token)).ok,true);return v.token;}
const review=(slug,extra={})=>({kind:'review',slug,name:'Pat',stars:5,text:'On time and careful.',t:5000,...extra});
const mine=async(token)=>(await call('GET','/api/account',null,token)).sites[0].reviews;

test('a review reaches only the parent, and only the parent can put it on the page',async()=>{
 const token=await family('reviews-a@example.com','review-a'),other=await family('reviews-b@example.com','review-b');
 assert.equal((await call('POST','/api/book',review('review-a'))).ok,true);
 const [row]=await mine(token);assert.equal(row.status,'waiting');
 assert.doesNotMatch((await call('GET','/api/site/review-a')).body,/On time and careful/);
 const mail=(await call('GET','/api/test/outbox?email=reviews-a%40example.com')).messages.at(-1);assert.match(mail.subject,/left a review/);assert.match(mail.text,/It is not on the page/);
 assert.equal((await call('POST','/api/account/review',{slug:'review-a',id:row.id,action:'show'})).status,401);
 assert.equal((await call('POST','/api/account/review',{slug:'review-a',id:row.id,action:'show'},other)).status,404);
 assert.equal((await call('POST','/api/account/review',{slug:'review-a',id:row.id,action:'show'},token)).status,200);
 assert.match((await call('GET','/api/site/review-a')).body,/On time and careful/);
 assert.equal((await call('POST','/api/account/review',{slug:'review-a',id:row.id,action:'delete'},token)).status,200);
 assert.deepEqual(await mine(token),[]);assert.doesNotMatch((await call('GET','/api/site/review-a')).body,/On time and careful/);
});
test('reviews refuse links, contact details, bots, empty text and floods, and keep a first name only',async()=>{
 const token=await family('reviews-c@example.com','review-c');
 for(const text of ['See https://example.com','Call 402-555-0148','Write me at pat@example.com','www.example.com now','ok'.slice(0,1)])assert.equal((await call('POST','/api/book',review('review-c',{text}))).status,400,text);
 assert.equal((await call('POST','/api/book',review('review-c',{t:10}))).error,'fast');assert.equal((await call('POST','/api/book',review('review-c',{stars:9}))).status,400);
 assert.equal((await call('POST','/api/book',review('review-c',{hp:'x'}))).ok,true);assert.deepEqual(await mine(token),[]);
 assert.equal((await call('POST','/api/book',review('review-c',{name:'Pat Example'}))).ok,true);assert.equal((await call('POST','/api/book',review('review-c',{name:'Pat Example'}))).duplicate,true);
 const rows=await mine(token);assert.equal(rows.length,1);assert.equal(rows[0].name,'Pat');
 let last;for(let i=0;i<6;i++)last=await call('POST','/api/book',review('review-c',{text:'Visit number '+i+' went well.'}));assert.equal(last.status,429);
});
test('shown reviews are escaped, waiting ones never leave the server, and old pages gain a section above the form',()=>{
 const page='<body><section id="standard"></section><section id="rates"></section><section id="book"></section></body>';
 const list=[{name:'A<b>',stars:4,text:'<script>x</script>',status:'shown'},{name:'Q',stars:5,text:'hidden one',status:'waiting'}];
 const out=withShownReviews(page,list);assert.doesNotMatch(out,/<script>x|A<b>|hidden one/);assert.match(out,/aria-label="4 out of 5 stars"/);assert.ok(out.indexOf('id="reviews"')<out.indexOf('id="book"')&&out.indexOf('id="reviews"')>out.indexOf('id="rates"'));
 assert.equal(withShownReviews(out,list),out);assert.equal(withShownReviews(page,[]),page);
 const joined=withShownReviews('<section id="reviews"><div class="revs"><div class="rev">Kept</div></div></section>',list);assert.match(joined,/Kept/);assert.equal(joined.match(/class="revs"/g).length,1);
});
test('the question box follows the form on new and old pages, once',()=>{
 for(const page of ['<body><section id="book"><form id="f"></form></section></body>','<body><section id="book"><form id="f"></form></section><section><!--hb-ask--></section></body>']){
  const out=withParentInquiry(page,'sample-page');assert.ok(out.indexOf('id="hb-parent-inquiry"')>out.indexOf('</form>'));assert.equal(withParentInquiry(out,'sample-page'),out);
 }
});
