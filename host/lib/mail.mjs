import {AsyncLocalStorage} from 'node:async_hooks';
import {createHash,randomBytes} from 'node:crypto';
import {store,transaction} from './store.mjs';
const requests=new AsyncLocalStorage();
const sha=v=>createHash('sha256').update(String(v)).digest('hex');
const warned=new Set();
const warnOnce=text=>{if(warned.has(text))return;warned.add(text);console.error(text);};
export const withMailBatch=fn=>requests.run([],async()=>{const result=await fn();return {result,ids:requests.getStore()};});
// Resend accepts a calendar invitation when the attachment content type
// carries the iCalendar method. Their calendar example uses
// text/calendar; charset="UTF-8"; method=REQUEST (and CANCEL for a
// cancellation). Content stays base64, which is what the send API stores.
export function resendBody(message) {
  const payload = { from: process.env.BOOKING_FROM, to: [message.to], subject: message.subject, text: message.text };
  if (message.html) payload.html = message.html;
  if (message.replyTo) payload.reply_to = message.replyTo;
  const ics = String(message.ics || "");
  if (ics) {
    const unfolded = ics.replace(/\r\n[ \t]/g, "");
    const method = (unfolded.match(/^METHOD:(REQUEST|CANCEL|PUBLISH)/m) || [])[1] || "PUBLISH";
    payload.attachments = [{
      filename: method === "CANCEL" ? "cancel.ics" : "booking.ics",
      content: Buffer.from(ics).toString("base64"),
      content_type: 'text/calendar; charset="UTF-8"; method=' + method
    }];
  }
  return payload;
}
export async function queueMail(message){
  const id=randomBytes(20).toString('hex');
  await (await store()).put('mailqueue/'+id+'.json',JSON.stringify({...message,id,createdAt:Date.now(),attempts:0}));
  requests.getStore()?.push(id);
  return {ok:true,queued:true,test:process.env.PUBLISH_TEST_MODE==='1'};
}
export async function flushMail(ids){
  const base=await store();
  if(!ids){
    let keys;
    if(base.dueMail)keys=await base.dueMail(100);
    else{
      const due=[];
      for(const key of await base.list('mailqueue/')){try{const m=JSON.parse(await base.get(key));if(!(m.nextAttemptAt>Date.now()))due.push({key,at:m.lastAttemptAt||0});}catch{/* Skip damaged items without logging their contents. */}}
      keys=due.sort((a,b)=>a.at-b.at||a.key.localeCompare(b.key)).slice(0,100).map(x=>x.key);
    }
    ids=keys.map(k=>k.slice(10,-5));
  }
  const deadline=Date.now()+20_000;
  for(const id of ids){
    if(Date.now()>=deadline)break;
    const key='mailqueue/'+id+'.json';
    // Step 1: short lease transaction — never hold a DB connection or advisory lock
    // across the outbound Resend HTTP request.
    let leased=null;
    try{
      leased=await transaction(async()=>{
        const s=await store();const raw=await s.get(key);if(!raw)return null;
        let m;try{m=JSON.parse(raw);}catch{await s.del(key);return null;}
        const now=Date.now();
        if(now-(m.createdAt||0)>30*864e5 || (m.expiresAt && m.expiresAt<=now)){await s.del(key);return null;}
        if(m.nextAttemptAt>now || (m.leaseUntil && m.leaseUntil>now))return null;
        if(process.env.PUBLISH_TEST_MODE==='1'){
          const k='outbox/'+sha(m.to)+'.json',rows=JSON.parse(await s.get(k)||'[]');
          rows.push({at:new Date().toISOString(),...m});await s.put(k,JSON.stringify(rows.slice(-20)));await s.del(key);return null;
        }
        if(!process.env.RESEND_API_KEY||!process.env.BOOKING_FROM){warnOnce('[hb] mail is queued but cannot be sent: RESEND_API_KEY or BOOKING_FROM is not set');return null;}
        const leaseToken=randomBytes(8).toString('hex');
        m.leaseToken=leaseToken;m.leaseUntil=now+30_000;
        await s.put(key,JSON.stringify(m));
        return {payload:resendBody(m),leaseToken,attempts:Number(m.attempts)||0};
      },{keys:['mail:'+id]});
    }catch{continue;}
    if(!leased)continue;
    // Step 2: outbound HTTP call outside every DB transaction & advisory lock.
    let response;
    try{
      response=await fetch('https://api.resend.com/emails',{
        method:'POST',
        headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'hb-mail-'+id},
        body:JSON.stringify(leased.payload),
        signal:AbortSignal.timeout(Math.min(8000,Math.max(1,deadline-Date.now())))
      });
    }catch{/* Persist retry backoff even when the provider connection times out. */}
    // Step 3: short commit / backoff / dead-letter transaction.
    try{
      await transaction(async()=>{
        const s=await store();const raw=await s.get(key);if(!raw)return;
        const m=JSON.parse(raw);
        if(m.leaseToken!==leased.leaseToken)return;
        if(response?.ok){await s.del(key);return;}
        // The provider refused the message itself (a malformed or rejected
        // address): trying again for 30 days cannot fix that. Give it a few
        // tries in case the rejection was a mistake, then record a PII-free
        // dead-letter marker and drop it. Auth/rate-limit/outages keep retrying.
        const permanent=response&&(response.status===400||response.status===422);
        const attempts=(Number(m.attempts)||0)+1;
        // Status and attempt count only. No address, subject, or body.
        console.error('[hb] mail send failed',response?('status '+response.status):'no response','attempt',attempts,permanent?'(will be dropped after 3)':'');
        if(permanent&&attempts>=3){
          await s.put('maildead/'+id+'.json',JSON.stringify({id,status:response.status,attempts,droppedAt:new Date().toISOString()}));
          await s.del(key);return;
        }
        delete m.leaseToken;delete m.leaseUntil;
        m.lastAttemptAt=Date.now();m.attempts=attempts;m.nextAttemptAt=Date.now()+Math.min(3600000,30000*2**Math.min(attempts,7));
        await s.put(key,JSON.stringify(m));
      },{keys:['mail:'+id]});
    }catch{/* Durable queue is retried by cron after lease expires. No payloads/secrets in logs. */}
  }
}
