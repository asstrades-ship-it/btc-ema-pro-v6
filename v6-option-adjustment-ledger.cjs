'use strict';
const {applyFill}=require('./v6-option-position-netting.cjs');
function adjust(state,fills,time){
 if(!Array.isArray(fills)||!fills.length||!Number.isFinite(time)||time<(state.lastTime??0))throw Error('Invalid adjustment');
 const next=JSON.parse(JSON.stringify(state));
 next.positions??={};next.history??=[];next.realizedGross??=0;next.fees??=0;
 const ids=new Set(next.history.map(x=>x.id));
 for(const f of fills){
 if(typeof f.id!=='string'||!f.id||ids.has(f.id)||! /^(BTCUSD|ETHUSD|XAUTUSD|[CP]-(BTC|ETH|XAUT)-[0-9.]+-[0-9]{6})$/.test(f.symbol))throw Error('Invalid or duplicate fill');
 const p=next.positions[f.symbol];
 const r=applyFill(p,f);
 if(Math.abs(r.quantity)<1e-12)delete next.positions[f.symbol];else next.positions[f.symbol]={symbol:r.symbol,quantity:r.quantity,average:r.average};
 next.realizedGross+=r.realizedGross;next.fees+=r.fee;
 next.history.push({...f,time,result:r});ids.add(f.id);
 }
 next.lastTime=time;next.realizedNet=next.realizedGross-next.fees;next.researchOnly=true;next.autoOrders=false;
 return next;
}
module.exports={adjust};
