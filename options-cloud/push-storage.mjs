import {sendPush} from './push-sender.mjs';
export async function pushAPI(request,env){
 const json=(d,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store'}});
 if(request.method==='GET'){const row=await env.DB.prepare('SELECT id FROM push_device WHERE id=1').first();return json({enabled:env.OPTIONS_PUSH_ENABLED==='true',registered:!!row,publicKey:env.OPTIONS_VAPID_PUBLIC_KEY??null});}
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({status:'FORBIDDEN'},403);
 if(request.method==='DELETE'){await env.DB.batch([env.DB.prepare('DELETE FROM push_device'),env.DB.prepare("UPDATE notification_outbox SET status='FAILED' WHERE channel='push' AND status='PENDING'")]);return json({status:'REMOVED'});}
 if(request.method!=='POST')return json({status:'METHOD_NOT_ALLOWED'},405);
 try{
 const reader=request.body.getReader();let size=0;const decoder=new TextDecoder();let body='';
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();return json({status:'TOO_LARGE'},413);}body+=decoder.decode(value,{stream:true});}body+=decoder.decode();
 const d=JSON.parse(body);const u=new URL(d.endpoint);
 if(u.protocol!=='https:'||u.username||u.password||u.port||!['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(u.hostname))throw Error('Invalid endpoint');
 await env.DB.batch([env.DB.prepare("UPDATE notification_outbox SET status='FAILED' WHERE channel='push' AND status='PENDING'"),env.DB.prepare('INSERT INTO push_device(id,endpoint) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET endpoint=excluded.endpoint').bind(u.href)]);
 return json({status:'REGISTERED'});
 }catch{return json({status:'INVALID_SUBSCRIPTION'},400);}
}
export async function drainPush(env){
 if(env.OPTIONS_PUSH_ENABLED!=='true')return;
 const device=await env.DB.prepare('SELECT endpoint FROM push_device WHERE id=1').first();if(!device)return;
 const rows=await env.DB.prepare("SELECT id,attempts FROM notification_outbox WHERE channel='push' AND status='PENDING' AND attempts<5 ORDER BY created_at LIMIT 3").all();
 for(const row of rows.results){
 const claim=await env.DB.prepare("UPDATE notification_outbox SET status='FAILED',attempts=attempts+1 WHERE id=? AND status='PENDING' AND attempts=? AND EXISTS(SELECT 1 FROM push_device WHERE endpoint=?)").bind(row.id,row.attempts,device.endpoint).run();
 if(!claim.meta.changes)continue;
 const result=await sendPush(device,env);
 await env.DB.prepare("UPDATE notification_outbox SET status=? WHERE id=? AND attempts=?").bind(result==='DELIVERED'?'SENT':result==='RETRY'&&row.attempts<4?'PENDING':'FAILED',row.id,row.attempts+1).run();
 if(result==='EXPIRED'){await env.DB.prepare('DELETE FROM push_device WHERE endpoint=?').bind(device.endpoint).run();break;}
 }
}
