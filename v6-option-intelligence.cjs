'use strict';
const num=x=>x===null||x===undefined||x===''?null:Number.isFinite(Number(x))?Number(x):null;
const ratio=(a,b)=>b>0?a/b:null;
const pct=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b>0?100*(a-b)/b:null;
async function get(path,fetcher=fetch){
 const r=await fetcher('https://api.india.delta.exchange/v2/'+path,{signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});
 if(!r.ok)throw Error('Delta HTTP '+r.status);
 const j=await r.json();if(!j.success||!j.result)throw Error('Delta data unavailable');return j.result;
}
function summarize(rows,asset,expiry,spot){
 if(!['BTC','ETH'].includes(asset)||!/^\d{6}$/.test(expiry)||!(spot>0)||!Array.isArray(rows))throw Error('Invalid chain input');
 const seen=new Set(),legs=[];
 for(const r of rows){
 const m=/^([CP])-(BTC|ETH)-(\d+(?:\.\d+)?)-(\d{6})$/.exec(r.symbol||'');
 if(!m||m[2]!==asset||m[4]!==expiry)continue;
 const strike=Number(m[3]),oi=num(r.oi),volume=num(r.volume);
 if(seen.has(r.symbol)||!(strike>0)||oi===null||oi<0)throw Error('Invalid or duplicate chain leg');
 seen.add(r.symbol);legs.push({symbol:r.symbol,side:m[1],strike,oi,volume:volume>=0?volume:null,mark:num(r.mark_price),bid:num(r.quotes?.best_bid),ask:num(r.quotes?.best_ask),bidIV:num(r.quotes?.bid_iv),askIV:num(r.quotes?.ask_iv),greeks:Object.fromEntries(['delta','gamma','theta','vega','rho'].map(k=>[k,num(r.greeks?.[k])]))});
 }
 const c=legs.filter(x=>x.side==='C'),p=legs.filter(x=>x.side==='P');if(!c.length||!p.length)throw Error('Incomplete chain');
 const sum=(a,k)=>a.every(x=>x[k]!==null)?a.reduce((s,x)=>s+x[k],0):null;
 const callOI=sum(c,'oi'),putOI=sum(p,'oi'),cv=sum(c,'volume'),pv=sum(p,'volume');
 const strikes=[...new Set(legs.map(x=>x.strike))].sort((a,b)=>a-b),paired=strikes.filter(k=>c.some(x=>x.strike===k)&&p.some(x=>x.strike===k));
 const atm=paired.sort((a,b)=>Math.abs(a-spot)-Math.abs(b-spot))[0]??null,ac=c.find(x=>x.strike===atm),ap=p.find(x=>x.strike===atm);
 const pain=strikes.map(k=>({strike:k,payout:legs.reduce((s,x)=>s+x.oi*Math.max(0,x.side==='C'?k-x.strike:x.strike-k),0)})).sort((a,b)=>a.payout-b.payout);
 const top=a=>a.slice().sort((a,b)=>b.oi-a.oi).slice(0,5).map(({strike,oi})=>({strike,oi}));
 return {asset,expiry,spot,callOI,putOI,pcr:ratio(putOI,callOI),volumePCR:cv!==null&&pv!==null?ratio(pv,cv):null,atm,atmPCR:ac&&ap?ratio(ap.oi,ac.oi):null,atmStraddle:ac&&ap&&ac.mark!==null&&ap.mark!==null?ac.mark+ap.mark:null,maxPain:pain[0]?.strike??null,resistance:top(c.filter(x=>x.strike>=spot)),support:top(p.filter(x=>x.strike<=spot)),legs,researchOnly:true};
}
function compare(current,previous){
 if(!previous||current.asset!==previous.asset||current.expiry!==previous.expiry||!(current.time>previous.time))return {status:'WAIT_BASELINE'};
 const a=current.legs.map(x=>x.symbol).sort().join(','),b=previous.legs.map(x=>x.symbol).sort().join(',');
 if(a!==b)return {status:'WAIT_CHAIN_CHANGED'};
 const price=pct(current.price,previous.price),oi=pct(current.futuresOI,previous.futuresOI);
 const buildup=price===null||oi===null||price===0||oi===0?'NEUTRAL':price>0?(oi>0?'LONG_BUILDUP':'SHORT_COVERING'):(oi>0?'SHORT_BUILDUP':'LONG_UNWINDING');
 return {status:'OK',elapsed:current.time-previous.time,priceChange:price,oiChange:oi,buildup,pcrChange:pct(current.pcr,previous.pcr),callOIChange:current.callOI-previous.callOI,putOIChange:current.putOI-previous.putOI,entryAuthorized:false};
}
async function snapshot(asset,expiry,fetcher=fetch){
 if(!['BTC','ETH'].includes(asset)||!/^\d{6}$/.test(expiry))throw Error('Invalid asset/expiry');
 const date=expiry.slice(0,2)+'-'+expiry.slice(2,4)+'-20'+expiry.slice(4);
 const [f,rows]=await Promise.all([get('tickers/'+asset+'USD',fetcher),get('tickers?contract_types=call_options,put_options&underlying_asset_symbols='+asset+'&expiry_date='+date,fetcher)]);
 const spot=num(f.spot_price),price=num(f.close),futuresOI=num(f.oi);
 if(!(price>0)||futuresOI===null||futuresOI<0)throw Error('Futures data unavailable');
 return {...summarize(rows,asset,expiry,spot),price,futuresOI,time:Math.floor(Date.now()/1000),funding:num(f.funding_rate),basis:price-spot};
}
module.exports={summarize,compare,snapshot};
