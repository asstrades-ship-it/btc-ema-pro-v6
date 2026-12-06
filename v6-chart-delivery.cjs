'use strict';
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const R=require('./v6-chart-renderer.cjs');
function capture(data,r){
 const cfg=JSON.parse(fs.readFileSync('v6-chart-settings.json','utf8'));
 const tfs=cfg.chartTimeframes;
 if(!Array.isArray(tfs)||!tfs.length||new Set(tfs).size!==tfs.length||tfs.some(t=>!Object.hasOwn(R.steps,t)))throw Error('Invalid chart selection');
 const levels=[...(r.maLevels||[])];
 // Reuse existing frozen CPR, ORB and completed session levels; never authorize entries.
 try{const a=require('./stage4.cjs').scan(data,r.time+5);const c=require('./stage3.cjs').levels(data['1d'],r.time-300);
 for(const l of c.levels)levels.push({tf:l.tf,line:l.name,value:l.price,color:l.color,style:l.style});
 for(const z of a.zones.filter(z=>/^(ORB|HLM)/.test(z.label)))levels.push({tf:z.label.startsWith('ORB')?'ORB':'4H',line:z.label,value:z.low});
 }catch(e){console.warn('Additional chart levels unavailable:',e.message);}
 const four=(data['4h']||[]).filter(x=>x.time+14400<=r.time).at(-1);
 if(four&&four.time+14400===Math.floor(r.time/14400)*14400){for(const [line,value] of Object.entries({Open:four.open,High:four.high,Low:four.low,Close:four.close,Mid:(four.high+four.low)/2}))if(Number.isFinite(value))levels.push({tf:'4H',line:'Previous '+line,value});}
 return {market:r.market,end:r.time,frames:tfs.map(tf=>({tf,...R.frame(data[tf]||[],tf,r.time)})),levels};
}
function png(chart){
 const svg=R.svg(chart.frames,chart.market,chart.end,chart.levels);
 const p=spawnSync('rsvg-convert',['--format=png'],{input:svg,maxBuffer:16*1024*1024,timeout:15000});
 if(p.error||p.status!==0||!p.stdout||p.stdout.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('PNG conversion unavailable');
 if(p.stdout.length>10*1024*1024)throw Error('PNG too large');
 return p.stdout;
}
async function send(j,text,fetcher=fetch,persist=()=>{}){
 const token=process.env.TELEGRAM_BOT_TOKEN,chat=process.env.TELEGRAM_CHAT_ID;
 const base='https://api.telegram.org/bot'+token;
 const pure=j.id.includes(':WMA15:');
 const mode=pure?'text':(j.chartMode ||= JSON.parse(fs.readFileSync('v6-chart-settings.json','utf8')).alertFormat||'both');
 const progress=j.chartProgress ||= {};
 let image;
 if(mode!=='text'&&!progress.photo&&!progress.fallback&&j.chart&&j.chart.market===j.id.split(':')[0]&&j.chart.end===Number(j.id.split(':').at(-1))&&!j.id.includes(':WMA15:')){
  try{image=png(j.chart);}catch(e){console.warn('Chart unavailable; text fallback');}
 }
 if(image){
  const f=new FormData();f.append('chat_id',chat);f.append('photo',new Blob([image],{type:'image/png'}),'v6-chart.png');f.append('caption',('ENTRY: WAIT\\n'+j.title+'\\nID: '+j.id+(mode==='caption'?'\\n'+j.body:'')).slice(0,950));
  const response=await fetcher(base+'/sendPhoto',{method:'POST',body:f,signal:AbortSignal.timeout(20000)});
  const result=await response.json();
  if(response.ok&&result.ok){progress.photo=true;persist();}else{
  const status=response.ok?result.error_code:response.status;
  if(![400,413].includes(status)){const e=Error('Telegram photo delivery failed');e.statusCode=status;e.retryAfter=result.parameters?.retry_after;throw e;}
 progress.fallback=true;persist();}
 }
 if(progress.photo&&(mode==='caption'||mode==='chart'))return;
 if(progress.text)return;
 const response=await fetcher(base+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chat,text:pure?text:('<b>ENTRY: WAIT</b>\nID: '+j.id+'\n'+text).replace(/\n/g,'\n'),parse_mode:'HTML'}),signal:AbortSignal.timeout(20000)});
 const result=await response.json();if(!response.ok||!result.ok){const e=Error('Telegram delivery failed');e.statusCode=response.ok?result.error_code:response.status;e.retryAfter=result.parameters?.retry_after;throw e;}
 progress.text=true;persist();
}
module.exports={capture,png,send};
