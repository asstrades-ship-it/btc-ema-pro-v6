'use strict';
const {apply}=require('./v6-option-paper-adjustment.cjs');
const {risk}=require('./v6-option-risk-preview.cjs');
function preview(p,legs,{time,fees,requestId}){
 const before=JSON.parse(JSON.stringify(p));
 const after=apply(before,legs,{time,fees,requestId:'preview-'+requestId});
 const summarize=s=>{
 const ledger=s.adjustmentLedger;
 const offset=(ledger?.realizedGross??0)-(ledger?.fees??0)-s.entryCosts;
 const r=s.legs.length?risk(s.legs):{status:'READY',expiry:null,maxProfit:0,profitUnbounded:false,lossUnbounded:false,points:[{spot:0,pnl:0}]};
 const min=r.points?.length?Math.min(...r.points.map(x=>x.pnl)):null;
 return {status:r.status,expiry:r.expiry??null,realizedOffset:offset,positions:s.legs,profitUnbounded:r.profitUnbounded??null,lossUnbounded:r.lossUnbounded??null,maxProfit:r.status==='READY'&&!r.profitUnbounded?r.maxProfit+offset:null,maxLoss:r.status==='READY'&&!r.lossUnbounded&&min!==null?Math.max(0,-min-offset):null,points:r.points?.map(x=>({spot:x.spot,pnl:x.pnl+offset}))??[]};
 };
 const a=summarize(before),b=summarize(after);
 const comparable=a.status==='READY'&&b.status==='READY'&&(a.expiry===b.expiry||!after.legs.length);
 return {status:comparable?'COMPARISON_READY':'SCENARIO_REQUIRED',before:a,after:b,estimatedAdjustmentFees:fees,maxLossReduction:comparable&&Number.isFinite(a.maxLoss)&&Number.isFinite(b.maxLoss)?a.maxLoss-b.maxLoss:null,assumption:'Common expiry payoff, recorded charges and proposed fees only; no funding, margin or liquidation simulation. Not a recommendation.',researchOnly:true,autoOrders:false,autoAdjustment:false};
}
module.exports={preview};
