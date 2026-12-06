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
 try{const c=require('./stage3.cjs').levels(data['1d'],r.time-300);
 for(const l of c.levels)levels.push({tf:l.tf,line:l.name,value:l.price,color:l.color,style:l.style});
 }catch(e){console.warn('CPR unavailable:',e.message);}
 try{const a=require('./stage4.cjs').scan(data,r.time+5);
 for(const z of a.zones.filter(z=>/^(ORB|HLM)/.test(z.label)))levels.push({tf:z.label.startsWith('ORB')?'ORB':'4H',line:z.label,value:z.low});
 }catch(e){console.warn('Additional chart levels unavailable:',e.message);}
 const four=(data['4h']||[]).filter(x=>x.time+14400<=r.time).at(-1);
 if(four&&four.time+14400===Math.floor(r.time/14400)*14400){for(const [line,value] of Object.entries({Open:four.open,High:four.high,Low:four.low,Close:four.close,Mid:(four.high+four.low)/2}))if(Number.isFinite(value))levels.push({tf:'4H',line:'Previous '+line,value});}
 const start=Math.floor(r.time/14400)*14400;
 const current=(data['5m']||[]).filter(x=>x.time>=start&&x.time+300<=r.time).sort((a,b)=>a.time-b.time);
 if(current.length&&current.length===(r.time-start)/300&&current.every((x,i)=>x.time===start+i*300&&['open','high','low','close'].every(k=>Number.isFinite(x[k])))){
 const high=Math.max(...current.map(x=>x.high)),low=Math.min(...current.map(x=>x.low));
 for(const [line,value] of Object.entries({Open:current[0].open,High:high,Low:low,Close:current.at(-1).close,Mid:(high+low)/2}))levels.push({tf:'4H',line:'Current '+line,value});
 }
 const E=require('./engine'), A=require('./stage41.cjs'), S=require('./stage1.cjs'), metrics=[];
 for(const [tf,step] of Object.entries({'1m':60,...E.frames})){
 const rows=(data[tf]||[]).filter(x=>x.time+step<=r.time);
 if(rows.length<249||rows.at(-1).time+step!==Math.floor(r.time/step)*step||rows.some((x,i)=>i&&x.time-rows[i-1].time!==step))continue;
 try{const a=E.analyze(rows,tf,0),m=S.series(rows),v=k=>m[k]?.at(-1);
 const w=v('WMA12_close')-v('WMA144_close'),e=v('EMA50_close')-v('EMA200_close');
 const d=A.indicators(rows,step);
 metrics.push({tf,trend:w>0&&e>0?'BULLISH':w<0&&e<0?'BEARISH':'MIXED',rsi:a.rsi,adx:a.adx,plusDI:d?.plusDI,minusDI:d?.minusDI,volumeRatio:a.volumeMA>0?a.volume/a.volumeMA:null});
 }catch(e){console.warn('Chart metrics unavailable',tf,e.message);}
 }
 return {market:r.market,end:r.time,metrics,sessionORB:require('./v6-session-orb.cjs').sessions(data['5m']||[],r.time),frames:tfs.map(tf=>({tf,...R.frame(data[tf]||[],tf,r.time)})),levels};
}
function details(chart,events=''){
 const p=(chart.frames.find(f=>f.tf==='5m')||chart.frames[0]).rows.at(-1).close;
 const fmt=l=>l.tf+' '+l.line.replace(/_high$/,' H').replace(/_close$/,' C').replace(/_low$/,' L')+' '+l.value.toFixed(2);
 const ranked=(side)=>chart.levels.filter(l=>side==='R'?l.value>p:l.value<p).sort((a,b)=>side==='R'?a.value-b.value:b.value-a.value).slice(0,5).map((l,i)=>(side==='R'?'🔴 ':'🔵 ')+side+(i+1)+' '+fmt(l));
 const out=['Completed reference: '+p.toFixed(2),new Date(chart.end*1000).toLocaleString('en-GB',{timeZone:'Asia/Kolkata'})+' IST','','① MTF MA CROSSOVER ALERT',events||'No event details supplied','MTF MA alignment: '+(chart.metrics||[]).map(m=>(m.trend==='BULLISH'?'🔵':m.trend==='BEARISH'?'🔴':'🟠')+' '+m.tf).join(' | '),'','② MTF SUPPORT & RESISTANCE','🔴 RESISTANCE',...ranked('R'),'🔵 SUPPORT',...ranked('S'),'','③ ADDITIONAL LEVELS'];
 const val=(tf,line)=>{const x=chart.levels.find(l=>l.tf===tf&&l.line===line);return Number.isFinite(x?.value)?x.value.toFixed(2):'N/A';};
 out.push('📊 CPR | P / BC / TC');
 for(const [tf,label] of [['CPR-D','DAY'],['CPR-W','WEEK'],['CPR-M','MONTH'],['CPR-Y','YEAR']])out.push(label+' | P '+(val(tf,'P')==='N/A'?val(tf,'PP'):val(tf,'P'))+' | BC '+val(tf,'BC')+' | TC '+val(tf,'TC'));
 out.push('','🎯 ORB | 🔴 H / 🔵 L / 🟠 M');
 for(const [n,label] of [[5,'5m'],[15,'15m'],[60,'1h'],[240,'4h']])out.push(label+' | H '+val('ORB','ORB'+n+'-H')+' | L '+val('ORB','ORB'+n+'-L')+' | M '+val('ORB','ORB'+n+'-M'));
 if(chart.sessionORB){for(const [key,label] of [['previous','PREVIOUS'],['current','CURRENT']]){const q=chart.sessionORB[key];out.push('','4H SESSION '+q.session+' | '+label+' ORB');for(const [n,range] of Object.entries(q.ranges))out.push(n+'m | '+(range.status==='READY'?'H '+range.H.toFixed(2)+' | L '+range.L.toFixed(2)+' | M '+range.M.toFixed(2):range.status));}}
 out.push('','🕓 4H OHLC + MID','Level | Previous → Current');
 for(const [k,label] of [['Open','⚪ O'],['High','🔴 H'],['Low','🔵 L'],['Close','⚪ C'],['Mid','🟠 M']])out.push(label+' | '+val('4H','Previous '+k)+' → '+val('4H','Current '+k));
 const n=x=>Number.isFinite(x)?x.toFixed(1):'N/A';
 out.push('','④ MTF TREND / RSI / ADX / DMI / VOL');
 for(const m of chart.metrics||[])out.push((m.trend==='BULLISH'?'🔵 ':m.trend==='BEARISH'?'🔴 ':'🟠 ')+m.tf+' '+m.trend+' | RSI '+n(m.rsi)+' ADX '+n(m.adx)+' DI+ '+n(m.plusDI)+' DI- '+n(m.minusDI)+' VOL '+n(m.volumeRatio)+'x');
 return out.join('\n');
}
function png(chart){
 const svg=R.svg(chart.frames,chart.market,chart.end,chart.levels);
 const p=spawnSync('rsvg-convert',['--format=png'],{input:svg,maxBuffer:16*1024*1024,timeout:15000});
 if(p.error||p.status!==0||!p.stdout||p.stdout.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('PNG conversion unavailable');
 if(p.stdout.length>10*1024*1024)throw Error('PNG too large');
 return p.stdout;
}
function photo(chart){
 const original=png(chart);
 let best={bytes:original,type:'image/png',name:'v6-chart.png'};
 for(const [size,sampling,quality] of [['1600x2600>','4:4:4','76'],['1600x2600>','4:2:0','76'],['1600x2600>','4:2:0','68'],['1500x2450>','4:2:0','64']]){
 const p=spawnSync('convert',['png:-','-background','white','-alpha','remove','-resize',size,'-strip','-sampling-factor',sampling,'-quality',quality,'jpeg:-'],{input:original,maxBuffer:16*1024*1024,timeout:15000});
 if(!p.error&&p.status===0&&p.stdout?.length>3&&p.stdout[0]===255&&p.stdout[1]===216&&p.stdout.length<best.bytes.length)best={bytes:p.stdout,type:'image/jpeg',name:'v6-chart.jpg'};
 if(best.bytes.length<=500*1024)break;
 }
 console.log('Chart photo bytes:',best.bytes.length,'original:',original.length);
 return best;
}
function pageParts(j){
 const compact=(j.members||[]).map(m=>{const a=String(m.body).split('\n');const x=/^(\S+) (MA CROSS|PRICE CROSS) (.+) [↑↓]$/.exec(a[0]);const y=/^Level (\S+) \| (.+)$/.exec(a[1]||'');return x&&y?(m.side==='LONG'?'🔵 ':'🔴 ')+x[1]+' '+x[3]+' '+m.side+' | '+y[1]+' | '+y[2]:a.join('\n');});
 const events=[(j.oneStatus||'').replace('1m EMA200:','1m EMA200 alignment:'),...(compact.length?compact.filter(x=>x!==j.oneStatus):[j.body||''])].join('\n').replace(/_high/g,' H').replace(/_close/g,' C').replace(/_low/g,' L').replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g,x=>new Date(x).toLocaleString('en-GB',{timeZone:'Asia/Kolkata'})+' IST');
 const raw=details(j.chart,events).replace(/&amp;/g,'&');
 const sections=raw.split(/\n\n(?=[②③④])/);
 const parts=[(sections[0]||'').replace(/^[\s\S]*?(?=① MTF MA CROSSOVER ALERT)/,'').replace(/&amp;/g,'&'),(sections[1]||'').replace(/&amp;/g,'&')+'\n\n'+(sections[2]||''),sections[3]||''];
 const stamp=new Date(j.chart.end*1000).toLocaleString('en-GB',{timeZone:'Asia/Kolkata'})+' IST';
 for(const section of j.extraAlertSections||[]){if(section.enabled!==false&&typeof section.title==='string'&&typeof section.text==='string'&&section.text.trim())parts.push(section.title+'\n'+section.text);}
 return {stamp,parts};
}
async function send(j,text,fetcher=fetch,persist=()=>{}){
 const token=process.env.TELEGRAM_BOT_TOKEN,chat=process.env.TELEGRAM_CHAT_ID;
 const base='https://api.telegram.org/bot'+token;
 const pure=j.id.includes(':WMA15:');
 const mode=pure?'text':(j.chartMode ||= JSON.parse(fs.readFileSync('v6-chart-settings.json','utf8')).alertFormat||'both');
 const progress=j.chartProgress ||= {};
 if(!pure&&j.chart&&j.chart.end===Number(j.id.split(':').at(-1))&&j.chart.market===j.id.split(':')[0]){const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');const events=[j.title,j.oneStatus||'',String(j.body||'').split(/MTF RESISTANCE|MTF SUPPORT/i)[0]].join('\n').replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g,x=>new Date(x).toLocaleString('en-GB',{timeZone:'Asia/Kolkata'})+' IST').replace(/_high/g,' H').replace(/_close/g,' C').replace(/_low/g,' L');text=esc(details(j.chart,events.slice(0,900)).slice(0,3700));}
 let image;
 if(mode!=='text'&&!progress.photo&&!progress.fallback&&j.chart&&j.chart.market===j.id.split(':')[0]&&j.chart.end===Number(j.id.split(':').at(-1))&&!j.id.includes(':WMA15:')){
  try{image=photo(j.chart);}catch(e){console.warn('Chart unavailable; text fallback');}
 }
 if(!pure&&mode==='both'&&j.chart&&j.chart.end===Number(j.id.split(':').at(-1))&&j.chart.market===j.id.split(':')[0]&&!j.alertPagePlan){const p=pageParts(j);j.alertPagePlan={stamp:p.stamp,offset:image||progress.photo?1:0,pages:p.parts.flatMap(t=>{const pages=[];let current='';for(const line of t.split('\n')){const chunks=Array.from(line);const rows=chunks.length>1700?Array.from({length:Math.ceil(chunks.length/1700)},(_,i)=>chunks.slice(i*1700,(i+1)*1700).join('')):[line];for(const row of rows){if(current&&Array.from(current+'\n'+row).length>1700){pages.push(current);current='';}current=current?current+'\n'+row:row;}}if(current||!pages.length)pages.push(current);return pages;})};persist();}
 const reference=j.chart?.frames?.find(f=>f.tf==='5m')?.rows?.at(-1)?.close;
 const marketHeader=j.id.split(':')[0]+' | COMBINED ALERT\n💰 5m COMPLETED PRICE: '+(Number.isFinite(reference)?reference.toFixed(2):'N/A')+' USD\n';
 if(image){
  const f=new FormData();f.append('chat_id',chat);f.append('photo',new Blob([image.bytes],{type:image.type}),image.name);f.append('caption',((j.alertPagePlan?'PAGE 1/'+(j.alertPagePlan.pages.length+1)+'\n':'') +marketHeader+new Date(j.chart.end*1000).toLocaleString('en-GB',{timeZone:'Asia/Kolkata'})+' IST\n🟠 ENTRY: WAIT\n'+j.title+'\nID: '+j.id+(mode==='caption'?'\n'+j.body:'')).slice(0,950));
  const response=await fetcher(base+'/sendPhoto',{method:'POST',body:f,signal:AbortSignal.timeout(20000)});
  const result=await response.json();
  if(response.ok&&result.ok){progress.photo=true;persist();}else{
  const status=response.ok?result.error_code:response.status;
  if(![400,413].includes(status)){const e=Error('Telegram photo delivery failed');e.statusCode=status;e.retryAfter=result.parameters?.retry_after;throw e;}
 progress.fallback=true;if(j.alertPagePlan)j.alertPagePlan.offset=0;persist();}
 }
 if(progress.photo&&(mode==='caption'||mode==='chart'))return;
 if(progress.text)return;
 const header='🟠 ENTRY: WAIT\nID: '+j.id+'\n';
 const validChart=!pure&&j.chart&&j.chart.end===Number(j.id.split(':').at(-1))&&j.chart.market===j.id.split(':')[0];
 if(validChart&&mode==='both'){
 const plan=j.alertPagePlan;
 for(let i=0;i<plan.pages.length;i++){
 const key='page'+i;if(progress[key])continue;
 const page=plan.pages[i];
 const response=await fetcher(base+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chat,text:'PAGE '+(i+1+plan.offset)+'/'+(plan.pages.length+plan.offset)+'\n'+marketHeader+header+plan.stamp+'\n'+page}),signal:AbortSignal.timeout(20000)});
 const result=await response.json();if(!response.ok||!result.ok){const e=Error('Telegram delivery failed');e.statusCode=response.ok?result.error_code:response.status;e.retryAfter=result.parameters?.retry_after;throw e;}progress[key]=true;progress['part'+i]=true;persist();
 }
 }else{
 const response=await fetcher(base+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chat,text:pure?text:('<b>ENTRY: WAIT</b>\nID: '+j.id+'\n'+text),parse_mode:'HTML'}),signal:AbortSignal.timeout(20000)});
 const result=await response.json();if(!response.ok||!result.ok){const e=Error('Telegram delivery failed');e.statusCode=response.ok?result.error_code:response.status;e.retryAfter=result.parameters?.retry_after;throw e;}
 }
 progress.text=true;persist();
}
module.exports={capture,png,photo,send,details};
