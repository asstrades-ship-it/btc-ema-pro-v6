'use strict';
const http=require('node:http');
const {prepare}=require('./v6-option-builder-integration.cjs');
const {risk}=require('./v6-option-risk-preview.cjs');
const {netPayoff}=require('./v6-option-net-payoff.cjs');
async function netPreview(result){try{const asset=result.legs[0].symbol.match(/BTC|ETH|XAUT/)[0];const m=await market(asset);const f=m.futures,now=Date.now()/1000;if(m.status!=='READY'||!f||!Number.isFinite(f.time)||f.time>now||now-f.time>30)throw Error('Fresh futures reference required');return netPayoff(result.legs,{entrySpot:f.mark});}catch(e){return {status:'WAIT_DATA',reason:e.message};}}
const fs=require('node:fs');
const path=require('node:path');
const {loadMarket}=require('./v6-option-market-feed.cjs');
const assets=['BTC','ETH','XAUT'],cache=new Map(),history=new Map(),pending=new Map();
async function market(asset){
 const now=Date.now()/1000,old=cache.get(asset);
 if(old&&now-old.time<5)return old.data;
 if(pending.has(asset))return pending.get(asset);
 const job=(async()=>{const h=(history.get(asset)||[]).filter(q=>q.time>=now-370);
 const data=await loadMarket(asset,{history:h});
 if(data.status==='READY'){const seen=new Set(h.map(q=>q.symbol+':'+q.time));for(const q of data.quotes){const k=q.symbol+':'+q.time;if(!seen.has(k)){h.push(q);seen.add(k);}}}
 history.set(asset,h.slice(-200000));cache.set(asset,{time:Date.now()/1000,data});return data;})();
 pending.set(asset,job);try{return await job;}finally{pending.delete(asset);}
}
function persistentSessions(file){
 const map=new Map();try{const rows=JSON.parse(fs.readFileSync(file,'utf8'));if(!Array.isArray(rows)||rows.length>50)throw Error('Invalid paper storage');for(const p of rows){if(!p||typeof p.id!=='string'||map.has(p.id)||p.researchOnly!==true||p.autoOrders!==false||!['RUNNING','PAUSED','CLOSED'].includes(p.status)||!Array.isArray(p.legs)||!Number.isFinite(p.capital)||p.capital<=0)throw Error('Invalid paper session');map.set(p.id,p);}}catch(e){if(e.code!=='ENOENT')throw e;}
 function commit(next){fs.mkdirSync(path.dirname(file),{recursive:true});const tmp=file+'.'+require('node:crypto').randomUUID()+'.tmp';try{fs.writeFileSync(tmp,JSON.stringify([...next.values()]),{flag:'wx',mode:0o600});fs.renameSync(tmp,file);}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}map.clear();for(const [k,v] of next)map.set(k,v);}
 return {get:id=>map.get(id),has:id=>map.has(id),values:()=>map.values(),set(id,p){const next=new Map(map);next.set(id,p);if(next.size>50)throw Error('Session limit');commit(next);},delete(id){const next=new Map(map);next.delete(id);commit(next);}};
}
function createServer(){const saved=require('./v6-option-saved-strategies.cjs').store(path.join(require('node:os').homedir(),'.sri-matsya-v6','saved-strategies.json'));const previews=new Map(),sessions=persistentSessions(path.join(require('node:os').homedir(),'.sri-matsya-v6','paper-sessions.json')),paper=require('./v6-option-paper-capital.cjs');let scanning=null;
 function scan(){if(scanning)return scanning;scanning=(async()=>{ const rows=await Promise.all([...sessions.values()].map(async p=>{
 if(p.status!=='RUNNING')return {...paper.snapshot(p),riskLimits:p.riskLimits??null,valuationStatus:p.status};
 try{const asset=p.legs[0].symbol.match(/BTC|ETH|XAUT/)[0],m=await market(asset),now=Date.now()/1000,f=m.futures;
 const fresh=q=>q&&Number.isFinite(q.time)&&q.time<=now&&now-q.time<=30&&Number.isFinite(q.mark)&&q.mark>=0;
 if(!fresh(f)||f.mark<=0)throw Error('Fresh futures mark required');
 const marks={};for(const l of p.legs){if(l.type==='perpetual')continue;if(l.expiry<=now)throw Error('Official settlement required');const q=m.quotes.find(x=>x.symbol===l.symbol);if(!fresh(q))throw Error('Missing fresh mark '+l.symbol);marks[l.id]=q.mark;}
 if(sessions.get(p.id)!==p||p.status!=='RUNNING')return {...paper.snapshot(sessions.get(p.id)??p),valuationStatus:'WAIT_DATA'};
 const next=paper.mark(p,{time:now,spot:f.mark,futuresMark:f.mark,marks,costs:0},{usedMargin:p.usedMargin});const movement=require('./v6-option-paper-movement.cjs').monitor(next,{spot:f.mark,quoteTime:f.time,marks:Object.fromEntries(m.quotes.map(q=>[q.symbol,q])),now});if(movement.status==='READY')next.paperMovement=movement.state;
 sessions.set(p.id,next);return {...paper.snapshot(next),riskLimits:next.riskLimits??null,advice:require('./v6-option-paper-advisor.cjs').review(next,paper.snapshot(next),{now,valuationTime:now,limits:next.riskLimits}),valuationStatus:'ESTIMATE',valuationTime:now,feeAssumption:'Recorded entry and adjustment charges only; excludes unrecorded exit fees and funding'};
 }catch(e){return {...paper.snapshot(p),riskLimits:p.riskLimits??null,advice:{status:'WAIT',reasons:['Fresh valuation unavailable']},net:null,equity:null,available:null,realizedGross:null,unrealizedGross:null,returnPercent:null,valuationStatus:'WAIT_DATA',reason:e.message};}
 }));
 if(process.env.V6_OPTIONS_TELEGRAM_TOKEN&&process.env.V6_OPTIONS_TELEGRAM_CHAT_ID){
 const notify=require('./v6-option-notification.cjs');let budget=5;
 for(const row of rows){if(row.valuationStatus!=='ESTIMATE'||budget<=0)continue;
 const p=sessions.get(row.id);if(!p||p.status!=='RUNNING')continue;
 const advice=row.advice;
 const adviceKey=JSON.stringify([advice?.status,advice?.reasons??[]]);
 if(advice?.status==='WAIT'){if(p.telegramAdviceKey){sessions.set(p.id,{...p,telegramAdviceKey:null});}}
 else if(['ADJUST','EXIT'].includes(advice?.status)&&p.telegramAdviceKey!==adviceKey&&budget>0){
 budget--;const message=['SRI MATSYA V6 OPTIONS | PAPER ONLY','Strategy: '+p.id,'Review: '+advice.status,...(advice.reasons??[]),'No automatic orders'].join('\n');
 const delivery=await notify.deliver(message);const current=sessions.get(p.id);
 if(delivery.status==='DELIVERED'&&current?.time===p.time&&current.status==='RUNNING')sessions.set(p.id,{...current,telegramAdviceKey:adviceKey});
 }
 const key=e=>JSON.stringify([e.key,e.threshold,e.time]);
 const sent=new Set(p.telegramDelivered??[]);
 for(const e of p.paperMovement?.history??[]){if(budget<=0)break;if(sent.has(key(e))||Date.now()/1000-e.time>300)continue;
 budget--;const result=await notify.deliver(notify.format(p.id,e));if(result.status!=='DELIVERED')break;
 const current=sessions.get(p.id);if(!current||current.time!==p.time)break;
 sent.add(key(e));sessions.set(p.id,{...current,telegramDelivered:[...new Set([...(current.telegramDelivered??[]),...sent])].slice(-200)});
 }
 }
 }
 if(process.env.V6_OPTIONS_VAPID_PUBLIC_KEY&&process.env.V6_OPTIONS_VAPID_PRIVATE_KEY&&process.env.V6_OPTIONS_WEB_PUSH_SUBSCRIPTION){
 const push=require('./v6-option-mobile-push.cjs'),notify=require('./v6-option-notification.cjs');let budget=5;
 for(const row of rows){if(row.valuationStatus!=='ESTIMATE'||budget<=0)continue;
 const p=sessions.get(row.id);if(!p||p.status!=='RUNNING')continue;
 const save=patch=>{const current=sessions.get(p.id);if(current?.time===p.time&&current.status==='RUNNING')sessions.set(p.id,{...current,...patch});};
 const advice=row.advice,k=JSON.stringify([advice?.status,advice?.reasons??[]]);
 if(advice?.status==='WAIT'&&p.pushAdviceKey)save({pushAdviceKey:null});
 if(['ADJUST','EXIT'].includes(advice?.status)&&p.pushAdviceKey!==k){budget--;const d=await push.deliver(['Paper strategy: '+p.id,'Review: '+advice.status,...(advice.reasons??[]),'No automatic orders'].join('\n'));if(d.status==='DELIVERED')save({pushAdviceKey:k});}
 const sent=new Set(p.pushDelivered??[]);
 for(const e of p.paperMovement?.history??[]){if(budget<=0)break;const id=JSON.stringify([e.key,e.threshold,e.time]);if(sent.has(id)||!Number.isFinite(e.time)||Date.now()/1000-e.time>300)continue;
 budget--;const d=await push.deliver(notify.format(p.id,e));if(d.status!=='DELIVERED')break;sent.add(id);save({pushDelivered:[...sent].slice(-200)});
 }
 }
 }
 return rows;})().finally(()=>{scanning=null;});return scanning;}
 const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 try{const u=new URL(req.url,'http://localhost');if(u.pathname==='/api/paper'){
 res.setHeader('Content-Type','application/json');
 if(req.method==='GET'){
 const rows=await scan();return res.end(JSON.stringify(rows));}
 if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host){res.writeHead(403);return res.end();}
 try{let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>65536)throw Error('Body too large');}const d=JSON.parse(body);let p=sessions.get(d.id);
 if(d.action==='start'){if(p)throw Error('Session already exists');const s=saved.list().find(x=>x.id===d.id);p=paper.start(s,{time:Date.now()/1000,entryCosts:d.entryCosts,usedMargin:d.usedMargin??null});sessions.set(d.id,p);}
 else {if(!p)throw Error('Session not found');if(d.action==='riskSettings'){
 const {reviewLossPercent,maxLossPercent,maxMarginPercent}=d;
 if(p.status==='CLOSED'||![reviewLossPercent,maxLossPercent,maxMarginPercent].every(Number.isFinite)||reviewLossPercent<=0||maxLossPercent<=reviewLossPercent||maxMarginPercent<=0||maxMarginPercent>100)throw Error('Invalid paper risk limits');
 p={...p,riskLimits:{reviewLossPercent,maxLossPercent,maxMarginPercent}};sessions.set(d.id,p);
     }else if(d.action==='expiryScenarios'){
 if(p.status!=='RUNNING'||!p.legs.length||!Array.isArray(d.scenarios)||!d.scenarios.length||d.scenarios.length>100||d.scenarios.some(s=>!Number.isFinite(s.time)||s.time<p.lastTime))throw Error('Running session and future hypothetical scenarios required');
 const result=require('./v6-option-multi-expiry.cjs').timeline(p.legs,d.scenarios);
 const offset=(p.adjustmentLedger?.realizedGross??0)-(p.adjustmentLedger?.fees??0)-p.entryCosts;
 return res.end(JSON.stringify({...result,recordedOffset:offset,rows:result.rows.map(row=>({...row,netIncludingRecordedCosts:row.net+offset})),assumption:result.assumption+'; scenario costs are additional to recorded entry and adjustment charges. No margin or liquidation simulation.'}));
 }else if(d.action==='autoHedges'){
 if(p.status!=='RUNNING'||!p.legs.length)throw Error('Running paper session required');
 const asset=p.legs[0].symbol.match(/BTC|ETH|XAUT/)[0],m=await market(asset),current=sessions.get(d.id);
 if(!current||current.status!=='RUNNING'||current.time!==p.time||JSON.stringify(current.legs)!==JSON.stringify(p.legs))throw Error('Session changed; retry');
 return res.end(JSON.stringify(require('./v6-option-auto-hedge.cjs').candidates(current,m,{expiryCode:d.expiryCode,lots:d.lots,now:Date.now()/1000})));
 }else if(d.action==='compareHedges'){
 if(p.status!=='RUNNING'||!Array.isArray(d.candidates)||!d.candidates.length||d.candidates.length>5)throw Error('Provide 1–5 candidate hedges for a running paper session');
 const candidates=[];
 for(const candidate of d.candidates){
 if(!Array.isArray(candidate.selections)||!candidate.selections.length||candidate.selections.length>20||!Number.isFinite(candidate.fees)||candidate.fees<0)throw Error('Invalid hedge candidate');
 const result=await prepare({name:'CUSTOM',selections:candidate.selections});
 if(result.status!=='PREVIEW_READY')throw Error(result.reason||'Hedge pricing unavailable');
 candidates.push({name:String(candidate.name??'Candidate '+(candidates.length+1)).slice(0,80),legs:result.legs,fees:candidate.fees});
 }
 const current=sessions.get(d.id);
 if(!current||current.status!=='RUNNING'||current.time!==p.time||JSON.stringify(current.legs)!==JSON.stringify(p.legs)||current.adjustmentLedger?.history.length!==p.adjustmentLedger?.history.length)throw Error('Session changed; retry comparison');
 return res.end(JSON.stringify(require('./v6-option-hedge-research.cjs').compare(current,candidates,Date.now()/1000)));
 }else if(d.action==='previewAdjustment'){
 if(p.status!=='RUNNING'||!Array.isArray(d.selections)||d.selections.length<1||d.selections.length>20||!Number.isFinite(d.fees)||d.fees<0)throw Error('Invalid adjustment preview');
 const result=await prepare({name:'CUSTOM',selections:d.selections});
 if(result.status!=='PREVIEW_READY')throw Error(result.reason||'Preview pricing unavailable');
 const current=sessions.get(d.id);
 if(!current||current.status!=='RUNNING'||current.time!==p.time||JSON.stringify(current.legs)!==JSON.stringify(p.legs)||current.adjustmentLedger?.history.length!==p.adjustmentLedger?.history.length)throw Error('Session changed; retry preview');
 const preview=require('./v6-option-paper-adjustment-preview.cjs').preview(current,result.legs,{time:Date.now()/1000,fees:d.fees,requestId:require('node:crypto').randomUUID()});
 return res.end(JSON.stringify({...preview,quotedLegs:result.legs,previewTime:Date.now()/1000,requiresRepricing:true,positionSignature:JSON.stringify(current.legs),historyCount:current.adjustmentLedger?.history.length??0,sessionTime:current.time}));
 }else if(['adjust','partialExit','fullExit'].includes(d.action)){
 const exit=d.action!=='adjust';
 if(exit){
 if(new Set(p.legs.map(l=>l.symbol)).size!==p.legs.length)throw Error('Duplicate original contracts require netting before exit');
 const targets=d.action==='fullExit'?p.legs:p.legs.filter(l=>l.symbol===d.symbol);
 if(!targets.length)throw Error('No matching open position');
 d.selections=targets.map(l=>{const lots=d.action==='fullExit'?l.lots:d.lots;if(!Number.isSafeInteger(lots)||lots<=0||lots>l.lots)throw Error('Exit exceeds open lots');return {symbol:l.symbol,lots,side:l.side==='buy'?'sell':'buy',mode:'AUTO'};});
 }
 if(p.status!=='RUNNING'||d.confirm!==true||!Array.isArray(d.selections)||d.selections.length<1||d.selections.length>20||!Number.isFinite(d.fees)||d.fees<0||typeof d.requestId!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(d.requestId))throw Error('Invalid confirmed paper adjustment');
 const result=await prepare({name:'CUSTOM',selections:d.selections});
 if(result.status!=='PREVIEW_READY')throw Error(result.reason||'Adjustment pricing unavailable');
 const current=sessions.get(d.id);
 if(!current||current.status!=='RUNNING'||current.adjustmentLedger?.history.length!==p.adjustmentLedger?.history.length||current.time!==p.time)throw Error('Session changed; review adjustment again');
 if(d.action==='adjust'&&d.expectedLegs!==undefined){
 const signature=legs=>JSON.stringify(legs.map(l=>[l.symbol,l.side,l.lots,l.entryPrice,l.quantity,l.expiry??null]));
 if(!Array.isArray(d.expectedLegs)||signature(result.legs)!==signature(d.expectedLegs)||d.expectedPosition!==JSON.stringify(current.legs)||d.expectedHistory!==(current.adjustmentLedger?.history.length??0)||d.expectedSessionTime!==current.time)throw Error('Price or position changed; refresh adjustment preview before confirming');
 }
 if(exit){for(const l of result.legs){const old=current.legs.find(x=>x.symbol===l.symbol);if(!old||old.side===l.side||l.quantity>old.quantity+1e-12)throw Error('Exit would reverse position');}}
 p=require('./v6-option-paper-adjustment.cjs').apply(current,result.legs,{time:Date.now()/1000,fees:d.fees,requestId:d.requestId});sessions.set(d.id,p);
 }else if(d.action==='pause'||d.action==='resume'){p=JSON.parse(JSON.stringify(p));if(d.action==='pause')paper.pause(p);else paper.resume(p);sessions.set(d.id,p);}else if(d.action==='reset'){if(p.status==='RUNNING'||d.confirm!==true)throw Error('Pause and confirm reset');sessions.delete(d.id);return res.end(JSON.stringify({reset:true}));}else throw Error('Unknown action');}
 return res.end(JSON.stringify(paper.snapshot(p)));}catch(e){res.writeHead(400);return res.end(JSON.stringify({reason:e.message}));}
 }
 if(u.pathname==='/api/saved'){
 res.setHeader('Content-Type','application/json');
 if(req.method==='GET')return res.end(JSON.stringify(saved.list()));
 if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host){res.writeHead(403);return res.end();}
 try{let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>65536)throw Error('Body too large');}const d=JSON.parse(body);let result;
 if(d.action==='save'){const p=previews.get(d.previewId);if(!p||Date.now()-p.time>300000)throw Error('Preview expired; preview again');result=saved.save({name:d.name,capital:d.capital,preview:p.result});previews.delete(d.previewId);}
 else if(d.action==='rename')result=saved.rename(d.id,d.name);
 else if(d.action==='delete'){if(sessions.has(d.id))throw Error('Reset paper session first');result=saved.remove(d.id);}
 else throw Error('Unknown action');return res.end(JSON.stringify(result));}catch(e){res.writeHead(400);return res.end(JSON.stringify({reason:e.message}));}
 }
 if(u.pathname==='/api/prepare'&&req.method==='POST'){
 if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host){res.writeHead(403);return res.end();}
 let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>65536){res.writeHead(413);return res.end();}}
 try{const d=JSON.parse(body);if(!Array.isArray(d.selections)||d.selections.length<1||d.selections.length>20)throw Error('Preview supports 1–20 legs per request');const result=await prepare({name:'CUSTOM',selections:d.selections});res.setHeader('Content-Type','application/json');let previewId=null;if(result.status==='PREVIEW_READY'){previewId=require('node:crypto').randomUUID();for(const [k,p] of previews)if(Date.now()-p.time>300000)previews.delete(k);if(previews.size>=100)previews.delete(previews.keys().next().value);previews.set(previewId,{time:Date.now(),result});}return res.end(JSON.stringify({...result,previewId,risk:result.status==='PREVIEW_READY'?risk(result.legs):null,netRisk:result.status==='PREVIEW_READY'?await netPreview(result):null}));}catch(e){res.writeHead(400,{'Content-Type':'application/json'});return res.end(JSON.stringify({status:'WAIT_DATA',reason:String(e.message),researchOnly:true,autoOrders:false}));}
 }
 if(req.method!=='GET'){res.writeHead(405);return res.end();}
 if(u.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(fs.readFileSync(path.join(__dirname,'v6-options-dashboard.html')));}
 if(u.pathname==='/api/market'){const asset=u.searchParams.get('asset');if(!assets.includes(asset)){res.writeHead(400);return res.end('Invalid market');}res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(await market(asset)));}
 res.writeHead(404);res.end('Not found');
 }catch(e){res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({status:'WAIT_DATA',researchOnly:true,autoOrders:false}));}
 });
 let timer=null;const tick=async()=>{try{await scan();}catch(e){console.error('Paper scan:',e.message);}};
 server.on('listening',()=>{timer=setInterval(tick,15000);timer.unref();void tick();});server.on('close',()=>clearInterval(timer));return server;}
if(require.main===module)createServer().listen(8767,'127.0.0.1',()=>console.log('Options research server http://127.0.0.1:8767'));
module.exports={createServer,persistentSessions};
