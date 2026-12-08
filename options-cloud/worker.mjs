import {pushAPI} from './push-storage.mjs';
import {preview} from './paper-adjustment-preview.mjs';
import {candidates} from './auto-hedge.mjs';
import {scan} from './scanner.mjs';
import {apply} from './paper-adjustment.mjs';
import {prepare} from './builder-integration.mjs';
import {risk} from './risk-preview.mjs';
import {netPayoff} from './net-payoff.mjs';
import {start,snapshot,pause,resume,mark} from './paper-capital.mjs';
import {loadMarket} from './market-feed.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function authorized(request,env){
 if(typeof env.OPTIONS_ACCESS_TOKEN!=='string'||env.OPTIONS_ACCESS_TOKEN.length<32)return false;
 const h=request.headers.get('Authorization')||'';
 if(!h.startsWith('Bearer ')||h.length>4096)return false;
 const hash=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
 const [a,b]=await Promise.all([hash(h.slice(7)),hash(env.OPTIONS_ACCESS_TOKEN)]);
 let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
}
export default {async scheduled(event,env,ctx){ctx.waitUntil(scan(env));},async fetch(request,env){
 const url=new URL(request.url);
 if(!await authorized(request,env))return json({status:'UNAUTHORIZED'},401);
 if(url.pathname==='/api/push')return pushAPI(request,env);
 if(url.pathname==='/api/strategies'&&['POST','DELETE'].includes(request.method)){
 try{
 if(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin)return json({status:'FORBIDDEN'},403);
 const reader=request.body?.getReader();if(!reader)return json({status:'INVALID_BODY'},400);
 let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();return json({status:'TOO_LARGE'},413);}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 const d=JSON.parse(new TextDecoder().decode(bytes));
 if(!d||typeof d!=='object'||Array.isArray(d))return json({status:'INVALID_BODY'},400);
 if(request.method==='DELETE'){
 if(typeof d.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(d.id))return json({status:'INVALID_ID'},400);
 const result=await env.DB.prepare('DELETE FROM strategies WHERE id=? AND NOT EXISTS(SELECT 1 FROM paper_sessions WHERE strategy_id=? AND status!=?)').bind(d.id,d.id,'CLOSED').run();
 return json({status:result.meta.changes?'DELETED':'NOT_FOUND_OR_ACTIVE',autoOrders:false});
 }
 const name=typeof d.name==='string'?d.name.trim():'';
 if(!name||name.length>100||!d.payload||typeof d.payload!=='object'||Array.isArray(d.payload))return json({status:'INVALID_STRATEGY'},400);
 const id=d.id??crypto.randomUUID();
 if(typeof id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(id))return json({status:'INVALID_ID'},400);
 const payload=JSON.stringify(d.payload),now=Date.now();
 await env.DB.prepare('INSERT INTO strategies(id,name,payload,updated_at) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,payload=excluded.payload,updated_at=excluded.updated_at').bind(id,name,payload,now).run();
 return json({status:'SAVED_DRAFT',id,researchOnly:true,autoOrders:false});
 }catch(e){return json({status:String(e.message).includes('Maximum 50 strategies')?'LIMIT_REACHED':'SAVE_FAILED',autoOrders:false},400);}
 }
 if(request.method==='POST'&&['/api/preview','/api/paper'].includes(url.pathname)){
 try{
 if(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin)return json({status:'FORBIDDEN'},403);
 const reader=request.body?.getReader();if(!reader)return json({status:'INVALID_BODY'},400);
 let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();return json({status:'TOO_LARGE'},413);}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 const d=JSON.parse(new TextDecoder().decode(bytes));
 const build=async input=>{if(!Array.isArray(input.selections)||input.selections.length<1||input.selections.length>10)throw Error('Select 1–10 legs');return prepare({name:input.name??'CUSTOM',selections:input.selections});};
 if(url.pathname==='/api/preview'){
 const p=await build(d);if(p.status!=='PREVIEW_READY')return json(p);
 const gross=risk(p.legs);let net=null;
 const asset=p.legs[0].symbol.match(/BTC|ETH|XAUT/)[0];
 const m=await loadMarket(asset);if(m.futures)try{net=netPayoff(p.legs,{entrySpot:m.futures.mark});}catch{}
 return json({...p,gross,net});
 }
 if(d.action==='start'){
 if(d.confirm!==true||typeof d.strategyId!=='string')throw Error('Explicit paper confirmation required');
 const row=await env.DB.prepare('SELECT payload FROM strategies WHERE id=?').bind(d.strategyId).first();
 if(!row)throw Error('Strategy not found');
 const p=await build(JSON.parse(row.payload));if(p.status!=='PREVIEW_READY')return json(p,409);
 const id=crypto.randomUUID(),time=Date.now()/1000;
 const session=start({...p,id,capital:d.capital,status:'SAVED_PREVIEW'},{time,entryCosts:d.entryCosts,usedMargin:d.usedMargin??null});
 await env.DB.prepare('INSERT INTO paper_sessions(id,strategy_id,status,payload,revision,updated_at) VALUES(?,?,?,?,0,?)').bind(id,d.strategyId,session.status,JSON.stringify(session),Date.now()).run();
 return json({status:'STARTED',id,session:snapshot(session),autoOrders:false});
 }
 if(!['pause','resume','adjust','partialExit','fullExit','mark','riskLimits','adjustPreview','hedgeCandidates'].includes(d.action)||typeof d.id!=='string'||!Number.isSafeInteger(d.revision))throw Error('Invalid paper action');
 const row=await env.DB.prepare('SELECT payload,revision FROM paper_sessions WHERE id=?').bind(d.id).first();
 if(!row||row.revision!==d.revision)return json({status:'CONFLICT'},409);
 let session=JSON.parse(row.payload);
 if(d.action==='adjustPreview'){
 const p=await build(d);if(p.status!=='PREVIEW_READY')return json(p,409);
 return json({...preview(session,p.legs,{time:Date.now()/1000,fees:d.fees,requestId:crypto.randomUUID()}),revision:row.revision});
 }
 if(d.action==='hedgeCandidates'){
 const asset=session.legs[0]?.symbol.match(/BTC|ETH|XAUT/)?.[0];
 return json(candidates(session,await loadMarket(asset),{expiryCode:d.expiryCode,lots:d.lots,now:Date.now()/1000}));
 }
 if(d.action==='riskLimits'){
 const {maxLossPercent,reviewLossPercent,maxMarginPercent}=d;
 if(![maxLossPercent,reviewLossPercent,maxMarginPercent].every(Number.isFinite)||reviewLossPercent<=0||maxLossPercent<=reviewLossPercent||maxLossPercent>100||maxMarginPercent<=0||maxMarginPercent>100)throw Error('Invalid risk limits');
 session.riskLimits={maxLossPercent,reviewLossPercent,maxMarginPercent};
 }else if(['pause','resume'].includes(d.action))(d.action==='pause'?pause:resume)(session);
 else if(d.action==='mark'){
 const asset=session.legs[0]?.symbol.match(/BTC|ETH|XAUT/)?.[0];
 const m=await loadMarket(asset),now=Date.now()/1000;
 if(!m.futures||now-m.futures.time>30)throw Error('Fresh futures quote required');
 const marks={};for(const l of session.legs){if(l.type==='perpetual')continue;if(l.expiry<=now)throw Error('Official settlement required');const q=m.quotes.find(q=>q.symbol===l.symbol);if(!q||now-q.time>30)throw Error('Fresh option quote required');marks[l.id]=q.mark;}
 session=mark(session,{time:now,spot:m.futures.mark,futuresMark:m.futures.mark,marks,costs:Math.max(0,(session.valuation?.costs??session.entryCosts)-session.entryCosts)},{usedMargin:session.usedMargin});
 }else{
 if(d.confirm!==true||typeof d.requestId!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(d.requestId))throw Error('Explicit confirmation required');
 let selections=d.selections;
 if(d.action!=='adjust'){
 const positions=session.legs;
 if(new Set(positions.map(l=>l.symbol)).size!==positions.length)throw Error('Net duplicate positions first');
 const selected=d.action==='fullExit'?positions:positions.filter(l=>l.symbol===d.symbol);
 if(!selected.length)throw Error('Position not found');
 selections=selected.map(l=>({symbol:l.symbol,side:l.side==='buy'?'sell':'buy',lots:d.action==='fullExit'?l.lots:d.lots,mode:'AUTO'}));
 if(selections.some((s,i)=>!Number.isSafeInteger(s.lots)||s.lots<=0||s.lots>selected[i].lots))throw Error('Invalid exit lots');
 }
 const p=await build({selections});if(p.status!=='PREVIEW_READY')return json(p,409);
 if(d.action!=='adjust'&&p.legs.some(l=>!session.legs.some(x=>x.symbol===l.symbol&&x.side!==l.side&&x.quantity>=l.quantity)))throw Error('Exit exceeds position');
 session=apply(session,p.legs,{time:Date.now()/1000,fees:d.fees,requestId:d.requestId});
 }
 const result=await env.DB.prepare('UPDATE paper_sessions SET payload=?,status=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(JSON.stringify(session),session.status,Date.now(),d.id,d.revision).run();
 return result.meta.changes?json({status:session.status,revision:d.revision+1,session:snapshot(session),autoOrders:false}):json({status:'CONFLICT'},409);
 }catch(e){return json({status:'WAIT_DATA',reason:String(e.message).slice(0,200),autoOrders:false},400);}
 }
 if(request.method!=='GET')return json({status:'METHOD_NOT_ALLOWED'},405);
 try{
 if(url.pathname==='/api/market'){
 const asset=url.searchParams.get('asset');
 if(!['BTC','ETH','XAUT'].includes(asset))return json({status:'INVALID_MARKET'},400);
 const now=Date.now()/1000,bucket=Math.floor(now/60);
 const rows=await env.DB.prepare('SELECT payload FROM market_history WHERE asset=? AND bucket BETWEEN ? AND ? ORDER BY bucket DESC').bind(asset,bucket-6,bucket-4).all();
 const history=rows.results.flatMap(r=>JSON.parse(r.payload));
 const market=await loadMarket(asset,{history});
 if(market.status==='READY'){
 const payload=JSON.stringify(market.quotes);
 if(payload.length<=500000){
 await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO market_history(asset,bucket,payload) VALUES(?,?,?)').bind(asset,bucket,payload),env.DB.prepare('DELETE FROM market_history WHERE bucket<?').bind(bucket-15)]);
 }
 }
 return json(market);
 }
 if(url.pathname==='/api/movements'){
 const id=url.searchParams.get('sessionId');
 if(id&&!/^[a-zA-Z0-9-]{1,80}$/.test(id))return json({status:'INVALID_QUERY'},400);
 const q=id?env.DB.prepare('SELECT * FROM movement_alerts WHERE session_id=? ORDER BY created_at DESC,id DESC LIMIT 100').bind(id):env.DB.prepare('SELECT * FROM movement_alerts ORDER BY created_at DESC,id DESC LIMIT 100');
 const rows=await q.all();
 return json({alerts:rows.results.map(x=>({...x,payload:JSON.parse(x.payload)})),researchOnly:true,autoOrders:false});
 }
 if(url.pathname==='/api/alerts'){
 const sessionId=url.searchParams.get('sessionId');
 const limit=Math.min(100,Math.max(1,Number(url.searchParams.get('limit'))||50));
 if(!Number.isInteger(limit)||sessionId&&!/^[a-zA-Z0-9-]{1,80}$/.test(sessionId))return json({status:'INVALID_QUERY'},400);
 const query=sessionId?env.DB.prepare('SELECT id,session_id,channel,payload,status,attempts,created_at FROM notification_outbox WHERE session_id=? ORDER BY created_at DESC,id DESC LIMIT ?').bind(sessionId,limit):env.DB.prepare('SELECT id,session_id,channel,payload,status,attempts,created_at FROM notification_outbox ORDER BY created_at DESC,id DESC LIMIT ?').bind(limit);
 const rows=await query.all();
 return json({alerts:rows.results.map(x=>({...x,payload:JSON.parse(x.payload)})),researchOnly:true,autoOrders:false});
 }
 if(url.pathname==='/health'){
 await env.DB.prepare('SELECT 1 AS ok').first();
 return json({status:'READY',database:'CONNECTED',researchOnly:true,autoOrders:false});
 }
 if(url.pathname==='/api/strategies'){
 const r=await env.DB.prepare('SELECT id,name,payload,updated_at FROM strategies ORDER BY updated_at DESC LIMIT 50').all();
 return json({strategies:r.results.map(x=>({...x,payload:JSON.parse(x.payload)})),researchOnly:true,autoOrders:false});
 }
 if(url.pathname==='/api/paper'){
 const r=await env.DB.prepare('SELECT id,strategy_id,status,payload,revision,updated_at FROM paper_sessions ORDER BY updated_at DESC LIMIT 50').all();
 return json({sessions:r.results.map(x=>({...x,payload:JSON.parse(x.payload)})),researchOnly:true,autoOrders:false});
 }
 return json({status:'NOT_FOUND'},404);
 }catch{return json({status:'WAIT_DATA',researchOnly:true,autoOrders:false},503);}
}};
