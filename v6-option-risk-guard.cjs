'use strict';
function assess(p,snapshot,{now,indicatorSnapshot,liquidationSnapshot}={}){
 const fresh=s=>s&&Number.isFinite(now)&&Number.isFinite(s.time)&&s.time<=now&&now-s.time<=30;
 const warnings=[];const missing=[];
 const asset=p.legs?.[0]?.symbol?.match(/BTC|ETH|XAUT/)?.[0];
 const indicators=['WMA12','EMA','VWAP','CPR','ORB'];
 if(!fresh(indicatorSnapshot)||indicatorSnapshot.asset!==asset||!indicators.every(k=>['BULLISH','BEARISH','NEUTRAL'].includes(indicatorSnapshot.signals?.[k])))missing.push('Verified indicator snapshot required');
 else for(const k of indicators)if(indicatorSnapshot.signals[k]!=='NEUTRAL')warnings.push(k+': '+indicatorSnapshot.signals[k]);
 if(!fresh(liquidationSnapshot)||liquidationSnapshot.asset!==asset||liquidationSnapshot.source!=='EXCHANGE_VERIFIED'||typeof liquidationSnapshot.atRisk!=='boolean')missing.push('Exchange-verified liquidation data required');
 if(!Number.isFinite(snapshot.usedMargin)||!Number.isFinite(snapshot.equity)||snapshot.equity<=0)missing.push('Valid margin and positive equity required');
 const marginPercent=Number.isFinite(snapshot.usedMargin)&&snapshot.usedMargin>=0&&snapshot.equity>0?100*snapshot.usedMargin/snapshot.equity:null;
 if(snapshot.equity<=0&&Number.isFinite(snapshot.equity))warnings.push('Paper equity depleted; review immediately');
 return {status:'REVIEW_ONLY',warnings,missing,marginPercent,liquidationRisk:missing.includes('Exchange-verified liquidation data required')?null:liquidationSnapshot.atRisk,riskVerified:false,indicatorsComplete:false,researchOnly:true,autoOrders:false};
}
module.exports={assess};
