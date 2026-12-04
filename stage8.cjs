'use strict';
const fs=require('node:fs'), E=require('./engine'), H=require('./stage31-history.cjs'), F=require('./stage54.cjs'), T=require('./stage53.cjs'), C=require('./stage62.cjs');
const S=require('./stage1.cjs');
const file='stage8-state.json';
const allowed=['WMA12','WMA144','EMA21','EMA50','EMA200','VWAP'];
function settings(){const c=F.defaults();for(const [k,v] of Object.entries(c.indicators)){v.chart=v.alert=allowed.includes(k);}if(fs.existsSync('stage8-config.json')){const x=F.validate(JSON.parse(fs.readFileSync('stage8-config.json','utf8')));for(const k of Object.keys(c.indicators)){c.indicators[k].chart=x.indicators[k].chart;c.indicators[k].alert=x.indicators[k].alert;}c.lines=x.lines;c.mtf=x.mtf||{};}return c;}
function on(c,tf,line,kind='alert'){const key=line.split('_')[0];return c.indicators[key]?.enabled && c.indicators[key]?.[kind==='sr'?'alert':kind] && c.mtf?.[tf]?.[line]?.[kind]!==false;}
function filterAlerts(r,c){return r.alerts.filter(e=>c.indicators[e.key]?.alert && (e.line||e.key).split('/').every(k=>!allowed.includes(k.split('_')[0])||on(c,e.tf,k.includes('_')||k==='VWAP'?k:k+'_close')));}
function mtf(data,end,price,c){const levels=[],events=[];for(const [tf,step] of Object.entries(E.frames)){const rows=data[tf].filter(x=>x.time+step<=end);const scan=S.scan(rows,tf,end+5);for(const [line,value] of Object.entries(scan.levels)){if(!Number.isFinite(value)||!on(c,tf,line,'sr'))continue;levels.push({tf,line,value,distance:Math.abs(value-price),side:value>price?'RESISTANCE':value<price?'SUPPORT':'AT'});}if(scan.time>end-300)for(const e of scan.events){const key=e.line.split('_')[0].split('/')[0];if(filterAlerts({alerts:[{...e,key}]},c).length)events.push({...e,key,side:e.side==='ABOVE'?'LONG':'SHORT'});}}levels.sort((a,b)=>a.distance-b.distance);return {levels,events};}

function chartFrames(data,end){return Object.fromEntries(Object.entries(E.frames).map(([tf,step])=>{const rows=data[tf].filter(x=>x.time+step<=end),series=S.series(rows);let day=-1,pv=0,vol=0;series.VWAP=rows.map(r=>{const d=Math.floor(r.time/86400);if(d!==day){day=d;pv=vol=0;}pv+=(r.high+r.low+r.close)/3*r.volume;vol+=r.volume;return step<86400&&vol>0?pv/vol:null;});return [tf,{rows:rows.slice(-100),series:Object.fromEntries(Object.entries(series).map(([k,v])=>[k,v.slice(-100)]))}];}));}
function trendSummary(charts,c,levels,price){const frames={};for(const [tf,d] of Object.entries(charts)){const close=d.rows.at(-1)?.close,values={};let up=0,down=0;for(const [k,a] of Object.entries(d.series)){const v=a.at(-1);if(!on(c,tf,k)||!Number.isFinite(v)||!Number.isFinite(close))continue;values[k]=v;if(close>v)up++;if(close<v)down++;}const w=values.WMA12_close;frames[tf]={close,values,trend:up>down?'POSITIVE':down>up?'NEGATIVE':'NEUTRAL',primary:Number.isFinite(w)?close>w?'POSITIVE':close<w?'NEGATIVE':'NEUTRAL':'NEUTRAL'};}const all=Object.values(frames),up=all.filter(x=>x.trend==='POSITIVE').length,down=all.filter(x=>x.trend==='NEGATIVE').length;const a=frames['5m'].primary,b=frames['15m'].primary;const bias=a===b&&a==='POSITIVE'?'LONG WATCH':a===b&&a==='NEGATIVE'?'SHORT WATCH':'WAIT';const near=levels.filter(x=>['5m','15m'].includes(x.tf));return {frames,up,down,neutral:all.length-up-down,overall:up>down?'BULLISH':down>up?'BEARISH':'MIXED',bias,breakout:near.find(x=>x.value>price)||null,breakdown:near.find(x=>x.value<price)||null};}
function trendText(t){if(!t)return [];const fmt=x=>x?x.tf+' '+x.line.replace(/_/g,' ').toUpperCase()+' '+x.value.toFixed(2):'Unavailable';return ['Overall '+t.overall+' | '+t.up+'/'+Object.keys(t.frames).length+' bullish, '+t.down+' bearish, '+t.neutral+' neutral',Object.entries(t.frames).map(([k,v])=>k+' '+v.trend).join(' | '),t.bias+' (5m/15m WMA12 close)', 'Next breakout: '+fmt(t.breakout),'Next breakdown: '+fmt(t.breakdown),...['5m','15m'].map(tf=>tf+' MA: '+Object.entries(t.frames[tf].values).map(([k,v])=>k+' '+v.toFixed(2)).join(' | '))];}
function save(db){fs.writeFileSync(file+'.tmp',JSON.stringify(db));fs.renameSync(file+'.tmp',file);}
function message(r){
 const t=r.trendSummary, p=r.price, f=x=>Number.isFinite(x)?x.toFixed(2):'—', lines=[`${r.market} | ${new Date(r.time*1000).toLocaleString('en-GB',{timeZone:'Asia/Kolkata',hour12:true})} IST`, `💰 CMP: ${f(p)}`,`SIGNAL: ${r.signal}`];
 if(!t)return lines.join('\n');
 const dot=x=>x==='POSITIVE'?'🟢':x==='NEGATIVE'?'🔴':'⚪';
 const w=t.frames['5m']?.values||{}, dir=p>w.WMA12_close?'LONG':p<w.WMA12_close?'SHORT':'WAIT';
 const zones=[], singles=[]; const frames=Object.entries(t.frames);
 for(const [tf,d] of frames){const v=d.values;for(const ma of ['WMA12','WMA144','EMA50','EMA200']){const h=v[ma+'_high'],l=v[ma+'_low'];if(!Number.isFinite(h)||!Number.isFinite(l)||h<l)continue;zones.push({name:tf+' '+ma,tf,h,l,side:p<l?'R':p>h?'S':'I',dist:p<l?l-p:p>h?p-h:0});}for(const k of ['EMA21_close','VWAP'])if(Number.isFinite(v[k])){const x=v[k];singles.push({name:tf+' '+k.split('_')[0],h:x,l:x,side:p<x?'R':p>x?'S':'I',dist:Math.abs(p-x),single:true});}}
 const all=[...zones,...singles].sort((a,b)=>a.dist-b.dist), fmt=z=>`${z.name}: ${z.single?f(z.l):z.side==='S'?f(z.h)+'→'+f(z.l):f(z.l)+'→'+f(z.h)} (${f(z.dist)}pt)`;
 lines.push(`${t.overall} | ${t.up}🟢 ${t.down}🔴 ${t.neutral}⚪`, `5m ${dir} WATCH | 5m/15m: ${t.bias}`, '📊 TF TREND');
 for(let i=0;i<frames.length;i+=3)lines.push(frames.slice(i,i+3).map(([tf,d])=>dot(d.trend)+' '+tf).join('  '));
 lines.push('📍 5m WMA12', ['high','close','low'].map(k=>{const x=w['WMA12_'+k];return `${Number.isFinite(x)?dot(p>x?'POSITIVE':p<x?'NEGATIVE':'NEUTRAL'):'⚪'} ${k[0].toUpperCase()}: ${f(x)}`;}).join(' | '));
 const inside=zones.filter(z=>z.side==='I').sort((a,b)=>dir==='SHORT'?b.l-a.l:a.h-b.h);
 const obstacle=[...inside,...all.filter(z=>z.side===(dir==='LONG'?'R':'S'))].sort((a,b)=>Math.abs((dir==='LONG'?(a.side==='I'?a.h:a.l):(a.side==='I'?a.l:a.h))-p)-Math.abs((dir==='LONG'?(b.side==='I'?b.h:b.l):(b.side==='I'?b.l:b.h))-p))[0];
 if(dir!=='WAIT'&&obstacle){lines.push('⚠️ SMART ADVICE',`${obstacle.name} ${obstacle.side==='I'?'INSIDE ZONE': 'NEXT OBSTACLE'}: ${f(obstacle.l)}→${f(obstacle.h)}`,dir==='LONG'?`Watch close above ${f(obstacle.h)} or pullback to support + bullish reconfirmation.`:`Watch close below ${f(obstacle.l)} or bounce to resistance + bearish reconfirmation.`);}
 for(const [side,title] of [['R','🔴 RESISTANCE L→H'],['S','🟢 SUPPORT H→L'],['I','🟡 INSIDE ZONES']]){const list=(side==='I'?inside:all.filter(z=>z.side===side)).slice(0,3);lines.push(title,...(list.length?list.map(fmt):['None available']));}
 const major=inside.filter(z=>E.frames[z.tf]>=3600).sort((a,b)=>E.frames[a.tf]-E.frames[b.tf]); if(major.length)lines.push('⚠️ HTF INSIDE',...major.filter((z,i)=>major.findIndex(q=>q.tf===z.tf)===i).map(fmt));
 const level=x=>x?`${x.tf} ${x.line.replace('_',' ')} ${f(x.value)}`:'—';
 lines.push('🎯 NEXT LEVELS',`⬆ ${level(t.breakout)}`,`⬇ ${level(t.breakdown)}`);
 if(r.alerts.length)lines.push('⚡ CROSSOVERS',...r.alerts.map(e=>`${e.side==='LONG'?'🟢':'🔴'} ${e.tf} ${e.line||e.key} ${e.type}`));
 if(r.plan&&['BUY','SELL'].includes(r.signal))lines.push(`${r.side} candidate SL ${f(r.plan.stop)} | ${r.plan.targets.map(x=>x.name+' '+f(x.price)).join(' / ')}`);
 lines.push(`Blocked: ${r.blocked.length} | ${r.signal}`);
 // Keep essential advice and status within existing outbox limit; trim whole lines only.
 const tail=lines.pop();let out='';for(const line of lines){if(out.length+line.length+tail.length+2>3000)break;out+=(out?'\n':'')+line;}return out+'\n'+tail;
}
function notification(old,r,pos,events){
 const prior=old.notice, t=r.trendSummary, w=t?.frames?.['5m']?.values||{}, price=r.price;
 const dir=price>w.WMA12_close?'LONG':price<w.WMA12_close?'SHORT':'WAIT';
 const band=price>w.WMA12_high?'ABOVE':price<w.WMA12_low?'BELOW':'INSIDE';
 const entry=events.some(e=>/^PAPER (LONG|SHORT) /.test(e)), closed=!!old.position&&!pos;
 const fresh=!prior||entry||closed;
 const state={ref:fresh?(pos?.entry??price):prior.ref,hit:fresh?[]:[...(prior.hit||[])],dir,band,overall:t?.overall,bias:t?.bias};
 if(!Number.isFinite(state.ref)||state.ref<=0){state.ref=price;state.hit=[];}
 const change=(price/state.ref-1)*100, moves=[];
 for(const k of [1,2,3,4,5])for(const sign of [1,-1]){const key=sign*k;if(sign*change>=k-1e-9&&!state.hit.includes(key)){state.hit.push(key);moves.push((key>0?'+':'')+key+'%');}}
 const notes=[];if(moves.length)notes.push('MARKET MOVE '+moves.join(', ')+' | Ref '+state.ref.toFixed(2)+' | '+change.toFixed(2)+'%');
 if(prior&&!fresh){if(band!==prior.band&&band!=='INSIDE')notes.push('5m WMA12 '+(band==='ABOVE'?'HIGH BREAKOUT':'LOW BREAKDOWN'));if(!pos&&(dir!==prior.dir||state.bias!==prior.bias||state.overall!==prior.overall))notes.push('PLAN CHANGED '+prior.dir+' → '+dir+' | '+state.bias+' | '+state.overall);}
 const lifecycle=events.filter(e=>e.startsWith('PAPER')||(!pos&&['PENDING','CANCELLED'].includes(e)));
 const base=`${r.market} | CMP ${price.toFixed(2)} | ${dir} WATCH | ${r.signal}`;
 let body=null;if(entry||!prior)body=message(r);else if(lifecycle.length||notes.length)body=[base,...lifecycle,...notes, ...(pos?[`Entry ${pos.entry} | SL ${pos.stop} | ${pos.targets.map((x,i)=>'T'+(i+1)+' '+x.price).join(' / ')}`]:[])].join('\n');
 if(body&&entry&&pos)body=[base,`Entry ${pos.entry} | SL ${pos.stop} | ${pos.targets.map((x,i)=>'T'+(i+1)+' '+x.price).join(' / ')}`,body].join('\n');
 return {state,body,title:notes.join(' / ')||'SETUP WATCH'};
}
const hclLabels={};
for(const ma of ['WMA12','WMA144','EMA50','EMA200'])for(const field of ['high','close','low'])hclLabels[ma+'_'+field]={LONG:field==='high'?'STRONG BULLISH':field==='low'?'EARLY BULLISH':'BULLISH',SHORT:field==='low'?'STRONG BEARISH':field==='high'?'EARLY BEARISH':'BEARISH'};
for(const line of ['EMA21_close','VWAP'])hclLabels[line]={LONG:'BULLISH',SHORT:'BEARISH'};
function hclJobs(r,c,prefs=null){
 if(!r.complete||!c||c.time+300!==r.time||!Number.isFinite(c.close))return [];
 return (r.mtfCrossEvents||[]).filter(e=>pairEnabled(e.tf+'~'+e.line,prefs)).map(e=>({id:r.market+':HCL:'+e.tf+'~'+e.line+':'+e.side+':'+r.time,title:'V6 | '+r.market+' | '+e.tf+' | '+e.side+' WATCH',body:[e.line+' CROSS','Close '+c.close.toFixed(2)+' | WMA '+e.level.toFixed(2),new Date(r.time*1000).toLocaleString('en-GB',{timeZone:'Asia/Kolkata',hour12:true})+' IST','Indicator events only | WAIT'].join('\n'),oneStatus:oneText(r.oneTrend),context:mtfAlertContext(r),telegram:false,mobile:false}));
}
function processScan(db,r,c,prefs=null){if(!r.complete)return false;const old=db.markets[r.market]||{};if(old.time>=r.time)return false;const p=T.advance(old.pending,r,c);let pos=old.position||null,events=[];if(pos){const d=pos.side==='LONG'?1:-1;if(d*((d>0?c.low:c.high)-pos.stop)<=0){events.push('PAPER EXIT STOP');pos=null;}else{for(let i=0;i<3;i++)if(!pos.hit.includes(i)&&d*((d>0?c.high:c.low)-pos.targets[i].price)>=0){pos.hit.push(i);events.push('PAPER T'+(i+1));}if(pos.hit.includes(2))pos=null;else if(r.signal===(d>0?'SELL':'BUY')){events.push('PAPER EXIT REVERSE');pos=null;}}}else if(['FRESH_CANDIDATE','RECONFIRMED'].includes(p.status)&&r.plan?.targets.length===3){pos={side:r.side,entry:r.price,stop:r.plan.stop,targets:r.plan.targets,hit:[]};events.push('PAPER '+r.side+' '+p.status);}if(p.status==='PENDING'||p.status==='CANCELLED')events.push(p.status);const n=notification(old,r,pos,events);db.markets[r.market]={time:r.time,pending:p.state,position:pos,notice:n.state,oneTrend:r.oneTrend};for(const j of hclJobs(r,c,prefs)){if(!db.outbox.some(x=>x.id===j.id))db.outbox.push(j);}return true;}
async function deliver(db,prefs=null){
 const wp=require('web-push'), now=Math.floor(Date.now()/1000);
 // V6_COMBINED_V1: group only untouched jobs; preserve in-flight deliveries.
 const groups=new Map(), keep=[];
 for(const j of db.outbox){
  const m=/^(BTCUSD|ETHUSD):HCL:([^:]+):(LONG|SHORT):(\d+)$/.exec(j.id);
  if(!m||j.telegram||j.mobile||Object.keys(j.delivery||{}).length){keep.push(j);continue;}
  if(!pairEnabled(m[2],prefs))continue;
  const k=m[1]+':'+m[4];if(!groups.has(k))groups.set(k,[]);groups.get(k).push({j,m});
 }
 for(const rows of groups.values()){
  const [,market,,,time]=rows[0].m;
  const sides=new Set(rows.map(x=>x.m[3]));
  const direction=sides.size!==1?'MIXED WATCH':sides.has('LONG')?'LONG WATCH':'SHORT WATCH';
  const body=rows.map(({j,m})=>m[2]+' | '+m[3]+'\n'+j.body).join('\n\n');
  keep.push({id:market+':COMBINED:'+time,title:'V6 | '+market+' | 5m | '+direction,body:body+'\nIndicator events only | ENTRY: WAIT',members:rows.map(x=>({line:x.m[2],body:x.j.body,side:x.m[3]})),oneStatus:rows[0].j.oneStatus,context:rows[0].j.context,telegram:false,mobile:false});
 }
 db.outbox=keep;save(db);
 for(const j of db.outbox){
  const combined=/^(BTCUSD|ETHUSD):COMBINED:\d+$/.test(j.id)&&Array.isArray(j.members);
  if(!combined&&!validPairJob(j.id)&&!/^(BTCUSD|ETHUSD):HCL:(?:(?:WMA12|WMA144|EMA50|EMA200)_(?:high|close|low)|EMA21_close|VWAP):(LONG|SHORT):\d+$/.test(j.id)){for(const ch of ['telegram','mobile'])if(!j[ch]){j.delivery ||= {};j.delivery[ch] ||= {};j.delivery[ch].terminal='FILTERED_LEGACY';}continue;}
  j.delivery ||= {};
  const created=Number(j.id.split(':').at(-1));
  for(const ch of ['telegram','mobile']){
   if(j[ch])continue;
   const d=j.delivery[ch] ||= {attempts:0};
   if(d.terminal)continue;
   if(prefs&&(!prefs[ch]||(combined?!j.members.some(x=>pairEnabled(x.line,prefs)):!pairEnabled(j.id.split(':')[2],prefs)))){d.terminal='DISABLED';save(db);continue;}
   if(combined&&prefs)(function(j,prefs){const active=j.members.filter(x=>pairEnabled(x.line,prefs));const sides=new Set(active.map(x=>x.side));j.title='V6 | '+j.id.split(':')[0]+' | 5m | '+(sides.size===1?(sides.has('LONG')?'LONG WATCH':'SHORT WATCH'):'MIXED WATCH');j.members=active;j.body=active.map(x=>x.line+' | '+x.side+'\n'+x.body).join('\n\n')+'\nIndicator events only | ENTRY: WAIT';})(j,prefs);
   if(!Number.isFinite(created)||now-created>900){d.terminal='EXPIRED';save(db);continue;}
   if(d.attempts>=3){d.terminal='RETRY_LIMIT';save(db);continue;}
   if(d.nextAt>now)continue;
   d.attempts++;
   try{
    if(ch==='telegram'){
     const r=await fetch('https://api.telegram.org/bot'+process.env.TELEGRAM_BOT_TOKEN+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:process.env.TELEGRAM_CHAT_ID,text:telegramText(j),parse_mode:'HTML'}),signal:AbortSignal.timeout(20000)});
     const result=await r.json();if(!r.ok||!result.ok){const e=Error('Telegram delivery failed');e.statusCode=r.ok?result.error_code:r.status;e.retryAfter=result.parameters?.retry_after;throw e;}
    }else{
     wp.setVapidDetails('https://asstrades-ship-it.github.io/btc-ema-pro-v6/',process.env.VAPID_PUBLIC_KEY,process.env.VAPID_PRIVATE_KEY);
     await wp.sendNotification(JSON.parse(process.env.WEB_PUSH_SUBSCRIPTION),JSON.stringify({title:j.title,body:((j.oneStatus?j.oneStatus+'\n':'')+j.body).slice(0,1500),url:'https://asstrades-ship-it.github.io/btc-ema-pro-v6/stage8-chart.html?v=847'}),{TTL:300,timeout:20000});
    }
    j[ch]=true;console.log(j.id,ch,'SUCCESS');
   }catch(e){
    const status=Number(e.statusCode)||0;
    if(status>=400&&status<500&&status!==408&&status!==429)d.terminal='HTTP_'+status;
    else if(d.attempts>=3)d.terminal='RETRY_LIMIT';
    else d.nextAt=now+Math.max(300,Number(e.retryAfter)||0);
    console.error(j.id,ch,'FAILED',status?'HTTP '+status:'',d.terminal||'RETRY_PENDING');
    if(ch!=='mobile' || ![404,410].includes(Number(status))) process.exitCode=1;
   }
   save(db);
  }
 }
 db.outbox=db.outbox.filter(j=>!['telegram','mobile'].every(ch=>j[ch]||j.delivery?.[ch]?.terminal));save(db);
}
async function loadLivePrefs(){const token=process.env.V6_SCANNER_TOKEN;if(!token)throw Error('Missing V6_SCANNER_TOKEN');const r=await fetch('https://sri-matsya-trades-v6.srimatsyatrades.workers.dev/v6/live-alerts',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Live settings unavailable: '+r.status);const x=await r.json();if(!x.lines||!Object.keys(hclLabels).every(k=>typeof x.lines[k]==='boolean')||typeof x.telegram!=='boolean'||typeof x.mobile!=='boolean')throw Error('Invalid live settings');return x;}
async function main(){const live=process.env.STAGE8_SEND==='true',db=live&&fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{markets:{},outbox:[]};const prefs=live?await loadLivePrefs():null;for(const market of ['BTCUSD','ETHUSD']){try{const now=Math.floor(Date.now()/1000),data={};for(const tf of Object.keys(E.frames))data[tf]=tf==='1d'?await H.dailyHistory(market,now):await E.candles(market,tf);const cfg=settings(), full=F.defaults();for(const v of Object.values(full.indicators))v.chart=true;const snap=C.snapshot(data,now,market,'5m',full),r=snap.result;const alertScan=T.scan(data,now,market,cfg);const m=mtf(data,r.time,r.price,cfg);r.maLevels=m.levels;r.alerts=[...m.events,...filterAlerts(alertScan,cfg).filter(e=>!allowed.includes(e.key)||e.key==='VWAP')];snap.config=cfg;snap.charts=chartFrames(data,r.time);snap.advancedHistory=Object.fromEntries(Object.entries(data).map(([tf,rows])=>[tf,rows.filter(x=>x.time+E.frames[tf]<=r.time).slice(-(tf==='1d'?732:500))]));r.trendSummary=trendSummary(snap.charts,cfg,m.levels,r.price);try{const one=await E.candles(market,'1m');snap.advancedHistory['1m']=one.filter(x=>x.time+60<=r.time).slice(-500);data['1m']=one;}catch(e){console.warn(market,'1m history unavailable',e.message);}r.oneTrend=oneTrend(data['1m'],r.time);const prior=db.markets[market]?.oneTrend;const oe=oneEvent(prior,r.oneTrend);r.mtfCrossEvents=collectMTF(data,r.time,db.markets[market]?.time,cfg);if(oe)r.mtfCrossEvents.push(oe);r.trendSummary.frames['1m']={trend:({BULLISH:'POSITIVE',BEARISH:'NEGATIVE',MIXED:'MIXED'}[r.oneTrend.status]||'UNAVAILABLE')};console.log(message(r));if(live){processScan(db,r,data['5m'].find(x=>x.time+300===r.time),prefs);save(db);fs.writeFileSync('stage8-'+market+'.json',JSON.stringify({...snap,paper:db.markets[market]}));}}catch(e){console.error(market,e.message);process.exitCode=1;}}if(live)await deliver(db,prefs);if(live){for(const market of ['SOLUSD','XRPUSD','XAUTUSD','SLVONUSD']){try{const now=Math.floor(Date.now()/1000),data={};for(const tf of [...Object.keys(E.frames),'1m']){try{data[tf]=tf==='1d'?await H.dailyHistory(market,now):await E.candles(market,tf);}catch(e){console.warn(market,tf,e.message);}}const last=data['5m']?.at(-1);if(!last)throw Error('Missing 5m candles');const time=last.time+300;const advancedHistory=Object.fromEntries(Object.entries(data).map(([tf,rows])=>[tf,rows.filter(x=>x.time+(tf==='1m'?60:E.frames[tf])<=time).slice(-(tf==='1d'?732:500))]));fs.writeFileSync('stage8-'+market+'.json',JSON.stringify({market,result:{time,price:last.close,signal:'WAIT'},advancedHistory}));console.log(market,'DATA ONLY SNAPSHOT SAVED');}catch(e){console.error(market,e.message);process.exitCode=1;}}}}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});module.exports={hclJobs,notification,processScan,message,settings,filterAlerts,mtf,on,chartFrames,trendSummary,trendText};

function telegramText(j){
 const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const mark=s=>/SHORT|CROSSUNDER|BEARISH/.test(s)?'🔴 ': /LONG|CROSSOVER|BULLISH/.test(s)?'🔵 ': /WAIT|WATCH/.test(s)?'🟠 ':'';
 const title=String(j.title).replace(/\*\*/g,'');let body=String(j.body);
 if(Array.isArray(j.members)&&j.members.length){const parsed=j.members.map(m=>{const a=String(m.body).split('\n');const x=/^Close (\S+) \| (?:EMA|WMA|VWAP) (\S+)$/.exec(a[1]||'');return x?{name:m.line.replace('~',' ').replace(/_/g,' ').toUpperCase(),pair:m.line.includes('/'),side:m.side,close:x[1],level:x[2],time:a[2]}:null;});if(parsed.every(Boolean)&&parsed.every(x=>x.close===parsed[0].close&&x.time===parsed[0].time)){body=[parsed[0].time,'Completed close: '+parsed[0].close,'',...crossSections(parsed),'','ENTRY: WAIT — indicator events only'].join('\n');}}
 if(j.oneStatus)body=j.oneStatus+'\n\n'+body; if(j.context){body+='\n\n'+j.context;}
 return '<b>'+mark(title)+esc(title)+'</b>\n'+body.slice(0,3400).split('\n').map(x=>esc(/^[🔵🔴🟠]/u.test(x)?x:mark(x)+x)).join('\n');
}

function mtfAlertContext(r){const a=(r.maLevels||[]).filter(x=>Number.isFinite(x.value)&&/^(WMA12|WMA144|EMA21|EMA50|EMA200|VWAP)(_|$)/.test(x.line));const fmt=x=>x.tf+' '+x.line.replace(/_/g,' ').toUpperCase()+' '+x.value.toFixed(2);const up=a.filter(x=>x.value>r.price).sort((a,b)=>a.value-b.value).slice(0,5),dn=a.filter(x=>x.value<r.price).sort((a,b)=>b.value-a.value).slice(0,5);const t=r.trendSummary?.frames||{},dots={POSITIVE:'🔵',NEGATIVE:'🔴',NEUTRAL:'⚪',MIXED:'🟠',UNAVAILABLE:'⚪'};return ['TF TREND',...['1m,3m,5m,15m,30m','1h,2h,4h,6h,1d'].map(g=>g.split(',').map(tf=>(dots[t[tf]?.trend]||'—')+' '+tf).join('  ')),'🔴 MTF RESISTANCE',...up.map(fmt),...(up.length?[]:['Unavailable']),'🔵 MTF SUPPORT',...dn.map(fmt),...(dn.length?[]:['Unavailable']),'Conditional outlook: above '+(up[0]?.value.toFixed(2)||'unavailable')+' watch resistance; below '+(dn[0]?.value.toFixed(2)||'unavailable')+' watch support.','Levels relative to completed close; not confirmed targets.'].join('\n');}


function pairList(){return ['WMA12_close/EMA21_close','WMA12_close/EMA50_close','WMA12_close/EMA200_close','WMA12_close/WMA144_close','EMA21_close/EMA50_close','EMA21_close/EMA200_close','EMA50_close/EMA200_close'];}
function pairEnabled(line,prefs){if(line.startsWith('1m~'))return line==='1m~EMA200_TREND';line=line.split('~').at(-1);return !prefs||(line.includes('/')?pairList().includes(line)&&line.split('/').every(k=>prefs.lines[k]===true):prefs.lines[line]===true);}
function validPairJob(id){const m=/^(BTCUSD|ETHUSD):HCL:([^:]+):(LONG|SHORT):[0-9]+$/.exec(id);return !!m&&(m[2]==='1m~EMA200_TREND'||pairList().includes(m[2])||(/^(1m|3m|5m|15m|30m|1h|2h|4h|6h|1d)~/.test(m[2])&&(pairList().includes(m[2].split('~')[1])||Object.hasOwn(hclLabels,m[2].split('~')[1]))));}
function maPairs(d,end,cfg){const rows=d?.rows||[],a=rows.at(-2),b=rows.at(-1);if(!a||!b||a.time+300!==b.time||b.time+300!==end)return [];return pairList().flatMap(line=>{const [x,y]=line.split('/');if(!on(cfg,'5m',x)||!on(cfg,'5m',y))return [];const u=d.series[x],v=d.series[y];if(!u||!v||![u.at(-2),v.at(-2),u.at(-1),v.at(-1)].every(Number.isFinite))return [];const prev=u.at(-2)-v.at(-2),cur=u.at(-1)-v.at(-1);const side=prev<=0&&cur>0?'LONG':prev>=0&&cur<0?'SHORT':null;return side?[{line,side,level:v.at(-1)}]:[];});}
function crossSections(parsed){const out=[];for(const x of parsed.filter(x=>x.name==='1M EMA200 TREND'))out.push((x.side==='LONG'?'🔵 1m TREND CHANGE: BULLISH':'🔴 1m TREND CHANGE: BEARISH'));parsed=parsed.filter(x=>x.name!=='1M EMA200 TREND');for(const [pair,label] of [[false,'PRICE CROSS'],[true,'MA CROSSOVER']])for(const side of ['LONG','SHORT']){const a=parsed.filter(x=>x.pair===pair&&x.side===side);if(!a.length)continue;const dot=side==='LONG'?'🔵':'🔴',arrow=side==='LONG'?'↑':'↓';out.push(dot+' '+label+' '+arrow+' — '+a.length,...a.map(x=>dot+' '+(pair?x.name.replace('/', ' '+arrow+' '):x.name+' '+arrow)+' '+Number(x.level).toFixed(2)));}return out;}


function oneTrend(rows,end,seriesFn=S.series){
 const unavailable={status:'UNAVAILABLE',time:null};
 const a=(rows||[]).filter(x=>x.time+60<=end).slice(-650);
 if(a.length<200||a.at(-1).time+60!==end||a.some((x,i)=>!Number.isFinite(x.close)||x.time%60!==0||(i&&x.time-a[i-1].time!==60)))return unavailable;
 const v=seriesFn(a),ref=v.EMA200_close?.at(-1),ma=['WMA12_close','WMA144_close','EMA21_close','EMA50_close'].map(k=>v[k]?.at(-1));
 if(![ref,...ma].every(Number.isFinite))return unavailable;
 return {status:ma.every(x=>x>ref)?'BULLISH':ma.every(x=>x<ref)?'BEARISH':'MIXED',time:end,level:ref};
}
function oneEvent(prev,cur){return prev&&['BULLISH','BEARISH','MIXED'].includes(prev.status)&&cur.time>prev.time&&['BULLISH','BEARISH'].includes(cur.status)&&prev.status!==cur.status?{tf:'1m',line:'EMA200_TREND',side:cur.status==='BULLISH'?'LONG':'SHORT',level:cur.level,time:cur.time}:null;}
function oneText(x){return 'LATEST 1m STATUS: '+({BULLISH:'🔵 BULLISH',BEARISH:'🔴 BEARISH',MIXED:'🟠 MIXED'}[x?.status]||'⚪ UNAVAILABLE')+(x?.time?' | '+new Date(x.time*1000).toLocaleTimeString('en-GB',{timeZone:'Asia/Kolkata',hour12:false})+' IST':'');}

function collectMTF(data,end,previous,cfg){
 if(!Number.isFinite(previous)||previous>=end||end-previous>900)return [];
 const out=new Map();
 for(const [tf,step] of Object.entries(E.frames)){
  const rows=(data[tf]||[]).filter(x=>x.time+step<=end).sort((a,b)=>a.time-b.time);
  if(rows.length<2)continue;
  const series=S.series(rows);let day=-1,pv=0,vol=0;series.VWAP=rows.map(r=>{const d=Math.floor(r.time/86400);if(d!==day){day=d;pv=vol=0;}pv+=(r.high+r.low+r.close)/3*r.volume;vol+=r.volume;return step<86400&&vol>0?pv/vol:null;});
  for(let i=1;i<rows.length;i++){
   const t=rows[i].time+step;if(t<=previous||t>end||rows[i].time%step!==0||rows[i].time-rows[i-1].time!==step)continue;
   for(const line of [...Object.keys(hclLabels),...pairList()]){
    const [x,y]=line.split('/');if(!on(cfg,tf,x)||(y&&!on(cfg,tf,y)))continue;
    const a=y?series[x]:rows.map(r=>r.close),b=y?series[y]:series[x];if(!a||!b||![a[i-1],a[i],b[i-1],b[i]].every(Number.isFinite))continue;
    const p=a[i-1]-b[i-1],q=a[i]-b[i];const side=p<=0&&q>0?'LONG':p>=0&&q<0?'SHORT':null;
    if(side)out.set(tf+'~'+line+'~'+side,{tf,line,side,level:b[i],time:t});
   }
  }
 }
 return [...out.values()];
}
