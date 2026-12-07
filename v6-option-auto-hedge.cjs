'use strict';
function candidates(p,market,{expiryCode,lots,now}){
 if(p.status!=='RUNNING'||market.status!=='READY'||!Number.isSafeInteger(lots)||lots<=0||!/^\d{6}$/.test(expiryCode)||!Number.isFinite(now))throw Error('Running session, fresh chain, expiry and explicit lots required');
 const futures=p.legs.filter(l=>l.type==='perpetual');const exposure=futures.reduce((n,l)=>n+(l.side==='buy'?1:-1)*l.quantity,0);
 const spot=market.futures?.mark,t=market.futures?.time;
 if(!Number.isFinite(spot)||spot<=0||!Number.isFinite(t)||t>now||now-t>30||!exposure)return {status:'WAIT_DATA',reason:'Fresh spot and nonzero futures exposure required',candidates:[],autoOrders:false};
 const type=exposure>0?'P':'C',asset=market.asset;
 const rows=market.quotes.filter(q=>q.symbol.startsWith(type+'-'+asset+'-')&&q.symbol.endsWith('-'+expiryCode)&&Number.isFinite(q.ask)&&q.ask>0&&Number.isFinite(q.time)&&q.time<=now&&now-q.time<=30).map(q=>({...q,strike:Number(q.symbol.split('-')[2])})).filter(q=>q.strike>0&&(type==='P'?q.strike<=spot:q.strike>=spot)).sort((a,b)=>Math.abs(a.strike-spot)-Math.abs(b.strike-spot));
 return {status:rows.length?'RESEARCH_ONLY':'WAIT_DATA',candidates:rows.slice(0,5).map(q=>({symbol:q.symbol,side:'buy',lots,mode:'AUTO',indicativeAsk:q.ask,strike:q.strike})),futuresExposure:exposure,assumption:'Protective option candidates for net futures exposure only. User-selected expiry and lots; contract sizing, fees, existing option risk and margin require separate comparison.',researchOnly:true,autoOrders:false};
}
module.exports={candidates};
