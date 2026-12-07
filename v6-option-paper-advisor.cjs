'use strict';
const {advise}=require('./v6-option-advisor.cjs');
function review(p,snapshot,{now,valuationTime,limits}={}){
 const result=(status,reasons)=>({status,reasons,time:now,researchOnly:true,autoOrders:false,autoAdjustment:false});
 if(p.status!=='RUNNING')return result('WAIT',['Paper strategy not running']);
 if(!Number.isFinite(now)||!Number.isFinite(valuationTime)||valuationTime>now||now-valuationTime>30||!Number.isFinite(snapshot.net))return result('WAIT',['Fresh paper valuation required']);
 const m=p.paperMovement?.series?.MARKET;
 const move=m&&m.time<=now&&now-m.time<=30?m.percent:null;
 const margin=Number.isFinite(snapshot.usedMargin)&&snapshot.equity>0?100*snapshot.usedMargin/snapshot.equity:null;
 const base=advise(p,{time:valuationTime,net:snapshot.net,marginPercent:margin,marketMovePercent:move,riskVerified:false,indicatorsComplete:false},limits??{},now);
 if(base.status==='EXIT')return base;
 if(!limits||!Number.isFinite(limits.reviewLossPercent)||limits.reviewLossPercent<=0||!Number.isFinite(limits.maxLossPercent)||limits.maxLossPercent<=limits.reviewLossPercent||!Number.isFinite(limits.maxMarginPercent)||limits.maxMarginPercent<=0||limits.maxMarginPercent>100)return result('WAIT',['Configure paper risk limits']);
 const guard=require('./v6-option-risk-guard.cjs').assess(p,snapshot,{now});
 const asset=p.legs?.[0]?.symbol?.match(/BTC|ETH|XAUT/)?.[0];
 const indicators=require('./v6-option-indicator-adapter.cjs').read(asset,now);
 const context=[...Object.entries(indicators.signals).map(([k,v])=>k+' '+v.status+' (warning only)'),...indicators.missing];
 const reasons=[...guard.warnings];
 if(-100*snapshot.net/p.capital>=limits.reviewLossPercent)reasons.push('Paper loss review threshold reached');
 if(Number.isFinite(move)&&Math.abs(move)>=2)reasons.push('Underlying movement review threshold reached');
 if(Number.isFinite(margin)&&margin>=limits.maxMarginPercent)reasons.push('Estimated margin review threshold reached');
 if(reasons.length)return result('ADJUST',[...reasons,...context,...guard.missing,'Review only; hedge coverage not verified']);
 return result('WAIT',[...context,...guard.missing,'Hedge coverage not verified; HOLD not authorized']);
}
module.exports={review};
