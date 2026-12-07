'use strict';
function monitor(p,{spot,net,time,quoteTime,thresholds=[2,3,4,5]}){
 if(!Number.isFinite(time)||!Number.isFinite(quoteTime)||quoteTime>time||time-quoteTime>30||!Number.isFinite(spot)||spot<=0||!Number.isFinite(net)||!(p.capital>0)||!(p.referencePrice>0))return {status:'WAIT_DATA',events:[]};
 if(!Array.isArray(thresholds)||!thresholds.length||thresholds.some(x=>!Number.isFinite(x)||x<=0))throw Error('Invalid thresholds');
 const values={MARKET:100*(spot/p.referencePrice-1),PNL:100*net/p.capital};
 const old=p.movementState;
 if(old&&quoteTime<=old.time)return {status:'DUPLICATE',events:[]};
 const events=[];
 for(const [kind,v] of Object.entries(values)){
 const prev=old?.values?.[kind]??0;
 for(const t of [...new Set(thresholds)].sort((a,b)=>a-b)){
 for(const sign of [1,-1])if(sign*v>=t-1e-9&&sign*prev<t-1e-9)events.push({id:[p.id,kind,sign,t,quoteTime].join(':'),strategyId:p.id,kind,threshold:sign*t,percent:v,time:quoteTime,action:'REVIEW',autoAdjustment:false});
 }}
 p.movementState={time:quoteTime,values};
 return {status:'READY',values,events,researchOnly:true};
}
module.exports={monitor};
