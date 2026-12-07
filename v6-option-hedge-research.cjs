'use strict';
const {preview}=require('./v6-option-paper-adjustment-preview.cjs');
function compare(p,candidates,time){
 if(!Array.isArray(candidates)||!candidates.length||candidates.length>20)throw Error('Provide 1–20 candidate hedges');
 const rows=candidates.map((c,i)=>{try{const r=preview(p,c.legs,{time,fees:c.fees,requestId:'hedge-'+i});const a=r.before,b=r.after;const comparable=r.status==='COMPARISON_READY';const bounded=comparable&&a.lossUnbounded===true&&b.lossUnbounded===false;const reduction=comparable&&Number.isFinite(r.maxLossReduction)?r.maxLossReduction:null;return {index:i,name:String(c.name??'Candidate '+(i+1)),status:comparable?'RESEARCH_ONLY':'SCENARIO_REQUIRED',boundedLoss:bounded,maxLossReduction:reduction,before:a,after:b,profitChange:comparable&&Number.isFinite(a.maxProfit)&&Number.isFinite(b.maxProfit)?b.maxProfit-a.maxProfit:null,fees:c.fees};}catch(e){return {index:i,status:'WAIT_DATA',reason:e.message};}});
 return {rows,lowerLossCandidates:rows.filter(r=>r.boundedLoss||r.maxLossReduction>0).map(r=>r.index),researchOnly:true,autoOrders:false,autoAdjustment:false,assumption:'User-supplied hypothetical fills. Common-expiry payoff only; funding, liquidity, margin and liquidation not verified. No trade recommendation.'};
}
module.exports={compare};
