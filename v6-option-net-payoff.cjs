'use strict';
const {roundTrip}=require('./v6-option-fees.cjs');
const {risk}=require('./v6-option-risk-preview.cjs');
function netPayoff(legs,{entrySpot,entryLiquidity='TAKER',exitLiquidity='TAKER',premiumCap=0.035,gstRate=0.18}={}){
 const gross=risk(legs);
 if(gross.status!=='READY')return {status:gross.status,researchOnly:true,autoOrders:false};
 if(!Number.isFinite(entrySpot)||entrySpot<=0)return {status:'WAIT_DATA',reason:'Entry underlying price required'};
 const points=gross.points.filter(p=>p.spot>0).map(({spot,pnl})=>{
 const rows=legs.map(l=>roundTrip(l,{entrySpot:l.type==='perpetual'?l.entryPrice:entrySpot,exitSpot:spot,exitPrice:l.type==='perpetual'?spot:Math.max(0,l.type==='call'?spot-l.strike:l.strike-spot),entryLiquidity,exitLiquidity,settlement:l.type!=='perpetual',premiumCap,gstRate}));
 const charges=rows.reduce((s,r)=>s+r.total,0);
 return {spot,gross:pnl,charges,net:pnl-charges};
 });
 const approximateBreakevens=[];
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(a.net===0)approximateBreakevens.push(a.spot);else if(a.net*b.net<0)approximateBreakevens.push(a.spot-a.net*(b.spot-a.spot)/(b.net-a.net));}
 if(points.at(-1)?.net===0)approximateBreakevens.push(points.at(-1).spot);
 return {status:'ESTIMATE',points,approximateBreakevens,researchOnly:true,autoOrders:false,assumption:'Sampled scenarios; configurable fee assumptions, not verified settlement charges; excludes funding and liquidation; no exact net extrema or risk reward claimed'};
}
module.exports={netPayoff};
