'use strict';
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const R=require('./v6-chart-renderer.cjs');
function capture(data,r){
 const cfg=JSON.parse(fs.readFileSync('v6-chart-settings.json','utf8'));
 const tfs=cfg.chartTimeframes;
 if(!Array.isArray(tfs)||!tfs.length||new Set(tfs).size!==tfs.length||tfs.some(t=>!Object.hasOwn(R.steps,t)))throw Error('Invalid chart selection');
 return {market:r.market,end:r.time,frames:tfs.map(tf=>({tf,...R.frame(data[tf]||[],tf,r.time)})),levels:r.maLevels||[]};
}
function png(chart){
 const svg=R.svg(chart.frames,chart.market,chart.end,chart.levels);
 const p=spawnSync('convert',['-background','white','svg:-','png:-'],{input:svg,maxBuffer:16*1024*1024,timeout:15000});
 if(p.error||p.status!==0||!p.stdout||p.stdout.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('PNG conversion unavailable');
 if(p.stdout.length>10*1024*1024)throw Error('PNG too large');
 return p.stdout;
}
async function send(j,text,fetcher=fetch){
 const token=process.env.TELEGRAM_BOT_TOKEN,chat=process.env.TELEGRAM_CHAT_ID;
 const base='https://api.telegram.org/bot'+token;
 let image;
 if(j.chart&&j.chart.market===j.id.split(':')[0]&&j.chart.end===Number(j.id.split(':').at(-1))&&!j.id.includes(':WMA15:')){
  try{image=png(j.chart);}catch(e){console.warn('Chart unavailable; text fallback');}
 }
 if(image){
  const f=new FormData();f.append('chat_id',chat);f.append('photo',new Blob([image],{type:'image/png'}),'v6-chart.png');f.append('caption',('ENTRY: WAIT\n'+j.title+'\n'+j.body).slice(0,950));
  const response=await fetcher(base+'/sendPhoto',{method:'POST',body:f,signal:AbortSignal.timeout(20000)});
  const result=await response.json();
  if(response.ok&&result.ok)return;
  const status=response.ok?result.error_code:response.status;
  if(![400,413].includes(status)){const e=Error('Telegram photo delivery failed');e.statusCode=status;e.retryAfter=result.parameters?.retry_after;throw e;}
 }
 const response=await fetcher(base+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chat,text,parse_mode:'HTML'}),signal:AbortSignal.timeout(20000)});
 const result=await response.json();if(!response.ok||!result.ok){const e=Error('Telegram delivery failed');e.statusCode=response.ok?result.error_code:response.status;e.retryAfter=result.parameters?.retry_after;throw e;}
}
module.exports={capture,png,send};
