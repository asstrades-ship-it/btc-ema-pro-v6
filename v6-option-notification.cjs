'use strict';
async function deliver(message,{token=process.env.V6_OPTIONS_TELEGRAM_TOKEN,chatId=process.env.V6_OPTIONS_TELEGRAM_CHAT_ID,fetcher=fetch}={}){
 if(!token||!chatId)return {status:'DISABLED'};
 if(!/^[0-9]+:[A-Za-z0-9_-]+$/.test(token)||!/^[-0-9]+$/.test(chatId))return {status:'INVALID_CONFIG'};
 try{const r=await fetcher('https://api.telegram.org/bot'+token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chatId,text:String(message).slice(0,3500)}),signal:AbortSignal.timeout(10000)});const d=await r.json();return {status:r.ok&&d.ok===true?'DELIVERED':'RETRY'};}catch{return {status:'RETRY'};}
}
function format(id,event){return ['SRI MATSYA V6 OPTIONS | PAPER ONLY','Strategy: '+id,'Contract: '+event.key,'Movement: '+Number(event.percent).toFixed(2)+'%','Threshold: '+event.threshold+'%','Action: REVIEW ONLY — no orders'].join('\n');}
module.exports={deliver,format};
