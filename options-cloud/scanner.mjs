import {drainPush} from './push-storage.mjs';
import {format,drain} from './notification.mjs';
import {loadMarket} from './market-feed.mjs';
import {mark,snapshot} from './paper-capital.mjs';
import {monitor} from './paper-movement.mjs';
import {advise} from './advisor.mjs';
export async function scan(env){
 if(env.OPTIONS_SCANNER_ENABLED!=='true')return;
 const bucket=Math.floor(Date.now()/60000);
 const markets=new Map();
 for(const asset of ['BTC','ETH','XAUT']){
 const m=await loadMarket(asset);markets.set(asset,m);
 const payload=JSON.stringify(m.quotes);
 if(m.status==='READY'&&payload.length<=500000)await env.DB.prepare('INSERT OR IGNORE INTO market_history(asset,bucket,payload) VALUES(?,?,?)').bind(asset,bucket,payload).run();
 }
 await env.DB.prepare('DELETE FROM market_history WHERE bucket<?').bind(bucket-15).run();
 const rows=await env.DB.prepare("SELECT id,payload,revision FROM paper_sessions WHERE status='RUNNING' ORDER BY updated_at ASC LIMIT 10").all();
 for(const row of rows.results){
 try{
 let p=JSON.parse(row.payload);const m=markets.get(p.legs[0]?.symbol.match(/BTC|ETH|XAUT/)?.[0]),now=Date.now()/1000;
 if(!m?.futures||now-m.futures.time>30||m.futures.time>now)continue;
 const marks={},quotes=Object.fromEntries(m.quotes.map(q=>[q.symbol,q]));
 for(const l of p.legs){if(l.type==='perpetual')continue;const q=quotes[l.symbol];if(l.expiry<=now||!q||now-q.time>30||q.time>now)throw Error('WAIT_DATA');marks[l.id]=q.mark;}
 p=mark(p,{time:now,spot:m.futures.mark,futuresMark:m.futures.mark,marks,costs:Math.max(0,(p.valuation?.costs??p.entryCosts)-p.entryCosts)},{usedMargin:p.usedMargin});
 const movement=monitor(p,{spot:m.futures.mark,quoteTime:m.futures.time,marks:quotes,now});
 if(movement.status==='READY')p.paperMovement=movement.state;
 p.advice=advise(p,{time:now,net:snapshot(p).net,riskVerified:false},p.riskLimits??{},now);
 const statements=[env.DB.prepare('UPDATE paper_sessions SET payload=?,status=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(JSON.stringify(p),p.status,Date.now(),row.id,row.revision)];
 for(const event of movement.events){
 const id=[row.id,event.key,event.threshold,event.time].join(':');
 statements.push(env.DB.prepare("INSERT OR IGNORE INTO movement_alerts(id,session_id,payload,created_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM paper_sessions WHERE id=? AND revision=? AND payload=?)").bind(id,row.id,JSON.stringify(event),Date.now(),row.id,row.revision+1,JSON.stringify(p)));
 }
 if(env.OPTIONS_TELEGRAM_ENABLED==='true')for(const event of movement.events.slice(0,20)){
 const id=[row.id,event.key,event.threshold,event.time,'telegram'].join(':');
 statements.push(env.DB.prepare("INSERT OR IGNORE INTO notification_outbox(id,session_id,channel,payload,created_at) SELECT ?,?,'telegram',?,? WHERE EXISTS(SELECT 1 FROM paper_sessions WHERE id=? AND revision=? AND payload=?)").bind(id,row.id,JSON.stringify({message:format(row.id,event)}),Date.now(),row.id,row.revision+1,JSON.stringify(p)));
 }
 if(env.OPTIONS_PUSH_ENABLED==='true')for(const event of movement.events){
 const id=[row.id,event.key,event.threshold,event.time,'push'].join(':');
 statements.push(env.DB.prepare("INSERT OR IGNORE INTO notification_outbox(id,session_id,channel,payload,created_at) SELECT ?,?,'push','{}',? WHERE EXISTS(SELECT 1 FROM push_device) AND EXISTS(SELECT 1 FROM paper_sessions WHERE id=? AND revision=? AND payload=?)").bind(id,row.id,Date.now(),row.id,row.revision+1,JSON.stringify(p)));
 }
 await env.DB.batch(statements);
 }catch(e){console.warn('Paper scan WAIT_DATA',row.id);}
 }
 try{await drain(env);}finally{await drainPush(env);}
}
