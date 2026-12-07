'use strict';
function advise(p,d,limits,now){
 const result=(status,reasons)=>({strategyId:p.id,status,reasons,time:now,researchOnly:true,autoOrders:false,autoAdjustment:false});
 const valid=(v)=>Number.isFinite(v);
 if(!valid(now)||!valid(d.time)||d.time>now||now-d.time>300||!valid(d.net)||!valid(p.capital)||p.capital<=0)return result('WAIT',['Missing or stale valuation']);
 if(!valid(limits.maxLossPercent)||limits.maxLossPercent<=0||!valid(limits.reviewLossPercent)||limits.reviewLossPercent<=0||limits.reviewLossPercent>=limits.maxLossPercent||!valid(limits.maxMarginPercent)||limits.maxMarginPercent<=0||limits.maxMarginPercent>100)return result('WAIT',['Configure valid risk limits']);
 const loss=-100*d.net/p.capital;
 if(loss>=limits.maxLossPercent)return result('EXIT',['Configured loss limit breached']);
 if(d.liquidationRisk===true)return result('EXIT',['Liquidation risk flagged']);
 if(d.riskVerified!==true||!valid(d.marginPercent)||d.marginPercent<0||typeof d.hedgeGap!=='boolean'||d.liquidationRisk!==false||!valid(d.marketMovePercent)||d.indicatorsComplete!==true)return result('WAIT',['Risk or market inputs incomplete']);
 if(d.marginPercent>=limits.maxMarginPercent)return result('ADJUST',['Margin review threshold reached']);
 const reasons=[];
 if(loss>=limits.reviewLossPercent)reasons.push('Loss review threshold reached');
 if(d.hedgeGap)reasons.push('Hedge coverage gap');
 if(Math.abs(d.marketMovePercent)>=2)reasons.push('Underlying movement review');
 if(reasons.length)return result('ADJUST',reasons);
 return result('HOLD',['Supplied risk checks within configured limits; not a profit forecast']);
}
module.exports={advise};
