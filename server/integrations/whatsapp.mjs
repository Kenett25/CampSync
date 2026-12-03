import { createHmac, timingSafeEqual } from 'node:crypto';

export function webhookChallenge(url, verifyToken){
  return verifyToken&&url.searchParams.get('hub.verify_token')===verifyToken?url.searchParams.get('hub.challenge')||'':null;
}
export function validWebhookSignature(rawBody, signature, appSecret){
  if(!appSecret||typeof signature!=='string')return false;
  const expected='sha256='+createHmac('sha256',appSecret).update(rawBody).digest('hex');
  return signature.length===expected.length&&timingSafeEqual(Buffer.from(signature),Buffer.from(expected));
}
export function messageEventIds(payload){
  const ids=[];
  for(const entry of payload.entry||[])for(const change of entry.changes||[])for(const message of change.value?.messages||[])if(typeof message.id==='string')ids.push(message.id);
  return [...new Set(ids)];
}
export function recordWebhookEvents(db, ids){
  const insert=db.prepare('INSERT OR IGNORE INTO webhook_events(provider,event_id) VALUES(?,?)');let count=0;
  const tx=db.transaction(()=>ids.forEach(id=>{count+=insert.run('whatsapp',id).changes;}));tx();return count;
}
