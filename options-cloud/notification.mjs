async function deliver(message,{token,chatId,fetcher=fetch}={}){
 if(!token||!chatId)return {status:'DISABLED'};
 if(!/^[0-9]+:[A-Za-z0-9_-]+$/.test(token)||!/^[-0-9]+$/.test(chatId))return {status:'INVALID_CONFIG'};
 try{const r=await fetcher('https://api.telegram.org/bot'+token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chatId,text:String(message).slice(0,3500)}),signal:AbortSignal.timeout(10000)});const d=await r.json();return {status:r.ok&&d.ok===true?'DELIVERED':'RETRY'};}catch{return {status:'RETRY'};}
}
function format(id,event){return ['SRI MATSYA V6 OPTIONS | PAPER ONLY','Strategy: '+id,'Contract: '+event.key,'Movement: '+Number(event.percent).toFixed(2)+'%','Threshold: '+event.threshold+'%','Action: REVIEW ONLY — no orders'].join('\n');}
export {deliver,format};

export async function drain(env){
 if(env.OPTIONS_TELEGRAM_ENABLED!=='true'||!env.OPTIONS_TELEGRAM_TOKEN||!env.OPTIONS_TELEGRAM_CHAT_ID)return;
 const rows=await env.DB.prepare("SELECT id,payload,attempts FROM notification_outbox WHERE channel='telegram' AND status='PENDING' AND attempts<5 ORDER BY created_at LIMIT 5").all();
 for(const row of rows.results){
 const claim=await env.DB.prepare("UPDATE notification_outbox SET attempts=attempts+1,status='FAILED' WHERE id=? AND status='PENDING' AND attempts=?").bind(row.id,row.attempts).run();
 if(!claim.meta.changes)continue;
 const result=await deliver(JSON.parse(row.payload).message,{token:env.OPTIONS_TELEGRAM_TOKEN,chatId:env.OPTIONS_TELEGRAM_CHAT_ID});
 await env.DB.prepare("UPDATE notification_outbox SET status=? WHERE id=? AND attempts=?").bind(result.status==='DELIVERED'?'SENT':result.status==='RETRY'&&row.attempts<4?'PENDING':'FAILED',row.id,row.attempts+1).run();
 }
}
